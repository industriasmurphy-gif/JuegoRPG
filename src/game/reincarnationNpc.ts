import * as THREE from 'three';
import { REINCARNATION_TRIALS } from '../data/reincarnationQuests';
import { ReincarnationTier } from '../types/game';
import {
  ArticulatedWingRig,
  WingTierSpec,
  createArticulatedWingRig,
} from './character';
import {
  createAngelWingTexture,
  createBatWingTexture,
  createHaloGlowTexture,
  createPentagramTexture,
  createSparkleParticleTexture,
  createUpwardNeonGlowTexture,
} from './textures';

export interface ReincarnationNpcController {
  tier: ReincarnationTier;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  position: THREE.Vector3;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    isCompleted: boolean,
  ) => void;
  dispose: () => void;
}

const TIER_PALETTES: Record<
  ReincarnationTier,
  { robe: number; trim: number; accent: number; crystal: number; hoverBase: number }
> = {
  1: {
    robe: 0x1e2b45,
    trim: 0x38bdf8,
    accent: 0xfef08a,
    crystal: 0x7dd3fc,
    hoverBase: 0.28,
  },
  2: {
    robe: 0x261a3f,
    trim: 0xc084fc,
    accent: 0x67e8f9,
    crystal: 0xe879f9,
    hoverBase: 0.36,
  },
  3: {
    robe: 0x1b1128,
    trim: 0xf472b6,
    accent: 0x38bdf8,
    crystal: 0xf0abfc,
    hoverBase: 0.44,
  },
};

// Exact same 3-tier Angel (-X) and Bat (+X) wing specifications as Elid's Reencarnación 1 / 2 / 3 wings
const ANGEL_TIER_SPECS: WingTierSpec[] = [
  { w: 1.55, h: 0.92, y: 0.09, z: 0.0, rz: -0.2, ry: -0.24 },
  { w: 1.32, h: 0.78, y: -0.01, z: -0.025, rz: 0.04, ry: -0.32 },
  { w: 1.06, h: 0.64, y: -0.11, z: -0.05, rz: 0.28, ry: -0.4 },
];

const BAT_TIER_SPECS: WingTierSpec[] = [
  { w: 1.55, h: 0.92, y: 0.09, z: 0.0, rz: 0.2, ry: 0.24 },
  { w: 1.32, h: 0.78, y: -0.01, z: -0.025, rz: -0.04, ry: 0.32 },
  { w: 1.06, h: 0.64, y: -0.11, z: -0.05, rz: -0.28, ry: 0.4 },
];

export function createReincarnationNpc(
  tier: ReincarnationTier,
  pos: { x: number; z: number },
  maxAnisotropy: number,
): ReincarnationNpcController {
  const group = new THREE.Group();
  group.position.set(pos.x, 0.12, pos.z);
  const disposables: Array<{ dispose: () => void }> = [];
  const pal = TIER_PALETTES[tier];

  // Shared wing, halo, sparkle, pentagram & rising neon aura textures (identical to Elid!)
  const angelTex = createAngelWingTexture(maxAnisotropy);
  const batTex = createBatWingTexture(maxAnisotropy);
  const haloGlowTex = createHaloGlowTexture();
  const sparkleTex = createSparkleParticleTexture();
  const pentagramTex = createPentagramTexture(maxAnisotropy, 'magenta');
  const upwardNeonTex = createUpwardNeonGlowTexture();
  disposables.push(angelTex, batTex, haloGlowTex, sparkleTex, pentagramTex, upwardNeonTex);

  // Exact same Wing & Strut materials as Elid's character rig
  const angelWingMat = new THREE.MeshStandardMaterial({
    map: angelTex,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
    roughness: 0.45,
    metalness: 0.05,
    emissive: 0xfff0d1,
    emissiveIntensity: 0.28,
  });
  const batWingMat = new THREE.MeshStandardMaterial({
    map: batTex,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
    roughness: 0.48,
    metalness: 0.22,
    emissive: 0x2d184d,
    emissiveIntensity: 0.3,
  });
  const angelBoneMat = new THREE.MeshStandardMaterial({
    color: 0xfaf2e1,
    roughness: 0.35,
    metalness: 0.15,
    emissive: 0xfff0d1,
    emissiveIntensity: 0.16,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.28,
    metalness: 0.85,
  });
  const batBoneMat = new THREE.MeshStandardMaterial({
    color: 0x1a1326,
    roughness: 0.45,
    metalness: 0.42,
  });
  const batClawMat = new THREE.MeshStandardMaterial({
    color: 0x6b21a8,
    roughness: 0.3,
    metalness: 0.65,
    emissive: 0x4c1d95,
    emissiveIntensity: 0.35,
  });

  const robeMat = new THREE.MeshStandardMaterial({
    color: pal.robe,
    roughness: 0.45,
    metalness: 0.35,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: pal.trim,
    emissive: pal.trim,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.72,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf4d2bc,
    roughness: 0.65,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: tier === 1 ? 0xeef6ff : tier === 2 ? 0xc4b5fd : 0xfce7f3,
    roughness: 0.38,
    metalness: 0.2,
  });
  const crystalMat = new THREE.MeshBasicMaterial({
    color: pal.crystal,
    toneMapped: false,
  });
  disposables.push(
    angelWingMat,
    batWingMat,
    angelBoneMat,
    goldMat,
    batBoneMat,
    batClawMat,
    robeMat,
    trimMat,
    skinMat,
    hairMat,
    crystalMat,
  );

  // Floating body rig (exact levitation mastery preview!)
  const bodyRoot = new THREE.Group();
  bodyRoot.position.y = pal.hoverBase;
  group.add(bodyRoot);

  // Flowing Guardian Robe Skirt
  const skirtGeo = new THREE.CylinderGeometry(0.22, 0.46, 0.96, 12);
  const skirt = new THREE.Mesh(skirtGeo, robeMat);
  skirt.position.y = 0.48;
  skirt.castShadow = true;
  bodyRoot.add(skirt);

  // Sculpted Upper Cuirass
  const torsoGeo = new THREE.CylinderGeometry(0.24, 0.19, 0.54, 12);
  const torso = new THREE.Mesh(torsoGeo, robeMat);
  torso.position.y = 1.22;
  torso.castShadow = true;
  bodyRoot.add(torso);

  // Glowing Collar & Shoulder Mantle
  const mantleGeo = new THREE.TorusGeometry(0.24, 0.045, 8, 18);
  mantleGeo.rotateX(Math.PI / 2);
  const mantle = new THREE.Mesh(mantleGeo, trimMat);
  mantle.position.y = 1.44;
  bodyRoot.add(mantle);

  // Arms gracefully poised
  const armGeo = new THREE.CylinderGeometry(0.065, 0.055, 0.52, 8);
  const leftArm = new THREE.Mesh(armGeo, robeMat);
  leftArm.position.set(-0.29, 1.22, 0.05);
  leftArm.rotation.set(-0.22, 0, 0.25);
  const rightArm = new THREE.Mesh(armGeo, robeMat);
  rightArm.position.set(0.29, 1.22, 0.05);
  rightArm.rotation.set(-0.22, 0, -0.25);
  bodyRoot.add(leftArm, rightArm);

  // Head & Hair
  const headGeo = new THREE.SphereGeometry(0.18, 14, 12);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 1.66;
  head.castShadow = true;
  bodyRoot.add(head);

  const hairGeo = new THREE.SphereGeometry(0.195, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const hair = new THREE.Mesh(hairGeo, hairMat);
  hair.position.set(0, 1.68, -0.02);
  bodyRoot.add(hair);

  // Eyes: Tier 3 displays the EXACT crystal light-blue eyes preview ("ojos_celestes")!
  const scleraGeo = new THREE.SphereGeometry(0.028, 10, 8);
  const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const irisGeo = new THREE.SphereGeometry(0.021, 10, 8);
  const irisMat = new THREE.MeshBasicMaterial({
    color: tier === 3 ? 0x38bdf8 : tier === 2 ? 0xa855f7 : 0x9d174d,
    toneMapped: tier !== 3,
  });
  const pupilGeo = new THREE.SphereGeometry(0.011, 8, 8);
  const pupilMat = new THREE.MeshBasicMaterial({ color: tier === 3 ? 0x082f49 : 0x111827 });

  [-0.062, 0.062].forEach((ex) => {
    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.position.set(ex, 1.67, 0.16);
    sclera.scale.set(1.05, 0.9, 0.55);
    bodyRoot.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(ex, 1.67, 0.171);
    iris.scale.set(1, 0.96, 0.52);
    bodyRoot.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(ex, 1.67, 0.178);
    pupil.scale.set(1, 1, 0.45);
    bodyRoot.add(pupil);
  });

  disposables.push(
    skirtGeo,
    torsoGeo,
    mantleGeo,
    armGeo,
    headGeo,
    hairGeo,
    scleraGeo,
    scleraMat,
    irisGeo,
    irisMat,
    pupilGeo,
    pupilMat,
  );

  // =========================================================================
  // EXACT SAME ARTICULATED 3D WINGS AS ELID (1, 2, or 3 pairs!)
  // =========================================================================
  const wingsMount = new THREE.Group();
  wingsMount.position.set(0, 1.32, -0.17);
  bodyRoot.add(wingsMount);

  const angelWings: ArticulatedWingRig[] = [];
  const batWings: ArticulatedWingRig[] = [];

  for (let i = 0; i < tier; i++) {
    const aRig = createArticulatedWingRig(
      ANGEL_TIER_SPECS[i],
      true,
      angelWingMat,
      angelBoneMat,
      goldMat,
      disposables,
    );
    wingsMount.add(aRig.holder);
    angelWings.push(aRig);

    const bRig = createArticulatedWingRig(
      BAT_TIER_SPECS[i],
      false,
      batWingMat,
      batBoneMat,
      batClawMat,
      disposables,
    );
    wingsMount.add(bRig.holder);
    batWings.push(bRig);
  }

  // =========================================================================
  // EXACT SAME RESPLENDENT MULTI-LAYER HALO + ORBITING SPARKLES (Tier 2 & 3!)
  // =========================================================================
  let haloGroup: THREE.Group | null = null;
  let haloOuterGlow: THREE.Mesh | null = null;
  let haloOuterGlowMat: THREE.MeshBasicMaterial | null = null;
  let haloAuraDisc: THREE.Mesh | null = null;
  let haloAuraDiscMat: THREE.MeshBasicMaterial | null = null;
  let haloFlareSprite: THREE.Sprite | null = null;
  let haloFlareSpriteMat: THREE.SpriteMaterial | null = null;
  let haloSparkGeo: THREE.BufferGeometry | null = null;
  let haloLight: THREE.PointLight | null = null;
  const haloSparkCount = 12;

  if (tier >= 2) {
    haloGroup = new THREE.Group();
    haloGroup.position.set(0, 2.04, 0);
    bodyRoot.add(haloGroup);

    const haloCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    });
    haloOuterGlowMat = new THREE.MeshBasicMaterial({
      color: 0xe6f2ff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    haloAuraDiscMat = new THREE.MeshBasicMaterial({
      map: haloGlowTex,
      color: 0xf4f9ff,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    haloFlareSpriteMat = new THREE.SpriteMaterial({
      map: sparkleTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const haloCoreGeo = new THREE.TorusGeometry(0.215, 0.018, 14, 40);
    const haloRing = new THREE.Mesh(haloCoreGeo, haloCoreMat);
    haloRing.rotation.x = Math.PI / 2;
    haloGroup.add(haloRing);

    const haloOuterGeo = new THREE.TorusGeometry(0.215, 0.044, 14, 40);
    haloOuterGlow = new THREE.Mesh(haloOuterGeo, haloOuterGlowMat);
    haloOuterGlow.rotation.x = Math.PI / 2;
    haloGroup.add(haloOuterGlow);

    const haloAuraGeo = new THREE.PlaneGeometry(0.92, 0.92);
    haloAuraGeo.rotateX(-Math.PI / 2);
    haloAuraDisc = new THREE.Mesh(haloAuraGeo, haloAuraDiscMat);
    haloGroup.add(haloAuraDisc);

    haloFlareSprite = new THREE.Sprite(haloFlareSpriteMat);
    haloFlareSprite.scale.set(0.86, 0.56, 1);
    haloGroup.add(haloFlareSprite);

    const haloSparkPos = new Float32Array(haloSparkCount * 3);
    for (let i = 0; i < haloSparkCount; i++) {
      const a = (i / haloSparkCount) * Math.PI * 2;
      haloSparkPos[i * 3] = Math.cos(a) * 0.25;
      haloSparkPos[i * 3 + 1] = 0;
      haloSparkPos[i * 3 + 2] = Math.sin(a) * 0.25;
    }
    haloSparkGeo = new THREE.BufferGeometry();
    haloSparkGeo.setAttribute('position', new THREE.BufferAttribute(haloSparkPos, 3));
    const haloSparkMat = new THREE.PointsMaterial({
      map: sparkleTex,
      size: 0.13,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xf5f9ff,
      opacity: 0.9,
      toneMapped: false,
    });
    const haloSparkles = new THREE.Points(haloSparkGeo, haloSparkMat);
    haloGroup.add(haloSparkles);

    haloLight = new THREE.PointLight(0xf0f6ff, 2.4, 5.8, 1.8);
    haloLight.position.set(0, 0.08, 0.04);
    haloGroup.add(haloLight);

    disposables.push(
      haloCoreMat,
      haloOuterGlowMat,
      haloAuraDiscMat,
      haloFlareSpriteMat,
      haloCoreGeo,
      haloOuterGeo,
      haloAuraGeo,
      haloSparkGeo,
      haloSparkMat,
    );
  }

  // =========================================================================
  // EXACT SAME DUAL-LAYER MAGENTA PENTAGRAM + UPWARD NEON CURTAIN (Tier 3!)
  // =========================================================================
  let pentagramMesh: THREE.Mesh | null = null;
  let pentagramGlowMesh: THREE.Mesh | null = null;
  let pentagramNeonOuter: THREE.Mesh | null = null;
  let pentagramNeonOuterMat: THREE.MeshBasicMaterial | null = null;
  let pentagramNeonInner: THREE.Mesh | null = null;
  let pentagramNeonInnerMat: THREE.MeshBasicMaterial | null = null;

  if (tier === 3) {
    const pentagramMat = new THREE.MeshBasicMaterial({
      map: pentagramTex,
      color: new THREE.Color(1.24, 1.12, 1.24),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.98,
      blending: THREE.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pentagramGeo = new THREE.PlaneGeometry(1.88, 1.88);
    pentagramGeo.rotateX(-Math.PI / 2);
    pentagramMesh = new THREE.Mesh(pentagramGeo, pentagramMat);
    pentagramMesh.position.y = 0.042;
    group.add(pentagramMesh);

    const pentagramGlowMat = new THREE.MeshBasicMaterial({
      map: pentagramTex,
      color: 0xff7ae6,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      opacity: 0.44,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pentagramGlowGeo = new THREE.PlaneGeometry(2.08, 2.08);
    pentagramGlowGeo.rotateX(-Math.PI / 2);
    pentagramGlowMesh = new THREE.Mesh(pentagramGlowGeo, pentagramGlowMat);
    pentagramGlowMesh.position.y = 0.035;
    group.add(pentagramGlowMesh);

    const neonOuterGeo = new THREE.CylinderGeometry(0.92, 0.82, 1.42, 32, 1, true);
    pentagramNeonOuterMat = new THREE.MeshBasicMaterial({
      map: upwardNeonTex,
      color: 0xff5ce8,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    pentagramNeonOuter = new THREE.Mesh(neonOuterGeo, pentagramNeonOuterMat);
    pentagramNeonOuter.position.y = 0.74;
    group.add(pentagramNeonOuter);

    const neonInnerGeo = new THREE.CylinderGeometry(0.64, 0.58, 0.92, 24, 1, true);
    pentagramNeonInnerMat = new THREE.MeshBasicMaterial({
      map: upwardNeonTex,
      color: 0xffb8fb,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    pentagramNeonInner = new THREE.Mesh(neonInnerGeo, pentagramNeonInnerMat);
    pentagramNeonInner.position.y = 0.48;
    group.add(pentagramNeonInner);

    const pentagramLight = new THREE.PointLight(0xff6be0, 1.55, 4.4, 2);
    pentagramLight.position.set(0, 0.35, 0);
    group.add(pentagramLight);

    disposables.push(
      pentagramMat,
      pentagramGeo,
      pentagramGlowMat,
      pentagramGlowGeo,
      neonOuterGeo,
      pentagramNeonOuterMat,
      neonInnerGeo,
      pentagramNeonInnerMat,
    );
  }

  // Overhead floating Ascension Crystal (tier indicator)
  const markerGeo = new THREE.OctahedronGeometry(0.14, 0);
  const marker = new THREE.Mesh(markerGeo, crystalMat);
  marker.position.y = 2.62 + pal.hoverBase;
  group.add(marker);
  disposables.push(markerGeo);

  // Subtle PointLight for focal clarity in the North Wing
  const light = new THREE.PointLight(pal.trim, 1.3 + tier * 0.25, 6.8, 1.8);
  light.position.set(0, 1.8, 0.4);
  group.add(light);

  // Invisible tap hitbox
  const hitGeo = new THREE.CylinderGeometry(0.95, 0.95, 2.7, 10);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitMesh = new THREE.Mesh(hitGeo, hitMat);
  hitMesh.position.y = 1.35;
  hitMesh.userData.reincarnationTier = tier;
  hitMesh.userData.npcName = REINCARNATION_TRIALS[tier].npcName;
  group.add(hitMesh);
  disposables.push(hitGeo, hitMat);

  let currentYaw = 0;
  let wingBeatPhase = tier * 1.1;
  let pentagramPhase = 0;

  return {
    tier,
    group,
    hitMesh,
    position: new THREE.Vector3(pos.x, 0.12, pos.z),
    update(dt, elapsed, playerX, playerZ, isCompleted) {
      const dx = playerX - pos.x;
      const dz = playerZ - pos.z;
      const dist = Math.hypot(dx, dz);
      const targetYaw = dist < 11 ? Math.atan2(dx, dz) : 0;
      let diff = targetYaw - currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      currentYaw += diff * Math.min(1, dt * 4.5);
      bodyRoot.rotation.y = currentYaw;

      // Exact same smooth levitation bob as Elid's wings
      bodyRoot.position.y = pal.hoverBase + Math.sin(elapsed * 2.2 + tier * 1.2) * 0.085;

      // Exact same 3-bone articulated sinusoidal wing-beat animation as Elid!
      wingBeatPhase += dt * 3.1;
      const innerAmpZ = 0.24;
      const midAmpZ = 0.34;
      const tipAmpZ = 0.44;
      const innerAmpY = 0.2;
      const midAmpY = 0.26;
      const tipAmpY = 0.32;

      const animateWing = (w: ArticulatedWingRig, tierIdx: number) => {
        const phase = wingBeatPhase - tierIdx * 0.45;
        const s = w.isLeft ? 1 : -1;

        w.holder.rotation.x = 0.24;
        w.holder.rotation.y = w.baseRy * 0.72;
        w.holder.rotation.z = w.baseRz;

        const stroke0 = Math.sin(phase);
        const stroke1 = Math.sin(phase - 0.62);
        const stroke2 = Math.sin(phase - 1.24);

        w.b0.rotation.z = s * stroke0 * innerAmpZ;
        w.b0.rotation.y = s * stroke0 * innerAmpY;
        w.b0.rotation.x = stroke0 * 0.12;

        w.b1.rotation.z = s * stroke1 * midAmpZ;
        w.b1.rotation.y = s * stroke1 * midAmpY;

        w.b2.rotation.z = s * stroke2 * tipAmpZ;
        w.b2.rotation.y = s * stroke2 * tipAmpY;
      };

      angelWings.forEach((w, i) => animateWing(w, i));
      batWings.forEach((w, i) => animateWing(w, i));

      // Exact same resplendent halo shimmer & orbiting divine sparkles (Tier 2 & 3)
      if (
        haloGroup &&
        haloOuterGlow &&
        haloOuterGlowMat &&
        haloAuraDisc &&
        haloAuraDiscMat &&
        haloFlareSprite &&
        haloFlareSpriteMat &&
        haloSparkGeo &&
        haloLight
      ) {
        const haloPulse = Math.sin(elapsed * 4.0 + tier);
        haloGroup.position.y = 2.04 + Math.sin(elapsed * 3.6 + tier) * 0.022;
        haloGroup.rotation.y = elapsed * 1.3;
        haloOuterGlowMat.opacity = 0.54 + haloPulse * 0.16;
        haloOuterGlow.scale.setScalar(1 + haloPulse * 0.07);
        haloAuraDiscMat.opacity = 0.8 + haloPulse * 0.16;
        haloAuraDisc.scale.setScalar(1 + haloPulse * 0.08);
        haloFlareSpriteMat.opacity = 0.5 + haloPulse * 0.16;
        haloFlareSprite.scale.set(0.84 + haloPulse * 0.1, 0.52 + haloPulse * 0.08, 1);
        haloLight.intensity = 2.3 + haloPulse * 0.45;

        const hPos = haloSparkGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < haloSparkCount; i++) {
          const a = (i / haloSparkCount) * Math.PI * 2 + elapsed * 1.4;
          const r = 0.22 + Math.sin(elapsed * 3 + i * 1.7) * 0.05;
          hPos.setXYZ(i, Math.cos(a) * r, Math.sin(elapsed * 4.5 + i * 2.1) * 0.035, Math.sin(a) * r);
        }
        hPos.needsUpdate = true;
      }

      // Exact same dual-layer spinning magenta pentagram + upward neon aura curtain (Tier 3)
      if (
        pentagramMesh &&
        pentagramGlowMesh &&
        pentagramNeonOuter &&
        pentagramNeonOuterMat &&
        pentagramNeonInner &&
        pentagramNeonInnerMat
      ) {
        pentagramPhase += dt * 0.52;
        const pentScale = 0.985 + Math.sin(elapsed * 2.6) * 0.015;
        const neonPulse = Math.sin(elapsed * 3.4);
        pentagramMesh.rotation.y = pentagramPhase;
        pentagramMesh.scale.setScalar(pentScale);
        pentagramGlowMesh.rotation.y = pentagramPhase;
        pentagramGlowMesh.scale.setScalar(pentScale * 1.03);
        pentagramNeonOuter.rotation.y = -elapsed * 0.45;
        pentagramNeonOuterMat.opacity = 0.26 + neonPulse * 0.08;
        pentagramNeonInner.rotation.y = elapsed * 0.65;
        pentagramNeonInnerMat.opacity = 0.18 + neonPulse * 0.06;
      }

      marker.position.y = 2.62 + pal.hoverBase + Math.sin(elapsed * 3.4 + tier) * 0.12;
      marker.rotation.y = elapsed * 1.9;
      crystalMat.color.setHex(isCompleted ? 0x34d399 : pal.crystal);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
