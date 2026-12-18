import * as THREE from 'three';
import { getReencarnacionTier } from '../data/items';
import { EquippedGear } from '../types/game';
import { CharacterController, createJotanaCharacter } from './character';
import { WorldPhysicsData } from './physics';
import { createDimensionalPortal, DimensionalPortalController } from './portalAndTrialRealm';

export type StudioSubZone = 'stand_zone' | 'solo_zone';

export interface PhotoStudioArenaController {
  group: THREE.Group;
  physics: WorldPhysicsData;
  soloPhysics: WorldPhysicsData;
  returnPortal: DimensionalPortalController;
  returnPortalPosition: { x: number; y: number; z: number };
  soloZonePortal: DimensionalPortalController;
  soloZonePortalPosition: { x: number; y: number; z: number };
  armorStandPosition: { x: number; z: number };
  armorStandHitMesh: THREE.Mesh;
  getSubZone: () => StudioSubZone;
  setSubZone: (subZone: StudioSubZone) => void;
  getActivePhysics: () => WorldPhysicsData;
  getStandHoverOffset: () => number;
  applyStandGear: (gear: EquippedGear) => void;
  setStandRotation: (yaw: number, autoSpin: boolean) => void;
  update: (
    dt: number,
    elapsed: number,
    nearReturnPortal: boolean,
    nearSoloZonePortal: boolean,
  ) => void;
  dispose: () => void;
}

/**
 * Pure-white seamless cyclorama photography & video studio arena with 2 dedicated zones:
 *  1) 'stand_zone': Central translucent Minecraft-style Armor Stand (0, 0, 0) for full-detail
 *     armor/weapons/wings showcase, plus Return Portal and Portal to Zona Solo Elid behind spawn.
 *  2) 'solo_zone': 100% spotless pure-white 360° infinite cyclorama exclusively for Elid
 *     (no armor stand, no portals, no colliders) with crisp ground contact shadows.
 */
export function createPhotoStudioArena(maxAnisotropy: number): PhotoStudioArenaController {
  const group = new THREE.Group();
  const standZoneGroup = new THREE.Group();
  group.add(standZoneGroup);

  const disposables: Array<{ dispose: () => void }> = [];

  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Seamless pure-white cyclorama ground plane (matches #ffffff background with zero horizon seam)
  const floorGeo = track(new THREE.CircleGeometry(64, 48));
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      fog: false,
      toneMapped: false,
    }),
  );
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0;
  group.add(floorMesh);

  // Subtle shadow-catcher overlay so Elid & the Armor Stand stay naturally grounded on pure white
  const shadowGeo = track(new THREE.CircleGeometry(24, 40));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = track(
    new THREE.ShadowMaterial({
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.004;
  shadowMesh.receiveShadow = true;
  group.add(shadowMesh);

  // Central Translucent Minecraft-Style Armor Stand at (0, 0, 0) inside stand_zone
  const armorStandPos = { x: 0, z: 0 };
  const standController: CharacterController = createJotanaCharacter(maxAnisotropy, {
    armorStandMode: true,
  });
  standZoneGroup.add(standController.root);
  standZoneGroup.add(standController.groundEffectsRoot);
  standZoneGroup.add(standController.projectilesRoot);

  // Invisible click/tap raycast hitbox around the center Armor Stand (no floating text blocking photos!)
  const standHitGeo = track(new THREE.CylinderGeometry(0.68, 0.72, 2.25, 12));
  const standHitMat = track(
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
  );
  const armorStandHitMesh = new THREE.Mesh(standHitGeo, standHitMat);
  armorStandHitMesh.position.set(armorStandPos.x, 1.12, armorStandPos.z);
  standZoneGroup.add(armorStandHitMesh);

  let standHasWings = false;
  let standYaw = 0;
  let standAutoSpin = false;
  let currentSubZone: StudioSubZone = 'stand_zone';

  // Return Portal positioned behind-left (+Z, -X) so front/center studio shots stay spotless white
  const returnPortalPos = { x: -4.2, y: 0, z: 14.2 };
  const returnPortal = createDimensionalPortal(returnPortalPos, 'return', {
    title: 'PORTAL DE REGRESO',
    subtitle: 'Volver al Cementerio',
    accentCss: '#34d399',
  });
  returnPortal.group.rotation.y = Math.PI;
  returnPortal.setActive(true);
  standZoneGroup.add(returnPortal.group);

  // Solo Zone Portal positioned behind-right (+Z, +X) to warp into the 100% empty solo character zone
  const soloZonePortalPos = { x: 4.2, y: 0, z: 14.2 };
  const soloZonePortal = createDimensionalPortal(soloZonePortalPos, 'studio', {
    title: 'ZONA SOLO ELID',
    subtitle: 'Solo Personaje · Blanco 360°',
    accentCss: '#38bdf8',
  });
  soloZonePortal.group.rotation.y = Math.PI;
  soloZonePortal.setActive(true);
  standZoneGroup.add(soloZonePortal.group);

  const physics: WorldPhysicsData = {
    arenaRadius: 20,
    circles: [
      {
        id: 'photo_armor_stand_collider',
        x: armorStandPos.x,
        z: armorStandPos.z,
        radius: 0.54,
        height: 2.1,
      },
    ],
    boxes: [],
    npcPosition: { x: 0, z: 99 },
    merchantPosition: { x: 0, z: 99 },
    classMasterPosition: { x: 0, z: 99 },
    portalPosition: returnPortalPos,
  };

  const soloPhysics: WorldPhysicsData = {
    arenaRadius: 21,
    circles: [],
    boxes: [],
    npcPosition: { x: 0, z: 99 },
    merchantPosition: { x: 0, z: 99 },
    classMasterPosition: { x: 0, z: 99 },
    portalPosition: { x: 0, y: 0, z: 99 },
  };

  return {
    group,
    physics,
    soloPhysics,
    returnPortal,
    returnPortalPosition: returnPortalPos,
    soloZonePortal,
    soloZonePortalPosition: soloZonePortalPos,
    armorStandPosition: armorStandPos,
    armorStandHitMesh,
    getSubZone() {
      return currentSubZone;
    },
    setSubZone(subZone: StudioSubZone) {
      currentSubZone = subZone;
      const isStandZone = subZone === 'stand_zone';
      standZoneGroup.visible = isStandZone;
      returnPortal.setActive(isStandZone);
      soloZonePortal.setActive(isStandZone);
    },
    getActivePhysics() {
      return currentSubZone === 'stand_zone' ? physics : soloPhysics;
    },
    getStandHoverOffset() {
      return standHasWings ? 0.28 : 0;
    },
    applyStandGear(gear: EquippedGear) {
      standHasWings = getReencarnacionTier(gear.alas) > 0;
      standController.applyEquipment(gear);
    },
    setStandRotation(yaw: number, autoSpin: boolean) {
      standYaw = yaw;
      standAutoSpin = autoSpin;
    },
    update(
      dt: number,
      elapsed: number,
      nearReturnPortal: boolean,
      nearSoloZonePortal: boolean,
    ) {
      if (currentSubZone !== 'stand_zone') return;
      if (standAutoSpin) {
        standYaw += dt * 0.55;
      }
      standController.update(dt, elapsed, {
        x: armorStandPos.x,
        y: 0,
        z: armorStandPos.z,
        groundY: 0,
        hoverOffset: standHasWings ? 0.28 : 0,
        facingAngle: standYaw,
        moveSpeedNormalized: 0,
        isGrounded: true,
        isLevitating: standHasWings,
        haloCrimson: false,
        studioLightBg: true,
        inCombatDanger: true,
      });
      returnPortal.update(dt, elapsed, nearReturnPortal);
      soloZonePortal.update(dt, elapsed, nearSoloZonePortal);
    },
    dispose() {
      standController.dispose();
      returnPortal.dispose();
      soloZonePortal.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
