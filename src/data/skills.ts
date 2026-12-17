import { GameItem, PlayableClassId, SkillDefinition } from '../types/game';

/**
 * 3 unlockable class skill books per playable class (15 active skills)
 * + 1 Epic 4th Ultimate Skill unlocked upon completing Reencarnación 3!
 */
export const CLASS_SKILLS: Record<PlayableClassId, [SkillDefinition, SkillDefinition, SkillDefinition]> = {
  arquero: [
    {
      id: 'arquero_flecha_precision',
      slotIndex: 1,
      classId: 'arquero',
      name: 'Flecha de Precisión',
      shortLabel: 'Crit +20%',
      bookName: 'Libro I: Flecha de Precisión',
      description:
        'Concentra el aura del cazador y dispara un tiro sónico que otorga +20% de probabilidad de crítico durante 20 s. Enfriamiento: 30 s.',
      cooldownSec: 30,
      durationSec: 20,
      critBonusPct: 20,
      hitCount: 1,
      damageMult: 1.45,
      accentColor: '#38bdf8',
      kind: 'buff_crit',
    },
    {
      id: 'arquero_flecha_lentitud',
      slotIndex: 2,
      classId: 'arquero',
      name: 'Flecha de Lentitud',
      shortLabel: 'Lentitud',
      bookName: 'Libro II: Flecha de Lentitud',
      description:
        'Dispara una flecha de escarcha que reduce la velocidad de carrera del enemigo un 55% durante 8 s. Enfriamiento: 10 s.',
      cooldownSec: 10,
      durationSec: 8,
      slowPct: 55,
      hitCount: 1,
      damageMult: 1.25,
      accentColor: '#67e8f9',
      kind: 'slow',
    },
    {
      id: 'arquero_triple_incendiaria',
      slotIndex: 3,
      classId: 'arquero',
      name: 'Triple Flecha Incendiaria',
      shortLabel: '3x Fuego',
      bookName: 'Libro III: Triple Flecha Incendiaria',
      description:
        'Lanza 3 flechas ardientes que incendian al enemigo por 15 s. La quemadura inflige cada segundo daño escalado al golpe crítico actual de tu personaje. Enfriamiento: 22 s.',
      cooldownSec: 22,
      burnDurationSec: 15,
      hitCount: 3,
      damageMult: 0.95,
      accentColor: '#fb923c',
      kind: 'burn_triple',
    },
  ],
  caballero: [
    {
      id: 'caballero_filo_alba',
      slotIndex: 1,
      classId: 'caballero',
      name: 'Filo del Alba',
      shortLabel: 'Crit +20%',
      bookName: 'Libro I: Filo del Alba',
      description:
        'Alza la espada rodeándola de luz dorada para ganar +20% de crítico durante 20 s y lanzar un tajo radiante. Enfriamiento: 30 s.',
      cooldownSec: 30,
      durationSec: 20,
      critBonusPct: 20,
      hitCount: 1,
      damageMult: 1.5,
      accentColor: '#fbbf24',
      kind: 'buff_crit',
    },
    {
      id: 'caballero_tajo_glacial',
      slotIndex: 2,
      classId: 'caballero',
      name: 'Tajo Paralizante',
      shortLabel: 'Lentitud',
      bookName: 'Libro II: Tajo Paralizante',
      description:
        'Corte horizontal con onda gélida que ralentiza la velocidad del enemigo un 55% durante 8 s. Enfriamiento: 10 s.',
      cooldownSec: 10,
      durationSec: 8,
      slowPct: 55,
      hitCount: 1,
      damageMult: 1.35,
      accentColor: '#38bdf8',
      kind: 'slow',
    },
    {
      id: 'caballero_lluvia_carmesi',
      slotIndex: 3,
      classId: 'caballero',
      name: 'Torbellino Carmesí',
      shortLabel: '3x Llama',
      bookName: 'Libro III: Torbellino Carmesí',
      description:
        'Desata 3 cortes giratorios en llamas que queman al enemigo durante 15 s usando tu daño crítico real. Enfriamiento: 22 s.',
      cooldownSec: 22,
      burnDurationSec: 15,
      hitCount: 3,
      damageMult: 1.0,
      accentColor: '#f43f5e',
      kind: 'burn_triple',
    },
  ],
  tanque: [
    {
      id: 'tanque_egida_solar',
      slotIndex: 1,
      classId: 'tanque',
      name: 'Égida Solar',
      shortLabel: 'Crit +20%',
      bookName: 'Libro I: Égida Solar',
      description:
        'Activa un aura de bastión que aumenta tu crítico +20% por 20 s y libera una onda protectora. Enfriamiento: 30 s.',
      cooldownSec: 30,
      durationSec: 20,
      critBonusPct: 20,
      hitCount: 1,
      damageMult: 1.4,
      accentColor: '#facc15',
      kind: 'buff_crit',
    },
    {
      id: 'tanque_onda_sismica',
      slotIndex: 2,
      classId: 'tanque',
      name: 'Onda Sísmica',
      shortLabel: 'Lentitud',
      bookName: 'Libro II: Onda Sísmica',
      description:
        'Golpea el suelo con el escudo generando un temblor que ralentiza a los enemigos un 60% durante 8 s. Enfriamiento: 10 s.',
      cooldownSec: 10,
      durationSec: 8,
      slowPct: 60,
      hitCount: 1,
      damageMult: 1.3,
      accentColor: '#60a5fa',
      kind: 'slow',
    },
    {
      id: 'tanque_embestida_ardiente',
      slotIndex: 3,
      classId: 'tanque',
      name: 'Embestida Ígnea',
      shortLabel: '3x Fuego',
      bookName: 'Libro III: Embestida Ígnea',
      description:
        'Triple impacto ardiente que incendia al objetivo durante 15 s infligiendo quemadura basada en tu daño crítico. Enfriamiento: 22 s.',
      cooldownSec: 22,
      burnDurationSec: 15,
      hitCount: 3,
      damageMult: 0.95,
      accentColor: '#f97316',
      kind: 'burn_triple',
    },
  ],
  mago: [
    {
      id: 'mago_mente_arcana',
      slotIndex: 1,
      classId: 'mago',
      name: 'Mente Arcana',
      shortLabel: 'Crit +20%',
      bookName: 'Libro I: Mente Arcana',
      description:
        'Invoca un círculo rúnico que otorga +20% de crítico durante 20 s y proyecta un destello arcano. Enfriamiento: 30 s.',
      cooldownSec: 30,
      durationSec: 20,
      critBonusPct: 20,
      hitCount: 1,
      damageMult: 1.5,
      accentColor: '#c084fc',
      kind: 'buff_crit',
    },
    {
      id: 'mago_prision_glacial',
      slotIndex: 2,
      classId: 'mago',
      name: 'Prisión Glacial',
      shortLabel: 'Lentitud',
      bookName: 'Libro II: Prisión Glacial',
      description:
        'Lanza un rayo de hielo cristalino que ralentiza al enemigo un 60% durante 8 s. Enfriamiento: 10 s.',
      cooldownSec: 10,
      durationSec: 8,
      slowPct: 60,
      hitCount: 1,
      damageMult: 1.35,
      accentColor: '#38bdf8',
      kind: 'slow',
    },
    {
      id: 'mago_trinidad_meteoros',
      slotIndex: 3,
      classId: 'mago',
      name: 'Trinidad de Meteoros',
      shortLabel: '3x Fuego',
      bookName: 'Libro III: Trinidad de Meteoros',
      description:
        'Dispara 3 orbes solares en cadena que queman al enemigo 15 s según tu daño crítico actual. Enfriamiento: 22 s.',
      cooldownSec: 22,
      burnDurationSec: 15,
      hitCount: 3,
      damageMult: 1.0,
      accentColor: '#fb7185',
      kind: 'burn_triple',
    },
  ],
  armero: [
    {
      id: 'armero_mira_letal',
      slotIndex: 1,
      classId: 'armero',
      name: 'Mira Letal',
      shortLabel: 'Crit +20%',
      bookName: 'Libro I: Mira Letal',
      description:
        'Calibra la mira rúnica aumentando +20% el crítico durante 20 s con un disparo perforante. Enfriamiento: 30 s.',
      cooldownSec: 30,
      durationSec: 20,
      critBonusPct: 20,
      hitCount: 1,
      damageMult: 1.5,
      accentColor: '#fcd34d',
      kind: 'buff_crit',
    },
    {
      id: 'armero_disparo_criogenico',
      slotIndex: 2,
      classId: 'armero',
      name: 'Disparo Criogénico',
      shortLabel: 'Lentitud',
      bookName: 'Libro II: Disparo Criogénico',
      description:
        'Disparo de energía helada que reduce la velocidad de movimiento del enemigo un 55% durante 8 s. Enfriamiento: 10 s.',
      cooldownSec: 10,
      durationSec: 8,
      slowPct: 55,
      hitCount: 1,
      damageMult: 1.3,
      accentColor: '#22d3ee',
      kind: 'slow',
    },
    {
      id: 'armero_rafaga_incendiaria',
      slotIndex: 3,
      classId: 'armero',
      name: 'Ráfaga Incendiaria x3',
      shortLabel: '3x Fuego',
      bookName: 'Libro III: Ráfaga Incendiaria',
      description:
        'Descarga 3 tiros de plasma ardiente que incendian al enemigo 15 s infligiendo quemadura según tu daño crítico. Enfriamiento: 22 s.',
      cooldownSec: 22,
      burnDurationSec: 15,
      hitCount: 3,
      damageMult: 0.95,
      accentColor: '#f97316',
      kind: 'burn_triple',
    },
  ],
};

/**
 * 4th Epic Ultimate Skill unlocked automatically upon completing Reencarnación 3!
 */
export const REENCARNACION_3_ULTIMATE_SKILL: SkillDefinition = {
  id: 'eclipse_juicio_celestial',
  slotIndex: 4,
  classId: 'universal',
  name: 'Juicio del Eclipse',
  shortLabel: 'Eclipse',
  description:
    'Habilidad definitiva de Reencarnación 3: Elid asciende desplegando sus 6 alas, invoca pilares de luz celeste y rayos abisales en área (daño crítico masivo x4.2), ralentiza enemigos y aplica quemadura sagrada. Enfriamiento: 40 s.',
  cooldownSec: 40,
  durationSec: 6,
  slowPct: 65,
  burnDurationSec: 10,
  hitCount: 1,
  damageMult: 4.2,
  accentColor: '#e879f9',
  kind: 'eclipse_ultimate',
};

export function getSkillById(skillId: string): SkillDefinition | null {
  if (skillId === REENCARNACION_3_ULTIMATE_SKILL.id) {
    return REENCARNACION_3_ULTIMATE_SKILL;
  }
  for (const list of Object.values(CLASS_SKILLS)) {
    const found = list.find((s) => s.id === skillId);
    if (found) return found;
  }
  return null;
}

export function createClassSkillBooks(classId: PlayableClassId): GameItem[] {
  const skills = CLASS_SKILLS[classId];
  return skills.map((skill) => ({
    id: `book_${skill.id}`,
    name: skill.bookName ?? `Libro: ${skill.name}`,
    slot: 'arma1',
    rarity: skill.slotIndex === 3 ? 'mitico' : 'epico',
    visualStyle:
      skill.kind === 'buff_crit'
        ? 'skill_book_crit'
        : skill.kind === 'slow'
          ? 'skill_book_slow'
          : 'skill_book_burn',
    description: `${skill.description} Toca "Aprender" para integrarlo permanentemente en tu rueda de habilidades.`,
    stats: {},
    requiredClass: classId,
    itemType: 'skill_book',
    teachesSkillId: skill.id,
  }));
}
