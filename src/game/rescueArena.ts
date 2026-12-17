import * as THREE from 'three';
import { applyDefMitigation, getMonsterStatsForLevel, MAX_LEVEL } from '../data/leveling';
import { AttackType } from '../types/game';
import { CircleCollider, WorldPhysicsData } from './physics';
import { DimensionalPortalController, createDimensionalPortal } from './portalAndTrialRealm';
import {
  createArmorPlateTexture,
  createContactShadowTexture,
  createGraveyardGroundTexture,
  createSparkleParticleTexture,
  createStoneTexture,
} from './textures';

export interface RescueArenaUpdateResult {
  playerDamage: number;
  nearestMonster: {
    name: string;
    hp: number;
    maxHp: number;
    dist: number;
    x: number;
    z: number;
  } | null;
  monstersAlive: number;
  monstersTotal: number;
  allyProtected: boolean;
  allyJustProtected: boolean;
  allMonstersJustDefeated: boolean;
  nearAlly: boolean;
}

export interface RescueHitResult {
  hit: boolean;
  defeated: boolean;
  enemyName: string;
  monsterLevel: number;
  hp: number;
  maxHp: number;
  remainingAlive: number;
}

export interface RescueArenaController {
  group: THREE.Group;
  physics: WorldPhysicsData;
  returnPortal: DimensionalPortalController;
  allyHitMesh: THREE.Mesh;
  configureForRescue: () => void;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    playerFacingAngle: number,
    nearReturnPortal: boolean,
  ) => RescueArenaUpdateResult;
  applyHitToNearest: (
    playerX: number,
    playerZ: number,
    maxRange: number,
    damage: number,
    attackType: AttackType,
    isCrit: boolean,
  ) => RescueHitResult;
  dispose: () => void;
}

interface ShadowMonster {
  id: number;
  name: string;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  hpFill: THREE.Mesh;
  hpBarGroup: THREE.Group;
  flashMats: THREE.MeshStandardMaterial[];
  x: number;
  z: number;
  facingYaw: number;
  orbitAngle: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  deathTimer: number;
  hitFlash: number;
  recoil: number;
  attackCooldown: number;
  lungeProgress: number;
  lungeActive: boolean;
  lungeHitDealt: boolean;
  targetType: 'ally' | 'player';
}

export function createRescueArena(maxAnisotropy: number): RescueArenaController {
  const group = new THREE.Group();
  group.visible = false;
  const disposables: Array<{ dispose: () => void }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposables.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    disposables.push(mat);
    return mat;
  };

  const arenaRadius = 18.5;
  const groundTex = createGraveyardGroundTexture(maxAnisotropy);
  const stoneTex = createStoneTexture(maxAnisotropy, '#525b6e');
  const armorTex = createArmorPlateTexture(maxAnisotropy, false);
  const darkIronTex = createArmorPlateTexture(maxAnisotropy, true);
  const shadowTex = createContactShadowTexture();
  const sparkTex = createSparkleParticleTexture();
  disposables.push(groundTex, stoneTex, armorTex, darkIronTex, shadowTex, sparkTex);

  // =========================================================================
  // 1. MOONLIT RUINED COURTYARD ("Ruinas de la Guardia Caída")
  // =========================================================================
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      color: 0x262d3d,
      roughness: 0.92,
      metalness: 0.08,
    }),
  );
  const floor = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(arenaRadius + 4.5, 48)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x626b7e,
      roughness: 0.84,
      metalness: 0.12,
    }),
  );
  const darkStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x353b4a,
      roughness: 0.88,
      metalness: 0.16,
    }),
  );

  // Central shattered stone plaza disc where Aldric was ambushed
  const plazaDisc = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(7.2, 7.6, 0.08, 24)),
    darkStoneMat,
  );
  plazaDisc.position.set(0, 0.04, -1.5);
  plazaDisc.receiveShadow = true;
  group.add(plazaDisc);

  // Stone path connecting south Return Portal to central ambush courtyard
  for (let i = 0; i < 6; i++) {
    const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.08, 1.35)), stoneMat);
    slab.position.set(Math.sin(i * 0.7) * 0.18, 0.04, 10.2 - i * 1.85);
    slab.receiveShadow = true;
    group.add(slab);
  }

  // Ruined Perimeter Pillars & Flickering Braziers
  const circles: CircleCollider[] = [];
  const brazierFlames: THREE.Mesh[] = [];
  const brazierLights: Array<{ light: THREE.PointLight; base: number; phase: number }> = [];
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffa94d,
      toneMapped: false,
    }),
  );

  const pillarCount = 10;
  for (let i = 0; i < pillarCount; i++) {
    const angle = (i / pillarCount) * Math.PI * 2 + 0.25;
    const dist = arenaRadius - 2.4;
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;
    // Keep south portal approach clean
    if (pz > 10.5 && Math.abs(px) < 4.5) continue;

    const broken = i % 2 === 0;
    const h = broken ? 2.4 + (i % 3) * 0.45 : 4.2;
    const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.46, 0.56, h, 8)), stoneMat);
    col.position.set(px, h / 2, pz);
    col.castShadow = true;
    col.receiveShadow = true;
    group.add(col);

    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.32, 0.34, 1.32)), darkStoneMat);
    plinth.position.set(px, 0.17, pz);
    plinth.receiveShadow = true;
    group.add(plinth);

    circles.push({ id: `rescue_pillar_${i}`, x: px, z: pz, radius: 0.74, height: h });

    if (i % 2 === 1) {
      const bowl = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.24, 0.32, 8)), darkStoneMat);
      bowl.position.set(px * 0.84, 1.05, pz * 0.84);
      group.add(bowl);

      const stand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.96, 8)), darkStoneMat);
      stand.position.set(px * 0.84, 0.48, pz * 0.84);
      group.add(stand);

      const flame = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.22, 0)), flameMat);
      flame.position.set(px * 0.84, 1.34, pz * 0.84);
      flame.scale.set(0.85, 1.4, 0.85);
      group.add(flame);
      brazierFlames.push(flame);

      const light = new THREE.PointLight(0xff9233, 2.2, 12.5, 1.8);
      light.position.set(px * 0.84, 1.75, pz * 0.84);
      group.add(light);
      brazierLights.push({ light, base: 2.2, phase: i * 1.3 });
    }
  }

  // Return Dimensional Portal (South edge of courtyard)
  const returnPortalPos = { x: 0, y: 0, z: 12.2 };
  const returnPortal = createDimensionalPortal(returnPortalPos, 'return');
  returnPortal.setActive(true);
  group.add(returnPortal.group);

  // =========================================================================
  // 2. DEFENDING ALLY NPC: "ESCUDERO ALDRIC" WITH UNGEMMED IRON SHIELD
  // =========================================================================
  const allyRoot = new THREE.Group();
  allyRoot.position.set(0, 0, -2.2);
  group.add(allyRoot);

  const allyShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(1.3, 1.3)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.5,
      }),
    ),
  );
  allyShadow.rotation.x = -Math.PI / 2;
  allyShadow.position.y = 0.09;
  allyRoot.add(allyShadow);

  const allyRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const allyRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.68, 0.82, 32)), allyRingMat);
  allyRing.rotation.x = -Math.PI / 2;
  allyRing.position.y = 0.1;
  allyRoot.add(allyRing);

  const allyPivot = new THREE.Group();
  allyRoot.add(allyPivot);

  const allyTunicMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x26466d,
      roughness: 0.78,
      metalness: 0.12,
    }),
  );
  const allySteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: armorTex,
      color: 0xbac6d4,
      roughness: 0.36,
      metalness: 0.76,
    }),
  );
  // Plain forged iron/steel materials for UNGEMMED shield (ZERO gems, ZERO glowing crystals!)
  const plainShieldSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: armorTex,
      color: 0x9aa6b5,
      roughness: 0.44,
      metalness: 0.72,
    }),
  );
  const plainShieldRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkIronTex,
      color: 0x3a4250,
      roughness: 0.52,
      metalness: 0.68,
    }),
  );
  const allySkinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xebc6a6,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const allyHairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b4423,
      roughness: 0.82,
      metalness: 0.06,
    }),
  );
  const allyLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b3424,
      roughness: 0.86,
      metalness: 0.08,
    }),
  );

  // Articulated legs for jogging behind Elid
  const allyLeftLeg = new THREE.Group();
  allyLeftLeg.position.set(-0.11, 0.74, 0);
  allyPivot.add(allyLeftLeg);
  const allyRightLeg = new THREE.Group();
  allyRightLeg.position.set(0.11, 0.74, 0);
  allyPivot.add(allyRightLeg);

  [allyLeftLeg, allyRightLeg].forEach((legGroup) => {
    const thigh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.074, 0.064, 0.4, 8)), allyLeatherMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    legGroup.add(thigh);
    const boot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.072, 0.34, 8)), plainShieldRimMat);
    boot.position.y = -0.55;
    boot.castShadow = true;
    legGroup.add(boot);
  });

  // Upper body pivot (allows defensive crouch & grateful bow!)
  const allyUpper = new THREE.Group();
  allyUpper.position.set(0, 0.74, 0);
  allyPivot.add(allyUpper);

  const allyTorso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.21, 0.175, 0.54, 12)), allySteelMat);
  allyTorso.position.y = 0.28;
  allyTorso.castShadow = true;
  allyUpper.add(allyTorso);

  const allyTabard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.62, 0.36)), allyTunicMat);
  allyTabard.position.set(0, 0.12, 0.02);
  allyUpper.add(allyTabard);

  const allyCape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.72, 0.04)), allyTunicMat);
  allyCape.position.set(0, 0.14, -0.19);
  allyCape.rotation.x = 0.08;
  allyUpper.add(allyCape);

  // Head & Chestnut Hair
  const allyHeadPivot = new THREE.Group();
  allyHeadPivot.position.set(0, 0.6, 0);
  allyUpper.add(allyHeadPivot);

  const allyHead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.15, 14, 12)), allySkinMat);
  allyHead.position.y = 0.12;
  allyHead.castShadow = true;
  allyHeadPivot.add(allyHead);

  const allyHair = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    allyHairMat,
  );
  allyHair.position.set(0, 0.15, -0.02);
  allyHeadPivot.add(allyHair);

  const allyEyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  [-0.05, 0.05].forEach((ex) => {
    const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.016, 6, 6)), allyEyeMat);
    eye.position.set(ex, 0.13, 0.135);
    allyHeadPivot.add(eye);
  });

  // Left Arm + UNGEMMED HEATER SHIELD
  const allyLeftArm = new THREE.Group();
  allyLeftArm.position.set(-0.24, 0.48, 0);
  allyUpper.add(allyLeftArm);

  const leftPauldron = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65)),
    allySteelMat,
  );
  allyLeftArm.add(leftPauldron);

  const leftForearm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.052, 0.42, 8)), allySteelMat);
  leftForearm.position.set(0, -0.22, 0.06);
  leftForearm.rotation.x = -0.28;
  leftForearm.castShadow = true;
  allyLeftArm.add(leftForearm);

  // Plain Forged Heater Shield (100% UNGEMMED: steel plate + dark iron border + simple steel boss + rivets)
  const shieldGroup = new THREE.Group();
  shieldGroup.position.set(-0.04, -0.28, 0.18);
  allyLeftArm.add(shieldGroup);

  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, -0.4);
  shieldShape.quadraticCurveTo(0.27, -0.22, 0.28, 0.14);
  shieldShape.lineTo(0.25, 0.34);
  shieldShape.quadraticCurveTo(0, 0.4, -0.25, 0.34);
  shieldShape.lineTo(-0.28, 0.14);
  shieldShape.quadraticCurveTo(-0.27, -0.22, 0, -0.4);

  const shieldBodyGeo = trackGeo(
    new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.042,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    }),
  );
  shieldBodyGeo.translate(0, 0, -0.021);
  const shieldPlate = new THREE.Mesh(shieldBodyGeo, plainShieldSteelMat);
  shieldPlate.castShadow = true;
  shieldGroup.add(shieldPlate);

  // Raised dark iron cross reinforcement & outer rim (no gems!)
  const vertBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.66, 0.056)), plainShieldRimMat);
  vertBand.position.set(0, -0.01, 0.008);
  shieldGroup.add(vertBand);

  const horizBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.48, 0.055, 0.056)), plainShieldRimMat);
  horizBand.position.set(0, 0.11, 0.008);
  shieldGroup.add(horizBand);

  // Plain iron central dome boss (metallic, non-emissive)
  const ironBoss = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.08, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)),
    plainShieldRimMat,
  );
  ironBoss.rotation.x = Math.PI / 2;
  ironBoss.position.set(0, 0.11, 0.024);
  shieldGroup.add(ironBoss);

  // Small iron rivets around shield border
  const rivetPositions: Array<[number, number]> = [
    [-0.19, 0.27],
    [0.19, 0.27],
    [-0.22, 0.05],
    [0.22, 0.05],
    [-0.14, -0.18],
    [0.14, -0.18],
  ];
  const rivetGeo = trackGeo(new THREE.SphereGeometry(0.015, 6, 6));
  rivetPositions.forEach(([rx, ry]) => {
    const rivet = new THREE.Mesh(rivetGeo, plainShieldRimMat);
    rivet.position.set(rx, ry, 0.032);
    shieldGroup.add(rivet);
  });

  // Right Arm (braces behind shield while defending; salutes Elid when rescued!)
  const allyRightArm = new THREE.Group();
  allyRightArm.position.set(0.24, 0.48, 0);
  allyUpper.add(allyRightArm);

  const rightPauldron = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65)),
    allySteelMat,
  );
  allyRightArm.add(rightPauldron);

  const rightForearm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.052, 0.42, 8)), allySteelMat);
  rightForearm.position.set(0, -0.22, 0.05);
  rightForearm.rotation.x = -0.22;
  rightForearm.castShadow = true;
  allyRightArm.add(rightForearm);

  // Metallic spark burst on shield block impacts
  const blockSparkCount = 12;
  const blockSparkPos = new Float32Array(blockSparkCount * 3);
  const blockSparkVel: Array<{ x: number; y: number; z: number; life: number }> = [];
  for (let i = 0; i < blockSparkCount; i++) {
    blockSparkPos[i * 3 + 1] = -20;
    blockSparkVel.push({ x: 0, y: 0, z: 0, life: 0 });
  }
  const blockSparkGeo = trackGeo(new THREE.BufferGeometry());
  blockSparkGeo.setAttribute('position', new THREE.BufferAttribute(blockSparkPos, 3));
  const blockSparkMat = trackMat(
    new THREE.PointsMaterial({
      map: sparkTex,
      color: 0xffe4b5,
      size: 0.22,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const blockSparkPoints = new THREE.Points(blockSparkGeo, blockSparkMat);
  blockSparkPoints.frustumCulled = false;
  allyRoot.add(blockSparkPoints);

  const triggerShieldSparks = () => {
    const fwdX = Math.sin(allyFacingYaw);
    const fwdZ = Math.cos(allyFacingYaw);
    for (let i = 0; i < blockSparkCount; i++) {
      const spread = (Math.random() - 0.5) * 1.4;
      blockSparkVel[i] = {
        x: fwdX * (1.2 + Math.random() * 1.8) + Math.cos(allyFacingYaw) * spread,
        y: 0.8 + Math.random() * 1.9,
        z: fwdZ * (1.2 + Math.random() * 1.8) - Math.sin(allyFacingYaw) * spread,
        life: 0.28 + Math.random() * 0.22,
      };
      blockSparkPos[i * 3] = fwdX * 0.45 + (Math.random() - 0.5) * 0.22;
      blockSparkPos[i * 3 + 1] = 1.08 + (Math.random() - 0.5) * 0.24;
      blockSparkPos[i * 3 + 2] = fwdZ * 0.45 + (Math.random() - 0.5) * 0.22;
    }
    (blockSparkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  };

  // Floating Gratitude Beacon above Aldric once all monsters are dead
  const rescueMarkerMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      toneMapped: false,
    }),
  );
  const rescueMarker = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.14, 0)), rescueMarkerMat);
  rescueMarker.position.set(0, 2.25, 0);
  rescueMarker.visible = false;
  allyRoot.add(rescueMarker);

  // Invisible click/tap target on Aldric
  const allyHitMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.75, 0.75, 2.2, 10)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  allyHitMesh.position.y = 1.1;
  allyRoot.add(allyHitMesh);

  // =========================================================================
  // 3. FIVE SHADOW MONSTERS ATTACKING ESCUDERO ALDRIC
  // =========================================================================
  const monsters: ShadowMonster[] = [];
  const monstersTotal = 5;
  const monsterNames = [
    'Acechador Sombrío',
    'Bestia de Ceniza',
    'Merodeador Abisal',
    'Garra de Penumbra',
    'Aullador del Ocaso',
  ];

  const createMonster = (idx: number): ShadowMonster => {
    const mRoot = new THREE.Group();
    const mBodyPivot = new THREE.Group();
    mRoot.add(mBodyPivot);

    const obsidianMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1629,
        roughness: 0.62,
        metalness: 0.26,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      }),
    );
    const spineMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x4c1d6e,
        roughness: 0.45,
        metalness: 0.35,
        emissive: new THREE.Color(0x280d42),
        emissiveIntensity: 0.35,
      }),
    );
    const eyeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff4d6d,
        toneMapped: false,
      }),
    );

    const mShadow = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.4, 1.4)),
      trackMat(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.5,
        }),
      ),
    );
    mShadow.rotation.x = -Math.PI / 2;
    mShadow.position.y = 0.08;
    mRoot.add(mShadow);

    // Hunched muscular torso & spiked back
    const torso = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.36, 1)), obsidianMat);
    torso.scale.set(1.05, 1.25, 0.95);
    torso.position.set(0, 0.98, 0);
    torso.castShadow = true;
    mBodyPivot.add(torso);

    [-0.18, 0.18].forEach((lx) => {
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.06, 0.68, 7)), obsidianMat);
      leg.position.set(lx, 0.34, -0.04);
      leg.castShadow = true;
      mBodyPivot.add(leg);
    });

    // Horned skull-like beast head
    const head = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.24, 1)), obsidianMat);
    head.scale.set(0.95, 0.85, 1.15);
    head.position.set(0, 1.44, 0.16);
    head.castShadow = true;
    mBodyPivot.add(head);

    [-1, 1].forEach((side) => {
      const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.32, 6)), spineMat);
      horn.position.set(side * 0.16, 1.62, 0.08);
      horn.rotation.set(-0.35, 0, -side * 0.48);
      mBodyPivot.add(horn);

      const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 6, 6)), eyeMat);
      eye.position.set(side * 0.085, 1.46, 0.36);
      mBodyPivot.add(eye);
    });

    // Clawed Arms
    const buildClawArm = (side: -1 | 1) => {
      const armPivot = new THREE.Group();
      armPivot.position.set(side * 0.38, 1.18, 0.06);
      const upper = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.065, 0.56, 7)), obsidianMat);
      upper.position.set(0, -0.24, 0.12);
      upper.rotation.x = -0.52;
      upper.castShadow = true;
      armPivot.add(upper);

      [-0.04, 0, 0.04].forEach((cx) => {
        const claw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.02, 0.22, 5)), spineMat);
        claw.position.set(cx, -0.5, 0.32);
        claw.rotation.x = Math.PI * 0.65;
        armPivot.add(claw);
      });
      mBodyPivot.add(armPivot);
      return armPivot;
    };
    const leftArm = buildClawArm(-1);
    const rightArm = buildClawArm(1);

    // Overhead 3D HP bar
    const hpBarGroup = new THREE.Group();
    hpBarGroup.position.set(0, 2.02, 0);
    const hpBg = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.92, 0.11)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0x0b0f18, side: THREE.DoubleSide })),
    );
    hpBarGroup.add(hpBg);
    const hpFillGeo = trackGeo(new THREE.PlaneGeometry(0.86, 0.07));
    hpFillGeo.translate(0.43, 0, 0);
    const hpFill = new THREE.Mesh(
      hpFillGeo,
      trackMat(new THREE.MeshBasicMaterial({ color: 0xf43f5e, side: THREE.DoubleSide, toneMapped: false })),
    );
    hpFill.position.set(-0.43, 0, 0.01);
    hpBarGroup.add(hpFill);
    mRoot.add(hpBarGroup);

    group.add(mRoot);

    return {
      id: idx,
      name: monsterNames[idx % monsterNames.length],
      root: mRoot,
      bodyPivot: mBodyPivot,
      leftArm,
      rightArm,
      hpFill,
      hpBarGroup,
      flashMats: [obsidianMat, spineMat],
      x: 0,
      z: 0,
      facingYaw: 0,
      orbitAngle: (idx / monstersTotal) * Math.PI * 2,
      hp: 300,
      maxHp: 300,
      alive: true,
      deathTimer: 0,
      hitFlash: 0,
      recoil: 0,
      attackCooldown: 0.7 + idx * 0.45,
      lungeProgress: 0,
      lungeActive: false,
      lungeHitDealt: false,
      targetType: 'ally',
    };
  };

  for (let i = 0; i < monstersTotal; i++) {
    monsters.push(createMonster(i));
  }

  // Ally state variables
  let allyX = 0;
  let allyZ = -2.2;
  let allyFacingYaw = 0;
  let allyProtected = false;
  let allyRescued = false;
  let shieldGuardBlend = 1;
  let shieldImpactRecoil = 0;
  let allyWalkPhase = 0;
  let victoryDispatched = false;

  // Fixed Level 5 parity monster stats for Rescue Arena (Ruinas de la Guardia Caída)
  const RESCUE_MONSTER_LEVEL = 5;
  const rescueParityStats = getMonsterStatsForLevel(RESCUE_MONSTER_LEVEL, 'normal');
  const currentMonsterLevel = RESCUE_MONSTER_LEVEL;
  const currentMonsterAtk = rescueParityStats.atk;
  const currentMonsterDef = rescueParityStats.def;

  const physics: WorldPhysicsData = {
    arenaRadius,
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
    allyHitMesh,
    configureForRescue() {
      allyX = 0;
      allyZ = -2.2;
      allyFacingYaw = 0;
      allyRoot.position.set(allyX, 0, allyZ);
      allyProtected = false;
      allyRescued = false;
      shieldGuardBlend = 1;
      shieldImpactRecoil = 0;
      victoryDispatched = false;
      rescueMarker.visible = false;

      const scaledMaxHp = rescueParityStats.hp;
      monsters.forEach((m, i) => {
        const angle = (i / monstersTotal) * Math.PI * 2 + 0.35;
        const radius = 2.65 + (i % 2) * 0.35;
        const baseName = monsterNames[i % monsterNames.length];
        m.name = `${baseName} (Nv.${currentMonsterLevel})`;
        m.x = allyX + Math.cos(angle) * radius;
        m.z = allyZ + Math.sin(angle) * radius;
        m.orbitAngle = angle;
        m.facingYaw = Math.atan2(allyX - m.x, allyZ - m.z);
        m.hp = scaledMaxHp;
        m.maxHp = scaledMaxHp;
        m.alive = true;
        m.deathTimer = 0;
        m.hitFlash = 0;
        m.recoil = 0;
        m.attackCooldown = 0.55 + i * 0.42;
        m.lungeProgress = 0;
        m.lungeActive = false;
        m.lungeHitDealt = false;
        m.targetType = 'ally';
        m.root.visible = true;
        m.root.position.set(m.x, 0, m.z);
        m.root.scale.setScalar(1);
        m.bodyPivot.rotation.set(0, m.facingYaw, 0);
        m.hpFill.scale.x = 1;
        m.hpBarGroup.visible = true;
      });
    },

    update(dt, elapsed, playerX, playerZ, playerFacingAngle, nearReturnPortal) {
      returnPortal.update(dt, elapsed, nearReturnPortal);

      // Flicker courtyard braziers
      brazierFlames.forEach((flame, idx) => {
        const s = 0.88 + Math.sin(elapsed * 8.2 + idx * 1.9) * 0.16;
        flame.scale.set(0.85 * s, 1.38 * s, 0.85 * s);
        flame.rotation.y = elapsed * 2.2 + idx;
      });
      brazierLights.forEach((b) => {
        b.light.intensity = b.base + Math.sin(elapsed * 6.5 + b.phase) * 0.38;
      });

      let monstersAlive = 0;
      let nearestMonster: RescueArenaUpdateResult['nearestMonster'] = null;
      let nearestMonsterToAlly: { x: number; z: number; dist: number } | null = null;
      let playerDamage = 0;

      // Count alive monsters & check if Elid arrived close enough to step in and protect Aldric!
      const distPlayerToAlly = Math.hypot(playerX - allyX, playerZ - allyZ);
      let allyJustProtected = false;
      if (!allyProtected && !allyRescued && distPlayerToAlly <= 5.2) {
        allyProtected = true;
        allyJustProtected = true;
      }

      for (const m of monsters) {
        if (!m.alive) {
          if (m.deathTimer > 0) {
            m.deathTimer = Math.max(0, m.deathTimer - dt);
            const t = m.deathTimer / 0.55;
            m.root.scale.set(1 + (1 - t) * 0.25, Math.max(0.01, t), 1 + (1 - t) * 0.25);
            m.bodyPivot.rotation.x = (1 - t) * 1.1;
            if (m.deathTimer === 0) {
              m.root.visible = false;
            }
          }
          continue;
        }

        monstersAlive += 1;

        // Once Elid intervenes, all monsters aggro onto Elid instead of Aldric!
        if (allyProtected) {
          m.targetType = 'player';
        }

        const targetX = m.targetType === 'player' ? playerX : allyX;
        const targetZ = m.targetType === 'player' ? playerZ : allyZ;
        const dx = targetX - m.x;
        const dz = targetZ - m.z;
        const distToTarget = Math.hypot(dx, dz);

        // Separation from other monsters so they never stack on one spot
        let sepX = 0;
        let sepZ = 0;
        for (const other of monsters) {
          if (!other.alive || other.id === m.id) continue;
          const ox = m.x - other.x;
          const oz = m.z - other.z;
          const od = Math.hypot(ox, oz);
          if (od > 0.01 && od < 1.55) {
            const push = (1.55 - od) * 2.8;
            sepX += (ox / od) * push;
            sepZ += (oz / od) * push;
          }
        }

        const desiredRange = m.targetType === 'ally' ? 2.15 : 1.72;
        const moveSpeed = m.targetType === 'ally' ? 2.8 : 3.45;

        if (!m.lungeActive) {
          if (distToTarget > desiredRange + 0.18) {
            const inv = 1 / Math.max(0.001, distToTarget);
            m.x += (dx * inv * moveSpeed + sepX) * dt;
            m.z += (dz * inv * moveSpeed + sepZ) * dt;
          } else {
            // Menacing circling strafe around target
            m.orbitAngle += dt * (m.id % 2 === 0 ? 0.65 : -0.65);
            const strafeX = -dz / Math.max(0.001, distToTarget);
            const strafeZ = dx / Math.max(0.001, distToTarget);
            const sign = m.id % 2 === 0 ? 1 : -1;
            m.x += (strafeX * sign * 0.85 + sepX) * dt;
            m.z += (strafeZ * sign * 0.85 + sepZ) * dt;
          }

          m.attackCooldown -= dt;
          if (m.attackCooldown <= 0 && distToTarget <= desiredRange + 0.7) {
            m.lungeActive = true;
            m.lungeProgress = 0;
            m.lungeHitDealt = false;
            m.attackCooldown = m.targetType === 'ally' ? 1.55 + Math.random() * 0.85 : 1.85 + Math.random() * 0.7;
          }
        } else {
          m.lungeProgress += dt * 3.1;
          const strikeWave = Math.sin(Math.min(1, m.lungeProgress) * Math.PI);
          m.bodyPivot.position.z = strikeWave * 0.55;
          m.leftArm.rotation.x = -strikeWave * 1.45;
          m.rightArm.rotation.x = -strikeWave * 1.45;

          if (!m.lungeHitDealt && m.lungeProgress >= 0.48) {
            m.lungeHitDealt = true;
            if (m.targetType === 'ally' && distToTarget <= 3.1) {
              // Monster strikes Aldric's ungemmed iron shield -> shield block recoil & sparks!
              shieldImpactRecoil = 1.0;
              triggerShieldSparks();
            } else if (m.targetType === 'player' && distToTarget <= 2.45) {
              const variance = 0.92 + Math.random() * 0.16;
              playerDamage += Math.max(1, Math.round(currentMonsterAtk * variance));
            }
          }

          if (m.lungeProgress >= 1) {
            m.lungeActive = false;
            m.bodyPivot.position.z = 0;
            m.leftArm.rotation.x = 0;
            m.rightArm.rotation.x = 0;
          }
        }

        // Clamp inside courtyard
        const rad = Math.hypot(m.x, m.z);
        if (rad > arenaRadius - 2.2) {
          m.x = (m.x / rad) * (arenaRadius - 2.2);
          m.z = (m.z / rad) * (arenaRadius - 2.2);
        }

        // Smooth facing
        const targetYaw = Math.atan2(targetX - m.x, targetZ - m.z);
        let diff = targetYaw - m.facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        m.facingYaw += diff * Math.min(1, dt * 8);

        // Hit flash & knockback recoil recovery
        if (m.hitFlash > 0) {
          m.hitFlash = Math.max(0, m.hitFlash - dt * 5.2);
          m.flashMats.forEach((mat) => {
            mat.emissive.setHex(m.hitFlash > 0.05 ? 0xff4d6d : 0x280d42);
            mat.emissiveIntensity = m.hitFlash > 0.05 ? m.hitFlash * 1.8 : 0.2;
          });
        }
        m.recoil = THREE.MathUtils.damp(m.recoil, 0, 10, dt);

        m.root.position.set(m.x, Math.abs(Math.sin(elapsed * 5.2 + m.id)) * 0.07, m.z);
        m.bodyPivot.rotation.y = m.facingYaw;
        m.bodyPivot.rotation.x = -m.recoil * 0.32;
        if (!m.lungeActive) {
          m.leftArm.rotation.x = Math.sin(elapsed * 4.5 + m.id) * 0.18;
          m.rightArm.rotation.x = -Math.sin(elapsed * 4.5 + m.id) * 0.18;
        }
        m.hpBarGroup.lookAt(playerX, 2.02, playerZ);
        m.hpFill.scale.x = Math.max(0.001, m.hp / Math.max(1, m.maxHp));

        const pDist = Math.hypot(m.x - playerX, m.z - playerZ);
        if (!nearestMonster || pDist < nearestMonster.dist) {
          nearestMonster = {
            name: m.name,
            hp: m.hp,
            maxHp: m.maxHp,
            dist: pDist,
            x: m.x,
            z: m.z,
          };
        }

        const aDist = Math.hypot(m.x - allyX, m.z - allyZ);
        if (!nearestMonsterToAlly || aDist < nearestMonsterToAlly.dist) {
          nearestMonsterToAlly = { x: m.x, z: m.z, dist: aDist };
        }
      }

      // Check victory transition!
      let allMonstersJustDefeated = false;
      if (monstersAlive === 0 && !allyRescued) {
        allyRescued = true;
        allyProtected = true;
        rescueMarker.visible = true;
        if (!victoryDispatched) {
          victoryDispatched = true;
          allMonstersJustDefeated = true;
        }
      }

      // =====================================================================
      // ALLY AI MOVEMENT & SHIELD-BLOCK / FOLLOW-BEHIND / GRATEFUL ANIMATION
      // =====================================================================
      let allySpeedNorm = 0;

      if (allyRescued) {
        // Walk gently to a respectful front-side conversational spot facing Elid & lower shield
        const idealDist = 2.3;
        if (distPlayerToAlly > 3.2) {
          const inv = 1 / Math.max(0.001, distPlayerToAlly);
          const step = Math.min(distPlayerToAlly - idealDist, 4.2 * dt);
          allyX += (playerX - allyX) * inv * step;
          allyZ += (playerZ - allyZ) * inv * step;
          allySpeedNorm = 0.65;
        }
        const yawToPlayer = Math.atan2(playerX - allyX, playerZ - allyZ);
        let dYaw = yawToPlayer - allyFacingYaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        allyFacingYaw += dYaw * Math.min(1, dt * 7);

        shieldGuardBlend = THREE.MathUtils.damp(shieldGuardBlend, 0, 5.5, dt);
        allyRingMat.color.setHex(0x34d399);
        allyRingMat.opacity = 0.68 + Math.sin(elapsed * 4.5) * 0.16;
        rescueMarker.position.y = 2.24 + Math.sin(elapsed * 4.0) * 0.08;
        rescueMarker.rotation.y = elapsed * 2.2;
      } else if (allyProtected) {
        // STAY DIRECTLY BEHIND ELID'S BACK until every monster is defeated!
        const behindDist = 1.95;
        let goalX = playerX - Math.sin(playerFacingAngle) * behindDist;
        let goalZ = playerZ - Math.cos(playerFacingAngle) * behindDist;
        const goalRad = Math.hypot(goalX, goalZ);
        if (goalRad > arenaRadius - 2.2) {
          goalX = (goalX / goalRad) * (arenaRadius - 2.2);
          goalZ = (goalZ / goalRad) * (arenaRadius - 2.2);
        }

        const gx = goalX - allyX;
        const gz = goalZ - allyZ;
        const gDist = Math.hypot(gx, gz);
        if (gDist > 0.22) {
          const speed = Math.min(7.4, 3.6 + gDist * 1.45);
          const moveStep = Math.min(gDist, speed * dt);
          allyX += (gx / gDist) * moveStep;
          allyZ += (gz / gDist) * moveStep;
          allySpeedNorm = Math.min(1, speed / 6.2);
        }

        // Keep shield oriented toward nearest monster (or matching Elid's forward threat direction)
        const lookX = nearestMonsterToAlly ? nearestMonsterToAlly.x - allyX : Math.sin(playerFacingAngle);
        const lookZ = nearestMonsterToAlly ? nearestMonsterToAlly.z - allyZ : Math.cos(playerFacingAngle);
        const targetYaw = Math.atan2(lookX, lookZ);
        let dYaw = targetYaw - allyFacingYaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        allyFacingYaw += dYaw * Math.min(1, dt * 8.5);

        shieldGuardBlend = THREE.MathUtils.damp(shieldGuardBlend, 0.92, 6, dt);
        allyRingMat.color.setHex(0x38bdf8);
        allyRingMat.opacity = 0.52 + Math.sin(elapsed * 4.0) * 0.12;
      } else {
        // SURROUNDED & DEFENDING WITH UNGEMMED IRON SHIELD!
        if (nearestMonsterToAlly) {
          const targetYaw = Math.atan2(nearestMonsterToAlly.x - allyX, nearestMonsterToAlly.z - allyZ);
          let dYaw = targetYaw - allyFacingYaw;
          while (dYaw > Math.PI) dYaw -= Math.PI * 2;
          while (dYaw < -Math.PI) dYaw += Math.PI * 2;
          allyFacingYaw += dYaw * Math.min(1, dt * 9.0);
        }
        shieldGuardBlend = THREE.MathUtils.damp(shieldGuardBlend, 1.0, 8, dt);
        allyRingMat.color.setHex(0xf59e0b);
        allyRingMat.opacity = 0.62 + Math.sin(elapsed * 7.0) * 0.22;
      }

      // Shield impact recoil decay
      shieldImpactRecoil = THREE.MathUtils.damp(shieldImpactRecoil, 0, 11, dt);

      // Animate Aldric's limbs & defensive shield pose
      allyRoot.position.set(allyX, 0, allyZ);
      allyPivot.rotation.y = allyFacingYaw;

      if (allySpeedNorm > 0.08) {
        allyWalkPhase += dt * (7.5 + allySpeedNorm * 5.2);
        const legSwing = Math.sin(allyWalkPhase) * 0.58 * allySpeedNorm;
        allyLeftLeg.rotation.x = legSwing;
        allyRightLeg.rotation.x = -legSwing;
        allyPivot.position.y = Math.abs(Math.sin(allyWalkPhase)) * 0.06;
      } else {
        allyLeftLeg.rotation.x = THREE.MathUtils.damp(allyLeftLeg.rotation.x, shieldGuardBlend * -0.18, 10, dt);
        allyRightLeg.rotation.x = THREE.MathUtils.damp(allyRightLeg.rotation.x, shieldGuardBlend * 0.2, 10, dt);
        allyPivot.position.y = THREE.MathUtils.damp(allyPivot.position.y, -shieldGuardBlend * 0.06, 10, dt);
      }

      const guardBreath = Math.sin(elapsed * 5.4) * 0.03;
      const gratefulBow = allyRescued ? 0.14 + Math.sin(elapsed * 2.2) * 0.05 : 0;

      // Upper torso crouches forward in shield guard OR bows gratefully after victory
      allyUpper.rotation.x =
        shieldGuardBlend * (0.14 - shieldImpactRecoil * 0.22 + guardBreath) + gratefulBow;
      allyUpper.rotation.y = shieldGuardBlend * 0.22;

      // Left arm raises the ungemmed iron shield tightly across chest/face when defending!
      allyLeftArm.rotation.x =
        shieldGuardBlend * (-1.12 + shieldImpactRecoil * 0.34 + guardBreath) +
        (1 - shieldGuardBlend) * -0.12;
      allyLeftArm.rotation.y = shieldGuardBlend * 0.68;
      allyLeftArm.rotation.z = shieldGuardBlend * 0.24;

      shieldGroup.position.set(
        THREE.MathUtils.lerp(-0.08, 0.14, shieldGuardBlend),
        THREE.MathUtils.lerp(-0.24, -0.18, shieldGuardBlend),
        THREE.MathUtils.lerp(0.14, 0.28 - shieldImpactRecoil * 0.09, shieldGuardBlend),
      );
      shieldGroup.rotation.set(
        shieldGuardBlend * (0.95 - shieldImpactRecoil * 0.24),
        shieldGuardBlend * -0.45,
        shieldGuardBlend * -0.14,
      );

      // Right arm braces behind shield while defending, or salutes over chest when rescued!
      if (allyRescued) {
        allyRightArm.rotation.x = THREE.MathUtils.damp(allyRightArm.rotation.x, -0.88, 7, dt);
        allyRightArm.rotation.z = THREE.MathUtils.damp(allyRightArm.rotation.z, 0.65, 7, dt);
      } else {
        allyRightArm.rotation.x = shieldGuardBlend * (-0.98 + shieldImpactRecoil * 0.25);
        allyRightArm.rotation.z = shieldGuardBlend * 0.56;
      }

      allyHeadPivot.rotation.x = allyRescued ? 0.16 : shieldGuardBlend * -0.1;

      // Update shield-block metallic sparks
      const spAttr = blockSparkGeo.attributes.position as THREE.BufferAttribute;
      let anySparkMoved = false;
      for (let i = 0; i < blockSparkCount; i++) {
        const sv = blockSparkVel[i];
        if (sv.life > 0) {
          sv.life -= dt;
          anySparkMoved = true;
          const sx = spAttr.getX(i) + sv.x * dt;
          const sy = spAttr.getY(i) + sv.y * dt;
          const sz = spAttr.getZ(i) + sv.z * dt;
          sv.y -= 5.8 * dt;
          spAttr.setXYZ(i, sx, sv.life > 0 ? Math.max(0.1, sy) : -20, sz);
        }
      }
      if (anySparkMoved) {
        spAttr.needsUpdate = true;
      }

      const nearAlly = Math.hypot(playerX - allyX, playerZ - allyZ) <= 3.6;

      return {
        playerDamage,
        nearestMonster,
        monstersAlive,
        monstersTotal,
        allyProtected,
        allyJustProtected,
        allMonstersJustDefeated,
        nearAlly,
      };
    },

    applyHitToNearest(playerX, playerZ, maxRange, damage, _attackType, _isCrit) {
      let target: ShadowMonster | null = null;
      let bestDist = maxRange;

      for (const m of monsters) {
        if (!m.alive) continue;
        const d = Math.hypot(m.x - playerX, m.z - playerZ);
        if (d <= bestDist) {
          bestDist = d;
          target = m;
        }
      }

      if (!target) {
        const remainingAlive = monsters.filter((m) => m.alive).length;
        return {
          hit: false,
          defeated: false,
          enemyName: '',
          monsterLevel: currentMonsterLevel,
          hp: 0,
          maxHp: 1,
          remainingAlive,
        };
      }

      // Attacking any monster immediately signals Aldric to take cover behind Elid!
      allyProtected = true;

      const mitigatedDamage = applyDefMitigation(damage, currentMonsterDef);
      target.hp = Math.max(0, target.hp - mitigatedDamage);
      target.hitFlash = 1.0;
      target.recoil = 1.0;

      // Push monster back slightly from impact
      const pushDx = target.x - playerX;
      const pushDz = target.z - playerZ;
      const pushDist = Math.max(0.01, Math.hypot(pushDx, pushDz));
      target.x += (pushDx / pushDist) * 0.42;
      target.z += (pushDz / pushDist) * 0.42;

      const defeated = target.hp <= 0;
      if (defeated) {
        target.alive = false;
        target.deathTimer = 0.55;
        target.hpBarGroup.visible = false;
      }

      const remainingAlive = monsters.filter((m) => m.alive).length;
      return {
        hit: true,
        defeated,
        enemyName: target.name,
        monsterLevel: currentMonsterLevel,
        hp: target.hp,
        maxHp: target.maxHp,
        remainingAlive,
      };
    },

    dispose() {
      returnPortal.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
