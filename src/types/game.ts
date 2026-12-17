export type EquipmentSlot =
  | 'alas'
  | 'casco'
  | 'collar'
  | 'pechera'
  | 'guantes'
  | 'grebas'
  | 'botas'
  | 'anillo1'
  | 'anillo2'
  | 'arma1'
  | 'arma2';

export type CharacterClassId =
  | 'sin_clase'
  | 'caballero'
  | 'tanque'
  | 'mago'
  | 'arquero'
  | 'armero';

export type PlayableClassId = Exclude<CharacterClassId, 'sin_clase'>;

export type WorldZone = 'cemetery' | 'trial_arena' | 'boss_arena' | 'rescue_arena';

export type RescueMissionStatus = 'available' | 'accepted' | 'completed';

export interface RescueHudState {
  monstersAlive: number;
  monstersTotal: number;
  allyProtected: boolean;
  canTalkToAlly: boolean;
}

export type ItemRarity = 'comun' | 'raro' | 'epico' | 'mitico';

export type WingEffectId = 'levitacion' | 'aureola' | 'pentagrama' | 'ojos_reptil';

export type AttackType = 'kick' | 'weapon';

export interface TargetNpcHudState {
  name: string;
  hp: number;
  maxHp: number;
  inRange: boolean;
  isRespawning: boolean;
  lastHitId: number;
  lastDamage: number;
  lastAttackLabel: string;
  isCrit: boolean;
}

export type GemType =
  | 'fuerza'
  | 'agilidad'
  | 'defensa'
  | 'vitalidad'
  | 'espiritu'
  | 'velocidad_movimiento'
  | 'critico';

export interface SocketedGem {
  type: GemType;
  /** Gem level from 1 to 15 (each level grants +5 attribute -> Lv.15 = +75) */
  level: number;
}

/** Counts of owned gems keyed by `${type}_${level}` (e.g. "fuerza_1": 4) */
export type GemPouch = Record<string, number>;

export interface ItemStats {
  hp?: number;
  sp?: number;
  atk?: number;
  def?: number;
  vel?: number;
  /** Bonus running/movement speed percentage (e.g. +75 = +75% faster running) */
  moveSpeed?: number;
  /** Direct critical strike percentage bonus (uncapped >100% on bows & pistols/rifles) */
  critPct?: number;
}

export interface PermanentStats {
  hp: number;
  sp: number;
  atk: number;
  def: number;
  vel: number;
}

export interface ClassQuestState {
  classId: PlayableClassId;
  title: string;
  enemyName: string;
  progress: number;
  target: number;
  rewardGold: number;
  rewardStats: ItemStats;
}

export interface GameItem {
  id: string;
  name: string;
  slot: EquipmentSlot;
  /** Allows dual-slot weapons or rings to specify if they can go in arma1/arma2 or anillo1/anillo2 */
  allowedSlots?: EquipmentSlot[];
  rarity: ItemRarity;
  visualStyle: string;
  description: string;
  stats: ItemStats;
  /** Up to 3 distinct-type socketed gems (max combined Lv. 45 = 3x Lv. 15) */
  socketedGems?: SocketedGem[];
  /** Legacy single-gem field kept for automatic migration of saved progress */
  socketedGem?: SocketedGem | null;
  effects?: WingEffectId[];
  requiredClass: CharacterClassId;
}

export type EquippedGear = Record<EquipmentSlot, GameItem | null>;

export interface CharacterClassMeta {
  id: CharacterClassId;
  name: string;
  status: 'active' | 'upcoming';
  roleSummary: string;
}

export interface PlayerHudSnapshot {
  name: string;
  level: number;
  hp: number;
  maxHp: number;
  sp: number;
  maxSp: number;
  expPercent: number;
  isGrounded: boolean;
  isLevitating: boolean;
  haloCrimson: boolean;
  nearChest: boolean;
  nearMerchant: boolean;
  nearClassMaster: boolean;
  nearMissionGiver: boolean;
  nearClassVendor: PlayableClassId | null;
  nearPortal: boolean;
  nearBossPortal: boolean;
  currentZone: WorldZone;
  trialEnemiesAlive: number;
  bossPhase: 1 | 2;
  bossDefeated: boolean;
  bossDps: number;
  rescue?: RescueHudState;
  chestOpened: boolean;
  position: { x: number; y: number; z: number };
  targetNpc: TargetNpcHudState;
}
