import * as THREE from 'three';
import { CLASS_VENDOR_CATALOGS } from '../data/classShops';
import { PlayableClassId } from '../types/game';
import { createDarkHoodClothTexture } from './textures';

export interface ClassVendorNpcController {
  classId: PlayableClassId;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  position: { x: number; z: number };
  update: (dt: number, elapsed: number, playerX: number, playerZ: number, nearPlayer: boolean) => void;
  dispose: () => void;
}

function createNameplateTexture(className: string, subtitle: string, themeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark gothic pill backing
    ctx.fillStyle = 'rgba(12, 13, 22, 0.86)';
    ctx.strokeStyle = themeHex;
    ctx.lineWidth = 6;
    const x = 18;
    const y = 14;
    const w = 476;
    const h = 100;
    const r = 24;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Class title
    ctx.font = 'bold 42px Cinzel, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(className.toUpperCase(), 256, 49);

    // Subtitle
    ctx.font = '600 24px Inter, system-ui, sans-serif';
    ctx.fillStyle = themeHex;
    ctx.fillText(subtitle, 256, 88);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createClassVendorNpc(
  classId: PlayableClassId,
  pos: { x: number; z: number },
  maxAnisotropy: number,
): ClassVendorNpcController {
  const catalog = CLASS_VENDOR_CATALOGS[classId];
  const group = new THREE.Group();
  group.position.set(pos.x, 0.1, pos.z);
  const disposables: Array<{ dispose: () => void }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    disposables.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    disposables.push(mat);
    return mat;
  };

  const clothTex = createDarkHoodClothTexture(maxAnisotropy);
  const labelTex = createNameplateTexture(catalog.className, 'Armadura · Armas', catalog.themeHex);
  disposables.push(clothTex, labelTex);

  const cloakMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: clothTex,
      color: catalog.robeColorNum,
      roughness: 0.78,
      metalness: 0.16,
    }),
  );
  const darkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x181924,
      roughness: 0.72,
      metalness: 0.25,
    }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      roughness: 0.3,
      metalness: 0.85,
    }),
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6b85c,
      roughness: 0.3,
      metalness: 0.86,
      emissive: 0x3b2506,
      emissiveIntensity: 0.35,
    }),
  );
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b3a1d,
      roughness: 0.72,
      metalness: 0.08,
    }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6c3a8,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: catalog.accentColorNum,
      emissive: catalog.accentColorNum,
      emissiveIntensity: 1.45,
      roughness: 0.18,
      metalness: 0.25,
      toneMapped: false,
    }),
  );

  const npcBody = new THREE.Group();
  group.add(npcBody);

  // Lower tunic / greaves skirt
  const skirt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.35, 0.88, 12)), darkMat);
  skirt.position.y = 0.44;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  npcBody.add(skirt);

  // Class-colored tabard & armored chest
  const tabard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.72, 0.39)), cloakMat);
  tabard.position.set(0, 0.54, 0.05);
  npcBody.add(tabard);

  const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.54, 12)), cloakMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  npcBody.add(torso);

  const sash = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.028, 8, 16)), goldMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.84;
  npcBody.add(sash);

  // Pauldrons & sleeves
  [-1, 1].forEach((side) => {
    const pauldron = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6)),
      classId === 'tanque' || classId === 'caballero' ? steelMat : cloakMat,
    );
    pauldron.position.set(side * 0.27, 1.31, 0);
    pauldron.rotation.z = -side * 0.28;
    pauldron.castShadow = true;
    npcBody.add(pauldron);

    const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.095, 0.44, 8)), cloakMat);
    sleeve.position.set(side * 0.29, 1.04, side === 1 ? 0.1 : 0.04);
    sleeve.rotation.z = side * 0.14;
    sleeve.rotation.x = side === 1 ? -0.4 : -0.15;
    npcBody.add(sleeve);
  });

  // Cape
  const cape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 1.08, 0.06)), cloakMat);
  cape.position.set(0, 0.8, -0.2);
  cape.rotation.x = 0.08;
  cape.castShadow = true;
  npcBody.add(cape);

  // Head + Class Headgear
  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 14, 12)), skinMat);
  head.position.y = 1.52;
  head.castShadow = true;
  npcBody.add(head);

  if (classId === 'mago' || classId === 'arquero') {
    const hood = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.2, 0.34, 10)), cloakMat);
    hood.position.set(0, 1.66, -0.02);
    hood.rotation.x = -0.18;
    npcBody.add(hood);
  } else {
    const helm = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.172, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      classId === 'armero' ? goldMat : steelMat,
    );
    helm.position.y = 1.54;
    npcBody.add(helm);
    const crest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.1, 0.2)), accentMat);
    crest.position.set(0, 1.69, 0.01);
    npcBody.add(crest);
  }

  // Class-Signature Weapon Prop in Right Hand so each vendor is instantly identifiable!
  const propGroup = new THREE.Group();
  propGroup.position.set(0.37, 0.92, 0.22);
  npcBody.add(propGroup);

  let animatedOrb: THREE.Mesh | null = null;

  if (classId === 'caballero') {
    // Broad Greatsword planted upright
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 1.05, 0.04)), steelMat);
    blade.position.y = 0.2;
    propGroup.add(blade);
    const guard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.34, 0.05, 0.06)), goldMat);
    guard.position.y = -0.32;
    propGroup.add(guard);
    const hilt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.026, 0.24, 8)), woodMat);
    hilt.position.y = -0.45;
    propGroup.add(hilt);
    const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.055, 0)), accentMat);
    gem.position.set(0, 0.75, 0);
    propGroup.add(gem);
    animatedOrb = gem;
  } else if (classId === 'tanque') {
    // Gothic Tower Shield
    const shield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.07, 0.92, 0.52)), darkMat);
    shield.position.set(0.06, 0.02, 0.05);
    shield.rotation.y = 0.35;
    propGroup.add(shield);
    const crossV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.82, 0.08)), goldMat);
    crossV.position.copy(shield.position);
    crossV.rotation.copy(shield.rotation);
    propGroup.add(crossV);
    const core = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 0)), accentMat);
    core.position.set(0.12, 0.08, 0.08);
    propGroup.add(core);
    animatedOrb = core;
  } else if (classId === 'mago') {
    // Center-gripped Arcane Staff
    const shaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 1.65, 8)), darkMat);
    shaft.position.y = 0.04;
    propGroup.add(shaft);
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.02, 8, 18)), goldMat);
    ring.position.y = 0.94;
    propGroup.add(ring);
    const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 0)), accentMat);
    crystal.position.y = 0.94;
    propGroup.add(crystal);
    animatedOrb = crystal;
  } else if (classId === 'arquero') {
    // Recurve Bow
    const bowArc = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.48, 0.024, 8, 22, Math.PI * 1.08)),
      woodMat,
    );
    bowArc.rotation.z = -Math.PI * 0.54;
    bowArc.position.set(0, 0.06, 0.06);
    propGroup.add(bowArc);
    const gem = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.065, 0)), accentMat);
    gem.position.set(0, 0.06, 0.14);
    propGroup.add(gem);
    animatedOrb = gem;
  } else {
    // Runic Pistol-Rifle held ready
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.12, 0.34)), darkMat);
    body.position.set(0, 0.04, 0.1);
    propGroup.add(body);
    const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.16, 0.06)), woodMat);
    grip.position.set(0, -0.07, -0.02);
    grip.rotation.x = 0.32;
    propGroup.add(grip);
    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.024, 0.48, 10)), steelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.44);
    propGroup.add(barrel);
    const drum = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.06, 0)), accentMat);
    drum.position.set(0, 0.05, 0.12);
    propGroup.add(drum);
    animatedOrb = drum;
  }

  // Crisp Floating Billboard Nameplate above Vendor Head
  const labelMat = trackMat(
    new THREE.SpriteMaterial({
      map: labelTex,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const labelSprite = new THREE.Sprite(labelMat);
  labelSprite.position.set(0, 2.28, 0);
  labelSprite.scale.set(1.55, 0.39, 1);
  group.add(labelSprite);

  // Ground Interaction Ring
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: catalog.accentColorNum,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const ringMesh = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.84, 1.0, 28)), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.03;
  group.add(ringMesh);

  // Invisible generous raycast tap collider
  const hitMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.76, 0.76, 2.4, 10)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitMesh.position.y = 1.15;
  group.add(hitMesh);

  let currentYaw = Math.atan2(-pos.x, -pos.z);

  return {
    classId,
    group,
    hitMesh,
    position: { ...pos },
    update(dt, elapsed, playerX, playerZ, nearPlayer) {
      const targetYaw = Math.atan2(playerX - pos.x, playerZ - pos.z);
      let diff = targetYaw - currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      currentYaw += diff * (1 - Math.exp(-5.0 * dt));
      npcBody.rotation.y = currentYaw;
      npcBody.position.y = Math.sin(elapsed * 2.1 + pos.x) * 0.015;

      if (animatedOrb) {
        animatedOrb.rotation.y = elapsed * 2.2;
        animatedOrb.rotation.x = Math.sin(elapsed * 1.7) * 0.35;
      }

      labelSprite.position.y = 2.28 + Math.sin(elapsed * 2.6 + pos.z) * 0.04;
      ringMat.opacity = nearPlayer
        ? 0.78 + Math.sin(elapsed * 5.2) * 0.14
        : 0.3 + Math.sin(elapsed * 2.2 + pos.x) * 0.07;
      const rScale = nearPlayer ? 1.08 + Math.sin(elapsed * 5) * 0.04 : 1.0;
      ringMesh.scale.set(rScale, rScale, 1);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
