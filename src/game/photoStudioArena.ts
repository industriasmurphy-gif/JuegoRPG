import * as THREE from 'three';
import { getReencarnacionTier } from '../data/items';
import { EquippedGear } from '../types/game';
import { CharacterController, createJotanaCharacter } from './character';
import { WorldPhysicsData } from './physics';
import { createDimensionalPortal, DimensionalPortalController } from './portalAndTrialRealm';

export interface PhotoStudioArenaController {
  group: THREE.Group;
  physics: WorldPhysicsData;
  returnPortal: DimensionalPortalController;
  returnPortalPosition: { x: number; y: number; z: number };
  armorStandPosition: { x: number; z: number };
  armorStandHitMesh: THREE.Mesh;
  getStandHoverOffset: () => number;
  applyStandGear: (gear: EquippedGear) => void;
  setStandRotation: (yaw: number, autoSpin: boolean) => void;
  update: (dt: number, elapsed: number, nearReturnPortal: boolean) => void;
  dispose: () => void;
}

/**
 * Pure-white seamless cyclorama photography & video studio arena.
 * Features a translucent Minecraft-style Armor Stand right at center (0, 0, 0)
 * that displays any armor, weapons, and articulated Reencarnación wings in full detail,
 * plus a clearly labeled Return Portal behind spawn.
 */
export function createPhotoStudioArena(maxAnisotropy: number): PhotoStudioArenaController {
  const group = new THREE.Group();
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

  // Central Translucent Minecraft-Style Armor Stand at (0, 0, 0)
  const armorStandPos = { x: 0, z: 0 };
  const standController: CharacterController = createJotanaCharacter(maxAnisotropy, {
    armorStandMode: true,
  });
  group.add(standController.root);
  group.add(standController.groundEffectsRoot);
  group.add(standController.projectilesRoot);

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
  group.add(armorStandHitMesh);

  let standHasWings = false;
  let standYaw = 0;
  let standAutoSpin = false;

  // Return Portal positioned behind spawn (+Z) so front/center studio shots stay 100% spotless white
  const returnPortalPos = { x: 0, y: 0, z: 14.5 };
  const returnPortal = createDimensionalPortal(returnPortalPos, 'return', {
    title: 'PORTAL DE REGRESO',
    subtitle: 'Volver al Cementerio',
    accentCss: '#34d399',
  });
  returnPortal.group.rotation.y = Math.PI;
  returnPortal.setActive(true);
  group.add(returnPortal.group);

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

  return {
    group,
    physics,
    returnPortal,
    returnPortalPosition: returnPortalPos,
    armorStandPosition: armorStandPos,
    armorStandHitMesh,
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
    update(dt: number, elapsed: number, nearReturnPortal: boolean) {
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
    },
    dispose() {
      standController.dispose();
      returnPortal.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
