import * as THREE from 'three';
import { applyDefMitigation, getMonsterStatsForLevel } from '../data/leveling';
import { AttackType } from '../types/game';
import {
  createArmorPlateTexture,
  createContactShadowTexture,
  createSparkleParticleTexture,
} from './textures';

export interface TrainingNpcController {
  group: THREE.Group;
  position: { x: number; z: number };
  setLevel: (level: number) => void;
  getLevel: () => number;
  applyHit: (
    damage: number,
    attackerX: number,
    attackerZ: number,
    attackType: AttackType,
    isCrit: boolean,
  ) => { hp: number; maxHp: number; defeated: boolean; level: number };
  update: (dt: number, elapsed: number, playerX: number, playerZ: number) => void;
  getStatus: () => {
    name: string;
    hp: number;
    maxHp: number;
    isRespawning: boolean;
    level: number;
  };
  dispose: () => void;
}

const NPC_NAME = 'Guardián de Práctica';

export function createTrainingNpc(
  pos: { x: number; z: number },
  maxAnisotropy: number,
  customName?: string,
): TrainingNpcController {
  const displayName = customName ?? NPC_NAME;
  const group = new THREE.Group();
  group.position.set(pos.x, 0, pos.z);
  const disposables: Array<{ dispose: () => void }> = [];

  const armorTex = createArmorPlateTexture(maxAnisotropy, true);
  const silverTex = createArmorPlateTexture(maxAnisotropy, false);
  const shadowTex = createContactShadowTexture();
  const sparkTex = createSparkleParticleTexture();
  disposables.push(armorTex, silverTex, shadowTex, sparkTex);

  const darkArmorMat = new THREE.MeshStandardMaterial({
    map: armorTex,
    roughness: 0.36,
    metalness: 0.78,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  const silverTrimMat = new THREE.MeshStandardMaterial({
    map: silverTex,
    roughness: 0.28,
    metalness: 0.85,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  const tabardMat = new THREE.MeshStandardMaterial({
    color: 0x5c1830,
    roughness: 0.82,
    metalness: 0.08,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  const visorMat = new THREE.MeshBasicMaterial({
    color: 0x5ff5d8,
    toneMapped: false,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a22,
    roughness: 0.82,
    metalness: 0.1,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });

  const flashableMaterials = [darkArmorMat, silverTrimMat, tabardMat, woodMat];
  disposables.push(darkArmorMat, silverTrimMat, tabardMat, visorMat, woodMat);

  // Contact shadow
  const shadowGeo = new THREE.PlaneGeometry(1.5, 1.5);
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

  // Ground combat target ring
  const ringGeo = new THREE.RingGeometry(0.76, 0.88, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff6b8b,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const targetRing = new THREE.Mesh(ringGeo, ringMat);
  targetRing.position.y = 0.07;
  group.add(targetRing);
  disposables.push(ringGeo, ringMat);

  // Pivot for recoil stagger & facing
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.05;
  group.add(bodyPivot);

  const upperRig = new THREE.Group();
  bodyPivot.add(upperRig);

  // Legs & Heavy Armored Greaves
  [-0.14, 0.14].forEach((lx) => {
    const legGeo = new THREE.CylinderGeometry(0.088, 0.076, 0.82, 12);
    const leg = new THREE.Mesh(legGeo, darkArmorMat);
    leg.position.set(lx, 0.42, 0);
    leg.castShadow = true;
    leg.receiveShadow = true;
    upperRig.add(leg);
    disposables.push(legGeo);

    const kneeGeo = new THREE.SphereGeometry(0.085, 10, 8);
    const knee = new THREE.Mesh(kneeGeo, silverTrimMat);
    knee.position.set(lx, 0.48, 0.04);
    upperRig.add(knee);
    disposables.push(kneeGeo);

    const bootGeo = new THREE.BoxGeometry(0.16, 0.12, 0.28);
    const boot = new THREE.Mesh(bootGeo, darkArmorMat);
    boot.position.set(lx, 0.06, 0.05);
    boot.castShadow = true;
    upperRig.add(boot);
    disposables.push(bootGeo);
  });

  // Armored Torso & Gothic Tabard
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.86;
  upperRig.add(torsoGroup);

  const cuirassGeo = new THREE.CylinderGeometry(0.29, 0.22, 0.64, 14);
  cuirassGeo.scale(1.06, 1, 0.78);
  const cuirass = new THREE.Mesh(cuirassGeo, darkArmorMat);
  cuirass.position.y = 0.32;
  cuirass.castShadow = true;
  cuirass.receiveShadow = true;
  torsoGroup.add(cuirass);
  disposables.push(cuirassGeo);

  const chestPlateGeo = new THREE.BoxGeometry(0.36, 0.32, 0.12);
  const chestPlate = new THREE.Mesh(chestPlateGeo, silverTrimMat);
  chestPlate.position.set(0, 0.38, 0.17);
  chestPlate.castShadow = true;
  torsoGroup.add(chestPlate);
  disposables.push(chestPlateGeo);

  const tabardGeo = new THREE.BoxGeometry(0.28, 0.56, 0.04);
  const frontTabard = new THREE.Mesh(tabardGeo, tabardMat);
  frontTabard.position.set(0, -0.1, 0.2);
  frontTabard.rotation.x = -0.06;
  torsoGroup.add(frontTabard);
  disposables.push(tabardGeo);

  // Heavy Pauldrons & Guard Arms
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.34, 0.54, 0);
  torsoGroup.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.34, 0.54, 0);
  torsoGroup.add(rightArmPivot);

  const buildSentinelArm = (pivot: THREE.Group, side: -1 | 1) => {
    const pauldronGeo = new THREE.SphereGeometry(0.15, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6);
    const pauldron = new THREE.Mesh(pauldronGeo, silverTrimMat);
    pauldron.rotation.z = side * -0.35;
    pauldron.castShadow = true;
    pivot.add(pauldron);
    disposables.push(pauldronGeo);

    const armGeo = new THREE.CylinderGeometry(0.072, 0.06, 0.56, 10);
    const arm = new THREE.Mesh(armGeo, darkArmorMat);
    arm.position.y = -0.28;
    arm.castShadow = true;
    pivot.add(arm);
    disposables.push(armGeo);
  };
  buildSentinelArm(leftArmPivot, -1);
  buildSentinelArm(rightArmPivot, 1);

  // Heavy Tower Shield on Left Arm (training guard target!)
  const shieldGeo = new THREE.BoxGeometry(0.1, 0.86, 0.48);
  const shieldMesh = new THREE.Mesh(shieldGeo, darkArmorMat);
  shieldMesh.position.set(-0.1, -0.32, 0.18);
  shieldMesh.rotation.y = 0.55;
  shieldMesh.castShadow = true;
  leftArmPivot.add(shieldMesh);
  disposables.push(shieldGeo);

  const shieldRimGeo = new THREE.BoxGeometry(0.115, 0.72, 0.08);
  const shieldRim = new THREE.Mesh(shieldRimGeo, silverTrimMat);
  shieldRim.position.set(-0.11, -0.32, 0.18);
  shieldRim.rotation.y = 0.55;
  leftArmPivot.add(shieldRim);
  disposables.push(shieldRimGeo);

  // Guard Halberd / Training Mace on Right Arm
  const shaftGeo = new THREE.CylinderGeometry(0.025, 0.028, 1.45, 8);
  const shaft = new THREE.Mesh(shaftGeo, woodMat);
  shaft.position.set(0.06, -0.18, 0.24);
  shaft.rotation.x = 0.32;
  shaft.castShadow = true;
  rightArmPivot.add(shaft);
  disposables.push(shaftGeo);

  const maceHeadGeo = new THREE.OctahedronGeometry(0.11, 0);
  const maceHead = new THREE.Mesh(maceHeadGeo, silverTrimMat);
  maceHead.position.set(0.06, 0.48, 0.46);
  maceHead.castShadow = true;
  rightArmPivot.add(maceHead);
  disposables.push(maceHeadGeo);

  // Horned Gothic Sentinel Helmet with Glowing Spectral Visor
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.78, 0);
  torsoGroup.add(headPivot);

  const helmGeo = new THREE.CylinderGeometry(0.155, 0.17, 0.34, 14);
  const helm = new THREE.Mesh(helmGeo, darkArmorMat);
  helm.castShadow = true;
  headPivot.add(helm);
  disposables.push(helmGeo);

  const helmTopGeo = new THREE.SphereGeometry(0.156, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const helmTop = new THREE.Mesh(helmTopGeo, silverTrimMat);
  helmTop.position.y = 0.16;
  headPivot.add(helmTop);
  disposables.push(helmTopGeo);

  const visorGeo = new THREE.BoxGeometry(0.2, 0.045, 0.06);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.02, 0.148);
  headPivot.add(visor);
  disposables.push(visorGeo);

  [-1, 1].forEach((side) => {
    const hornGeo = new THREE.ConeGeometry(0.04, 0.24, 8);
    const horn = new THREE.Mesh(hornGeo, silverTrimMat);
    horn.position.set(side * 0.17, 0.18, 0);
    horn.rotation.z = side * -0.58;
    horn.castShadow = true;
    headPivot.add(horn);
    disposables.push(hornGeo);
  });

  // =========================================================================
  // IMPACT VFX: SPARK BURST + SHOCKWAVE RING
  // =========================================================================
  const shockGeo = new THREE.RingGeometry(0.18, 0.36, 24);
  const shockMat = new THREE.MeshBasicMaterial({
    color: 0xffe484,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const shockRing = new THREE.Mesh(shockGeo, shockMat);
  shockRing.position.set(0, 1.15, 0);
  shockRing.visible = false;
  group.add(shockRing);
  disposables.push(shockGeo, shockMat);

  const sparkCount = 24;
  const sparkPositions = new Float32Array(sparkCount * 3);
  const sparkVel: Array<[number, number, number]> = [];
  for (let i = 0; i < sparkCount; i++) {
    sparkVel.push([0, 0, 0]);
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: sparkTex,
    size: 0.24,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xffd166,
    toneMapped: false,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.visible = false;
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);
  disposables.push(sparkGeo, sparkMat);

  // =========================================================================
  // OVERHEAD 3D HP BAR & NAMEPLATE SPRITE
  // =========================================================================
  const barCanvas = document.createElement('canvas');
  barCanvas.width = 256;
  barCanvas.height = 64;
  const barCtx = barCanvas.getContext('2d')!;
  const barTex = new THREE.CanvasTexture(barCanvas);
  barTex.colorSpace = THREE.SRGBColorSpace;
  disposables.push(barTex);

  // Runtime character-level parity stats (always mirrors player level!)
  let npcLevel = 1;
  const initStats = getMonsterStatsForLevel(npcLevel, 'training');
  let maxHp = initStats.hp;
  let npcDef = initStats.def;
  let hp = maxHp;
  let respawnTimer = 0;

  const drawNameplate = (hpVal: number, respawning: boolean) => {
    barCtx.clearRect(0, 0, 256, 64);

    // Subtle dark backing plate
    barCtx.fillStyle = 'rgba(12, 16, 28, 0.84)';
    barCtx.beginPath();
    barCtx.roundRect(12, 6, 232, 50, 10);
    barCtx.fill();
    barCtx.strokeStyle = respawning ? 'rgba(95, 245, 216, 0.7)' : 'rgba(248, 113, 113, 0.65)';
    barCtx.lineWidth = 2;
    barCtx.stroke();

    // Name text with level
    barCtx.fillStyle = '#fef3c7';
    barCtx.font = 'bold 14px sans-serif';
    barCtx.textAlign = 'center';
    barCtx.fillText(
      respawning ? `Regenerando ${displayName}...` : `${displayName} (Nv.${npcLevel})`,
      128,
      26,
    );

    // HP bar background
    barCtx.fillStyle = '#1e293b';
    barCtx.fillRect(28, 35, 200, 12);

    // HP fill
    const ratio = Math.max(0, Math.min(1, hpVal / Math.max(1, maxHp)));
    const fillGrad = barCtx.createLinearGradient(28, 0, 228, 0);
    fillGrad.addColorStop(0, '#dc2626');
    fillGrad.addColorStop(1, '#fb7185');
    barCtx.fillStyle = fillGrad;
    barCtx.fillRect(28, 35, 200 * ratio, 12);

    barCtx.strokeStyle = 'rgba(255,255,255,0.28)';
    barCtx.lineWidth = 1;
    barCtx.strokeRect(28, 35, 200, 12);

    barTex.needsUpdate = true;
  };

  drawNameplate(maxHp, false);

  const barSpriteMat = new THREE.SpriteMaterial({
    map: barTex,
    transparent: true,
    depthWrite: false,
  });
  const barSprite = new THREE.Sprite(barSpriteMat);
  barSprite.position.set(0, 2.38, 0);
  barSprite.scale.set(1.85, 0.46, 1);
  group.add(barSprite);
  disposables.push(barSpriteMat);

  let hitFlashTimer = 0;
  let shockTimer = 0;
  let sparkTimer = 0;

  let recoilX = 0;
  let recoilZ = 0;
  let recoilVx = 0;
  let recoilVz = 0;
  let tiltBack = 0;
  let tiltBackV = 0;
  let staggerSpin = 0;
  let facingYaw = 0.45;

  const flashColor = new THREE.Color(0xff5252);
  const critFlashColor = new THREE.Color(0xffe066);

  return {
    group,
    position: { x: pos.x, z: pos.z },
    setLevel(nextLevel: number) {
      const clamped = Math.max(1, Math.min(50, Math.floor(nextLevel)));
      if (clamped === npcLevel) return;
      const ratio = maxHp > 0 ? hp / maxHp : 1;
      npcLevel = clamped;
      const nextStats = getMonsterStatsForLevel(npcLevel, 'training');
      maxHp = nextStats.hp;
      npcDef = nextStats.def;
      if (respawnTimer <= 0) {
        hp = Math.max(1, Math.round(maxHp * ratio));
      }
      drawNameplate(hp, respawnTimer > 0);
    },
    getLevel() {
      return npcLevel;
    },
    applyHit(damage, attackerX, attackerZ, attackType, isCrit) {
      if (respawnTimer > 0) {
        return { hp: 0, maxHp, defeated: false, level: npcLevel };
      }

      const dealt = applyDefMitigation(damage, npcDef);
      hp = Math.max(0, hp - dealt);
      const defeated = hp <= 0;
      if (defeated) {
        respawnTimer = 2.2;
      }

      drawNameplate(hp, defeated);

      // Pushback impulse away from attacker
      const dx = pos.x - attackerX;
      const dz = pos.z - attackerZ;
      const len = Math.hypot(dx, dz) || 1;
      const nx = dx / len;
      const nz = dz / len;
      const knockStrength = attackType === 'kick' ? 3.8 : 2.6;

      recoilVx += nx * knockStrength;
      recoilVz += nz * knockStrength;
      tiltBackV += attackType === 'kick' ? -7.5 : -5.2;
      staggerSpin = (Math.random() > 0.5 ? 1 : -1) * (attackType === 'kick' ? 0.42 : 0.28);

      hitFlashTimer = isCrit ? 0.22 : 0.16;
      const activeFlash = isCrit ? critFlashColor : flashColor;
      flashableMaterials.forEach((m) => {
        m.emissive.copy(activeFlash);
      });

      // Spawn shockwave & impact spark burst at hit height
      shockTimer = 0.28;
      shockRing.visible = true;
      shockRing.position.set(-nx * 0.32, attackType === 'kick' ? 1.08 : 1.24, -nz * 0.32);
      shockRing.lookAt(attackerX, attackType === 'kick' ? 1.08 : 1.24, attackerZ);
      shockMat.color.setHex(isCrit ? 0xffe484 : attackType === 'kick' ? 0xff7ae6 : 0x7df7ff);

      sparkTimer = 0.36;
      sparkPoints.visible = true;
      sparkMat.color.setHex(isCrit ? 0xffe484 : attackType === 'kick' ? 0xff8ce8 : 0x8efaff);
      const attr = sparkGeo.attributes.position as THREE.BufferAttribute;
      const hitY = attackType === 'kick' ? 1.06 : 1.22;
      for (let i = 0; i < sparkCount; i++) {
        attr.setXYZ(i, -nx * 0.25, hitY, -nz * 0.25);
        const angle = (i / sparkCount) * Math.PI * 2 + Math.random() * 0.4;
        const speed = 1.6 + Math.random() * 2.8;
        sparkVel[i] = [
          Math.cos(angle) * speed * 0.75 + nx * 1.4,
          1.2 + Math.random() * 2.6,
          Math.sin(angle) * speed * 0.75 + nz * 1.4,
        ];
      }
      attr.needsUpdate = true;

      return { hp, maxHp, defeated, level: npcLevel };
    },
    update(dt, elapsed, playerX, playerZ) {
      // Respawn countdown & regeneration
      if (respawnTimer > 0) {
        respawnTimer -= dt;
        if (respawnTimer <= 0) {
          respawnTimer = 0;
          hp = maxHp;
          drawNameplate(hp, false);
          hitFlashTimer = 0.24;
          flashableMaterials.forEach((m) => m.emissive.setHex(0x5ff5d8));
        }
      }

      // Gently turn toward the player when alive
      const distToPlayer = Math.hypot(playerX - pos.x, playerZ - pos.z);
      if (respawnTimer <= 0 && distToPlayer < 8) {
        const desired = Math.atan2(playerX - pos.x, playerZ - pos.z);
        let diff = desired - facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        facingYaw += diff * (1 - Math.exp(-4.2 * dt));
      }

      // Spring-damped recoil physics
      const kPos = 54;
      const dampPos = 9.5;
      recoilVx += (-kPos * recoilX - dampPos * recoilVx) * dt;
      recoilVz += (-kPos * recoilZ - dampPos * recoilVz) * dt;
      recoilX = THREE.MathUtils.clamp(recoilX + recoilVx * dt, -0.45, 0.45);
      recoilZ = THREE.MathUtils.clamp(recoilZ + recoilVz * dt, -0.45, 0.45);

      const kTilt = 68;
      const dampTilt = 10.5;
      tiltBackV += (-kTilt * tiltBack - dampTilt * tiltBackV) * dt;
      tiltBack = THREE.MathUtils.clamp(tiltBack + tiltBackV * dt, -0.68, 0.35);
      staggerSpin = THREE.MathUtils.damp(staggerSpin, 0, 10, dt);

      bodyPivot.position.set(recoilX, 0.05, recoilZ);
      bodyPivot.rotation.y = facingYaw + staggerSpin;

      // Collapse posture while regenerating, or alert breathing guard stance
      const targetDownX = respawnTimer > 0 ? -0.95 : 0;
      const targetDownY = respawnTimer > 0 ? -0.35 : 0;
      upperRig.rotation.x = THREE.MathUtils.damp(upperRig.rotation.x, targetDownX + tiltBack, 14, dt);
      upperRig.position.y = THREE.MathUtils.damp(upperRig.position.y, targetDownY, 10, dt);

      const breath = Math.sin(elapsed * 2.4);
      torsoGroup.position.y = 0.86 + breath * 0.015;
      leftArmPivot.rotation.x = -0.25 + breath * 0.05 + tiltBack * 0.6;
      rightArmPivot.rotation.x = -0.15 - breath * 0.05 + tiltBack * 0.4;
      visorMat.color.setHex(respawnTimer > 0 ? 0x334155 : hitFlashTimer > 0 ? 0xffe484 : 0x5ff5d8);

      // Subtle pulse on combat target ring when player is in melee range
      ringMat.opacity = distToPlayer <= 3.0 ? 0.68 + Math.sin(elapsed * 6) * 0.16 : 0.3;

      // Hit flash decay
      if (hitFlashTimer > 0) {
        hitFlashTimer = Math.max(0, hitFlashTimer - dt);
        const intensity = (hitFlashTimer / 0.2) * 0.95;
        flashableMaterials.forEach((m) => {
          m.emissiveIntensity = intensity;
        });
      } else {
        flashableMaterials.forEach((m) => {
          m.emissiveIntensity = 0;
        });
      }

      // Shockwave ring expansion
      if (shockTimer > 0) {
        shockTimer = Math.max(0, shockTimer - dt);
        const t = 1 - shockTimer / 0.28;
        shockRing.scale.setScalar(0.5 + t * 2.4);
        shockMat.opacity = (1 - t) * 0.9;
        if (shockTimer <= 0) shockRing.visible = false;
      }

      // Impact sparks physics
      if (sparkTimer > 0) {
        sparkTimer = Math.max(0, sparkTimer - dt);
        const t = sparkTimer / 0.36;
        sparkMat.opacity = t;
        const attr = sparkGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < sparkCount; i++) {
          const v = sparkVel[i];
          v[1] -= 9.5 * dt;
          attr.setXYZ(
            i,
            attr.getX(i) + v[0] * dt,
            Math.max(0.08, attr.getY(i) + v[1] * dt),
            attr.getZ(i) + v[2] * dt,
          );
        }
        attr.needsUpdate = true;
        if (sparkTimer <= 0) sparkPoints.visible = false;
      }
    },
    getStatus() {
      return {
        name: `${displayName} (Nv.${npcLevel})`,
        hp,
        maxHp,
        isRespawning: respawnTimer > 0,
        level: npcLevel,
      };
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
