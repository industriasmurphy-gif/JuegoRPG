import * as THREE from 'three';
import { createDarkHoodClothTexture, createSparkleParticleTexture } from './textures';

export interface ClassMasterNpcController {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  position: { x: number; z: number };
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    nearPlayer: boolean,
    questStatus: 'none' | 'in_progress' | 'ready' | 'completed',
  ) => void;
  dispose: () => void;
}

export function createClassMasterNpc(
  pos: { x: number; z: number },
  maxAnisotropy: number,
): ClassMasterNpcController {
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
  const sparkleTex = createSparkleParticleTexture();
  disposables.push(clothTex, sparkleTex);

  // Regal Crimson-Obsidian & Burnished Gold Materials
  const cloakMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: clothTex,
      color: 0x3b1224,
      roughness: 0.82,
      metalness: 0.12,
    }),
  );
  const innerRobeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a1523,
      roughness: 0.78,
      metalness: 0.18,
    }),
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6b85c,
      roughness: 0.28,
      metalness: 0.86,
      emissive: 0x422b08,
      emissiveIntensity: 0.45,
    }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe7c3a6,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.6,
      roughness: 0.15,
      metalness: 0.2,
      toneMapped: false,
    }),
  );

  const npcBody = new THREE.Group();
  group.add(npcBody);

  // Draped Grand Master Robe & Armored Mantle
  const skirt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.4, 0.92, 12)), innerRobeMat);
  skirt.position.y = 0.46;
  skirt.castShadow = true;
  skirt.receiveShadow = true;
  npcBody.add(skirt);

  const tabard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.74, 0.44)), cloakMat);
  tabard.position.set(0, 0.56, 0.06);
  npcBody.add(tabard);

  const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.27, 0.22, 0.58, 12)), cloakMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  npcBody.add(torso);

  // Sculpted Gold Pauldrons & Sash
  const sash = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.24, 0.032, 8, 18)), goldMat);
  sash.rotation.x = Math.PI / 2;
  sash.position.y = 0.88;
  npcBody.add(sash);

  [-1, 1].forEach((side) => {
    const pauldron = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)),
      goldMat,
    );
    pauldron.position.set(side * 0.3, 1.36, 0);
    pauldron.rotation.z = -side * 0.32;
    pauldron.castShadow = true;
    npcBody.add(pauldron);

    const sleeve = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.11, 0.48, 8)), cloakMat);
    sleeve.position.set(side * 0.32, 1.08, side === 1 ? 0.12 : 0.04);
    sleeve.rotation.z = side * 0.16;
    sleeve.rotation.x = side === 1 ? -0.45 : -0.15;
    npcBody.add(sleeve);
  });

  // High Collar Cape
  const cape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 1.18, 0.07)), cloakMat);
  cape.position.set(0, 0.84, -0.22);
  cape.rotation.x = 0.08;
  cape.castShadow = true;
  npcBody.add(cape);

  // Head + Ornate Circlet Crown
  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.175, 16, 14)), skinMat);
  head.position.y = 1.59;
  head.castShadow = true;
  npcBody.add(head);

  const beard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.11, 0.22, 8)), trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.8 }),
  ));
  beard.rotation.x = Math.PI;
  beard.position.set(0, 1.44, 0.11);
  npcBody.add(beard);

  const crownBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.172, 0.022, 8, 20)), goldMat);
  crownBand.rotation.x = Math.PI / 2;
  crownBand.position.y = 1.68;
  npcBody.add(crownBand);

  const crownCrest = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.048, 0)), beaconMat);
  crownCrest.position.set(0, 1.74, 0.16);
  npcBody.add(crownCrest);

  // Glowing Class Master Staff in Right Hand
  const staffGroup = new THREE.Group();
  staffGroup.position.set(0.42, 0.96, 0.24);
  npcBody.add(staffGroup);

  const staffShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.032, 1.85, 8)), goldMat);
  staffShaft.castShadow = true;
  staffGroup.add(staffShaft);

  const staffRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.024, 8, 20)), goldMat);
  staffRing.position.y = 1.02;
  staffGroup.add(staffRing);

  const staffCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 0)), beaconMat);
  staffCrystal.position.y = 1.02;
  staffGroup.add(staffCrystal);

  // Floating Quest Indicator Beacon above head (gold when quest available, emerald when ready to turn in!)
  const questMarker = new THREE.Group();
  questMarker.position.y = 2.28;
  group.add(questMarker);

  const markerBar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.026, 0.26, 8)), beaconMat);
  markerBar.position.y = 0.08;
  questMarker.add(markerBar);

  const markerDot = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.046, 0)), beaconMat);
  markerDot.position.y = -0.11;
  questMarker.add(markerDot);

  // Ground Interaction Ring
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  const ringMesh = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.88, 1.06, 32)), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.03;
  group.add(ringMesh);

  // Warm Golden Aura Light
  const masterLight = new THREE.PointLight(0xfbbf24, 1.8, 6.5, 1.8);
  masterLight.position.set(0, 2.05, 0.35);
  group.add(masterLight);

  // Invisible generous raycast tap collider
  const hitMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.78, 0.78, 2.4, 10)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitMesh.position.y = 1.15;
  group.add(hitMesh);

  let currentYaw = 0.5;

  return {
    group,
    hitMesh,
    position: { ...pos },
    update(dt, elapsed, playerX, playerZ, nearPlayer, questStatus) {
      // Smoothly turn to face Jotana
      const targetYaw = Math.atan2(playerX - pos.x, playerZ - pos.z);
      let diff = targetYaw - currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      currentYaw += diff * (1 - Math.exp(-5.5 * dt));
      npcBody.rotation.y = currentYaw;

      // Subtle noble breathing & hovering crystal
      npcBody.position.y = Math.sin(elapsed * 2.0) * 0.018;
      staffCrystal.rotation.y = elapsed * 2.1;
      staffCrystal.rotation.x = Math.sin(elapsed * 1.6) * 0.3;

      // Floating Quest Marker color/animation based on quest status
      questMarker.visible = questStatus !== 'completed';
      questMarker.position.y = 2.28 + Math.sin(elapsed * 3.4) * 0.08;
      questMarker.rotation.y = elapsed * 1.8;

      if (questStatus === 'completed') {
        ringMat.color.setHex(0xb45309);
        masterLight.color.setHex(0xf59e0b);
        masterLight.intensity = 1.05;
      } else if (questStatus === 'ready') {
        beaconMat.color.setHex(0x4ade80);
        beaconMat.emissive.setHex(0x22c55e);
        beaconMat.emissiveIntensity = 2.2 + Math.sin(elapsed * 7) * 0.4;
        ringMat.color.setHex(0x4ade80);
        masterLight.color.setHex(0x4ade80);
        masterLight.intensity = 1.8;
      } else if (questStatus === 'in_progress') {
        beaconMat.color.setHex(0xd8b4fe);
        beaconMat.emissive.setHex(0xa855f7);
        beaconMat.emissiveIntensity = 1.4;
        ringMat.color.setHex(0xc084fc);
        masterLight.color.setHex(0xc084fc);
        masterLight.intensity = 1.8;
      } else {
        beaconMat.color.setHex(0xfde047);
        beaconMat.emissive.setHex(0xf59e0b);
        beaconMat.emissiveIntensity = 1.7 + Math.sin(elapsed * 4) * 0.25;
        ringMat.color.setHex(0xfbbf24);
        masterLight.color.setHex(0xfbbf24);
        masterLight.intensity = 1.8;
      }

      ringMat.opacity =
        questStatus === 'completed'
          ? nearPlayer
            ? 0.42 + Math.sin(elapsed * 3.4) * 0.08
            : 0.18
          : nearPlayer
            ? 0.72 + Math.sin(elapsed * 5.2) * 0.16
            : 0.34 + Math.sin(elapsed * 2.4) * 0.08;
      const rScale = nearPlayer ? 1.07 + Math.sin(elapsed * 5) * 0.04 : 1.0;
      ringMesh.scale.set(rScale, rScale, 1);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
