export const MAX_LEVEL = 50;
export const STAT_POINTS_PER_LEVEL = 5;

export type MonsterRank = 'training' | 'normal' | 'elite' | 'boss';

export interface AllocatedStatPoints {
  hp: number;
  sp: number;
  atk: number;
  def: number;
  vel: number;
}

export const BASE_CHARACTER_STATS: AllocatedStatPoints = {
  hp: 120,
  sp: 80,
  atk: 14,
  def: 8,
  vel: 100,
};

export const EMPTY_ALLOCATED_POINTS: AllocatedStatPoints = {
  hp: 0,
  sp: 0,
  atk: 0,
  def: 0,
  vel: 0,
};

/** Stat gained per 1 attribute point distributed by the player */
export const STAT_POINT_GAIN: Record<keyof AllocatedStatPoints, number> = {
  hp: 18,
  sp: 12,
  atk: 4,
  def: 3,
  vel: 2,
};

/**
 * EXP required to advance from `level` to `level + 1`:
 * - Nv.1 -> Nv.2: 10 EXP
 * - Nv.2 -> Nv.3: 10 + 10% (×1.10) = 11 EXP
 * - Nv.3 -> Nv.4: 11 + 20% (×1.20) = 13 EXP
 * - Nv.4 -> Nv.5: 13 + 30% (×1.30) = 17 EXP
 * - Nv.5 -> Nv.6: 17 + 40% (×1.40) = 24 EXP
 * - Nv.6..49 -> Nv.50: smoothly stabilizes at +18% per level so reaching Nv.50 is balanced & overflow-free.
 */
function buildExpTable(): number[] {
  const table: number[] = new Array(MAX_LEVEL + 1).fill(0);
  table[1] = 10;
  for (let lv = 2; lv < MAX_LEVEL; lv++) {
    const stepMultiplier = lv <= 5 ? (lv - 1) * 0.1 : 0.18;
    table[lv] = Math.max(table[lv - 1] + 1, Math.round(table[lv - 1] * (1 + stepMultiplier)));
  }
  table[MAX_LEVEL] = 0;
  return table;
}

export const EXP_TABLE: number[] = buildExpTable();

export function getExpRequiredForNextLevel(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  return EXP_TABLE[clamped] ?? 0;
}

/**
 * Exact base character stats for any balanced character of level `L` (1..50),
 * assuming the 5 points earned per level are distributed evenly across all 5 stats.
 * Normal monsters of level `L` share these EXACT same stats as a player of level `L`.
 */
export function getCharacterStatsAtLevel(level: number): AllocatedStatPoints {
  const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(level)));
  const gained = lv - 1;
  return {
    hp: BASE_CHARACTER_STATS.hp + gained * STAT_POINT_GAIN.hp,
    sp: BASE_CHARACTER_STATS.sp + gained * STAT_POINT_GAIN.sp,
    atk: BASE_CHARACTER_STATS.atk + gained * STAT_POINT_GAIN.atk,
    def: BASE_CHARACTER_STATS.def + gained * STAT_POINT_GAIN.def,
    vel: BASE_CHARACTER_STATS.vel + gained * STAT_POINT_GAIN.vel,
  };
}

/**
 * Monster stats strictly derived from character-level parity:
 * - 'training' / 'normal': 100% identical to a player character of the same level!
 * - 'elite': +35% HP, +12% ATK, +10% DEF over an equal-level character
 * - 'boss': +220% HP (×3.2), +25% ATK, +15% DEF over an equal-level character
 */
export function getMonsterStatsForLevel(
  monsterLevel: number,
  rank: MonsterRank = 'normal',
): AllocatedStatPoints {
  const parity = getCharacterStatsAtLevel(monsterLevel);
  if (rank === 'normal' || rank === 'training') {
    return parity;
  }
  if (rank === 'elite') {
    return {
      hp: Math.round(parity.hp * 1.35),
      sp: Math.round(parity.sp * 1.15),
      atk: Math.round(parity.atk * 1.12),
      def: Math.round(parity.def * 1.1),
      vel: Math.round(parity.vel * 1.04),
    };
  }
  // Boss
  return {
    hp: Math.round(parity.hp * 3.2),
    sp: Math.round(parity.sp * 1.5),
    atk: Math.round(parity.atk * 1.25),
    def: Math.round(parity.def * 1.15),
    vel: Math.round(parity.vel * 1.08),
  };
}

/** Unified RPG defense mitigation shared identically by both Elid and monsters */
export function applyDefMitigation(rawDamage: number, defenderDef: number): number {
  const mitigation = Math.round(Math.max(0, defenderDef) * 0.16);
  return Math.max(1, Math.round(rawDamage - mitigation));
}

/**
 * Industry-standard synchronized RPG EXP reward ("Kills-Per-Level" + Level-Difference scaling):
 * - Synchronized to the monster's own level requirement:
 *   - Early levels (1–10): ~4–9 same-level kills per level
 *   - Mid levels (11–30): ~10–20 same-level kills per level
 *   - Late levels (31–50): ~20–30 same-level kills per level
 * - Level difference multiplier (monsterLevel - playerLevel):
 *   - Same level: 100% EXP
 *   - Higher-level monster: +10% per level above player (up to +50%)
 *   - Lower-level monster: -15% per level below player (min 15%)
 */
export function getMonsterExpReward(
  monsterLevel: number,
  playerLevel: number,
  rank: MonsterRank = 'normal',
): number {
  const mLv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(monsterLevel)));
  const pLv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(playerLevel)));

  const refNeed =
    mLv >= MAX_LEVEL ? EXP_TABLE[MAX_LEVEL - 1] : getExpRequiredForNextLevel(mLv);

  const targetKillsPerLevel =
    mLv <= 10
      ? 4 + (mLv - 1) * 0.6
      : mLv <= 30
        ? 10 + (mLv - 10) * 0.5
        : 20 + (mLv - 30) * 0.5;

  const baseExp = Math.max(2, refNeed / targetKillsPerLevel);

  const rankMult =
    rank === 'training' ? 0.65 : rank === 'elite' ? 1.65 : rank === 'boss' ? 4.2 : 1.0;

  const diff = mLv - pLv;
  const diffMult =
    diff >= 0
      ? 1 + Math.min(0.5, diff * 0.1)
      : Math.max(0.15, 1 + diff * 0.15);

  return Math.max(1, Math.round(baseExp * rankMult * diffMult));
}

/** Balanced gold dropped only on defeating a monster */
export function getMonsterGoldReward(
  monsterLevel: number,
  rank: MonsterRank = 'normal',
): number {
  if (rank === 'training') return 0;
  const mLv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(monsterLevel)));
  const rankMult = rank === 'boss' ? 4.5 : rank === 'elite' ? 1.7 : 1.0;
  return Math.round((220 + mLv * 55) * rankMult);
}

export interface ExpGainResult {
  level: number;
  exp: number;
  levelsGained: number;
  statPointsEarned: number;
}

export function applyExpGain(
  currentLevel: number,
  currentExp: number,
  gainedExp: number,
): ExpGainResult {
  let lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(currentLevel)));
  if (lv >= MAX_LEVEL || gainedExp <= 0) {
    return {
      level: lv,
      exp: lv >= MAX_LEVEL ? 0 : Math.max(0, Math.floor(currentExp)),
      levelsGained: 0,
      statPointsEarned: 0,
    };
  }

  let exp = Math.max(0, Math.floor(currentExp)) + Math.floor(gainedExp);
  let levelsGained = 0;

  while (lv < MAX_LEVEL) {
    const needed = getExpRequiredForNextLevel(lv);
    if (needed <= 0 || exp < needed) break;
    exp -= needed;
    lv += 1;
    levelsGained += 1;
  }

  if (lv >= MAX_LEVEL) {
    exp = 0;
  }

  return {
    level: lv,
    exp,
    levelsGained,
    statPointsEarned: levelsGained * STAT_POINTS_PER_LEVEL,
  };
}

export function computeAllocatedBonus(points: AllocatedStatPoints): AllocatedStatPoints {
  return {
    hp: (points.hp ?? 0) * STAT_POINT_GAIN.hp,
    sp: (points.sp ?? 0) * STAT_POINT_GAIN.sp,
    atk: (points.atk ?? 0) * STAT_POINT_GAIN.atk,
    def: (points.def ?? 0) * STAT_POINT_GAIN.def,
    vel: (points.vel ?? 0) * STAT_POINT_GAIN.vel,
  };
}

export function sanitizeAllocatedPoints(
  raw?: Partial<AllocatedStatPoints> | null,
): AllocatedStatPoints {
  return {
    hp: Math.max(0, Math.floor(raw?.hp ?? 0)),
    sp: Math.max(0, Math.floor(raw?.sp ?? 0)),
    atk: Math.max(0, Math.floor(raw?.atk ?? 0)),
    def: Math.max(0, Math.floor(raw?.def ?? 0)),
    vel: Math.max(0, Math.floor(raw?.vel ?? 0)),
  };
}
