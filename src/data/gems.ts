import { GameItem, GemPouch, GemType, ItemStats, SocketedGem } from '../types/game';

export const MAX_GEM_LEVEL = 15;
export const MAX_SOCKETS_PER_ITEM = 3;
export const MAX_RANGED_EXCEPTION_SOCKETS = 4;
export const MAX_TOTAL_GEM_LEVEL = MAX_GEM_LEVEL * MAX_SOCKETS_PER_ITEM; // 45
export const MAX_RANGED_EXCEPTION_TOTAL_GEM_LEVEL =
  MAX_GEM_LEVEL * MAX_RANGED_EXCEPTION_SOCKETS; // 60
export const GEM_BONUS_PER_LEVEL = 5;
export const WEAPON_GLOW_MIN_LEVEL = 4;

export interface GemMeta {
  type: GemType;
  name: string;
  shortName: string;
  statKey: keyof ItemStats;
  statLabel: string;
  unitSuffix: string;
  priceLv1: number;
  compatibleLabel: string;
  colorHex: string;
  glowCoreHex: number;
  glowOuterHex: number;
  badgeClass: string;
  ringClass: string;
}

export const GEM_CATALOG: Record<GemType, GemMeta> = {
  fuerza: {
    type: 'fuerza',
    name: 'Gema de Fuerza',
    shortName: 'Fuerza',
    statKey: 'atk',
    statLabel: 'Fuerza (ATQ)',
    unitSuffix: '',
    priceLv1: 100,
    compatibleLabel: 'Armas ofensivas, Guantes y Joyas',
    colorHex: '#ef4444',
    glowCoreHex: 0xfff5c2,
    glowOuterHex: 0xff3b1f,
    badgeClass: 'bg-rose-600 text-white border-rose-300',
    ringClass: 'border-rose-400 bg-rose-950/75 text-rose-100',
  },
  agilidad: {
    type: 'agilidad',
    name: 'Gema de Agilidad',
    shortName: 'Agilidad',
    statKey: 'vel',
    statLabel: 'Agilidad (VEL)',
    unitSuffix: '',
    priceLv1: 100,
    compatibleLabel: 'Arcos, Pistolas, Espadas, Dagas, Guantes, Botas y Joyas',
    colorHex: '#2563eb',
    glowCoreHex: 0xdbeafe,
    glowOuterHex: 0x1d8cff,
    badgeClass: 'bg-blue-600 text-white border-blue-300',
    ringClass: 'border-blue-400 bg-blue-950/75 text-blue-100',
  },
  defensa: {
    type: 'defensa',
    name: 'Gema de Defensa',
    shortName: 'Defensa',
    statKey: 'def',
    statLabel: 'Defensa (DEF)',
    unitSuffix: '',
    priceLv1: 100,
    compatibleLabel: 'Pechera, Casco, Grebas, Botas, Escudos y Joyas',
    colorHex: '#f59e0b',
    glowCoreHex: 0xfff9d6,
    glowOuterHex: 0xf59e0b,
    badgeClass: 'bg-amber-600 text-white border-amber-300',
    ringClass: 'border-amber-400 bg-amber-950/75 text-amber-100',
  },
  vitalidad: {
    type: 'vitalidad',
    name: 'Gema de Vitalidad',
    shortName: 'Vitalidad (HP)',
    statKey: 'hp',
    statLabel: 'Vitalidad (HP)',
    unitSuffix: '',
    priceLv1: 100,
    compatibleLabel: 'Armas, Escudos, Armadura y Joyas',
    colorHex: '#10b981',
    glowCoreHex: 0xeafff2,
    glowOuterHex: 0x10e88a,
    badgeClass: 'bg-emerald-600 text-white border-emerald-300',
    ringClass: 'border-emerald-400 bg-emerald-950/75 text-emerald-100',
  },
  espiritu: {
    type: 'espiritu',
    name: 'Gema de Espíritu',
    shortName: 'Espíritu',
    statKey: 'sp',
    statLabel: 'Espíritu (SP)',
    unitSuffix: '',
    priceLv1: 100,
    compatibleLabel: 'Báculos, Escudos, Casco, Pechera, Grebas y Joyas',
    colorHex: '#a855f7',
    glowCoreHex: 0xf9e8ff,
    glowOuterHex: 0xc026d3,
    badgeClass: 'bg-violet-600 text-white border-violet-300',
    ringClass: 'border-violet-400 bg-violet-950/75 text-violet-100',
  },
  velocidad_movimiento: {
    type: 'velocidad_movimiento',
    name: 'Gema de Velocidad de Movimiento',
    shortName: 'Vel. Mov.',
    statKey: 'moveSpeed',
    statLabel: 'Velocidad de Movimiento (%)',
    unitSuffix: '%',
    priceLv1: 100,
    compatibleLabel: 'Pistolas, Rifles, Arcos, Botas y Joyas (sin límite en armas a distancia)',
    colorHex: '#06b6d4',
    glowCoreHex: 0xe0ffff,
    glowOuterHex: 0x00f5ff,
    badgeClass: 'bg-cyan-500 text-slate-950 border-cyan-200',
    ringClass: 'border-cyan-400 bg-cyan-950/75 text-cyan-100',
  },
  critico: {
    type: 'critico',
    name: 'Gema de Crítico (%)',
    shortName: 'Crítico %',
    statKey: 'critPct',
    statLabel: 'Golpe Crítico (%)',
    unitSuffix: '%',
    priceLv1: 100,
    compatibleLabel: 'Arcos, Pistolas/Rifles y Joyas (supera el 100% en arcos y pistolas)',
    colorHex: '#ec4899',
    glowCoreHex: 0xffe4f3,
    glowOuterHex: 0xff2d95,
    badgeClass: 'bg-pink-600 text-white border-pink-300',
    ringClass: 'border-pink-400 bg-pink-950/75 text-pink-100',
  },
};

export const GEM_TYPES_ORDERED: GemType[] = [
  'fuerza',
  'agilidad',
  'defensa',
  'vitalidad',
  'espiritu',
  'velocidad_movimiento',
  'critico',
];

export function getGemBonus(level: number): number {
  return Math.max(1, Math.min(MAX_GEM_LEVEL, level)) * GEM_BONUS_PER_LEVEL;
}

export function formatGemBonus(type: GemType, level: number): string {
  const meta = GEM_CATALOG[type];
  return `+${getGemBonus(level)}${meta?.unitSuffix ?? ''}`;
}

export function getGemPouchKey(type: GemType, level: number): string {
  return `${type}_${level}`;
}

export function parseGemPouchKey(key: string): { type: GemType; level: number } | null {
  const lastIdx = key.lastIndexOf('_');
  if (lastIdx <= 0) return null;
  const type = key.slice(0, lastIdx) as GemType;
  const level = Number(key.slice(lastIdx + 1));
  if (!(type in GEM_CATALOG) || !Number.isInteger(level) || level < 1 || level > MAX_GEM_LEVEL) {
    return null;
  }
  return { type, level };
}

export function isItemSocketable(item: GameItem): boolean {
  // Strictly exclude Wings ('alas') from gem socketing
  return item.slot !== 'alas';
}

export function isWeaponItem(item: GameItem): boolean {
  return item.slot === 'arma1' || item.slot === 'arma2';
}

/**
 * Bows and Pistols/Rifles are the special exception to standard limits:
 * they support up to 4 socketed gems (Nv. 60) and bypass the 100% crit & speed caps.
 */
export function isRangedExceptionWeapon(item?: GameItem | null): boolean {
  if (!item) return false;
  return item.visualStyle === 'archer_bow' || item.visualStyle === 'gunner_rifle';
}

export function getMaxSocketsForItem(item?: GameItem | null): number {
  return isRangedExceptionWeapon(item) ? MAX_RANGED_EXCEPTION_SOCKETS : MAX_SOCKETS_PER_ITEM;
}

export function getMaxTotalGemLevelForItem(item?: GameItem | null): number {
  return getMaxSocketsForItem(item) * MAX_GEM_LEVEL;
}

/**
 * Every socketable weapon and armor piece supports at least 3 distinct gem types
 * (and 4 on Bows & Pistols/Rifles thanks to the ranged exception).
 */
export function isGemCompatibleWithItem(gemType: GemType, item: GameItem): boolean {
  if (!isItemSocketable(item)) return false;

  const isJewelry =
    item.slot === 'collar' || item.slot === 'anillo1' || item.slot === 'anillo2';
  if (isJewelry) return true;

  const isShield =
    item.visualStyle === 'oak_shield' || item.visualStyle === 'tank_tower_shield';
  const isOffensiveWeapon = isWeaponItem(item) && !isShield;

  switch (gemType) {
    case 'fuerza':
      // Offensive weapons (bows, swords, greatswords, daggers, staves, rifles) + gloves
      return isOffensiveWeapon || item.slot === 'guantes';
    case 'agilidad':
      // Bows, rifles, daggers, swords, gloves, boots
      return (
        item.slot === 'guantes' ||
        item.slot === 'botas' ||
        item.visualStyle === 'archer_bow' ||
        item.visualStyle === 'gunner_rifle' ||
        item.visualStyle === 'shadow_dagger' ||
        item.visualStyle === 'steel_sword' ||
        item.visualStyle === 'knight_greatsword' ||
        item.visualStyle === 'tank_greatsword'
      );
    case 'defensa':
      // Chest, helmet, greaves, boots, shields, and heavy tank greatswords
      return (
        item.slot === 'pechera' ||
        item.slot === 'casco' ||
        item.slot === 'grebas' ||
        item.slot === 'botas' ||
        isShield ||
        item.visualStyle === 'tank_greatsword'
      );
    case 'vitalidad':
      // HP gems can be socketed into all weapons (bows, swords, staves, shields) and all armor
      return true;
    case 'espiritu':
      // Staves, shields, helmets, chest armor, greaves
      return (
        item.visualStyle === 'mage_staff' ||
        isShield ||
        item.slot === 'casco' ||
        item.slot === 'pechera' ||
        item.slot === 'grebas'
      );
    case 'velocidad_movimiento':
      // Pistols/rifles (primary), bows, and boots
      return (
        item.visualStyle === 'gunner_rifle' ||
        item.visualStyle === 'archer_bow' ||
        item.slot === 'botas'
      );
    case 'critico':
      // Bows (primary) and pistols/rifles (exception to limits)
      return item.visualStyle === 'archer_bow' || item.visualStyle === 'gunner_rifle';
    default:
      return false;
  }
}

export function getCompatibleGemTypesForItem(item: GameItem): GemType[] {
  return GEM_TYPES_ORDERED.filter((type) => isGemCompatibleWithItem(type, item));
}

/**
 * Normalized reader for socketed gems on any item (migrates legacy single `socketedGem` seamlessly).
 */
export function getItemSocketedGems(item?: GameItem | null): SocketedGem[] {
  if (!item) return [];
  if (Array.isArray(item.socketedGems)) {
    return item.socketedGems.filter(
      (g): g is SocketedGem =>
        Boolean(g && g.type in GEM_CATALOG && typeof g.level === 'number' && g.level >= 1),
    );
  }
  if (item.socketedGem && item.socketedGem.type in GEM_CATALOG) {
    return [item.socketedGem];
  }
  return [];
}

/**
 * Combined gem level sum across all socketed gems (e.g. Lv.15 x 3 = 45, or Lv.15 x 4 = 60 on bows/rifles).
 */
export function getTotalGemLevel(item?: GameItem | null): number {
  return getItemSocketedGems(item).reduce((sum, g) => sum + g.level, 0);
}

export function getTotalGemLevelFromList(gems?: SocketedGem[] | null): number {
  if (!gems || gems.length === 0) return 0;
  return gems.reduce((sum, g) => sum + g.level, 0);
}

/**
 * Aggregated stat bonuses from all socketed gems on an item (or gem list).
 */
export function getItemSocketedGemStats(item?: GameItem | null): ItemStats {
  const gems = getItemSocketedGems(item);
  const totals: ItemStats = {};
  for (const gem of gems) {
    const meta = GEM_CATALOG[gem.type];
    if (!meta) continue;
    const key = meta.statKey;
    totals[key] = (totals[key] ?? 0) + getGemBonus(gem.level);
  }
  return totals;
}

export function getSocketedGemStats(gem?: SocketedGem | null): ItemStats {
  if (!gem) return {};
  const meta = GEM_CATALOG[gem.type];
  if (!meta) return {};
  return { [meta.statKey]: getGemBonus(gem.level) };
}

export interface WeaponGlowProfile {
  totalLevel: number;
  hasGlow: boolean;
  /** 0..1 overall normalized glow power from Lv. 4 to Lv. 45+ */
  normalized: number;
  /** 0..2.3 amplified visual intensity curve (super intense at Lv. 30..60) */
  intensity: number;
  /** Tier: 0=none, 1=Lv.4-14, 2=Lv.15-29, 3=Lv.30-44, 4=Lv.45+ MAX */
  tier: 0 | 1 | 2 | 3 | 4;
  tierLabel: string;
  /** True weighted RGB blend of all socketed gems (1 gem = exact gem color; 2-4 gems = combined color) */
  blendedOuterHex: number;
  blendedCssHex: string;
  colorSummaryLabel: string;
  primaryOuterHex: number;
  secondaryOuterHex: number;
  tertiaryOuterHex: number;
  gemColorsHex: number[];
  coreHex: number;
  gemCount: number;
}

const GEM_COLOR_NAME: Record<GemType, string> = {
  fuerza: 'Rojo',
  agilidad: 'Azul',
  vitalidad: 'Verde',
  defensa: 'Dorado',
  espiritu: 'Violeta',
  velocidad_movimiento: 'Cian',
  critico: 'Fucsia',
};

function blendHexWeighted(entries: Array<{ hex: number; weight: number }>): number {
  if (entries.length === 0) return 0xff3b1f;
  if (entries.length === 1) return entries[0].hex;

  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  let wTotal = 0;
  for (const e of entries) {
    const r = (e.hex >> 16) & 0xff;
    const g = (e.hex >> 8) & 0xff;
    const b = e.hex & 0xff;
    rSum += r * e.weight;
    gSum += g * e.weight;
    bSum += b * e.weight;
    wTotal += e.weight;
  }
  if (wTotal <= 0) return entries[0].hex;

  let r = rSum / wTotal;
  let g = gSum / wTotal;
  let b = bSum / wTotal;

  // Normalize max channel to 255 so combined additive glow stays radiant and never muddy
  const maxCh = Math.max(r, g, b, 1);
  const boost = 255 / maxCh;
  r = Math.min(255, Math.round(r * boost));
  g = Math.min(255, Math.round(g * boost));
  b = Math.min(255, Math.round(b * boost));

  return (r << 16) | (g << 8) | b;
}

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

export function getWeaponGlowProfile(gems?: SocketedGem[] | null): WeaponGlowProfile {
  const list = (gems ?? []).filter((g) => g && g.type in GEM_CATALOG && g.level >= 1);
  const totalLevel = list.reduce((sum, g) => sum + g.level, 0);
  const hasGlow = totalLevel >= WEAPON_GLOW_MIN_LEVEL;

  // Sort by highest level first so dominant gem sits first, while ALL gems blend into the combined color
  const sorted = [...list].sort((a, b) => b.level - a.level);
  const primaryMeta = sorted[0] ? GEM_CATALOG[sorted[0].type] : GEM_CATALOG.fuerza;
  const secondaryMeta = sorted[1] ? GEM_CATALOG[sorted[1].type] : primaryMeta;
  const tertiaryMeta = sorted[2] ? GEM_CATALOG[sorted[2].type] : secondaryMeta;

  const blendedOuterHex = blendHexWeighted(
    sorted.map((g) => ({
      hex: GEM_CATALOG[g.type].glowOuterHex,
      weight: g.level,
    })),
  );
  const blendedCoreHex = blendHexWeighted(
    sorted.map((g) => ({
      hex: GEM_CATALOG[g.type].glowCoreHex,
      weight: g.level,
    })),
  );

  const normalized = hasGlow
    ? Math.max(0.05, Math.min(1, (totalLevel - 3) / (MAX_TOTAL_GEM_LEVEL - 3)))
    : 0;

  let tier: 0 | 1 | 2 | 3 | 4 = 0;
  let tierLabel = 'Sin brillo';
  if (totalLevel > MAX_TOTAL_GEM_LEVEL) {
    tier = 4;
    tierLabel = 'Sobrecarga Extrema + Rayos (Nv.60)';
  } else if (totalLevel >= MAX_TOTAL_GEM_LEVEL) {
    tier = 4;
    tierLabel = 'Fulgor Divino + Rayos (MÁX)';
  } else if (totalLevel >= 30) {
    tier = 3;
    tierLabel = 'Resplandor Mítico';
  } else if (totalLevel >= 15) {
    tier = 2;
    tierLabel = 'Llama Arcana';
  } else if (totalLevel >= WEAPON_GLOW_MIN_LEVEL) {
    tier = 1;
    tierLabel = 'Destello Inicial';
  }

  // Smooth progressive ramp with extra mythic overdrive between Lv. 30 and Lv. 60
  const overdrive = totalLevel >= 30 ? Math.min(0.8, ((totalLevel - 30) / 15) * 0.55) : 0;
  const maxSpike = totalLevel >= MAX_TOTAL_GEM_LEVEL ? 0.32 : 0;
  const intensity = hasGlow ? 0.22 + normalized * 0.98 + overdrive + maxSpike : 0;

  const colorNames = sorted.map((g) => GEM_COLOR_NAME[g.type]);
  const colorSummaryLabel =
    colorNames.length === 0
      ? 'Sin color'
      : colorNames.length === 1
        ? colorNames[0]
        : `Mezcla ${colorNames.join(' + ')}`;

  // For 1 gem use its exact bright core; for 2-4 gems use the blended luminous core
  const coreHex = sorted.length <= 1 ? primaryMeta.glowCoreHex : blendedCoreHex;

  return {
    totalLevel,
    hasGlow,
    normalized,
    intensity,
    tier,
    tierLabel,
    blendedOuterHex,
    blendedCssHex: hexToCss(blendedOuterHex),
    colorSummaryLabel,
    primaryOuterHex: primaryMeta.glowOuterHex,
    secondaryOuterHex: secondaryMeta.glowOuterHex,
    tertiaryOuterHex: tertiaryMeta.glowOuterHex,
    gemColorsHex: sorted.map((g) => GEM_CATALOG[g.type].glowOuterHex),
    coreHex,
    gemCount: sorted.length,
  };
}

/**
 * Badge CSS class for combined item gem level (Nv. 1..60).
 */
export function getCombinedGemBadgeClass(gems: SocketedGem[]): string {
  const total = getTotalGemLevelFromList(gems);
  if (total > MAX_TOTAL_GEM_LEVEL) {
    return 'bg-gradient-to-r from-fuchsia-400 via-amber-300 to-cyan-300 text-slate-950 border-white';
  }
  if (total >= MAX_TOTAL_GEM_LEVEL) {
    return 'bg-gradient-to-r from-amber-400 via-rose-500 to-cyan-400 text-slate-950 border-amber-100';
  }
  if (total >= 30) {
    return 'bg-gradient-to-r from-amber-500 to-rose-600 text-white border-amber-200';
  }
  if (total >= 15) {
    return 'bg-amber-500 text-slate-950 border-amber-200';
  }
  const first = gems[0];
  return first ? GEM_CATALOG[first.type].badgeClass : 'bg-slate-700 text-white border-slate-400';
}

export function getTotalOwnedGemsCount(pouch: GemPouch): number {
  return Object.values(pouch).reduce((acc, qty) => acc + Math.max(0, qty), 0);
}
