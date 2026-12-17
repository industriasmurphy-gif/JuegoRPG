import {
  CharacterClassId,
  CharacterClassMeta,
  EquipmentSlot,
  EquippedGear,
  GameItem,
  ItemRarity,
  SubclassId,
} from '../types/game';

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  alas: 'Alas',
  casco: 'Casco',
  collar: 'Collar',
  pechera: 'Pechera',
  guantes: 'Guantes',
  grebas: 'Grebas / Pantalones',
  botas: 'Botas',
  anillo1: 'Manilla 1 (Izq.)',
  anillo2: 'Manilla 2 (Der.)',
  arma1: 'Arma 1 (Principal)',
  arma2: 'Arma 2 (Secundaria)',
};

export const SLOT_SHORT_LABELS: Record<EquipmentSlot, string> = {
  alas: 'Alas',
  casco: 'Casco',
  collar: 'Collar',
  pechera: 'Pechera',
  guantes: 'Guantes',
  grebas: 'Grebas',
  botas: 'Botas',
  anillo1: 'Manilla 1',
  anillo2: 'Manilla 2',
  arma1: 'Arma 1',
  arma2: 'Arma 2',
};

export const RARITY_META: Record<
  ItemRarity,
  { label: string; textClass: string; borderClass: string; bgClass: string }
> = {
  comun: {
    label: 'Común',
    textClass: 'text-slate-300',
    borderClass: 'border-slate-500/40',
    bgClass: 'bg-slate-800/70',
  },
  raro: {
    label: 'Raro',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/45',
    bgClass: 'bg-sky-950/60',
  },
  epico: {
    label: 'Épico',
    textClass: 'text-violet-300',
    borderClass: 'border-violet-400/50',
    bgClass: 'bg-violet-950/60',
  },
  mitico: {
    label: 'Mítico',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-400/65',
    bgClass: 'bg-amber-950/60',
  },
};

export const CHARACTER_CLASSES: CharacterClassMeta[] = [
  {
    id: 'sin_clase',
    name: 'Sin Clase',
    status: 'active',
    roleSummary: 'Aventurero libre sin restricciones de equipo inicial.',
  },
  {
    id: 'caballero',
    name: 'Caballero',
    status: 'upcoming',
    roleSummary: 'Espadas y combate cuerpo a cuerpo equilibrado.',
  },
  {
    id: 'tanque',
    name: 'Tanque',
    status: 'upcoming',
    roleSummary: 'Armadura pesada, escudos y alta defensa.',
  },
  {
    id: 'mago',
    name: 'Mago',
    status: 'upcoming',
    roleSummary: 'Báculos arcanos y hechizos de área.',
  },
  {
    id: 'arquero',
    name: 'Arquero',
    status: 'upcoming',
    roleSummary: 'Arcos largos, agilidad y ataques a distancia.',
  },
  {
    id: 'armero',
    name: 'Armero',
    status: 'upcoming',
    roleSummary: 'Armas de fuego, cañones y artillería táctica.',
  },
];

export const WINGS_REENCARNACION_1: GameItem = {
  id: 'alas_reencarnacion_1',
  name: 'Reencarnación 1',
  slot: 'alas',
  rarity: 'raro',
  visualStyle: 'reencarnacion_1',
  description:
    'Reliquia dual inicial con 1 ala de ángel a la izquierda y 1 ala de murciélago a la derecha. Permite levitar sobre el suelo con estadísticas iniciales de ascensión (sin aureola ni pentagrama).',
  stats: {
    hp: 90,
    sp: 70,
    atk: 40,
    def: 38,
    vel: 36,
  },
  effects: ['levitacion'],
  requiredClass: 'sin_clase',
};

export const WINGS_REENCARNACION_2: GameItem = {
  id: 'alas_reencarnacion_2',
  name: 'Reencarnación 2',
  slot: 'alas',
  rarity: 'epico',
  visualStyle: 'reencarnacion_2',
  description:
    'Reliquia dual intermedia con 2 alas de ángel a la izquierda y 2 alas de murciélago a la derecha. Otorga estadísticas superiores, levitación continua y una aureola blanca celestial que arde en rojo carmesí al derrotar enemigos (sin pentagrama en el piso).',
  stats: {
    hp: 170,
    sp: 130,
    atk: 75,
    def: 70,
    vel: 68,
  },
  effects: ['levitacion', 'aureola'],
  requiredClass: 'sin_clase',
};

export const WINGS_REENCARNACION_3: GameItem = {
  id: 'alas_reencarnacion_3',
  name: 'Reencarnación 3',
  slot: 'alas',
  rarity: 'mitico',
  visualStyle: 'reencarnacion_3',
  description:
    'Reliquia dual suprema con 3 alas de ángel a la izquierda y 3 alas de murciélago a la derecha. Incluye estadísticas míticas equivalentes a full gemas Nv. 15 en todos los atributos, levitación, aureola blanca que se tiñe de rojo al matar enemigos, pentagrama rúnico en el suelo y ojos azul claro luminosos.',
  stats: {
    hp: 255,
    sp: 195,
    atk: 110,
    def: 103,
    vel: 100,
  },
  effects: ['levitacion', 'aureola', 'pentagrama', 'ojos_celestes'],
  requiredClass: 'sin_clase',
};

export const RELIC_SENTINEL_HEART: GameItem = {
  id: 'collar_corazon_centinela',
  name: 'Corazón del Centinela',
  slot: 'collar',
  rarity: 'mitico',
  visualStyle: 'sentinel_heart_necklace',
  description:
    'Reliquia sagrada obsequiada por el Escudero Aldric tras rescatarlo de las sombras. Un cristal alba engastado en oro que resplandece sobre el pecho, otorgando inmensa vitalidad, ataque, velocidad de movimiento y golpe crítico.',
  stats: {
    hp: 165,
    sp: 120,
    atk: 68,
    def: 64,
    vel: 48,
    moveSpeed: 22,
    critPct: 28,
  },
  requiredClass: 'sin_clase',
};

export const ALL_REENCARNACION_WINGS: GameItem[] = [
  WINGS_REENCARNACION_1,
  WINGS_REENCARNACION_2,
  WINGS_REENCARNACION_3,
];

export const REENCARNACION_WINGS_BY_ID: Record<string, GameItem> = {
  [WINGS_REENCARNACION_1.id]: WINGS_REENCARNACION_1,
  [WINGS_REENCARNACION_2.id]: WINGS_REENCARNACION_2,
  [WINGS_REENCARNACION_3.id]: WINGS_REENCARNACION_3,
};

export function getReencarnacionTier(item?: GameItem | null): 0 | 1 | 2 | 3 {
  if (!item) return 0;
  if (item.id === WINGS_REENCARNACION_3.id || item.visualStyle === 'reencarnacion_3') return 3;
  if (item.id === WINGS_REENCARNACION_2.id || item.visualStyle === 'reencarnacion_2') return 2;
  if (item.id === WINGS_REENCARNACION_1.id || item.visualStyle === 'reencarnacion_1') return 1;
  return 0;
}

export function hasWingEffect(
  item: GameItem | null | undefined,
  effect: 'levitacion' | 'aureola' | 'pentagrama' | 'ojos_celestes',
): boolean {
  if (!item) return false;
  if (item.effects && item.effects.length > 0) {
    return item.effects.includes(effect);
  }
  const tier = getReencarnacionTier(item);
  if (effect === 'levitacion') return tier >= 1;
  if (effect === 'aureola') return tier >= 2;
  if (effect === 'pentagrama' || effect === 'ojos_celestes') return tier >= 3;
  return false;
}

const WING_EFFECT_LABELS: Record<'levitacion' | 'aureola' | 'pentagrama' | 'ojos_celestes', string> = {
  levitacion: 'Levitación',
  aureola: 'Aureola',
  pentagrama: 'Pentagrama',
  ojos_celestes: 'Ojos azul claro',
};

export function formatWingEffects(
  effects?: Array<'levitacion' | 'aureola' | 'pentagrama' | 'ojos_celestes'>,
): string {
  if (!effects || effects.length === 0) return '';
  return effects.map((e) => WING_EFFECT_LABELS[e] ?? '').filter(Boolean).join(' · ');
}

export const CROWN_KING_ARTHUR: GameItem = {
  id: 'corona_rey_arturo',
  name: 'Corona del Rey Arturo',
  slot: 'casco',
  rarity: 'mitico',
  visualStyle: 'arthur_gold_crown',
  description:
    'Corona legendaria de oro puro labrado con filigrana de flor de lis y medallones reales. Aumenta un +15% TODAS tus estadísticas actuales (Fuerza/ATK, Agilidad/VEL, HP, SP, Defensa y Crítico %) sobre la base que ya tiene tu personaje.',
  stats: {},
  statPercentBonus: 15,
  requiredClass: 'sin_clase',
};

export const CROWN_IMPERIAL_CRIMSON: GameItem = {
  id: 'corona_imperial_carmesi',
  name: 'Corona Imperial Carmesí',
  slot: 'casco',
  rarity: 'mitico',
  visualStyle: 'imperial_crimson_crown',
  description:
    'Corona imperial de oro y terciopelo carmesí real, coronada por arcos con perlas blancas, cruz de oro, rubíes y zafiros. Aumenta un +18% TODAS tus estadísticas actuales (Fuerza/ATK, Agilidad/VEL, HP, SP, Defensa y Crítico %) sobre la base que ya tiene tu personaje.',
  stats: {},
  statPercentBonus: 18,
  requiredClass: 'sin_clase',
};

export const ROYAL_CROWN_ITEM: GameItem = CROWN_KING_ARTHUR;
export const ALL_ROYAL_CROWNS: GameItem[] = [CROWN_KING_ARTHUR, CROWN_IMPERIAL_CRIMSON];

export function isRoyalCrownStyle(visualStyle?: string): boolean {
  return (
    visualStyle === 'arthur_gold_crown' ||
    visualStyle === 'imperial_crimson_crown' ||
    visualStyle === 'royal_crown_percent'
  );
}

export const STARTER_INVENTORY_ITEMS: GameItem[] = [
  CROWN_KING_ARTHUR,
  CROWN_IMPERIAL_CRIMSON,
  {
    id: 'gorra_veloz_morada',
    name: 'Gorra Veloz Morada',
    slot: 'casco',
    rarity: 'epico',
    visualStyle: 'purple_speed_cap',
    description:
      'Gorra morada invertida que transforma tu cabello en largo y morado al equiparla. Ligera y aerodinámica: solo otorga pura velocidad de movimiento.',
    stats: { vel: 35 },
    requiredClass: 'sin_clase',
  },
  {
    id: 'capucha_calavera_negra',
    name: 'Capucha de Calavera',
    slot: 'casco',
    rarity: 'epico',
    visualStyle: 'black_skull_hood',
    description:
      'Capucha negra gótica de tela oscura que cae hasta los hombros, rematada con una calavera tallada en el hombro derecho.',
    stats: { hp: 45, def: 16, atk: 12, vel: 8 },
    requiredClass: 'sin_clase',
  },
  {
    id: 'casco_viajero',
    name: 'Yelmo de Explorador',
    slot: 'casco',
    rarity: 'raro',
    visualStyle: 'iron_helm',
    description: 'Casco ligero de acero templado con cresta frontal para travesías iniciales.',
    stats: { hp: 35, def: 12 },
    requiredClass: 'sin_clase',
  },
  {
    id: 'pechera_alba',
    name: 'Coraza del Iniciado',
    slot: 'pechera',
    rarity: 'raro',
    visualStyle: 'steel_chest',
    description: 'Pechera reforzada con placas metálicas y hombreras balanceadas.',
    stats: { hp: 60, def: 20 },
    requiredClass: 'sin_clase',
  },
  {
    id: 'guantes_cuero',
    name: 'Guanteletes de Cuero',
    slot: 'guantes',
    rarity: 'comun',
    visualStyle: 'leather_gloves',
    description: 'Protección flexible para antebrazos y nudillos que mejora el agarre.',
    stats: { atk: 8, def: 6 },
    requiredClass: 'sin_clase',
  },
  {
    id: 'grebas_sendero',
    name: 'Grebas del Sendero',
    slot: 'grebas',
    rarity: 'comun',
    visualStyle: 'iron_greaves',
    description: 'Pantalones tácticos con placas en muslos y rodillas para terrenos irregulares.',
    stats: { hp: 30, def: 14 },
    requiredClass: 'sin_clase',
  },
  {
    id: 'botas_viento',
    name: 'Botas de Travesía',
    slot: 'botas',
    rarity: 'raro',
    visualStyle: 'travel_boots',
    description: 'Botas altas con hebillas de bronce que aportan estabilidad al correr y saltar.',
    stats: { def: 8, vel: 12 },
    requiredClass: 'sin_clase',
  },
  {
    id: 'espada_aprendiz',
    name: 'Espada de Acero Corto',
    slot: 'arma1',
    allowedSlots: ['arma1', 'arma2'],
    rarity: 'raro',
    visualStyle: 'steel_sword',
    description: 'Hoja equilibrada de una mano utilizable en cualquiera de los dos espacios de arma.',
    stats: { atk: 24 },
    requiredClass: 'sin_clase',
  },
  {
    id: 'escudo_roble',
    name: 'Escudo de Hierro y Roble',
    slot: 'arma2',
    allowedSlots: ['arma1', 'arma2'],
    rarity: 'comun',
    visualStyle: 'oak_shield',
    description: 'Escudo compacto con refuerzo metálico ideal para la mano secundaria.',
    stats: { def: 18, hp: 25 },
    requiredClass: 'sin_clase',
  },
  {
    id: 'daga_rastro',
    name: 'Daga Filo Sombrío',
    slot: 'arma2',
    allowedSlots: ['arma1', 'arma2'],
    rarity: 'epico',
    visualStyle: 'shadow_dagger',
    description: 'Daga veloz de doble filo compatible con ambas manos.',
    stats: { atk: 19, vel: 10 },
    requiredClass: 'sin_clase',
  },
];

export const EMPTY_EQUIPMENT: EquippedGear = {
  alas: null,
  casco: null,
  collar: null,
  pechera: null,
  guantes: null,
  grebas: null,
  botas: null,
  anillo1: null,
  anillo2: null,
  arma1: null,
  arma2: null,
};

function cloneItem(item: GameItem): GameItem {
  return {
    ...item,
    stats: { ...item.stats },
    allowedSlots: item.allowedSlots ? [...item.allowedSlots] : undefined,
    effects: item.effects ? [...item.effects] : undefined,
    socketedGems: item.socketedGems ? item.socketedGems.map((g) => ({ ...g })) : undefined,
    socketedGem: item.socketedGem ? { ...item.socketedGem } : undefined,
  };
}

export const FULL_GEM_TEST_ARMOR_SET: Record<
  'casco' | 'pechera' | 'guantes' | 'grebas' | 'botas',
  GameItem
> = {
  casco: {
    id: 'capucha_calavera_negra',
    name: 'Capucha de Calavera',
    slot: 'casco',
    rarity: 'epico',
    visualStyle: 'black_skull_hood',
    description:
      'Capucha negra gótica de tela oscura con calavera tallada en el hombro. Engarzada al máximo (Nv. 45).',
    stats: { hp: 45, def: 16, atk: 12, vel: 8 },
    requiredClass: 'sin_clase',
    socketedGems: [
      { type: 'defensa', level: 15 },
      { type: 'vitalidad', level: 15 },
      { type: 'espiritu', level: 15 },
    ],
  },
  pechera: {
    id: 'pechera_alba',
    name: 'Coraza del Iniciado',
    slot: 'pechera',
    rarity: 'epico',
    visualStyle: 'steel_chest',
    description:
      'Pechera reforzada con placas metálicas y hombreras balanceadas. Engarzada al máximo (Nv. 45).',
    stats: { hp: 60, def: 20 },
    requiredClass: 'sin_clase',
    socketedGems: [
      { type: 'defensa', level: 15 },
      { type: 'vitalidad', level: 15 },
      { type: 'espiritu', level: 15 },
    ],
  },
  guantes: {
    id: 'guantes_cuero',
    name: 'Guanteletes de Cuero',
    slot: 'guantes',
    rarity: 'epico',
    visualStyle: 'leather_gloves',
    description:
      'Protección flexible para antebrazos y nudillos que potencia fuerza y agilidad. Engarzada al máximo (Nv. 45).',
    stats: { atk: 8, def: 6 },
    requiredClass: 'sin_clase',
    socketedGems: [
      { type: 'fuerza', level: 15 },
      { type: 'agilidad', level: 15 },
      { type: 'vitalidad', level: 15 },
    ],
  },
  grebas: {
    id: 'grebas_sendero',
    name: 'Grebas del Sendero',
    slot: 'grebas',
    rarity: 'epico',
    visualStyle: 'iron_greaves',
    description:
      'Pantalones tácticos con placas en muslos y rodillas para combate intenso. Engarzada al máximo (Nv. 45).',
    stats: { hp: 30, def: 14 },
    requiredClass: 'sin_clase',
    socketedGems: [
      { type: 'defensa', level: 15 },
      { type: 'vitalidad', level: 15 },
      { type: 'espiritu', level: 15 },
    ],
  },
  botas: {
    id: 'botas_viento',
    name: 'Botas de Travesía',
    slot: 'botas',
    rarity: 'epico',
    visualStyle: 'travel_boots',
    description:
      'Botas altas con hebillas de bronce que aportan agilidad y estabilidad máxima. Engarzada al máximo (Nv. 45).',
    stats: { def: 8, vel: 12 },
    requiredClass: 'sin_clase',
    socketedGems: [
      { type: 'agilidad', level: 15 },
      { type: 'defensa', level: 15 },
      { type: 'vitalidad', level: 15 },
    ],
  },
};

export const FULL_GEM_CLASS_WEAPONS: GameItem[] = [
  {
    id: 'arma_clase_caballero',
    name: 'Mandoble del Juramento (Caballero)',
    slot: 'arma1',
    allowedSlots: ['arma1', 'arma2'],
    rarity: 'mitico',
    visualStyle: 'knight_greatsword',
    description:
      'Espada larga de Caballero con 3 gemas Nv. 15 (Fuerza, Agilidad y Vitalidad · Total Nv. 45).',
    stats: { atk: 42, hp: 35 },
    requiredClass: 'caballero',
    socketedGems: [
      { type: 'fuerza', level: 15 },
      { type: 'agilidad', level: 15 },
      { type: 'vitalidad', level: 15 },
    ],
  },
  {
    id: 'arma_clase_tanque',
    name: 'Escudo Bastión Óseo (Tanque)',
    slot: 'arma2',
    allowedSlots: ['arma1', 'arma2'],
    rarity: 'mitico',
    visualStyle: 'tank_tower_shield',
    description:
      'Gran escudo torre de Tanque con 3 gemas Nv. 15 (Defensa, Vitalidad y Espíritu · Total Nv. 45).',
    stats: { def: 38, hp: 85, atk: 14 },
    requiredClass: 'tanque',
    socketedGems: [
      { type: 'defensa', level: 15 },
      { type: 'vitalidad', level: 15 },
      { type: 'espiritu', level: 15 },
    ],
  },
  {
    id: 'arma_clase_mago',
    name: 'Báculo del Abismo Arcano (Mago)',
    slot: 'arma1',
    allowedSlots: ['arma1', 'arma2'],
    rarity: 'mitico',
    visualStyle: 'mage_staff',
    description:
      'Cetro rúnico de Mago con 3 gemas Nv. 15 (Fuerza, Espíritu y Vitalidad · Total Nv. 45).',
    stats: { atk: 36, sp: 95 },
    requiredClass: 'mago',
    socketedGems: [
      { type: 'fuerza', level: 15 },
      { type: 'espiritu', level: 15 },
      { type: 'vitalidad', level: 15 },
    ],
  },
  {
    id: 'arma_clase_arquero',
    name: 'Arco del Viento Sombrío (Arquero)',
    slot: 'arma1',
    allowedSlots: ['arma1', 'arma2'],
    rarity: 'mitico',
    visualStyle: 'archer_bow',
    description:
      'Arco recurvado de Arquero con 4 gemas Nv. 15 (Agilidad, Fuerza, Vitalidad y Crítico % · Excepción Nv. 60 sin límite de 100%).',
    stats: { atk: 34, vel: 18, critPct: 35 },
    requiredClass: 'arquero',
    socketedGems: [
      { type: 'agilidad', level: 15 },
      { type: 'fuerza', level: 15 },
      { type: 'vitalidad', level: 15 },
      { type: 'critico', level: 15 },
    ],
  },
  {
    id: 'arma_clase_armero',
    name: 'Rifle de Pólvora Rúnica (Armero)',
    slot: 'arma1',
    allowedSlots: ['arma1', 'arma2'],
    rarity: 'mitico',
    visualStyle: 'gunner_rifle',
    description:
      'Rifle rúnico de Armero con 4 gemas Nv. 15 (Fuerza, Agilidad, Vitalidad y Velocidad de Movimiento · Excepción Nv. 60).',
    stats: { atk: 38, vel: 14, def: 10, moveSpeed: 25 },
    requiredClass: 'armero',
    socketedGems: [
      { type: 'fuerza', level: 15 },
      { type: 'agilidad', level: 15 },
      { type: 'vitalidad', level: 15 },
      { type: 'velocidad_movimiento', level: 15 },
    ],
  },
];

export function isShieldVisual(visualStyle?: string): boolean {
  return visualStyle === 'oak_shield' || visualStyle === 'tank_tower_shield';
}

export function isTankGreatswordVisual(visualStyle?: string): boolean {
  return visualStyle === 'tank_greatsword';
}

export function isKnightBladeVisual(visualStyle?: string): boolean {
  return (
    visualStyle === 'knight_greatsword' ||
    visualStyle === 'steel_sword' ||
    visualStyle === 'shadow_dagger'
  );
}

export function isSwordOrDaggerVisual(visualStyle?: string): boolean {
  return isKnightBladeVisual(visualStyle) || isTankGreatswordVisual(visualStyle);
}

export function isDualHandSubclass(subclass?: SubclassId | null): boolean {
  return (
    subclass === 'caballero_escudero' ||
    subclass === 'caballero_dual' ||
    subclass === 'tanque_coloso'
  );
}

export function getEffectiveRequiredClass(item: GameItem): CharacterClassId {
  // Universal items: wings, Royal Crowns, Aegis futuristic set, Sentinel Heart relic, trial loaners
  if (
    item.slot === 'alas' ||
    isRoyalCrownStyle(item.visualStyle) ||
    item.visualStyle.startsWith('futuristic_') ||
    item.visualStyle === 'sentinel_heart_necklace' ||
    item.id.startsWith('trial_loaner_') ||
    item.id.startsWith('arma_prestamo_')
  ) {
    return 'sin_clase';
  }

  if (item.requiredClass && item.requiredClass !== 'sin_clase') {
    return item.requiredClass;
  }

  // Infer true class for legacy items bought/saved before strict class locks
  const id = item.id.toLowerCase();
  if (/^(shop_)?cab_|_caballero\b|^arma_clase_caballero/.test(id)) return 'caballero';
  if (/^(shop_)?tan_|_tanque\b|^arma_clase_tanque/.test(id)) return 'tanque';
  if (/^(shop_)?mag_|_mago\b|^arma_clase_mago/.test(id)) return 'mago';
  if (/^(shop_)?arq_|_arquero\b|^arma_clase_arquero/.test(id)) return 'arquero';
  if (/^(shop_)?arm_|_armero\b|^arma_clase_armero/.test(id)) return 'armero';

  // Visual style fallback for class-exclusive weapons & jewelry
  switch (item.visualStyle) {
    case 'knight_greatsword':
    case 'steel_sword':
    case 'shadow_dagger':
    case 'crimson_necklace':
    case 'crimson_ring':
      return 'caballero';
    case 'tank_tower_shield':
    case 'tank_greatsword':
    case 'oak_shield':
    case 'guardian_necklace':
    case 'bastion_ring':
      return 'tanque';
    case 'mage_staff':
    case 'arcane_necklace':
    case 'arcane_ring':
      return 'mago';
    case 'archer_bow':
    case 'wind_necklace':
    case 'wind_ring':
      return 'arquero';
    case 'gunner_rifle':
    case 'gunner_necklace':
    case 'runic_ring':
      return 'armero';
    default:
      return 'sin_clase';
  }
}

const CLASS_LABEL_MAP: Record<CharacterClassId, string> = {
  sin_clase: 'Sin Clase',
  caballero: 'Caballero',
  tanque: 'Tanque',
  mago: 'Mago',
  arquero: 'Arquero',
  armero: 'Armero',
};

/**
 * Single source of truth for whether a character (with their class + optional subclass)
 * can equip an item, and optionally whether it can be equipped in a specific weapon hand
 * alongside currently equipped gear. Returns null if allowed, or a concise Spanish reason if locked.
 */
export function getItemEquipLockReason(
  item: GameItem,
  characterClass: CharacterClassId,
  subclass?: SubclassId | null,
  targetSlot?: EquipmentSlot,
  equippedGear?: EquippedGear,
): string | null {
  // Trial loaner weapons are always equippable during trials
  if (item.id.startsWith('arma_prestamo_') || item.id.startsWith('trial_loaner_')) {
    return null;
  }

  const req = getEffectiveRequiredClass(item);
  const isWeaponSlot = item.slot === 'arma1' || item.slot === 'arma2';

  // Non-weapon items (armor, jewelry, wings): standard class rule
  if (!isWeaponSlot) {
    if (req !== 'sin_clase' && req !== characterClass) {
      return `Requiere clase ${CLASS_LABEL_MAP[req]}`;
    }
    return null;
  }

  const shield = isShieldVisual(item.visualStyle);
  const tankSword = isTankGreatswordVisual(item.visualStyle);
  const knightBlade = isKnightBladeVisual(item.visualStyle);

  // Starter items before selecting a base class
  if (characterClass === 'sin_clase') {
    if (item.requiredClass === 'sin_clase') {
      return null;
    }
    return `Requiere clase ${CLASS_LABEL_MAP[req]}`;
  }

  // Caballero & Caballero subclasses
  if (characterClass === 'caballero') {
    if (tankSword) {
      return 'Exclusiva de Tanque (Titán de la Espada)';
    }
    if (shield) {
      if (subclass !== 'caballero_escudero') {
        return 'Requiere subclase Paladín del Juramento (Valerius)';
      }
    } else if (!knightBlade && req !== 'sin_clase' && req !== 'caballero') {
      return `Requiere clase ${CLASS_LABEL_MAP[req]}`;
    }

    // Dual-hand slot pairing check
    if (equippedGear && (targetSlot === 'arma1' || targetSlot === 'arma2')) {
      const otherSlot: EquipmentSlot = targetSlot === 'arma1' ? 'arma2' : 'arma1';
      const otherItem = equippedGear[otherSlot];
      if (otherItem && otherItem.id !== item.id) {
        if (!subclass) {
          return 'Desbloquea una subclase de Caballero con Valerius para usar doble mano';
        }
        const otherShield = isShieldVisual(otherItem.visualStyle);
        if (subclass === 'caballero_escudero') {
          if (shield && otherShield) return 'No puedes equipar dos escudos a la vez';
          if (!shield && !otherShield) return 'Paladín del Juramento usa Espada + Escudo (no doble espada)';
        } else if (subclass === 'caballero_dual') {
          if (shield || otherShield) return 'Maestro de Hojas Gemelas usa Doble Espada (sin escudo)';
        }
      }
    }
    return null;
  }

  // Tanque & Tanque subclass
  if (characterClass === 'tanque') {
    if (tankSword || knightBlade) {
      if (subclass !== 'tanque_coloso') {
        return 'Requiere subclase Titán de la Espada (Valerius)';
      }
    } else if (!shield && req !== 'sin_clase' && req !== 'tanque') {
      return `Requiere clase ${CLASS_LABEL_MAP[req]}`;
    }

    if (equippedGear && (targetSlot === 'arma1' || targetSlot === 'arma2')) {
      const otherSlot: EquipmentSlot = targetSlot === 'arma1' ? 'arma2' : 'arma1';
      const otherItem = equippedGear[otherSlot];
      if (otherItem && otherItem.id !== item.id) {
        if (subclass !== 'tanque_coloso') {
          return 'Desbloquea Titán de la Espada con Valerius para usar Espada + Escudo';
        }
        const otherShield = isShieldVisual(otherItem.visualStyle);
        if (shield && otherShield) return 'No puedes equipar dos escudos a la vez';
        if (!shield && !otherShield) return 'Titán de la Espada usa Espada + Escudo (no doble espada)';
      }
    }
    return null;
  }

  // Mago, Arquero, Armero: strict base class weapons (single hand)
  if (req !== 'sin_clase' && req !== characterClass) {
    return `Requiere clase ${CLASS_LABEL_MAP[req]}`;
  }
  return null;
}

/**
 * Determines the ideal weapon slot when clicking "Equipar" on a weapon/shield,
 * taking into account dual-hand subclasses so Sword + Shield or Dual Swords equip cleanly.
 */
export function resolveWeaponEquipSlot(
  item: GameItem,
  equippedGear: EquippedGear,
  characterClass: CharacterClassId,
  subclass?: SubclassId | null,
  preferredSlot?: EquipmentSlot,
): { targetSlot: EquipmentSlot; clearOtherHand: boolean } {
  const shield = isShieldVisual(item.visualStyle);

  // Dual-hand subclasses
  if (
    (characterClass === 'caballero' && subclass === 'caballero_escudero') ||
    (characterClass === 'tanque' && subclass === 'tanque_coloso')
  ) {
    // Sword + Shield pairing: swords always go in arma1 (right hand), shields in arma2 (left hand)
    if (shield) {
      const clearOther = Boolean(equippedGear.arma1 && isShieldVisual(equippedGear.arma1.visualStyle));
      return { targetSlot: 'arma2', clearOtherHand: clearOther };
    }
    const clearOther = Boolean(equippedGear.arma2 && !isShieldVisual(equippedGear.arma2.visualStyle));
    return { targetSlot: 'arma1', clearOtherHand: clearOther };
  }

  if (characterClass === 'caballero' && subclass === 'caballero_dual') {
    if (preferredSlot === 'arma1' || preferredSlot === 'arma2') {
      return { targetSlot: preferredSlot, clearOtherHand: false };
    }
    if (!equippedGear.arma1) return { targetSlot: 'arma1', clearOtherHand: false };
    if (!equippedGear.arma2) return { targetSlot: 'arma2', clearOtherHand: false };
    return { targetSlot: 'arma1', clearOtherHand: false };
  }

  // Single-hand classes (no dual-hand subclass unlocked): equip in item's natural hand & clear other hand
  const naturalSlot: EquipmentSlot = shield ? 'arma2' : 'arma1';
  return { targetSlot: naturalSlot, clearOtherHand: true };
}

export function createFullGemTestEquipment(): EquippedGear {
  return {
    alas: null,
    casco: cloneItem(FULL_GEM_TEST_ARMOR_SET.casco),
    collar: null,
    pechera: cloneItem(FULL_GEM_TEST_ARMOR_SET.pechera),
    guantes: cloneItem(FULL_GEM_TEST_ARMOR_SET.guantes),
    grebas: cloneItem(FULL_GEM_TEST_ARMOR_SET.grebas),
    botas: cloneItem(FULL_GEM_TEST_ARMOR_SET.botas),
    anillo1: null,
    anillo2: null,
    arma1: cloneItem(FULL_GEM_CLASS_WEAPONS[0]),
    arma2: null,
  };
}

export function createFullGemTestInventory(): GameItem[] {
  return FULL_GEM_CLASS_WEAPONS.slice(1).map(cloneItem);
}

