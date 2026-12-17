import * as THREE from 'three';
import { createContactShadowTexture, createWoodPlankTexture } from './textures';

export interface TreasureChestController {
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  setOpened: (opened: boolean, instant?: boolean) => void;
  update: (dt: number, elapsed: number, playerNear: boolean) => void;
  dispose: () => void;
}

export function createTreasureChest(
  position: { x: number; z: number },
  maxAnisotropy: number,
): TreasureChestController {
  const group = new THREE.Group();
  group.position.set(position.x, 0.08, position.z);
  group.rotation.y = -0.35;

  const disposables: Array<{ dispose: () => void }> = [];

  const woodTex = createWoodPlankTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  disposables.push(woodTex, shadowTex);

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2212,
    roughness: 0.8,
    metalness: 0.06,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xe6b450,
    roughness: 0.28,
    metalness: 0.88,
  });
  const lockMat = new THREE.MeshStandardMaterial({
    color: 0xffd770,
    roughness: 0.22,
    metalness: 0.92,
    emissive: 0x6b4500,
    emissiveIntensity: 0.35,
  });
  const interiorGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffebad,
    emissive: 0xffa826,
    emissiveIntensity: 1.25,
    roughness: 0.35,
  });
  disposables.push(woodMat, darkWoodMat, brassMat, lockMat, interiorGlowMat);

  // Contact shadow beneath chest
  const shadowGeo = new THREE.PlaneGeometry(1.7, 1.35);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.01;
  group.add(shadowMesh);
  disposables.push(shadowGeo, shadowMat);

  // Lower wooden box body (bottom-center pivot)
  const bodyW = 1.04;
  const bodyH = 0.46;
  const bodyD = 0.68;

  const bodyGeo = new THREE.BoxGeometry(bodyW, bodyH, bodyD);
  const bodyMesh = new THREE.Mesh(bodyGeo, woodMat);
  bodyMesh.position.y = bodyH / 2;
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);
  disposables.push(bodyGeo);

  // Dark velvet/wood interior recessed top face (visible when open)
  const innerBedGeo = new THREE.BoxGeometry(bodyW - 0.12, 0.04, bodyD - 0.12);
  const innerBed = new THREE.Mesh(innerBedGeo, darkWoodMat);
  innerBed.position.y = bodyH + 0.005;
  group.add(innerBed);
  disposables.push(innerBedGeo);

  // Corner brass vertical studs & base trim
  const strapGeo = new THREE.BoxGeometry(0.085, bodyH + 0.02, bodyD + 0.05);
  [-0.42, 0.42].forEach((sx) => {
    const strap = new THREE.Mesh(strapGeo, brassMat);
    strap.position.set(sx, bodyH / 2, 0);
    strap.castShadow = true;
    group.add(strap);
  });
  disposables.push(strapGeo);

  const basePlinthGeo = new THREE.BoxGeometry(bodyW + 0.06, 0.07, bodyD + 0.06);
  const basePlinth = new THREE.Mesh(basePlinthGeo, brassMat);
  basePlinth.position.y = 0.035;
  group.add(basePlinth);
  disposables.push(basePlinthGeo);

  const rimGeo = new THREE.BoxGeometry(bodyW + 0.05, 0.055, bodyD + 0.05);
  const rimMesh = new THREE.Mesh(rimGeo, brassMat);
  rimMesh.position.y = bodyH;
  group.add(rimMesh);
  disposables.push(rimGeo);

  // Glowing relic core inside chest (visible when lid opens)
  const coreGeo = new THREE.OctahedronGeometry(0.14, 0);
  const coreMesh = new THREE.Mesh(coreGeo, interiorGlowMat);
  coreMesh.position.set(0, bodyH + 0.14, 0);
  coreMesh.visible = false;
  group.add(coreMesh);
  disposables.push(coreGeo);

  // Hinged arched lid pivot at back edge (-Z)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, bodyH + 0.025, -bodyD / 2);
  group.add(lidPivot);

  // RotateZ(PI/2) ONLY aligns cylinder axis along X (width = bodyW) and arch upward (+Y)!
  const lidCylGeo = new THREE.CylinderGeometry(
    bodyD / 2,
    bodyD / 2,
    bodyW,
    20,
    1,
    false,
    0,
    Math.PI,
  );
  lidCylGeo.rotateZ(Math.PI / 2);
  const lidMesh = new THREE.Mesh(lidCylGeo, woodMat);
  lidMesh.position.set(0, 0, bodyD / 2);
  lidMesh.castShadow = true;
  lidPivot.add(lidMesh);
  disposables.push(lidCylGeo);

  // Matching brass arch bands over lid
  const lidBandGeo = new THREE.CylinderGeometry(
    bodyD / 2 + 0.024,
    bodyD / 2 + 0.024,
    0.085,
    20,
    1,
    false,
    0,
    Math.PI,
  );
  lidBandGeo.rotateZ(Math.PI / 2);
  [-0.42, 0.42].forEach((bx) => {
    const band = new THREE.Mesh(lidBandGeo, brassMat);
    band.position.set(bx, 0, bodyD / 2);
    lidPivot.add(band);
  });
  disposables.push(lidBandGeo);

  // Front golden lock plate & keyhole
  const lockGeo = new THREE.BoxGeometry(0.18, 0.2, 0.06);
  const lockMesh = new THREE.Mesh(lockGeo, lockMat);
  lockMesh.position.set(0, bodyH - 0.03, bodyD / 2 + 0.03);
  group.add(lockMesh);
  disposables.push(lockGeo);

  // Ground beacon ring when near or unopened
  const ringGeo = new THREE.RingGeometry(0.86, 0.98, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffcf5c,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beaconRing = new THREE.Mesh(ringGeo, ringMat);
  beaconRing.position.y = 0.02;
  group.add(beaconRing);
  disposables.push(ringGeo, ringMat);

  // Subtle point light accent on chest
  const chestLight = new THREE.PointLight(0xffbe4d, 0.9, 4.2, 2);
  chestLight.position.set(0, 0.95, 0.2);
  group.add(chestLight);

  // Invisible hit proxy for raycasting click/tap
  const hitGeo = new THREE.BoxGeometry(1.35, 1.15, 1.05);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 0.52;
  hitMesh.userData.isChest = true;
  group.add(hitMesh);
  disposables.push(hitGeo, hitMat);

  let isOpened = false;
  let lidAngle = 0;

  return {
    group,
    hitMesh,
    setOpened(opened: boolean, instant = false) {
      isOpened = opened;
      if (instant) {
        lidAngle = opened ? -Math.PI * 0.56 : 0;
        lidPivot.rotation.x = lidAngle;
      }
      beaconRing.visible = !opened;
      coreMesh.visible = opened;
      chestLight.intensity = opened ? 0.55 : 0.95;
    },
    update(dt: number, elapsed: number, playerNear: boolean) {
      const targetAngle = isOpened ? -Math.PI * 0.56 : 0;
      lidAngle += (targetAngle - lidAngle) * (1 - Math.exp(-9 * dt));
      lidPivot.rotation.x = lidAngle;

      if (!isOpened) {
        const pulse = 1 + Math.sin(elapsed * 3.4) * (playerNear ? 0.09 : 0.045);
        beaconRing.scale.setScalar(pulse);
        ringMat.opacity = playerNear ? 0.9 : 0.48 + Math.sin(elapsed * 3.4) * 0.14;
        chestLight.intensity = playerNear ? 1.6 : 0.85 + Math.sin(elapsed * 3) * 0.2;
      } else {
        coreMesh.rotation.y = elapsed * 1.4;
        coreMesh.position.y = bodyH + 0.14 + Math.sin(elapsed * 2.8) * 0.035;
      }
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
