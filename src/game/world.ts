import * as THREE from 'three';
import { PlayableClassId, ReincarnationTier } from '../types/game';
import { BoxCollider, CircleCollider, WorldPhysicsData } from './physics';
import {
  createGraveyardGroundTexture,
  createPentagramTexture,
  createSparkleParticleTexture,
  createStoneTexture,
  createWeatheredTombstoneTexture,
} from './textures';

export interface BuiltWorld {
  group: THREE.Group;
  physics: WorldPhysicsData;
  animatedPads: THREE.Mesh[];
  update: (elapsed: number) => void;
  disposables: Array<{ dispose: () => void }>;
}

function createGothicPillar(
  stoneMat: THREE.Material,
  mossMat: THREE.Material,
  ironMat: THREE.Material,
  height: number,
  radius: number,
  broken = false,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();

  const baseGeo = new THREE.BoxGeometry(radius * 2.5, 0.36, radius * 2.5);
  const base = new THREE.Mesh(baseGeo, stoneMat);
  base.position.y = 0.18;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);
  disposables.push(baseGeo);

  const shaftH = height - 0.68;
  const shaftGeo = new THREE.CylinderGeometry(radius * 0.88, radius, shaftH, 10);
  const shaft = new THREE.Mesh(shaftGeo, stoneMat);
  shaft.position.y = 0.36 + shaftH / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);
  disposables.push(shaftGeo);

  if (!broken) {
    const capGeo = new THREE.BoxGeometry(radius * 2.45, 0.32, radius * 2.45);
    const cap = new THREE.Mesh(capGeo, stoneMat);
    cap.position.y = 0.36 + shaftH + 0.16;
    cap.castShadow = true;
    cap.receiveShadow = true;
    g.add(cap);
    disposables.push(capGeo);

    const spireGeo = new THREE.ConeGeometry(radius * 0.65, 0.65, 4);
    const spire = new THREE.Mesh(spireGeo, ironMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.y = 0.36 + shaftH + 0.64;
    spire.castShadow = true;
    g.add(spire);
    disposables.push(spireGeo);
  } else {
    const capGeo = new THREE.DodecahedronGeometry(radius * 0.92, 0);
    const cap = new THREE.Mesh(capGeo, stoneMat);
    cap.scale.set(1.1, 0.45, 1.05);
    cap.rotation.set(0.28, 0.4, -0.18);
    cap.position.y = 0.36 + shaftH;
    cap.castShadow = true;
    g.add(cap);
    disposables.push(capGeo);
  }

  const mossGeo = new THREE.CylinderGeometry(radius * 1.05, radius * 1.1, 0.18, 10);
  const moss = new THREE.Mesh(mossGeo, mossMat);
  moss.position.y = 0.42;
  moss.receiveShadow = true;
  g.add(moss);
  disposables.push(mossGeo);

  return g;
}

function createTombstone(
  graniteMat: THREE.Material,
  darkStoneMat: THREE.Material,
  mossMat: THREE.Material,
  earthMat: THREE.Material,
  style: 'arched' | 'cross' | 'obelisk',
  tiltZ: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();

  // Base stone plinth
  const plinthGeo = new THREE.BoxGeometry(0.95, 0.22, 0.56);
  const plinth = new THREE.Mesh(plinthGeo, darkStoneMat);
  plinth.position.y = 0.11;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);
  disposables.push(plinthGeo);

  // Mossy grave mound in front
  const moundGeo = new THREE.SphereGeometry(0.46, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  moundGeo.scale(0.95, 0.35, 1.65);
  const mound = new THREE.Mesh(moundGeo, earthMat);
  mound.position.set(0, 0.0, 0.72);
  mound.receiveShadow = true;
  g.add(mound);
  disposables.push(moundGeo);

  const stoneHolder = new THREE.Group();
  stoneHolder.position.y = 0.22;
  stoneHolder.rotation.z = tiltZ;
  g.add(stoneHolder);

  if (style === 'arched') {
    const slabShape = new THREE.Shape();
    slabShape.moveTo(-0.34, 0);
    slabShape.lineTo(0.34, 0);
    slabShape.lineTo(0.32, 0.78);
    slabShape.quadraticCurveTo(0, 1.16, -0.32, 0.78);
    slabShape.closePath();

    const slabGeo = new THREE.ExtrudeGeometry(slabShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    slabGeo.translate(0, 0, -0.09);
    const slab = new THREE.Mesh(slabGeo, graniteMat);
    slab.castShadow = true;
    slab.receiveShadow = true;
    stoneHolder.add(slab);
    disposables.push(slabGeo);

    // Engraved dark cross relief
    const vBarGeo = new THREE.BoxGeometry(0.08, 0.42, 0.22);
    const vBar = new THREE.Mesh(vBarGeo, darkStoneMat);
    vBar.position.set(0, 0.58, 0);
    stoneHolder.add(vBar);
    const hBarGeo = new THREE.BoxGeometry(0.26, 0.08, 0.22);
    const hBar = new THREE.Mesh(hBarGeo, darkStoneMat);
    hBar.position.set(0, 0.66, 0);
    stoneHolder.add(hBar);
    disposables.push(vBarGeo, hBarGeo);
  } else if (style === 'cross') {
    const stemGeo = new THREE.BoxGeometry(0.24, 1.28, 0.18);
    const stem = new THREE.Mesh(stemGeo, graniteMat);
    stem.position.y = 0.64;
    stem.castShadow = true;
    stem.receiveShadow = true;
    stoneHolder.add(stem);

    const armGeo = new THREE.BoxGeometry(0.84, 0.22, 0.18);
    const arm = new THREE.Mesh(armGeo, graniteMat);
    arm.position.y = 0.88;
    arm.castShadow = true;
    arm.receiveShadow = true;
    stoneHolder.add(arm);

    const ringGeo = new THREE.TorusGeometry(0.22, 0.045, 8, 18);
    const ring = new THREE.Mesh(ringGeo, darkStoneMat);
    ring.position.y = 0.88;
    ring.castShadow = true;
    stoneHolder.add(ring);
    disposables.push(stemGeo, armGeo, ringGeo);
  } else {
    const shaftGeo = new THREE.CylinderGeometry(0.18, 0.3, 1.35, 4);
    const shaft = new THREE.Mesh(shaftGeo, graniteMat);
    shaft.rotation.y = Math.PI / 4;
    shaft.position.y = 0.675;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    stoneHolder.add(shaft);

    const tipGeo = new THREE.ConeGeometry(0.24, 0.38, 4);
    const tip = new THREE.Mesh(tipGeo, darkStoneMat);
    tip.rotation.y = Math.PI / 4;
    tip.position.y = 1.54;
    tip.castShadow = true;
    stoneHolder.add(tip);
    disposables.push(shaftGeo, tipGeo);
  }

  // Moss tuft on plinth corner
  const mossGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const moss = new THREE.Mesh(mossGeo, mossMat);
  moss.scale.set(1.4, 0.5, 1.1);
  moss.position.set(-0.28, 0.22, 0.18);
  g.add(moss);
  disposables.push(mossGeo);

  return g;
}

function createDeadGnarledTree(
  barkMat: THREE.Material,
  mossMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();

  // Twisted gnarled main trunk
  const t1Geo = new THREE.CylinderGeometry(0.24, 0.42, 1.85, 8);
  const t1 = new THREE.Mesh(t1Geo, barkMat);
  t1.position.y = 0.92;
  t1.rotation.z = 0.08;
  t1.castShadow = true;
  t1.receiveShadow = true;
  g.add(t1);
  disposables.push(t1Geo);

  const t2Geo = new THREE.CylinderGeometry(0.15, 0.24, 1.55, 7);
  const t2 = new THREE.Mesh(t2Geo, barkMat);
  t2.position.set(-0.14, 2.45, 0.05);
  t2.rotation.z = -0.14;
  t2.castShadow = true;
  g.add(t2);
  disposables.push(t2Geo);

  // Crooked bare branches reaching out like claws
  const branches: Array<[number, number, number, number, number, number, number]> = [
    [-0.52, 2.85, 0.14, 1.35, 0.05, 0.72, 0.15],
    [0.54, 2.55, -0.1, 1.4, 0.04, -0.68, -0.18],
    [0.06, 3.2, 0.48, 1.15, 0.04, -0.15, 0.65],
    [-0.18, 3.35, -0.45, 1.1, 0.035, 0.22, -0.62],
    [-0.95, 3.45, 0.26, 0.75, 0.025, 0.98, 0.25],
    [0.98, 3.12, -0.22, 0.8, 0.025, -0.95, -0.25],
  ];
  branches.forEach(([bx, by, bz, len, r, rz, rx]) => {
    const bGeo = new THREE.CylinderGeometry(r * 0.45, r, len, 6);
    const b = new THREE.Mesh(bGeo, barkMat);
    b.position.set(bx, by, bz);
    b.rotation.set(rx, 0, rz);
    b.castShadow = true;
    g.add(b);
    disposables.push(bGeo);
  });

  // Eerie hanging dead moss wisps on lower branches
  const mossOffsets: Array<[number, number, number]> = [
    [-0.78, 2.75, 0.22],
    [0.82, 2.45, -0.18],
    [0.12, 3.05, 0.62],
  ];
  mossOffsets.forEach(([mx, my, mz]) => {
    const mGeo = new THREE.ConeGeometry(0.16, 0.65, 6);
    mGeo.rotateX(Math.PI);
    const m = new THREE.Mesh(mGeo, mossMat);
    m.position.set(mx, my, mz);
    g.add(m);
    disposables.push(mGeo);
  });

  return g;
}

function createIronLanternPost(
  ironMat: THREE.Material,
  stoneMat: THREE.Material,
  flameMat: THREE.Material,
  withLight: boolean,
  disposables: Array<{ dispose: () => void }>,
): { group: THREE.Group; light: THREE.PointLight | null; flame: THREE.Mesh } {
  const g = new THREE.Group();

  const baseGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.35, 8);
  const base = new THREE.Mesh(baseGeo, stoneMat);
  base.position.y = 0.175;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);
  disposables.push(baseGeo);

  const postGeo = new THREE.CylinderGeometry(0.06, 0.09, 2.55, 8);
  const post = new THREE.Mesh(postGeo, ironMat);
  post.position.y = 1.62;
  post.castShadow = true;
  g.add(post);
  disposables.push(postGeo);

  const armGeo = new THREE.BoxGeometry(0.55, 0.07, 0.07);
  const arm = new THREE.Mesh(armGeo, ironMat);
  arm.position.set(0.24, 2.86, 0);
  arm.castShadow = true;
  g.add(arm);
  disposables.push(armGeo);

  // Hanging lantern cage
  const capGeo = new THREE.ConeGeometry(0.18, 0.16, 6);
  const cap = new THREE.Mesh(capGeo, ironMat);
  cap.position.set(0.46, 2.66, 0);
  g.add(cap);
  disposables.push(capGeo);

  const flameGeo = new THREE.OctahedronGeometry(0.11, 0);
  const flame = new THREE.Mesh(flameGeo, flameMat);
  flame.position.set(0.46, 2.48, 0);
  g.add(flame);
  disposables.push(flameGeo);

  const bottomGeo = new THREE.ConeGeometry(0.12, 0.12, 6);
  bottomGeo.rotateX(Math.PI);
  const bottom = new THREE.Mesh(bottomGeo, ironMat);
  bottom.position.set(0.46, 2.32, 0);
  g.add(bottom);
  disposables.push(bottomGeo);

  let light: THREE.PointLight | null = null;
  if (withLight) {
    light = new THREE.PointLight(0x5ff5d8, 2.4, 9.5, 1.8);
    light.position.set(0.46, 2.45, 0);
    g.add(light);
  }

  return { group: g, light, flame };
}

export function buildSanctuaryWorld(maxAnisotropy: number): BuiltWorld {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const circles: CircleCollider[] = [];
  const boxes: BoxCollider[] = [];
  const animatedPads: THREE.Mesh[] = [];
  const flickeringLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number }> = [];
  const lanternFlames: THREE.Mesh[] = [];

  // Textures & Gothic PBR Materials
  const groundTex = createGraveyardGroundTexture(maxAnisotropy);
  const stoneTex = createStoneTexture(maxAnisotropy, '#585f6d');
  const darkStoneTex = createStoneTexture(maxAnisotropy, '#363b45');
  const graniteTex = createWeatheredTombstoneTexture(maxAnisotropy);
  const cyanPadTex = createPentagramTexture(maxAnisotropy, 'cyan');
  const wispTex = createSparkleParticleTexture();
  disposables.push(groundTex, stoneTex, darkStoneTex, graniteTex, cyanPadTex, wispTex);

  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.94,
    metalness: 0.04,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.84,
    metalness: 0.08,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: darkStoneTex,
    roughness: 0.88,
    metalness: 0.1,
  });
  const graniteMat = new THREE.MeshStandardMaterial({
    map: graniteTex,
    roughness: 0.82,
    metalness: 0.08,
  });
  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x2f4833,
    roughness: 0.92,
    metalness: 0.0,
  });
  const earthMat = new THREE.MeshStandardMaterial({
    color: 0x262926,
    roughness: 0.95,
    metalness: 0.0,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x272125,
    roughness: 0.94,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x1e222b,
    roughness: 0.42,
    metalness: 0.78,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x72ffe6,
    toneMapped: false,
  });
  disposables.push(
    groundMat,
    stoneMat,
    darkStoneMat,
    graniteMat,
    mossMat,
    earthMat,
    barkMat,
    ironMat,
    flameMat,
  );

  // Extended graveyard terrain ground (blends far into haunted indigo fog)
  const terrainGeo = new THREE.PlaneGeometry(260, 260, 64, 64);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const dist = Math.hypot(vx, vz);
    if (dist > 23.5) {
      const hill = Math.sin(vx * 0.18) * Math.cos(vz * 0.18) * 0.18;
      const outerRise = dist > 32 ? Math.min(5.2, (dist - 32) * 0.09) : 0;
      posAttr.setY(i, hill + outerRise);
    }
  }
  terrainGeo.computeVertexNormals();
  const terrain = new THREE.Mesh(terrainGeo, groundMat);
  terrain.receiveShadow = true;
  group.add(terrain);
  disposables.push(terrainGeo);

  // Grand Central Cobblestone Sanctuary Plaza & Cardinal Flagstone Avenues
  const flagstoneMat = new THREE.MeshStandardMaterial({
    map: darkStoneTex,
    roughness: 0.86,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(flagstoneMat);

  // Central Sanctuary Plaza (Elid spawns at z=4.0 facing Valerius at z=-1.6)
  const plazaRingGeo = new THREE.CylinderGeometry(5.2, 5.5, 0.035, 24);
  const plazaRing = new THREE.Mesh(plazaRingGeo, flagstoneMat);
  plazaRing.position.set(0, 0.015, 0.6);
  plazaRing.receiveShadow = true;
  group.add(plazaRing);
  disposables.push(plazaRingGeo);

  // North Ascension Avenue (connecting Valerius -> 3 Wing-Bearer NPCs -> North Portal Dais)
  for (let i = 0; i < 6; i++) {
    const pz = -4.2 - i * 1.25;
    const stoneGeo = new THREE.BoxGeometry(2.3 - (i % 2) * 0.16, 0.04, 1.0);
    const stone = new THREE.Mesh(stoneGeo, flagstoneMat);
    stone.position.set(0, 0.016, pz);
    stone.rotation.y = ((i % 3) - 1) * 0.03;
    stone.receiveShadow = true;
    group.add(stone);
    disposables.push(stoneGeo);
  }

  // East & West Avenues (West: Training & Boss Portal | East: Gem Merchant & Nova Armory)
  for (let i = 0; i < 5; i++) {
    const offset = 5.8 + i * 1.45;
    for (const dir of [-1, 1]) {
      const stoneGeo = new THREE.BoxGeometry(1.15, 0.04, 1.65 - (i % 2) * 0.14);
      const stone = new THREE.Mesh(stoneGeo, flagstoneMat);
      stone.position.set(dir * offset, 0.016, 0.2);
      stone.rotation.y = ((i % 3) - 1) * 0.03;
      stone.receiveShadow = true;
      group.add(stone);
      disposables.push(stoneGeo);
    }
  }

  // South Guild Promenade Arc (visual flagstone stepping arc linking the 5 Class Vendors)
  for (let i = 0; i < 13; i++) {
    const t = i / 12;
    const arcAngle = THREE.MathUtils.lerp(Math.PI * 0.2, Math.PI * 0.8, t);
    const sx = Math.cos(arcAngle) * 12.2;
    const sz = Math.sin(arcAngle) * 12.2 + 0.5;
    const stoneGeo = new THREE.BoxGeometry(1.35, 0.036, 0.95);
    const stone = new THREE.Mesh(stoneGeo, flagstoneMat);
    stone.position.set(sx, 0.015, sz);
    stone.rotation.y = -arcAngle + Math.PI / 2;
    stone.receiveShadow = true;
    group.add(stone);
    disposables.push(stoneGeo);
  }

  // Walkable Stepped Crypt Platforms
  const addWalkablePlatform = (
    id: string,
    cx: number,
    cz: number,
    w: number,
    d: number,
    topY: number,
    mat: THREE.Material,
  ) => {
    const geo = new THREE.BoxGeometry(w, topY, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(cx, topY / 2, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geo);

    boxes.push({
      id,
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      topY,
      isWalkablePlatform: true,
    });
  };

  // North Crypt Dais & Steps (-Z, grand elevated portal altar)
  addWalkablePlatform('dais_step_1', 0, -11.4, 5.8, 1.4, 0.3, darkStoneMat);
  addWalkablePlatform('dais_step_2', 0, -12.6, 6.2, 1.4, 0.6, darkStoneMat);
  addWalkablePlatform('dais_main', 0, -15.5, 9.2, 4.8, 0.9, stoneMat);

  // Side Mausoleum Terrace on Far West (-X, Boss Arena Portal)
  addWalkablePlatform('west_step', -13.8, -2.5, 2.4, 2.8, 0.36, darkStoneMat);
  addWalkablePlatform('west_terrace', -16.6, -2.5, 3.6, 4.8, 0.72, stoneMat);

  // Gothic Crypt Archway atop the North Dais
  const archLintelGeo = new THREE.BoxGeometry(9.4, 0.72, 1.05);
  const archLintel = new THREE.Mesh(archLintelGeo, darkStoneMat);
  archLintel.position.set(0, 4.18, -17.6);
  archLintel.castShadow = true;
  archLintel.receiveShadow = true;
  group.add(archLintel);
  disposables.push(archLintelGeo);

  const gableGeo = new THREE.ConeGeometry(2.9, 1.65, 4);
  const gable = new THREE.Mesh(gableGeo, stoneMat);
  gable.rotation.y = Math.PI / 4;
  gable.scale.set(1.55, 1, 0.35);
  gable.position.set(0, 5.3, -17.6);
  gable.castShadow = true;
  group.add(gable);
  disposables.push(gableGeo);

  // Spectral Cyan Altar Rune Circles on Crypt Platforms & Central Plaza
  const padMat = new THREE.MeshBasicMaterial({
    map: cyanPadTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    opacity: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(padMat);

  const padPositions: Array<[number, number, number, number]> = [
    [0, 0.04, 1.8, 3.2],
    [-2.7, 0.92, -15.5, 2.1],
    [2.7, 0.92, -15.5, 2.1],
    [-16.6, 0.74, -2.5, 2.1],
  ];
  padPositions.forEach(([px, py, pz, size]) => {
    const padGeo = new THREE.PlaneGeometry(size, size);
    padGeo.rotateX(-Math.PI / 2);
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(px, py, pz);
    group.add(pad);
    animatedPads.push(pad);
    disposables.push(padGeo);
  });

  // Gothic Crypt Pillars (cleanly framing the perimeter & north altar, zero walkway obstruction)
  const pillarCoords: Array<[string, number, number, number, boolean]> = [
    ['pillar_nw', -4.3, -17.6, 3.9, false],
    ['pillar_ne', 4.3, -17.6, 3.9, false],
    ['pillar_plaza_nw', -13.2, -11.4, 2.8, true],
    ['pillar_plaza_ne', 12.2, -10.8, 3.2, false],
    ['pillar_east_ruin', 17.6, -7.2, 2.6, true],
  ];
  pillarCoords.forEach(([id, px, pz, h, broken]) => {
    const pillar = createGothicPillar(stoneMat, mossMat, ironMat, h, 0.56, broken, disposables);
    pillar.position.set(px, 0, pz);
    group.add(pillar);
    circles.push({ id, x: px, z: pz, radius: 0.72, height: h });
  });

  // Crumbling Gothic Mausoleum Wall Segment on East Flank (solid AABB collider)
  const wallGeo = new THREE.BoxGeometry(4.2, 1.75, 0.95);
  const wallMesh = new THREE.Mesh(wallGeo, darkStoneMat);
  wallMesh.position.set(14.5, 0.875, -10.8);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  group.add(wallMesh);
  disposables.push(wallGeo);
  boxes.push({
    id: 'crypt_wall_ne',
    minX: 14.5 - 2.1,
    maxX: 14.5 + 2.1,
    minZ: -10.8 - 0.475,
    maxZ: -10.8 + 0.475,
    topY: 1.75,
    isWalkablePlatform: false,
  });

  // Tombstones, Celtic Crosses & Obelisks arranged in atmospheric outer groves (clear of NPCs!)
  const tombSpecs: Array<[string, number, number, 'arched' | 'cross' | 'obelisk', number, number]> = [
    ['tomb_nw_1', -11.8, -14.8, 'arched', 0.08, 0.3],
    ['tomb_nw_2', -15.6, -11.2, 'cross', -0.06, 0.45],
    ['tomb_nw_3', -9.2, -18.6, 'obelisk', 0.04, 0.2],
    ['tomb_ne_1', 11.8, -14.8, 'arched', -0.07, -0.35],
    ['tomb_ne_2', 15.6, -11.2, 'cross', 0.05, -0.5],
    ['tomb_ne_3', 9.2, -18.6, 'obelisk', -0.04, -0.2],
    ['tomb_e_1', 17.6, 1.8, 'arched', -0.08, -1.2],
    ['tomb_e_2', 18.8, 6.8, 'obelisk', 0.04, -0.9],
    ['tomb_e_3', 17.0, -6.4, 'cross', 0.06, -1.0],
    ['tomb_w_1', -19.6, 4.4, 'arched', 0.07, 1.15],
    ['tomb_w_2', -18.2, 9.6, 'cross', -0.05, 0.85],
    ['tomb_s_1', -11.4, 20.2, 'arched', 0.06, 0.25],
    ['tomb_s_2', 0.0, 21.8, 'obelisk', -0.03, 0.0],
    ['tomb_s_3', 11.4, 20.2, 'cross', -0.07, -0.25],
  ];
  tombSpecs.forEach(([id, tx, tz, style, tiltZ, rotY]) => {
    const tomb = createTombstone(graniteMat, darkStoneMat, mossMat, earthMat, style, tiltZ, disposables);
    tomb.position.set(tx, 0, tz);
    tomb.rotation.y = rotY;
    group.add(tomb);
    circles.push({
      id,
      x: tx,
      z: tz,
      radius: 0.68,
      height: style === 'obelisk' ? 1.9 : 1.45,
    });
  });

  // Wrought-Iron Haunted Lantern Posts framing the 4 hub avenues cleanly
  const lanternCoords: Array<[string, number, number, number, boolean]> = [
    ['lantern_n_w', -3.6, -11.4, -0.3, true],
    ['lantern_n_e', 3.6, -11.4, -2.8, true],
    ['lantern_w_road', -12.4, 2.4, 0.25, true],
    ['lantern_e_road', 12.4, 2.4, -2.9, true],
    ['lantern_s_w', -10.8, 12.6, 0.85, false],
    ['lantern_s_e', 10.8, 12.6, 2.3, false],
  ];
  lanternCoords.forEach(([id, lx, lz, rotY, hasLight], idx) => {
    const { group: lGroup, light, flame } = createIronLanternPost(
      ironMat,
      darkStoneMat,
      flameMat,
      hasLight,
      disposables,
    );
    lGroup.position.set(lx, 0, lz);
    lGroup.rotation.y = rotY;
    group.add(lGroup);
    lanternFlames.push(flame);
    if (light) {
      flickeringLights.push({ light, baseIntensity: 2.5, phase: idx * 1.9 });
    }
    circles.push({ id, x: lx, z: lz, radius: 0.35, height: 2.9 });
  });

  // Gnarled Dead Twisted Trees framing the outer corners
  const treeCoords: Array<[string, number, number, number, number]> = [
    ['dead_tree_1', -18.8, 14.2, 1.1, 0.4],
    ['dead_tree_2', 18.8, 14.2, 1.15, -1.1],
    ['dead_tree_3', -18.4, -14.8, 1.05, 2.2],
    ['dead_tree_4', 18.4, -14.8, 1.1, -2.4],
  ];
  treeCoords.forEach(([id, tx, tz, scale, rotY]) => {
    const tree = createDeadGnarledTree(barkMat, mossMat, disposables);
    tree.position.set(tx, 0, tz);
    tree.rotation.y = rotY;
    tree.scale.setScalar(scale);
    group.add(tree);
    circles.push({ id, x: tx, z: tz, radius: 0.52 * scale, height: 4.2 * scale });
  });

  // Expanded Gothic Wrought-Iron & Stone Perimeter Cemetery Fence (InstancedMesh)
  const fencePostsCount = 56;
  const postGeo = new THREE.BoxGeometry(0.48, 2.25, 0.48);
  const railGeo = new THREE.BoxGeometry(3.4, 1.25, 0.1);
  disposables.push(postGeo, railGeo);

  const postInst = new THREE.InstancedMesh(postGeo, darkStoneMat, fencePostsCount);
  const railInst = new THREE.InstancedMesh(railGeo, ironMat, fencePostsCount);
  postInst.castShadow = true;
  postInst.receiveShadow = true;
  railInst.castShadow = true;

  const dummy = new THREE.Object3D();
  for (let i = 0; i < fencePostsCount; i++) {
    const angle = (i / fencePostsCount) * Math.PI * 2;
    const radius = 29.0;
    const px = Math.cos(angle) * radius;
    const pz = Math.sin(angle) * radius;

    dummy.position.set(px, 1.12, pz);
    dummy.rotation.set(0, -angle, ((i % 3) - 1) * 0.04);
    dummy.scale.set(1, 0.92 + (i % 3) * 0.12, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);

    const nextAngle = ((i + 1) / fencePostsCount) * Math.PI * 2;
    const nx = Math.cos(nextAngle) * radius;
    const nz = Math.sin(nextAngle) * radius;
    dummy.position.set((px + nx) * 0.5, 0.78, (pz + nz) * 0.5);
    dummy.rotation.set(0, -Math.atan2(nz - pz, nx - px), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    railInst.setMatrixAt(i, dummy.matrix);
  }
  postInst.instanceMatrix.needsUpdate = true;
  railInst.instanceMatrix.needsUpdate = true;
  postInst.computeBoundingSphere();
  railInst.computeBoundingSphere();
  group.add(postInst, railInst);

  // Drifting Graveyard Spectral Wisps
  const wispCount = 72;
  const wispPos = new Float32Array(wispCount * 3);
  const wispBase: Array<{ x: number; y: number; z: number; phase: number; speed: number }> = [];
  for (let i = 0; i < wispCount; i++) {
    const a = (i / wispCount) * Math.PI * 2 * 5;
    const r = 4.2 + (i % 12) * 1.95;
    const bx = Math.cos(a) * r;
    const bz = Math.sin(a) * r;
    const by = 0.45 + (i % 5) * 0.35;
    wispBase.push({ x: bx, y: by, z: bz, phase: i * 0.87, speed: 0.45 + (i % 4) * 0.15 });
    wispPos[i * 3] = bx;
    wispPos[i * 3 + 1] = by;
    wispPos[i * 3 + 2] = bz;
  }
  const wispGeo = new THREE.BufferGeometry();
  wispGeo.setAttribute('position', new THREE.BufferAttribute(wispPos, 3));
  const wispMat = new THREE.PointsMaterial({
    map: wispTex,
    size: 0.22,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0x7df7e8,
    opacity: 0.62,
  });
  const wispPoints = new THREE.Points(wispGeo, wispMat);
  wispPoints.frustumCulled = false;
  group.add(wispPoints);
  disposables.push(wispGeo, wispMat);

  // =========================================================================
  // ORGANIZED 4-WING DEMO HUB (CLEAR SIGHTLINES & ZERO CLUTTER)
  // =========================================================================

  // 1. CENTER PLAZA: Maestro de Clases (Valerius) — directly ahead of Elid's spawn!
  const classMasterPos = { x: 0.0, z: -1.6 };
  const masterTileGeo = new THREE.CylinderGeometry(1.42, 1.58, 0.1, 8);
  const masterTileMesh = new THREE.Mesh(masterTileGeo, darkStoneMat);
  masterTileMesh.position.set(classMasterPos.x, 0.05, classMasterPos.z);
  masterTileMesh.receiveShadow = true;
  group.add(masterTileMesh);
  disposables.push(masterTileGeo);

  circles.push({
    id: 'class_master_collider',
    x: classMasterPos.x,
    z: classMasterPos.z,
    radius: 0.78,
    height: 2.2,
  });

  // 2. NORTH WING (ASCENSIÓN): 3 Wing-Bearer Reincarnation NPCs replacing the old chest
  const reincarnationNpcPositions: Array<{ tier: ReincarnationTier; x: number; z: number }> = [
    { tier: 1, x: -6.2, z: -8.2 },
    { tier: 2, x: 0.0, z: -9.0 },
    { tier: 3, x: 6.2, z: -8.2 },
  ];
  const reincTileGeo = new THREE.CylinderGeometry(1.38, 1.54, 0.12, 8);
  const reincRimGeo = new THREE.TorusGeometry(1.42, 0.028, 8, 24);
  reincRimGeo.rotateX(Math.PI / 2);
  disposables.push(reincTileGeo, reincRimGeo);

  const tierRimColors: Record<ReincarnationTier, number> = {
    1: 0xfef08a, // Alba Dorado
    2: 0x67e8f9, // Crepúsculo Celeste
    3: 0xf0abfc, // Eclipse Magenta
  };

  reincarnationNpcPositions.forEach((rp) => {
    const rTile = new THREE.Mesh(reincTileGeo, stoneMat);
    rTile.position.set(rp.x, 0.06, rp.z);
    rTile.receiveShadow = true;
    group.add(rTile);

    const rimMat = new THREE.MeshBasicMaterial({
      color: tierRimColors[rp.tier],
      toneMapped: false,
    });
    const rimMesh = new THREE.Mesh(reincRimGeo, rimMat);
    rimMesh.position.set(rp.x, 0.13, rp.z);
    group.add(rimMesh);
    disposables.push(rimMat);

    circles.push({
      id: `reincarnation_npc_${rp.tier}`,
      x: rp.x,
      z: rp.z,
      radius: 0.76,
      height: 2.35,
    });
  });

  // 3. NORTH-WEST WING: Comandante Rowan (Misión de Rescate)
  const missionGiverPos = { x: -11.4, z: -6.8 };
  const missionTileGeo = new THREE.CylinderGeometry(1.34, 1.48, 0.1, 8);
  const missionTileMesh = new THREE.Mesh(missionTileGeo, stoneMat);
  missionTileMesh.position.set(missionGiverPos.x, 0.05, missionGiverPos.z);
  missionTileMesh.receiveShadow = true;
  group.add(missionTileMesh);
  disposables.push(missionTileGeo);

  circles.push({
    id: 'mission_giver_collider',
    x: missionGiverPos.x,
    z: missionGiverPos.z,
    radius: 0.76,
    height: 2.2,
  });

  // 4. WEST WING (ENTRENAMIENTO & JEFE): Guardián de Práctica
  const npcPos = { x: -9.2, z: 0.2 };
  const npcTileGeo = new THREE.CylinderGeometry(1.34, 1.48, 0.1, 8);
  const npcTileMesh = new THREE.Mesh(npcTileGeo, darkStoneMat);
  npcTileMesh.position.set(npcPos.x, 0.05, npcPos.z);
  npcTileMesh.receiveShadow = true;
  group.add(npcTileMesh);
  disposables.push(npcTileGeo);

  circles.push({
    id: 'training_npc_collider',
    x: npcPos.x,
    z: npcPos.z,
    radius: 0.68,
    height: 2.1,
  });

  // 5. EAST WING (COMERCIO & FORJA): Comerciante & Forja de Gemas
  const merchantPos = { x: 9.2, z: 0.2 };
  const merchantTileGeo = new THREE.CylinderGeometry(1.38, 1.54, 0.1, 8);
  const merchantTileMesh = new THREE.Mesh(merchantTileGeo, stoneMat);
  merchantTileMesh.position.set(merchantPos.x, 0.05, merchantPos.z);
  merchantTileMesh.receiveShadow = true;
  group.add(merchantTileMesh);
  disposables.push(merchantTileGeo);

  circles.push({
    id: 'merchant_npc_collider',
    x: merchantPos.x,
    z: merchantPos.z,
    radius: 0.78,
    height: 2.1,
  });

  // 6. FAR EAST TECH TERRACE: Comandante Nova (Armería Futurista)
  const techVendorPos = { x: 14.8, z: -2.8 };
  const techTileGeo = new THREE.CylinderGeometry(1.42, 1.58, 0.12, 8);
  const techTileMat = new THREE.MeshStandardMaterial({
    color: 0x262f3d,
    roughness: 0.42,
    metalness: 0.68,
  });
  const techTileMesh = new THREE.Mesh(techTileGeo, techTileMat);
  techTileMesh.position.set(techVendorPos.x, 0.06, techVendorPos.z);
  techTileMesh.receiveShadow = true;
  group.add(techTileMesh);

  const techRimGeo = new THREE.TorusGeometry(1.44, 0.024, 8, 8);
  techRimGeo.rotateX(Math.PI / 2);
  const techRimMat = new THREE.MeshStandardMaterial({
    color: 0xf4fbff,
    emissive: 0xdcf4ff,
    emissiveIntensity: 1.35,
    roughness: 0.2,
    toneMapped: false,
  });
  const techRimMesh = new THREE.Mesh(techRimGeo, techRimMat);
  techRimMesh.position.set(techVendorPos.x, 0.12, techVendorPos.z);
  group.add(techRimMesh);
  disposables.push(techTileGeo, techTileMat, techRimGeo, techRimMat);

  circles.push({
    id: 'tech_vendor_collider',
    x: techVendorPos.x,
    z: techVendorPos.z,
    radius: 0.78,
    height: 2.2,
  });

  // 7. SOUTH ARCADE: 5 Class Vendor NPCs cleanly spaced in a semicircle
  const classVendorPositions: Array<{ classId: PlayableClassId; x: number; z: number }> = [
    { classId: 'caballero', x: -13.4, z: 9.8 },
    { classId: 'tanque', x: -6.9, z: 13.8 },
    { classId: 'mago', x: 0.0, z: 15.2 },
    { classId: 'arquero', x: 6.9, z: 13.8 },
    { classId: 'armero', x: 13.4, z: 9.8 },
  ];
  const vendorTileGeo = new THREE.CylinderGeometry(1.24, 1.38, 0.1, 8);
  disposables.push(vendorTileGeo);
  classVendorPositions.forEach((vp) => {
    const vTile = new THREE.Mesh(vendorTileGeo, stoneMat);
    vTile.position.set(vp.x, 0.05, vp.z);
    vTile.receiveShadow = true;
    group.add(vTile);
    circles.push({
      id: `class_vendor_${vp.classId}`,
      x: vp.x,
      z: vp.z,
      radius: 0.72,
      height: 2.15,
    });
  });

  // Conditional Dimensional Portal location (centered atop the grand North Crypt Dais)
  const portalPos = { x: 0, y: 0.9, z: -15.5 };

  // Permanent Boss Arena Portal location (centered atop the Far West Mausoleum Terrace)
  const bossPortalPos = { x: -16.6, y: 0.72, z: -2.5 };

  // Secret Code-Gated Sanctuary Altar (South-East corner behind Armero, beside the gnarled dead tree)
  const secretAltarPos = { x: 14.8, y: 0, z: 16.4 };
  const secretDaisGeo = new THREE.CylinderGeometry(1.55, 1.78, 0.16, 8);
  const secretDaisMesh = new THREE.Mesh(secretDaisGeo, darkStoneMat);
  secretDaisMesh.position.set(secretAltarPos.x, 0.08, secretAltarPos.z);
  secretDaisMesh.receiveShadow = true;
  group.add(secretDaisMesh);

  const secretRuneRingGeo = new THREE.TorusGeometry(1.52, 0.032, 8, 28);
  secretRuneRingGeo.rotateX(Math.PI / 2);
  const secretRuneRingMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.55,
    toneMapped: false,
  });
  const secretRuneRingMesh = new THREE.Mesh(secretRuneRingGeo, secretRuneRingMat);
  secretRuneRingMesh.position.set(secretAltarPos.x, 0.17, secretAltarPos.z);
  group.add(secretRuneRingMesh);
  disposables.push(secretDaisGeo, secretRuneRingGeo, secretRuneRingMat);

  // White Photo & Video Studio Portal Dais (open plaza south-east of Valerius, immediate sightline)
  const photoPortalPos = { x: 6.4, y: 0, z: 6.2 };
  const photoDaisGeo = new THREE.CylinderGeometry(1.52, 1.72, 0.14, 16);
  const photoDaisMat = new THREE.MeshStandardMaterial({
    color: 0xeaf2fb,
    roughness: 0.32,
    metalness: 0.18,
  });
  const photoDaisMesh = new THREE.Mesh(photoDaisGeo, photoDaisMat);
  photoDaisMesh.position.set(photoPortalPos.x, 0.07, photoPortalPos.z);
  photoDaisMesh.receiveShadow = true;
  group.add(photoDaisMesh);

  const photoRingGeo = new THREE.TorusGeometry(1.5, 0.03, 8, 28);
  photoRingGeo.rotateX(Math.PI / 2);
  const photoRingMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.82,
    toneMapped: false,
  });
  const photoRingMesh = new THREE.Mesh(photoRingGeo, photoRingMat);
  photoRingMesh.position.set(photoPortalPos.x, 0.15, photoPortalPos.z);
  group.add(photoRingMesh);
  disposables.push(photoDaisGeo, photoDaisMat, photoRingGeo, photoRingMat);

  return {
    group,
    physics: {
      arenaRadius: 27.5,
      circles,
      boxes,
      npcPosition: npcPos,
      merchantPosition: merchantPos,
      classMasterPosition: classMasterPos,
      missionGiverPosition: missionGiverPos,
      techVendorPosition: techVendorPos,
      reincarnationNpcPositions,
      classVendorPositions,
      portalPosition: portalPos,
      bossPortalPosition: bossPortalPos,
      secretAltarPosition: secretAltarPos,
      photoPortalPosition: photoPortalPos,
    },
    animatedPads,
    update(elapsed: number) {
      flickeringLights.forEach((entry) => {
        entry.light.intensity =
          entry.baseIntensity +
          Math.sin(elapsed * 5.2 + entry.phase) * 0.35 +
          Math.sin(elapsed * 11.7 + entry.phase) * 0.16;
      });
      lanternFlames.forEach((flame, idx) => {
        const s = 0.9 + Math.sin(elapsed * 7.5 + idx * 1.4) * 0.18;
        flame.scale.set(s, s * 1.25, s);
        flame.rotation.y = elapsed * 1.8 + idx;
      });
      const attr = wispGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < wispCount; i++) {
        const b = wispBase[i];
        const t = elapsed * b.speed + b.phase;
        attr.setXYZ(
          i,
          b.x + Math.sin(t * 0.9) * 0.65,
          b.y + Math.sin(t * 1.5) * 0.28,
          b.z + Math.cos(t * 0.85) * 0.65,
        );
      }
      attr.needsUpdate = true;
    },
    disposables,
  };
}
