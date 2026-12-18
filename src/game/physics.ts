import { PlayableClassId, ReincarnationTier } from '../types/game';

export interface CircleCollider {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  isWalkablePlatform: boolean;
}

export interface WorldPhysicsData {
  arenaRadius: number;
  circles: CircleCollider[];
  boxes: BoxCollider[];
  chestPosition?: { x: number; z: number };
  npcPosition: { x: number; z: number };
  merchantPosition: { x: number; z: number };
  classMasterPosition: { x: number; z: number };
  missionGiverPosition?: { x: number; z: number };
  techVendorPosition?: { x: number; z: number };
  reincarnationNpcPositions?: Array<{ tier: ReincarnationTier; x: number; z: number }>;
  classVendorPositions?: Array<{ classId: PlayableClassId; x: number; z: number }>;
  portalPosition: { x: number; y: number; z: number };
  bossPortalPosition?: { x: number; y: number; z: number };
  secretAltarPosition?: { x: number; y: number; z: number };
  photoPortalPosition?: { x: number; y: number; z: number };
}

export interface PlayerPhysicsState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingAngle: number;
  isGrounded: boolean;
  groundY: number;
  hoverOffset: number;
  moveSpeedNormalized: number;
  justLanded: boolean;
}

export interface PlayerInputState {
  moveX: number; // -1..1 screen/camera right
  moveZ: number; // -1..1 screen/camera forward/down
  jumpRequested: boolean;
  isLevitating: boolean;
  speedMultiplier?: number;
}

const PLAYER_RADIUS = 0.42;
const MAX_STEP_HEIGHT = 0.42;
const GRAVITY = -24;
const LEVITATE_GRAVITY = -15;
const JUMP_SPEED = 9.2;
const LEVITATE_JUMP_SPEED = 8.4;

export function getGroundHeightAt(
  x: number,
  z: number,
  world: WorldPhysicsData,
  currentY: number,
): number {
  let highest = 0;

  // Gentle natural undulating terrain outside expanded central sanctuary
  const dist = Math.hypot(x, z);
  if (dist > 23.5) {
    highest += Math.sin(x * 0.18) * Math.cos(z * 0.18) * 0.18;
  }

  for (const box of world.boxes) {
    if (!box.isWalkablePlatform) continue;
    if (
      x + PLAYER_RADIUS * 0.45 >= box.minX &&
      x - PLAYER_RADIUS * 0.45 <= box.maxX &&
      z + PLAYER_RADIUS * 0.45 >= box.minZ &&
      z - PLAYER_RADIUS * 0.45 <= box.maxZ
    ) {
      if (box.topY <= currentY + MAX_STEP_HEIGHT + 0.15 && box.topY > highest) {
        highest = box.topY;
      }
    }
  }

  return highest;
}

export function stepPlayerPhysics(
  state: PlayerPhysicsState,
  input: PlayerInputState,
  world: WorldPhysicsData,
  dt: number,
): void {
  const clampedDt = Math.min(dt, 0.05);
  state.justLanded = false;

  // Target horizontal velocity (bonus speed from VEL stats & levitation)
  const baseSpeed = input.isLevitating ? 7.2 : 5.8;
  const maxSpeed = baseSpeed * Math.max(0.75, input.speedMultiplier ?? 1);
  let inX = input.moveX;
  let inZ = input.moveZ;
  const inMag = Math.hypot(inX, inZ);
  if (inMag < 0.12) {
    inX = 0;
    inZ = 0;
  } else if (inMag > 1) {
    inX /= inMag;
    inZ /= inMag;
  }

  const targetVx = inX * maxSpeed;
  const targetVz = inZ * maxSpeed;

  const accel = state.isGrounded ? 15 : 9.5;
  const blend = 1 - Math.exp(-accel * clampedDt);
  state.vx += (targetVx - state.vx) * blend;
  state.vz += (targetVz - state.vz) * blend;

  const horizSpeed = Math.hypot(state.vx, state.vz);
  state.moveSpeedNormalized = Math.min(1, horizSpeed / maxSpeed);

  if (inMag > 0.18) {
    const desiredAngle = Math.atan2(inX, inZ);
    let diff = desiredAngle - state.facingAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const dampedStep = diff * (1 - Math.exp(-8.5 * clampedDt));
    const maxStep = 7.5 * clampedDt;
    state.facingAngle += Math.max(-maxStep, Math.min(maxStep, dampedStep));
  }

  // Horizontal integration
  let nextX = state.x + state.vx * clampedDt;
  let nextZ = state.z + state.vz * clampedDt;

  // Box collision resolution (walls + step-blocking ledges)
  for (let pass = 0; pass < 2; pass++) {
    for (const box of world.boxes) {
      // If walkable and player's feet are high enough to step onto it, don't block horizontally
      if (box.isWalkablePlatform && state.y + MAX_STEP_HEIGHT >= box.topY) {
        continue;
      }
      if (!box.isWalkablePlatform && state.y >= box.topY) {
        continue;
      }

      const closestX = Math.max(box.minX, Math.min(nextX, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(nextZ, box.maxZ));
      const dx = nextX - closestX;
      const dz = nextZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const push = PLAYER_RADIUS - dist;
          nextX += (dx / dist) * push;
          nextZ += (dz / dist) * push;
        } else {
          // Inside box fallback: push out along nearest edge
          const leftPen = Math.abs(nextX - box.minX);
          const rightPen = Math.abs(box.maxX - nextX);
          const topPen = Math.abs(nextZ - box.minZ);
          const bottomPen = Math.abs(box.maxZ - nextZ);
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) nextX = box.minX - PLAYER_RADIUS;
          else if (minPen === rightPen) nextX = box.maxX + PLAYER_RADIUS;
          else if (minPen === topPen) nextZ = box.minZ - PLAYER_RADIUS;
          else nextZ = box.maxZ + PLAYER_RADIUS;
        }
      }
    }

    // Circle colliders (pillars, boulders, chest, trees)
    for (const circle of world.circles) {
      if (state.y >= circle.height + 0.05) continue;
      const dx = nextX - circle.x;
      const dz = nextZ - circle.z;
      const minDist = PLAYER_RADIUS + circle.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = minDist - dist;
        nextX += (dx / dist) * push;
        nextZ += (dz / dist) * push;
      }
    }

    // Arena natural perimeter containment
    const r = Math.hypot(nextX, nextZ);
    if (r > world.arenaRadius) {
      const scale = world.arenaRadius / r;
      nextX *= scale;
      nextZ *= scale;
    }
  }

  state.x = nextX;
  state.z = nextZ;

  // Vertical physics (gravity, jump, smooth step-up, and levitation hover)
  const targetGroundY = getGroundHeightAt(state.x, state.z, world, state.y);
  state.groundY = targetGroundY;

  if (input.jumpRequested && state.isGrounded) {
    state.vy = input.isLevitating ? LEVITATE_JUMP_SPEED : JUMP_SPEED;
    state.isGrounded = false;
  }

  const g = input.isLevitating ? LEVITATE_GRAVITY : GRAVITY;
  state.vy += g * clampedDt;
  state.y += state.vy * clampedDt;

  if (state.y <= targetGroundY) {
    if (!state.isGrounded && state.vy < -3.5) {
      state.justLanded = true;
    }
    state.y = targetGroundY;
    state.vy = 0;
    state.isGrounded = true;
  } else if (state.y > targetGroundY + 0.06) {
    state.isGrounded = false;
  }

  // Smooth levitation hover offset (only active with Reencarnación 3)
  const targetHover = input.isLevitating ? 0.64 : 0;
  state.hoverOffset += (targetHover - state.hoverOffset) * (1 - Math.exp(-8 * clampedDt));
}
