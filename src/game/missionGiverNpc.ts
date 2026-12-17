import * as THREE from 'three';
import { RescueMissionStatus } from '../types/game';
import { createArmorPlateTexture, createSparkleParticleTexture } from './textures';

export interface MissionGiverNpcController {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  position: { x: number; z: number };
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    nearPlayer: boolean,
    missionStatus: RescueMissionStatus,
  ) => void;
  dispose: () => void;
}

export function createMissionGiverNpc(
  pos: { x: number; z: number },
  maxAnisotropy: number,
): MissionGiverNpcController {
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

  const steelTex = createArmorPlateTexture(maxAnisotropy, false);
  const darkTex = createArmorPlateTexture(maxAnisotropy, true);
  const sparkleTex = createSparkleParticleTexture();
  disposables.push(steelTex, darkTex, sparkleTex);

  const cobaltCloakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      roughness: 0.78,
      metalness: 0.14,
    }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: steelTex,
      color: 0xb8c4d4,
      roughness: 0.34,
      metalness: 0.78,
    }),
  );
  const darkIronMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkTex,
      color: 0x2a3140,
      roughness: 0.48,
      metalness: 0.65,
    }),
  );
  const goldTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0c75e,
      roughness: 0.28,
      metalness: 0.85,
      emissive: 0x452d08,
      emissiveIntensity: 0.35,
    }),
  );
  const parchmentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf5e8c8,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6bf9f,
      roughness: 0.72,
      metalness: 0.02,
    }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4a5568,
      roughness: 0.8,
      metalness: 0.08,
    }),
  );
  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.5,
      roughness: 0.15,
      metalness: 0.2,
      toneMapped: false,
    }),
  );

  const npcBody = new THREE.Group();
  group.add(npcBody);

  // Armored Greaves & Cobalt Commander Coat
  [-0.12, 0.12].forEach((lx) => {
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.085, 0.078, 0.74, 10)), darkIronMat);
    leg.position.set(lx, 0.37, 0);
    leg.castShadow = true;
    npcBody.add(leg);
  });

  const coatSkirt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.24, 0.36, 0.72, 12, 1, true)),
    cobaltCloakMat,
  );
  coatSkirt.position.y = 0.54;
  coatSkirt.castShadow = true;
  npcBody.add(coatSkirt);

  const torso = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.25, 0.21, 0.58, 12)), steelMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  npcBody.add(torso);

  const tabard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.66, 0.42)), cobaltCloakMat);
  tabard.position.set(0, 0.96, 0.04);
  npcBody.add(tabard);

  const chestCrest = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.06, 0)), goldTrimMat);
  chestCrest.scale.set(0.8, 1.1, 0.35);
  chestCrest.position.set(0, 1.16, 0.24);
  npcBody.add(chestCrest);

  // Commander Pauldrons & Arms
  [-1, 1].forEach((side) => {
    const pauldron = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)),
      steelMat,
    );
    pauldron.position.set(side * 0.28, 1.32, 0);
    pauldron.rotation.z = -side * 0.3;
    pauldron.castShadow = true;
    npcBody.add(pauldron);

    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.145, 0.015, 6, 14)), goldTrimMat);
    rim.position.set(side * 0.28, 1.29, 0);
    rim.rotation.x = Math.PI / 2;
    npcBody.add(rim);

    const arm = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.074, 0.46, 8)), darkIronMat);
    arm.position.set(side * 0.3, 1.05, side === 1 ? 0.12 : 0.04);
    arm.rotation.z = side * 0.14;
    arm.rotation.x = side === 1 ? -0.45 : -0.1;
    arm.castShadow = true;
    npcBody.add(arm);
  });

  // Back Cape
  const cape = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 1.06, 0.05)), cobaltCloakMat);
  cape.position.set(0, 0.84, -0.22);
  cape.rotation.x = 0.08;
  cape.castShadow = true;
  npcBody.add(cape);

  // Head & Veteran Commander Hair + Beard
  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.165, 14, 12)), skinMat);
  head.position.set(0, 1.54, 0);
  head.castShadow = true;
  npcBody.add(head);

  const hairCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.175, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
    hairMat,
  );
  hairCap.position.set(0, 1.57, -0.02);
  npcBody.add(hairCap);

  const beard = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.085, 0.14, 8)), hairMat);
  beard.position.set(0, 1.4, 0.12);
  beard.rotation.x = Math.PI;
  npcBody.add(beard);

  const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x0f172a }));
  [-0.055, 0.055].forEach((ex) => {
    const eye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.017, 6, 6)), eyeMat);
    eye.position.set(ex, 1.55, 0.145);
    npcBody.add(eye);
  });

  // Right Hand Rolled Mission Scroll
  const scrollGroup = new THREE.Group();
  scrollGroup.position.set(0.32, 0.96, 0.28);
  scrollGroup.rotation.set(0.35, 0.2, 0.5);
  npcBody.add(scrollGroup);

  const scrollBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.28, 10)), parchmentMat);
  scrollGroup.add(scrollBody);
  const sealBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 10)), goldTrimMat);
  scrollGroup.add(sealBand);

  // Floating Mission Marker ('!' when available, pulsing diamond when active/completed)
  const markerGroup = new THREE.Group();
  markerGroup.position.set(0, 2.28, 0);
  group.add(markerGroup);

  const exclamBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.28, 0.085)), beaconMat);
  exclamBar.position.y = 0.12;
  markerGroup.add(exclamBar);

  const exclamDot = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.06, 0)), beaconMat);
  exclamDot.position.y = -0.11;
  markerGroup.add(exclamDot);

  const markerAura = new THREE.Sprite(
    trackMat(
      new THREE.SpriteMaterial({
        map: sparkleTex,
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    ),
  );
  markerAura.scale.set(0.72, 0.72, 1);
  markerGroup.add(markerAura);

  // Ground Interaction Ring
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const ring = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.88, 1.04, 32)), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  group.add(ring);

  const lanternLight = new THREE.PointLight(0x38bdf8, 1.35, 6.2, 2);
  lanternLight.position.set(0, 2.15, 0.3);
  group.add(lanternLight);

  // Invisible tap hit target
  const hitMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 2.35, 10)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false })),
  );
  hitMesh.position.y = 1.15;
  group.add(hitMesh);

  let facingYaw = 0;

  return {
    group,
    hitMesh,
    position: { ...pos },
    update(dt, elapsed, playerX, playerZ, nearPlayer, missionStatus) {
      const dx = playerX - pos.x;
      const dz = playerZ - pos.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = dist < 10 ? Math.atan2(dx, dz) : 0;
      let diff = targetYaw - facingYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      facingYaw += diff * Math.min(1, dt * 5.2);
      npcBody.rotation.y = facingYaw;

      const bob = Math.sin(elapsed * 2.2) * 0.025;
      scrollGroup.position.y = 0.96 + bob;

      markerGroup.position.y = 2.26 + Math.sin(elapsed * 3.8) * 0.08;
      markerGroup.rotation.y = elapsed * 1.8;

      if (missionStatus === 'available') {
        beaconMat.color.setHex(0xfbbf24);
        beaconMat.emissive.setHex(0xf59e0b);
        ringMat.color.setHex(0xfbbf24);
        lanternLight.color.setHex(0xfbbf24);
        (markerAura.material as THREE.SpriteMaterial).color.setHex(0xfde68a);
        exclamBar.visible = true;
      } else if (missionStatus === 'accepted') {
        beaconMat.color.setHex(0x38bdf8);
        beaconMat.emissive.setHex(0x0284c7);
        ringMat.color.setHex(0x38bdf8);
        lanternLight.color.setHex(0x38bdf8);
        (markerAura.material as THREE.SpriteMaterial).color.setHex(0x7dd3fc);
        exclamBar.visible = false;
      } else {
        beaconMat.color.setHex(0x34d399);
        beaconMat.emissive.setHex(0x059669);
        ringMat.color.setHex(0x34d399);
        lanternLight.color.setHex(0x34d399);
        (markerAura.material as THREE.SpriteMaterial).color.setHex(0x6ee7b7);
        exclamBar.visible = false;
      }

      ringMat.opacity = nearPlayer
        ? 0.85 + Math.sin(elapsed * 6.0) * 0.14
        : 0.36 + Math.sin(elapsed * 2.8) * 0.1;
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
