import * as THREE from 'three';
import {
  createContactShadowTexture,
  createDarkHoodClothTexture,
  createSkinTexture,
  createSparkleParticleTexture,
} from './textures';

export interface MerchantNpcController {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  position: { x: number; z: number };
  update: (dt: number, elapsed: number, playerX: number, playerZ: number, nearPlayer: boolean) => void;
  dispose: () => void;
}

export function createMerchantNpc(
  pos: { x: number; z: number },
  maxAnisotropy: number,
): MerchantNpcController {
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);
  const disposables: Array<{ dispose: () => void }> = [];

  const clothTex = createDarkHoodClothTexture(maxAnisotropy);
  const skinTex = createSkinTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  const sparkTex = createSparkleParticleTexture();
  disposables.push(clothTex, skinTex, shadowTex, sparkTex);

  const robeMat = new THREE.MeshStandardMaterial({
    map: clothTex,
    color: 0x1e4d6b,
    roughness: 0.78,
    metalness: 0.1,
  });
  const mantleMat = new THREE.MeshStandardMaterial({
    map: clothTex,
    color: 0x112b42,
    roughness: 0.74,
    metalness: 0.16,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xf4c542,
    roughness: 0.28,
    metalness: 0.86,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    map: skinTex,
    roughness: 0.72,
    metalness: 0.0,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x4b3120,
    roughness: 0.82,
    metalness: 0.08,
  });
  const velvetMat = new THREE.MeshStandardMaterial({
    color: 0x3b0f3f,
    roughness: 0.85,
    metalness: 0.06,
  });
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0x7df7ff,
    toneMapped: false,
  });

  disposables.push(robeMat, mantleMat, goldTrimMat, skinMat, woodMat, velvetMat, eyeGlowMat);

  // Contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.7, 1.7);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.56,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.06;
  group.add(shadowMesh);
  disposables.push(shadowGeo, shadowMat);

  // Friendly Merchant Cyan-Gold Interaction Ring
  const ringGeo = new THREE.RingGeometry(0.84, 0.96, 36);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const interactRing = new THREE.Mesh(ringGeo, ringMat);
  interactRing.position.y = 0.07;
  group.add(interactRing);
  disposables.push(ringGeo, ringMat);

  // Merchant Character Pivot (faces Jotana)
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.05;
  group.add(bodyPivot);

  // Long Flowing Merchant Robe Skirt
  const lowerRobeGeo = new THREE.CylinderGeometry(0.21, 0.36, 0.92, 16);
  const lowerRobe = new THREE.Mesh(lowerRobeGeo, robeMat);
  lowerRobe.position.y = 0.46;
  lowerRobe.castShadow = true;
  lowerRobe.receiveShadow = true;
  bodyPivot.add(lowerRobe);
  disposables.push(lowerRobeGeo);

  // Ornate Gold Hem Band
  const hemGeo = new THREE.TorusGeometry(0.352, 0.018, 8, 24);
  hemGeo.rotateX(Math.PI / 2);
  const hem = new THREE.Mesh(hemGeo, goldTrimMat);
  hem.position.y = 0.04;
  bodyPivot.add(hem);
  disposables.push(hemGeo);

  // Upper Torso & Sash
  const upperGroup = new THREE.Group();
  upperGroup.position.y = 0.92;
  bodyPivot.add(upperGroup);

  const chestGeo = new THREE.CylinderGeometry(0.24, 0.2, 0.54, 16);
  chestGeo.scale(1.04, 1, 0.84);
  const chest = new THREE.Mesh(chestGeo, robeMat);
  chest.position.y = 0.27;
  chest.castShadow = true;
  upperGroup.add(chest);
  disposables.push(chestGeo);

  // Waist Sash & Golden Buckle
  const beltGeo = new THREE.TorusGeometry(0.215, 0.028, 8, 22);
  beltGeo.rotateX(Math.PI / 2);
  beltGeo.scale(1.04, 1, 0.86);
  const belt = new THREE.Mesh(beltGeo, goldTrimMat);
  belt.position.y = 0.02;
  upperGroup.add(belt);
  disposables.push(beltGeo);

  // Merchant Hooded Mantle Cape over Shoulders
  const mantleGeo = new THREE.CylinderGeometry(0.16, 0.34, 0.28, 16, 1, false);
  const mantle = new THREE.Mesh(mantleGeo, mantleMat);
  mantle.position.y = 0.44;
  mantle.castShadow = true;
  upperGroup.add(mantle);
  disposables.push(mantleGeo);

  const collarRimGeo = new THREE.TorusGeometry(0.335, 0.015, 8, 22);
  collarRimGeo.rotateX(Math.PI / 2);
  const collarRim = new THREE.Mesh(collarRimGeo, goldTrimMat);
  collarRim.position.y = 0.31;
  upperGroup.add(collarRim);
  disposables.push(collarRimGeo);

  // Arms & Welcoming Hands
  [-1, 1].forEach((side) => {
    const sleeveGeo = new THREE.CylinderGeometry(0.068, 0.092, 0.48, 12);
    const sleeve = new THREE.Mesh(sleeveGeo, mantleMat);
    sleeve.position.set(side * 0.27, 0.28, 0.08);
    sleeve.rotation.z = side * 0.24;
    sleeve.rotation.x = -0.35;
    sleeve.castShadow = true;
    upperGroup.add(sleeve);
    disposables.push(sleeveGeo);

    const handGeo = new THREE.SphereGeometry(0.048, 10, 8);
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(side * 0.29, 0.08, 0.22);
    upperGroup.add(hand);
    disposables.push(handGeo);
  });

  // Head & Ornate Merchant Turban/Hood
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.68, 0.01);
  upperGroup.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.165, 18, 14);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.castShadow = true;
  headGroup.add(head);
  disposables.push(headGeo);

  // Subtle Merchant Hood / Hat Dome
  const hatGeo = new THREE.SphereGeometry(0.195, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64);
  const hat = new THREE.Mesh(hatGeo, mantleMat);
  hat.position.set(0, 0.02, -0.01);
  hat.rotation.x = -0.18;
  hat.castShadow = true;
  headGroup.add(hat);
  disposables.push(hatGeo);

  const hatBrimGeo = new THREE.TorusGeometry(0.192, 0.026, 10, 24);
  hatBrimGeo.rotateX(Math.PI / 2 - 0.16);
  const hatBrim = new THREE.Mesh(hatBrimGeo, goldTrimMat);
  hatBrim.position.set(0, 0.04, 0.0);
  headGroup.add(hatBrim);
  disposables.push(hatBrimGeo);

  // Gem Brooch on Front of Merchant Hat
  const broochGeo = new THREE.OctahedronGeometry(0.04, 0);
  const broochMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
  const brooch = new THREE.Mesh(broochGeo, broochMat);
  brooch.position.set(0, 0.1, 0.185);
  headGroup.add(brooch);
  disposables.push(broochGeo, broochMat);

  // Luminous Eyes
  [-0.055, 0.055].forEach((ex) => {
    const eyeGeo = new THREE.SphereGeometry(0.018, 8, 8);
    const eye = new THREE.Mesh(eyeGeo, eyeGlowMat);
    eye.position.set(ex, 0.0, 0.155);
    headGroup.add(eye);
    disposables.push(eyeGeo);
  });

  // =========================================================================
  // FLOATING GEM SHOWCASE PEDESTAL RIGHT BESIDE THE MERCHANT
  // =========================================================================
  const standGroup = new THREE.Group();
  standGroup.position.set(-0.56, 0.05, 0.36);
  group.add(standGroup);

  const postGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.86, 8);
  const post = new THREE.Mesh(postGeo, woodMat);
  post.position.y = 0.43;
  post.castShadow = true;
  post.receiveShadow = true;
  standGroup.add(post);
  disposables.push(postGeo);

  const trayGeo = new THREE.CylinderGeometry(0.32, 0.26, 0.08, 8);
  const tray = new THREE.Mesh(trayGeo, velvetMat);
  tray.position.y = 0.88;
  tray.castShadow = true;
  standGroup.add(tray);
  disposables.push(trayGeo);

  const trayRimGeo = new THREE.TorusGeometry(0.32, 0.016, 8, 16);
  trayRimGeo.rotateX(Math.PI / 2);
  const trayRim = new THREE.Mesh(trayRimGeo, goldTrimMat);
  trayRim.position.y = 0.91;
  standGroup.add(trayRim);
  disposables.push(trayRimGeo);

  // Main Levitating Ruby-Gold Showcase Gem + 2 Orbiting Crystals
  const showcaseGems: THREE.Mesh[] = [];
  const gemConfigs: Array<{ color: number; size: number; y: number }> = [
    { color: 0xff4b2b, size: 0.13, y: 1.24 }, // Fuerza (Ruby)
    { color: 0x22d3ee, size: 0.085, y: 1.15 }, // Agilidad (Cyan)
    { color: 0xfbbf24, size: 0.085, y: 1.15 }, // Defensa (Gold)
  ];
  gemConfigs.forEach((cfg) => {
    const gGeo = new THREE.OctahedronGeometry(cfg.size, 0);
    gGeo.scale(0.85, 1.35, 0.85);
    const gMat = new THREE.MeshStandardMaterial({
      color: cfg.color,
      emissive: cfg.color,
      emissiveIntensity: 0.85,
      roughness: 0.15,
      metalness: 0.3,
    });
    const gMesh = new THREE.Mesh(gGeo, gMat);
    gMesh.position.y = cfg.y;
    standGroup.add(gMesh);
    showcaseGems.push(gMesh);
    disposables.push(gGeo, gMat);
  });

  const gemLight = new THREE.PointLight(0x52e5ff, 1.9, 5.2, 1.8);
  gemLight.position.set(0, 1.32, 0);
  standGroup.add(gemLight);

  // Subtle floating sparkle aura around the gem stand
  const sparkSpriteMat = new THREE.SpriteMaterial({
    map: sparkTex,
    color: 0xa5f3fc,
    transparent: true,
    opacity: 0.52,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const gemFlare = new THREE.Sprite(sparkSpriteMat);
  gemFlare.position.set(0, 1.25, 0);
  gemFlare.scale.set(0.65, 0.65, 1);
  standGroup.add(gemFlare);
  disposables.push(sparkSpriteMat);

  // =========================================================================
  // OVERHEAD 3D NAMEPLATE SPRITE
  // =========================================================================
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 320;
  plateCanvas.height = 72;
  const ctx = plateCanvas.getContext('2d')!;
  ctx.clearRect(0, 0, 320, 72);

  ctx.fillStyle = 'rgba(10, 22, 38, 0.88)';
  ctx.beginPath();
  ctx.roundRect(10, 6, 300, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.82)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Comerciante de Gemas', 160, 31);

  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Ventas · Combinar · Engarzar', 160, 51);

  const plateTex = new THREE.CanvasTexture(plateCanvas);
  plateTex.colorSpace = THREE.SRGBColorSpace;
  const plateMat = new THREE.SpriteMaterial({
    map: plateTex,
    transparent: true,
    depthWrite: false,
  });
  const plateSprite = new THREE.Sprite(plateMat);
  plateSprite.position.set(0, 2.38, 0);
  plateSprite.scale.set(2.1, 0.48, 1);
  group.add(plateSprite);
  disposables.push(plateTex, plateMat);

  // Invisible generous raycast hit target for easy tapping/clicking
  const hitGeo = new THREE.CylinderGeometry(0.95, 0.95, 2.2, 12);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.set(-0.15, 1.1, 0.1);
  group.add(hitMesh);
  disposables.push(hitGeo, hitMat);

  let facingYaw = -0.65;

  return {
    group,
    hitMesh,
    position: { x: pos.x, z: pos.z },
    update(dt, elapsed, playerX, playerZ, nearPlayer) {
      const dist = Math.hypot(playerX - pos.x, playerZ - pos.z);
      if (dist < 7.5) {
        const desired = Math.atan2(playerX - pos.x, playerZ - pos.z);
        let diff = desired - facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facingYaw += diff * (1 - Math.exp(-3.8 * dt));
      }
      bodyPivot.rotation.y = facingYaw;

      const breath = Math.sin(elapsed * 2.1);
      upperGroup.position.y = 0.92 + breath * 0.015;

      // Rotate and bob showcase gems
      const mainGem = showcaseGems[0];
      mainGem.position.y = 1.24 + Math.sin(elapsed * 2.8) * 0.055;
      mainGem.rotation.y = elapsed * 1.4;

      const orb1 = showcaseGems[1];
      const orb2 = showcaseGems[2];
      orb1.position.set(
        Math.cos(elapsed * 1.9) * 0.22,
        1.16 + Math.sin(elapsed * 3.1) * 0.04,
        Math.sin(elapsed * 1.9) * 0.22,
      );
      orb1.rotation.y = -elapsed * 2.1;

      orb2.position.set(
        Math.cos(elapsed * 1.9 + Math.PI) * 0.22,
        1.16 + Math.cos(elapsed * 3.1) * 0.04,
        Math.sin(elapsed * 1.9 + Math.PI) * 0.22,
      );
      orb2.rotation.y = -elapsed * 2.1;

      const flareScale = (nearPlayer ? 0.8 : 0.62) + Math.sin(elapsed * 4.5) * 0.08;
      gemFlare.scale.set(flareScale, flareScale, 1);
      gemLight.intensity = (nearPlayer ? 2.4 : 1.7) + Math.sin(elapsed * 4.5) * 0.25;
      ringMat.opacity = nearPlayer ? 0.72 + Math.sin(elapsed * 5.2) * 0.16 : 0.34;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
