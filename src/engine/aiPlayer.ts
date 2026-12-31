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
  const playerHasDefense = player.defenseZone.length > 0;
  const hasUnrevealedDef = player.defenseZone.some((c) => !c.revealed);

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
        return playerHasDefense ? 94 : 68;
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
    if (card.skillId === 'armor_break' && playerHasDefense) score += 28;
    if (card.skillId === 'shield_demolish' && playerHasDefense) score += 48;
    if (card.skillId === 'ambush_bypass' && playerHasDefense) {
      score += 36;
      if (player.hp <= card.value && state.options.attackImmediate) score = 210;
    }
    if (card.skillId === 'demolition_reset') {
      if (playerHasDefense && resets.length > 0) {
        // Great value to sacrifice a low attacker to pop an enemy shield
        score += hasUnrevealedDef ? 36 : 42;
      } else if (!playerHasDefense) {
        score -= 10;
      }
    }

    if (resets.length > 0) {
      // Allow lower penalty for demolition_reset when trading a single small card for a shield
      const penaltyRate =
        card.skillId === 'demolition_reset' && playerHasDefense ? 3.5 : 6.5;
      score -= resetCost * penaltyRate;
      if (resets.length === 1 && card.skillId === 'vanguard_draw') score += 10;
    } else if (ai.attackZone.length > 0) {
      score += 12;
    }
    return score;
  }

  if (card.type === 'defense') {
    const resets = getThresholdResetTargets(ai.defenseZone, card);
    const resetCost = resets.reduce((sum, c) => sum + c.value, 0);
    const needDefense = ai.defenseZone.length === 0 && player.attackZone.length > 0;
    let score = (needDefense ? 68 : 42) + card.value * 3.5;
    if (card.skillId === 'thorns') score += 18;
    if (card.skillId === 'supply_on_destroy') score += 14;
    if (card.skillId === 'trap_mutual_destroy') {
      // Trap shield shines against high-value enemy attackers!
      const maxEnemyAtk = player.attackZone.reduce(
        (max, c) => Math.max(max, c.value),
        0
      );
      score += maxEnemyAtk >= 7 ? 38 : 20;
    }
    if (resets.length > 0) {
      score -= resetCost * 7;
    } else if (ai.defenseZone.length > 0) {
      score += 10;
    }
    return score;
  }

  return 0;
}

/**
 * Fair AI attack selector:
 * NEVER peeks at unrevealed player defense cards (!defender.revealed).
 * - Against revealed defense cards: computes exact break, thorns, and trap interactions.
 * - Against face-down defense cards: probes cautiously with low/mid cards or armor_break.
 */
function chooseBestAttackStandard(state: GameState): AiAction | null {
  const ai = state.players.ai;
  const player = state.players.player;
  const attackers = ai.attackZone.filter((c) => canCardAttack(state, c));
  if (attackers.length === 0) return null;

  let bestScore = 0;
  let bestAction: AiAction | null = null;

  for (const attacker of attackers) {
    const targets = getValidAttackTargets(state, 'ai', attacker);
    for (const target of targets) {
      let score = -100;

      if (target.kind === 'player') {
        score = attacker.value * 12;
        if (attacker.skillId === 'ambush_bypass' && player.defenseZone.length > 0) {
          score += 24;
        }
        if (player.hp <= attacker.value) score = 500;
      } else if (target.zone === 'defense') {
        const defender = player.defenseZone.find((c) => c.uid === target.cardUid);
        if (!defender) continue;

        if (!defender.revealed) {
          // FAIRNESS: Do NOT inspect defender.value or defender.skillId!
          const isProbe = attacker.value <= 5;
          const isArmorBreak = attacker.skillId === 'armor_break';
          const isHighValue = attacker.value >= 9;

          if (isArmorBreak) {
            score = 52;
          } else if (isProbe) {
            // Prefer lowest attacker to safely scout face-down traps/shields
            score = 48 - attacker.value * 3;
          } else if (attacker.value <= 7) {
            score = 26;
          } else if (isHighValue) {
            // Strongly hesitate to blindly feed 9/10 ATK into unknown face-down card
            score = 4;
          }
        } else {
          // Revealed defense card: AI may reason over public info
          const effAtk = getEffectiveAttack(attacker, 'defense');
          const hasThorns = defender.skillId === 'thorns';
          const isTrap = defender.skillId === 'trap_mutual_destroy';

          if (isTrap) {
            // Known trap shield: clear only with low-value expendable card
            score = attacker.value <= 4 ? 50 - attacker.value * 4 : -35;
          } else if (hasThorns && ai.hp <= 2) {
            score = -50;
          } else if (effAtk > defender.value) {
            score = 72 + defender.value * 6 - (effAtk - defender.value) * 3;
            if (attacker.skillId === 'armor_break') score += 16;
            if (hasThorns) score -= 18;
            if (defender.skillId === 'supply_on_destroy') score -= 8;
          } else {
            score = -40;
          }
        }
      } else {
        // ATK vs ATK
        const defender = player.attackZone.find((c) => c.uid === target.cardUid);
        if (!defender) continue;
        if (attacker.value > defender.value) {
          const overflow = attacker.value - defender.value;
          score = 55 + defender.value * 5 + overflow * 6;
          if (player.hp <= overflow) score = 450;
        } else if (attacker.value === defender.value) {
          score = defender.value >= 7 ? 38 : 10;
        } else {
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
    const playable = ai.hand.filter((c) => canPlayCard(state, 'ai', c));
    if (playable.length > 0) {
      const free = playable.filter((c) => c.isFreeSpecial || c.type === 'special');
      if (free.length > 0 && rng() < 0.75) {
        const pick = free[Math.floor(rng() * free.length)];
        return { type: 'play', cardUid: pick.uid };
      }
      if (state.playsRemaining > 0) {
        const reasonable = playable.filter(
          (c) => !(c.type === 'life' && c.value > 0 && ai.hp >= ai.maxHp)
        );
        if (reasonable.length > 0) {
          const pick = reasonable[Math.floor(rng() * reasonable.length)];
          return { type: 'play', cardUid: pick.uid };
        }
      }
    }

    const attackers = ai.attackZone.filter((c) => canCardAttack(state, c));
    if (attackers.length > 0) {
      const attacker = attackers[0];
      const targets = getValidAttackTargets(state, 'ai', attacker);
      if (targets.length > 0) {
        // FAIRNESS: Easy AI also never peeks at unrevealed defense cards
        const fairTargets = targets.filter((t) => {
          if (t.kind !== 'card' || t.zone !== 'defense') return true;
          const def = state.players.player.defenseZone.find((c) => c.uid === t.cardUid);
          if (!def) return false;
          if (!def.revealed) return true; // Treat hidden cards as valid blind probe targets
          return getEffectiveAttack(attacker, 'defense') > def.value;
        });
        if (fairTargets.length > 0) {
          const target = fairTargets[Math.floor(rng() * fairTargets.length)];
          return { type: 'attack', attackerUid: attacker.uid, target };
        }
        if (rng() < 0.25) {
          const target = targets[Math.floor(rng() * targets.length)];
          return { type: 'attack', attackerUid: attacker.uid, target };
        }
      }
    }

    return { type: 'end_turn' };
  }

  // Standard AI: evaluate lethal attack first (including A-S4 奇襲 lethal!)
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

  if (attackCandidate) {
    return attackCandidate;
  }

  return { type: 'end_turn' };
}
