import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  Backpack,
  Coins,
  Compass,
  Crown,
  DoorOpen,
  Eye,
  Flame,
  Gem,
  PackageOpen,
  RotateCcw,
  ScrollText,
  Shield,
  ShieldAlert,
  Skull,
  Store,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CharacterStatsModal, StatBreakdown } from './components/CharacterStatsModal';
import { ClassMasterModal } from './components/ClassMasterModal';
import { ClassVendorModal } from './components/ClassVendorModal';
import { EquipmentInventoryModal } from './components/EquipmentInventoryModal';
import { GameCanvas } from './components/GameCanvas';
import { ItemIcon } from './components/ItemIcon';
import { CombineMode, MerchantModal } from './components/MerchantModal';
import { MissionBoardModal, RescueDialogueModal } from './components/MissionModal';
import { VirtualJoystick } from './components/VirtualJoystick';
import {
  CLASS_VENDOR_CATALOGS,
  ClassShopOffer,
  createPurchasedItemInstance,
} from './data/classShops';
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
  ALL_REENCARNACION_WINGS,
  EMPTY_EQUIPMENT,
  RARITY_META,
  REENCARNACION_WINGS_BY_ID,
  RELIC_SENTINEL_HEART,
  getReencarnacionTier,
  hasWingEffect,
} from './data/items';
import {
  CLASS_TRIALS,
  EMPTY_PERMANENT_STATS,
  createQuestFromClass,
  formatStatRewards,
  isTrialLoanerWeapon,
} from './data/quests';
import { gameAudio } from './game/audio';
import {
  AttackType,
  CharacterClassId,
  ClassQuestState,
  EquipmentSlot,
  EquippedGear,
  GameItem,
  GemPouch,
  GemType,
  PermanentStats,
  PlayableClassId,
  PlayerHudSnapshot,
  RescueMissionStatus,
  WorldZone,
} from './types/game';

const STORAGE_KEY = 'jotana_rpg_state_v1';
const STARTING_GOLD = 3000000;
const STARTER_GEM_POUCH: GemPouch = {};

interface SavedProgress {
  equippedGear: EquippedGear;
  inventory: GameItem[];
  chestOpened: boolean;
  gold: number;
  gemPouch: GemPouch;
  lv15TestGemsGranted?: boolean;
  starterLv1GemsCleaned?: boolean;
  fullGemTestKitApplied?: boolean;
  cleanGoldOnlyApplied?: boolean;
  characterClass: CharacterClassId;
  completedClasses: PlayableClassId[];
  permanentStats: PermanentStats;
  activeQuest: ClassQuestState | null;
  rescueMissionStatus?: RescueMissionStatus;
}

function loadInitialProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedProgress>;
      if (parsed && parsed.equippedGear && Array.isArray(parsed.inventory)) {
        const preservedGold =
          typeof parsed.gold === 'number' && parsed.gold > 0 ? parsed.gold : STARTING_GOLD;

        // One-time migration: wipe all inventory & equipped items, leaving ONLY gold
        if (!parsed.cleanGoldOnlyApplied) {
          return {
            equippedGear: { ...EMPTY_EQUIPMENT },
            inventory: [],
            chestOpened: false,
            gold: preservedGold,
            gemPouch: { ...STARTER_GEM_POUCH },
            lv15TestGemsGranted: true,
            starterLv1GemsCleaned: true,
            fullGemTestKitApplied: true,
            cleanGoldOnlyApplied: true,
            characterClass: parsed.characterClass ?? 'sin_clase',
            completedClasses: Array.isArray(parsed.completedClasses) ? parsed.completedClasses : [],
            permanentStats:
              parsed.permanentStats && typeof parsed.permanentStats === 'object'
                ? {
                    hp: parsed.permanentStats.hp ?? 0,
                    sp: parsed.permanentStats.sp ?? 0,
                    atk: parsed.permanentStats.atk ?? 0,
                    def: parsed.permanentStats.def ?? 0,
                    vel: parsed.permanentStats.vel ?? 0,
                  }
                : { ...EMPTY_PERMANENT_STATS },
            activeQuest: parsed.activeQuest ?? null,
            rescueMissionStatus: parsed.rescueMissionStatus ?? 'available',
          };
        }

        const loadedPouch: GemPouch =
          parsed.gemPouch && typeof parsed.gemPouch === 'object'
            ? { ...parsed.gemPouch }
            : { ...STARTER_GEM_POUCH };

        const syncSavedItem = (item: GameItem | null | undefined): GameItem | null => {
          if (!item) return null;
          const template = REENCARNACION_WINGS_BY_ID[item.id];
          if (template) {
            return { ...template, stats: { ...template.stats }, effects: [...(template.effects ?? [])] };
          }
          if (item.slot === 'anillo1' || item.slot === 'anillo2') {
            return {
              ...item,
              name: item.name.replace(/^Anillo\b/i, 'Manilla'),
              description: item.description
                .replace(/\bAnillo 1\b/g, 'Manilla 1')
                .replace(/\bAnillo 2\b/g, 'Manilla 2')
                .replace(/^Anillo\b/i, 'Manilla de muñeca'),
            };
          }
          return item;
        };

        const syncedEquippedGear: EquippedGear = {
          ...EMPTY_EQUIPMENT,
          ...parsed.equippedGear,
          alas: syncSavedItem(parsed.equippedGear.alas),
          anillo1: syncSavedItem(parsed.equippedGear.anillo1),
          anillo2: syncSavedItem(parsed.equippedGear.anillo2),
        };
        const syncedInventory: GameItem[] = parsed.inventory.map(
          (it) => syncSavedItem(it) ?? it,
        );

        return {
          equippedGear: syncedEquippedGear,
          inventory: syncedInventory,
          chestOpened: Boolean(parsed.chestOpened),
          gold: preservedGold,
          gemPouch: loadedPouch,
          lv15TestGemsGranted: true,
          starterLv1GemsCleaned: true,
          fullGemTestKitApplied: true,
          cleanGoldOnlyApplied: true,
          characterClass: parsed.characterClass ?? 'sin_clase',
          completedClasses: Array.isArray(parsed.completedClasses) ? parsed.completedClasses : [],
          permanentStats:
            parsed.permanentStats && typeof parsed.permanentStats === 'object'
              ? {
                  hp: parsed.permanentStats.hp ?? 0,
                  sp: parsed.permanentStats.sp ?? 0,
                  atk: parsed.permanentStats.atk ?? 0,
                  def: parsed.permanentStats.def ?? 0,
                  vel: parsed.permanentStats.vel ?? 0,
                }
              : { ...EMPTY_PERMANENT_STATS },
          activeQuest: parsed.activeQuest ?? null,
          rescueMissionStatus: parsed.rescueMissionStatus ?? 'available',
        };
      }
    }
  } catch {
    // Ignore storage read failure
  }
  return {
    equippedGear: { ...EMPTY_EQUIPMENT },
    inventory: [],
    chestOpened: false,
    gold: STARTING_GOLD,
    gemPouch: { ...STARTER_GEM_POUCH },
    lv15TestGemsGranted: true,
    starterLv1GemsCleaned: true,
    fullGemTestKitApplied: true,
    cleanGoldOnlyApplied: true,
    characterClass: 'sin_clase',
    completedClasses: [],
    permanentStats: { ...EMPTY_PERMANENT_STATS },
    activeQuest: null,
    rescueMissionStatus: 'available',
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialProgress(), []);

  const [equippedGear, setEquippedGear] = useState<EquippedGear>(initial.equippedGear);
  const [inventory, setInventory] = useState<GameItem[]>(initial.inventory);
  const [chestOpened, setChestOpened] = useState<boolean>(initial.chestOpened);
  const [gold, setGold] = useState<number>(initial.gold);
  const [gemPouch, setGemPouch] = useState<GemPouch>(initial.gemPouch);
  const [characterClass, setCharacterClass] = useState<CharacterClassId>(initial.characterClass);
  const [completedClasses, setCompletedClasses] = useState<PlayableClassId[]>(
    initial.completedClasses,
  );
  const [permanentStats, setPermanentStats] = useState<PermanentStats>(initial.permanentStats);
  const [activeQuest, setActiveQuest] = useState<ClassQuestState | null>(initial.activeQuest);
  const [rescueMissionStatus, setRescueMissionStatus] = useState<RescueMissionStatus>(
    initial.rescueMissionStatus ?? 'available',
  );
  const [currentZone, setCurrentZone] = useState<WorldZone>('cemetery');
  const currentZoneRef = useRef<WorldZone>('cemetery');
  currentZoneRef.current = currentZone;
  const [bossResetTrigger, setBossResetTrigger] = useState(0);

  const [isInventoryOpen, setIsInventoryOpen] = useState(false);
  const [isStatsOpen, setIsStatsOpen] = useState(false);
  const [isMerchantOpen, setIsMerchantOpen] = useState(false);
  const [isClassMasterOpen, setIsClassMasterOpen] = useState(false);
  const [isMissionBoardOpen, setIsMissionBoardOpen] = useState(false);
  const [isRescueDialogueOpen, setIsRescueDialogueOpen] = useState(false);
  const [activeClassVendor, setActiveClassVendor] = useState<PlayableClassId | null>(null);
  const [chestRewardModalOpen, setChestRewardModalOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraZoom, setCameraZoom] = useState<'close' | 'medium' | 'far'>('medium');
  const [bannerMessage, setBannerMessage] = useState<string | null>(
    initial.rescueMissionStatus === 'accepted'
      ? 'Misión de Rescate activa: cruza el Portal de Misión en el altar norte para ayudar al Escudero Aldric.'
      : initial.activeQuest
        ? 'Misión activa: cruza el portal del altar norte o el Portal del Boss al oeste.'
        : 'Habla con el Comandante Rowan frente al altar norte para aceptar la nueva Misión de Rescate.',
  );

  const joystickRef = useRef({ x: 0, y: 0 });
  const jumpTriggerRef = useRef(false);
  const attackTriggerRef = useRef<AttackType | null>(null);

  const { statBreakdown, bonusMoveSpeedPct, bonusCritPct } = useMemo(() => {
    const base = { hp: 120, sp: 80, atk: 14, def: 8, vel: 100 };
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

    (Object.values(equippedGear) as Array<GameItem | null>).forEach((item) => {
      if (!item) return;
      gear.hp += item.stats.hp ?? 0;
      gear.sp += item.stats.sp ?? 0;
      gear.atk += item.stats.atk ?? 0;
      gear.def += item.stats.def ?? 0;
      gear.vel += item.stats.vel ?? 0;
      moveSpeedPct += item.stats.moveSpeed ?? 0;
      critBonusPct += item.stats.critPct ?? 0;

      const gemBonus = getItemSocketedGemStats(item);
      gems.hp += gemBonus.hp ?? 0;
      gems.sp += gemBonus.sp ?? 0;
      gems.atk += gemBonus.atk ?? 0;
      gems.def += gemBonus.def ?? 0;
      gems.vel += gemBonus.vel ?? 0;
      moveSpeedPct += gemBonus.moveSpeed ?? 0;
      critBonusPct += gemBonus.critPct ?? 0;
    });

    const total = {
      hp: base.hp + permanent.hp + gear.hp + gems.hp,
      sp: base.sp + permanent.sp + gear.sp + gems.sp,
      atk: base.atk + permanent.atk + gear.atk + gems.atk,
      def: base.def + permanent.def + gear.def + gems.def,
      vel: base.vel + permanent.vel + gear.vel + gems.vel,
    };

    const breakdown: StatBreakdown = { base, permanent, gear, gems, total };
    return {
      statBreakdown: breakdown,
      bonusMoveSpeedPct: moveSpeedPct,
      bonusCritPct: critBonusPct,
    };
  }, [equippedGear, permanentStats]);

  const totalStats = statBreakdown.total;
  const hasRangedRuleException =
    isRangedExceptionWeapon(equippedGear.arma1) || isRangedExceptionWeapon(equippedGear.arma2);
  const rawCritChancePercent =
    Math.round((10 + Math.max(0, totalStats.vel - 100) * 0.6 + bonusCritPct) * 10) / 10;
  // Standard cap is 100%, EXCEPT bows and pistols/rifles bypass the cap completely!
  const critChancePercent = hasRangedRuleException
    ? rawCritChancePercent
    : Math.min(100, rawCritChancePercent);
  // Movement Speed combines VEL + dedicated Velocidad de Movimiento % gems (uncapped!)
  const effectiveMoveSpeed = totalStats.vel + bonusMoveSpeedPct;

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
    nearClassVendor: null,
    nearPortal: false,
    nearBossPortal: false,
    currentZone: 'cemetery',
    trialEnemiesAlive: 0,
    bossPhase: 1,
    bossDefeated: false,
    bossDps: 0,
    chestOpened: initial.chestOpened,
    position: { x: 0, y: 0, z: 2.3 },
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

  // Floating combat damage readout timer
  const [visibleHitId, setVisibleHitId] = useState(0);
  useEffect(() => {
    if (hud.targetNpc.lastHitId === 0) return;
    setVisibleHitId(hud.targetNpc.lastHitId);
    const t = window.setTimeout(() => setVisibleHitId(0), 1400);
    return () => window.clearTimeout(t);
  }, [hud.targetNpc.lastHitId]);

  // Persist progress locally
  useEffect(() => {
    try {
      const payload: SavedProgress = {
        equippedGear,
        inventory,
        chestOpened,
        gold,
        gemPouch,
        lv15TestGemsGranted: true,
        starterLv1GemsCleaned: true,
        fullGemTestKitApplied: true,
        cleanGoldOnlyApplied: true,
        characterClass,
        completedClasses,
        permanentStats,
        activeQuest,
        rescueMissionStatus,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    equippedGear,
    inventory,
    chestOpened,
    gold,
    gemPouch,
    characterClass,
    completedClasses,
    permanentStats,
    activeQuest,
    rescueMissionStatus,
  ]);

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
        setActiveClassVendor(null);
      } else if (e.code === 'Escape') {
        setIsInventoryOpen(false);
        setIsStatsOpen(false);
        setIsMerchantOpen(false);
        setIsClassMasterOpen(false);
        setIsMissionBoardOpen(false);
        setIsRescueDialogueOpen(false);
        setActiveClassVendor(null);
        setChestRewardModalOpen(false);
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
    const t = window.setTimeout(() => setBannerMessage(null), 5000);
    return () => window.clearTimeout(t);
  }, [bannerMessage]);

  const handleOpenChest = useCallback(() => {
    if (!hud.nearChest) {
      showTimedBanner('Acércate un poco más al cofre para abrirlo.');
      return;
    }
    const ownedWingIds = new Set<string>(inventory.map((it) => it.id));
    if (equippedGear.alas) {
      ownedWingIds.add(equippedGear.alas.id);
    }
    const missingWings = ALL_REENCARNACION_WINGS.filter((wing) => !ownedWingIds.has(wing.id));

    if (chestOpened && missingWings.length === 0) {
      setChestOpened(false);
      gameAudio.playEquip(false);
      showTimedBanner('Cofre cerrado. Puedes volver a abrirlo cuando quieras.');
      return;
    }

    gameAudio.playChestOpen();
    setChestOpened(true);

    if (missingWings.length > 0) {
      const freshCopies = missingWings.map((wing) => ({
        ...wing,
        stats: { ...wing.stats },
        effects: [...(wing.effects ?? [])],
      }));
      setInventory((prev) => [...freshCopies, ...prev]);
      setChestRewardModalOpen(true);
      setBannerMessage(null);
    } else {
      showTimedBanner('Cofre abierto. Ya recogiste Reencarnación 1, 2 y 3 en tu equipo/mochila.');
    }
  }, [chestOpened, equippedGear.alas, hud.nearChest, inventory, showTimedBanner]);

  const handleEquipItem = useCallback((item: GameItem, targetSlot?: EquipmentSlot) => {
    const slot = targetSlot ?? item.slot;
    setEquippedGear((prev) => {
      const next: EquippedGear = { ...prev };
      const returnedToBag: GameItem[] = [];
      const currentlyEquipped = prev[slot];
      if (currentlyEquipped) {
        returnedToBag.push(currentlyEquipped);
      }

      // Two-handed bow and rifle cleanly occupy weapon hands without off-hand clipping
      if (slot === 'arma1' || slot === 'arma2') {
        const otherSlot: EquipmentSlot = slot === 'arma1' ? 'arma2' : 'arma1';
        const otherItem = prev[otherSlot];
        const isTwoHandedStyle = (st?: string) => st === 'archer_bow' || st === 'gunner_rifle';
        if (
          otherItem &&
          (isTwoHandedStyle(item.visualStyle) || isTwoHandedStyle(otherItem.visualStyle))
        ) {
          returnedToBag.push(otherItem);
          next[otherSlot] = null;
        }
      }

      next[slot] = item;

      setInventory((inv) => {
        const withoutNew = inv.filter((i) => i.id !== item.id);
        return returnedToBag.length > 0 ? [...returnedToBag, ...withoutNew] : withoutNew;
      });
      return next;
    });
    gameAudio.playEquip(getReencarnacionTier(item) > 0);
  }, []);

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

  const handleOpenStats = useCallback(() => {
    setIsInventoryOpen(false);
    setIsMerchantOpen(false);
    setIsClassMasterOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setActiveClassVendor(null);
    setChestRewardModalOpen(false);
    setIsStatsOpen(true);
    gameAudio.playEquip(false);
  }, []);

  const handleOpenMerchant = useCallback(() => {
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsClassMasterOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setActiveClassVendor(null);
    setChestRewardModalOpen(false);
    setIsMerchantOpen(true);
    gameAudio.playEquip(false);
  }, []);

  const handleOpenClassMaster = useCallback(() => {
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsMerchantOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setActiveClassVendor(null);
    setChestRewardModalOpen(false);
    setIsClassMasterOpen(true);
    gameAudio.playEquip(false);
  }, []);

  const handleOpenMissionBoard = useCallback(() => {
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsMerchantOpen(false);
    setIsClassMasterOpen(false);
    setIsRescueDialogueOpen(false);
    setActiveClassVendor(null);
    setChestRewardModalOpen(false);
    setIsMissionBoardOpen(true);
    gameAudio.playEquip(false);
  }, []);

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
    setChestRewardModalOpen(false);
    setActiveClassVendor(classId);
    gameAudio.playEquip(false);
  }, []);

  const handleBuyClassShopItem = useCallback(
    (offer: ClassShopOffer, equipImmediately: boolean) => {
      if (gold < offer.price) {
        showTimedBanner('No tienes suficiente oro para comprar este objeto.');
        return;
      }
      setGold((prev) => Math.max(0, prev - offer.price));
      const purchased = createPurchasedItemInstance(offer.item);

      if (equipImmediately) {
        let targetSlot: EquipmentSlot = purchased.slot;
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
        showTimedBanner(`Comprado: ${purchased.name} (guardado en tu Mochila).`);
      }
    },
    [equippedGear.anillo1, equippedGear.anillo2, gold, handleEquipItem, showTimedBanner],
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

  const handleCompleteClassQuest = useCallback(() => {
    if (!activeQuest || activeQuest.progress < activeQuest.target) return;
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

    setEquippedGear(nextGear);
    setInventory(finalInventory);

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
      `¡Ascendiste a ${def.displayName}! Valerius retiró ${def.trialLoanerWeapon.name} y conservas ${def.weaponDrop.name}${gemNote}. Recibiste ${bonusText}.`,
    );
  }, [
    activeQuest,
    completedClasses,
    equippedGear,
    inventory,
    reclaimLoanerWeapons,
    showTimedBanner,
  ]);

  const handleEnemyRally = useCallback(() => {
    showTimedBanner('¡Al 5% de vida retroceden un poco y se lanzan a atacar TODOS JUNTOS!');
  }, [showTimedBanner]);

  const handlePlayerDamaged = useCallback(
    (rawDamage: number, attackerName: string, isGroupAttack: boolean) => {
      const mitigated = Math.max(4, Math.round(rawDamage - totalStats.def * 0.16));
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
          '¡Prueba completada! Habla con el Maestro de Clases (izquierda) para reclamar tu clase y oro.',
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

  const handleCombineGem = useCallback((type: GemType, level: number, mode: CombineMode) => {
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
        gameAudio.playEquip(true);
      }
      return fusedAny ? next : prev;
    });
  }, []);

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
    setInventory([]);
    setChestOpened(false);
    setGold(STARTING_GOLD);
    setGemPouch({ ...STARTER_GEM_POUCH });
    setCharacterClass('sin_clase');
    setCompletedClasses([]);
    setPermanentStats({ ...EMPTY_PERMANENT_STATS });
    setActiveQuest(null);
    setRescueMissionStatus('available');
    setCurrentZone('cemetery');
    setCurrentHp(120);
    setChestRewardModalOpen(false);
    setIsInventoryOpen(false);
    setIsStatsOpen(false);
    setIsMerchantOpen(false);
    setIsClassMasterOpen(false);
    setIsMissionBoardOpen(false);
    setIsRescueDialogueOpen(false);
    setActiveClassVendor(null);
    showTimedBanner('Inventario limpio: solo conservas tu oro para comprar equipo en los NPCs.');
  }, [showTimedBanner]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    setMuted(next);
    gameAudio.setMuted(next);
  }, [muted]);

  const cycleCameraZoom = useCallback(() => {
    setCameraZoom((prev) => (prev === 'medium' ? 'close' : prev === 'close' ? 'far' : 'medium'));
  }, []);

  const hasHaloPortrait = hasWingEffect(equippedGear.alas, 'aureola');
  const hasReptilianEyesPortrait = hasWingEffect(equippedGear.alas, 'ojos_reptil');
  const hasEquippedWeapon = Boolean(equippedGear.arma1 || equippedGear.arma2);
  const npc = hud.targetNpc;
  const npcHpPercent = Math.max(0, Math.min(100, (npc.hp / Math.max(1, npc.maxHp)) * 100));
  const showTargetHud =
    currentZone === 'boss_arena'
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

  return (
    <main
      onPointerDown={() => gameAudio.unlock()}
      className="relative w-full h-[100dvh] overflow-hidden bg-[#0e121c] select-none"
    >
      {/* Full-Viewport 3D World */}
      <GameCanvas
        equippedGear={equippedGear}
        chestOpened={chestOpened}
        activeQuest={activeQuest}
        rescueMissionStatus={rescueMissionStatus}
        hasCompletedClassQuest={hasCompletedClassQuest}
        alreadyOwnsClassWeapon={alreadyOwnsClassWeapon}
        currentZone={currentZone}
        joystickRef={joystickRef}
        jumpTriggerRef={jumpTriggerRef}
        attackTriggerRef={attackTriggerRef}
        cameraZoomMode={cameraZoom}
        onHudUpdate={setHud}
        onChestTap={handleOpenChest}
        onMerchantTap={handleOpenMerchant}
        onClassMasterTap={handleOpenClassMaster}
        onMissionGiverTap={handleOpenMissionBoard}
        onClassVendorTap={handleOpenClassVendor}
        onPortalInteract={handlePortalInteract}
        onBossPortalInteract={handleBossPortalInteract}
        onQuestEnemyDefeated={handleQuestEnemyDefeated}
        onEnemyRally={handleEnemyRally}
        onRescueAllyProtected={handleRescueAllyProtected}
        onRescueAllDefeated={handleRescueAllDefeated}
        onRescueAllyTap={handleRescueAllyTap}
        onBossPhase2={handleBossPhase2}
        onBossDefeated={handleBossDefeated}
        onPlayerDamaged={handlePlayerDamaged}
        onWeaponLootDropped={handleWeaponLootDropped}
        onWeaponLootCollected={handleWeaponLootCollected}
        onGoldEarned={handleGoldEarned}
        bossResetTrigger={bossResetTrigger}
        maxHp={totalStats.hp}
        maxSp={totalStats.sp}
        playerAtk={totalStats.atk}
        moveSpeed={effectiveMoveSpeed}
        critChance={critChancePercent / 100}
      />

      {/* TOP HUD BAR: Responsive Non-Overlapping Left Character Frame + Right Utility Controls */}
      <div className="pointer-events-none fixed top-2.5 inset-x-2.5 sm:top-3 sm:inset-x-3 z-20 flex items-start justify-between gap-2">
        {/* Left Column: Portrait, Name, HP Bar & Compact Currency */}
        <div className="flex flex-col items-start gap-1.5 min-w-0 flex-1 max-w-[196px] sm:max-w-[240px]">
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
            {/* Female Character Portrait Frame (live reptilian eyes preview!) */}
            <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-lg bg-[#1c2336] border border-amber-300/45 shrink-0 flex items-center justify-center overflow-hidden">
              <svg viewBox="0 0 48 48" className="w-8 h-8 sm:w-10 sm:h-10" aria-hidden="true">
              {/* Flowing straight back hair or black hood silhouette */}
              {equippedGear.casco?.visualStyle === 'black_skull_hood' ? (
                <path
                  d="M24 3C16 7.5 10 14 9 24L4 46H44L39 24C38 14 32 7.5 24 3Z"
                  fill="#14161F"
                  stroke="#475569"
                  strokeWidth="1.2"
                />
              ) : (
                <path
                  d="M8 19L7 46H41L40 19C40 10 33 6 24 6C15 6 8 10 8 19Z"
                  fill={equippedGear.casco?.visualStyle === 'purple_speed_cap' ? '#7E22CE' : '#4A1028'}
                />
              )}
              {/* Soft feminine face */}
              <ellipse cx="24" cy="27" rx="11" ry="12.2" fill="#F8D2B8" />
              {/* Rosy cheek blush */}
              <ellipse cx="16.5" cy="30.5" rx="2.3" ry="1.2" fill="#F472B6" opacity="0.42" />
              <ellipse cx="31.5" cy="30.5" rx="2.3" ry="1.2" fill="#F472B6" opacity="0.42" />
              {/* Headgear / Sleek Straight Curtain Bangs */}
              {equippedGear.casco?.visualStyle === 'black_skull_hood' ? (
                <>
                  {/* Hood brow shadow overhang */}
                  <path
                    d="M11 23C12 13.5 17.5 9.5 24 9.5C30.5 9.5 36 13.5 37 23C33 17.5 29 15.5 24 15.5C19 15.5 15 17.5 11 23Z"
                    fill="#0A0B10"
                  />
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
                  {/* Sleek smooth straight hair crown & side-parted curtain strands */}
                  <path
                    d="M10 21C10 11.5 16.5 7 24 7C31.5 7 38 11.5 38 21C34 17 29.5 14.5 24 14C18.5 14.5 14 17 10 21Z"
                    fill="#691738"
                  />
                  <path
                    d="M11 19L10.5 43H14.5L15 21ZM37 19L37.5 43H33.5L33 21Z"
                    fill="#59122F"
                  />
                </>
              )}
              {/* Eyes: Normal crimson-violet feminine eyes OR Luminous golden-emerald vertical-slit reptilian eyes (Reencarnación 3) */}
              {hasReptilianEyesPortrait ? (
                <>
                  <ellipse cx="19" cy="26.5" rx="3" ry="2.2" fill="#D9F99D" stroke="#1E1B24" strokeWidth="0.9" />
                  <ellipse cx="29" cy="26.5" rx="3" ry="2.2" fill="#D9F99D" stroke="#1E1B24" strokeWidth="0.9" />
                  <ellipse cx="19" cy="26.5" rx="2" ry="1.7" fill="#F59E0B" />
                  <ellipse cx="29" cy="26.5" rx="2" ry="1.7" fill="#F59E0B" />
                  <ellipse cx="19" cy="26.5" rx="0.55" ry="1.95" fill="#09090B" />
                  <ellipse cx="29" cy="26.5" rx="0.55" ry="1.95" fill="#09090B" />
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
              {/* Soft rose lips */}
              <path d="M21.5 33.8Q24 35.6 26.5 33.8" stroke="#D9536F" strokeWidth="1.5" fill="none" strokeLinecap="round" />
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

          {/* Name & HP Bar Only */}
          <div className="min-w-0 flex-1 space-y-1 sm:space-y-1.5 pr-0.5">
            <div className="font-display text-xs sm:text-sm font-bold text-amber-100 truncate leading-tight">
              {hud.name}
            </div>
            <div className="w-full h-2 sm:h-2.5 bg-slate-900 rounded-full overflow-hidden border border-slate-700/80">
              <div
                className={`h-full transition-[width] duration-150 ${
                  playerHpPercent <= 28
                    ? 'bg-rose-500'
                    : playerHpPercent <= 55
                      ? 'bg-amber-400'
                      : 'bg-emerald-500'
                }`}
                style={{ width: `${playerHpPercent}%` }}
              />
            </div>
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
          ) : (
            <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg bg-fuchsia-950/90 border border-fuchsia-400/50 text-[10px] sm:text-[11px] font-bold text-fuchsia-200">
              Cripta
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

          <button
            type="button"
            onClick={handleResetDemo}
            title="Reiniciar cofre e inventario"
            aria-label="Reiniciar cofre e inventario"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#0e131f]/90 hover:bg-[#172033] border border-slate-700/80 text-slate-200 flex items-center justify-center shadow-lg"
          >
            <RotateCcw className="w-4 h-4 text-slate-300" />
          </button>
        </div>
      </div>

      {/* TOP-CENTER: Training NPC / Trial / Raid Boss Target Bar & Live Hit Damage */}
      {showTargetHud && (
        <div
          className={`pointer-events-none fixed top-[92px] sm:top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 ${
            currentZone === 'boss_arena'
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
                : 'bg-[#0e131f]/92 border-rose-400/45'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px] mb-1">
              <span className="font-display font-bold text-rose-100 flex items-center gap-1.5 truncate">
                {currentZone === 'boss_arena' ? (
                  <Skull className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                )}
                {npc.isRespawning ? 'Regenerando...' : npc.name}
              </span>
              <span className="font-mono-num text-rose-200 shrink-0 tabular-nums">
                {npc.hp.toLocaleString('es-ES')}/{npc.maxHp.toLocaleString('es-ES')}
              </span>
            </div>
            <div className="h-2 sm:h-2.5 bg-slate-950 rounded-sm overflow-hidden border border-slate-700/80">
              <div
                className={`h-full transition-[width] duration-150 ${
                  currentZone === 'boss_arena'
                    ? hud.bossPhase === 2
                      ? 'bg-gradient-to-r from-red-600 via-orange-500 to-yellow-300'
                      : 'bg-gradient-to-r from-red-700 via-rose-500 to-amber-400'
                    : 'bg-gradient-to-r from-rose-600 to-amber-400'
                }`}
                style={{ width: `${npcHpPercent}%` }}
              />
            </div>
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

      {/* Subtle Guidance / Combat Alert Toast */}
      {bannerMessage && (
        <div
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-20 px-3 w-full max-w-md flex justify-center transition-[top] duration-150 ${
            showTargetHud ? 'top-[158px] sm:top-20' : 'top-[96px] sm:top-16'
          }`}
        >
          <div className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#0e131f]/92 border border-amber-400/45 text-[11px] sm:text-xs text-amber-100 text-center shadow-lg">
            {bannerMessage}
          </div>
        </div>
      )}

      {/* BOTTOM THUMB ZONE: Virtual Joystick (Left) + Combat & Utility Actions (Right) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 p-3 sm:p-5 flex items-end justify-between gap-2">
        <div className="pointer-events-auto flex flex-col items-start gap-1.5">
          <VirtualJoystick joystickRef={joystickRef} />
          <span className="hidden md:block text-[11px] text-slate-200/85 bg-[#0e131f]/80 px-2 py-0.5 rounded">
            WASD mover · J Arma · K Patada · Espacio Saltar
          </span>
        </div>

        <div className="pointer-events-auto flex flex-col items-end gap-2">
          {/* Contextual Boss Portal button (West Terrace in Cemetery OR Return Portal in Boss Arena) */}
          {hud.nearBossPortal && (currentZone === 'cemetery' || currentZone === 'boss_arena') && (
            <button
              type="button"
              onClick={handleBossPortalInteract}
              className={`min-h-[42px] sm:min-h-[48px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-transform whitespace-nowrap border ${
                currentZone === 'boss_arena'
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100 shadow-[0_0_24px_rgba(52,211,153,0.6)]'
                  : 'bg-red-600 hover:bg-red-500 text-white border-amber-200 shadow-[0_0_24px_rgba(239,68,68,0.7)]'
              }`}
            >
              {currentZone === 'boss_arena' ? (
                <DoorOpen className="w-4 h-4 sm:w-5 sm:h-5" />
              ) : (
                <Skull className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
              <span>
                {currentZone === 'boss_arena' ? 'Volver al Cementerio' : 'Portal del Boss (Nv. 45)'}
              </span>
            </button>
          )}

          {/* Contextual Respawn Boss button after defeating the Boss */}
          {currentZone === 'boss_arena' && hud.bossDefeated && (
            <button
              type="button"
              onClick={handleRespawnBoss}
              className="min-h-[42px] sm:min-h-[48px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-transform whitespace-nowrap bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.65)]"
            >
              <Skull className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Invocar Boss de nuevo</span>
            </button>
          )}

          {/* Contextual Dimensional Portal button (Trial OR Rescue Mission portal) */}
          {hud.nearPortal &&
            (currentZone === 'trial_arena' ||
              currentZone === 'rescue_arena' ||
              Boolean(activeQuest) ||
              rescueMissionStatus === 'accepted') && (
              <button
                type="button"
                onClick={handlePortalInteract}
                className={`min-h-[42px] sm:min-h-[48px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-transform whitespace-nowrap border ${
                  currentZone === 'trial_arena' || currentZone === 'rescue_arena'
                    ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100 shadow-[0_0_24px_rgba(52,211,153,0.6)]'
                    : rescueMissionStatus === 'accepted'
                      ? 'bg-sky-500 hover:bg-sky-400 text-slate-950 border-sky-200 shadow-[0_0_24px_rgba(56,189,248,0.65)]'
                      : 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white border-fuchsia-200 shadow-[0_0_24px_rgba(217,70,239,0.65)]'
                }`}
              >
                <DoorOpen className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>
                  {currentZone === 'trial_arena' || currentZone === 'rescue_arena'
                    ? 'Volver al Cementerio'
                    : rescueMissionStatus === 'accepted'
                      ? 'Portal de Misión (Rescate)'
                      : 'Entrar al Portal'}
                </span>
              </button>
            )}

          {/* Contextual "Hablar con Aldric" button after defeating all monsters in Rescue Arena */}
          {currentZone === 'rescue_arena' && hud.rescue?.canTalkToAlly && (
            <button
              type="button"
              onClick={() => setIsRescueDialogueOpen(true)}
              className="min-h-[42px] sm:min-h-[48px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-transform whitespace-nowrap bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.65)]"
            >
              <Shield className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Hablar con Aldric</span>
            </button>
          )}

          {/* Contextual Mission Giver NPC button (Comandante Rowan near North Altar) */}
          {hud.nearMissionGiver && currentZone === 'cemetery' && (
            <button
              type="button"
              onClick={handleOpenMissionBoard}
              className="min-h-[42px] sm:min-h-[48px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-transform whitespace-nowrap bg-sky-400 hover:bg-sky-300 text-slate-950 border border-sky-100 shadow-[0_0_24px_rgba(56,189,248,0.6)]"
            >
              <Compass className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Misiones (Rowan)</span>
            </button>
          )}

          {/* Contextual "Maestro de Clases" button when Elid is near Class Master NPC */}
          {hud.nearClassMaster && currentZone === 'cemetery' && (
            <button
              type="button"
              onClick={handleOpenClassMaster}
              className={`min-h-[42px] sm:min-h-[48px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-transform whitespace-nowrap border ${
                isQuestReadyToTurnIn
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-emerald-100 shadow-[0_0_24px_rgba(52,211,153,0.65)]'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-100 shadow-[0_0_24px_rgba(251,191,36,0.55)]'
              }`}
            >
              <Crown className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{isQuestReadyToTurnIn ? 'Entregar Misión' : 'Maestro de Clases'}</span>
            </button>
          )}

          {/* Contextual Class Vendor Shop button when Elid is near any of the 5 Class Vendor NPCs */}
          {hud.nearClassVendor && currentZone === 'cemetery' && (() => {
            const vendorCatalog = CLASS_VENDOR_CATALOGS[hud.nearClassVendor];
            return (
              <button
                type="button"
                onClick={() => handleOpenClassVendor(hud.nearClassVendor!)}
                className={`min-h-[42px] sm:min-h-[48px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-transform whitespace-nowrap border shadow-xl ${vendorCatalog.buttonClass}`}
              >
                <Store className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>Tienda {vendorCatalog.className}</span>
              </button>
            );
          })()}

          {/* Contextual "Comerciante de Gemas" button when Elid is near Merchant NPC */}
          {hud.nearMerchant && currentZone === 'cemetery' && (
            <button
              type="button"
              onClick={handleOpenMerchant}
              className="min-h-[42px] sm:min-h-[48px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-transform whitespace-nowrap bg-cyan-400 hover:bg-cyan-300 text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.55)] border border-cyan-100"
            >
              <Store className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>Comerciante</span>
            </button>
          )}

          {/* Contextual "Abrir Cofre" / "Cerrar Cofre" button when Elid is near chest */}
          {hud.nearChest && currentZone === 'cemetery' && (
            <button
              type="button"
              onClick={handleOpenChest}
              className={`min-h-[42px] sm:min-h-[48px] px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl active:scale-95 font-bold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-transform whitespace-nowrap ${
                chestOpened
                  ? 'bg-slate-800/95 hover:bg-slate-700 text-amber-200 border border-amber-400/50 shadow-lg'
                  : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-[0_0_24px_rgba(251,191,36,0.55)] border border-amber-100'
              }`}
            >
              <PackageOpen className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{chestOpened ? 'Cerrar Cofre' : 'Abrir Cofre'}</span>
            </button>
          )}

          {/* Combat Row: High Kick + Hand Weapon Slash */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                attackTriggerRef.current = 'kick';
              }}
              aria-label="Ataque de patada alta"
              className="min-w-[58px] min-h-[48px] sm:min-w-[68px] sm:min-h-[56px] px-2.5 sm:px-3 rounded-xl sm:rounded-2xl bg-[#2a1228]/95 hover:bg-[#3d1a3a] active:scale-95 border-2 border-pink-400/65 text-pink-100 flex flex-col items-center justify-center shadow-xl transition-transform"
            >
              <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-pink-300" />
              <span className="text-[10px] sm:text-[11px] font-bold leading-tight">Patada</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                attackTriggerRef.current = 'weapon';
              }}
              aria-label="Atacar con armas de mano"
              className={`min-w-[62px] min-h-[48px] sm:min-w-[74px] sm:min-h-[56px] px-2.5 sm:px-3 rounded-xl sm:rounded-2xl active:scale-95 border-2 flex flex-col items-center justify-center shadow-xl transition-transform ${
                hasEquippedWeapon
                  ? 'bg-[#102438]/95 hover:bg-[#173652] border-cyan-300/75 text-cyan-100'
                  : 'bg-[#182032]/95 hover:bg-[#222d44] border-slate-500/65 text-slate-200'
              }`}
            >
              <Swords className={`w-4 h-4 sm:w-5 sm:h-5 ${hasEquippedWeapon ? 'text-cyan-300' : 'text-amber-300'}`} />
              <span className="text-[10px] sm:text-[11px] font-bold leading-tight">
                {hasEquippedWeapon ? 'Arma' : 'Golpe'}
              </span>
            </button>
          </div>

          {/* Utility Row: Equipment + Jump */}
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => {
                setIsStatsOpen(false);
                setActiveClassVendor(null);
                setIsInventoryOpen(true);
              }}
              className="min-h-[44px] sm:min-h-[52px] px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-[#101726]/95 hover:bg-[#192338] active:scale-95 border border-amber-400/45 text-amber-100 font-semibold text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 shadow-xl transition-transform whitespace-nowrap"
            >
              <Backpack className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
              <span>Equipo</span>
              <span className="font-mono-num text-[11px] sm:text-xs text-amber-300">
                ({inventory.length + Object.values(gemPouch).filter((q) => (q ?? 0) > 0).length})
              </span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                jumpTriggerRef.current = true;
              }}
              aria-label="Saltar"
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[#101726]/95 hover:bg-[#192338] active:scale-95 border-2 border-amber-300/55 text-amber-100 flex flex-col items-center justify-center shadow-xl transition-transform"
            >
              <ArrowUp className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
              <span className="text-[9px] sm:text-[10px] font-semibold">Saltar</span>
            </button>
          </div>
        </div>
      </div>

      {/* CHEST LOOT REWARD MODAL: ALL 3 REENCARNACIÓN WINGS */}
      {chestRewardModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4"
          onClick={() => setChestRewardModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Alas de Reencarnación encontradas en el cofre"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90dvh] rounded-2xl bg-[#0e131f] border border-amber-400/60 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3.5 bg-[#151c2d] border-b border-amber-400/25 shrink-0">
              <div className="text-[11px] font-semibold text-amber-300">
                Tesoro del Cofre · Colección de Reencarnación
              </div>
              <h3 className="font-display text-base sm:text-lg font-bold text-amber-100">
                Reencarnación 1, 2 y 3 guardadas en tu Mochila
              </h3>
            </div>

            <div className="flex-1 overflow-y-auto rpg-scroll p-3.5 sm:p-4 space-y-2.5">
              {ALL_REENCARNACION_WINGS.map((wing) => {
                const tier = getReencarnacionTier(wing);
                const rarityStyle = RARITY_META[wing.rarity];
                const isEquipped = equippedGear.alas?.id === wing.id;
                const tierTraits =
                  tier === 1
                    ? '1 ala por lado · Solo levitación (sin aureola ni pentagrama)'
                    : tier === 2
                      ? '2 alas por lado · Levitación + Aureola blanca/carmesí (sin pentagrama)'
                      : '3 alas por lado · Levitación + Aureola blanca/carmesí + Pentagrama + Ojos de reptil';

                return (
                  <div
                    key={wing.id}
                    className={`rounded-xl p-3 border ${rarityStyle.borderClass} ${rarityStyle.bgClass} space-y-2`}
                  >
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-12 h-12 rounded-xl border ${rarityStyle.borderClass} bg-[#0d111b]/80 flex items-center justify-center shrink-0`}
                        >
                          <ItemIcon visualStyle={wing.visualStyle} slot="alas" className="w-10 h-10" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-display text-sm font-bold text-amber-50">
                              {wing.name}
                            </span>
                            <span className={`text-[10px] font-bold ${rarityStyle.textClass}`}>
                              · {rarityStyle.label}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-200/90 leading-snug">
                            {tierTraits}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={isEquipped}
                        onClick={() => {
                          const targetWing =
                            inventory.find((i) => i.id === wing.id) ?? {
                              ...wing,
                              stats: { ...wing.stats },
                              effects: [...(wing.effects ?? [])],
                            };
                          handleEquipItem(targetWing, 'alas');
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-colors ${
                          isEquipped
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50 cursor-default'
                            : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                        }`}
                      >
                        {isEquipped ? 'Equipada' : 'Equipar'}
                      </button>
                    </div>

                    <div className="rounded-lg bg-black/30 border border-white/10 px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] font-mono-num tabular-nums font-bold text-amber-200">
                      <span>+{wing.stats.hp} HP</span>
                      <span>+{wing.stats.sp} SP</span>
                      <span>+{wing.stats.atk} ATQ</span>
                      <span>+{wing.stats.def} DEF</span>
                      <span>+{wing.stats.vel} VEL</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5 p-3.5 bg-[#121726] border-t border-slate-800 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setChestRewardModalOpen(false);
                  setIsInventoryOpen(true);
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold border border-slate-700"
              >
                Abrir Mochila
              </button>
              <button
                type="button"
                onClick={() => setChestRewardModalOpen(false)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EQUIPMENT & INVENTORY MODAL */}
      <EquipmentInventoryModal
        isOpen={isInventoryOpen}
        gold={gold}
        gemPouch={gemPouch}
        equippedGear={equippedGear}
        inventory={inventory}
        characterClass={characterClass}
        completedClasses={completedClasses}
        permanentStats={permanentStats}
        totalStats={totalStats}
        onClose={() => setIsInventoryOpen(false)}
        onEquipItem={handleEquipItem}
        onUnequipSlot={handleUnequipSlot}
        onUnequipAll={handleUnequipAll}
        onOpenMerchantForge={() => {
          setIsInventoryOpen(false);
          setIsMerchantOpen(true);
        }}
      />

      {/* GEM MERCHANT MODAL (VENTAS + FORJA: COMBINAR & ENGARZAR) */}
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

      {/* CHARACTER DETAILED STATS MODAL */}
      <CharacterStatsModal
        isOpen={isStatsOpen}
        gold={gold}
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
      />

      {/* CLASS MASTER NPC MODAL (CLASES, MISIONES, VERIFICACIÓN Y RECOMPENSAS) */}
      <ClassMasterModal
        isOpen={isClassMasterOpen}
        gold={gold}
        characterClass={characterClass}
        completedClasses={completedClasses}
        permanentStats={permanentStats}
        activeQuest={activeQuest}
        onClose={() => setIsClassMasterOpen(false)}
        onAcceptQuest={handleAcceptClassQuest}
        onCompleteQuest={handleCompleteClassQuest}
        onAbandonQuest={handleAbandonClassQuest}
      />

      {/* CLASS VENDOR SHOP MODAL (ARMADURAS/JOYAS + ARMAS POR CLASE) */}
      <ClassVendorModal
        classId={activeClassVendor}
        gold={gold}
        onClose={() => setActiveClassVendor(null)}
        onBuyItem={handleBuyClassShopItem}
      />

      {/* MISSION GIVER NPC MODAL (COMANDANTE ROWAN) */}
      <MissionBoardModal
        isOpen={isMissionBoardOpen}
        missionStatus={rescueMissionStatus}
        onAcceptMission={handleAcceptRescueMission}
        onClose={() => setIsMissionBoardOpen(false)}
      />

      {/* RESCUE MISSION GRATITUDE DIALOGUE & SURPRISE MYTHIC RELIC REWARD */}
      <RescueDialogueModal
        isOpen={isRescueDialogueOpen}
        rewardAlreadyOwned={alreadyOwnsSentinelHeart}
        onClaimAndEquip={() => handleClaimRescueReward(true)}
        onClaimToBag={() => handleClaimRescueReward(false)}
        onClose={handleCloseRescueDialogue}
      />
    </main>
  );
}
