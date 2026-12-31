export type CardType = 'attack' | 'defense' | 'life' | 'special';

export type SkillId =
  | 'vanguard_draw'
  | 'armor_break'
  | 'shield_demolish'
  | 'ambush_bypass'
  | 'demolition_reset'
  | 'supply_on_destroy'
  | 'thorns'
  | 'trap_mutual_destroy'
  | 'sp_burn_pact'
  | 'sp_mutual_supply'
  | 'sp_shield_break'
  | 'sp_pressure_jam'
  | 'sp_reverse_flow';

export interface CardDefinition {
  id: string;
  name: string;
  type: CardType;
  value: number;
  copies: number;
  hasSkill: boolean;
  skillId?: SkillId;
  description: string;
}

export interface DeckConfigRules {
  mainDeckSize: number;
  specialDeckSize: number;
  startingHandSize: number;
  drawPerTurn: number;
  maxPlaysPerTurn: number;
  maxSkillCopies: number;
  maxVanillaAtkDef: number;
  maxPositiveLife: number;
  minNegativeLife: number;
  thresholdRatios: number[];
}

export interface DeckConfig {
  version: string;
  name: string;
  rules: DeckConfigRules;
  mainDeck: CardDefinition[];
  specialDeck: CardDefinition[];
}

export interface CardInstance extends CardDefinition {
  uid: string;
  owner: PlayerId;
  /** True only for special cards drawn from the opponent's special deck */
  isFreeSpecial: boolean;
}

export interface FieldCard extends CardInstance {
  summonedTurn: number;
  hasAttacked: boolean;
  /** Defense cards enter face-down (false) and flip true when attacked or destroyed */
  revealed: boolean;
}

export type PlayerId = 'player' | 'ai';

export type Difficulty = 'easy' | 'standard';

export interface GameOptions {
  difficulty: Difficulty;
  /** true = 攻擊卡當回合可攻；false = 下回合才可攻 */
  attackImmediate: boolean;
  /** First player override (defaults to 'player') */
  startingPlayer?: PlayerId;
}

export interface PlayerStats {
  cardsPlayed: number;
  specialsPlayed: number;
  damageDealt: number;
  healingDone: number;
  cardsDestroyed: number;
  thresholdResets: number;
  specialsTriggeredReceived: number;
}

export interface PlayerState {
  id: PlayerId;
  name: string;
  hp: number;
  maxHp: number;
  thresholds: number[]; // e.g. [32, 24, 16, 8]
  thresholdsTriggered: boolean[]; // [false, false, false, false]
  deck: CardInstance[];
  hand: CardInstance[];
  discard: CardInstance[];
  specialDeck: CardInstance[];
  attackZone: FieldCard[];
  defenseZone: FieldCard[];
  stats: PlayerStats;
}

export type LogCategory =
  | 'turn'
  | 'play'
  | 'combat'
  | 'reset'
  | 'reveal'
  | 'life'
  | 'special'
  | 'draw'
  | 'system';

export interface LogEntry {
  id: string;
  turn: number;
  actor: PlayerId | 'system';
  category: LogCategory;
  message: string;
}

export type GamePhase = 'title' | 'playing' | 'gameover';

export type Winner = PlayerId | 'draw' | null;

export interface GameState {
  phase: 'playing' | 'gameover';
  turn: number;
  activePlayer: PlayerId;
  playsRemaining: number;
  maxPlaysPerTurn: number;
  options: GameOptions;
  players: Record<PlayerId, PlayerState>;
  winner: Winner;
  log: LogEntry[];
  seq: number;
}

export type GameEventType =
  | 'draw'
  | 'play_card'
  | 'reveal_card'
  | 'threshold_reset'
  | 'damage'
  | 'heal'
  | 'block'
  | 'thorns'
  | 'trap'
  | 'armor_break'
  | 'destroy'
  | 'discard'
  | 'special_triggered'
  | 'special_played'
  | 'turn_start'
  | 'game_over';

export interface GameEvent {
  id: string;
  type: GameEventType;
  target?: PlayerId;
  source?: PlayerId;
  cardUid?: string;
  cardName?: string;
  amount?: number;
  label?: string;
}

export interface EngineResult {
  state: GameState;
  events: GameEvent[];
}

export type AttackTarget =
  | { kind: 'player' }
  | { kind: 'card'; cardUid: string; zone: 'attack' | 'defense' };

export type RngFn = () => number;

export interface DeckValidationResult {
  valid: boolean;
  mainCount: number;
  specialCount: number;
  attackCount: number;
  defenseCount: number;
  lifeCount: number;
  totalHp: number;
  errors: string[];
}
