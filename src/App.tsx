import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Backpack,
  Camera,
  Coins,
  Compass,
  Crown,
  DoorOpen,
  Download,
  Eye,
  EyeOff,
  Flame,
  Gem,
  Palette,
  Play,
  RotateCcw,
  ScrollText,
  Shield,
  ShieldAlert,
  Skull,
  Snowflake,
  Sparkles,
  Square,
  Store,
  Swords,
  User,
  Video,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { StatBreakdown } from './components/CharacterStatsModal';
import type { StudioVideoRecorderHandle } from './components/GameCanvas';
import { ItemIcon } from './components/ItemIcon';
import type { CombineMode } from './components/MerchantModal';
import { VirtualJoystick } from './components/VirtualJoystick';
import type { ClassShopOffer } from './data/classShops';
import type { FuturisticShopOffer } from './data/futuristicShop';
import type { StudioSubZone } from './game/photoStudioArena';

const STUDIO_VIDEO_MIN_SEC = 15;
const STUDIO_VIDEO_MAX_SEC = 60;

/** Retries dynamic ES module imports gently to absorb transient mobile/proxy Rate exceeded blips. */
function retryImport<T>(loader: () => Promise<T>, attempts = 3): Promise<T> {
  return loader().catch((err) => {
    if (attempts <= 1) throw err;
    const delayMs = (4 - attempts) * 550;
    return new Promise<T>((resolve, reject) => {
      window.setTimeout(() => {
        retryImport(loader, attempts - 1).then(resolve, reject);
      }, delayMs);
    });
  });
}

const GameCanvas = lazy(() => {
  const load = (attempt = 0): Promise<{ default: typeof import('./components/GameCanvas').GameCanvas }> => {
    const req =
      attempt === 0 || !import.meta.env.DEV
        ? () => import('./components/GameCanvas').then((m) => ({ default: m.GameCanvas }))
        : () =>
            (import(
              /* @vite-ignore */ `/src/components/GameCanvas.tsx?retry=${attempt}&t=${Date.now()}`
            ) as Promise<typeof import('./components/GameCanvas')>).then((m) => ({
              default: m.GameCanvas,
            }));
    return req().catch((err) => {
      window.__logBootEvent?.(
        'WARN_gamecanvas_retry',
        `attempt=${attempt + 1} err=${err instanceof Error ? err.message : String(err)}`,
      );
      if (attempt >= 4) throw err;
      return new Promise((resolve, reject) => {
        window.setTimeout(() => {
          load(attempt + 1).then(resolve, reject);
        }, (attempt + 1) * 900);
      });
    });
  };
  return load(0);
});

const CharacterStatsModal = lazy(() =>
  retryImport(() =>
    import('./components/CharacterStatsModal').then((m) => ({ default: m.CharacterStatsModal })),
  ),
);
const ClassMasterModal = lazy(() =>
  retryImport(() =>
    import('./components/ClassMasterModal').then((m) => ({ default: m.ClassMasterModal })),
  ),
);
const ClassVendorModal = lazy(() =>
  retryImport(() =>
    import('./components/ClassVendorModal').then((m) => ({ default: m.ClassVendorModal })),
  ),
);
const EquipmentInventoryModal = lazy(() =>
  retryImport(() =>
    import('./components/EquipmentInventoryModal').then((m) => ({
      default: m.EquipmentInventoryModal,
    })),
  ),
);
const MerchantModal = lazy(() =>
  retryImport(() =>
    import('./components/MerchantModal').then((m) => ({ default: m.MerchantModal })),
  ),
);
const MissionBoardModal = lazy(() =>
  retryImport(() =>
    import('./components/MissionModal').then((m) => ({ default: m.MissionBoardModal })),
  ),
);
const RescueDialogueModal = lazy(() =>
  retryImport(() =>
    import('./components/MissionModal').then((m) => ({ default: m.RescueDialogueModal })),
  ),
);
const ReincarnationModal = lazy(() =>
  retryImport(() =>
    import('./components/ReincarnationModal').then((m) => ({ default: m.ReincarnationModal })),
  ),
);
const TechVendorModal = lazy(() =>
  retryImport(() =>
    import('./components/TechVendorModal').then((m) => ({ default: m.TechVendorModal })),
  ),
);
const SecretPortalModal = lazy(() =>
  retryImport(() =>
    import('./components/SecretVaultModals').then((m) => ({ default: m.SecretPortalModal })),
  ),
);
const ArmorStandModal = lazy(() =>
  retryImport(() =>
    import('./components/ArmorStandModal').then((m) => ({ default: m.ArmorStandModal })),
  ),
);
const SecretVaultNpcModal = lazy(() =>
  retryImport(() =>
    import('./components/SecretVaultModals').then((m) => ({ default: m.SecretVaultNpcModal })),
  ),
);
const ColorblindModeModal = lazy(() =>
  retryImport(() =>
    import('./components/SecretVaultModals').then((m) => ({ default: m.ColorblindModeModal })),
  ),
);

const CLASS_VENDOR_BUTTON_META: Record<
  PlayableClassId,
  { className: string; buttonClass: string }
> = {
  caballero: {
    className: 'Caballero',
    buttonClass: 'bg-rose-600 hover:bg-rose-500 border-rose-300/60 text-white',
  },
  tanque: {
    className: 'Tanque',
    buttonClass: 'bg-sky-600 hover:bg-sky-500 border-sky-300/60 text-white',
  },
  mago: {
    className: 'Mago',
    buttonClass: 'bg-fuchsia-600 hover:bg-fuchsia-500 border-fuchsia-300/60 text-white',
  },
  arquero: {
    className: 'Arquero',
    buttonClass: 'bg-emerald-600 hover:bg-emerald-500 border-emerald-300/60 text-white',
  },
  armero: {
    className: 'Armero',
    buttonClass: 'bg-amber-500 hover:bg-amber-400 border-amber-200/70 text-slate-950',
  },
};

function cloneShopItemInstance(template: GameItem): GameItem {
  const uniqueSuffix = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    ...template,
    id: `${template.id}_${uniqueSuffix}`,
    stats: { ...(template.stats ?? {}) },
    allowedSlots: template.allowedSlots ? [...template.allowedSlots] : undefined,
    effects: template.effects ? [...template.effects] : undefined,
    socketedGems: template.socketedGems ? template.socketedGems.map((g) => ({ ...g })) : undefined,
    socketedGem: template.socketedGem ? { ...template.socketedGem } : undefined,
  };
}
import {
  GEM_CATALOG,
  MAX_GEM_LEVEL,
  WEAPON_GLOW_MIN_LEVEL,
  getGemPouchKey,
  getItemSocketedGemStats,
  getItemSocketedGems,
  getMaxSocketsForItem,
  getTotalOwnedGemsCount,
  isGemCompatibleWithItem,
  isItemSocketable,
  isRangedExceptionWeapon,
} from './data/gems';
import {
  ALL_ROYAL_CROWNS,
  CROWN_IMPERIAL_CRIMSON,
  CROWN_KING_ARTHUR,
  EMPTY_EQUIPMENT,
  GOLD_TRIMMED_SKULL_HOOD,
  REENCARNACION_WINGS_BY_ID,
  RELIC_SENTINEL_HEART,
  getEffectiveRequiredClass,
  getItemEquipLockReason,
  getReencarnacionTier,
  hasWingEffect,
  isRoyalCrownStyle,
  isShieldVisual,
  isUniversalHeadgearStyle,
  resolveWeaponEquipSlot,
} from './data/items';
import {
  AllocatedStatPoints,
  BASE_CHARACTER_STATS,
  EMPTY_ALLOCATED_POINTS,
  MAX_LEVEL,
  STAT_POINTS_PER_LEVEL,
  applyDefMitigation,
  applyExpGain,
  computeAllocatedBonus,
  getExpRequiredForNextLevel,
  sanitizeAllocatedPoints,
} from './data/leveling';
import {
  CLASS_TRIALS,
  EMPTY_PERMANENT_STATS,
  SUBCLASS_TRIALS,
  createQuestFromClass,
  createQuestFromSubclass,
  formatStatRewards,
  getClassDisplayName,
  isTrialLoanerWeapon,
} from './data/quests';
import { REINCARNATION_TRIALS } from './data/reincarnationQuests';
import {
  CLASS_SKILLS,
  REENCARNACION_3_ULTIMATE_SKILL,
  createClassSkillBooks,
  getSkillById,
} from './data/skills';
import { gameAudio } from './game/audio';
import {
  clearLegacyIndexedDbSave,
  downloadLocalSaveBackup,
  readIndexedDbSave,
  writeIndexedDbSave,
} from './services/localSaveDb';
import {
  ActiveSkillCast,
  AttackType,
  CharacterClassId,
  ClassQuestState,
  ColorblindMode,
  EquipmentSlot,
  EquippedGear,
  GameItem,
  GemPouch,
  GemType,
  PermanentStats,
  PlayableClassId,
  PlayerHudSnapshot,
  ReincarnationTier,
  RescueMissionStatus,
  SecretVaultNpcId,
  SkillDefinition,
  SubclassId,
  WorldZone,
} from './types/game';

const LEGACY_STORAGE_KEYS = ['jotana_rpg_state_v1'];
const STORAGE_KEY = 'elid_rpg_state_v2';
const SAVE_SCHEMA_VERSION = 2;
const STARTING_GOLD = 3000000;
const STARTER_GEM_POUCH: GemPouch = {};
const VALID_COLORBLIND_MODES: ReadonlySet<ColorblindMode> = new Set([
  'off',
  'deuteranopia',
  'protanopia',
  'tritanopia',
  'high_contrast',
]);
const VALID_CLASSES: ReadonlySet<CharacterClassId> = new Set([
  'sin_clase',
  'caballero',
  'tanque',
  'mago',
  'arquero',
  'armero',
]);
const VALID_EQUIPMENT_SLOTS: ReadonlySet<string> = new Set(Object.keys(EMPTY_EQUIPMENT));

interface SavedProgress {
  schemaVersion: number;
  equippedGear: EquippedGear;
  inventory: GameItem[];
  gold: number;
  gemPouch: GemPouch;
  characterClass: CharacterClassId;
  subclass?: SubclassId | null;
  completedClasses: PlayableClassId[];
  learnedSkillIds: string[];
  completedReincarnations: ReincarnationTier[];
  permanentStats: PermanentStats;
  level?: number;
  exp?: number;
  unspentStatPoints?: number;
  allocatedStats?: AllocatedStatPoints;
  activeQuest: ClassQuestState | null;
  rescueMissionStatus?: RescueMissionStatus;
  secretPortalUnlocked?: boolean;
  colorblindMode?: ColorblindMode;
  lastPosition?: { x: number; z: number };
}

function createFreshRoyalCrowns(): GameItem[] {
  return ALL_ROYAL_CROWNS.map((crown) => ({
    ...crown,
    stats: {},
  }));
}

function createFreshCleanProgress(): SavedProgress {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    equippedGear: { ...EMPTY_EQUIPMENT },
    inventory: createFreshRoyalCrowns(),
    gold: STARTING_GOLD,
    gemPouch: { ...STARTER_GEM_POUCH },
    characterClass: 'sin_clase',
    subclass: null,
    completedClasses: [],
    learnedSkillIds: [],
    completedReincarnations: [],
    permanentStats: { ...EMPTY_PERMANENT_STATS },
    level: 1,
    exp: 0,
    unspentStatPoints: 0,
    allocatedStats: { ...EMPTY_ALLOCATED_POINTS },
    activeQuest: null,
    rescueMissionStatus: 'available',
    secretPortalUnlocked: false,
    colorblindMode: 'off',
  };
}

function sanitizeFiniteNumber(value: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function sanitizeItemStats(rawStats: unknown): GameItem['stats'] {
  if (!rawStats || typeof rawStats !== 'object') return {};
  const s = rawStats as Record<string, unknown>;
  const clean: GameItem['stats'] = {};
  const keys = ['hp', 'sp', 'atk', 'def', 'vel', 'moveSpeed', 'critPct'] as const;
  for (const key of keys) {
    const val = s[key];
    if (typeof val === 'number' && Number.isFinite(val)) {
      clean[key] = val;
    }
  }
  return clean;
}

function syncSavedItem(item: GameItem | null | undefined): GameItem | null {
  if (!item || typeof item !== 'object') return null;
  if (typeof item.id !== 'string' || !item.id.trim()) return null;
  if (typeof item.name !== 'string' || !item.name.trim()) return null;
  if (typeof item.slot !== 'string' || !VALID_EQUIPMENT_SLOTS.has(item.slot)) return null;

  const template = REENCARNACION_WINGS_BY_ID[item.id];
  if (template) {
    return { ...template, stats: { ...template.stats }, effects: [...(template.effects ?? [])] };
  }
  if (item.id === 'corona_real_alba' || item.id === CROWN_KING_ARTHUR.id) {
    return { ...CROWN_KING_ARTHUR, stats: {} };
  }
  if (item.id === CROWN_IMPERIAL_CRIMSON.id) {
    return { ...CROWN_IMPERIAL_CRIMSON, stats: {} };
  }
  let normalized: GameItem = {
    ...item,
    description: typeof item.description === 'string' ? item.description : '',
    stats: sanitizeItemStats(item.stats),
  };
  if (normalized.slot === 'anillo1' || normalized.slot === 'anillo2') {
    normalized = {
      ...normalized,
      name: normalized.name.replace(/^Anillo\b/i, 'Manilla'),
      description: normalized.description
        .replace(/\bAnillo 1\b/g, 'Manilla 1')
        .replace(/\bAnillo 2\b/g, 'Manilla 2')
        .replace(/^Anillo\b/i, 'Manilla de muñeca'),
    };
  }
  const effectiveClass = getEffectiveRequiredClass(normalized);
  if (normalized.requiredClass !== effectiveClass) {
    normalized = { ...normalized, requiredClass: effectiveClass };
  }
  return normalized;
}

function getEquipBlockReason(
  item: GameItem,
  currentClass: CharacterClassId,
  currentSubclass?: SubclassId | null,
): string | null {
  if (item.itemType === 'skill_book') {
    return 'Toca "Aprender Habilidad" en este libro desde tu Mochila.';
  }
  if (isTrialLoanerWeapon(item)) return null;
  if (item.slot === 'alas' || isUniversalHeadgearStyle(item.visualStyle)) {
    return null;
  }
  if (currentClass === 'sin_clase') {
    return 'Debes elegir una clase con Valerius (plaza central) antes de equipar armas o armaduras.';
  }
  return getItemEquipLockReason(item, currentClass, currentSubclass);
}

function sanitizeEquipmentForClass(
  rawGear: Partial<EquippedGear> | null | undefined,
  rawInventory: GameItem[] | null | undefined,
  currentClass: CharacterClassId,
  currentSubclass?: SubclassId | null,
): { equippedGear: EquippedGear; inventory: GameItem[]; unequippedCount: number } {
  const safeGear = rawGear && typeof rawGear === 'object' ? rawGear : {};
  const safeInv = Array.isArray(rawInventory) ? rawInventory : [];
  const mergedGear: EquippedGear = { ...EMPTY_EQUIPMENT };
  const movedToBag: GameItem[] = [];

  (Object.keys(EMPTY_EQUIPMENT) as EquipmentSlot[]).forEach((slot) => {
    const synced = syncSavedItem(safeGear[slot]);
    if (!synced) {
      mergedGear[slot] = null;
      return;
    }
    if (getEquipBlockReason(synced, currentClass, currentSubclass)) {
      mergedGear[slot] = null;
      movedToBag.push(synced);
    } else {
      mergedGear[slot] = synced;
    }
  });

  // Validate dual-hand weapon pairing against active subclass rules
  if (mergedGear.arma1 && mergedGear.arma2) {
    const pairIssue = getItemEquipLockReason(
      mergedGear.arma2,
      currentClass,
      currentSubclass,
      'arma2',
      mergedGear,
    );
    const hasDualSubclass =
      (currentClass === 'caballero' &&
        (currentSubclass === 'caballero_escudero' || currentSubclass === 'caballero_dual')) ||
      (currentClass === 'tanque' && currentSubclass === 'tanque_coloso');
    if (pairIssue || !hasDualSubclass) {
      movedToBag.push(mergedGear.arma2);
      mergedGear.arma2 = null;
    }
  }

  const syncedInventory = safeInv
    .map((it) => syncSavedItem(it))
    .filter((it): it is GameItem => it !== null);
  const existingIds = new Set(syncedInventory.map((it) => it.id));
  const uniqueMoved = movedToBag.filter((it) => !existingIds.has(it.id));

  return {
    equippedGear: mergedGear,
    inventory: uniqueMoved.length > 0 ? [...uniqueMoved, ...syncedInventory] : syncedInventory,
    unequippedCount: movedToBag.length,
  };
}

function sanitizeSavedProgressObject(parsed: Partial<SavedProgress> | null | undefined): SavedProgress | null {
  if (!parsed || typeof parsed !== 'object') return null;
  if (!parsed.equippedGear || typeof parsed.equippedGear !== 'object' || !Array.isArray(parsed.inventory)) {
    return null;
  }

  const loadedClass: CharacterClassId =
    typeof parsed.characterClass === 'string' && VALID_CLASSES.has(parsed.characterClass as CharacterClassId)
      ? (parsed.characterClass as CharacterClassId)
      : 'sin_clase';
  const loadedSubclass: SubclassId | null =
    typeof parsed.subclass === 'string' && parsed.subclass in SUBCLASS_TRIALS
      ? (parsed.subclass as SubclassId)
      : null;

  const sanitized = sanitizeEquipmentForClass(
    parsed.equippedGear,
    parsed.inventory,
    loadedClass,
    loadedSubclass,
  );

  const loadedPouch: GemPouch = {};
  if (parsed.gemPouch && typeof parsed.gemPouch === 'object') {
    for (const [k, v] of Object.entries(parsed.gemPouch)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        loadedPouch[k] = Math.floor(v);
      }
    }
  }

  const perm = parsed.permanentStats && typeof parsed.permanentStats === 'object' ? parsed.permanentStats : EMPTY_PERMANENT_STATS;
  const posX = parsed.lastPosition?.x;
  const posZ = parsed.lastPosition?.z;
  const validPos =
    typeof posX === 'number' &&
    Number.isFinite(posX) &&
    typeof posZ === 'number' &&
    Number.isFinite(posZ)
      ? { x: Math.max(-22, Math.min(22, posX)), z: Math.max(-22, Math.min(22, posZ)) }
      : undefined;

  const safeColorblind: ColorblindMode =
    typeof parsed.colorblindMode === 'string' && VALID_COLORBLIND_MODES.has(parsed.colorblindMode as ColorblindMode)
      ? (parsed.colorblindMode as ColorblindMode)
      : 'off';

  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    equippedGear: sanitized.equippedGear,
    inventory: sanitized.inventory,
    gold: Math.floor(sanitizeFiniteNumber(parsed.gold, STARTING_GOLD, 0, 999999999)),
    gemPouch: loadedPouch,
    characterClass: loadedClass,
    subclass: loadedSubclass,
    completedClasses: Array.isArray(parsed.completedClasses)
      ? (parsed.completedClasses as unknown[]).filter(
          (c): c is PlayableClassId =>
            typeof c === 'string' && c !== 'sin_clase' && VALID_CLASSES.has(c as CharacterClassId),
        )
      : [],
    learnedSkillIds: Array.isArray(parsed.learnedSkillIds)
      ? parsed.learnedSkillIds.filter((id): id is string => typeof id === 'string')
      : [],
    completedReincarnations: Array.isArray(parsed.completedReincarnations)
      ? parsed.completedReincarnations.filter((r): r is ReincarnationTier => r === 1 || r === 2 || r === 3)
      : [],
    permanentStats: {
      hp: Math.floor(sanitizeFiniteNumber(perm.hp, 0, 0, 100000)),
      sp: Math.floor(sanitizeFiniteNumber(perm.sp, 0, 0, 100000)),
      atk: Math.floor(sanitizeFiniteNumber(perm.atk, 0, 0, 100000)),
      def: Math.floor(sanitizeFiniteNumber(perm.def, 0, 0, 100000)),
      vel: Math.floor(sanitizeFiniteNumber(perm.vel, 0, 0, 100000)),
    },
    level: Math.floor(sanitizeFiniteNumber(parsed.level, 1, 1, MAX_LEVEL)),
    exp: Math.floor(sanitizeFiniteNumber(parsed.exp, 0, 0)),
    unspentStatPoints: Math.floor(sanitizeFiniteNumber(parsed.unspentStatPoints, 0, 0, 10000)),
    allocatedStats: sanitizeAllocatedPoints(parsed.allocatedStats),
    activeQuest: parsed.activeQuest && typeof parsed.activeQuest === 'object' ? parsed.activeQuest : null,
    rescueMissionStatus:
      parsed.rescueMissionStatus === 'accepted' || parsed.rescueMissionStatus === 'completed'
        ? parsed.rescueMissionStatus
        : 'available',
    secretPortalUnlocked: Boolean(parsed.secretPortalUnlocked),
    colorblindMode: safeColorblind,
    lastPosition: validPos,
  };
}

function loadInitialProgress(): SavedProgress {
  try {
    // Purge legacy v1 localStorage saves cleanly so obsolete/corrupted character data never interferes
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      if (localStorage.getItem(legacyKey) !== null) {
        localStorage.removeItem(legacyKey);
      }
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      if (parsed && parsed.schemaVersion === SAVE_SCHEMA_VERSION) {
        const clean = sanitizeSavedProgressObject(parsed);
        if (clean) return clean;
      }
      // Corrupted or outdated save under v2 key -> reset cleanly
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return createFreshCleanProgress();
}

export default function App() {
  const initial = useMemo(() => loadInitialProgress(), []);

  const [equippedGear, setEquippedGear] = useState<EquippedGear>(initial.equippedGear);
  const [inventory, setInventory] = useState<GameItem[]>(initial.inventory);
  const [gold, setGold] = useState<number>(initial.gold);
  const [gemPouch, setGemPouch] = useState<GemPouch>(initial.gemPouch);
  const [characterClass, setCharacterClass] = useState<CharacterClassId>(initial.characterClass);
  const [subclass, setSubclass] = useState<SubclassId | null>(initial.subclass ?? null);
  const [completedClasses, setCompletedClasses] = useState<PlayableClassId[]>(
    initial.completedClasses,
  );
  const [learnedSkillIds, setLearnedSkillIds] = useState<string[]>(initial.learnedSkillIds);
  const [completedReincarnations, setCompletedReincarnations] = useState<ReincarnationTier[]>(
    initial.completedReincarnations,
  );
  const [permanentStats, setPermanentStats] = useState<PermanentStats>(initial.permanentStats);
  const [level, setLevel] = useState<number>(initial.level ?? 1);
  const [exp, setExp] = useState<number>(initial.exp ?? 0);
  const [unspentStatPoints, setUnspentStatPoints] = useState<number>(
    initial.unspentStatPoints ?? 0,
  );
  const [allocatedStats, setAllocatedStats] = useState<AllocatedStatPoints>(
    initial.allocatedStats ?? { ...EMPTY_ALLOCATED_POINTS },
  );
  const levelRef = useRef<number>(level);
  const expRef = useRef<number>(exp);
  levelRef.current = level;
  expRef.current = exp;
  const [activeQuest, setActiveQuest] = useState<ClassQuestState | null>(initial.activeQuest);
  const [rescueMissionStatus, setRescueMissionStatus] = useState<RescueMissionStatus>(
    initial.rescueMissionStatus ?? 'available',
  );
  const [currentZone, setCurrentZone] = useState<WorldZone>('cemetery');
  const currentZoneRef = useRef<WorldZone>('cemetery');
  currentZoneRef.current = currentZone;
  const [bossResetTrigger, setBossResetTrigger] = useState(0);
  const [activeReincarnationTier, setActiveReincarnationTier] = useState<ReincarnationTier | null>(
    null,
  );
  const [selectedReincarnationNpc, setSelectedReincarnationNpc] =
    useState<ReincarnationTier | null>(null);
  const [demoStarted, setDemoStarted] = useState(false);
  const [mount3D, setMount3D] = useState(false);
  const [demoVictoryOpen, setDemoVictoryOpen] = useState(false);

  // Mount the 3D Cemetery silently in the background AFTER the initial menu has painted
  // (1.8s gap prevents Wave 1 + Wave 2 requests from colliding into proxy rate limits on mobile)
  useEffect(() => {
    window.__logBootEvent?.('04_app_mounted', `class=${initial.characterClass} lv=${initial.level ?? 1}`);
    let rafId = 0;
    let timerId = 0;
    rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => {
        window.__logBootEvent?.('05_mount3d_triggered');
        setMount3D(true);
      }, 1800);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [initial.characterClass, initial.level]);

  const [savedPosition, setSavedPosition] = useState<{ x: number; z: number } | undefined>(
    initial.lastPosition,
  );
  const lastSavedPosRef = useRef<{ x: number; z: number }>(
    initial.lastPosition ?? { x: 0, z: 2.3 },
  );
  const lastPosSaveTimeRef = useRef<number>(0);

  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isMerchantOpen, setIsMerchantOpen] = useState(false);
  const [isClassMasterOpen, setIsClassMasterOpen] = useState(false);
  const [isMissionBoardOpen, setIsMissionBoardOpen] = useState(false);
  const [isRescueDialogueOpen, setIsRescueDialogueOpen] = useState(false);
  const [isTechVendorOpen, setIsTechVendorOpen] = useState(false);
  const [activeClassVendor, setActiveClassVendor] = useState<PlayableClassId | null>(null);
  const [secretPortalUnlocked, setSecretPortalUnlocked] = useState<boolean>(
    Boolean(initial.secretPortalUnlocked),
  );
  const [isSecretPortalModalOpen, setIsSecretPortalModalOpen] = useState(false);
  const [activeVaultNpc, setActiveVaultNpc] = useState<SecretVaultNpcId | null>(null);
  const [isArmorStandModalOpen, setIsArmorStandModalOpen] = useState(false);
  const [armorStandGear, setArmorStandGear] = useState<EquippedGear>(() => ({
    ...EMPTY_EQUIPMENT,
  }));
  const [armorStandYaw, setArmorStandYaw] = useState(0);
  const [armorStandAutoSpin, setArmorStandAutoSpin] = useState(false);
  const [studioCameraTarget, setStudioCameraTarget] = useState<'player' | 'stand'>('player');
  const [studioSubZone, setStudioSubZone] = useState<StudioSubZone>('stand_zone');
  const [hideStudioHud, setHideStudioHud] = useState(false);
  const [studioShutterFlash, setStudioShutterFlash] = useState(false);
  const [isRecordingStudioVideo, setIsRecordingStudioVideo] = useState(false);
  const [recordingElapsedSec, setRecordingElapsedSec] = useState(0);
  const [colorblindMode, setColorblindMode] = useState<ColorblindMode>(
    initial.colorblindMode ?? 'off',
  );
  const [isColorblindModalOpen, setIsColorblindModalOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraZoom, setCameraZoom] = useState<'close' | 'medium' | 'far'>('medium');
  const [bannerMessage, setBannerMessage] = useState<string | null>(
    initial.characterClass === 'sin_clase'
      ? 'Habla con Valerius (plaza central) para elegir tu clase. ¡Equipa tu Corona Real (+15% stats) en la Mochila!'
      : 'Desafía a los 3 Portadores de Reencarnación al norte o forja gemas al este.',
  );

  const [skillCooldowns, setSkillCooldowns] = useState<Record<string, number>>({});
  const [critBuffRemainingSec, setCritBuffRemainingSec] = useState(0);

  const joystickRef = useRef({ x: 0, y: 0 });
  const jumpTriggerRef = useRef(false);
  const attackTriggerRef = useRef<AttackType | null>(null);
  const shieldGuardTriggerRef = useRef(false);
  const skillTriggerRef = useRef<ActiveSkillCast | null>(null);
  const captureStudioPhotoRef = useRef<((label?: string) => boolean) | null>(null);
  const studioVideoRecorderRef = useRef<StudioVideoRecorderHandle | null>(null);
  const shutterTimerRef = useRef<number | null>(null);
  const videoTimerRef = useRef<number | null>(null);
  const videoStartMsRef = useRef<number>(0);
  const videoMinChimePlayedRef = useRef(false);

  const { statBreakdown, bonusMoveSpeedPct, bonusCritPct, totalPercentBonus } = useMemo(() => {
    const base = { ...BASE_CHARACTER_STATS };
    const allocated = computeAllocatedBonus(allocatedStats);
    const permanent = {
      hp: permanentStats.hp,
      sp: permanentStats.sp,
      atk: permanentStats.atk,
      def: permanentStats.def,
      vel: permanentStats.vel,
    };
    const gear = { hp: 0, sp: 0, atk: 0, def: 0, vel: 0 };
    const gems = { hp: 0, sp: 0, atk: 0, def: 0, vel: 0 };
    let moveSpeedPct = 0;
    let critBonusPct = 0;
    let percentBonus = 0;

    (Object.values(equippedGear) as Array<GameItem | null>).forEach((item) => {
      if (!item) return;
      gear.hp += item.stats.hp ?? 0;
      gear.sp += item.stats.sp ?? 0;
      gear.atk += item.stats.atk ?? 0;
      gear.def += item.stats.def ?? 0;
      gear.vel += item.stats.vel ?? 0;
      moveSpeedPct += item.stats.moveSpeed ?? 0;
      critBonusPct += item.stats.critPct ?? 0;
      percentBonus += item.statPercentBonus ?? 0;

      const gemBonus = getItemSocketedGemStats(item);
      gems.hp += gemBonus.hp ?? 0;
      gems.sp += gemBonus.sp ?? 0;
      gems.atk += gemBonus.atk ?? 0;
      gems.def += gemBonus.def ?? 0;
      gems.vel += gemBonus.vel ?? 0;
      moveSpeedPct += gemBonus.moveSpeed ?? 0;
      critBonusPct += gemBonus.critPct ?? 0;
    });

    const subtotal = {
      hp: base.hp + allocated.hp + permanent.hp + gear.hp + gems.hp,
      sp: base.sp + allocated.sp + permanent.sp + gear.sp + gems.sp,
      atk: base.atk + allocated.atk + permanent.atk + gear.atk + gems.atk,
      def: base.def + allocated.def + permanent.def + gear.def + gems.def,
      vel: base.vel + allocated.vel + permanent.vel + gear.vel + gems.vel,
    };

    // Apply percentage relics (e.g. Corona del Rey Arturo +15%, Corona Imperial Carmesí +18%)
    if (percentBonus > 0) {
      const mult = percentBonus / 100;
      const pctHp = Math.round(subtotal.hp * mult);
      const pctSp = Math.round(subtotal.sp * mult);
      const pctAtk = Math.round(subtotal.atk * mult);
      const pctDef = Math.round(subtotal.def * mult);
      const pctVel = Math.round(subtotal.vel * mult);

      gear.hp += pctHp;
      gear.sp += pctSp;
      gear.atk += pctAtk;
      gear.def += pctDef;
      gear.vel += pctVel;

      const baseCritBeforePct = 10 + Math.max(0, subtotal.vel - 100) * 0.6 + critBonusPct;
      critBonusPct += Math.round(baseCritBeforePct * mult * 10) / 10;
      moveSpeedPct += percentBonus;
    }

    const total = {
      hp: base.hp + allocated.hp + permanent.hp + gear.hp + gems.hp,
      sp: base.sp + allocated.sp + permanent.sp + gear.sp + gems.sp,
      atk: base.atk + allocated.atk + permanent.atk + gear.atk + gems.atk,
      def: base.def + allocated.def + permanent.def + gear.def + gems.def,
      vel: base.vel + allocated.vel + permanent.vel + gear.vel + gems.vel,
    };

    const breakdown: StatBreakdown = { base, allocated, permanent, gear, gems, total };
    return {
      statBreakdown: breakdown,
      bonusMoveSpeedPct: moveSpeedPct,
      bonusCritPct: critBonusPct,
      totalPercentBonus: percentBonus,
    };
  }, [allocatedStats, equippedGear, permanentStats]);

  const totalStats = statBreakdown.total;
  const hasRangedRuleException =
    isRangedExceptionWeapon(equippedGear.arma1) || isRangedExceptionWeapon(equippedGear.arma2);
  const activeCritBuffPct = critBuffRemainingSec > 0 ? 20 : 0;
  const rawCritChancePercent =
    Math.round(
      (10 + Math.max(0, totalStats.vel - 100) * 0.6 + bonusCritPct + activeCritBuffPct) * 10,
    ) / 10;
  // Standard cap is 100%, EXCEPT bows and pistols/rifles bypass the cap completely!
  const critChancePercent = hasRangedRuleException
    ? rawCritChancePercent
    : Math.min(100, rawCritChancePercent);
  // Movement Speed combines VEL + dedicated Velocidad de Movimiento % gems (uncapped!)
  const effectiveMoveSpeed = totalStats.vel + bonusMoveSpeedPct;

  // Tick active skill cooldowns & 20s crit buff smoothly
  const hasActiveTimers =
    critBuffRemainingSec > 0 || Object.values(skillCooldowns).some((v) => v > 0);
  useEffect(() => {
    if (!hasActiveTimers) return;
    const t = window.setInterval(() => {
      setCritBuffRemainingSec((prev) => (prev > 0.25 ? +(prev - 0.25).toFixed(2) : 0));
      setSkillCooldowns((prev) => {
        let changed = false;
        const next: Record<string, number> = {};
        for (const [id, rem] of Object.entries(prev)) {
          if (rem > 0.25) {
            next[id] = +(rem - 0.25).toFixed(2);
            changed = true;
          } else if (rem > 0) {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 250);
    return () => window.clearInterval(t);
  }, [hasActiveTimers]);

  const [currentHp, setCurrentHp] = useState<number>(totalStats.hp);
  const [playerHurtFlash, setPlayerHurtFlash] = useState(false);
  const prevMaxHpRef = useRef(totalStats.hp);

  useEffect(() => {
    const delta = totalStats.hp - prevMaxHpRef.current;
    prevMaxHpRef.current = totalStats.hp;
    setCurrentHp((prev) => {
      if (delta > 0) return Math.min(totalStats.hp, prev + delta);
      return Math.min(totalStats.hp, prev);
    });
  }, [totalStats.hp]);

  useEffect(() => {
    if (currentZone !== 'cemetery' || currentHp >= totalStats.hp) return;
    const t = window.setInterval(() => {
      setCurrentHp((prev) => Math.min(totalStats.hp, prev + Math.max(8, Math.ceil(totalStats.hp * 0.12))));
    }, 350);
    return () => window.clearInterval(t);
  }, [currentHp, currentZone, totalStats.hp]);

  const [hud, setHud] = useState<PlayerHudSnapshot>({
    name: 'Elid',
    level: 1,
    hp: totalStats.hp,
    maxHp: totalStats.hp,
    sp: totalStats.sp,
    maxSp: totalStats.sp,
    expPercent: 0,
    isGrounded: true,
    isLevitating: getReencarnacionTier(equippedGear.alas) > 0,
    haloCrimson: false,
    nearChest: false,
    nearMerchant: false,
    nearClassMaster: false,
    nearMissionGiver: false,
    nearTechVendor: false,
    nearClassVendor: null,
    nearReincarnationNpc: null,
    nearPortal: false,
    nearBossPortal: false,
    nearSecretAltar: false,
    nearSecretPortal: false,
    nearVaultNpc: null,
    currentZone: 'cemetery',
    trialEnemiesAlive: 0,
    bossPhase: 1,
    bossDefeated: false,
    bossDps: 0,
    chestOpened: false,
    position: {
      x: initial.lastPosition?.x ?? 0,
      y: 0,
      z: initial.lastPosition?.z ?? 2.3,
    },
    targetNpc: {
      name: 'Guardián de Práctica',
      hp: 500,
      maxHp: 500,
      inRange: false,
      isRespawning: false,
      lastHitId: 0,
      lastDamage: 0,
      lastAttackLabel: '',
      isCrit: false,
    },
  });

  // Throttled position tracking in Cemetery so the player always resumes right where they left off
  useEffect(() => {
    if (currentZone !== 'cemetery') return;
    const { x, z } = hud.position;
    const dx = x - lastSavedPosRef.current.x;
    const dz = z - lastSavedPosRef.current.z;
    const now = performance.now();
    if (dx * dx + dz * dz > 0.25 && now - lastPosSaveTimeRef.current > 1200) {
      const nextPos = { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 };
      lastSavedPosRef.current = nextPos;
      lastPosSaveTimeRef.current = now;
      setSavedPosition(nextPos);
    }
  }, [currentZone, hud.position]);

  // Floating combat damage readout timer
  const [visibleHitId, setVisibleHitId] = useState(0);
  useEffect(() => {
    if (hud.targetNpc.lastHitId === 0) return;
    setVisibleHitId(hud.targetNpc.lastHitId);
    const t = window.setTimeout(() => setVisibleHitId(0), 1400);
    return () => window.clearTimeout(t);
  }, [hud.targetNpc.lastHitId]);

  // Purge legacy v1 IndexedDB backup once and auto-recover clean v2 backup if localStorage was cleared
  useEffect(() => {
    let cancelled = false;
    void clearLegacyIndexedDbSave();
    try {
      const hasLocal = Boolean(localStorage.getItem(STORAGE_KEY));
      if (hasLocal) return;
    } catch {
      return;
    }
    void readIndexedDbSave<SavedProgress>().then((recovered) => {
      if (cancelled || !recovered || recovered.schemaVersion !== SAVE_SCHEMA_VERSION) {
        return;
      }
      const clean = sanitizeSavedProgressObject(recovered);
      if (!clean) return;
      setEquippedGear(clean.equippedGear);
      setInventory(clean.inventory);
      setGold(clean.gold);
      setGemPouch(clean.gemPouch);
      setCharacterClass(clean.characterClass);
      setSubclass(clean.subclass ?? null);
      setCompletedClasses(clean.completedClasses);
      setLearnedSkillIds(clean.learnedSkillIds);
      setCompletedReincarnations(clean.completedReincarnations);
      setPermanentStats(clean.permanentStats);
      setLevel(clean.level ?? 1);
      setExp(clean.exp ?? 0);
      setUnspentStatPoints(clean.unspentStatPoints ?? 0);
      setAllocatedStats(clean.allocatedStats ?? { ...EMPTY_ALLOCATED_POINTS });
      setActiveQuest(clean.activeQuest);
      setRescueMissionStatus(clean.rescueMissionStatus ?? 'available');
      setSecretPortalUnlocked(Boolean(clean.secretPortalUnlocked));
      setColorblindMode(clean.colorblindMode ?? 'off');
      if (clean.lastPosition) {
        lastSavedPosRef.current = clean.lastPosition;
        setSavedPosition(clean.lastPosition);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist progress & last cemetery location locally (clean v2 schema, debounced + immediate flush on exit)
  const buildLocalSavePayload = useCallback((): SavedProgress => {
    return {
      schemaVersion: SAVE_SCHEMA_VERSION,
      equippedGear,
      inventory,
      gold,
      gemPouch,
      characterClass,
      subclass,
      completedClasses,
      learnedSkillIds,
      completedReincarnations,
      permanentStats,
      level,
      exp,
      unspentStatPoints,
      allocatedStats,
      activeQuest,
      rescueMissionStatus,
      secretPortalUnlocked,
      colorblindMode,
      lastPosition: savedPosition ?? lastSavedPosRef.current,
    };
  }, [
    equippedGear,
    inventory,
    gold,
    gemPouch,
    characterClass,
    subclass,
    completedClasses,
    learnedSkillIds,
    completedReincarnations,
    permanentStats,
    level,
    exp,
    unspentStatPoints,
    allocatedStats,
    activeQuest,
    rescueMissionStatus,
    secretPortalUnlocked,
    colorblindMode,
    savedPosition,
  ]);

  const latestSavePayloadRef = useRef<SavedProgress>(initial);
  latestSavePayloadRef.current = buildLocalSavePayload();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const payload = latestSavePayloadRef.current;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
      void writeIndexedDbSave(payload);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [buildLocalSavePayload]);

  useEffect(() => {
    const flushNow = () => {
      const payload = latestSavePayloadRef.current;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const handleExportLocalSave = useCallback(() => {
    downloadLocalSaveBackup(buildLocalSavePayload());
    setBannerMessage('Respaldo local descargado (elid-partida-local.json).');
  }, [buildLocalSavePayload]);

  const handleImportLocalSave = useCallback((file: File) => {
    void file.text().then((text) => {
      try {
        const parsed = JSON.parse(text) as Partial<SavedProgress>;
        const clean = sanitizeSavedProgressObject(parsed);
        if (!clean) {
          setBannerMessage('Archivo de respaldo no válido.');
          return;
        }
        setEquippedGear(clean.equippedGear);
        setInventory(clean.inventory);
        setGold(clean.gold);
        setGemPouch(clean.gemPouch);
        setCharacterClass(clean.characterClass);
        setSubclass(clean.subclass ?? null);
        setCompletedClasses(clean.completedClasses);
        setLearnedSkillIds(clean.learnedSkillIds);
        setCompletedReincarnations(clean.completedReincarnations);
        setPermanentStats(clean.permanentStats);
        setLevel(clean.level ?? 1);
        setExp(clean.exp ?? 0);
        setUnspentStatPoints(clean.unspentStatPoints ?? 0);
        setAllocatedStats(clean.allocatedStats ?? { ...EMPTY_ALLOCATED_POINTS });
        setActiveQuest(clean.activeQuest);
        setRescueMissionStatus(clean.rescueMissionStatus ?? 'available');
        setSecretPortalUnlocked(Boolean(clean.secretPortalUnlocked));
        setColorblindMode(clean.colorblindMode ?? 'off');
        if (clean.lastPosition) {
          lastSavedPosRef.current = clean.lastPosition;
          setSavedPosition(clean.lastPosition);
        }
        setIsStatsOpen(false);
        setBannerMessage('¡Partida local restaurada y saneada con éxito!');
      } catch {
        setBannerMessage('No se pudo leer el archivo de respaldo.');
      }
    });
  }, []);

  // Keyboard shortcut 'I' for Inventory, 'Escape' to close modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyI') {
        setIsInventoryOpen((prev) => !prev);
        setIsStatsOpen(false);
        setIsMerchantOpen(false);
        setIsClassMasterOpen(false);
        setIsMissionBoardOpen(false);
        setIsRescueDialogueOpen(false);
        setIsTechVendorOpen(false);
        setSelectedReincarnationNpc(null);
        setActiveClassVendor(null);
        setIsSecretPortalModalOpen(false);
        setActiveVaultNpc(null);
        setIsColorblindModalOpen(false);
      } else if (e.code === 'Escape') {
        setIsInventoryOpen(false);
        setIsStatsOpen(false);
        setIsMerchantOpen(false);
        setIsClassMasterOpen(false);
        setIsMissionBoardOpen(false);
        setIsRescueDialogueOpen(false);
        setIsTechVendorOpen(false);
        setSelectedReincarnationNpc(null);
        setActiveClassVendor(null);
        setIsSecretPortalModalOpen(false);
        setActiveVaultNpc(null);
        setIsColorblindModalOpen(false);
        setDemoVictoryOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const showTimedBanner = useCallback((msg: string) => {
    setBannerMessage(msg);
  }, []);

  useEffect(() => {
    if (!bannerMessage) return;
    const t = window.setTimeout(() => setBannerMessage(null), 3800);
    return () => window.clearTimeout(t);
  }, [bannerMessage]);

  const handleEquipItem = useCallback(
    (item: GameItem, targetSlot?: EquipmentSlot) => {
      const blockReason = getEquipBlockReason(item, characterClass, subclass);
      if (blockReason) {
        gameAudio.playEquip(false);
        showTimedBanner(blockReason);
        return;
      }

      setEquippedGear((prev) => {
        const next: EquippedGear = { ...prev };
        const returnedToBag: GameItem[] = [];
        const isWeaponSlot = item.slot === 'arma1' || item.slot === 'arma2';

        let resolvedSlot: EquipmentSlot = targetSlot ?? item.slot;
        let clearOtherWeaponHand = false;

        if (isWeaponSlot) {
          const resolution = resolveWeaponEquipSlot(item, prev, characterClass, subclass, targetSlot);
          resolvedSlot = resolution.targetSlot;
          clearOtherWeaponHand = resolution.clearOtherHand;
        }

        const currentlyEquipped = prev[resolvedSlot];
        if (currentlyEquipped && currentlyEquipped.id !== item.id) {
          returnedToBag.push(currentlyEquipped);
        }

        if (resolvedSlot === 'arma1' || resolvedSlot === 'arma2') {
          const otherSlot: EquipmentSlot = resolvedSlot === 'arma1' ? 'arma2' : 'arma1';
          const otherItem = prev[otherSlot];
          const isTwoHandedStyle = (st?: string) => st === 'archer_bow' || st === 'gunner_rifle';
          if (
            otherItem &&
            (clearOtherWeaponHand ||
              isTwoHandedStyle(item.visualStyle) ||
              isTwoHandedStyle(otherItem.visualStyle))
          ) {
            returnedToBag.push(otherItem);
            next[otherSlot] = null;
          }
        }

        next[resolvedSlot] = item;

        setInventory((inv) => {
          const withoutNew = inv.filter((i) => i.id !== item.id);
          return returnedToBag.length > 0 ? [...returnedToBag, ...withoutNew] : withoutNew;
        });
        return next;
      });
      gameAudio.playEquip(getReencarnacionTier(item) > 0 || Boolean(item.statPercentBonus));
    },
    [characterClass, subclass, showTimedBanner],
  );

  const handleLearnSkillBook = useCallback(
    (book: GameItem) => {
      if (book.itemType !== 'skill_book' || !book.teachesSkillId) return;
      if (characterClass === 'sin_clase') {
        showTimedBanner('Primero elige una clase con Valerius para estudiar libros de habilidad.');
        return;
      }
      if (book.requiredClass !== 'sin_clase' && book.requiredClass !== characterClass) {
        showTimedBanner(
          `Este libro solo puede aprenderlo la clase ${getClassDisplayName(book.requiredClass)}.`,
        );
        return;
      }
      const skill = getSkillById(book.teachesSkillId);
      if (!skill) return;
      if (learnedSkillIds.includes(skill.id)) {
        setInventory((prev) => prev.filter((it) => it.id !== book.id));
        showTimedBanner(`Ya dominabas ${skill.name}.`);
        return;
      }
      setLearnedSkillIds((prev) => [...prev, skill.id]);
      setInventory((prev) => prev.filter((it) => it.id !== book.id));
      gameAudio.playQuestComplete();
      showTimedBanner(
        `¡Habilidad aprendida: ${skill.name}! Apareció su botón circular a la derecha de la pantalla.`,
      );
    },
    [characterClass, learnedSkillIds, showTimedBanner],
  );

  const handleCastSkill = useCallback(
    (skill: SkillDefinition) => {
      if ((skillCooldowns[skill.id] ?? 0) > 0) return;

      // Burn damage scales directly from the player's critical hit power (e.g. ~500 crit -> ~500 burn/tick)
      const estimatedCritDamage = Math.max(35, Math.round(totalStats.atk * 1.48 * 1.55));
      skillTriggerRef.current = {
        skillId: skill.id,
        slotIndex: skill.slotIndex,
        kind: skill.kind,
        classId: skill.classId,
        name: skill.name,
        damageMult: skill.damageMult ?? 1.35,
        hitCount: skill.hitCount ?? 1,
        slowDurationSec: skill.kind === 'slow' ? (skill.durationSec ?? 8) : undefined,
        slowFactor: skill.kind === 'slow' ? Math.max(0.25, 1 - (skill.slowPct ?? 55) / 100) : undefined,
        burnDurationSec: skill.burnDurationSec,
        burnDamagePerTick: skill.kind === 'burn_triple' ? estimatedCritDamage : undefined,
        accentColor: skill.accentColor,
        castTimestamp: Date.now(),
      };
      setSkillCooldowns((prev) => ({
        ...prev,
        [skill.id]: skill.cooldownSec,
      }));
      if (skill.kind === 'buff_crit') {
        setCritBuffRemainingSec(skill.durationSec ?? 20);
        showTimedBanner(`¡${skill.name}! +${skill.critBonusPct ?? 20}% Crítico durante ${skill.durationSec ?? 20} s.`);
      } else if (skill.kind === 'eclipse_ultimate') {
        showTimedBanner(`¡${skill.name}! Relámpagos del Eclipse desatados.`);
      }
    },
    [showTimedBanner, skillCooldowns, totalStats.atk],
  );

  const handleUnequipSlot = useCallback((slot: EquipmentSlot) => {
    setEquippedGear((prev) => {
      const removed = prev[slot];
      if (!removed) return prev;
      setInventory((inv) => [removed, ...inv]);
      return { ...prev, [slot]: null };
    });
    gameAudio.playEquip(false);
  }, []);

  const handleUnequipAll = useCallback(() => {
    setEquippedGear((prev) => {
      const removedItems = (Object.values(prev) as Array<GameItem | null>).filter(
        (item): item is GameItem => item !== null,
      );
      if (removedItems.length > 0) {
        setInventory((inv) => [...removedItems, ...inv]);
      }
      return { ...EMPTY_EQUIPMENT };
    });
    gameAudio.playEquip(false);
  }, []);

  const handleGoldEarned = useCallback((amount: number) => {
    setGold((prev) => prev + amount);
  }, []);

  const handleExpEarned = useCallback(
    (amount: number) => {
      if (amount <= 0 || levelRef.current >= MAX_LEVEL) return;
      const result = applyExpGain(levelRef.current, expRef.current, amount);
      levelRef.current = result.level;
      expRef.current = result.exp;
      setLevel(result.level);
      setExp(result.exp);

      if (result.levelsGained > 0) {
        setUnspentStatPoints((prev) => prev + result.statPointsEarned);
        setCurrentHp(totalStats.hp);
        gameAudio.playQuestComplete();
        showTimedBanner(
          result.level >= MAX_LEVEL
            ? `¡NIVEL MÁXIMO ${MAX_LEVEL} ALCANZADO! +${result.statPointsEarned} pts de atributo disponibles (toca tu retrato).`
            : `¡SUBISTE A NIVEL ${result.level}! +${result.statPointsEarned} puntos para repartir (toca tu retrato).`,
        );
      }
    },
    [showTimedBanner, totalStats.hp],
  );

  const handleAllocateStat = useCallback(
    (stat: keyof AllocatedStatPoints, amount = 1) => {
      const spend = Math.min(amount, unspentStatPoints);
      if (spend <= 0) return;
      setUnspentStatPoints((prev) => Math.max(0, prev - spend));
      setAllocatedStats((prev) => ({
        ...prev,
        [stat]: (prev[stat] ?? 0) + spend,
      }));
      gameAudio.playEquip(false);
    },
    [unspentStatPoints],
  );

  const handleResetAllocatedStats = useCallback(() => {
    const totalFromLevels = Math.max(0, level - 1) * STAT_POINTS_PER_LEVEL;
    setAllocatedStats({ ...EMPTY_ALLOCATED_POINTS });
    setUnspentStatPoints(totalFromLevels);
    gameAudio.playEquip(false);
    showTimedBanner(`Puntos de nivel reiniciados: tienes ${totalFromLevels} pts para repartir.`);
  }, [level, showTimedBanner]);

  const handleOpenStats = useCallback(() => {
    setIsInventoryOpen(false);
    setIsMerchantOpen(false);
    setIsClassMasterOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setIsTechVendorOpen(false);
    setSelectedReincarnationNpc(null);
    setActiveClassVendor(null);
    setIsStatsOpen(true);
    gameAudio.playEquip(false);
  }, []);

  const handleOpenMerchant = useCallback(() => {
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsClassMasterOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setIsTechVendorOpen(false);
    setSelectedReincarnationNpc(null);
    setActiveClassVendor(null);
    setIsMerchantOpen(true);
    gameAudio.playEquip(false);
  }, []);

  const handleOpenClassMaster = useCallback(() => {
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsMerchantOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setIsTechVendorOpen(false);
    setSelectedReincarnationNpc(null);
    setActiveClassVendor(null);
    setIsClassMasterOpen(true);
    gameAudio.playEquip(false);
  }, []);

  const handleOpenMissionBoard = useCallback(() => {
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsMerchantOpen(false);
    setIsClassMasterOpen(false);
    setIsRescueDialogueOpen(false);
    setIsTechVendorOpen(false);
    setSelectedReincarnationNpc(null);
    setActiveClassVendor(null);
    setIsMissionBoardOpen(true);
    gameAudio.playEquip(false);
  }, []);

  const handleOpenReincarnationNpc = useCallback((tier: ReincarnationTier) => {
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsMerchantOpen(false);
    setIsClassMasterOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setIsTechVendorOpen(false);
    setActiveClassVendor(null);
    setSelectedReincarnationNpc(tier);
    gameAudio.playEquip(false);
  }, []);

  const handleStartReincarnationTrial = useCallback(
    (tier: ReincarnationTier) => {
      const trial = REINCARNATION_TRIALS[tier];
      setSelectedReincarnationNpc(null);
      setActiveReincarnationTier(tier);
      setCurrentHp(totalStats.hp);
      setCurrentZone('reincarnation_arena');
      gameAudio.playPortalWarp();
      showTimedBanner(
        `${trial.questTitle} · Supera las ${trial.waves.length} oleadas para ganar ${trial.rewardWings.name}.`,
      );
    },
    [showTimedBanner, totalStats.hp],
  );

  const handleReincarnationCompleted = useCallback(
    (tier: ReincarnationTier) => {
      const trial = REINCARNATION_TRIALS[tier];
      const alreadyDone = completedReincarnations.includes(tier);

      if (!alreadyDone) {
        setCompletedReincarnations((prev) => [...prev, tier]);
      }
      setGold((prev) => prev + trial.rewardGold);

      const wingCopy: GameItem = {
        ...trial.rewardWings,
        stats: { ...trial.rewardWings.stats },
        effects: [...(trial.rewardWings.effects ?? [])],
      };

      const alreadyOwnsWing =
        equippedGear.alas?.id === wingCopy.id || inventory.some((it) => it.id === wingCopy.id);

      if (!alreadyOwnsWing) {
        const currentTier = getReencarnacionTier(equippedGear.alas);
        if (currentTier < tier) {
          setEquippedGear((prev) => {
            const prevWing = prev.alas;
            if (prevWing) {
              setInventory((inv) => [prevWing, ...inv]);
            }
            return { ...prev, alas: wingCopy };
          });
        } else {
          setInventory((prev) => [wingCopy, ...prev]);
        }
      }

      if (tier === 3) {
        setLearnedSkillIds((prev) =>
          prev.includes(REENCARNACION_3_ULTIMATE_SKILL.id)
            ? prev
            : [...prev, REENCARNACION_3_ULTIMATE_SKILL.id],
        );
        window.setTimeout(() => setDemoVictoryOpen(true), 700);
        showTimedBanner(
          `¡ASCENSIÓN SUPREMA! Ganaste ${wingCopy.name} y desbloqueaste tu 4ª habilidad épica: ${REENCARNACION_3_ULTIMATE_SKILL.name}.`,
        );
      } else {
        showTimedBanner(
          `¡${trial.questTitle} completada! Recibiste ${wingCopy.name} y +${trial.rewardGold.toLocaleString('es-ES')} oro. Cruza el portal sur para regresar.`,
        );
      }
      gameAudio.playQuestComplete();
    },
    [completedReincarnations, equippedGear.alas, inventory, showTimedBanner],
  );

  const handleAcceptRescueMission = useCallback(() => {
    setRescueMissionStatus('accepted');
    setIsMissionBoardOpen(false);
    gameAudio.playPortalWarp();
    showTimedBanner(
      '¡Misión aceptada! Se abrió el Portal de Misión en el altar norte. Crúzalo para rescatar al Escudero Aldric.',
    );
  }, [showTimedBanner]);

  const handleRescueAllyProtected = useCallback(() => {
    showTimedBanner(
      '¡Escudero Aldric se cubre detrás de tu espalda! Elimina a los monstruos sombríos.',
    );
  }, [showTimedBanner]);

  const handleRescueAllDefeated = useCallback(() => {
    gameAudio.playQuestComplete();
    showTimedBanner(
      '¡Todos los monstruos eliminados! El Escudero Aldric quiere darte las gracias.',
    );
    window.setTimeout(() => {
      if (currentZoneRef.current === 'rescue_arena') {
        setIsRescueDialogueOpen(true);
      }
    }, 650);
  }, [showTimedBanner]);

  const handleRescueAllyTap = useCallback(() => {
    if (hud.rescue && hud.rescue.monstersAlive === 0) {
      setIsRescueDialogueOpen(true);
    } else {
      showTimedBanner('¡Derrota primero a los monstruos que rodean al Escudero Aldric!');
    }
  }, [hud.rescue, showTimedBanner]);

  const handleClaimRescueReward = useCallback(
    (equipNow: boolean) => {
      const alreadyOwned =
        equippedGear.collar?.id === RELIC_SENTINEL_HEART.id ||
        inventory.some((it) => it.id === RELIC_SENTINEL_HEART.id);

      setRescueMissionStatus('completed');
      setGold((prev) => prev + 15000);
      setIsRescueDialogueOpen(false);

      if (!alreadyOwned) {
        const freshRelic: GameItem = {
          ...RELIC_SENTINEL_HEART,
          stats: { ...RELIC_SENTINEL_HEART.stats },
          effects: [...(RELIC_SENTINEL_HEART.effects ?? [])],
        };
        if (equipNow) {
          handleEquipItem(freshRelic, 'collar');
        } else {
          setInventory((prev) => [freshRelic, ...prev]);
          gameAudio.playQuestComplete();
        }
        showTimedBanner(
          `¡Recibiste la reliquia mítica ${freshRelic.name} y +15.000 oro! Puedes volver al Cementerio por el portal sur.`,
        );
      } else {
        gameAudio.playQuestComplete();
        showTimedBanner(
          '¡Escudero Aldric a salvo otra vez! Recibiste +15.000 oro. Regresa por el portal sur.',
        );
      }
    },
    [equippedGear.collar?.id, handleEquipItem, inventory, showTimedBanner],
  );

  const handleCloseRescueDialogue = useCallback(() => {
    if (rescueMissionStatus === 'accepted' && hud.rescue?.monstersAlive === 0) {
      handleClaimRescueReward(false);
      return;
    }
    setIsRescueDialogueOpen(false);
  }, [handleClaimRescueReward, hud.rescue?.monstersAlive, rescueMissionStatus]);

  const handleOpenClassVendor = useCallback((classId: PlayableClassId) => {
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsMerchantOpen(false);
    setIsClassMasterOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setIsTechVendorOpen(false);
    setSelectedReincarnationNpc(null);
    setActiveClassVendor(classId);
    gameAudio.playEquip(false);
  }, []);

  const handleOpenTechVendor = useCallback(() => {
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsMerchantOpen(false);
    setIsClassMasterOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setSelectedReincarnationNpc(null);
    setActiveClassVendor(null);
    setIsTechVendorOpen(true);
    gameAudio.playEquip(false);
  }, []);

  const handleBuyFuturisticOffer = useCallback(
    (offer: FuturisticShopOffer, equipImmediately: boolean) => {
      if (gold < offer.price) {
        showTimedBanner('No tienes suficiente oro para adquirir esta pieza futurista.');
        return;
      }
      setGold((prev) => Math.max(0, prev - offer.price));
      const purchased = cloneShopItemInstance(offer.item);
      if (equipImmediately && !getEquipBlockReason(purchased, characterClass)) {
        handleEquipItem(purchased, purchased.slot);
        showTimedBanner(`Adquirido y equipado: ${purchased.name}.`);
      } else {
        setInventory((prev) => [purchased, ...prev]);
        gameAudio.playEquip(false);
        showTimedBanner(
          equipImmediately && characterClass === 'sin_clase'
            ? `Adquirido: ${purchased.name} (en Mochila · elige una clase con Valerius para equiparlo).`
            : `Adquirido: ${purchased.name} (guardado en tu Mochila).`,
        );
      }
    },
    [characterClass, gold, handleEquipItem, showTimedBanner],
  );

  const handleBuyFullFuturisticSet = useCallback(() => {
    if (characterClass === 'sin_clase') {
      showTimedBanner('Elige una clase con Valerius (plaza central) antes de equipar el Set Aegis Vanguardia.');
      return;
    }
    void retryImport(() => import('./data/futuristicShop')).then(({ FUTURISTIC_SHOP_OFFERS }) => {
      const nextGear: EquippedGear = { ...equippedGear };
      let nextInventory = [...inventory];
      let totalCost = 0;
      const toBuy: FuturisticShopOffer[] = [];

      for (const offer of FUTURISTIC_SHOP_OFFERS) {
        const style = offer.item.visualStyle;
        const alreadyEquipped = nextGear[offer.item.slot]?.visualStyle === style;
        if (alreadyEquipped) continue;

        const invIndex = nextInventory.findIndex((it) => it.visualStyle === style);
        if (invIndex >= 0) {
          const existing = nextInventory[invIndex];
          nextInventory.splice(invIndex, 1);
          const prevInSlot = nextGear[offer.item.slot];
          if (prevInSlot) {
            nextInventory = [prevInSlot, ...nextInventory];
          }
          nextGear[offer.item.slot] = existing;
        } else {
          totalCost += offer.price;
          toBuy.push(offer);
        }
      }

      if (gold < totalCost) {
        showTimedBanner(
          `Necesitas ${totalCost.toLocaleString('es-ES')} oro para completar el Set Aegis Vanguardia.`,
        );
        return;
      }

      for (const offer of toBuy) {
        const fresh = cloneShopItemInstance(offer.item);
        const prevInSlot = nextGear[fresh.slot];
        if (prevInSlot) {
          nextInventory = [prevInSlot, ...nextInventory];
        }
        nextGear[fresh.slot] = fresh;
      }

      if (totalCost > 0) {
        setGold((prev) => Math.max(0, prev - totalCost));
      }
      setEquippedGear(nextGear);
      setInventory(nextInventory);
      setIsTechVendorOpen(false);
      gameAudio.playEquip(true);
      showTimedBanner('¡Set Completo Aegis Vanguardia equipado!');
    });
  }, [characterClass, equippedGear, gold, inventory, showTimedBanner]);

  const handleBuyClassShopItem = useCallback(
    (offer: ClassShopOffer, equipImmediately: boolean) => {
      if (gold < offer.price) {
        showTimedBanner('No tienes suficiente oro para comprar este objeto.');
        return;
      }
      setGold((prev) => Math.max(0, prev - offer.price));
      const purchased = cloneShopItemInstance(offer.item);
      const blockReason = getEquipBlockReason(purchased, characterClass, subclass);

      if (equipImmediately && !blockReason) {
        let targetSlot: EquipmentSlot | undefined = undefined;
        if (
          purchased.allowedSlots?.includes('anillo1') &&
          purchased.allowedSlots?.includes('anillo2')
        ) {
          if (equippedGear.anillo1 && !equippedGear.anillo2) {
            targetSlot = 'anillo2';
          } else {
            targetSlot = 'anillo1';
          }
        }
        handleEquipItem(purchased, targetSlot);
        showTimedBanner(`Comprado y equipado: ${purchased.name}.`);
      } else {
        setInventory((prev) => [purchased, ...prev]);
        gameAudio.playEquip(false);
        showTimedBanner(
          equipImmediately && blockReason
            ? `Comprado: ${purchased.name} (guardado en Mochila · ${blockReason})`
            : `Comprado: ${purchased.name} (guardado en tu Mochila).`,
        );
      }
    },
    [
      characterClass,
      subclass,
      equippedGear.anillo1,
      equippedGear.anillo2,
      gold,
      handleEquipItem,
      showTimedBanner,
    ],
  );

  // Helper to safely strip any trial loaner weapons from equipment & inventory while refunding socketed gems
  const reclaimLoanerWeapons = useCallback(
    (
      gearSnapshot: EquippedGear,
      invSnapshot: GameItem[],
    ): {
      nextGear: EquippedGear;
      nextInventory: GameItem[];
      vacatedSlot: EquipmentSlot | null;
      removedNames: string[];
      refundedGemsCount: number;
    } => {
      const nextGear: EquippedGear = { ...gearSnapshot };
      const gemsToRefund: Array<{ type: GemType; level: number }> = [];
      const removedNames: string[] = [];
      let vacatedSlot: EquipmentSlot | null = null;

      (['arma1', 'arma2'] as const).forEach((slot) => {
        const eq = nextGear[slot];
        if (eq && isTrialLoanerWeapon(eq)) {
          removedNames.push(eq.name);
          if (!vacatedSlot) vacatedSlot = slot;
          getItemSocketedGems(eq).forEach((g) => gemsToRefund.push({ type: g.type, level: g.level }));
          nextGear[slot] = null;
        }
      });

      const nextInventory: GameItem[] = [];
      invSnapshot.forEach((it) => {
        if (isTrialLoanerWeapon(it)) {
          removedNames.push(it.name);
          getItemSocketedGems(it).forEach((g) => gemsToRefund.push({ type: g.type, level: g.level }));
        } else {
          nextInventory.push(it);
        }
      });

      if (gemsToRefund.length > 0) {
        setGemPouch((prev) => {
          const updated: GemPouch = { ...prev };
          gemsToRefund.forEach((g) => {
            const key = getGemPouchKey(g.type, g.level);
            updated[key] = (updated[key] ?? 0) + 1;
          });
          return updated;
        });
      }

      return {
        nextGear,
        nextInventory,
        vacatedSlot,
        removedNames,
        refundedGemsCount: gemsToRefund.length,
      };
    },
    [],
  );

  const handleAcceptClassQuest = useCallback(
    (classId: PlayableClassId) => {
      if (completedClasses.length > 0) return;
      const def = CLASS_TRIALS[classId];
      const quest = createQuestFromClass(classId);

      // Clean any previous loaner weapon, then grant & auto-equip the trial loaner weapon for this class
      const { nextGear, nextInventory } = reclaimLoanerWeapons(equippedGear, inventory);
      const loanerItem: GameItem = { ...def.trialLoanerWeapon, stats: { ...def.trialLoanerWeapon.stats } };
      const targetSlot: EquipmentSlot = loanerItem.slot === 'arma2' ? 'arma2' : 'arma1';
      const displaced: GameItem[] = [];

      if (nextGear[targetSlot]) {
        displaced.push(nextGear[targetSlot]!);
      }
      // Bows are two-handed: free the secondary slot cleanly into inventory
      if (loanerItem.visualStyle === 'archer_bow') {
        const otherSlot: EquipmentSlot = targetSlot === 'arma1' ? 'arma2' : 'arma1';
        if (nextGear[otherSlot]) {
          displaced.push(nextGear[otherSlot]!);
          nextGear[otherSlot] = null;
        }
      }
      nextGear[targetSlot] = loanerItem;

      const updatedInv = [...displaced, ...nextInventory];
      setEquippedGear(nextGear);
      setInventory(updatedInv);

      setActiveQuest(quest);
      setIsClassMasterOpen(false);
      gameAudio.playPortalWarp();
      showTimedBanner(
        `¡Misión aceptada! Valerius te prestó ${loanerItem.name} para la prueba. Se abrió el Portal Dimensional.`,
      );
    },
    [completedClasses.length, equippedGear, inventory, reclaimLoanerWeapons, showTimedBanner],
  );

  const handleAbandonClassQuest = useCallback(() => {
    const { nextGear, nextInventory, removedNames, refundedGemsCount } = reclaimLoanerWeapons(
      equippedGear,
      inventory,
    );
    if (removedNames.length > 0) {
      setEquippedGear(nextGear);
      setInventory(nextInventory);
    }
    setActiveQuest(null);
    if (currentZone === 'trial_arena') {
      setCurrentZone('cemetery');
    }
    gameAudio.playEquip(false);
    showTimedBanner(
      removedNames.length > 0
        ? `Misión cancelada. Valerius retiró ${removedNames[0]}${refundedGemsCount > 0 ? ' (tus gemas volvieron a la mochila)' : ''}.`
        : 'Misión cancelada. El portal dimensional se ha cerrado.',
    );
  }, [currentZone, equippedGear, inventory, reclaimLoanerWeapons, showTimedBanner]);

  const handleAcceptSubclassQuest = useCallback(
    (subclassId: SubclassId) => {
      const def = SUBCLASS_TRIALS[subclassId];
      if (!def || characterClass !== def.parentClass || subclass || activeQuest) return;
      const quest = createQuestFromSubclass(subclassId);
      setActiveQuest(quest);
      setIsClassMasterOpen(false);
      gameAudio.playPortalWarp();
      showTimedBanner(
        `¡Misión secundaria aceptada: ${def.questTitle}! Cruza el Portal Dimensional para derrotar a ${def.targetKills} ${def.enemyName} (Nv. ${def.monsterLevel}).`,
      );
    },
    [activeQuest, characterClass, subclass, showTimedBanner],
  );

  const handleCompleteClassQuest = useCallback(() => {
    if (!activeQuest || activeQuest.progress < activeQuest.target) return;

    // Secondary Subclass Mission completion flow
    if (activeQuest.subclassId) {
      const subDef = SUBCLASS_TRIALS[activeQuest.subclassId];
      setSubclass(activeQuest.subclassId);
      setGold((prev) => prev + activeQuest.rewardGold);
      setPermanentStats((prev) => ({
        hp: prev.hp + (activeQuest.rewardStats.hp ?? 0),
        sp: prev.sp + (activeQuest.rewardStats.sp ?? 0),
        atk: prev.atk + (activeQuest.rewardStats.atk ?? 0),
        def: prev.def + (activeQuest.rewardStats.def ?? 0),
        vel: prev.vel + (activeQuest.rewardStats.vel ?? 0),
      }));
      setActiveQuest(null);
      setIsClassMasterOpen(false);
      gameAudio.playQuestComplete();
      const bonusText = `${formatStatRewards(activeQuest.rewardStats).join(', ')} permanentes y +${activeQuest.rewardGold.toLocaleString('es-ES')} oro`;
      showTimedBanner(
        `¡Subclase desbloqueada: ${subDef.displayName}! ${subDef.unlockSummary} Recibiste ${bonusText}.`,
      );
      return;
    }

    const def = CLASS_TRIALS[activeQuest.classId];
    const alreadyClaimedStats = completedClasses.includes(activeQuest.classId);

    // 1. Reclaim the temporary trial loaner weapon (returning any socketed gems safely to gemPouch!)
    const { nextGear, nextInventory, vacatedSlot, refundedGemsCount } = reclaimLoanerWeapons(
      equippedGear,
      inventory,
    );

    // 2. Ensure the player keeps the permanent monster-dropped weapon (and auto-equip it if they wore the loaner)
    const dropId = def.weaponDrop.id;
    const dropAlreadyEquipped =
      nextGear.arma1?.id === dropId || nextGear.arma2?.id === dropId;
    const dropInvIdx = nextInventory.findIndex((it) => it.id === dropId);
    const permanentWeapon: GameItem =
      dropInvIdx >= 0
        ? nextInventory[dropInvIdx]
        : { ...def.weaponDrop, stats: { ...def.weaponDrop.stats } };

    let finalInventory = nextInventory;
    if (!dropAlreadyEquipped) {
      if (vacatedSlot) {
        if (dropInvIdx >= 0) {
          finalInventory = nextInventory.filter((_, idx) => idx !== dropInvIdx);
        }
        // Two-handed bow safety when swapping into vacated slot
        if (permanentWeapon.visualStyle === 'archer_bow') {
          const otherSlot: EquipmentSlot = vacatedSlot === 'arma1' ? 'arma2' : 'arma1';
          if (nextGear[otherSlot]) {
            finalInventory = [nextGear[otherSlot]!, ...finalInventory];
            nextGear[otherSlot] = null;
          }
        }
        nextGear[vacatedSlot] = permanentWeapon;
      } else if (dropInvIdx < 0) {
        finalInventory = [permanentWeapon, ...nextInventory];
      }
    }

    // 3. Grant the 3 exclusive Class Skill Books into inventory!
    const classBooks = createClassSkillBooks(activeQuest.classId).filter(
      (b) =>
        !finalInventory.some((it) => it.id === b.id) &&
        !(b.teachesSkillId && learnedSkillIds.includes(b.teachesSkillId)),
    );
    if (classBooks.length > 0) {
      finalInventory = [...classBooks, ...finalInventory];
    }

    const sanitizedAfterClassChange = sanitizeEquipmentForClass(
      nextGear,
      finalInventory,
      activeQuest.classId,
      null,
    );
    setEquippedGear(sanitizedAfterClassChange.equippedGear);
    setInventory(sanitizedAfterClassChange.inventory);

    setCharacterClass(activeQuest.classId);
    setGold((prev) => prev + activeQuest.rewardGold);

    if (!alreadyClaimedStats) {
      setCompletedClasses((prev) => [...prev, activeQuest.classId]);
      setPermanentStats((prev) => ({
        hp: prev.hp + (activeQuest.rewardStats.hp ?? 0),
        sp: prev.sp + (activeQuest.rewardStats.sp ?? 0),
        atk: prev.atk + (activeQuest.rewardStats.atk ?? 0),
        def: prev.def + (activeQuest.rewardStats.def ?? 0),
        vel: prev.vel + (activeQuest.rewardStats.vel ?? 0),
      }));
    }

    setActiveQuest(null);
    setIsClassMasterOpen(false);
    gameAudio.playQuestComplete();

    const bonusText = `${formatStatRewards(activeQuest.rewardStats).join(', ')} permanentes y +${activeQuest.rewardGold.toLocaleString('es-ES')} oro`;
    const gemNote = refundedGemsCount > 0 ? ' (tus gemas del arma prestada volvieron a tu bolsa)' : '';
    showTimedBanner(
      `¡Ascendiste a ${def.displayName}! Valerius te entregó 3 Libros de Habilidad en tu Mochila y ${def.weaponDrop.name}${gemNote}. Recibiste ${bonusText}.`,
    );
  }, [
    activeQuest,
    completedClasses,
    equippedGear,
    inventory,
    learnedSkillIds,
    reclaimLoanerWeapons,
    showTimedBanner,
  ]);

  const handleEnemyRally = useCallback(() => {
    showTimedBanner('¡Al 5% de vida retroceden un poco y se lanzan a atacar TODOS JUNTOS!');
  }, [showTimedBanner]);

  const handlePlayerDamaged = useCallback(
    (rawDamage: number, attackerName: string, isGroupAttack: boolean) => {
      const mitigated = applyDefMitigation(rawDamage, totalStats.def);
      setPlayerHurtFlash(true);
      window.setTimeout(() => setPlayerHurtFlash(false), 360);

      setCurrentHp((prev) => {
        const next = prev - mitigated;
        if (next <= 0) {
          gameAudio.playPortalWarp();
          setCurrentZone('cemetery');
          showTimedBanner(
            `Caíste ante ${attackerName}. Regresaste a salvo al Cementerio con vida completa.`,
          );
          return totalStats.hp;
        }
        if (isGroupAttack) {
          showTimedBanner(`¡Ataque grupal de ${attackerName}! (-${mitigated} HP)`);
        }
        return next;
      });
    },
    [showTimedBanner, totalStats.def, totalStats.hp],
  );

  const handleWeaponLootDropped = useCallback(
    (item: GameItem) => {
      showTimedBanner(`¡Botín de clase caído: ${item.name}! Acércate o tócalo para recogerlo.`);
    },
    [showTimedBanner],
  );

  const handleWeaponLootCollected = useCallback(
    (item: GameItem) => {
      const alreadyOwned =
        inventory.some((it) => it.id === item.id) ||
        equippedGear.arma1?.id === item.id ||
        equippedGear.arma2?.id === item.id;

      if (!alreadyOwned) {
        setInventory((prev) => [item, ...prev]);
      }
      showTimedBanner(`¡Botín recogido: ${item.name}! Equípalo en tu Equipo/Mochila.`);
    },
    [equippedGear.arma1?.id, equippedGear.arma2?.id, inventory, showTimedBanner],
  );

  const handlePortalInteract = useCallback(() => {
    if (currentZone === 'cemetery') {
      if (rescueMissionStatus === 'accepted') {
        gameAudio.playPortalWarp();
        setIsInventoryOpen(false);
        setIsStatsOpen(false);
        setIsMerchantOpen(false);
        setIsClassMasterOpen(false);
        setIsMissionBoardOpen(false);
        setIsRescueDialogueOpen(false);
        setCurrentHp(totalStats.hp);
        setCurrentZone('rescue_arena');
        showTimedBanner(
          'Ruinas de la Guardia Caída · ¡El Escudero Aldric resiste con su escudo! Acércate para que se cubra detrás de ti.',
        );
        return;
      }
      if (!activeQuest) return;
      gameAudio.playPortalWarp();
      setIsInventoryOpen(false);
      setIsStatsOpen(false);
      setIsMerchantOpen(false);
      setIsClassMasterOpen(false);
      setIsMissionBoardOpen(false);
      setCurrentZone('trial_arena');
      showTimedBanner(
        activeQuest.progress >= activeQuest.target
          ? 'Ya completaste la prueba. Regresa por el portal para hablar con el Maestro de Clases.'
          : `Cripta de Pruebas · Derrota a ${activeQuest.target - activeQuest.progress} ${activeQuest.enemyName} y regresa por el portal.`,
      );
    } else if (currentZone === 'reincarnation_arena') {
      gameAudio.playPortalWarp();
      setActiveReincarnationTier(null);
      setCurrentZone('cemetery');
      showTimedBanner('Has regresado al Santuario del Cementerio.');
    } else if (currentZone === 'rescue_arena') {
      gameAudio.playPortalWarp();
      setIsRescueDialogueOpen(false);
      setCurrentZone('cemetery');
      showTimedBanner('Has regresado al Cementerio.');
    } else {
      gameAudio.playPortalWarp();
      setCurrentZone('cemetery');
      if (activeQuest && activeQuest.progress >= activeQuest.target) {
        showTimedBanner(
          '¡Prueba completada! Habla con el Maestro Valerius en el centro para reclamar tu clase y tus 3 Libros.',
        );
      } else {
        showTimedBanner('Has regresado al Cementerio.');
      }
    }
  }, [activeQuest, currentZone, rescueMissionStatus, showTimedBanner, totalStats.hp]);

  const handleBossPortalInteract = useCallback(() => {
    if (currentZone === 'cemetery') {
      gameAudio.playPortalWarp();
      setIsInventoryOpen(false);
      setIsStatsOpen(false);
      setIsMerchantOpen(false);
      setIsClassMasterOpen(false);
      setCurrentHp(totalStats.hp);
      setCurrentZone('boss_arena');
      showTimedBanner(
        'Trono del Coloso Abisal · ¡Prueba tu arma Nv. 45 contra Ignis! Salta para esquivar su onda sísmica.',
      );
    } else {
      gameAudio.playPortalWarp();
      setCurrentZone('cemetery');
      showTimedBanner('Has regresado al Cementerio.');
    }
  }, [currentZone, showTimedBanner, totalStats.hp]);

  const handleBossPhase2 = useCallback(() => {
    showTimedBanner(
      '¡Ignis desata FASE 2: Furia Abisal! Esquiva los orbes de fuego y salta la onda sísmica.',
    );
  }, [showTimedBanner]);

  const handleBossDefeated = useCallback(
    (dps: number) => {
      setGold((prev) => prev + 150000);
      showTimedBanner(
        `¡Ignis, Coloso Abisal derrotado! +150.000 oro · DPS promedio: ${dps.toLocaleString('es-ES')}/s.`,
      );
    },
    [showTimedBanner],
  );

  const handleRespawnBoss = useCallback(() => {
    gameAudio.playPortalWarp();
    setCurrentHp(totalStats.hp);
    setBossResetTrigger((prev) => prev + 1);
    showTimedBanner('¡Ignis, Coloso Abisal ha sido invocado de nuevo!');
  }, [showTimedBanner, totalStats.hp]);

  const handleQuestEnemyDefeated = useCallback(() => {
    setActiveQuest((prev) => {
      if (!prev) return prev;
      const nextProgress = Math.min(prev.target, prev.progress + 1);
      if (nextProgress >= prev.target) {
        showTimedBanner(
          '¡Requisitos cumplidos! Regresa por el portal verde y habla con el Maestro de Clases.',
        );
      } else {
        showTimedBanner(
          `${prev.enemyName} derrotado (${nextProgress}/${prev.target}).`,
        );
      }
      return { ...prev, progress: nextProgress };
    });
  }, [showTimedBanner]);

  const handleBuyGem = useCallback(
    (type: GemType, quantity: number) => {
      const meta = GEM_CATALOG[type];
      const cost = meta.priceLv1 * quantity;
      if (gold < cost || quantity <= 0) return;
      setGold((prev) => Math.max(0, prev - cost));
      const key = getGemPouchKey(type, 1);
      setGemPouch((prev) => ({
        ...prev,
        [key]: (prev[key] ?? 0) + quantity,
      }));
      gameAudio.playEquip(false);
    },
    [gold],
  );

  const handleCombineGem = useCallback(
    (type: GemType, level: number, mode: CombineMode, perfectBonus = false) => {
      setGemPouch((prev) => {
        const next: GemPouch = { ...prev };
        let fusedAny = false;

        if (mode === 'max') {
          // Cascade strictly 2x Lv. N -> 1x Lv. N+1 from Lv. 1 up to Lv. 15
          for (let lv = 1; lv < MAX_GEM_LEVEL; lv++) {
            const curKey = getGemPouchKey(type, lv);
            const count = next[curKey] ?? 0;
            const pairs = Math.floor(count / 2);
            if (pairs > 0) {
              const rem = count - pairs * 2;
              if (rem > 0) next[curKey] = rem;
              else delete next[curKey];

              const upKey = getGemPouchKey(type, lv + 1);
              next[upKey] = (next[upKey] ?? 0) + pairs;
              fusedAny = true;
            }
          }
        } else if (level >= 1 && level < MAX_GEM_LEVEL) {
          const curKey = getGemPouchKey(type, level);
          const count = next[curKey] ?? 0;
          const maxPairs = Math.floor(count / 2);
          const pairsToFuse = mode === 'one' ? Math.min(1, maxPairs) : maxPairs;
          if (pairsToFuse > 0) {
            const rem = count - pairsToFuse * 2;
            if (rem > 0) next[curKey] = rem;
            else delete next[curKey];

            const upKey = getGemPouchKey(type, level + 1);
            next[upKey] = (next[upKey] ?? 0) + pairsToFuse;
            fusedAny = true;
          }
        }

        if (fusedAny) {
          if (perfectBonus) {
            const lv1Key = getGemPouchKey(type, 1);
            next[lv1Key] = (next[lv1Key] ?? 0) + 1;
          }
          gameAudio.playEquip(true);
        }
        return fusedAny ? next : prev;
      });
    },
    [],
  );

  const handleSocketGem = useCallback(
    (
      itemId: string,
      source: 'equipped' | 'inventory',
      equippedSlot: EquipmentSlot | undefined,
      gemType: GemType,
      gemLevel: number,
    ) => {
      const gemKey = getGemPouchKey(gemType, gemLevel);
      if ((gemPouch[gemKey] ?? 0) < 1) return;

      const targetItem =
        source === 'equipped' && equippedSlot
          ? equippedGear[equippedSlot]
          : inventory.find((it) => it.id === itemId);

      if (!targetItem || !isItemSocketable(targetItem) || !isGemCompatibleWithItem(gemType, targetItem)) {
        return;
      }

      const existingGems = getItemSocketedGems(targetItem);
      const existingSameType = existingGems.find((g) => g.type === gemType) ?? null;

      // Enforce max sockets per item (3 standard, 4 on bows & pistols/rifles)
      const maxSockets = getMaxSocketsForItem(targetItem);
      if (!existingSameType && existingGems.length >= maxSockets) {
        return;
      }

      const nextGems = existingSameType
        ? existingGems.map((g) => (g.type === gemType ? { type: gemType, level: gemLevel } : g))
        : [...existingGems, { type: gemType, level: gemLevel }];

      const updatedItem: GameItem = {
        ...targetItem,
        socketedGems: nextGems,
        socketedGem: null,
      };

      // Update pouch: consume 1 new gem and refund any replaced gem of the same type
      setGemPouch((prev) => {
        const next: GemPouch = { ...prev };
        const remain = (next[gemKey] ?? 0) - 1;
        if (remain > 0) next[gemKey] = remain;
        else delete next[gemKey];

        if (existingSameType) {
          const prevKey = getGemPouchKey(existingSameType.type, existingSameType.level);
          next[prevKey] = (next[prevKey] ?? 0) + 1;
        }
        return next;
      });

      if (source === 'equipped' && equippedSlot) {
        setEquippedGear((prev) => ({
          ...prev,
          [equippedSlot]: updatedItem,
        }));
      } else {
        setInventory((prev) => prev.map((it) => (it.id === itemId ? updatedItem : it)));
      }

      const newTotalLv = nextGems.reduce((sum, g) => sum + g.level, 0);
      gameAudio.playEquip(newTotalLv >= WEAPON_GLOW_MIN_LEVEL);
    },
    [equippedGear, gemPouch, inventory],
  );

  const handleUnsocketGem = useCallback(
    (
      itemId: string,
      source: 'equipped' | 'inventory',
      equippedSlot: EquipmentSlot | undefined,
      gemType?: GemType,
    ) => {
      const targetItem =
        source === 'equipped' && equippedSlot
          ? equippedGear[equippedSlot]
          : inventory.find((it) => it.id === itemId);

      const currentGems = getItemSocketedGems(targetItem);
      if (!targetItem || currentGems.length === 0) return;

      const removedGem = gemType
        ? currentGems.find((g) => g.type === gemType)
        : currentGems[currentGems.length - 1];
      if (!removedGem) return;

      const remainingGems = currentGems.filter((g) => g.type !== removedGem.type);
      const updatedItem: GameItem = {
        ...targetItem,
        socketedGems: remainingGems,
        socketedGem: null,
      };

      const refundKey = getGemPouchKey(removedGem.type, removedGem.level);
      setGemPouch((prev) => ({
        ...prev,
        [refundKey]: (prev[refundKey] ?? 0) + 1,
      }));

      if (source === 'equipped' && equippedSlot) {
        setEquippedGear((prev) => ({
          ...prev,
          [equippedSlot]: updatedItem,
        }));
      } else {
        setInventory((prev) => prev.map((it) => (it.id === itemId ? updatedItem : it)));
      }

      gameAudio.playEquip(false);
    },
    [equippedGear, inventory],
  );

  const handleResetDemo = useCallback(() => {
    setEquippedGear({ ...EMPTY_EQUIPMENT });
    setInventory(createFreshRoyalCrowns());
    setGold(STARTING_GOLD);
    setGemPouch({ ...STARTER_GEM_POUCH });
    setCharacterClass('sin_clase');
    setCompletedClasses([]);
    setLearnedSkillIds([]);
    setCompletedReincarnations([]);
    setActiveReincarnationTier(null);
    setSelectedReincarnationNpc(null);
    setPermanentStats({ ...EMPTY_PERMANENT_STATS });
    setLevel(1);
    setExp(0);
    setUnspentStatPoints(0);
    setAllocatedStats({ ...EMPTY_ALLOCATED_POINTS });
    levelRef.current = 1;
    expRef.current = 0;
    setActiveQuest(null);
    setRescueMissionStatus('available');
    setCurrentZone('cemetery');
    setCurrentHp(120);
    setSavedPosition({ x: 0, z: 2.3 });
    lastSavedPosRef.current = { x: 0, z: 2.3 };
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsMerchantOpen(false);
    setIsClassMasterOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setIsTechVendorOpen(false);
    setActiveClassVendor(null);
    setDemoVictoryOpen(false);
    showTimedBanner('Demo reiniciada: conservas tu oro y la Corona Real (+15% stats) en tu Mochila.');
  }, [showTimedBanner]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    gameAudio.setMuted(next);
  }, [muted]);

  const cycleCameraZoom = useCallback(() => {
    setCameraZoom((prev) => (prev === 'medium' ? 'close' : prev === 'close' ? 'far' : 'medium'));
  }, []);

  const handleOpenSecretAltar = useCallback(() => {
    setIsSecretPortalModalOpen(true);
  }, []);

  const handleSecretPortalUnlocked = useCallback(() => {
    setSecretPortalUnlocked(true);
    setIsSecretPortalModalOpen(false);
    gameAudio.playPortalWarp();
    showTimedBanner('¡Sello validado! Apareció el Portal del Santuario Secreto. Crúzalo para entrar.');
  }, [showTimedBanner]);

  const handleSecretPortalInteract = useCallback(() => {
    gameAudio.playPortalWarp();
    setActiveVaultNpc(null);
    if (currentZoneRef.current === 'secret_vault') {
      setCurrentZone('cemetery');
      showTimedBanner('Regresaste al Cementerio del Alba.');
    } else {
      setCurrentZone('secret_vault');
      showTimedBanner('¡Bienvenido al Santuario Secreto de Pruebas! Prueba armas y equipo con los NPCs.');
    }
  }, [showTimedBanner]);

  const stopStudioVideoRecording = useCallback(
    (discard = false) => {
      if (videoTimerRef.current !== null) {
        window.clearInterval(videoTimerRef.current);
        videoTimerRef.current = null;
      }
      setIsRecordingStudioVideo(false);
      setRecordingElapsedSec(0);
      videoMinChimePlayedRef.current = false;
      const stopped = studioVideoRecorderRef.current?.stop(discard) ?? false;
      if (discard && stopped) {
        showTimedBanner('Grabación de video cancelada.');
      }
    },
    [showTimedBanner],
  );

  const handleStudioVideoSaved = useCallback(
    (info: { filename: string; durationSec: number; format: 'mp4' | 'webm' }) => {
      gameAudio.playEquip(true);
      showTimedBanner(
        `Video ${info.format.toUpperCase()} (${info.durationSec}s) guardado limpio sin HUD, listo para GitHub.`,
      );
    },
    [showTimedBanner],
  );

  const handleToggleStudioVideo = useCallback(() => {
    if (currentZoneRef.current !== 'photo_studio' || studioSubZone !== 'solo_zone') return;
    if (isRecordingStudioVideo) {
      const elapsed = (performance.now() - videoStartMsRef.current) / 1000;
      if (elapsed < STUDIO_VIDEO_MIN_SEC) {
        const remaining = Math.max(1, Math.ceil(STUDIO_VIDEO_MIN_SEC - elapsed));
        showTimedBanner(
          `Faltan ${remaining} s para completar el mínimo de ${STUDIO_VIDEO_MIN_SEC} s (pulsa ✕ para cancelar).`,
        );
        return;
      }
      stopStudioVideoRecording(false);
      return;
    }

    const started = studioVideoRecorderRef.current?.start('solo-elid') ?? false;
    if (!started) {
      showTimedBanner('Tu navegador no soporta grabación directa de video 3D en este dispositivo.');
      return;
    }

    gameAudio.playEquip(true);
    videoStartMsRef.current = performance.now();
    videoMinChimePlayedRef.current = false;
    setIsRecordingStudioVideo(true);
    setRecordingElapsedSec(0);
    showTimedBanner(
      `Grabando video limpio sin HUD (mínimo ${STUDIO_VIDEO_MIN_SEC} s). Gira la cámara o presume tus alas y habilidades.`,
    );

    if (videoTimerRef.current !== null) {
      window.clearInterval(videoTimerRef.current);
    }
    videoTimerRef.current = window.setInterval(() => {
      const elapsed = (performance.now() - videoStartMsRef.current) / 1000;
      setRecordingElapsedSec(Math.floor(elapsed));
      if (elapsed >= STUDIO_VIDEO_MIN_SEC && !videoMinChimePlayedRef.current) {
        videoMinChimePlayedRef.current = true;
        gameAudio.playEquip(true);
        showTimedBanner(
          `¡${STUDIO_VIDEO_MIN_SEC} s alcanzados! Pulsa Guardar para descargar o sigue grabando (máx. ${STUDIO_VIDEO_MAX_SEC} s).`,
        );
      }
      if (elapsed >= STUDIO_VIDEO_MAX_SEC) {
        stopStudioVideoRecording(false);
      }
    }, 200);
  }, [studioSubZone, isRecordingStudioVideo, stopStudioVideoRecording, showTimedBanner]);

  const handlePhotoPortalInteract = useCallback(() => {
    gameAudio.playPortalWarp();
    setIsArmorStandModalOpen(false);
    if (isRecordingStudioVideo) {
      const elapsed = (performance.now() - videoStartMsRef.current) / 1000;
      stopStudioVideoRecording(elapsed < STUDIO_VIDEO_MIN_SEC);
    }
    if (currentZoneRef.current === 'photo_studio') {
      setHideStudioHud(false);
      setStudioCameraTarget('player');
      setStudioSubZone('stand_zone');
      setCurrentZone('cemetery');
      showTimedBanner('Regresaste al Cementerio del Alba.');
    } else {
      setStudioCameraTarget('player');
      setStudioSubZone('stand_zone');
      setCurrentZone('photo_studio');
      showTimedBanner(
        'Estudio Blanco · 2 zonas: Zona Soporte (armadura) y Zona Solo Elid (blanco 360° con video 15s+).',
      );
    }
  }, [isRecordingStudioVideo, stopStudioVideoRecording, showTimedBanner]);

  const handleSwitchStudioSubZone = useCallback(
    (targetZone?: StudioSubZone) => {
      gameAudio.playPortalWarp();
      setIsArmorStandModalOpen(false);
      if (isRecordingStudioVideo) {
        const elapsed = (performance.now() - videoStartMsRef.current) / 1000;
        stopStudioVideoRecording(elapsed < STUDIO_VIDEO_MIN_SEC);
      }
      setStudioSubZone((prev) => {
        const next: StudioSubZone =
          targetZone ?? (prev === 'stand_zone' ? 'solo_zone' : 'stand_zone');
        if (next === 'solo_zone') {
          setStudioCameraTarget('player');
          showTimedBanner(
            'Zona Solo Elid · Fondo blanco puro 360°. Usa Foto PNG (P) o Grabar Video 15s+ (V) sin HUD.',
          );
        } else {
          showTimedBanner(
            'Zona del Soporte · Toca el Soporte (Creativo) o usa "Cámara: Soporte" para girarlo 360°.',
          );
        }
        return next;
      });
    },
    [isRecordingStudioVideo, stopStudioVideoRecording, showTimedBanner],
  );

  const handleToggleStudioCameraTarget = useCallback(() => {
    if (studioSubZone !== 'stand_zone') {
      setStudioSubZone('stand_zone');
      setStudioCameraTarget('stand');
      showTimedBanner(
        'Cámara 3ª persona en el Soporte. Arrastra para girar 360° y usa rueda o pellizco para zoom.',
      );
      return;
    }
    setStudioCameraTarget((prev) => {
      const next = prev === 'player' ? 'stand' : 'player';
      showTimedBanner(
        next === 'stand'
          ? 'Cámara 3ª persona en el Soporte. Arrastra para girar 360° y usa rueda o pellizco para zoom.'
          : 'Cámara devuelta al personaje principal (Elid).',
      );
      return next;
    });
  }, [studioSubZone, showTimedBanner]);

  const handleCaptureStudioPhoto = useCallback(() => {
    if (currentZoneRef.current !== 'photo_studio') return;
    const label =
      studioSubZone === 'solo_zone'
        ? 'solo-elid'
        : studioCameraTarget === 'stand'
          ? 'soporte-armadura'
          : 'estudio';
    const ok = captureStudioPhotoRef.current?.(label) ?? false;
    if (ok) {
      gameAudio.playEquip(true);
      setStudioShutterFlash(true);
      if (shutterTimerRef.current !== null) {
        window.clearTimeout(shutterTimerRef.current);
      }
      shutterTimerRef.current = window.setTimeout(() => {
        setStudioShutterFlash(false);
        shutterTimerRef.current = null;
      }, 150);
      showTimedBanner('Captura PNG guardada limpia sin HUD (lista para GitHub o galería).');
    } else {
      showTimedBanner('No se pudo capturar la imagen en este instante. Intenta de nuevo.');
    }
  }, [studioSubZone, studioCameraTarget, showTimedBanner]);

  const handleOpenArmorStand = useCallback(() => {
    setIsArmorStandModalOpen(true);
  }, []);

  const handleEquipArmorStandSlot = useCallback(
    (slot: EquipmentSlot, item: GameItem | null) => {
      gameAudio.playEquip(Boolean(item));
      setArmorStandGear((prev) => ({
        ...prev,
        [slot]: item,
      }));
    },
    [],
  );

  const handleCopyGearToArmorStand = useCallback(() => {
    gameAudio.playEquip(true);
    setArmorStandGear({ ...equippedGear });
    showTimedBanner('Equipo actual de Elid copiado al Soporte de Armadura.');
  }, [equippedGear, showTimedBanner]);

  const handleClearArmorStand = useCallback(() => {
    gameAudio.playEquip(false);
    setArmorStandGear({ ...EMPTY_EQUIPMENT });
    showTimedBanner('Soporte de Armadura vaciado.');
  }, [showTimedBanner]);

  useEffect(() => {
    return () => {
      if (videoTimerRef.current !== null) {
        window.clearInterval(videoTimerRef.current);
        videoTimerRef.current = null;
      }
      if (shutterTimerRef.current !== null) {
        window.clearTimeout(shutterTimerRef.current);
        shutterTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (currentZone !== 'photo_studio') return;
    const onPhotoKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyH') {
        setHideStudioHud((prev) => !prev);
      } else if (e.code === 'KeyC' && studioSubZone === 'stand_zone') {
        handleToggleStudioCameraTarget();
      } else if (e.code === 'KeyZ') {
        handleSwitchStudioSubZone();
      } else if (e.code === 'KeyP') {
        handleCaptureStudioPhoto();
      } else if (e.code === 'KeyV' && studioSubZone === 'solo_zone') {
        handleToggleStudioVideo();
      }
    };
    window.addEventListener('keydown', onPhotoKey);
    return () => window.removeEventListener('keydown', onPhotoKey);
  }, [
    currentZone,
    studioSubZone,
    handleToggleStudioCameraTarget,
    handleSwitchStudioSubZone,
    handleCaptureStudioPhoto,
    handleToggleStudioVideo,
  ]);

  const handleVaultNpcTap = useCallback((npcId: SecretVaultNpcId) => {
    setActiveVaultNpc(npcId);
  }, []);

  const handleSwitchTestClass = useCallback(
    (classId: PlayableClassId, subclassId: SubclassId | null) => {
      setCharacterClass(classId);
      setSubclass(subclassId);
      setCompletedClasses((prev) => (prev.includes(classId) ? prev : [...prev, classId]));
      gameAudio.playEquip(true);
      const subName = subclassId ? ` · ${SUBCLASS_TRIALS[subclassId].displayName}` : '';
      showTimedBanner(`Clase de prueba activa: ${getClassDisplayName(classId)}${subName}.`);
    },
    [showTimedBanner],
  );

  const handleClaimVaultItem = useCallback(
    (templateItem: GameItem, equipImmediately: boolean) => {
      const cloned: GameItem = {
        ...templateItem,
        id:
          templateItem.id === GOLD_TRIMMED_SKULL_HOOD.id || templateItem.itemType === 'skill_book'
            ? templateItem.id
            : `${templateItem.id}_vault_${Date.now().toString(36).slice(-4)}`,
        stats: { ...templateItem.stats },
        allowedSlots: templateItem.allowedSlots ? [...templateItem.allowedSlots] : undefined,
        effects: templateItem.effects ? [...templateItem.effects] : undefined,
        socketedGems: templateItem.socketedGems
          ? templateItem.socketedGems.map((g) => ({ ...g }))
          : undefined,
      };

      if (cloned.itemType === 'skill_book' && cloned.teachesSkillId) {
        if (equipImmediately) {
          const skill = getSkillById(cloned.teachesSkillId);
          if (skill) {
            setLearnedSkillIds((prev) => (prev.includes(skill.id) ? prev : [...prev, skill.id]));
            gameAudio.playQuestComplete();
            showTimedBanner(`¡Habilidad aprendida: ${skill.name}!`);
            return;
          }
        }
        setInventory((prev) => [cloned, ...prev]);
        showTimedBanner(`${cloned.name} guardado en la Mochila.`);
        return;
      }

      if (equipImmediately) {
        const reqClass = getEffectiveRequiredClass(cloned);
        let activeClassForCheck = characterClass;
        if (reqClass !== 'sin_clase' && characterClass !== reqClass) {
          activeClassForCheck = reqClass;
          setCharacterClass(reqClass);
          setSubclass(null);
          setCompletedClasses((prev) => (prev.includes(reqClass) ? prev : [...prev, reqClass]));
        }
        const blockReason = getEquipBlockReason(cloned, activeClassForCheck, subclass);
        if (blockReason && activeClassForCheck === 'sin_clase') {
          setInventory((prev) => [cloned, ...prev]);
          showTimedBanner(`${cloned.name} guardado en Mochila (${blockReason}).`);
          return;
        }
        setEquippedGear((prev) => {
          const next: EquippedGear = { ...prev };
          const returnedToBag: GameItem[] = [];
          const isWeaponSlot = cloned.slot === 'arma1' || cloned.slot === 'arma2';
          let resolvedSlot: EquipmentSlot = cloned.slot;
          let clearOtherWeaponHand = false;
          if (isWeaponSlot) {
            const res = resolveWeaponEquipSlot(cloned, prev, activeClassForCheck, subclass);
            resolvedSlot = res.targetSlot;
            clearOtherWeaponHand = res.clearOtherHand;
          }
          const cur = prev[resolvedSlot];
          if (cur && cur.id !== cloned.id) returnedToBag.push(cur);
          if (resolvedSlot === 'arma1' || resolvedSlot === 'arma2') {
            const otherSlot: EquipmentSlot = resolvedSlot === 'arma1' ? 'arma2' : 'arma1';
            const otherItem = prev[otherSlot];
            const isTwoHand = (st?: string) => st === 'archer_bow' || st === 'gunner_rifle';
            if (otherItem && (clearOtherWeaponHand || isTwoHand(cloned.visualStyle) || isTwoHand(otherItem.visualStyle))) {
              returnedToBag.push(otherItem);
              next[otherSlot] = null;
            }
          }
          next[resolvedSlot] = cloned;
          if (returnedToBag.length > 0) {
            setInventory((inv) => [...returnedToBag, ...inv.filter((i) => i.id !== cloned.id)]);
          }
          return next;
        });
        gameAudio.playEquip(true);
        showTimedBanner(`¡${cloned.name} equipado para pruebas!`);
      } else {
        setInventory((prev) => [cloned, ...prev]);
        gameAudio.playEquip(false);
        showTimedBanner(`${cloned.name} añadido a tu Mochila.`);
      }
    },
    [characterClass, showTimedBanner, subclass],
  );

  const handleShieldBlocked = useCallback(
    (blockedAmount: number, remainingDamage: number, attackerName: string) => {
      if (remainingDamage <= 0) {
        showTimedBanner(
          `🛡️ ¡Bloqueo total! Tu escudo absorbió ${blockedAmount} de daño de ${attackerName} (DEF ${totalStats.def}).`,
        );
      } else {
        showTimedBanner(
          `🛡️ Escudo bloqueó ${blockedAmount} de daño de ${attackerName} · Daño restante: ${remainingDamage}.`,
        );
      }
    },
    [showTimedBanner, totalStats.def],
  );

  const hasHaloPortrait = hasWingEffect(equippedGear.alas, 'aureola');
  const hasLightBlueEyesPortrait = hasWingEffect(equippedGear.alas, 'ojos_celestes');
  const hasShieldEquipped =
    isShieldVisual(equippedGear.arma1?.visualStyle) ||
    isShieldVisual(equippedGear.arma2?.visualStyle);
  const hasAttackWeapon = Boolean(
    (equippedGear.arma1 && !isShieldVisual(equippedGear.arma1.visualStyle)) ||
      (equippedGear.arma2 && !isShieldVisual(equippedGear.arma2.visualStyle)),
  );
  const hasEquippedWeapon = hasAttackWeapon;
  const isColorblindActive = colorblindMode !== 'off';
  const npc = hud.targetNpc;
  const npcHpPercent = Math.max(0, Math.min(100, (npc.hp / Math.max(1, npc.maxHp)) * 100));
  const showTargetHud =
    currentZone === 'boss_arena' || currentZone === 'reincarnation_arena'
      ? true
      : currentZone === 'trial_arena' || currentZone === 'rescue_arena'
        ? (npc.inRange && npc.hp > 0) || visibleHitId > 0
        : npc.inRange || visibleHitId > 0 || npc.hp < npc.maxHp;
  const isQuestReadyToTurnIn = Boolean(activeQuest && activeQuest.progress >= activeQuest.target);
  const hasCompletedClassQuest = completedClasses.length > 0;
  const activeClassWeaponId = activeQuest ? CLASS_TRIALS[activeQuest.classId].weaponDrop.id : null;
  const alreadyOwnsClassWeapon = Boolean(
    activeClassWeaponId &&
      (inventory.some((it) => it.id === activeClassWeaponId) ||
        equippedGear.arma1?.id === activeClassWeaponId ||
        equippedGear.arma2?.id === activeClassWeaponId),
  );
  const alreadyOwnsSentinelHeart =
    equippedGear.collar?.id === RELIC_SENTINEL_HEART.id ||
    inventory.some((it) => it.id === RELIC_SENTINEL_HEART.id);
  const playerHpPercent = Math.max(0, Math.min(100, (currentHp / Math.max(1, totalStats.hp)) * 100));

  // Learned active skills for the bottom-right circular arc (3 class skills + 4th Reencarnación 3 ultimate)
  const unlockedSkills = useMemo<SkillDefinition[]>(() => {
    const list: SkillDefinition[] = [];
    if (characterClass !== 'sin_clase') {
      CLASS_SKILLS[characterClass].forEach((skill) => {
        if (learnedSkillIds.includes(skill.id)) {
          list.push(skill);
        }
      });
    }
    if (
      learnedSkillIds.includes(REENCARNACION_3_ULTIMATE_SKILL.id) ||
      completedReincarnations.includes(3)
    ) {
      list.push(REENCARNACION_3_ULTIMATE_SKILL);
    }
    return list;
  }, [characterClass, completedReincarnations, learnedSkillIds]);

  // Desktop hotkeys 1-4 for casting learned skills
  useEffect(() => {
    const onSkillKey = (e: KeyboardEvent) => {
      if (!demoStarted) return;
      const keyMap: Record<string, number> = {
        Digit1: 0,
        Digit2: 1,
        Digit3: 2,
        Digit4: 3,
      };
      const idx = keyMap[e.code];
      if (idx !== undefined && unlockedSkills[idx]) {
        handleCastSkill(unlockedSkills[idx]);
      }
    };
    window.addEventListener('keydown', onSkillKey);
    return () => window.removeEventListener('keydown', onSkillKey);
  }, [demoStarted, handleCastSkill, unlockedSkills]);

  const unlearnedBooksCount = useMemo(
    () => inventory.filter((it) => it.itemType === 'skill_book').length,
    [inventory],
  );

  // Compact 1-line demo objective guide
  const demoObjectiveText = useMemo(() => {
    if (currentZone === 'photo_studio') {
      return 'Estudio en Blanco · Toca el Soporte central para vestirlo · Portal de regreso atrás';
    }
    if (currentZone === 'secret_vault') {
      return 'Santuario Secreto · Habla con los NPCs para probar ítems o golpea al Muñeco central';
    }
    if (currentZone === 'reincarnation_arena' && hud.reincarnation) {
      return hud.reincarnation.completed
        ? '¡Prueba superada! Cruza el portal sur para volver al Cementerio'
        : `Oleada ${hud.reincarnation.wave}/${hud.reincarnation.totalWaves} · Enemigos vivos: ${hud.reincarnation.enemiesAlive}`;
    }
    if (characterClass === 'sin_clase') {
      return activeQuest
        ? isQuestReadyToTurnIn
          ? 'Regresa con Valerius (centro) para reclamar tu clase y 3 Libros'
          : `Prueba de clase: ${activeQuest.progress}/${activeQuest.target} ${activeQuest.enemyName}`
        : 'Paso 1: Habla con Valerius (centro) para elegir tu clase';
    }
    if (unlearnedBooksCount > 0) {
      return `Paso 2: Abre Equipo y aprende tus ${unlearnedBooksCount} Libros de Habilidad`;
    }
    if (!completedReincarnations.includes(1)) {
      return 'Paso 3: Habla con el Portador de Reencarnación 1 (Ala Norte)';
    }
    if (!completedReincarnations.includes(2)) {
      return 'Paso 4: Desafía al Portador de Reencarnación 2 (Ala Norte)';
    }
    if (!completedReincarnations.includes(3)) {
      return 'Paso 5: Completa Reencarnación 3 (Ala Norte) para tu 4ª Habilidad Épica';
    }
    return '¡Ascensión completa! Reta al Coloso Ignis (Oeste) o mejora gemas (Este)';
  }, [
    activeQuest,
    characterClass,
    completedReincarnations,
    currentZone,
    hud.reincarnation,
    isQuestReadyToTurnIn,
    unlearnedBooksCount,
  ]);

  // Single highest-priority contextual interact button centered at bottom for uncluttered mobile play
  const contextualAction = useMemo<{
    label: string;
    toneClass: string;
    icon: 'portal' | 'boss' | 'crown' | 'wings' | 'store' | 'shield' | 'compass';
    onClick: () => void;
  } | null>(() => {
    if (currentZone === 'photo_studio') {
      if (studioSubZone === 'solo_zone' || studioCameraTarget === 'stand') return null;
      if (hud.nearPhotoPortal) {
        return {
          label: 'Volver al Cementerio',
          toneClass: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100',
          icon: 'portal',
          onClick: handlePhotoPortalInteract,
        };
      }
      if (hud.nearSoloZonePortal) {
        return {
          label: 'Ir a Zona Solo Elid',
          toneClass: 'bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-100',
          icon: 'portal',
          onClick: () => handleSwitchStudioSubZone('solo_zone'),
        };
      }
      if (hud.nearArmorStand) {
        return {
          label: 'Soporte de Armadura',
          toneClass: 'bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-100',
          icon: 'shield',
          onClick: handleOpenArmorStand,
        };
      }
      return null;
    }
    if (currentZone === 'secret_vault') {
      if (hud.nearSecretPortal) {
        return {
          label: 'Volver al Cementerio',
          toneClass: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100',
          icon: 'portal',
          onClick: handleSecretPortalInteract,
        };
      }
      if (hud.nearVaultNpc) {
        const npcId = hud.nearVaultNpc;
        const labelMap: Record<SecretVaultNpcId, string> = {
          alas: 'Guardiana de Alas',
          armas: 'Maestro de Armas',
          universal: 'Custodio Universal',
          caballero: 'Archivo · Caballero',
          tanque: 'Archivo · Tanque',
          mago: 'Archivo · Mago',
          arquero: 'Archivo · Arquero',
          armero: 'Archivo · Armero',
        };
        return {
          label: labelMap[npcId],
          toneClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-100',
          icon: npcId === 'alas' ? 'wings' : npcId === 'universal' ? 'crown' : 'store',
          onClick: () => handleVaultNpcTap(npcId),
        };
      }
      return null;
    }
    if (currentZone === 'reincarnation_arena') {
      if (hud.nearPortal) {
        return {
          label: 'Volver al Cementerio',
          toneClass: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100',
          icon: 'portal',
          onClick: handlePortalInteract,
        };
      }
      return null;
    }
    if (currentZone === 'boss_arena') {
      if (hud.bossDefeated) {
        return {
          label: 'Invocar Boss de nuevo',
          toneClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-100',
          icon: 'boss',
          onClick: handleRespawnBoss,
        };
      }
      if (hud.nearBossPortal) {
        return {
          label: 'Volver al Cementerio',
          toneClass: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100',
          icon: 'portal',
          onClick: handleBossPortalInteract,
        };
      }
      return null;
    }
    if (currentZone === 'rescue_arena') {
      if (hud.rescue?.canTalkToAlly) {
        return {
          label: 'Hablar con Aldric',
          toneClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-100',
          icon: 'shield',
          onClick: () => setIsRescueDialogueOpen(true),
        };
      }
      if (hud.nearPortal) {
        return {
          label: 'Volver al Cementerio',
          toneClass: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100',
          icon: 'portal',
          onClick: handlePortalInteract,
        };
      }
      return null;
    }
    if (currentZone === 'trial_arena') {
      if (hud.nearPortal) {
        return {
          label: 'Volver al Cementerio',
          toneClass: 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100',
          icon: 'portal',
          onClick: handlePortalInteract,
        };
      }
      return null;
    }

    // Cemetery priority list (shows ONLY 1 clean contextual button!)
    if (hud.nearPhotoPortal) {
      return {
        label: 'Entrar · Estudio Blanco',
        toneClass: 'bg-gradient-to-r from-white via-sky-200 to-cyan-200 text-slate-950 border-white',
        icon: 'portal',
        onClick: handlePhotoPortalInteract,
      };
    }
    if (hud.nearSecretPortal) {
      return {
        label: 'Portal · Santuario Secreto',
        toneClass: 'bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950 border-amber-100',
        icon: 'portal',
        onClick: handleSecretPortalInteract,
      };
    }
    if (hud.nearSecretAltar) {
      return {
        label: 'Altar Secreto (Código)',
        toneClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-200',
        icon: 'crown',
        onClick: handleOpenSecretAltar,
      };
    }
    if (hud.nearReincarnationNpc) {
      const tier = hud.nearReincarnationNpc;
      const trial = REINCARNATION_TRIALS[tier];
      return {
        label: `Reencarnación ${tier} · ${trial.npcName.split(' ')[0]}`,
        toneClass:
          tier === 3
            ? 'bg-gradient-to-r from-fuchsia-500 to-amber-400 text-slate-950 border-amber-100'
            : tier === 2
              ? 'bg-violet-400 hover:bg-violet-300 text-slate-950 border-violet-100'
              : 'bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-100',
        icon: 'wings',
        onClick: () => handleOpenReincarnationNpc(tier),
      };
    }
    if (hud.nearClassMaster) {
      return {
        label: isQuestReadyToTurnIn ? 'Entregar Misión · Valerius' : 'Maestro Valerius',
        toneClass: isQuestReadyToTurnIn
          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100'
          : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-100',
        icon: 'crown',
        onClick: handleOpenClassMaster,
      };
    }
    if (hud.nearPortal && (Boolean(activeQuest) || rescueMissionStatus === 'accepted')) {
      return {
        label: rescueMissionStatus === 'accepted' ? 'Portal de Rescate' : 'Portal de Prueba',
        toneClass:
          rescueMissionStatus === 'accepted'
            ? 'bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-100'
            : 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white border-fuchsia-200',
        icon: 'portal',
        onClick: handlePortalInteract,
      };
    }
    if (hud.nearBossPortal) {
      return {
        label: 'Portal del Boss (Nv. 45)',
        toneClass: 'bg-red-600 hover:bg-red-500 text-white border-amber-200',
        icon: 'boss',
        onClick: handleBossPortalInteract,
      };
    }
    if (hud.nearMerchant) {
      return {
        label: 'Tienda y Forja de Gemas',
        toneClass: 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 border-cyan-100',
        icon: 'store',
        onClick: handleOpenMerchant,
      };
    }
    if (hud.nearTechVendor) {
      return {
        label: 'Armería Futurista (Nova)',
        toneClass: 'bg-sky-100 hover:bg-white text-slate-950 border-white',
        icon: 'shield',
        onClick: handleOpenTechVendor,
      };
    }
    if (hud.nearMissionGiver) {
      return {
        label: 'Misiones (Rowan)',
        toneClass: 'bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-100',
        icon: 'compass',
        onClick: handleOpenMissionBoard,
      };
    }
    if (hud.nearClassVendor) {
      const vc = CLASS_VENDOR_BUTTON_META[hud.nearClassVendor];
      const vendorId = hud.nearClassVendor;
      return {
        label: `Tienda ${vc.className}`,
        toneClass: vc.buttonClass,
        icon: 'store',
        onClick: () => handleOpenClassVendor(vendorId),
      };
    }
    return null;
  }, [
    activeQuest,
    currentZone,
    handleBossPortalInteract,
    handleOpenClassMaster,
    handleOpenClassVendor,
    handleOpenMerchant,
    handleOpenArmorStand,
    handleOpenMissionBoard,
    handleOpenReincarnationNpc,
    handleOpenSecretAltar,
    handleOpenTechVendor,
    handlePhotoPortalInteract,
    handlePortalInteract,
    handleRespawnBoss,
    handleSecretPortalInteract,
    handleSwitchStudioSubZone,
    handleVaultNpcTap,
    hud.bossDefeated,
    hud.nearArmorStand,
    hud.nearBossPortal,
    hud.nearClassMaster,
    hud.nearClassVendor,
    hud.nearMerchant,
    hud.nearMissionGiver,
    hud.nearPhotoPortal,
    hud.nearPortal,
    hud.nearReincarnationNpc,
    hud.nearSecretAltar,
    hud.nearSecretPortal,
    hud.nearSoloZonePortal,
    hud.nearTechVendor,
    hud.nearVaultNpc,
    hud.rescue?.canTalkToAlly,
    isQuestReadyToTurnIn,
    rescueMissionStatus,
    studioCameraTarget,
    studioSubZone,
  ]);

  return (
    <main
      onPointerDown={() => gameAudio.unlock()}
      className={`relative w-full h-[100dvh] overflow-hidden bg-[#0e121c] select-none ${
        isColorblindActive ? `cb-filter-${colorblindMode}` : ''
      }`}
    >
      {/* Hidden SVG Daltonization Filters for Colorblind Accessibility */}
      <svg className="sr-only" aria-hidden="true">
        <defs>
          <filter id="cb-deuteranopia">
            <feColorMatrix
              type="matrix"
              values="1 0 0 0 0  0.494 0.506 0 0 0  0 0.7 0.3 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="cb-protanopia">
            <feColorMatrix
              type="matrix"
              values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="cb-tritanopia">
            <feColorMatrix
              type="matrix"
              values="0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0"
            />
          </filter>
        </defs>
      </svg>

      {/* Full-Viewport 3D World (lazy-loaded in background right after instant menu paint) */}
      {mount3D && (
        <Suspense fallback={null}>
          <GameCanvas
            equippedGear={equippedGear}
            activeQuest={activeQuest}
            rescueMissionStatus={rescueMissionStatus}
            hasCompletedClassQuest={hasCompletedClassQuest}
            alreadyOwnsClassWeapon={alreadyOwnsClassWeapon}
            currentZone={currentZone}
            secretPortalUnlocked={secretPortalUnlocked}
            activeReincarnationTier={activeReincarnationTier}
            completedReincarnations={completedReincarnations}
            critBuffActive={critBuffRemainingSec > 0}
            demoTitleActive={!demoStarted}
            initialPosition={initial.lastPosition ?? null}
            joystickRef={joystickRef}
            jumpTriggerRef={jumpTriggerRef}
            attackTriggerRef={attackTriggerRef}
            shieldGuardTriggerRef={shieldGuardTriggerRef}
            skillTriggerRef={skillTriggerRef}
            cameraZoomMode={cameraZoom}
            onHudUpdate={setHud}
            onMerchantTap={handleOpenMerchant}
            onClassMasterTap={handleOpenClassMaster}
            onMissionGiverTap={handleOpenMissionBoard}
            onTechVendorTap={handleOpenTechVendor}
            onReincarnationNpcTap={handleOpenReincarnationNpc}
            onReincarnationCompleted={handleReincarnationCompleted}
            onClassVendorTap={handleOpenClassVendor}
            onPortalInteract={handlePortalInteract}
            onBossPortalInteract={handleBossPortalInteract}
            onSecretAltarInteract={handleOpenSecretAltar}
            onSecretPortalInteract={handleSecretPortalInteract}
            onPhotoPortalInteract={handlePhotoPortalInteract}
            onArmorStandInteract={handleOpenArmorStand}
            armorStandGear={armorStandGear}
            armorStandYaw={armorStandYaw}
            armorStandAutoSpin={armorStandAutoSpin}
            studioCameraTarget={studioCameraTarget}
            studioSubZone={studioSubZone}
            onStudioSubZoneChange={handleSwitchStudioSubZone}
            captureStudioPhotoRef={captureStudioPhotoRef}
            studioVideoRecorderRef={studioVideoRecorderRef}
            onStudioVideoSaved={handleStudioVideoSaved}
            onVaultNpcTap={handleVaultNpcTap}
            onQuestEnemyDefeated={handleQuestEnemyDefeated}
            onEnemyRally={handleEnemyRally}
            onRescueAllyProtected={handleRescueAllyProtected}
            onRescueAllDefeated={handleRescueAllDefeated}
            onRescueAllyTap={handleRescueAllyTap}
            onBossPhase2={handleBossPhase2}
            onBossDefeated={handleBossDefeated}
            onPlayerDamaged={handlePlayerDamaged}
            onShieldBlocked={handleShieldBlocked}
            onWeaponLootDropped={handleWeaponLootDropped}
            onWeaponLootCollected={handleWeaponLootCollected}
            onGoldEarned={handleGoldEarned}
            onExpEarned={handleExpEarned}
            bossResetTrigger={bossResetTrigger}
            playerLevel={level}
            maxHp={totalStats.hp}
            maxSp={totalStats.sp}
            playerAtk={totalStats.atk}
            playerDef={totalStats.def}
            moveSpeed={effectiveMoveSpeed}
            critChance={critChancePercent / 100}
          />
        </Suspense>
      )}

      {/* CINEMATIC DEMO TITLE OVERLAY */}
      {!demoStarted && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-end pb-10 sm:pb-14 px-4 bg-gradient-to-t from-[#090d16]/95 via-[#090d16]/45 to-transparent">
          <div className="w-full max-w-md rounded-2xl bg-[#0d1322]/96 border border-amber-400/45 p-5 sm:p-6 text-center shadow-[0_24px_60px_rgba(0,0,0,0.8)] space-y-3.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-300/40 text-[10px] font-bold tracking-wider uppercase text-amber-200">
              <Sparkles className="w-3 h-3 text-amber-300" />
              <span>Demo Jugable 3D · RPG de Acción</span>
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-amber-50 tracking-tight">
                Crónicas del Alba
              </h1>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Elige tu clase con Valerius, aprende tus 3 Libros de Habilidad, forja gemas al yunque y conquista las 3 pruebas de Reencarnación.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                window.__logBootEvent?.('06_demo_started');
                gameAudio.unlock();
                gameAudio.playPortalWarp();
                setMount3D(true);
                setDemoStarted(true);
              }}
              className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-300 hover:brightness-105 active:scale-[0.985] text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_0_28px_rgba(251,191,36,0.45)] transition-all"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>
                {characterClass !== 'sin_clase' || initial.lastPosition
                  ? 'Continuar Aventura'
                  : 'Jugar Demo'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* BRIEF NON-BLOCKING CAMERA SHUTTER RING FEEDBACK ON PNG CAPTURE */}
      {studioShutterFlash && (
        <div
          className="pointer-events-none fixed inset-0 z-50 border-[6px] border-emerald-300/90 bg-white/30"
          aria-hidden="true"
        />
      )}

      {/* CLEAN PHOTO/VIDEO CAPTURE RESTORE BUTTONS WHEN HUD IS HIDDEN IN WHITE STUDIO */}
      {demoStarted && currentZone === 'photo_studio' && hideStudioHud && (
        <div className="fixed top-3 right-3 z-30 flex items-center gap-1.5 flex-wrap justify-end">
          {studioSubZone === 'solo_zone' && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleToggleStudioVideo}
                title={
                  !isRecordingStudioVideo
                    ? `Grabar video limpio sin HUD (mínimo ${STUDIO_VIDEO_MIN_SEC}s) (V)`
                    : recordingElapsedSec < STUDIO_VIDEO_MIN_SEC
                      ? `Grabando: mínimo ${STUDIO_VIDEO_MIN_SEC} segundos`
                      : 'Detener y descargar video limpio sin HUD (V)'
                }
                aria-label={
                  isRecordingStudioVideo
                    ? 'Guardar grabación de video del personaje'
                    : 'Grabar video de al menos 15 segundos sin HUD'
                }
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-extrabold flex items-center gap-1.5 shadow-lg transition-colors ${
                  !isRecordingStudioVideo
                    ? 'bg-rose-500 hover:bg-rose-400 border-rose-200 text-white'
                    : recordingElapsedSec >= STUDIO_VIDEO_MIN_SEC
                      ? 'bg-emerald-400 hover:bg-emerald-300 border-emerald-100 text-slate-950'
                      : 'bg-rose-600 border-rose-200 text-white'
                }`}
              >
                {isRecordingStudioVideo ? (
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                ) : (
                  <Video className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="font-mono-num tabular-nums whitespace-nowrap">
                  {!isRecordingStudioVideo
                    ? 'Video 15s+'
                    : recordingElapsedSec >= STUDIO_VIDEO_MIN_SEC
                      ? `Guardar ${recordingElapsedSec}s`
                      : `${String(recordingElapsedSec).padStart(2, '0')}/${STUDIO_VIDEO_MIN_SEC}s`}
                </span>
              </button>
              {isRecordingStudioVideo && recordingElapsedSec < STUDIO_VIDEO_MIN_SEC && (
                <button
                  type="button"
                  onClick={() => stopStudioVideoRecording(true)}
                  title="Cancelar grabación"
                  aria-label="Cancelar grabación de video"
                  className="p-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-500/60 text-slate-200 shadow-lg"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
          <button
            type="button"
            onClick={handleCaptureStudioPhoto}
            title="Descargar captura PNG limpia sin HUD (P)"
            aria-label="Tomar captura PNG limpia"
            className="px-2.5 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 border border-emerald-100 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow-lg"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Foto</span>
          </button>
          <button
            type="button"
            onClick={() => handleSwitchStudioSubZone()}
            title="Cambiar entre Zona Soporte y Zona Solo Elid (Z)"
            aria-label="Cambiar zona del estudio"
            className="px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-slate-900/90 border border-slate-500/50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg"
          >
            {studioSubZone === 'solo_zone' ? (
              <Shield className="w-3.5 h-3.5 text-sky-300" />
            ) : (
              <User className="w-3.5 h-3.5 text-sky-300" />
            )}
            <span>{studioSubZone === 'solo_zone' ? 'Soporte' : 'Solo Elid'}</span>
          </button>
          {studioSubZone === 'stand_zone' && (
            <button
              type="button"
              onClick={handleToggleStudioCameraTarget}
              title="Alternar cámara 3ª persona entre Elid y el Soporte (C)"
              aria-label="Alternar cámara entre personaje y soporte"
              className="px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-slate-900/90 border border-slate-500/50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg"
            >
              <Camera className="w-3.5 h-3.5 text-amber-300" />
              <span>{studioCameraTarget === 'stand' ? 'A Elid' : 'Al Soporte'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setHideStudioHud(false)}
            title="Mostrar controles (H)"
            aria-label="Mostrar interfaz del juego"
            className="px-2.5 py-1.5 rounded-xl bg-slate-900/70 hover:bg-slate-900/90 border border-slate-500/50 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg"
          >
            <Eye className="w-3.5 h-3.5 text-sky-300" />
            <span>HUD</span>
          </button>
        </div>
      )}

      {/* TOP HUD BAR: Responsive Non-Overlapping Left Character Frame + Right Utility Controls */}
      {!(currentZone === 'photo_studio' && hideStudioHud) && (
      <div
        className={`pointer-events-none fixed top-2.5 inset-x-2.5 sm:top-3 sm:inset-x-3 z-20 flex items-start gap-2 ${
          currentZone === 'photo_studio' && studioCameraTarget === 'stand'
            ? 'justify-end'
            : 'justify-between'
        }`}
      >
        {/* Left Column: Portrait, Name, HP Bar & Compact Currency (Hidden while orbiting Armor Stand for unobstructed framing) */}
        <div
          className={
            currentZone === 'photo_studio' && studioCameraTarget === 'stand'
              ? 'hidden'
              : 'flex flex-col items-start gap-1.5 min-w-0 flex-1 max-w-[186px] sm:max-w-[240px]'
          }
        >
          <button
            type="button"
            onClick={handleOpenStats}
            title="Ver estadísticas detalladas del personaje"
            aria-label="Abrir estado y estadísticas detalladas de Elid"
            className={`pointer-events-auto w-full text-left cursor-pointer rounded-xl bg-[#0e131f]/90 hover:bg-[#151d30]/95 active:scale-[0.985] border p-1.5 sm:p-2 shadow-xl flex items-center gap-2 transition-all duration-150 ${
              playerHurtFlash
                ? 'border-rose-400 ring-2 ring-rose-500/50 bg-rose-950/85'
                : 'border-amber-400/35 hover:border-amber-300/75'
            }`}
          >
            {/* Female Character Portrait Frame */}
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg bg-[#1c2336] border border-amber-300/45 shrink-0 flex items-center justify-center overflow-hidden">
              <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-10 sm:h-10" aria-hidden="true">
              {equippedGear.casco?.visualStyle === 'futuristic_helmet' ? (
                <>
                  {/* Enclosed Casco Táctico Aegis (matte dark titanium + smoked visor + ice-white LEDs) */}
                  <path
                    d="M11 24C11 13.5 16.5 8 24 8C31.5 8 37 13.5 37 24L34.5 37L24 41.5L13.5 37L11 24Z"
                    fill="#334155"
                    stroke="#94A3B8"
                    strokeWidth="1.4"
                  />
                  <path
                    d="M13 21.5C16.5 19 31.5 19 35 21.5L33.5 28.5C29.5 30 18.5 30 14.5 28.5L13 21.5Z"
                    fill="#0B1322"
                    stroke="#64748B"
                    strokeWidth="1"
                  />
                  <path
                    d="M14 19Q24 16 34 19"
                    stroke="#E8F6FF"
                    strokeWidth="2.1"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <rect x="19" y="33.5" width="10" height="3.2" rx="1" fill="#1E293B" />
                  <circle cx="11.2" cy="24.5" r="1.4" fill="#E8F6FF" />
                  <circle cx="36.8" cy="24.5" r="1.4" fill="#E8F6FF" />
                </>
              ) : (
                <>
                  {/* Flowing straight back hair or black hood silhouette */}
                  {equippedGear.casco?.visualStyle === 'black_skull_hood' ||
                  equippedGear.casco?.visualStyle === 'gold_trimmed_skull_hood' ? (
                    <path
                      d="M24 3C16 7.5 10 14 9 24L4 46H44L39 24C38 14 32 7.5 24 3Z"
                      fill="#14161F"
                      stroke={
                        equippedGear.casco?.visualStyle === 'gold_trimmed_skull_hood'
                          ? '#FACC15'
                          : '#475569'
                      }
                      strokeWidth={
                        equippedGear.casco?.visualStyle === 'gold_trimmed_skull_hood' ? '1.8' : '1.2'
                      }
                    />
                  ) : (
                    <path
                      d="M8 19L7 46H41L40 19C40 10 33 6 24 6C15 6 8 10 8 19Z"
                      fill={
                        equippedGear.casco?.visualStyle === 'purple_speed_cap'
                          ? '#7E22CE'
                          : isRoyalCrownStyle(equippedGear.casco?.visualStyle)
                            ? '#B8C4D4'
                            : '#4A1028'
                      }
                    />
                  )}
                  {/* Soft feminine face */}
                  <ellipse cx="24" cy="27" rx="11.6" ry="12" fill="#F9D5BA" />
                  {/* Rosy cheek blush */}
                  <ellipse cx="16.5" cy="30.2" rx="2.4" ry="1.3" fill="#F472B6" opacity="0.4" />
                  <ellipse cx="31.5" cy="30.2" rx="2.4" ry="1.3" fill="#F472B6" opacity="0.4" />
                  {/* Headgear / Sleek Straight Curtain Bangs */}
                  {equippedGear.casco?.visualStyle === 'black_skull_hood' ||
                  equippedGear.casco?.visualStyle === 'gold_trimmed_skull_hood' ? (
                    <>
                      {/* Hood brow shadow overhang */}
                      <path
                        d="M11 23C12 13.5 17.5 9.5 24 9.5C30.5 9.5 36 13.5 37 23C33 17.5 29 15.5 24 15.5C19 15.5 15 17.5 11 23Z"
                        fill="#0A0B10"
                      />
                      {equippedGear.casco?.visualStyle === 'gold_trimmed_skull_hood' && (
                        <>
                          <path
                            d="M12 23C13 14.5 18 11 24 11C30 11 35 14.5 36 23"
                            fill="none"
                            stroke="#FACC15"
                            strokeWidth="1.6"
                          />
                          <path
                            d="M7 42H16M32 42H41"
                            stroke="#FACC15"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                          />
                        </>
                      )}
                      {/* Small ivory skull on right shoulder */}
                      <circle cx="38.5" cy="40.5" r="3.6" fill="#EBE3D2" stroke="#1E293B" strokeWidth="0.9" />
                      <circle cx="37.2" cy="40.3" r="0.85" fill="#0F172A" />
                      <circle cx="39.8" cy="40.3" r="0.85" fill="#0F172A" />
                    </>
                  ) : equippedGear.casco?.visualStyle === 'purple_speed_cap' ? (
                    <>
                      <path
                        d="M10 20C10 11 16 6.5 24 6.5C32 6.5 38 11 38 20H10Z"
                        fill="#5B21B6"
                      />
                      <path
                        d="M11 19L15 26L17 19ZM37 19L33 26L31 19Z"
                        fill="#A855F7"
                      />
                    </>
                  ) : (
                    <>
                      {/* Sleek smooth straight hair crown & side-parted curtain strands (turns silver with crowns!) */}
                      <path
                        d="M10 21C10 11.5 16.5 7 24 7C31.5 7 38 11.5 38 21C34 17 29.5 14.5 24 14C18.5 14.5 14 17 10 21Z"
                        fill={isRoyalCrownStyle(equippedGear.casco?.visualStyle) ? '#E2E8F0' : '#691738'}
                      />
                      <path
                        d="M11 19L10.5 43H14.5L15 21ZM37 19L37.5 43H33.5L33 21Z"
                        fill={isRoyalCrownStyle(equippedGear.casco?.visualStyle) ? '#CBD5E1' : '#59122F'}
                      />
                    </>
                  )}
                  {/* Eyes: Normal crimson-violet feminine eyes OR Luminous crystal light-blue eyes (Reencarnación 3) */}
                  {hasLightBlueEyesPortrait ? (
                    <>
                      <ellipse cx="19" cy="26.5" rx="2.7" ry="2.4" fill="#FFFFFF" />
                      <ellipse cx="29" cy="26.5" rx="2.7" ry="2.4" fill="#FFFFFF" />
                      <circle cx="19" cy="26.8" r="1.95" fill="#38BDF8" stroke="#0369A1" strokeWidth="0.45" />
                      <circle cx="29" cy="26.8" r="1.95" fill="#38BDF8" stroke="#0369A1" strokeWidth="0.45" />
                      <circle cx="19" cy="26.9" r="0.85" fill="#082F49" />
                      <circle cx="29" cy="26.9" r="0.85" fill="#082F49" />
                      <circle cx="19.7" cy="25.9" r="0.65" fill="#FFFFFF" />
                      <circle cx="29.7" cy="25.9" r="0.65" fill="#FFFFFF" />
                    </>
                  ) : (
                    <>
                      <ellipse cx="19" cy="26.5" rx="2.7" ry="2.4" fill="#FFFFFF" />
                      <ellipse cx="29" cy="26.5" rx="2.7" ry="2.4" fill="#FFFFFF" />
                      <circle cx="19" cy="26.8" r="1.9" fill="#9D174D" />
                      <circle cx="29" cy="26.8" r="1.9" fill="#9D174D" />
                      <circle cx="19.7" cy="25.9" r="0.65" fill="#FFFFFF" />
                      <circle cx="29.7" cy="25.9" r="0.65" fill="#FFFFFF" />
                    </>
                  )}
                  {/* Royal Crown overlay in portrait when equipped */}
                  {equippedGear.casco?.visualStyle === 'imperial_crimson_crown' ? (
                    <g>
                      <path
                        d="M14 13.5C15 8.5 18.5 6.8 24 6.8C29.5 6.8 33 8.5 34 13.5H14Z"
                        fill="#B91C1C"
                        stroke="#F59E0B"
                        strokeWidth="1.2"
                      />
                      <path d="M24 3.5V7.2M22.2 5.2H25.8" stroke="#FEF08A" strokeWidth="1.2" strokeLinecap="round" />
                      <rect x="13.5" y="11.8" width="21" height="3" rx="0.8" fill="#F59E0B" stroke="#FEF08A" strokeWidth="0.7" />
                      <circle cx="24" cy="13.3" r="1.1" fill="#DC2626" />
                    </g>
                  ) : isRoyalCrownStyle(equippedGear.casco?.visualStyle) ? (
                    <g>
                      <path
                        d="M13 13.5L12 7L16.5 10L20 6L24 9.5L28 6L31.5 10L36 7L35 13.5H13Z"
                        fill="#F59E0B"
                        stroke="#FEF08A"
                        strokeWidth="1"
                        strokeLinejoin="round"
                      />
                      <circle cx="24" cy="11.5" r="1.4" fill="#FEF08A" />
                    </g>
                  ) : null}
                  {/* Soft rose lips */}
                  <path d="M21.5 33.8Q24 35.6 26.5 33.8" stroke="#D9536F" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                </>
              )}
              {hasHaloPortrait && (
                <>
                  <ellipse
                    cx="24"
                    cy="5.2"
                    rx="10"
                    ry="2.8"
                    fill="none"
                    stroke={hud.haloCrimson ? '#EF4444' : '#BFDBFE'}
                    strokeWidth="3.8"
                    opacity="0.55"
                  />
                  <ellipse
                    cx="24"
                    cy="5.2"
                    rx="8.5"
                    ry="2.1"
                    fill="none"
                    stroke={hud.haloCrimson ? '#FECDD3' : '#FFFFFF'}
                    strokeWidth="1.8"
                  />
                </>
              )}
            </svg>
          </div>

          {/* Name, Level, HP Bar & EXP Bar */}
          <div className="min-w-0 flex-1 space-y-1 pr-0.5">
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs sm:text-sm font-bold text-amber-100 truncate leading-tight">
                {hud.name}
              </span>
              <span className="px-1.5 py-0.2 rounded bg-violet-950/90 border border-violet-400/50 text-[9px] sm:text-[10px] font-mono-num font-bold text-violet-200 shrink-0">
                Nv.{level}
              </span>
            </div>
            <div className="w-full h-2 sm:h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80">
              <div
                className={`h-full transition-[width] duration-150 ${
                  isColorblindActive
                    ? playerHpPercent <= 28
                      ? 'bg-[#D55E00]'
                      : playerHpPercent <= 55
                        ? 'bg-[#E69F00]'
                        : 'bg-[#0072B2]'
                    : playerHpPercent <= 28
                      ? 'bg-rose-500'
                      : playerHpPercent <= 55
                        ? 'bg-amber-400'
                        : 'bg-emerald-500'
                }`}
                style={{ width: `${playerHpPercent}%` }}
              />
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 h-1.5 bg-[#0c0a18] rounded-full overflow-hidden border border-violet-500/40">
                <div
                  className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-cyan-300 transition-[width] duration-200"
                  style={{
                    width: `${
                      level >= MAX_LEVEL
                        ? 100
                        : Math.min(100, (exp / Math.max(1, getExpRequiredForNextLevel(level))) * 100)
                    }%`,
                  }}
                />
              </div>
              <span className="text-[8px] sm:text-[9px] font-mono-num tabular-nums text-violet-200/90 shrink-0">
                {level >= MAX_LEVEL ? 'MÁX' : `${exp}/${getExpRequiredForNextLevel(level)}`}
              </span>
            </div>
            {unspentStatPoints > 0 && (
              <div className="text-[9px] font-bold text-amber-300 leading-none animate-pulse">
                +{unspentStatPoints} pts por repartir · Toca aquí
              </div>
            )}
          </div>
        </button>

        {/* Compact Gold & Gems Counter */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1">
          <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-[#0e131f]/88 border border-amber-400/35 text-[10px] sm:text-[11px] font-mono-num font-bold text-amber-300 flex items-center gap-1">
            <Coins className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-400 shrink-0" />
            <span>{gold.toLocaleString('es-ES')}</span>
          </div>
          {currentZone === 'cemetery' ? (
            <button
              type="button"
              onClick={handleOpenMerchant}
              title="Abrir Comerciante de Gemas"
              className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-[#0c1d2e]/92 hover:bg-[#132c45] border border-cyan-400/45 text-[10px] sm:text-[11px] font-bold text-cyan-200 flex items-center gap-1 transition-colors"
            >
              <Gem className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-cyan-300 shrink-0" />
              <span>Gemas ({getTotalOwnedGemsCount(gemPouch).toLocaleString('es-ES')})</span>
            </button>
          ) : currentZone === 'boss_arena' ? (
            <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-red-950/92 border border-orange-400/55 text-[10px] sm:text-[11px] font-bold text-orange-200 flex items-center gap-1">
              <Skull className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-red-400 shrink-0" />
              <span>Boss</span>
            </div>
          ) : currentZone === 'rescue_arena' ? (
            <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-sky-950/92 border border-sky-400/55 text-[10px] sm:text-[11px] font-bold text-sky-200 flex items-center gap-1">
              <Shield className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-300 shrink-0" />
              <span>Rescate</span>
            </div>
          ) : currentZone === 'reincarnation_arena' ? (
            <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-violet-950/92 border border-violet-400/55 text-[10px] sm:text-[11px] font-bold text-violet-200 flex items-center gap-1">
              <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 shrink-0" />
              <span>Reencarnación {activeReincarnationTier ?? ''}</span>
            </div>
          ) : currentZone === 'secret_vault' ? (
            <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-amber-950/92 border border-amber-400/65 text-[10px] sm:text-[11px] font-bold text-amber-200 flex items-center gap-1">
              <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 shrink-0" />
              <span>Santuario Secreto</span>
            </div>
          ) : currentZone === 'photo_studio' ? (
            <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-sky-950/92 border border-sky-300/75 text-[10px] sm:text-[11px] font-bold text-sky-100 flex items-center gap-1">
              <Camera className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-sky-300 shrink-0" />
              <span>
                {studioSubZone === 'solo_zone' ? 'Estudio · Solo Elid' : 'Estudio · Soporte'}
              </span>
            </div>
          ) : (
            <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-fuchsia-950/90 border border-fuchsia-400/50 text-[10px] sm:text-[11px] font-bold text-fuchsia-200">
              Cripta
            </div>
          )}
          {totalPercentBonus > 0 && (
            <div className="px-1.5 py-0.5 rounded-lg bg-amber-400/18 border border-amber-300/55 text-[10px] font-mono-num font-extrabold text-amber-200 flex items-center gap-0.5">
              <Crown className="w-3 h-3 text-amber-300 shrink-0" />
              <span>+{totalPercentBonus}%</span>
            </div>
          )}
          {critBuffRemainingSec > 0 && (
            <div className="px-1.5 py-0.5 rounded-lg bg-sky-500/20 border border-sky-300/60 text-[10px] font-mono-num font-bold text-sky-200">
              Crít +20% · {Math.ceil(critBuffRemainingSec)}s
            </div>
          )}
        </div>

        {/* Active Rescue Mission Tracker */}
        {(rescueMissionStatus === 'accepted' || currentZone === 'rescue_arena') && (
          <div
            className={`pointer-events-auto w-full px-2 py-1.5 rounded-lg border text-[10px] sm:text-[11px] space-y-0.5 shadow-lg ${
              currentZone === 'rescue_arena' && hud.rescue?.monstersAlive === 0
                ? 'bg-emerald-950/92 border-emerald-400/60 text-emerald-100'
                : 'bg-[#0e1c30]/92 border-sky-400/55 text-sky-100'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 font-bold">
              <span className="flex items-center gap-1 truncate">
                <Shield className="w-3 h-3 text-sky-300 shrink-0" />
                <span className="truncate">Rescate: Escudero Aldric</span>
              </span>
              {currentZone === 'rescue_arena' && hud.rescue && (
                <span className="font-mono-num tabular-nums text-amber-300 shrink-0">
                  {hud.rescue.monstersTotal - hud.rescue.monstersAlive}/{hud.rescue.monstersTotal}
                </span>
              )}
            </div>
            <div className="text-[10px] opacity-90 truncate">
              {currentZone !== 'rescue_arena'
                ? 'Cruza el Portal de Misión al norte'
                : hud.rescue?.monstersAlive === 0
                  ? '¡Aldric a salvo! Habla con él'
                  : hud.rescue?.allyProtected
                    ? 'Aldric detrás de ti · ¡Elimina monstruos!'
                    : 'Acércate a Aldric para cubrirlo'}
            </div>
          </div>
        )}

        {/* Active Class Quest Tracker */}
        {activeQuest && currentZone !== 'rescue_arena' && (
          <div
            className={`pointer-events-auto w-full px-2 py-1.5 rounded-lg border text-[10px] sm:text-[11px] space-y-0.5 shadow-lg ${
              isQuestReadyToTurnIn
                ? 'bg-emerald-950/92 border-emerald-400/60 text-emerald-100'
                : 'bg-[#191127]/92 border-fuchsia-400/50 text-fuchsia-100'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5 font-bold">
              <span className="flex items-center gap-1 truncate">
                <ScrollText className="w-3 h-3 text-amber-300 shrink-0" />
                <span className="truncate">{activeQuest.title}</span>
              </span>
              <span className="font-mono-num tabular-nums text-amber-300 shrink-0">
                {activeQuest.progress}/{activeQuest.target}
              </span>
            </div>
            <div className="text-[10px] opacity-90 truncate">
              {isQuestReadyToTurnIn
                ? currentZone === 'trial_arena'
                  ? '¡Completa! Cruza el portal verde'
                  : '¡Completa! Ve al Maestro'
                : currentZone === 'trial_arena'
                  ? `Derrota ${activeQuest.enemyName}`
                  : 'Portal abierto al norte'}
            </div>
          </div>
        )}
        </div>

        {/* Right Column: Compact Utility Actions (Never collides with Elid's portrait bar!) */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {currentZone === 'photo_studio' && (
            <>
              <button
                type="button"
                onClick={() => handleSwitchStudioSubZone()}
                title={
                  studioSubZone === 'solo_zone'
                    ? 'Ir a Zona 1: Soporte de Armadura y Portal de Regreso (Z)'
                    : 'Ir a Zona 2: Zona Solo Elid (fondo blanco limpio 360°) (Z)'
                }
                aria-label="Cambiar entre Zona Soporte y Zona Solo Personaje"
                className={`w-9 h-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold shadow-lg transition-colors ${
                  studioSubZone === 'solo_zone'
                    ? 'bg-violet-400 hover:bg-violet-300 text-slate-950 border-violet-200'
                    : 'bg-[#0e131f]/90 hover:bg-[#172033] border-violet-300/60 text-violet-100'
                }`}
              >
                {studioSubZone === 'solo_zone' ? (
                  <Shield className="w-4 h-4 shrink-0 text-slate-950" />
                ) : (
                  <User className="w-4 h-4 shrink-0 text-violet-300" />
                )}
                <span className="hidden sm:inline whitespace-nowrap">
                  {studioSubZone === 'solo_zone' ? 'Zona Soporte' : 'Solo Elid'}
                </span>
              </button>
              {studioSubZone === 'stand_zone' && (
                <>
                  <button
                    type="button"
                    onClick={handleToggleStudioCameraTarget}
                    title={
                      studioCameraTarget === 'stand'
                        ? 'Volver cámara 3ª persona al personaje principal (C)'
                        : 'Dejar a Elid y pasar cámara 3ª persona al Soporte de Armadura (C)'
                    }
                    aria-label="Cambiar cámara entre personaje y soporte de armadura"
                    className={`w-9 h-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-bold shadow-lg transition-colors ${
                      studioCameraTarget === 'stand'
                        ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200'
                        : 'bg-[#0e131f]/90 hover:bg-[#172033] border-amber-300/60 text-amber-100'
                    }`}
                  >
                    <Camera
                      className={`w-4 h-4 shrink-0 ${
                        studioCameraTarget === 'stand' ? 'text-slate-950' : 'text-amber-300'
                      }`}
                    />
                    <span className="hidden lg:inline whitespace-nowrap">
                      {studioCameraTarget === 'stand' ? 'Volver a Elid' : 'Cámara: Soporte'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenArmorStand}
                    title="Vestir Soporte de Armadura (Modo Creativo)"
                    aria-label="Abrir Soporte de Armadura"
                    className="w-9 h-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-xl border bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-200 flex items-center justify-center gap-1.5 text-xs font-bold shadow-lg transition-colors"
                  >
                    <Shield className="w-4 h-4 shrink-0" />
                    <span className="hidden lg:inline whitespace-nowrap">Soporte</span>
                  </button>
                </>
              )}
              {studioSubZone === 'solo_zone' && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleToggleStudioVideo}
                    title={
                      !isRecordingStudioVideo
                        ? `Grabar video limpio sin HUD (mínimo ${STUDIO_VIDEO_MIN_SEC}s, ideal para GitHub) (V)`
                        : recordingElapsedSec < STUDIO_VIDEO_MIN_SEC
                          ? `Grabando video (mínimo ${STUDIO_VIDEO_MIN_SEC}s)`
                          : 'Detener y descargar video limpio sin HUD (V)'
                    }
                    aria-label={
                      isRecordingStudioVideo
                        ? 'Guardar grabación de video sin HUD'
                        : 'Grabar video de mínimo 15 segundos sin HUD'
                    }
                    className={`h-9 sm:h-10 px-2 sm:px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-extrabold shadow-lg transition-colors ${
                      !isRecordingStudioVideo
                        ? 'bg-rose-500 hover:bg-rose-400 text-white border-rose-200'
                        : recordingElapsedSec >= STUDIO_VIDEO_MIN_SEC
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100'
                          : 'bg-rose-600 text-white border-rose-200'
                    }`}
                  >
                    {isRecordingStudioVideo ? (
                      <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                    ) : (
                      <Video className="w-4 h-4 shrink-0" />
                    )}
                    <span className="font-mono-num tabular-nums whitespace-nowrap">
                      {!isRecordingStudioVideo
                        ? '15s+'
                        : recordingElapsedSec >= STUDIO_VIDEO_MIN_SEC
                          ? `Guardar ${recordingElapsedSec}s`
                          : `${String(recordingElapsedSec).padStart(2, '0')}/${STUDIO_VIDEO_MIN_SEC}s`}
                    </span>
                  </button>
                  {isRecordingStudioVideo && recordingElapsedSec < STUDIO_VIDEO_MIN_SEC && (
                    <button
                      type="button"
                      onClick={() => stopStudioVideoRecording(true)}
                      title="Cancelar grabación"
                      aria-label="Cancelar grabación de video"
                      className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0e131f]/90 hover:bg-[#172033] border border-slate-500/70 text-slate-200 flex items-center justify-center shadow-lg transition-colors"
                    >
                      <X className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={handleCaptureStudioPhoto}
                title="Tomar captura PNG limpia sin HUD (P)"
                aria-label="Descargar captura PNG del personaje sin HUD"
                className="w-9 h-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-xl border bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-200 flex items-center justify-center gap-1.5 text-xs font-extrabold shadow-lg transition-colors"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline whitespace-nowrap">Foto PNG</span>
              </button>
              <button
                type="button"
                onClick={() => setHideStudioHud(true)}
                title="Ocultar HUD para grabar o tomar fotos (H)"
                aria-label="Ocultar interfaz para fotos y video"
                className="w-9 h-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-xl border bg-[#0e131f]/90 hover:bg-[#172033] border-sky-300/60 text-sky-100 flex items-center justify-center gap-1.5 text-xs font-semibold shadow-lg transition-colors"
              >
                <EyeOff className="w-4 h-4 shrink-0 text-sky-300" />
                <span className="hidden lg:inline whitespace-nowrap">Ocultar HUD</span>
              </button>
            </>
          )}
          {currentZone !== 'photo_studio' && (
            <button
              type="button"
              onClick={() => setIsColorblindModalOpen(true)}
              title="Modo Daltónico y accesibilidad visual"
              aria-label="Abrir configuración de Modo Daltónico"
              className={`w-9 h-9 sm:w-auto sm:h-10 sm:px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold shadow-lg transition-colors ${
                isColorblindActive
                  ? 'bg-sky-400 text-slate-950 border-sky-200'
                  : 'bg-[#0e131f]/90 hover:bg-[#172033] border-slate-700/80 text-slate-200'
              }`}
            >
              <Palette
                className={`w-4 h-4 shrink-0 ${isColorblindActive ? 'text-slate-950' : 'text-sky-300'}`}
              />
              <span className="hidden md:inline whitespace-nowrap">Daltónico</span>
            </button>
          )}

          <button
            type="button"
            onClick={cycleCameraZoom}
            title={`Vista de cámara: ${cameraZoom === 'close' ? 'Rostro' : cameraZoom === 'far' ? 'Lejos' : 'Media'}`}
            aria-label="Cambiar vista de cámara"
            className={`w-9 h-9 sm:w-auto sm:min-w-[44px] sm:h-10 sm:px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold shadow-lg transition-colors ${
              cameraZoom === 'close'
                ? 'bg-amber-400 text-slate-950 border-amber-200'
                : 'bg-[#0e131f]/90 hover:bg-[#172033] border-slate-700/80 text-slate-200'
            }`}
          >
            <Eye className={`w-4 h-4 shrink-0 ${cameraZoom === 'close' ? 'text-slate-950' : 'text-amber-300'}`} />
            <span className="hidden sm:inline whitespace-nowrap">
              {cameraZoom === 'close' ? 'Rostro' : cameraZoom === 'far' ? 'Lejos' : 'Media'}
            </span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            title={muted ? 'Activar sonido' : 'Silenciar'}
            aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0e131f]/90 hover:bg-[#172033] border border-slate-700/80 text-slate-200 flex items-center justify-center shadow-lg"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-amber-300" />}
          </button>

          {currentZone !== 'photo_studio' && (
            <button
              type="button"
              onClick={handleResetDemo}
              title="Reiniciar cofre e inventario"
              aria-label="Reiniciar cofre e inventario"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0e131f]/90 hover:bg-[#172033] border border-slate-700/80 text-slate-200 flex items-center justify-center shadow-lg"
            >
              <RotateCcw className="w-4 h-4 text-slate-300" />
            </button>
          )}
        </div>
      </div>
      )}

      {/* COMPACT 1-LINE OBJECTIVE GUIDE (Hidden in Photo Studio so top canvas stays clean!) */}
      {demoStarted && !showTargetHud && currentZone !== 'photo_studio' && (
        <div className="pointer-events-none fixed top-[108px] sm:top-3 left-1/2 -translate-x-1/2 z-10 px-2.5 max-w-[min(320px,calc(100vw-20px))]">
          <div className="px-3 py-1 rounded-lg bg-[#0d1322]/85 border border-amber-400/30 text-[10px] sm:text-[11px] font-semibold text-amber-100/95 text-center truncate shadow-md">
            {demoObjectiveText}
          </div>
        </div>
      )}

      {/* TOP-CENTER: Training NPC / Trial / Reincarnation / Raid Boss Target Bar & Live Hit Damage */}
      {demoStarted && showTargetHud && currentZone !== 'photo_studio' && (
        <div
          className={`pointer-events-none fixed top-[92px] sm:top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 ${
            currentZone === 'boss_arena' || currentZone === 'reincarnation_arena'
              ? 'w-[min(280px,calc(100vw-24px))] sm:w-[340px]'
              : 'w-[min(240px,calc(100vw-24px))] sm:w-[260px]'
          }`}
        >
          <div
            className={`w-full rounded-xl px-3 py-1.5 sm:py-2 shadow-xl border ${
              currentZone === 'boss_arena'
                ? hud.bossPhase === 2
                  ? 'bg-[#1f0a0e]/95 border-orange-400/80 shadow-[0_0_24px_rgba(239,68,68,0.4)]'
                  : 'bg-[#170b10]/94 border-red-500/65'
                : currentZone === 'reincarnation_arena'
                  ? 'bg-[#15102a]/95 border-violet-400/70'
                  : 'bg-[#0e131f]/92 border-rose-400/45'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] mb-1">
              <span className="font-display font-bold text-rose-100 flex items-center gap-1.5 truncate">
                {currentZone === 'boss_arena' ? (
                  <Skull className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                ) : currentZone === 'reincarnation_arena' ? (
                  <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                )}
                {isColorblindActive && <span className="font-mono-num text-amber-200">[▲]</span>}
                {npc.isRespawning ? 'Regenerando...' : npc.name}
              </span>
              <span className="font-mono-num text-rose-200 shrink-0 tabular-nums">
                {npc.hp.toLocaleString('es-ES')}/{npc.maxHp.toLocaleString('es-ES')}
              </span>
            </div>
            <div className="h-2 sm:h-2.5 bg-slate-950 rounded-sm overflow-hidden border border-slate-700/80">
              <div
                className={`h-full transition-[width] duration-150 ${
                  isColorblindActive
                    ? 'bg-[#E69F00] cb-enemy-bar-pattern'
                    : currentZone === 'boss_arena'
                      ? hud.bossPhase === 2
                        ? 'bg-gradient-to-r from-red-600 via-orange-500 to-yellow-300'
                        : 'bg-gradient-to-r from-red-700 via-rose-500 to-amber-400'
                      : currentZone === 'reincarnation_arena'
                        ? 'bg-gradient-to-r from-violet-600 via-fuchsia-500 to-amber-300'
                        : 'bg-gradient-to-r from-rose-600 to-amber-400'
                }`}
                style={{ width: `${npcHpPercent}%` }}
              />
            </div>

            {/* Active Enemy Debuffs & Arena Wave Status */}
            {(currentZone === 'reincarnation_arena' && hud.reincarnation) ||
            (npc.slowedSec && npc.slowedSec > 0) ||
            (npc.burningSec && npc.burningSec > 0) ? (
              <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono-num">
                {currentZone === 'reincarnation_arena' && hud.reincarnation ? (
                  <span className="text-violet-200 font-bold">
                    Oleada {hud.reincarnation.wave}/{hud.reincarnation.totalWaves} ·{' '}
                    {hud.reincarnation.enemiesAlive} vivos
                  </span>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-1.5">
                  {npc.slowedSec && npc.slowedSec > 0 ? (
                    <span className="inline-flex items-center gap-0.5 text-cyan-300 font-bold">
                      <Snowflake className="w-3 h-3" />
                      {Math.ceil(npc.slowedSec)}s
                    </span>
                  ) : null}
                  {npc.burningSec && npc.burningSec > 0 ? (
                    <span className="inline-flex items-center gap-0.5 text-orange-300 font-bold">
                      <Flame className="w-3 h-3" />
                      {Math.ceil(npc.burningSec)}s
                    </span>
                  ) : null}
                </div>
              </div>
            ) : null}

            {currentZone === 'boss_arena' && (hud.bossDps > 0 || hud.bossPhase === 2) && (
              <div className="mt-1 flex items-center justify-between text-[10px] font-mono-num">
                <span className={hud.bossPhase === 2 ? 'text-orange-300 font-bold' : 'text-rose-200/80'}>
                  {hud.bossPhase === 2 ? 'FASE 2 · FURIA ABISAL' : 'FASE 1 · COLOSO'}
                </span>
                {hud.bossDps > 0 && (
                  <span className="text-amber-300 font-bold tabular-nums">
                    DPS {hud.bossDps.toLocaleString('es-ES')}/s
                  </span>
                )}
              </div>
            )}
          </div>

          {visibleHitId > 0 && (
            <div
              key={visibleHitId}
              className={`px-2.5 py-1 rounded-lg font-mono-num text-[11px] sm:text-xs font-extrabold shadow-lg border ${
                npc.isCrit
                  ? 'bg-amber-400 text-slate-950 border-amber-100'
                  : 'bg-rose-950/95 text-rose-100 border-rose-400/60'
              }`}
            >
              -{npc.lastDamage.toLocaleString('es-ES')} {npc.isCrit ? '¡CRÍTICO! · ' : '· '}
              {npc.lastAttackLabel}
            </div>
          )}
        </div>
      )}

      {/* Non-Overlapping Lower-Center Notification Dock (Never collides with enemy names or HP bars!) */}
      {demoStarted && bannerMessage && !(currentZone === 'photo_studio' && hideStudioHud) && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-25 px-3 w-full max-w-md flex justify-center transition-[bottom] duration-150 ${
            currentZone === 'photo_studio' && studioCameraTarget === 'stand'
              ? 'bottom-[54px]'
              : contextualAction
                ? 'bottom-[218px] sm:bottom-[198px]'
                : 'bottom-[152px] sm:bottom-[104px]'
          }`}
        >
          <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#0b101c]/94 border border-amber-400/50 text-[11px] sm:text-xs text-amber-100 shadow-[0_8px_28px_rgba(0,0,0,0.75)]">
            <span className="leading-snug text-center">{bannerMessage}</span>
            <button
              type="button"
              onClick={() => setBannerMessage(null)}
              aria-label="Cerrar aviso"
              className="shrink-0 rounded-md p-0.5 text-amber-300/80 hover:bg-amber-400/20 hover:text-amber-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* SINGLE CENTERED CONTEXTUAL INTERACTION BUTTON (Raised cleanly above mobile joystick & skill buttons!) */}
      {demoStarted && contextualAction && !(currentZone === 'photo_studio' && hideStudioHud) && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 px-3 max-w-[calc(100vw-24px)] ${
            currentZone === 'photo_studio'
              ? 'bottom-[118px] sm:bottom-[118px]'
              : 'bottom-[162px] sm:bottom-[142px]'
          }`}
        >
          <button
            type="button"
            onClick={contextualAction.onClick}
            className={`pointer-events-auto min-h-[42px] sm:min-h-[46px] px-4 py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-[0_10px_32px_rgba(0,0,0,0.72)] border transition-transform whitespace-nowrap ${contextualAction.toneClass}`}
          >
            {contextualAction.icon === 'portal' && <DoorOpen className="w-4 h-4 shrink-0" />}
            {contextualAction.icon === 'boss' && <Skull className="w-4 h-4 shrink-0" />}
            {contextualAction.icon === 'crown' && <Crown className="w-4 h-4 shrink-0" />}
            {contextualAction.icon === 'wings' && <Sparkles className="w-4 h-4 shrink-0" />}
            {contextualAction.icon === 'store' && <Store className="w-4 h-4 shrink-0" />}
            {contextualAction.icon === 'shield' && <Shield className="w-4 h-4 shrink-0" />}
            {contextualAction.icon === 'compass' && <Compass className="w-4 h-4 shrink-0" />}
            <span>{contextualAction.label}</span>
          </button>
        </div>
      )}

      {/* ULTRA-SLIM ARMOR STAND BOTTOM BAR: Pinned flush to the very bottom edge on mobile & desktop */}
      {demoStarted &&
        currentZone === 'photo_studio' &&
        studioSubZone === 'stand_zone' &&
        studioCameraTarget === 'stand' &&
        !hideStudioHud && (
          <div className="pointer-events-none fixed bottom-1.5 sm:bottom-2.5 inset-x-2 z-20 flex justify-center">
            <div className="pointer-events-auto rounded-xl bg-[#0e131f]/92 border border-slate-600/60 px-1.5 py-1.5 shadow-xl flex items-center gap-1.5 max-w-full">
              <button
                type="button"
                onClick={handleOpenArmorStand}
                className="px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-[11px] sm:text-xs flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span>Vestir</span>
              </button>
              <button
                type="button"
                onClick={handleCaptureStudioPhoto}
                title="Descargar captura PNG sin HUD (P)"
                className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-[11px] sm:text-xs flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Foto</span>
              </button>
              <button
                type="button"
                onClick={handleToggleStudioCameraTarget}
                className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] sm:text-xs flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <Camera className="w-3.5 h-3.5 shrink-0" />
                <span>Elid</span>
              </button>
              <button
                type="button"
                onClick={() => setHideStudioHud(true)}
                title="Ocultar HUD (H)"
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600/80 text-sky-100 font-semibold text-[11px] sm:text-xs flex items-center gap-1 whitespace-nowrap transition-colors"
              >
                <EyeOff className="w-3.5 h-3.5 shrink-0 text-sky-300" />
                <span>Ocultar</span>
              </button>
            </div>
          </div>
        )}

      {/* BOTTOM THUMB ZONE: Virtual Joystick (Left) + Mobile ARPG Circular Skill Arc (Right) */}
      {demoStarted &&
        !(currentZone === 'photo_studio' && (hideStudioHud || studioCameraTarget === 'stand')) && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 p-3 sm:p-5 flex items-end justify-between gap-2">
          <div className="pointer-events-auto flex flex-col items-start gap-1.5">
            <VirtualJoystick joystickRef={joystickRef} />
            <span className="hidden md:block text-[11px] text-slate-200/85 bg-[#0e131f]/80 px-2 py-0.5 rounded">
              WASD mover · J Arma · K Patada · Q/Shift Escudo · 1-4 Habilidades · Espacio Saltar
            </span>
          </div>

          {/* Compact Mobile-First Right Combat Cluster */}
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            {/* Circular Class Skills + 4th Epic Ultimate Skill (Top Arc) */}
            {unlockedSkills.length > 0 && (
              <div className="flex items-center gap-2 pr-0.5">
                {unlockedSkills.map((skill) => {
                  const cd = skillCooldowns[skill.id] ?? 0;
                  const onCd = cd > 0;
                  const isUltimate = skill.kind === 'eclipse_ultimate';
                  const isBuffActive = skill.kind === 'buff_crit' && critBuffRemainingSec > 0;

                  const ringStyle = isUltimate
                    ? 'bg-gradient-to-br from-fuchsia-700 via-violet-800 to-amber-500 border-amber-200 shadow-[0_0_20px_rgba(244,114,182,0.75)]'
                    : skill.kind === 'buff_crit'
                      ? 'bg-[#12263f]/95 border-sky-300/85 shadow-[0_0_16px_rgba(56,189,248,0.45)]'
                      : skill.kind === 'slow'
                        ? 'bg-[#0c2b3a]/95 border-cyan-300/85 shadow-[0_0_16px_rgba(103,232,249,0.45)]'
                        : 'bg-[#3b150a]/95 border-orange-400/85 shadow-[0_0_16px_rgba(251,146,60,0.5)]';

                  return (
                    <button
                      key={skill.id}
                      type="button"
                      disabled={onCd}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        handleCastSkill(skill);
                      }}
                      title={`${skill.name}: ${skill.description}`}
                      aria-label={skill.name}
                      className={`relative w-12 h-12 sm:w-13 sm:h-13 rounded-full border-2 flex flex-col items-center justify-center transition-transform active:scale-90 ${ringStyle} ${
                        onCd ? 'opacity-65 cursor-not-allowed' : 'hover:brightness-110'
                      } ${isBuffActive ? 'ring-2 ring-amber-300 ring-offset-1 ring-offset-slate-950' : ''}`}
                    >
                      {skill.kind === 'buff_crit' && <Zap className="w-4 h-4 text-amber-200" />}
                      {skill.kind === 'slow' && <Snowflake className="w-4 h-4 text-cyan-200" />}
                      {skill.kind === 'burn_triple' && <Flame className="w-4 h-4 text-orange-300" />}
                      {isUltimate && <Sparkles className="w-4 h-4 text-amber-100" />}
                      <span className="text-[8px] font-extrabold text-white leading-none mt-0.5 max-w-[42px] truncate">
                        {skill.shortLabel}
                      </span>
                      {onCd && (
                        <span className="absolute inset-0 rounded-full bg-slate-950/75 flex items-center justify-center font-mono-num text-xs font-extrabold text-white">
                          {Math.ceil(cd)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Primary Action Arc: Equipo + Patada + Saltar + Main Attack */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsStatsOpen(false);
                  setActiveClassVendor(null);
                  setSelectedReincarnationNpc(null);
                  setIsInventoryOpen(true);
                }}
                aria-label="Abrir Equipo y Mochila"
                className="relative w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#101726]/95 hover:bg-[#192338] active:scale-95 border-2 border-amber-400/55 text-amber-100 flex flex-col items-center justify-center shadow-xl transition-transform"
              >
                <Backpack className="w-4 h-4 text-amber-300" />
                <span className="text-[8px] font-bold leading-none mt-0.5">Equipo</span>
                {unlearnedBooksCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-fuchsia-500 border border-white text-[9px] font-bold text-white flex items-center justify-center">
                    {unlearnedBooksCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  attackTriggerRef.current = 'kick';
                }}
                aria-label="Ataque de patada alta"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#2a1228]/95 hover:bg-[#3d1a3a] active:scale-95 border-2 border-pink-400/70 text-pink-100 flex flex-col items-center justify-center shadow-xl transition-transform"
              >
                <Flame className="w-4 h-4 text-pink-300" />
                <span className="text-[8px] font-bold leading-none mt-0.5">Patada</span>
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  jumpTriggerRef.current = true;
                }}
                aria-label="Saltar"
                className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#101726]/95 hover:bg-[#192338] active:scale-95 border-2 border-amber-300/55 text-amber-100 flex flex-col items-center justify-center shadow-xl transition-transform"
              >
                <ArrowUp className="w-4 h-4 text-amber-300" />
                <span className="text-[8px] font-bold leading-none mt-0.5">Saltar</span>
              </button>

              {hasShieldEquipped && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    shieldGuardTriggerRef.current = true;
                  }}
                  aria-label="Bloquear con escudo según tu defensa"
                  className={`${
                    !hasAttackWeapon ? 'w-15 h-15 sm:w-16 sm:h-16' : 'w-12 h-12 sm:w-13 sm:h-13'
                  } rounded-full bg-[#0e263b]/95 hover:bg-[#143754] active:scale-95 border-2 border-sky-300/85 text-sky-100 flex flex-col items-center justify-center shadow-[0_0_20px_rgba(56,189,248,0.38)] transition-transform`}
                >
                  <Shield className={`${!hasAttackWeapon ? 'w-5 h-5 sm:w-6 sm:h-6' : 'w-4 h-4'} text-sky-300`} />
                  <span className="text-[8px] sm:text-[9px] font-extrabold leading-tight mt-0.5">
                    Escudo
                  </span>
                </button>
              )}

              {(!hasShieldEquipped || hasAttackWeapon) && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    attackTriggerRef.current = 'weapon';
                  }}
                  aria-label="Atacar con armas de mano"
                  className={`w-15 h-15 sm:w-16 sm:h-16 rounded-full active:scale-95 border-2 flex flex-col items-center justify-center shadow-[0_0_24px_rgba(34,211,238,0.35)] transition-transform ${
                    hasEquippedWeapon
                      ? 'bg-[#102438]/95 hover:bg-[#173652] border-cyan-300/85 text-cyan-100'
                      : 'bg-[#182032]/95 hover:bg-[#222d44] border-slate-400/70 text-slate-200'
                  }`}
                >
                  <Swords className={`w-5 h-5 sm:w-6 sm:h-6 ${hasEquippedWeapon ? 'text-cyan-300' : 'text-amber-300'}`} />
                  <span className="text-[9px] sm:text-[10px] font-extrabold leading-tight mt-0.5">
                    {hasEquippedWeapon ? 'Arma' : 'Golpe'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REINCARNATION 3 DEMO VICTORY MODAL */}
      {demoVictoryOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setDemoVictoryOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Ascensión Suprema completada"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#101325] border-2 border-amber-400/75 p-5 text-center space-y-4 shadow-[0_24px_64px_rgba(0,0,0,0.85)]"
          >
            <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-950/80 border border-amber-300/60 flex items-center justify-center">
              <ItemIcon visualStyle="reencarnacion_3" slot="alas" className="w-13 h-13" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Ascensión Suprema · Reencarnación 3
              </div>
              <h3 className="font-display text-xl font-extrabold text-amber-50 mt-1">
                ¡Has desbloqueado Juicio del Eclipse!
              </h3>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Tus 3 pares de alas, ojos azul celeste y tu 4ª habilidad definitiva ya están activos. ¡Sigue explorando, forjando gemas hasta Nv. 15 y desafiando al Coloso Ignis!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDemoVictoryOpen(false)}
              className="w-full min-h-[44px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm"
            >
              Continuar jugando
            </button>
          </div>
        </div>
      )}

      {/* LAZY-LOADED MODALS (Loaded on demand so startup stays fast & light on mobile) */}
      <Suspense fallback={null}>
        {isInventoryOpen && (
          <EquipmentInventoryModal
            isOpen={isInventoryOpen}
            gold={gold}
            level={level}
            gemPouch={gemPouch}
            equippedGear={equippedGear}
            inventory={inventory}
            characterClass={characterClass}
            subclass={subclass}
            completedClasses={completedClasses}
            learnedSkillIds={learnedSkillIds}
            permanentStats={permanentStats}
            totalStats={totalStats}
            onClose={() => setIsInventoryOpen(false)}
            onEquipItem={handleEquipItem}
            onLearnSkillBook={handleLearnSkillBook}
            onUnequipSlot={handleUnequipSlot}
            onUnequipAll={handleUnequipAll}
            onOpenMerchantForge={() => {
              setIsInventoryOpen(false);
              setIsMerchantOpen(true);
            }}
          />
        )}

        {isMerchantOpen && (
          <MerchantModal
            isOpen={isMerchantOpen}
            gold={gold}
            gemPouch={gemPouch}
            equippedGear={equippedGear}
            inventory={inventory}
            onClose={() => setIsMerchantOpen(false)}
            onBuyGem={handleBuyGem}
            onCombineGem={handleCombineGem}
            onSocketGem={handleSocketGem}
            onUnsocketGem={handleUnsocketGem}
          />
        )}

        {isStatsOpen && (
          <CharacterStatsModal
            isOpen={isStatsOpen}
            gold={gold}
            level={level}
            exp={exp}
            unspentStatPoints={unspentStatPoints}
            allocatedStats={allocatedStats}
            currentHp={currentHp}
            characterClass={characterClass}
            equippedGear={equippedGear}
            statBreakdown={statBreakdown}
            critChancePercent={critChancePercent}
            bonusMoveSpeedPct={bonusMoveSpeedPct}
            bonusCritPct={bonusCritPct}
            hasRangedRuleException={hasRangedRuleException}
            onClose={() => setIsStatsOpen(false)}
            onOpenInventory={() => {
              setIsStatsOpen(false);
              setIsInventoryOpen(true);
            }}
            onAllocateStat={handleAllocateStat}
            onResetAllocatedStats={handleResetAllocatedStats}
            onExportSave={handleExportLocalSave}
            onImportSave={handleImportLocalSave}
          />
        )}

        {isClassMasterOpen && (
          <ClassMasterModal
            isOpen={isClassMasterOpen}
            gold={gold}
            characterClass={characterClass}
            subclass={subclass}
            completedClasses={completedClasses}
            permanentStats={permanentStats}
            activeQuest={activeQuest}
            onClose={() => setIsClassMasterOpen(false)}
            onAcceptQuest={handleAcceptClassQuest}
            onAcceptSubclassQuest={handleAcceptSubclassQuest}
            onCompleteQuest={handleCompleteClassQuest}
            onAbandonQuest={handleAbandonClassQuest}
          />
        )}

        {activeClassVendor !== null && (
          <ClassVendorModal
            classId={activeClassVendor}
            characterClass={characterClass}
            subclass={subclass}
            gold={gold}
            onClose={() => setActiveClassVendor(null)}
            onBuyItem={handleBuyClassShopItem}
          />
        )}

        {isMissionBoardOpen && (
          <MissionBoardModal
            isOpen={isMissionBoardOpen}
            missionStatus={rescueMissionStatus}
            onAcceptMission={handleAcceptRescueMission}
            onClose={() => setIsMissionBoardOpen(false)}
          />
        )}

        {isTechVendorOpen && (
          <TechVendorModal
            isOpen={isTechVendorOpen}
            gold={gold}
            equippedGear={equippedGear}
            inventory={inventory}
            onClose={() => setIsTechVendorOpen(false)}
            onBuyOffer={handleBuyFuturisticOffer}
            onBuyFullSet={handleBuyFullFuturisticSet}
          />
        )}

        {isRescueDialogueOpen && (
          <RescueDialogueModal
            isOpen={isRescueDialogueOpen}
            rewardAlreadyOwned={alreadyOwnsSentinelHeart}
            onClaimAndEquip={() => handleClaimRescueReward(true)}
            onClaimToBag={() => handleClaimRescueReward(false)}
            onClose={handleCloseRescueDialogue}
          />
        )}

        {selectedReincarnationNpc !== null && (
          <ReincarnationModal
            tier={selectedReincarnationNpc}
            characterClass={characterClass}
            completedReincarnations={completedReincarnations}
            onClose={() => setSelectedReincarnationNpc(null)}
            onStartTrial={handleStartReincarnationTrial}
          />
        )}

        {isSecretPortalModalOpen && (
          <SecretPortalModal
            isOpen={isSecretPortalModalOpen}
            onClose={() => setIsSecretPortalModalOpen(false)}
            onUnlocked={handleSecretPortalUnlocked}
          />
        )}

        {activeVaultNpc !== null && (
          <SecretVaultNpcModal
            npcId={activeVaultNpc}
            playerClass={characterClass}
            playerSubclass={subclass}
            onClose={() => setActiveVaultNpc(null)}
            onClaimItem={handleClaimVaultItem}
            onSwitchTestClass={handleSwitchTestClass}
          />
        )}

        {isArmorStandModalOpen && (
          <ArmorStandModal
            isOpen={isArmorStandModalOpen}
            standGear={armorStandGear}
            playerGear={equippedGear}
            inventory={inventory}
            autoSpin={armorStandAutoSpin}
            cameraOnStand={studioCameraTarget === 'stand'}
            onEquipSlot={handleEquipArmorStandSlot}
            onCopyFromPlayer={handleCopyGearToArmorStand}
            onClearAll={handleClearArmorStand}
            onRotateStep={() => setArmorStandYaw((prev) => prev + Math.PI / 4)}
            onToggleAutoSpin={() => setArmorStandAutoSpin((prev) => !prev)}
            onToggleCameraTarget={handleToggleStudioCameraTarget}
            onClose={() => setIsArmorStandModalOpen(false)}
          />
        )}

        {isColorblindModalOpen && (
          <ColorblindModeModal
            isOpen={isColorblindModalOpen}
            currentMode={colorblindMode}
            onSelectMode={(mode) => {
              setColorblindMode(mode);
              showTimedBanner(
                mode === 'off'
                  ? 'Modo Daltónico desactivado (colores estándar).'
                  : `Modo Daltónico activado: ${mode.replace('_', ' ')}.`,
              );
            }}
            onClose={() => setIsColorblindModalOpen(false)}
          />
        )}
      </Suspense>
    </main>
  );
}
