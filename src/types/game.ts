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

export type SubclassId = 'caballero_escudero' | 'caballero_dual' | 'tanque_coloso';

export type WorldZone =
  | 'cemetery'
  | 'trial_arena'
  | 'boss_arena'
  | 'rescue_arena'
  | 'reincarnation_arena'
  | 'secret_vault'
  | 'photo_studio';

export type SecretVaultNpcId =
  | 'alas'
  | 'armas'
  | 'universal'
  | 'caballero'
  | 'tanque'
  | 'mago'
  | 'arquero'
  | 'armero';

export type ColorblindMode =
  | 'off'
  | 'deuteranopia'
  | 'protanopia'
  | 'tritanopia'
  | 'high_contrast';

export type ReincarnationTier = 1 | 2 | 3;

export type SkillSlotIndex = 1 | 2 | 3 | 4;

export type SkillKind = 'buff_crit' | 'slow' | 'burn_triple' | 'eclipse_ultimate';

export interface SkillDefinition {
  id: string;
  slotIndex: SkillSlotIndex;
  classId: PlayableClassId | 'universal';
  name: string;
  shortLabel: string;
  description: string;
  cooldownSec: number;
  durationSec?: number;
  critBonusPct?: number;
  slowPct?: number;
  burnDurationSec?: number;
  hitCount?: number;
  damageMult?: number;
  accentColor: string;
  kind: SkillKind;
  bookName?: string;
}

export interface ActiveSkillCast {
  skillId: string;
  slotIndex: SkillSlotIndex;
  kind: SkillKind;
  classId: PlayableClassId | 'universal';
  name: string;
  damageMult: number;
  hitCount: number;
  slowDurationSec?: number;
  slowFactor?: number;
  burnDurationSec?: number;
  burnDamagePerTick?: number;
  accentColor: string;
  castTimestamp: number;
}

export interface ReincarnationHudState {
  tier: ReincarnationTier;
  wave: number;
  totalWaves: number;
  enemiesAlive: number;
  waveTitle: string;
  completed: boolean;
}

export type RescueMissionStatus = 'available' | 'accepted' | 'completed';

export interface RescueHudState {
  monstersAlive: number;
  monstersTotal: number;
  allyProtected: boolean;
  canTalkToAlly: boolean;
}

export type ItemRarity = 'comun' | 'raro' | 'epico' | 'mitico';

export type WingEffectId = 'levitacion' | 'aureola' | 'pentagrama' | 'ojos_celestes';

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
  slowedSec?: number;
  burningSec?: number;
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
  subclassId?: SubclassId;
  monsterLevel?: number;
  enemyAccentHex?: number;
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
  /** Special percentage multiplier bonus applied to ALL character stats (e.g. 15 = +15% to HP, SP, ATK, DEF, VEL, CRIT) */
  statPercentBonus?: number;
  /** Special consumable tome that permanently teaches one of the 3 active class skills */
  itemType?: 'equipment' | 'skill_book';
  teachesSkillId?: string;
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
  nearTechVendor: boolean;
  nearReincarnationNpc: ReincarnationTier | null;
  nearClassVendor: PlayableClassId | null;
  nearPortal: boolean;
  nearBossPortal: boolean;
  nearSecretAltar?: boolean;
  nearSecretPortal?: boolean;
  nearVaultNpc?: SecretVaultNpcId | null;
  nearPhotoPortal?: boolean;
  nearSoloZonePortal?: boolean;
  nearArmorStand?: boolean;
  currentZone: WorldZone;
  trialEnemiesAlive: number;
  bossPhase: 1 | 2;
  bossDefeated: boolean;
  bossDps: number;
  rescue?: RescueHudState;
  reincarnation?: ReincarnationHudState;
  chestOpened: boolean;
  position: { x: number; y: number; z: number };
  targetNpc: TargetNpcHudState;
}
