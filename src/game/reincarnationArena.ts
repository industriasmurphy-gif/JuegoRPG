import * as THREE from 'three';
import {
  applyDefMitigation,
  getMonsterStatsForLevel,
  MAX_LEVEL,
  MonsterRank,
} from '../data/leveling';
import { REINCARNATION_TRIALS, ReincarnationWaveSpec } from '../data/reincarnationQuests';
import { ReincarnationHudState, ReincarnationTier, TargetNpcHudState } from '../types/game';
import { createPentagramTexture, createPortalVortexTexture, createStoneTexture } from './textures';

export interface ReincarnationHitOptions {
  aoe?: boolean;
  slowDurationSec?: number;
  slowFactor?: number;
  burnDurationSec?: number;
  burnDamagePerTick?: number;
}

export interface ReincarnationKillInfo {
  level: number;
  rank: MonsterRank;
}

export interface ReincarnationHitOutcome {
  hitCount: number;
  totalDamage: number;
  targetHud: TargetNpcHudState | null;
  killedCount: number;
  killedRewards: ReincarnationKillInfo[];
  waveCleared: boolean;
  trialCompleted: boolean;
}

export interface ReincarnationUpdateOutcome {
  playerDamageTaken: number;
  burnTicksDamage: number;
  burnKilledCount: number;
  burnKilledRewards: ReincarnationKillInfo[];
  hud: ReincarnationHudState;
  focusedEnemyHud: TargetNpcHudState | null;
  nearReturnPortal: boolean;
  trialCompletedNow: boolean;
}

interface ArenaEnemy {
  id: string;
  name: string;
  level: number;
  rank: MonsterRank;
  isBoss: boolean;
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  slowRing: THREE.Mesh;
  burnFlame: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  alive: boolean;
  attackCooldown: number;
  hitFlash: number;
  slowTimer: number;
  slowFactor: number;
  burnTimer: number;
  burnDamagePerTick: number;
  burnTickAcc: number;
  bossNovaCooldown: number;
  bossNovaWindup: number;
  novaRing: THREE.Mesh | null;
}

export interface ReincarnationNearestEnemy {
  id: string;
  x: number;
  z: number;
  dist: number;
  isBoss: boolean;
  radius: number;
}

export interface ReincarnationArenaController {
  group: THREE.Group;
  arenaRadius: number;
  returnPortalPosition: THREE.Vector3;
  configureForTier: (tier: ReincarnationTier) => void;
  getNearestAliveEnemy: (playerX: number, playerZ: number) => ReincarnationNearestEnemy | null;
  applyPlayerHit: (
    playerX: number,
    playerZ: number,
    range: number,
    damage: number,
    isCrit: boolean,
    opts?: ReincarnationHitOptions,
  ) => ReincarnationHitOutcome;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    playerAlive: boolean,
    showRangedLock?: boolean,
  ) => ReincarnationUpdateOutcome;
  getCurrentTier: () => ReincarnationTier;
  isCompleted: () => boolean;
  dispose: () => void;
}

export function createReincarnationArena(maxAnisotropy: number): ReincarnationArenaController {
  const group = new THREE.Group();
  group.visible = false;
  const disposables: Array<{ dispose: () => void }> = [];

  const arenaRadius = 15.2;
  const returnPortalPosition = new THREE.Vector3(0, 0.1, 11.4);

  // Arena Floor & Celestial/Abyssal Rune Circle
  const stoneTex = createStoneTexture(maxAnisotropy, '#28263a');
  const pentagramTex = createPentagramTexture(maxAnisotropy, 'magenta');
  const vortexTex = createPortalVortexTexture('return');
  disposables.push(stoneTex, pentagramTex, vortexTex);

  const floorGeo = new THREE.CylinderGeometry(arenaRadius + 1.2, arenaRadius + 1.6, 0.35, 36);
  const floorMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.72,
    metalness: 0.22,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.175;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  const runeGeo = new THREE.PlaneGeometry(18.5, 18.5);
  runeGeo.rotateX(-Math.PI / 2);
  const runeMat = new THREE.MeshBasicMaterial({
    map: pentagramTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const runeMesh = new THREE.Mesh(runeGeo, runeMat);
  runeMesh.position.y = 0.03;
  group.add(runeMesh);

  // Outer glowing perimeter ring + 8 floating monolith pillars
  const ringGeo = new THREE.TorusGeometry(arenaRadius, 0.12, 10, 48);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    toneMapped: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = 0.08;
  group.add(ringMesh);

  const pillarGeo = new THREE.CylinderGeometry(0.42, 0.58, 5.2, 6);
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x1c1830,
    roughness: 0.55,
    metalness: 0.45,
  });
  const crystalGeo = new THREE.OctahedronGeometry(0.45, 0);
  const crystalMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    toneMapped: false,
  });

  const crystals: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = Math.cos(a) * (arenaRadius + 0.6);
    const pz = Math.sin(a) * (arenaRadius + 0.6);
    const p = new THREE.Mesh(pillarGeo, pillarMat);
    p.position.set(px, 2.6, pz);
    p.castShadow = true;
    group.add(p);

    const c = new THREE.Mesh(crystalGeo, crystalMat);
    c.position.set(px, 5.75, pz);
    group.add(c);
    crystals.push(c);
  }

  // Return Portal at South edge (z = 11.4)
  const portalGroup = new THREE.Group();
  portalGroup.position.copy(returnPortalPosition);
  const portalRimGeo = new THREE.TorusGeometry(1.35, 0.1, 10, 28);
  const portalRimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
  const portalRim = new THREE.Mesh(portalRimGeo, portalRimMat);
  portalRim.position.y = 1.5;
  portalGroup.add(portalRim);

  const portalDiscGeo = new THREE.CircleGeometry(1.26, 24);
  const portalDiscMat = new THREE.MeshBasicMaterial({
    map: vortexTex,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const portalDisc = new THREE.Mesh(portalDiscGeo, portalDiscMat);
  portalDisc.position.y = 1.5;
  portalGroup.add(portalDisc);
  group.add(portalGroup);

  // Shared enemy geometries
  const enemyBodyGeo = new THREE.CylinderGeometry(0.36, 0.46, 1.38, 10);
  const enemyHeadGeo = new THREE.SphereGeometry(0.28, 10, 10);
  const enemyWeaponGeo = new THREE.BoxGeometry(0.12, 1.15, 0.16);
  const slowRingGeo = new THREE.TorusGeometry(0.68, 0.055, 8, 20);
  slowRingGeo.rotateX(Math.PI / 2);

  // Ranged auto-lock reticle beneath nearest alive enemy (for Archer / Gunner)
  const autoLockGroup = new THREE.Group();
  autoLockGroup.visible = false;
  const autoLockOuterGeo = new THREE.RingGeometry(0.86, 1.04, 28);
  autoLockOuterGeo.rotateX(-Math.PI / 2);
  const autoLockOuterMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const autoLockOuter = new THREE.Mesh(autoLockOuterGeo, autoLockOuterMat);
  autoLockGroup.add(autoLockOuter);

  const autoLockInnerGeo = new THREE.RingGeometry(0.55, 0.66, 4);
  autoLockInnerGeo.rotateX(-Math.PI / 2);
  const autoLockInnerMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const autoLockInner = new THREE.Mesh(autoLockInnerGeo, autoLockInnerMat);
  autoLockInner.position.y = 0.015;
  autoLockGroup.add(autoLockInner);
  group.add(autoLockGroup);
  disposables.push(autoLockOuterGeo, autoLockOuterMat, autoLockInnerGeo, autoLockInnerMat);
  const slowRingMat = new THREE.MeshBasicMaterial({
    color: 0x67e8f9,
    transparent: true,
    opacity: 0.9,
    toneMapped: false,
  });
  const burnFlameGeo = new THREE.ConeGeometry(0.34, 0.78, 6);
  const burnFlameMat = new THREE.MeshBasicMaterial({
    color: 0xff6b1a,
    transparent: true,
    opacity: 0.88,
    toneMapped: false,
  });
  const novaGeo = new THREE.RingGeometry(0.6, 3.9, 32);
  novaGeo.rotateX(-Math.PI / 2);
  const novaMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });

  disposables.push(
    floorGeo,
    floorMat,
    runeGeo,
    runeMat,
    ringGeo,
    ringMat,
    pillarGeo,
    pillarMat,
    crystalGeo,
    crystalMat,
    portalRimGeo,
    portalRimMat,
    portalDiscGeo,
    portalDiscMat,
    enemyBodyGeo,
    enemyHeadGeo,
    enemyWeaponGeo,
    slowRingGeo,
    slowRingMat,
    burnFlameGeo,
    burnFlameMat,
    novaGeo,
    novaMat,
  );

  const enemiesRoot = new THREE.Group();
  group.add(enemiesRoot);

  let currentTier: ReincarnationTier = 1;
  let currentWaveIndex = 0;
  let enemies: ArenaEnemy[] = [];
  let trialCompleted = false;
  let completionEmitted = false;
  let waveBannerTimer = 0;
  let lastFocusedEnemyId: string | null = null;

  const clearEnemies = () => {
    enemies.forEach((e) => {
      enemiesRoot.remove(e.group);
      e.bodyMat.dispose();
    });
    enemies = [];
  };

  const spawnWave = (waveSpec: ReincarnationWaveSpec, waveIdx: number) => {
    clearEnemies();
    waveBannerTimer = 2.6;

    const isBoss = Boolean(waveSpec.isBoss);
    const rank: MonsterRank = isBoss ? 'boss' : currentTier >= 2 ? 'elite' : 'normal';
    const enemyLevel = Math.max(1, Math.min(MAX_LEVEL, Math.floor(waveSpec.level)));
    const parityStats = getMonsterStatsForLevel(enemyLevel, rank);
    const enemyHp = parityStats.hp;
    const enemyAtk = parityStats.atk;
    const enemyDef = parityStats.def;

    for (let i = 0; i < waveSpec.count; i++) {
      const angle =
        waveSpec.count === 1
          ? 0
          : ((i / waveSpec.count) * Math.PI * 1.4 - Math.PI * 0.7);
      const dist = waveSpec.isBoss ? 5.6 : 6.8 + (i % 2) * 2.2;
      const sx = Math.sin(angle) * dist;
      const sz = -Math.cos(angle) * dist - 1.5;

      const eGroup = new THREE.Group();
      eGroup.position.set(sx, 0, sz);
      eGroup.scale.setScalar(waveSpec.scale);

      const bodyMat = new THREE.MeshStandardMaterial({
        color: waveSpec.tintHex,
        emissive: waveSpec.tintHex,
        emissiveIntensity: waveSpec.isBoss ? 0.55 : 0.3,
        roughness: 0.42,
        metalness: 0.45,
      });

      const body = new THREE.Mesh(enemyBodyGeo, bodyMat);
      body.position.y = 0.76;
      body.castShadow = true;
      eGroup.add(body);

      const head = new THREE.Mesh(enemyHeadGeo, bodyMat);
      head.position.y = 1.66;
      head.castShadow = true;
      eGroup.add(head);

      const weapon = new THREE.Mesh(enemyWeaponGeo, bodyMat);
      weapon.position.set(0.46, 1.05, 0.25);
      weapon.rotation.x = 0.45;
      eGroup.add(weapon);

      const slowRing = new THREE.Mesh(slowRingGeo, slowRingMat);
      slowRing.position.y = 0.14;
      slowRing.visible = false;
      eGroup.add(slowRing);

      const burnFlame = new THREE.Mesh(burnFlameGeo, burnFlameMat);
      burnFlame.position.y = 1.98;
      burnFlame.visible = false;
      eGroup.add(burnFlame);

      let novaRing: THREE.Mesh | null = null;
      if (waveSpec.isBoss) {
        novaRing = new THREE.Mesh(novaGeo, novaMat);
        novaRing.position.y = 0.08;
        novaRing.visible = false;
        eGroup.add(novaRing);
      }

      enemiesRoot.add(eGroup);
      enemies.push({
        id: `reinc_${currentTier}_w${waveIdx}_${i}`,
        name: `${waveSpec.enemyName} (Nv.${enemyLevel})`,
        level: enemyLevel,
        rank,
        isBoss,
        group: eGroup,
        bodyMat,
        slowRing,
        burnFlame,
        x: sx,
        z: sz,
        radius: 0.65 * waveSpec.scale,
        hp: enemyHp,
        maxHp: enemyHp,
        atk: enemyAtk,
        def: enemyDef,
        speed: waveSpec.speed,
        alive: true,
        attackCooldown: 1.0 + i * 0.25,
        hitFlash: 0,
        slowTimer: 0,
        slowFactor: 1,
        burnTimer: 0,
        burnDamagePerTick: 0,
        burnTickAcc: 0,
        bossNovaCooldown: 5.5,
        bossNovaWindup: 0,
        novaRing,
      });
    }
  };

  let hitCounter = 0;

  const toTargetHud = (
    e: ArenaEnemy,
    lastDamage = 0,
    lastAttackLabel = 'Ataque',
    isCrit = false,
  ): TargetNpcHudState => ({
    name: e.name,
    hp: Math.max(0, Math.round(e.hp)),
    maxHp: e.maxHp,
    inRange: e.alive,
    isRespawning: !e.alive,
    lastHitId: hitCounter,
    lastDamage,
    lastAttackLabel,
    isCrit,
    slowedSec: e.slowTimer > 0.05 ? Math.ceil(e.slowTimer) : undefined,
    burningSec: e.burnTimer > 0.05 ? Math.ceil(e.burnTimer) : undefined,
  });

  const advanceWaveIfNeeded = (): { waveCleared: boolean; completedNow: boolean } => {
    if (enemies.some((e) => e.alive)) {
      return { waveCleared: false, completedNow: false };
    }
    const trial = REINCARNATION_TRIALS[currentTier];
    if (currentWaveIndex + 1 < trial.waves.length) {
      currentWaveIndex += 1;
      spawnWave(trial.waves[currentWaveIndex], currentWaveIndex);
      return { waveCleared: true, completedNow: false };
    }
    const wasCompleted = trialCompleted;
    trialCompleted = true;
    return { waveCleared: true, completedNow: !wasCompleted };
  };

  return {
    group,
    arenaRadius,
    returnPortalPosition,
    configureForTier(tier) {
      currentTier = tier;
      currentWaveIndex = 0;
      trialCompleted = false;
      completionEmitted = false;
      lastFocusedEnemyId = null;

      const tierColors: Record<ReincarnationTier, number> = {
        1: 0x38bdf8,
        2: 0xa855f7,
        3: 0xf472b6,
      };
      ringMat.color.setHex(tierColors[tier]);
      crystalMat.color.setHex(tierColors[tier]);

      const trial = REINCARNATION_TRIALS[tier];
      spawnWave(trial.waves[0], 0);
    },
    getNearestAliveEnemy(playerX, playerZ) {
      let best: ReincarnationNearestEnemy | null = null;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive) continue;
        const dist = Math.max(0, Math.hypot(e.x - playerX, e.z - playerZ) - e.radius);
        if (!best || dist < best.dist) {
          best = {
            id: e.id,
            x: e.x,
            z: e.z,
            dist,
            isBoss: e.isBoss,
            radius: e.radius,
          };
        }
      }
      return best;
    },
    applyPlayerHit(playerX, playerZ, range, damage, _isCrit, opts) {
      const living = enemies.filter((e) => e.alive);
      if (living.length === 0) {
        return {
          hitCount: 0,
          totalDamage: 0,
          targetHud: null,
          killedCount: 0,
          killedRewards: [],
          waveCleared: false,
          trialCompleted,
        };
      }

      const sorted = living
        .map((e) => ({ e, d: Math.hypot(e.x - playerX, e.z - playerZ) - e.radius }))
        .filter((x) => x.d <= range)
        .sort((a, b) => a.d - b.d);

      if (sorted.length === 0) {
        return {
          hitCount: 0,
          totalDamage: 0,
          targetHud: null,
          killedCount: 0,
          killedRewards: [],
          waveCleared: false,
          trialCompleted,
        };
      }

      const targets = opts?.aoe ? sorted.map((s) => s.e) : [sorted[0].e];
      let totalDamage = 0;
      let killedCount = 0;
      const killedRewards: ReincarnationKillInfo[] = [];
      let primaryDealt = damage;

      targets.forEach((enemy, idx) => {
        const dealt = applyDefMitigation(damage, enemy.def);
        if (idx === 0) primaryDealt = dealt;
        enemy.hp = Math.max(0, enemy.hp - dealt);
        enemy.hitFlash = 0.22;
        totalDamage += dealt;
        lastFocusedEnemyId = enemy.id;

        if (opts?.slowDurationSec && opts.slowDurationSec > 0) {
          enemy.slowTimer = Math.max(enemy.slowTimer, opts.slowDurationSec);
          enemy.slowFactor = Math.min(enemy.slowFactor, opts.slowFactor ?? 0.45);
        }
        if (opts?.burnDurationSec && opts.burnDurationSec > 0 && opts.burnDamagePerTick) {
          enemy.burnTimer = opts.burnDurationSec;
          enemy.burnDamagePerTick = Math.max(enemy.burnDamagePerTick, opts.burnDamagePerTick);
          enemy.burnTickAcc = 0;
        }

        if (enemy.hp <= 0 && enemy.alive) {
          enemy.alive = false;
          enemy.group.visible = false;
          killedCount += 1;
          killedRewards.push({ level: enemy.level, rank: enemy.rank });
        }
      });

      const primary = targets[0];
      hitCounter += 1;
      const { waveCleared, completedNow } = advanceWaveIfNeeded();
      if (completedNow) {
        completionEmitted = true;
      }

      return {
        hitCount: targets.length,
        totalDamage,
        targetHud: toTargetHud(primary, primaryDealt, opts?.aoe ? 'Habilidad' : 'Ataque', _isCrit),
        killedCount,
        killedRewards,
        waveCleared,
        trialCompleted: completedNow,
      };
    },
    update(dt, elapsed, playerX, playerZ, playerAlive, showRangedLock = false) {
      runeMesh.rotation.y = elapsed * 0.22;
      portalDisc.rotation.z = -elapsed * 1.4;
      crystals.forEach((c, idx) => {
        c.rotation.y = elapsed * 1.2 + idx;
        c.position.y = 5.75 + Math.sin(elapsed * 2.2 + idx) * 0.22;
      });
      if (waveBannerTimer > 0) {
        waveBannerTimer = Math.max(0, waveBannerTimer - dt);
      }

      let playerDamageTaken = 0;
      let burnTicksDamage = 0;
      let burnKilledCount = 0;
      const burnKilledRewards: ReincarnationKillInfo[] = [];
      let trialCompletedNow = false;

      enemies.forEach((e) => {
        if (!e.alive) return;

        // Status timers: Slow
        if (e.slowTimer > 0) {
          e.slowTimer = Math.max(0, e.slowTimer - dt);
          e.slowRing.visible = true;
          e.slowRing.rotation.z = elapsed * 2.6;
          if (e.slowTimer <= 0) {
            e.slowFactor = 1;
            e.slowRing.visible = false;
          }
        } else {
          e.slowRing.visible = false;
        }

        // Status timers: 15-second Crit-Scaled Burn DoT (ticks every 1.0s)
        if (e.burnTimer > 0) {
          e.burnTimer = Math.max(0, e.burnTimer - dt);
          e.burnFlame.visible = true;
          e.burnFlame.rotation.y = elapsed * 6.5;
          const pulse = 0.85 + Math.sin(elapsed * 14) * 0.2;
          e.burnFlame.scale.set(pulse, 1.15 * pulse, pulse);
          e.burnTickAcc += dt;
          if (e.burnTickAcc >= 1.0) {
            e.burnTickAcc -= 1.0;
            const dmg = Math.max(1, Math.round(e.burnDamagePerTick));
            e.hp = Math.max(0, e.hp - dmg);
            e.hitFlash = 0.12;
            burnTicksDamage += dmg;
            if (e.hp <= 0) {
              e.alive = false;
              e.group.visible = false;
              burnKilledCount += 1;
              burnKilledRewards.push({ level: e.level, rank: e.rank });
              return;
            }
          }
          if (e.burnTimer <= 0) {
            e.burnFlame.visible = false;
          }
        } else {
          e.burnFlame.visible = false;
        }

        // Hit flash color
        if (e.hitFlash > 0) {
          e.hitFlash = Math.max(0, e.hitFlash - dt);
          e.bodyMat.emissiveIntensity = 1.4;
        } else {
          e.bodyMat.emissiveIntensity = e.isBoss ? 0.55 : 0.3;
        }

        // Chase player (slowed when under Skill 2!)
        const dx = playerX - e.x;
        const dz = playerZ - e.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const effectiveSpeed = e.speed * (e.slowTimer > 0 ? e.slowFactor : 1);
        const meleeStop = e.radius + 1.05;

        if (playerAlive && dist > meleeStop) {
          e.x += (dx / dist) * effectiveSpeed * dt;
          e.z += (dz / dist) * effectiveSpeed * dt;
          const r = Math.hypot(e.x, e.z);
          if (r > arenaRadius - 1.1) {
            e.x = (e.x / r) * (arenaRadius - 1.1);
            e.z = (e.z / r) * (arenaRadius - 1.1);
          }
        }

        e.group.position.set(e.x, Math.abs(Math.sin(elapsed * 4.2 + e.x)) * 0.08, e.z);
        e.group.rotation.y = Math.atan2(dx, dz);

        // Melee attack
        e.attackCooldown = Math.max(0, e.attackCooldown - dt);
        if (playerAlive && dist <= meleeStop + 0.55 && e.attackCooldown <= 0) {
          playerDamageTaken += e.atk;
          e.attackCooldown = e.isBoss ? 1.55 : 1.95;
        }

        // Boss telegraphed shockwave ring (Tier 2 & 3 bosses)
        if (e.isBoss && e.novaRing && playerAlive) {
          e.bossNovaCooldown -= dt;
          if (e.bossNovaCooldown <= 0 && e.bossNovaWindup <= 0) {
            e.bossNovaWindup = 1.45;
            e.novaRing.visible = true;
          }
          if (e.bossNovaWindup > 0) {
            e.bossNovaWindup -= dt;
            const prog = 1 - Math.max(0, e.bossNovaWindup / 1.45);
            e.novaRing.scale.setScalar(0.35 + prog * 0.78);
            if (e.bossNovaWindup <= 0) {
              e.novaRing.visible = false;
              e.bossNovaCooldown = 6.2;
              if (dist <= 4.35) {
                playerDamageTaken += Math.round(e.atk * 1.45);
              }
            }
          }
        }
      });

      if (burnTicksDamage > 0) {
        const res = advanceWaveIfNeeded();
        if (res.completedNow && !completionEmitted) {
          completionEmitted = true;
          trialCompletedNow = true;
        }
      }

      const trial = REINCARNATION_TRIALS[currentTier];
      const waveSpec = trial.waves[Math.min(currentWaveIndex, trial.waves.length - 1)];
      const remainingEnemies = enemies.filter((e) => e.alive).length;

      // Find nearest alive enemy for ranged auto-lock indicator & HUD focus
      let nearestAlive: ArenaEnemy | null = null;
      let nearestAliveDist = Infinity;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.alive) continue;
        const d = Math.hypot(e.x - playerX, e.z - playerZ) - e.radius;
        if (d < nearestAliveDist) {
          nearestAliveDist = d;
          nearestAlive = e;
        }
      }

      if (showRangedLock && nearestAlive && !trialCompleted) {
        autoLockGroup.visible = true;
        autoLockGroup.position.set(nearestAlive.x, 0.09, nearestAlive.z);
        const lockScale = (nearestAlive.isBoss ? 1.75 : 1.05) * (1 + Math.sin(elapsed * 7.5) * 0.08);
        autoLockGroup.scale.setScalar(lockScale);
        autoLockOuter.rotation.z = elapsed * 1.6;
        autoLockInner.rotation.z = -elapsed * 2.4;
      } else {
        autoLockGroup.visible = false;
      }

      const focused =
        (showRangedLock ? nearestAlive : null) ??
        enemies.find((e) => e.id === lastFocusedEnemyId && e.alive) ??
        nearestAlive ??
        null;

      const nearReturnPortal =
        Math.hypot(playerX - returnPortalPosition.x, playerZ - returnPortalPosition.z) < 2.6;

      return {
        playerDamageTaken,
        burnTicksDamage,
        burnKilledCount,
        burnKilledRewards,
        hud: {
          tier: currentTier,
          wave: currentWaveIndex + 1,
          totalWaves: trial.waves.length,
          waveTitle: trialCompleted
            ? `¡Reencarnación ${currentTier} Completada! Regresa por el portal.`
            : waveSpec.title,
          enemiesAlive: remainingEnemies,
          completed: trialCompleted,
        },
        focusedEnemyHud: focused ? toTargetHud(focused) : null,
        nearReturnPortal,
        trialCompletedNow,
      };
    },
    getCurrentTier() {
      return currentTier;
    },
    isCompleted() {
      return trialCompleted;
    },
    dispose() {
      clearEnemies();
      disposables.forEach((d) => d.dispose());
    },
  };
}
