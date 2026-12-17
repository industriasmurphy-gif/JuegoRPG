import { GameItem, ReincarnationTier } from '../types/game';
import {
  WINGS_REENCARNACION_1,
  WINGS_REENCARNACION_2,
  WINGS_REENCARNACION_3,
} from './items';

export interface ReincarnationWaveSpec {
  title: string;
  enemyName: string;
  level: number;
  count: number;
  hpMult: number;
  atkMult: number;
  speed: number;
  scale: number;
  isBoss?: boolean;
  tintHex: number;
}

export interface ReincarnationTrialDef {
  tier: ReincarnationTier;
  npcName: string;
  npcTitle: string;
  questTitle: string;
  difficultyLabel: string;
  estimatedDuration: string;
  summary: string;
  rewardGold: number;
  rewardWings: GameItem;
  unlocksUltimateSkill?: boolean;
  accentColor: string;
  waves: ReincarnationWaveSpec[];
}

export const REINCARNATION_TRIALS: Record<ReincarnationTier, ReincarnationTrialDef> = {
  1: {
    tier: 1,
    npcName: 'Portador del Alba',
    npcTitle: 'Guardián de Reencarnación 1',
    questTitle: 'Prueba del Despertar (Reencarnación 1 · Nv. 10-12)',
    difficultyLabel: 'Nv. 10–12 · Media-Fácil',
    estimatedDuration: '1 fase + Mini-Jefe',
    summary:
      'Derrota a los Centinelas del Alba (Nv. 10–12) en la Arena de Ascensión para despertar tu primer par de alas y el poder de levitar.',
    rewardGold: 12000,
    rewardWings: WINGS_REENCARNACION_1,
    accentColor: '#38bdf8',
    waves: [
      {
        title: 'Oleada 1/2 · Sombras del Alba (Nv. 10)',
        enemyName: 'Sombra del Alba',
        level: 10,
        count: 4,
        hpMult: 1.0,
        atkMult: 1.0,
        speed: 3.1,
        scale: 1.0,
        tintHex: 0x38bdf8,
      },
      {
        title: 'Oleada 2/2 · Centinela del Alba (Jefe Nv. 12)',
        enemyName: 'Centinela del Alba',
        level: 12,
        count: 1,
        hpMult: 1.0,
        atkMult: 1.0,
        speed: 3.3,
        scale: 1.38,
        isBoss: true,
        tintHex: 0x7dd3fc,
      },
    ],
  },
  2: {
    tier: 2,
    npcName: 'Custodio del Crepúsculo',
    npcTitle: 'Guardián de Reencarnación 2',
    questTitle: 'Prueba del Equilibrio (Reencarnación 2 · Nv. 20-25)',
    difficultyLabel: 'Nv. 20–25 · Media-Alta',
    estimatedDuration: '3 fases progresivas',
    summary:
      'Resiste 2 oleadas crecientes (Nv. 20–22) y vence al Dúo del Crepúsculo (Nv. 25) para obtener 2 alas por lado y la aureola dinámica blanca/carmesí.',
    rewardGold: 28000,
    rewardWings: WINGS_REENCARNACION_2,
    accentColor: '#a855f7',
    waves: [
      {
        title: 'Fase 1/3 · Acechadores Crepusculares (Nv. 20)',
        enemyName: 'Acechador del Crepúsculo',
        level: 20,
        count: 5,
        hpMult: 1.0,
        atkMult: 1.0,
        speed: 3.55,
        scale: 1.05,
        tintHex: 0xa855f7,
      },
      {
        title: 'Fase 2/3 · Vanguardia Umbría (Nv. 22)',
        enemyName: 'Caballero Umbrío',
        level: 22,
        count: 4,
        hpMult: 1.0,
        atkMult: 1.0,
        speed: 3.7,
        scale: 1.18,
        tintHex: 0xc084fc,
      },
      {
        title: 'Fase 3/3 · Gemelos del Crepúsculo (Jefes Nv. 25)',
        enemyName: 'Guardián del Crepúsculo',
        level: 25,
        count: 2,
        hpMult: 1.0,
        atkMult: 1.0,
        speed: 3.85,
        scale: 1.42,
        isBoss: true,
        tintHex: 0xe879f9,
      },
    ],
  },
  3: {
    tier: 3,
    npcName: 'Serafín del Eclipse',
    npcTitle: 'Guardián de Reencarnación 3',
    questTitle: 'Prueba de Ascensión Suprema (Reencarnación 3 · Nv. 30-40)',
    difficultyLabel: 'Nv. 30–40 · Épica',
    estimatedDuration: '4 fases + Jefe del Eclipse',
    summary:
      'Supera las 4 fases de ascensión (Nv. 30–36) y derrota al Heraldo del Eclipse (Nv. 40) para recibir Reencarnación 3 (6 alas, pentagrama, ojos azul claro) y desbloquear la 4ª habilidad definitiva: Juicio del Eclipse.',
    rewardGold: 65000,
    rewardWings: WINGS_REENCARNACION_3,
    unlocksUltimateSkill: true,
    accentColor: '#f472b6',
    waves: [
      {
        title: 'Fase 1/4 · Legión del Eclipse (Nv. 30)',
        enemyName: 'Espectro del Eclipse',
        level: 30,
        count: 5,
        hpMult: 1.0,
        atkMult: 1.0,
        speed: 3.8,
        scale: 1.08,
        tintHex: 0x818cf8,
      },
      {
        title: 'Fase 2/4 · Ejecutores Abisales (Nv. 33)',
        enemyName: 'Ejecutor Abisal',
        level: 33,
        count: 4,
        hpMult: 1.0,
        atkMult: 1.0,
        speed: 4.05,
        scale: 1.24,
        tintHex: 0xc084fc,
      },
      {
        title: 'Fase 3/4 · Trío de Serafines Caídos (Nv. 36)',
        enemyName: 'Serafín Caído',
        level: 36,
        count: 3,
        hpMult: 1.0,
        atkMult: 1.0,
        speed: 4.2,
        scale: 1.34,
        tintHex: 0xf472b6,
      },
      {
        title: 'Fase 4/4 · Heraldo del Eclipse (Jefe Nv. 40)',
        enemyName: 'Heraldo del Eclipse',
        level: 40,
        count: 1,
        hpMult: 1.0,
        atkMult: 1.0,
        speed: 4.15,
        scale: 1.72,
        isBoss: true,
        tintHex: 0xfb7185,
      },
    ],
  },
};
