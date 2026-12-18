import * as THREE from 'three';
import { applyDefMitigation, getMonsterStatsForLevel, MAX_LEVEL } from '../data/leveling';
import { CLASS_TRIALS } from '../data/quests';
import { AttackType, GameItem, PlayableClassId } from '../types/game';
import { CircleCollider, WorldPhysicsData } from './physics';
import {
  createPentagramTexture,
  createPortalVortexTexture,
  createSparkleParticleTexture,
  createStoneTexture,
} from './textures';

export interface DimensionalPortalController {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  position: { x: number; y: number; z: number };
  setActive: (active: boolean) => void;
  isActive: () => boolean;
  update: (dt: number, elapsed: number, nearPlayer: boolean) => void;
  dispose: () => void;
}

export function createDimensionalPortal(
  pos: { x: number; y: number; z: number },
  variant: 'enter' | 'return' | 'boss' | 'studio',
  floatingLabel?: { title: string; subtitle?: string; accentCss?: string },
): DimensionalPortalController {
  const group = new THREE.Group();
  group.position.set(pos.x, pos.y, pos.z);
  const disposables: Array<{ dispose: () => void }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposables.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    disposables.push(mat);
    return mat;
  };

  const vortexTex = createPortalVortexTexture(variant);
  const sparkleTex = createSparkleParticleTexture();
  disposables.push(vortexTex, sparkleTex);

  const primaryHex =
    variant === 'enter'
      ? 0xd946ef
      : variant === 'boss'
        ? 0xef4444
        : variant === 'studio'
          ? 0xf0f9ff
          : 0x34d399;
  const secondaryHex =
    variant === 'enter'
      ? 0xfbbf24
      : variant === 'boss'
        ? 0xf97316
        : variant === 'studio'
          ? 0x7dd3fc
          : 0x38bdf8;

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: variant === 'boss' ? 0x1c1419 : variant === 'studio' ? 0xe8edf5 : 0x262335,
      roughness: variant === 'boss' ? 0.68 : variant === 'studio' ? 0.36 : 0.78,
      metalness: variant === 'boss' ? 0.38 : variant === 'studio' ? 0.32 : 0.22,
    }),
  );
  const runeMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: secondaryHex,
      emissive: primaryHex,
      emissiveIntensity: variant === 'boss' ? 1.65 : variant === 'studio' ? 1.4 : 1.15,
      roughness: 0.25,
      metalness: 0.75,
      toneMapped: false,
    }),
  );

  if (floatingLabel) {
    const labelCanvas = document.createElement('canvas');
    labelCanvas.width = 512;
    labelCanvas.height = 128;
    const lctx = labelCanvas.getContext('2d');
    if (lctx) {
      const accent = floatingLabel.accentCss ?? (variant === 'studio' ? '#7dd3fc' : '#34d399');
      lctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
      lctx.beginPath();
      lctx.roundRect(18, 18, 476, 92, 18);
      lctx.fill();
      lctx.lineWidth = 3;
      lctx.strokeStyle = accent;
      lctx.stroke();

      lctx.textAlign = 'center';
      lctx.fillStyle = '#ffffff';
      lctx.font = 'bold 29px sans-serif';
      lctx.fillText(floatingLabel.title, 256, floatingLabel.subtitle ? 56 : 74);
      if (floatingLabel.subtitle) {
        lctx.fillStyle = accent;
        lctx.font = '600 20px sans-serif';
        lctx.fillText(floatingLabel.subtitle, 256, 89);
      }
    }
    const labelTex = new THREE.CanvasTexture(labelCanvas);
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const labelMat = trackMat(
      new THREE.SpriteMaterial({
        map: labelTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    disposables.push(labelTex);
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.scale.set(2.85, 0.72, 1);
    labelSprite.position.set(0, 3.22, 0);
    group.add(labelSprite);
  }

  const plinth = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.45, 1.65, 0.14, 12)), stoneMat);
  plinth.position.y = 0.07;
  plinth.receiveShadow = true;
  group.add(plinth);

  const outerArch = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.32, 0.14, 10, 28, Math.PI * 1.18)),
    stoneMat,
  );
  outerArch.position.y = 1.42;
  outerArch.rotation.z = -Math.PI * 0.09;
  outerArch.castShadow = true;
  group.add(outerArch);

  // Demonic obsidian crown horns & molten crest for Boss Portal silhouette distinction
  if (variant === 'boss') {
    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.78, 6)), stoneMat);
      horn.position.set(side * 0.72, 2.86, 0);
      horn.rotation.z = -side * 0.42;
      horn.castShadow = true;
      group.add(horn);

      const hornTip = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.06, 0.26, 6)), runeMetalMat);
      hornTip.position.set(side * 0.88, 3.22, 0);
      hornTip.rotation.z = -side * 0.48;
      group.add(hornTip);
    });

    const crownGem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.2, 0)), runeMetalMat);
    crownGem.position.set(0, 2.98, 0.05);
    group.add(crownGem);
  }

  const energyRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: primaryHex,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const energyRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.16, 0.055, 10, 36)), energyRingMat);
  energyRing.position.y = 1.48;
  group.add(energyRing);

  const runeRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.44, 0.025, 8, 32)), runeMetalMat);
  runeRing.position.y = 1.48;
  group.add(runeRing);

  const vortexMatA = trackMat(
    new THREE.MeshBasicMaterial({
      map: vortexTex,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const vortexDiscA = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.16, 32)), vortexMatA);
  vortexDiscA.position.set(0, 1.48, 0.02);
  group.add(vortexDiscA);

  const vortexMatB = trackMat(
    new THREE.MeshBasicMaterial({
      map: vortexTex,
      color: secondaryHex,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const vortexDiscB = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.95, 28)), vortexMatB);
  vortexDiscB.position.set(0, 1.48, -0.02);
  group.add(vortexDiscB);

  const floorRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: primaryHex,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const floorRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(1.38, 1.66, 36)), floorRingMat);
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = 0.16;
  group.add(floorRing);

  const sparkCount = 26;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkSeeds = new Float32Array(sparkCount);
  for (let i = 0; i < sparkCount; i++) {
    sparkSeeds[i] = i / sparkCount;
  }
  const sparkGeo = trackGeo(new THREE.BufferGeometry());
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = trackMat(
    new THREE.PointsMaterial({
      map: sparkleTex,
      color: secondaryHex,
      size: 0.16,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);

  const portalLight = new THREE.PointLight(primaryHex, variant === 'boss' ? 3.8 : 3.2, 12.5, 1.6);
  portalLight.position.set(0, 1.6, 0.5);
  group.add(portalLight);

  const hitMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.35, 1.35, 2.75, 12)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitMesh.position.y = 1.4;
  group.add(hitMesh);

  let active = variant === 'return' || variant === 'boss';
  let scaleProgress = active ? 1 : 0;
  group.visible = active;

  return {
    group,
    hitMesh,
    position: { ...pos },
    setActive(nextActive: boolean) {
      active = nextActive;
      if (active) {
        group.visible = true;
      } else {
        scaleProgress = 0;
        group.visible = false;
        group.scale.setScalar(0.01);
      }
    },
    isActive() {
      return active;
    },
    update(dt, elapsed, nearPlayer) {
      if (!active) return;
      scaleProgress = Math.min(1, scaleProgress + dt * 3.4);
      const ease = 1 - Math.pow(1 - scaleProgress, 3);
      group.scale.set(ease, ease, ease);

      vortexDiscA.rotation.z = elapsed * 1.45;
      vortexDiscB.rotation.z = -elapsed * 2.1;
      runeRing.rotation.z = elapsed * 0.65;

      const pulse = 1 + Math.sin(elapsed * 4.4) * 0.06;
      energyRing.scale.set(pulse, pulse, 1);
      floorRingMat.opacity = nearPlayer
        ? 0.85 + Math.sin(elapsed * 6.5) * 0.14
        : 0.45 + Math.sin(elapsed * 3.2) * 0.12;
      portalLight.intensity = (nearPlayer ? 4.2 : 3.0) + Math.sin(elapsed * 5.1) * 0.5;

      const attr = sparkGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sparkCount; i++) {
        const t = (sparkSeeds[i] + elapsed * 0.48) % 1;
        const a = sparkSeeds[i] * Math.PI * 2 * 4 + elapsed * 1.6;
        const r = 0.95 + Math.sin(t * Math.PI) * 0.45;
        attr.setXYZ(i, Math.cos(a) * r, 0.2 + t * 2.75, Math.sin(a) * 0.35);
      }
      attr.needsUpdate = true;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}

type EnemyAiState =
  | 'stalk'
  | 'windup'
  | 'attack'
  | 'recover'
  | 'retreat_low_hp'
  | 'rally_wait'
  | 'group_charge';

interface TrialEnemyInstance {
  id: number;
  group: THREE.Group;
  bodyPivot: THREE.Group;
  bladeMesh: THREE.Mesh;
  coreMesh: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  armorMat: THREE.MeshStandardMaterial;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  hitLight: THREE.PointLight;
  sparks: THREE.Points;
  sparkGeo: THREE.BufferGeometry;
  sparkVelocities: Float32Array;
  sparkLife: number;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  hasTriggeredLastStand: boolean;
  aiState: EnemyAiState;
  aiTimer: number;
  attackCooldown: number;
  strikeHitSent: boolean;
  flankAngleOffset: number;
  retreatTargetX: number;
  retreatTargetZ: number;
  dissolveTimer: number;
  hitFlashTimer: number;
  recoilTimer: number;
  recoilDirX: number;
  recoilDirZ: number;
  currentYaw: number;
}

export interface TrialHitResult {
  hit: boolean;
  defeated: boolean;
  rallyTriggered: boolean;
  droppedWeapon: GameItem | null;
  enemyName: string;
  monsterLevel: number;
  hp: number;
  maxHp: number;
}

export interface TrialUpdateResult {
  playerDamageTaken: number;
  attackerName: string;
  isGroupAttackHit: boolean;
  collectedWeaponDrop: GameItem | null;
}

export interface TrialRealmController {
  group: THREE.Group;
  physics: WorldPhysicsData;
  returnPortal: DimensionalPortalController;
  configureForTrial: (
    classId: PlayableClassId,
    remainingNeeded: number,
    monsterLevel: number,
    alreadyOwnsClassWeapon: boolean,
    customEnemyName?: string,
    customAccentHex?: number,
  ) => void;
  getNearestAliveEnemy: (
    px: number,
    pz: number,
  ) => { name: string; hp: number; maxHp: number; dist: number; x: number; z: number } | null;
  getAliveCount: () => number;
  collectPendingGroundDrop: () => GameItem | null;
  applyHitToNearest: (
    px: number,
    pz: number,
    maxRange: number,
    damage: number,
    attackType: AttackType,
    isCrit: boolean,
  ) => TrialHitResult;
  hitTestEnemies: (raycaster: THREE.Raycaster) => boolean;
  hitTestLoot: (raycaster: THREE.Raycaster) => boolean;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    nearReturnPortal: boolean,
  ) => TrialUpdateResult;
  dispose: () => void;
}

export function createTrialRealm(maxAnisotropy: number): TrialRealmController {
  const group = new THREE.Group();
  group.visible = false;
  const disposables: Array<{ dispose: () => void }> = [];
  const circles: CircleCollider[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposables.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    disposables.push(mat);
    return mat;
  };

  const stoneTex = createStoneTexture(maxAnisotropy, '#2d293c');
  const darkStoneTex = createStoneTexture(maxAnisotropy, '#1c1828');
  const pentagramTex = createPentagramTexture(maxAnisotropy, 'magenta');
  const sparkleTex = createSparkleParticleTexture();
  disposables.push(stoneTex, darkStoneTex, pentagramTex, sparkleTex);

  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkStoneTex,
      roughness: 0.85,
      metalness: 0.18,
    }),
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.78,
      metalness: 0.24,
    }),
  );
  const crystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe879f9,
      emissive: 0xa855f7,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.3,
      toneMapped: false,
    }),
  );

  // Obsidian Crypt Arena Floor Disc
  const floor = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(12.8, 13.4, 0.4, 40)), floorMat);
  floor.position.y = -0.2;
  floor.receiveShadow = true;
  group.add(floor);

  const outerRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(12.2, 0.35, 10, 48)), rimMat);
  outerRing.rotation.x = Math.PI / 2;
  outerRing.position.y = 0.22;
  outerRing.receiveShadow = true;
  group.add(outerRing);

  const centerPadMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: pentagramTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  const centerPad = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(8.5, 8.5)), centerPadMat);
  centerPad.rotation.x = -Math.PI / 2;
  centerPad.position.set(0, 0.025, -2.0);
  group.add(centerPad);

  // 6 Gothic Monolith Pillars
  const pillarCount = 6;
  const brazierCrystals: THREE.Mesh[] = [];
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(angle) * 10.2;
    const pz = Math.sin(angle) * 10.2;

    const pillar = new THREE.Group();
    pillar.position.set(px, 0, pz);

    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 0.45, 1.5)), rimMat);
    base.position.y = 0.225;
    base.castShadow = true;
    base.receiveShadow = true;
    pillar.add(base);

    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.56, 4.2, 8)), rimMat);
    shaft.position.y = 2.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    pillar.add(shaft);

    const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.32, 0)), crystalMat);
    crystal.position.y = 5.0;
    pillar.add(crystal);
    brazierCrystals.push(crystal);

    if (i % 2 === 0) {
      const pLight = new THREE.PointLight(0xd946ef, 2.6, 14, 1.7);
      pLight.position.y = 4.9;
      pillar.add(pLight);
    }

    group.add(pillar);
    circles.push({
      id: `trial_pillar_${i}`,
      x: px,
      z: pz,
      radius: 0.78,
      height: 4.8,
    });
  }

  // Return Portal at South edge of Trial Arena
  const returnPortalPos = { x: 0, y: 0, z: 7.4 };
  const returnPortal = createDimensionalPortal(returnPortalPos, 'return');
  returnPortal.group.rotation.y = Math.PI;
  group.add(returnPortal.group);

  // 3D Dropped Class Weapon Loot Beacon (spawns on monster death!)
  const lootGroup = new THREE.Group();
  lootGroup.visible = false;
  group.add(lootGroup);

  const lootBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const lootBeam = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.48, 3.6, 16, 1, true)),
    lootBeamMat,
  );
  lootBeam.position.y = 1.8;
  lootGroup.add(lootBeam);

  const lootCrystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.9,
      roughness: 0.15,
      metalness: 0.5,
      toneMapped: false,
    }),
  );
  const lootCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.24, 0)), lootCrystalMat);
  lootCrystal.position.y = 0.72;
  lootGroup.add(lootCrystal);

  const lootRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const lootRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.45, 0.65, 28)), lootRingMat);
  lootRing.rotation.x = -Math.PI / 2;
  lootRing.position.y = 0.04;
  lootGroup.add(lootRing);

  const lootLight = new THREE.PointLight(0xfbbf24, 2.8, 7.5, 1.7);
  lootLight.position.y = 0.9;
  lootGroup.add(lootLight);

  const lootHitMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 2.2, 10)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  lootHitMesh.position.y = 1.1;
  lootGroup.add(lootHitMesh);

  let pendingGroundLoot: GameItem | null = null;
  let weaponDroppedThisTrial = false;
  let activeClassId: PlayableClassId = 'caballero';

  // Create 3 Intelligent Articulated 3D Spectral Trial Enemies
  const spawnCoords: Array<[number, number, number]> = [
    [-3.5, -2.5, -0.68],
    [0.0, -4.5, 0.0],
    [3.5, -2.5, 0.68],
  ];

  const enemies: TrialEnemyInstance[] = spawnCoords.map(([ex, ez, flankOffset], idx) => {
    const enemyGroup = new THREE.Group();
    enemyGroup.position.set(ex, 0, ez);
    group.add(enemyGroup);

    const bodyPivot = new THREE.Group();
    enemyGroup.add(bodyPivot);

    const armorMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e1b2e,
        roughness: 0.42,
        metalness: 0.65,
        emissive: 0x000000,
        emissiveIntensity: 0,
      }),
    );
    const coreMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xf43f5e,
        emissiveIntensity: 1.5,
        roughness: 0.2,
        metalness: 0.3,
        toneMapped: false,
      }),
    );

    const cloak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 1.05, 10)), armorMat);
    cloak.position.y = 0.68;
    cloak.castShadow = true;
    bodyPivot.add(cloak);

    const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.22, 0.56, 10)), armorMat);
    torso.position.y = 1.24;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const coreMesh = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), coreMat);
    coreMesh.position.set(0, 1.26, 0.22);
    bodyPivot.add(coreMesh);

    [-1, 1].forEach((side) => {
      const sp = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.34, 6)), armorMat);
      sp.position.set(side * 0.34, 1.48, 0);
      sp.rotation.z = -side * 0.55;
      sp.castShadow = true;
      bodyPivot.add(sp);
    });

    const helm = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.2, 12, 10)), armorMat);
    helm.position.y = 1.72;
    helm.castShadow = true;
    bodyPivot.add(helm);

    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.045, 0.26, 6)), coreMat);
      horn.position.set(side * 0.16, 1.9, 0.02);
      horn.rotation.z = -side * 0.42;
      bodyPivot.add(horn);

      const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.028, 0.04)), coreMat);
      eye.position.set(side * 0.072, 1.73, 0.18);
      bodyPivot.add(eye);
    });

    // Articulated floating spectral blade for attack windup & slash animation
    const bladeMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.98, 0.028)), coreMat);
    bladeMesh.position.set(0.5, 1.22, 0.28);
    bladeMesh.rotation.x = 0.28;
    bodyPivot.add(bladeMesh);

    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const ringMesh = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.62, 0.78, 24)), ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.04;
    enemyGroup.add(ringMesh);

    const hitLight = new THREE.PointLight(0xf43f5e, 1.2, 4.8, 1.8);
    hitLight.position.set(0, 1.35, 0.3);
    enemyGroup.add(hitLight);

    const sparkCount = 18;
    const sparkPos = new Float32Array(sparkCount * 3);
    const sparkVelocities = new Float32Array(sparkCount * 3);
    const sparkGeo = trackGeo(new THREE.BufferGeometry());
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = trackMat(
      new THREE.PointsMaterial({
        map: sparkleTex,
        color: 0xfef08a,
        size: 0.2,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.frustumCulled = false;
    enemyGroup.add(sparks);

    return {
      id: idx,
      group: enemyGroup,
      bodyPivot,
      bladeMesh,
      coreMesh,
      coreMat,
      armorMat,
      ringMesh,
      ringMat,
      hitLight,
      sparks,
      sparkGeo,
      sparkVelocities,
      sparkLife: 0,
      x: ex,
      z: ez,
      homeX: ex,
      homeZ: ez,
      hp: 280,
      maxHp: 280,
      alive: true,
      hasTriggeredLastStand: false,
      aiState: 'stalk',
      aiTimer: 0,
      attackCooldown: 0.9 + idx * 0.45,
      strikeHitSent: false,
      flankAngleOffset: flankOffset,
      retreatTargetX: ex,
      retreatTargetZ: ez,
      dissolveTimer: 0,
      hitFlashTimer: 0,
      recoilTimer: 0,
      recoilDirX: 0,
      recoilDirZ: -1,
      currentYaw: 0,
    };
  });

  let currentEnemyName = 'Espectro del Juramento (Nv.1)';
  let currentAccentHex = 0xf43f5e;
  let currentMonsterLevel = 1;
  let currentEnemyAtk = getMonsterStatsForLevel(1, 'normal').atk;
  let currentEnemyDef = getMonsterStatsForLevel(1, 'normal').def;

  const clampInsideArena = (x: number, z: number): [number, number] => {
    const r = Math.hypot(x, z);
    const maxR = 9.2;
    if (r > maxR) {
      const s = maxR / r;
      return [x * s, z * s];
    }
    return [x, z];
  };

  // Trigger coordinated retreat + synchronized group charge when ANY enemy reaches <= 5% HP!
  const triggerCoordinatedGroupRally = (playerX: number, playerZ: number) => {
    const aliveList = enemies.filter((e) => e.alive);
    if (aliveList.length === 0) return;

    // Choose a retreat direction away from Jotana toward the center/far side of the arena
    let awayX = 0;
    let awayZ = 0;
    aliveList.forEach((e) => {
      awayX += e.x - playerX;
      awayZ += e.z - playerZ;
    });
    const baseAngle =
      Math.hypot(awayX, awayZ) > 0.25 ? Math.atan2(awayZ, awayX) : Math.atan2(-playerZ, -playerX);

    aliveList.forEach((e, idx) => {
      const spread = aliveList.length > 1 ? (idx - (aliveList.length - 1) / 2) * 0.48 : 0;
      const rallyAngle = baseAngle + spread;
      const retreatDist = 4.6;
      const [rx, rz] = clampInsideArena(
        playerX + Math.cos(rallyAngle) * retreatDist,
        playerZ + Math.sin(rallyAngle) * retreatDist,
      );
      e.retreatTargetX = rx;
      e.retreatTargetZ = rz;
      e.aiState = 'retreat_low_hp';
      e.aiTimer = 0.88; // Back off slightly first so player clearly sees them retreat & regroup
      e.strikeHitSent = false;
      e.attackCooldown = 0;
    });
  };

  const spawnGroundWeaponDrop = (x: number, z: number, item: GameItem) => {
    pendingGroundLoot = item;
    weaponDroppedThisTrial = true;
    lootGroup.position.set(x, 0, z);
    lootGroup.visible = true;
  };

  const physics: WorldPhysicsData = {
    arenaRadius: 11.2,
    circles,
    boxes: [],
    chestPosition: { x: 999, z: 999 },
    npcPosition: { x: 999, z: 999 },
    merchantPosition: { x: 999, z: 999 },
    classMasterPosition: { x: 999, z: 999 },
    portalPosition: returnPortalPos,
  };

  return {
    group,
    physics,
    returnPortal,
    configureForTrial(
      classId: PlayableClassId,
      remainingNeeded: number,
      monsterLevel: number,
      alreadyOwnsClassWeapon: boolean,
      customEnemyName?: string,
      customAccentHex?: number,
    ) {
      activeClassId = classId;
      const def = CLASS_TRIALS[classId];
      currentMonsterLevel = Math.max(1, Math.min(MAX_LEVEL, Math.floor(monsterLevel)));
      const parityStats = getMonsterStatsForLevel(currentMonsterLevel, 'normal');
      const baseEnemyName = customEnemyName ?? def.enemyName;
      const accentHex = customAccentHex ?? def.enemyAccentHex;
      currentEnemyName = `${baseEnemyName} (Nv.${currentMonsterLevel})`;
      currentAccentHex = accentHex;
      currentEnemyAtk = parityStats.atk;
      currentEnemyDef = parityStats.def;
      crystalMat.color.setHex(accentHex);
      crystalMat.emissive.setHex(accentHex);

      pendingGroundLoot = null;
      lootGroup.visible = false;
      weaponDroppedThisTrial = alreadyOwnsClassWeapon;

      // Exact character-level parity at the mission's FIXED monster level!
      const scaledMaxHp = parityStats.hp;
      const countToSpawn = Math.max(0, Math.min(enemies.length, remainingNeeded));

      enemies.forEach((enemy, idx) => {
        const shouldSpawn = idx < countToSpawn;
        enemy.alive = shouldSpawn;
        enemy.hp = shouldSpawn ? scaledMaxHp : 0;
        enemy.maxHp = scaledMaxHp;
        enemy.hasTriggeredLastStand = false;
        enemy.aiState = 'stalk';
        enemy.aiTimer = 0;
        enemy.attackCooldown = 0.8 + idx * 0.45;
        enemy.strikeHitSent = false;
        enemy.x = enemy.homeX;
        enemy.z = enemy.homeZ;
        enemy.dissolveTimer = 0;
        enemy.hitFlashTimer = 0;
        enemy.recoilTimer = 0;
        enemy.group.visible = shouldSpawn;
        enemy.group.scale.setScalar(1);
        enemy.group.position.set(enemy.homeX, 0, enemy.homeZ);
        enemy.bodyPivot.scale.setScalar(1);
        enemy.coreMat.color.setHex(accentHex);
        enemy.coreMat.emissive.setHex(accentHex);
        enemy.ringMat.color.setHex(accentHex);
        enemy.hitLight.color.setHex(accentHex);
        enemy.hitLight.intensity = 1.2;
      });
    },
    getNearestAliveEnemy(px: number, pz: number) {
      let best: TrialEnemyInstance | null = null;
      let bestDist = Infinity;
      for (const e of enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(px - e.x, pz - e.z);
        if (d < bestDist) {
          bestDist = d;
          best = e;
        }
      }
      if (!best) return null;
      return {
        name: currentEnemyName,
        hp: best.hp,
        maxHp: best.maxHp,
        dist: bestDist,
        x: best.x,
        z: best.z,
      };
    },
    getAliveCount() {
      return enemies.reduce((sum, e) => sum + (e.alive ? 1 : 0), 0);
    },
    collectPendingGroundDrop() {
      if (!pendingGroundLoot) return null;
      const item = pendingGroundLoot;
      pendingGroundLoot = null;
      lootGroup.visible = false;
      return item;
    },
    applyHitToNearest(px, pz, maxRange, damage, _attackType, isCrit): TrialHitResult {
      let best: TrialEnemyInstance | null = null;
      let bestDist = Infinity;
      for (const e of enemies) {
        if (!e.alive) continue;
        const d = Math.hypot(px - e.x, pz - e.z);
        if (d <= maxRange && d < bestDist) {
          bestDist = d;
          best = e;
        }
      }
      if (!best) {
        return {
          hit: false,
          defeated: false,
          rallyTriggered: false,
          droppedWeapon: null,
          enemyName: currentEnemyName,
          monsterLevel: currentMonsterLevel,
          hp: 0,
          maxHp: 1,
        };
      }

      const mitigatedDamage = applyDefMitigation(damage, currentEnemyDef);
      const fivePercentHp = Math.max(1, Math.ceil(best.maxHp * 0.05));
      let nextHp = Math.max(0, best.hp - mitigatedDamage);
      let rallyTriggered = false;

      // Smart 5% HP survival threshold: first time dropping to <= 5% HP, clamp to 5%, retreat slightly & rally ALL alive monsters to attack together!
      if (!best.hasTriggeredLastStand && nextHp <= fivePercentHp) {
        best.hasTriggeredLastStand = true;
        nextHp = fivePercentHp;
        rallyTriggered = true;
      }

      best.hp = nextHp;
      best.hitFlashTimer = 0.2;
      best.recoilTimer = 0.25;
      const dx = best.x - px;
      const dz = best.z - pz;
      const len = Math.hypot(dx, dz) || 1;
      best.recoilDirX = dx / len;
      best.recoilDirZ = dz / len;

      best.sparkLife = 0.45;
      const posAttr = best.sparkGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        posAttr.setXYZ(i, 0, 1.25, 0);
        const a = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * (isCrit ? 3.8 : 2.5);
        best.sparkVelocities[i * 3] = Math.cos(a) * spd;
        best.sparkVelocities[i * 3 + 1] = 1.2 + Math.random() * 2.6;
        best.sparkVelocities[i * 3 + 2] = Math.sin(a) * spd;
      }
      posAttr.needsUpdate = true;

      if (rallyTriggered) {
        triggerCoordinatedGroupRally(px, pz);
      }

      let defeated = false;
      let droppedWeapon: GameItem | null = null;
      if (best.hp <= 0) {
        best.alive = false;
        best.dissolveTimer = 0.48;
        defeated = true;

        // Guarantee the class weapon drops during the mission (on the last enemy or 50% earlier)
        const remainingAlive = enemies.reduce((sum, e) => sum + (e.alive ? 1 : 0), 0);
        if (!weaponDroppedThisTrial && (remainingAlive === 0 || Math.random() < 0.45)) {
          const weaponItem = { ...CLASS_TRIALS[activeClassId].weaponDrop };
          spawnGroundWeaponDrop(best.x, best.z, weaponItem);
          droppedWeapon = weaponItem;
        }
      }

      return {
        hit: true,
        defeated,
        rallyTriggered,
        droppedWeapon,
        enemyName: currentEnemyName,
        monsterLevel: currentMonsterLevel,
        hp: best.hp,
        maxHp: best.maxHp,
      };
    },
    hitTestEnemies(raycaster: THREE.Raycaster) {
      for (const e of enemies) {
        if (!e.alive) continue;
        if (raycaster.intersectObject(e.group, true).length > 0) {
          return true;
        }
      }
      return false;
    },
    hitTestLoot(raycaster: THREE.Raycaster) {
      if (!pendingGroundLoot || !lootGroup.visible) return false;
      return raycaster.intersectObject(lootHitMesh, false).length > 0;
    },
    update(dt, elapsed, playerX, playerZ, nearReturnPortal): TrialUpdateResult {
      const result: TrialUpdateResult = {
        playerDamageTaken: 0,
        attackerName: currentEnemyName,
        isGroupAttackHit: false,
        collectedWeaponDrop: null,
      };

      if (!group.visible) return result;

      centerPad.rotation.z = elapsed * 0.24;
      brazierCrystals.forEach((c, idx) => {
        c.rotation.y = elapsed * 1.4 + idx;
        c.position.y = 5.0 + Math.sin(elapsed * 2.5 + idx) * 0.14;
      });

      returnPortal.update(dt, elapsed, nearReturnPortal);

      // Animate & auto-collect 3D Weapon Loot Drop when player steps over it
      if (pendingGroundLoot && lootGroup.visible) {
        lootCrystal.rotation.y = elapsed * 2.6;
        lootCrystal.position.y = 0.75 + Math.sin(elapsed * 4.2) * 0.12;
        const ringScale = 1 + Math.sin(elapsed * 5.0) * 0.14;
        lootRing.scale.set(ringScale, ringScale, 1);
        lootBeamMat.opacity = 0.28 + Math.sin(elapsed * 4.5) * 0.08;

        const lootDist = Math.hypot(playerX - lootGroup.position.x, playerZ - lootGroup.position.z);
        if (lootDist <= 2.25) {
          result.collectedWeaponDrop = pendingGroundLoot;
          pendingGroundLoot = null;
          lootGroup.visible = false;
        }
      }

      for (const e of enemies) {
        if (!e.group.visible) continue;

        // Spark particle physics
        if (e.sparkLife > 0) {
          e.sparkLife = Math.max(0, e.sparkLife - dt);
          const mat = e.sparks.material as THREE.PointsMaterial;
          mat.opacity = Math.min(1, e.sparkLife * 2.4);
          const posAttr = e.sparkGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < posAttr.count; i++) {
            const sx = posAttr.getX(i) + e.sparkVelocities[i * 3] * dt;
            const sy = posAttr.getY(i) + e.sparkVelocities[i * 3 + 1] * dt;
            const sz = posAttr.getZ(i) + e.sparkVelocities[i * 3 + 2] * dt;
            e.sparkVelocities[i * 3 + 1] -= 5.8 * dt;
            posAttr.setXYZ(i, sx, sy, sz);
          }
          posAttr.needsUpdate = true;
        } else {
          (e.sparks.material as THREE.PointsMaterial).opacity = 0;
        }

        if (!e.alive) {
          if (e.dissolveTimer > 0) {
            e.dissolveTimer = Math.max(0, e.dissolveTimer - dt);
            const t = e.dissolveTimer / 0.48;
            e.bodyPivot.scale.set(1 + (1 - t) * 0.4, t, 1 + (1 - t) * 0.4);
            e.bodyPivot.rotation.y += dt * 9;
            e.hitLight.intensity = t * 4.2;
            if (e.dissolveTimer <= 0) {
              e.group.visible = false;
              e.bodyPivot.scale.setScalar(1);
            }
          }
          continue;
        }

        // Vector & distance to player
        const toPlayerX = playerX - e.x;
        const toPlayerZ = playerZ - e.z;
        const distToPlayer = Math.hypot(toPlayerX, toPlayerZ) || 0.001;
        const dirToPlayerX = toPlayerX / distToPlayer;
        const dirToPlayerZ = toPlayerZ / distToPlayer;

        // Separation force so alive enemies spread smoothly instead of clipping together
        let sepX = 0;
        let sepZ = 0;
        for (const other of enemies) {
          if (other.id === e.id || !other.alive) continue;
          const sx = e.x - other.x;
          const sz = e.z - other.z;
          const sd = Math.hypot(sx, sz);
          if (sd < 1.85 && sd > 0.001) {
            const push = (1.85 - sd) / 1.85;
            sepX += (sx / sd) * push * 2.2;
            sepZ += (sz / sd) * push * 2.2;
          }
        }

        e.attackCooldown = Math.max(0, e.attackCooldown - dt);

        // Intelligent AI State Machine
        let bladeRotX = 0.28;
        let bladePosY = 1.22;
        let bodyPitch = 0;
        let ringScale = 1.0;

        if (e.aiState === 'retreat_low_hp') {
          // Back off smoothly toward coordinated regroup point
          e.aiTimer -= dt;
          const rx = e.retreatTargetX - e.x;
          const rz = e.retreatTargetZ - e.z;
          const rDist = Math.hypot(rx, rz);
          if (rDist > 0.25) {
            const retreatSpeed = 4.4;
            e.x += ((rx / rDist) * retreatSpeed + sepX * 0.6) * dt;
            e.z += ((rz / rDist) * retreatSpeed + sepZ * 0.6) * dt;
          }
          bodyPitch = -0.18; // Leaning back while retreating
          ringScale = 1.28 + Math.sin(elapsed * 16) * 0.14;
          e.ringMat.color.setHex(0xfbbf24);

          if (e.aiTimer <= 0) {
            e.aiState = 'rally_wait';
            e.aiTimer = 0.36; // Synchronized telegraph pause before ALL charge together!
          }
        } else if (e.aiState === 'rally_wait') {
          // Synchronized crimson-gold war telegraph right before group charge
          e.aiTimer -= dt;
          bladeRotX = -1.25;
          bladePosY = 1.56;
          bodyPitch = -0.14;
          ringScale = 1.45 + Math.sin(elapsed * 22) * 0.16;
          e.ringMat.color.setHex(0xff2e4c);
          e.hitLight.intensity = 3.4;

          if (e.aiTimer <= 0) {
            e.aiState = 'group_charge';
            e.aiTimer = 0.95;
            e.strikeHitSent = false;
          }
        } else if (e.aiState === 'group_charge') {
          // ALL alive monsters rush Jotana together at high speed and strike in unison!
          e.aiTimer -= dt;
          const chargeSpeed = 5.6;
          if (distToPlayer > 1.45) {
            e.x += (dirToPlayerX * chargeSpeed + sepX * 0.45) * dt;
            e.z += (dirToPlayerZ * chargeSpeed + sepZ * 0.45) * dt;
          }
          bodyPitch = 0.34; // Aggressive forward lunge posture
          bladeRotX = e.strikeHitSent ? 1.45 : -0.95;
          bladePosY = 1.38;
          ringScale = 1.32;
          e.ringMat.color.setHex(0xff2e4c);

          if (!e.strikeHitSent && distToPlayer <= 2.35) {
            e.strikeHitSent = true;
            result.playerDamageTaken += Math.round(currentEnemyAtk * 1.15);
            result.isGroupAttackHit = true;
          }

          if (e.strikeHitSent && e.aiTimer > 0.25) {
            e.aiTimer = 0.25;
          }
          if (e.aiTimer <= 0) {
            e.aiState = 'recover';
            e.aiTimer = 0.65;
            e.attackCooldown = 1.35;
          }
        } else if (e.aiState === 'stalk') {
          // Smart approach with flanking angle so enemies surround Jotana
          const desiredAngle = Math.atan2(toPlayerZ, toPlayerX) + e.flankAngleOffset * Math.min(1, distToPlayer / 4.5);
          const stalkSpeed = 2.65;
          if (distToPlayer > 1.95) {
            e.x += (Math.cos(desiredAngle) * stalkSpeed + sepX) * dt;
            e.z += (Math.sin(desiredAngle) * stalkSpeed + sepZ) * dt;
          } else if (distToPlayer < 1.35) {
            // Maintain ideal fighting distance
            e.x -= dirToPlayerX * 1.4 * dt;
            e.z -= dirToPlayerZ * 1.4 * dt;
          } else {
            // Slight tactical strafe while waiting for attack cooldown
            e.x += (-dirToPlayerZ * Math.sign(e.flankAngleOffset || 1) * 0.8 + sepX * 0.5) * dt;
            e.z += (dirToPlayerX * Math.sign(e.flankAngleOffset || 1) * 0.8 + sepZ * 0.5) * dt;
          }

          e.ringMat.color.setHex(currentAccentHex);

          if (distToPlayer <= 2.35 && e.attackCooldown <= 0) {
            e.aiState = 'windup';
            e.aiTimer = 0.42;
            e.strikeHitSent = false;
          }
        } else if (e.aiState === 'windup') {
          e.aiTimer -= dt;
          bladeRotX = -1.15;
          bladePosY = 1.5;
          bodyPitch = -0.12;
          ringScale = 1.24 + Math.sin(elapsed * 20) * 0.1;
          e.ringMat.color.setHex(0xfbbf24);

          if (e.aiTimer <= 0) {
            e.aiState = 'attack';
            e.aiTimer = 0.22;
          }
        } else if (e.aiState === 'attack') {
          e.aiTimer -= dt;
          const lungeSpeed = 4.2;
          if (distToPlayer > 1.25) {
            e.x += dirToPlayerX * lungeSpeed * dt;
            e.z += dirToPlayerZ * lungeSpeed * dt;
          }
          bladeRotX = 1.48;
          bladePosY = 1.1;
          bodyPitch = 0.28;
          e.ringMat.color.setHex(0xff3b5c);

          if (!e.strikeHitSent && distToPlayer <= 2.55) {
            e.strikeHitSent = true;
            result.playerDamageTaken += currentEnemyAtk;
          }

          if (e.aiTimer <= 0) {
            e.aiState = 'recover';
            e.aiTimer = 0.52;
            e.attackCooldown = 1.45 + (e.id % 3) * 0.25;
          }
        } else if (e.aiState === 'recover') {
          e.aiTimer -= dt;
          e.ringMat.color.setHex(currentAccentHex);
          if (e.aiTimer <= 0) {
            e.aiState = 'stalk';
          }
        }

        // Keep enemy inside arena
        const [cx, cz] = clampInsideArena(e.x, e.z);
        e.x = cx;
        e.z = cz;

        // Smoothly face Jotana
        const targetYaw = Math.atan2(playerX - e.x, playerZ - e.z);
        let diff = targetYaw - e.currentYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        e.currentYaw += diff * (1 - Math.exp(-7 * dt));
        e.bodyPivot.rotation.y = e.currentYaw;

        const hover = Math.sin(elapsed * 2.8 + e.id * 1.9) * 0.08;
        e.coreMesh.rotation.y = elapsed * 2.4 + e.id;
        e.bladeMesh.rotation.x = THREE.MathUtils.damp(e.bladeMesh.rotation.x, bladeRotX, 14, dt);
        e.bladeMesh.position.y = THREE.MathUtils.damp(e.bladeMesh.position.y, bladePosY, 14, dt);
        e.ringMesh.scale.set(ringScale, ringScale, 1);

        if (e.recoilTimer > 0) {
          e.recoilTimer = Math.max(0, e.recoilTimer - dt);
          const k = Math.sin((e.recoilTimer / 0.25) * Math.PI);
          e.group.position.set(
            e.x + e.recoilDirX * k * 0.28,
            0,
            e.z + e.recoilDirZ * k * 0.28,
          );
          e.bodyPivot.position.y = hover + k * 0.08;
          e.bodyPivot.rotation.x = -k * 0.3;
        } else {
          e.group.position.set(e.x, 0, e.z);
          e.bodyPivot.position.y = hover;
          e.bodyPivot.rotation.x = THREE.MathUtils.damp(e.bodyPivot.rotation.x, bodyPitch, 10, dt);
        }

        if (e.hitFlashTimer > 0) {
          e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
          e.armorMat.emissive.setHex(0xffffff);
          e.armorMat.emissiveIntensity = (e.hitFlashTimer / 0.2) * 1.4;
          e.hitLight.intensity = 3.2;
        } else if (e.aiState === 'rally_wait' || e.aiState === 'group_charge') {
          e.armorMat.emissive.setHex(0xff2e4c);
          e.armorMat.emissiveIntensity = 0.55;
          e.hitLight.intensity = 2.8;
        } else if (e.aiState === 'retreat_low_hp') {
          e.armorMat.emissive.setHex(0xf59e0b);
          e.armorMat.emissiveIntensity = 0.35;
          e.hitLight.intensity = 2.2;
        } else {
          e.armorMat.emissive.setHex(currentAccentHex);
          e.armorMat.emissiveIntensity = 0.08;
          e.hitLight.intensity = 1.2 + Math.sin(elapsed * 4 + e.id) * 0.25;
        }
      }

      return result;
    },
    dispose() {
      returnPortal.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}

export interface SecretAltarPortalController {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  position: { x: number; y: number; z: number };
  setUnlocked: (unlocked: boolean) => void;
  isUnlocked: () => boolean;
  update: (dt: number, elapsed: number, nearPlayer: boolean) => void;
  dispose: () => void;
}

/**
 * Hidden Secret Code Monolith in the Cemetery South-East corner.
 * Displays an ancient sealed obsidian pedestal until code 1994 + MURPHYGAMES is validated,
 * then ignites a golden-violet dimensional portal leading to the Secret Testing Sanctuary.
 */
export function createSecretAltarAndPortal(pos: {
  x: number;
  y: number;
  z: number;
}): SecretAltarPortalController {
  const group = new THREE.Group();
  group.position.set(pos.x, pos.y, pos.z);
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Sealed Obsidian Rune Monolith (always visible as the secret site landmark)
  const obsidianMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x161924,
      roughness: 0.42,
      metalness: 0.58,
    }),
  );
  const goldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.85,
    }),
  );

  const monolithGroup = new THREE.Group();
  group.add(monolithGroup);

  const plinthMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.62, 0.78, 0.42, 6)),
    obsidianMat,
  );
  plinthMesh.position.y = 0.28;
  plinthMesh.castShadow = true;
  plinthMesh.receiveShadow = true;
  monolithGroup.add(plinthMesh);

  const pillarMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.46, 1.38, 0.34)),
    obsidianMat,
  );
  pillarMesh.position.y = 1.12;
  pillarMesh.castShadow = true;
  monolithGroup.add(pillarMesh);

  const goldTrimBand = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.52, 0.08, 0.38)),
    goldMat,
  );
  goldTrimBand.position.y = 1.65;
  monolithGroup.add(goldTrimBand);

  const crystalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.35,
      roughness: 0.16,
      metalness: 0.4,
      toneMapped: false,
    }),
  );
  const floatingCrystal = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.24, 0)),
    crystalMat,
  );
  floatingCrystal.position.y = 2.15;
  monolithGroup.add(floatingCrystal);

  const altarLight = new THREE.PointLight(0xfacc15, 2.0, 9.5, 1.7);
  altarLight.position.set(0, 2.1, 0.4);
  monolithGroup.add(altarLight);

  // Floating Label Sprite above the Secret Monolith / Portal
  const labelCanvas = document.createElement('canvas');
  labelCanvas.width = 512;
  labelCanvas.height = 128;
  const labelCtx = labelCanvas.getContext('2d');
  const labelTex = track(new THREE.CanvasTexture(labelCanvas));
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelMat = track(
    new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  const labelSprite = new THREE.Sprite(labelMat);
  labelSprite.position.set(0, 3.25, 0);
  labelSprite.scale.set(3.2, 0.8, 1);
  group.add(labelSprite);

  const drawLabel = (isOpen: boolean) => {
    if (!labelCtx) return;
    labelCtx.clearRect(0, 0, 512, 128);
    labelCtx.fillStyle = isOpen ? 'rgba(24, 14, 42, 0.86)' : 'rgba(15, 18, 30, 0.84)';
    labelCtx.beginPath();
    labelCtx.roundRect(24, 22, 464, 84, 18);
    labelCtx.fill();
    labelCtx.lineWidth = 3;
    labelCtx.strokeStyle = isOpen ? '#facc15' : '#eab308';
    labelCtx.stroke();

    labelCtx.textAlign = 'center';
    labelCtx.fillStyle = '#fef08a';
    labelCtx.font = 'bold 28px sans-serif';
    labelCtx.fillText(isOpen ? 'PORTAL SECRETO ABIERTO' : 'ALTAR DEL CÓDIGO SECRETO', 256, 58);
    labelCtx.fillStyle = isOpen ? '#e9d5ff' : '#cbd5e1';
    labelCtx.font = '600 19px sans-serif';
    labelCtx.fillText(isOpen ? 'Santuario de Pruebas' : 'Requiere Código + Palabra', 256, 88);
    labelTex.needsUpdate = true;
  };

  // Unlocked Golden-Violet Portal Ring (hidden until code 1994 + MURPHYGAMES is validated)
  const unlockedPortal = createDimensionalPortal({ x: 0, y: 0.14, z: 0 }, 'enter');
  unlockedPortal.setActive(false);
  group.add(unlockedPortal.group);

  const goldenAuraGeo = track(new THREE.TorusGeometry(1.18, 0.06, 12, 42));
  const goldenAuraMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.88,
      toneMapped: false,
    }),
  );
  const goldenAuraRing = new THREE.Mesh(goldenAuraGeo, goldenAuraMat);
  goldenAuraRing.position.set(0, 1.54, 0.08);
  goldenAuraRing.visible = false;
  group.add(goldenAuraRing);

  const hitMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.45, 1.45, 3.0, 12)),
    track(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitMesh.position.y = 1.5;
  group.add(hitMesh);

  let unlocked = false;
  drawLabel(false);

  return {
    group,
    hitMesh,
    position: { ...pos },
    setUnlocked(nextUnlocked: boolean) {
      if (unlocked === nextUnlocked) return;
      unlocked = nextUnlocked;
      monolithGroup.visible = !unlocked;
      unlockedPortal.setActive(unlocked);
      goldenAuraRing.visible = unlocked;
      drawLabel(unlocked);
    },
    isUnlocked() {
      return unlocked;
    },
    update(dt: number, elapsed: number, nearPlayer: boolean) {
      if (!unlocked) {
        floatingCrystal.position.y = 2.15 + Math.sin(elapsed * 2.8) * 0.14;
        floatingCrystal.rotation.y = elapsed * 1.4;
        floatingCrystal.rotation.x = Math.sin(elapsed * 1.9) * 0.25;
        altarLight.intensity = (nearPlayer ? 3.2 : 1.8) + Math.sin(elapsed * 4.2) * 0.4;
      } else {
        unlockedPortal.update(dt, elapsed, nearPlayer);
        goldenAuraRing.rotation.z = -elapsed * 0.9;
        const s = 1 + Math.sin(elapsed * 3.8) * 0.04;
        goldenAuraRing.scale.set(s, s, 1);
      }
    },
    dispose() {
      unlockedPortal.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
