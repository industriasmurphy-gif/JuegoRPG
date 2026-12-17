import {
  CharacterClassId,
  ClassQuestState,
  GameItem,
  ItemStats,
  PermanentStats,
  PlayableClassId,
  SubclassId,
} from '../types/game';

export interface ClassTrialDefinition {
  classId: PlayableClassId;
  displayName: string;
  alias: string;
  tagline: string;
  questTitle: string;
  questDescription: string;
  enemyName: string;
  enemyMaxHp: number;
  enemyAccentHex: number;
  targetKills: number;
  rewardGold: number;
  rewardStats: ItemStats;
  trialLoanerWeapon: GameItem;
  weaponDrop: GameItem;
  accentTextClass: string;
  accentBorderClass: string;
  accentBgClass: string;
}

export const EMPTY_PERMANENT_STATS: PermanentStats = {
  hp: 0,
  sp: 0,
  atk: 0,
  def: 0,
  vel: 0,
};

export const PLAYABLE_CLASS_ORDER: PlayableClassId[] = [
  'caballero',
  'tanque',
  'mago',
  'arquero',
  'armero',
];

export const CLASS_TRIALS: Record<PlayableClassId, ClassTrialDefinition> = {
  caballero: {
    classId: 'caballero',
    displayName: 'Caballero',
    alias: 'Guerrero',
    tagline: 'Maestra de la espada y golpes contundentes cuerpo a cuerpo.',
    questTitle: 'Prueba de la Hoja Inquebrantable',
    questDescription:
      'Cruza el portal de la Cripta de Pruebas y derrota a 3 Espectros del Juramento. Sueltan tu Mandoble de Caballero. Luego vuelve por el portal y reporta al Maestro de Clases.',
    enemyName: 'Espectro del Juramento',
    enemyMaxHp: 280,
    enemyAccentHex: 0xf43f5e,
    targetKills: 3,
    rewardGold: 25000,
    rewardStats: { atk: 24, hp: 90, def: 10 },
    trialLoanerWeapon: {
      id: 'arma_prestamo_caballero',
      name: 'Mandoble de Prueba (Misión)',
      slot: 'arma1',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'raro',
      visualStyle: 'knight_greatsword',
      description:
        'Mandoble prestado por el Maestro Valerius para la prueba de Caballero. Se retirará al completar la misión.',
      stats: { atk: 26, hp: 15 },
      requiredClass: 'sin_clase',
    },
    weaponDrop: {
      id: 'arma_clase_caballero',
      name: 'Mandoble del Juramento',
      slot: 'arma1',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'epico',
      visualStyle: 'knight_greatsword',
      description:
        'Espada larga forjada para Caballeros, arrebatada a los Espectros del Juramento en la Cripta.',
      stats: { atk: 42, hp: 35 },
      requiredClass: 'caballero',
    },
    accentTextClass: 'text-rose-300',
    accentBorderClass: 'border-rose-500/55',
    accentBgClass: 'bg-rose-950/45',
  },
  tanque: {
    classId: 'tanque',
    displayName: 'Tanque',
    alias: 'Vanguardia',
    tagline: 'Baluarte invencible de resistencia máxima y defensa férrea.',
    questTitle: 'Muralla de las Cenizas',
    questDescription:
      'Atraviesa el portal hacia la Cripta de Pruebas y doblega a 3 Centinelas Óseos. Al caer dejan el Escudo Bastión Óseo. Regresa por el portal para reclamar tu ascenso.',
    enemyName: 'Centinela Óseo',
    enemyMaxHp: 320,
    enemyAccentHex: 0x38bdf8,
    targetKills: 3,
    rewardGold: 25000,
    rewardStats: { hp: 165, def: 28, atk: 10 },
    trialLoanerWeapon: {
      id: 'arma_prestamo_tanque',
      name: 'Escudo de Prueba (Misión)',
      slot: 'arma2',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'raro',
      visualStyle: 'tank_tower_shield',
      description:
        'Escudo torre prestado por el Maestro Valerius para la prueba de Tanque. Se retirará al completar la misión.',
      stats: { def: 22, hp: 40, atk: 8 },
      requiredClass: 'sin_clase',
    },
    weaponDrop: {
      id: 'arma_clase_tanque',
      name: 'Escudo Bastión Óseo',
      slot: 'arma2',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'epico',
      visualStyle: 'tank_tower_shield',
      description:
        'Gran escudo torre de acero sombrío y refuerzos dorados, reliquia exclusiva de los Tanques.',
      stats: { def: 38, hp: 85, atk: 14 },
      requiredClass: 'tanque',
    },
    accentTextClass: 'text-sky-300',
    accentBorderClass: 'border-sky-500/55',
    accentBgClass: 'bg-sky-950/45',
  },
  mago: {
    classId: 'mago',
    displayName: 'Mago',
    alias: 'Arcanista',
    tagline: 'Canaliza energía espiritual y poder devastador del abismo.',
    questTitle: 'Sello del Abismo Arcano',
    questDescription:
      'Ingresa al portal dimensional y purga a 3 Sombras Rúnicas en la Cripta de Pruebas. Sueltan el Báculo del Abismo Arcano. Vuelve por el portal para completar tu ascenso.',
    enemyName: 'Sombra Rúnica',
    enemyMaxHp: 270,
    enemyAccentHex: 0xc084fc,
    targetKills: 3,
    rewardGold: 28000,
    rewardStats: { sp: 145, atk: 26, hp: 65 },
    trialLoanerWeapon: {
      id: 'arma_prestamo_mago',
      name: 'Báculo de Prueba (Misión)',
      slot: 'arma1',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'raro',
      visualStyle: 'mage_staff',
      description:
        'Báculo arcano prestado por el Maestro Valerius para la prueba de Mago. Se retirará al completar la misión.',
      stats: { atk: 22, sp: 50 },
      requiredClass: 'sin_clase',
    },
    weaponDrop: {
      id: 'arma_clase_mago',
      name: 'Báculo del Abismo Arcano',
      slot: 'arma1',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'epico',
      visualStyle: 'mage_staff',
      description:
        'Cetro rúnico coronado con un cristal violeta flotante que amplifica el poder espiritual del Mago.',
      stats: { atk: 36, sp: 95 },
      requiredClass: 'mago',
    },
    accentTextClass: 'text-violet-300',
    accentBorderClass: 'border-violet-500/55',
    accentBgClass: 'bg-violet-950/45',
  },
  arquero: {
    classId: 'arquero',
    displayName: 'Arquero',
    alias: 'Tirador',
    tagline: 'Agilidad veloz, reflejos letales y ataques fulminantes.',
    questTitle: 'Cacería del Viento Sombrío',
    questDescription:
      'Cruza el portal y abate a 3 Acechadores Espectrales en la Cripta de Pruebas. Al derrotarlos obtendrás el Arco del Viento Sombrío. Regresa por el portal para ascender.',
    enemyName: 'Acechador Espectral',
    enemyMaxHp: 265,
    enemyAccentHex: 0x34d399,
    targetKills: 3,
    rewardGold: 26000,
    rewardStats: { vel: 24, atk: 22, hp: 60 },
    trialLoanerWeapon: {
      id: 'arma_prestamo_arquero',
      name: 'Arco de Prueba (Misión)',
      slot: 'arma1',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'raro',
      visualStyle: 'archer_bow',
      description:
        'Arco recurvado prestado por el Maestro Valerius para la prueba de Arquero. Se retirará al completar la misión.',
      stats: { atk: 22, vel: 10 },
      requiredClass: 'sin_clase',
    },
    weaponDrop: {
      id: 'arma_clase_arquero',
      name: 'Arco del Viento Sombrío',
      slot: 'arma1',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'epico',
      visualStyle: 'archer_bow',
      description:
        'Arco largo recurvado de madera nocturna con cuerda luminosa, forjado para Arqueros y Tiradores.',
      stats: { atk: 34, vel: 18 },
      requiredClass: 'arquero',
    },
    accentTextClass: 'text-emerald-300',
    accentBorderClass: 'border-emerald-500/55',
    accentBgClass: 'bg-emerald-950/45',
  },
  armero: {
    classId: 'armero',
    displayName: 'Armero',
    alias: 'Artillero',
    tagline: 'Dominio táctico de armas forjadas, ataque y control equilibrado.',
    questTitle: 'Forja de Combate Táctico',
    questDescription:
      'Entra al portal y desmantela a 3 Autómatas de la Cripta. Al destruirlos sueltan el Rifle de Pólvora Rúnica. Retorna por el portal para validar tu maestría.',
    enemyName: 'Autómata de la Cripta',
    enemyMaxHp: 295,
    enemyAccentHex: 0xfbbf24,
    targetKills: 3,
    rewardGold: 26000,
    rewardStats: { atk: 20, def: 16, vel: 14, hp: 55 },
    trialLoanerWeapon: {
      id: 'arma_prestamo_armero',
      name: 'Rifle de Prueba (Misión)',
      slot: 'arma1',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'raro',
      visualStyle: 'gunner_rifle',
      description:
        'Rifle táctico prestado por el Maestro Valerius para la prueba de Armero. Se retirará al completar la misión.',
      stats: { atk: 24, vel: 8, def: 6 },
      requiredClass: 'sin_clase',
    },
    weaponDrop: {
      id: 'arma_clase_armero',
      name: 'Rifle de Pólvora Rúnica',
      slot: 'arma1',
      allowedSlots: ['arma1', 'arma2'],
      rarity: 'epico',
      visualStyle: 'gunner_rifle',
      description:
        'Arma de fuego de cañón largo reforzado con runas de bronce, diseñada exclusivamente para Armeros.',
      stats: { atk: 38, vel: 14, def: 10 },
      requiredClass: 'armero',
    },
    accentTextClass: 'text-amber-300',
    accentBorderClass: 'border-amber-500/55',
    accentBgClass: 'bg-amber-950/45',
  },
};

export const TRIAL_LOANER_WEAPON_IDS = new Set<string>(
  PLAYABLE_CLASS_ORDER.map((id) => CLASS_TRIALS[id].trialLoanerWeapon.id),
);

export function isTrialLoanerWeapon(item?: GameItem | null): boolean {
  return Boolean(item && TRIAL_LOANER_WEAPON_IDS.has(item.id));
}

export interface SubclassTrialDefinition {
  subclassId: SubclassId;
  parentClass: PlayableClassId;
  displayName: string;
  shortRole: string;
  tagline: string;
  unlockSummary: string;
  questTitle: string;
  questDescription: string;
  enemyName: string;
  monsterLevel: number;
  enemyAccentHex: number;
  targetKills: number;
  rewardGold: number;
  rewardStats: ItemStats;
  accentTextClass: string;
  accentBorderClass: string;
  accentBgClass: string;
}

export const SUBCLASS_TRIALS: Record<SubclassId, SubclassTrialDefinition> = {
  caballero_escudero: {
    subclassId: 'caballero_escudero',
    parentClass: 'caballero',
    displayName: 'Paladín del Juramento',
    shortRole: 'Espada + Escudo',
    tagline: 'Habilita Doble Mano: empuña una Espada en una mano y un Escudo en la otra.',
    unlockSummary: 'Desbloquea Espada + Escudo simultáneos (incluye escudos de Tanque).',
    questTitle: 'Juramento del Baluarte',
    questDescription:
      'Misión secundaria exclusiva de Caballero. Cruza el portal de la Cripta de Pruebas y derrota a 4 Guardias del Bastión (Nv. 10) para dominar el combate de Espada y Escudo.',
    enemyName: 'Guardia del Bastión',
    monsterLevel: 10,
    enemyAccentHex: 0x38bdf8,
    targetKills: 4,
    rewardGold: 35000,
    rewardStats: { def: 24, hp: 120, atk: 14 },
    accentTextClass: 'text-sky-300',
    accentBorderClass: 'border-sky-400/60',
    accentBgClass: 'bg-sky-950/45',
  },
  caballero_dual: {
    subclassId: 'caballero_dual',
    parentClass: 'caballero',
    displayName: 'Maestro de Hojas Gemelas',
    shortRole: 'Doble Espada',
    tagline: 'Habilita Doble Espada: empuña dos espadas o dagas al mismo tiempo.',
    unlockSummary: 'Desbloquea Doble Espada en ambas manos para un daño cuerpo a cuerpo letal.',
    questTitle: 'Danza de las Dos Hojas',
    questDescription:
      'Misión secundaria exclusiva de Caballero. Entra a la Cripta de Pruebas y vence a 4 Duelistas Espectrales (Nv. 10) para despertar el arte de las Hojas Gemelas.',
    enemyName: 'Duelista Espectral',
    monsterLevel: 10,
    enemyAccentHex: 0xf43f5e,
    targetKills: 4,
    rewardGold: 35000,
    rewardStats: { atk: 30, vel: 20, hp: 70 },
    accentTextClass: 'text-rose-300',
    accentBorderClass: 'border-rose-400/60',
    accentBgClass: 'bg-rose-950/45',
  },
  tanque_coloso: {
    subclassId: 'tanque_coloso',
    parentClass: 'tanque',
    displayName: 'Titán de la Espada',
    shortRole: 'Gran Espada + Escudo',
    tagline: 'Permite al Tanque empuñar Espadas de Caballero y Grandes Espadas de Tanque junto a su escudo.',
    unlockSummary: 'Desbloquea Espadas de Caballero y Grandes Espadas de Tanque en mano principal + Escudo.',
    questTitle: 'Forja del Coloso',
    questDescription:
      'Misión secundaria exclusiva de Tanque. Ingresa a la Cripta de Pruebas y abate a 4 Colosos de Acero (Nv. 10) para dominar las Grandes Espadas junto a tu escudo.',
    enemyName: 'Coloso de Acero',
    monsterLevel: 10,
    enemyAccentHex: 0x0ea5e9,
    targetKills: 4,
    rewardGold: 38000,
    rewardStats: { atk: 28, hp: 140, def: 20 },
    accentTextClass: 'text-cyan-300',
    accentBorderClass: 'border-cyan-400/60',
    accentBgClass: 'bg-cyan-950/45',
  },
};

export function getSubclassesForClass(classId: CharacterClassId): SubclassTrialDefinition[] {
  return Object.values(SUBCLASS_TRIALS).filter((sc) => sc.parentClass === classId);
}

export function getSubclassDisplayName(subclassId?: SubclassId | null): string {
  if (!subclassId) return '';
  return SUBCLASS_TRIALS[subclassId]?.displayName ?? '';
}

export function createQuestFromClass(classId: PlayableClassId): ClassQuestState {
  const def = CLASS_TRIALS[classId];
  return {
    classId,
    monsterLevel: 1,
    enemyAccentHex: def.enemyAccentHex,
    title: def.questTitle,
    enemyName: def.enemyName,
    progress: 0,
    target: def.targetKills,
    rewardGold: def.rewardGold,
    rewardStats: { ...def.rewardStats },
  };
}

export function createQuestFromSubclass(subclassId: SubclassId): ClassQuestState {
  const def = SUBCLASS_TRIALS[subclassId];
  return {
    classId: def.parentClass,
    subclassId,
    monsterLevel: def.monsterLevel,
    enemyAccentHex: def.enemyAccentHex,
    title: def.questTitle,
    enemyName: def.enemyName,
    progress: 0,
    target: def.targetKills,
    rewardGold: def.rewardGold,
    rewardStats: { ...def.rewardStats },
  };
}

export function getClassDisplayName(classId: CharacterClassId): string {
  if (classId === 'sin_clase') return 'Sin Clase';
  const trial = CLASS_TRIALS[classId];
  return trial ? trial.displayName : 'Sin Clase';
}

export function formatStatRewards(stats: ItemStats): string[] {
  const parts: string[] = [];
  if (stats.hp) parts.push(`+${stats.hp} HP`);
  if (stats.sp) parts.push(`+${stats.sp} SP`);
  if (stats.atk) parts.push(`+${stats.atk} ATQ`);
  if (stats.def) parts.push(`+${stats.def} DEF`);
  if (stats.vel) parts.push(`+${stats.vel} VEL`);
  return parts;
}
