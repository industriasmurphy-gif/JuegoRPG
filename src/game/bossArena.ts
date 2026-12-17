import * as THREE from 'three';
import { applyDefMitigation, getMonsterStatsForLevel, MAX_LEVEL } from '../data/leveling';
import { AttackType } from '../types/game';
import { CircleCollider, WorldPhysicsData } from './physics';
import {
  createDimensionalPortal,
  DimensionalPortalController,
} from './portalAndTrialRealm';
import {
  createContactShadowTexture,
  createPentagramTexture,
  createSparkleParticleTexture,
  createStoneTexture,
} from './textures';

export interface BossHitResult {
  hit: boolean;
  defeated: boolean;
  enteredPhase2: boolean;
  bossName: string;
  bossLevel: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  dps: number;
}

export interface BossUpdateResult {
  playerDamageTaken: number;
  attackerName: string;
  attackKind: 'cleave' | 'shockwave' | 'orb' | null;
}

export interface BossStatusSnapshot {
  name: string;
  bossLevel: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  phase: 1 | 2;
  dist: number;
  x: number;
  z: number;
  dps: number;
  totalDamageDealt: number;
}

export interface BossArenaController {
  group: THREE.Group;
  physics: WorldPhysicsData;
  returnPortal: DimensionalPortalController;
  spawnOrResetBoss: () => void;
  getBossStatus: (px: number, pz: number) => BossStatusSnapshot;
  applyHit: (
    px: number,
    pz: number,
    maxRange: number,
    damage: number,
    attackType: AttackType,
    isCrit: boolean,
  ) => BossHitResult;
  hitTestBoss: (raycaster: THREE.Raycaster) => boolean;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    nearReturnPortal: boolean,
  ) => BossUpdateResult;
  dispose: () => void;
}

type BossAiState =
  | 'stalk'
  | 'cleave_windup'
  | 'cleave_strike'
  | 'slam_windup'
  | 'slam_impact'
  | 'orb_cast'
  | 'recover';

interface BossOrb {
  mesh: THREE.Mesh;
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  life: number;
}

const BOSS_BASE_NAME = 'Ignis, Coloso Abisal';

export function createBossArena(maxAnisotropy: number): BossArenaController {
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

  // Procedural textures
  const basaltTex = createStoneTexture(maxAnisotropy, '#231920');
  const rimBasaltTex = createStoneTexture(maxAnisotropy, '#35262e');
  const sealTex = createPentagramTexture(maxAnisotropy, 'magenta');
  const sparkleTex = createSparkleParticleTexture();
  const shadowTex = createContactShadowTexture();
  disposables.push(basaltTex, rimBasaltTex, sealTex, sparkleTex, shadowTex);

  // Environment PBR materials (varied roughness/metalness)
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: basaltTex,
      roughness: 0.88,
      metalness: 0.14,
    }),
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rimBasaltTex,
      roughness: 0.78,
      metalness: 0.24,
    }),
  );
  const cragMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1218,
      roughness: 0.92,
      metalness: 0.08,
    }),
  );
  const ironTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262129,
      roughness: 0.36,
      metalness: 0.84,
    }),
  );
  const magmaMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff451a,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  const brazierFlameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffb347,
      emissive: 0xff4500,
      emissiveIntensity: 2.0,
      roughness: 0.2,
      metalness: 0.1,
      toneMapped: false,
    }),
  );

  // 1. Extended Volcanic Caldera Ground Plane + Raised Obsidian Colosseum Disc
  const outerCalderaGeo = trackGeo(new THREE.PlaneGeometry(180, 180));
  outerCalderaGeo.rotateX(-Math.PI / 2);
  const outerCaldera = new THREE.Mesh(
    outerCalderaGeo,
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x160b0f,
        roughness: 0.96,
        metalness: 0.04,
      }),
    ),
  );
  outerCaldera.position.y = -0.52;
  outerCaldera.receiveShadow = true;
  group.add(outerCaldera);

  // Glowing magma moat surrounding the colosseum rim
  const magmaMoat = new THREE.Mesh(trackGeo(new THREE.RingGeometry(15.2, 24.5, 48)), magmaMat);
  magmaMoat.rotation.x = -Math.PI / 2;
  magmaMoat.position.y = -0.34;
  group.add(magmaMoat);

  // Playable Basalt Arena Disc (radius 15.6)
  const arenaFloor = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(15.6, 16.4, 0.52, 48)),
    floorMat,
  );
  arenaFloor.position.y = -0.26;
  arenaFloor.receiveShadow = true;
  group.add(arenaFloor);

  // Outer carved stone rim ring
  const arenaRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(15.1, 0.42, 10, 56)),
    rimMat,
  );
  arenaRim.rotation.x = Math.PI / 2;
  arenaRim.position.y = 0.22;
  arenaRim.receiveShadow = true;
  group.add(arenaRim);

  // Glowing Crimson-Gold Boss Summoning Seal at Arena Center
  const centerSealMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: sealTex,
      color: 0xff5a36,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const centerSeal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(10.8, 10.8)), centerSealMat);
  centerSeal.rotation.x = -Math.PI / 2;
  centerSeal.position.set(0, 0.025, -1.8);
  group.add(centerSeal);

  // 2. Natural Perimeter: Jagged Volcanic Basalt Crag Spires (InstancedMesh)
  const cragCount = 34;
  const cragGeo = trackGeo(new THREE.ConeGeometry(2.1, 7.6, 6));
  const cragInst = new THREE.InstancedMesh(cragGeo, cragMat, cragCount);
  const dummy = new THREE.Object3D();
  const cragColor = new THREE.Color();
  for (let i = 0; i < cragCount; i++) {
    const a = (i / cragCount) * Math.PI * 2;
    const dist = 20.5 + (i % 4) * 3.4;
    const scaleY = 0.85 + ((i * 7) % 10) * 0.14;
    const scaleXZ = 0.75 + ((i * 3) % 7) * 0.15;
    dummy.position.set(Math.cos(a) * dist, 2.2 * scaleY - 0.5, Math.sin(a) * dist);
    dummy.rotation.set(((i % 3) - 1) * 0.12, a * 1.7, ((i % 5) - 2) * 0.08);
    dummy.scale.set(scaleXZ, scaleY, scaleXZ);
    dummy.updateMatrix();
    cragInst.setMatrixAt(i, dummy.matrix);

    const tint = 0.85 + ((i * 11) % 10) * 0.03;
    cragColor.setRGB(0.16 * tint, 0.09 * tint, 0.12 * tint);
    cragInst.setColorAt(i, cragColor);
  }
  cragInst.instanceMatrix.needsUpdate = true;
  if (cragInst.instanceColor) cragInst.instanceColor.needsUpdate = true;
  cragInst.computeBoundingSphere();
  group.add(cragInst);

  // 3. 8 Gothic Iron-Bound Obelisk Braziers around the arena perimeter
  const brazierFlames: THREE.Mesh[] = [];
  const brazierLights: THREE.PointLight[] = [];
  const pillarCount = 8;
  for (let i = 0; i < pillarCount; i++) {
    const a = (i / pillarCount) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * 12.8;
    const pz = Math.sin(a) * 12.8;

    const obelisk = new THREE.Group();
    obelisk.position.set(px, 0, pz);

    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.48, 1.55)), rimMat);
    base.position.y = 0.24;
    base.castShadow = true;
    base.receiveShadow = true;
    obelisk.add(base);

    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.58, 4.4, 8)), rimMat);
    shaft.position.y = 2.65;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    obelisk.add(shaft);

    const ironRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.56, 0.07, 8, 16)),
      ironTrimMat,
    );
    ironRing.rotation.x = Math.PI / 2;
    ironRing.position.y = 4.78;
    obelisk.add(ironRing);

    const bowl = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.62, 0.35, 0.42, 8)),
      ironTrimMat,
    );
    bowl.position.y = 4.95;
    obelisk.add(bowl);

    const flame = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.38, 0)), brazierFlameMat);
    flame.position.y = 5.45;
    flame.scale.set(0.85, 1.45, 0.85);
    obelisk.add(flame);
    brazierFlames.push(flame);

    if (i % 2 === 0) {
      const pLight = new THREE.PointLight(0xff5a26, 3.4, 18, 1.6);
      pLight.position.y = 5.55;
      obelisk.add(pLight);
      brazierLights.push(pLight);
    }

    group.add(obelisk);
    circles.push({
      id: `boss_obelisk_${i}`,
      x: px,
      z: pz,
      radius: 0.82,
      height: 5.1,
    });
  }

  // 4. Rising Volcanic Embers Atmosphere
  const emberCount = 72;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberSeeds = new Float32Array(emberCount);
  for (let i = 0; i < emberCount; i++) {
    emberSeeds[i] = i / emberCount;
  }
  const emberGeo = trackGeo(new THREE.BufferGeometry());
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = trackMat(
    new THREE.PointsMaterial({
      map: sparkleTex,
      color: 0xff8a3d,
      size: 0.24,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  group.add(emberPoints);

  // 5. Return Portal at South edge (always active so Elid can return to Cemetery anytime)
  const returnPortalPos = { x: 0, y: 0, z: 10.6 };
  const returnPortal = createDimensionalPortal(returnPortalPos, 'return');
  returnPortal.group.rotation.y = Math.PI;
  group.add(returnPortal.group);

  // ============================================================================
  // 6. COMPOSITE 3D BOSS RIG: "Ignis, Coloso Abisal (Nv. 45)" (~4.35m tall!)
  // ============================================================================
  const bossRoot = new THREE.Group();
  bossRoot.position.set(0, 0, -4.5);
  group.add(bossRoot);

  const bossPivot = new THREE.Group();
  bossRoot.add(bossPivot);

  // Distinct PBR materials for the Boss (varied roughness >= 0.25 & metalness)
  const bossObsidianMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1620,
      roughness: 0.66,
      metalness: 0.42,
      emissive: 0x220408,
      emissiveIntensity: 0.22,
    }),
  );
  const bossGoldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd99b38,
      roughness: 0.22,
      metalness: 0.88,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.28,
    }),
  );
  const bossMagmaCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff6b2b,
      emissive: 0xff3300,
      emissiveIntensity: 2.1,
      roughness: 0.18,
      metalness: 0.25,
      toneMapped: false,
    }),
  );
  const bossCapeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b0b15,
      roughness: 0.92,
      metalness: 0.04,
      side: THREE.DoubleSide,
    }),
  );
  const bossBladeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16121b,
      roughness: 0.28,
      metalness: 0.86,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
    }),
  );

  // Ground contact shadow + boss threat aura ring
  const bossShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(3.6, 3.6)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.68,
        depthWrite: false,
      }),
    ),
  );
  bossShadow.rotation.x = -Math.PI / 2;
  bossShadow.position.y = 0.03;
  bossRoot.add(bossShadow);

  const bossAuraRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff3b1f,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const bossAuraRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.55, 1.92, 40)),
    bossAuraRingMat,
  );
  bossAuraRing.rotation.x = -Math.PI / 2;
  bossAuraRing.position.y = 0.05;
  bossRoot.add(bossAuraRing);

  // Articulated Legs (Left & Right)
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.56, 1.45, 0);

    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.28, 0.24, 0.78, 8)),
      bossObsidianMat,
    );
    thigh.position.y = -0.36;
    thigh.castShadow = true;
    leg.add(thigh);

    const kneeGuard = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.24, 0)),
      bossGoldTrimMat,
    );
    kneeGuard.position.set(0, -0.76, 0.16);
    leg.add(kneeGuard);

    const greave = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.26, 0.34, 0.76, 8)),
      bossObsidianMat,
    );
    greave.position.y = -1.08;
    greave.castShadow = true;
    leg.add(greave);

    const foot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.22, 0.66)), bossGoldTrimMat);
    foot.position.set(0, -1.34, 0.12);
    foot.castShadow = true;
    leg.add(foot);

    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bossPivot.add(leftLeg, rightLeg);

  // Upper Body Torso Group (for breathing, leaning, cleave twist & slam crunch)
  const upperBody = new THREE.Group();
  upperBody.position.y = 1.5;
  bossPivot.add(upperBody);

  // Armored waist tassets & belt
  const waist = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.68, 0.82, 0.52, 8)),
    bossObsidianMat,
  );
  waist.position.y = 0.15;
  waist.castShadow = true;
  upperBody.add(waist);

  const beltBuckle = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.22, 0)),
    bossMagmaCoreMat,
  );
  beltBuckle.position.set(0, 0.24, 0.72);
  upperBody.add(beltBuckle);

  // Massive Obsidian Ribcage Cuirass with Molten Furnace Heart
  const torsoShell = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.06, 0.72, 1.32, 8)),
    bossObsidianMat,
  );
  torsoShell.position.y = 0.98;
  torsoShell.castShadow = true;
  upperBody.add(torsoShell);

  const furnaceCore = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.44, 1)),
    bossMagmaCoreMat,
  );
  furnaceCore.position.set(0, 1.05, 0.72);
  furnaceCore.scale.set(1.1, 1.25, 0.7);
  upperBody.add(furnaceCore);

  // Ribcage golden clasps framing the glowing magma heart
  [-0.22, 0.08, 0.38].forEach((ry) => {
    const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.38, 0.09, 0.22)), bossGoldTrimMat);
    rib.position.set(0, 0.95 + ry, 0.78);
    upperBody.add(rib);
  });

  // Tattered War Cape hanging down behind torso
  const capeGeo = trackGeo(new THREE.PlaneGeometry(1.9, 2.4, 4, 6));
  const capeMesh = new THREE.Mesh(capeGeo, bossCapeMat);
  capeMesh.position.set(0, 0.42, -0.92);
  capeMesh.rotation.x = 0.16;
  upperBody.add(capeMesh);

  // Twin Floating Molten Halo Rings behind shoulders
  const backHaloOuter = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.52, 0.065, 8, 32)),
    bossMagmaCoreMat,
  );
  backHaloOuter.position.set(0, 1.55, -0.78);
  upperBody.add(backHaloOuter);

  const backHaloInner = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.12, 0.045, 8, 28)),
    bossGoldTrimMat,
  );
  backHaloInner.position.set(0, 1.55, -0.76);
  upperBody.add(backHaloInner);

  // Massive Spiked Shoulder Pauldrons
  [-1, 1].forEach((side) => {
    const pauldron = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.56, 0)),
      bossObsidianMat,
    );
    pauldron.position.set(side * 1.25, 1.52, 0);
    pauldron.scale.set(1.15, 0.88, 1.05);
    pauldron.castShadow = true;
    upperBody.add(pauldron);

    const trim = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.46, 0.07, 6, 12)),
      bossGoldTrimMat,
    );
    trim.position.set(side * 1.26, 1.48, 0);
    trim.rotation.y = Math.PI / 2;
    upperBody.add(trim);

    const spike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.14, 0.78, 6)), bossGoldTrimMat);
    spike.position.set(side * 1.54, 1.98, 0);
    spike.rotation.z = -side * 0.58;
    spike.castShadow = true;
    upperBody.add(spike);
  });

  // Horned Abyssal Crown Helm + Glowing Twin Eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.95, 0.08);
  upperBody.add(headGroup);

  const helm = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.38, 0.44, 0.62, 8)),
    bossObsidianMat,
  );
  helm.castShadow = true;
  headGroup.add(helm);

  const crownBand = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.42, 0.06, 6, 16)),
    bossGoldTrimMat,
  );
  crownBand.rotation.x = Math.PI / 2;
  crownBand.position.y = 0.24;
  headGroup.add(crownBand);

  [-1, 1].forEach((side) => {
    // Curved colossal demon horns (2-segment swept horn)
    const hornBase = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.14, 0.68, 6)),
      bossObsidianMat,
    );
    hornBase.position.set(side * 0.42, 0.42, -0.02);
    hornBase.rotation.z = -side * 0.75;
    hornBase.castShadow = true;
    headGroup.add(hornBase);

    const hornTip = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.08, 0.64, 6)),
      bossMagmaCoreMat,
    );
    hornTip.position.set(side * 0.76, 0.78, 0.08);
    hornTip.rotation.z = -side * 0.25;
    hornTip.rotation.x = 0.25;
    headGroup.add(hornTip);

    // Glowing magma visor eyes
    const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.065, 0.08)), bossMagmaCoreMat);
    eye.position.set(side * 0.16, 0.04, 0.39);
    eye.rotation.z = -side * 0.18;
    headGroup.add(eye);
  });

  // Right Arm + Colossal Rune-Etched Greatsword ("Filo del Cataclismo")
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(1.28, 1.38, 0.12);
  upperBody.add(rightArmPivot);

  const rUpperArm = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.82, 8)),
    bossObsidianMat,
  );
  rUpperArm.position.y = -0.38;
  rUpperArm.castShadow = true;
  rightArmPivot.add(rUpperArm);

  const rForearm = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.76, 8)),
    bossGoldTrimMat,
  );
  rForearm.position.set(0, -1.04, 0.18);
  rForearm.rotation.x = -0.35;
  rForearm.castShadow = true;
  rightArmPivot.add(rForearm);

  // Colossal Greatsword mounted to Right Hand
  const swordGroup = new THREE.Group();
  swordGroup.position.set(0, -1.32, 0.38);
  swordGroup.rotation.x = Math.PI * 0.42;
  rightArmPivot.add(swordGroup);

  const swordGrip = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.075, 0.085, 0.75, 8)),
    ironTrimMat,
  );
  swordGrip.position.y = -0.25;
  swordGroup.add(swordGrip);

  const swordGuard = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.95, 0.16, 0.22)),
    bossGoldTrimMat,
  );
  swordGuard.position.y = 0.14;
  swordGroup.add(swordGuard);

  // Broad beveled extruded greatsword blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.22, 0);
  bladeShape.lineTo(0.22, 0);
  bladeShape.lineTo(0.27, 1.75);
  bladeShape.lineTo(0.16, 2.38);
  bladeShape.lineTo(0, 2.95);
  bladeShape.lineTo(-0.16, 2.38);
  bladeShape.lineTo(-0.27, 1.75);
  bladeShape.closePath();

  const bladeGeo = trackGeo(
    new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    }),
  );
  bladeGeo.translate(0, 0.18, -0.04);
  const swordBlade = new THREE.Mesh(bladeGeo, bossBladeMat);
  swordBlade.castShadow = true;
  swordGroup.add(swordBlade);

  const magmaFuller = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.09, 2.42, 0.15)),
    bossMagmaCoreMat,
  );
  magmaFuller.position.set(0, 1.48, 0);
  swordGroup.add(magmaFuller);

  // Left Arm + Spiked Abyssal War-Gauntlet
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-1.28, 1.38, 0.12);
  upperBody.add(leftArmPivot);

  const lUpperArm = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.21, 0.82, 8)),
    bossObsidianMat,
  );
  lUpperArm.position.y = -0.38;
  lUpperArm.castShadow = true;
  leftArmPivot.add(lUpperArm);

  const lGauntlet = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.82, 8)),
    bossGoldTrimMat,
  );
  lGauntlet.position.set(0, -1.04, 0.16);
  lGauntlet.rotation.x = -0.25;
  lGauntlet.castShadow = true;
  leftArmPivot.add(lGauntlet);

  const lCoreOrb = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.24, 0)),
    bossMagmaCoreMat,
  );
  lCoreOrb.position.set(0, -1.44, 0.32);
  leftArmPivot.add(lCoreOrb);

  // Dynamic Boss Core Point Light
  const bossLight = new THREE.PointLight(0xff451a, 4.0, 16, 1.5);
  bossLight.position.set(0, 2.6, 0.8);
  bossRoot.add(bossLight);

  // Molten Hit Sparks Burst on Boss
  const hitSparkCount = 32;
  const hitSparkPos = new Float32Array(hitSparkCount * 3);
  const hitSparkVel = new Float32Array(hitSparkCount * 3);
  const hitSparkGeo = trackGeo(new THREE.BufferGeometry());
  hitSparkGeo.setAttribute('position', new THREE.BufferAttribute(hitSparkPos, 3));
  const hitSparkMat = trackMat(
    new THREE.PointsMaterial({
      map: sparkleTex,
      color: 0xfef08a,
      size: 0.32,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const hitSparks = new THREE.Points(hitSparkGeo, hitSparkMat);
  hitSparks.frustumCulled = false;
  bossRoot.add(hitSparks);

  // ============================================================================
  // 7. BOSS ATTACK VFX: Expanding Magma Shockwave Ring + Abyssal Orbs
  // ============================================================================
  const shockwaveMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const shockwaveRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.78, 1.18, 48)),
    shockwaveMat,
  );
  shockwaveRing.rotation.x = -Math.PI / 2;
  shockwaveRing.position.y = 0.14;
  shockwaveRing.visible = false;
  group.add(shockwaveRing);

  const orbGeo = trackGeo(new THREE.SphereGeometry(0.42, 14, 12));
  const orbMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff5522,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const orbs: BossOrb[] = Array.from({ length: 6 }, () => {
    const m = new THREE.Mesh(orbGeo, orbMat);
    m.visible = false;
    group.add(m);
    return {
      mesh: m,
      active: false,
      x: 0,
      y: 1.35,
      z: 0,
      vx: 0,
      vz: 0,
      life: 0,
    };
  });

  // ============================================================================
  // 8. BOSS COMBAT STATE
  // ============================================================================
  const BOSS_FIXED_LEVEL = 45;
  let bossX = 0;
  let bossZ = -4.5;
  let bossYaw = 0;
  const bossLevel = BOSS_FIXED_LEVEL;
  const fixedBossStats = getMonsterStatsForLevel(bossLevel, 'boss');
  const bossMaxHp = Math.round(fixedBossStats.hp * 2.2);
  let bossHp = bossMaxHp;
  const bossAtk = fixedBossStats.atk;
  const bossDef = fixedBossStats.def;
  let bossAlive = true;
  let bossPhase: 1 | 2 = 1;
  const getBossDisplayName = () =>
    bossPhase === 2
      ? `${BOSS_BASE_NAME} · FURIA (Nv. ${bossLevel})`
      : `${BOSS_BASE_NAME} (Nv. ${bossLevel})`;
  let aiState: BossAiState = 'stalk';
  let aiTimer = 0;
  let attackCooldown = 1.6;
  let attackCycleIdx = 0;
  let strikeSent = false;
  let hitFlashTimer = 0;
  let hitSparkLife = 0;
  let dissolveTimer = 0;
  let walkPhase = 0;

  // Shockwave state
  let shockwaveActive = false;
  let shockwaveX = 0;
  let shockwaveZ = 0;
  let shockwaveRadius = 1.0;
  let shockwaveHitSent = false;

  // Live DPS benchmark tracker for testing Lv. 45 weapons
  let combatStartTime: number | null = null;
  let lastHitTime = 0;
  let totalDamageDealt = 0;
  let currentDps = 0;

  const clampInsideArena = (x: number, z: number): [number, number] => {
    const r = Math.hypot(x, z);
    const maxR = 10.6;
    if (r > maxR) {
      const s = maxR / r;
      return [x * s, z * s];
    }
    return [x, z];
  };

  const resetOrbsAndShockwave = () => {
    shockwaveActive = false;
    shockwaveRing.visible = false;
    shockwaveMat.opacity = 0;
    orbs.forEach((o) => {
      o.active = false;
      o.mesh.visible = false;
    });
  };

  const spawnOrbFan = (originX: number, originZ: number, playerX: number, playerZ: number) => {
    const baseAngle = Math.atan2(playerZ - originZ, playerX - originX);
    const spreadAngles = [-0.36, 0, 0.36];
    let spawned = 0;
    for (const orb of orbs) {
      if (orb.active || spawned >= spreadAngles.length) continue;
      const a = baseAngle + spreadAngles[spawned];
      const spd = 7.4;
      orb.active = true;
      orb.x = originX + Math.cos(a) * 1.3;
      orb.y = 1.35;
      orb.z = originZ + Math.sin(a) * 1.3;
      orb.vx = Math.cos(a) * spd;
      orb.vz = Math.sin(a) * spd;
      orb.life = 2.6;
      orb.mesh.position.set(orb.x, orb.y, orb.z);
      orb.mesh.visible = true;
      spawned += 1;
    }
  };

  const triggerHitSparks = (intensityBoost: boolean) => {
    hitSparkLife = 0.55;
    const posAttr = hitSparkGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < hitSparkCount; i++) {
      posAttr.setXYZ(i, (Math.random() - 0.5) * 0.9, 1.9 + Math.random() * 1.3, 0.35);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.2 + Math.random() * (intensityBoost ? 5.6 : 3.4);
      hitSparkVel[i * 3] = Math.cos(a) * spd;
      hitSparkVel[i * 3 + 1] = 1.4 + Math.random() * 3.8;
      hitSparkVel[i * 3 + 2] = Math.sin(a) * spd;
    }
    posAttr.needsUpdate = true;
  };

  const physics: WorldPhysicsData = {
    arenaRadius: 13.8,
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
    spawnOrResetBoss() {
      // Fixed Lv. 45 Raid Boss matching the Boss Portal (Nv. 45) label with exact Lv. 45 parity stats!
      bossHp = bossMaxHp;
      bossAlive = true;
      bossPhase = 1;
      bossX = 0;
      bossZ = -4.5;
      bossYaw = 0;
      aiState = 'stalk';
      aiTimer = 0;
      attackCooldown = 1.6;
      attackCycleIdx = 0;
      strikeSent = false;
      hitFlashTimer = 0;
      hitSparkLife = 0;
      dissolveTimer = 0;
      combatStartTime = null;
      lastHitTime = 0;
      totalDamageDealt = 0;
      currentDps = 0;

      resetOrbsAndShockwave();

      bossRoot.visible = true;
      bossRoot.position.set(bossX, 0, bossZ);
      bossPivot.scale.setScalar(1);
      bossPivot.rotation.set(0, 0, 0);
      bossMagmaCoreMat.color.setHex(0xff6b2b);
      bossMagmaCoreMat.emissive.setHex(0xff3300);
      bossMagmaCoreMat.emissiveIntensity = 2.1;
      bossAuraRingMat.color.setHex(0xff3b1f);
      bossLight.color.setHex(0xff451a);
      bossLight.intensity = 4.0;
    },
    getBossStatus(px: number, pz: number): BossStatusSnapshot {
      return {
        name: getBossDisplayName(),
        bossLevel,
        hp: bossHp,
        maxHp: bossMaxHp,
        alive: bossAlive,
        phase: bossPhase,
        dist: Math.hypot(px - bossX, pz - bossZ),
        x: bossX,
        z: bossZ,
        dps: currentDps,
        totalDamageDealt,
      };
    },
    applyHit(px, pz, maxRange, damage, _attackType, isCrit): BossHitResult {
      const bossName = getBossDisplayName();
      if (!bossAlive) {
        return {
          hit: false,
          defeated: false,
          enteredPhase2: false,
          bossName,
          bossLevel,
          hp: 0,
          maxHp: bossMaxHp,
          phase: bossPhase,
          dps: currentDps,
        };
      }

      // Boss has a larger 1.45m body radius so melee strikes connect comfortably around his hitbox
      const dist = Math.hypot(px - bossX, pz - bossZ);
      if (dist > maxRange + 1.35) {
        return {
          hit: false,
          defeated: false,
          enteredPhase2: false,
          bossName,
          bossLevel,
          hp: bossHp,
          maxHp: bossMaxHp,
          phase: bossPhase,
          dps: currentDps,
        };
      }

      const dealt = applyDefMitigation(damage, bossDef);
      const now = performance.now() / 1000;
      if (combatStartTime === null) {
        combatStartTime = now;
      }
      lastHitTime = now;
      totalDamageDealt += dealt;
      const combatElapsed = Math.max(0.6, lastHitTime - combatStartTime);
      currentDps = Math.round(totalDamageDealt / combatElapsed);

      bossHp = Math.max(0, bossHp - dealt);
      hitFlashTimer = 0.16;
      triggerHitSparks(isCrit);

      let enteredPhase2 = false;
      if (bossPhase === 1 && bossHp > 0 && bossHp <= bossMaxHp * 0.5) {
        bossPhase = 2;
        enteredPhase2 = true;
        bossMagmaCoreMat.color.setHex(0xfff066);
        bossMagmaCoreMat.emissive.setHex(0xff1e00);
        bossMagmaCoreMat.emissiveIntensity = 3.2;
        bossLight.color.setHex(0xff2200);
        triggerHitSparks(true);
      }

      let defeated = false;
      if (bossHp <= 0) {
        bossAlive = false;
        defeated = true;
        dissolveTimer = 1.1;
        resetOrbsAndShockwave();
        triggerHitSparks(true);
      }

      return {
        hit: true,
        defeated,
        enteredPhase2,
        bossName: getBossDisplayName(),
        bossLevel,
        hp: bossHp,
        maxHp: bossMaxHp,
        phase: bossPhase,
        dps: currentDps,
      };
    },
    hitTestBoss(raycaster: THREE.Raycaster) {
      if (!bossAlive || !bossRoot.visible) return false;
      return raycaster.intersectObject(bossPivot, true).length > 0;
    },
    update(dt, elapsed, playerX, playerY, playerZ, nearReturnPortal): BossUpdateResult {
      const result: BossUpdateResult = {
        playerDamageTaken: 0,
        attackerName: getBossDisplayName(),
        attackKind: null,
      };
      if (!group.visible) return result;

      // Environment animations
      centerSeal.rotation.z = elapsed * 0.2;
      magmaMat.opacity = 0.68 + Math.sin(elapsed * 2.4) * 0.12;
      brazierFlames.forEach((f, idx) => {
        f.rotation.y = elapsed * 2.2 + idx;
        const s = 0.9 + Math.sin(elapsed * 6.5 + idx * 1.3) * 0.16;
        f.scale.set(0.85 * s, 1.45 * s, 0.85 * s);
      });
      brazierLights.forEach((l, idx) => {
        l.intensity = 3.2 + Math.sin(elapsed * 5.8 + idx * 1.7) * 0.55;
      });

      const emberAttr = emberGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < emberCount; i++) {
        const t = (emberSeeds[i] + elapsed * 0.14) % 1;
        const a = emberSeeds[i] * Math.PI * 2 * 9 + elapsed * 0.25;
        const r = 4.2 + ((i * 19) % 13);
        emberAttr.setXYZ(i, Math.cos(a) * r, 0.2 + t * 9.5, Math.sin(a) * r);
      }
      emberAttr.needsUpdate = true;

      returnPortal.update(dt, elapsed, nearReturnPortal);

      // Update boss hit sparks
      if (hitSparkLife > 0) {
        hitSparkLife = Math.max(0, hitSparkLife - dt);
        hitSparkMat.opacity = Math.min(1, hitSparkLife * 2.1);
        const posAttr = hitSparkGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < hitSparkCount; i++) {
          const sx = posAttr.getX(i) + hitSparkVel[i * 3] * dt;
          const sy = posAttr.getY(i) + hitSparkVel[i * 3 + 1] * dt;
          const sz = posAttr.getZ(i) + hitSparkVel[i * 3 + 2] * dt;
          hitSparkVel[i * 3 + 1] -= 6.8 * dt;
          posAttr.setXYZ(i, sx, sy, sz);
        }
        posAttr.needsUpdate = true;
      } else {
        hitSparkMat.opacity = 0;
      }

      // Update expanding magma shockwave ring (Elid can jump over it!)
      if (shockwaveActive) {
        shockwaveRadius += (bossPhase === 2 ? 10.6 : 8.8) * dt;
        const maxShockRadius = 11.8;
        const progress = Math.min(1, shockwaveRadius / maxShockRadius);
        shockwaveRing.position.set(shockwaveX, 0.16, shockwaveZ);
        shockwaveRing.scale.set(shockwaveRadius, shockwaveRadius, 1);
        shockwaveMat.opacity = (1 - progress) * 0.9;

        const playerDistFromWave = Math.hypot(playerX - shockwaveX, playerZ - shockwaveZ);
        if (
          !shockwaveHitSent &&
          Math.abs(playerDistFromWave - shockwaveRadius) < 0.85 &&
          playerY < 0.45
        ) {
          shockwaveHitSent = true;
          result.playerDamageTaken += Math.round(bossAtk * (bossPhase === 2 ? 1.25 : 1.0));
          result.attackKind = 'shockwave';
        }

        if (shockwaveRadius >= maxShockRadius) {
          shockwaveActive = false;
          shockwaveRing.visible = false;
          shockwaveMat.opacity = 0;
        }
      }

      // Update Abyssal Energy Orbs (Phase 2)
      for (const orb of orbs) {
        if (!orb.active) continue;
        orb.life -= dt;
        orb.x += orb.vx * dt;
        orb.z += orb.vz * dt;
        orb.mesh.position.set(orb.x, orb.y + Math.sin(elapsed * 12) * 0.14, orb.z);
        orb.mesh.rotation.y += dt * 5;

        const dOrb = Math.hypot(playerX - orb.x, playerZ - orb.z);
        if (dOrb < 1.05 && playerY < 1.9) {
          orb.active = false;
          orb.mesh.visible = false;
          result.playerDamageTaken += Math.round(bossAtk * 0.85);
          result.attackKind = 'orb';
          continue;
        }
        if (orb.life <= 0 || Math.hypot(orb.x, orb.z) > 15.2) {
          orb.active = false;
          orb.mesh.visible = false;
        }
      }

      // Boss defeat dissolve animation
      if (!bossAlive) {
        if (dissolveTimer > 0) {
          dissolveTimer = Math.max(0, dissolveTimer - dt);
          const t = dissolveTimer / 1.1;
          bossPivot.scale.set(1 + (1 - t) * 0.35, t, 1 + (1 - t) * 0.35);
          bossPivot.rotation.y += dt * 5.2;
          bossLight.intensity = t * 8.0;
          if (dissolveTimer <= 0) {
            bossRoot.visible = false;
          }
        }
        return result;
      }

      // Boss AI & Kinematics
      const toPlayerX = playerX - bossX;
      const toPlayerZ = playerZ - bossZ;
      const dist = Math.hypot(toPlayerX, toPlayerZ) || 0.001;
      const dirX = toPlayerX / dist;
      const dirZ = toPlayerZ / dist;

      const phaseSpeedMul = bossPhase === 2 ? 1.24 : 1.0;
      attackCooldown = Math.max(0, attackCooldown - dt * phaseSpeedMul);

      let targetRightArmX = -0.25;
      let targetRightArmZ = 0.15;
      let targetLeftArmX = -0.18;
      let targetUpperYaw = 0;
      let targetUpperPitch = 0;
      let auraScale = 1 + Math.sin(elapsed * 3.8) * 0.07;
      let isWalking = false;

      if (aiState === 'stalk') {
        const moveSpeed = 2.65 * phaseSpeedMul;
        if (dist > 3.1) {
          bossX += dirX * moveSpeed * dt;
          bossZ += dirZ * moveSpeed * dt;
          isWalking = true;
        }
        bossAuraRingMat.color.setHex(bossPhase === 2 ? 0xff1e00 : 0xff3b1f);

        if (attackCooldown <= 0) {
          if (bossPhase === 2 && dist > 4.6 && attackCycleIdx % 3 === 2) {
            aiState = 'orb_cast';
            aiTimer = 0.78;
            strikeSent = false;
          } else if (dist <= 4.6 && attackCycleIdx % 2 === 0) {
            aiState = 'cleave_windup';
            aiTimer = bossPhase === 2 ? 0.56 : 0.72;
            strikeSent = false;
          } else if (dist <= 8.5) {
            aiState = 'slam_windup';
            aiTimer = bossPhase === 2 ? 0.72 : 0.88;
            strikeSent = false;
          }
        }
      } else if (aiState === 'cleave_windup') {
        aiTimer -= dt;
        targetRightArmX = -2.15;
        targetRightArmZ = 0.65;
        targetUpperYaw = -0.55;
        targetUpperPitch = -0.12;
        auraScale = 1.38 + Math.sin(elapsed * 20) * 0.12;
        bossAuraRingMat.color.setHex(0xfbbf24);

        if (aiTimer <= 0) {
          aiState = 'cleave_strike';
          aiTimer = 0.34;
          strikeSent = false;
        }
      } else if (aiState === 'cleave_strike') {
        aiTimer -= dt;
        targetRightArmX = 0.95;
        targetRightArmZ = -0.95;
        targetUpperYaw = 0.72;
        targetUpperPitch = 0.24;
        auraScale = 1.55;
        bossAuraRingMat.color.setHex(0xff1e00);

        if (!strikeSent && dist <= 4.35) {
          strikeSent = true;
          result.playerDamageTaken += Math.round(bossAtk * (bossPhase === 2 ? 1.3 : 1.05));
          result.attackKind = 'cleave';
        }
        if (aiTimer <= 0) {
          aiState = 'recover';
          aiTimer = bossPhase === 2 ? 0.62 : 0.85;
          attackCooldown = bossPhase === 2 ? 1.15 : 1.55;
          attackCycleIdx += 1;
        }
      } else if (aiState === 'slam_windup') {
        aiTimer -= dt;
        targetRightArmX = -2.75;
        targetLeftArmX = -2.35;
        targetUpperPitch = -0.22;
        auraScale = 1.6 + Math.sin(elapsed * 24) * 0.16;
        bossAuraRingMat.color.setHex(0xf97316);

        if (aiTimer <= 0) {
          aiState = 'slam_impact';
          aiTimer = 0.45;
          strikeSent = false;
        }
      } else if (aiState === 'slam_impact') {
        aiTimer -= dt;
        targetRightArmX = 0.85;
        targetLeftArmX = 0.45;
        targetUpperPitch = 0.36;
        bossAuraRingMat.color.setHex(0xff2200);

        if (!strikeSent) {
          strikeSent = true;
          shockwaveActive = true;
          shockwaveX = bossX;
          shockwaveZ = bossZ;
          shockwaveRadius = 1.3;
          shockwaveHitSent = false;
          shockwaveRing.visible = true;
          triggerHitSparks(true);
        }
        if (aiTimer <= 0) {
          aiState = 'recover';
          aiTimer = bossPhase === 2 ? 0.72 : 0.95;
          attackCooldown = bossPhase === 2 ? 1.3 : 1.75;
          attackCycleIdx += 1;
        }
      } else if (aiState === 'orb_cast') {
        aiTimer -= dt;
        targetLeftArmX = -1.45;
        targetUpperYaw = 0.35;
        auraScale = 1.35 + Math.sin(elapsed * 18) * 0.12;
        bossAuraRingMat.color.setHex(0xf59e0b);

        if (!strikeSent && aiTimer <= 0.32) {
          strikeSent = true;
          spawnOrbFan(bossX, bossZ, playerX, playerZ);
        }
        if (aiTimer <= 0) {
          aiState = 'recover';
          aiTimer = 0.58;
          attackCooldown = 1.25;
          attackCycleIdx += 1;
        }
      } else if (aiState === 'recover') {
        aiTimer -= dt;
        if (aiTimer <= 0) {
          aiState = 'stalk';
        }
      }

      // Clamp boss inside arena
      const [cx, cz] = clampInsideArena(bossX, bossZ);
      bossX = cx;
      bossZ = cz;
      bossRoot.position.set(bossX, 0, bossZ);

      // Smoothly turn boss toward Elid
      const desiredYaw = Math.atan2(playerX - bossX, playerZ - bossZ);
      let yawDiff = desiredYaw - bossYaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      const turnRate = aiState === 'cleave_strike' ? 2.0 : 5.2;
      bossYaw += yawDiff * (1 - Math.exp(-turnRate * dt));
      bossPivot.rotation.y = bossYaw;

      // Leg marching & torso breathing animation
      if (isWalking) {
        walkPhase += dt * 4.8 * phaseSpeedMul;
      } else {
        walkPhase = THREE.MathUtils.damp(walkPhase, Math.round(walkPhase / Math.PI) * Math.PI, 6, dt);
      }
      const stride = isWalking ? Math.sin(walkPhase) * 0.42 : 0;
      leftLeg.rotation.x = THREE.MathUtils.damp(leftLeg.rotation.x, stride, 10, dt);
      rightLeg.rotation.x = THREE.MathUtils.damp(rightLeg.rotation.x, -stride, 10, dt);

      upperBody.position.y =
        1.5 + Math.abs(Math.sin(walkPhase)) * (isWalking ? 0.08 : 0) + Math.sin(elapsed * 2.5) * 0.04;
      upperBody.rotation.y = THREE.MathUtils.damp(upperBody.rotation.y, targetUpperYaw, 10, dt);
      upperBody.rotation.x = THREE.MathUtils.damp(upperBody.rotation.x, targetUpperPitch, 10, dt);

      rightArmPivot.rotation.x = THREE.MathUtils.damp(rightArmPivot.rotation.x, targetRightArmX, 12, dt);
      rightArmPivot.rotation.z = THREE.MathUtils.damp(rightArmPivot.rotation.z, targetRightArmZ, 12, dt);
      leftArmPivot.rotation.x = THREE.MathUtils.damp(leftArmPivot.rotation.x, targetLeftArmX, 10, dt);

      // Rotating molten back halos & pulsing furnace core
      backHaloOuter.rotation.z = elapsed * (bossPhase === 2 ? 1.85 : 0.95);
      backHaloInner.rotation.z = -elapsed * (bossPhase === 2 ? 2.4 : 1.3);
      furnaceCore.rotation.y = elapsed * 2.1;
      capeMesh.rotation.x = 0.16 + Math.sin(elapsed * 3.1) * 0.08 + (isWalking ? 0.12 : 0);
      bossAuraRing.scale.set(auraScale, auraScale, 1);

      // Hit flash & Phase 2 furious glow
      if (hitFlashTimer > 0) {
        hitFlashTimer = Math.max(0, hitFlashTimer - dt);
        bossObsidianMat.emissive.setHex(0xffe4b5);
        bossObsidianMat.emissiveIntensity = (hitFlashTimer / 0.16) * 1.35;
        bossLight.intensity = 6.5;
      } else if (bossPhase === 2) {
        bossObsidianMat.emissive.setHex(0x6b0f14);
        bossObsidianMat.emissiveIntensity = 0.48 + Math.sin(elapsed * 9) * 0.16;
        bossLight.intensity = 5.4 + Math.sin(elapsed * 8) * 0.9;
      } else {
        bossObsidianMat.emissive.setHex(0x220408);
        bossObsidianMat.emissiveIntensity = 0.22;
        bossLight.intensity = 4.0 + Math.sin(elapsed * 4) * 0.45;
      }

      return result;
    },
    dispose() {
      returnPortal.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
