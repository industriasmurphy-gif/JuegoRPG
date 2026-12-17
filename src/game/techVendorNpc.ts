import * as THREE from 'three';
import {
  createCarbonHexTexture,
  createFuturisticArmorTexture,
  createSparkleParticleTexture,
} from './textures';

export interface TechVendorNpcController {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  position: { x: number; z: number };
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    nearPlayer: boolean,
  ) => void;
  dispose: () => void;
}

/**
 * Futuristic Armory NPC: Comandante Nova (Set Aegis Vanguardia showcase vendor).
 * Wears matte dark titanium + hexagonal carbon-fiber armor with crisp ice-white LED accents
 * and a sleek unified flat-angled chestplate matching the Aegis Vanguardia set.
 */
export function createTechVendorNpc(
  pos: { x: number; z: number },
  maxAnisotropy: number,
): TechVendorNpcController {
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

  const carbonTex = createCarbonHexTexture(maxAnisotropy);
  const plateTex = createFuturisticArmorTexture(maxAnisotropy);
  const sparkleTex = createSparkleParticleTexture();
  disposables.push(carbonTex, plateTex, sparkleTex);

  const carbonMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: carbonTex,
      color: 0x465163,
      roughness: 0.78,
      metalness: 0.16,
    }),
  );
  const titaniumMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: plateTex,
      color: 0xaab7c8,
      roughness: 0.34,
      metalness: 0.74,
    }),
  );
  const darkTitaniumMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: plateTex,
      color: 0x546074,
      roughness: 0.42,
      metalness: 0.64,
    }),
  );
  const visorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0a1322,
      emissive: 0x16314c,
      emissiveIntensity: 0.46,
      roughness: 0.08,
      metalness: 0.9,
    }),
  );
  const iceLedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4fbff,
      emissive: 0xdcf4ff,
      emissiveIntensity: 1.6,
      roughness: 0.14,
      metalness: 0.08,
      toneMapped: false,
    }),
  );

  const npcBody = new THREE.Group();
  group.add(npcBody);

  // Armored futuristic legs & boots
  [-1, 1].forEach((side) => {
    const lx = side * 0.115;

    // Carbon-hex undersuit leg
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.074, 0.056, 0.76, 12)), carbonMat);
    leg.position.set(lx, 0.42, 0);
    leg.castShadow = true;
    npcBody.add(leg);

    // Thigh plate + ice-white LED strip
    const thighPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.088, 0.24, 0.095)), titaniumMat);
    thighPlate.position.set(lx + side * 0.015, 0.66, 0.02);
    thighPlate.castShadow = true;
    npcBody.add(thighPlate);

    const thighLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.01, 0.14, 0.012)), iceLedMat);
    thighLed.position.set(lx + side * 0.062, 0.66, 0.032);
    npcBody.add(thighLed);

    // Knee pad
    const knee = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.092, 0.085, 0.052)), darkTitaniumMat);
    knee.position.set(lx, 0.45, 0.06);
    npcBody.add(knee);

    // Shin armor & combat boot
    const shin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.28, 0.088)), titaniumMat);
    shin.position.set(lx, 0.24, 0.018);
    shin.castShadow = true;
    npcBody.add(shin);

    const boot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.09, 0.22)), darkTitaniumMat);
    boot.position.set(lx, 0.045, 0.045);
    boot.castShadow = true;
    npcBody.add(boot);

    const bootLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.014, 0.045)), iceLedMat);
    bootLed.position.set(lx + side * 0.058, 0.065, 0.02);
    npcBody.add(bootLed);
  });

  // Hip utility belt + side pouches
  const belt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.175, 0.09, 16)), darkTitaniumMat);
  belt.scale.set(1.06, 1, 0.85);
  belt.position.y = 0.85;
  belt.castShadow = true;
  npcBody.add(belt);

  const buckleLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.012, 0.014)), iceLedMat);
  buckleLed.position.set(0, 0.85, 0.152);
  npcBody.add(buckleLed);

  [-1, 1].forEach((side) => {
    const pouch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.084, 0.082)), darkTitaniumMat);
    pouch.position.set(side * 0.175, 0.83, 0.04);
    pouch.rotation.y = -side * 0.32;
    npcBody.add(pouch);
  });

  // Sleek unified flat-angled feminine tactical torso (zero protruding spheres)
  const torsoBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.185, 0.145, 0.5, 18)), carbonMat);
  torsoBase.scale.set(1.08, 1, 0.84);
  torsoBase.position.y = 1.12;
  torsoBase.castShadow = true;
  npcBody.add(torsoBase);

  const chestPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.25, 0.24)), titaniumMat);
  chestPlate.position.set(0, 1.22, 0.025);
  chestPlate.rotation.x = -0.08;
  chestPlate.castShadow = true;
  npcBody.add(chestPlate);

  const sternumPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.155, 0.16, 0.045)), darkTitaniumMat);
  sternumPanel.position.set(0, 1.22, 0.142);
  sternumPanel.rotation.x = -0.1;
  npcBody.add(sternumPanel);

  // High tactical collar
  const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.145, 0.09, 16, 1, true)), darkTitaniumMat);
  collar.position.set(0, 1.4, -0.005);
  npcBody.add(collar);

  // Ice-white chest, flank & back LED lines
  [-1, 1].forEach((side) => {
    const clavLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.012, 0.014)), iceLedMat);
    clavLed.position.set(side * 0.085, 1.31, 0.155);
    clavLed.rotation.z = side * 0.26;
    npcBody.add(clavLed);

    const ribLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.01, 0.014)), iceLedMat);
    ribLed.position.set(side * 0.125, 1.11, 0.128);
    ribLed.rotation.z = -side * 0.42;
    npcBody.add(ribLed);

    const backLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.17, 0.014)), iceLedMat);
    backLed.position.set(side * 0.052, 1.21, -0.145);
    npcBody.add(backLed);
  });

  // Angular futuristic shoulder pauldrons & tactical arms
  [-1, 1].forEach((side) => {
    const pauldron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.135, 0.085, 0.175)), titaniumMat);
    pauldron.position.set(side * 0.245, 1.33, 0);
    pauldron.rotation.z = -side * 0.28;
    pauldron.castShadow = true;
    npcBody.add(pauldron);

    const pLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.012, 0.14)), iceLedMat);
    pLed.position.set(side * 0.305, 1.32, 0.01);
    npcBody.add(pLed);

    const upperArm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.052, 0.044, 0.28, 10)), carbonMat);
    upperArm.position.set(side * 0.255, 1.15, 0.02);
    upperArm.rotation.z = side * 0.12;
    upperArm.castShadow = true;
    npcBody.add(upperArm);

    const forearm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.25, 0.082)), darkTitaniumMat);
    forearm.position.set(side * 0.275, 0.94, side === 1 ? 0.14 : 0.05);
    forearm.rotation.x = side === 1 ? -0.62 : -0.18;
    forearm.castShadow = true;
    npcBody.add(forearm);

    const armLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.01, 0.14, 0.012)), iceLedMat);
    armLed.position.set(side * 0.315, 0.95, side === 1 ? 0.14 : 0.05);
    armLed.rotation.x = side === 1 ? -0.62 : -0.18;
    npcBody.add(armLed);
  });

  // Floating Holo-Datapad held above right forearm
  const holoPadGroup = new THREE.Group();
  holoPadGroup.position.set(0.28, 1.05, 0.32);
  npcBody.add(holoPadGroup);

  const holoScreenMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xdcf4ff,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const holoScreen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.22, 0.15)), holoScreenMat);
  holoScreen.rotation.x = -0.35;
  holoScreen.rotation.y = -0.25;
  holoPadGroup.add(holoScreen);

  // Enclosed Futuristic Helmet (Aegis Vanguardia Visor)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.56, 0);
  npcBody.add(headGroup);

  const helmShell = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.165, 20, 16)), titaniumMat);
  helmShell.scale.set(1.0, 1.04, 1.08);
  helmShell.castShadow = true;
  headGroup.add(helmShell);

  const visor = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.156, 0.095, 20, 1, true, -Math.PI * 0.34, Math.PI * 0.68)),
    visorMat,
  );
  visor.position.set(0, 0.015, 0.018);
  headGroup.add(visor);

  const visorLed = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.162, 0.006, 8, 20, Math.PI * 0.5)),
    iceLedMat,
  );
  visorLed.rotation.x = Math.PI / 2;
  visorLed.rotation.y = -Math.PI * 0.25;
  visorLed.position.set(0, 0.066, 0.014);
  headGroup.add(visorLed);

  const jaw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.145, 0.085, 0.14)), darkTitaniumMat);
  jaw.position.set(0, -0.075, 0.065);
  headGroup.add(jaw);

  // Floating Ice-White Holographic Diamond Marker Overhead
  const markerGroup = new THREE.Group();
  markerGroup.position.set(0, 2.24, 0);
  group.add(markerGroup);

  const markerCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.125, 0)), iceLedMat);
  markerCore.scale.set(0.85, 1.35, 0.85);
  markerGroup.add(markerCore);

  const markerOrbitGeo = trackGeo(new THREE.TorusGeometry(0.22, 0.011, 8, 24));
  const markerOrbit = new THREE.Mesh(markerOrbitGeo, iceLedMat);
  markerOrbit.rotation.x = Math.PI * 0.38;
  markerGroup.add(markerOrbit);

  const markerAuraMat = trackMat(
    new THREE.SpriteMaterial({
      map: sparkleTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const markerAura = new THREE.Sprite(markerAuraMat);
  markerAura.scale.set(0.74, 0.74, 1);
  markerGroup.add(markerAura);

  // Ground Interaction Ring (crisp ice-white tech perimeter)
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xdcf4ff,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.92, 1.08, 32)), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  const techLight = new THREE.PointLight(0xdcf4ff, 1.45, 6.8, 2);
  techLight.position.set(0, 2.05, 0.25);
  group.add(techLight);

  // Invisible tap hit target
  const hitMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.72, 0.72, 2.4, 10)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitMesh.position.y = 1.18;
  group.add(hitMesh);

  let facingYaw = -Math.PI / 2;

  return {
    group,
    hitMesh,
    position: { ...pos },
    update(dt, elapsed, playerX, playerZ, nearPlayer) {
      const dx = playerX - pos.x;
      const dz = playerZ - pos.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = dist < 11 ? Math.atan2(dx, dz) : -Math.PI / 2;
      let diff = targetYaw - facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      facingYaw += diff * Math.min(1, dt * 5.2);
      npcBody.rotation.y = facingYaw;

      holoPadGroup.position.y = 1.05 + Math.sin(elapsed * 2.8) * 0.03;
      holoScreenMat.opacity = 0.54 + Math.sin(elapsed * 4.5) * 0.14;

      markerGroup.position.y = 2.24 + Math.sin(elapsed * 3.4) * 0.08;
      markerCore.rotation.y = elapsed * 1.9;
      markerOrbit.rotation.z = -elapsed * 1.6;
      iceLedMat.emissiveIntensity = 1.48 + Math.sin(elapsed * 2.6) * 0.18;

      ringMat.opacity = nearPlayer
        ? 0.88 + Math.sin(elapsed * 6.0) * 0.12
        : 0.36 + Math.sin(elapsed * 2.8) * 0.1;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
