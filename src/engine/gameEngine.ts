import deckJson from '../data/deck.json';
import { calculateMaxHp, instantiateDeck, shuffle } from './deckValidator';
import type {
  AttackTarget,
  CardInstance,
  DeckConfig,
  EngineResult,
  FieldCard,
  GameEvent,
  GameOptions,
  GameState,
  LogCategory,
  PlayerId,
  PlayerState,
  PlayerStats,
  RngFn,
} from './types';

export const DEFAULT_DECK_CONFIG = deckJson as DeckConfig;

function emptyStats(): PlayerStats {
  return {
    cardsPlayed: 0,
    specialsPlayed: 0,
    damageDealt: 0,
    healingDone: 0,
    cardsDestroyed: 0,
    thresholdResets: 0,
    specialsTriggeredReceived: 0,
  };
}

export function opponentOf(id: PlayerId): PlayerId {
  return id === 'player' ? 'ai' : 'player';
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    options: { ...state.options },
    log: state.log.slice(),
    players: {
      player: clonePlayer(state.players.player),
      ai: clonePlayer(state.players.ai),
    },
  };
}

function clonePlayer(p: PlayerState): PlayerState {
  return {
    ...p,
    thresholds: p.thresholds.slice(),
    thresholdsTriggered: p.thresholdsTriggered.slice(),
    deck: p.deck.slice(),
    hand: p.hand.slice(),
    discard: p.discard.slice(),
    specialDeck: p.specialDeck.slice(),
    attackZone: p.attackZone.map((c) => ({ ...c })),
    defenseZone: p.defenseZone.map((c) => ({ ...c })),
    stats: { ...p.stats },
  };
}

function nextId(state: GameState, prefix: string): string {
  state.seq += 1;
  return `${prefix}-${state.seq}`;
}

function pushLog(
  state: GameState,
  actor: PlayerId | 'system',
  category: LogCategory,
  message: string
): void {
  state.log.push({
    id: nextId(state, 'log'),
    turn: state.turn,
    actor,
    category,
    message,
  });
}

function pushEvent(
  state: GameState,
  events: GameEvent[],
  event: Omit<GameEvent, 'id'>
): void {
  events.push({
    ...event,
    id: nextId(state, 'evt'),
  });
}

function revealDefenseCard(
  state: GameState,
  events: GameEvent[],
  ownerId: PlayerId,
  card: FieldCard,
  reason: string
): void {
  if (card.type !== 'defense' || card.revealed) return;
  card.revealed = true;
  const owner = state.players[ownerId];
  const label = `揭曉【${card.name} ${card.value}】`;
  pushEvent(state, events, {
    type: 'reveal_card',
    target: ownerId,
    cardUid: card.uid,
    cardName: card.name,
    amount: card.value,
    label,
  });
  pushLog(
    state,
    ownerId,
    'reveal',
    `翻開蓋牌：${owner.name}的防禦卡是【${card.name} ${card.value}】（${reason}）。`
  );
}

/** Fair target picker for effects: highest revealed defense card first, else random face-down */
function pickEnemyDefenseTarget(
  defenseZone: FieldCard[],
  rng: RngFn
): FieldCard | null {
  if (defenseZone.length === 0) return null;
  const revealed = defenseZone.filter((c) => c.revealed);
  if (revealed.length > 0) {
    return revealed.reduce((best, c) => (c.value > best.value ? c : best));
  }
  const idx = Math.floor(rng() * defenseZone.length);
  return defenseZone[idx] ?? null;
}

function drawCard(
  state: GameState,
  events: GameEvent[],
  playerId: PlayerId,
  reason?: string
): CardInstance | null {
  const player = state.players[playerId];
  if (player.deck.length === 0) {
    pushLog(state, playerId, 'draw', `${player.name}牌庫已空，無法抽牌。`);
    return null;
  }
  const drawn = player.deck.pop()!;
  player.hand.push(drawn);
  pushEvent(state, events, {
    type: 'draw',
    target: playerId,
    cardUid: drawn.uid,
    cardName: drawn.name,
  });
  const suffix = reason ? `（${reason}）` : '';
  pushLog(state, playerId, 'draw', `${player.name}抽了 1 張牌${suffix}。`);
  return drawn;
}

function checkGameOver(state: GameState, events: GameEvent[]): boolean {
  if (state.phase === 'gameover') return true;
  const pHp = state.players.player.hp;
  const aHp = state.players.ai.hp;
  if (pHp <= 0 || aHp <= 0) {
    state.phase = 'gameover';
    if (pHp <= 0 && aHp <= 0) {
      state.winner = 'draw';
      pushLog(state, 'system', 'system', '雙方生命同時歸零，對局平手。');
    } else if (aHp <= 0) {
      state.winner = 'player';
      pushLog(state, 'system', 'system', `${state.players.ai.name}生命歸零，你獲得勝利！`);
    } else {
      state.winner = 'ai';
      pushLog(state, 'system', 'system', `${state.players.player.name}生命歸零，對手獲得勝利。`);
    }
    pushEvent(state, events, {
      type: 'game_over',
      label: state.winner ?? undefined,
    });
    return true;
  }
  return false;
}

function applyDamage(
  state: GameState,
  events: GameEvent[],
  targetId: PlayerId,
  amount: number,
  sourceType: 'opponent' | 'self',
  reason: string,
  rng: RngFn
): void {
  if (amount <= 0) return;
  const target = state.players[targetId];
  const oppId = opponentOf(targetId);
  const opp = state.players[oppId];

  target.hp = Math.max(0, target.hp - amount);
  if (sourceType === 'opponent') {
    opp.stats.damageDealt += amount;
  }

  pushEvent(state, events, {
    type: 'damage',
    target: targetId,
    source: sourceType === 'opponent' ? oppId : targetId,
    amount,
    label: `-${amount}`,
  });

  pushLog(
    state,
    sourceType === 'opponent' ? oppId : targetId,
    'combat',
    `${target.name}受到 ${amount} 點傷害（${reason}，HP ${target.hp}/${target.maxHp}）。`
  );

  // Rule 9: Only damage sourced from opponent triggers special card thresholds
  if (sourceType === 'opponent') {
    for (let i = 0; i < target.thresholds.length; i += 1) {
      if (!target.thresholdsTriggered[i] && target.hp <= target.thresholds[i]) {
        target.thresholdsTriggered[i] = true;
        if (target.specialDeck.length > 0) {
          const idx = Math.floor(rng() * target.specialDeck.length);
          const [specialCard] = target.specialDeck.splice(idx, 1);
          const drawnCopy: CardInstance = {
            ...specialCard,
            owner: oppId,
            isFreeSpecial: true,
          };
          opp.hand.push(drawnCopy);
          target.stats.specialsTriggeredReceived += 1;
          const pct = Math.round(
            (DEFAULT_DECK_CONFIG.rules.thresholdRatios[i] ?? 0) * 100
          );
          pushEvent(state, events, {
            type: 'special_triggered',
            target: targetId,
            source: oppId,
            cardUid: drawnCopy.uid,
            cardName: drawnCopy.name,
            label: `⚡ ${pct}% 觸發`,
          });
          pushLog(
            state,
            oppId,
            'special',
            `${target.name}跌破 ${pct}%（${target.thresholds[i]} HP）！${opp.name}從對方特殊牌堆抽到【${drawnCopy.name}】。`
          );
        }
      }
    }
  }
}

function applyHeal(
  state: GameState,
  events: GameEvent[],
  targetId: PlayerId,
  amount: number,
  reason: string
): void {
  if (amount <= 0) return;
  const target = state.players[targetId];
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + amount);
  const actual = target.hp - before;
  target.stats.healingDone += actual;

  pushEvent(state, events, {
    type: 'heal',
    target: targetId,
    amount: actual,
    label: actual > 0 ? `+${actual}` : '已滿血',
  });

  if (actual > 0) {
    pushLog(
      state,
      targetId,
      'life',
      `${target.name}回復 ${actual} HP（${reason}，HP ${target.hp}/${target.maxHp}）。`
    );
  } else {
    pushLog(
      state,
      targetId,
      'life',
      `${target.name}生命已達上限（${target.maxHp} HP），${reason}未額外回復。`
    );
  }
}

function destroyFieldCard(
  state: GameState,
  events: GameEvent[],
  ownerId: PlayerId,
  zone: 'attack' | 'defense',
  cardUid: string,
  reason: string,
  countAsOpponentKill: boolean
): FieldCard | null {
  const owner = state.players[ownerId];
  const list = zone === 'attack' ? owner.attackZone : owner.defenseZone;
  const idx = list.findIndex((c) => c.uid === cardUid);
  if (idx === -1) return null;

  const targetCard = list[idx];
  // V1.2: Reveal face-down defense card before removing from play
  if (zone === 'defense' && !targetCard.revealed) {
    revealDefenseCard(state, events, ownerId, targetCard, reason);
  }

  const [removed] = list.splice(idx, 1);
  owner.discard.push(removed);
  if (countAsOpponentKill) {
    state.players[opponentOf(ownerId)].stats.cardsDestroyed += 1;
  }

  pushEvent(state, events, {
    type: 'destroy',
    target: ownerId,
    cardUid: removed.uid,
    cardName: removed.name,
    label: `破壞 ${removed.name}`,
  });

  pushLog(
    state,
    ownerId,
    'combat',
    `${owner.name}的【${removed.name} ${removed.value}】被破壞（${reason}）。`
  );

  // D-S1 (補給): draw 1 card when destroyed
  if (removed.skillId === 'supply_on_destroy') {
    drawCard(state, events, ownerId, '補給：被破壞時抽牌');
  }

  return removed;
}

/** Query helper: true threshold value of a zone (0 if empty). */
export function getZoneThreshold(zone: FieldCard[]): number {
  if (zone.length === 0) return 0;
  return zone.reduce((max, c) => Math.max(max, c.value), 0);
}

/** Query helper: visible threshold summary respecting face-down defense cards. */
export function getVisibleZoneThreshold(
  zone: FieldCard[],
  includeHidden: boolean
): { max: number; hiddenCount: number; totalCount: number } {
  const hiddenCount = zone.filter((c) => !c.revealed).length;
  const visible = includeHidden ? zone : zone.filter((c) => c.revealed);
  const max = visible.reduce((best, c) => Math.max(best, c.value), 0);
  return { max, hiddenCount, totalCount: zone.length };
}

/** Query helper: cards in zone that will be destroyed if a new card is played. */
export function getThresholdResetTargets(
  zone: FieldCard[],
  card: Pick<CardInstance, 'type' | 'value'>
): FieldCard[] {
  if (card.type !== 'attack' && card.type !== 'defense') return [];
  return zone.filter((existing) => existing.value >= card.value);
}

/** Query helper: whether a player can play a specific hand card right now. */
export function canPlayCard(
  state: GameState,
  playerId: PlayerId,
  card: CardInstance
): boolean {
  if (state.phase !== 'playing') return false;
  if (state.activePlayer !== playerId) return false;
  if (card.isFreeSpecial || card.type === 'special') return true;
  return state.playsRemaining > 0;
}

/** Query helper: whether a field attack card can declare an attack right now. */
export function canCardAttack(state: GameState, card: FieldCard): boolean {
  if (state.phase !== 'playing') return false;
  if (card.owner !== state.activePlayer) return false;
  if (card.type !== 'attack') return false;
  if (card.hasAttacked) return false;
  return state.options.attackImmediate || card.summonedTurn < state.turn;
}

/** Query helper: valid targets for an attack card according to V1.2 rules. */
export function getValidAttackTargets(
  state: GameState,
  attackerOwner: PlayerId,
  attacker?: Pick<FieldCard, 'skillId'>
): AttackTarget[] {
  const defender = state.players[opponentOf(attackerOwner)];
  const bypassDefense = attacker?.skillId === 'ambush_bypass';

  if (defender.defenseZone.length > 0 && !bypassDefense) {
    return defender.defenseZone.map((c) => ({
      kind: 'card',
      cardUid: c.uid,
      zone: 'defense',
    }));
  }

  const targets: AttackTarget[] = [{ kind: 'player' }];
  for (const atkCard of defender.attackZone) {
    targets.push({
      kind: 'card',
      cardUid: atkCard.uid,
      zone: 'attack',
    });
  }
  if (bypassDefense) {
    for (const defCard of defender.defenseZone) {
      targets.push({
        kind: 'card',
        cardUid: defCard.uid,
        zone: 'defense',
      });
    }
  }
  return targets;
}

/** Query helper: preview effective attack value against a given target. */
export function getEffectiveAttack(
  attacker: Pick<FieldCard, 'value' | 'skillId'>,
  targetZone?: 'attack' | 'defense'
): number {
  // V1.2: A-S2 破甲 upgraded from +2 to +4 against defense cards
  if (attacker.skillId === 'armor_break' && targetZone === 'defense') {
    return attacker.value + 4;
  }
  return attacker.value;
}

function startTurnInternal(
  state: GameState,
  events: GameEvent[],
  playerId: PlayerId
): void {
  state.activePlayer = playerId;
  state.playsRemaining = state.maxPlaysPerTurn;
  const player = state.players[playerId];
  for (const card of player.attackZone) {
    card.hasAttacked = false;
  }
  pushEvent(state, events, {
    type: 'turn_start',
    target: playerId,
    label: `第 ${state.turn} 回合`,
  });
  pushLog(state, playerId, 'turn', `— 第 ${state.turn} 回合：${player.name}回合開始 —`);
  drawCard(state, events, playerId, '回合抽牌');
}

function createPlayer(
  id: PlayerId,
  name: string,
  config: DeckConfig,
  rng: RngFn
): PlayerState {
  const maxHp = calculateMaxHp(config.mainDeck);
  const thresholds = config.rules.thresholdRatios.map((r) => Math.floor(maxHp * r));
  const deck = shuffle(instantiateDeck(config.mainDeck, id, 'main', false), rng);
  const specialDeck = shuffle(
    instantiateDeck(config.specialDeck, id, 'spec', true),
    rng
  );

  return {
    id,
    name,
    hp: maxHp,
    maxHp,
    thresholds,
    thresholdsTriggered: thresholds.map(() => false),
    deck,
    hand: [],
    discard: [],
    specialDeck,
    attackZone: [],
    defenseZone: [],
    stats: emptyStats(),
  };
}

export function createInitialGame(
  options: GameOptions,
  deckConfig: DeckConfig = DEFAULT_DECK_CONFIG,
  rng: RngFn = Math.random
): EngineResult {
  const startingPlayer = options.startingPlayer ?? 'player';
  const aiName = options.difficulty === 'easy' ? '對手 AI（輕鬆）' : '對手 AI（標準）';

  const state: GameState = {
    phase: 'playing',
    turn: 1,
    activePlayer: startingPlayer,
    playsRemaining: deckConfig.rules.maxPlaysPerTurn,
    maxPlaysPerTurn: deckConfig.rules.maxPlaysPerTurn,
    options: { ...options, startingPlayer },
    players: {
      player: createPlayer('player', '你', deckConfig, rng),
      ai: createPlayer('ai', aiName, deckConfig, rng),
    },
    winner: null,
    log: [],
    seq: 0,
  };

  const events: GameEvent[] = [];

  pushLog(
    state,
    'system',
    'system',
    `對局開始（V${deckConfig.version} 蓋牌制）！雙方初始生命 ${state.players.player.maxHp} HP。`
  );
  pushLog(
    state,
    'system',
    'system',
    `規則：${options.attackImmediate ? '攻擊卡當回合可攻' : '攻擊卡下回合才可攻'} · 防禦卡蓋牌上場，被打或破壞才顯現。`
  );

  for (let i = 0; i < deckConfig.rules.startingHandSize; i += 1) {
    const pCard = state.players.player.deck.pop();
    if (pCard) state.players.player.hand.push(pCard);
    const aCard = state.players.ai.deck.pop();
    if (aCard) state.players.ai.hand.push(aCard);
  }
  pushLog(state, 'system', 'draw', `雙方各抽 ${deckConfig.rules.startingHandSize} 張起始手牌。`);

  startTurnInternal(state, events, startingPlayer);
  return { state, events };
}

export function playCardFromHand(
  prevState: GameState,
  playerId: PlayerId,
  cardUid: string,
  rng: RngFn = Math.random
): EngineResult {
  const state = cloneState(prevState);
  const events: GameEvent[] = [];
  const player = state.players[playerId];
  const oppId = opponentOf(playerId);
  const opp = state.players[oppId];

  const cardIdx = player.hand.findIndex((c) => c.uid === cardUid);
  if (cardIdx === -1) return { state: prevState, events: [] };

  const card = player.hand[cardIdx];
  if (!canPlayCard(state, playerId, card)) return { state: prevState, events: [] };

  player.hand.splice(cardIdx, 1);

  if (!card.isFreeSpecial && card.type !== 'special') {
    state.playsRemaining -= 1;
    player.stats.cardsPlayed += 1;
  } else {
    player.stats.specialsPlayed += 1;
  }

  pushEvent(state, events, {
    type: card.type === 'special' ? 'special_played' : 'play_card',
    source: playerId,
    cardUid: card.uid,
    cardName: card.type === 'defense' && playerId === 'ai' ? '蓋牌防禦' : card.name,
    amount: card.type === 'defense' && playerId === 'ai' ? undefined : card.value,
  });

  if (card.type === 'attack' || card.type === 'defense') {
    const zoneName = card.type === 'attack' ? 'attack' : 'defense';
    const zoneLabel = card.type === 'attack' ? '攻擊區' : '防禦區';
    const zone = zoneName === 'attack' ? player.attackZone : player.defenseZone;
    const toReset = getThresholdResetTargets(zone, card);
    const isHiddenEnemyDef = zoneName === 'defense' && playerId === 'ai';

    if (toReset.length > 0) {
      player.stats.thresholdResets += 1;
      pushEvent(state, events, {
        type: 'threshold_reset',
        target: playerId,
        amount: toReset.length,
        label: '重置門檻',
      });
      if (isHiddenEnemyDef) {
        pushLog(
          state,
          playerId,
          'reset',
          `${player.name}蓋下新防禦卡，自動破壞${zoneLabel} ${toReset.length} 張卡片並重置門檻！`
        );
      } else {
        pushLog(
          state,
          playerId,
          'reset',
          `${player.name}打出【${card.name} ${card.value}】≤ 場上門檻，自動破壞${zoneLabel} ${toReset.length} 張卡片並重置門檻！`
        );
      }
      for (const oldCard of toReset) {
        destroyFieldCard(
          state,
          events,
          playerId,
          zoneName,
          oldCard.uid,
          '門檻重置',
          false
        );
      }
    } else if (isHiddenEnemyDef) {
      pushLog(
        state,
        playerId,
        'play',
        `${player.name}蓋下了 1 張防禦卡進入${zoneLabel}。`
      );
    } else {
      pushLog(
        state,
        playerId,
        'play',
        `${player.name}打出【${card.name} ${card.value}】${
          zoneName === 'defense' ? '（蓋牌）' : ''
        }進入${zoneLabel}。`
      );
    }

    const fieldCard: FieldCard = {
      ...card,
      summonedTurn: state.turn,
      hasAttacked: false,
      // V1.2: All defense cards enter face-down (revealed: false)
      revealed: zoneName === 'attack',
    };
    zone.push(fieldCard);

    // A-S1 (先鋒): draw 1 card on play
    if (card.skillId === 'vanguard_draw') {
      drawCard(state, events, playerId, '先鋒：打出時抽牌');
    }

    // A-S3 (拆盾者): destroy 1 enemy defense card (prefer highest revealed, else random face-down)
    if (card.skillId === 'shield_demolish') {
      const targetDef = pickEnemyDefenseTarget(opp.defenseZone, rng);
      if (targetDef) {
        pushLog(
          state,
          playerId,
          'combat',
          `觸發【拆盾者】：鎖定並破壞${opp.name} 1 張防禦卡！`
        );
        destroyFieldCard(
          state,
          events,
          oppId,
          'defense',
          targetDef.uid,
          '拆盾者效果',
          true
        );
      } else {
        pushLog(
          state,
          playerId,
          'combat',
          `【拆盾者】發動，但${opp.name}場上無防禦卡可破壞。`
        );
      }
    }

    // A-S5 (爆破): if ascending reset destroyed own attack card(s), also destroy 1 enemy defense card
    if (card.skillId === 'demolition_reset' && toReset.length > 0) {
      const targetDef = pickEnemyDefenseTarget(opp.defenseZone, rng);
      if (targetDef) {
        pushLog(
          state,
          playerId,
          'combat',
          `觸發【爆破】：因遞增規則破壞了己方高攻卡，連帶爆破${opp.name} 1 張防禦卡！`
        );
        destroyFieldCard(
          state,
          events,
          oppId,
          'defense',
          targetDef.uid,
          '爆破連帶效果',
          true
        );
      } else {
        pushLog(
          state,
          playerId,
          'combat',
          `【爆破】重置了己方攻擊區，但${opp.name}場上無防禦卡可爆破。`
        );
      }
    }
  } else if (card.type === 'life') {
    player.discard.push(card);
    if (card.value > 0) {
      pushLog(state, playerId, 'life', `${player.name}使用【${card.name} +${card.value}】。`);
      applyHeal(state, events, playerId, card.value, '生命回復卡');
    } else {
      const dmg = Math.abs(card.value);
      pushLog(
        state,
        playerId,
        'life',
        `${player.name}使用負面生命卡【${card.name} ${card.value}】，無視防禦直擊！`
      );
      applyDamage(state, events, oppId, dmg, 'opponent', '負面生命卡直傷', rng);
    }
  } else if (card.type === 'special') {
    player.discard.push(card);
    pushLog(state, playerId, 'special', `${player.name}免費發動特殊牌【${card.name}】！`);
    resolveSpecialCard(state, events, playerId, card, rng);
  }

  checkGameOver(state, events);
  return { state, events };
}

function resolveSpecialCard(
  state: GameState,
  events: GameEvent[],
  casterId: PlayerId,
  card: CardInstance,
  rng: RngFn
): void {
  const caster = state.players[casterId];
  const oppId = opponentOf(casterId);
  const opp = state.players[oppId];

  switch (card.skillId) {
    case 'sp_burn_pact': {
      applyDamage(state, events, oppId, 4, 'opponent', '燃燒契約', rng);
      if (caster.hand.length > 0) {
        const dropIdx = Math.floor(rng() * caster.hand.length);
        const [dropped] = caster.hand.splice(dropIdx, 1);
        caster.discard.push(dropped);
        pushEvent(state, events, {
          type: 'discard',
          target: casterId,
          cardName: dropped.name,
          label: `棄牌 ${dropped.name}`,
        });
        pushLog(
          state,
          casterId,
          'special',
          `燃燒契約代價：${caster.name}隨機棄置了【${dropped.name}】。`
        );
      } else {
        applyDamage(state, events, casterId, 2, 'self', '燃燒契約（無手牌反噬）', rng);
      }
      break;
    }
    case 'sp_mutual_supply': {
      drawCard(state, events, casterId, '雙向補給');
      drawCard(state, events, casterId, '雙向補給');
      applyHeal(state, events, oppId, 4, '雙向補給');
      break;
    }
    case 'sp_shield_break': {
      // Fair hidden-card targeting: highest revealed first, else random face-down
      const targetDef = pickEnemyDefenseTarget(opp.defenseZone, rng);
      if (targetDef) {
        destroyFieldCard(
          state,
          events,
          oppId,
          'defense',
          targetDef.uid,
          '破盾重擊',
          true
        );
      } else {
        applyDamage(state, events, oppId, 2, 'opponent', '破盾重擊（無防禦卡）', rng);
      }
      drawCard(state, events, oppId, '破盾重擊補償');
      break;
    }
    case 'sp_pressure_jam': {
      if (opp.attackZone.length > 0) {
        const highest = opp.attackZone.reduce((best, c) =>
          c.value > best.value ? c : best
        );
        destroyFieldCard(
          state,
          events,
          oppId,
          'attack',
          highest.uid,
          '高壓干擾',
          true
        );
      } else {
        applyDamage(state, events, oppId, 2, 'opponent', '高壓干擾（無攻擊卡）', rng);
      }
      applyDamage(state, events, casterId, 3, 'self', '高壓干擾自傷', rng);
      break;
    }
    case 'sp_reverse_flow': {
      applyHeal(state, events, casterId, 5, '逆轉回流');
      drawCard(state, events, oppId, '逆轉回流補償');
      break;
    }
    default:
      break;
  }
}

export function declareAttack(
  prevState: GameState,
  attackerOwner: PlayerId,
  attackerUid: string,
  target: AttackTarget,
  rng: RngFn = Math.random
): EngineResult {
  if (prevState.phase !== 'playing' || prevState.activePlayer !== attackerOwner) {
    return { state: prevState, events: [] };
  }

  const state = cloneState(prevState);
  const events: GameEvent[] = [];
  const attackerPlayer = state.players[attackerOwner];
  const oppId = opponentOf(attackerOwner);
  const opp = state.players[oppId];

  const attacker = attackerPlayer.attackZone.find((c) => c.uid === attackerUid);
  if (!attacker || !canCardAttack(state, attacker)) {
    return { state: prevState, events: [] };
  }

  // Enforce blocking rule unless attacker has A-S4 奇襲 (ambush_bypass)
  const bypassDefense = attacker.skillId === 'ambush_bypass';
  if (opp.defenseZone.length > 0 && !bypassDefense) {
    if (target.kind !== 'card' || target.zone !== 'defense') {
      return { state: prevState, events: [] };
    }
  }

  attacker.hasAttacked = true;

  if (target.kind === 'player') {
    pushLog(
      state,
      attackerOwner,
      'combat',
      `${attackerPlayer.name}以【${attacker.name} ${attacker.value}${
        bypassDefense && opp.defenseZone.length > 0 ? ' (奇襲繞過防禦)' : ''
      }】直接攻擊${opp.name}！`
    );
    applyDamage(
      state,
      events,
      oppId,
      attacker.value,
      'opponent',
      bypassDefense && opp.defenseZone.length > 0
        ? '奇襲直擊'
        : `${attacker.name}直擊`,
      rng
    );
  } else if (target.zone === 'defense') {
    const defender = opp.defenseZone.find((c) => c.uid === target.cardUid);
    if (!defender) return { state: prevState, events: [] };

    // V1.2: Reveal face-down defense card when attacked
    revealDefenseCard(state, events, oppId, defender, '受到攻擊');

    const effectiveAtk = getEffectiveAttack(attacker, 'defense');
    if (attacker.skillId === 'armor_break') {
      pushEvent(state, events, {
        type: 'armor_break',
        source: attackerOwner,
        cardUid: attacker.uid,
        label: `破甲 +4 (${effectiveAtk})`,
      });
    }

    pushLog(
      state,
      attackerOwner,
      'combat',
      `${attackerPlayer.name}以【${attacker.name} ${effectiveAtk}${
        attacker.skillId === 'armor_break' ? ' (破甲+4)' : ''
      }】攻擊${opp.name}的防禦卡【${defender.name} ${defender.value}】。`
    );

    // V1.2 D-S3 (陷阱盾): mutual destruction with attacker, no overflow damage
    if (defender.skillId === 'trap_mutual_destroy') {
      pushEvent(state, events, {
        type: 'trap',
        target: oppId,
        source: attackerOwner,
        label: '陷阱盾！同歸於盡',
      });
      pushLog(
        state,
        oppId,
        'combat',
        `觸發【陷阱盾】！與【${attacker.name} ${attacker.value}】同歸於盡，雙方直接破壞（不觸發溢傷）。`
      );
      destroyFieldCard(
        state,
        events,
        oppId,
        'defense',
        defender.uid,
        '陷阱盾同歸於盡',
        true
      );
      destroyFieldCard(
        state,
        events,
        attackerOwner,
        'attack',
        attacker.uid,
        '陷阱盾同歸於盡',
        true
      );
      checkGameOver(state, events);
      return { state, events };
    }

    // D-S2 (棘盾): rebound 2 damage when attacked (even if blocked!)
    if (defender.skillId === 'thorns') {
      pushEvent(state, events, {
        type: 'thorns',
        target: attackerOwner,
        source: oppId,
        amount: 2,
        label: '棘盾 -2',
      });
      applyDamage(
        state,
        events,
        attackerOwner,
        2,
        'opponent',
        '棘盾反傷',
        rng
      );
    }

    if (effectiveAtk > defender.value) {
      destroyFieldCard(
        state,
        events,
        oppId,
        'defense',
        defender.uid,
        '防禦被擊破',
        true
      );
      pushLog(state, 'system', 'combat', '防禦已破，溢傷不貫穿對手生命。');
    } else {
      pushEvent(state, events, {
        type: 'block',
        target: oppId,
        cardUid: defender.uid,
        label: '擋下!',
      });
      pushLog(
        state,
        oppId,
        'combat',
        `【${defender.name} ${defender.value}】完全擋下攻擊，雙方不受額外損傷。`
      );
    }
  } else {
    // ATK vs ATK
    const defender = opp.attackZone.find((c) => c.uid === target.cardUid);
    if (!defender) return { state: prevState, events: [] };

    pushLog(
      state,
      attackerOwner,
      'combat',
      `${attackerPlayer.name}以【${attacker.name} ${attacker.value}${
        bypassDefense && opp.defenseZone.length > 0 ? ' (奇襲)' : ''
      }】交戰${opp.name}的【${defender.name} ${defender.value}】。`
    );

    if (attacker.value > defender.value) {
      const overflow = attacker.value - defender.value;
      destroyFieldCard(
        state,
        events,
        oppId,
        'attack',
        defender.uid,
        '對撞落敗',
        true
      );
      applyDamage(
        state,
        events,
        oppId,
        overflow,
        'opponent',
        '攻擊溢出',
        rng
      );
    } else if (attacker.value === defender.value) {
      destroyFieldCard(
        state,
        events,
        oppId,
        'attack',
        defender.uid,
        '同歸於盡',
        true
      );
      destroyFieldCard(
        state,
        events,
        attackerOwner,
        'attack',
        attacker.uid,
        '同歸於盡',
        true
      );
    } else {
      destroyFieldCard(
        state,
        events,
        attackerOwner,
        'attack',
        attacker.uid,
        '反擊被破壞',
        true
      );
    }
  }

  checkGameOver(state, events);
  return { state, events };
}

export function endTurn(
  prevState: GameState,
  playerId: PlayerId
): EngineResult {
  if (prevState.phase !== 'playing' || prevState.activePlayer !== playerId) {
    return { state: prevState, events: [] };
  }
  const state = cloneState(prevState);
  const events: GameEvent[] = [];
  const nextPlayer = opponentOf(playerId);

  pushLog(state, playerId, 'turn', `${state.players[playerId].name}結束回合。`);
  state.turn += 1;
  startTurnInternal(state, events, nextPlayer);
  return { state, events };
}
