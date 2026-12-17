import { GameItem } from '../types/game';

export interface FuturisticShopOffer {
  offerId: string;
  price: number;
  item: GameItem;
}

export const FUTURISTIC_SHOP_OFFERS: FuturisticShopOffer[] = [
  {
    offerId: 'aegis_casco',
    price: 1600,
    item: {
      id: 'aegis_casco_tactico',
      name: 'Casco Táctico Aegis',
      slot: 'casco',
      rarity: 'mitico',
      visualStyle: 'futuristic_helmet',
      description:
        'Casco cerrado de titanio-grafito con visera polarizada y franjas LED blanco hielo. Compatible con 3 gemas en la Forja.',
      stats: { hp: 135, def: 42, sp: 45, vel: 16 },
      requiredClass: 'sin_clase',
    },
  },
  {
    offerId: 'aegis_pechera',
    price: 2200,
    item: {
      id: 'aegis_pechera_tactica',
      name: 'Pechera Táctica Aegis',
      slot: 'pechera',
      rarity: 'mitico',
      visualStyle: 'futuristic_chest',
      description:
        'Coraza futurista anatómica de perfil suave en titanio mate, malla hexagonal de carbono, cuello blindado y líneas LED blanco hielo.',
      stats: { hp: 220, def: 64, atk: 24, sp: 50, vel: 18 },
      requiredClass: 'sin_clase',
    },
  },
  {
    offerId: 'aegis_guantes',
    price: 1400,
    item: {
      id: 'aegis_guantes_tacticos',
      name: 'Guantes Tácticos Aegis',
      slot: 'guantes',
      rarity: 'mitico',
      visualStyle: 'futuristic_gloves',
      description:
        'Brazaletes de fibra de carbono con placas de titanio en antebrazos y nudillos con indicadores LED blanco hielo.',
      stats: { atk: 34, vel: 24, def: 28, hp: 75 },
      requiredClass: 'sin_clase',
    },
  },
  {
    offerId: 'aegis_grebas',
    price: 1700,
    item: {
      id: 'aegis_grebas_tacticas',
      name: 'Grebas Tácticas Aegis',
      slot: 'grebas',
      rarity: 'mitico',
      visualStyle: 'futuristic_greaves',
      description:
        'Musleras en malla hexagonal con blindaje lateral contorneado, rodilleras articuladas y franjas LED blanco hielo.',
      stats: { hp: 160, def: 48, vel: 20, sp: 35 },
      requiredClass: 'sin_clase',
    },
  },
  {
    offerId: 'aegis_botas',
    price: 1500,
    item: {
      id: 'aegis_botas_tacticas',
      name: 'Botas Tácticas Aegis',
      slot: 'botas',
      rarity: 'mitico',
      visualStyle: 'futuristic_boots',
      description:
        'Botas de combate futuristas con espinilleras de titanio, estabilizadores de salto y detalles LED blanco hielo.',
      stats: { def: 36, vel: 32, moveSpeed: 18, hp: 90 },
      requiredClass: 'sin_clase',
    },
  },
];

export const FUTURISTIC_SET_TOTAL_PRICE = FUTURISTIC_SHOP_OFFERS.reduce(
  (sum, o) => sum + o.price,
  0,
);

export function createFuturisticItemInstance(template: GameItem): GameItem {
  const suffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    ...template,
    id: `${template.id}_${suffix}`,
    stats: { ...template.stats },
    effects: template.effects ? [...template.effects] : undefined,
    socketedGems: template.socketedGems
      ? template.socketedGems.map((g) => ({ ...g }))
      : undefined,
  };
}
