import {
  canCardAttack,
  canPlayCard,
  getEffectiveAttack,
  getThresholdResetTargets,
  getValidAttackTargets,
} from './gameEngine';
import type { AttackTarget, CardInstance, GameState, RngFn } from './types';

export type AiAction =
  | { type: 'play'; cardUid: string }
  | { type: 'attack'; attackerUid: string; target: AttackTarget }
  | { type: 'end_turn' };

function scoreCardPlayStandard(state: GameState, card: CardInstance): number {
  const ai = state.players.ai;
  const player = state.players.player;

  // Free special cards are high priority when beneficial
  if (card.type === 'special' || card.isFreeSpecial) {
    switch (card.skillId) {
      case 'sp_burn_pact':
        if (player.hp <= 4) return 200;
        if (ai.hp <= 2 && ai.hand.length <= 1) return -20;
        return 85;
      case 'sp_mutual_supply':
        return ai.hand.length <= 4 ? 72 : 35;
      case 'sp_shield_break':
        return player.defenseZone.length > 0 ? 92 : 68;
      case 'sp_pressure_jam':
        if (ai.hp <= 3) return -30;
        return player.attackZone.length > 0 ? 82 : 45;
      case 'sp_reverse_flow':
        return ai.hp <= ai.maxHp - 5 ? 88 : 15;
      default:
        return 40;
    }
  }

  if (card.type === 'life') {
    if (card.value < 0) {
      const dmg = Math.abs(card.value);
      if (player.hp <= dmg) return 220;
      return 62 + dmg * 4;
    }
    const missing = ai.maxHp - ai.hp;
    if (missing <= 0) return -15;
    const effectiveHeal = Math.min(missing, card.value);
    return (ai.hp <= 16 ? 78 : 42) + effectiveHeal * 5;
  }

  if (card.type === 'attack') {
    const resets = getThresholdResetTargets(ai.attackZone, card);
    const resetCost = resets.reduce((sum, c) => sum + c.value, 0);
    let score = 48 + card.value * 4;
    if (card.skillId === 'vanguard_draw') score += 20;
    if (card.skillId === 'armor_break' && player.defenseZone.length > 0) score += 22;
    if (resets.length > 0) {
      // Penalize destroying strong existing attackers unless we have no better options
      score -= resetCost * 6.5;
      // Bonus if clearing out low card with a fresh high-utility card
      if (resets.length === 1 && card.skillId === 'vanguard_draw') score += 10;
    } else if (ai.attackZone.length > 0) {
      // Small bonus for clean ascending progression
      score += 12;
    }
    return score;
  }

  if (card.type === 'defense') {
    const resets = getThresholdResetTargets(ai.defenseZone, card);
    const resetCost = resets.reduce((sum, c) => sum + c.value, 0);
    const needDefense = ai.defenseZone.length === 0 && player.attackZone.length > 0;
    let score = (needDefense ? 66 : 40) + card.value * 3.5;
    if (card.skillId === 'thorns') score += 18;
    if (card.skillId === 'supply_on_destroy') score += 12;
    if (resets.length > 0) {
      score -= resetCost * 7;
    } else if (ai.defenseZone.length > 0) {
      score += 10;
    }
    return score;
  }

  return 0;
}

function chooseBestAttackStandard(state: GameState): AiAction | null {
  const ai = state.players.ai;
  const player = state.players.player;
  const attackers = ai.attackZone.filter((c) => canCardAttack(state, c));
  if (attackers.length === 0) return null;

  const targets = getValidAttackTargets(state, 'ai');
  if (targets.length === 0) return null;

  let bestScore = 0; // Require positive score to avoid pointless suicide attacks
  let bestAction: AiAction | null = null;

  for (const attacker of attackers) {
    for (const target of targets) {
      let score = -100;
      if (target.kind === 'player') {
        score = attacker.value * 12;
        if (player.hp <= attacker.value) score = 500;
      } else if (target.zone === 'defense') {
        const defender = player.defenseZone.find((c) => c.uid === target.cardUid);
        if (!defender) continue;
        const effAtk = getEffectiveAttack(attacker, 'defense');
        const hasThorns = defender.skillId === 'thorns';
        if (hasThorns && ai.hp <= 2) {
          // Avoid self-lethal thorns unless no choice
          score = -50;
        } else if (effAtk > defender.value) {
          // Prefer smallest attacker that breaks the defender
          score = 70 + defender.value * 6 - (effAtk - defender.value) * 3;
          if (attacker.skillId === 'armor_break') score += 14;
          if (hasThorns) score -= 18;
          if (defender.skillId === 'supply_on_destroy') score -= 8;
        } else {
          // Cannot break defense — never waste attack into it
          score = -40;
        }
      } else {
        const defender = player.attackZone.find((c) => c.uid === target.cardUid);
        if (!defender) continue;
        if (attacker.value > defender.value) {
          const overflow = attacker.value - defender.value;
          score = 55 + defender.value * 5 + overflow * 6;
          if (player.hp <= overflow) score = 450;
        } else if (attacker.value === defender.value) {
          // Mutual destruction: worth it if opponent card is high threat
          score = defender.value >= 7 ? 38 : 10;
        } else {
          // Attacker dies for nothing
          score = -60;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestAction = {
          type: 'attack',
          attackerUid: attacker.uid,
          target,
        };
      }
    }
  }

  return bestAction;
}

export function decideAiAction(
  state: GameState,
  rng: RngFn = Math.random
): AiAction {
  if (state.phase !== 'playing' || state.activePlayer !== 'ai') {
    return { type: 'end_turn' };
  }

  const ai = state.players.ai;
  const isEasy = state.options.difficulty === 'easy';

  if (isEasy) {
    // Easy AI: plays free specials first, then random playable main cards, then simple attacks
    const playable = ai.hand.filter((c) => canPlayCard(state, 'ai', c));
    if (playable.length > 0) {
      const free = playable.filter((c) => c.isFreeSpecial || c.type === 'special');
      if (free.length > 0 && rng() < 0.75) {
        const pick = free[Math.floor(rng() * free.length)];
        return { type: 'play', cardUid: pick.uid };
      }
      if (state.playsRemaining > 0) {
        // Avoid healing when full HP
        const reasonable = playable.filter(
          (c) => !(c.type === 'life' && c.value > 0 && ai.hp >= ai.maxHp)
        );
        const pool = reasonable.length > 0 ? reasonable : [];
        if (pool.length > 0) {
          const pick = pool[Math.floor(rng() * pool.length)];
          return { type: 'play', cardUid: pick.uid };
        }
      }
    }

    const attackers = ai.attackZone.filter((c) => canCardAttack(state, c));
    if (attackers.length > 0) {
      const targets = getValidAttackTargets(state, 'ai');
      if (targets.length > 0) {
        const attacker = attackers[0];
        // Slight sanity check: avoid impossible defense break if other options exist
        const breakableDef = targets.filter((t) => {
          if (t.kind !== 'card' || t.zone !== 'defense') return true;
          const def = state.players.player.defenseZone.find((c) => c.uid === t.cardUid);
          if (!def) return false;
          return getEffectiveAttack(attacker, 'defense') > def.value;
        });
        if (breakableDef.length > 0) {
          const target = breakableDef[Math.floor(rng() * breakableDef.length)];
          return { type: 'attack', attackerUid: attacker.uid, target };
        }
        // Easy AI occasionally swings into a shield anyway
        if (rng() < 0.25) {
          const target = targets[Math.floor(rng() * targets.length)];
          return { type: 'attack', attackerUid: attacker.uid, target };
        }
      }
    }

    return { type: 'end_turn' };
  }

  // Standard AI: evaluate lethal attack first
  const attackCandidate = chooseBestAttackStandard(state);
  if (attackCandidate && attackCandidate.type === 'attack') {
    const atkCard = ai.attackZone.find((c) => c.uid === attackCandidate.attackerUid);
    if (
      atkCard &&
      attackCandidate.target.kind === 'player' &&
      state.players.player.hp <= atkCard.value
    ) {
      return attackCandidate;
    }
  }

  // Play free specials or strong main cards first
  const playable = ai.hand.filter((c) => canPlayCard(state, 'ai', c));
  if (playable.length > 0) {
    let bestCard: CardInstance | null = null;
    let bestScore = 5;
    for (const card of playable) {
      const s = scoreCardPlayStandard(state, card);
      if (s > bestScore) {
        bestScore = s;
        bestCard = card;
      }
    }
    if (bestCard) {
      return { type: 'play', cardUid: bestCard.uid };
    }
  }

  // Then execute best profitable attack
  if (attackCandidate) {
    return attackCandidate;
  }

  return { type: 'end_turn' };
}
