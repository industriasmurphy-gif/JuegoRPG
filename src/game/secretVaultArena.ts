import * as THREE from 'three';
import { SecretVaultNpcId } from '../types/game';
import { WorldPhysicsData } from './physics';
import { createDimensionalPortal, DimensionalPortalController } from './portalAndTrialRealm';
import { createContactShadowTexture, createStoneTexture } from './textures';
import { createTrainingNpc, TrainingNpcController } from './trainingNpc';

export interface SecretVaultArenaController {
  group: THREE.Group;
  physics: WorldPhysicsData;
  dummyNpc: TrainingNpcController;
  returnPortal: DimensionalPortalController;
  returnPortalPosition: { x: number; y: number; z: number };
  getNearestNpc: (x: number, z: number, maxDist?: number) => SecretVaultNpcId | null;
  hitTestNpc: (raycaster: THREE.Raycaster) => SecretVaultNpcId | null;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    nearReturnPortal: boolean,
  ) => void;
  dispose: () => void;
}

interface VaultNpcSpec {
  id: SecretVaultNpcId;
  title: string;
  subtitle: string;
  x: number;
  z: number;
  robeHex: number;
  accentHex: number;
  accentCss: string;
}

const VAULT_NPC_SPECS: VaultNpcSpec[] = [
  // Top 3 classification NPCs (Wings, Weapons, Universal/New Skull Hood)
  {
    id: 'alas',
    title: 'Guardiana de Alas',
    subtitle: 'Todas las Alas',
    x: -5.4,
    z: -9.4,
    robeHex: 0x3b1f5e,
    accentHex: 0xf0abfc,
    accentCss: '#f0abfc',
  },
  {
    id: 'universal',
    title: 'Custodio Universal',
    subtitle: 'Capucha y Universales',
    x: 0.0,
    z: -10.8,
    robeHex: 0x181a24,
    accentHex: 0xfacc15,
    accentCss: '#facc15',
  },
  {
    id: 'armas',
    title: 'Maestro de Armas',
    subtitle: 'Todas las Armas',
    x: 5.4,
    z: -9.4,
    robeHex: 0x4a1521,
    accentHex: 0xfb7185,
    accentCss: '#fb7185',
  },
  // 5 Class Archive NPCs (one per class)
  {
    id: 'caballero',
    title: 'Archivo: Caballero',
    subtitle: 'Todo de Caballero',
    x: -10.2,
    z: -3.2,
    robeHex: 0x16335b,
    accentHex: 0x38bdf8,
    accentCss: '#38bdf8',
  },
  {
    id: 'tanque',
    title: 'Archivo: Tanque',
    subtitle: 'Todo de Tanque',
    x: -9.8,
    z: 4.4,
    robeHex: 0x452b14,
    accentHex: 0xf59e0b,
    accentCss: '#f59e0b',
  },
  {
    id: 'mago',
    title: 'Archivo: Mago',
    subtitle: 'Todo de Mago',
    x: 10.2,
    z: -3.2,
    robeHex: 0x2e175c,
    accentHex: 0xa78bfa,
    accentCss: '#a78bfa',
  },
  {
    id: 'arquero',
    title: 'Archivo: Arquero',
    subtitle: 'Todo de Arquero',
    x: 9.8,
    z: 4.4,
    robeHex: 0x133c2b,
    accentHex: 0x34d399,
    accentCss: '#34d399',
  },
  {
    id: 'armero',
    title: 'Archivo: Armero',
    subtitle: 'Todo de Armero',
    x: 5.8,
    z: 9.8,
    robeHex: 0x183446,
    accentHex: 0x22d3ee,
    accentCss: '#22d3ee',
  },
];

function createVaultNameplate(
  title: string,
  subtitle: string,
  accentCss: string,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(10, 14, 24, 0.88)';
    ctx.beginPath();
    ctx.roundRect(16, 18, 480, 92, 18);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = accentCss;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(title, 256, 56);
    ctx.fillStyle = accentCss;
    ctx.font = '600 21px sans-serif';
    ctx.fillText(subtitle, 256, 90);
  }

  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = track(
    new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      depthTest: false,
    }),
  );
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.85, 0.72, 1);
  return sprite;
}

/**
 * Secret Testing Sanctuary ("Santuario Secreto de Pruebas").
 * Loaded LAZILY only when the player opens and enters the secret code portal (1994 + MURPHYGAMES).
 */
export function createSecretVaultArena(maxAnisotropy: number): SecretVaultArenaController {
  const group = new THREE.Group();
  group.visible = false;
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const arenaRadius = 16.5;
  const circles: WorldPhysicsData['circles'] = [];

  // Stone sanctuary floor with radial arcane rings
  const stoneTex = track(createStoneTexture(maxAnisotropy, '#3a3f54'));
  stoneTex.repeat.set(9, 9);
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: stoneTex,
      color: 0x262a3d,
      roughness: 0.78,
      metalness: 0.16,
    }),
  );
  const floorMesh = new THREE.Mesh(
    track(new THREE.CylinderGeometry(arenaRadius + 1.5, arenaRadius + 2.2, 0.5, 48)),
    floorMat,
  );
  floorMesh.position.y = -0.25;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // Outer void surround floor (prevents floating edge look)
  const outerMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0c0e18,
      roughness: 0.95,
      metalness: 0.05,
    }),
  );
  const outerFloor = new THREE.Mesh(track(new THREE.RingGeometry(arenaRadius + 1.3, 62, 48)), outerMat);
  outerFloor.rotation.x = -Math.PI / 2;
  outerFloor.position.y = -0.28;
  group.add(outerFloor);

  // Golden arcane combat circle around the center dummy
  const centerRingGeo = track(new THREE.TorusGeometry(3.2, 0.04, 8, 48));
  centerRingGeo.rotateX(Math.PI / 2);
  const goldBasicMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.65,
      toneMapped: false,
    }),
  );
  const centerRing = new THREE.Mesh(centerRingGeo, goldBasicMat);
  centerRing.position.y = 0.03;
  group.add(centerRing);

  const outerRingGeo = track(new THREE.TorusGeometry(10.6, 0.045, 8, 64));
  outerRingGeo.rotateX(Math.PI / 2);
  const violetBasicMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xa78bfa,
      transparent: true,
      opacity: 0.45,
      toneMapped: false,
    }),
  );
  const outerRing = new THREE.Mesh(outerRingGeo, violetBasicMat);
  outerRing.position.y = 0.03;
  group.add(outerRing);

  // Perimeter Gothic Columns (InstancedMesh for high mobile performance)
  const colCount = 16;
  const colMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e2234,
      roughness: 0.65,
      metalness: 0.25,
    }),
  );
  const colGeo = track(new THREE.CylinderGeometry(0.42, 0.56, 5.2, 8));
  const colInst = new THREE.InstancedMesh(colGeo, colMat, colCount);
  colInst.castShadow = true;
  colInst.receiveShadow = true;
  const dummyObj = new THREE.Object3D();
  for (let i = 0; i < colCount; i++) {
    const a = (i / colCount) * Math.PI * 2;
    const cx = Math.cos(a) * (arenaRadius + 0.4);
    const cz = Math.sin(a) * (arenaRadius + 0.4);
    dummyObj.position.set(cx, 2.6, cz);
    dummyObj.rotation.set(0, -a, 0);
    dummyObj.updateMatrix();
    colInst.setMatrixAt(i, dummyObj.matrix);
  }
  colInst.instanceMatrix.needsUpdate = true;
  colInst.computeBoundingSphere();
  group.add(colInst);

  // Center Attackable Testing Dummy ("Muñeco de Pruebas") at exact center (0, 0, 0)
  const dummyDaisMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x181c2c,
      roughness: 0.55,
      metalness: 0.35,
    }),
  );
  const dummyDais = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.55, 1.72, 0.08, 12)),
    dummyDaisMat,
  );
  dummyDais.position.y = 0.04;
  dummyDais.receiveShadow = true;
  group.add(dummyDais);

  const dummyNpc = createTrainingNpc({ x: 0, z: 0 }, maxAnisotropy, 'Muñeco de Pruebas');
  group.add(dummyNpc.group);
  circles.push({ id: 'vault_center_dummy', x: 0, z: 0, radius: 0.72, height: 2.15 });

  // 8 Categorized Vault NPCs arranged in a clean ring facing center
  const shadowTex = track(createContactShadowTexture());
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  const skinMat = track(new THREE.MeshStandardMaterial({ color: 0xf0c9a8, roughness: 0.62 }));
  const pedestalGeo = track(new THREE.CylinderGeometry(1.18, 1.32, 0.12, 8));
  const auraRingGeo = track(new THREE.TorusGeometry(1.22, 0.03, 8, 28));
  auraRingGeo.rotateX(Math.PI / 2);
  const robeGeo = track(new THREE.CylinderGeometry(0.28, 0.48, 1.28, 10));
  const torsoGeo = track(new THREE.BoxGeometry(0.54, 0.54, 0.32));
  const headGeo = track(new THREE.SphereGeometry(0.2, 12, 12));
  const haloGemGeo = track(new THREE.OctahedronGeometry(0.16, 0));
  const hitGeo = track(new THREE.CylinderGeometry(0.95, 0.95, 2.5, 10));
  const invisibleMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const shadowPlaneGeo = track(new THREE.PlaneGeometry(1.5, 1.5));
  shadowPlaneGeo.rotateX(-Math.PI / 2);

  const npcEntries: Array<{
    id: SecretVaultNpcId;
    x: number;
    z: number;
    hitMesh: THREE.Mesh;
    floatingGem: THREE.Mesh;
    phase: number;
  }> = [];

  VAULT_NPC_SPECS.forEach((spec, idx) => {
    const npcGroup = new THREE.Group();
    npcGroup.position.set(spec.x, 0, spec.z);
    npcGroup.rotation.y = Math.atan2(-spec.x, -spec.z);
    group.add(npcGroup);

    const ped = new THREE.Mesh(pedestalGeo, dummyDaisMat);
    ped.position.y = 0.06;
    ped.receiveShadow = true;
    npcGroup.add(ped);

    const accentMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.accentHex,
        emissive: spec.accentHex,
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.65,
        toneMapped: false,
      }),
    );
    const robeMat = track(
      new THREE.MeshStandardMaterial({
        color: spec.robeHex,
        roughness: 0.68,
        metalness: 0.18,
      }),
    );

    const ring = new THREE.Mesh(auraRingGeo, accentMat);
    ring.position.y = 0.13;
    npcGroup.add(ring);

    const contactShadow = new THREE.Mesh(shadowPlaneGeo, shadowMat);
    contactShadow.position.y = 0.13;
    npcGroup.add(contactShadow);

    const robe = new THREE.Mesh(robeGeo, robeMat);
    robe.position.y = 0.76;
    robe.castShadow = true;
    npcGroup.add(robe);

    const torso = new THREE.Mesh(torsoGeo, robeMat);
    torso.position.y = 1.38;
    torso.castShadow = true;
    npcGroup.add(torso);

    const shoulderBand = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.66, 0.11, 0.36)),
      accentMat,
    );
    shoulderBand.position.y = 1.58;
    npcGroup.add(shoulderBand);

    const head = new THREE.Mesh(headGeo, skinMat);
    head.position.y = 1.84;
    head.castShadow = true;
    npcGroup.add(head);

    const hoodCap = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.225, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62)),
      robeMat,
    );
    hoodCap.position.y = 1.87;
    npcGroup.add(hoodCap);

    const floatingGem = new THREE.Mesh(haloGemGeo, accentMat);
    floatingGem.position.set(0, 2.38, 0);
    npcGroup.add(floatingGem);

    const nameplate = createVaultNameplate(spec.title, spec.subtitle, spec.accentCss, track);
    nameplate.position.set(0, 2.95, 0);
    npcGroup.add(nameplate);

    const hitMesh = new THREE.Mesh(hitGeo, invisibleMat);
    hitMesh.position.y = 1.25;
    npcGroup.add(hitMesh);

    circles.push({ id: `vault_npc_${spec.id}`, x: spec.x, z: spec.z, radius: 0.76, height: 2.2 });
    npcEntries.push({
      id: spec.id,
      x: spec.x,
      z: spec.z,
      hitMesh,
      floatingGem,
      phase: idx * 0.85,
    });
  });

  // Return Portal at South edge (teleports back to Cemetery beside the Secret Portal)
  const returnPortalPosition = { x: 0, y: 0.1, z: 13.8 };
  const returnPortal = createDimensionalPortal(returnPortalPosition, 'return');
  returnPortal.setActive(true);
  group.add(returnPortal.group);

  const physics: WorldPhysicsData = {
    arenaRadius: arenaRadius - 0.5,
    circles,
    boxes: [],
    npcPosition: { x: 0, z: 0 },
    merchantPosition: { x: 999, z: 999 },
    classMasterPosition: { x: 999, z: 999 },
    portalPosition: returnPortalPosition,
  };

  return {
    group,
    physics,
    dummyNpc,
    returnPortal,
    returnPortalPosition,
    getNearestNpc(x: number, z: number, maxDist = 2.6): SecretVaultNpcId | null {
      let bestId: SecretVaultNpcId | null = null;
      let bestDist = maxDist;
      for (const npc of npcEntries) {
        const d = Math.hypot(x - npc.x, z - npc.z);
        if (d < bestDist) {
          bestDist = d;
          bestId = npc.id;
        }
      }
      return bestId;
    },
    hitTestNpc(raycaster: THREE.Raycaster): SecretVaultNpcId | null {
      for (const npc of npcEntries) {
        if (raycaster.intersectObject(npc.hitMesh, false).length > 0) {
          return npc.id;
        }
      }
      return null;
    },
    update(dt, elapsed, playerX, playerZ, nearReturnPortal) {
      dummyNpc.update(dt, elapsed, playerX, playerZ);
      returnPortal.update(dt, elapsed, nearReturnPortal);
      for (const npc of npcEntries) {
        npc.floatingGem.position.y = 2.38 + Math.sin(elapsed * 2.6 + npc.phase) * 0.12;
        npc.floatingGem.rotation.y = elapsed * 1.6 + npc.phase;
      }
    },
    dispose() {
      dummyNpc.dispose();
      returnPortal.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
