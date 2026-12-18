import * as THREE from 'three';
import { getItemSocketedGems, getWeaponGlowProfile } from '../data/gems';
import { getReencarnacionTier, hasWingEffect, isShieldVisual } from '../data/items';
import { ActiveSkillCast, AttackType, EquippedGear, GameItem, SocketedGem } from '../types/game';
import {
  createAngelWingTexture,
  createAnimeFaceTexture,
  createArmorPlateTexture,
  createBatWingTexture,
  createCarbonHexTexture,
  createContactShadowTexture,
  createDarkHoodClothTexture,
  createFuturisticArmorTexture,
  createHairTexture,
  createHaloGlowTexture,
  createLeatherGearTexture,
  createPantsTexture,
  createPentagramTexture,
  createPurpleCapTexture,
  createSkinTexture,
  createSparkleParticleTexture,
  createTunicTexture,
  createUpwardNeonGlowTexture,
  createWeaponFlameAuraTexture,
} from './textures';

export interface PendingAttackHit {
  type: AttackType;
  hand: 'right' | 'left';
  hasWeapon: boolean;
  weaponName: string | null;
  isRanged?: boolean;
  isRifle?: boolean;
}

export interface CharacterController {
  root: THREE.Group;
  groundEffectsRoot: THREE.Group;
  projectilesRoot: THREE.Group;
  applyEquipment: (gear: EquippedGear) => void;
  triggerAttack: (type: AttackType) => boolean;
  triggerShieldGuard: () => boolean;
  isShieldBlocking: () => boolean;
  triggerBlockImpact: () => void;
  triggerSkill: (
    cast: ActiveSkillCast,
    targetPos?: { x: number; y: number; z: number },
  ) => boolean;
  consumePendingHit: () => PendingAttackHit | null;
  consumePendingSkillHit: () => ActiveSkillCast | null;
  spawnArrowProjectile: (targetX: number, targetY: number, targetZ: number) => void;
  spawnBulletProjectile: (targetX: number, targetY: number, targetZ: number) => void;
  isLastRifleShotOneHanded: () => boolean;
  update: (
    dt: number,
    elapsed: number,
    params: {
      x: number;
      y: number;
      z: number;
      groundY: number;
      hoverOffset: number;
      facingAngle: number;
      moveSpeedNormalized: number;
      isGrounded: boolean;
      isLevitating: boolean;
      haloCrimson?: boolean;
      studioLightBg?: boolean;
      speedMultiplier?: number;
      critBuffActive?: boolean;
      inCombatDanger?: boolean;
    },
  ) => void;
  dispose: () => void;
}

interface TubeRingSpec {
  x: number;
  y: number;
  z: number;
  rx: number;
  rz: number;
  boneA: number;
  wA: number;
  boneB?: number;
  wB?: number;
  matIndex: number;
  v: number;
}

/**
 * Procedural watertight SkinnedMesh geometry builder.
 * Generates smooth elliptical anatomical tubes with zero joint gaps and per-material UV groups.
 */
class SeamlessSkinnedBodyBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private uvs: number[] = [];
  private skinIndices: number[] = [];
  private skinWeights: number[] = [];
  private trianglesByMat = new Map<number, number[]>();

  addTube(rings: TubeRingSpec[], radialSegs = 20, capBottom = false, capTop = false): void {
    const stride = radialSegs + 1;
    const baseVertex = this.positions.length / 3;

    const ringNormals: Array<Array<[number, number, number]>> = [];
    for (let r = 0; r < rings.length; r++) {
      const prev = rings[Math.max(0, r - 1)];
      const next = rings[Math.min(rings.length - 1, r + 1)];
      const dy = next.y - prev.y || 0.001;
      const drx = next.rx - prev.rx;
      const drz = next.rz - prev.rz;
      const row: Array<[number, number, number]> = [];
      for (let s = 0; s <= radialSegs; s++) {
        const u = s / radialSegs;
        const theta = u * Math.PI * 2;
        const nx = -Math.sin(theta) / Math.max(0.01, rings[r].rx);
        const nz = -Math.cos(theta) / Math.max(0.01, rings[r].rz);
        const ny = -(drx * Math.abs(Math.sin(theta)) + drz * Math.abs(Math.cos(theta))) / dy;
        const len = Math.hypot(nx, ny, nz) || 1;
        row.push([nx / len, ny / len, nz / len]);
      }
      ringNormals.push(row);
    }

    for (let r = 0; r < rings.length; r++) {
      const spec = rings[r];
      const bA = spec.boneA;
      const bB = spec.boneB ?? spec.boneA;
      const wA = spec.wA;
      const wB = spec.wB ?? 0;

      for (let s = 0; s <= radialSegs; s++) {
        const u = s / radialSegs;
        const theta = u * Math.PI * 2;
        const vx = spec.x - Math.sin(theta) * spec.rx;
        const vz = spec.z - Math.cos(theta) * spec.rz;

        this.positions.push(vx, spec.y, vz);
        const [nx, ny, nz] = ringNormals[r][s];
        this.normals.push(nx, ny, nz);
        this.uvs.push(u, spec.v);
        this.skinIndices.push(bA, bB, 0, 0);
        this.skinWeights.push(wA, wB, 0, 0);
      }
    }

    const isDescending = rings.length > 1 && rings[rings.length - 1].y < rings[0].y;

    for (let r = 0; r < rings.length - 1; r++) {
      const a = rings[r];
      const b = rings[r + 1];
      if (
        Math.abs(a.x - b.x) < 1e-5 &&
        Math.abs(a.y - b.y) < 1e-5 &&
        Math.abs(a.z - b.z) < 1e-5 &&
        Math.abs(a.rx - b.rx) < 1e-5 &&
        Math.abs(a.rz - b.rz) < 1e-5
      ) {
        continue;
      }

      const matIdx = a.matIndex;
      let list = this.trianglesByMat.get(matIdx);
      if (!list) {
        list = [];
        this.trianglesByMat.set(matIdx, list);
      }

      for (let s = 0; s < radialSegs; s++) {
        const i00 = baseVertex + r * stride + s;
        const i01 = i00 + 1;
        const i10 = baseVertex + (r + 1) * stride + s;
        const i11 = i10 + 1;

        if (isDescending) {
          list.push(i00, i11, i01);
          list.push(i00, i10, i11);
        } else {
          list.push(i00, i01, i11);
          list.push(i00, i11, i10);
        }
      }
    }

    if (capBottom && rings.length > 0) {
      const spec = rings[0];
      const centerIdx = this.positions.length / 3;
      this.positions.push(spec.x, spec.y, spec.z);
      this.normals.push(0, isDescending ? 1 : -1, 0);
      this.uvs.push(0.5, 0.5);
      this.skinIndices.push(spec.boneA, spec.boneB ?? spec.boneA, 0, 0);
      this.skinWeights.push(spec.wA, spec.wB ?? 0, 0, 0);

      let list = this.trianglesByMat.get(spec.matIndex);
      if (!list) {
        list = [];
        this.trianglesByMat.set(spec.matIndex, list);
      }
      for (let s = 0; s < radialSegs; s++) {
        const i0 = baseVertex + s;
        const i1 = i0 + 1;
        if (isDescending) {
          list.push(centerIdx, i0, i1);
        } else {
          list.push(centerIdx, i1, i0);
        }
      }
    }

    if (capTop && rings.length > 0) {
      const last = rings.length - 1;
      const spec = rings[last];
      const centerIdx = this.positions.length / 3;
      this.positions.push(spec.x, spec.y, spec.z);
      this.normals.push(0, isDescending ? -1 : 1, 0);
      this.uvs.push(0.5, 0.5);
      this.skinIndices.push(spec.boneA, spec.boneB ?? spec.boneA, 0, 0);
      this.skinWeights.push(spec.wA, spec.wB ?? 0, 0, 0);

      let list = this.trianglesByMat.get(spec.matIndex);
      if (!list) {
        list = [];
        this.trianglesByMat.set(spec.matIndex, list);
      }
      for (let s = 0; s < radialSegs; s++) {
        const i0 = baseVertex + last * stride + s;
        const i1 = i0 + 1;
        if (isDescending) {
          list.push(centerIdx, i1, i0);
        } else {
          list.push(centerIdx, i0, i1);
        }
      }
    }
  }

  addRoundedEllipsoid(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    boneA: number,
    matIndex: number,
    uStart = 0.2,
    uEnd = 0.8,
    vStart = 0.58,
    vEnd = 0.84,
    segU = 18,
    segV = 14,
  ): void {
    const baseVertex = this.positions.length / 3;
    const stride = segU + 1;

    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      const phi = tv * Math.PI; // 0 (top) .. PI (bottom)
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      for (let iu = 0; iu <= segU; iu++) {
        const tu = iu / segU;
        const theta = tu * Math.PI * 2;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);

        // Subtle natural teardrop roundness: slightly fuller lower curve
        const fullness = cosP < 0 ? 1 + -cosP * 0.08 : 1 - cosP * 0.04;
        const lx = sinP * sinT * rx * fullness;
        const ly = cosP * ry;
        const lz = sinP * cosT * rz * fullness;

        const nx = (sinP * sinT) / rx;
        const ny = cosP / ry;
        const nz = (sinP * cosT) / rz;
        const nLen = Math.hypot(nx, ny, nz) || 1;

        this.positions.push(cx + lx, cy + ly, cz + lz);
        this.normals.push(nx / nLen, ny / nLen, nz / nLen);
        this.uvs.push(
          THREE.MathUtils.lerp(uStart, uEnd, tu),
          THREE.MathUtils.lerp(vEnd, vStart, tv),
        );
        this.skinIndices.push(boneA, boneA, 0, 0);
        this.skinWeights.push(1, 0, 0, 0);
      }
    }

    let list = this.trianglesByMat.get(matIndex);
    if (!list) {
      list = [];
      this.trianglesByMat.set(matIndex, list);
    }

    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVertex + iv * stride + iu;
        const b = a + 1;
        const c = baseVertex + (iv + 1) * stride + iu;
        const d = c + 1;
        list.push(a, c, b);
        list.push(b, c, d);
      }
    }
  }

  build(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndices, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeights, 4));

    const combinedIndices: number[] = [];
    const sortedMats = Array.from(this.trianglesByMat.keys()).sort((a, b) => a - b);
    for (const matIdx of sortedMats) {
      const tris = this.trianglesByMat.get(matIdx)!;
      const start = combinedIndices.length;
      for (let i = 0; i < tris.length; i++) combinedIndices.push(tris[i]);
      geo.addGroup(start, tris.length, matIdx);
    }

    geo.setIndex(combinedIndices);
    geo.computeBoundingSphere();
    return geo;
  }
}

export interface WingTierSpec {
  w: number;
  h: number;
  y: number;
  z: number;
  rz: number;
  ry: number;
}

export interface ArticulatedWingRig {
  holder: THREE.Group;
  b0: THREE.Bone;
  b1: THREE.Bone;
  b2: THREE.Bone;
  isLeft: boolean;
  baseRy: number;
  baseRz: number;
}

const _wingUpAxis = new THREE.Vector3(0, 1, 0);
const _wingStrutDir = new THREE.Vector3();

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return u * u * (3 - 2 * u);
}

function addWingBoneStrut(
  parentBone: THREE.Bone,
  endLocal: THREE.Vector3,
  rStart: number,
  rEnd: number,
  strutMat: THREE.Material,
  jointMat: THREE.Material,
  addJointSphere: boolean,
  disposables: Array<{ dispose: () => void }>,
): void {
  if (addJointSphere) {
    const jointGeo = new THREE.SphereGeometry(rStart * 1.18, 10, 8);
    const joint = new THREE.Mesh(jointGeo, jointMat);
    parentBone.add(joint);
    disposables.push(jointGeo);
  }

  const len = endLocal.length();
  if (len > 0.01) {
    const cylGeo = new THREE.CylinderGeometry(rEnd, rStart, len, 8);
    const strut = new THREE.Mesh(cylGeo, strutMat);
    strut.position.copy(endLocal).multiplyScalar(0.5);
    _wingStrutDir.copy(endLocal).normalize();
    strut.quaternion.setFromUnitVectors(_wingUpAxis, _wingStrutDir);
    strut.castShadow = true;
    parentBone.add(strut);
    disposables.push(cylGeo);
  }
}

export function createArticulatedWingRig(
  tier: WingTierSpec,
  isLeft: boolean,
  wingMat: THREE.Material,
  strutMat: THREE.Material,
  jointMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): ArticulatedWingRig {
  const dir = isLeft ? -1 : 1;
  const holder = new THREE.Group();
  holder.position.set(dir * 0.065, tier.y, tier.z);
  holder.rotation.set(0, tier.ry, tier.rz);

  // Both angel & bat wing textures draw their shoulder/root near canvas y≈180/512 (+0.14*h above center).
  // Shift geometry & skeleton down by rootYOffset so holder.position.y is the true anatomical root on the back.
  const rootYOffset = tier.h * 0.14;

  const geo = new THREE.PlaneGeometry(tier.w, tier.h, 21, 7);
  const pos = geo.attributes.position;
  const skinIndices = new Uint16Array(pos.count * 4);
  const skinWeights = new Float32Array(pos.count * 4);

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);

    const shiftedX = isLeft ? px - tier.w / 2 : px + tier.w / 2;
    const t = Math.abs(shiftedX) / tier.w;

    const camberY = Math.sin(t * Math.PI * 0.85) * 0.1;
    const archZ = -Math.pow(t, 1.55) * 0.34 - (py / tier.h) * 0.05 * t;

    pos.setXYZ(i, shiftedX, py - rootYOffset + camberY, archZ);

    let idxA = 0;
    let idxB = 1;
    let wA = 1;
    let wB = 0;
    if (t <= 0.45) {
      wB = smoothstep01(0.22, 0.45, t);
      wA = 1 - wB;
      idxA = 0;
      idxB = 1;
    } else if (t <= 0.56) {
      idxA = 1;
      idxB = 2;
      wA = 1;
      wB = 0;
    } else {
      wB = smoothstep01(0.56, 0.79, t);
      wA = 1 - wB;
      idxA = 1;
      idxB = 2;
    }

    const base = i * 4;
    skinIndices[base] = idxA;
    skinIndices[base + 1] = idxB;
    skinWeights[base] = wA;
    skinWeights[base + 1] = wB;
  }
  geo.computeVertexNormals();
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  disposables.push(geo);

  const p0 = new THREE.Vector3(0, tier.h * 0.11 - rootYOffset, -0.014);
  const p1 = new THREE.Vector3(
    dir * tier.w * 0.34,
    tier.h * 0.2 - rootYOffset + Math.sin(0.34 * Math.PI * 0.85) * 0.1,
    -Math.pow(0.34, 1.55) * 0.34 - 0.018,
  );
  const p2 = new THREE.Vector3(
    dir * tier.w * 0.68,
    tier.h * 0.17 - rootYOffset + Math.sin(0.68 * Math.PI * 0.85) * 0.1,
    -Math.pow(0.68, 1.55) * 0.34 - 0.018,
  );
  const p3 = new THREE.Vector3(dir * tier.w * 0.96, tier.h * 0.05 - rootYOffset, -0.34 - 0.018);

  const b0 = new THREE.Bone();
  b0.position.copy(p0);

  const b1 = new THREE.Bone();
  b1.position.copy(p1).sub(p0);
  b0.add(b1);

  const b2 = new THREE.Bone();
  b2.position.copy(p2).sub(p1);
  b1.add(b2);

  const scale = tier.w / 1.55;
  addWingBoneStrut(b0, b1.position, 0.021 * scale, 0.016 * scale, strutMat, jointMat, true, disposables);
  addWingBoneStrut(b1, b2.position, 0.016 * scale, 0.012 * scale, strutMat, jointMat, true, disposables);
  const tipLocal = p3.clone().sub(p2);
  addWingBoneStrut(b2, tipLocal, 0.013 * scale, 0.005 * scale, strutMat, jointMat, true, disposables);

  const midRib = new THREE.Vector3(dir * tier.w * 0.25, -tier.h * 0.19, -0.06);
  const lowRib = new THREE.Vector3(dir * tier.w * 0.12, -tier.h * 0.28, -0.02);
  addWingBoneStrut(b2, midRib, 0.008 * scale, 0.003 * scale, strutMat, jointMat, false, disposables);
  addWingBoneStrut(b2, lowRib, 0.007 * scale, 0.003 * scale, strutMat, jointMat, false, disposables);

  if (!isLeft) {
    const clawGeo = new THREE.ConeGeometry(0.013 * scale, 0.068 * scale, 6);
    const claw = new THREE.Mesh(clawGeo, jointMat);
    claw.position.set(dir * 0.012, 0.034 * scale, 0.006);
    claw.rotation.z = -dir * 0.28;
    b2.add(claw);
    disposables.push(clawGeo);
  }

  const wingSkinned = new THREE.SkinnedMesh(geo, wingMat);
  wingSkinned.frustumCulled = false;
  wingSkinned.add(b0);
  // Ensure bone world matrices are computed before bind() so boneInverses match rest pose
  wingSkinned.updateMatrixWorld(true);
  wingSkinned.bind(new THREE.Skeleton([b0, b1, b2]));
  holder.add(wingSkinned);

  return {
    holder,
    b0,
    b1,
    b2,
    isLeft,
    baseRy: tier.ry,
    baseRz: tier.rz,
  };
}

function createSculptedFemaleTorsoArmorGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.132, 0.02),
    new THREE.Vector2(0.124, 0.11),
    new THREE.Vector2(0.172, 0.25),
    new THREE.Vector2(0.184, 0.34),
    new THREE.Vector2(0.134, 0.42),
    new THREE.Vector2(0.082, 0.44),
    new THREE.Vector2(0.0, 0.44),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(1.06, 1.0, 0.84);

  // Sculpt a unified, smooth, flat-angled feminine upper chest contour (zero separate spheres!)
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    if (z > 0.02 && y > 0.16 && y < 0.41) {
      const yT = (y - 0.16) / 0.25;
      const verticalCurve = Math.sin(yT * Math.PI);
      const frontMask = Math.max(0, 1 - Math.abs(x) / 0.175);
      // Unified gentle flat-angled feminine chest plane (slight subtle contour, no spheres)
      const unifiedBust = Math.pow(verticalCurve, 0.85) * Math.pow(frontMask, 0.65) * 0.028;
      z += unifiedBust;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createFuturisticTorsoPlateGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.12),
    new THREE.Vector2(0.134, 0.14),
    new THREE.Vector2(0.158, 0.21),
    new THREE.Vector2(0.186, 0.305),
    new THREE.Vector2(0.188, 0.365),
    new THREE.Vector2(0.138, 0.425),
    new THREE.Vector2(0.092, 0.44),
    new THREE.Vector2(0.0, 0.44),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(1.07, 1.0, 0.86);

  // Reference-inspired sleek, flat-angled unified feminine tactical chestplate (no protruding spheres)
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);

    if (z > 0.03 && y > 0.18 && y < 0.41) {
      const yNorm = (y - 0.18) / 0.23;
      const shelf = Math.sin(Math.pow(yNorm, 0.82) * Math.PI);
      const widthMask = Math.max(0, 1 - Math.pow(Math.abs(x) / 0.185, 1.6));
      // Sleek angled armor plane peaking cleanly across upper chest
      z += shelf * widthMask * 0.024;
    }
    // Slight angular dorsal back armor facet
    if (z < -0.04 && y > 0.2 && y < 0.4) {
      const backBell = Math.sin(((y - 0.2) / 0.2) * Math.PI);
      const backCenter = Math.max(0, 1 - Math.abs(x) / 0.14);
      z -= backBell * backCenter * 0.016;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function createSculptedFemaleHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.194, 30, 24);
  geo.rotateY(-Math.PI / 2);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    if (y < 0) {
      const t = Math.min(1, -y / 0.194);
      // Soft, youthful rounded jawline (gentle 13% taper instead of gaunt 30% pinch)
      const jawTaper = 1 - Math.pow(t, 1.75) * 0.13;
      // Subtle healthy cheek fullness on mid-lower cheeks
      const cheekBell = Math.sin(Math.min(1, t * 1.45) * Math.PI);
      const cheekSide = Math.min(1, Math.abs(x) / 0.11);
      x *= jawTaper * (1 + cheekBell * cheekSide * 0.038);

      if (z > 0) {
        z *= 1 - t * 0.045;
        // Soft natural front cheeks & gently rounded chin (not pointy or gaunt)
        z += cheekBell * cheekSide * 0.01;
        const centerWeight = Math.max(0, 1 - Math.abs(x) / 0.105);
        z += Math.sin(t * Math.PI * 0.78) * 0.009 * centerWeight;
        y -= Math.pow(t, 1.8) * 0.005 * centerWeight;
      } else {
        z *= 1 - t * 0.12;
      }
    } else {
      // Natural balanced oval cranium (fuller width, not vertically stretched)
      x *= 1.015;
      y *= 0.965;
    }

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth curved silky straight hair curtain sheet (for articulated 3-segment straight female back hair).
 * Coordinates hang down from y = 0 to y = -height around a graceful head/shoulder arc.
 */
function createStraightHairSheetGeometry(
  rxTop: number,
  rzTop: number,
  rxBot: number,
  rzBot: number,
  height: number,
  arcHalfRad: number,
  vStart: number,
  vEnd: number,
  vTipCurve = 0,
): THREE.BufferGeometry {
  const segX = 20;
  const segY = 7;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const ty = iy / segY;
    const rx = THREE.MathUtils.lerp(rxTop, rxBot, ty);
    const rz = THREE.MathUtils.lerp(rzTop, rzBot, ty);
    const vCoord = THREE.MathUtils.lerp(vStart, vEnd, ty);

    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX; // 0..1 across width
      const centered = tx * 2 - 1; // -1..1
      const angle = centered * arcHalfRad;

      // Graceful V-shaped straight haircut tip at bottom segment
      const tipExtra = vTipCurve > 0 ? Math.pow(ty, 1.4) * (1 - centered * centered) * vTipCurve : 0;
      const py = -(ty * height + tipExtra);

      // Subtle glossy hair drape thickness wave
      const subtleFlute = Math.cos(centered * Math.PI * 3) * 0.005 * (1 - Math.abs(centered));
      const px = Math.sin(angle) * (rx + subtleFlute);
      const pz = -Math.cos(angle) * (rz + subtleFlute);

      positions.push(px, py, pz);
      uvs.push(tx, 1 - vCoord);
    }
  }

  const stride = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth flat-curved straight silk ribbon strand (for sleek curtain bangs & straight cheek-framing locks).
 */
function createStraightHairRibbonGeometry(
  widthTop: number,
  widthBot: number,
  length: number,
  curveOutX: number,
  curveOutZ: number,
  archDepth = 0.012,
): THREE.BufferGeometry {
  const segX = 5;
  const segY = 9;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const ty = iy / segY;
    // Smooth natural taper near the tip
    const tipTaper = ty > 0.72 ? 1 - Math.pow((ty - 0.72) / 0.28, 1.45) * 0.78 : 1;
    const w = THREE.MathUtils.lerp(widthTop, widthBot, ty) * tipTaper;
    const py = -ty * length;
    const offX = Math.sin(ty * Math.PI * 0.68) * curveOutX;
    const offZ = Math.sin(ty * Math.PI * 0.75) * curveOutZ;

    for (let ix = 0; ix <= segX; ix++) {
      const tx = ix / segX;
      const c = tx * 2 - 1; // -1..1
      const px = offX + c * w * 0.5;
      const pz = offZ + (1 - c * c) * archDepth * (1 - ty * 0.5);

      positions.push(px, py, pz);
      uvs.push(tx, 1 - ty);
    }
  }

  const stride = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createCurvedHairBlade(
  length: number,
  width: number,
  tiltX: number,
  bendZ: number,
  mat: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.ConeGeometry(width * 0.52, length, 8, 6);
  geo.rotateX(Math.PI);
  geo.translate(0, -length * 0.5, 0);

  if (Math.abs(bendZ) > 0.001) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const py = pos.getY(i);
      const t = Math.min(1, Math.abs(py) / length);
      const pz = pos.getZ(i);
      pos.setZ(i, pz + t * t * bendZ);
    }
    geo.computeVertexNormals();
  }

  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(1, 1, 0.56);
  mesh.rotation.x = tiltX;
  mesh.castShadow = true;
  return mesh;
}

/**
 * Sleek, face-hugging pointed gothic black hood cowl framing cheeks and brow closely
 * without puffing out or inflating away from the head.
 */
function createGothicHoodCowlGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.205, 26, 20, 0, Math.PI * 2, 0, Math.PI * 0.85);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Sleek pointed gothic apex tapering cleanly toward top-back
    if (y > 0.05) {
      const topT = Math.min(1, (y - 0.05) / 0.16);
      const centerT = Math.max(0, 1 - Math.abs(x) / 0.15);
      y += Math.pow(topT, 1.35) * 0.075 * centerT;
      z -= Math.pow(topT, 1.45) * 0.048 * centerT;
      x *= 1 - Math.pow(topT, 1.6) * 0.28;
    }

    // Snug face opening (+Z): frames cheeks, jawline & forehead closely without puffing sideways
    if (z > 0.03) {
      const frontT = Math.min(1, (z - 0.03) / 0.18);
      const faceCenter = Math.max(0, 1 - Math.abs(x) / 0.155);
      if (y < 0.118 && y > -0.155) {
        const openFactor = faceCenter * Math.min(1, (0.118 - y) / 0.07);
        z = THREE.MathUtils.lerp(z, 0.095, openFactor * 0.84);
        x += Math.sign(x || 1) * openFactor * 0.014;
      } else if (y >= 0.118) {
        // Subtle fitted brow overhang
        z += frontT * 0.016;
      }
    }

    // Taper lower cloth smoothly INWARD toward the neck instead of ballooning out
    if (y < -0.07) {
      const lowT = Math.min(1, (-0.07 - y) / 0.14);
      y -= lowT * 0.05;
      x *= 1 - lowT * 0.1;
      z *= 1 - lowT * 0.06;
    }

    // Subtle fine cloth fold texture along sides/back
    const angle = Math.atan2(x, z);
    const fold = Math.sin(angle * 7) * 0.003;
    x += Math.sin(angle) * fold;
    z += Math.cos(angle) * fold;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

/**
 * Fitted draped black hood shoulder mantle hugging shoulders cleanly down into a gothic capelet.
 */
function createHoodShoulderMantleGeometry(): THREE.BufferGeometry {
  const segX = 32;
  const segY = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iy = 0; iy <= segY; iy++) {
    const t = iy / segY; // 0 = neck collar, 1 = shoulder/chest hem
    const rx = THREE.MathUtils.lerp(0.102, 0.252, Math.pow(t, 0.72));
    const rz = THREE.MathUtils.lerp(0.094, 0.182, Math.pow(t, 0.78));
    const baseY = THREE.MathUtils.lerp(0.235, 0.01, t);

    for (let ix = 0; ix <= segX; ix++) {
      const u = ix / segX;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const backDrape = cosT < 0 ? -cosT * 0.12 * t * t : 0;
      const frontScallop = cosT > 0 ? cosT * 0.05 * t : 0;
      const shoulderFold = Math.sin(theta * 8) * 0.005 * t;

      const px = sinT * (rx + shoulderFold);
      const pz = cosT * (rz + shoulderFold);
      const py = baseY - backDrape + frontScallop - Math.abs(sinT) * 0.02 * t;

      positions.push(px, py, pz);
      uvs.push(u * 2, 1 - t);
    }
  }

  const stride = segX + 1;
  for (let iy = 0; iy < segY; iy++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Detailed 3D gothic ivory bone skull mounted on the right shoulder of the black hood.
 */
function createShoulderSkullGroup(
  boneMat: THREE.Material,
  socketMat: THREE.Material,
  darkMetalMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const skull = new THREE.Group();

  // Dark iron mount plate beneath skull
  const mountGeo = new THREE.CylinderGeometry(0.068, 0.078, 0.024, 14);
  const mount = new THREE.Mesh(mountGeo, darkMetalMat);
  mount.position.set(0, -0.048, -0.006);
  skull.add(mount);
  disposables.push(mountGeo);

  // Cranium dome
  const craniumGeo = new THREE.SphereGeometry(0.062, 16, 14);
  craniumGeo.scale(0.92, 1.04, 1.05);
  const cranium = new THREE.Mesh(craniumGeo, boneMat);
  cranium.position.set(0, 0.02, 0);
  cranium.castShadow = true;
  skull.add(cranium);
  disposables.push(craniumGeo);

  // Sculpted cheekbones
  [-1, 1].forEach((side) => {
    const cheekGeo = new THREE.SphereGeometry(0.024, 10, 8);
    cheekGeo.scale(1.1, 0.78, 0.9);
    const cheek = new THREE.Mesh(cheekGeo, boneMat);
    cheek.position.set(side * 0.036, -0.008, 0.036);
    skull.add(cheek);
    disposables.push(cheekGeo);
  });

  // Upper jaw & teeth ridge
  const jawGeo = new THREE.BoxGeometry(0.056, 0.036, 0.046);
  const jaw = new THREE.Mesh(jawGeo, boneMat);
  jaw.position.set(0, -0.028, 0.034);
  skull.add(jaw);
  disposables.push(jawGeo);

  // Deep hollow eye sockets
  [-1, 1].forEach((side) => {
    const eyeGeo = new THREE.SphereGeometry(0.017, 10, 8);
    eyeGeo.scale(1.05, 0.88, 0.65);
    const eye = new THREE.Mesh(eyeGeo, socketMat);
    eye.position.set(side * 0.022, 0.008, 0.054);
    skull.add(eye);
    disposables.push(eyeGeo);
  });

  // Inverted triangular nasal cavity
  const noseGeo = new THREE.ConeGeometry(0.009, 0.018, 3);
  const nose = new THREE.Mesh(noseGeo, socketMat);
  nose.position.set(0, -0.01, 0.06);
  skull.add(nose);
  disposables.push(noseGeo);

  // Carved teeth vertical lines
  [-0.016, -0.005, 0.005, 0.016].forEach((tx) => {
    const lineGeo = new THREE.BoxGeometry(0.003, 0.018, 0.008);
    const line = new THREE.Mesh(lineGeo, socketMat);
    line.position.set(tx, -0.034, 0.056);
    skull.add(line);
    disposables.push(lineGeo);
  });

  return skull;
}

interface WeaponGlowController {
  update: (elapsed: number) => void;
}

interface BowRigController {
  setDrawState: (draw: number, showNockedArrow: boolean) => void;
}

interface LightningSystemController {
  update: (elapsed: number) => number;
}

const _bowUpAxis = new THREE.Vector3(0, 1, 0);
const _bowSegVec = new THREE.Vector3();
const _arrowDirVec = new THREE.Vector3();
const _muzzleWorldPos = new THREE.Vector3();

/**
 * Deterministic fast hash for snappy, zero-GC jagged lightning vertex offsets.
 */
function lightningHash(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Sculpted crossed diamond-barbed arrowhead pointing along +Z (base z = -0.025 barbs, tip z = +0.105).
 */
function createBarbedBroadheadGeometry(): THREE.BufferGeometry {
  const w = 0.024;
  const positions: number[] = [];
  const pushBlade = (swapXY: boolean) => {
    const pt = (u: number, z: number): [number, number, number] =>
      swapXY ? [0, u, z] : [u, 0, z];
    const tip = pt(0, 0.108);
    const mid = pt(0, 0.008);
    const barbL = pt(-w, -0.026);
    const barbR = pt(w, -0.026);
    const shL = pt(-w * 0.56, 0.048);
    const shR = pt(w * 0.56, 0.048);
    const tris: Array<[number, number, number]> = [
      tip, shL, mid,
      tip, mid, shR,
      shL, barbL, mid,
      mid, barbR, shR,
    ];
    for (let i = 0; i < tris.length; i++) {
      positions.push(tris[i][0], tris[i][1], tris[i][2]);
    }
  };
  pushBlade(false);
  pushBlade(true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Three sleek swept-back fletching feathers arranged at 120 deg around +Z (from z = -0.32 to z = -0.17).
 */
function createSweptFeatherGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const innerR = 0.0065;
  const outerRearR = 0.031;
  const outerFrontR = 0.019;
  const zBack = -0.315;
  const zFront = -0.175;
  const zSweepBack = -0.342;
  const zSweepFront = -0.21;

  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const p0: [number, number, number] = [ca * innerR, sa * innerR, zFront];
    const p1: [number, number, number] = [ca * innerR, sa * innerR, zBack];
    const p2: [number, number, number] = [ca * outerRearR, sa * outerRearR, zSweepBack];
    const p3: [number, number, number] = [ca * outerFrontR, sa * outerFrontR, zSweepFront];
    positions.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Reusable Zero-GC 3D Electric Lightning Arc System for ALL Lv. 45 weapons
 * (bows, swords, greatswords, daggers, staves, rifles, and shields).
 * Renders dual-layer additive jagged plasma bolts (bright core + thick offset outer glow)
 * that crackle along the weapon AND detach outward into the air with electric tip sparks!
 */
function createWeaponLightningSystem(
  parent: THREE.Object3D,
  mode: 'bow' | 'blade' | 'shield',
  outerHex: number,
  coreHex: number,
  sparkleTex: THREE.Texture,
  weaponDisposables: Array<{ dispose: () => void }>,
  bladeStartY = 0.12,
  bladeLen = 0.9,
): LightningSystemController {
  const boltCount = mode === 'shield' ? 4 : 5;
  const segsPerBolt = 6;
  // Main path (segsPerBolt) + 1 fork branch (2 segs) per bolt = 8 segments -> 16 vertices per bolt
  const segsTotalPerBolt = segsPerBolt + 2;
  const vertsTotal = boltCount * segsTotalPerBolt * 2;

  const corePos = new Float32Array(vertsTotal * 3);
  const outerPosA = new Float32Array(vertsTotal * 3);
  const outerPosB = new Float32Array(vertsTotal * 3);
  const tipSparkPos = new Float32Array(boltCount * 3);

  const coreGeo = new THREE.BufferGeometry();
  coreGeo.setAttribute('position', new THREE.BufferAttribute(corePos, 3));
  const outerGeoA = new THREE.BufferGeometry();
  outerGeoA.setAttribute('position', new THREE.BufferAttribute(outerPosA, 3));
  const outerGeoB = new THREE.BufferGeometry();
  outerGeoB.setAttribute('position', new THREE.BufferAttribute(outerPosB, 3));
  const tipSparkGeo = new THREE.BufferGeometry();
  tipSparkGeo.setAttribute('position', new THREE.BufferAttribute(tipSparkPos, 3));

  const coreMat = new THREE.LineBasicMaterial({
    color: coreHex,
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const outerMat = new THREE.LineBasicMaterial({
    color: outerHex,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const tipSparkMat = new THREE.PointsMaterial({
    map: sparkleTex,
    color: coreHex,
    size: 0.14,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const coreLines = new THREE.LineSegments(coreGeo, coreMat);
  const outerLinesA = new THREE.LineSegments(outerGeoA, outerMat);
  const outerLinesB = new THREE.LineSegments(outerGeoB, outerMat);
  const tipSparks = new THREE.Points(tipSparkGeo, tipSparkMat);
  coreLines.frustumCulled = false;
  outerLinesA.frustumCulled = false;
  outerLinesB.frustumCulled = false;
  tipSparks.frustumCulled = false;

  parent.add(outerLinesA, outerLinesB, coreLines, tipSparks);
  weaponDisposables.push(coreGeo, outerGeoA, outerGeoB, tipSparkGeo, coreMat, outerMat, tipSparkMat);

  // Reusable polyline buffer (max 7 points per bolt)
  const ptsX = new Float32Array(segsPerBolt + 1);
  const ptsY = new Float32Array(segsPerBolt + 1);
  const ptsZ = new Float32Array(segsPerBolt + 1);

  let lastStep = -1;

  const writeSeg = (
    segIndex: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    offX: number,
    offY: number,
    offZ: number,
  ) => {
    const i0 = segIndex * 6;
    corePos[i0] = ax;
    corePos[i0 + 1] = ay;
    corePos[i0 + 2] = az;
    corePos[i0 + 3] = bx;
    corePos[i0 + 4] = by;
    corePos[i0 + 5] = bz;

    outerPosA[i0] = ax + offX;
    outerPosA[i0 + 1] = ay + offY;
    outerPosA[i0 + 2] = az + offZ;
    outerPosA[i0 + 3] = bx + offX;
    outerPosA[i0 + 4] = by + offY;
    outerPosA[i0 + 5] = bz + offZ;

    outerPosB[i0] = ax - offX;
    outerPosB[i0 + 1] = ay - offY;
    outerPosB[i0 + 2] = az - offZ;
    outerPosB[i0 + 3] = bx - offX;
    outerPosB[i0 + 4] = by - offY;
    outerPosB[i0 + 5] = bz - offZ;
  };

  return {
    update(elapsed: number): number {
      // Snap jagged electric shape ~19 times/sec for authentic crackling high-voltage feel
      const step = Math.floor(elapsed * 19);
      const flashPulse = 0.55 + 0.45 * Math.abs(Math.sin(elapsed * 29 + step * 0.7));
      coreMat.opacity = 0.72 + flashPulse * 0.28;
      outerMat.opacity = 0.65 + flashPulse * 0.3;
      tipSparkMat.opacity = 0.58 + flashPulse * 0.4;

      if (step === lastStep) return flashPulse;
      lastStep = step;

      let segCursor = 0;
      for (let b = 0; b < boltCount; b++) {
        const seedBase = step * 37.3 + b * 19.7;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        let ex = 0;
        let ey = 0;
        let ez = 0;
        let jitterAmp = 0.08;

        if (mode === 'bow') {
          if (b === 0) {
            // Crackle along full recurve bow arc (top tip -> bottom tip)
            sx = 0;
            sy = 0.48;
            sz = -0.21;
            ex = 0;
            ey = -0.48;
            ez = -0.21;
            jitterAmp = 0.095;
          } else if (b === 1) {
            // Crackle from riser outward along upper or lower limb
            const sign = step % 2 === 0 ? 1 : -1;
            sx = 0;
            sy = 0;
            sz = 0.01;
            ex = (lightningHash(seedBase + 1) - 0.5) * 0.24;
            ey = sign * (0.48 + lightningHash(seedBase + 2) * 0.14);
            ez = -0.24 + (lightningHash(seedBase + 3) - 0.5) * 0.18;
            jitterAmp = 0.085;
          } else {
            // Detached outward-discharging lightning forks leaping into the air from the bow!
            const tOrigin = (lightningHash(seedBase + 4) - 0.5) * 0.92;
            sx = 0;
            sy = tOrigin;
            sz = -0.21 * (tOrigin / 0.5) * (tOrigin / 0.5);
            const ang = lightningHash(seedBase + 5) * Math.PI * 2;
            const reach = 0.28 + lightningHash(seedBase + 6) * 0.34;
            ex = sx + Math.cos(ang) * reach;
            ey = sy + (lightningHash(seedBase + 7) - 0.5) * 0.42;
            ez = sz + Math.sin(ang) * reach;
            jitterAmp = 0.11;
          }
        } else if (mode === 'blade') {
          if (b === 0 || b === 1) {
            // Coiling electric arcs surging from hilt up to blade/staff/barrel tip
            const ang0 = lightningHash(seedBase + 1) * Math.PI * 2;
            const ang1 = ang0 + 2.4;
            sx = Math.cos(ang0) * 0.04;
            sy = bladeStartY + 0.04;
            sz = Math.sin(ang0) * 0.04;
            ex = Math.cos(ang1) * 0.05;
            ey = bladeStartY + bladeLen * (0.86 + lightningHash(seedBase + 2) * 0.18);
            ez = Math.sin(ang1) * 0.05;
            jitterAmp = 0.095;
          } else {
            // Detached high-voltage lightning bolts shooting outward off the weapon into open air!
            const tOrigin = 0.18 + lightningHash(seedBase + 3) * 0.8;
            sx = 0;
            sy = bladeStartY + bladeLen * tOrigin;
            sz = 0;
            const ang = lightningHash(seedBase + 4) * Math.PI * 2;
            const reach = 0.26 + lightningHash(seedBase + 5) * 0.36;
            ex = Math.cos(ang) * reach;
            ey = sy + (lightningHash(seedBase + 6) - 0.35) * 0.38;
            ez = Math.sin(ang) * reach;
            jitterAmp = 0.105;
          }
        } else {
          // Shield mode (oriented in YZ plane with front face toward +X)
          if (b === 0 || b === 1) {
            const a0 = lightningHash(seedBase + 1) * Math.PI * 2;
            const a1 = a0 + 1.4 + lightningHash(seedBase + 2) * 1.4;
            sx = 0.04;
            sy = Math.cos(a0) * 0.26;
            sz = Math.sin(a0) * 0.22;
            ex = 0.05;
            ey = Math.cos(a1) * 0.26;
            ez = Math.sin(a1) * 0.22;
            jitterAmp = 0.075;
          } else {
            const a0 = lightningHash(seedBase + 3) * Math.PI * 2;
            const reach = 0.24 + lightningHash(seedBase + 4) * 0.32;
            sx = 0.05;
            sy = Math.cos(a0) * 0.14;
            sz = Math.sin(a0) * 0.14;
            ex = 0.18 + lightningHash(seedBase + 5) * 0.28;
            ey = sy + Math.cos(a0) * reach;
            ez = sz + Math.sin(a0) * reach;
            jitterAmp = 0.09;
          }
        }

        for (let s = 0; s <= segsPerBolt; s++) {
          const t = s / segsPerBolt;
          const env = Math.sin(t * Math.PI); // 0 at start & end, peak mid-bolt
          const jx = (lightningHash(seedBase + s * 3.1 + 11) - 0.5) * 2 * jitterAmp * env;
          const jy = (lightningHash(seedBase + s * 3.1 + 23) - 0.5) * 2 * jitterAmp * env;
          const jz = (lightningHash(seedBase + s * 3.1 + 37) - 0.5) * 2 * jitterAmp * env;
          ptsX[s] = sx + (ex - sx) * t + jx;
          ptsY[s] = sy + (ey - sy) * t + jy;
          ptsZ[s] = sz + (ez - sz) * t + jz;
        }

        // Write main jagged segments
        const off = 0.011;
        for (let s = 0; s < segsPerBolt; s++) {
          writeSeg(
            segCursor++,
            ptsX[s],
            ptsY[s],
            ptsZ[s],
            ptsX[s + 1],
            ptsY[s + 1],
            ptsZ[s + 1],
            off,
            off * 0.6,
            -off * 0.8,
          );
        }

        // Add a sharp 2-segment fork branch splitting off mid-bolt
        const forkIdx = 2 + (b % 2);
        const fx0 = ptsX[forkIdx];
        const fy0 = ptsY[forkIdx];
        const fz0 = ptsZ[forkIdx];
        const fAng = lightningHash(seedBase + 71) * Math.PI * 2;
        const fLen = 0.14 + lightningHash(seedBase + 73) * 0.16;
        const fx1 = fx0 + Math.cos(fAng) * fLen * 0.52;
        const fy1 = fy0 + (lightningHash(seedBase + 79) - 0.5) * 0.14;
        const fz1 = fz0 + Math.sin(fAng) * fLen * 0.52;
        const fx2 = fx1 + Math.cos(fAng + 0.55) * fLen * 0.58;
        const fy2 = fy1 + (lightningHash(seedBase + 83) - 0.5) * 0.16;
        const fz2 = fz1 + Math.sin(fAng + 0.55) * fLen * 0.58;

        writeSeg(segCursor++, fx0, fy0, fz0, fx1, fy1, fz1, off * 0.8, -off * 0.5, off * 0.6);
        writeSeg(segCursor++, fx1, fy1, fz1, fx2, fy2, fz2, off * 0.6, -off * 0.4, off * 0.5);

        // Place bright discharge spark node at bolt tip
        tipSparkPos[b * 3] = ex;
        tipSparkPos[b * 3 + 1] = ey;
        tipSparkPos[b * 3 + 2] = ez;
      }

      (coreGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (outerGeoA.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (outerGeoB.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (tipSparkGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

      return flashPulse;
    },
  };
}

/**
 * Sleek, unmistakably sharp sculpted fantasy arrow oriented along +Z:
 * - Tail nock at z = -0.34, shaft center at z = 0, barbed broadhead tip at z = +0.43.
 * Keeps a razor-slim aerodynamic gem energy contour even at Lv. 45 so it never looks like a thick tube!
 */
function createSculptedArrowGroup(
  goldMat: THREE.Material,
  woodMat: THREE.Material,
  gems: SocketedGem[],
  sparkleTex: THREE.Texture,
  weaponDisposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    weaponDisposables.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    weaponDisposables.push(mat);
    return mat;
  };

  const glowProf = getWeaponGlowProfile(gems);
  const hasGemGlow = glowProf.hasGlow;
  const norm = glowProf.normalized; // 0..1
  const tipHex = hasGemGlow ? glowProf.blendedOuterHex : 0x34d399;
  const fletchHex = hasGemGlow ? glowProf.coreHex : 0xa7f3d0;

  // Slender gothic ash wooden shaft along +Z
  const shaftGeo = trackGeo(new THREE.CylinderGeometry(0.0068, 0.0078, 0.66, 7));
  shaftGeo.rotateX(Math.PI / 2);
  const shaft = new THREE.Mesh(shaftGeo, woodMat);
  shaft.castShadow = true;
  g.add(shaft);

  // Brass nock collar at rear & ferrule collar behind broadhead
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.0105, 0.0095, 0.032, 7));
  collarGeo.rotateX(Math.PI / 2);
  const nock = new THREE.Mesh(collarGeo, goldMat);
  nock.position.z = -0.335;
  const ferrule = new THREE.Mesh(collarGeo, goldMat);
  ferrule.position.z = 0.315;
  g.add(nock, ferrule);

  // 3 swept-back translucent fletching feathers at 120° around rear shaft
  const featherMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: fletchHex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  const feathers = new THREE.Mesh(trackGeo(createSweptFeatherGeometry()), featherMat);
  g.add(feathers);

  // Sculpted crossed barbed diamond broadhead pointing straight along +Z
  const tipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: hasGemGlow ? glowProf.coreHex : 0xe2e8f0,
      emissive: tipHex,
      emissiveIntensity: hasGemGlow ? 1.45 + norm * 1.65 : 0.85,
      roughness: 0.2,
      metalness: 0.65,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  const broadhead = new THREE.Mesh(trackGeo(createBarbedBroadheadGeometry()), tipMat);
  broadhead.position.z = 0.325;
  g.add(broadhead);

  // Razor-sleek aerodynamic gem energy contour hugging the shaft & glowing tip glint (never a thick tube!)
  if (hasGemGlow) {
    const auraGeo = trackGeo(
      new THREE.CylinderGeometry(0.0135 + norm * 0.0065, 0.0095 + norm * 0.004, 0.64, 8, 1, true),
    );
    auraGeo.rotateX(Math.PI / 2);
    const auraMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: glowProf.blendedOuterHex,
        transparent: true,
        opacity: 0.24 + norm * 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const shaftAura = new THREE.Mesh(auraGeo, auraMat);
    shaftAura.position.z = 0.02;
    g.add(shaftAura);

    const tipFlareMat = trackMat(
      new THREE.SpriteMaterial({
        map: sparkleTex,
        color: glowProf.coreHex,
        transparent: true,
        opacity: 0.55 + norm * 0.4,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    const tipFlare = new THREE.Sprite(tipFlareMat);
    const s = 0.11 + norm * 0.15;
    tipFlare.position.z = 0.42;
    tipFlare.scale.set(s, s, 1);
    g.add(tipFlare);
  }

  return g;
}

/**
 * Sleek Arrow carried naturally in Jotana's right hand (weapon1Mount) when walking or standing idle.
 * Gripped near its center of balance and angled comfortably forward so it never clips or looks awkward.
 */
function createHandArrowMesh(
  goldMat: THREE.Material,
  woodMat: THREE.Material,
  gems: SocketedGem[],
  sparkleTex: THREE.Texture,
  weaponDisposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const holder = new THREE.Group();
  const arrow = createSculptedArrowGroup(goldMat, woodMat, gems, sparkleTex, weaponDisposables);
  // Natural forward-angled carry grip near shaft middle
  arrow.rotation.x = 0.42;
  arrow.position.set(0, -0.02, 0.04);
  holder.add(arrow);
  return holder;
}

function createWeaponMesh(
  style: string,
  steelMat: THREE.Material,
  goldMat: THREE.Material,
  woodMat: THREE.Material,
  darkMat: THREE.Material,
  gems: SocketedGem[],
  flameTex: THREE.Texture,
  sparkleTex: THREE.Texture,
  shieldPentagramTex: THREE.Texture,
  weaponDisposables: Array<{ dispose: () => void }>,
): { group: THREE.Group; glow: WeaponGlowController | null; bowRig: BowRigController | null } {
  const g = new THREE.Group();
  let glow: WeaponGlowController | null = null;
  let bowRig: BowRigController | null = null;
  const glowProf = getWeaponGlowProfile(gems);
  const hasGlow = glowProf.hasGlow;
  const glowNorm = glowProf.normalized; // 0.05 (Lv.4) -> 1.0 (Lv.45)
  const glowPower = glowProf.intensity; // 0.22 (Lv.4) -> ~2.05 (Lv.45 SUPER MAX)

  const trackGeo = <T extends THREE.BufferGeometry>(geo: T): T => {
    weaponDisposables.push(geo);
    return geo;
  };
  const trackMat = <T extends THREE.Material>(mat: T): T => {
    weaponDisposables.push(mat);
    return mat;
  };

  if (style === 'steel_sword' || style === 'knight_greatsword' || style === 'tank_greatsword') {
    const isTankGreat = style === 'tank_greatsword';
    const isGreat = style === 'knight_greatsword' || isTankGreat;
    const gripLen = isTankGreat ? 0.33 : isGreat ? 0.27 : 0.2;
    const grip = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isTankGreat ? 0.028 : 0.022, isTankGreat ? 0.032 : 0.026, gripLen, 8)),
      isTankGreat ? darkMat : woodMat,
    );
    g.add(grip);
    const pommel = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(isTankGreat ? 0.058 : isGreat ? 0.046 : 0.036, 0)),
      goldMat,
    );
    pommel.position.y = -(gripLen * 0.5 + 0.015);
    g.add(pommel);
    const guardY = gripLen * 0.5;
    const guard = new THREE.Mesh(
      trackGeo(
        new THREE.BoxGeometry(
          isTankGreat ? 0.088 : isGreat ? 0.072 : 0.062,
          isTankGreat ? 0.068 : isGreat ? 0.054 : 0.048,
          isTankGreat ? 0.45 : isGreat ? 0.36 : 0.26,
        ),
      ),
      goldMat,
    );
    guard.position.y = guardY;
    g.add(guard);

    if (isTankGreat) {
      // Heavy stepped fortress shoulders & azure core crystal on the Tank Greatsword guard
      const guardTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.1, 0.044, 0.26)), darkMat);
      guardTrim.position.y = guardY + 0.032;
      g.add(guardTrim);
      const guardGem = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.044, 0)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0ea5e9,
            emissiveIntensity: 1.15,
            roughness: 0.2,
            metalness: 0.4,
          }),
        ),
      );
      guardGem.scale.set(1.15, 1.0, 0.75);
      guardGem.position.y = guardY + 0.012;
      g.add(guardGem);
    }

    const bladeLen = isTankGreat ? 1.16 : isGreat ? 0.92 : 0.7;
    const blade = new THREE.Mesh(
      trackGeo(
        new THREE.BoxGeometry(
          isTankGreat ? 0.06 : isGreat ? 0.046 : 0.036,
          bladeLen,
          isTankGreat ? 0.215 : isGreat ? 0.148 : 0.1,
        ),
      ),
      steelMat,
    );
    blade.position.y = guardY + bladeLen * 0.5;
    blade.castShadow = true;
    g.add(blade);
    const fuller = new THREE.Mesh(
      trackGeo(
        new THREE.BoxGeometry(
          isTankGreat ? 0.07 : isGreat ? 0.054 : 0.042,
          bladeLen * 0.82,
          isTankGreat ? 0.088 : isGreat ? 0.054 : 0.038,
        ),
      ),
      isTankGreat
        ? trackMat(
            new THREE.MeshStandardMaterial({
              color: 0x38bdf8,
              emissive: 0x0284c7,
              emissiveIntensity: 1.05,
              roughness: 0.25,
              metalness: 0.55,
            }),
          )
        : isGreat
          ? trackMat(
              new THREE.MeshStandardMaterial({
                color: 0xe11d48,
                emissive: 0x9f1239,
                emissiveIntensity: 0.9,
                roughness: 0.3,
                metalness: 0.6,
              }),
            )
          : darkMat,
    );
    fuller.position.y = blade.position.y - 0.03;
    g.add(fuller);
    const tip = new THREE.Mesh(
      trackGeo(
        new THREE.ConeGeometry(
          isTankGreat ? 0.145 : isGreat ? 0.098 : 0.068,
          isTankGreat ? 0.29 : isGreat ? 0.24 : 0.17,
          4,
        ),
      ),
      steelMat,
    );
    tip.rotation.y = Math.PI / 4;
    tip.scale.set(0.52, 1, 1.06);
    tip.position.y = blade.position.y + bladeLen * 0.5 + (isTankGreat ? 0.14 : isGreat ? 0.115 : 0.082);
    g.add(tip);
    // Natural forward combat cant (~39° from hand axis) so cutting edge faces forward & blade clears Elid's face
    g.rotation.x = 0.68;
  } else if (style === 'shadow_dagger') {
    const grip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.02, 0.14, 8)), darkMat);
    g.add(grip);
    const pommel = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.024, 0)), goldMat);
    pommel.position.y = -0.08;
    g.add(pommel);
    const guard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.028, 0.15)), goldMat);
    guard.position.y = 0.08;
    g.add(guard);
    const blade = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.038, 0.41, 4)), darkMat);
    blade.position.y = 0.295;
    blade.castShadow = true;
    g.add(blade);
    g.rotation.x = 0.68;
  } else if (style === 'archer_bow') {
    // Two-handed Recurve Gothic Longbow held in LEFT hand (weapon2Mount)
    // Natural frame: Y = vertical bow axis, +Z = forward belly, -Z = backward draw string.
    // Rotated +PI/2 around X so when left arm extends forward (rx = -PI/2), bow stands upright!
    const bowFrame = new THREE.Group();
    bowFrame.rotation.x = Math.PI / 2;
    g.add(bowFrame);

    // Ornate central hand grip riser
    const gripWrap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 10)),
      goldMat,
    );
    gripWrap.castShadow = true;
    bowFrame.add(gripWrap);

    // Upper & lower curved recurve limbs with flex pivots
    const upperLimbPivot = new THREE.Group();
    upperLimbPivot.position.set(0, 0.06, 0);
    bowFrame.add(upperLimbPivot);

    const lowerLimbPivot = new THREE.Group();
    lowerLimbPivot.position.set(0, -0.06, 0);
    bowFrame.add(lowerLimbPivot);

    // Optional full-bow glowing energy sheath materials scaling progressively from Lv. 4 up to Lv. 45 SUPER MAX!
    // Uses the true combined color of all socketed gems (e.g. 1x Agility = pure Blue; Agility+Strength+HP = combined Blue+Red+Green!)
    const limbSheathMat = hasGlow
      ? trackMat(
          new THREE.MeshBasicMaterial({
            color: glowProf.blendedOuterHex,
            transparent: true,
            opacity: Math.min(0.76, 0.2 + glowPower * 0.3),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        )
      : null;
    const limbSecondaryMat =
      hasGlow && glowProf.tier >= 3
        ? trackMat(
            new THREE.MeshBasicMaterial({
              color: glowProf.blendedOuterHex,
              transparent: true,
              opacity: glowProf.tier === 4 ? 0.56 : 0.34,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              toneMapped: false,
            }),
          )
        : null;
    const limbCoreMat = hasGlow
      ? trackMat(
          new THREE.MeshBasicMaterial({
            color: glowProf.coreHex,
            transparent: true,
            opacity: Math.min(0.62, 0.14 + glowPower * 0.22),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        )
      : null;

    if (limbSheathMat) {
      const gripAura = new THREE.Mesh(
        trackGeo(
          new THREE.CylinderGeometry(
            0.042 + glowNorm * 0.04,
            0.042 + glowNorm * 0.04,
            0.22 + glowNorm * 0.05,
            10,
          ),
        ),
        limbSheathMat,
      );
      bowFrame.add(gripAura);
    }

    const tipFlares: THREE.Sprite[] = [];
    const tipOuterFlares: THREE.Sprite[] = [];

    const buildLimb = (pivot: THREE.Group, dirY: 1 | -1) => {
      const segA = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.017, 0.024, 0.28, 8)),
        woodMat,
      );
      segA.position.set(0, dirY * 0.12, -0.045);
      segA.rotation.x = dirY * -0.34;
      segA.castShadow = true;
      pivot.add(segA);

      const segB = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.011, 0.017, 0.26, 8)),
        woodMat,
      );
      segB.position.set(0, dirY * 0.34, -0.155);
      segB.rotation.x = dirY * -0.62;
      segB.castShadow = true;
      pivot.add(segB);

      const tipCap = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.018, 0.065, 6)),
        goldMat,
      );
      tipCap.position.set(0, dirY * 0.455, -0.22);
      tipCap.rotation.x = dirY === 1 ? -0.45 : Math.PI + 0.45;
      pivot.add(tipCap);

      // Translucent multi-layer plasma aura hugging the entire curved limb from riser to tip!
      if (limbSheathMat && limbCoreMat) {
        const pad = 0.016 + glowNorm * 0.044;
        const glowSegA = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.017 + pad, 0.024 + pad, 0.32, 8)),
          limbSheathMat,
        );
        glowSegA.position.copy(segA.position);
        glowSegA.rotation.copy(segA.rotation);
        pivot.add(glowSegA);

        const glowSegB = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.012 + pad, 0.018 + pad, 0.31, 8)),
          limbSheathMat,
        );
        glowSegB.position.copy(segB.position);
        glowSegB.rotation.copy(segB.rotation);
        pivot.add(glowSegB);

        const coreSegA = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.023 + pad * 0.36, 0.029 + pad * 0.36, 0.29, 8)),
          limbCoreMat,
        );
        coreSegA.position.copy(segA.position);
        coreSegA.rotation.copy(segA.rotation);
        pivot.add(coreSegA);

        const coreSegB = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.017 + pad * 0.36, 0.023 + pad * 0.36, 0.28, 8)),
          limbCoreMat,
        );
        coreSegB.position.copy(segB.position);
        coreSegB.rotation.copy(segB.rotation);
        pivot.add(coreSegB);

        // Tier 3..4 (Lv. 30..45): wide secondary-gem prismatic outer envelope around both limbs!
        if (limbSecondaryMat) {
          const widePad = pad * 1.65;
          const secSegA = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.018 + widePad, 0.025 + widePad, 0.34, 8)),
            limbSecondaryMat,
          );
          secSegA.position.copy(segA.position);
          secSegA.rotation.copy(segA.rotation);
          pivot.add(secSegA);

          const secSegB = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.014 + widePad, 0.02 + widePad, 0.33, 8)),
            limbSecondaryMat,
          );
          secSegB.position.copy(segB.position);
          secSegB.rotation.copy(segB.rotation);
          pivot.add(secSegB);
        }

        // Luminous limb-tip starburst flare
        const tipFlareMat = trackMat(
          new THREE.SpriteMaterial({
            map: sparkleTex,
            color: glowProf.coreHex,
            transparent: true,
            opacity: Math.min(1, 0.4 + glowPower * 0.34),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        const tipFlare = new THREE.Sprite(tipFlareMat);
        tipFlare.position.set(0, dirY * 0.46, -0.22);
        const ts = 0.18 + glowPower * 0.24;
        tipFlare.scale.set(ts, ts, 1);
        pivot.add(tipFlare);
        tipFlares.push(tipFlare);

        if (glowProf.tier >= 3) {
          const outerTipMat = trackMat(
            new THREE.SpriteMaterial({
              map: sparkleTex,
              color: glowProf.blendedOuterHex,
              transparent: true,
              opacity: glowProf.tier === 4 ? 0.85 : 0.55,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              toneMapped: false,
            }),
          );
          const outerTip = new THREE.Sprite(outerTipMat);
          outerTip.position.set(0, dirY * 0.46, -0.22);
          outerTip.scale.set(ts * 1.65, ts * 1.65, 1);
          pivot.add(outerTip);
          tipOuterFlares.push(outerTip);
        }
      }
    };
    buildLimb(upperLimbPivot, 1);
    buildLimb(lowerLimbPivot, -1);

    // Dynamic 2-segment glowing bowstring + nock node that stretches into a V when drawn!
    const stringColor = hasGlow ? glowProf.coreHex : 0x6ee7b7;
    const stringMat = trackMat(
      new THREE.MeshBasicMaterial({ color: stringColor, toneMapped: false }),
    );
    const strSegGeo = trackGeo(new THREE.CylinderGeometry(0.0052 + glowNorm * 0.003, 0.0052 + glowNorm * 0.003, 1, 6));
    const upperString = new THREE.Mesh(strSegGeo, stringMat);
    const lowerString = new THREE.Mesh(strSegGeo, stringMat);
    bowFrame.add(upperString, lowerString);

    const nockNode = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.015 + glowNorm * 0.009, 8, 8)),
      stringMat,
    );
    bowFrame.add(nockNode);

    // Sleek arrow nocked dead-straight onto the bowstring inside bowFrame during aim & draw!
    // Slides directly with nockPos along +Z so tip always aligns perfectly through the bow riser!
    const nockedArrow = createSculptedArrowGroup(
      goldMat,
      woodMat,
      gems,
      sparkleTex,
      weaponDisposables,
    );
    nockedArrow.visible = false;
    bowFrame.add(nockedArrow);

    const restStringZ = -0.215;
    const topTipPos = new THREE.Vector3(0, 0.505, restStringZ);
    const botTipPos = new THREE.Vector3(0, -0.505, restStringZ);
    const nockPos = new THREE.Vector3(0, 0, restStringZ);

    const updateBowState = (drawAmount: number, showNockedArrow: boolean) => {
      const clamped = THREE.MathUtils.clamp(drawAmount, -0.12, 1.15);
      // Flex limbs slightly back under string tension
      const flex = Math.max(0, clamped) * 0.14;
      upperLimbPivot.rotation.x = -flex;
      lowerLimbPivot.rotation.x = flex;

      const tipY = 0.505 - Math.max(0, clamped) * 0.032;
      const tipZ = restStringZ - Math.max(0, clamped) * 0.045;
      topTipPos.set(0, tipY, tipZ);
      botTipPos.set(0, -tipY, tipZ);
      nockPos.set(0, 0, restStringZ - clamped * 0.34);
      nockNode.position.copy(nockPos);

      // Position nocked arrow directly on the bowstring nock pointing straight forward (+Z)
      nockedArrow.visible = showNockedArrow;
      nockedArrow.position.set(0.018, 0.01, nockPos.z + 0.34);

      // Position & orient upper string half (topTip -> nock)
      _bowSegVec.subVectors(nockPos, topTipPos);
      const upperLen = Math.max(0.05, _bowSegVec.length());
      upperString.position.copy(topTipPos).addScaledVector(_bowSegVec, 0.5);
      upperString.scale.set(1, upperLen, 1);
      upperString.quaternion.setFromUnitVectors(_bowUpAxis, _bowSegVec.normalize());

      // Position & orient lower string half (botTip -> nock)
      _bowSegVec.subVectors(nockPos, botTipPos);
      const lowerLen = Math.max(0.05, _bowSegVec.length());
      lowerString.position.copy(botTipPos).addScaledVector(_bowSegVec, 0.5);
      lowerString.scale.set(1, lowerLen, 1);
      lowerString.quaternion.setFromUnitVectors(_bowUpAxis, _bowSegVec.normalize());
    };
    updateBowState(0, false);
    bowRig = { setDrawState: updateBowState };

    // Dedicated Full-Bow Lv. 4..45 Gem Glow Aura (true combined multi-gem color + super-intense mythic overdrive at Lv. 45!)
    if (hasGlow) {
      const auraPlaneGeo = trackGeo(
        new THREE.PlaneGeometry(0.32 + glowPower * 0.34, 1.24 + glowPower * 0.36),
      );
      const baseBowOp = Math.min(0.84, 0.24 + glowPower * 0.32);
      const bowAuraMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: flameTex,
          color: glowProf.blendedOuterHex,
          transparent: true,
          opacity: baseBowOp,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const bowAuraA = new THREE.Mesh(auraPlaneGeo, bowAuraMat);
      bowAuraA.position.set(0, 0, -0.09);
      const bowAuraB = new THREE.Mesh(auraPlaneGeo, bowAuraMat);
      bowAuraB.position.set(0, 0, -0.09);
      bowAuraB.rotation.y = Math.PI / 2;
      bowFrame.add(bowAuraA, bowAuraB);

      // Tier 3..4 (Lv. 30..45): Second diagonal flame curtain blending the combined color & harmonic gem tint!
      let secAuraMat: THREE.MeshBasicMaterial | null = null;
      const baseSecOp = glowProf.tier === 4 ? 0.62 : 0.38;
      if (glowProf.tier >= 3) {
        const secPlaneGeo = trackGeo(
          new THREE.PlaneGeometry(0.42 + glowPower * 0.38, 1.38 + glowPower * 0.34),
        );
        secAuraMat = trackMat(
          new THREE.MeshBasicMaterial({
            map: flameTex,
            color: glowProf.blendedOuterHex,
            transparent: true,
            opacity: baseSecOp,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        const secA = new THREE.Mesh(secPlaneGeo, secAuraMat);
        secA.position.set(0, 0, -0.09);
        secA.rotation.y = Math.PI / 4;
        const secB = new THREE.Mesh(secPlaneGeo, secAuraMat);
        secB.position.set(0, 0, -0.09);
        secB.rotation.y = -Math.PI / 4;
        bowFrame.add(secA, secB);
      }

      // Blazing riser starburst
      const bowFlareMat = trackMat(
        new THREE.SpriteMaterial({
          map: sparkleTex,
          color: glowProf.coreHex,
          transparent: true,
          opacity: Math.min(1, 0.36 + glowPower * 0.36),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const bowFlare = new THREE.Sprite(bowFlareMat);
      const baseBowFlare = 0.28 + glowPower * 0.34;
      bowFlare.scale.set(baseBowFlare, baseBowFlare, 1);
      bowFrame.add(bowFlare);

      // Tier 3..4 (Lv. 30..45): Orbiting mythic energy halo rings around the bow riser!
      const orbitRings: THREE.Mesh[] = [];
      if (glowProf.tier >= 3) {
        const ringA = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.2 + glowNorm * 0.14, 0.012 + glowNorm * 0.01, 8, 28)),
          trackMat(
            new THREE.MeshBasicMaterial({
              color: glowProf.blendedOuterHex,
              transparent: true,
              opacity: glowProf.tier === 4 ? 0.84 : 0.55,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              toneMapped: false,
            }),
          ),
        );
        ringA.position.set(0, 0, -0.04);
        bowFrame.add(ringA);
        orbitRings.push(ringA);

        if (glowProf.tier === 4) {
          const ringB = new THREE.Mesh(
            trackGeo(new THREE.TorusGeometry(0.32, 0.016, 8, 32)),
            trackMat(
              new THREE.MeshBasicMaterial({
                color: glowProf.coreHex,
                transparent: true,
                opacity: 0.78,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                toneMapped: false,
              }),
            ),
          );
          ringB.position.set(0, 0, -0.06);
          bowFrame.add(ringB);
          orbitRings.push(ringB);
        }
      }

      // Dynamic colored rim light in the true combined multi-gem color!
      let bowLight: THREE.PointLight | null = null;
      const baseBowLightInt = 0.55 + glowPower * 2.15;
      if (glowProf.totalLevel >= 5) {
        bowLight = new THREE.PointLight(
          glowProf.blendedOuterHex,
          baseBowLightInt,
          3.0 + glowPower * 3.2,
          1.6,
        );
        bowLight.position.set(0, 0, -0.08);
        bowFrame.add(bowLight);
      }

      // Primary blazing ember stream hugging the recurve bow curve
      const bowSparkCount = Math.round(14 + glowNorm * 34);
      const bowSparkPos = new Float32Array(bowSparkCount * 3);
      const bowSparkSeeds = new Float32Array(bowSparkCount);
      for (let i = 0; i < bowSparkCount; i++) bowSparkSeeds[i] = i / bowSparkCount;
      const bowSparkGeo = trackGeo(new THREE.BufferGeometry());
      bowSparkGeo.setAttribute('position', new THREE.BufferAttribute(bowSparkPos, 3));
      const bowSparkMat = trackMat(
        new THREE.PointsMaterial({
          map: sparkleTex,
          color: glowProf.coreHex,
          size: 0.08 + glowPower * 0.09,
          transparent: true,
          opacity: Math.min(1, 0.54 + glowPower * 0.28),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const bowSparks = new THREE.Points(bowSparkGeo, bowSparkMat);
      bowSparks.frustumCulled = false;
      bowFrame.add(bowSparks);

      // Tier 2..4: Extra colored spark swarm in 2nd/3rd gem hues swirling wider around the bow!
      let extraSparkGeo: THREE.BufferGeometry | null = null;
      const extraSparkCount = glowProf.tier >= 2 ? Math.round(10 + glowNorm * 26) : 0;
      const extraSparkSeeds = new Float32Array(extraSparkCount);
      if (extraSparkCount > 0) {
        const extraPos = new Float32Array(extraSparkCount * 3);
        for (let i = 0; i < extraSparkCount; i++) extraSparkSeeds[i] = i / extraSparkCount;
        extraSparkGeo = trackGeo(new THREE.BufferGeometry());
        extraSparkGeo.setAttribute('position', new THREE.BufferAttribute(extraPos, 3));
        const extraMat = trackMat(
          new THREE.PointsMaterial({
            map: sparkleTex,
            color: glowProf.blendedOuterHex,
            size: 0.095 + glowNorm * 0.12,
            transparent: true,
            opacity: Math.min(0.95, 0.48 + glowNorm * 0.45),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        const extraSparks = new THREE.Points(extraSparkGeo, extraMat);
        extraSparks.frustumCulled = false;
        bowFrame.add(extraSparks);
      }

      // Tier 4 (Nv. 45 MÁX): Crackling electric lightning arcs leaping off the recurve bow!
      const bowLightning =
        glowProf.tier === 4
          ? createWeaponLightningSystem(
              bowFrame,
              'bow',
              glowProf.blendedOuterHex,
              glowProf.coreHex,
              sparkleTex,
              weaponDisposables,
            )
          : null;

      const baseTipFlare = 0.18 + glowPower * 0.24;
      const baseSheathOp = Math.min(0.76, 0.2 + glowPower * 0.3);
      glow = {
        update(elapsed: number) {
          const pulse = Math.sin(elapsed * 12.5) * 0.09 + Math.sin(elapsed * 21.5) * 0.045;
          const lightningSurge = bowLightning ? bowLightning.update(elapsed) : 0;
          bowAuraMat.opacity = THREE.MathUtils.clamp(baseBowOp + pulse, 0.2, 0.92);
          if (secAuraMat) {
            secAuraMat.opacity = THREE.MathUtils.clamp(
              baseSecOp + Math.cos(elapsed * 14.5) * 0.12,
              0.24,
              0.82,
            );
          }
          if (limbSheathMat) {
            limbSheathMat.opacity = THREE.MathUtils.clamp(baseSheathOp + pulse * 0.9, 0.18, 0.84);
          }
          const s = baseBowFlare * (1 + pulse * 1.15);
          bowFlare.scale.set(s, s, 1);
          const ts = baseTipFlare * (1 + pulse * 1.3);
          for (let i = 0; i < tipFlares.length; i++) {
            tipFlares[i].scale.set(ts, ts, 1);
          }
          for (let i = 0; i < tipOuterFlares.length; i++) {
            tipOuterFlares[i].scale.set(ts * 1.65, ts * 1.65, 1);
          }
          if (orbitRings[0]) {
            orbitRings[0].rotation.set(elapsed * 2.4, elapsed * 3.1, elapsed * 1.6);
          }
          if (orbitRings[1]) {
            orbitRings[1].rotation.set(-elapsed * 2.8, elapsed * 2.1, -elapsed * 3.4);
          }
          if (bowLight) {
            bowLight.intensity = baseBowLightInt * (1 + pulse * 0.95 + lightningSurge * 0.28);
          }

          const attr = bowSparkGeo.attributes.position as THREE.BufferAttribute;
          const speedMul = 0.72 + glowNorm * 0.85;
          for (let i = 0; i < bowSparkCount; i++) {
            const t = (bowSparkSeeds[i] + elapsed * speedMul) % 1;
            const centered = (t - 0.5) * 2;
            const y = centered * 0.56;
            const curveZ = -0.22 * centered * centered;
            const ang = bowSparkSeeds[i] * Math.PI * 10 + elapsed * (3.2 + glowNorm * 2.4);
            const r = 0.045 + Math.sin(t * Math.PI) * (0.065 + glowNorm * 0.13);
            attr.setXYZ(i, Math.cos(ang) * r, y, curveZ + Math.sin(ang) * r);
          }
          attr.needsUpdate = true;

          if (extraSparkGeo) {
            const eAttr = extraSparkGeo.attributes.position as THREE.BufferAttribute;
            for (let i = 0; i < extraSparkCount; i++) {
              const t = (extraSparkSeeds[i] + elapsed * (0.95 + glowNorm * 0.6)) % 1;
              const centered = (t - 0.5) * 2;
              const y = centered * 0.62;
              const curveZ = -0.2 * centered * centered;
              const ang = -extraSparkSeeds[i] * Math.PI * 12 - elapsed * 4.5;
              const r = 0.09 + Math.sin(t * Math.PI) * (0.1 + glowNorm * 0.15);
              eAttr.setXYZ(i, Math.cos(ang) * r, y, curveZ + Math.sin(ang) * r);
            }
            eAttr.needsUpdate = true;
          }
        },
      };
    }
  } else if (style === 'mage_staff') {
    // Tall Arcane Staff gripped RIGHT IN THE MIDDLE (y = 0) like a true mage staff, NOT at the bottom like a sword!
    const shaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.021, 0.023, 1.52, 10)),
      darkMat,
    );
    shaft.position.y = 0;
    shaft.castShadow = true;
    g.add(shaft);

    // Ornate central grip wrap & twin gold rings right around Elid's hand (y = 0)
    const centerGrip = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.027, 0.027, 0.22, 10)),
      woodMat,
    );
    centerGrip.position.y = 0;
    g.add(centerGrip);
    [-0.115, 0.115].forEach((ry) => {
      const band = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.029, 0.007, 6, 12)),
        goldMat,
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = ry;
      g.add(band);
    });

    // Ornate pointed gold butt-cap at bottom of staff (y = -0.78)
    const buttCap = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.028, 0.09, 8)),
      goldMat,
    );
    buttCap.rotation.x = Math.PI;
    buttCap.position.y = -0.79;
    g.add(buttCap);

    // Upper arcane collar & twin gothic crescent prongs cradling the floating crystal (y = +0.85)
    const topBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.036, 0.024, 0.075, 10)),
      goldMat,
    );
    topBand.position.y = 0.74;
    g.add(topBand);

    const collar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.115, 0.018, 8, 20)),
      goldMat,
    );
    collar.position.y = 0.87;
    g.add(collar);

    const orbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe879f9,
        emissive: 0xa855f7,
        emissiveIntensity: 1.8,
        roughness: 0.15,
        metalness: 0.25,
        toneMapped: false,
      }),
    );
    const crystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.082, 0)), orbMat);
    crystal.position.y = 0.87;
    g.add(crystal);

    // Subtle counter-tilt so the staff stands tall and upright in Elid's hand (not sticking forward like a sword!)
    g.rotation.x = 0.36;
  } else if (style === 'gunner_rifle') {
    // Gothic Runic Revolver-Carbine / Pistol-Rifle:
    // +Y = forward along barrel, +Z = TOP (sights/scope/hammer), -Z = BOTTOM (pistol grip/trigger guard)
    // Origin (0,0,0) = center of pistol grip where Elid's palm wraps cleanly!
    const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.052, 0.145)), woodMat);
    grip.position.set(0, -0.018, -0.068);
    grip.rotation.x = -0.34;
    grip.castShadow = true;
    g.add(grip);

    const gripPommel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.058, 0.022)), goldMat);
    gripPommel.position.set(0, -0.042, -0.14);
    gripPommel.rotation.x = -0.34;
    g.add(gripPommel);

    // Compact sleek carbine buttstock behind the grip (doubles cleanly for 2-handed & 1-handed firing!)
    const stockNeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.18, 0.052)), woodMat);
    stockNeck.position.set(0, -0.105, -0.008);
    stockNeck.rotation.x = 0.12;
    stockNeck.castShadow = true;
    g.add(stockNeck);

    const buttPlate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.022, 0.095)), goldMat);
    buttPlate.position.set(0, -0.195, -0.022);
    g.add(buttPlate);

    // Curved gold trigger guard loop & curved trigger underneath receiver
    const triggerGuard = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.038, 0.006, 6, 14, Math.PI * 1.15)),
      goldMat,
    );
    triggerGuard.rotation.y = Math.PI / 2;
    triggerGuard.rotation.z = -Math.PI * 0.56;
    triggerGuard.position.set(0, 0.072, -0.024);
    g.add(triggerGuard);

    const trigger = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.009, 0.012, 0.036)), goldMat);
    trigger.position.set(0, 0.062, -0.028);
    trigger.rotation.x = 0.35;
    g.add(trigger);

    // Sculpted dark gunmetal frame & steel top slide housing
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.052, 0.28, 0.066)), darkMat);
    frame.position.set(0, 0.13, 0.024);
    frame.castShadow = true;
    g.add(frame);

    const topSlide = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.29, 0.024)), steelMat);
    topSlide.position.set(0, 0.135, 0.056);
    g.add(topSlide);

    // Rear cocked hammer on top-back of receiver
    const hammer = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.04, 0.042)), goldMat);
    hammer.position.set(0, -0.012, 0.062);
    hammer.rotation.x = -0.52;
    g.add(hammer);

    // Revolving 6-chamber engraved gold runic drum cylinder with glowing rune core!
    const drum = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.105, 8)),
      goldMat,
    );
    drum.position.set(0, 0.125, 0.026);
    drum.castShadow = true;
    g.add(drum);

    const drumGlowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: hasGlow ? glowProf.blendedOuterHex : 0xfbbf24,
        emissive: hasGlow ? glowProf.blendedOuterHex : 0xf59e0b,
        emissiveIntensity: 1.65,
        roughness: 0.2,
        toneMapped: false,
      }),
    );
    const drumRuneRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.04, 0.006, 6, 16)),
      drumGlowMat,
    );
    drumRuneRing.rotation.x = Math.PI / 2;
    drumRuneRing.position.set(0, 0.125, 0.026);
    g.add(drumRuneRing);

    // Sleek carved walnut foregrip beneath barrel for 2-handed shot #1 support
    const foregrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.19, 0.044)), woodMat);
    foregrip.position.set(0, 0.35, 0.002);
    foregrip.castShadow = true;
    g.add(foregrip);

    // Long slender upper cylindrical steel barrel & lower ejection/gas tube
    const barrel = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.017, 0.021, 0.49, 12)),
      steelMat,
    );
    barrel.position.set(0, 0.48, 0.038);
    barrel.castShadow = true;
    g.add(barrel);

    const underRod = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 8)),
      darkMat,
    );
    underRod.position.set(0, 0.44, 0.012);
    g.add(underRod);

    // Twin barrel clamp rings + flared gold muzzle brake + front blade iron sight
    [0.44, 0.62].forEach((by) => {
      const clamp = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.022, 0.005, 6, 12)), goldMat);
      clamp.rotation.x = Math.PI / 2;
      clamp.position.set(0, by, 0.036);
      g.add(clamp);
    });

    const muzzle = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.027, 0.021, 0.052, 12)),
      goldMat,
    );
    muzzle.position.set(0, 0.71, 0.038);
    g.add(muzzle);

    const frontSight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.008, 0.028, 0.028)), goldMat);
    frontSight.position.set(0, 0.68, 0.066);
    g.add(frontSight);

    // Top runic optical scope mounted cleanly on twin brackets (+Z = TOP!)
    const scopeTube = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.016, 0.02, 0.21, 10)),
      darkMat,
    );
    scopeTube.position.set(0, 0.16, 0.095);
    g.add(scopeTube);
    [0.08, 0.22].forEach((sy) => {
      const mount = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.014, 0.016, 0.036)), goldMat);
      mount.position.set(0, sy, 0.072);
      g.add(mount);
    });
    const scopeLens = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.017, 0.017, 0.012, 10)),
      drumGlowMat,
    );
    scopeLens.position.set(0, 0.265, 0.095);
    g.add(scopeLens);
  } else if (style === 'tank_tower_shield') {
    // Heavy Gothic Tower Shield with Cyan Core & Gold Cross
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.055, 0.62, 0.4)), darkMat);
    body.castShadow = true;
    g.add(body);
    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.56, 0.06)), goldMat);
    g.add(trim);
    const cross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.065, 0.06, 0.34)), goldMat);
    cross.position.y = 0.06;
    g.add(cross);
    const core = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.075, 0)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 1.4,
          roughness: 0.2,
          toneMapped: false,
        }),
      ),
    );
    core.position.set(0.04, 0.06, 0);
    g.add(core);
  } else {
    const shieldBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.04, 14)),
      woodMat,
    );
    shieldBase.rotation.z = Math.PI / 2;
    shieldBase.castShadow = true;
    g.add(shieldBase);
    const boss = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 10, 10)), steelMat);
    boss.position.x = 0.024;
    g.add(boss);
    const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.22, 0.018, 8, 18)), goldMat);
    rim.rotation.y = Math.PI / 2;
    g.add(rim);
  }

  // Blazing RPG Lv. 4..45 Weapon Glow VFX (progressive mythic aura up to SUPER INTENSE Lv. 45 while keeping blade legible!)
  if (hasGlow && style !== 'archer_bow') {
    const isLongWeapon =
      style === 'steel_sword' ||
      style === 'knight_greatsword' ||
      style === 'tank_greatsword' ||
      style === 'shadow_dagger' ||
      style === 'mage_staff' ||
      style === 'gunner_rifle';
    if (isLongWeapon) {
      const isSword =
        style === 'steel_sword' ||
        style === 'knight_greatsword' ||
        style === 'tank_greatsword' ||
        style === 'mage_staff' ||
        style === 'gunner_rifle';
      const baseLen =
        style === 'mage_staff'
          ? 1.15
          : style === 'tank_greatsword'
            ? 1.3
            : style === 'knight_greatsword'
              ? 1.06
              : style === 'gunner_rifle'
                ? 0.54
                : isSword
                  ? 0.84
                  : 0.46;
      const startY =
        style === 'mage_staff'
          ? -0.45
          : style === 'gunner_rifle'
            ? 0.14
            : isSword
              ? 0.1
              : 0.075;
      const auraLen = baseLen * (1.06 + glowPower * (style === 'gunner_rifle' ? 0.34 : 0.62));
      const auraWidth =
        style === 'gunner_rifle'
          ? 0.155 * (0.82 + glowPower * 0.88)
          : style === 'tank_greatsword'
            ? 0.3 * (0.86 + glowPower * 1.38)
            : (isSword ? 0.24 : 0.17) * (0.86 + glowPower * 1.38);

      // 1. Dramatic crossed outer roaring flame fins (true combined multi-gem color!)
      const outerPlaneGeo = trackGeo(new THREE.PlaneGeometry(auraWidth, auraLen));
      const baseOuterOp = Math.min(0.86, 0.28 + glowPower * 0.32);
      const outerPlaneMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: flameTex,
          color: glowProf.blendedOuterHex,
          transparent: true,
          opacity: baseOuterOp,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const outerFinA = new THREE.Mesh(outerPlaneGeo, outerPlaneMat);
      outerFinA.position.y = startY + auraLen * 0.48;
      const outerFinB = new THREE.Mesh(outerPlaneGeo, outerPlaneMat);
      outerFinB.position.y = startY + auraLen * 0.48;
      outerFinB.rotation.y = Math.PI / 2;
      g.add(outerFinA, outerFinB);

      // 2. Vibrant inner plasma core veil (hollowed flame keeps metallic sword semi-visible)
      const innerPlaneGeo = trackGeo(new THREE.PlaneGeometry(auraWidth * 0.68, auraLen * 0.96));
      const baseInnerOp = Math.min(0.56, 0.16 + glowPower * 0.2);
      const innerPlaneMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: flameTex,
          color: glowProf.coreHex,
          transparent: true,
          opacity: baseInnerOp,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const innerFinA = new THREE.Mesh(innerPlaneGeo, innerPlaneMat);
      innerFinA.position.y = startY + auraLen * 0.47;
      innerFinA.rotation.y = Math.PI / 4;
      const innerFinB = new THREE.Mesh(innerPlaneGeo, innerPlaneMat);
      innerFinB.position.y = startY + auraLen * 0.47;
      innerFinB.rotation.y = -Math.PI / 4;
      g.add(innerFinA, innerFinB);

      // 2B. Tier 3..4 (Lv. 30..45): Wide combined-color secondary flame veil!
      let secFinMat: THREE.MeshBasicMaterial | null = null;
      const baseSecFinOp = glowProf.tier === 4 ? 0.62 : 0.36;
      let secFinA: THREE.Mesh | null = null;
      let secFinB: THREE.Mesh | null = null;
      if (glowProf.tier >= 3) {
        const secGeo = trackGeo(new THREE.PlaneGeometry(auraWidth * 1.32, auraLen * 1.08));
        secFinMat = trackMat(
          new THREE.MeshBasicMaterial({
            map: flameTex,
            color: glowProf.blendedOuterHex,
            transparent: true,
            opacity: baseSecFinOp,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        secFinA = new THREE.Mesh(secGeo, secFinMat);
        secFinA.position.y = startY + auraLen * 0.5;
        secFinA.rotation.y = Math.PI / 6;
        secFinB = new THREE.Mesh(secGeo, secFinMat);
        secFinB.position.y = startY + auraLen * 0.5;
        secFinB.rotation.y = -Math.PI / 3;
        g.add(secFinA, secFinB);
      }

      // 3. Blazing hilt & blade-tip energy starbursts
      const hiltFlareMat = trackMat(
        new THREE.SpriteMaterial({
          map: sparkleTex,
          color: glowProf.coreHex,
          transparent: true,
          opacity: Math.min(1, 0.34 + glowPower * 0.36),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const hiltFlare = new THREE.Sprite(hiltFlareMat);
      const baseFlareSize = (isSword ? 0.26 : 0.19) * (0.82 + glowPower * 0.96);
      hiltFlare.position.y = startY + 0.06;
      hiltFlare.scale.set(baseFlareSize, baseFlareSize, 1);
      g.add(hiltFlare);

      let tipFlare: THREE.Sprite | null = null;
      if (glowProf.tier >= 2) {
        const tipFlareMat = trackMat(
          new THREE.SpriteMaterial({
            map: sparkleTex,
            color: glowProf.blendedOuterHex,
            transparent: true,
            opacity: Math.min(1, 0.45 + glowNorm * 0.52),
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        tipFlare = new THREE.Sprite(tipFlareMat);
        tipFlare.position.y = startY + auraLen * 0.92;
        tipFlare.scale.set(baseFlareSize * 0.85, baseFlareSize * 0.85, 1);
        g.add(tipFlare);
      }

      // 3B. Tier 3..4 (Lv. 30..45): Orbiting mythic energy rings spiraling around the weapon!
      const bladeRings: THREE.Mesh[] = [];
      if (glowProf.tier >= 3) {
        const r1 = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.14 + glowNorm * 0.09, 0.011 + glowNorm * 0.008, 8, 24)),
          trackMat(
            new THREE.MeshBasicMaterial({
              color: glowProf.blendedOuterHex,
              transparent: true,
              opacity: glowProf.tier === 4 ? 0.82 : 0.52,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              toneMapped: false,
            }),
          ),
        );
        r1.position.y = startY + auraLen * 0.32;
        g.add(r1);
        bladeRings.push(r1);

        if (glowProf.tier === 4) {
          const r2 = new THREE.Mesh(
            trackGeo(new THREE.TorusGeometry(0.24, 0.014, 8, 28)),
            trackMat(
              new THREE.MeshBasicMaterial({
                color: glowProf.coreHex,
                transparent: true,
                opacity: 0.78,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                toneMapped: false,
              }),
            ),
          );
          r2.position.y = startY + auraLen * 0.58;
          g.add(r2);
          bladeRings.push(r2);
        }
      }

      // 4. Streaming blazing ember motes swirling along the blade (super dense at Lv. 45!)
      const sparkCount = Math.round(12 + glowNorm * 38);
      const sparkPos = new Float32Array(sparkCount * 3);
      const sparkSeeds = new Float32Array(sparkCount);
      for (let i = 0; i < sparkCount; i++) {
        sparkSeeds[i] = i / sparkCount;
      }
      const sparkGeo = trackGeo(new THREE.BufferGeometry());
      sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
      const sparkMat = trackMat(
        new THREE.PointsMaterial({
          map: sparkleTex,
          color: glowProf.blendedOuterHex,
          size: 0.08 + glowPower * 0.095,
          transparent: true,
          opacity: Math.min(1, 0.52 + glowPower * 0.3),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const bladeSparks = new THREE.Points(sparkGeo, sparkMat);
      bladeSparks.frustumCulled = false;
      g.add(bladeSparks);

      // 5. Dynamic fiery point light casting combined-color rim illumination around Jotana!
      let weaponLight: THREE.PointLight | null = null;
      const baseLightInt = 0.6 + glowPower * 2.25;
      if (glowProf.totalLevel >= 5) {
        weaponLight = new THREE.PointLight(
          glowProf.blendedOuterHex,
          baseLightInt,
          3.2 + glowPower * 3.2,
          1.6,
        );
        weaponLight.position.y = startY + auraLen * 0.46;
        g.add(weaponLight);
      }

      // 6. Tier 4 (Nv. 45 MÁX): Crackling electric lightning bolts discharging off EVERY long weapon!
      const bladeLightning =
        glowProf.tier === 4
          ? createWeaponLightningSystem(
              g,
              'blade',
              glowProf.blendedOuterHex,
              glowProf.coreHex,
              sparkleTex,
              weaponDisposables,
              startY,
              baseLen * 1.15,
            )
          : null;

      glow = {
        update(elapsed: number) {
          const flicker = Math.sin(elapsed * 13.5) * 0.08 + Math.sin(elapsed * 22.0) * 0.05;
          const lightningSurge = bladeLightning ? bladeLightning.update(elapsed) : 0;
          const widthScale = 1 + flicker * (0.65 + glowNorm * 0.65);
          const lenScale = 1 + Math.sin(elapsed * 10.4) * (0.04 + glowNorm * 0.065);

          outerFinA.scale.set(widthScale, lenScale, 1);
          outerFinB.scale.set(widthScale, lenScale, 1);
          innerFinA.scale.set(1 + flicker * 0.5, lenScale, 1);
          innerFinB.scale.set(1 + flicker * 0.5, lenScale, 1);
          outerPlaneMat.opacity = THREE.MathUtils.clamp(baseOuterOp + flicker * 0.2, 0.22, 0.92);
          innerPlaneMat.opacity = THREE.MathUtils.clamp(baseInnerOp + flicker * 0.15, 0.14, 0.62);

          if (secFinA && secFinB && secFinMat) {
            const sW = 1 - flicker * 0.7;
            secFinA.scale.set(sW, lenScale, 1);
            secFinB.scale.set(sW, lenScale, 1);
            secFinMat.opacity = THREE.MathUtils.clamp(
              baseSecFinOp + Math.cos(elapsed * 15) * 0.12,
              0.24,
              0.82,
            );
          }

          const fScale = baseFlareSize * (1 + Math.sin(elapsed * 11) * 0.14);
          hiltFlare.scale.set(fScale, fScale, 1);
          if (tipFlare) {
            const tScale = baseFlareSize * 0.9 * (1 + Math.cos(elapsed * 13) * 0.16);
            tipFlare.scale.set(tScale, tScale, 1);
          }

          if (bladeRings[0]) {
            bladeRings[0].rotation.set(elapsed * 2.5, elapsed * 3.4, elapsed * 1.4);
          }
          if (bladeRings[1]) {
            bladeRings[1].rotation.set(-elapsed * 3.0, elapsed * 2.2, -elapsed * 3.1);
          }

          if (weaponLight) {
            weaponLight.intensity = baseLightInt * (1 + flicker * 0.9 + lightningSurge * 0.28);
          }

          const attr = sparkGeo.attributes.position as THREE.BufferAttribute;
          const spread = 0.065 + glowNorm * 0.18;
          for (let i = 0; i < sparkCount; i++) {
            const p = (sparkSeeds[i] + elapsed * (0.78 + glowNorm * 0.95)) % 1;
            const ang = sparkSeeds[i] * Math.PI * 2 * 5 + elapsed * (3.2 + glowNorm * 2.5);
            const r = 0.042 + Math.sin(p * Math.PI) * spread;
            attr.setXYZ(
              i,
              Math.cos(ang) * r,
              startY + p * auraLen * 0.96,
              Math.sin(ang) * r,
            );
          }
          attr.needsUpdate = true;
        },
      };
    } else {
      // Vivid Glowing Pentagram Barrier Aura projected across the Shield Face (scaling up to Lv. 45 MAX!)
      const isTowerShield = style === 'tank_tower_shield';
      const shieldCenterY = isTowerShield ? 0.04 : 0;
      const pentFaceX = isTowerShield ? 0.068 : 0.05;

      // Primary spinning arcane pentagram projected across the front of the shield
      const pentSize = (isTowerShield ? 0.62 : 0.54) + glowNorm * 0.34;
      const pentGeo = trackGeo(new THREE.PlaneGeometry(pentSize, pentSize));
      pentGeo.rotateY(Math.PI / 2); // Normal faces +X so rotation.x spins cleanly in-plane!
      const basePentOp = Math.min(0.96, 0.52 + glowPower * 0.24);
      const pentFrontMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: shieldPentagramTex,
          color: glowProf.blendedOuterHex,
          transparent: true,
          opacity: basePentOp,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const pentFront = new THREE.Mesh(pentGeo, pentFrontMat);
      pentFront.position.set(pentFaceX, shieldCenterY, 0);
      g.add(pentFront);

      // Counter-rotating luminous inner pentagram core for crisp layered depth
      const pentCoreGeo = trackGeo(new THREE.PlaneGeometry(pentSize * 0.72, pentSize * 0.72));
      pentCoreGeo.rotateY(Math.PI / 2);
      const baseCoreOp = Math.min(0.86, 0.36 + glowPower * 0.24);
      const pentCoreMat = trackMat(
        new THREE.MeshBasicMaterial({
          map: shieldPentagramTex,
          color: glowProf.coreHex,
          transparent: true,
          opacity: baseCoreOp,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const pentCore = new THREE.Mesh(pentCoreGeo, pentCoreMat);
      pentCore.position.set(pentFaceX + 0.018, shieldCenterY, 0);
      g.add(pentCore);

      // Tier 3..4 (Lv. 30..45): Wide radiant outer pentagram halo behind the primary sigil
      let pentHalo: THREE.Mesh | null = null;
      let pentHaloMat: THREE.MeshBasicMaterial | null = null;
      const baseHaloOp = glowProf.tier === 4 ? 0.56 : 0.34;
      if (glowProf.tier >= 3) {
        const pentHaloGeo = trackGeo(new THREE.PlaneGeometry(pentSize * 1.18, pentSize * 1.18));
        pentHaloGeo.rotateY(Math.PI / 2);
        pentHaloMat = trackMat(
          new THREE.MeshBasicMaterial({
            map: shieldPentagramTex,
            color: glowProf.blendedOuterHex,
            transparent: true,
            opacity: baseHaloOp,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false,
          }),
        );
        pentHalo = new THREE.Mesh(pentHaloGeo, pentHaloMat);
        pentHalo.position.set(pentFaceX - 0.014, shieldCenterY, 0);
        g.add(pentHalo);
      }

      // Luminous rim ring framing the pentagram seal
      const rimRadius = pentSize * 0.455;
      const rimGlowGeo = trackGeo(
        new THREE.TorusGeometry(rimRadius, 0.014 + glowNorm * 0.012, 10, 32),
      );
      rimGlowGeo.rotateY(Math.PI / 2);
      const baseOp = Math.min(0.88, 0.32 + glowPower * 0.28);
      const rimGlowMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: glowProf.blendedOuterHex,
          transparent: true,
          opacity: baseOp,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const rimGlow = new THREE.Mesh(rimGlowGeo, rimGlowMat);
      rimGlow.position.set(pentFaceX - 0.006, shieldCenterY, 0);
      g.add(rimGlow);

      let outerShieldRing: THREE.Mesh | null = null;
      if (glowProf.tier >= 3) {
        const outerGeo = trackGeo(
          new THREE.TorusGeometry(pentSize * 0.53, 0.011, 8, 32),
        );
        outerGeo.rotateY(Math.PI / 2);
        outerShieldRing = new THREE.Mesh(
          outerGeo,
          trackMat(
            new THREE.MeshBasicMaterial({
              color: glowProf.coreHex,
              transparent: true,
              opacity: glowProf.tier === 4 ? 0.68 : 0.42,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              toneMapped: false,
            }),
          ),
        );
        outerShieldRing.position.set(pentFaceX + 0.008, shieldCenterY, 0);
        g.add(outerShieldRing);
      }

      // Subtle star core flare at pentagram center (kept compact so star geometry stays razor-sharp!)
      const bossFlareMat = trackMat(
        new THREE.SpriteMaterial({
          map: sparkleTex,
          color: glowProf.coreHex,
          transparent: true,
          opacity: Math.min(0.88, 0.28 + glowPower * 0.26),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      const bossFlare = new THREE.Sprite(bossFlareMat);
      bossFlare.position.set(pentFaceX + 0.025, shieldCenterY, 0);
      const baseSize = 0.22 + glowPower * 0.18;
      bossFlare.scale.set(baseSize, baseSize, 1);
      g.add(bossFlare);

      let shieldLight: THREE.PointLight | null = null;
      const baseShieldLight = 0.5 + glowPower * 1.9;
      if (glowProf.totalLevel >= 10) {
        shieldLight = new THREE.PointLight(
          glowProf.blendedOuterHex,
          baseShieldLight,
          2.8 + glowPower * 2.8,
          1.7,
        );
        shieldLight.position.set(pentFaceX + 0.1, shieldCenterY, 0);
        g.add(shieldLight);
      }

      // Tier 4 (Nv. 45 MÁX): Crackling electric lightning bolts leaping off the Shield Pentagram!
      const shieldLightning =
        glowProf.tier === 4
          ? createWeaponLightningSystem(
              g,
              'shield',
              glowProf.blendedOuterHex,
              glowProf.coreHex,
              sparkleTex,
              weaponDisposables,
            )
          : null;

      glow = {
        update(elapsed: number) {
          const pulse = Math.sin(elapsed * 7.2);
          const lightningSurge = shieldLightning ? shieldLightning.update(elapsed) : 0;

          // Smooth opposing in-plane pentagram rotation around shield face normal (+X)
          pentFront.rotation.x = elapsed * (0.72 + glowNorm * 0.48);
          const pScale = 1 + pulse * 0.035 + lightningSurge * 0.04;
          pentFront.scale.setScalar(pScale);
          pentFrontMat.opacity = THREE.MathUtils.clamp(
            basePentOp + pulse * 0.08 + lightningSurge * 0.08,
            0.42,
            0.98,
          );

          pentCore.rotation.x = -elapsed * (1.08 + glowNorm * 0.65);
          pentCore.scale.setScalar(1 - pulse * 0.03 + lightningSurge * 0.05);
          pentCoreMat.opacity = THREE.MathUtils.clamp(
            baseCoreOp + Math.cos(elapsed * 9.5) * 0.09 + lightningSurge * 0.1,
            0.3,
            0.94,
          );

          if (pentHalo && pentHaloMat) {
            pentHalo.rotation.x = elapsed * 0.36;
            pentHalo.scale.setScalar(1 + pulse * 0.055);
            pentHaloMat.opacity = THREE.MathUtils.clamp(
              baseHaloOp + pulse * 0.1 + lightningSurge * 0.1,
              0.24,
              0.78,
            );
          }

          rimGlowMat.opacity = THREE.MathUtils.clamp(baseOp + pulse * 0.1, 0.28, 0.92);
          const s = baseSize * (1 + pulse * 0.12);
          bossFlare.scale.set(s, s, 1);
          if (outerShieldRing) {
            const ringScale = 1 + Math.sin(elapsed * 5.2) * 0.04;
            outerShieldRing.scale.setScalar(ringScale);
          }
          if (shieldLight) {
            shieldLight.intensity = baseShieldLight * (1 + pulse * 0.15 + lightningSurge * 0.26);
          }
        },
      };
    }
  }

  return { group: g, glow, bowRig };
}

function createSlashArcGeometry(innerR: number, outerR: number, arcRad: number): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(innerR, outerR, 28, 1, -arcRad * 0.5, arcRad);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createJotanaCharacter(
  maxAnisotropy: number,
  options?: { armorStandMode?: boolean },
): CharacterController {
  const isArmorStand = Boolean(options?.armorStandMode);
  const root = new THREE.Group();
  const groundEffectsRoot = new THREE.Group();
  const projectilesRoot = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Procedural Hand-Painted MMO Textures
  const skinTex = createSkinTexture(maxAnisotropy);
  const normalFaceTex = createAnimeFaceTexture(maxAnisotropy, false);
  const lightBlueEyesFaceTex = createAnimeFaceTexture(maxAnisotropy, true);
  const hairTex = createHairTexture(maxAnisotropy, 'crimson');
  const purpleHairTex = createHairTexture(maxAnisotropy, 'purple');
  const silverHairTex = createHairTexture(maxAnisotropy, 'silver');
  const tunicTex = createTunicTexture(maxAnisotropy);
  const pantsTex = createPantsTexture(maxAnisotropy);
  const armorTex = createArmorPlateTexture(maxAnisotropy, false);
  const darkArmorTex = createArmorPlateTexture(maxAnisotropy, true);
  const carbonHexTex = createCarbonHexTexture(maxAnisotropy);
  const futuristicPlateTex = createFuturisticArmorTexture(maxAnisotropy);
  const leatherTex = createLeatherGearTexture(maxAnisotropy, true);
  const capTex = createPurpleCapTexture(maxAnisotropy);
  const hoodClothTex = createDarkHoodClothTexture(maxAnisotropy);
  const haloGlowTex = createHaloGlowTexture();
  const angelWingTex = createAngelWingTexture(maxAnisotropy);
  const batWingTex = createBatWingTexture(maxAnisotropy);
  const shadowTex = createContactShadowTexture();
  const pentagramTex = createPentagramTexture(maxAnisotropy, 'magenta');
  const shieldPentagramTex = createPentagramTexture(maxAnisotropy, 'white');
  const sparkleTex = createSparkleParticleTexture();
  const upwardNeonTex = createUpwardNeonGlowTexture();
  const weaponFlameTex = createWeaponFlameAuraTexture();
  disposables.push(
    skinTex,
    normalFaceTex,
    lightBlueEyesFaceTex,
    hairTex,
    purpleHairTex,
    silverHairTex,
    tunicTex,
    pantsTex,
    armorTex,
    darkArmorTex,
    carbonHexTex,
    futuristicPlateTex,
    leatherTex,
    capTex,
    hoodClothTex,
    haloGlowTex,
    angelWingTex,
    batWingTex,
    shadowTex,
    pentagramTex,
    shieldPentagramTex,
    sparkleTex,
    upwardNeonTex,
    weaponFlameTex,
  );

  // Materials (0..6 map directly to SeamlessSkinnedBodyBuilder material indices)
  const skinMat = new THREE.MeshStandardMaterial({ map: skinTex, roughness: 0.72, metalness: 0.0 }); // 0
  const tunicMat = new THREE.MeshStandardMaterial({ map: tunicTex, roughness: 0.74, metalness: 0.06 }); // 1
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xf7f1e9, roughness: 0.76, metalness: 0.03 }); // 2
  const pantsMat = new THREE.MeshStandardMaterial({ map: pantsTex, roughness: 0.78, metalness: 0.06 }); // 3
  const cuffTrimMat = new THREE.MeshStandardMaterial({ color: 0xd9a85a, roughness: 0.52, metalness: 0.35 }); // 4
  const leatherMat = new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.66, metalness: 0.12 }); // 5
  const soleMat = new THREE.MeshStandardMaterial({ color: 0x1e1316, roughness: 0.85, metalness: 0.08 }); // 6

  const normalFaceMat = new THREE.MeshStandardMaterial({
    map: normalFaceTex,
    roughness: 0.7,
    metalness: 0.0,
  });
  const lightBlueEyesFaceMat = new THREE.MeshStandardMaterial({
    map: lightBlueEyesFaceTex,
    roughness: 0.68,
    metalness: 0.02,
    emissive: 0x0a2538,
    emissiveIntensity: 0.12,
  });

  const skirtMat = new THREE.MeshStandardMaterial({
    color: 0x6b1430,
    roughness: 0.72,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const skirtTrimMat = new THREE.MeshStandardMaterial({
    color: 0xedc052,
    roughness: 0.32,
    metalness: 0.78,
    side: THREE.DoubleSide,
  });

  const hairMat = new THREE.MeshStandardMaterial({
    map: hairTex,
    roughness: 0.36,
    metalness: 0.08,
    emissive: 0x240614,
    emissiveIntensity: 0.16,
    side: THREE.DoubleSide,
  });
  const purpleHairMat = new THREE.MeshStandardMaterial({
    map: purpleHairTex,
    roughness: 0.4,
    metalness: 0.1,
    emissive: 0x3b0764,
    emissiveIntensity: 0.24,
    side: THREE.DoubleSide,
  });
  const beltMat = new THREE.MeshStandardMaterial({ map: leatherTex, roughness: 0.62, metalness: 0.16 });
  const steelMat = new THREE.MeshStandardMaterial({ map: armorTex, roughness: 0.28, metalness: 0.84 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ map: darkArmorTex, roughness: 0.36, metalness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xedc052, roughness: 0.24, metalness: 0.9 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4f2b, roughness: 0.78, metalness: 0.06 });
  const capMat = new THREE.MeshStandardMaterial({ map: capTex, roughness: 0.72, metalness: 0.06 });
  const capVisorMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.68, metalness: 0.08 });
  const capTrimMat = new THREE.MeshStandardMaterial({ color: 0xa78bfa, roughness: 0.5, metalness: 0.18 });

  // Black Skull Hood Materials
  const hoodClothMat = new THREE.MeshStandardMaterial({
    map: hoodClothTex,
    color: 0xd8dce8,
    roughness: 0.88,
    metalness: 0.06,
    side: THREE.FrontSide,
  });
  const hoodLiningMat = new THREE.MeshStandardMaterial({
    color: 0x07080c,
    roughness: 0.96,
    metalness: 0.0,
    side: THREE.BackSide,
  });
  const hoodMantleMat = new THREE.MeshStandardMaterial({
    map: hoodClothTex,
    color: 0xd8dce8,
    roughness: 0.86,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const skullBoneMat = new THREE.MeshStandardMaterial({
    color: 0xebe3d2,
    roughness: 0.52,
    metalness: 0.08,
    emissive: 0x262118,
    emissiveIntensity: 0.18,
  });
  const skullSocketMat = new THREE.MeshStandardMaterial({
    color: 0x0b0a0e,
    roughness: 0.95,
    metalness: 0.0,
  });

  const angelWingMat = new THREE.MeshStandardMaterial({
    map: angelWingTex,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
    roughness: 0.45,
    metalness: 0.05,
    emissive: 0xfff0d1,
    emissiveIntensity: 0.28,
  });
  const batWingMat = new THREE.MeshStandardMaterial({
    map: batWingTex,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
    roughness: 0.48,
    metalness: 0.22,
    emissive: 0x2d184d,
    emissiveIntensity: 0.3,
  });

  // Resplendent Glowing Halo Materials (Pure Celestial White by default; shifts smoothly to Crimson Red on enemy kill)
  const haloCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    toneMapped: false,
  });
  const haloOuterGlowMat = new THREE.MeshBasicMaterial({
    color: 0xe6f2ff,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const haloAuraDiscMat = new THREE.MeshBasicMaterial({
    map: haloGlowTex,
    color: 0xf4f9ff,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const haloFlareSpriteMat = new THREE.SpriteMaterial({
    map: sparkleTex,
    color: 0xffffff,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  // Crisp celestial outline ring (inverted-hull BackSide) active across the whole game (celestial white in normal zones, golden-amber on pure-white studio)
  const haloStudioRimMat = new THREE.MeshBasicMaterial({
    color: 0xa8d8ff,
    transparent: true,
    opacity: 0.94,
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
  });

  const angelBoneMat = new THREE.MeshStandardMaterial({
    color: 0xfff5e0,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.35,
    roughness: 0.34,
    metalness: 0.22,
  });
  const batBoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c52,
    emissive: 0x20103a,
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.42,
  });
  const batClawMat = new THREE.MeshStandardMaterial({
    color: 0xe9defa,
    roughness: 0.3,
    metalness: 0.28,
  });

  // Futuristic Aegis Vanguardia PBR Materials (matte dark titanium + carbon hex + ice-white LEDs)
  const carbonHexMat = new THREE.MeshStandardMaterial({
    map: carbonHexTex,
    color: 0x4b5668,
    roughness: 0.78,
    metalness: 0.16,
  });
  const titaniumMat = new THREE.MeshStandardMaterial({
    map: futuristicPlateTex,
    color: 0xadb9ca,
    roughness: 0.34,
    metalness: 0.74,
  });
  const darkTitaniumMat = new THREE.MeshStandardMaterial({
    map: futuristicPlateTex,
    color: 0x5c687c,
    roughness: 0.42,
    metalness: 0.62,
  });
  const iceLedMat = new THREE.MeshStandardMaterial({
    color: 0xf4fbff,
    emissive: 0xdcf4ff,
    emissiveIntensity: 1.55,
    roughness: 0.14,
    metalness: 0.08,
    toneMapped: false,
  });
  const visorGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0a1322,
    emissive: 0x16314c,
    emissiveIntensity: 0.44,
    roughness: 0.08,
    metalness: 0.9,
  });

  disposables.push(
    skinMat,
    tunicMat,
    sleeveMat,
    pantsMat,
    cuffTrimMat,
    leatherMat,
    soleMat,
    normalFaceMat,
    lightBlueEyesFaceMat,
    skirtMat,
    skirtTrimMat,
    hairMat,
    purpleHairMat,
    beltMat,
    steelMat,
    darkSteelMat,
    goldMat,
    woodMat,
    capMat,
    capVisorMat,
    capTrimMat,
    hoodClothMat,
    hoodLiningMat,
    hoodMantleMat,
    skullBoneMat,
    skullSocketMat,
    angelWingMat,
    batWingMat,
    haloCoreMat,
    haloOuterGlowMat,
    haloAuraDiscMat,
    haloFlareSpriteMat,
    haloStudioRimMat,
    angelBoneMat,
    batBoneMat,
    batClawMat,
    carbonHexMat,
    titaniumMat,
    darkTitaniumMat,
    iceLedMat,
    visorGlassMat,
  );

  // =========================================================================
  // SKELETON RIG (16 Bones — Watertight Female Warrior SkinnedMesh)
  // =========================================================================
  const rig = new THREE.Group();
  root.add(rig);

  const B_ROOT = 0;
  const B_SPINE = 1;
  const B_CHEST = 2;
  const B_NECK = 3;
  const B_L_SHOULDER = 4;
  const B_L_ELBOW = 5;
  const B_L_WRIST = 6;
  const B_R_SHOULDER = 7;
  const B_R_ELBOW = 8;
  const B_R_WRIST = 9;
  const B_L_HIP = 10;
  const B_L_KNEE = 11;
  const B_L_ANKLE = 12;
  const B_R_HIP = 13;
  const B_R_KNEE = 14;
  const B_R_ANKLE = 15;

  const rootBone = new THREE.Bone();
  rootBone.position.set(0, 0.88, 0);

  const spineBone = new THREE.Bone();
  spineBone.position.set(0, 0.1, 0);
  rootBone.add(spineBone);

  const chestBone = new THREE.Bone();
  chestBone.position.set(0, 0.22, 0);
  spineBone.add(chestBone);

  const neckBone = new THREE.Bone();
  neckBone.position.set(0, 0.22, 0);
  chestBone.add(neckBone);

  const leftShoulderBone = new THREE.Bone();
  leftShoulderBone.position.set(-0.168, 0.145, 0);
  chestBone.add(leftShoulderBone);

  const leftElbowBone = new THREE.Bone();
  leftElbowBone.position.set(0, -0.235, 0);
  leftShoulderBone.add(leftElbowBone);

  const leftWristBone = new THREE.Bone();
  leftWristBone.position.set(0, -0.215, 0);
  leftElbowBone.add(leftWristBone);

  const rightShoulderBone = new THREE.Bone();
  rightShoulderBone.position.set(0.168, 0.145, 0);
  chestBone.add(rightShoulderBone);

  const rightElbowBone = new THREE.Bone();
  rightElbowBone.position.set(0, -0.235, 0);
  rightShoulderBone.add(rightElbowBone);

  const rightWristBone = new THREE.Bone();
  rightWristBone.position.set(0, -0.215, 0);
  rightElbowBone.add(rightWristBone);

  const leftHipBone = new THREE.Bone();
  leftHipBone.position.set(-0.092, -0.04, 0);
  rootBone.add(leftHipBone);

  const leftKneeBone = new THREE.Bone();
  leftKneeBone.position.set(0, -0.37, 0);
  leftHipBone.add(leftKneeBone);

  const leftAnkleBone = new THREE.Bone();
  leftAnkleBone.position.set(0, -0.39, 0);
  leftKneeBone.add(leftAnkleBone);

  const rightHipBone = new THREE.Bone();
  rightHipBone.position.set(0.092, -0.04, 0);
  rootBone.add(rightHipBone);

  const rightKneeBone = new THREE.Bone();
  rightKneeBone.position.set(0, -0.37, 0);
  rightHipBone.add(rightKneeBone);

  const rightAnkleBone = new THREE.Bone();
  rightAnkleBone.position.set(0, -0.39, 0);
  rightKneeBone.add(rightAnkleBone);

  const bones = [
    rootBone,
    spineBone,
    chestBone,
    neckBone,
    leftShoulderBone,
    leftElbowBone,
    leftWristBone,
    rightShoulderBone,
    rightElbowBone,
    rightWristBone,
    leftHipBone,
    leftKneeBone,
    leftAnkleBone,
    rightHipBone,
    rightKneeBone,
    rightAnkleBone,
  ];
  const skeleton = new THREE.Skeleton(bones);

  // =========================================================================
  // BUILD SEAMLESS FEMALE ANATOMICAL MESH
  // =========================================================================
  const bodyBuilder = new SeamlessSkinnedBodyBuilder();

  bodyBuilder.addTube(
    [
      { x: 0, y: 0.77, z: 0, rx: 0.156, rz: 0.124, boneA: B_ROOT, wA: 1.0, matIndex: 3, v: 0.2 },
      { x: 0, y: 0.86, z: -0.004, rx: 0.184, rz: 0.144, boneA: B_ROOT, wA: 1.0, matIndex: 3, v: 0.65 },
      { x: 0, y: 0.92, z: 0, rx: 0.152, rz: 0.12, boneA: B_ROOT, wA: 0.75, boneB: B_SPINE, wB: 0.25, matIndex: 3, v: 1.0 },
      { x: 0, y: 0.92, z: 0, rx: 0.154, rz: 0.122, boneA: B_ROOT, wA: 0.75, boneB: B_SPINE, wB: 0.25, matIndex: 1, v: 0.0 },
      { x: 0, y: 1.0, z: 0, rx: 0.123, rz: 0.1, boneA: B_SPINE, wA: 0.8, boneB: B_ROOT, wB: 0.2, matIndex: 1, v: 0.22 },
      { x: 0, y: 1.12, z: 0.008, rx: 0.144, rz: 0.114, boneA: B_SPINE, wA: 0.45, boneB: B_CHEST, wB: 0.55, matIndex: 1, v: 0.46 },
      { x: 0, y: 1.248, z: 0.024, rx: 0.162, rz: 0.128, boneA: B_CHEST, wA: 1.0, matIndex: 1, v: 0.74 },
      { x: 0, y: 1.33, z: 0.013, rx: 0.155, rz: 0.113, boneA: B_CHEST, wA: 1.0, matIndex: 1, v: 0.9 },
      { x: 0, y: 1.4, z: 0, rx: 0.074, rz: 0.07, boneA: B_CHEST, wA: 0.55, boneB: B_NECK, wB: 0.45, matIndex: 1, v: 1.0 },
      { x: 0, y: 1.4, z: 0, rx: 0.072, rz: 0.068, boneA: B_CHEST, wA: 0.55, boneB: B_NECK, wB: 0.45, matIndex: 0, v: 0.0 },
      { x: 0, y: 1.46, z: 0, rx: 0.05, rz: 0.048, boneA: B_NECK, wA: 0.8, boneB: B_CHEST, wB: 0.2, matIndex: 0, v: 0.5 },
      { x: 0, y: 1.54, z: 0, rx: 0.056, rz: 0.054, boneA: B_NECK, wA: 1.0, matIndex: 0, v: 1.0 },
    ],
    24,
    true,
    true,
  );
  // Subtle unified feminine chest contour built smoothly into torso tube above (no separate spheres)

  const addSkinnedArm = (side: -1 | 1, shBone: number, elBone: number, wrBone: number) => {
    const sx = side * 0.168;
    bodyBuilder.addTube(
      [
        { x: side * 0.098, y: 1.36, z: 0, rx: 0.074, rz: 0.072, boneA: B_CHEST, wA: 0.85, boneB: shBone, wB: 0.15, matIndex: 2, v: 0.0 },
        { x: side * 0.152, y: 1.34, z: 0, rx: 0.074, rz: 0.072, boneA: shBone, wA: 0.65, boneB: B_CHEST, wB: 0.35, matIndex: 2, v: 0.45 },
        { x: sx, y: 1.26, z: 0, rx: 0.064, rz: 0.062, boneA: shBone, wA: 1.0, matIndex: 2, v: 1.0 },
        { x: sx, y: 1.26, z: 0, rx: 0.042, rz: 0.04, boneA: shBone, wA: 1.0, matIndex: 0, v: 0.0 },
        { x: sx, y: 1.18, z: 0, rx: 0.038, rz: 0.037, boneA: shBone, wA: 0.9, boneB: elBone, wB: 0.1, matIndex: 0, v: 0.25 },
        { x: sx, y: 1.135, z: 0, rx: 0.036, rz: 0.035, boneA: shBone, wA: 0.72, boneB: elBone, wB: 0.28, matIndex: 0, v: 0.38 },
        { x: sx, y: 1.11, z: 0, rx: 0.035, rz: 0.034, boneA: shBone, wA: 0.5, boneB: elBone, wB: 0.5, matIndex: 0, v: 0.45 },
        { x: sx, y: 1.08, z: 0, rx: 0.036, rz: 0.035, boneA: shBone, wA: 0.28, boneB: elBone, wB: 0.72, matIndex: 0, v: 0.52 },
        { x: sx, y: 0.985, z: 0, rx: 0.033, rz: 0.031, boneA: elBone, wA: 1.0, matIndex: 0, v: 0.72 },
        { x: sx, y: 0.915, z: 0, rx: 0.024, rz: 0.021, boneA: elBone, wA: 0.78, boneB: wrBone, wB: 0.22, matIndex: 0, v: 0.82 },
        { x: sx, y: 0.895, z: 0, rx: 0.023, rz: 0.019, boneA: elBone, wA: 0.5, boneB: wrBone, wB: 0.5, matIndex: 0, v: 0.86 },
        { x: sx, y: 0.875, z: 0.004, rx: 0.026, rz: 0.018, boneA: elBone, wA: 0.2, boneB: wrBone, wB: 0.8, matIndex: 0, v: 0.9 },
        { x: sx, y: 0.842, z: 0.008, rx: 0.03, rz: 0.017, boneA: wrBone, wA: 1.0, matIndex: 0, v: 0.95 },
        { x: sx, y: 0.788, z: 0.014, rx: 0.023, rz: 0.012, boneA: wrBone, wA: 1.0, matIndex: 0, v: 1.0 },
      ],
      16,
      true,
      true,
    );

    bodyBuilder.addTube(
      [
        { x: sx - side * 0.018, y: 0.862, z: 0.014, rx: 0.011, rz: 0.011, boneA: wrBone, wA: 1.0, matIndex: 0, v: 0.0 },
        { x: sx - side * 0.03, y: 0.836, z: 0.025, rx: 0.009, rz: 0.009, boneA: wrBone, wA: 1.0, matIndex: 0, v: 0.6 },
        { x: sx - side * 0.034, y: 0.818, z: 0.032, rx: 0.006, rz: 0.006, boneA: wrBone, wA: 1.0, matIndex: 0, v: 1.0 },
      ],
      10,
      true,
      true,
    );
  };

  addSkinnedArm(-1, B_L_SHOULDER, B_L_ELBOW, B_L_WRIST);
  addSkinnedArm(1, B_R_SHOULDER, B_R_ELBOW, B_R_WRIST);

  const addSkinnedLeg = (side: -1 | 1, hipBone: number, kneeBone: number, ankleBone: number) => {
    const lx = side * 0.092;
    bodyBuilder.addTube(
      [
        { x: lx, y: 0.88, z: 0, rx: 0.098, rz: 0.098, boneA: B_ROOT, wA: 0.75, boneB: hipBone, wB: 0.25, matIndex: 3, v: 0.0 },
        { x: lx, y: 0.78, z: 0, rx: 0.096, rz: 0.098, boneA: B_ROOT, wA: 0.2, boneB: hipBone, wB: 0.8, matIndex: 3, v: 0.22 },
        { x: lx, y: 0.63, z: 0, rx: 0.084, rz: 0.086, boneA: hipBone, wA: 1.0, matIndex: 3, v: 0.52 },
        { x: lx, y: 0.51, z: 0, rx: 0.068, rz: 0.071, boneA: hipBone, wA: 0.8, boneB: kneeBone, wB: 0.2, matIndex: 3, v: 0.74 },
        { x: lx, y: 0.47, z: 0, rx: 0.062, rz: 0.065, boneA: hipBone, wA: 0.5, boneB: kneeBone, wB: 0.5, matIndex: 3, v: 0.84 },
        { x: lx, y: 0.43, z: 0, rx: 0.06, rz: 0.063, boneA: hipBone, wA: 0.2, boneB: kneeBone, wB: 0.8, matIndex: 3, v: 0.94 },
        { x: lx, y: 0.37, z: 0, rx: 0.06, rz: 0.063, boneA: kneeBone, wA: 1.0, matIndex: 3, v: 1.0 },
        { x: lx, y: 0.37, z: 0, rx: 0.066, rz: 0.068, boneA: kneeBone, wA: 1.0, matIndex: 4, v: 0.0 },
        { x: lx, y: 0.32, z: 0, rx: 0.062, rz: 0.064, boneA: kneeBone, wA: 1.0, matIndex: 4, v: 1.0 },
        { x: lx, y: 0.32, z: 0, rx: 0.056, rz: 0.06, boneA: kneeBone, wA: 1.0, matIndex: 5, v: 0.0 },
        { x: lx, y: 0.22, z: 0, rx: 0.052, rz: 0.057, boneA: kneeBone, wA: 1.0, matIndex: 5, v: 0.35 },
        { x: lx, y: 0.115, z: 0, rx: 0.04, rz: 0.044, boneA: kneeBone, wA: 0.82, boneB: ankleBone, wB: 0.18, matIndex: 5, v: 0.62 },
        { x: lx, y: 0.08, z: 0.008, rx: 0.038, rz: 0.046, boneA: kneeBone, wA: 0.48, boneB: ankleBone, wB: 0.52, matIndex: 5, v: 0.74 },
        { x: lx, y: 0.055, z: 0.028, rx: 0.044, rz: 0.072, boneA: ankleBone, wA: 1.0, matIndex: 5, v: 0.86 },
        { x: lx, y: 0.028, z: 0.044, rx: 0.048, rz: 0.094, boneA: ankleBone, wA: 1.0, matIndex: 5, v: 1.0 },
        { x: lx, y: 0.028, z: 0.044, rx: 0.049, rz: 0.096, boneA: ankleBone, wA: 1.0, matIndex: 6, v: 0.0 },
        { x: lx, y: 0.002, z: 0.046, rx: 0.05, rz: 0.098, boneA: ankleBone, wA: 1.0, matIndex: 6, v: 1.0 },
      ],
      18,
      true,
      true,
    );
  };

  addSkinnedLeg(-1, B_L_HIP, B_L_KNEE, B_L_ANKLE);
  addSkinnedLeg(1, B_R_HIP, B_R_KNEE, B_R_ANKLE);

  const standGhostMat = isArmorStand
    ? new THREE.MeshStandardMaterial({
        color: 0xb8c7dc,
        roughness: 0.28,
        metalness: 0.08,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    : null;
  if (standGhostMat) disposables.push(standGhostMat);

  const bodyGeo = bodyBuilder.build();
  const bodyMaterials = standGhostMat
    ? [
        standGhostMat,
        standGhostMat,
        standGhostMat,
        standGhostMat,
        standGhostMat,
        standGhostMat,
        standGhostMat,
      ]
    : [skinMat, tunicMat, sleeveMat, pantsMat, cuffTrimMat, leatherMat, soleMat];
  const bodySkinnedMesh = new THREE.SkinnedMesh(bodyGeo, bodyMaterials);
  bodySkinnedMesh.castShadow = !isArmorStand;
  bodySkinnedMesh.receiveShadow = !isArmorStand;
  bodySkinnedMesh.frustumCulled = false;
  bodySkinnedMesh.add(rootBone);
  // CRITICAL: compute world matrices for all 16 bones BEFORE bind() so skeleton boneInverses match exact joint pivots!
  bodySkinnedMesh.updateMatrixWorld(true);
  bodySkinnedMesh.bind(skeleton);
  rig.add(bodySkinnedMesh);
  disposables.push(bodyGeo);

  // Translucent Minecraft-inspired Armor Stand internal wooden/quartz frame + stone plinth
  if (isArmorStand) {
    const standWoodMat = new THREE.MeshStandardMaterial({
      color: 0xc29b6c,
      roughness: 0.58,
      metalness: 0.06,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const standStoneMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.65,
      metalness: 0.14,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const standRimMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.45,
      metalness: 0.25,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    disposables.push(standWoodMat, standStoneMat, standRimMat);

    // Minecraft-style smooth stone slab plinth at ground level
    const baseSlabGeo = new THREE.BoxGeometry(0.74, 0.08, 0.74);
    const baseSlab = new THREE.Mesh(baseSlabGeo, standStoneMat);
    baseSlab.position.set(0, 0.04, 0);
    rig.add(baseSlab);
    const baseRimGeo = new THREE.BoxGeometry(0.78, 0.025, 0.78);
    const baseRim = new THREE.Mesh(baseRimGeo, standRimMat);
    baseRim.position.set(0, 0.015, 0);
    rig.add(baseRim);

    // Vertical spine dowels + crossbars attached to torso & hip bones
    const spineBarGeo = new THREE.BoxGeometry(0.055, 0.52, 0.055);
    const spineBar = new THREE.Mesh(spineBarGeo, standWoodMat);
    spineBar.position.set(0, -0.02, 0);
    chestBone.add(spineBar);

    const shoulderBarGeo = new THREE.BoxGeometry(0.46, 0.055, 0.055);
    const shoulderBar = new THREE.Mesh(shoulderBarGeo, standWoodMat);
    shoulderBar.position.set(0, 0.14, 0);
    chestBone.add(shoulderBar);

    const hipBarGeo = new THREE.BoxGeometry(0.3, 0.052, 0.055);
    const hipBar = new THREE.Mesh(hipBarGeo, standWoodMat);
    hipBar.position.set(0, -0.02, 0);
    rootBone.add(hipBar);

    const neckPostGeo = new THREE.BoxGeometry(0.048, 0.2, 0.048);
    const neckPost = new THREE.Mesh(neckPostGeo, standWoodMat);
    neckPost.position.set(0, 0.1, 0);
    neckBone.add(neckPost);

    // Translucent wooden limb sticks following arms & legs
    const upperArmStickGeo = new THREE.BoxGeometry(0.044, 0.26, 0.044);
    const forearmStickGeo = new THREE.BoxGeometry(0.038, 0.24, 0.038);
    [leftShoulderBone, rightShoulderBone].forEach((b) => {
      const m = new THREE.Mesh(upperArmStickGeo, standWoodMat);
      m.position.set(0, -0.13, 0);
      b.add(m);
    });
    [leftElbowBone, rightElbowBone].forEach((b) => {
      const m = new THREE.Mesh(forearmStickGeo, standWoodMat);
      m.position.set(0, -0.12, 0);
      b.add(m);
    });

    const legStickGeo = new THREE.BoxGeometry(0.05, 0.38, 0.05);
    [leftHipBone, rightHipBone].forEach((b) => {
      const m = new THREE.Mesh(legStickGeo, standWoodMat);
      m.position.set(0, -0.2, 0);
      b.add(m);
    });
    [leftKneeBone, rightKneeBone].forEach((b) => {
      const m = new THREE.Mesh(legStickGeo, standWoodMat);
      m.position.set(0, -0.21, 0);
      b.add(m);
    });

    disposables.push(
      baseSlabGeo,
      baseRimGeo,
      spineBarGeo,
      shoulderBarGeo,
      hipBarGeo,
      neckPostGeo,
      upperArmStickGeo,
      forearmStickGeo,
      legStickGeo,
    );
  }

  // Relaxed Flowing Gothic Cloth Overskirt & Loose Adventurer Tunic Drape (not skin-tight!)
  const skirtGroup = new THREE.Group();
  skirtGroup.position.set(0, 0.07, 0);
  rootBone.add(skirtGroup);

  const skirtGeo = new THREE.CylinderGeometry(
    0.162,
    0.305,
    0.31,
    24,
    1,
    true,
    Math.PI * 0.2,
    Math.PI * 1.6,
  );
  skirtGeo.scale(1.08, 1.0, 0.92);
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.position.y = -0.155;
  skirtMesh.castShadow = true;
  skirtGroup.add(skirtMesh);
  disposables.push(skirtGeo);

  const skirtTrimGeo = new THREE.CylinderGeometry(
    0.296,
    0.312,
    0.032,
    24,
    1,
    true,
    Math.PI * 0.2,
    Math.PI * 1.6,
  );
  skirtTrimGeo.scale(1.08, 1.0, 0.92);
  const skirtTrim = new THREE.Mesh(skirtTrimGeo, skirtTrimMat);
  skirtTrim.position.y = -0.295;
  skirtGroup.add(skirtTrim);
  disposables.push(skirtTrimGeo);

  // Relaxed Loose Cloth Blouse Peplum & Puffed Adventurer Sleeves (visible when unarmored, tucked when Pechera is worn!)
  const baseClothDrapeGroup = new THREE.Group();
  chestBone.add(baseClothDrapeGroup);

  const blousePeplumGeo = new THREE.CylinderGeometry(0.146, 0.196, 0.19, 20, 1, true);
  blousePeplumGeo.scale(1.06, 1.0, 0.92);
  const blousePeplum = new THREE.Mesh(blousePeplumGeo, skirtMat);
  blousePeplum.position.set(0, -0.17, 0);
  blousePeplum.castShadow = true;
  baseClothDrapeGroup.add(blousePeplum);
  disposables.push(blousePeplumGeo);

  const blouseCollarDrapeGeo = new THREE.TorusGeometry(0.102, 0.018, 8, 20);
  blouseCollarDrapeGeo.rotateX(Math.PI / 2 + 0.14);
  const blouseCollarDrape = new THREE.Mesh(blouseCollarDrapeGeo, sleeveMat);
  blouseCollarDrape.position.set(0, 0.178, 0.01);
  baseClothDrapeGroup.add(blouseCollarDrape);
  disposables.push(blouseCollarDrapeGeo);

  const buildLooseSleevePuff = (shoulderBone: THREE.Bone) => {
    const g = new THREE.Group();
    const puffGeo = new THREE.SphereGeometry(0.072, 14, 12);
    puffGeo.scale(1.06, 1.18, 1.04);
    const puff = new THREE.Mesh(puffGeo, sleeveMat);
    puff.position.set(0, -0.042, 0);
    puff.castShadow = true;
    g.add(puff);
    const cuffGeo = new THREE.TorusGeometry(0.05, 0.01, 6, 14);
    cuffGeo.rotateX(Math.PI / 2);
    const cuff = new THREE.Mesh(cuffGeo, cuffTrimMat);
    cuff.position.set(0, -0.1, 0);
    g.add(cuff);
    disposables.push(puffGeo, cuffGeo);
    shoulderBone.add(g);
    return g;
  };
  const baseSleevePuffLeft = buildLooseSleevePuff(leftShoulderBone);
  const baseSleevePuffRight = buildLooseSleevePuff(rightShoulderBone);

  // Relaxed Leather Sash Belt
  const beltGroup = new THREE.Group();
  beltGroup.position.y = 0.082;
  beltGroup.rotation.z = -0.04;
  rootBone.add(beltGroup);

  const beltGeo = new THREE.TorusGeometry(0.156, 0.022, 8, 22);
  beltGeo.rotateX(Math.PI / 2);
  beltGeo.scale(1.06, 1, 0.86);
  const beltMesh = new THREE.Mesh(beltGeo, beltMat);
  beltGroup.add(beltMesh);
  disposables.push(beltGeo);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.05, 0.024), goldMat);
  buckle.position.set(0, 0, 0.138);
  beltGroup.add(buckle);

  const beltTip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.115, 0.012), leatherMat);
  beltTip.position.set(0.058, -0.062, 0.132);
  beltTip.rotation.z = 0.24;
  beltGroup.add(beltTip);

  // =========================================================================
  // HEAD, CLEAR FEMININE FACE & SLEEK STRAIGHT HAIR WITH REAL SPRING PHYSICS
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.02, 0);
  neckBone.add(headGroup);

  const headGeo = createSculptedFemaleHeadGeometry();
  const headMesh = new THREE.Mesh(headGeo, normalFaceMat);
  headMesh.position.y = 0.208;
  headMesh.castShadow = true;
  headGroup.add(headMesh);
  disposables.push(headGeo);

  [-1, 1].forEach((side) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 10), skinMat);
    ear.scale.set(0.42, 0.82, 0.62);
    ear.position.set(side * 0.19, 0.198, -0.008);
    ear.rotation.z = side * -0.18;
    headGroup.add(ear);

    const earring = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), goldMat);
    earring.position.set(side * 0.194, 0.168, -0.002);
    headGroup.add(earring);
  });

  // HAIR SYSTEM
  const hairGroup = new THREE.Group();
  hairGroup.position.y = 0.212;
  headGroup.add(hairGroup);

  // DEFAULT FEMALE HAIR: Silky Sleek Straight Long Hair + 3-Segment Physics Curtain
  const upperHairGroup = new THREE.Group();
  hairGroup.add(upperHairGroup);

  // Smooth sleek crown shell tilted neatly back off the forehead so brows & eyes stay 100% open
  const crownGeo = new THREE.SphereGeometry(0.206, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
  crownGeo.scale(1.015, 0.985, 1.015);
  const crownCap = new THREE.Mesh(crownGeo, hairMat);
  crownCap.rotation.x = -0.35;
  crownCap.castShadow = true;
  upperHairGroup.add(crownCap);
  disposables.push(crownGeo);

  // Wide-parted temple curtain bangs tucked cleanly to the sides — NEVER blocking the eyes!
  [-1, 1].forEach((side) => {
    const bangGeo = createStraightHairRibbonGeometry(0.068, 0.036, 0.105, side * 0.062, -0.008, 0.012);
    const bang = new THREE.Mesh(bangGeo, hairMat);
    bang.position.set(side * 0.124, 0.164, 0.114);
    bang.rotation.y = side * 0.92;
    bang.rotation.z = side * 0.28;
    bang.castShadow = true;
    upperHairGroup.add(bang);
    disposables.push(bangGeo);
  });

  // Left & Right Straight Cheek-Framing Side Locks positioned neatly behind cheekbones (clear face & eyes!)
  const leftSideHairPivot = new THREE.Group();
  leftSideHairPivot.position.set(-0.188, 0.082, 0.044);
  upperHairGroup.add(leftSideHairPivot);

  const rightSideHairPivot = new THREE.Group();
  rightSideHairPivot.position.set(0.188, 0.082, 0.044);
  upperHairGroup.add(rightSideHairPivot);

  const buildSideStraightLock = (pivot: THREE.Group, side: -1 | 1) => {
    const frontStrandGeo = createStraightHairRibbonGeometry(0.06, 0.034, 0.36, side * 0.02, -0.004, 0.011);
    const frontStrand = new THREE.Mesh(frontStrandGeo, hairMat);
    frontStrand.rotation.y = side * 1.32;
    frontStrand.castShadow = true;
    pivot.add(frontStrand);
    disposables.push(frontStrandGeo);

    const midStrandGeo = createStraightHairRibbonGeometry(0.072, 0.044, 0.42, side * 0.016, -0.012, 0.012);
    const midStrand = new THREE.Mesh(midStrandGeo, hairMat);
    midStrand.position.set(side * 0.008, 0.01, -0.045);
    midStrand.rotation.y = side * 1.54;
    midStrand.castShadow = true;
    pivot.add(midStrand);
    disposables.push(midStrandGeo);
  };
  buildSideStraightLock(leftSideHairPivot, -1);
  buildSideStraightLock(rightSideHairPivot, 1);

  // 3-Segment Chained Straight Back Hair Sheet (flows smoothly with spring physics when walking!)
  const backHairSeg0 = new THREE.Group();
  backHairSeg0.position.set(0, 0.072, -0.012);
  upperHairGroup.add(backHairSeg0);

  const sheet0Geo = createStraightHairSheetGeometry(0.194, 0.196, 0.214, 0.188, 0.24, 1.38, 0.0, 0.34, 0);
  const sheet0Mesh = new THREE.Mesh(sheet0Geo, hairMat);
  sheet0Mesh.castShadow = true;
  backHairSeg0.add(sheet0Mesh);
  disposables.push(sheet0Geo);

  const backHairSeg1 = new THREE.Group();
  backHairSeg1.position.set(0, -0.225, -0.004);
  backHairSeg0.add(backHairSeg1);

  const sheet1Geo = createStraightHairSheetGeometry(0.212, 0.188, 0.226, 0.184, 0.24, 1.24, 0.32, 0.68, 0);
  const sheet1Mesh = new THREE.Mesh(sheet1Geo, hairMat);
  sheet1Mesh.castShadow = true;
  backHairSeg1.add(sheet1Mesh);
  disposables.push(sheet1Geo);

  const backHairSeg2 = new THREE.Group();
  backHairSeg2.position.set(0, -0.225, 0);
  backHairSeg1.add(backHairSeg2);

  const sheet2Geo = createStraightHairSheetGeometry(0.224, 0.184, 0.205, 0.174, 0.23, 1.06, 0.66, 1.0, 0.085);
  const sheet2Mesh = new THREE.Mesh(sheet2Geo, hairMat);
  sheet2Mesh.castShadow = true;
  backHairSeg2.add(sheet2Mesh);
  disposables.push(sheet2Geo);

  // Subtle nape locks shown only when wearing steel open-face helm
  const napeHairGroup = new THREE.Group();
  hairGroup.add(napeHairGroup);
  const napeSheetGeo = createStraightHairSheetGeometry(0.184, 0.182, 0.202, 0.175, 0.32, 1.15, 0.35, 1.0, 0.05);
  const napeSheet = new THREE.Mesh(napeSheetGeo, hairMat);
  napeSheet.position.set(0, 0.02, -0.015);
  napeHairGroup.add(napeSheet);
  disposables.push(napeSheetGeo);

  // Purple Backwards Cap Long Hair (ONLY active when Gorra Veloz Morada is equipped)
  const capHairGroup = new THREE.Group();
  capHairGroup.visible = false;
  hairGroup.add(capHairGroup);

  const sweptMainBang = createCurvedHairBlade(0.18, 0.062, -0.18, 0.022, purpleHairMat);
  sweptMainBang.position.set(0.138, 0.154, 0.115);
  sweptMainBang.rotation.z = 0.52;
  capHairGroup.add(sweptMainBang);

  const sweptSubBang = createCurvedHairBlade(0.17, 0.058, -0.18, 0.022, purpleHairMat);
  sweptSubBang.position.set(-0.138, 0.154, 0.115);
  sweptSubBang.rotation.z = -0.52;
  capHairGroup.add(sweptSubBang);

  const leftFrameLock = createCurvedHairBlade(0.4, 0.082, -0.14, 0.02, purpleHairMat);
  leftFrameLock.position.set(-0.158, 0.11, 0.082);
  leftFrameLock.rotation.z = -0.14;
  capHairGroup.add(leftFrameLock);

  const rightFrameLock = createCurvedHairBlade(0.38, 0.078, -0.14, 0.02, purpleHairMat);
  rightFrameLock.position.set(0.158, 0.11, 0.082);
  rightFrameLock.rotation.z = 0.14;
  capHairGroup.add(rightFrameLock);

  const longBackHairPivot = new THREE.Group();
  longBackHairPivot.position.set(0, 0.04, -0.16);
  capHairGroup.add(longBackHairPivot);

  [
    [0, 0.01, -0.018, 0.78, 0.168, 0.24, 0, 0, -0.08],
    [-0.095, 0.02, -0.005, 0.72, 0.134, 0.22, 0, -0.16, -0.07],
    [0.095, 0.02, -0.005, 0.72, 0.134, 0.22, 0, 0.16, -0.07],
    [-0.155, 0.02, 0.05, 0.56, 0.106, 0.16, 0, -0.24, -0.045],
    [0.155, 0.02, 0.05, 0.56, 0.106, 0.16, 0, 0.24, -0.045],
  ].forEach(([lx, ly, lz, len, w, rx, ry, rz, bendZ]) => {
    const tail = createCurvedHairBlade(len, w, rx, bendZ, purpleHairMat);
    tail.position.set(lx, ly, lz);
    tail.rotation.y = ry;
    tail.rotation.z = rz;
    longBackHairPivot.add(tail);
  });

  // =========================================================================
  // EQUIPMENT OVERLAYS ATTACHED CLEANLY TO BONES
  // =========================================================================

  // 1A. Yelmo de Explorador
  const helmGroup = new THREE.Group();
  helmGroup.position.y = 0.212;
  helmGroup.visible = false;
  headGroup.add(helmGroup);

  const helmDomeGeo = new THREE.SphereGeometry(0.208, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58);
  helmDomeGeo.scale(0.98, 1.04, 1.02);
  const helmDome = new THREE.Mesh(helmDomeGeo, steelMat);
  helmDome.rotation.x = -0.24;
  helmDome.castShadow = true;
  helmGroup.add(helmDome);
  disposables.push(helmDomeGeo);

  const helmRim = new THREE.Mesh(new THREE.TorusGeometry(0.201, 0.015, 10, 26), goldMat);
  helmRim.rotation.x = Math.PI / 2 - 0.24;
  helmRim.position.y = 0.012;
  helmGroup.add(helmRim);

  const browV = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.07, 4), goldMat);
  browV.rotation.x = Math.PI;
  browV.rotation.y = Math.PI / 4;
  browV.position.set(0, 0.042, 0.198);
  helmGroup.add(browV);

  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.115, 0.095), darkSteelMat);
    cheek.position.set(side * 0.178, -0.048, 0.035);
    cheek.rotation.z = side * 0.16;
    cheek.rotation.y = -side * 0.25;
    cheek.castShadow = true;
    helmGroup.add(cheek);
  });

  const neckGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.185, 0.215, 0.09, 14, 1, true, Math.PI * 0.65, Math.PI * 0.7),
    darkSteelMat,
  );
  neckGuard.position.set(0, -0.078, -0.018);
  helmGroup.add(neckGuard);

  const crestShape = new THREE.Shape();
  crestShape.moveTo(0.11, 0.14);
  crestShape.quadraticCurveTo(0.04, 0.27, -0.11, 0.24);
  crestShape.quadraticCurveTo(-0.2, 0.15, -0.18, 0.02);
  crestShape.lineTo(-0.11, 0.07);
  crestShape.quadraticCurveTo(0.0, 0.18, 0.11, 0.14);
  const crestGeo = new THREE.ExtrudeGeometry(crestShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  crestGeo.translate(0, 0, -0.009);
  crestGeo.rotateY(Math.PI / 2);
  const helmCrest = new THREE.Mesh(crestGeo, goldMat);
  helmCrest.castShadow = true;
  helmGroup.add(helmCrest);
  disposables.push(crestGeo);

  // 1B. Gorra Veloz Morada
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.228, -0.01);
  capGroup.visible = false;
  headGroup.add(capGroup);

  const capDomeGeo = new THREE.SphereGeometry(0.208, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.54);
  capDomeGeo.scale(1.0, 0.98, 1.03);
  const capDome = new THREE.Mesh(capDomeGeo, capMat);
  capDome.rotation.x = 0.14;
  capDome.castShadow = true;
  capGroup.add(capDome);
  disposables.push(capDomeGeo);

  const capBand = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.019, 10, 28), capVisorMat);
  capBand.rotation.x = Math.PI / 2 + 0.14;
  capBand.position.set(0, -0.024, -0.008);
  capGroup.add(capBand);

  const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), capTrimMat);
  capButton.position.set(0, 0.198, -0.025);
  capGroup.add(capButton);

  const visorShape = new THREE.Shape();
  visorShape.moveTo(-0.135, 0);
  visorShape.quadraticCurveTo(0, -0.185, 0.135, 0);
  visorShape.quadraticCurveTo(0, -0.04, -0.135, 0);
  const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  visorGeo.rotateX(Math.PI / 2);
  const capVisor = new THREE.Mesh(visorGeo, capVisorMat);
  capVisor.position.set(0, -0.028, -0.16);
  capVisor.rotation.x = -0.18;
  capVisor.castShadow = true;
  capGroup.add(capVisor);
  disposables.push(visorGeo);

  // 1C. Capucha Negra de Calavera (Pointed Black Hood reaching shoulders + Right-Shoulder Skull)
  const hoodHeadGroup = new THREE.Group();
  hoodHeadGroup.position.set(0, 0.21, -0.008);
  hoodHeadGroup.visible = false;
  headGroup.add(hoodHeadGroup);

  const hoodCowlGeo = createGothicHoodCowlGeometry();
  const hoodOuterMesh = new THREE.Mesh(hoodCowlGeo, hoodClothMat);
  hoodOuterMesh.castShadow = true;
  hoodHeadGroup.add(hoodOuterMesh);
  const hoodInnerMesh = new THREE.Mesh(hoodCowlGeo, hoodLiningMat);
  hoodHeadGroup.add(hoodInnerMesh);
  disposables.push(hoodCowlGeo);

  // Sleek fitted neck collar linking hood snugly to shoulders (no bulky puff)
  const hoodCollarGeo = new THREE.TorusGeometry(0.116, 0.022, 10, 22);
  hoodCollarGeo.rotateX(Math.PI / 2);
  hoodCollarGeo.scale(1.04, 1.0, 0.9);
  const hoodCollarMesh = new THREE.Mesh(hoodCollarGeo, hoodMantleMat);
  hoodCollarMesh.position.set(0, -0.184, 0.004);
  hoodHeadGroup.add(hoodCollarMesh);
  disposables.push(hoodCollarGeo);

  // Black Hood Shoulder Mantle & Right-Shoulder Skull (attached to chestBone)
  const hoodShoulderGroup = new THREE.Group();
  hoodShoulderGroup.position.set(0, 0.0, 0);
  hoodShoulderGroup.visible = false;
  chestBone.add(hoodShoulderGroup);

  const mantleGeo = createHoodShoulderMantleGeometry();
  const mantleMesh = new THREE.Mesh(mantleGeo, hoodMantleMat);
  mantleMesh.castShadow = true;
  mantleMesh.receiveShadow = true;
  hoodShoulderGroup.add(mantleMesh);
  disposables.push(mantleGeo);

  // Detailed 3D Ivory Bone Skull mounted prominently on the Right Shoulder!
  const shoulderSkull = createShoulderSkullGroup(skullBoneMat, skullSocketMat, darkSteelMat, disposables);
  shoulderSkull.position.set(0.192, 0.168, 0.042);
  shoulderSkull.rotation.set(0.12, 0.42, -0.24);
  shoulderSkull.scale.setScalar(1.14);
  hoodShoulderGroup.add(shoulderSkull);

  // 1C-2. Golden-Yellow Trim Overlay for Capucha Sombría de Calavera (matches user reference stripes)
  const hoodGoldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xca8a04,
    emissiveIntensity: 0.26,
    roughness: 0.34,
    metalness: 0.42,
  });
  disposables.push(hoodGoldTrimMat);

  const hoodGoldTrimHeadGroup = new THREE.Group();
  hoodGoldTrimHeadGroup.visible = false;
  hoodHeadGroup.add(hoodGoldTrimHeadGroup);

  // Angular golden-yellow face border frame (matching reference image 1/3)
  const faceTrimPoints = [
    new THREE.Vector3(-0.078, -0.118, 0.138),
    new THREE.Vector3(-0.148, -0.072, 0.124),
    new THREE.Vector3(-0.156, 0.068, 0.116),
    new THREE.Vector3(-0.088, 0.154, 0.112),
    new THREE.Vector3(0.0, 0.184, 0.116),
    new THREE.Vector3(0.088, 0.154, 0.112),
    new THREE.Vector3(0.156, 0.068, 0.116),
    new THREE.Vector3(0.148, -0.072, 0.124),
    new THREE.Vector3(0.078, -0.118, 0.138),
  ];
  const faceTrimCurve = new THREE.CatmullRomCurve3(faceTrimPoints, false, 'centripetal', 0.15);
  const faceTrimGeo = new THREE.TubeGeometry(faceTrimCurve, 28, 0.017, 6, false);
  const faceTrimMesh = new THREE.Mesh(faceTrimGeo, hoodGoldTrimMat);
  faceTrimMesh.castShadow = true;
  hoodGoldTrimHeadGroup.add(faceTrimMesh);
  disposables.push(faceTrimGeo);

  // Chin-corner golden collar clips (front cheeks)
  const chinTabGeo = new THREE.BoxGeometry(0.032, 0.056, 0.028);
  disposables.push(chinTabGeo);
  [-1, 1].forEach((side) => {
    const tab = new THREE.Mesh(chinTabGeo, hoodGoldTrimMat);
    tab.position.set(side * 0.095, -0.118, 0.128);
    tab.rotation.z = side * 0.18;
    hoodGoldTrimHeadGroup.add(tab);
  });

  // Back-side hood ridge golden edge highlight (matching image 2/3)
  const sideRidgeGeo = new THREE.BoxGeometry(0.016, 0.22, 0.026);
  disposables.push(sideRidgeGeo);
  [-1, 1].forEach((side) => {
    const ridge = new THREE.Mesh(sideRidgeGeo, hoodGoldTrimMat);
    ridge.position.set(side * 0.168, 0.015, -0.018);
    ridge.rotation.z = side * -0.16;
    hoodGoldTrimHeadGroup.add(ridge);
  });

  const hoodGoldTrimShoulderGroup = new THREE.Group();
  hoodGoldTrimShoulderGroup.visible = false;
  hoodShoulderGroup.add(hoodGoldTrimShoulderGroup);

  // Bold yellow-gold horizontal shoulder bands (left & right shoulders, matching images 1/3 & 2/3)
  const shoulderBandGeo = new THREE.BoxGeometry(0.148, 0.028, 0.162);
  disposables.push(shoulderBandGeo);
  [-1, 1].forEach((side) => {
    const band = new THREE.Mesh(shoulderBandGeo, hoodGoldTrimMat);
    band.position.set(side * 0.212, 0.072, 0.0);
    band.rotation.z = side * -0.22;
    hoodGoldTrimShoulderGroup.add(band);
  });

  // Front chest V-trim gold stripe
  const chestStripeGeo = new THREE.BoxGeometry(0.088, 0.022, 0.022);
  disposables.push(chestStripeGeo);
  [-1, 1].forEach((side) => {
    const frontV = new THREE.Mesh(chestStripeGeo, hoodGoldTrimMat);
    frontV.position.set(side * 0.042, 0.048, 0.132);
    frontV.rotation.z = side * 0.42;
    hoodGoldTrimShoulderGroup.add(frontV);
  });

  // Back golden-yellow upward chevron ("^") matching reference image 2/3!
  const backChevronGeo = new THREE.BoxGeometry(0.115, 0.028, 0.022);
  disposables.push(backChevronGeo);
  [-1, 1].forEach((side) => {
    const chev = new THREE.Mesh(backChevronGeo, hoodGoldTrimMat);
    chev.position.set(side * 0.046, 0.028, -0.134);
    chev.rotation.z = side * -0.62;
    hoodGoldTrimShoulderGroup.add(chev);
  });

  // 2. IMPOSING FORM-FITTED GOTHIC STEEL PECHERA (Fitted Cuirass + Gorget + Tiered Spiked Pauldrons + Waist Tassets)
  const pecheraGroup = new THREE.Group();
  pecheraGroup.position.y = -0.22;
  pecheraGroup.visible = false;
  chestBone.add(pecheraGroup);

  const cuirassGeo = createSculptedFemaleTorsoArmorGeometry();
  const cuirassMesh = new THREE.Mesh(cuirassGeo, steelMat);
  cuirassMesh.castShadow = true;
  pecheraGroup.add(cuirassMesh);
  disposables.push(cuirassGeo);

  // Sharp central gothic sternum keel & armored waist band
  const sternumKeelGeo = new THREE.ConeGeometry(0.022, 0.27, 4);
  const sternumKeel = new THREE.Mesh(sternumKeelGeo, goldMat);
  sternumKeel.position.set(0, 0.21, 0.148);
  sternumKeel.rotation.x = Math.PI;
  sternumKeel.scale.set(1.0, 1.0, 0.55);
  pecheraGroup.add(sternumKeel);
  disposables.push(sternumKeelGeo);

  const waistPlateGeo = new THREE.CylinderGeometry(0.136, 0.146, 0.095, 20);
  waistPlateGeo.scale(1.06, 1.0, 0.84);
  const waistPlate = new THREE.Mesh(waistPlateGeo, darkSteelMat);
  waistPlate.position.set(0, 0.062, 0);
  waistPlate.castShadow = true;
  pecheraGroup.add(waistPlate);
  disposables.push(waistPlateGeo);

  // Unified sculpted feminine chestplate contour is integrated cleanly into cuirassGeo (no separate spheres)

  // High armored gorget collar framing the neck + golden V-filigree chest trim
  const gorgetGeo = new THREE.CylinderGeometry(0.095, 0.118, 0.062, 18, 1, true);
  gorgetGeo.scale(1.04, 1.0, 0.9);
  const gorget = new THREE.Mesh(gorgetGeo, darkSteelMat);
  gorget.position.set(0, 0.422, 0);
  pecheraGroup.add(gorget);
  disposables.push(gorgetGeo);

  const chestVTrim = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.015, 8, 18), goldMat);
  chestVTrim.rotation.x = Math.PI / 2 + 0.28;
  chestVTrim.scale.set(1.12, 0.88, 1);
  chestVTrim.position.set(0, 0.382, 0.026);
  pecheraGroup.add(chestVTrim);

  // Fitted Armored Hip Tassets (imposing angled steel skirt plates hugging hips)
  [-1, 1].forEach((side) => {
    const tassetGeo = new THREE.BoxGeometry(0.125, 0.155, 0.022);
    const tasset = new THREE.Mesh(tassetGeo, darkSteelMat);
    tasset.position.set(side * 0.126, -0.025, 0.052);
    tasset.rotation.set(-0.18, side * 0.42, side * 0.24);
    tasset.castShadow = true;
    pecheraGroup.add(tasset);

    const tassetTrim = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.018, 0.026), goldMat);
    tassetTrim.position.set(side * 0.132, -0.092, 0.062);
    tassetTrim.rotation.set(-0.18, side * 0.42, side * 0.24);
    pecheraGroup.add(tassetTrim);
    disposables.push(tassetGeo);
  });

  // IMPOSING TIERED GOTHIC PAULDRONS (Double-layered angular shoulder armor + golden ridge fins)
  [-1, 1].forEach((side) => {
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(side * 0.185, 0.385, 0);
    pauldronGroup.rotation.z = side * -0.26;

    const mainPlateGeo = new THREE.SphereGeometry(0.106, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
    mainPlateGeo.scale(1.14, 0.94, 1.06);
    const mainPlate = new THREE.Mesh(mainPlateGeo, darkSteelMat);
    mainPlate.castShadow = true;
    pauldronGroup.add(mainPlate);

    const lowerLameGeo = new THREE.SphereGeometry(0.096, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48);
    lowerLameGeo.scale(1.12, 0.85, 1.02);
    const lowerLame = new THREE.Mesh(lowerLameGeo, steelMat);
    lowerLame.position.set(side * 0.018, -0.042, 0);
    lowerLame.rotation.z = side * -0.18;
    lowerLame.castShadow = true;
    pauldronGroup.add(lowerLame);

    // Swept golden gothic shoulder crest & spike
    const crestRimGeo = new THREE.TorusGeometry(0.102, 0.012, 8, 18, Math.PI);
    const crestRim = new THREE.Mesh(crestRimGeo, goldMat);
    crestRim.rotation.y = Math.PI / 2;
    crestRim.position.set(side * 0.01, 0.012, 0);
    pauldronGroup.add(crestRim);

    const shoulderSpikeGeo = new THREE.ConeGeometry(0.022, 0.088, 4);
    const shoulderSpike = new THREE.Mesh(shoulderSpikeGeo, goldMat);
    shoulderSpike.position.set(side * 0.074, 0.068, 0);
    shoulderSpike.rotation.z = side * -0.78;
    shoulderSpike.castShadow = true;
    pauldronGroup.add(shoulderSpike);

    pecheraGroup.add(pauldronGroup);
    disposables.push(mainPlateGeo, lowerLameGeo, crestRimGeo, shoulderSpikeGeo);
  });

  // 3. IMPOSING FORM-FITTED GUANTES (Sculpted Vambrace + Sharp Elbow Couter + Ridged Hand Gauntlet)
  const buildBracer = (elbowBone: THREE.Bone, wristBone: THREE.Bone, side: -1 | 1) => {
    const forearm = new THREE.Group();
    const bracer = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.032, 0.2, 14), darkSteelMat);
    bracer.position.y = -0.11;
    bracer.castShadow = true;
    forearm.add(bracer);

    // Sharp armored elbow couter wing
    const couter = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.082, 4), steelMat);
    couter.position.set(side * 0.024, 0.008, -0.026);
    couter.rotation.set(-0.55, 0, side * -0.65);
    couter.castShadow = true;
    forearm.add(couter);

    const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.009, 6, 14), goldMat);
    goldRim.rotation.x = Math.PI / 2;
    goldRim.position.y = -0.024;
    forearm.add(goldRim);

    const ridgeBar = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.018), goldMat);
    ridgeBar.position.set(side * 0.036, -0.108, 0);
    forearm.add(ridgeBar);

    forearm.visible = false;
    elbowBone.add(forearm);

    const handGuard = new THREE.Group();
    const gloveBack = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.072, 0.036), darkSteelMat);
    gloveBack.position.set(0, -0.044, 0.006);
    gloveBack.castShadow = true;
    handGuard.add(gloveBack);
    const knuckleBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.042), goldMat);
    knuckleBar.position.set(0, -0.068, 0.012);
    handGuard.add(knuckleBar);
    handGuard.visible = false;
    wristBone.add(handGuard);

    return { forearm, handGuard };
  };
  const guanteLeft = buildBracer(leftElbowBone, leftWristBone, -1);
  const guanteRight = buildBracer(rightElbowBone, rightWristBone, 1);

  // 4. IMPOSING FORM-FITTED GREBAS (Sculpted Thigh Cuisses + Winged Gothic Knee Poleyns)
  const buildGreba = (hipBone: THREE.Bone, kneeBone: THREE.Bone, side: -1 | 1) => {
    const thigh = new THREE.Group();
    const cuisse = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.072, 0.28, 16), darkSteelMat);
    cuisse.position.y = -0.18;
    cuisse.castShadow = true;
    thigh.add(cuisse);
    const thighRidge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.024), goldMat);
    thighRidge.position.set(0, -0.18, 0.076);
    thigh.add(thighRidge);
    thigh.visible = false;
    hipBone.add(thigh);

    const kneeGuard = new THREE.Group();
    const poleyn = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.115, 4), steelMat);
    poleyn.position.set(0, 0.008, 0.056);
    poleyn.rotation.x = Math.PI * 0.42;
    poleyn.castShadow = true;
    kneeGuard.add(poleyn);
    const kneeWing = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.076, 0.048), goldMat);
    kneeWing.position.set(side * 0.054, 0.006, 0.02);
    kneeWing.rotation.z = side * -0.22;
    kneeGuard.add(kneeWing);
    kneeGuard.visible = false;
    kneeBone.add(kneeGuard);
    return { thigh, kneeGuard };
  };
  const grebaLeft = buildGreba(leftHipBone, leftKneeBone, -1);
  const grebaRight = buildGreba(rightHipBone, rightKneeBone, 1);

  // 5. IMPOSING FORM-FITTED BOTAS (Sculpted Steel Shin Greaves + Front Crest + Armored Sabatons)
  const buildBota = (kneeBone: THREE.Bone, ankleBone: THREE.Bone) => {
    const g = new THREE.Group();
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.052, 0.3, 16), steelMat);
    cuff.position.y = -0.21;
    cuff.castShadow = true;
    g.add(cuff);
    const shinCrest = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.26, 4), goldMat);
    shinCrest.position.set(0, -0.2, 0.062);
    shinCrest.rotation.x = Math.PI;
    g.add(shinCrest);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.011, 6, 16), goldMat);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = -0.09;
    g.add(strap);
    g.visible = false;
    kneeBone.add(g);

    const bootSabaton = new THREE.Group();
    const footPlate = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.1, 6, 12), darkSteelMat);
    footPlate.rotation.x = Math.PI / 2;
    footPlate.scale.set(1.06, 1, 0.78);
    footPlate.position.set(0, -0.04, 0.044);
    footPlate.castShadow = true;
    bootSabaton.add(footPlate);
    const toeCap = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.068, 4), goldMat);
    toeCap.rotation.x = Math.PI / 2;
    toeCap.position.set(0, -0.048, 0.125);
    bootSabaton.add(toeCap);
    bootSabaton.visible = false;
    ankleBone.add(bootSabaton);

    return { cuffGroup: g, bootSabaton };
  };
  const botaLeft = buildBota(leftKneeBone, leftAnkleBone);
  const botaRight = buildBota(rightKneeBone, rightAnkleBone);

  // =========================================================================
  // FUTURISTIC AEGIS VANGUARDIA 5-PIECE TACTICAL ARMOR (Matte Titanium + Carbon Hex + Ice-White LEDs)
  // =========================================================================

  // F1. Casco Táctico Aegis (Enclosed Matte Dark Titanium Helmet + Smoked Visor + Ice-White LEDs)
  const futuristicHelmGroup = new THREE.Group();
  futuristicHelmGroup.position.set(0, 0.208, 0);
  futuristicHelmGroup.visible = false;
  headGroup.add(futuristicHelmGroup);

  // R1. Corona del Rey Arturo (Pure Sculpted 24K Gold Open-Top Filigree Fleur-de-Lis Crown)
  const arthurCrownGroup = new THREE.Group();
  arthurCrownGroup.position.set(0, 0.378, -0.005);
  arthurCrownGroup.visible = false;
  headGroup.add(arthurCrownGroup);

  const arthurGoldMat = new THREE.MeshStandardMaterial({
    color: 0xffcf40,
    emissive: 0x9a5b08,
    emissiveIntensity: 0.28,
    roughness: 0.16,
    metalness: 0.94,
  });
  const arthurDeepGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd99414,
    emissive: 0x6d3b04,
    emissiveIntensity: 0.22,
    roughness: 0.24,
    metalness: 0.9,
  });

  // Sculpted open solid gold circlet band + double lower trim rims
  const arthurBandGeo = new THREE.CylinderGeometry(0.154, 0.145, 0.056, 28, 1, true);
  const arthurBand = new THREE.Mesh(arthurBandGeo, arthurGoldMat);
  arthurBand.castShadow = true;
  arthurCrownGroup.add(arthurBand);

  const arthurBaseRimGeo = new THREE.TorusGeometry(0.146, 0.011, 10, 32);
  arthurBaseRimGeo.rotateX(Math.PI / 2);
  const arthurBaseRim1 = new THREE.Mesh(arthurBaseRimGeo, arthurGoldMat);
  arthurBaseRim1.position.y = -0.027;
  arthurCrownGroup.add(arthurBaseRim1);
  const arthurBaseRim2 = new THREE.Mesh(arthurBaseRimGeo, arthurDeepGoldMat);
  arthurBaseRim2.position.y = -0.014;
  arthurBaseRim2.scale.setScalar(1.015);
  arthurCrownGroup.add(arthurBaseRim2);

  // 8 ornate tall fleur-de-lis golden spires with side curling scrollwork petals & embossed medallions
  const arthurMainPetalGeo = new THREE.ConeGeometry(0.022, 0.105, 6);
  const arthurSidePetalGeo = new THREE.SphereGeometry(0.018, 10, 8);
  arthurSidePetalGeo.scale(1.15, 0.85, 0.55);
  const arthurMedallionGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.012, 10);
  arthurMedallionGeo.rotateX(Math.PI / 2);
  const arthurTipGeo = new THREE.OctahedronGeometry(0.011, 0);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const spireHolder = new THREE.Group();
    spireHolder.rotation.y = a;
    arthurCrownGroup.add(spireHolder);

    // Tall central sculpted gold fleur-de-lis spire flaring slightly outward
    const spire = new THREE.Mesh(arthurMainPetalGeo, arthurGoldMat);
    spire.position.set(0, isMajor ? 0.072 : 0.056, 0.156);
    spire.rotation.x = 0.16;
    spire.scale.set(isMajor ? 1.18 : 0.85, isMajor ? 1.18 : 0.88, isMajor ? 0.85 : 0.65);
    spireHolder.add(spire);

    // Tip diamond-point gold finial
    const tip = new THREE.Mesh(arthurTipGeo, arthurGoldMat);
    tip.position.set(0, isMajor ? 0.132 : 0.102, 0.167);
    spireHolder.add(tip);

    // Curling left & right golden scrollwork petals flanking each spire
    const leftCurl = new THREE.Mesh(arthurSidePetalGeo, arthurGoldMat);
    leftCurl.position.set(isMajor ? -0.026 : -0.019, isMajor ? 0.068 : 0.054, 0.155);
    leftCurl.rotation.z = 0.48;
    spireHolder.add(leftCurl);

    const rightCurl = new THREE.Mesh(arthurSidePetalGeo, arthurGoldMat);
    rightCurl.position.set(isMajor ? 0.026 : 0.019, isMajor ? 0.068 : 0.054, 0.155);
    rightCurl.rotation.z = -0.48;
    spireHolder.add(rightCurl);

    // Embossed baroque gold medallion on the band
    const medallion = new THREE.Mesh(arthurMedallionGeo, arthurDeepGoldMat);
    medallion.position.set(0, 0.004, 0.151);
    spireHolder.add(medallion);
  }

  // R2. Corona Imperial Carmesí (Plush Crimson Velvet Dome + Pearl-Studded Gold Arches + Orb & Cross + Rubies & Sapphires)
  const crimsonCrownGroup = new THREE.Group();
  crimsonCrownGroup.position.set(0, 0.376, -0.005);
  crimsonCrownGroup.visible = false;
  headGroup.add(crimsonCrownGroup);

  const imperialGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf7c948,
    emissive: 0x8f4e06,
    emissiveIntensity: 0.25,
    roughness: 0.19,
    metalness: 0.92,
  });
  const crimsonVelvetMat = new THREE.MeshStandardMaterial({
    color: 0xa6091b,
    emissive: 0x3b0208,
    emissiveIntensity: 0.22,
    roughness: 0.88,
    metalness: 0.05,
  });
  const imperialRubyMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x991b1b,
    emissiveIntensity: 0.55,
    roughness: 0.12,
    metalness: 0.2,
  });
  const imperialSapphireMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.5,
    roughness: 0.14,
    metalness: 0.22,
  });
  const pearlMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2e8f0,
    emissiveIntensity: 0.2,
    roughness: 0.18,
    metalness: 0.15,
  });

  // Wide royal gold circlet with braided top & bottom rope borders
  const impBandGeo = new THREE.CylinderGeometry(0.152, 0.148, 0.068, 28);
  const impBand = new THREE.Mesh(impBandGeo, imperialGoldMat);
  impBand.castShadow = true;
  crimsonCrownGroup.add(impBand);

  const impRopeGeo = new THREE.TorusGeometry(0.153, 0.009, 10, 32);
  impRopeGeo.rotateX(Math.PI / 2);
  const impRopeBot = new THREE.Mesh(impRopeGeo, imperialGoldMat);
  impRopeBot.position.y = -0.032;
  crimsonCrownGroup.add(impRopeBot);
  const impRopeTop = new THREE.Mesh(impRopeGeo, imperialGoldMat);
  impRopeTop.position.y = 0.032;
  crimsonCrownGroup.add(impRopeTop);

  // Plush crimson velvet inner cap dome rising above the band
  const velvetCapGeo = new THREE.SphereGeometry(0.146, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58);
  velvetCapGeo.scale(1.03, 0.78, 1.03);
  const velvetCap = new THREE.Mesh(velvetCapGeo, crimsonVelvetMat);
  velvetCap.position.y = 0.028;
  crimsonCrownGroup.add(velvetCap);

  // Alternating rectangular rubies & oval blue sapphires inlaid around the gold circlet
  const rubyBoxGeo = new THREE.BoxGeometry(0.026, 0.018, 0.01);
  const sapphireGeo = new THREE.SphereGeometry(0.011, 10, 8);
  sapphireGeo.scale(0.85, 1.05, 0.55);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isRuby = i % 2 === 0;
    const gem = new THREE.Mesh(
      isRuby ? rubyBoxGeo : sapphireGeo,
      isRuby ? imperialRubyMat : imperialSapphireMat,
    );
    gem.position.set(Math.sin(a) * 0.154, 0, Math.cos(a) * 0.154);
    gem.rotation.y = a;
    crimsonCrownGroup.add(gem);
  }

  // 4 Gold Imperial Arches curving over the red velvet cap, studded with lustrous white pearls
  const archCurvePoints = [
    new THREE.Vector3(0, 0.035, 0.15),
    new THREE.Vector3(0, 0.135, 0.152),
    new THREE.Vector3(0, 0.185, 0.078),
    new THREE.Vector3(0, 0.158, 0.0),
  ];
  const archCurve = new THREE.CatmullRomCurve3(archCurvePoints);
  const archTubeGeo = new THREE.TubeGeometry(archCurve, 18, 0.013, 8, false);
  const pearlGeo = new THREE.SphereGeometry(0.0085, 8, 8);
  const impFleurGeo = new THREE.ConeGeometry(0.02, 0.056, 5);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const archHolder = new THREE.Group();
    archHolder.rotation.y = a;
    crimsonCrownGroup.add(archHolder);

    const archMesh = new THREE.Mesh(archTubeGeo, imperialGoldMat);
    archHolder.add(archMesh);

    // Ornate gold fleur-de-lis crest at the base of each arch
    const fleur = new THREE.Mesh(impFleurGeo, imperialGoldMat);
    fleur.position.set(0, 0.06, 0.156);
    archHolder.add(fleur);

    // White pearls lined cleanly along the outer ridge of each golden arch
    for (let p = 1; p <= 5; p++) {
      const pt = archCurve.getPoint(p / 6.2);
      const pearl = new THREE.Mesh(pearlGeo, pearlMat);
      pearl.position.set(pt.x, pt.y + 0.011, pt.z + 0.008);
      archHolder.add(pearl);
    }
  }

  // Golden Monde Orb + Maltese Cross Finial at the summit of the Imperial Crown
  const orbGeo = new THREE.SphereGeometry(0.026, 14, 12);
  const orbMesh = new THREE.Mesh(orbGeo, imperialGoldMat);
  orbMesh.position.set(0, 0.168, 0);
  crimsonCrownGroup.add(orbMesh);

  const crossVertGeo = new THREE.BoxGeometry(0.012, 0.058, 0.008);
  const crossHorizGeo = new THREE.BoxGeometry(0.042, 0.012, 0.008);
  const crossV = new THREE.Mesh(crossVertGeo, imperialGoldMat);
  crossV.position.set(0, 0.214, 0);
  crimsonCrownGroup.add(crossV);
  const crossH = new THREE.Mesh(crossHorizGeo, imperialGoldMat);
  crossH.position.set(0, 0.218, 0);
  crimsonCrownGroup.add(crossH);

  disposables.push(
    arthurGoldMat,
    arthurDeepGoldMat,
    arthurBandGeo,
    arthurBaseRimGeo,
    arthurMainPetalGeo,
    arthurSidePetalGeo,
    arthurMedallionGeo,
    arthurTipGeo,
    imperialGoldMat,
    crimsonVelvetMat,
    imperialRubyMat,
    imperialSapphireMat,
    pearlMat,
    impBandGeo,
    impRopeGeo,
    velvetCapGeo,
    rubyBoxGeo,
    sapphireGeo,
    archTubeGeo,
    pearlGeo,
    impFleurGeo,
    orbGeo,
    crossVertGeo,
    crossHorizGeo,
  );

  const fHelmShellGeo = new THREE.SphereGeometry(0.214, 24, 18);
  fHelmShellGeo.scale(1.025, 1.0, 1.045);
  const fHelmShell = new THREE.Mesh(fHelmShellGeo, titaniumMat);
  fHelmShell.castShadow = true;
  futuristicHelmGroup.add(fHelmShell);
  disposables.push(fHelmShellGeo);

  // Sculpted dorsal crown keel & rear occipital plate
  const fHelmCrestGeo = new THREE.BoxGeometry(0.056, 0.036, 0.33);
  const fHelmCrest = new THREE.Mesh(fHelmCrestGeo, darkTitaniumMat);
  fHelmCrest.position.set(0, 0.194, -0.02);
  fHelmCrest.rotation.x = 0.08;
  fHelmCrest.castShadow = true;
  futuristicHelmGroup.add(fHelmCrest);
  disposables.push(fHelmCrestGeo);

  // Curved dark smoked tactical visor shield wrapping cleanly over the eyes
  const fVisorGeo = new THREE.CylinderGeometry(
    0.206,
    0.201,
    0.118,
    24,
    1,
    true,
    -Math.PI * 0.34,
    Math.PI * 0.68,
  );
  fVisorGeo.scale(1.02, 1.0, 1.06);
  const fVisor = new THREE.Mesh(fVisorGeo, visorGlassMat);
  fVisor.position.set(0, 0.018, 0.014);
  futuristicHelmGroup.add(fVisor);
  disposables.push(fVisorGeo);

  // Crisp ice-white LED visor brow strip + twin angled temple accent lines
  const fVisorBrowLedGeo = new THREE.TorusGeometry(0.208, 0.0065, 8, 22, Math.PI * 0.52);
  fVisorBrowLedGeo.rotateX(Math.PI / 2);
  fVisorBrowLedGeo.rotateY(-Math.PI * 0.26);
  const fVisorBrowLed = new THREE.Mesh(fVisorBrowLedGeo, iceLedMat);
  fVisorBrowLed.position.set(0, 0.082, 0.012);
  futuristicHelmGroup.add(fVisorBrowLed);
  disposables.push(fVisorBrowLedGeo);

  // Angular jaw/chin armor guard & lower breather faceplate
  const fJawGeo = new THREE.CylinderGeometry(0.188, 0.146, 0.11, 18, 1, false, -Math.PI * 0.42, Math.PI * 0.84);
  fJawGeo.scale(1.03, 1.0, 1.08);
  const fJaw = new THREE.Mesh(fJawGeo, darkTitaniumMat);
  fJaw.position.set(0, -0.086, 0.024);
  fJaw.castShadow = true;
  futuristicHelmGroup.add(fJaw);
  disposables.push(fJawGeo);

  const fChinVentGeo = new THREE.BoxGeometry(0.086, 0.044, 0.046);
  const fChinVent = new THREE.Mesh(fChinVentGeo, carbonHexMat);
  fChinVent.position.set(0, -0.092, 0.202);
  fChinVent.rotation.x = 0.22;
  futuristicHelmGroup.add(fChinVent);
  disposables.push(fChinVentGeo);

  // Side comm-pods with crisp ice-white LED temple bars
  [-1, 1].forEach((side) => {
    const earPodGeo = new THREE.CylinderGeometry(0.052, 0.048, 0.036, 14);
    earPodGeo.rotateZ(Math.PI / 2);
    const earPod = new THREE.Mesh(earPodGeo, darkTitaniumMat);
    earPod.position.set(side * 0.208, -0.012, -0.008);
    earPod.castShadow = true;
    futuristicHelmGroup.add(earPod);

    const earLedGeo = new THREE.BoxGeometry(0.012, 0.046, 0.012);
    const earLed = new THREE.Mesh(earLedGeo, iceLedMat);
    earLed.position.set(side * 0.224, -0.008, 0.012);
    earLed.rotation.x = -0.26;
    futuristicHelmGroup.add(earLed);

    const templeLedGeo = new THREE.BoxGeometry(0.012, 0.011, 0.072);
    const templeLed = new THREE.Mesh(templeLedGeo, iceLedMat);
    templeLed.position.set(side * 0.186, 0.078, 0.086);
    templeLed.rotation.y = side * -0.45;
    futuristicHelmGroup.add(templeLed);

    disposables.push(earPodGeo, earLedGeo, templeLedGeo);
  });

  // Neck thermal seal collar
  const fHelmSealGeo = new THREE.TorusGeometry(0.118, 0.02, 10, 22);
  fHelmSealGeo.rotateX(Math.PI / 2);
  const fHelmSeal = new THREE.Mesh(fHelmSealGeo, carbonHexMat);
  fHelmSeal.position.set(0, -0.172, 0);
  futuristicHelmGroup.add(fHelmSeal);
  disposables.push(fHelmSealGeo);

  // F2. Pechera Táctica Aegis (Carbon-Hex Undersuit + Flat-Angled Unified Titanium Chestplate + Ice-White LEDs + Utility Belt)
  const futuristicPecheraGroup = new THREE.Group();
  futuristicPecheraGroup.position.y = -0.22;
  futuristicPecheraGroup.visible = false;
  chestBone.add(futuristicPecheraGroup);

  // Fitted dark hexagonal carbon-fiber tactical undersuit base
  const fUndersuitGeo = createSculptedFemaleTorsoArmorGeometry();
  fUndersuitGeo.scale(0.985, 1.0, 0.985);
  const fUndersuit = new THREE.Mesh(fUndersuitGeo, carbonHexMat);
  fUndersuit.castShadow = true;
  futuristicPecheraGroup.add(fUndersuit);
  disposables.push(fUndersuitGeo);

  // Sleek unified flat-angled matte titanium chestplate (ZERO protruding spheres, inspired by Ryder reference)
  const fChestPlateGeo = createFuturisticTorsoPlateGeometry();
  const fChestPlate = new THREE.Mesh(fChestPlateGeo, titaniumMat);
  fChestPlate.castShadow = true;
  futuristicPecheraGroup.add(fChestPlate);
  disposables.push(fChestPlateGeo);

  // Faceted central sternum plate & segmented abdominal core armor
  const fSternumGeo = new THREE.BoxGeometry(0.145, 0.135, 0.032);
  const fSternum = new THREE.Mesh(fSternumGeo, darkTitaniumMat);
  fSternum.position.set(0, 0.315, 0.142);
  fSternum.rotation.x = -0.14;
  fSternum.castShadow = true;
  futuristicPecheraGroup.add(fSternum);
  disposables.push(fSternumGeo);

  for (let seg = 0; seg < 3; seg++) {
    const abW = 0.128 - seg * 0.012;
    const abGeo = new THREE.BoxGeometry(abW, 0.038, 0.024);
    const abPlate = new THREE.Mesh(abGeo, darkTitaniumMat);
    abPlate.position.set(0, 0.215 - seg * 0.044, 0.136 - seg * 0.01);
    abPlate.rotation.x = 0.08;
    futuristicPecheraGroup.add(abPlate);
    disposables.push(abGeo);
  }

  // High armored futuristic collar framing the neck + twin ice-white collar ticks
  const fCollarGeo = new THREE.CylinderGeometry(0.104, 0.128, 0.084, 20, 1, true);
  fCollarGeo.scale(1.06, 1.0, 0.94);
  const fCollar = new THREE.Mesh(fCollarGeo, darkTitaniumMat);
  fCollar.position.set(0, 0.432, -0.004);
  fCollar.castShadow = true;
  futuristicPecheraGroup.add(fCollar);
  disposables.push(fCollarGeo);

  // Crisp Ice-White LED Tactical Strips (Clavicles, Rib Flanks & Rear Spine Thruster Vents)
  [-1, 1].forEach((side) => {
    // Upper chest / clavicle diagonal LED bar
    const clavLedGeo = new THREE.BoxGeometry(0.088, 0.01, 0.012);
    const clavLed = new THREE.Mesh(clavLedGeo, iceLedMat);
    clavLed.position.set(side * 0.072, 0.378, 0.138);
    clavLed.rotation.set(-0.18, side * -0.26, side * 0.32);
    futuristicPecheraGroup.add(clavLed);

    // Lower rib / flank diagonal LED slit
    const ribLedGeo = new THREE.BoxGeometry(0.068, 0.009, 0.012);
    const ribLed = new THREE.Mesh(ribLedGeo, iceLedMat);
    ribLed.position.set(side * 0.118, 0.235, 0.112);
    ribLed.rotation.set(0.08, side * -0.62, side * -0.44);
    futuristicPecheraGroup.add(ribLed);

    // Rear spine vertical ice-white tactical LED bar
    const backLedGeo = new THREE.BoxGeometry(0.011, 0.15, 0.014);
    const backLed = new THREE.Mesh(backLedGeo, iceLedMat);
    backLed.position.set(side * 0.044, 0.31, -0.145);
    backLed.rotation.z = side * 0.09;
    futuristicPecheraGroup.add(backLed);

    // Collar front accent tick
    const collarTickGeo = new THREE.BoxGeometry(0.026, 0.008, 0.012);
    const collarTick = new THREE.Mesh(collarTickGeo, iceLedMat);
    collarTick.position.set(side * 0.056, 0.445, 0.096);
    collarTick.rotation.y = side * -0.48;
    futuristicPecheraGroup.add(collarTick);

    disposables.push(clavLedGeo, ribLedGeo, backLedGeo, collarTickGeo);
  });

  // Back armor reactor/spine pod (sleek flat profile so Reencarnación wings never clip!)
  const fSpinePodGeo = new THREE.BoxGeometry(0.118, 0.21, 0.036);
  const fSpinePod = new THREE.Mesh(fSpinePodGeo, darkTitaniumMat);
  fSpinePod.position.set(0, 0.31, -0.132);
  fSpinePod.castShadow = true;
  futuristicPecheraGroup.add(fSpinePod);
  disposables.push(fSpinePodGeo);

  // Layered Angular Futuristic Shoulder Pauldrons with Ice-White LED Trim
  [-1, 1].forEach((side) => {
    const fPauldron = new THREE.Group();
    fPauldron.position.set(side * 0.184, 0.382, 0);
    fPauldron.rotation.z = side * -0.24;

    const topShellGeo = new THREE.BoxGeometry(0.128, 0.068, 0.158);
    const topShell = new THREE.Mesh(topShellGeo, titaniumMat);
    topShell.position.set(side * 0.012, 0.016, 0);
    topShell.rotation.z = side * -0.22;
    topShell.castShadow = true;
    fPauldron.add(topShell);

    const subShellGeo = new THREE.BoxGeometry(0.096, 0.092, 0.132);
    const subShell = new THREE.Mesh(subShellGeo, darkTitaniumMat);
    subShell.position.set(side * 0.036, -0.044, 0);
    subShell.rotation.z = side * -0.16;
    subShell.castShadow = true;
    fPauldron.add(subShell);

    const shoulderLedGeo = new THREE.BoxGeometry(0.012, 0.011, 0.126);
    const shoulderLed = new THREE.Mesh(shoulderLedGeo, iceLedMat);
    shoulderLed.position.set(side * 0.072, 0.01, 0.008);
    fPauldron.add(shoulderLed);

    futuristicPecheraGroup.add(fPauldron);
    disposables.push(topShellGeo, subShellGeo, shoulderLedGeo);
  });

  // Tactical Utility Waist Belt + Hip Pouches + Micro Ice-White Buckle LED
  const fBeltGeo = new THREE.CylinderGeometry(0.146, 0.154, 0.074, 22);
  fBeltGeo.scale(1.06, 1.0, 0.88);
  const fBelt = new THREE.Mesh(fBeltGeo, darkTitaniumMat);
  fBelt.position.set(0, 0.042, 0);
  fBelt.castShadow = true;
  futuristicPecheraGroup.add(fBelt);

  const fBuckleGeo = new THREE.BoxGeometry(0.072, 0.056, 0.03);
  const fBuckle = new THREE.Mesh(fBuckleGeo, titaniumMat);
  fBuckle.position.set(0, 0.042, 0.138);
  futuristicPecheraGroup.add(fBuckle);

  const fBuckleLedGeo = new THREE.BoxGeometry(0.036, 0.009, 0.012);
  const fBuckleLed = new THREE.Mesh(fBuckleLedGeo, iceLedMat);
  fBuckleLed.position.set(0, 0.042, 0.152);
  futuristicPecheraGroup.add(fBuckleLed);
  disposables.push(fBeltGeo, fBuckleGeo, fBuckleLedGeo);

  // Side hip utility pouches matching reference silhouette
  [-1, 1].forEach((side) => {
    const pouchGeo = new THREE.BoxGeometry(0.052, 0.076, 0.078);
    const pouch = new THREE.Mesh(pouchGeo, darkTitaniumMat);
    pouch.position.set(side * 0.156, 0.025, 0.044);
    pouch.rotation.y = side * -0.35;
    pouch.castShadow = true;
    futuristicPecheraGroup.add(pouch);

    const rearPouchGeo = new THREE.BoxGeometry(0.056, 0.068, 0.064);
    const rearPouch = new THREE.Mesh(rearPouchGeo, carbonHexMat);
    rearPouch.position.set(side * 0.122, 0.028, -0.095);
    rearPouch.rotation.y = side * 0.55;
    futuristicPecheraGroup.add(rearPouch);

    disposables.push(pouchGeo, rearPouchGeo);
  });

  // F3. Guantes Tácticos Aegis (Sleek Carbon-Hex Forearm + Titanium Vambrace + Ice-White LED Strip)
  const buildFuturisticGuante = (elbowBone: THREE.Bone, wristBone: THREE.Bone, side: -1 | 1) => {
    const forearm = new THREE.Group();
    // Sleek radii <= 0.041..0.030 so glowing wrist manillas sit cleanly over them without clipping
    const sleeveGeo = new THREE.CylinderGeometry(0.041, 0.03, 0.2, 14);
    const sleeve = new THREE.Mesh(sleeveGeo, carbonHexMat);
    sleeve.position.y = -0.108;
    sleeve.castShadow = true;
    forearm.add(sleeve);

    const vambraceGeo = new THREE.BoxGeometry(0.024, 0.165, 0.056);
    const vambrace = new THREE.Mesh(vambraceGeo, titaniumMat);
    vambrace.position.set(side * 0.032, -0.102, 0);
    vambrace.castShadow = true;
    forearm.add(vambrace);

    const elbowCapGeo = new THREE.BoxGeometry(0.048, 0.052, 0.044);
    const elbowCap = new THREE.Mesh(elbowCapGeo, darkTitaniumMat);
    elbowCap.position.set(side * 0.014, 0.0, -0.024);
    elbowCap.rotation.x = -0.35;
    forearm.add(elbowCap);

    const armLedGeo = new THREE.BoxGeometry(0.008, 0.115, 0.01);
    const armLed = new THREE.Mesh(armLedGeo, iceLedMat);
    armLed.position.set(side * 0.045, -0.098, 0.004);
    forearm.add(armLed);

    forearm.visible = false;
    elbowBone.add(forearm);

    const handGuard = new THREE.Group();
    const glovePlateGeo = new THREE.BoxGeometry(0.064, 0.068, 0.034);
    const glovePlate = new THREE.Mesh(glovePlateGeo, darkTitaniumMat);
    glovePlate.position.set(0, -0.042, 0.006);
    glovePlate.castShadow = true;
    handGuard.add(glovePlate);

    const knucklePlateGeo = new THREE.BoxGeometry(0.068, 0.018, 0.038);
    const knucklePlate = new THREE.Mesh(knucklePlateGeo, titaniumMat);
    knucklePlate.position.set(0, -0.066, 0.01);
    handGuard.add(knucklePlate);

    const handLedGeo = new THREE.BoxGeometry(0.028, 0.008, 0.008);
    const handLed = new THREE.Mesh(handLedGeo, iceLedMat);
    handLed.position.set(0, -0.036, 0.024);
    handGuard.add(handLed);

    handGuard.visible = false;
    wristBone.add(handGuard);

    disposables.push(
      sleeveGeo,
      vambraceGeo,
      elbowCapGeo,
      armLedGeo,
      glovePlateGeo,
      knucklePlateGeo,
      handLedGeo,
    );
    return { forearm, handGuard };
  };
  const futuristicGuanteLeft = buildFuturisticGuante(leftElbowBone, leftWristBone, -1);
  const futuristicGuanteRight = buildFuturisticGuante(rightElbowBone, rightWristBone, 1);

  // F4. Grebas Tácticas Aegis (Carbon-Hex Thigh Wrap + Titanium Thigh Armor + Ice-White LEDs + Segmented Knee Pads)
  const buildFuturisticGreba = (hipBone: THREE.Bone, kneeBone: THREE.Bone, side: -1 | 1) => {
    const thigh = new THREE.Group();
    const hexWrapGeo = new THREE.CylinderGeometry(0.094, 0.072, 0.29, 16);
    const hexWrap = new THREE.Mesh(hexWrapGeo, carbonHexMat);
    hexWrap.position.y = -0.175;
    hexWrap.castShadow = true;
    thigh.add(hexWrap);

    const frontPlateGeo = new THREE.BoxGeometry(0.092, 0.22, 0.034);
    const frontPlate = new THREE.Mesh(frontPlateGeo, titaniumMat);
    frontPlate.position.set(0, -0.175, 0.076);
    frontPlate.rotation.x = 0.06;
    frontPlate.castShadow = true;
    thigh.add(frontPlate);

    const sidePlateGeo = new THREE.BoxGeometry(0.032, 0.23, 0.105);
    const sidePlate = new THREE.Mesh(sidePlateGeo, darkTitaniumMat);
    sidePlate.position.set(side * 0.082, -0.165, 0.006);
    sidePlate.rotation.z = side * -0.08;
    sidePlate.castShadow = true;
    thigh.add(sidePlate);

    const thighLedGeo = new THREE.BoxGeometry(0.009, 0.14, 0.011);
    const thighLed = new THREE.Mesh(thighLedGeo, iceLedMat);
    thighLed.position.set(side * 0.098, -0.165, 0.022);
    thighLed.rotation.z = side * -0.08;
    thigh.add(thighLed);

    thigh.visible = false;
    hipBone.add(thigh);

    const kneeGuard = new THREE.Group();
    const kneeCapGeo = new THREE.BoxGeometry(0.096, 0.096, 0.044);
    const kneeCap = new THREE.Mesh(kneeCapGeo, titaniumMat);
    kneeCap.position.set(0, 0.006, 0.064);
    kneeCap.rotation.x = -0.12;
    kneeCap.castShadow = true;
    kneeGuard.add(kneeCap);

    const kneeBezelGeo = new THREE.BoxGeometry(0.112, 0.056, 0.038);
    const kneeBezel = new THREE.Mesh(kneeBezelGeo, darkTitaniumMat);
    kneeBezel.position.set(0, 0.006, 0.048);
    kneeGuard.add(kneeBezel);

    const kneeLedGeo = new THREE.BoxGeometry(0.042, 0.009, 0.01);
    const kneeLed = new THREE.Mesh(kneeLedGeo, iceLedMat);
    kneeLed.position.set(0, 0.038, 0.084);
    kneeGuard.add(kneeLed);

    kneeGuard.visible = false;
    kneeBone.add(kneeGuard);

    disposables.push(
      hexWrapGeo,
      frontPlateGeo,
      sidePlateGeo,
      thighLedGeo,
      kneeCapGeo,
      kneeBezelGeo,
      kneeLedGeo,
    );
    return { thigh, kneeGuard };
  };
  const futuristicGrebaLeft = buildFuturisticGreba(leftHipBone, leftKneeBone, -1);
  const futuristicGrebaRight = buildFuturisticGreba(rightHipBone, rightKneeBone, 1);

  // F5. Botas Tácticas Aegis (Angular Titanium Shin Guard + Combat Boot + Ice-White Ankle Accents)
  const buildFuturisticBota = (kneeBone: THREE.Bone, ankleBone: THREE.Bone, side: -1 | 1) => {
    const cuffGroup = new THREE.Group();
    const lowerWrapGeo = new THREE.CylinderGeometry(0.07, 0.052, 0.305, 16);
    const lowerWrap = new THREE.Mesh(lowerWrapGeo, carbonHexMat);
    lowerWrap.position.y = -0.208;
    lowerWrap.castShadow = true;
    cuffGroup.add(lowerWrap);

    const shinArmorGeo = new THREE.BoxGeometry(0.082, 0.25, 0.038);
    const shinArmor = new THREE.Mesh(shinArmorGeo, titaniumMat);
    shinArmor.position.set(0, -0.202, 0.056);
    shinArmor.rotation.x = 0.05;
    shinArmor.castShadow = true;
    cuffGroup.add(shinArmor);

    const calfFinGeo = new THREE.BoxGeometry(0.052, 0.16, 0.036);
    const calfFin = new THREE.Mesh(calfFinGeo, darkTitaniumMat);
    calfFin.position.set(0, -0.17, -0.058);
    cuffGroup.add(calfFin);

    const shinLedGeo = new THREE.BoxGeometry(0.009, 0.135, 0.01);
    const shinLed = new THREE.Mesh(shinLedGeo, iceLedMat);
    shinLed.position.set(side * 0.046, -0.21, 0.044);
    cuffGroup.add(shinLed);

    cuffGroup.visible = false;
    kneeBone.add(cuffGroup);

    const bootSabaton = new THREE.Group();
    const solePlateGeo = new THREE.BoxGeometry(0.112, 0.032, 0.215);
    const solePlate = new THREE.Mesh(solePlateGeo, darkTitaniumMat);
    solePlate.position.set(0, -0.064, 0.042);
    solePlate.castShadow = true;
    bootSabaton.add(solePlate);

    const upperBootGeo = new THREE.CapsuleGeometry(0.053, 0.095, 6, 12);
    upperBootGeo.rotateX(Math.PI / 2);
    upperBootGeo.scale(1.06, 0.82, 1.0);
    const upperBoot = new THREE.Mesh(upperBootGeo, titaniumMat);
    upperBoot.position.set(0, -0.036, 0.046);
    upperBoot.castShadow = true;
    bootSabaton.add(upperBoot);

    const ankleLedGeo = new THREE.BoxGeometry(0.012, 0.012, 0.044);
    const ankleLed = new THREE.Mesh(ankleLedGeo, iceLedMat);
    ankleLed.position.set(side * 0.058, -0.018, 0.012);
    bootSabaton.add(ankleLed);

    bootSabaton.visible = false;
    ankleBone.add(bootSabaton);

    disposables.push(
      lowerWrapGeo,
      shinArmorGeo,
      calfFinGeo,
      shinLedGeo,
      solePlateGeo,
      upperBootGeo,
      ankleLedGeo,
    );
    return { cuffGroup, bootSabaton };
  };
  const futuristicBotaLeft = buildFuturisticBota(leftKneeBone, leftAnkleBone, -1);
  const futuristicBotaRight = buildFuturisticBota(rightKneeBone, rightAnkleBone, 1);

  // 6 & 7. Weapons attached directly to wristBones
  const weapon1Mount = new THREE.Group();
  weapon1Mount.position.set(0, -0.052, 0.02);
  rightWristBone.add(weapon1Mount);

  const weapon2Mount = new THREE.Group();
  weapon2Mount.position.set(0, -0.052, 0.02);
  leftWristBone.add(weapon2Mount);

  // Waist Hip Holster for Runic Rifle when Elid is not firing (barrel points down thigh, grip ready at waist!)
  const rifleHolsterMount = new THREE.Group();
  rifleHolsterMount.position.set(0.185, 0.03, -0.01);
  rifleHolsterMount.rotation.order = 'ZYX';
  rifleHolsterMount.rotation.set(-0.22, 0.08, Math.PI - 0.12);
  rootBone.add(rifleHolsterMount);

  // Back Holster Mounts on chestBone (for swords, greatswords, daggers, bows, and shields when out of combat)
  const backWeapon1Mount = new THREE.Group();
  backWeapon1Mount.position.set(0.06, 0.06, -0.162);
  backWeapon1Mount.rotation.set(0, 0, -0.58);
  chestBone.add(backWeapon1Mount);

  const backWeapon2Mount = new THREE.Group();
  backWeapon2Mount.position.set(-0.06, 0.06, -0.174);
  backWeapon2Mount.rotation.set(0, 0, 0.58);
  chestBone.add(backWeapon2Mount);

  const backBowMount = new THREE.Group();
  backBowMount.position.set(0.0, 0.04, -0.17);
  backBowMount.rotation.set(0, 0, 0.46);
  chestBone.add(backBowMount);

  const backShieldMount = new THREE.Group();
  backShieldMount.position.set(0.0, 0.04, -0.2);
  backShieldMount.rotation.set(0, Math.PI / 2, 0);
  chestBone.add(backShieldMount);

  // =========================================================================
  // COMBAT SLASH & HIGH-KICK VFX ARCS
  // =========================================================================
  const kickArcGeo = createSlashArcGeometry(0.58, 1.08, Math.PI * 0.78);
  const kickArcMat = new THREE.MeshBasicMaterial({
    color: 0xff7ae6,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const kickArcMesh = new THREE.Mesh(kickArcGeo, kickArcMat);
  kickArcMesh.position.set(0, 1.05, 0.35);
  kickArcMesh.rotation.z = Math.PI / 2;
  kickArcMesh.visible = false;
  rig.add(kickArcMesh);
  disposables.push(kickArcGeo, kickArcMat);

  const weaponArcGeo = createSlashArcGeometry(0.62, 1.24, Math.PI * 0.92);
  const weaponArcMat = new THREE.MeshBasicMaterial({
    color: 0x7df7ff,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const weaponArcMesh = new THREE.Mesh(weaponArcGeo, weaponArcMat);
  weaponArcMesh.position.set(0, 1.16, 0.25);
  weaponArcMesh.visible = false;
  rig.add(weaponArcMesh);
  disposables.push(weaponArcGeo, weaponArcMat);

  // =========================================================================
  // REENCARNACIÓN 3: 3 Angel Wings (-X) + 3 Bat Wings (+X) + RESPLENDENT HALO + PENTAGRAM
  // =========================================================================
  const wingsMount = new THREE.Group();
  // Anchored on the back surface of the torso below the neck (neckBone is at y=+0.22, shoulders at y=+0.145)
  wingsMount.position.set(0, 0.0, -0.142);
  wingsMount.visible = false;
  chestBone.add(wingsMount);

  const angelWings: ArticulatedWingRig[] = [];
  const batWings: ArticulatedWingRig[] = [];

  const angelTierSpecs: WingTierSpec[] = [
    { w: 1.55, h: 0.92, y: 0.09, z: 0.0, rz: -0.2, ry: -0.24 },
    { w: 1.32, h: 0.78, y: -0.01, z: -0.025, rz: 0.04, ry: -0.32 },
    { w: 1.06, h: 0.64, y: -0.11, z: -0.05, rz: 0.28, ry: -0.4 },
  ];
  angelTierSpecs.forEach((tier) => {
    const wingRig = createArticulatedWingRig(
      tier,
      true,
      angelWingMat,
      angelBoneMat,
      goldMat,
      disposables,
    );
    wingsMount.add(wingRig.holder);
    angelWings.push(wingRig);
  });

  const batTierSpecs: WingTierSpec[] = [
    { w: 1.55, h: 0.92, y: 0.09, z: 0.0, rz: 0.2, ry: 0.24 },
    { w: 1.32, h: 0.78, y: -0.01, z: -0.025, rz: -0.04, ry: 0.32 },
    { w: 1.06, h: 0.64, y: -0.11, z: -0.05, rz: -0.28, ry: 0.4 },
  ];
  batTierSpecs.forEach((tier) => {
    const wingRig = createArticulatedWingRig(
      tier,
      false,
      batWingMat,
      batBoneMat,
      batClawMat,
      disposables,
    );
    wingsMount.add(wingRig.holder);
    batWings.push(wingRig);
  });

  // RESPLENDENT GLOWING HALO (Multi-layer incandescent ring + additive bloom disc + flare sprite + light motes)
  const haloGroup = new THREE.Group();
  haloGroup.position.set(0, 0.57, 0);
  haloGroup.visible = false;
  headGroup.add(haloGroup);

  const haloCoreGeo = new THREE.TorusGeometry(0.215, 0.018, 14, 40);
  const haloRing = new THREE.Mesh(haloCoreGeo, haloCoreMat);
  haloRing.rotation.x = Math.PI / 2;
  haloGroup.add(haloRing);
  disposables.push(haloCoreGeo);

  const haloStudioRimGeo = new THREE.TorusGeometry(0.215, 0.028, 14, 40);
  const haloStudioRim = new THREE.Mesh(haloStudioRimGeo, haloStudioRimMat);
  haloStudioRim.rotation.x = Math.PI / 2;
  haloStudioRim.visible = true;
  haloGroup.add(haloStudioRim);
  disposables.push(haloStudioRimGeo);

  const haloOuterGeo = new THREE.TorusGeometry(0.215, 0.044, 14, 40);
  const haloOuterGlow = new THREE.Mesh(haloOuterGeo, haloOuterGlowMat);
  haloOuterGlow.rotation.x = Math.PI / 2;
  haloGroup.add(haloOuterGlow);
  disposables.push(haloOuterGeo);

  const haloAuraGeo = new THREE.PlaneGeometry(0.92, 0.92);
  haloAuraGeo.rotateX(-Math.PI / 2);
  const haloAuraDisc = new THREE.Mesh(haloAuraGeo, haloAuraDiscMat);
  haloGroup.add(haloAuraDisc);
  disposables.push(haloAuraGeo);

  const haloFlareSprite = new THREE.Sprite(haloFlareSpriteMat);
  haloFlareSprite.scale.set(0.86, 0.56, 1);
  haloGroup.add(haloFlareSprite);

  // Orbiting golden divine sparkles around the halo
  const haloSparkCount = 12;
  const haloSparkPos = new Float32Array(haloSparkCount * 3);
  for (let i = 0; i < haloSparkCount; i++) {
    const a = (i / haloSparkCount) * Math.PI * 2;
    haloSparkPos[i * 3] = Math.cos(a) * 0.25;
    haloSparkPos[i * 3 + 1] = 0;
    haloSparkPos[i * 3 + 2] = Math.sin(a) * 0.25;
  }
  const haloSparkGeo = new THREE.BufferGeometry();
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
  disposables.push(haloSparkGeo, haloSparkMat);

  const haloLight = new THREE.PointLight(0xf0f6ff, 2.8, 6.2, 1.8);
  haloLight.position.set(0, 0.08, 0.04);
  haloGroup.add(haloLight);

  // Dynamic White <-> Crimson Red halo color palette & blend state (plus studio-white high-contrast palette)
  const haloWhiteCore = new THREE.Color(0xffffff);
  const haloRedCore = new THREE.Color(0xffccd6);
  const haloWhiteGlow = new THREE.Color(0xdceeff);
  const haloRedGlow = new THREE.Color(0xff1436);
  const haloWhiteDisc = new THREE.Color(0xf4f9ff);
  const haloRedDisc = new THREE.Color(0xff1f42);
  const haloWhiteSpark = new THREE.Color(0xf5f9ff);
  const haloRedSpark = new THREE.Color(0xff4264);
  const haloWhiteLight = new THREE.Color(0xedf5ff);
  const haloRedLight = new THREE.Color(0xff1a3c);

  const haloWhiteRim = new THREE.Color(0xbce0ff);
  const haloStudioCore = new THREE.Color(0xfffbeb);
  const haloStudioRimGold = new THREE.Color(0xd97706);
  const haloStudioRimRed = new THREE.Color(0xb91c1c);
  const haloStudioGlow = new THREE.Color(0xf59e0b);
  const haloStudioDisc = new THREE.Color(0x38bdf8);
  const haloStudioSpark = new THREE.Color(0xeab308);
  let haloCrimsonBlend = 0;
  let prevStudioHaloBg = false;

  // 3D VISIBLE NECKLACE ("Corazón del Centinela" & class collars) WITH SUBTLE GEM-DRIVEN GLOW
  const necklaceGroup = new THREE.Group();
  necklaceGroup.position.set(0, 0.155, 0.01);
  necklaceGroup.visible = false;
  chestBone.add(necklaceGroup);

  const neckChainGeo = new THREE.TorusGeometry(0.118, 0.0085, 8, 24);
  neckChainGeo.rotateX(Math.PI / 2 + 0.34);
  const neckChainMesh = new THREE.Mesh(neckChainGeo, goldMat);
  necklaceGroup.add(neckChainMesh);
  disposables.push(neckChainGeo);

  const neckAuraRingGeo = new THREE.TorusGeometry(0.124, 0.0045, 8, 28);
  neckAuraRingGeo.rotateX(Math.PI / 2 + 0.34);
  const neckAuraRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const neckAuraRingMesh = new THREE.Mesh(neckAuraRingGeo, neckAuraRingMat);
  necklaceGroup.add(neckAuraRingMesh);

  const pendantGemMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.15,
    roughness: 0.14,
    metalness: 0.2,
    toneMapped: false,
  });
  const pendantGemGeo = new THREE.OctahedronGeometry(0.032, 0);
  pendantGemGeo.scale(0.82, 1.25, 0.55);
  const pendantGemMesh = new THREE.Mesh(pendantGemGeo, pendantGemMat);
  pendantGemMesh.position.set(0, -0.055, 0.128);
  necklaceGroup.add(pendantGemMesh);

  // Two small flanking gem inlays on the pendant frame to display multi-gem socket colors
  const pendantSideGemGeo = new THREE.OctahedronGeometry(0.013, 0);
  const pendantSideLeftMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.95,
    roughness: 0.18,
    metalness: 0.2,
    toneMapped: false,
  });
  const pendantSideRightMat = pendantSideLeftMat.clone();
  const pendantSideLeftMesh = new THREE.Mesh(pendantSideGemGeo, pendantSideLeftMat);
  pendantSideLeftMesh.position.set(-0.032, -0.048, 0.124);
  necklaceGroup.add(pendantSideLeftMesh);
  const pendantSideRightMesh = new THREE.Mesh(pendantSideGemGeo, pendantSideRightMat);
  pendantSideRightMesh.position.set(0.032, -0.048, 0.124);
  necklaceGroup.add(pendantSideRightMesh);

  const pendantFrameGeo = new THREE.TorusGeometry(0.034, 0.0065, 8, 16);
  const pendantFrameMesh = new THREE.Mesh(pendantFrameGeo, goldMat);
  pendantFrameMesh.position.set(0, -0.055, 0.122);
  necklaceGroup.add(pendantFrameMesh);

  const pendantHaloMat = new THREE.SpriteMaterial({
    map: sparkleTex,
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const pendantGlowSprite = new THREE.Sprite(pendantHaloMat);
  pendantGlowSprite.position.set(0, -0.055, 0.145);
  pendantGlowSprite.scale.set(0.14, 0.14, 1);
  necklaceGroup.add(pendantGlowSprite);
  disposables.push(
    neckAuraRingGeo,
    neckAuraRingMat,
    pendantGemGeo,
    pendantGemMat,
    pendantSideGemGeo,
    pendantSideLeftMat,
    pendantSideRightMat,
    pendantFrameGeo,
    pendantHaloMat,
  );

  // 3D VISIBLE WRIST MANILLAS (anillo1 = Left Wrist, anillo2 = Right Wrist) WITH SUBTLE GEM-DRIVEN GLOW
  interface ManillaRig {
    group: THREE.Group;
    cuffMat: THREE.MeshStandardMaterial;
    gemMats: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
    auraRingMat: THREE.MeshBasicMaterial;
    glowSprite: THREE.Sprite;
    glowSpriteMat: THREE.SpriteMaterial;
    baseSpriteOpacity: number;
    baseSpriteScale: number;
    baseRingOpacity: number;
    hasGlow: boolean;
  }

  const manillaBandGeo = new THREE.CylinderGeometry(0.0375, 0.0355, 0.044, 16);
  const manillaRimTopGeo = new THREE.TorusGeometry(0.038, 0.0042, 8, 18);
  manillaRimTopGeo.rotateX(Math.PI / 2);
  const manillaRimBotGeo = new THREE.TorusGeometry(0.036, 0.0042, 8, 18);
  manillaRimBotGeo.rotateX(Math.PI / 2);
  const manillaGemGeo = new THREE.OctahedronGeometry(0.0125, 0);
  manillaGemGeo.scale(0.9, 1.15, 0.72);
  const manillaAuraRingGeo = new THREE.TorusGeometry(0.0425, 0.0038, 8, 22);
  manillaAuraRingGeo.rotateX(Math.PI / 2);
  disposables.push(
    manillaBandGeo,
    manillaRimTopGeo,
    manillaRimBotGeo,
    manillaGemGeo,
    manillaAuraRingGeo,
  );

  const buildManilla = (elbowBone: THREE.Bone, side: -1 | 1): ManillaRig => {
    const group = new THREE.Group();
    group.position.set(0, -0.19, 0);
    group.visible = false;

    const cuffMat = new THREE.MeshStandardMaterial({
      color: 0x2a2438,
      roughness: 0.26,
      metalness: 0.84,
      emissive: 0x000000,
      emissiveIntensity: 0.15,
    });
    const bandMesh = new THREE.Mesh(manillaBandGeo, cuffMat);
    group.add(bandMesh);

    const rimTop = new THREE.Mesh(manillaRimTopGeo, goldMat);
    rimTop.position.y = 0.021;
    group.add(rimTop);

    const rimBot = new THREE.Mesh(manillaRimBotGeo, goldMat);
    rimBot.position.y = -0.021;
    group.add(rimBot);

    const makeGemMat = () =>
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        roughness: 0.15,
        metalness: 0.22,
        toneMapped: false,
      });

    const gemMats: [
      THREE.MeshStandardMaterial,
      THREE.MeshStandardMaterial,
      THREE.MeshStandardMaterial,
    ] = [makeGemMat(), makeGemMat(), makeGemMat()];

    // Three inlaid crystal stones wrapping the visible outer face of the bracelet
    const gemAngles = [0, 0.92, -0.92];
    gemAngles.forEach((ang, idx) => {
      const m = new THREE.Mesh(manillaGemGeo, gemMats[idx]);
      const rad = 0.039;
      m.position.set(Math.cos(ang) * rad * side, 0, Math.sin(ang) * rad);
      m.rotation.y = side === 1 ? -ang + Math.PI / 2 : ang - Math.PI / 2;
      if (idx > 0) m.scale.setScalar(0.78);
      group.add(m);
    });

    const auraRingMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const auraRing = new THREE.Mesh(manillaAuraRingGeo, auraRingMat);
    group.add(auraRing);

    const glowSpriteMat = new THREE.SpriteMaterial({
      map: sparkleTex,
      color: 0xfef08a,
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const glowSprite = new THREE.Sprite(glowSpriteMat);
    glowSprite.position.set(side * 0.044, 0, 0.018);
    glowSprite.scale.set(0.11, 0.11, 1);
    group.add(glowSprite);

    elbowBone.add(group);
    disposables.push(cuffMat, gemMats[0], gemMats[1], gemMats[2], auraRingMat, glowSpriteMat);

    return {
      group,
      cuffMat,
      gemMats,
      auraRingMat,
      glowSprite,
      glowSpriteMat,
      baseSpriteOpacity: 0.26,
      baseSpriteScale: 0.11,
      baseRingOpacity: 0.18,
      hasGlow: false,
    };
  };

  const manillaLeft = buildManilla(leftElbowBone, -1);
  const manillaRight = buildManilla(rightElbowBone, 1);

  let neckBaseSpriteOpacity = 0.28;
  let neckBaseSpriteScale = 0.14;
  let neckBaseRingOpacity = 0.18;
  let neckHasSubtleGlow = false;

  // Ground Effects Root
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
  });
  const shadowGeo = new THREE.PlaneGeometry(1.08, 1.08);
  shadowGeo.rotateX(-Math.PI / 2);
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.02;
  groundEffectsRoot.add(contactShadow);
  disposables.push(shadowGeo, shadowMat);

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
  const pentagramGeo = new THREE.PlaneGeometry(1.68, 1.68);
  pentagramGeo.rotateX(-Math.PI / 2);
  const pentagramMesh = new THREE.Mesh(pentagramGeo, pentagramMat);
  pentagramMesh.position.y = 0.038;
  pentagramMesh.visible = false;
  groundEffectsRoot.add(pentagramMesh);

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
  const pentagramGlowGeo = new THREE.PlaneGeometry(1.86, 1.86);
  pentagramGlowGeo.rotateX(-Math.PI / 2);
  const pentagramGlowMesh = new THREE.Mesh(pentagramGlowGeo, pentagramGlowMat);
  pentagramGlowMesh.position.y = 0.031;
  pentagramGlowMesh.visible = false;
  groundEffectsRoot.add(pentagramGlowMesh);

  const pentagramLight = new THREE.PointLight(0xff6be0, 1.55, 4.2, 2);
  pentagramLight.position.set(0, 0.35, 0);
  pentagramLight.visible = false;
  groundEffectsRoot.add(pentagramLight);

  // Upward Translucent Neon Glow Curtain rising softly from the floor pentagram (never obscures Jotana)
  const neonOuterGeo = new THREE.CylinderGeometry(0.9, 0.8, 1.38, 32, 1, true);
  const neonOuterMat = new THREE.MeshBasicMaterial({
    map: upwardNeonTex,
    color: 0xff5ce8,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const pentagramNeonOuter = new THREE.Mesh(neonOuterGeo, neonOuterMat);
  pentagramNeonOuter.position.y = 0.72;
  pentagramNeonOuter.visible = false;
  groundEffectsRoot.add(pentagramNeonOuter);

  const neonInnerGeo = new THREE.CylinderGeometry(0.62, 0.56, 0.88, 24, 1, true);
  const neonInnerMat = new THREE.MeshBasicMaterial({
    map: upwardNeonTex,
    color: 0xffb8fb,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const pentagramNeonInner = new THREE.Mesh(neonInnerGeo, neonInnerMat);
  pentagramNeonInner.position.y = 0.47;
  pentagramNeonInner.visible = false;
  groundEffectsRoot.add(pentagramNeonInner);

  disposables.push(
    pentagramGeo,
    pentagramMat,
    pentagramGlowGeo,
    pentagramGlowMat,
    neonOuterGeo,
    neonOuterMat,
    neonInnerGeo,
    neonInnerMat,
  );

  // Sparser, More Luminous & Translucent Aura Particles
  const particleCount = 18;
  const particlePositions = new Float32Array(particleCount * 3);
  const particleSeeds = new Float32Array(particleCount);
  for (let i = 0; i < particleCount; i++) {
    particleSeeds[i] = i / particleCount;
    const angle = particleSeeds[i] * Math.PI * 2 * 3;
    const r = 0.4 + (i % 4) * 0.14;
    particlePositions[i * 3] = Math.cos(angle) * r;
    particlePositions[i * 3 + 1] = (i / particleCount) * 2.1;
    particlePositions[i * 3 + 2] = Math.sin(angle) * r;
  }
  const particleGeo = new THREE.BufferGeometry();
  particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  const particleMat = new THREE.PointsMaterial({
    map: sparkleTex,
    size: 0.21,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    color: 0xfff0fd,
    opacity: 0.45,
    toneMapped: false,
  });
  const auraParticles = new THREE.Points(particleGeo, particleMat);
  auraParticles.visible = false;
  auraParticles.frustumCulled = false;
  groundEffectsRoot.add(auraParticles);
  disposables.push(particleGeo, particleMat);

  // Wing-Flap Emitted Translucent Luminous Particles (gold-white from Angel side, neon-violet from Bat side)
  const wingFlapCount = 22;
  const wingFlapPos = new Float32Array(wingFlapCount * 3);
  const wingFlapColors = new Float32Array(wingFlapCount * 3);
  interface WingFlapParticle {
    x: number;
    y: number;
    z: number;
    vx: number;
    vy: number;
    vz: number;
    life: number;
    maxLife: number;
    isAngel: boolean;
  }
  const wingFlapPool: WingFlapParticle[] = [];
  for (let i = 0; i < wingFlapCount; i++) {
    const isAngel = i % 2 === 0;
    wingFlapPool.push({
      x: 0,
      y: -10,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      isAngel,
    });
    wingFlapPos[i * 3 + 1] = -10;
    if (isAngel) {
      wingFlapColors[i * 3] = 1.0;
      wingFlapColors[i * 3 + 1] = 0.95;
      wingFlapColors[i * 3 + 2] = 0.72;
    } else {
      wingFlapColors[i * 3] = 0.96;
      wingFlapColors[i * 3 + 1] = 0.56;
      wingFlapColors[i * 3 + 2] = 1.0;
    }
  }
  const wingFlapGeo = new THREE.BufferGeometry();
  wingFlapGeo.setAttribute('position', new THREE.BufferAttribute(wingFlapPos, 3));
  wingFlapGeo.setAttribute('color', new THREE.BufferAttribute(wingFlapColors, 3));
  const wingFlapMat = new THREE.PointsMaterial({
    map: sparkleTex,
    size: 0.19,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.52,
    toneMapped: false,
  });
  const wingFlapPoints = new THREE.Points(wingFlapGeo, wingFlapMat);
  wingFlapPoints.visible = false;
  wingFlapPoints.frustumCulled = false;
  groundEffectsRoot.add(wingFlapPoints);
  disposables.push(wingFlapGeo, wingFlapMat);

  // Zero-GC Flying 3D Sculpted Arrow Projectile Pool + Luminous Gem & Lv. 45 Lightning Impact Burst
  interface FlyingArrow {
    group: THREE.Group;
    sheathMesh: THREE.Mesh;
    sheathMat: THREE.MeshBasicMaterial;
    featherMat: THREE.MeshBasicMaterial;
    trailMat: THREE.MeshBasicMaterial;
    tipMat: THREE.MeshBasicMaterial;
    tipFlare: THREE.Sprite;
    tipFlareMat: THREE.SpriteMaterial;
    boltLine: THREE.LineSegments;
    boltGeo: THREE.BufferGeometry;
    boltMat: THREE.LineBasicMaterial;
    impactGroup: THREE.Group;
    impactRing: THREE.Mesh;
    impactMat: THREE.MeshBasicMaterial;
    impactFlare: THREE.Sprite;
    impactFlareMat: THREE.SpriteMaterial;
    impactCore: THREE.Mesh;
    impactCoreMat: THREE.MeshBasicMaterial;
    impactBoltLine: THREE.LineSegments;
    impactBoltGeo: THREE.BufferGeometry;
    impactBoltMat: THREE.LineBasicMaterial;
    impactSparkGeo: THREE.BufferGeometry;
    impactSparkMat: THREE.PointsMaterial;
    impactSparkDirs: Float32Array;
    glowPower: number;
    hasLightning: boolean;
    active: boolean;
    impactTimer: number;
    x: number;
    y: number;
    z: number;
    tx: number;
    ty: number;
    tz: number;
    vx: number;
    vy: number;
    vz: number;
    distRemaining: number;
  }
  const arrowPool: FlyingArrow[] = [];
  const IMPACT_SPARK_COUNT = 10;
  const PROJ_BOLT_SEGS = 6;
  const IMPACT_BOLT_COUNT = 4;
  const IMPACT_BOLT_SEGS = 4;

  const projShaftGeo = new THREE.CylinderGeometry(0.007, 0.008, 0.7, 7);
  projShaftGeo.rotateX(Math.PI / 2);
  // Razor-sleek aerodynamic contour (never a thick tube!)
  const projSheathGeo = new THREE.CylinderGeometry(0.0145, 0.0105, 0.68, 8, 1, true);
  projSheathGeo.rotateX(Math.PI / 2);
  const projHeadGeo = createBarbedBroadheadGeometry();
  const projFeatherGeo = createSweptFeatherGeometry();
  const projTrailGeo = new THREE.ConeGeometry(0.042, 0.95, 8, 1, true);
  projTrailGeo.rotateX(-Math.PI / 2);
  const projImpactGeo = new THREE.RingGeometry(0.09, 0.28, 22);
  const projImpactCoreGeo = new THREE.SphereGeometry(0.14, 10, 8);
  disposables.push(
    projShaftGeo,
    projSheathGeo,
    projHeadGeo,
    projFeatherGeo,
    projTrailGeo,
    projImpactGeo,
    projImpactCoreGeo,
  );

  for (let i = 0; i < 6; i++) {
    const group = new THREE.Group();
    group.visible = false;

    const shaft = new THREE.Mesh(projShaftGeo, woodMat);
    group.add(shaft);

    const featherMat = new THREE.MeshBasicMaterial({
      color: 0xa7f3d0,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const feathers = new THREE.Mesh(projFeatherGeo, featherMat);
    group.add(feathers);

    const sheathMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const sheathMesh = new THREE.Mesh(projSheathGeo, sheathMat);
    sheathMesh.position.z = 0.02;
    group.add(sheathMesh);

    const tipMat = new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const head = new THREE.Mesh(projHeadGeo, tipMat);
    head.position.z = 0.34;
    group.add(head);

    const tipFlareMat = new THREE.SpriteMaterial({
      map: sparkleTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const tipFlare = new THREE.Sprite(tipFlareMat);
    tipFlare.position.z = 0.44;
    tipFlare.scale.set(0.24, 0.24, 1);
    group.add(tipFlare);

    const trailMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const trail = new THREE.Mesh(projTrailGeo, trailMat);
    trail.position.z = -0.52;
    group.add(trail);

    // Lv. 45 crackling lightning wake trailing the flying arrow
    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PROJ_BOLT_SEGS * 6), 3));
    const boltMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const boltLine = new THREE.LineSegments(boltGeo, boltMat);
    boltLine.visible = false;
    boltLine.frustumCulled = false;
    group.add(boltLine);

    // Multi-layered glowing impact burst + Lv. 45 radial lightning discharge on enemy hit
    const impactGroup = new THREE.Group();
    impactGroup.visible = false;

    const impactMat = new THREE.MeshBasicMaterial({
      color: 0x6ee7b7,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactRing = new THREE.Mesh(projImpactGeo, impactMat);
    impactGroup.add(impactRing);

    const impactCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactCore = new THREE.Mesh(projImpactCoreGeo, impactCoreMat);
    impactGroup.add(impactCore);

    const impactFlareMat = new THREE.SpriteMaterial({
      map: sparkleTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactFlare = new THREE.Sprite(impactFlareMat);
    impactGroup.add(impactFlare);

    const impactBoltGeo = new THREE.BufferGeometry();
    impactBoltGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(IMPACT_BOLT_COUNT * IMPACT_BOLT_SEGS * 6), 3),
    );
    const impactBoltMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactBoltLine = new THREE.LineSegments(impactBoltGeo, impactBoltMat);
    impactBoltLine.visible = false;
    impactBoltLine.frustumCulled = false;
    impactGroup.add(impactBoltLine);

    const impactSparkPos = new Float32Array(IMPACT_SPARK_COUNT * 3);
    const impactSparkDirs = new Float32Array(IMPACT_SPARK_COUNT * 3);
    for (let s = 0; s < IMPACT_SPARK_COUNT; s++) {
      const a = (s / IMPACT_SPARK_COUNT) * Math.PI * 2 + i * 0.4;
      const elev = ((s % 3) - 1) * 0.55;
      impactSparkDirs[s * 3] = Math.cos(a);
      impactSparkDirs[s * 3 + 1] = elev;
      impactSparkDirs[s * 3 + 2] = Math.sin(a);
    }
    const impactSparkGeo = new THREE.BufferGeometry();
    impactSparkGeo.setAttribute('position', new THREE.BufferAttribute(impactSparkPos, 3));
    const impactSparkMat = new THREE.PointsMaterial({
      map: sparkleTex,
      color: 0x6ee7b7,
      size: 0.19,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactSparks = new THREE.Points(impactSparkGeo, impactSparkMat);
    impactSparks.frustumCulled = false;
    impactGroup.add(impactSparks);

    projectilesRoot.add(group, impactGroup);
    disposables.push(
      featherMat,
      sheathMat,
      tipMat,
      tipFlareMat,
      trailMat,
      boltGeo,
      boltMat,
      impactMat,
      impactCoreMat,
      impactFlareMat,
      impactBoltGeo,
      impactBoltMat,
      impactSparkGeo,
      impactSparkMat,
    );

    arrowPool.push({
      group,
      sheathMesh,
      sheathMat,
      featherMat,
      trailMat,
      tipMat,
      tipFlare,
      tipFlareMat,
      boltLine,
      boltGeo,
      boltMat,
      impactGroup,
      impactRing,
      impactMat,
      impactFlare,
      impactFlareMat,
      impactCore,
      impactCoreMat,
      impactBoltLine,
      impactBoltGeo,
      impactBoltMat,
      impactSparkGeo,
      impactSparkMat,
      impactSparkDirs,
      glowPower: 0,
      hasLightning: false,
      active: false,
      impactTimer: 0,
      x: 0,
      y: 0,
      z: 0,
      tx: 0,
      ty: 0,
      tz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      distRemaining: 0,
    });
  }
  let arrowPoolCursor = 0;

  // Zero-GC Glowing Runic Bullet Pool + Muzzle Flash + Gem Impact Burst (with Lv. 45 Lightning!)
  interface FlyingBullet {
    group: THREE.Group;
    coreMesh: THREE.Mesh;
    coreMat: THREE.MeshBasicMaterial;
    auraMesh: THREE.Mesh;
    auraMat: THREE.MeshBasicMaterial;
    tracerMesh: THREE.Mesh;
    tracerMat: THREE.MeshBasicMaterial;
    noseFlare: THREE.Sprite;
    noseFlareMat: THREE.SpriteMaterial;
    boltLine: THREE.LineSegments;
    boltGeo: THREE.BufferGeometry;
    boltMat: THREE.LineBasicMaterial;
    impactGroup: THREE.Group;
    impactRing: THREE.Mesh;
    impactMat: THREE.MeshBasicMaterial;
    impactFlare: THREE.Sprite;
    impactFlareMat: THREE.SpriteMaterial;
    impactCore: THREE.Mesh;
    impactCoreMat: THREE.MeshBasicMaterial;
    impactBoltLine: THREE.LineSegments;
    impactBoltGeo: THREE.BufferGeometry;
    impactBoltMat: THREE.LineBasicMaterial;
    impactSparkGeo: THREE.BufferGeometry;
    impactSparkMat: THREE.PointsMaterial;
    impactSparkDirs: Float32Array;
    glowPower: number;
    hasLightning: boolean;
    active: boolean;
    impactTimer: number;
    x: number;
    y: number;
    z: number;
    tx: number;
    ty: number;
    tz: number;
    vx: number;
    vy: number;
    vz: number;
    distRemaining: number;
  }
  const bulletPool: FlyingBullet[] = [];
  const bulletCoreGeo = new THREE.CapsuleGeometry(0.022, 0.12, 6, 10);
  bulletCoreGeo.rotateX(Math.PI / 2);
  const bulletAuraGeo = new THREE.CapsuleGeometry(0.044, 0.18, 6, 10);
  bulletAuraGeo.rotateX(Math.PI / 2);
  const bulletTracerGeo = new THREE.ConeGeometry(0.052, 1.35, 8, 1, true);
  bulletTracerGeo.rotateX(-Math.PI / 2);
  disposables.push(bulletCoreGeo, bulletAuraGeo, bulletTracerGeo);

  for (let i = 0; i < 6; i++) {
    const group = new THREE.Group();
    group.visible = false;

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      toneMapped: false,
    });
    const coreMesh = new THREE.Mesh(bulletCoreGeo, coreMat);
    group.add(coreMesh);

    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const auraMesh = new THREE.Mesh(bulletAuraGeo, auraMat);
    group.add(auraMesh);

    const tracerMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const tracerMesh = new THREE.Mesh(bulletTracerGeo, tracerMat);
    tracerMesh.position.z = -0.72;
    group.add(tracerMesh);

    const noseFlareMat = new THREE.SpriteMaterial({
      map: sparkleTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const noseFlare = new THREE.Sprite(noseFlareMat);
    noseFlare.position.z = 0.1;
    noseFlare.scale.set(0.32, 0.32, 1);
    group.add(noseFlare);

    const boltGeo = new THREE.BufferGeometry();
    boltGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PROJ_BOLT_SEGS * 6), 3));
    const boltMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const boltLine = new THREE.LineSegments(boltGeo, boltMat);
    boltLine.visible = false;
    boltLine.frustumCulled = false;
    group.add(boltLine);

    const impactGroup = new THREE.Group();
    impactGroup.visible = false;

    const impactMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactRing = new THREE.Mesh(projImpactGeo, impactMat);
    impactGroup.add(impactRing);

    const impactCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactCore = new THREE.Mesh(projImpactCoreGeo, impactCoreMat);
    impactGroup.add(impactCore);

    const impactFlareMat = new THREE.SpriteMaterial({
      map: sparkleTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactFlare = new THREE.Sprite(impactFlareMat);
    impactGroup.add(impactFlare);

    const impactBoltGeo = new THREE.BufferGeometry();
    impactBoltGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(IMPACT_BOLT_COUNT * IMPACT_BOLT_SEGS * 6), 3),
    );
    const impactBoltMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactBoltLine = new THREE.LineSegments(impactBoltGeo, impactBoltMat);
    impactBoltLine.visible = false;
    impactBoltLine.frustumCulled = false;
    impactGroup.add(impactBoltLine);

    const impactSparkPos = new Float32Array(IMPACT_SPARK_COUNT * 3);
    const impactSparkDirs = new Float32Array(IMPACT_SPARK_COUNT * 3);
    for (let s = 0; s < IMPACT_SPARK_COUNT; s++) {
      const a = (s / IMPACT_SPARK_COUNT) * Math.PI * 2 + i * 0.52;
      const elev = ((s % 3) - 1) * 0.55;
      impactSparkDirs[s * 3] = Math.cos(a);
      impactSparkDirs[s * 3 + 1] = elev;
      impactSparkDirs[s * 3 + 2] = Math.sin(a);
    }
    const impactSparkGeo = new THREE.BufferGeometry();
    impactSparkGeo.setAttribute('position', new THREE.BufferAttribute(impactSparkPos, 3));
    const impactSparkMat = new THREE.PointsMaterial({
      map: sparkleTex,
      color: 0xf59e0b,
      size: 0.22,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const impactSparks = new THREE.Points(impactSparkGeo, impactSparkMat);
    impactSparks.frustumCulled = false;
    impactGroup.add(impactSparks);

    projectilesRoot.add(group, impactGroup);
    disposables.push(
      coreMat,
      auraMat,
      tracerMat,
      noseFlareMat,
      boltGeo,
      boltMat,
      impactMat,
      impactCoreMat,
      impactFlareMat,
      impactBoltGeo,
      impactBoltMat,
      impactSparkGeo,
      impactSparkMat,
    );

    bulletPool.push({
      group,
      coreMesh,
      coreMat,
      auraMesh,
      auraMat,
      tracerMesh,
      tracerMat,
      noseFlare,
      noseFlareMat,
      boltLine,
      boltGeo,
      boltMat,
      impactGroup,
      impactRing,
      impactMat,
      impactFlare,
      impactFlareMat,
      impactCore,
      impactCoreMat,
      impactBoltLine,
      impactBoltGeo,
      impactBoltMat,
      impactSparkGeo,
      impactSparkMat,
      impactSparkDirs,
      glowPower: 0,
      hasLightning: false,
      active: false,
      impactTimer: 0,
      x: 0,
      y: 0,
      z: 0,
      tx: 0,
      ty: 0,
      tz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      distRemaining: 0,
    });
  }
  let bulletPoolCursor = 0;

  // World-space Muzzle Flash burst when firing the Runic Rifle
  const muzzleFlashGroup = new THREE.Group();
  muzzleFlashGroup.visible = false;
  const muzzleFlashFlareMat = new THREE.SpriteMaterial({
    map: sparkleTex,
    color: 0xfffbeb,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const muzzleFlashFlare = new THREE.Sprite(muzzleFlashFlareMat);
  muzzleFlashGroup.add(muzzleFlashFlare);
  const muzzleFlashRingGeo = new THREE.RingGeometry(0.06, 0.22, 18);
  const muzzleFlashRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const muzzleFlashRing = new THREE.Mesh(muzzleFlashRingGeo, muzzleFlashRingMat);
  muzzleFlashGroup.add(muzzleFlashRing);
  projectilesRoot.add(muzzleFlashGroup);
  disposables.push(muzzleFlashFlareMat, muzzleFlashRingGeo, muzzleFlashRingMat);
  let muzzleFlashTimer = 0;
  let muzzleFlashPower = 0;

  // Runtime Animation, Hair Spring-Physics & Combat State
  let walkPhase = 0;
  let wingBeatPhase = 0;
  let prevWingStroke = 0;
  let wingEmitCursor = 0;
  let wingEmitCooldown = 0;
  let pentagramPhase = 0;
  let equippedArma1: GameItem | null = null;
  let equippedArma2: GameItem | null = null;
  let equippedBow: GameItem | null = null;
  let equippedRifle: GameItem | null = null;
  let rifleGroup: THREE.Group | null = null;
  let rifleMuzzleMarker: THREE.Object3D | null = null;
  let rifleInHand = false;
  let rifleReadyTimer = 0;
  let nextRifleShotMode: 0 | 1 = 0; // 0 = 2-handed first shot, 1 = 1-handed second shot
  let lastRifleShotOneHanded = false;
  let activeBowRig: BowRigController | null = null;
  let bowMeshGroup: THREE.Group | null = null;
  let handArrowGroup: THREE.Group | null = null;
  let bowReadyTimer = 0;
  let arma1MeshGroup: THREE.Group | null = null;
  let arma2MeshGroup: THREE.Group | null = null;
  let backWeaponsInHand = false;
  let combatHolsterTimer = 0;
  const OUT_OF_COMBAT_SHEATHE_DELAY = 3.8;
  let sheatheAnim: {
    timer: number;
    duration: number;
    transferred: boolean;
    useRight: boolean;
    useLeft: boolean;
    isRifle: boolean;
  } | null = null;
  let isWearingBlackHood = false;

  const isBackHolsterableStyle = (style?: string): boolean =>
    style === 'steel_sword' ||
    style === 'knight_greatsword' ||
    style === 'tank_greatsword' ||
    style === 'shadow_dagger' ||
    style === 'oak_shield' ||
    style === 'tank_tower_shield' ||
    style === 'archer_bow';

  const attachBackWeaponsToHand = () => {
    if (equippedBow && bowMeshGroup) {
      weapon2Mount.add(bowMeshGroup);
      bowMeshGroup.position.set(0, 0, 0);
      bowMeshGroup.rotation.order = 'XYZ';
      bowMeshGroup.rotation.set(0, 0, 0);
      if (handArrowGroup) handArrowGroup.visible = true;
    }
    if (equippedArma1 && arma1MeshGroup && isBackHolsterableStyle(equippedArma1.visualStyle)) {
      weapon1Mount.add(arma1MeshGroup);
      if (
        equippedArma1.visualStyle === 'oak_shield' ||
        equippedArma1.visualStyle === 'tank_tower_shield'
      ) {
        arma1MeshGroup.position.set(0, 0, 0);
        arma1MeshGroup.rotation.order = 'XYZ';
        arma1MeshGroup.rotation.set(0, 0, 0);
      } else {
        arma1MeshGroup.position.set(0, 0, 0);
        arma1MeshGroup.rotation.order = 'XYZ';
        arma1MeshGroup.rotation.set(0.68, 0, 0);
      }
    }
    if (equippedArma2 && arma2MeshGroup && isBackHolsterableStyle(equippedArma2.visualStyle)) {
      weapon2Mount.add(arma2MeshGroup);
      if (
        equippedArma2.visualStyle === 'oak_shield' ||
        equippedArma2.visualStyle === 'tank_tower_shield'
      ) {
        arma2MeshGroup.position.set(-0.05, 0, 0);
        arma2MeshGroup.rotation.order = 'XYZ';
        arma2MeshGroup.rotation.set(0, Math.PI, 0);
      } else {
        arma2MeshGroup.position.set(0, 0, 0);
        arma2MeshGroup.rotation.order = 'XYZ';
        arma2MeshGroup.rotation.set(0.68, 0, 0);
      }
    }
    backWeaponsInHand = true;
  };

  const attachBackWeaponsToBack = () => {
    if (equippedBow && bowMeshGroup) {
      backBowMount.add(bowMeshGroup);
      bowMeshGroup.position.set(0, 0, 0);
      bowMeshGroup.rotation.order = 'YXZ';
      bowMeshGroup.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
      if (handArrowGroup) handArrowGroup.visible = false;
    }
    if (equippedArma1 && arma1MeshGroup && isBackHolsterableStyle(equippedArma1.visualStyle)) {
      const st = equippedArma1.visualStyle;
      if (st === 'oak_shield' || st === 'tank_tower_shield') {
        backShieldMount.add(arma1MeshGroup);
        arma1MeshGroup.position.set(0, -0.04, 0);
        arma1MeshGroup.rotation.order = 'XYZ';
        arma1MeshGroup.rotation.set(0, 0, 0);
      } else {
        backWeapon1Mount.add(arma1MeshGroup);
        const yOff = st === 'tank_greatsword' ? 0.34 : st === 'knight_greatsword' ? 0.28 : st === 'shadow_dagger' ? 0.1 : 0.22;
        arma1MeshGroup.position.set(0, yOff, 0);
        arma1MeshGroup.rotation.order = 'XYZ';
        arma1MeshGroup.rotation.set(0, Math.PI / 2, Math.PI);
      }
    }
    if (equippedArma2 && arma2MeshGroup && isBackHolsterableStyle(equippedArma2.visualStyle)) {
      const st = equippedArma2.visualStyle;
      if (st === 'oak_shield' || st === 'tank_tower_shield') {
        backShieldMount.add(arma2MeshGroup);
        arma2MeshGroup.position.set(0, -0.04, 0);
        arma2MeshGroup.rotation.order = 'XYZ';
        arma2MeshGroup.rotation.set(0, 0, 0);
      } else {
        backWeapon2Mount.add(arma2MeshGroup);
        const yOff = st === 'tank_greatsword' ? 0.34 : st === 'knight_greatsword' ? 0.28 : st === 'shadow_dagger' ? 0.1 : 0.22;
        arma2MeshGroup.position.set(0, yOff, 0);
        arma2MeshGroup.rotation.order = 'XYZ';
        arma2MeshGroup.rotation.set(0, Math.PI / 2, Math.PI);
      }
    }
    backWeaponsInHand = false;
  };

  const hasAnyBackHolsterableWeapon = (): boolean =>
    Boolean(
      equippedBow ||
        (equippedArma1 && isBackHolsterableStyle(equippedArma1.visualStyle)) ||
        (equippedArma2 && isBackHolsterableStyle(equippedArma2.visualStyle)),
    );
  let lastWorldX = 0;
  let lastWorldY = 0;
  let lastWorldZ = 0;
  let lastFacingAngle = 0.08;
  const weaponDisposables: Array<{ dispose: () => void }> = [];
  const activeWeaponGlows: WeaponGlowController[] = [];

  // Hair Spring-Damper State (3 chained segments + side locks)
  let prevFacingAngle = 0.08;
  let prevY = 0;
  let hairP0 = 0.06;
  let hairP0V = 0;
  let hairP1 = 0.04;
  let hairP1V = 0;
  let hairP2 = 0.03;
  let hairP2V = 0;
  let hairR0 = 0;
  let hairR0V = 0;
  let hairR1 = 0;
  let hairR1V = 0;
  let hairR2 = 0;
  let hairR2V = 0;
  let sideLockPitch = 0;
  let sideLockPitchV = 0;
  let sideLockRoll = 0;
  let sideLockRollV = 0;

  type WeaponAnimKind =
    | 'unarmed'
    | 'sword'
    | 'greatsword'
    | 'dagger'
    | 'staff'
    | 'shield'
    | 'bow'
    | 'rifle';

  interface ActiveAttack {
    type: AttackType;
    timer: number;
    duration: number;
    side: 1 | -1;
    combo: 0 | 1;
    hitFired: boolean;
    hasWeapon: boolean;
    weaponName: string | null;
    weaponAnim: WeaponAnimKind;
    isShieldBash: boolean;
    isBowShot: boolean;
    isRifleShot: boolean;
    rifleOneHanded: boolean;
  }

  let shieldGuardTimer = 0;
  let shieldImpactTimer = 0;

  const shieldWardGeo = new THREE.RingGeometry(0.28, 0.56, 6);
  const shieldWardMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const shieldWardMesh = new THREE.Mesh(shieldWardGeo, shieldWardMat);
  shieldWardMesh.visible = false;
  rig.add(shieldWardMesh);
  disposables.push(shieldWardGeo, shieldWardMat);

  const isShieldItem = (item: GameItem | null): boolean =>
    Boolean(item && isShieldVisual(item.visualStyle));

  const getShieldHandSide = (): 1 | -1 | 0 => {
    if (isShieldItem(equippedArma2)) return -1;
    if (isShieldItem(equippedArma1)) return 1;
    return 0;
  };

  let activeAttack: ActiveAttack | null = null;
  let pendingHit: PendingAttackHit | null = null;
  let activeSkillAnim: {
    cast: ActiveSkillCast;
    timer: number;
    duration: number;
    hitFired: boolean;
  } | null = null;
  let pendingSkillHit: ActiveSkillCast | null = null;
  let nextKickSide: 1 | -1 = 1;
  let nextWeaponCombo: 0 | 1 = 0;

  // Reusable 3D Skill VFX Meshes (attached to character root, zero per-frame allocations!)
  const skillBuffGeo = new THREE.TorusGeometry(0.75, 0.055, 8, 28);
  skillBuffGeo.rotateX(Math.PI / 2);
  const skillBuffMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const skillBuffRing = new THREE.Mesh(skillBuffGeo, skillBuffMat);
  skillBuffRing.visible = false;
  root.add(skillBuffRing);

  const skillSlowGeo = new THREE.RingGeometry(0.45, 0.92, 24);
  skillSlowGeo.rotateX(-Math.PI / 2);
  const skillSlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const skillSlowWave = new THREE.Mesh(skillSlowGeo, skillSlowMat);
  skillSlowWave.visible = false;
  root.add(skillSlowWave);

  const skillBurnGroup = new THREE.Group();
  skillBurnGroup.visible = false;
  const skillBurnConeGeo = new THREE.ConeGeometry(0.24, 1.35, 8);
  skillBurnConeGeo.rotateX(Math.PI / 2);
  const skillBurnMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  [-0.26, 0, 0.26].forEach((ang) => {
    const flameCone = new THREE.Mesh(skillBurnConeGeo, skillBurnMat);
    flameCone.position.set(Math.sin(ang) * 0.55, 0, Math.cos(ang) * 0.35);
    flameCone.rotation.y = ang;
    skillBurnGroup.add(flameCone);
  });
  root.add(skillBurnGroup);

  const skillEclipseGroup = new THREE.Group();
  skillEclipseGroup.visible = false;
  const skillEclipseRingGeo = new THREE.RingGeometry(0.55, 1.05, 36);
  skillEclipseRingGeo.rotateX(-Math.PI / 2);
  const skillEclipseRingMat = new THREE.MeshBasicMaterial({
    color: 0xe879f9,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const skillEclipseRing = new THREE.Mesh(skillEclipseRingGeo, skillEclipseRingMat);
  skillEclipseRing.position.y = 0.12;
  skillEclipseGroup.add(skillEclipseRing);

  const skillEclipsePillarGeo = new THREE.CylinderGeometry(0.32, 0.52, 7.5, 10, 1, true);
  const skillEclipsePillarMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pillar = new THREE.Mesh(skillEclipsePillarGeo, skillEclipsePillarMat);
    pillar.position.set(Math.cos(a) * 3.1, 3.75, Math.sin(a) * 3.1);
    skillEclipseGroup.add(pillar);
  }
  root.add(skillEclipseGroup);

  disposables.push(
    skillBuffGeo,
    skillBuffMat,
    skillSlowGeo,
    skillSlowMat,
    skillBurnConeGeo,
    skillBurnMat,
    skillEclipseRingGeo,
    skillEclipseRingMat,
    skillEclipsePillarGeo,
    skillEclipsePillarMat,
  );

  return {
    root,
    groundEffectsRoot,
    projectilesRoot,
    applyEquipment(gear: EquippedGear) {
      const wingTier = getReencarnacionTier(gear.alas);
      const hasAnyWings = wingTier > 0;
      const hasHalo = hasWingEffect(gear.alas, 'aureola');
      const hasPentagram = hasWingEffect(gear.alas, 'pentagrama');
      const hasLightBlueEyes = hasWingEffect(gear.alas, 'ojos_celestes');

      wingsMount.visible = hasAnyWings;
      wingsMount.position.y = wingTier === 1 ? -0.02 : wingTier === 2 ? 0.0 : 0.01;
      angelWings.forEach((wing, idx) => {
        wing.holder.visible = idx < wingTier;
      });
      batWings.forEach((wing, idx) => {
        wing.holder.visible = idx < wingTier;
      });

      haloGroup.visible = hasHalo;
      pentagramMesh.visible = hasPentagram;
      pentagramGlowMesh.visible = hasPentagram;
      pentagramLight.visible = hasPentagram;
      pentagramNeonOuter.visible = hasPentagram;
      pentagramNeonInner.visible = hasPentagram;
      auraParticles.visible = hasPentagram;
      wingFlapPoints.visible = hasAnyWings;

      headMesh.material = standGhostMat
        ? standGhostMat
        : hasLightBlueEyes
          ? lightBlueEyesFaceMat
          : normalFaceMat;
      if (isArmorStand) {
        headMesh.castShadow = false;
      }

      const cascoStyle = gear.casco?.visualStyle;
      const isPurpleCap = cascoStyle === 'purple_speed_cap';
      const isBlackHood = cascoStyle === 'black_skull_hood';
      const isGoldSkullHood = cascoStyle === 'gold_trimmed_skull_hood';
      const isAnyHood = isBlackHood || isGoldSkullHood;
      const isFuturisticHelm = cascoStyle === 'futuristic_helmet';
      const isArthurCrown =
        cascoStyle === 'arthur_gold_crown' || cascoStyle === 'royal_crown_percent';
      const isCrimsonCrown = cascoStyle === 'imperial_crimson_crown';
      const isAnyCrown = isArthurCrown || isCrimsonCrown;
      const isSteelHelm =
        Boolean(gear.casco) &&
        !isPurpleCap &&
        !isAnyHood &&
        !isFuturisticHelm &&
        !isAnyCrown;
      isWearingBlackHood = isAnyHood;

      helmGroup.visible = isSteelHelm;
      capGroup.visible = isPurpleCap;
      hoodHeadGroup.visible = isAnyHood;
      hoodShoulderGroup.visible = isAnyHood;
      hoodGoldTrimHeadGroup.visible = isGoldSkullHood;
      hoodGoldTrimShoulderGroup.visible = isGoldSkullHood;
      futuristicHelmGroup.visible = isFuturisticHelm;
      arthurCrownGroup.visible = isArthurCrown;
      crimsonCrownGroup.visible = isCrimsonCrown;

      upperHairGroup.visible = !isArmorStand && (!gear.casco || isAnyCrown);
      napeHairGroup.visible = !isArmorStand && isSteelHelm;
      capHairGroup.visible = !isArmorStand && isPurpleCap;

      // Turn Elid's entire hair silky metallic silver when wearing either Royal Crown!
      if (isAnyCrown) {
        if (hairMat.map !== silverHairTex) {
          hairMat.map = silverHairTex;
          hairMat.roughness = 0.28;
          hairMat.metalness = 0.3;
          hairMat.emissive.setHex(0xd8e2f0);
          hairMat.emissiveIntensity = 0.16;
          hairMat.needsUpdate = true;
        }
      } else if (hairMat.map !== hairTex) {
        hairMat.map = hairTex;
        hairMat.roughness = 0.36;
        hairMat.metalness = 0.08;
        hairMat.emissive.setHex(0x240614);
        hairMat.emissiveIntensity = 0.16;
        hairMat.needsUpdate = true;
      }

      // Raise halo slightly when wearing tall headgear or imperial crown
      haloGroup.position.y = isAnyHood
        ? 0.64
        : isCrimsonCrown
          ? 0.65
          : isFuturisticHelm || isArthurCrown
            ? 0.61
            : 0.56;

      const hasPechera = Boolean(gear.pechera);
      const isFuturisticPechera = gear.pechera?.visualStyle === 'futuristic_chest';
      pecheraGroup.visible = hasPechera && !isFuturisticPechera;
      futuristicPecheraGroup.visible = isFuturisticPechera;
      necklaceGroup.visible = Boolean(gear.collar);
      neckHasSubtleGlow = Boolean(gear.collar);
      if (gear.collar) {
        const isSentinelRelic = gear.collar.visualStyle === 'sentinel_heart_necklace';
        necklaceGroup.position.set(0, hasPechera ? 0.165 : 0.155, hasPechera ? 0.032 : 0.012);

        const nativeHex = isSentinelRelic
          ? 0x38bdf8
          : gear.collar.visualStyle === 'crimson_necklace'
            ? 0xf43f5e
            : gear.collar.visualStyle === 'guardian_necklace'
              ? 0x38bdf8
              : gear.collar.visualStyle === 'arcane_necklace'
                ? 0xd946ef
                : gear.collar.visualStyle === 'wind_necklace'
                  ? 0x34d399
                  : 0xfbbf24;

        const collarGems = getItemSocketedGems(gear.collar);
        if (collarGems.length > 0) {
          const gp = getWeaponGlowProfile(collarGems);
          const lvNorm = Math.min(1, gp.totalLevel / 45);
          const centerHex = gp.gemColorsHex[0] ?? gp.blendedOuterHex;
          const leftHex = gp.gemColorsHex[1] ?? centerHex;
          const rightHex = gp.gemColorsHex[2] ?? leftHex;

          pendantGemMat.color.setHex(gp.coreHex);
          pendantGemMat.emissive.setHex(centerHex);
          pendantGemMat.emissiveIntensity = 0.95 + lvNorm * 0.85;

          pendantSideLeftMat.color.setHex(leftHex);
          pendantSideLeftMat.emissive.setHex(leftHex);
          pendantSideLeftMat.emissiveIntensity = 0.8 + lvNorm * 0.7;

          pendantSideRightMat.color.setHex(rightHex);
          pendantSideRightMat.emissive.setHex(rightHex);
          pendantSideRightMat.emissiveIntensity = 0.8 + lvNorm * 0.7;

          neckAuraRingMat.color.setHex(gp.blendedOuterHex);
          pendantHaloMat.color.setHex(gp.blendedOuterHex);
          neckBaseRingOpacity = 0.14 + lvNorm * 0.22;
          neckBaseSpriteOpacity = 0.24 + lvNorm * 0.3;
          neckBaseSpriteScale = 0.13 + lvNorm * 0.08;
        } else {
          pendantGemMat.color.setHex(isSentinelRelic ? 0xf0f9ff : nativeHex);
          pendantGemMat.emissive.setHex(nativeHex);
          pendantGemMat.emissiveIntensity = isSentinelRelic ? 1.15 : 0.65;

          pendantSideLeftMat.color.setHex(nativeHex);
          pendantSideLeftMat.emissive.setHex(nativeHex);
          pendantSideLeftMat.emissiveIntensity = isSentinelRelic ? 0.85 : 0.45;

          pendantSideRightMat.color.setHex(nativeHex);
          pendantSideRightMat.emissive.setHex(nativeHex);
          pendantSideRightMat.emissiveIntensity = isSentinelRelic ? 0.85 : 0.45;

          neckAuraRingMat.color.setHex(nativeHex);
          pendantHaloMat.color.setHex(nativeHex);
          neckBaseRingOpacity = isSentinelRelic ? 0.18 : 0.11;
          neckBaseSpriteOpacity = isSentinelRelic ? 0.32 : 0.18;
          neckBaseSpriteScale = isSentinelRelic ? 0.15 : 0.11;
        }
        neckAuraRingMat.opacity = neckBaseRingOpacity;
        pendantHaloMat.opacity = neckBaseSpriteOpacity;
        pendantGlowSprite.scale.set(neckBaseSpriteScale, neckBaseSpriteScale, 1);
        pendantGlowSprite.visible = true;
      }

      // Apply 3D Wrist Manillas (anillo1 = Left Wrist, anillo2 = Right Wrist) + subtle gem glow
      const hasGuantes = Boolean(gear.guantes);
      const applyManillaItem = (rig: ManillaRig, item: GameItem | null) => {
        rig.group.visible = Boolean(item);
        rig.hasGlow = Boolean(item);
        if (!item) return;

        // Slightly expand radius when wearing armored gauntlets so the manilla sits cleanly on top
        const radialScale = hasGuantes ? 1.15 : 1.0;
        rig.group.scale.set(radialScale, 1, radialScale);

        const nativeHex =
          item.visualStyle === 'crimson_ring'
            ? 0xf43f5e
            : item.visualStyle === 'bastion_ring'
              ? 0x38bdf8
              : item.visualStyle === 'arcane_ring'
                ? 0xd946ef
                : item.visualStyle === 'wind_ring'
                  ? 0x34d399
                  : 0xf59e0b;

        const gems = getItemSocketedGems(item);
        if (gems.length > 0) {
          const gp = getWeaponGlowProfile(gems);
          const lvNorm = Math.min(1, gp.totalLevel / 45);
          const c0 = gp.gemColorsHex[0] ?? gp.blendedOuterHex;
          const c1 = gp.gemColorsHex[1] ?? c0;
          const c2 = gp.gemColorsHex[2] ?? c1;
          const colors: [number, number, number] = [c0, c1, c2];

          rig.cuffMat.emissive.setHex(gp.blendedOuterHex);
          rig.cuffMat.emissiveIntensity = 0.14 + lvNorm * 0.24;

          for (let k = 0; k < 3; k++) {
            rig.gemMats[k].color.setHex(k === 0 ? gp.coreHex : colors[k]);
            rig.gemMats[k].emissive.setHex(colors[k]);
            rig.gemMats[k].emissiveIntensity = 0.9 + lvNorm * 0.85;
          }

          rig.auraRingMat.color.setHex(gp.blendedOuterHex);
          rig.glowSpriteMat.color.setHex(gp.blendedOuterHex);
          rig.baseRingOpacity = 0.14 + lvNorm * 0.24;
          rig.baseSpriteOpacity = 0.22 + lvNorm * 0.28;
          rig.baseSpriteScale = 0.1 + lvNorm * 0.075;
        } else {
          rig.cuffMat.emissive.setHex(nativeHex);
          rig.cuffMat.emissiveIntensity = 0.08;

          for (let k = 0; k < 3; k++) {
            rig.gemMats[k].color.setHex(nativeHex);
            rig.gemMats[k].emissive.setHex(nativeHex);
            rig.gemMats[k].emissiveIntensity = 0.55;
          }

          rig.auraRingMat.color.setHex(nativeHex);
          rig.glowSpriteMat.color.setHex(nativeHex);
          rig.baseRingOpacity = 0.1;
          rig.baseSpriteOpacity = 0.16;
          rig.baseSpriteScale = 0.095;
        }

        rig.auraRingMat.opacity = rig.baseRingOpacity;
        rig.glowSpriteMat.opacity = rig.baseSpriteOpacity;
        rig.glowSprite.scale.set(rig.baseSpriteScale, rig.baseSpriteScale, 1);
      };
      applyManillaItem(manillaLeft, gear.anillo1);
      applyManillaItem(manillaRight, gear.anillo2);

      // Tuck loose cloth blouse & puffed sleeves underneath when Pechera armor is equipped
      // Also hide medieval cloth skirt & leather sash when wearing futuristic chest or greaves for a clean sci-fi silhouette
      const isFuturisticGuantes = gear.guantes?.visualStyle === 'futuristic_gloves';
      const isFuturisticGrebas = gear.grebas?.visualStyle === 'futuristic_greaves';
      const isFuturisticBotas = gear.botas?.visualStyle === 'futuristic_boots';

      baseClothDrapeGroup.visible = !isArmorStand && !hasPechera;
      baseSleevePuffLeft.visible = !isArmorStand && !hasPechera;
      baseSleevePuffRight.visible = !isArmorStand && !hasPechera;
      skirtGroup.visible = !isArmorStand && !isFuturisticPechera && !isFuturisticGrebas;
      beltGroup.visible = !isArmorStand && !isFuturisticPechera;

      guanteLeft.forearm.visible = hasGuantes && !isFuturisticGuantes;
      guanteLeft.handGuard.visible = hasGuantes && !isFuturisticGuantes;
      guanteRight.forearm.visible = hasGuantes && !isFuturisticGuantes;
      guanteRight.handGuard.visible = hasGuantes && !isFuturisticGuantes;
      futuristicGuanteLeft.forearm.visible = isFuturisticGuantes;
      futuristicGuanteLeft.handGuard.visible = isFuturisticGuantes;
      futuristicGuanteRight.forearm.visible = isFuturisticGuantes;
      futuristicGuanteRight.handGuard.visible = isFuturisticGuantes;

      const hasGrebas = Boolean(gear.grebas);
      grebaLeft.thigh.visible = hasGrebas && !isFuturisticGrebas;
      grebaLeft.kneeGuard.visible = hasGrebas && !isFuturisticGrebas;
      grebaRight.thigh.visible = hasGrebas && !isFuturisticGrebas;
      grebaRight.kneeGuard.visible = hasGrebas && !isFuturisticGrebas;
      futuristicGrebaLeft.thigh.visible = isFuturisticGrebas;
      futuristicGrebaLeft.kneeGuard.visible = isFuturisticGrebas;
      futuristicGrebaRight.thigh.visible = isFuturisticGrebas;
      futuristicGrebaRight.kneeGuard.visible = isFuturisticGrebas;

      const hasBotas = Boolean(gear.botas);
      botaLeft.cuffGroup.visible = hasBotas && !isFuturisticBotas;
      botaLeft.bootSabaton.visible = hasBotas && !isFuturisticBotas;
      botaRight.cuffGroup.visible = hasBotas && !isFuturisticBotas;
      botaRight.bootSabaton.visible = hasBotas && !isFuturisticBotas;
      futuristicBotaLeft.cuffGroup.visible = isFuturisticBotas;
      futuristicBotaLeft.bootSabaton.visible = isFuturisticBotas;
      futuristicBotaRight.cuffGroup.visible = isFuturisticBotas;
      futuristicBotaRight.bootSabaton.visible = isFuturisticBotas;

      equippedArma1 = gear.arma1;
      equippedArma2 = gear.arma2;
      equippedBow =
        gear.arma1?.visualStyle === 'archer_bow'
          ? gear.arma1
          : gear.arma2?.visualStyle === 'archer_bow'
            ? gear.arma2
            : null;
      equippedRifle =
        gear.arma1?.visualStyle === 'gunner_rifle'
          ? gear.arma1
          : gear.arma2?.visualStyle === 'gunner_rifle'
            ? gear.arma2
            : null;
      activeBowRig = null;
      bowMeshGroup = null;
      handArrowGroup = null;
      arma1MeshGroup = null;
      arma2MeshGroup = null;
      rifleGroup = null;
      rifleMuzzleMarker = null;
      rifleInHand = false;
      rifleReadyTimer = 0;
      bowReadyTimer = 0;
      nextRifleShotMode = 0;
      sheatheAnim = null;

      // Dispose previous weapon meshes & glow VFX before rebuilding
      weapon1Mount.clear();
      weapon2Mount.clear();
      rifleHolsterMount.clear();
      backWeapon1Mount.clear();
      backWeapon2Mount.clear();
      backBowMount.clear();
      backShieldMount.clear();
      activeWeaponGlows.length = 0;
      weaponDisposables.forEach((d) => d.dispose());
      weaponDisposables.length = 0;

      if (equippedBow) {
        const bowGems = getItemSocketedGems(equippedBow);
        // Authentic Two-Handed Archery Layout:
        // LEFT HAND (weapon2Mount) holds the Recurve Bow when in combat, or slung on back out of combat
        // RIGHT HAND (weapon1Mount) holds the Arrow to draw the string
        const builtBow = createWeaponMesh(
          'archer_bow',
          steelMat,
          goldMat,
          woodMat,
          darkSteelMat,
          bowGems,
          weaponFlameTex,
          sparkleTex,
          shieldPentagramTex,
          weaponDisposables,
        );
        bowMeshGroup = builtBow.group;
        activeBowRig = builtBow.bowRig;
        if (builtBow.glow) activeWeaponGlows.push(builtBow.glow);

        const rightHandArrow = createHandArrowMesh(
          goldMat,
          woodMat,
          bowGems,
          sparkleTex,
          weaponDisposables,
        );
        weapon1Mount.add(rightHandArrow);
        handArrowGroup = rightHandArrow;

        if (isArmorStand || combatHolsterTimer > 0) {
          attachBackWeaponsToHand();
        } else {
          attachBackWeaponsToBack();
        }
      } else if (equippedRifle) {
        // Runic Rifle starts holstered snugly at Elid's waist hip until she attacks (always in hand on Armor Stand!)
        const builtRifle = createWeaponMesh(
          'gunner_rifle',
          steelMat,
          goldMat,
          woodMat,
          darkSteelMat,
          getItemSocketedGems(equippedRifle),
          weaponFlameTex,
          sparkleTex,
          shieldPentagramTex,
          weaponDisposables,
        );
        const marker = new THREE.Object3D();
        marker.position.set(0, 0.73, 0.038);
        builtRifle.group.add(marker);
        rifleGroup = builtRifle.group;
        rifleMuzzleMarker = marker;
        if (isArmorStand) {
          weapon1Mount.add(builtRifle.group);
          rifleInHand = true;
          backWeaponsInHand = true;
        } else {
          rifleHolsterMount.add(builtRifle.group);
          rifleInHand = false;
          backWeaponsInHand = false;
        }
        if (builtRifle.glow) activeWeaponGlows.push(builtRifle.glow);
      } else {
        if (gear.arma1) {
          const built1 = createWeaponMesh(
            gear.arma1.visualStyle,
            steelMat,
            goldMat,
            woodMat,
            darkSteelMat,
            getItemSocketedGems(gear.arma1),
            weaponFlameTex,
            sparkleTex,
            shieldPentagramTex,
            weaponDisposables,
          );
          arma1MeshGroup = built1.group;
          if (!isBackHolsterableStyle(gear.arma1.visualStyle)) {
            weapon1Mount.add(built1.group);
          }
          if (built1.glow) activeWeaponGlows.push(built1.glow);
        }

        if (gear.arma2) {
          const built2 = createWeaponMesh(
            gear.arma2.visualStyle,
            steelMat,
            goldMat,
            woodMat,
            darkSteelMat,
            getItemSocketedGems(gear.arma2),
            weaponFlameTex,
            sparkleTex,
            shieldPentagramTex,
            weaponDisposables,
          );
          arma2MeshGroup = built2.group;
          if (!isBackHolsterableStyle(gear.arma2.visualStyle)) {
            weapon2Mount.add(built2.group);
          }
          if (built2.glow) activeWeaponGlows.push(built2.glow);
        }

        if (hasAnyBackHolsterableWeapon()) {
          if (isArmorStand || combatHolsterTimer > 0) {
            attachBackWeaponsToHand();
          } else {
            attachBackWeaponsToBack();
          }
        } else {
          backWeaponsInHand = false;
        }
      }
    },
    triggerAttack(type: AttackType): boolean {
      const cancelCutoff = activeAttack?.isBowShot || activeAttack?.isRifleShot ? 0.42 : 0.72;
      if (activeAttack && activeAttack.timer / activeAttack.duration < cancelCutoff) {
        return false;
      }

      if (type === 'kick') {
        const side = nextKickSide;
        nextKickSide = side === 1 ? -1 : 1;
        activeAttack = {
          type: 'kick',
          timer: 0,
          duration: 0.48,
          side,
          combo: side === 1 ? 0 : 1,
          hitFired: false,
          hasWeapon: false,
          weaponName: null,
          weaponAnim: 'unarmed',
          isShieldBash: false,
          isBowShot: false,
          isRifleShot: false,
          rifleOneHanded: false,
        };
        return true;
      }

      if (equippedBow) {
        sheatheAnim = null;
        combatHolsterTimer = OUT_OF_COMBAT_SHEATHE_DELAY;
        if (!backWeaponsInHand) {
          attachBackWeaponsToHand();
        }
        bowReadyTimer = 1.85;
        // Instant bow shot: rapid draw-and-release animation + immediate damage hit
        activeAttack = {
          type: 'weapon',
          timer: 0,
          duration: 0.28,
          side: 1,
          combo: 0,
          hitFired: true,
          hasWeapon: true,
          weaponName: equippedBow.name,
          weaponAnim: 'bow',
          isShieldBash: false,
          isBowShot: true,
          isRifleShot: false,
          rifleOneHanded: false,
        };
        pendingHit = {
          type: 'weapon',
          hand: 'right',
          hasWeapon: true,
          weaponName: equippedBow.name,
          isRanged: true,
        };
        return true;
      }

      if (equippedRifle) {
        // Shot 1: Two-Handed Rifle Aim -> Shot 2: Stylish One-Handed Shot!
        sheatheAnim = null;
        combatHolsterTimer = OUT_OF_COMBAT_SHEATHE_DELAY;
        const oneHanded = nextRifleShotMode === 1;
        nextRifleShotMode = oneHanded ? 0 : 1;
        lastRifleShotOneHanded = oneHanded;
        rifleReadyTimer = OUT_OF_COMBAT_SHEATHE_DELAY;
        if (rifleGroup && !rifleInHand) {
          weapon1Mount.add(rifleGroup);
          rifleGroup.position.set(0, -0.03, 0.03);
          rifleGroup.rotation.set(0, 0, Math.PI);
          rifleInHand = true;
        }
        activeAttack = {
          type: 'weapon',
          timer: 0,
          duration: oneHanded ? 0.3 : 0.34,
          side: 1,
          combo: oneHanded ? 1 : 0,
          hitFired: true,
          hasWeapon: true,
          weaponName: equippedRifle.name,
          weaponAnim: 'rifle',
          isShieldBash: false,
          isBowShot: false,
          isRifleShot: true,
          rifleOneHanded: oneHanded,
        };
        pendingHit = {
          type: 'weapon',
          hand: 'right',
          hasWeapon: true,
          weaponName: equippedRifle.name,
          isRanged: true,
          isRifle: true,
        };
        return true;
      }

      // Draw melee weapons / shield from back immediately when attacking!
      if (hasAnyBackHolsterableWeapon()) {
        sheatheAnim = null;
        combatHolsterTimer = OUT_OF_COMBAT_SHEATHE_DELAY;
        if (!backWeaponsInHand) {
          attachBackWeaponsToHand();
        }
      }

      const arma1IsShield = isShieldItem(equippedArma1);
      const arma2IsShield = isShieldItem(equippedArma2);
      const attackWeapon1 = equippedArma1 && !arma1IsShield ? equippedArma1 : null;
      const attackWeapon2 = equippedArma2 && !arma2IsShield ? equippedArma2 : null;

      // Shield hand NEVER attacks: if player only holds a shield (no attack weapon), raise shield guard instead!
      if (!attackWeapon1 && !attackWeapon2 && (arma1IsShield || arma2IsShield)) {
        shieldGuardTimer = 1.4;
        combatHolsterTimer = OUT_OF_COMBAT_SHEATHE_DELAY;
        return false;
      }

      const combo = nextWeaponCombo;
      nextWeaponCombo = combo === 0 ? 1 : 0;

      let side: 1 | -1 = 1;
      let chosenItem: GameItem | null = null;
      if (attackWeapon1 && attackWeapon2) {
        side = combo === 0 ? 1 : -1;
        chosenItem = side === 1 ? attackWeapon1 : attackWeapon2;
      } else if (attackWeapon1) {
        side = 1;
        chosenItem = attackWeapon1;
      } else if (attackWeapon2) {
        side = -1;
        chosenItem = attackWeapon2;
      } else {
        side = combo === 0 ? 1 : -1;
        chosenItem = null;
      }

      const st = chosenItem?.visualStyle;
      const weaponAnim: WeaponAnimKind = !chosenItem
        ? 'unarmed'
        : st === 'knight_greatsword' || st === 'tank_greatsword'
          ? 'greatsword'
          : st === 'shadow_dagger'
            ? 'dagger'
            : st === 'mage_staff'
              ? 'staff'
              : 'sword';

      const animDuration =
        weaponAnim === 'dagger'
          ? 0.31
          : weaponAnim === 'unarmed'
            ? 0.34
            : weaponAnim === 'greatsword'
              ? 0.56
              : weaponAnim === 'staff'
                ? 0.5
                : 0.43;

      activeAttack = {
        type: 'weapon',
        timer: 0,
        duration: animDuration,
        side,
        combo,
        hitFired: false,
        hasWeapon: Boolean(chosenItem),
        weaponName: chosenItem?.name ?? null,
        weaponAnim,
        isShieldBash: false,
        isBowShot: false,
        isRifleShot: false,
        rifleOneHanded: false,
      };
      return true;
    },
    triggerShieldGuard(): boolean {
      const shieldSide = getShieldHandSide();
      if (shieldSide === 0) return false;
      if (hasAnyBackHolsterableWeapon()) {
        sheatheAnim = null;
        combatHolsterTimer = OUT_OF_COMBAT_SHEATHE_DELAY;
        if (!backWeaponsInHand) {
          attachBackWeaponsToHand();
        }
      }
      shieldGuardTimer = 1.4;
      return true;
    },
    isShieldBlocking(): boolean {
      return shieldGuardTimer > 0 && getShieldHandSide() !== 0;
    },
    triggerBlockImpact(): void {
      shieldImpactTimer = 0.28;
      shieldGuardTimer = Math.max(shieldGuardTimer, 0.45);
    },
    isLastRifleShotOneHanded(): boolean {
      return lastRifleShotOneHanded;
    },
    triggerSkill(
      cast: ActiveSkillCast,
      targetPos?: { x: number; y: number; z: number },
    ): boolean {
      // Draw weapons into hands when casting a combat skill
      if (hasAnyBackHolsterableWeapon()) {
        sheatheAnim = null;
        combatHolsterTimer = OUT_OF_COMBAT_SHEATHE_DELAY;
        if (!backWeaponsInHand) {
          attachBackWeaponsToHand();
        }
        if (equippedBow) bowReadyTimer = 1.85;
      } else if (equippedRifle && rifleGroup) {
        sheatheAnim = null;
        combatHolsterTimer = OUT_OF_COMBAT_SHEATHE_DELAY;
        rifleReadyTimer = OUT_OF_COMBAT_SHEATHE_DELAY;
        if (!rifleInHand) {
          weapon1Mount.add(rifleGroup);
          rifleGroup.position.set(0, -0.03, 0.03);
          rifleGroup.rotation.set(0, 0, Math.PI);
          rifleInHand = true;
        }
      }

      activeSkillAnim = {
        cast,
        timer: 0,
        duration:
          cast.kind === 'eclipse_ultimate'
            ? 1.15
            : cast.kind === 'burn_triple'
              ? 0.78
              : cast.kind === 'slow'
                ? 0.62
                : 0.72,
        hitFired: false,
      };
      if (targetPos) {
        lastFacingAngle = Math.atan2(targetPos.x - lastWorldX, targetPos.z - lastWorldZ);
      }
      // Trigger ranged arrow/bullet visuals if archer or gunner uses an offensive skill
      if (cast.kind !== 'buff_crit' && (equippedBow || equippedRifle)) {
        const shots = cast.kind === 'burn_triple' ? 3 : 1;
        const baseDist = targetPos
          ? Math.max(2.5, Math.hypot(targetPos.x - lastWorldX, targetPos.z - lastWorldZ))
          : 12.5;
        const targetY = targetPos ? targetPos.y : lastWorldY + 1.25;
        for (let s = 0; s < shots; s++) {
          const spread = shots === 3 ? (s - 1) * (targetPos ? 0.11 : 0.22) : 0;
          const a = lastFacingAngle + spread;
          const tx =
            s === 1 || shots === 1
              ? targetPos
                ? targetPos.x
                : lastWorldX + Math.sin(a) * baseDist
              : lastWorldX + Math.sin(a) * baseDist;
          const tz =
            s === 1 || shots === 1
              ? targetPos
                ? targetPos.z
                : lastWorldZ + Math.cos(a) * baseDist
              : lastWorldZ + Math.cos(a) * baseDist;
          if (equippedBow) {
            this.spawnArrowProjectile(tx, targetY, tz);
          } else if (equippedRifle) {
            this.spawnBulletProjectile(tx, targetY, tz);
          }
        }
      }
      return true;
    },
    consumePendingHit(): PendingAttackHit | null {
      const hit = pendingHit;
      pendingHit = null;
      return hit;
    },
    consumePendingSkillHit(): ActiveSkillCast | null {
      const hit = pendingSkillHit;
      pendingSkillHit = null;
      return hit;
    },
    spawnArrowProjectile(targetX: number, targetY: number, targetZ: number) {
      const proj = arrowPool[arrowPoolCursor % arrowPool.length];
      arrowPoolCursor += 1;

      const fwdX = Math.sin(lastFacingAngle);
      const fwdZ = Math.cos(lastFacingAngle);
      const startX = lastWorldX + fwdX * 0.56;
      const startY = lastWorldY + 1.24;
      const startZ = lastWorldZ + fwdZ * 0.56;

      const dx = targetX - startX;
      const dy = targetY - startY;
      const dz = targetZ - startZ;
      const dist = Math.max(0.4, Math.hypot(dx, dy, dz));
      const speed = 38;

      const bowGems = getItemSocketedGems(equippedBow);
      const glowProf = getWeaponGlowProfile(bowGems);
      const hasGemGlow = glowProf.hasGlow;
      const glowPower = glowProf.intensity; // 0..~2.05 at Lv. 45 MAX
      const isMaxLightning = glowProf.tier === 4;
      const tipColor = hasGemGlow ? glowProf.coreHex : 0xa7f3d0;
      const trailColor = hasGemGlow ? glowProf.blendedOuterHex : 0x34d399;
      const sparkColor = hasGemGlow ? glowProf.blendedOuterHex : trailColor;

      proj.glowPower = glowPower;
      proj.hasLightning = isMaxLightning;
      proj.tipMat.color.setHex(tipColor);
      proj.featherMat.color.setHex(tipColor);
      proj.sheathMat.color.setHex(trailColor);
      proj.sheathMat.opacity = hasGemGlow ? Math.min(0.68, 0.24 + glowPower * 0.22) : 0.16;
      // Keep flying arrow sleek and aerodynamic (never bloated!)
      const sheathScale = 1 + glowProf.normalized * 0.35;
      proj.sheathMesh.scale.set(sheathScale, sheathScale, 1.05);
      proj.trailMat.color.setHex(trailColor);
      proj.trailMat.opacity = hasGemGlow ? Math.min(0.95, 0.54 + glowPower * 0.2) : 0.48;
      proj.tipFlareMat.color.setHex(tipColor);
      proj.tipFlareMat.opacity = hasGemGlow ? Math.min(0.96, 0.58 + glowPower * 0.22) : 0.44;
      const flareScale = 0.2 + glowProf.normalized * 0.24;
      proj.tipFlare.scale.set(flareScale, flareScale, 1);

      proj.boltMat.color.setHex(tipColor);
      proj.boltLine.visible = isMaxLightning;
      proj.impactBoltMat.color.setHex(tipColor);
      proj.impactBoltLine.visible = isMaxLightning;

      proj.impactMat.color.setHex(trailColor);
      proj.impactCoreMat.color.setHex(tipColor);
      proj.impactFlareMat.color.setHex(tipColor);
      proj.impactSparkMat.color.setHex(sparkColor);
      proj.impactSparkMat.size = 0.16 + glowPower * 0.14;

      proj.x = startX;
      proj.y = startY;
      proj.z = startZ;
      proj.tx = targetX;
      proj.ty = targetY;
      proj.tz = targetZ;
      proj.vx = (dx / dist) * speed;
      proj.vy = (dy / dist) * speed;
      proj.vz = (dz / dist) * speed;
      proj.distRemaining = dist;
      proj.active = true;
      proj.impactTimer = 0;

      proj.group.position.set(startX, startY, startZ);
      _arrowDirVec.set(targetX, targetY, targetZ);
      proj.group.lookAt(_arrowDirVec);
      proj.group.visible = true;
      proj.impactGroup.visible = false;
    },
    spawnBulletProjectile(targetX: number, targetY: number, targetZ: number) {
      const proj = bulletPool[bulletPoolCursor % bulletPool.length];
      bulletPoolCursor += 1;

      const fwdX = Math.sin(lastFacingAngle);
      const fwdZ = Math.cos(lastFacingAngle);
      let startX = lastWorldX + fwdX * 0.92;
      let startY = lastWorldY + 1.24;
      let startZ = lastWorldZ + fwdZ * 0.92;

      if (rifleMuzzleMarker && rifleInHand) {
        root.updateMatrixWorld(true);
        rifleMuzzleMarker.getWorldPosition(_muzzleWorldPos);
        startX = _muzzleWorldPos.x;
        startY = _muzzleWorldPos.y;
        startZ = _muzzleWorldPos.z;
      }

      const dx = targetX - startX;
      const dy = targetY - startY;
      const dz = targetZ - startZ;
      const dist = Math.max(0.4, Math.hypot(dx, dy, dz));
      const speed = 54;

      const rifleGems = getItemSocketedGems(equippedRifle);
      const glowProf = getWeaponGlowProfile(rifleGems);
      const hasGemGlow = glowProf.hasGlow;
      const glowPower = glowProf.intensity;
      const isMaxLightning = glowProf.tier === 4;
      const coreColor = hasGemGlow ? glowProf.coreHex : 0xfff3c4;
      const outerColor = hasGemGlow ? glowProf.blendedOuterHex : 0xf59e0b;

      proj.glowPower = glowPower;
      proj.hasLightning = isMaxLightning;
      proj.coreMat.color.setHex(coreColor);
      proj.auraMat.color.setHex(outerColor);
      proj.auraMat.opacity = hasGemGlow ? Math.min(0.92, 0.45 + glowPower * 0.24) : 0.42;
      const auraScale = 1 + glowProf.normalized * 0.55;
      proj.auraMesh.scale.set(auraScale, auraScale, 1 + glowProf.normalized * 0.35);
      proj.tracerMat.color.setHex(outerColor);
      proj.tracerMat.opacity = hasGemGlow ? Math.min(0.98, 0.58 + glowPower * 0.22) : 0.55;
      proj.noseFlareMat.color.setHex(coreColor);
      proj.noseFlareMat.opacity = hasGemGlow ? Math.min(1, 0.65 + glowPower * 0.2) : 0.62;
      const flareScale = 0.24 + glowProf.normalized * 0.34;
      proj.noseFlare.scale.set(flareScale, flareScale, 1);

      proj.boltMat.color.setHex(coreColor);
      proj.boltLine.visible = isMaxLightning;
      proj.impactBoltMat.color.setHex(coreColor);
      proj.impactBoltLine.visible = isMaxLightning;

      proj.impactMat.color.setHex(outerColor);
      proj.impactCoreMat.color.setHex(coreColor);
      proj.impactFlareMat.color.setHex(coreColor);
      proj.impactSparkMat.color.setHex(outerColor);
      proj.impactSparkMat.size = 0.18 + glowPower * 0.15;

      proj.x = startX;
      proj.y = startY;
      proj.z = startZ;
      proj.tx = targetX;
      proj.ty = targetY;
      proj.tz = targetZ;
      proj.vx = (dx / dist) * speed;
      proj.vy = (dy / dist) * speed;
      proj.vz = (dz / dist) * speed;
      proj.distRemaining = dist;
      proj.active = true;
      proj.impactTimer = 0;

      proj.group.position.set(startX, startY, startZ);
      _arrowDirVec.set(targetX, targetY, targetZ);
      proj.group.lookAt(_arrowDirVec);
      proj.group.visible = true;
      proj.impactGroup.visible = false;

      // Trigger blazing gem-tinted Muzzle Flash right at the barrel tip!
      muzzleFlashGroup.position.set(startX, startY, startZ);
      muzzleFlashGroup.lookAt(_arrowDirVec);
      muzzleFlashFlareMat.color.setHex(coreColor);
      muzzleFlashRingMat.color.setHex(outerColor);
      muzzleFlashPower = hasGemGlow ? glowPower : 0.5;
      muzzleFlashTimer = 0.12;
      muzzleFlashGroup.visible = true;
    },
    update(dt, elapsed, params) {
      const safeDt = Math.max(0.001, Math.min(dt, 0.05));
      const spd = params.moveSpeedNormalized;
      const speedMult = params.speedMultiplier ?? 1;
      const levitateBob = params.isLevitating
        ? Math.sin(elapsed * 3.1) * (0.085 - spd * 0.03)
        : 0;

      // =====================================================================
      // REAL 2ND-ORDER SPRING-DAMPER HAIR PHYSICS (Walk Bounce, Turn Whip, Air Flow)
      // =====================================================================
      let yawDelta = params.facingAngle - prevFacingAngle;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      const yawVel = THREE.MathUtils.clamp(yawDelta / safeDt, -10, 10);
      prevFacingAngle = params.facingAngle;

      const curTotalY = params.y + params.hoverOffset + levitateBob;
      const verticalVel = THREE.MathUtils.clamp((curTotalY - prevY) / safeDt, -12, 12);
      prevY = curTotalY;

      const attackHairKick = activeAttack
        ? Math.sin((activeAttack.timer / activeAttack.duration) * Math.PI) * 0.32
        : 0;

      // Pitch targets (negative/positive X swings hair backward away from back!)
      // Note: Hair sheets sit at -Z, hanging down -Y. Rotating around +X lifts bottom (-Y) toward -Z (flowing backward!).
      const walkBounce = spd > 0.06 && !params.isLevitating ? Math.abs(Math.cos(walkPhase)) * 0.16 * spd : 0;
      const breeze = Math.sin(elapsed * 2.3) * 0.035 + Math.sin(elapsed * 4.1) * 0.015;
      const fallLift = Math.max(0, -verticalVel) * 0.065;

      const targetP0 =
        0.07 +
        spd * 0.28 +
        (params.isLevitating ? 0.14 : 0) +
        walkBounce * 0.6 +
        fallLift * 0.5 +
        attackHairKick * 0.55 +
        breeze * 0.5;
      const targetP1 =
        0.03 +
        spd * 0.16 +
        Math.sin(walkPhase - 0.85) * 0.11 * spd +
        fallLift * 0.65 +
        attackHairKick * 0.45 +
        breeze * 0.85;
      const targetP2 =
        0.02 +
        spd * 0.14 +
        Math.sin(walkPhase - 1.75) * 0.16 * spd +
        fallLift * 0.8 +
        attackHairKick * 0.4 +
        breeze * 1.25;

      const strideSway = spd > 0.06 && !params.isLevitating ? Math.sin(walkPhase) * 0.12 * spd : 0;
      const turnWhip = THREE.MathUtils.clamp(-yawVel * 0.08, -0.42, 0.42);
      const breezeRoll = Math.cos(elapsed * 1.8) * 0.03;

      const targetR0 = turnWhip * 0.55 + strideSway * 0.55 + breezeRoll * 0.5;
      const targetR1 = turnWhip * 0.85 + Math.sin(walkPhase - 0.75) * 0.14 * spd + breezeRoll;
      const targetR2 = turnWhip * 1.15 + Math.sin(walkPhase - 1.55) * 0.18 * spd + breezeRoll * 1.4;

      const stepSpring = (val: number, vel: number, target: number, k: number, c: number): [number, number] => {
        const accel = (target - val) * k - vel * c;
        const nextVel = vel + accel * safeDt;
        const nextVal = val + nextVel * safeDt;
        return [nextVal, nextVel];
      };

      [hairP0, hairP0V] = stepSpring(hairP0, hairP0V, targetP0, 95, 11.5);
      [hairP1, hairP1V] = stepSpring(hairP1, hairP1V, targetP1, 72, 9.2);
      [hairP2, hairP2V] = stepSpring(hairP2, hairP2V, targetP2, 56, 7.6);

      [hairR0, hairR0V] = stepSpring(hairR0, hairR0V, targetR0, 82, 10.5);
      [hairR1, hairR1V] = stepSpring(hairR1, hairR1V, targetR1, 62, 8.2);
      [hairR2, hairR2V] = stepSpring(hairR2, hairR2V, targetR2, 48, 6.8);

      backHairSeg0.rotation.set(
        THREE.MathUtils.clamp(hairP0, 0.02, 0.82),
        0,
        THREE.MathUtils.clamp(hairR0, -0.45, 0.45),
      );
      backHairSeg1.rotation.set(
        THREE.MathUtils.clamp(hairP1, -0.18, 0.65),
        0,
        THREE.MathUtils.clamp(hairR1, -0.42, 0.42),
      );
      backHairSeg2.rotation.set(
        THREE.MathUtils.clamp(hairP2, -0.22, 0.65),
        0,
        THREE.MathUtils.clamp(hairR2, -0.48, 0.48),
      );

      // Straight cheek-framing side locks gentle bounce & turn lag
      const targetSideP = spd * 0.2 + walkBounce * 0.45 + fallLift * 0.35 + breeze * 0.4;
      const targetSideR = turnWhip * 0.42 + strideSway * 0.35;
      [sideLockPitch, sideLockPitchV] = stepSpring(sideLockPitch, sideLockPitchV, targetSideP, 86, 10.5);
      [sideLockRoll, sideLockRollV] = stepSpring(sideLockRoll, sideLockRollV, targetSideR, 74, 9.2);

      leftSideHairPivot.rotation.set(
        THREE.MathUtils.clamp(sideLockPitch, -0.1, 0.42),
        0,
        THREE.MathUtils.clamp(-0.04 + sideLockRoll, -0.26, 0.14),
      );
      rightSideHairPivot.rotation.set(
        THREE.MathUtils.clamp(sideLockPitch, -0.1, 0.42),
        0,
        THREE.MathUtils.clamp(0.04 + sideLockRoll, -0.14, 0.26),
      );

      // Sync purple cap long hair with the same spring physics too
      longBackHairPivot.rotation.set(
        THREE.MathUtils.clamp(hairP0 + hairP1 * 0.45, 0, 0.78),
        0,
        THREE.MathUtils.clamp(hairR0 * 0.85, -0.4, 0.4),
      );

      root.position.set(params.x, curTotalY, params.z);
      root.rotation.y = params.facingAngle;
      groundEffectsRoot.position.set(params.x, params.groundY, params.z);
      lastWorldX = params.x;
      lastWorldY = curTotalY;
      lastWorldZ = params.z;
      lastFacingAngle = params.facingAngle;

      const heightAboveGround = Math.max(0, params.y - params.groundY + params.hoverOffset);
      const shadowScale = Math.max(0.52, 1.0 - heightAboveGround * 0.16);
      contactShadow.scale.setScalar(shadowScale);
      shadowMat.opacity = params.isLevitating
        ? 0.28
        : Math.max(0.18, 0.52 - heightAboveGround * 0.14);

      if (params.isLevitating) {
        rig.rotation.x = THREE.MathUtils.damp(rig.rotation.x, spd * 0.22, 8, dt);
        rootBone.position.x = THREE.MathUtils.damp(rootBone.position.x, 0, 10, dt);
        rootBone.position.y = THREE.MathUtils.damp(rootBone.position.y, 0.88, 10, dt);
        rootBone.rotation.y = THREE.MathUtils.damp(rootBone.rotation.y, 0, 8, dt);
        rootBone.rotation.z = THREE.MathUtils.damp(rootBone.rotation.z, 0, 10, dt);
        spineBone.rotation.y = THREE.MathUtils.damp(spineBone.rotation.y, 0, 8, dt);
        spineBone.rotation.z = THREE.MathUtils.damp(spineBone.rotation.z, 0, 10, dt);
        chestBone.rotation.x = THREE.MathUtils.damp(chestBone.rotation.x, spd * 0.08, 8, dt);
        chestBone.rotation.y = THREE.MathUtils.damp(chestBone.rotation.y, 0, 10, dt);
        neckBone.rotation.x = THREE.MathUtils.damp(neckBone.rotation.x, -spd * 0.14, 8, dt);
        neckBone.rotation.y = THREE.MathUtils.damp(neckBone.rotation.y, 0, 10, dt);
        neckBone.rotation.z = THREE.MathUtils.damp(neckBone.rotation.z, 0, 10, dt);

        const trailHip = 0.14 + spd * 0.4;
        leftHipBone.rotation.x = THREE.MathUtils.damp(leftHipBone.rotation.x, trailHip + Math.sin(elapsed * 2.2) * 0.04, 9, dt);
        rightHipBone.rotation.x = THREE.MathUtils.damp(rightHipBone.rotation.x, trailHip * 0.72 + Math.cos(elapsed * 2.2) * 0.04, 9, dt);
        leftKneeBone.rotation.x = THREE.MathUtils.damp(leftKneeBone.rotation.x, 0.32 + spd * 0.26, 9, dt);
        rightKneeBone.rotation.x = THREE.MathUtils.damp(rightKneeBone.rotation.x, 0.22 + spd * 0.2, 9, dt);
        leftAnkleBone.rotation.x = THREE.MathUtils.damp(leftAnkleBone.rotation.x, 0.35, 9, dt);
        rightAnkleBone.rotation.x = THREE.MathUtils.damp(rightAnkleBone.rotation.x, 0.28, 9, dt);

        leftShoulderBone.rotation.x = THREE.MathUtils.damp(leftShoulderBone.rotation.x, 0.14 + spd * 0.34, 9, dt);
        rightShoulderBone.rotation.x = THREE.MathUtils.damp(rightShoulderBone.rotation.x, 0.14 + spd * 0.34, 9, dt);
        leftShoulderBone.rotation.y = THREE.MathUtils.damp(leftShoulderBone.rotation.y, 0, 10, dt);
        rightShoulderBone.rotation.y = THREE.MathUtils.damp(rightShoulderBone.rotation.y, 0, 10, dt);
        leftShoulderBone.rotation.z = THREE.MathUtils.damp(leftShoulderBone.rotation.z, -0.22 - spd * 0.12, 9, dt);
        rightShoulderBone.rotation.z = THREE.MathUtils.damp(rightShoulderBone.rotation.z, 0.22 + spd * 0.12, 9, dt);
        leftElbowBone.rotation.x = THREE.MathUtils.damp(leftElbowBone.rotation.x, -0.34, 9, dt);
        rightElbowBone.rotation.x = THREE.MathUtils.damp(rightElbowBone.rotation.x, -0.34, 9, dt);
        leftWristBone.rotation.x = THREE.MathUtils.damp(leftWristBone.rotation.x, 0.2 + Math.sin(elapsed * 2.4) * 0.06, 9, dt);
        rightWristBone.rotation.x = THREE.MathUtils.damp(rightWristBone.rotation.x, 0.2 + Math.cos(elapsed * 2.4) * 0.06, 9, dt);
        leftWristBone.rotation.z = THREE.MathUtils.damp(leftWristBone.rotation.z, -0.14, 9, dt);
        rightWristBone.rotation.z = THREE.MathUtils.damp(rightWristBone.rotation.z, 0.14, 9, dt);
        skirtGroup.rotation.x = THREE.MathUtils.damp(skirtGroup.rotation.x, 0.08 + spd * 0.12, 8, dt);
        skirtGroup.rotation.z = THREE.MathUtils.damp(skirtGroup.rotation.z, 0, 8, dt);

        wingBeatPhase += dt * (4.8 + spd * 6.4 * speedMult);
        const innerAmpZ = 0.24 + spd * 0.16;
        const midAmpZ = 0.34 + spd * 0.22;
        const tipAmpZ = 0.44 + spd * 0.28;
        const innerAmpY = 0.2 + spd * 0.14;
        const midAmpY = 0.26 + spd * 0.18;
        const tipAmpY = 0.32 + spd * 0.22;
        const sweepBack = spd * 0.16;

        const animateArticulatedWing = (w: ArticulatedWingRig, tierIdx: number) => {
          const phase = wingBeatPhase - tierIdx * 0.45;
          const s = w.isLeft ? 1 : -1;
          const ryBackSign = w.isLeft ? -1 : 1;

          w.holder.rotation.x = 0.24 + spd * 0.08;
          w.holder.rotation.y = w.baseRy * 0.72 + ryBackSign * sweepBack;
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

        angelWings.forEach((wing, i) => {
          if (wing.holder.visible) animateArticulatedWing(wing, i);
        });
        batWings.forEach((wing, i) => {
          if (wing.holder.visible) animateArticulatedWing(wing, i);
        });

        // RESPLENDENT HALO SHIMMER, PULSE & DYNAMIC WHITE <-> CRIMSON RED TRANSITION (Reencarnación 2 & 3)
        if (haloGroup.visible) {
          const isStudioLightBg = Boolean(params.studioLightBg);
          if (isStudioLightBg !== prevStudioHaloBg) {
            prevStudioHaloBg = isStudioLightBg;
            const targetBlend = isStudioLightBg ? THREE.NormalBlending : THREE.AdditiveBlending;
            haloOuterGlowMat.blending = targetBlend;
            haloAuraDiscMat.blending = targetBlend;
            haloFlareSpriteMat.blending = targetBlend;
            haloSparkMat.blending = targetBlend;
            haloOuterGlowMat.needsUpdate = true;
            haloAuraDiscMat.needsUpdate = true;
            haloFlareSpriteMat.needsUpdate = true;
            haloSparkMat.needsUpdate = true;
          }

          haloCrimsonBlend = THREE.MathUtils.damp(
            haloCrimsonBlend,
            params.haloCrimson ? 1 : 0,
            5.2,
            dt,
          );
          if (isStudioLightBg) {
            haloCoreMat.color.copy(haloStudioCore).lerp(haloRedCore, haloCrimsonBlend);
            haloStudioRimMat.color.copy(haloStudioRimGold).lerp(haloStudioRimRed, haloCrimsonBlend);
            haloOuterGlowMat.color.copy(haloStudioGlow).lerp(haloRedGlow, haloCrimsonBlend);
            haloAuraDiscMat.color.copy(haloStudioDisc).lerp(haloRedDisc, haloCrimsonBlend);
            haloFlareSpriteMat.color.copy(haloStudioGlow).lerp(haloRedSpark, haloCrimsonBlend);
            haloSparkMat.color.copy(haloStudioSpark).lerp(haloRedSpark, haloCrimsonBlend);
          } else {
            haloCoreMat.color.copy(haloWhiteCore).lerp(haloRedCore, haloCrimsonBlend);
            haloStudioRimMat.color.copy(haloWhiteRim).lerp(haloStudioRimRed, haloCrimsonBlend);
            haloOuterGlowMat.color.copy(haloWhiteGlow).lerp(haloRedGlow, haloCrimsonBlend);
            haloAuraDiscMat.color.copy(haloWhiteDisc).lerp(haloRedDisc, haloCrimsonBlend);
            haloFlareSpriteMat.color.copy(haloWhiteCore).lerp(haloRedSpark, haloCrimsonBlend);
            haloSparkMat.color.copy(haloWhiteSpark).lerp(haloRedSpark, haloCrimsonBlend);
          }
          haloLight.color.copy(haloWhiteLight).lerp(haloRedLight, haloCrimsonBlend);

          const haloPulse = Math.sin(elapsed * 4.0);
          const baseHaloY = isWearingBlackHood ? 0.64 : 0.56;
          haloGroup.position.y = baseHaloY + Math.sin(elapsed * 3.6) * 0.022;
          haloGroup.rotation.y = elapsed * 1.3;
          haloOuterGlowMat.opacity = isStudioLightBg
            ? 0.44 + haloPulse * 0.12
            : 0.42 + haloPulse * 0.12;
          haloOuterGlow.scale.setScalar(1 + haloPulse * 0.07);
          haloAuraDiscMat.opacity = isStudioLightBg
            ? 0.42 + haloPulse * 0.1
            : 0.58 + haloPulse * 0.14;
          haloAuraDisc.scale.setScalar(1 + haloPulse * 0.08);
          haloFlareSpriteMat.opacity = isStudioLightBg
            ? 0.36 + haloPulse * 0.1
            : 0.34 + haloPulse * 0.1;
          haloFlareSprite.scale.set(0.84 + haloPulse * 0.1, 0.52 + haloPulse * 0.08, 1);
          haloSparkMat.opacity = 0.96;
          haloLight.intensity = 2.6 + haloCrimsonBlend * 0.7 + haloPulse * 0.55;

          const hPos = haloSparkGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < haloSparkCount; i++) {
            const a = (i / haloSparkCount) * Math.PI * 2 + elapsed * 1.4;
            const r = 0.22 + Math.sin(elapsed * 3 + i * 1.7) * 0.05;
            hPos.setXYZ(i, Math.cos(a) * r, Math.sin(elapsed * 4.5 + i * 2.1) * 0.035, Math.sin(a) * r);
          }
          hPos.needsUpdate = true;
        }

        const dirX = Math.sin(params.facingAngle);
        const dirZ = Math.cos(params.facingAngle);
        const rightX = Math.cos(params.facingAngle);
        const rightZ = -Math.sin(params.facingAngle);

        // GROUND RUNIC PENTAGRAM & RISING AURA (Reencarnación 3 only)
        if (pentagramMesh.visible) {
          pentagramPhase += dt * (0.48 + spd * 0.36);
          const pentRot = params.facingAngle + pentagramPhase;
          const pentScale = 0.985 + Math.sin(elapsed * 2.6) * 0.015;
          const neonPulse = Math.sin(elapsed * 3.4);
          pentagramMesh.rotation.y = pentRot;
          pentagramMesh.scale.setScalar(pentScale);
          pentagramGlowMesh.rotation.y = pentRot;
          pentagramGlowMesh.scale.setScalar(pentScale * 1.02);
          pentagramGlowMat.opacity = 0.42 + neonPulse * 0.1;
          pentagramLight.intensity = 1.45 + neonPulse * 0.32;

          // Animate translucent upward neon glow cylinders rising gently from pentagram
          pentagramNeonOuter.rotation.y = params.facingAngle - pentagramPhase * 0.72;
          pentagramNeonOuter.scale.set(pentScale, 1 + neonPulse * 0.05, pentScale);
          neonOuterMat.opacity = 0.28 + neonPulse * 0.06;

          pentagramNeonInner.rotation.y = params.facingAngle + pentagramPhase * 0.95;
          pentagramNeonInner.scale.set(pentScale, 1 - neonPulse * 0.05, pentScale);
          neonInnerMat.opacity = 0.2 + neonPulse * 0.05;

          // Sparser, luminous & translucent rising aura particles
          const pos = particleGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < particleCount; i++) {
            const progress = (particleSeeds[i] + elapsed * (0.36 + spd * 0.34)) % 1;
            const angle = particleSeeds[i] * Math.PI * 2 * 3 + elapsed * 0.95;
            const radius = 0.44 + Math.sin(progress * Math.PI) * 0.26;
            const trail = -progress * spd * 1.0;
            pos.setXYZ(
              i,
              Math.cos(angle) * radius + dirX * trail,
              0.14 + progress * 1.95,
              Math.sin(angle) * radius + dirZ * trail,
            );
          }
          pos.needsUpdate = true;
        }

        // Emit translucent sparkling particles from Angel & Bat wings as they flap
        const curWingStroke = Math.sin(wingBeatPhase);
        const flapVelocity = Math.abs(curWingStroke - prevWingStroke) / safeDt;
        prevWingStroke = curWingStroke;
        wingEmitCooldown -= safeDt;

        if (wingEmitCooldown <= 0 && (flapVelocity > 1.2 || spd > 0.15)) {
          wingEmitCooldown = spd > 0.2 ? 0.09 : 0.16;
          // Emit 1 particle from angel wing (-X) and 1 from bat wing (+X)
          for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
            const p = wingFlapPool[wingEmitCursor % wingFlapCount];
            wingEmitCursor += 1;
            const sideSign = p.isAngel ? -1 : 1;
            const span = 0.45 + Math.random() * 0.92;
            const backOff = -0.22 - span * 0.22;
            const spawnY =
              heightAboveGround + 1.24 + (Math.random() - 0.35) * 0.45 + curWingStroke * 0.14;

            p.x = rightX * sideSign * span + dirX * backOff;
            p.y = spawnY;
            p.z = rightZ * sideSign * span + dirZ * backOff;
            p.vx = rightX * sideSign * (0.28 + Math.random() * 0.38) - dirX * (0.35 + spd * 0.9);
            p.vy = -0.18 + Math.random() * 0.42;
            p.vz = rightZ * sideSign * (0.28 + Math.random() * 0.38) - dirZ * (0.35 + spd * 0.9);
            p.maxLife = 0.65 + Math.random() * 0.45;
            p.life = p.maxLife;
          }
        }

        const wfPos = wingFlapGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < wingFlapCount; i++) {
          const p = wingFlapPool[i];
          if (p.life > 0) {
            p.life -= safeDt;
            p.x += p.vx * safeDt;
            p.y += p.vy * safeDt;
            p.z += p.vz * safeDt;
            p.vx *= 1 - safeDt * 1.4;
            p.vz *= 1 - safeDt * 1.4;
            p.vy -= 0.16 * safeDt;
            wfPos.setXYZ(i, p.x, Math.max(0.08, p.y), p.z);
          } else {
            wfPos.setXYZ(i, 0, -20, 0);
          }
        }
        wfPos.needsUpdate = true;
      } else if (!params.isGrounded) {
        rig.rotation.x = THREE.MathUtils.damp(rig.rotation.x, 0.06, 10, dt);
        rootBone.position.x = THREE.MathUtils.damp(rootBone.position.x, 0, 10, dt);
        rootBone.position.y = THREE.MathUtils.damp(rootBone.position.y, 0.88, 10, dt);
        rootBone.rotation.y = THREE.MathUtils.damp(rootBone.rotation.y, 0.06, 10, dt);
        rootBone.rotation.z = THREE.MathUtils.damp(rootBone.rotation.z, 0, 10, dt);
        spineBone.rotation.y = THREE.MathUtils.damp(spineBone.rotation.y, -0.05, 10, dt);
        spineBone.rotation.z = THREE.MathUtils.damp(spineBone.rotation.z, 0, 10, dt);
        chestBone.rotation.x = THREE.MathUtils.damp(chestBone.rotation.x, 0.06, 10, dt);
        chestBone.rotation.y = THREE.MathUtils.damp(chestBone.rotation.y, 0, 10, dt);
        neckBone.rotation.x = THREE.MathUtils.damp(neckBone.rotation.x, -0.04, 10, dt);
        neckBone.rotation.y = THREE.MathUtils.damp(neckBone.rotation.y, -0.02, 10, dt);

        leftHipBone.rotation.x = THREE.MathUtils.damp(leftHipBone.rotation.x, -0.48, 10, dt);
        rightHipBone.rotation.x = THREE.MathUtils.damp(rightHipBone.rotation.x, 0.32, 10, dt);
        leftKneeBone.rotation.x = THREE.MathUtils.damp(leftKneeBone.rotation.x, 0.72, 10, dt);
        rightKneeBone.rotation.x = THREE.MathUtils.damp(rightKneeBone.rotation.x, 0.28, 10, dt);
        leftAnkleBone.rotation.x = THREE.MathUtils.damp(leftAnkleBone.rotation.x, 0.22, 10, dt);
        rightAnkleBone.rotation.x = THREE.MathUtils.damp(rightAnkleBone.rotation.x, 0.2, 10, dt);

        leftShoulderBone.rotation.x = THREE.MathUtils.damp(leftShoulderBone.rotation.x, -0.62, 10, dt);
        rightShoulderBone.rotation.x = THREE.MathUtils.damp(rightShoulderBone.rotation.x, -0.42, 10, dt);
        leftShoulderBone.rotation.y = THREE.MathUtils.damp(leftShoulderBone.rotation.y, 0, 10, dt);
        rightShoulderBone.rotation.y = THREE.MathUtils.damp(rightShoulderBone.rotation.y, 0, 10, dt);
        leftShoulderBone.rotation.z = THREE.MathUtils.damp(leftShoulderBone.rotation.z, -0.26, 10, dt);
        rightShoulderBone.rotation.z = THREE.MathUtils.damp(rightShoulderBone.rotation.z, 0.26, 10, dt);
        leftElbowBone.rotation.x = THREE.MathUtils.damp(leftElbowBone.rotation.x, -0.58, 10, dt);
        rightElbowBone.rotation.x = THREE.MathUtils.damp(rightElbowBone.rotation.x, -0.52, 10, dt);
        leftWristBone.rotation.x = THREE.MathUtils.damp(leftWristBone.rotation.x, -0.24, 10, dt);
        rightWristBone.rotation.x = THREE.MathUtils.damp(rightWristBone.rotation.x, -0.22, 10, dt);
        leftWristBone.rotation.z = THREE.MathUtils.damp(leftWristBone.rotation.z, -0.12, 10, dt);
        rightWristBone.rotation.z = THREE.MathUtils.damp(rightWristBone.rotation.z, 0.12, 10, dt);
        skirtGroup.rotation.x = THREE.MathUtils.damp(skirtGroup.rotation.x, 0.14, 10, dt);
        skirtGroup.rotation.z = THREE.MathUtils.damp(skirtGroup.rotation.z, 0, 10, dt);
      } else if (spd > 0.06) {
        // Biomechanically accurate 3-joint human walk cycle:
        // Legs: Hip (cadera) -> Knee (rodilla) -> Ankle/Foot (pie)
        // Arms: Shoulder (hombro) -> Elbow (codo) -> Wrist/Hand (mano)
        walkPhase += dt * (7.2 + spd * 4.4) * Math.min(1.4, speedMult);
        const lPh = walkPhase;
        const rPh = walkPhase + Math.PI;

        // 1. HIP: -X swings thigh forward (+Z, peak at PI/2 = heel strike), +X extends thigh backward (-Z, peak at 3*PI/2 = toe-off)
        const lHipX = -Math.sin(lPh) * 0.62 * spd;
        const rHipX = -Math.sin(rPh) * 0.62 * spd;

        // 2. KNEE: Folds cleanly right after toe-off through mid-swing (peak ~60 deg at lPh ~ -0.35),
        //    straightens for heel-strike (lPh = PI/2), and adds subtle stance cushion at mid-stance (lPh = PI)
        const lKneeSwing = Math.pow(Math.max(0, Math.cos(lPh + 0.35)), 1.25) * 1.04;
        const rKneeSwing = Math.pow(Math.max(0, Math.cos(rPh + 0.35)), 1.25) * 1.04;
        const lKneeStance = Math.pow(Math.max(0, -Math.cos(lPh)), 2.0) * 0.14;
        const rKneeStance = Math.pow(Math.max(0, -Math.cos(rPh)), 2.0) * 0.14;
        const lKneeX = (lKneeSwing + lKneeStance) * spd + 0.05;
        const rKneeX = (rKneeSwing + rKneeStance) * spd + 0.05;

        // 3. ANKLE / FOOT: Dorsiflexes (-X, toes UP) at heel-strike (PI/2) & mid-swing clearance,
        //    levels flat at mid-stance (PI), and plantarflexes (+X, toes pushing OFF) at toe-off (3*PI/2)
        const lAnkleX =
          (-Math.sin(lPh) * 0.3 +
            Math.max(0, -Math.sin(lPh)) * 0.16 -
            Math.max(0, Math.cos(lPh)) * 0.12) *
          spd;
        const rAnkleX =
          (-Math.sin(rPh) * 0.3 +
            Math.max(0, -Math.sin(rPh)) * 0.16 -
            Math.max(0, Math.cos(rPh)) * 0.12) *
          spd;

        // Realistic pelvis drop on wide stride & natural feminine hip sway with spinal counter-balance
        const strideDrop = -Math.abs(Math.sin(walkPhase)) * 0.034 * spd;
        const hipSwayX = Math.cos(walkPhase) * 0.02 * spd;
        const hipTiltZ = Math.cos(walkPhase) * 0.052 * spd;
        const hipTwistY = Math.sin(walkPhase) * 0.095 * spd;

        rig.rotation.x = THREE.MathUtils.damp(rig.rotation.x, 0.045 * spd, 12, dt);
        rootBone.position.x = THREE.MathUtils.damp(rootBone.position.x, hipSwayX, 14, dt);
        rootBone.position.y = THREE.MathUtils.damp(rootBone.position.y, 0.88 + strideDrop, 16, dt);
        rootBone.rotation.y = THREE.MathUtils.damp(rootBone.rotation.y, hipTwistY, 14, dt);
        rootBone.rotation.z = THREE.MathUtils.damp(rootBone.rotation.z, hipTiltZ, 14, dt);

        spineBone.rotation.y = THREE.MathUtils.damp(spineBone.rotation.y, -hipTwistY * 0.72, 14, dt);
        spineBone.rotation.z = THREE.MathUtils.damp(spineBone.rotation.z, -hipTiltZ * 0.85, 14, dt);
        chestBone.rotation.x = THREE.MathUtils.damp(chestBone.rotation.x, 0.07 * spd, 12, dt);
        chestBone.rotation.y = THREE.MathUtils.damp(chestBone.rotation.y, -hipTwistY * 0.45, 14, dt);
        neckBone.rotation.x = THREE.MathUtils.damp(neckBone.rotation.x, -0.05 * spd, 12, dt);
        neckBone.rotation.y = THREE.MathUtils.damp(neckBone.rotation.y, hipTwistY * 0.22, 14, dt);

        leftHipBone.rotation.x = THREE.MathUtils.damp(leftHipBone.rotation.x, lHipX, 20, dt);
        rightHipBone.rotation.x = THREE.MathUtils.damp(rightHipBone.rotation.x, rHipX, 20, dt);
        leftKneeBone.rotation.x = THREE.MathUtils.damp(leftKneeBone.rotation.x, lKneeX, 20, dt);
        rightKneeBone.rotation.x = THREE.MathUtils.damp(rightKneeBone.rotation.x, rKneeX, 20, dt);
        leftAnkleBone.rotation.x = THREE.MathUtils.damp(leftAnkleBone.rotation.x, lAnkleX, 18, dt);
        rightAnkleBone.rotation.x = THREE.MathUtils.damp(rightAnkleBone.rotation.x, rAnkleX, 18, dt);

        // 3-JOINT ARM CHAIN: Shoulder (hombro) -> Elbow (codo) -> Wrist/Hand (mano)
        // Counter-swings opposite to legs with natural elbow fold on forward swing and trailing wrist articulation
        const lArmX = Math.sin(lPh) * 0.54 * spd;
        const rArmX = Math.sin(rPh) * 0.54 * spd;
        const lElbowX = -0.22 - Math.pow(Math.max(0, -Math.sin(lPh)), 1.1) * 0.7 * spd - 0.14 * spd;
        const rElbowX = -0.22 - Math.pow(Math.max(0, -Math.sin(rPh)), 1.1) * 0.7 * spd - 0.14 * spd;
        const lWristX = Math.cos(lPh) * 0.26 * spd - 0.1 * spd;
        const rWristX = Math.cos(rPh) * 0.26 * spd - 0.1 * spd;
        const lWristZ = -0.06 - Math.sin(lPh) * 0.11 * spd;
        const rWristZ = 0.06 + Math.sin(rPh) * 0.11 * spd;

        leftShoulderBone.rotation.x = THREE.MathUtils.damp(leftShoulderBone.rotation.x, lArmX, 18, dt);
        rightShoulderBone.rotation.x = THREE.MathUtils.damp(rightShoulderBone.rotation.x, rArmX, 18, dt);
        leftShoulderBone.rotation.y = THREE.MathUtils.damp(leftShoulderBone.rotation.y, 0, 12, dt);
        rightShoulderBone.rotation.y = THREE.MathUtils.damp(rightShoulderBone.rotation.y, 0, 12, dt);
        leftShoulderBone.rotation.z = THREE.MathUtils.damp(leftShoulderBone.rotation.z, -0.15, 12, dt);
        rightShoulderBone.rotation.z = THREE.MathUtils.damp(rightShoulderBone.rotation.z, 0.15, 12, dt);
        leftElbowBone.rotation.x = THREE.MathUtils.damp(leftElbowBone.rotation.x, lElbowX, 16, dt);
        rightElbowBone.rotation.x = THREE.MathUtils.damp(rightElbowBone.rotation.x, rElbowX, 16, dt);
        leftWristBone.rotation.x = THREE.MathUtils.damp(leftWristBone.rotation.x, lWristX, 16, dt);
        rightWristBone.rotation.x = THREE.MathUtils.damp(rightWristBone.rotation.x, rWristX, 16, dt);
        leftWristBone.rotation.z = THREE.MathUtils.damp(leftWristBone.rotation.z, lWristZ, 16, dt);
        rightWristBone.rotation.z = THREE.MathUtils.damp(rightWristBone.rotation.z, rWristZ, 16, dt);

        skirtGroup.rotation.x = THREE.MathUtils.damp(skirtGroup.rotation.x, 0.05 * spd + Math.abs(Math.sin(walkPhase)) * 0.04 * spd, 12, dt);
        skirtGroup.rotation.z = THREE.MathUtils.damp(skirtGroup.rotation.z, -hipTiltZ * 0.6, 12, dt);
      } else {
        const breath = Math.sin(elapsed * 2.1);

        rig.rotation.x = THREE.MathUtils.damp(rig.rotation.x, 0, 10, dt);
        rootBone.position.x = THREE.MathUtils.damp(rootBone.position.x, 0, 10, dt);
        rootBone.position.y = THREE.MathUtils.damp(rootBone.position.y, 0.88 + breath * 0.009, 10, dt);
        rootBone.rotation.y = THREE.MathUtils.damp(rootBone.rotation.y, 0.04, 10, dt);
        rootBone.rotation.z = THREE.MathUtils.damp(rootBone.rotation.z, 0.015, 10, dt);
        spineBone.rotation.y = THREE.MathUtils.damp(spineBone.rotation.y, -0.04, 10, dt);
        spineBone.rotation.z = THREE.MathUtils.damp(spineBone.rotation.z, -0.015, 10, dt);
        chestBone.rotation.x = THREE.MathUtils.damp(chestBone.rotation.x, breath * 0.018, 10, dt);
        chestBone.rotation.y = THREE.MathUtils.damp(chestBone.rotation.y, 0, 10, dt);
        neckBone.rotation.x = THREE.MathUtils.damp(neckBone.rotation.x, -breath * 0.01, 10, dt);
        neckBone.rotation.y = THREE.MathUtils.damp(neckBone.rotation.y, 0, 10, dt);

        leftHipBone.rotation.x = THREE.MathUtils.damp(leftHipBone.rotation.x, -0.03, 10, dt);
        rightHipBone.rotation.x = THREE.MathUtils.damp(rightHipBone.rotation.x, 0.04, 10, dt);
        leftKneeBone.rotation.x = THREE.MathUtils.damp(leftKneeBone.rotation.x, 0.05, 10, dt);
        rightKneeBone.rotation.x = THREE.MathUtils.damp(rightKneeBone.rotation.x, 0.03, 10, dt);
        leftAnkleBone.rotation.x = THREE.MathUtils.damp(leftAnkleBone.rotation.x, 0, 10, dt);
        rightAnkleBone.rotation.x = THREE.MathUtils.damp(rightAnkleBone.rotation.x, 0, 10, dt);

        leftShoulderBone.rotation.x = THREE.MathUtils.damp(leftShoulderBone.rotation.x, 0.04 + breath * 0.03, 10, dt);
        rightShoulderBone.rotation.x = THREE.MathUtils.damp(rightShoulderBone.rotation.x, -0.04 - breath * 0.03, 10, dt);
        leftShoulderBone.rotation.y = THREE.MathUtils.damp(leftShoulderBone.rotation.y, 0, 10, dt);
        rightShoulderBone.rotation.y = THREE.MathUtils.damp(rightShoulderBone.rotation.y, 0, 10, dt);
        leftShoulderBone.rotation.z = THREE.MathUtils.damp(leftShoulderBone.rotation.z, -0.15, 10, dt);
        rightShoulderBone.rotation.z = THREE.MathUtils.damp(rightShoulderBone.rotation.z, 0.15, 10, dt);
        leftElbowBone.rotation.x = THREE.MathUtils.damp(leftElbowBone.rotation.x, -0.24 + breath * 0.025, 10, dt);
        rightElbowBone.rotation.x = THREE.MathUtils.damp(rightElbowBone.rotation.x, -0.24 - breath * 0.025, 10, dt);
        leftWristBone.rotation.x = THREE.MathUtils.damp(leftWristBone.rotation.x, -0.1 + breath * 0.045, 10, dt);
        rightWristBone.rotation.x = THREE.MathUtils.damp(rightWristBone.rotation.x, -0.1 - breath * 0.045, 10, dt);
        leftWristBone.rotation.z = THREE.MathUtils.damp(leftWristBone.rotation.z, -0.08, 10, dt);
        rightWristBone.rotation.z = THREE.MathUtils.damp(rightWristBone.rotation.z, 0.08, 10, dt);

        skirtGroup.rotation.x = THREE.MathUtils.damp(skirtGroup.rotation.x, 0, 10, dt);
        skirtGroup.rotation.z = THREE.MathUtils.damp(skirtGroup.rotation.z, 0, 10, dt);
      }

      leftHipBone.rotation.z = THREE.MathUtils.damp(leftHipBone.rotation.z, 0, 12, dt);
      rightHipBone.rotation.z = THREE.MathUtils.damp(rightHipBone.rotation.z, 0, 12, dt);

      // =====================================================================
      // COMBAT ANIMATION OVERLAY (HIGH KICK, TWO-HANDED BOW DRAW, MELEE SLASH)
      // =====================================================================
      kickArcMesh.visible = false;
      weaponArcMesh.visible = false;
      shieldWardMesh.visible = false;
      if (shieldGuardTimer > 0) {
        shieldGuardTimer = Math.max(0, shieldGuardTimer - dt);
      }
      if (shieldImpactTimer > 0) {
        shieldImpactTimer = Math.max(0, shieldImpactTimer - dt);
      }
      if (bowReadyTimer > 0) {
        bowReadyTimer = Math.max(0, bowReadyTimer - dt);
      }

      // Keep weapons drawn while in active danger; wait OUT_OF_COMBAT_SHEATHE_DELAY seconds out of danger before sheathing!
      if (params.inCombatDanger) {
        if (backWeaponsInHand || rifleInHand) {
          combatHolsterTimer = Math.max(combatHolsterTimer, 1.8);
          if (rifleInHand) rifleReadyTimer = Math.max(rifleReadyTimer, 1.8);
        }
      } else if (combatHolsterTimer > 0 && !activeAttack && !activeSkillAnim) {
        combatHolsterTimer = Math.max(0, combatHolsterTimer - dt);
      }

      if (rifleReadyTimer > 0 && !params.inCombatDanger && !activeAttack && !activeSkillAnim) {
        rifleReadyTimer = Math.max(0, rifleReadyTimer - dt);
      }

      // Trigger explicit sheathing animation once Elid is safely out of danger and cooldown expires
      if (!activeAttack && !activeSkillAnim && !sheatheAnim && !params.inCombatDanger) {
        if (rifleInHand && rifleReadyTimer === 0 && combatHolsterTimer === 0 && rifleGroup) {
          nextRifleShotMode = 0;
          sheatheAnim = {
            timer: 0,
            duration: 0.48,
            transferred: false,
            useRight: true,
            useLeft: false,
            isRifle: true,
          };
        } else if (backWeaponsInHand && combatHolsterTimer === 0 && hasAnyBackHolsterableWeapon()) {
          const useRight = Boolean(
            equippedBow ||
              (equippedArma1 && isBackHolsterableStyle(equippedArma1.visualStyle)),
          );
          const useLeft = Boolean(
            equippedBow ||
              (equippedArma2 && isBackHolsterableStyle(equippedArma2.visualStyle)),
          );
          sheatheAnim = {
            timer: 0,
            duration: 0.58,
            transferred: false,
            useRight,
            useLeft,
            isRifle: false,
          };
        }
      }

      let bowDrawAmount = 0;
      let showHandArrow = Boolean(equippedBow && backWeaponsInHand);
      let showNockedArrow = false;

      if (activeAttack) {
        activeAttack.timer += dt;
        const p = Math.min(1, activeAttack.timer / activeAttack.duration);

        if (activeAttack.type === 'kick') {
          if (!activeAttack.hitFired && p >= 0.32) {
            activeAttack.hitFired = true;
            pendingHit = {
              type: 'kick',
              hand: activeAttack.side === 1 ? 'right' : 'left',
              hasWeapon: false,
              weaponName: null,
            };
          }

          const kickHip = activeAttack.side === 1 ? rightHipBone : leftHipBone;
          const kickKnee = activeAttack.side === 1 ? rightKneeBone : leftKneeBone;
          const kickAnkle = activeAttack.side === 1 ? rightAnkleBone : leftAnkleBone;
          const plantHip = activeAttack.side === 1 ? leftHipBone : rightHipBone;
          const plantKnee = activeAttack.side === 1 ? leftKneeBone : rightKneeBone;

          let hipLift = 0;
          let kneeBend = 0;
          let torsoLean = 0;
          let hipTwist = 0;

          if (p < 0.24) {
            const u = smoothstep01(0, 0.24, p);
            hipLift = -1.08 * u;
            kneeBend = 1.18 * u;
            torsoLean = -0.14 * u;
            hipTwist = -activeAttack.side * 0.26 * u;
          } else if (p < 0.56) {
            const u = smoothstep01(0.24, 0.44, p);
            hipLift = THREE.MathUtils.lerp(-1.08, -1.78, u);
            kneeBend = THREE.MathUtils.lerp(1.18, 0.06, u);
            torsoLean = THREE.MathUtils.lerp(-0.14, -0.26, u);
            hipTwist = -activeAttack.side * THREE.MathUtils.lerp(0.26, 0.42, u);
          } else {
            const u = smoothstep01(0.56, 1.0, p);
            hipLift = THREE.MathUtils.lerp(-1.78, 0, u);
            kneeBend = THREE.MathUtils.lerp(0.06, 0.08, u);
            torsoLean = THREE.MathUtils.lerp(-0.26, 0, u);
            hipTwist = -activeAttack.side * THREE.MathUtils.lerp(0.42, 0, u);
          }

          kickHip.rotation.x = hipLift;
          kickHip.rotation.z = activeAttack.side * Math.sin(p * Math.PI) * 0.22;
          kickKnee.rotation.x = kneeBend;
          kickAnkle.rotation.x = Math.sin(p * Math.PI) * 0.48;

          if (!params.isLevitating) {
            plantHip.rotation.x = 0.08 * Math.sin(p * Math.PI);
            plantKnee.rotation.x = 0.14 * Math.sin(p * Math.PI);
          }

          rootBone.rotation.y = hipTwist;
          spineBone.rotation.y = -hipTwist * 0.45;
          chestBone.rotation.x = torsoLean;
          neckBone.rotation.x = -torsoLean * 0.8;
          neckBone.rotation.y = -hipTwist * 0.45;

          const guardBlend = Math.sin(p * Math.PI);
          leftShoulderBone.rotation.x = THREE.MathUtils.lerp(leftShoulderBone.rotation.x, -0.58, guardBlend);
          rightShoulderBone.rotation.x = THREE.MathUtils.lerp(rightShoulderBone.rotation.x, -0.58, guardBlend);
          leftShoulderBone.rotation.z = THREE.MathUtils.lerp(leftShoulderBone.rotation.z, -0.34, guardBlend);
          rightShoulderBone.rotation.z = THREE.MathUtils.lerp(rightShoulderBone.rotation.z, 0.34, guardBlend);
          leftElbowBone.rotation.x = THREE.MathUtils.lerp(leftElbowBone.rotation.x, -1.15, guardBlend);
          rightElbowBone.rotation.x = THREE.MathUtils.lerp(rightElbowBone.rotation.x, -1.15, guardBlend);
          leftWristBone.rotation.x = THREE.MathUtils.lerp(leftWristBone.rotation.x, -0.24, guardBlend);
          rightWristBone.rotation.x = THREE.MathUtils.lerp(rightWristBone.rotation.x, -0.24, guardBlend);
          leftWristBone.rotation.z = THREE.MathUtils.lerp(leftWristBone.rotation.z, -0.18, guardBlend);
          rightWristBone.rotation.z = THREE.MathUtils.lerp(rightWristBone.rotation.z, 0.18, guardBlend);

          if (p >= 0.22 && p <= 0.68) {
            const vfxT = (p - 0.22) / 0.46;
            kickArcMesh.visible = true;
            kickArcMesh.position.set(activeAttack.side * 0.14, 1.02 + Math.sin(vfxT * Math.PI) * 0.18, 0.36);
            kickArcMesh.rotation.set(0.28 - vfxT * 0.9, activeAttack.side * 0.22, Math.PI / 2);
            kickArcMesh.scale.setScalar(0.85 + vfxT * 0.35);
            kickArcMat.opacity = Math.sin(vfxT * Math.PI) * 0.88;
          }
        } else if (activeAttack.isBowShot) {
          // =================================================================
          // AUTHENTIC TWO-HANDED ARCHER DRAW & INSTANT RELEASE ANIMATION
          // Left Hand (leftShoulder/Elbow/Wrist): Extends Bow straight forward
          // Right Hand (rightShoulder/Elbow/Wrist): Pulls Arrow & Bowstring back, releases!
          // =================================================================
          let pullT = 0;
          let recoil = 0;
          if (p < 0.38) {
            // Snappy pull stretching the nocked arrow & bowstring straight back toward cheek
            pullT = smoothstep01(0, 0.38, p);
            bowDrawAmount = pullT;
            showHandArrow = false;
            showNockedArrow = true;
          } else if (p < 0.7) {
            // Instant release snap: string vibrates forward, hand kicks slightly back in follow-through,
            // nocked arrow vanishes briefly while the 3D projectile streaks into the enemy
            const rel = (p - 0.38) / 0.32;
            pullT = 1.0 - rel * 0.15;
            recoil = Math.sin(rel * Math.PI) * 0.22;
            bowDrawAmount = Math.sin(rel * Math.PI * 3.5) * 0.14 * (1 - rel);
            showHandArrow = false;
            showNockedArrow = false;
          } else {
            // Smoothly nock next arrow straight onto the bowstring
            const rec = smoothstep01(0.7, 1.0, p);
            pullT = THREE.MathUtils.lerp(0.85, 0.12, rec);
            bowDrawAmount = 0;
            showHandArrow = false;
            showNockedArrow = true;
          }

          // Classic sideways archer torso stance (Left shoulder forward, Right shoulder back)
          // Head counter-rotates so eyes stay locked forward on the target
          spineBone.rotation.y = 0.42;
          chestBone.rotation.x = 0.04;
          neckBone.rotation.y = -0.38;

          // LEFT ARM (Mano Izquierda): Holds Bow extended straight forward (+Z)
          leftShoulderBone.rotation.x = -1.52 - recoil * 0.24;
          leftShoulderBone.rotation.y = -0.38;
          leftShoulderBone.rotation.z = -0.05;
          leftElbowBone.rotation.x = -0.06;
          leftWristBone.rotation.x = 0;
          leftWristBone.rotation.z = 0;

          // RIGHT ARM (Mano Derecha): Slides straight back along the arrow axis (shX + elX = -1.56)
          // so the arrow stays aimed dead-straight forward through the bow riser while stretching back!
          const rShX = THREE.MathUtils.lerp(-0.76, 0.72, pullT) + recoil * 0.35;
          const rElX = -1.56 - rShX;
          rightShoulderBone.rotation.x = rShX;
          rightShoulderBone.rotation.y = THREE.MathUtils.lerp(-0.34, -0.14, pullT);
          rightShoulderBone.rotation.z = THREE.MathUtils.lerp(0.24, 0.62, pullT) + recoil * 0.25;
          rightElbowBone.rotation.x = rElX;
          rightWristBone.rotation.x = 0;
          rightWristBone.rotation.z = 0.08;
        } else if (activeAttack.isRifleShot) {
          // =================================================================
          // RUNIC RIFLE COMBAT KINEMATICS:
          // Shot #1 (!rifleOneHanded): Firm Two-Handed Rifle Aim & Recoil
          // Shot #2 (rifleOneHanded): Stylish One-Handed Gunslinger Shot!
          // =================================================================
          const kickBack = Math.sin(Math.min(1, p / 0.45) * Math.PI) * (1 - p * 0.45);
          if (!activeAttack.rifleOneHanded) {
            // SHOT 1: TWO-HANDED MARKSMAN STANCE (Right hand on grip, Left hand on foregrip)
            spineBone.rotation.y = -0.32;
            chestBone.rotation.x = 0.04 - kickBack * 0.08;
            neckBone.rotation.y = 0.3;

            // Right arm grips receiver/stock firmly at shoulder-chest height pointing barrel straight +Z
            rightShoulderBone.rotation.x = -0.96 - kickBack * 0.24;
            rightShoulderBone.rotation.y = 0.28;
            rightShoulderBone.rotation.z = 0.14;
            rightElbowBone.rotation.x = -0.58 + kickBack * 0.1;
            rightWristBone.rotation.x = 0;
            rightWristBone.rotation.z = 0;

            // Left arm reaches across to support the rifle foregrip with both hands!
            leftShoulderBone.rotation.x = -1.24 - kickBack * 0.16;
            leftShoulderBone.rotation.y = 0.48;
            leftShoulderBone.rotation.z = -0.18;
            leftElbowBone.rotation.x = -0.34;
            leftWristBone.rotation.x = 0.06;
            leftWristBone.rotation.z = 0.12;
          } else {
            // SHOT 2: STYLISH ONE-HANDED GUNSLINGER SHOT (Right arm extended straight, Left arm free!)
            spineBone.rotation.y = 0.28;
            chestBone.rotation.x = 0.02 - kickBack * 0.09;
            neckBone.rotation.y = -0.25;

            // Right arm extended straight forward firing one-handed with snappy muzzle kick
            rightShoulderBone.rotation.x = -1.52 - kickBack * 0.34;
            rightShoulderBone.rotation.y = -0.24;
            rightShoulderBone.rotation.z = 0.06;
            rightElbowBone.rotation.x = -0.06 + kickBack * 0.12;
            rightWristBone.rotation.x = 0;
            rightWristBone.rotation.z = 0;

            // Left arm swung back/relaxed for unmistakable one-handed silhouette
            leftShoulderBone.rotation.x = 0.3 + kickBack * 0.12;
            leftShoulderBone.rotation.y = -0.1;
            leftShoulderBone.rotation.z = -0.28;
            leftElbowBone.rotation.x = -0.46;
            leftWristBone.rotation.x = -0.14;
            leftWristBone.rotation.z = -0.1;
          }
        } else {
          if (!activeAttack.hitFired && p >= 0.3) {
            activeAttack.hitFired = true;
            pendingHit = {
              type: 'weapon',
              hand: activeAttack.side === 1 ? 'right' : 'left',
              hasWeapon: activeAttack.hasWeapon,
              weaponName: activeAttack.weaponName,
            };
          }

          const isRight = activeAttack.side === 1;
          const strikeShoulder = isRight ? rightShoulderBone : leftShoulderBone;
          const strikeElbow = isRight ? rightElbowBone : leftElbowBone;
          const strikeWrist = isRight ? rightWristBone : leftWristBone;
          const offShoulder = isRight ? leftShoulderBone : rightShoulderBone;
          const offElbow = isRight ? leftElbowBone : rightElbowBone;
          const offWrist = isRight ? leftWristBone : rightWristBone;

          let shX = 0;
          let shY = 0;
          let shZ = 0;
          let elX = -0.3;
          let wrX = 0;
          let wrZ = 0;
          let torsoTwist = 0;
          let chestLean = 0.12 * Math.sin(p * Math.PI);

          if (activeAttack.weaponAnim === 'shield') {
            // TANK SHIELD BASH: Heavy braced lunge driving the shield straight forward!
            if (p < 0.26) {
              const u = smoothstep01(0, 0.26, p);
              shX = -0.42 * u;
              shZ = -activeAttack.side * 0.22 * u;
              elX = -1.32 * u;
              wrX = -0.22 * u;
              wrZ = -activeAttack.side * 0.18 * u;
              torsoTwist = activeAttack.side * 0.44 * u;
              chestLean = -0.08 * u;
            } else if (p < 0.58) {
              const u = smoothstep01(0.26, 0.46, p);
              shX = THREE.MathUtils.lerp(-0.42, -1.62, u);
              shZ = activeAttack.side * THREE.MathUtils.lerp(-0.22, 0.32, u);
              elX = THREE.MathUtils.lerp(-1.32, -0.25, u);
              wrX = THREE.MathUtils.lerp(-0.22, 0.26, u);
              wrZ = activeAttack.side * THREE.MathUtils.lerp(-0.18, 0.22, u);
              torsoTwist = activeAttack.side * THREE.MathUtils.lerp(0.44, -0.52, u);
              chestLean = THREE.MathUtils.lerp(-0.08, 0.26, u);
            } else {
              const u = smoothstep01(0.58, 1.0, p);
              shX = THREE.MathUtils.lerp(-1.62, 0, u);
              shZ = activeAttack.side * THREE.MathUtils.lerp(0.32, 0.14, u);
              elX = THREE.MathUtils.lerp(-0.25, -0.24, u);
              wrX = THREE.MathUtils.lerp(0.26, -0.1, u);
              wrZ = activeAttack.side * THREE.MathUtils.lerp(0.22, 0.08, u);
              torsoTwist = activeAttack.side * THREE.MathUtils.lerp(-0.52, 0, u);
              chestLean = THREE.MathUtils.lerp(0.26, 0, u);
            }
          } else if (activeAttack.weaponAnim === 'greatsword') {
            // KNIGHT GREATSWORD: Hit 1 = Heavy Overhead Vertical Cleave | Hit 2 = Massive Rising Broad-Slash!
            if (activeAttack.combo === 0) {
              if (p < 0.3) {
                const u = smoothstep01(0, 0.3, p);
                shX = THREE.MathUtils.lerp(0, -2.65, u);
                shY = activeAttack.side * 0.25 * u;
                shZ = activeAttack.side * 0.28 * u;
                elX = THREE.MathUtils.lerp(-0.24, -0.55, u);
                wrX = THREE.MathUtils.lerp(-0.1, -0.62, u);
                torsoTwist = -activeAttack.side * 0.32 * u;
                chestLean = -0.22 * u;
              } else if (p < 0.62) {
                const u = smoothstep01(0.3, 0.5, p);
                shX = THREE.MathUtils.lerp(-2.65, -0.18, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(0.25, -0.35, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(0.28, -0.2, u);
                elX = THREE.MathUtils.lerp(-0.55, -0.1, u);
                wrX = THREE.MathUtils.lerp(-0.62, 0.72, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(-0.32, 0.42, u);
                chestLean = THREE.MathUtils.lerp(-0.22, 0.3, u);
              } else {
                const u = smoothstep01(0.62, 1.0, p);
                shX = THREE.MathUtils.lerp(-0.18, 0, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(-0.35, 0, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(-0.2, 0.14, u);
                elX = THREE.MathUtils.lerp(-0.1, -0.24, u);
                wrX = THREE.MathUtils.lerp(0.72, -0.1, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(0.42, 0, u);
                chestLean = THREE.MathUtils.lerp(0.3, 0, u);
              }
            } else {
              // Massive sweeping horizontal-rising broad slash
              if (p < 0.28) {
                const u = smoothstep01(0, 0.28, p);
                shX = THREE.MathUtils.lerp(0, -0.68, u);
                shY = activeAttack.side * -0.95 * u;
                shZ = activeAttack.side * -0.45 * u;
                elX = THREE.MathUtils.lerp(-0.24, -0.92, u);
                wrX = -0.35 * u;
                wrZ = -activeAttack.side * 0.42 * u;
                torsoTwist = activeAttack.side * 0.65 * u;
                chestLean = 0.14 * u;
              } else if (p < 0.62) {
                const u = smoothstep01(0.28, 0.5, p);
                shX = THREE.MathUtils.lerp(-0.68, -1.78, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(-0.95, 1.05, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(-0.45, 0.85, u);
                elX = THREE.MathUtils.lerp(-0.92, -0.12, u);
                wrX = THREE.MathUtils.lerp(-0.35, 0.48, u);
                wrZ = activeAttack.side * THREE.MathUtils.lerp(-0.42, 0.42, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(0.65, -0.72, u);
                chestLean = THREE.MathUtils.lerp(0.14, -0.12, u);
              } else {
                const u = smoothstep01(0.62, 1.0, p);
                shX = THREE.MathUtils.lerp(-1.78, 0, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(1.05, 0, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(0.85, 0.14, u);
                elX = THREE.MathUtils.lerp(-0.12, -0.24, u);
                wrX = THREE.MathUtils.lerp(0.48, -0.1, u);
                wrZ = activeAttack.side * THREE.MathUtils.lerp(0.42, 0.08, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(-0.72, 0, u);
                chestLean = THREE.MathUtils.lerp(-0.12, 0, u);
              }
            }
          } else if (activeAttack.weaponAnim === 'staff') {
            // MAGE CENTER-GRIP STAFF: Hit 1 = High Arcane Channel & Forward Crystal Thrust | Hit 2 = Sweeping Staff Arc!
            if (activeAttack.combo === 0) {
              if (p < 0.28) {
                const u = smoothstep01(0, 0.28, p);
                shX = THREE.MathUtils.lerp(-0.14, -1.95, u);
                shY = activeAttack.side * 0.22 * u;
                shZ = activeAttack.side * 0.34 * u;
                elX = THREE.MathUtils.lerp(-0.48, -0.95, u);
                wrX = THREE.MathUtils.lerp(0.24, -0.45, u);
                wrZ = activeAttack.side * 0.22 * u;
                torsoTwist = -activeAttack.side * 0.34 * u;
                chestLean = -0.14 * u;
              } else if (p < 0.62) {
                const u = smoothstep01(0.28, 0.48, p);
                shX = THREE.MathUtils.lerp(-1.95, -1.32, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(0.22, -0.18, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(0.34, 0.08, u);
                elX = THREE.MathUtils.lerp(-0.95, -0.12, u);
                wrX = THREE.MathUtils.lerp(-0.45, 0.85, u);
                wrZ = activeAttack.side * THREE.MathUtils.lerp(0.22, -0.12, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(-0.34, 0.38, u);
                chestLean = THREE.MathUtils.lerp(-0.14, 0.2, u);
              } else {
                const u = smoothstep01(0.62, 1.0, p);
                shX = THREE.MathUtils.lerp(-1.32, -0.14, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(-0.18, 0, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(0.08, 0.22, u);
                elX = THREE.MathUtils.lerp(-0.12, -0.48, u);
                wrX = THREE.MathUtils.lerp(0.85, 0.24, u);
                wrZ = activeAttack.side * THREE.MathUtils.lerp(-0.12, 0, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(0.38, 0, u);
                chestLean = THREE.MathUtils.lerp(0.2, 0, u);
              }
            } else {
              // Center-grip horizontal arcane staff sweep!
              if (p < 0.26) {
                const u = smoothstep01(0, 0.26, p);
                shX = THREE.MathUtils.lerp(-0.14, -1.18, u);
                shY = activeAttack.side * 0.85 * u;
                shZ = activeAttack.side * 0.62 * u;
                elX = THREE.MathUtils.lerp(-0.48, -0.58, u);
                wrX = THREE.MathUtils.lerp(0.24, 0.55, u);
                wrZ = activeAttack.side * 0.45 * u;
                torsoTwist = -activeAttack.side * 0.48 * u;
              } else if (p < 0.62) {
                const u = smoothstep01(0.26, 0.48, p);
                shX = THREE.MathUtils.lerp(-1.18, -1.05, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(0.85, -1.05, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(0.62, -0.25, u);
                elX = THREE.MathUtils.lerp(-0.58, -0.22, u);
                wrX = THREE.MathUtils.lerp(0.55, 0.72, u);
                wrZ = activeAttack.side * THREE.MathUtils.lerp(0.45, -0.52, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(-0.48, 0.56, u);
              } else {
                const u = smoothstep01(0.62, 1.0, p);
                shX = THREE.MathUtils.lerp(-1.05, -0.14, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(-1.05, 0, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(-0.25, 0.22, u);
                elX = THREE.MathUtils.lerp(-0.22, -0.48, u);
                wrX = THREE.MathUtils.lerp(0.72, 0.24, u);
                wrZ = activeAttack.side * THREE.MathUtils.lerp(-0.52, 0, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(0.56, 0, u);
              }
            }
          } else if (activeAttack.weaponAnim === 'dagger') {
            // ASSASSIN DAGGER: Hit 1 = Blazing Forward Pierce Stab | Hit 2 = Rapid Cross-Flick!
            if (activeAttack.combo === 0) {
              if (p < 0.22) {
                const u = smoothstep01(0, 0.22, p);
                shX = 0.28 * u;
                shY = activeAttack.side * 0.22 * u;
                shZ = activeAttack.side * 0.16 * u;
                elX = THREE.MathUtils.lerp(-0.24, -1.48, u);
                wrX = -0.2 * u;
                torsoTwist = -activeAttack.side * 0.42 * u;
                chestLean = 0.18 * u;
              } else if (p < 0.56) {
                const u = smoothstep01(0.22, 0.4, p);
                shX = THREE.MathUtils.lerp(0.28, -1.62, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(0.22, -0.24, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(0.16, -0.08, u);
                elX = THREE.MathUtils.lerp(-1.48, -0.05, u);
                wrX = THREE.MathUtils.lerp(-0.2, 0.35, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(-0.42, 0.58, u);
                chestLean = THREE.MathUtils.lerp(0.18, 0.26, u);
              } else {
                const u = smoothstep01(0.56, 1.0, p);
                shX = THREE.MathUtils.lerp(-1.62, 0, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(-0.24, 0, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(-0.08, 0.14, u);
                elX = THREE.MathUtils.lerp(-0.05, -0.24, u);
                wrX = THREE.MathUtils.lerp(0.35, -0.1, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(0.58, 0, u);
                chestLean = THREE.MathUtils.lerp(0.26, 0, u);
              }
            } else {
              // Fast reverse cross-flick
              if (p < 0.22) {
                const u = smoothstep01(0, 0.22, p);
                shX = -0.92 * u;
                shY = -activeAttack.side * 0.72 * u;
                elX = THREE.MathUtils.lerp(-0.24, -1.15, u);
                torsoTwist = activeAttack.side * 0.45 * u;
              } else if (p < 0.58) {
                const u = smoothstep01(0.22, 0.42, p);
                shX = THREE.MathUtils.lerp(-0.92, -1.34, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(-0.72, 0.92, u);
                shZ = activeAttack.side * 0.52 * u;
                elX = THREE.MathUtils.lerp(-1.15, -0.14, u);
                wrZ = activeAttack.side * 0.48 * u;
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(0.45, -0.52, u);
              } else {
                const u = smoothstep01(0.58, 1.0, p);
                shX = THREE.MathUtils.lerp(-1.34, 0, u);
                shY = activeAttack.side * THREE.MathUtils.lerp(0.92, 0, u);
                shZ = activeAttack.side * THREE.MathUtils.lerp(0.52, 0.14, u);
                elX = THREE.MathUtils.lerp(-0.14, -0.24, u);
                wrZ = activeAttack.side * THREE.MathUtils.lerp(0.48, 0.08, u);
                torsoTwist = activeAttack.side * THREE.MathUtils.lerp(-0.52, 0, u);
              }
            }
          } else if (activeAttack.weaponAnim === 'unarmed') {
            // UNARMED: Crisp Straight Martial Jab / Cross Punch!
            if (p < 0.24) {
              const u = smoothstep01(0, 0.24, p);
              shX = -0.35 * u;
              elX = THREE.MathUtils.lerp(-0.24, -1.55, u);
              torsoTwist = -activeAttack.side * 0.35 * u;
            } else if (p < 0.56) {
              const u = smoothstep01(0.24, 0.42, p);
              shX = THREE.MathUtils.lerp(-0.35, -1.56, u);
              shY = -activeAttack.side * 0.18 * u;
              elX = THREE.MathUtils.lerp(-1.55, -0.06, u);
              torsoTwist = activeAttack.side * THREE.MathUtils.lerp(-0.35, 0.52, u);
            } else {
              const u = smoothstep01(0.56, 1.0, p);
              shX = THREE.MathUtils.lerp(-1.56, 0, u);
              shY = -activeAttack.side * THREE.MathUtils.lerp(0.18, 0, u);
              elX = THREE.MathUtils.lerp(-0.06, -0.24, u);
              torsoTwist = activeAttack.side * THREE.MathUtils.lerp(0.52, 0, u);
            }
          } else {
            // CLASSIC ONE-HANDED SWORD: Crisp Diagonal Cut -> Backhand Riposte Sweep
            const reverse = activeAttack.combo === 1 && !equippedArma2;
            const s = activeAttack.side * (reverse ? -1 : 1);

            if (p < 0.24) {
              const u = smoothstep01(0, 0.24, p);
              shX = THREE.MathUtils.lerp(0, -1.85, u);
              shY = s * 0.65 * u;
              shZ = activeAttack.side * (0.55 + (reverse ? -0.35 : 0.2)) * u;
              elX = THREE.MathUtils.lerp(-0.25, -0.82, u);
              wrX = THREE.MathUtils.lerp(-0.1, -0.52, u);
              wrZ = s * 0.28 * u;
              torsoTwist = -s * 0.42 * u;
            } else if (p < 0.58) {
              const u = smoothstep01(0.24, 0.46, p);
              shX = THREE.MathUtils.lerp(-1.85, -0.42, u);
              shY = s * THREE.MathUtils.lerp(0.65, -0.95, u);
              shZ = activeAttack.side * THREE.MathUtils.lerp(0.65, -0.32, u);
              elX = THREE.MathUtils.lerp(-0.82, -0.18, u);
              wrX = THREE.MathUtils.lerp(-0.52, 0.58, u);
              wrZ = s * THREE.MathUtils.lerp(0.28, -0.36, u);
              torsoTwist = s * THREE.MathUtils.lerp(-0.42, 0.56, u);
            } else {
              const u = smoothstep01(0.58, 1.0, p);
              shX = THREE.MathUtils.lerp(-0.42, 0, u);
              shY = s * THREE.MathUtils.lerp(-0.95, 0, u);
              shZ = activeAttack.side * THREE.MathUtils.lerp(-0.32, 0.14, u);
              elX = THREE.MathUtils.lerp(-0.18, -0.24, u);
              wrX = THREE.MathUtils.lerp(0.58, -0.1, u);
              wrZ = s * THREE.MathUtils.lerp(-0.36, 0.08, u);
              torsoTwist = s * THREE.MathUtils.lerp(0.56, 0, u);
            }
          }

          strikeShoulder.rotation.x = shX;
          strikeShoulder.rotation.y = shY;
          strikeShoulder.rotation.z = shZ;
          strikeElbow.rotation.x = elX;
          strikeWrist.rotation.x = wrX;
          strikeWrist.rotation.z = wrZ;

          const offBlend = Math.sin(p * Math.PI);
          if (activeAttack.weaponAnim === 'staff') {
            // Mage channels arcane energy gracefully with off-hand raised slightly forward
            offShoulder.rotation.x = THREE.MathUtils.lerp(offShoulder.rotation.x, -0.78, offBlend);
            offShoulder.rotation.z = THREE.MathUtils.lerp(offShoulder.rotation.z, -activeAttack.side * 0.32, offBlend);
            offElbow.rotation.x = THREE.MathUtils.lerp(offElbow.rotation.x, -0.58, offBlend);
            offWrist.rotation.x = THREE.MathUtils.lerp(offWrist.rotation.x, 0.28, offBlend);
          } else {
            offShoulder.rotation.x = THREE.MathUtils.lerp(offShoulder.rotation.x, 0.26, offBlend);
            offElbow.rotation.x = THREE.MathUtils.lerp(offElbow.rotation.x, -0.68, offBlend);
            offWrist.rotation.x = THREE.MathUtils.lerp(offWrist.rotation.x, -0.24, offBlend);
          }

          spineBone.rotation.y = torsoTwist;
          chestBone.rotation.x = chestLean;
          neckBone.rotation.y = -torsoTwist * 0.72;

          if (p >= 0.2 && p <= 0.66) {
            const vfxT = (p - 0.2) / 0.46;
            const strikeItem = activeAttack.side === 1 ? equippedArma1 : equippedArma2;
            const strikeGlow = getWeaponGlowProfile(getItemSocketedGems(strikeItem));
            weaponArcMesh.visible = true;
            weaponArcMesh.position.set(
              0,
              activeAttack.weaponAnim === 'staff' ? 1.32 : 1.18,
              activeAttack.weaponAnim === 'staff' || activeAttack.weaponAnim === 'dagger' ? 0.56 : 0.34,
            );
            const tiltZ =
              activeAttack.weaponAnim === 'greatsword' && activeAttack.combo === 0
                ? Math.PI / 2
                : activeAttack.weaponAnim === 'staff'
                  ? 0.02
                  : activeAttack.weaponAnim === 'shield'
                    ? 0.08
                    : activeAttack.side * (activeAttack.combo === 0 ? -0.42 : 0.42);
            const sweepY =
              activeAttack.weaponAnim === 'greatsword' && activeAttack.combo === 0
                ? 0
                : activeAttack.side * (0.9 - vfxT * 1.9);
            const pitchX =
              activeAttack.weaponAnim === 'greatsword' && activeAttack.combo === 0
                ? -0.8 + vfxT * 1.85
                : activeAttack.weaponAnim === 'staff'
                  ? 0.05
                  : 0.18;
            weaponArcMesh.rotation.set(pitchX, sweepY, tiltZ);
            const gemScaleBoost = strikeGlow.hasGlow ? strikeGlow.normalized * 0.45 : 0;
            const kindScale =
              activeAttack.weaponAnim === 'greatsword'
                ? 1.28
                : activeAttack.weaponAnim === 'staff'
                  ? 1.18
                  : activeAttack.weaponAnim === 'dagger'
                    ? 0.82
                    : activeAttack.hasWeapon
                      ? 0.98
                      : 0.72;
            weaponArcMesh.scale.setScalar(kindScale + gemScaleBoost + vfxT * 0.32);
            weaponArcMat.color.setHex(
              strikeGlow.hasGlow
                ? strikeGlow.blendedOuterHex
                : activeAttack.weaponAnim === 'staff'
                  ? 0xd946ef
                  : activeAttack.isShieldBash
                    ? 0xfbbf24
                    : activeAttack.weaponAnim === 'dagger'
                      ? 0xa78bfa
                      : activeAttack.hasWeapon
                        ? 0x7df7ff
                        : 0xfde68a,
            );
            weaponArcMat.opacity =
              Math.sin(vfxT * Math.PI) *
              (strikeGlow.hasGlow ? 0.98 : activeAttack.hasWeapon ? 0.92 : 0.65);
          }
        }

        if (p >= 1) {
          activeAttack = null;
        }
      } else if (activeSkillAnim) {
        // ===================================================================
        // DISTINCT 3D SKILL ANIMATIONS & VFX (4 UNIQUE SIGNATURES!)
        // ===================================================================
        activeSkillAnim.timer += dt;
        const sp = Math.min(1, activeSkillAnim.timer / activeSkillAnim.duration);
        const kind = activeSkillAnim.cast.kind;
        const triggerAt = kind === 'eclipse_ultimate' ? 0.42 : 0.3;

        if (!activeSkillAnim.hitFired && sp >= triggerAt) {
          activeSkillAnim.hitFired = true;
          pendingSkillHit = activeSkillAnim.cast;
        }

        if (kind === 'buff_crit') {
          // Skill 1: Heroic Golden Precision Rally — weapon/arms raised + ascending golden aura
          const lift = Math.sin(sp * Math.PI);
          chestBone.rotation.x = -0.18 * lift;
          leftShoulderBone.rotation.x = -2.35 * lift;
          rightShoulderBone.rotation.x = -2.35 * lift;
          leftShoulderBone.rotation.z = -0.45 * lift;
          rightShoulderBone.rotation.z = 0.45 * lift;
          leftElbowBone.rotation.x = -0.35 * lift;
          rightElbowBone.rotation.x = -0.35 * lift;

          skillBuffRing.visible = true;
          skillBuffRing.position.y = 0.25 + sp * 1.95;
          skillBuffRing.scale.setScalar(0.85 + sp * 1.45);
          skillBuffRing.rotation.z = elapsed * 5.0;
          skillBuffMat.opacity = Math.sin(sp * Math.PI) * 0.95;
        } else if (kind === 'slow') {
          // Skill 2: Cryo Frost Wave — sweeping lunge releasing expanding ice ring
          const wave = Math.sin(sp * Math.PI);
          spineBone.rotation.y = THREE.MathUtils.lerp(-0.65, 0.72, sp);
          chestBone.rotation.x = 0.24 * wave;
          rightShoulderBone.rotation.x = -1.55 * wave;
          leftShoulderBone.rotation.x = -1.25 * wave;
          rightShoulderBone.rotation.z = 0.55 * wave;

          skillSlowWave.visible = true;
          skillSlowWave.position.set(0, 0.22, 0.35 + sp * 4.2);
          skillSlowWave.scale.setScalar(0.65 + sp * 3.1);
          skillSlowMat.opacity = (1 - sp) * 0.92;
        } else if (kind === 'burn_triple') {
          // Skill 3: Blazing Triple Flame Barrage — acrobatic spinning leap + 3 fire fan cones!
          const jumpArc = Math.sin(sp * Math.PI);
          rootBone.position.y = 0.88 + jumpArc * 0.52;
          rig.rotation.y = sp * Math.PI * 2;
          leftShoulderBone.rotation.x = -1.45;
          rightShoulderBone.rotation.x = -1.45;
          leftShoulderBone.rotation.z = -0.58;
          rightShoulderBone.rotation.z = 0.58;

          skillBurnGroup.visible = true;
          skillBurnGroup.position.set(0, 1.15, 0.3 + sp * 4.6);
          skillBurnGroup.scale.set(0.8 + sp * 1.4, 0.8 + sp * 0.7, 0.9 + sp * 2.2);
          skillBurnMat.opacity = (1 - sp * 0.85) * 0.95;
        } else if (kind === 'eclipse_ultimate') {
          // Skill 4 (Reencarnación 3 Ultimate): Juicio del Eclipse — Seraphic Levitation + 4 Pillars + Shockwave!
          const ascend = Math.sin(sp * Math.PI);
          rootBone.position.y = 0.88 + ascend * 0.95;
          chestBone.rotation.x = -0.22 * ascend;
          leftShoulderBone.rotation.x = -0.45 * ascend;
          rightShoulderBone.rotation.x = -0.45 * ascend;
          leftShoulderBone.rotation.z = -1.48 * ascend;
          rightShoulderBone.rotation.z = 1.48 * ascend;
          leftElbowBone.rotation.x = -0.15;
          rightElbowBone.rotation.x = -0.15;

          skillEclipseGroup.visible = true;
          skillEclipseRing.scale.setScalar(0.75 + sp * 5.6);
          skillEclipseRing.rotation.z = -elapsed * 4.5;
          skillEclipseRingMat.opacity = Math.sin(sp * Math.PI) * 0.96;

          const pillarAlpha = sp > 0.25 ? Math.sin(((sp - 0.25) / 0.75) * Math.PI) : 0;
          skillEclipsePillarMat.opacity = Math.max(0, pillarAlpha * 0.9);
          skillEclipseGroup.rotation.y = elapsed * 2.4;
        }

        if (sp >= 1) {
          activeSkillAnim = null;
          rig.rotation.y = 0;
        }
      } else if (shieldGuardTimer > 0 && getShieldHandSide() !== 0) {
        // Active Raised-Shield Defensive Guard Pose + Glowing Kinetic Barrier Ward
        const shieldSide = getShieldHandSide();
        const impactRecoil = shieldImpactTimer > 0 ? Math.sin((shieldImpactTimer / 0.28) * Math.PI) : 0;
        const guardBlend = Math.min(1, shieldGuardTimer / 0.22);
        chestBone.rotation.x = 0.08 - impactRecoil * 0.18;
        spineBone.rotation.y = shieldSide * -0.32 * guardBlend;
        neckBone.rotation.y = shieldSide * 0.28 * guardBlend;

        if (shieldSide === -1) {
          // Shield in Left Hand (arma2): brace across chest facing forward
          leftShoulderBone.rotation.x = -1.22 + impactRecoil * 0.22;
          leftShoulderBone.rotation.y = 0.56;
          leftShoulderBone.rotation.z = 0.24;
          leftElbowBone.rotation.x = -1.12;
        } else {
          // Shield in Right Hand (arma1): brace across chest facing forward
          rightShoulderBone.rotation.x = -1.22 + impactRecoil * 0.22;
          rightShoulderBone.rotation.y = -0.56;
          rightShoulderBone.rotation.z = -0.24;
          rightElbowBone.rotation.x = -1.12;
        }

        shieldWardMesh.visible = true;
        shieldWardMesh.position.set(shieldSide * 0.14, 1.12, 0.62 - impactRecoil * 0.12);
        shieldWardMesh.rotation.z = elapsed * 1.4;
        const wardScale = 1 + impactRecoil * 0.34 + Math.sin(elapsed * 8) * 0.04;
        shieldWardMesh.scale.setScalar(wardScale);
        shieldWardMat.color.setHex(impactRecoil > 0.1 ? 0xfef08a : 0x38bdf8);
        shieldWardMat.opacity = (0.42 + impactRecoil * 0.48) * guardBlend;
      } else if (equippedBow && bowReadyTimer > 0) {
        // Smooth archer combat-ready stance between consecutive rapid shots (arrow stays nocked on string!)
        const readyBlend = Math.min(1, bowReadyTimer / 0.45);
        spineBone.rotation.y = THREE.MathUtils.lerp(spineBone.rotation.y, 0.36, readyBlend);
        neckBone.rotation.y = THREE.MathUtils.lerp(neckBone.rotation.y, -0.32, readyBlend);

        leftShoulderBone.rotation.x = THREE.MathUtils.lerp(leftShoulderBone.rotation.x, -1.44, readyBlend);
        leftShoulderBone.rotation.y = THREE.MathUtils.lerp(leftShoulderBone.rotation.y, -0.34, readyBlend);
        leftShoulderBone.rotation.z = THREE.MathUtils.lerp(leftShoulderBone.rotation.z, -0.06, readyBlend);
        leftElbowBone.rotation.x = THREE.MathUtils.lerp(leftElbowBone.rotation.x, -0.1, readyBlend);

        rightShoulderBone.rotation.x = THREE.MathUtils.lerp(rightShoulderBone.rotation.x, -0.68, readyBlend);
        rightShoulderBone.rotation.y = THREE.MathUtils.lerp(rightShoulderBone.rotation.y, -0.3, readyBlend);
        rightShoulderBone.rotation.z = THREE.MathUtils.lerp(rightShoulderBone.rotation.z, 0.26, readyBlend);
        rightElbowBone.rotation.x = THREE.MathUtils.lerp(rightElbowBone.rotation.x, -0.88, readyBlend);
        bowDrawAmount = 0.08 * readyBlend;
        showHandArrow = false;
        showNockedArrow = true;
      } else if (equippedRifle && rifleReadyTimer > 0 && rifleInHand) {
        // Smooth combat-ready rifle stance between consecutive shots before holstering back to waist
        const readyBlend = Math.min(1, rifleReadyTimer / 0.35);
        if (nextRifleShotMode === 1) {
          // Just fired 2-handed Shot 1 -> stays in smooth ready stance for Shot 2
          spineBone.rotation.y = THREE.MathUtils.lerp(spineBone.rotation.y, -0.18, readyBlend);
          neckBone.rotation.y = THREE.MathUtils.lerp(neckBone.rotation.y, 0.16, readyBlend);
          rightShoulderBone.rotation.x = THREE.MathUtils.lerp(rightShoulderBone.rotation.x, -1.04, readyBlend);
          rightShoulderBone.rotation.y = THREE.MathUtils.lerp(rightShoulderBone.rotation.y, 0.18, readyBlend);
          rightElbowBone.rotation.x = THREE.MathUtils.lerp(rightElbowBone.rotation.x, -0.46, readyBlend);
          leftShoulderBone.rotation.x = THREE.MathUtils.lerp(leftShoulderBone.rotation.x, -1.08, readyBlend);
          leftShoulderBone.rotation.y = THREE.MathUtils.lerp(leftShoulderBone.rotation.y, 0.36, readyBlend);
          leftElbowBone.rotation.x = THREE.MathUtils.lerp(leftElbowBone.rotation.x, -0.32, readyBlend);
        } else {
          // Just fired 1-handed Shot 2 -> poised one-handed aim before holstering at waist
          spineBone.rotation.y = THREE.MathUtils.lerp(spineBone.rotation.y, 0.2, readyBlend);
          neckBone.rotation.y = THREE.MathUtils.lerp(neckBone.rotation.y, -0.18, readyBlend);
          rightShoulderBone.rotation.x = THREE.MathUtils.lerp(rightShoulderBone.rotation.x, -1.36, readyBlend);
          rightShoulderBone.rotation.y = THREE.MathUtils.lerp(rightShoulderBone.rotation.y, -0.18, readyBlend);
          rightElbowBone.rotation.x = THREE.MathUtils.lerp(rightElbowBone.rotation.x, -0.16, readyBlend);
          leftShoulderBone.rotation.x = THREE.MathUtils.lerp(leftShoulderBone.rotation.x, 0.22, readyBlend);
          leftShoulderBone.rotation.z = THREE.MathUtils.lerp(leftShoulderBone.rotation.z, -0.22, readyBlend);
          leftElbowBone.rotation.x = THREE.MathUtils.lerp(leftElbowBone.rotation.x, -0.4, readyBlend);
        }
      } else if (sheatheAnim) {
        // Explicit Reach-Back / Hip-Holster Sheathing Animation after leaving combat danger!
        sheatheAnim.timer += dt;
        const sp = Math.min(1, sheatheAnim.timer / sheatheAnim.duration);
        const reach = sp < 0.52 ? smoothstep01(0, 0.52, sp) : 1 - smoothstep01(0.52, 1, sp);

        if (!sheatheAnim.transferred && sp >= 0.52) {
          sheatheAnim.transferred = true;
          if (sheatheAnim.isRifle && rifleGroup && rifleInHand) {
            rifleHolsterMount.add(rifleGroup);
            rifleGroup.position.set(0, 0, 0);
            rifleGroup.rotation.set(0, 0, 0);
            rifleInHand = false;
          } else if (!sheatheAnim.isRifle && backWeaponsInHand) {
            attachBackWeaponsToBack();
          }
        }

        if (sheatheAnim.isRifle) {
          // Smooth hip-holster motion to right waist
          rightShoulderBone.rotation.x = THREE.MathUtils.lerp(rightShoulderBone.rotation.x, 0.24, reach);
          rightShoulderBone.rotation.z = THREE.MathUtils.lerp(rightShoulderBone.rotation.z, 0.34, reach);
          rightElbowBone.rotation.x = THREE.MathUtils.lerp(rightElbowBone.rotation.x, -0.62, reach);
          spineBone.rotation.y = THREE.MathUtils.lerp(spineBone.rotation.y, 0.14, reach);
        } else {
          // Smooth heroic reach-over-shoulder motion to mount weapons/bow/shield onto her back!
          if (sheatheAnim.useRight) {
            rightShoulderBone.rotation.x = THREE.MathUtils.lerp(rightShoulderBone.rotation.x, -2.32, reach);
            rightShoulderBone.rotation.y = THREE.MathUtils.lerp(rightShoulderBone.rotation.y, -0.35, reach);
            rightShoulderBone.rotation.z = THREE.MathUtils.lerp(rightShoulderBone.rotation.z, 0.42, reach);
            rightElbowBone.rotation.x = THREE.MathUtils.lerp(rightElbowBone.rotation.x, -1.28, reach);
            rightWristBone.rotation.x = THREE.MathUtils.lerp(rightWristBone.rotation.x, 0.28, reach);
          }
          if (sheatheAnim.useLeft) {
            leftShoulderBone.rotation.x = THREE.MathUtils.lerp(leftShoulderBone.rotation.x, -2.32, reach);
            leftShoulderBone.rotation.y = THREE.MathUtils.lerp(leftShoulderBone.rotation.y, 0.35, reach);
            leftShoulderBone.rotation.z = THREE.MathUtils.lerp(leftShoulderBone.rotation.z, -0.42, reach);
            leftElbowBone.rotation.x = THREE.MathUtils.lerp(leftElbowBone.rotation.x, -1.28, reach);
            leftWristBone.rotation.x = THREE.MathUtils.lerp(leftWristBone.rotation.x, 0.28, reach);
          }
          chestBone.rotation.x = THREE.MathUtils.lerp(chestBone.rotation.x, 0.09, reach);
          if (sheatheAnim.useRight && !sheatheAnim.useLeft) {
            spineBone.rotation.y = THREE.MathUtils.lerp(spineBone.rotation.y, -0.18, reach);
          } else if (sheatheAnim.useLeft && !sheatheAnim.useRight) {
            spineBone.rotation.y = THREE.MathUtils.lerp(spineBone.rotation.y, 0.18, reach);
          }
        }
        showHandArrow = Boolean(equippedBow && backWeaponsInHand && !sheatheAnim.transferred);

        if (sp >= 1) {
          sheatheAnim = null;
        }
      } else {
        // Regal Upright Staff Carry Pose vs Heroic Combat-Ready Sword/Dagger Carry Pose (ONLY while drawn in hand!)
        const isBlade1 =
          backWeaponsInHand &&
          (equippedArma1?.visualStyle === 'steel_sword' ||
            equippedArma1?.visualStyle === 'knight_greatsword' ||
            equippedArma1?.visualStyle === 'tank_greatsword' ||
            equippedArma1?.visualStyle === 'shadow_dagger');
        if (equippedArma1?.visualStyle === 'mage_staff') {
          rightShoulderBone.rotation.x = THREE.MathUtils.damp(
            rightShoulderBone.rotation.x,
            -0.14 + Math.sin(elapsed * 2.1) * 0.02,
            12,
            dt,
          );
          rightShoulderBone.rotation.z = THREE.MathUtils.damp(rightShoulderBone.rotation.z, 0.24, 12, dt);
          rightElbowBone.rotation.x = THREE.MathUtils.damp(rightElbowBone.rotation.x, -0.48, 12, dt);
          rightWristBone.rotation.x = THREE.MathUtils.damp(rightWristBone.rotation.x, 0.24, 12, dt);
        } else if (isBlade1) {
          rightShoulderBone.rotation.x = THREE.MathUtils.damp(
            rightShoulderBone.rotation.x,
            0.06 + Math.sin(elapsed * 2.2) * 0.025,
            12,
            dt,
          );
          rightShoulderBone.rotation.z = THREE.MathUtils.damp(rightShoulderBone.rotation.z, 0.36, 12, dt);
          rightElbowBone.rotation.x = THREE.MathUtils.damp(rightElbowBone.rotation.x, -0.36, 12, dt);
          rightWristBone.rotation.x = THREE.MathUtils.damp(rightWristBone.rotation.x, 0.1, 12, dt);
          rightWristBone.rotation.z = THREE.MathUtils.damp(rightWristBone.rotation.z, -0.14, 12, dt);
        }

        const isBlade2 =
          backWeaponsInHand &&
          (equippedArma2?.visualStyle === 'steel_sword' ||
            equippedArma2?.visualStyle === 'knight_greatsword' ||
            equippedArma2?.visualStyle === 'tank_greatsword' ||
            equippedArma2?.visualStyle === 'shadow_dagger');
        if (equippedArma2?.visualStyle === 'mage_staff') {
          leftShoulderBone.rotation.x = THREE.MathUtils.damp(
            leftShoulderBone.rotation.x,
            -0.14 + Math.sin(elapsed * 2.1) * 0.02,
            12,
            dt,
          );
          leftShoulderBone.rotation.z = THREE.MathUtils.damp(leftShoulderBone.rotation.z, -0.24, 12, dt);
          leftElbowBone.rotation.x = THREE.MathUtils.damp(leftElbowBone.rotation.x, -0.48, 12, dt);
          leftWristBone.rotation.x = THREE.MathUtils.damp(leftWristBone.rotation.x, 0.24, 12, dt);
        } else if (isBlade2) {
          leftShoulderBone.rotation.x = THREE.MathUtils.damp(
            leftShoulderBone.rotation.x,
            0.06 + Math.sin(elapsed * 2.2) * 0.025,
            12,
            dt,
          );
          leftShoulderBone.rotation.z = THREE.MathUtils.damp(leftShoulderBone.rotation.z, -0.36, 12, dt);
          leftElbowBone.rotation.x = THREE.MathUtils.damp(leftElbowBone.rotation.x, -0.36, 12, dt);
          leftWristBone.rotation.x = THREE.MathUtils.damp(leftWristBone.rotation.x, 0.1, 12, dt);
          leftWristBone.rotation.z = THREE.MathUtils.damp(leftWristBone.rotation.z, 0.14, 12, dt);
        }
      }

      if (activeBowRig) {
        activeBowRig.setDrawState(bowDrawAmount, showNockedArrow);
      }
      if (handArrowGroup) {
        handArrowGroup.visible = showHandArrow;
      }

      // Update flying 3D arrow projectiles & multi-layer glowing + Lv. 45 lightning impact bursts
      const boltTick = Math.floor(elapsed * 24);
      for (let i = 0; i < arrowPool.length; i++) {
        const proj = arrowPool[i];
        if (proj.active) {
          const step = 38 * safeDt;
          if (step >= proj.distRemaining) {
            proj.active = false;
            proj.group.visible = false;
            proj.impactTimer = 0.36;
            proj.impactGroup.position.set(proj.tx, proj.ty, proj.tz);
            proj.impactRing.lookAt(proj.x, proj.y, proj.z);
            proj.impactRing.scale.setScalar(0.5);
            proj.impactCore.scale.setScalar(0.8);
            proj.impactGroup.visible = true;
          } else {
            proj.x += proj.vx * safeDt;
            proj.y += proj.vy * safeDt;
            proj.z += proj.vz * safeDt;
            proj.distRemaining -= step;
            proj.group.position.set(proj.x, proj.y, proj.z);

            // Crackle Lv. 45 lightning wake along the flying arrow
            if (proj.hasLightning) {
              const bAttr = proj.boltGeo.attributes.position as THREE.BufferAttribute;
              let px = 0;
              let py = 0;
              let pz = 0.42;
              for (let s = 0; s < PROJ_BOLT_SEGS; s++) {
                const t = (s + 1) / PROJ_BOLT_SEGS;
                const nz = 0.42 - t * 1.35;
                const amp = Math.sin(t * Math.PI) * 0.11;
                const nx = (lightningHash(boltTick * 17 + i * 11 + s * 3.7) - 0.5) * 2 * amp;
                const ny = (lightningHash(boltTick * 23 + i * 13 + s * 5.1) - 0.5) * 2 * amp;
                bAttr.setXYZ(s * 2, px, py, pz);
                bAttr.setXYZ(s * 2 + 1, nx, ny, nz);
                px = nx;
                py = ny;
                pz = nz;
              }
              bAttr.needsUpdate = true;
            }
          }
        } else if (proj.impactTimer > 0) {
          proj.impactTimer = Math.max(0, proj.impactTimer - safeDt);
          const u = 1 - proj.impactTimer / 0.36;
          const fade = Math.pow(1 - u, 1.35);
          const gp = proj.glowPower;

          // Expanding shockwave ring (super dramatic at Lv. 45 MAX!)
          proj.impactRing.scale.setScalar(0.55 + u * (1.75 + gp * 1.15));
          proj.impactMat.opacity = Math.min(1, fade * (0.76 + gp * 0.16));

          // Blazing center flash sphere & starburst sprite
          const coreScale = (0.68 + gp * 0.55) * (1 + u * 1.55);
          proj.impactCore.scale.setScalar(coreScale);
          proj.impactCoreMat.opacity = Math.min(1, Math.max(0, (1 - u * 1.55) * (0.75 + gp * 0.18)));

          const flareScale = (0.65 + gp * 0.78) * (0.85 + u * 1.3);
          proj.impactFlare.scale.set(flareScale, flareScale, 1);
          proj.impactFlareMat.opacity = Math.min(1, fade * (0.82 + gp * 0.14));

          // Lv. 45 Radial electric lightning bolts exploding from the enemy hit point!
          if (proj.hasLightning) {
            const ibAttr = proj.impactBoltGeo.attributes.position as THREE.BufferAttribute;
            const reach = 0.35 + u * 1.15;
            let vIdx = 0;
            for (let b = 0; b < IMPACT_BOLT_COUNT; b++) {
              const a = (b / IMPACT_BOLT_COUNT) * Math.PI * 2 + i * 0.8 + boltTick * 0.35;
              const elev = ((b % 2) * 2 - 1) * 0.45;
              const dx = Math.cos(a) * reach;
              const dy = elev * reach;
              const dz = Math.sin(a) * reach;
              let px = 0;
              let py = 0;
              let pz = 0;
              for (let s = 0; s < IMPACT_BOLT_SEGS; s++) {
                const t = (s + 1) / IMPACT_BOLT_SEGS;
                const env = Math.sin(t * Math.PI) * 0.16;
                const nx = dx * t + (lightningHash(boltTick * 19 + b * 7 + s * 3.1) - 0.5) * 2 * env;
                const ny = dy * t + (lightningHash(boltTick * 29 + b * 11 + s * 4.3) - 0.5) * 2 * env;
                const nz = dz * t + (lightningHash(boltTick * 31 + b * 13 + s * 5.7) - 0.5) * 2 * env;
                ibAttr.setXYZ(vIdx++, px, py, pz);
                ibAttr.setXYZ(vIdx++, nx, ny, nz);
                px = nx;
                py = ny;
                pz = nz;
              }
            }
            ibAttr.needsUpdate = true;
            proj.impactBoltMat.opacity = Math.min(1, fade * 1.15);
          }

          // Radial exploding glowing gem sparks around the enemy hit point
          const sAttr = proj.impactSparkGeo.attributes.position as THREE.BufferAttribute;
          const burstRadius = u * (0.75 + gp * 0.68);
          for (let s = 0; s < IMPACT_SPARK_COUNT; s++) {
            sAttr.setXYZ(
              s,
              proj.impactSparkDirs[s * 3] * burstRadius,
              proj.impactSparkDirs[s * 3 + 1] * burstRadius - u * u * 0.22,
              proj.impactSparkDirs[s * 3 + 2] * burstRadius,
            );
          }
          sAttr.needsUpdate = true;
          proj.impactSparkMat.opacity = Math.min(1, fade * (0.76 + gp * 0.18));

          if (proj.impactTimer <= 0) {
            proj.impactGroup.visible = false;
          }
        }
      }

      // Update Runic Rifle Muzzle Flash burst
      if (muzzleFlashTimer > 0) {
        muzzleFlashTimer = Math.max(0, muzzleFlashTimer - safeDt);
        const u = 1 - muzzleFlashTimer / 0.12;
        const fade = Math.pow(1 - u, 1.4);
        const fScale = (0.34 + muzzleFlashPower * 0.28) * (0.7 + u * 0.9);
        muzzleFlashFlare.scale.set(fScale, fScale, 1);
        muzzleFlashFlareMat.opacity = Math.min(1, fade * 0.98);
        muzzleFlashRing.scale.setScalar(0.45 + u * (1.35 + muzzleFlashPower * 0.7));
        muzzleFlashRingMat.opacity = Math.min(0.95, fade * 0.85);
        if (muzzleFlashTimer <= 0) {
          muzzleFlashGroup.visible = false;
        }
      }

      // Update flying 3D Runic Bullets & glowing gem + Lv. 45 lightning impact bursts
      for (let i = 0; i < bulletPool.length; i++) {
        const proj = bulletPool[i];
        if (proj.active) {
          const step = 54 * safeDt;
          if (step >= proj.distRemaining) {
            proj.active = false;
            proj.group.visible = false;
            proj.impactTimer = 0.36;
            proj.impactGroup.position.set(proj.tx, proj.ty, proj.tz);
            proj.impactRing.lookAt(proj.x, proj.y, proj.z);
            proj.impactRing.scale.setScalar(0.5);
            proj.impactCore.scale.setScalar(0.85);
            proj.impactGroup.visible = true;
          } else {
            proj.x += proj.vx * safeDt;
            proj.y += proj.vy * safeDt;
            proj.z += proj.vz * safeDt;
            proj.distRemaining -= step;
            proj.group.position.set(proj.x, proj.y, proj.z);

            if (proj.hasLightning) {
              const bAttr = proj.boltGeo.attributes.position as THREE.BufferAttribute;
              let px = 0;
              let py = 0;
              let pz = 0.16;
              for (let s = 0; s < PROJ_BOLT_SEGS; s++) {
                const t = (s + 1) / PROJ_BOLT_SEGS;
                const nz = 0.16 - t * 1.45;
                const amp = Math.sin(t * Math.PI) * 0.13;
                const nx = (lightningHash(boltTick * 19 + i * 13 + s * 4.1) - 0.5) * 2 * amp;
                const ny = (lightningHash(boltTick * 29 + i * 17 + s * 5.3) - 0.5) * 2 * amp;
                bAttr.setXYZ(s * 2, px, py, pz);
                bAttr.setXYZ(s * 2 + 1, nx, ny, nz);
                px = nx;
                py = ny;
                pz = nz;
              }
              bAttr.needsUpdate = true;
            }
          }
        } else if (proj.impactTimer > 0) {
          proj.impactTimer = Math.max(0, proj.impactTimer - safeDt);
          const u = 1 - proj.impactTimer / 0.36;
          const fade = Math.pow(1 - u, 1.35);
          const gp = proj.glowPower;

          proj.impactRing.scale.setScalar(0.55 + u * (1.85 + gp * 1.2));
          proj.impactMat.opacity = Math.min(1, fade * (0.8 + gp * 0.16));

          const coreScale = (0.72 + gp * 0.58) * (1 + u * 1.55);
          proj.impactCore.scale.setScalar(coreScale);
          proj.impactCoreMat.opacity = Math.min(1, Math.max(0, (1 - u * 1.55) * (0.78 + gp * 0.18)));

          const flareScale = (0.7 + gp * 0.8) * (0.85 + u * 1.35);
          proj.impactFlare.scale.set(flareScale, flareScale, 1);
          proj.impactFlareMat.opacity = Math.min(1, fade * (0.85 + gp * 0.14));

          if (proj.hasLightning) {
            const ibAttr = proj.impactBoltGeo.attributes.position as THREE.BufferAttribute;
            const reach = 0.38 + u * 1.2;
            let vIdx = 0;
            for (let b = 0; b < IMPACT_BOLT_COUNT; b++) {
              const a = (b / IMPACT_BOLT_COUNT) * Math.PI * 2 + i * 0.9 + boltTick * 0.38;
              const elev = ((b % 2) * 2 - 1) * 0.45;
              const dx = Math.cos(a) * reach;
              const dy = elev * reach;
              const dz = Math.sin(a) * reach;
              let px = 0;
              let py = 0;
              let pz = 0;
              for (let s = 0; s < IMPACT_BOLT_SEGS; s++) {
                const t = (s + 1) / IMPACT_BOLT_SEGS;
                const env = Math.sin(t * Math.PI) * 0.17;
                const nx = dx * t + (lightningHash(boltTick * 21 + b * 7 + s * 3.3) - 0.5) * 2 * env;
                const ny = dy * t + (lightningHash(boltTick * 31 + b * 11 + s * 4.7) - 0.5) * 2 * env;
                const nz = dz * t + (lightningHash(boltTick * 37 + b * 13 + s * 5.9) - 0.5) * 2 * env;
                ibAttr.setXYZ(vIdx++, px, py, pz);
                ibAttr.setXYZ(vIdx++, nx, ny, nz);
                px = nx;
                py = ny;
                pz = nz;
              }
            }
            ibAttr.needsUpdate = true;
            proj.impactBoltMat.opacity = Math.min(1, fade * 1.15);
          }

          const sAttr = proj.impactSparkGeo.attributes.position as THREE.BufferAttribute;
          const burstRadius = u * (0.78 + gp * 0.7);
          for (let s = 0; s < IMPACT_SPARK_COUNT; s++) {
            sAttr.setXYZ(
              s,
              proj.impactSparkDirs[s * 3] * burstRadius,
              proj.impactSparkDirs[s * 3 + 1] * burstRadius - u * u * 0.22,
              proj.impactSparkDirs[s * 3 + 2] * burstRadius,
            );
          }
          sAttr.needsUpdate = true;
          proj.impactSparkMat.opacity = Math.min(1, fade * (0.78 + gp * 0.18));

          if (proj.impactTimer <= 0) {
            proj.impactGroup.visible = false;
          }
        }
      }

      // Subtle gentle breathing glow on equipped Collar & Wrist Manillas (gem-colored sheen)
      if (neckHasSubtleGlow) {
        const pulse = 0.88 + Math.sin(elapsed * 2.5) * 0.12;
        neckAuraRingMat.opacity = neckBaseRingOpacity * pulse;
        pendantHaloMat.opacity = neckBaseSpriteOpacity * pulse;
        const s = neckBaseSpriteScale * (0.94 + Math.sin(elapsed * 2.9 + 0.5) * 0.06);
        pendantGlowSprite.scale.set(s, s, 1);
      }
      if (manillaLeft.hasGlow) {
        const pulseL = 0.88 + Math.sin(elapsed * 2.7 + 1.1) * 0.12;
        manillaLeft.auraRingMat.opacity = manillaLeft.baseRingOpacity * pulseL;
        manillaLeft.glowSpriteMat.opacity = manillaLeft.baseSpriteOpacity * pulseL;
        const sL = manillaLeft.baseSpriteScale * (0.94 + Math.sin(elapsed * 3.1 + 0.4) * 0.06);
        manillaLeft.glowSprite.scale.set(sL, sL, 1);
      }
      if (manillaRight.hasGlow) {
        const pulseR = 0.88 + Math.sin(elapsed * 2.7 + 2.4) * 0.12;
        manillaRight.auraRingMat.opacity = manillaRight.baseRingOpacity * pulseR;
        manillaRight.glowSpriteMat.opacity = manillaRight.baseSpriteOpacity * pulseR;
        const sR = manillaRight.baseSpriteScale * (0.94 + Math.sin(elapsed * 3.1 + 1.9) * 0.06);
        manillaRight.glowSprite.scale.set(sR, sR, 1);
      }

      // Persistent subtle golden orbit aura while Skill 1 (+20% Crit Buff) is active
      if (!activeSkillAnim) {
        skillSlowWave.visible = false;
        skillBurnGroup.visible = false;
        skillEclipseGroup.visible = false;
        if (params.critBuffActive) {
          skillBuffRing.visible = true;
          skillBuffRing.position.y = 0.28 + Math.sin(elapsed * 3.4) * 0.14;
          skillBuffRing.scale.setScalar(1.05 + Math.sin(elapsed * 4.5) * 0.08);
          skillBuffRing.rotation.z = elapsed * 2.8;
          skillBuffMat.opacity = 0.65;
        } else {
          skillBuffRing.visible = false;
        }
      }

      // Gentle cool ice-white LED tactical shimmer on Futuristic Aegis Vanguardia armor
      iceLedMat.emissiveIntensity = 1.48 + Math.sin(elapsed * 2.4) * 0.16;

      // Animate Lv. 4..45 glowing weapon plasma auras, embers & Lv. 45 electric lightning arcs
      for (let i = 0; i < activeWeaponGlows.length; i++) {
        activeWeaponGlows[i].update(elapsed);
      }
    },
    dispose() {
      weaponDisposables.forEach((d) => d.dispose());
      disposables.forEach((d) => d.dispose());
    },
  };
}
