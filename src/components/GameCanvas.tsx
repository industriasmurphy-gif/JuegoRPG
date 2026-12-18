import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getReencarnacionTier } from '../data/items';
import {
  getMonsterExpReward,
  getMonsterGoldReward,
  MonsterRank,
} from '../data/leveling';
import { gameAudio } from '../game/audio';
import type { createBossArena } from '../game/bossArena';
import { createJotanaCharacter } from '../game/character';
import { createClassMasterNpc } from '../game/classMasterNpc';
import { createClassVendorNpc } from '../game/classVendorNpc';
import { createMerchantNpc } from '../game/merchantNpc';
import { createMissionGiverNpc } from '../game/missionGiverNpc';
import { PlayerPhysicsState, stepPlayerPhysics } from '../game/physics';
import {
  createDimensionalPortal,
  createSecretAltarAndPortal,
  createTrialRealm,
} from '../game/portalAndTrialRealm';
import type { PhotoStudioArenaController, StudioSubZone } from '../game/photoStudioArena';
import type { createReincarnationArena } from '../game/reincarnationArena';
import { createReincarnationNpc } from '../game/reincarnationNpc';
import type { createRescueArena } from '../game/rescueArena';
import type { SecretVaultArenaController } from '../game/secretVaultArena';
import { createTechVendorNpc } from '../game/techVendorNpc';
import { createTrainingNpc } from '../game/trainingNpc';
import { buildSanctuaryWorld } from '../game/world';
import {
  ActiveSkillCast,
  AttackType,
  ClassQuestState,
  EquippedGear,
  GameItem,
  PlayableClassId,
  PlayerHudSnapshot,
  ReincarnationTier,
  RescueMissionStatus,
  SecretVaultNpcId,
  WorldZone,
} from '../types/game';

interface GameCanvasProps {
  equippedGear: EquippedGear;
  activeQuest: ClassQuestState | null;
  rescueMissionStatus: RescueMissionStatus;
  hasCompletedClassQuest: boolean;
  alreadyOwnsClassWeapon: boolean;
  currentZone: WorldZone;
  secretPortalUnlocked: boolean;
  activeReincarnationTier: ReincarnationTier | null;
  completedReincarnations: ReincarnationTier[];
  critBuffActive: boolean;
  demoTitleActive?: boolean;
  initialPosition?: { x: number; z: number } | null;
  joystickRef: { current: { x: number; y: number } };
  jumpTriggerRef: { current: boolean };
  attackTriggerRef: { current: AttackType | null };
  shieldGuardTriggerRef: { current: boolean };
  skillTriggerRef: { current: ActiveSkillCast | null };
  cameraZoomMode: 'close' | 'medium' | 'far';
  onHudUpdate: (snapshot: PlayerHudSnapshot) => void;
  onMerchantTap: () => void;
  onClassMasterTap: () => void;
  onMissionGiverTap: () => void;
  onTechVendorTap: () => void;
  onReincarnationNpcTap: (tier: ReincarnationTier) => void;
  onReincarnationCompleted: (tier: ReincarnationTier) => void;
  onClassVendorTap: (classId: PlayableClassId) => void;
  armorStandGear: EquippedGear;
  armorStandYaw: number;
  armorStandAutoSpin: boolean;
  studioCameraTarget?: 'player' | 'stand';
  studioSubZone?: StudioSubZone;
  onStudioSubZoneChange?: (next: StudioSubZone) => void;
  captureStudioPhotoRef?: { current: ((label?: string) => boolean) | null };
  studioVideoRecorderRef?: { current: StudioVideoRecorderHandle | null };
  onStudioVideoSaved?: (info: {
    filename: string;
    durationSec: number;
    format: 'mp4' | 'webm';
  }) => void;
  onPortalInteract: () => void;
  onBossPortalInteract: () => void;
  onSecretAltarInteract: () => void;
  onSecretPortalInteract: () => void;
  onPhotoPortalInteract: () => void;
  onArmorStandInteract: () => void;
  onVaultNpcTap: (npcId: SecretVaultNpcId) => void;
  onQuestEnemyDefeated: () => void;
  onEnemyRally: () => void;
  onBossPhase2: () => void;
  onBossDefeated: (dps: number) => void;
  onRescueAllyProtected: () => void;
  onRescueAllDefeated: () => void;
  onRescueAllyTap: () => void;
  onPlayerDamaged: (rawDamage: number, attackerName: string, isGroupAttack: boolean) => void;
  onShieldBlocked?: (blockedAmount: number, remainingDamage: number, attackerName: string) => void;
  onWeaponLootDropped: (item: GameItem) => void;
  onWeaponLootCollected: (item: GameItem) => void;
  onGoldEarned?: (amount: number) => void;
  onExpEarned?: (amount: number, sourceLabel?: string) => void;
  bossResetTrigger: number;
  playerLevel: number;
  maxHp: number;
  maxSp: number;
  playerAtk: number;
  playerDef: number;
  moveSpeed: number;
  critChance: number;
}

export interface StudioVideoRecorderHandle {
  start: (label?: string) => boolean;
  stop: (discard?: boolean) => boolean;
  isSupported: () => boolean;
}

type TrialRealmController = ReturnType<typeof createTrialRealm>;
type BossArenaController = ReturnType<typeof createBossArena>;
type RescueArenaController = ReturnType<typeof createRescueArena>;
type ReincarnationArenaController = ReturnType<typeof createReincarnationArena>;

function retryArenaImport<T>(loader: () => Promise<T>, attempts = 3): Promise<T> {
  return loader().catch((err) => {
    if (attempts <= 1) throw err;
    const delayMs = (4 - attempts) * 500;
    return new Promise<T>((resolve, reject) => {
      window.setTimeout(() => {
        retryArenaImport(loader, attempts - 1).then(resolve, reject);
      }, delayMs);
    });
  });
}

const _camTarget = new THREE.Vector3();
const _smoothCamTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();

export function GameCanvas({
  equippedGear,
  activeQuest,
  rescueMissionStatus,
  hasCompletedClassQuest,
  alreadyOwnsClassWeapon,
  currentZone,
  secretPortalUnlocked,
  activeReincarnationTier,
  completedReincarnations,
  critBuffActive,
  demoTitleActive = false,
  initialPosition = null,
  joystickRef,
  jumpTriggerRef,
  attackTriggerRef,
  shieldGuardTriggerRef,
  skillTriggerRef,
  cameraZoomMode,
  onHudUpdate,
  onMerchantTap,
  onClassMasterTap,
  onMissionGiverTap,
  onTechVendorTap,
  onReincarnationNpcTap,
  onReincarnationCompleted,
  onClassVendorTap,
  armorStandGear,
  armorStandYaw,
  armorStandAutoSpin,
  studioCameraTarget = 'player',
  studioSubZone = 'stand_zone',
  onStudioSubZoneChange,
  captureStudioPhotoRef,
  studioVideoRecorderRef,
  onStudioVideoSaved,
  onPortalInteract,
  onBossPortalInteract,
  onSecretAltarInteract,
  onSecretPortalInteract,
  onPhotoPortalInteract,
  onArmorStandInteract,
  onVaultNpcTap,
  onQuestEnemyDefeated,
  onEnemyRally,
  onBossPhase2,
  onBossDefeated,
  onRescueAllyProtected,
  onRescueAllDefeated,
  onRescueAllyTap,
  onPlayerDamaged,
  onShieldBlocked,
  onWeaponLootDropped,
  onWeaponLootCollected,
  onGoldEarned,
  onExpEarned,
  bossResetTrigger,
  playerLevel,
  maxHp,
  maxSp,
  playerAtk,
  playerDef,
  moveSpeed,
  critChance,
}: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const [webglRecovering, setWebglRecovering] = useState(false);
  const [rendererResetKey, setRendererResetKey] = useState(0);

  const gearRef = useRef(equippedGear);
  const activeQuestRef = useRef(activeQuest);
  const rescueMissionStatusRef = useRef(rescueMissionStatus);
  const hasCompletedClassQuestRef = useRef(hasCompletedClassQuest);
  const alreadyOwnsClassWeaponRef = useRef(alreadyOwnsClassWeapon);
  const currentZoneRef = useRef(currentZone);
  const secretPortalUnlockedRef = useRef(secretPortalUnlocked);
  const activeReincarnationTierRef = useRef(activeReincarnationTier);
  const completedReincarnationsRef = useRef(completedReincarnations);
  const critBuffActiveRef = useRef(critBuffActive);
  const demoTitleActiveRef = useRef(demoTitleActive);
  const initialPositionRef = useRef(initialPosition);
  const zoomModeRef = useRef(cameraZoomMode);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onMerchantTapRef = useRef(onMerchantTap);
  const onClassMasterTapRef = useRef(onClassMasterTap);
  const onMissionGiverTapRef = useRef(onMissionGiverTap);
  const onTechVendorTapRef = useRef(onTechVendorTap);
  const onReincarnationNpcTapRef = useRef(onReincarnationNpcTap);
  const onReincarnationCompletedRef = useRef(onReincarnationCompleted);
  const onClassVendorTapRef = useRef(onClassVendorTap);
  const armorStandGearRef = useRef(armorStandGear);
  const armorStandYawRef = useRef(armorStandYaw);
  const armorStandAutoSpinRef = useRef(armorStandAutoSpin);
  const studioCameraTargetRef = useRef<'player' | 'stand'>(studioCameraTarget);
  const studioSubZoneRef = useRef<StudioSubZone>(studioSubZone);
  const onStudioSubZoneChangeRef = useRef(onStudioSubZoneChange);
  const onStudioVideoSavedRef = useRef(onStudioVideoSaved);
  const onPortalInteractRef = useRef(onPortalInteract);
  const onBossPortalInteractRef = useRef(onBossPortalInteract);
  const onSecretAltarInteractRef = useRef(onSecretAltarInteract);
  const onSecretPortalInteractRef = useRef(onSecretPortalInteract);
  const onPhotoPortalInteractRef = useRef(onPhotoPortalInteract);
  const onArmorStandInteractRef = useRef(onArmorStandInteract);
  const onVaultNpcTapRef = useRef(onVaultNpcTap);
  const onQuestEnemyDefeatedRef = useRef(onQuestEnemyDefeated);
  const onEnemyRallyRef = useRef(onEnemyRally);
  const onBossPhase2Ref = useRef(onBossPhase2);
  const onBossDefeatedRef = useRef(onBossDefeated);
  const onRescueAllyProtectedRef = useRef(onRescueAllyProtected);
  const onRescueAllDefeatedRef = useRef(onRescueAllDefeated);
  const onRescueAllyTapRef = useRef(onRescueAllyTap);
  const onPlayerDamagedRef = useRef(onPlayerDamaged);
  const onShieldBlockedRef = useRef(onShieldBlocked);
  const onWeaponLootDroppedRef = useRef(onWeaponLootDropped);
  const onWeaponLootCollectedRef = useRef(onWeaponLootCollected);
  const onGoldEarnedRef = useRef(onGoldEarned);
  const onExpEarnedRef = useRef(onExpEarned);
  const playerLevelRef = useRef(playerLevel);
  const maxHpRef = useRef(maxHp);
  const maxSpRef = useRef(maxSp);
  const playerAtkRef = useRef(playerAtk);
  const playerDefRef = useRef(playerDef);
  const moveSpeedRef = useRef(moveSpeed);
  const critChanceRef = useRef(critChance);

  gearRef.current = equippedGear;
  activeQuestRef.current = activeQuest;
  rescueMissionStatusRef.current = rescueMissionStatus;
  hasCompletedClassQuestRef.current = hasCompletedClassQuest;
  alreadyOwnsClassWeaponRef.current = alreadyOwnsClassWeapon;
  currentZoneRef.current = currentZone;
  secretPortalUnlockedRef.current = secretPortalUnlocked;
  activeReincarnationTierRef.current = activeReincarnationTier;
  completedReincarnationsRef.current = completedReincarnations;
  critBuffActiveRef.current = critBuffActive;
  demoTitleActiveRef.current = demoTitleActive;
  zoomModeRef.current = cameraZoomMode;
  onHudUpdateRef.current = onHudUpdate;
  onMerchantTapRef.current = onMerchantTap;
  onClassMasterTapRef.current = onClassMasterTap;
  onMissionGiverTapRef.current = onMissionGiverTap;
  onTechVendorTapRef.current = onTechVendorTap;
  onReincarnationNpcTapRef.current = onReincarnationNpcTap;
  onReincarnationCompletedRef.current = onReincarnationCompleted;
  onClassVendorTapRef.current = onClassVendorTap;
  armorStandGearRef.current = armorStandGear;
  armorStandYawRef.current = armorStandYaw;
  armorStandAutoSpinRef.current = armorStandAutoSpin;
  studioCameraTargetRef.current = studioCameraTarget;
  studioSubZoneRef.current = studioSubZone;
  onStudioSubZoneChangeRef.current = onStudioSubZoneChange;
  onStudioVideoSavedRef.current = onStudioVideoSaved;
  onPortalInteractRef.current = onPortalInteract;
  onBossPortalInteractRef.current = onBossPortalInteract;
  onSecretAltarInteractRef.current = onSecretAltarInteract;
  onSecretPortalInteractRef.current = onSecretPortalInteract;
  onPhotoPortalInteractRef.current = onPhotoPortalInteract;
  onArmorStandInteractRef.current = onArmorStandInteract;
  onVaultNpcTapRef.current = onVaultNpcTap;
  onQuestEnemyDefeatedRef.current = onQuestEnemyDefeated;
  onEnemyRallyRef.current = onEnemyRally;
  onBossPhase2Ref.current = onBossPhase2;
  onBossDefeatedRef.current = onBossDefeated;
  onRescueAllyProtectedRef.current = onRescueAllyProtected;
  onRescueAllDefeatedRef.current = onRescueAllDefeated;
  onRescueAllyTapRef.current = onRescueAllyTap;
  onPlayerDamagedRef.current = onPlayerDamaged;
  onShieldBlockedRef.current = onShieldBlocked;
  onWeaponLootDroppedRef.current = onWeaponLootDropped;
  onWeaponLootCollectedRef.current = onWeaponLootCollected;
  onGoldEarnedRef.current = onGoldEarned;
  onExpEarnedRef.current = onExpEarned;
  playerLevelRef.current = playerLevel;
  maxHpRef.current = maxHp;
  maxSpRef.current = maxSp;
  playerAtkRef.current = playerAtk;
  playerDefRef.current = playerDef;
  moveSpeedRef.current = moveSpeed;
  critChanceRef.current = critChance;

  const characterApplyEquipRef = useRef<((gear: EquippedGear) => void) | null>(null);
  const syncPortalAndZoneRef = useRef<
    ((zone: WorldZone, quest: ClassQuestState | null, rescueStatus: RescueMissionStatus) => void) | null
  >(null);
  const syncSecretPortalRef = useRef<((unlocked: boolean) => void) | null>(null);
  const syncArmorStandGearRef = useRef<((gear: EquippedGear) => void) | null>(null);
  const syncArmorStandRotRef = useRef<((yaw: number, autoSpin: boolean) => void) | null>(null);
  const syncStudioSubZoneRef = useRef<((subZone: StudioSubZone, reposition: boolean) => void) | null>(null);
  const performCanvasCaptureRef = useRef<((label?: string) => boolean) | null>(null);
  const videoRecorderImplRef = useRef<StudioVideoRecorderHandle | null>(null);
  const respawnBossRef = useRef<(() => void) | null>(null);
  const faceAlignRequestedRef = useRef(false);

  useEffect(() => {
    if (!captureStudioPhotoRef) return;
    captureStudioPhotoRef.current = (label?: string) =>
      performCanvasCaptureRef.current?.(label) ?? false;
    return () => {
      captureStudioPhotoRef.current = null;
    };
  }, [captureStudioPhotoRef]);

  useEffect(() => {
    if (!studioVideoRecorderRef) return;
    studioVideoRecorderRef.current = {
      start: (label?: string) => videoRecorderImplRef.current?.start(label) ?? false,
      stop: (discard?: boolean) => videoRecorderImplRef.current?.stop(discard) ?? false,
      isSupported: () => videoRecorderImplRef.current?.isSupported() ?? false,
    };
    return () => {
      studioVideoRecorderRef.current = null;
    };
  }, [studioVideoRecorderRef]);

  useEffect(() => {
    characterApplyEquipRef.current?.(equippedGear);
  }, [equippedGear]);

  useEffect(() => {
    syncArmorStandGearRef.current?.(armorStandGear);
  }, [armorStandGear]);

  useEffect(() => {
    syncArmorStandRotRef.current?.(armorStandYaw, armorStandAutoSpin);
  }, [armorStandYaw, armorStandAutoSpin]);

  useEffect(() => {
    syncStudioSubZoneRef.current?.(studioSubZone, currentZone === 'photo_studio');
  }, [studioSubZone, currentZone]);

  useEffect(() => {
    syncSecretPortalRef.current?.(secretPortalUnlocked);
  }, [secretPortalUnlocked]);

  useEffect(() => {
    syncPortalAndZoneRef.current?.(currentZone, activeQuest, rescueMissionStatus);
  }, [
    currentZone,
    activeQuest?.classId,
    Boolean(activeQuest),
    rescueMissionStatus,
    activeReincarnationTier,
  ]);

  useEffect(() => {
    if (bossResetTrigger > 0) {
      respawnBossRef.current?.();
    }
  }, [bossResetTrigger]);

  useEffect(() => {
    if (cameraZoomMode === 'close') {
      faceAlignRequestedRef.current = true;
    } else {
      faceAlignRequestedRef.current = false;
    }
  }, [cameraZoomMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const isMobileGpu =
      !isSoftwareGl &&
      (Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
        Math.min(window.innerWidth, window.innerHeight) <= 820);

    const sceneStartMs = performance.now();
    window.__logBootEvent?.('07_gamecanvas_init_start', `sw=${isSoftwareGl} mobile=${isMobileGpu}`);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isMobileGpu,
        powerPreference: isMobileGpu ? 'default' : 'high-performance',
      });
    } catch (err) {
      window.__logBootEvent?.('ERR_webgl_renderer_failed', err instanceof Error ? err.message : String(err));
      setWebglError(true);
      return;
    }
    window.__logBootEvent?.(
      '08_webgl_renderer_ok',
      `dpr=${isSoftwareGl ? 1 : isMobileGpu ? Math.min(window.devicePixelRatio, 1.35) : Math.min(window.devicePixelRatio, 2)}`,
    );

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const targetPixelRatio = isSoftwareGl
      ? 1
      : isMobileGpu
        ? Math.min(window.devicePixelRatio, 1.35)
        : Math.min(window.devicePixelRatio, 2);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(targetPixelRatio);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const cemeterySkyHex = 0x131726;
    const trialSkyHex = 0x140b22;
    const bossSkyHex = 0x1a090e;
    const rescueSkyHex = 0x0f1626;
    scene.background = new THREE.Color(cemeterySkyHex);
    scene.fog = new THREE.FogExp2(cemeterySkyHex, 0.028);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.2, 180);

    // Haunted full moon high in the twilight sky
    const moonGeo = new THREE.CircleGeometry(4.2, 32);
    const moonMat = new THREE.MeshBasicMaterial({
      color: 0xe6efff,
      fog: false,
      toneMapped: false,
    });
    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(18, 28, -42);
    moonMesh.lookAt(0, 0, 0);
    scene.add(moonMesh);

    // Eerie moonlit 3-point cemetery rig with gentle frontal fill so character face reads crisply
    const hemiLight = new THREE.HemisphereLight(0x7c92c4, 0x1a202c, 0.86);
    scene.add(hemiLight);

    const moonLight = new THREE.DirectionalLight(0xc8daff, 1.55);
    moonLight.position.set(12, 20, 14);
    moonLight.castShadow = !isSoftwareGl;
    const shadowRes = isMobileGpu ? 512 : 1024;
    moonLight.shadow.mapSize.width = shadowRes;
    moonLight.shadow.mapSize.height = shadowRes;
    moonLight.shadow.camera.near = 1;
    moonLight.shadow.camera.far = 60;
    const sd = 26;
    moonLight.shadow.camera.left = -sd;
    moonLight.shadow.camera.right = sd;
    moonLight.shadow.camera.top = sd;
    moonLight.shadow.camera.bottom = -sd;
    moonLight.shadow.bias = -0.0005;
    moonLight.shadow.normalBias = 0.02;
    scene.add(moonLight);

    const rimLight = new THREE.DirectionalLight(0x8a70ff, 0.72);
    rimLight.position.set(-14, 9, -15);
    scene.add(rimLight);

    const rawAniso = renderer.capabilities.getMaxAnisotropy();
    const maxAnisotropy = isMobileGpu ? Math.min(rawAniso, 2) : rawAniso;
    const world = buildSanctuaryWorld(maxAnisotropy);
    world.disposables.push(moonGeo, moonMat);
    scene.add(world.group);

    const trainingNpc = createTrainingNpc(world.physics.npcPosition, maxAnisotropy);
    scene.add(trainingNpc.group);

    const merchantNpc = createMerchantNpc(world.physics.merchantPosition, maxAnisotropy);
    scene.add(merchantNpc.group);

    const classMasterNpc = createClassMasterNpc(world.physics.classMasterPosition, maxAnisotropy);
    scene.add(classMasterNpc.group);

    const missionGiverPos = world.physics.missionGiverPosition ?? { x: -11.4, z: -6.8 };
    const missionGiverNpc = createMissionGiverNpc(missionGiverPos, maxAnisotropy);
    scene.add(missionGiverNpc.group);

    const techVendorPos = world.physics.techVendorPosition ?? { x: 14.8, z: -2.8 };
    const techVendorNpc = createTechVendorNpc(techVendorPos, maxAnisotropy);
    scene.add(techVendorNpc.group);

    const reincarnationNpcs = (world.physics.reincarnationNpcPositions ?? []).map((rp) => {
      const npc = createReincarnationNpc(rp.tier, { x: rp.x, z: rp.z }, maxAnisotropy);
      scene.add(npc.group);
      return npc;
    });

    const classVendorNpcs = (world.physics.classVendorPositions ?? []).map((vp) => {
      const npc = createClassVendorNpc(vp.classId, { x: vp.x, z: vp.z }, maxAnisotropy);
      scene.add(npc.group);
      return npc;
    });

    const cemeteryPortal = createDimensionalPortal(world.physics.portalPosition, 'enter');
    cemeteryPortal.setActive(
      Boolean(activeQuestRef.current) || rescueMissionStatusRef.current === 'accepted',
    );
    scene.add(cemeteryPortal.group);

    const bossPortalPos = world.physics.bossPortalPosition ?? { x: -16.6, y: 0.72, z: -2.5 };
    const bossPortal = createDimensionalPortal(bossPortalPos, 'boss');
    bossPortal.group.rotation.y = Math.PI / 2;
    bossPortal.setActive(true);
    scene.add(bossPortal.group);

    const secretAltarPos = world.physics.secretAltarPosition ?? { x: 14.8, y: 0, z: 16.4 };
    const secretAltarPortal = createSecretAltarAndPortal(secretAltarPos);
    secretAltarPortal.group.rotation.y = -Math.PI * 0.75;
    secretAltarPortal.setUnlocked(secretPortalUnlockedRef.current);
    scene.add(secretAltarPortal.group);
    syncSecretPortalRef.current = (unlocked: boolean) => {
      secretAltarPortal.setUnlocked(unlocked);
    };

    const photoPortalPos = world.physics.photoPortalPosition ?? { x: 6.4, y: 0, z: 6.2 };
    const photoPortal = createDimensionalPortal(photoPortalPos, 'studio', {
      title: 'ESTUDIO BLANCO',
      subtitle: 'Fotos · Video · Soporte',
      accentCss: '#7dd3fc',
    });
    photoPortal.group.rotation.y = -Math.PI * 0.75;
    photoPortal.setActive(true);
    scene.add(photoPortal.group);

    // ALL 5 secondary arenas are built / imported strictly on-demand on first portal entry
    // (zero startup network requests, zero startup GPU/VRAM spike in Cemetery!)
    let trialRealm: TrialRealmController | null = null;
    const ensureTrialRealmBuilt = (): TrialRealmController => {
      if (!trialRealm) {
        trialRealm = createTrialRealm(maxAnisotropy);
        trialRealm.group.visible = appliedZone === 'trial_arena';
        scene.add(trialRealm.group);
      }
      return trialRealm;
    };

    let bossArena: BossArenaController | null = null;
    let bossArenaLoading = false;
    const ensureBossArenaLoaded = (shouldSpawn: boolean) => {
      if (bossArena) {
        bossArena.group.visible = appliedZone === 'boss_arena';
        if (shouldSpawn) bossArena.spawnOrResetBoss();
        return;
      }
      if (bossArenaLoading) return;
      bossArenaLoading = true;
      retryArenaImport(() => import('../game/bossArena'))
        .then(({ createBossArena }) => {
          bossArenaLoading = false;
          if (disposed) return;
          const built = createBossArena(maxAnisotropy);
          built.group.visible = appliedZone === 'boss_arena';
          scene.add(built.group);
          bossArena = built;
          if (appliedZone === 'boss_arena') {
            built.spawnOrResetBoss();
          }
        })
        .catch(() => {
          bossArenaLoading = false;
        });
    };

    let rescueArena: RescueArenaController | null = null;
    let rescueArenaLoading = false;
    const ensureRescueArenaLoaded = (shouldConfigure: boolean) => {
      if (rescueArena) {
        rescueArena.group.visible = appliedZone === 'rescue_arena';
        if (shouldConfigure) rescueArena.configureForRescue();
        return;
      }
      if (rescueArenaLoading) return;
      rescueArenaLoading = true;
      retryArenaImport(() => import('../game/rescueArena'))
        .then(({ createRescueArena }) => {
          rescueArenaLoading = false;
          if (disposed) return;
          const built = createRescueArena(maxAnisotropy);
          built.group.visible = appliedZone === 'rescue_arena';
          scene.add(built.group);
          rescueArena = built;
          if (appliedZone === 'rescue_arena') {
            built.configureForRescue();
          }
        })
        .catch(() => {
          rescueArenaLoading = false;
        });
    };

    let reincarnationArena: ReincarnationArenaController | null = null;
    let reincarnationArenaLoading = false;
    const ensureReincarnationArenaLoaded = (tierToConfigure: ReincarnationTier | null) => {
      if (reincarnationArena) {
        reincarnationArena.group.visible = appliedZone === 'reincarnation_arena';
        if (tierToConfigure) reincarnationArena.configureForTier(tierToConfigure);
        return;
      }
      if (reincarnationArenaLoading) return;
      reincarnationArenaLoading = true;
      retryArenaImport(() => import('../game/reincarnationArena'))
        .then(({ createReincarnationArena }) => {
          reincarnationArenaLoading = false;
          if (disposed) return;
          const built = createReincarnationArena(maxAnisotropy);
          reincarnationArenaPhysics.arenaRadius = built.arenaRadius - 0.6;
          built.group.visible = appliedZone === 'reincarnation_arena';
          scene.add(built.group);
          reincarnationArena = built;
          if (appliedZone === 'reincarnation_arena') {
            built.configureForTier(activeReincarnationTierRef.current ?? tierToConfigure ?? 1);
          }
        })
        .catch(() => {
          reincarnationArenaLoading = false;
        });
    };

    let secretVaultArena: SecretVaultArenaController | null = null;
    let secretVaultLoading = false;
    const ensureSecretVaultLoaded = () => {
      if (secretVaultArena || secretVaultLoading) return;
      secretVaultLoading = true;
      retryArenaImport(() => import('../game/secretVaultArena'))
        .then(({ createSecretVaultArena }) => {
          secretVaultLoading = false;
          if (disposed) return;
          const built = createSecretVaultArena(maxAnisotropy);
          built.dummyNpc.setLevel(1);
          built.group.visible = appliedZone === 'secret_vault';
          scene.add(built.group);
          secretVaultArena = built;
        })
        .catch(() => {
          secretVaultLoading = false;
        });
    };

    let photoStudioArena: PhotoStudioArenaController | null = null;
    let photoStudioLoading = false;
    const ensurePhotoStudioLoaded = () => {
      if (photoStudioArena || photoStudioLoading) return;
      photoStudioLoading = true;
      retryArenaImport(() => import('../game/photoStudioArena'))
        .then(({ createPhotoStudioArena }) => {
          photoStudioLoading = false;
          if (disposed) return;
          const built = createPhotoStudioArena(maxAnisotropy);
          built.applyStandGear(armorStandGearRef.current);
          built.setStandRotation(armorStandYawRef.current, armorStandAutoSpinRef.current);
          built.setSubZone(studioSubZoneRef.current);
          built.group.visible = appliedZone === 'photo_studio';
          scene.add(built.group);
          photoStudioArena = built;
        })
        .catch(() => {
          photoStudioLoading = false;
        });
    };
    syncArmorStandGearRef.current = (gear: EquippedGear) => {
      photoStudioArena?.applyStandGear(gear);
    };
    syncArmorStandRotRef.current = (yaw: number, autoSpin: boolean) => {
      photoStudioArena?.setStandRotation(yaw, autoSpin);
    };

    const elid = createJotanaCharacter(maxAnisotropy);
    elid.applyEquipment(gearRef.current);
    scene.add(elid.root);
    scene.add(elid.groundEffectsRoot);
    scene.add(elid.projectilesRoot);
    characterApplyEquipRef.current = elid.applyEquipment;

    // Restore player's exact last saved position in cemetery (or default facing Valerius in center plaza)
    const savedStart = initialPositionRef.current;
    const spawnX =
      savedStart && Number.isFinite(savedStart.x)
        ? THREE.MathUtils.clamp(savedStart.x, -22, 22)
        : 0;
    const spawnZ =
      savedStart && Number.isFinite(savedStart.z)
        ? THREE.MathUtils.clamp(savedStart.z, -22, 22)
        : 4.0;

    const physicsState: PlayerPhysicsState = {
      x: spawnX,
      y: 0,
      z: spawnZ,
      vx: 0,
      vy: 0,
      vz: 0,
      facingAngle: savedStart ? 0.08 : Math.PI,
      isGrounded: true,
      groundY: 0,
      hoverOffset: getReencarnacionTier(gearRef.current.alas) > 0 ? 0.56 : 0,
      moveSpeedNormalized: 0,
      justLanded: false,
    };

    // Camera orbit angle & drag support on canvas
    let cameraYaw = 0;
    let cameraPitch = 0.42;
    let appliedZone: WorldZone = 'cemetery';

    const reincarnationArenaPhysics = {
      arenaRadius: 12.6,
      circles: [],
      boxes: [],
      npcPosition: { x: 0, z: 0 },
      merchantPosition: { x: 0, z: 0 },
      classMasterPosition: { x: 0, z: 0 },
      portalPosition: { x: 0, y: 0, z: 11.4 },
    };

    // Guardián de Práctica siempre es Nv. 1 fijo (no escala dinámicamente con el nivel del jugador)
    trainingNpc.setLevel(1);

    const computeKillListRewards = (
      kills: Array<{ level: number; rank: MonsterRank }>,
    ): { totalExp: number; totalGold: number } => {
      let totalExp = 0;
      let totalGold = 0;
      const pLv = playerLevelRef.current;
      for (let i = 0; i < kills.length; i++) {
        totalExp += getMonsterExpReward(kills[i].level, pLv, kills[i].rank);
        totalGold += getMonsterGoldReward(kills[i].level, kills[i].rank);
      }
      return { totalExp, totalGold };
    };

    const computeReincCompletionExp = (tier: ReincarnationTier): number => {
      const pLv = playerLevelRef.current;
      const bossLv = tier === 1 ? 12 : tier === 2 ? 25 : 40;
      return Math.round(getMonsterExpReward(bossLv, pLv, 'boss') * 1.4);
    };

    respawnBossRef.current = () => {
      if (currentZoneRef.current === 'boss_arena') {
        ensureBossArenaLoaded(true);
      }
    };

    let recentCombatDanger = false;

    const setCemeteryVisibility = (visible: boolean) => {
      world.group.visible = visible;
      trainingNpc.group.visible = visible;
      merchantNpc.group.visible = visible;
      classMasterNpc.group.visible = visible;
      missionGiverNpc.group.visible = visible;
      techVendorNpc.group.visible = visible;
      reincarnationNpcs.forEach((n) => {
        n.group.visible = visible;
      });
      classVendorNpcs.forEach((v) => {
        v.group.visible = visible;
      });
      secretAltarPortal.group.visible = visible;
      photoPortal.group.visible = visible;
    };

    const applySceneLightingProfile = (studioWhite: boolean) => {
      const fog = scene.fog as THREE.FogExp2;
      if (studioWhite) {
        hemiLight.color.setHex(0xffffff);
        hemiLight.groundColor.setHex(0xe2e8f0);
        hemiLight.intensity = 1.32;
        moonLight.color.setHex(0xffffff);
        moonLight.intensity = 1.65;
        rimLight.color.setHex(0xe0f2fe);
        rimLight.intensity = 0.9;
        fog.density = 0.004;
      } else {
        hemiLight.color.setHex(0x7c92c4);
        hemiLight.groundColor.setHex(0x1a202c);
        hemiLight.intensity = 0.86;
        moonLight.color.setHex(0xc8daff);
        moonLight.intensity = 1.55;
        rimLight.color.setHex(0x8a70ff);
        rimLight.intensity = 0.72;
        fog.density = 0.028;
      }
    };

    const syncPortalAndZone = (
      zone: WorldZone,
      quest: ClassQuestState | null,
      rescueStatus: RescueMissionStatus,
    ) => {
      const prevZone = appliedZone;
      const zoneChanged = zone !== appliedZone;
      appliedZone = zone;
      applySceneLightingProfile(zone === 'photo_studio');

      const hideAllArenas = () => {
        if (trialRealm) trialRealm.group.visible = false;
        if (bossArena) bossArena.group.visible = false;
        if (rescueArena) rescueArena.group.visible = false;
        if (reincarnationArena) reincarnationArena.group.visible = false;
        if (secretVaultArena) secretVaultArena.group.visible = false;
        if (photoStudioArena) photoStudioArena.group.visible = false;
      };

      if (zone === 'trial_arena') {
        setCemeteryVisibility(false);
        cemeteryPortal.setActive(false);
        bossPortal.setActive(false);
        moonMesh.visible = false;
        hideAllArenas();
        const activeTrial = ensureTrialRealmBuilt();
        activeTrial.group.visible = true;

        (scene.background as THREE.Color).setHex(trialSkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(trialSkyHex);

        if (zoneChanged) {
          if (quest) {
            const remaining = Math.max(0, quest.target - quest.progress);
            const fixedTrialLevel = quest.monsterLevel ?? 1;
            const skipWeaponDrop = Boolean(quest.subclassId) || alreadyOwnsClassWeaponRef.current;
            activeTrial.configureForTrial(
              quest.classId,
              remaining,
              fixedTrialLevel,
              skipWeaponDrop,
              quest.enemyName,
              quest.enemyAccentHex,
            );
          }
          physicsState.x = 0;
          physicsState.y = 0;
          physicsState.z = 4.6;
          physicsState.vx = 0;
          physicsState.vy = 0;
          physicsState.vz = 0;
          physicsState.groundY = 0;
          physicsState.facingAngle = Math.PI;
          cameraYaw = 0;
        }
      } else if (zone === 'boss_arena') {
        setCemeteryVisibility(false);
        cemeteryPortal.setActive(false);
        bossPortal.setActive(false);
        moonMesh.visible = false;
        hideAllArenas();
        ensureBossArenaLoaded(zoneChanged);

        (scene.background as THREE.Color).setHex(bossSkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(bossSkyHex);

        if (zoneChanged) {
          physicsState.x = 0;
          physicsState.y = 0;
          physicsState.z = 7.4;
          physicsState.vx = 0;
          physicsState.vy = 0;
          physicsState.vz = 0;
          physicsState.groundY = 0;
          physicsState.facingAngle = Math.PI;
          cameraYaw = 0;
        }
      } else if (zone === 'rescue_arena') {
        setCemeteryVisibility(false);
        cemeteryPortal.setActive(false);
        bossPortal.setActive(false);
        moonMesh.visible = true;
        hideAllArenas();
        ensureRescueArenaLoaded(zoneChanged);

        (scene.background as THREE.Color).setHex(rescueSkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(rescueSkyHex);

        if (zoneChanged) {
          physicsState.x = 0;
          physicsState.y = 0;
          physicsState.z = 8.4;
          physicsState.vx = 0;
          physicsState.vy = 0;
          physicsState.vz = 0;
          physicsState.groundY = 0;
          physicsState.facingAngle = Math.PI;
          cameraYaw = 0;
        }
      } else if (zone === 'reincarnation_arena') {
        setCemeteryVisibility(false);
        cemeteryPortal.setActive(false);
        bossPortal.setActive(false);
        moonMesh.visible = true;
        hideAllArenas();
        const tier = activeReincarnationTierRef.current ?? 1;
        ensureReincarnationArenaLoaded(zoneChanged ? tier : null);

        const rSkyHex = 0x120c28;
        (scene.background as THREE.Color).setHex(rSkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(rSkyHex);

        if (zoneChanged) {
          physicsState.x = 0;
          physicsState.y = 0;
          physicsState.z = 8.4;
          physicsState.vx = 0;
          physicsState.vy = 0;
          physicsState.vz = 0;
          physicsState.groundY = 0;
          physicsState.facingAngle = Math.PI;
          cameraYaw = 0;
        }
      } else if (zone === 'secret_vault') {
        setCemeteryVisibility(false);
        cemeteryPortal.setActive(false);
        bossPortal.setActive(false);
        moonMesh.visible = true;
        hideAllArenas();
        ensureSecretVaultLoaded();
        if (secretVaultArena) secretVaultArena.group.visible = true;

        const vaultSkyHex = 0x100c1e;
        (scene.background as THREE.Color).setHex(vaultSkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(vaultSkyHex);

        if (zoneChanged) {
          physicsState.x = 0;
          physicsState.y = 0;
          physicsState.z = 9.2;
          physicsState.vx = 0;
          physicsState.vy = 0;
          physicsState.vz = 0;
          physicsState.groundY = 0;
          physicsState.facingAngle = Math.PI;
          cameraYaw = 0;
        }
      } else if (zone === 'photo_studio') {
        setCemeteryVisibility(false);
        cemeteryPortal.setActive(false);
        bossPortal.setActive(false);
        moonMesh.visible = false;
        hideAllArenas();
        ensurePhotoStudioLoaded();
        if (photoStudioArena) {
          photoStudioArena.group.visible = true;
          photoStudioArena.applyStandGear(armorStandGearRef.current);
          photoStudioArena.setStandRotation(armorStandYawRef.current, armorStandAutoSpinRef.current);
          photoStudioArena.setSubZone(studioSubZoneRef.current);
        }

        const studioWhiteHex = 0xffffff;
        (scene.background as THREE.Color).setHex(studioWhiteHex);
        (scene.fog as THREE.FogExp2).color.setHex(studioWhiteHex);

        if (zoneChanged) {
          const isSolo = studioSubZoneRef.current === 'solo_zone';
          // In solo_zone place Elid dead-center on pure white; in stand_zone place beside the Armor Stand
          physicsState.x = isSolo ? 0 : -2.5;
          physicsState.y = 0;
          physicsState.z = isSolo ? 0 : 2.2;
          physicsState.vx = 0;
          physicsState.vy = 0;
          physicsState.vz = 0;
          physicsState.groundY = 0;
          physicsState.facingAngle = 0;
          cameraYaw = 0;
        }
      } else {
        if (zoneChanged && prevZone === 'trial_arena' && trialRealm) {
          const leftoverDrop = trialRealm.collectPendingGroundDrop();
          if (leftoverDrop) {
            onWeaponLootCollectedRef.current(leftoverDrop);
          }
        }
        hideAllArenas();
        setCemeteryVisibility(true);
        moonMesh.visible = true;
        cemeteryPortal.setActive(Boolean(quest) || rescueStatus === 'accepted');
        bossPortal.setActive(true);
        secretAltarPortal.setUnlocked(secretPortalUnlockedRef.current);

        (scene.background as THREE.Color).setHex(cemeterySkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(cemeterySkyHex);

        if (zoneChanged) {
          if (prevZone === 'boss_arena') {
            physicsState.x = -11.4;
            physicsState.y = 0;
            physicsState.z = -2.5;
            physicsState.facingAngle = Math.PI / 2;
          } else if (prevZone === 'reincarnation_arena') {
            physicsState.x = 0;
            physicsState.y = 0;
            physicsState.z = -5.4;
            physicsState.facingAngle = 0;
          } else if (prevZone === 'secret_vault') {
            physicsState.x = secretAltarPos.x - 2.3;
            physicsState.y = 0;
            physicsState.z = secretAltarPos.z - 2.3;
            physicsState.facingAngle = -Math.PI * 0.75;
          } else if (prevZone === 'photo_studio') {
            physicsState.x = photoPortalPos.x - 2.1;
            physicsState.y = 0;
            physicsState.z = photoPortalPos.z - 2.1;
            physicsState.facingAngle = -Math.PI * 0.75;
          } else {
            physicsState.x = 0;
            physicsState.y = 0;
            physicsState.z = -5.6;
            physicsState.facingAngle = 0;
          }
          physicsState.vx = 0;
          physicsState.vy = 0;
          physicsState.vz = 0;
          physicsState.groundY = 0;
          cameraYaw = 0;
        }
      }
    };
    syncPortalAndZoneRef.current = syncPortalAndZone;
    syncPortalAndZone(
      currentZoneRef.current,
      activeQuestRef.current,
      rescueMissionStatusRef.current,
    );

    // Combat HUD feedback cache
    let lastHitId = 0;
    let lastDamage = 0;
    let lastAttackLabel = '';
    let lastHitCrit = false;

    let dragPointerId: number | null = null;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragMoved = false;
    const activeTouchPointers = new Map<number, { x: number; y: number }>();
    let lastPinchDist = 0;
    let studioZoomTarget = 1.0;
    let studioZoomCurrent = 1.0;
    let camTargetInitialized = false;

    const raycaster = new THREE.Raycaster();
    const keys: Record<string, boolean> = {};

    const onKeyDown = (e: KeyboardEvent) => {
      gameAudio.unlock();
      keys[e.code] = true;
      if (e.code === 'Space') {
        jumpTriggerRef.current = true;
      } else if (e.code === 'KeyJ' || e.code === 'KeyZ') {
        attackTriggerRef.current = 'weapon';
      } else if (e.code === 'KeyK' || e.code === 'KeyX' || e.code === 'KeyF') {
        attackTriggerRef.current = 'kick';
      } else if (e.code === 'KeyQ' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        shieldGuardTriggerRef.current = true;
      } else if (e.code === 'KeyE') {
        if (currentZoneRef.current === 'trial_arena' && trialRealm) {
          const retDist = Math.hypot(
            physicsState.x - trialRealm.returnPortal.position.x,
            physicsState.z - trialRealm.returnPortal.position.z,
          );
          if (retDist <= 1.75) {
            onPortalInteractRef.current();
          }
          return;
        }
        if (currentZoneRef.current === 'boss_arena' && bossArena) {
          const retDist = Math.hypot(
            physicsState.x - bossArena.returnPortal.position.x,
            physicsState.z - bossArena.returnPortal.position.z,
          );
          if (retDist <= 1.75) {
            onBossPortalInteractRef.current();
          }
          return;
        }

        if (currentZoneRef.current === 'secret_vault' && secretVaultArena) {
          const retDist = Math.hypot(
            physicsState.x - secretVaultArena.returnPortalPosition.x,
            physicsState.z - secretVaultArena.returnPortalPosition.z,
          );
          if (retDist <= 2.4) {
            onSecretPortalInteractRef.current();
            return;
          }
          const nearNpcId = secretVaultArena.getNearestNpc(physicsState.x, physicsState.z, 2.75);
          if (nearNpcId) {
            onVaultNpcTapRef.current(nearNpcId);
          }
          return;
        }

        if (currentZoneRef.current === 'reincarnation_arena' && reincarnationArena) {
          const retDist = Math.hypot(
            physicsState.x - reincarnationArena.returnPortalPosition.x,
            physicsState.z - reincarnationArena.returnPortalPosition.z,
          );
          if (retDist <= 2.6) {
            onPortalInteractRef.current();
          }
          return;
        }

        if (currentZoneRef.current === 'photo_studio' && photoStudioArena) {
          if (studioSubZoneRef.current === 'stand_zone') {
            const retDist = Math.hypot(
              physicsState.x - photoStudioArena.returnPortalPosition.x,
              physicsState.z - photoStudioArena.returnPortalPosition.z,
            );
            if (retDist <= 2.4) {
              onPhotoPortalInteractRef.current();
              return;
            }
            const soloDist = Math.hypot(
              physicsState.x - photoStudioArena.soloZonePortalPosition.x,
              physicsState.z - photoStudioArena.soloZonePortalPosition.z,
            );
            if (soloDist <= 2.4) {
              onStudioSubZoneChangeRef.current?.('solo_zone');
              return;
            }
            const standDist = Math.hypot(
              physicsState.x - photoStudioArena.armorStandPosition.x,
              physicsState.z - photoStudioArena.armorStandPosition.z,
            );
            if (standDist <= 2.9) {
              onArmorStandInteractRef.current();
            }
          }
          return;
        }

        const portalDist = activeQuestRef.current
          ? Math.hypot(
              physicsState.x - world.physics.portalPosition.x,
              physicsState.z - world.physics.portalPosition.z,
            )
          : Infinity;
        const bossPortalDist = Math.hypot(
          physicsState.x - bossPortalPos.x,
          physicsState.z - bossPortalPos.z,
        );
        const secretAltarDist = Math.hypot(
          physicsState.x - secretAltarPos.x,
          physicsState.z - secretAltarPos.z,
        );
        const photoPortalDist = Math.hypot(
          physicsState.x - photoPortalPos.x,
          physicsState.z - photoPortalPos.z,
        );
        const masterDist = Math.hypot(
          physicsState.x - world.physics.classMasterPosition.x,
          physicsState.z - world.physics.classMasterPosition.z,
        );
        const merchantDist = Math.hypot(
          physicsState.x - world.physics.merchantPosition.x,
          physicsState.z - world.physics.merchantPosition.z,
        );

        const candidates: Array<{ dist: number; max: number; run: () => void }> = [
          { dist: portalDist, max: 1.75, run: () => onPortalInteractRef.current() },
          { dist: bossPortalDist, max: 1.75, run: () => onBossPortalInteractRef.current() },
          { dist: photoPortalDist, max: 2.35, run: () => onPhotoPortalInteractRef.current() },
          {
            dist: secretAltarDist,
            max: 2.35,
            run: () =>
              secretPortalUnlockedRef.current
                ? onSecretPortalInteractRef.current()
                : onSecretAltarInteractRef.current(),
          },
          { dist: masterDist, max: 1.85, run: () => onClassMasterTapRef.current() },
          { dist: merchantDist, max: 1.85, run: () => onMerchantTapRef.current() },
          ...reincarnationNpcs.map((r) => ({
            dist: Math.hypot(physicsState.x - r.position.x, physicsState.z - r.position.z),
            max: 2.1,
            run: () => onReincarnationNpcTapRef.current(r.tier),
          })),
          ...classVendorNpcs.map((v) => ({
            dist: Math.hypot(physicsState.x - v.position.x, physicsState.z - v.position.z),
            max: 1.9,
            run: () => onClassVendorTapRef.current(v.classId),
          })),
        ].filter((c) => c.dist <= c.max);
        candidates.sort((a, b) => a.dist - b.dist);
        if (candidates[0]) candidates[0].run();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      gameAudio.unlock();
      if (e.pointerType === 'touch') {
        activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouchPointers.size === 2) {
          const pts = Array.from(activeTouchPointers.values());
          lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          dragPointerId = null;
          dragMoved = true;
          return;
        }
      }
      if (dragPointerId !== null) return;
      dragPointerId = e.pointerId;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragMoved = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && activeTouchPointers.has(e.pointerId)) {
        activeTouchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (activeTouchPointers.size === 2 && currentZoneRef.current === 'photo_studio') {
          const pts = Array.from(activeTouchPointers.values());
          const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
          if (lastPinchDist > 8 && dist > 8) {
            const ratio = lastPinchDist / dist;
            studioZoomTarget = THREE.MathUtils.clamp(studioZoomTarget * ratio, 0.45, 1.9);
          }
          lastPinchDist = dist;
          dragMoved = true;
          return;
        }
      }
      if (dragPointerId !== e.pointerId) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 6) {
        dragMoved = true;
        faceAlignRequestedRef.current = false;
      }
      const isStudioOrbit = currentZoneRef.current === 'photo_studio';
      const minPitch = isStudioOrbit ? -0.22 : 0.1;
      const maxPitch = isStudioOrbit ? 1.18 : 1.05;
      cameraYaw -= dx * 0.0065;
      cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.0045, minPitch, maxPitch);
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    };

    const onWheel = (e: WheelEvent) => {
      if (currentZoneRef.current !== 'photo_studio') return;
      e.preventDefault();
      const deltaFactor = e.deltaY > 0 ? 1.08 : 0.92;
      studioZoomTarget = THREE.MathUtils.clamp(studioZoomTarget * deltaFactor, 0.45, 1.9);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        activeTouchPointers.delete(e.pointerId);
        if (activeTouchPointers.size < 2) {
          lastPinchDist = 0;
        }
      }
      if (dragPointerId !== e.pointerId) return;
      dragPointerId = null;

      if (!dragMoved) {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointerNdc, camera);

        if (currentZoneRef.current === 'trial_arena') {
          if (trialRealm) {
            if (trialRealm.hitTestLoot(raycaster)) {
              const picked = trialRealm.collectPendingGroundDrop();
              if (picked) {
                gameAudio.playEquip(true);
                onWeaponLootCollectedRef.current(picked);
              }
              return;
            }
            if (raycaster.intersectObject(trialRealm.returnPortal.hitMesh, false).length > 0) {
              onPortalInteractRef.current();
              return;
            }
            if (trialRealm.hitTestEnemies(raycaster)) {
              const hasWeapon = Boolean(gearRef.current.arma1 || gearRef.current.arma2);
              attackTriggerRef.current = hasWeapon ? 'weapon' : 'kick';
            }
          }
          return;
        }

        if (currentZoneRef.current === 'boss_arena') {
          if (bossArena) {
            if (raycaster.intersectObject(bossArena.returnPortal.hitMesh, false).length > 0) {
              onBossPortalInteractRef.current();
              return;
            }
            if (bossArena.hitTestBoss(raycaster)) {
              const hasWeapon = Boolean(gearRef.current.arma1 || gearRef.current.arma2);
              attackTriggerRef.current = hasWeapon ? 'weapon' : 'kick';
            }
          }
          return;
        }

        if (currentZoneRef.current === 'rescue_arena') {
          if (rescueArena) {
            if (raycaster.intersectObject(rescueArena.returnPortal.hitMesh, false).length > 0) {
              onPortalInteractRef.current();
              return;
            }
            if (raycaster.intersectObject(rescueArena.allyHitMesh, false).length > 0) {
              onRescueAllyTapRef.current();
              return;
            }
          }
          const hasWeapon = Boolean(gearRef.current.arma1 || gearRef.current.arma2);
          attackTriggerRef.current = hasWeapon ? 'weapon' : 'kick';
          return;
        }

        if (currentZoneRef.current === 'reincarnation_arena') {
          if (reincarnationArena) {
            const retDist = Math.hypot(
              physicsState.x - reincarnationArena.returnPortalPosition.x,
              physicsState.z - reincarnationArena.returnPortalPosition.z,
            );
            if (retDist <= 2.6) {
              onPortalInteractRef.current();
              return;
            }
          }
          const hasWeapon = Boolean(gearRef.current.arma1 || gearRef.current.arma2);
          attackTriggerRef.current = hasWeapon ? 'weapon' : 'kick';
          return;
        }

        if (currentZoneRef.current === 'secret_vault' && secretVaultArena) {
          if (raycaster.intersectObject(secretVaultArena.returnPortal.hitMesh, false).length > 0) {
            onSecretPortalInteractRef.current();
            return;
          }
          const tappedVaultNpc = secretVaultArena.hitTestNpc(raycaster);
          if (tappedVaultNpc) {
            onVaultNpcTapRef.current(tappedVaultNpc);
            return;
          }
          if (raycaster.intersectObject(secretVaultArena.dummyNpc.group, true).length > 0) {
            const hasWeapon = Boolean(gearRef.current.arma1 || gearRef.current.arma2);
            attackTriggerRef.current = hasWeapon ? 'weapon' : 'kick';
          }
          return;
        }

        if (currentZoneRef.current === 'photo_studio' && photoStudioArena) {
          if (studioSubZoneRef.current === 'stand_zone') {
            if (raycaster.intersectObject(photoStudioArena.returnPortal.hitMesh, false).length > 0) {
              onPhotoPortalInteractRef.current();
              return;
            }
            if (
              raycaster.intersectObject(photoStudioArena.soloZonePortal.hitMesh, false).length > 0
            ) {
              onStudioSubZoneChangeRef.current?.('solo_zone');
              return;
            }
            if (raycaster.intersectObject(photoStudioArena.armorStandHitMesh, false).length > 0) {
              onArmorStandInteractRef.current();
              return;
            }
          }
          return;
        }

        if (cemeteryPortal.isActive()) {
          if (raycaster.intersectObject(cemeteryPortal.hitMesh, false).length > 0) {
            onPortalInteractRef.current();
            return;
          }
        }

        if (bossPortal.isActive()) {
          if (raycaster.intersectObject(bossPortal.hitMesh, false).length > 0) {
            onBossPortalInteractRef.current();
            return;
          }
        }

        if (raycaster.intersectObject(photoPortal.hitMesh, false).length > 0) {
          onPhotoPortalInteractRef.current();
          return;
        }

        if (raycaster.intersectObject(secretAltarPortal.hitMesh, false).length > 0) {
          if (secretPortalUnlockedRef.current) {
            onSecretPortalInteractRef.current();
          } else {
            onSecretAltarInteractRef.current();
          }
          return;
        }

        if (raycaster.intersectObject(missionGiverNpc.hitMesh, false).length > 0) {
          onMissionGiverTapRef.current();
          return;
        }

        if (raycaster.intersectObject(techVendorNpc.hitMesh, false).length > 0) {
          onTechVendorTapRef.current();
          return;
        }

        if (raycaster.intersectObject(classMasterNpc.hitMesh, false).length > 0) {
          onClassMasterTapRef.current();
          return;
        }

        for (let i = 0; i < reincarnationNpcs.length; i++) {
          const rNpc = reincarnationNpcs[i];
          if (raycaster.intersectObject(rNpc.hitMesh, false).length > 0) {
            onReincarnationNpcTapRef.current(rNpc.tier);
            return;
          }
        }

        if (raycaster.intersectObject(merchantNpc.hitMesh, false).length > 0) {
          onMerchantTapRef.current();
          return;
        }

        for (let i = 0; i < classVendorNpcs.length; i++) {
          const vendor = classVendorNpcs[i];
          if (raycaster.intersectObject(vendor.hitMesh, false).length > 0) {
            onClassVendorTapRef.current(vendor.classId);
            return;
          }
        }

        if (raycaster.intersectObject(trainingNpc.group, true).length > 0) {
          const hasWeapon = Boolean(gearRef.current.arma1 || gearRef.current.arma2);
          attackTriggerRef.current = hasWeapon ? 'weapon' : 'kick';
        }
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    let frameId = 0;
    let disposed = false;
    let contextLost = false;
    let firstFrameLogged = false;

    let lastAppliedSubZone: StudioSubZone = studioSubZoneRef.current;
    syncStudioSubZoneRef.current = (subZone: StudioSubZone, reposition: boolean) => {
      const subZoneChanged = subZone !== lastAppliedSubZone;
      lastAppliedSubZone = subZone;
      photoStudioArena?.setSubZone(subZone);
      if (reposition && subZoneChanged && appliedZone === 'photo_studio') {
        const isSolo = subZone === 'solo_zone';
        physicsState.x = isSolo ? 0 : -2.5;
        physicsState.y = 0;
        physicsState.z = isSolo ? 0 : 2.2;
        physicsState.vx = 0;
        physicsState.vy = 0;
        physicsState.vz = 0;
        physicsState.groundY = 0;
        physicsState.facingAngle = 0;
        cameraYaw = 0;
        camTargetInitialized = false;
      }
    };

    // Direct 3D WebGL canvas PNG export (synchronous render before read, 0 HUD / 0 browser chrome)
    performCanvasCaptureRef.current = (label?: string) => {
      if (disposed || contextLost) return false;
      try {
        renderer.render(scene, camera);
        const now = new Date();
        const pad2 = (n: number) => String(n).padStart(2, '0');
        const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
        const safeLabel = (label || 'estudio').replace(/[^a-z0-9_-]/gi, '-').toLowerCase();
        const filename = `cronicas-del-alba-${safeLabel}-${stamp}.png`;

        const triggerDownload = (href: string, revokeAfter: boolean) => {
          const link = document.createElement('a');
          link.href = href;
          link.download = filename;
          link.rel = 'noopener';
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          if (revokeAfter) {
            window.setTimeout(() => URL.revokeObjectURL(href), 4000);
          }
        };

        if (typeof renderer.domElement.toBlob === 'function') {
          renderer.domElement.toBlob((blob) => {
            if (blob) {
              const url = URL.createObjectURL(blob);
              triggerDownload(url, true);
            } else {
              triggerDownload(renderer.domElement.toDataURL('image/png'), false);
            }
          }, 'image/png');
        } else {
          triggerDownload(renderer.domElement.toDataURL('image/png'), false);
        }
        return true;
      } catch {
        return false;
      }
    };

    // Direct 3D WebGL canvas video recorder (30 FPS, 0 HUD / 0 browser chrome, MP4 preferred for GitHub)
    let activeVideoRecorder: MediaRecorder | null = null;
    let activeVideoStream: MediaStream | null = null;
    let recordedVideoChunks: Blob[] = [];
    let discardActiveVideo = false;
    let videoStartMs = 0;

    const pickSupportedVideoMime = (): string => {
      if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
        return '';
      }
      const candidates = [
        'video/mp4;codecs=avc1.42E01E',
        'video/mp4;codecs=avc1',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      for (const mime of candidates) {
        try {
          if (MediaRecorder.isTypeSupported(mime)) return mime;
        } catch {
          // ignore unsupported probe
        }
      }
      return '';
    };

    const stopStreamTracks = () => {
      if (activeVideoStream) {
        activeVideoStream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore track stop error
          }
        });
        activeVideoStream = null;
      }
    };

    videoRecorderImplRef.current = {
      isSupported() {
        return (
          typeof MediaRecorder !== 'undefined' &&
          typeof renderer.domElement.captureStream === 'function'
        );
      },
      start(label?: string) {
        if (disposed || contextLost || activeVideoRecorder) return false;
        if (
          typeof MediaRecorder === 'undefined' ||
          typeof renderer.domElement.captureStream !== 'function'
        ) {
          return false;
        }
        try {
          const stream = renderer.domElement.captureStream(30);
          const mimeType = pickSupportedVideoMime();
          let recorder: MediaRecorder;
          try {
            recorder = mimeType
              ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 })
              : new MediaRecorder(stream, { videoBitsPerSecond: 5_000_000 });
          } catch {
            recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
          }

          activeVideoStream = stream;
          activeVideoRecorder = recorder;
          recordedVideoChunks = [];
          discardActiveVideo = false;
          videoStartMs = performance.now();
          const safeLabel = (label || 'solo-elid').replace(/[^a-z0-9_-]/gi, '-').toLowerCase();

          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              recordedVideoChunks.push(ev.data);
            }
          };

          recorder.onstop = () => {
            const chunks = recordedVideoChunks;
            const shouldDiscard = discardActiveVideo;
            const elapsedSec = Math.max(1, Math.round((performance.now() - videoStartMs) / 1000));
            const finalMime = recorder.mimeType || mimeType || 'video/webm';

            recordedVideoChunks = [];
            activeVideoRecorder = null;
            stopStreamTracks();

            if (shouldDiscard || chunks.length === 0) return;

            const blob = new Blob(chunks, { type: finalMime });
            const isMp4 = finalMime.toLowerCase().includes('mp4');
            const ext: 'mp4' | 'webm' = isMp4 ? 'mp4' : 'webm';
            const now = new Date();
            const pad2 = (n: number) => String(n).padStart(2, '0');
            const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
            const filename = `cronicas-del-alba-${safeLabel}-${elapsedSec}s-${stamp}.${ext}`;

            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = filename;
            link.rel = 'noopener';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.setTimeout(() => URL.revokeObjectURL(url), 10000);

            onStudioVideoSavedRef.current?.({
              filename,
              durationSec: elapsedSec,
              format: ext,
            });
          };

          recorder.start(250);
          return true;
        } catch {
          activeVideoRecorder = null;
          stopStreamTracks();
          return false;
        }
      },
      stop(discard = false) {
        discardActiveVideo = discard;
        if (activeVideoRecorder && activeVideoRecorder.state !== 'inactive') {
          try {
            activeVideoRecorder.stop();
            return true;
          } catch {
            activeVideoRecorder = null;
            stopStreamTracks();
            return false;
          }
        }
        stopStreamTracks();
        return false;
      },
    };

    window.__logBootEvent?.(
      '09_cemetery_scene_ready',
      `buildMs=${Math.round(performance.now() - sceneStartMs)}`,
    );

    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.__logBootEvent?.('WARN_webgl_context_lost');
      setWebglRecovering(true);
    };
    const onContextRestored = () => {
      if (disposed) return;
      contextLost = false;
      window.__logBootEvent?.('INFO_webgl_context_restored');
      setWebglRecovering(false);
      setWebglError(false);
      onResize();
      clock.getDelta();
      tick();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    if (!isSoftwareGl && !isMobileGpu) {
      renderer.compile(scene, camera);
    }

    camera.position.set(0, 4.2, 8.6);
    camera.lookAt(physicsState.x, physicsState.y + 1.15, physicsState.z);

    let footstepAccum = 0;
    let hudAccum = 0;
    // Dynamic Halo Crimson Timer: turns crimson red on any enemy kill; decays back to pure white after 30s without attacking
    let haloRedRemainingSec = 0;
    let lastRescueNearest: {
      name: string;
      hp: number;
      maxHp: number;
      dist: number;
      x: number;
      z: number;
    } | null = null;
    // Universal target burn (15s crit-scaled) & slow status tracker for cemetery / trial / boss / rescue
    let targetBurnTimer = 0;
    let targetBurnDps = 0;
    let targetBurnAcc = 0;
    let targetSlowTimer = 0;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed || contextLost) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed || contextLost) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const zone = currentZoneRef.current;

      // Gather directional input
      let rawX = joystickRef.current.x;
      let rawY = joystickRef.current.y;

      if (keys['KeyA'] || keys['ArrowLeft']) rawX -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) rawX += 1;
      if (keys['KeyW'] || keys['ArrowUp']) rawY -= 1;
      if (keys['KeyS'] || keys['ArrowDown']) rawY += 1;

      const cosY = Math.cos(cameraYaw);
      const sinY = Math.sin(cameraYaw);
      const worldMoveX = rawX * cosY + rawY * sinY;
      const worldMoveZ = -rawX * sinY + rawY * cosY;

      const isLevitating = getReencarnacionTier(gearRef.current.alas) > 0;
      const speedMultiplier = Math.max(0.75, moveSpeedRef.current / 100);
      const jumpReq = jumpTriggerRef.current;
      jumpTriggerRef.current = false;

      if (jumpReq && physicsState.isGrounded) {
        gameAudio.playJump(isLevitating);
      }

      // Decay crimson halo timer back to pure white after 30 seconds without combat
      const wasHaloRed = haloRedRemainingSec > 0;
      if (haloRedRemainingSec > 0) {
        haloRedRemainingSec = Math.max(0, haloRedRemainingSec - dt);
      }

      const activeWorldPhysics =
        zone === 'trial_arena' && trialRealm
          ? trialRealm.physics
          : zone === 'boss_arena' && bossArena
            ? bossArena.physics
            : zone === 'rescue_arena' && rescueArena
              ? rescueArena.physics
              : zone === 'reincarnation_arena'
                ? reincarnationArenaPhysics
                : zone === 'secret_vault' && secretVaultArena
                  ? secretVaultArena.physics
                  : zone === 'photo_studio' && photoStudioArena
                    ? photoStudioArena.getActivePhysics()
                    : world.physics;

      const isOrbitingArmorStand =
        zone === 'photo_studio' &&
        studioSubZoneRef.current === 'stand_zone' &&
        studioCameraTargetRef.current === 'stand';
      const freezePlayerMove = demoTitleActiveRef.current || isOrbitingArmorStand;

      stepPlayerPhysics(
        physicsState,
        {
          moveX: freezePlayerMove ? 0 : worldMoveX,
          moveZ: freezePlayerMove ? 0 : worldMoveZ,
          jumpRequested: freezePlayerMove ? false : jumpReq,
          isLevitating,
          speedMultiplier,
        },
        activeWorldPhysics,
        dt,
      );

      if (physicsState.justLanded && !isLevitating) {
        gameAudio.playLand();
      }

      if (!isLevitating && physicsState.isGrounded && physicsState.moveSpeedNormalized > 0.25) {
        footstepAccum += dt * physicsState.moveSpeedNormalized * speedMultiplier;
        if (footstepAccum > 0.34) {
          footstepAccum = 0;
          gameAudio.playFootstep();
        }
      }

      // Process Combat Attack Input (High Kick or Hand Weapon Swing)
      const activeDummy =
        zone === 'secret_vault' && secretVaultArena ? secretVaultArena.dummyNpc : trainingNpc;
      const npcDist = Math.hypot(
        physicsState.x - activeDummy.position.x,
        physicsState.z - activeDummy.position.z,
      );
      const nearestTrialEnemy =
        zone === 'trial_arena' && trialRealm
          ? trialRealm.getNearestAliveEnemy(physicsState.x, physicsState.z)
          : null;
      const bossStatus =
        zone === 'boss_arena' && bossArena
          ? bossArena.getBossStatus(physicsState.x, physicsState.z)
          : null;
      const nearestReincarnationEnemy =
        zone === 'reincarnation_arena' && reincarnationArena
          ? reincarnationArena.getNearestAliveEnemy(physicsState.x, physicsState.z)
          : null;

      const attackReq = attackTriggerRef.current;
      attackTriggerRef.current = null;
      const hasBowEquipped =
        gearRef.current.arma1?.visualStyle === 'archer_bow' ||
        gearRef.current.arma2?.visualStyle === 'archer_bow';
      const hasRifleEquipped =
        gearRef.current.arma1?.visualStyle === 'gunner_rifle' ||
        gearRef.current.arma2?.visualStyle === 'gunner_rifle';
      const hasRangedWeapon = hasBowEquipped || hasRifleEquipped;

      if (attackReq) {
        const isRangedWeaponAttack = attackReq === 'weapon' && hasRangedWeapon;
        const reincarnationAimRange = isRangedWeaponAttack ? 32.0 : 4.6;
        const trialAimRange = isRangedWeaponAttack ? 26.0 : 4.5;
        const bossAimRange = isRangedWeaponAttack ? 28.0 : 5.4;
        const cemeteryAimRange = isRangedWeaponAttack ? 22.0 : 3.8;
        if (
          zone === 'reincarnation_arena' &&
          nearestReincarnationEnemy &&
          nearestReincarnationEnemy.dist <= reincarnationAimRange
        ) {
          physicsState.facingAngle = Math.atan2(
            nearestReincarnationEnemy.x - physicsState.x,
            nearestReincarnationEnemy.z - physicsState.z,
          );
        } else if (zone === 'trial_arena' && nearestTrialEnemy && nearestTrialEnemy.dist <= trialAimRange) {
          physicsState.facingAngle = Math.atan2(
            nearestTrialEnemy.x - physicsState.x,
            nearestTrialEnemy.z - physicsState.z,
          );
        } else if (zone === 'boss_arena' && bossStatus && bossStatus.alive && bossStatus.dist <= bossAimRange) {
          physicsState.facingAngle = Math.atan2(
            bossStatus.x - physicsState.x,
            bossStatus.z - physicsState.z,
          );
        } else if (zone === 'rescue_arena' && lastRescueNearest && lastRescueNearest.dist <= trialAimRange) {
          physicsState.facingAngle = Math.atan2(
            lastRescueNearest.x - physicsState.x,
            lastRescueNearest.z - physicsState.z,
          );
        } else if ((zone === 'cemetery' || zone === 'secret_vault') && npcDist <= cemeteryAimRange) {
          physicsState.facingAngle = Math.atan2(
            activeDummy.position.x - physicsState.x,
            activeDummy.position.z - physicsState.z,
          );
        }
        const started = elid.triggerAttack(attackReq);
        if (started) {
          if (attackReq === 'kick') {
            gameAudio.playKickSwing();
          } else if (hasBowEquipped) {
            gameAudio.playBowShot();
          } else if (hasRifleEquipped) {
            gameAudio.playRifleShot(elid.isLastRifleShotOneHanded());
          } else {
            const hasWeapon = Boolean(gearRef.current.arma1 || gearRef.current.arma2);
            gameAudio.playWeaponSwing(hasWeapon);
          }
        }
      }

      if (shieldGuardTriggerRef.current) {
        shieldGuardTriggerRef.current = false;
        const guardStarted = elid.triggerShieldGuard();
        if (guardStarted) {
          gameAudio.playShieldBlock(true);
        }
      }

      // Process Active Skill Trigger (Skills 1–3 from Class Books + Skill 4 Reencarnación 3 Ultimate!)
      const skillReq = skillTriggerRef.current;
      skillTriggerRef.current = null;
      if (skillReq) {
        const skillAimRange =
          skillReq.kind === 'eclipse_ultimate' ? 24.0 : hasRangedWeapon ? 32.0 : 8.5;
        let lockedSkillTarget: { x: number; y: number; z: number } | undefined;

        if (
          zone === 'reincarnation_arena' &&
          nearestReincarnationEnemy &&
          nearestReincarnationEnemy.dist <= skillAimRange
        ) {
          lockedSkillTarget = {
            x: nearestReincarnationEnemy.x,
            y: nearestReincarnationEnemy.isBoss ? 1.85 : 1.18,
            z: nearestReincarnationEnemy.z,
          };
        } else if (zone === 'trial_arena' && nearestTrialEnemy && nearestTrialEnemy.dist <= skillAimRange) {
          lockedSkillTarget = {
            x: nearestTrialEnemy.x,
            y: 1.18,
            z: nearestTrialEnemy.z,
          };
        } else if (zone === 'rescue_arena' && lastRescueNearest && lastRescueNearest.dist <= skillAimRange) {
          lockedSkillTarget = {
            x: lastRescueNearest.x,
            y: 1.18,
            z: lastRescueNearest.z,
          };
        } else if (zone === 'boss_arena' && bossStatus && bossStatus.alive && bossStatus.dist <= skillAimRange) {
          lockedSkillTarget = {
            x: bossStatus.x,
            y: 2.25,
            z: bossStatus.z,
          };
        } else if ((zone === 'cemetery' || zone === 'secret_vault') && npcDist <= skillAimRange) {
          lockedSkillTarget = {
            x: activeDummy.position.x,
            y: 1.22,
            z: activeDummy.position.z,
          };
        }

        if (lockedSkillTarget) {
          physicsState.facingAngle = Math.atan2(
            lockedSkillTarget.x - physicsState.x,
            lockedSkillTarget.z - physicsState.z,
          );
        }

        elid.triggerSkill(skillReq, lockedSkillTarget);
        if (skillReq.kind === 'eclipse_ultimate') {
          gameAudio.playQuestComplete();
        } else if (skillReq.kind === 'buff_crit') {
          gameAudio.playEquip(true);
        } else if (hasBowEquipped) {
          gameAudio.playBowShot();
        } else if (hasRifleEquipped) {
          gameAudio.playRifleShot(false);
        } else {
          gameAudio.playWeaponSwing(true);
        }
      }

      // Update Elid 3D rig + animations + wings + dynamic white/crimson halo + combat & skill VFX
      elid.update(dt, elapsed, {
        x: physicsState.x,
        y: physicsState.y,
        z: physicsState.z,
        groundY: physicsState.groundY,
        hoverOffset: physicsState.hoverOffset,
        facingAngle: physicsState.facingAngle,
        moveSpeedNormalized: physicsState.moveSpeedNormalized,
        isGrounded: physicsState.isGrounded,
        isLevitating,
        haloCrimson: haloRedRemainingSec > 0,
        studioLightBg: zone === 'photo_studio',
        speedMultiplier,
        critBuffActive: critBuffActiveRef.current,
        inCombatDanger: recentCombatDanger,
      });

      // Resolve combat hit window against Training NPC, Trial Enemies, Rescue Monsters, Boss, or Reincarnation Arena
      let forceHudFlush = wasHaloRed && haloRedRemainingSec === 0;
      const skillHit = elid.consumePendingSkillHit();
      if (skillHit && skillHit.kind !== 'buff_crit') {
        const atk = playerAtkRef.current;
        const critVal = critChanceRef.current + (critBuffActiveRef.current ? 0.2 : 0);
        const isCrit = critVal > 1 || Math.random() < critVal;
        const critMult = isCrit ? (critVal > 1 ? 1.55 + (critVal - 1) * 0.95 : 1.55) : 1;
        const skillRange =
          skillHit.kind === 'eclipse_ultimate' ? 22.0 : hasRangedWeapon ? 32.0 : 8.5;
        const totalSkillDmg = Math.max(
          20,
          Math.round(atk * 1.48 * skillHit.damageMult * Math.max(1, skillHit.hitCount * 0.68) * critMult),
        );
        // Exact Crit-Scaled Burn Damage per tick (15s burn matching player's real crit strike!)
        const burnPerTick =
          skillHit.burnDamagePerTick ?? Math.max(15, Math.round(atk * 1.48 * 1.55));
        const isAoe = skillHit.kind === 'eclipse_ultimate' || skillHit.kind === 'burn_triple';

        if (skillHit.slowDurationSec) {
          targetSlowTimer = Math.max(targetSlowTimer, skillHit.slowDurationSec);
        }
        if (skillHit.burnDurationSec) {
          targetBurnTimer = skillHit.burnDurationSec;
          targetBurnDps = burnPerTick;
          targetBurnAcc = 0;
        }

        if (zone === 'reincarnation_arena' && reincarnationArena) {
          const rRes = reincarnationArena.applyPlayerHit(
            physicsState.x,
            physicsState.z,
            skillRange,
            totalSkillDmg,
            isCrit,
            {
              aoe: isAoe,
              slowDurationSec: skillHit.slowDurationSec,
              slowFactor: skillHit.slowFactor,
              burnDurationSec: skillHit.burnDurationSec,
              burnDamagePerTick: burnPerTick,
            },
          );
          if (rRes.hitCount > 0) {
            haloRedRemainingSec = 30;
            gameAudio.playHitImpact(false, true);
            const tier = reincarnationArena.getCurrentTier();
            if (rRes.killedRewards.length > 0) {
              const { totalExp, totalGold } = computeKillListRewards(rRes.killedRewards);
              onExpEarnedRef.current?.(totalExp, `Ascensión ${tier}`);
              if (totalGold > 0) onGoldEarnedRef.current?.(totalGold);
            }
            lastHitId += 1;
            lastDamage = totalSkillDmg;
            lastHitCrit = isCrit;
            lastAttackLabel = `✦ ${skillHit.name}`;
            if (rRes.trialCompleted) {
              gameAudio.playQuestComplete();
              onExpEarnedRef.current?.(computeReincCompletionExp(tier), `Reencarnación ${tier}`);
              onReincarnationCompletedRef.current(tier);
            }
            forceHudFlush = true;
          }
        } else if (zone === 'trial_arena' && trialRealm) {
          const res = trialRealm.applyHitToNearest(
            physicsState.x,
            physicsState.z,
            skillRange,
            totalSkillDmg,
            'weapon',
            isCrit,
          );
          if (res.hit) {
            haloRedRemainingSec = 30;
            gameAudio.playHitImpact(false, true);
            lastHitId += 1;
            lastDamage = totalSkillDmg;
            lastHitCrit = isCrit;
            lastAttackLabel = `✦ ${skillHit.name}`;
            if (res.droppedWeapon) onWeaponLootDroppedRef.current(res.droppedWeapon);
            if (res.defeated) {
              gameAudio.playEquip(true);
              const expGain = getMonsterExpReward(res.monsterLevel, playerLevelRef.current, 'normal');
              const goldGain = getMonsterGoldReward(res.monsterLevel, 'normal');
              onExpEarnedRef.current?.(expGain, res.enemyName);
              onGoldEarnedRef.current?.(goldGain);
              onQuestEnemyDefeatedRef.current();
            }
            forceHudFlush = true;
          }
        } else if (zone === 'boss_arena' && bossArena) {
          const res = bossArena.applyHit(
            physicsState.x,
            physicsState.z,
            skillRange,
            totalSkillDmg,
            'weapon',
            isCrit,
          );
          if (res.hit) {
            haloRedRemainingSec = 30;
            gameAudio.playHitImpact(false, true);
            lastHitId += 1;
            lastDamage = totalSkillDmg;
            lastHitCrit = isCrit;
            lastAttackLabel = `✦ ${skillHit.name}`;
            if (res.enteredPhase2) onBossPhase2Ref.current();
            if (res.defeated) {
              gameAudio.playQuestComplete();
              const expGain = getMonsterExpReward(res.bossLevel, playerLevelRef.current, 'boss');
              const goldGain = getMonsterGoldReward(res.bossLevel, 'boss');
              onExpEarnedRef.current?.(expGain, res.bossName);
              onGoldEarnedRef.current?.(goldGain);
              onBossDefeatedRef.current(res.dps);
            }
            forceHudFlush = true;
          }
        } else if (zone === 'rescue_arena' && rescueArena) {
          const res = rescueArena.applyHitToNearest(
            physicsState.x,
            physicsState.z,
            skillRange,
            totalSkillDmg,
            'weapon',
            isCrit,
          );
          if (res.hit) {
            haloRedRemainingSec = 30;
            gameAudio.playHitImpact(false, true);
            lastHitId += 1;
            lastDamage = totalSkillDmg;
            lastHitCrit = isCrit;
            lastAttackLabel = `✦ ${skillHit.name}`;
            if (res.defeated) {
              gameAudio.playEquip(true);
              const expGain = getMonsterExpReward(res.monsterLevel, playerLevelRef.current, 'normal');
              const goldGain = getMonsterGoldReward(res.monsterLevel, 'normal');
              onExpEarnedRef.current?.(expGain, res.enemyName);
              onGoldEarnedRef.current?.(goldGain);
            }
            forceHudFlush = true;
          }
        } else if (npcDist <= skillRange) {
          const dummyRes = activeDummy.applyHit(
            totalSkillDmg,
            physicsState.x,
            physicsState.z,
            'weapon',
            isCrit,
          );
          haloRedRemainingSec = 30;
          gameAudio.playHitImpact(false, true);
          if (dummyRes.defeated) {
            const expGain = getMonsterExpReward(dummyRes.level, playerLevelRef.current, 'training');
            onExpEarnedRef.current?.(expGain, `Pruebas Nv.${dummyRes.level}`);
          }
          lastHitId += 1;
          lastDamage = totalSkillDmg;
          lastHitCrit = isCrit;
          lastAttackLabel = `✦ ${skillHit.name}`;
          forceHudFlush = true;
        }
      }

      // Tick universal 15-second Crit-Scaled Burn DoT & Slow timers on non-reincarnation zones
      if (targetSlowTimer > 0) {
        targetSlowTimer = Math.max(0, targetSlowTimer - dt);
      }
      if (targetBurnTimer > 0 && zone !== 'reincarnation_arena') {
        targetBurnTimer = Math.max(0, targetBurnTimer - dt);
        targetBurnAcc += dt;
        if (targetBurnAcc >= 1.0) {
          targetBurnAcc -= 1.0;
          const bDmg = Math.max(10, Math.round(targetBurnDps));
          if ((zone === 'cemetery' || zone === 'secret_vault') && npcDist <= 16) {
            const burnDummyRes = activeDummy.applyHit(bDmg, physicsState.x, physicsState.z, 'weapon', false);
            if (burnDummyRes.defeated) {
              const expGain = getMonsterExpReward(burnDummyRes.level, playerLevelRef.current, 'training');
              onExpEarnedRef.current?.(expGain, `Pruebas Nv.${burnDummyRes.level}`);
            }
            lastHitId += 1;
            lastDamage = bDmg;
            lastHitCrit = false;
            lastAttackLabel = '🔥 Quemadura';
            forceHudFlush = true;
          } else if (zone === 'boss_arena' && bossArena) {
            const bRes = bossArena.applyHit(physicsState.x, physicsState.z, 24, bDmg, 'weapon', false);
            if (bRes.hit) {
              lastHitId += 1;
              lastDamage = bDmg;
              lastHitCrit = false;
              lastAttackLabel = '🔥 Quemadura';
              if (bRes.defeated) {
                gameAudio.playQuestComplete();
                const expGain = getMonsterExpReward(bRes.bossLevel, playerLevelRef.current, 'boss');
                const goldGain = getMonsterGoldReward(bRes.bossLevel, 'boss');
                onExpEarnedRef.current?.(expGain, bRes.bossName);
                onGoldEarnedRef.current?.(goldGain);
                onBossDefeatedRef.current(bRes.dps);
              }
              forceHudFlush = true;
            }
          } else if (zone === 'trial_arena' && trialRealm) {
            const tRes = trialRealm.applyHitToNearest(physicsState.x, physicsState.z, 22, bDmg, 'weapon', false);
            if (tRes.hit) {
              lastHitId += 1;
              lastDamage = bDmg;
              lastHitCrit = false;
              lastAttackLabel = '🔥 Quemadura';
              if (tRes.droppedWeapon) onWeaponLootDroppedRef.current(tRes.droppedWeapon);
              if (tRes.defeated) {
                const expGain = getMonsterExpReward(tRes.monsterLevel, playerLevelRef.current, 'normal');
                const goldGain = getMonsterGoldReward(tRes.monsterLevel, 'normal');
                onExpEarnedRef.current?.(expGain, tRes.enemyName);
                onGoldEarnedRef.current?.(goldGain);
                onQuestEnemyDefeatedRef.current();
              }
              forceHudFlush = true;
            }
          } else if (zone === 'rescue_arena' && rescueArena) {
            const qRes = rescueArena.applyHitToNearest(physicsState.x, physicsState.z, 22, bDmg, 'weapon', false);
            if (qRes.hit) {
              lastHitId += 1;
              lastDamage = bDmg;
              lastHitCrit = false;
              lastAttackLabel = '🔥 Quemadura';
              if (qRes.defeated) {
                const expGain = getMonsterExpReward(qRes.monsterLevel, playerLevelRef.current, 'normal');
                const goldGain = getMonsterGoldReward(qRes.monsterLevel, 'normal');
                onExpEarnedRef.current?.(expGain, qRes.enemyName);
                onGoldEarnedRef.current?.(goldGain);
              }
              forceHudFlush = true;
            }
          }
        }
      }

      const hit = elid.consumePendingHit();
      if (hit) {
        const atk = playerAtkRef.current;
        const critVal = critChanceRef.current + (critBuffActiveRef.current ? 0.2 : 0);
        const isSuperCrit = critVal > 1;
        const isCrit = isSuperCrit || Math.random() < critVal;
        const critMultiplier = !isCrit
          ? 1
          : isSuperCrit
            ? 1.55 + (critVal - 1) * 0.95
            : 1.55;
        const baseDmg =
          hit.type === 'kick'
            ? atk * 1.18 + 10 + Math.random() * 6
            : hit.hasWeapon
              ? atk * 1.48 + 9 + Math.random() * 8
              : atk * 0.85 + 5 + Math.random() * 4;
        const finalDmg = Math.max(10, Math.round(baseDmg * critMultiplier));

        const rawAttackLabel =
          hit.type === 'kick'
            ? hit.hand === 'right'
              ? 'Patada Alta Der.'
              : 'Patada Alta Izq.'
            : hit.weaponName ?? 'Golpe Ágil';
        const attackLabel = isSuperCrit ? `⚡ SUPER CRÍT · ${rawAttackLabel}` : rawAttackLabel;

        if (hit.isRanged) {
          let tx = physicsState.x + Math.sin(physicsState.facingAngle) * 14.0;
          let ty = physicsState.y + 1.2;
          let tz = physicsState.z + Math.cos(physicsState.facingAngle) * 14.0;
          let lockedOntoEnemy = false;
          if (
            zone === 'reincarnation_arena' &&
            nearestReincarnationEnemy &&
            nearestReincarnationEnemy.dist <= 32.0
          ) {
            tx = nearestReincarnationEnemy.x;
            ty = nearestReincarnationEnemy.isBoss ? 1.85 : 1.18;
            tz = nearestReincarnationEnemy.z;
            lockedOntoEnemy = true;
          } else if (zone === 'trial_arena' && nearestTrialEnemy && nearestTrialEnemy.dist <= 26.0) {
            tx = nearestTrialEnemy.x;
            ty = 1.18;
            tz = nearestTrialEnemy.z;
            lockedOntoEnemy = true;
          } else if (zone === 'rescue_arena' && lastRescueNearest && lastRescueNearest.dist <= 26.0) {
            tx = lastRescueNearest.x;
            ty = 1.18;
            tz = lastRescueNearest.z;
            lockedOntoEnemy = true;
          } else if (zone === 'boss_arena' && bossStatus && bossStatus.alive && bossStatus.dist <= 28.0) {
            tx = bossStatus.x;
            ty = 2.25;
            tz = bossStatus.z;
            lockedOntoEnemy = true;
          } else if ((zone === 'cemetery' || zone === 'secret_vault') && npcDist <= 22.0) {
            tx = activeDummy.position.x;
            ty = 1.22;
            tz = activeDummy.position.z;
            lockedOntoEnemy = true;
          }
          if (lockedOntoEnemy) {
            physicsState.facingAngle = Math.atan2(tx - physicsState.x, tz - physicsState.z);
          }
          if (hit.isRifle) {
            elid.spawnBulletProjectile(tx, ty, tz);
          } else {
            elid.spawnArrowProjectile(tx, ty, tz);
          }
        }

        const trialHitRange = hit.isRanged ? 26.0 : 3.2;
        const bossHitRange = hit.isRanged ? 28.0 : 3.6;
        const cemeteryHitRange = hit.isRanged ? 22.0 : 2.95;

        if (zone === 'trial_arena' && trialRealm) {
          const res = trialRealm.applyHitToNearest(
            physicsState.x,
            physicsState.z,
            trialHitRange,
            finalDmg,
            hit.type,
            isCrit,
          );
          if (res.hit) {
            if (haloRedRemainingSec > 0 || res.defeated) {
              haloRedRemainingSec = 30;
            }
            gameAudio.playHitImpact(hit.type === 'kick', isCrit);
            lastHitId += 1;
            lastDamage = finalDmg;
            lastHitCrit = isCrit;
            const trialExpGain = res.defeated
              ? getMonsterExpReward(res.monsterLevel, playerLevelRef.current, 'normal')
              : 0;
            lastAttackLabel = res.defeated
              ? `¡${res.enemyName} derrotado! (+${trialExpGain} EXP)`
              : res.rallyTriggered
                ? '¡5% HP! ¡Retroceden!'
                : attackLabel;
            if (res.rallyTriggered) {
              gameAudio.playEnemyRally();
              onEnemyRallyRef.current();
            }
            if (res.droppedWeapon) {
              onWeaponLootDroppedRef.current(res.droppedWeapon);
            }
            if (res.defeated) {
              gameAudio.playEquip(true);
              const goldGain = getMonsterGoldReward(res.monsterLevel, 'normal');
              onExpEarnedRef.current?.(trialExpGain, res.enemyName);
              onGoldEarnedRef.current?.(goldGain);
              onQuestEnemyDefeatedRef.current();
            }
            forceHudFlush = true;
          }
        } else if (zone === 'rescue_arena' && rescueArena) {
          const res = rescueArena.applyHitToNearest(
            physicsState.x,
            physicsState.z,
            trialHitRange,
            finalDmg,
            hit.type,
            isCrit,
          );
          if (res.hit) {
            if (haloRedRemainingSec > 0 || res.defeated) {
              haloRedRemainingSec = 30;
            }
            gameAudio.playHitImpact(hit.type === 'kick', isCrit);
            lastHitId += 1;
            lastDamage = finalDmg;
            lastHitCrit = isCrit;
            const rescueExpGain = res.defeated
              ? getMonsterExpReward(res.monsterLevel, playerLevelRef.current, 'normal')
              : 0;
            lastAttackLabel = res.defeated
              ? `¡${res.enemyName} derrotado! (+${rescueExpGain} EXP)`
              : attackLabel;
            if (res.defeated) {
              gameAudio.playEquip(true);
              const goldGain = getMonsterGoldReward(res.monsterLevel, 'normal');
              onExpEarnedRef.current?.(rescueExpGain, res.enemyName);
              onGoldEarnedRef.current?.(goldGain);
            }
            forceHudFlush = true;
          }
        } else if (zone === 'boss_arena' && bossArena) {
          const res = bossArena.applyHit(
            physicsState.x,
            physicsState.z,
            bossHitRange,
            finalDmg,
            hit.type,
            isCrit,
          );
          if (res.hit) {
            if (haloRedRemainingSec > 0 || res.defeated) {
              haloRedRemainingSec = 30;
            }
            gameAudio.playHitImpact(hit.type === 'kick', isCrit);
            lastHitId += 1;
            lastDamage = finalDmg;
            lastHitCrit = isCrit;
            const bossExpGain = res.defeated
              ? getMonsterExpReward(res.bossLevel, playerLevelRef.current, 'boss')
              : 0;
            lastAttackLabel = res.defeated
              ? `¡COLOSO DERROTADO! (+${bossExpGain} EXP)`
              : res.enteredPhase2
                ? '¡FASE 2 · FURIA ABISAL!'
                : attackLabel;
            if (res.enteredPhase2) {
              gameAudio.playEnemyRally();
              onBossPhase2Ref.current();
            }
            if (res.defeated) {
              gameAudio.playQuestComplete();
              const goldGain = getMonsterGoldReward(res.bossLevel, 'boss');
              onExpEarnedRef.current?.(bossExpGain, res.bossName);
              onGoldEarnedRef.current?.(goldGain);
              onBossDefeatedRef.current(res.dps);
            }
            forceHudFlush = true;
          }
        } else if (zone === 'reincarnation_arena' && reincarnationArena) {
          const rRange = hit.isRanged ? 32.0 : 3.8;
          const rRes = reincarnationArena.applyPlayerHit(
            physicsState.x,
            physicsState.z,
            rRange,
            finalDmg,
            isCrit,
          );
          if (rRes.hitCount > 0) {
            if (haloRedRemainingSec > 0 || rRes.killedCount > 0) {
              haloRedRemainingSec = 30;
            }
            gameAudio.playHitImpact(hit.type === 'kick', isCrit);
            const tier = reincarnationArena.getCurrentTier();
            let killExpTotal = 0;
            if (rRes.killedRewards.length > 0) {
              const { totalExp, totalGold } = computeKillListRewards(rRes.killedRewards);
              killExpTotal = totalExp;
              onExpEarnedRef.current?.(totalExp, `Ascensión ${tier}`);
              if (totalGold > 0) onGoldEarnedRef.current?.(totalGold);
            }
            lastHitId += 1;
            lastDamage = finalDmg;
            lastHitCrit = isCrit;
            lastAttackLabel = rRes.waveCleared
              ? `¡Oleada despejada! (+${killExpTotal} EXP)`
              : killExpTotal > 0
                ? `+${killExpTotal} EXP · ${attackLabel}`
                : attackLabel;
            if (rRes.trialCompleted) {
              gameAudio.playQuestComplete();
              onExpEarnedRef.current?.(computeReincCompletionExp(tier), `Reencarnación ${tier}`);
              onReincarnationCompletedRef.current(tier);
            }
            forceHudFlush = true;
          }
        } else if (npcDist <= cemeteryHitRange) {
          const dummyRes = activeDummy.applyHit(
            finalDmg,
            physicsState.x,
            physicsState.z,
            hit.type,
            isCrit,
          );
          if (haloRedRemainingSec > 0 || dummyRes.defeated) {
            haloRedRemainingSec = 30;
          }
          gameAudio.playHitImpact(hit.type === 'kick', isCrit);
          const dummyExpGain = dummyRes.defeated
            ? getMonsterExpReward(dummyRes.level, playerLevelRef.current, 'training')
            : 0;
          if (dummyRes.defeated) {
            onExpEarnedRef.current?.(dummyExpGain, `Pruebas Nv.${dummyRes.level}`);
          }

          lastHitId += 1;
          lastDamage = finalDmg;
          lastHitCrit = isCrit;
          lastAttackLabel = dummyRes.defeated
            ? `¡Muñeco derrotado! (+${dummyExpGain} EXP)`
            : attackLabel;
          forceHudFlush = true;
        }
      }

      // Zone-specific NPC, world & portal updates
      const nearChest = false;
      let nearMerchant = false;
      let nearClassMaster = false;
      let nearMissionGiver = false;
      let nearTechVendor = false;
      let nearReincarnationNpc: ReincarnationTier | null = null;
      let nearClassVendor: PlayableClassId | null = null;
      let nearPortal = false;
      let nearBossPortal = false;
      let nearSecretAltar = false;
      let nearSecretPortal = false;
      let nearVaultNpc: SecretVaultNpcId | null = null;
      let nearPhotoPortal = false;
      let nearSoloZonePortal = false;
      let nearArmorStand = false;
      let rescueSnapshot: PlayerHudSnapshot['rescue'] = undefined;
      let reincarnationSnapshot: PlayerHudSnapshot['reincarnation'] = undefined;
      let reincarnationFocusedTarget: PlayerHudSnapshot['targetNpc'] | null = null;

      if (zone === 'cemetery') {
        trainingNpc.update(dt, elapsed, physicsState.x, physicsState.z);
        world.animatedPads.forEach((pad, idx) => {
          pad.rotation.y = elapsed * (idx % 2 === 0 ? 0.35 : -0.35);
        });
        world.update(elapsed);

        let closestReincDist = 2.15;
        for (let i = 0; i < reincarnationNpcs.length; i++) {
          const rNpc = reincarnationNpcs[i];
          const rDist = Math.hypot(
            physicsState.x - rNpc.position.x,
            physicsState.z - rNpc.position.z,
          );
          if (rDist <= closestReincDist) {
            closestReincDist = rDist;
            nearReincarnationNpc = rNpc.tier;
          }
          rNpc.update(
            dt,
            elapsed,
            physicsState.x,
            physicsState.z,
            completedReincarnationsRef.current.includes(rNpc.tier),
          );
        }

        const merchantDist = Math.hypot(
          physicsState.x - world.physics.merchantPosition.x,
          physicsState.z - world.physics.merchantPosition.z,
        );
        nearMerchant = merchantDist <= 1.78;
        merchantNpc.update(dt, elapsed, physicsState.x, physicsState.z, nearMerchant);

        const masterDist = Math.hypot(
          physicsState.x - world.physics.classMasterPosition.x,
          physicsState.z - world.physics.classMasterPosition.z,
        );
        nearClassMaster = masterDist <= 1.78;
        const q = activeQuestRef.current;
        const questStatus = !q
          ? hasCompletedClassQuestRef.current
            ? 'completed'
            : 'none'
          : q.progress >= q.target
            ? 'ready'
            : 'in_progress';
        classMasterNpc.update(
          dt,
          elapsed,
          physicsState.x,
          physicsState.z,
          nearClassMaster,
          questStatus,
        );

        const missionDist = Math.hypot(
          physicsState.x - missionGiverPos.x,
          physicsState.z - missionGiverPos.z,
        );
        nearMissionGiver = missionDist <= 1.85;
        missionGiverNpc.update(
          dt,
          elapsed,
          physicsState.x,
          physicsState.z,
          nearMissionGiver,
          rescueMissionStatusRef.current,
        );

        const techDist = Math.hypot(
          physicsState.x - techVendorPos.x,
          physicsState.z - techVendorPos.z,
        );
        nearTechVendor = techDist <= 1.95;
        techVendorNpc.update(dt, elapsed, physicsState.x, physicsState.z, nearTechVendor);

        let closestVendorDist = 1.92;
        for (let i = 0; i < classVendorNpcs.length; i++) {
          const vendor = classVendorNpcs[i];
          const vDist = Math.hypot(
            physicsState.x - vendor.position.x,
            physicsState.z - vendor.position.z,
          );
          const isNearV = vDist <= 1.92;
          if (isNearV && vDist < closestVendorDist) {
            closestVendorDist = vDist;
            nearClassVendor = vendor.classId;
          }
          vendor.update(dt, elapsed, physicsState.x, physicsState.z, isNearV);
        }

        if (cemeteryPortal.isActive()) {
          const portalDist = Math.hypot(
            physicsState.x - world.physics.portalPosition.x,
            physicsState.z - world.physics.portalPosition.z,
          );
          nearPortal = portalDist <= 1.65;
          cemeteryPortal.update(dt, elapsed, nearPortal);
        }

        if (bossPortal.isActive()) {
          const bDist = Math.hypot(
            physicsState.x - bossPortalPos.x,
            physicsState.z - bossPortalPos.z,
          );
          nearBossPortal = bDist <= 1.75;
          bossPortal.update(dt, elapsed, nearBossPortal);
        }

        const secretDist = Math.hypot(
          physicsState.x - secretAltarPos.x,
          physicsState.z - secretAltarPos.z,
        );
        const nearSecretSpot = secretDist <= 2.35;
        nearSecretAltar = !secretPortalUnlockedRef.current && nearSecretSpot;
        nearSecretPortal = secretPortalUnlockedRef.current && nearSecretSpot;
        secretAltarPortal.update(dt, elapsed, nearSecretSpot);

        const photoDist = Math.hypot(
          physicsState.x - photoPortalPos.x,
          physicsState.z - photoPortalPos.z,
        );
        nearPhotoPortal = photoDist <= 2.35;
        photoPortal.update(dt, elapsed, nearPhotoPortal);
      } else if (zone === 'secret_vault') {
        if (secretVaultArena) {
          const retDist = Math.hypot(
            physicsState.x - secretVaultArena.returnPortalPosition.x,
            physicsState.z - secretVaultArena.returnPortalPosition.z,
          );
          nearSecretPortal = retDist <= 2.35;
          nearVaultNpc = secretVaultArena.getNearestNpc(physicsState.x, physicsState.z, 2.55);
          secretVaultArena.update(dt, elapsed, physicsState.x, physicsState.z, nearSecretPortal);
        }
      } else if (zone === 'photo_studio') {
        if (photoStudioArena) {
          if (studioSubZoneRef.current === 'stand_zone') {
            const retDist = Math.hypot(
              physicsState.x - photoStudioArena.returnPortalPosition.x,
              physicsState.z - photoStudioArena.returnPortalPosition.z,
            );
            nearPhotoPortal = retDist <= 2.4;
            const soloDist = Math.hypot(
              physicsState.x - photoStudioArena.soloZonePortalPosition.x,
              physicsState.z - photoStudioArena.soloZonePortalPosition.z,
            );
            nearSoloZonePortal = soloDist <= 2.4;
            const standDist = Math.hypot(
              physicsState.x - photoStudioArena.armorStandPosition.x,
              physicsState.z - photoStudioArena.armorStandPosition.z,
            );
            nearArmorStand = standDist <= 2.9;
            photoStudioArena.update(dt, elapsed, nearPhotoPortal, nearSoloZonePortal);
          }
        }
      }

      const handleIncomingEnemyHit = (
        rawDamage: number,
        attackerName: string,
        isGroupAttack: boolean,
      ) => {
        if (rawDamage <= 0) return;
        if (elid.isShieldBlocking()) {
          const defPower = Math.max(1, Math.round(playerDefRef.current));
          const blocked = Math.min(rawDamage, defPower);
          const remaining = Math.max(0, Math.round(rawDamage - blocked));
          elid.triggerBlockImpact();
          gameAudio.playShieldBlock(remaining === 0);
          onShieldBlockedRef.current?.(blocked, remaining, attackerName);
          if (remaining > 0) {
            onPlayerDamagedRef.current(remaining, attackerName, isGroupAttack);
          }
          return;
        }
        gameAudio.playPlayerDamaged();
        onPlayerDamagedRef.current(rawDamage, attackerName, isGroupAttack);
      };

      if (zone === 'boss_arena' && bossArena) {
        const retDist = Math.hypot(
          physicsState.x - bossArena.returnPortal.position.x,
          physicsState.z - bossArena.returnPortal.position.z,
        );
        nearBossPortal = retDist <= 1.75;
        const bossTick = bossArena.update(
          dt,
          elapsed,
          physicsState.x,
          physicsState.y,
          physicsState.z,
          nearBossPortal,
        );
        if (bossTick.playerDamageTaken > 0) {
          handleIncomingEnemyHit(
            bossTick.playerDamageTaken,
            bossTick.attackerName,
            bossTick.attackKind === 'shockwave',
          );
        }
      } else if (zone === 'rescue_arena' && rescueArena) {
        const retDist = Math.hypot(
          physicsState.x - rescueArena.returnPortal.position.x,
          physicsState.z - rescueArena.returnPortal.position.z,
        );
        nearPortal = retDist <= 1.75;
        const rescueTick = rescueArena.update(
          dt,
          elapsed,
          physicsState.x,
          physicsState.z,
          physicsState.facingAngle,
          nearPortal,
        );
        lastRescueNearest = rescueTick.nearestMonster;
        rescueSnapshot = {
          monstersAlive: rescueTick.monstersAlive,
          monstersTotal: rescueTick.monstersTotal,
          allyProtected: rescueTick.allyProtected,
          canTalkToAlly: rescueTick.monstersAlive === 0 && rescueTick.nearAlly,
        };
        if (rescueTick.playerDamage > 0) {
          handleIncomingEnemyHit(rescueTick.playerDamage, 'Acechador Sombrío', false);
        }
        if (rescueTick.allyJustProtected) {
          onRescueAllyProtectedRef.current();
          forceHudFlush = true;
        }
        if (rescueTick.allMonstersJustDefeated) {
          gameAudio.playQuestComplete();
          onRescueAllDefeatedRef.current();
          forceHudFlush = true;
        }
      } else if (zone === 'reincarnation_arena' && reincarnationArena) {
        const rTick = reincarnationArena.update(
          dt,
          elapsed,
          physicsState.x,
          physicsState.z,
          true,
          hasRangedWeapon,
        );
        nearPortal = rTick.nearReturnPortal;
        reincarnationSnapshot = rTick.hud;
        reincarnationFocusedTarget = rTick.focusedEnemyHud;
        if (rTick.playerDamageTaken > 0) {
          handleIncomingEnemyHit(
            rTick.playerDamageTaken,
            `Ascensión ${rTick.hud.tier}`,
            false,
          );
        }
        if (rTick.burnTicksDamage > 0) {
          if (rTick.burnKilledRewards.length > 0) {
            const tier = rTick.hud.tier;
            const { totalExp, totalGold } = computeKillListRewards(rTick.burnKilledRewards);
            onExpEarnedRef.current?.(totalExp, `Ascensión ${tier}`);
            if (totalGold > 0) onGoldEarnedRef.current?.(totalGold);
          }
          lastHitId += 1;
          lastDamage = rTick.burnTicksDamage;
          lastHitCrit = false;
          lastAttackLabel = '🔥 Quemadura';
          forceHudFlush = true;
        }
        if (rTick.trialCompletedNow) {
          gameAudio.playQuestComplete();
          const tier = rTick.hud.tier;
          onExpEarnedRef.current?.(computeReincCompletionExp(tier), `Reencarnación ${tier}`);
          onReincarnationCompletedRef.current(tier);
          forceHudFlush = true;
        }
      } else if (zone === 'trial_arena' && trialRealm) {
        const retDist = Math.hypot(
          physicsState.x - trialRealm.returnPortal.position.x,
          physicsState.z - trialRealm.returnPortal.position.z,
        );
        nearPortal = retDist <= 1.65;
        const trialTick = trialRealm.update(dt, elapsed, physicsState.x, physicsState.z, nearPortal);
        if (trialTick.playerDamageTaken > 0) {
          handleIncomingEnemyHit(
            trialTick.playerDamageTaken,
            trialTick.attackerName,
            trialTick.isGroupAttackHit,
          );
        }
        if (trialTick.collectedWeaponDrop) {
          gameAudio.playEquip(true);
          onWeaponLootCollectedRef.current(trialTick.collectedWeaponDrop);
        }
      }

      // Proximity-based eerie gothic battle background soundtrack & combat-danger tracking per scenario
      let battleAudioIntensity = 0;
      let bossPhase2Active = false;
      recentCombatDanger = false;
      if (zone === 'cemetery') {
        const npcStatus = trainingNpc.getStatus();
        if (!npcStatus.isRespawning && npcDist < 6.4) {
          battleAudioIntensity = Math.min(1, Math.max(0.25, (6.4 - npcDist) / 4.2));
        }
      } else if (zone === 'trial_arena') {
        if (nearestTrialEnemy && nearestTrialEnemy.dist < 10.5) {
          battleAudioIntensity = Math.min(1, Math.max(0.35, (10.5 - nearestTrialEnemy.dist) / 6.5));
          recentCombatDanger = nearestTrialEnemy.dist < 8.8;
        }
      } else if (zone === 'rescue_arena') {
        if (lastRescueNearest && lastRescueNearest.dist < 14.0) {
          battleAudioIntensity = Math.min(1, Math.max(0.4, (14.0 - lastRescueNearest.dist) / 8.0));
          recentCombatDanger = lastRescueNearest.dist < 10.5;
        }
      } else if (zone === 'reincarnation_arena') {
        if (reincarnationSnapshot && !reincarnationSnapshot.completed) {
          battleAudioIntensity = 0.72;
          bossPhase2Active = reincarnationSnapshot.tier === 3 && reincarnationSnapshot.wave >= 4;
          recentCombatDanger = reincarnationSnapshot.enemiesAlive > 0;
        }
      } else if (zone === 'boss_arena') {
        if (bossStatus && bossStatus.alive && bossStatus.dist < 14.5) {
          battleAudioIntensity = Math.min(1, Math.max(0.45, (14.5 - bossStatus.dist) / 8.5));
          bossPhase2Active = bossStatus.phase === 2;
          recentCombatDanger = bossStatus.dist < 14.0;
        }
      }
      const audioZone =
        zone === 'rescue_arena' || zone === 'reincarnation_arena'
          ? 'trial_arena'
          : zone === 'secret_vault' || zone === 'photo_studio'
            ? 'cemetery'
            : zone;
      gameAudio.updateBattleAmbience(audioZone, battleAudioIntensity, bossPhase2Active);

      // Gentle cinematic demo title orbit while title overlay is open
      if (demoTitleActiveRef.current) {
        cameraYaw += dt * 0.24;
        cameraPitch = THREE.MathUtils.damp(cameraPitch, 0.28, 4, dt);
      } else if (faceAlignRequestedRef.current && zoomModeRef.current === 'close') {
        let yawDiff = physicsState.facingAngle - cameraYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        cameraYaw += yawDiff * (1 - Math.exp(-6.5 * dt));
        cameraPitch = THREE.MathUtils.damp(cameraPitch, 0.14, 6.5, dt);
      }

      const isFaceCloseUp = zoomModeRef.current === 'close';
      if (zone !== 'photo_studio') {
        studioZoomTarget = 1.0;
        studioZoomCurrent = 1.0;
      } else {
        studioZoomCurrent = THREE.MathUtils.damp(studioZoomCurrent, studioZoomTarget, 10, dt);
      }

      const baseCamRadius = isFaceCloseUp ? 2.85 : zoomModeRef.current === 'far' ? 10.2 : 6.4;
      const camRadius =
        zone === 'photo_studio'
          ? THREE.MathUtils.clamp(
              (isOrbitingArmorStand && !isFaceCloseUp && zoomModeRef.current === 'medium'
                ? 4.6
                : baseCamRadius) * studioZoomCurrent,
              1.65,
              14.5,
            )
          : baseCamRadius;
      const horizDist = camRadius * Math.cos(cameraPitch);
      const vertHeight = camRadius * Math.sin(cameraPitch);

      if (isOrbitingArmorStand && photoStudioArena) {
        const standHover = photoStudioArena.getStandHoverOffset();
        _camTarget.set(
          photoStudioArena.armorStandPosition.x,
          standHover + (isFaceCloseUp ? 1.46 : 1.15),
          photoStudioArena.armorStandPosition.z,
        );
      } else {
        _camTarget.set(
          physicsState.x,
          physicsState.y + physicsState.hoverOffset + (isFaceCloseUp ? 1.44 : 1.12),
          physicsState.z,
        );
      }

      if (!camTargetInitialized) {
        _smoothCamTarget.copy(_camTarget);
        camTargetInitialized = true;
      } else {
        _smoothCamTarget.x = THREE.MathUtils.damp(_smoothCamTarget.x, _camTarget.x, 9, dt);
        _smoothCamTarget.y = THREE.MathUtils.damp(_smoothCamTarget.y, _camTarget.y, 9, dt);
        _smoothCamTarget.z = THREE.MathUtils.damp(_smoothCamTarget.z, _camTarget.z, 9, dt);
      }

      _desiredCamPos.set(
        _smoothCamTarget.x + Math.sin(cameraYaw) * horizDist,
        Math.max(0.28, _smoothCamTarget.y + vertHeight),
        _smoothCamTarget.z + Math.cos(cameraYaw) * horizDist,
      );

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 8, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 8, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 8, dt);
      camera.lookAt(_smoothCamTarget);

      renderer.render(scene, camera);
      if (!firstFrameLogged) {
        firstFrameLogged = true;
        window.__logBootEvent?.(
          '10_first_frame_rendered',
          `totalInitMs=${Math.round(performance.now() - sceneStartMs)}`,
        );
      }

      // Throttled HUD sync
      hudAccum += dt;
      if (forceHudFlush || hudAccum >= 0.08) {
        hudAccum = 0;
        const liveBoss =
          zone === 'boss_arena' && bossArena
            ? bossArena.getBossStatus(physicsState.x, physicsState.z)
            : null;
        const targetSnapshot =
          zone === 'reincarnation_arena'
            ? reincarnationFocusedTarget
              ? {
                  ...reincarnationFocusedTarget,
                  lastHitId,
                  lastDamage,
                  lastAttackLabel,
                  isCrit: lastHitCrit,
                }
              : {
                  name: 'Arena de Ascensión despejada',
                  hp: 0,
                  maxHp: 1,
                  inRange: false,
                  isRespawning: false,
                  lastHitId,
                  lastDamage,
                  lastAttackLabel,
                  isCrit: lastHitCrit,
                }
            : zone === 'boss_arena' && liveBoss
              ? {
                  name: liveBoss.alive ? liveBoss.name : 'Coloso Abisal derrotado',
                  hp: liveBoss.hp,
                  maxHp: liveBoss.maxHp,
                  inRange: true,
                  isRespawning: false,
                  lastHitId,
                  lastDamage,
                  lastAttackLabel,
                  isCrit: lastHitCrit,
                  slowedSec: targetSlowTimer > 0.05 ? Math.ceil(targetSlowTimer) : undefined,
                  burningSec: targetBurnTimer > 0.05 ? Math.ceil(targetBurnTimer) : undefined,
                }
              : zone === 'trial_arena'
                ? nearestTrialEnemy
                  ? {
                      name: nearestTrialEnemy.name,
                      hp: nearestTrialEnemy.hp,
                      maxHp: nearestTrialEnemy.maxHp,
                      inRange: nearestTrialEnemy.dist <= 6.2,
                      isRespawning: false,
                      lastHitId,
                      lastDamage,
                      lastAttackLabel,
                      isCrit: lastHitCrit,
                      slowedSec: targetSlowTimer > 0.05 ? Math.ceil(targetSlowTimer) : undefined,
                      burningSec: targetBurnTimer > 0.05 ? Math.ceil(targetBurnTimer) : undefined,
                    }
                  : {
                      name: 'Cripta despejada',
                      hp: 0,
                      maxHp: 1,
                      inRange: false,
                      isRespawning: false,
                      lastHitId,
                      lastDamage,
                      lastAttackLabel,
                      isCrit: lastHitCrit,
                    }
                : zone === 'rescue_arena'
                  ? lastRescueNearest
                    ? {
                        name: lastRescueNearest.name,
                        hp: lastRescueNearest.hp,
                        maxHp: lastRescueNearest.maxHp,
                        inRange: lastRescueNearest.dist <= 6.8,
                        isRespawning: false,
                        lastHitId,
                        lastDamage,
                        lastAttackLabel,
                        isCrit: lastHitCrit,
                        slowedSec: targetSlowTimer > 0.05 ? Math.ceil(targetSlowTimer) : undefined,
                        burningSec: targetBurnTimer > 0.05 ? Math.ceil(targetBurnTimer) : undefined,
                      }
                    : {
                        name: 'Escudero Aldric a salvo',
                        hp: 0,
                        maxHp: 1,
                        inRange: false,
                        isRespawning: false,
                        lastHitId,
                        lastDamage,
                        lastAttackLabel,
                        isCrit: lastHitCrit,
                      }
                  : (() => {
                      const npcStatus = activeDummy.getStatus();
                      return {
                        name: npcStatus.name,
                        hp: npcStatus.hp,
                        maxHp: npcStatus.maxHp,
                        inRange: npcDist <= 4.2,
                        isRespawning: npcStatus.isRespawning,
                        lastHitId,
                        lastDamage,
                        lastAttackLabel,
                        isCrit: lastHitCrit,
                        slowedSec: targetSlowTimer > 0.05 ? Math.ceil(targetSlowTimer) : undefined,
                        burningSec: targetBurnTimer > 0.05 ? Math.ceil(targetBurnTimer) : undefined,
                      };
                    })();

        onHudUpdateRef.current({
          name: 'Elid',
          level: 1,
          hp: maxHpRef.current,
          maxHp: maxHpRef.current,
          sp: maxSpRef.current,
          maxSp: maxSpRef.current,
          expPercent: 0,
          isGrounded: physicsState.isGrounded,
          isLevitating,
          haloCrimson: haloRedRemainingSec > 0,
          nearChest,
          nearMerchant,
          nearClassMaster,
          nearMissionGiver,
          nearTechVendor,
          nearReincarnationNpc,
          nearClassVendor,
          nearPortal,
          nearBossPortal,
          nearSecretAltar,
          nearSecretPortal,
          nearVaultNpc,
          nearPhotoPortal,
          nearSoloZonePortal,
          nearArmorStand,
          currentZone: zone,
          trialEnemiesAlive: zone === 'trial_arena' && trialRealm ? trialRealm.getAliveCount() : 0,
          bossPhase: liveBoss ? liveBoss.phase : 1,
          bossDefeated: liveBoss ? !liveBoss.alive : false,
          bossDps: liveBoss ? liveBoss.dps : 0,
          rescue: rescueSnapshot,
          reincarnation: reincarnationSnapshot,
          chestOpened: false,
          position: { x: physicsState.x, y: physicsState.y, z: physicsState.z },
          targetNpc: targetSnapshot,
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      discardActiveVideo = true;
      if (activeVideoRecorder && activeVideoRecorder.state !== 'inactive') {
        try {
          activeVideoRecorder.stop();
        } catch {
          // ignore cleanup stop error
        }
      }
      stopStreamTracks();
      videoRecorderImplRef.current = null;
      performCanvasCaptureRef.current = null;
      syncStudioSubZoneRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('wheel', onWheel);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      gameAudio.stopBattleAmbience();
      elid.dispose();
      trainingNpc.dispose();
      merchantNpc.dispose();
      classMasterNpc.dispose();
      missionGiverNpc.dispose();
      techVendorNpc.dispose();
      reincarnationNpcs.forEach((n) => n.dispose());
      classVendorNpcs.forEach((v) => v.dispose());
      cemeteryPortal.dispose();
      bossPortal.dispose();
      secretAltarPortal.dispose();
      photoPortal.dispose();
      trialRealm?.dispose();
      bossArena?.dispose();
      rescueArena?.dispose();
      reincarnationArena?.dispose();
      secretVaultArena?.dispose();
      photoStudioArena?.dispose();
      world.disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [joystickRef, jumpTriggerRef, attackTriggerRef, skillTriggerRef, rendererResetKey]);

  return (
    <div className="w-full h-full relative">
      <div ref={mountRef} className="w-full h-full relative" />
      {(webglError || webglRecovering) && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0e121c]/95 text-amber-100 p-6 text-center">
          <div className="max-w-sm rounded-xl border border-amber-400/40 bg-[#141a2b] p-5 space-y-3 shadow-2xl">
            <h2 className="font-display text-lg font-bold text-amber-200">
              {webglRecovering ? 'Recuperando gráficos 3D...' : 'Vista 3D suspendida'}
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {webglRecovering
                ? 'El dispositivo pausó temporalmente la memoria gráfica WebGL. Tu progreso local sigue a salvo.'
                : 'No se pudo iniciar el contexto gráfico WebGL en este intento. Tu progreso local está protegido.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setWebglError(false);
                setWebglRecovering(false);
                setRendererResetKey((k) => k + 1);
              }}
              className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
            >
              Reiniciar vista 3D
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
