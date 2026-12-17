import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getReencarnacionTier } from '../data/items';
import { gameAudio } from '../game/audio';
import { createBossArena } from '../game/bossArena';
import { createJotanaCharacter } from '../game/character';
import { createTreasureChest } from '../game/chest';
import { createClassMasterNpc } from '../game/classMasterNpc';
import { createClassVendorNpc } from '../game/classVendorNpc';
import { createMerchantNpc } from '../game/merchantNpc';
import { createMissionGiverNpc } from '../game/missionGiverNpc';
import { PlayerPhysicsState, stepPlayerPhysics } from '../game/physics';
import { createDimensionalPortal, createTrialRealm } from '../game/portalAndTrialRealm';
import { createRescueArena } from '../game/rescueArena';
import { createTrainingNpc } from '../game/trainingNpc';
import { buildSanctuaryWorld } from '../game/world';
import {
  AttackType,
  ClassQuestState,
  EquippedGear,
  GameItem,
  PlayableClassId,
  PlayerHudSnapshot,
  RescueMissionStatus,
  WorldZone,
} from '../types/game';

interface GameCanvasProps {
  equippedGear: EquippedGear;
  chestOpened: boolean;
  activeQuest: ClassQuestState | null;
  rescueMissionStatus: RescueMissionStatus;
  hasCompletedClassQuest: boolean;
  alreadyOwnsClassWeapon: boolean;
  currentZone: WorldZone;
  joystickRef: { current: { x: number; y: number } };
  jumpTriggerRef: { current: boolean };
  attackTriggerRef: { current: AttackType | null };
  cameraZoomMode: 'close' | 'medium' | 'far';
  onHudUpdate: (snapshot: PlayerHudSnapshot) => void;
  onChestTap: () => void;
  onMerchantTap: () => void;
  onClassMasterTap: () => void;
  onMissionGiverTap: () => void;
  onClassVendorTap: (classId: PlayableClassId) => void;
  onPortalInteract: () => void;
  onBossPortalInteract: () => void;
  onQuestEnemyDefeated: () => void;
  onEnemyRally: () => void;
  onBossPhase2: () => void;
  onBossDefeated: (dps: number) => void;
  onRescueAllyProtected: () => void;
  onRescueAllDefeated: () => void;
  onRescueAllyTap: () => void;
  onPlayerDamaged: (rawDamage: number, attackerName: string, isGroupAttack: boolean) => void;
  onWeaponLootDropped: (item: GameItem) => void;
  onWeaponLootCollected: (item: GameItem) => void;
  onGoldEarned?: (amount: number) => void;
  bossResetTrigger: number;
  maxHp: number;
  maxSp: number;
  playerAtk: number;
  moveSpeed: number;
  critChance: number;
}

const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();

export function GameCanvas({
  equippedGear,
  chestOpened,
  activeQuest,
  rescueMissionStatus,
  hasCompletedClassQuest,
  alreadyOwnsClassWeapon,
  currentZone,
  joystickRef,
  jumpTriggerRef,
  attackTriggerRef,
  cameraZoomMode,
  onHudUpdate,
  onChestTap,
  onMerchantTap,
  onClassMasterTap,
  onMissionGiverTap,
  onClassVendorTap,
  onPortalInteract,
  onBossPortalInteract,
  onQuestEnemyDefeated,
  onEnemyRally,
  onBossPhase2,
  onBossDefeated,
  onRescueAllyProtected,
  onRescueAllDefeated,
  onRescueAllyTap,
  onPlayerDamaged,
  onWeaponLootDropped,
  onWeaponLootCollected,
  onGoldEarned,
  bossResetTrigger,
  maxHp,
  maxSp,
  playerAtk,
  moveSpeed,
  critChance,
}: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  const gearRef = useRef(equippedGear);
  const chestOpenedRef = useRef(chestOpened);
  const activeQuestRef = useRef(activeQuest);
  const rescueMissionStatusRef = useRef(rescueMissionStatus);
  const hasCompletedClassQuestRef = useRef(hasCompletedClassQuest);
  const alreadyOwnsClassWeaponRef = useRef(alreadyOwnsClassWeapon);
  const currentZoneRef = useRef(currentZone);
  const zoomModeRef = useRef(cameraZoomMode);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onChestTapRef = useRef(onChestTap);
  const onMerchantTapRef = useRef(onMerchantTap);
  const onClassMasterTapRef = useRef(onClassMasterTap);
  const onMissionGiverTapRef = useRef(onMissionGiverTap);
  const onClassVendorTapRef = useRef(onClassVendorTap);
  const onPortalInteractRef = useRef(onPortalInteract);
  const onBossPortalInteractRef = useRef(onBossPortalInteract);
  const onQuestEnemyDefeatedRef = useRef(onQuestEnemyDefeated);
  const onEnemyRallyRef = useRef(onEnemyRally);
  const onBossPhase2Ref = useRef(onBossPhase2);
  const onBossDefeatedRef = useRef(onBossDefeated);
  const onRescueAllyProtectedRef = useRef(onRescueAllyProtected);
  const onRescueAllDefeatedRef = useRef(onRescueAllDefeated);
  const onRescueAllyTapRef = useRef(onRescueAllyTap);
  const onPlayerDamagedRef = useRef(onPlayerDamaged);
  const onWeaponLootDroppedRef = useRef(onWeaponLootDropped);
  const onWeaponLootCollectedRef = useRef(onWeaponLootCollected);
  const onGoldEarnedRef = useRef(onGoldEarned);
  const maxHpRef = useRef(maxHp);
  const maxSpRef = useRef(maxSp);
  const playerAtkRef = useRef(playerAtk);
  const moveSpeedRef = useRef(moveSpeed);
  const critChanceRef = useRef(critChance);

  gearRef.current = equippedGear;
  chestOpenedRef.current = chestOpened;
  activeQuestRef.current = activeQuest;
  rescueMissionStatusRef.current = rescueMissionStatus;
  hasCompletedClassQuestRef.current = hasCompletedClassQuest;
  alreadyOwnsClassWeaponRef.current = alreadyOwnsClassWeapon;
  currentZoneRef.current = currentZone;
  zoomModeRef.current = cameraZoomMode;
  onHudUpdateRef.current = onHudUpdate;
  onChestTapRef.current = onChestTap;
  onMerchantTapRef.current = onMerchantTap;
  onClassMasterTapRef.current = onClassMasterTap;
  onMissionGiverTapRef.current = onMissionGiverTap;
  onClassVendorTapRef.current = onClassVendorTap;
  onPortalInteractRef.current = onPortalInteract;
  onBossPortalInteractRef.current = onBossPortalInteract;
  onQuestEnemyDefeatedRef.current = onQuestEnemyDefeated;
  onEnemyRallyRef.current = onEnemyRally;
  onBossPhase2Ref.current = onBossPhase2;
  onBossDefeatedRef.current = onBossDefeated;
  onRescueAllyProtectedRef.current = onRescueAllyProtected;
  onRescueAllDefeatedRef.current = onRescueAllDefeated;
  onRescueAllyTapRef.current = onRescueAllyTap;
  onPlayerDamagedRef.current = onPlayerDamaged;
  onWeaponLootDroppedRef.current = onWeaponLootDropped;
  onWeaponLootCollectedRef.current = onWeaponLootCollected;
  onGoldEarnedRef.current = onGoldEarned;
  maxHpRef.current = maxHp;
  maxSpRef.current = maxSp;
  playerAtkRef.current = playerAtk;
  moveSpeedRef.current = moveSpeed;
  critChanceRef.current = critChance;

  const characterApplyEquipRef = useRef<((gear: EquippedGear) => void) | null>(null);
  const chestSetOpenedRef = useRef<((opened: boolean, instant?: boolean) => void) | null>(null);
  const syncPortalAndZoneRef = useRef<
    ((zone: WorldZone, quest: ClassQuestState | null, rescueStatus: RescueMissionStatus) => void) | null
  >(null);
  const respawnBossRef = useRef<(() => void) | null>(null);
  const faceAlignRequestedRef = useRef(false);

  useEffect(() => {
    characterApplyEquipRef.current?.(equippedGear);
  }, [equippedGear]);

  useEffect(() => {
    chestSetOpenedRef.current?.(chestOpened, false);
  }, [chestOpened]);

  useEffect(() => {
    syncPortalAndZoneRef.current?.(currentZone, activeQuest, rescueMissionStatus);
  }, [currentZone, activeQuest?.classId, Boolean(activeQuest), rescueMissionStatus]);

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

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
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
    moonLight.shadow.mapSize.width = 1024;
    moonLight.shadow.mapSize.height = 1024;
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

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const world = buildSanctuaryWorld(maxAnisotropy);
    world.disposables.push(moonGeo, moonMat);
    scene.add(world.group);

    const chest = createTreasureChest(world.physics.chestPosition, maxAnisotropy);
    chest.setOpened(chestOpenedRef.current, true);
    scene.add(chest.group);
    chestSetOpenedRef.current = chest.setOpened;

    const trainingNpc = createTrainingNpc(world.physics.npcPosition, maxAnisotropy);
    scene.add(trainingNpc.group);

    const merchantNpc = createMerchantNpc(world.physics.merchantPosition, maxAnisotropy);
    scene.add(merchantNpc.group);

    const classMasterNpc = createClassMasterNpc(world.physics.classMasterPosition, maxAnisotropy);
    scene.add(classMasterNpc.group);

    const missionGiverPos = world.physics.missionGiverPosition ?? { x: 0.0, z: -6.8 };
    const missionGiverNpc = createMissionGiverNpc(missionGiverPos, maxAnisotropy);
    scene.add(missionGiverNpc.group);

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

    const trialRealm = createTrialRealm(maxAnisotropy);
    scene.add(trialRealm.group);

    const bossArena = createBossArena(maxAnisotropy);
    scene.add(bossArena.group);

    const rescueArena = createRescueArena(maxAnisotropy);
    scene.add(rescueArena.group);

    const elid = createJotanaCharacter(maxAnisotropy);
    elid.applyEquipment(gearRef.current);
    scene.add(elid.root);
    scene.add(elid.groundEffectsRoot);
    scene.add(elid.projectilesRoot);
    characterApplyEquipRef.current = elid.applyEquipment;

    // Spawn Elid facing toward the camera so her face is immediately visible
    const physicsState: PlayerPhysicsState = {
      x: 0,
      y: 0,
      z: 2.3,
      vx: 0,
      vy: 0,
      vz: 0,
      facingAngle: 0.08,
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

    respawnBossRef.current = () => {
      if (currentZoneRef.current === 'boss_arena') {
        bossArena.spawnOrResetBoss(playerAtkRef.current);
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

      if (zone === 'trial_arena') {
        world.group.visible = false;
        chest.group.visible = false;
        trainingNpc.group.visible = false;
        merchantNpc.group.visible = false;
        classMasterNpc.group.visible = false;
        missionGiverNpc.group.visible = false;
        classVendorNpcs.forEach((v) => {
          v.group.visible = false;
        });
        cemeteryPortal.setActive(false);
        bossPortal.setActive(false);
        moonMesh.visible = false;
        bossArena.group.visible = false;
        rescueArena.group.visible = false;
        trialRealm.group.visible = true;

        (scene.background as THREE.Color).setHex(trialSkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(trialSkyHex);

        if (zoneChanged) {
          if (quest) {
            const remaining = Math.max(0, quest.target - quest.progress);
            trialRealm.configureForTrial(
              quest.classId,
              remaining,
              playerAtkRef.current,
              alreadyOwnsClassWeaponRef.current,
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
        world.group.visible = false;
        chest.group.visible = false;
        trainingNpc.group.visible = false;
        merchantNpc.group.visible = false;
        classMasterNpc.group.visible = false;
        missionGiverNpc.group.visible = false;
        classVendorNpcs.forEach((v) => {
          v.group.visible = false;
        });
        cemeteryPortal.setActive(false);
        bossPortal.setActive(false);
        moonMesh.visible = false;
        trialRealm.group.visible = false;
        rescueArena.group.visible = false;
        bossArena.group.visible = true;

        (scene.background as THREE.Color).setHex(bossSkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(bossSkyHex);

        if (zoneChanged) {
          bossArena.spawnOrResetBoss(playerAtkRef.current);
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
        world.group.visible = false;
        chest.group.visible = false;
        trainingNpc.group.visible = false;
        merchantNpc.group.visible = false;
        classMasterNpc.group.visible = false;
        missionGiverNpc.group.visible = false;
        classVendorNpcs.forEach((v) => {
          v.group.visible = false;
        });
        cemeteryPortal.setActive(false);
        bossPortal.setActive(false);
        moonMesh.visible = true;
        trialRealm.group.visible = false;
        bossArena.group.visible = false;
        rescueArena.group.visible = true;

        (scene.background as THREE.Color).setHex(rescueSkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(rescueSkyHex);

        if (zoneChanged) {
          rescueArena.configureForRescue(playerAtkRef.current);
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
      } else {
        if (zoneChanged && prevZone === 'trial_arena') {
          const leftoverDrop = trialRealm.collectPendingGroundDrop();
          if (leftoverDrop) {
            onWeaponLootCollectedRef.current(leftoverDrop);
          }
        }
        trialRealm.group.visible = false;
        bossArena.group.visible = false;
        rescueArena.group.visible = false;
        world.group.visible = true;
        chest.group.visible = true;
        trainingNpc.group.visible = true;
        merchantNpc.group.visible = true;
        classMasterNpc.group.visible = true;
        missionGiverNpc.group.visible = true;
        classVendorNpcs.forEach((v) => {
          v.group.visible = true;
        });
        moonMesh.visible = true;
        cemeteryPortal.setActive(Boolean(quest) || rescueStatus === 'accepted');
        bossPortal.setActive(true);

        (scene.background as THREE.Color).setHex(cemeterySkyHex);
        (scene.fog as THREE.FogExp2).color.setHex(cemeterySkyHex);

        if (zoneChanged) {
          if (prevZone === 'boss_arena') {
            physicsState.x = -11.4;
            physicsState.y = 0;
            physicsState.z = -2.5;
            physicsState.facingAngle = Math.PI / 2;
          } else {
            physicsState.x = 0;
            physicsState.y = 0;
            physicsState.z = -9.2;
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
      } else if (e.code === 'KeyE') {
        if (currentZoneRef.current === 'trial_arena') {
          const retDist = Math.hypot(
            physicsState.x - trialRealm.returnPortal.position.x,
            physicsState.z - trialRealm.returnPortal.position.z,
          );
          if (retDist <= 1.75) {
            onPortalInteractRef.current();
          }
          return;
        }
        if (currentZoneRef.current === 'boss_arena') {
          const retDist = Math.hypot(
            physicsState.x - bossArena.returnPortal.position.x,
            physicsState.z - bossArena.returnPortal.position.z,
          );
          if (retDist <= 1.75) {
            onBossPortalInteractRef.current();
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
        const masterDist = Math.hypot(
          physicsState.x - world.physics.classMasterPosition.x,
          physicsState.z - world.physics.classMasterPosition.z,
        );
        const merchantDist = Math.hypot(
          physicsState.x - world.physics.merchantPosition.x,
          physicsState.z - world.physics.merchantPosition.z,
        );
        const chestDist = Math.hypot(
          physicsState.x - world.physics.chestPosition.x,
          physicsState.z - world.physics.chestPosition.z,
        );

        const candidates: Array<{ dist: number; max: number; run: () => void }> = [
          { dist: portalDist, max: 1.75, run: () => onPortalInteractRef.current() },
          { dist: bossPortalDist, max: 1.75, run: () => onBossPortalInteractRef.current() },
          { dist: masterDist, max: 1.85, run: () => onClassMasterTapRef.current() },
          { dist: merchantDist, max: 1.85, run: () => onMerchantTapRef.current() },
          { dist: chestDist, max: 1.8, run: () => onChestTapRef.current() },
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
      if (dragPointerId !== null) return;
      dragPointerId = e.pointerId;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      dragMoved = false;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (dragPointerId !== e.pointerId) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 6) {
        dragMoved = true;
        faceAlignRequestedRef.current = false;
      }
      cameraYaw -= dx * 0.0065;
      cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.0045, 0.1, 1.05);
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (dragPointerId !== e.pointerId) return;
      dragPointerId = null;

      if (!dragMoved) {
        const rect = renderer.domElement.getBoundingClientRect();
        _pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        _pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(_pointerNdc, camera);

        if (currentZoneRef.current === 'trial_arena') {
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
          return;
        }

        if (currentZoneRef.current === 'boss_arena') {
          if (raycaster.intersectObject(bossArena.returnPortal.hitMesh, false).length > 0) {
            onBossPortalInteractRef.current();
            return;
          }
          if (bossArena.hitTestBoss(raycaster)) {
            const hasWeapon = Boolean(gearRef.current.arma1 || gearRef.current.arma2);
            attackTriggerRef.current = hasWeapon ? 'weapon' : 'kick';
          }
          return;
        }

        if (currentZoneRef.current === 'rescue_arena') {
          if (raycaster.intersectObject(rescueArena.returnPortal.hitMesh, false).length > 0) {
            onPortalInteractRef.current();
            return;
          }
          if (raycaster.intersectObject(rescueArena.allyHitMesh, false).length > 0) {
            onRescueAllyTapRef.current();
            return;
          }
          const hasWeapon = Boolean(gearRef.current.arma1 || gearRef.current.arma2);
          attackTriggerRef.current = hasWeapon ? 'weapon' : 'kick';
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

        if (raycaster.intersectObject(missionGiverNpc.hitMesh, false).length > 0) {
          onMissionGiverTapRef.current();
          return;
        }

        if (raycaster.intersectObject(classMasterNpc.hitMesh, false).length > 0) {
          onClassMasterTapRef.current();
          return;
        }

        if (raycaster.intersectObject(chest.hitMesh, false).length > 0) {
          onChestTapRef.current();
          return;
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

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    const onContextRestored = () => {
      setWebglError(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    camera.position.set(0, 4.2, 8.6);
    camera.lookAt(physicsState.x, physicsState.y + 1.15, physicsState.z);

    let frameId = 0;
    let disposed = false;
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
        if (disposed) return;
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
      if (disposed) return;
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
        zone === 'trial_arena'
          ? trialRealm.physics
          : zone === 'boss_arena'
            ? bossArena.physics
            : zone === 'rescue_arena'
              ? rescueArena.physics
              : world.physics;

      stepPlayerPhysics(
        physicsState,
        {
          moveX: worldMoveX,
          moveZ: worldMoveZ,
          jumpRequested: jumpReq,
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
      const npcDist = Math.hypot(
        physicsState.x - trainingNpc.position.x,
        physicsState.z - trainingNpc.position.z,
      );
      const nearestTrialEnemy =
        zone === 'trial_arena'
          ? trialRealm.getNearestAliveEnemy(physicsState.x, physicsState.z)
          : null;
      const bossStatus =
        zone === 'boss_arena'
          ? bossArena.getBossStatus(physicsState.x, physicsState.z)
          : null;

      const attackReq = attackTriggerRef.current;
      attackTriggerRef.current = null;
      const hasBowEquipped =
        gearRef.current.arma1?.visualStyle === 'archer_bow' ||
        gearRef.current.arma2?.visualStyle === 'archer_bow';
      const hasRifleEquipped =
        gearRef.current.arma1?.visualStyle === 'gunner_rifle' ||
        gearRef.current.arma2?.visualStyle === 'gunner_rifle';
      if (attackReq) {
        const isRangedWeaponAttack =
          attackReq === 'weapon' && (hasBowEquipped || hasRifleEquipped);
        const trialAimRange = isRangedWeaponAttack ? 14.5 : 4.5;
        const bossAimRange = isRangedWeaponAttack ? 16.5 : 5.4;
        const cemeteryAimRange = isRangedWeaponAttack ? 13.0 : 3.8;
        if (zone === 'trial_arena' && nearestTrialEnemy && nearestTrialEnemy.dist <= trialAimRange) {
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
        } else if (zone === 'cemetery' && npcDist <= cemeteryAimRange) {
          physicsState.facingAngle = Math.atan2(
            trainingNpc.position.x - physicsState.x,
            trainingNpc.position.z - physicsState.z,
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

      // Update Elid 3D rig + animations + wings + dynamic white/crimson halo + combat VFX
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
        speedMultiplier,
      });

      // Resolve combat hit window against Training NPC, Trial Enemies, Rescue Monsters, or Boss
      let forceHudFlush = wasHaloRed && haloRedRemainingSec === 0;
      const hit = elid.consumePendingHit();
      if (hit) {
        const atk = playerAtkRef.current;
        const critVal = critChanceRef.current;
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
          let tx = physicsState.x + Math.sin(physicsState.facingAngle) * 11.5;
          let ty = physicsState.y + 1.2;
          let tz = physicsState.z + Math.cos(physicsState.facingAngle) * 11.5;
          if (zone === 'trial_arena' && nearestTrialEnemy && nearestTrialEnemy.dist <= 14.5) {
            tx = nearestTrialEnemy.x;
            ty = 1.18;
            tz = nearestTrialEnemy.z;
          } else if (zone === 'rescue_arena' && lastRescueNearest && lastRescueNearest.dist <= 14.5) {
            tx = lastRescueNearest.x;
            ty = 1.18;
            tz = lastRescueNearest.z;
          } else if (zone === 'boss_arena' && bossStatus && bossStatus.alive && bossStatus.dist <= 16.5) {
            tx = bossStatus.x;
            ty = 2.25;
            tz = bossStatus.z;
          } else if (zone === 'cemetery' && npcDist <= 13.0) {
            tx = trainingNpc.position.x;
            ty = 1.22;
            tz = trainingNpc.position.z;
          }
          if (hit.isRifle) {
            elid.spawnBulletProjectile(tx, ty, tz);
          } else {
            elid.spawnArrowProjectile(tx, ty, tz);
          }
        }

        const trialHitRange = hit.isRanged ? 14.5 : 3.2;
        const bossHitRange = hit.isRanged ? 16.5 : 3.6;
        const cemeteryHitRange = hit.isRanged ? 13.0 : 2.95;

        if (zone === 'trial_arena') {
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
            onGoldEarnedRef.current?.(isCrit ? 350 : 220);
            lastHitId += 1;
            lastDamage = finalDmg;
            lastHitCrit = isCrit;
            lastAttackLabel = res.defeated
              ? `¡${res.enemyName} derrotado!`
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
              onQuestEnemyDefeatedRef.current();
            }
            forceHudFlush = true;
          }
        } else if (zone === 'rescue_arena') {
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
            onGoldEarnedRef.current?.(isCrit ? 380 : 240);
            lastHitId += 1;
            lastDamage = finalDmg;
            lastHitCrit = isCrit;
            lastAttackLabel = res.defeated ? `¡${res.enemyName} derrotado!` : attackLabel;
            if (res.defeated) {
              gameAudio.playEquip(true);
            }
            forceHudFlush = true;
          }
        } else if (zone === 'boss_arena') {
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
            onGoldEarnedRef.current?.(isCrit ? 600 : 350);
            lastHitId += 1;
            lastDamage = finalDmg;
            lastHitCrit = isCrit;
            lastAttackLabel = res.defeated
              ? '¡COLOSO DERROTADO!'
              : res.enteredPhase2
                ? '¡FASE 2 · FURIA ABISAL!'
                : attackLabel;
            if (res.enteredPhase2) {
              gameAudio.playEnemyRally();
              onBossPhase2Ref.current();
            }
            if (res.defeated) {
              gameAudio.playQuestComplete();
              onBossDefeatedRef.current(res.dps);
            }
            forceHudFlush = true;
          }
        } else if (npcDist <= cemeteryHitRange) {
          const dummyRes = trainingNpc.applyHit(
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
          onGoldEarnedRef.current?.(isCrit ? 250 : 150);

          lastHitId += 1;
          lastDamage = finalDmg;
          lastHitCrit = isCrit;
          lastAttackLabel = dummyRes.defeated ? '¡Guardián derrotado!' : attackLabel;
          forceHudFlush = true;
        }
      }

      // Zone-specific NPC, world & portal updates
      let nearChest = false;
      let nearMerchant = false;
      let nearClassMaster = false;
      let nearMissionGiver = false;
      let nearClassVendor: PlayableClassId | null = null;
      let nearPortal = false;
      let nearBossPortal = false;
      let rescueSnapshot: PlayerHudSnapshot['rescue'] = undefined;

      if (zone === 'cemetery') {
        trainingNpc.update(dt, elapsed, physicsState.x, physicsState.z);
        world.animatedPads.forEach((pad, idx) => {
          pad.rotation.y = elapsed * (idx % 2 === 0 ? 0.35 : -0.35);
        });
        world.update(elapsed);

        const chestDist = Math.hypot(
          physicsState.x - world.physics.chestPosition.x,
          physicsState.z - world.physics.chestPosition.z,
        );
        nearChest = chestDist <= 1.72;
        chest.update(dt, elapsed, nearChest);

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
      } else if (zone === 'boss_arena') {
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
          gameAudio.playPlayerDamaged();
          onPlayerDamagedRef.current(
            bossTick.playerDamageTaken,
            bossTick.attackerName,
            bossTick.attackKind === 'shockwave',
          );
        }
      } else if (zone === 'rescue_arena') {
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
          gameAudio.playPlayerDamaged();
          onPlayerDamagedRef.current(rescueTick.playerDamage, 'Acechador Sombrío', false);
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
      } else {
        const retDist = Math.hypot(
          physicsState.x - trialRealm.returnPortal.position.x,
          physicsState.z - trialRealm.returnPortal.position.z,
        );
        nearPortal = retDist <= 1.65;
        const trialTick = trialRealm.update(dt, elapsed, physicsState.x, physicsState.z, nearPortal);
        if (trialTick.playerDamageTaken > 0) {
          gameAudio.playPlayerDamaged();
          onPlayerDamagedRef.current(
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

      // Proximity-based eerie gothic battle background soundtrack per scenario
      let battleAudioIntensity = 0;
      let bossPhase2Active = false;
      if (zone === 'cemetery') {
        const npcStatus = trainingNpc.getStatus();
        if (!npcStatus.isRespawning && npcDist < 6.4) {
          battleAudioIntensity = Math.min(1, Math.max(0.25, (6.4 - npcDist) / 4.2));
        }
      } else if (zone === 'trial_arena') {
        if (nearestTrialEnemy && nearestTrialEnemy.dist < 10.5) {
          battleAudioIntensity = Math.min(1, Math.max(0.35, (10.5 - nearestTrialEnemy.dist) / 6.5));
        }
      } else if (zone === 'rescue_arena') {
        if (lastRescueNearest && lastRescueNearest.dist < 14.0) {
          battleAudioIntensity = Math.min(1, Math.max(0.4, (14.0 - lastRescueNearest.dist) / 8.0));
        }
      } else if (zone === 'boss_arena') {
        if (bossStatus && bossStatus.alive && bossStatus.dist < 14.5) {
          battleAudioIntensity = Math.min(1, Math.max(0.45, (14.5 - bossStatus.dist) / 8.5));
          bossPhase2Active = bossStatus.phase === 2;
        }
      }
      const audioZone = zone === 'rescue_arena' ? 'trial_arena' : zone;
      gameAudio.updateBattleAmbience(audioZone, battleAudioIntensity, bossPhase2Active);

      // Smooth damped chase camera + automatic front face-view framing in 'close' (Rostro) mode
      if (faceAlignRequestedRef.current && zoomModeRef.current === 'close') {
        let yawDiff = physicsState.facingAngle - cameraYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        cameraYaw += yawDiff * (1 - Math.exp(-6.5 * dt));
        cameraPitch = THREE.MathUtils.damp(cameraPitch, 0.14, 6.5, dt);
      }

      const isFaceCloseUp = zoomModeRef.current === 'close';
      const camRadius = isFaceCloseUp ? 2.85 : zoomModeRef.current === 'far' ? 10.2 : 6.4;
      const horizDist = camRadius * Math.cos(cameraPitch);
      const vertHeight = camRadius * Math.sin(cameraPitch);

      _camTarget.set(
        physicsState.x,
        physicsState.y + physicsState.hoverOffset + (isFaceCloseUp ? 1.44 : 1.12),
        physicsState.z,
      );
      _desiredCamPos.set(
        _camTarget.x + Math.sin(cameraYaw) * horizDist,
        _camTarget.y + vertHeight,
        _camTarget.z + Math.cos(cameraYaw) * horizDist,
      );

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredCamPos.x, 8, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredCamPos.y, 8, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredCamPos.z, 8, dt);
      camera.lookAt(_camTarget);

      renderer.render(scene, camera);

      // Throttled HUD sync
      hudAccum += dt;
      if (forceHudFlush || hudAccum >= 0.08) {
        hudAccum = 0;
        const liveBoss =
          zone === 'boss_arena'
            ? bossArena.getBossStatus(physicsState.x, physicsState.z)
            : null;
        const targetSnapshot =
          zone === 'boss_arena' && liveBoss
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
                    const npcStatus = trainingNpc.getStatus();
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
          nearClassVendor,
          nearPortal,
          nearBossPortal,
          currentZone: zone,
          trialEnemiesAlive: zone === 'trial_arena' ? trialRealm.getAliveCount() : 0,
          bossPhase: liveBoss ? liveBoss.phase : 1,
          bossDefeated: liveBoss ? !liveBoss.alive : false,
          bossDps: liveBoss ? liveBoss.dps : 0,
          rescue: rescueSnapshot,
          chestOpened: chestOpenedRef.current,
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
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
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
      classVendorNpcs.forEach((v) => v.dispose());
      cemeteryPortal.dispose();
      bossPortal.dispose();
      trialRealm.dispose();
      bossArena.dispose();
      rescueArena.dispose();
      chest.dispose();
      world.disposables.forEach((d) => d.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [joystickRef, jumpTriggerRef, attackTriggerRef]);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#181c28] text-amber-100 p-6 text-center">
        <div className="max-w-sm space-y-2">
          <h2 className="font-display text-lg font-bold">Vista 3D no disponible</h2>
          <p className="text-sm text-slate-300">
            Tu dispositivo suspendió el contexto gráfico WebGL. Recarga la página para reiniciar el
            escenario de Elid.
          </p>
        </div>
      </div>
    );
  }

  return <div ref={mountRef} className="w-full h-full relative" />;
}
