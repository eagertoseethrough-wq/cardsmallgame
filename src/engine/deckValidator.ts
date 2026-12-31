import type {
  CardDefinition,
  CardInstance,
  DeckConfig,
  DeckValidationResult,
  PlayerId,
  RngFn,
} from './types';

export function calculateMaxHp(definitions: CardDefinition[]): number {
  return definitions
    .filter((card) => card.type === 'life')
    .reduce((sum, card) => sum + card.value * card.copies, 0);
}

export function validateDeckConfig(config: DeckConfig): DeckValidationResult {
  const errors: string[] = [];
  let attackCount = 0;
  let defenseCount = 0;
  let lifeCount = 0;

  for (const card of config.mainDeck) {
    if (card.copies <= 0) {
      errors.push(`卡片 ${card.id} 張數必須大於 0`);
    }
    if (card.hasSkill && card.copies > config.rules.maxSkillCopies) {
      errors.push(`技能卡 ${card.id}（${card.name}）同名最多 ${config.rules.maxSkillCopies} 張`);
    }
    if (card.type === 'attack') {
      attackCount += card.copies;
      if (!card.hasSkill && card.value > config.rules.maxVanillaAtkDef) {
        errors.push(`白板攻擊卡 ${card.id} 數值超過上限 ${config.rules.maxVanillaAtkDef}`);
      }
    } else if (card.type === 'defense') {
      defenseCount += card.copies;
      if (!card.hasSkill && card.value > config.rules.maxVanillaAtkDef) {
        errors.push(`白板防禦卡 ${card.id} 數值超過上限 ${config.rules.maxVanillaAtkDef}`);
      }
    } else if (card.type === 'life') {
      lifeCount += card.copies;
      if (card.hasSkill) {
        errors.push(`生命卡 ${card.id} 不得帶有技能`);
      }
      if (card.value > config.rules.maxPositiveLife) {
        errors.push(`正面生命卡 ${card.id} 數值超過上限 +${config.rules.maxPositiveLife}`);
      }
      if (card.value < config.rules.minNegativeLife) {
        errors.push(`負面生命卡 ${card.id} 數值低於下限 ${config.rules.minNegativeLife}`);
      }
    }
  }

  const mainCount = attackCount + defenseCount + lifeCount;
  const specialCount = config.specialDeck.reduce((sum, c) => sum + c.copies, 0);
  const totalHp = calculateMaxHp(config.mainDeck);

  if (mainCount !== config.rules.mainDeckSize) {
    errors.push(`主牌組張數應為 ${config.rules.mainDeckSize}，目前為 ${mainCount}`);
  }
  if (specialCount !== config.rules.specialDeckSize) {
    errors.push(`特殊牌堆張數應為 ${config.rules.specialDeckSize}，目前為 ${specialCount}`);
  }
  if (totalHp <= 0) {
    errors.push(`組牌總生命必須大於 0（目前為 ${totalHp}）`);
  }

  return {
    valid: errors.length === 0,
    mainCount,
    specialCount,
    attackCount,
    defenseCount,
    lifeCount,
    totalHp,
    errors,
  };
}

export function shuffle<T>(items: T[], rng: RngFn = Math.random): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function instantiateDeck(
  definitions: CardDefinition[],
  owner: PlayerId,
  prefix: string,
  isFreeSpecial = false
): CardInstance[] {
  const instances: CardInstance[] = [];
  for (const def of definitions) {
    for (let i = 0; i < def.copies; i += 1) {
      instances.push({
        ...def,
        uid: `${prefix}-${owner}-${def.id}-${i + 1}`,
        owner,
        isFreeSpecial,
      });
    }
  }
  return instances;
}
