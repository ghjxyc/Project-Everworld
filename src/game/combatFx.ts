/**
 * Phase 16-B: pooled combat VFX (particles, impact rings, slash arcs).
 * Everything is procedural geometry/material (no external textures) so the
 * repo's "原创程序化资产" rule holds. Budgets follow the active quality profile
 * from fxScaleForQuality(); the manager owns every GPU resource and frees them
 * in dispose()/reset(), and is fully deterministic via injectable random().
 */
import * as THREE from 'three';
import {
  FX_PALETTES,
  deathFxSpec,
  fxScaleForQuality,
  type AttackKind,
  type CombatFxTheme,
  type DeathFxSpec,
  type HitImpactSpec,
} from './combatPresentation';

export type CombatQualityName = 'high' | 'standard' | 'low';

export interface FxSpawnOptions {
  x: number;
  y: number;
  z: number;
  theme: CombatFxTheme;
  count: number;
  speed: number;
  life: number;
  size?: number;
  up?: number;
  gravity?: number;
  spread?: number;
  colorMix?: number;
}

interface ParticleSlot {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

interface RingSlot {
  alive: boolean;
  t: number;
  life: number;
  x: number;
  y: number;
  z: number;
  from: number;
  to: number;
  tiltX: number;
  tiltZ: number;
}

interface SlashSlot {
  alive: boolean;
  t: number;
  life: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  roll: number;
  scale: number;
}

interface PendingFx {
  delay: number;
  kind: 'burst' | 'ring';
  spawn: FxSpawnOptions | { x: number; y: number; z: number; theme: CombatFxTheme; from: number; to: number; life: number; tiltX: number; tiltZ: number };
}

const MAX_PARTICLES = 240;
const MAX_RINGS = 10;
const MAX_SLASHES = 6;
const MAX_PENDING = 16;

export interface CombatFxDebugState {
  quality: CombatQualityName;
  aliveParticles: number;
  aliveRings: number;
  aliveSlashes: number;
  pending: number;
  burstsSpawned: number;
  ringsSpawned: number;
  slashesSpawned: number;
  deathFxSpawned: number;
  droppedFx: number;
  liveFx: number;
}

export interface CombatFxManager {
  playHitImpact(hit: { x: number; y: number; z: number }, attack: AttackKind, critical: boolean, spec: HitImpactSpec, theme: CombatFxTheme): void;
  playEnemyDeathFx(pos: { x: number; y: number; z: number }, kind: string, rank: 'normal' | 'elite' | 'boss'): DeathFxSpec;
  playBossPhasePulse(pos: { x: number; y: number; z: number }, theme: CombatFxTheme): void;
  playPlayerHurtFx(pos: { x: number; y: number; z: number }): void;
  playDodgeFx(pos: { x: number; y: number; z: number }): void;
  update(dt: number): void;
  reset(): void;
  dispose(): void;
  getDebugState(): CombatFxDebugState;
}

export interface CombatFxOptions {
  getQuality: () => CombatQualityName;
  random?: () => number;
}

export function createCombatFx(scene: THREE.Scene, options: CombatFxOptions): CombatFxManager {
  const random = options.random ?? Math.random;

  const particleGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const colors = new Float32Array(MAX_PARTICLES * 3);
  for (let i = 0; i < MAX_PARTICLES; i += 1) positions[i * 3 + 1] = -9999;
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  particleGeo.setDrawRange(0, MAX_PARTICLES);
  const particleMat = new THREE.PointsMaterial({
    size: 0.16,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const points = new THREE.Points(particleGeo, particleMat);
  points.frustumCulled = false;
  points.renderOrder = 6;
  points.visible = false;
  scene.add(points);

  const ringGeo = new THREE.RingGeometry(0.78, 1.0, 36);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < MAX_RINGS; i += 1) {
    const mesh = new THREE.Mesh(ringGeo, ringMat.clone());
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    rings.push(mesh);
  }

  const slashGeo = new THREE.TorusGeometry(0.72, 0.038, 5, 20, Math.PI * 1.05);
  const slashMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const slashes: THREE.Mesh[] = [];
  for (let i = 0; i < MAX_SLASHES; i += 1) {
    const mesh = new THREE.Mesh(slashGeo, slashMat.clone());
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    slashes.push(mesh);
  }

  const particles: ParticleSlot[] = Array.from({ length: MAX_PARTICLES }, () => ({
    alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, gravity: 0, r: 1, g: 1, b: 1,
  }));
  const ringState: RingSlot[] = Array.from({ length: MAX_RINGS }, () => ({
    alive: false, t: 0, life: 1, x: 0, y: 0, z: 0, from: 1, to: 3, tiltX: -Math.PI / 2, tiltZ: 0,
  }));
  const slashState: SlashSlot[] = Array.from({ length: MAX_SLASHES }, () => ({
    alive: false, t: 0, life: 1, x: 0, y: 0, z: 0, yaw: 0, roll: 0, scale: 1,
  }));
  const pending: PendingFx[] = [];

  let aliveParticles = 0;
  let aliveRings = 0;
  let aliveSlashes = 0;
  let burstsSpawned = 0;
  let ringsSpawned = 0;
  let slashesSpawned = 0;
  let deathFxSpawned = 0;
  let droppedFx = 0;

  const tmpColor = new THREE.Color();

  function liveFxCount(): number {
    return (aliveParticles > 0 ? 1 : 0) + aliveRings + aliveSlashes + pending.length;
  }

  function spawnBurst(opts: FxSpawnOptions): void {
    const palette = FX_PALETTES[opts.theme];
    const count = Math.max(0, Math.floor(opts.count));
    if (count === 0) return;
    burstsSpawned += 1;
    let spawned = 0;
    for (let i = 0; i < MAX_PARTICLES && spawned < count; i += 1) {
      const slot = particles[i]!;
      if (slot.alive) continue;
      const angle = random() * Math.PI * 2;
      const spread = opts.spread ?? 1;
      const horizontal = (0.35 + random() * 0.9) * opts.speed * spread;
      const vertical = (opts.up ?? 1.2) * (0.45 + random() * 1.1);
      const mixColor = random() < (opts.colorMix ?? 0.3) ? palette.secondary : random() < 0.18 ? palette.accent : palette.primary;
      tmpColor.setHex(mixColor);
      slot.alive = true;
      slot.x = opts.x + Math.cos(angle) * 0.18 * spread * random();
      slot.y = opts.y + (random() - 0.3) * 0.35;
      slot.z = opts.z + Math.sin(angle) * 0.18 * spread * random();
      slot.vx = Math.cos(angle) * horizontal;
      slot.vy = vertical;
      slot.vz = Math.sin(angle) * horizontal;
      slot.life = 0;
      slot.maxLife = opts.life * (0.65 + random() * 0.6);
      slot.gravity = opts.gravity ?? 3.4;
      slot.r = tmpColor.r;
      slot.g = tmpColor.g;
      slot.b = tmpColor.b;
      spawned += 1;
    }
    if (spawned < count) droppedFx += count - spawned;
  }

  function spawnRing(opts: {
    x: number; y: number; z: number; theme: CombatFxTheme; from: number; to: number; life: number; tiltX?: number; tiltZ?: number;
  }): void {
    let index = -1;
    for (let i = 0; i < MAX_RINGS; i += 1) {
      if (!ringState[i]!.alive) { index = i; break; }
    }
    if (index < 0) { droppedFx += 1; return; }
    const s = ringState[index]!;
    const palette = FX_PALETTES[opts.theme];
    s.alive = true;
    s.t = 0;
    s.life = opts.life;
    s.x = opts.x;
    s.y = opts.y;
    s.z = opts.z;
    s.from = opts.from;
    s.to = opts.to;
    s.tiltX = opts.tiltX ?? -Math.PI / 2;
    s.tiltZ = opts.tiltZ ?? 0;
    ringsSpawned += 1;
    aliveRings += 1;
    const mesh = rings[index]!;
    mesh.position.set(opts.x, opts.y, opts.z);
    mesh.rotation.set(s.tiltX, 0, s.tiltZ);
    mesh.scale.setScalar(opts.from);
    (mesh.material as THREE.MeshBasicMaterial).color.setHex(palette.primary);
    (mesh.material as THREE.MeshBasicMaterial).opacity = 0.78;
    mesh.visible = true;
  }

  function spawnSlash(opts: { x: number; y: number; z: number; theme: CombatFxTheme; scale: number }): void {
    let index = -1;
    for (let i = 0; i < MAX_SLASHES; i += 1) {
      if (!slashState[i]!.alive) { index = i; break; }
    }
    if (index < 0) { droppedFx += 1; return; }
    const s = slashState[index]!;
    const palette = FX_PALETTES[opts.theme];
    s.alive = true;
    s.t = 0;
    s.life = 0.16;
    s.x = opts.x;
    s.y = opts.y;
    s.z = opts.z;
    s.yaw = random() * Math.PI * 2;
    s.roll = (random() - 0.5) * 1.4;
    s.scale = opts.scale;
    slashesSpawned += 1;
    aliveSlashes += 1;
    const mesh = slashes[index]!;
    mesh.position.set(opts.x, opts.y, opts.z);
    mesh.rotation.set(0.35, s.yaw, s.roll);
    mesh.scale.setScalar(opts.scale);
    (mesh.material as THREE.MeshBasicMaterial).color.setHex(palette.accent);
    (mesh.material as THREE.MeshBasicMaterial).opacity = 0.9;
    mesh.visible = true;
  }

  function schedule(item: PendingFx): void {
    if (pending.length >= MAX_PENDING) { droppedFx += 1; return; }
    pending.push(item);
  }

  const manager: CombatFxManager = {
    playHitImpact(hit, attack, critical, spec, theme) {
      const heavy = attack === 'heavy';
      spawnBurst({
        x: hit.x,
        y: hit.y,
        z: hit.z,
        theme,
        count: spec.particles,
        speed: heavy ? 5.6 : 4.1,
        life: heavy ? 0.5 : 0.38,
        up: heavy ? 2.6 : 1.8,
        gravity: heavy ? 5.2 : 4.2,
        colorMix: critical ? 0.55 : 0.3,
      });
      if (fxScaleForQuality(options.getQuality()).rings) {
        spawnRing({
          x: hit.x,
          y: Math.max(hit.y - 0.15, hit.y),
          z: hit.z,
          theme,
          from: 0.25,
          to: spec.ringRadius,
          life: spec.ringSeconds,
          tiltX: heavy ? 0 : -Math.PI / 2,
          tiltZ: random() * 0.6,
        });
      }
      if (spec.slash) spawnSlash({ x: hit.x, y: hit.y, z: hit.z, theme, scale: spec.slashScale });
    },
    playEnemyDeathFx(pos, kind, rank) {
      const quality = options.getQuality();
      const spec = deathFxSpec(kind, rank, quality);
      deathFxSpawned += 1;
      const theme = themeForDeath(kind, rank);
      // Primary burst at the corpse.
      spawnBurst({
        x: pos.x,
        y: pos.y + 0.6,
        z: pos.z,
        theme,
        count: spec.particleCount,
        speed: spec.style.includes('boss') ? 4.4 : spec.style.includes('elite') ? 5.0 : 3.6,
        life: spec.glowSeconds * 0.9,
        up: spec.rise,
        gravity: spec.style.includes('mist') || spec.style.includes('tide') ? 0.25 : spec.style.includes('veil') || spec.style.includes('motes') ? -0.4 : 2.6,
        spread: rank === 'boss' ? 2.4 : rank === 'elite' ? 1.5 : 1,
        colorMix: 0.45,
      });
      // Secondary wisps rise a beat later (gives layered silhouette without extra particles up-front).
      schedule({
        delay: 0.16,
        kind: 'burst',
        spawn: {
          x: pos.x,
          y: pos.y + 1.0,
          z: pos.z,
          theme,
          count: Math.max(1, Math.round(spec.particleCount * 0.45)),
          speed: 1.6,
          life: spec.glowSeconds * 1.15,
          up: spec.rise * 0.75,
          gravity: -0.55,
          spread: rank === 'boss' ? 2.0 : 1.0,
          colorMix: 0.7,
        },
      });
      const ringColorTheme = theme;
      for (let i = 0; i < spec.ringCount; i += 1) {
        schedule({
          delay: 0.05 + i * 0.14,
          kind: 'ring',
          spawn: {
            x: pos.x,
            y: pos.y + 0.12,
            z: pos.z,
            theme: ringColorTheme,
            from: 0.4,
            to: spec.ringRadius * (1 - i * 0.18),
            life: 0.5 + i * 0.12 + (rank === 'boss' ? 0.25 : 0),
            tiltX: -Math.PI / 2,
            tiltZ: i * 0.5,
          },
        });
      }
      return spec;
    },
    playBossPhasePulse(pos, theme) {
      const quality = options.getQuality();
      const count = quality === 'low' ? 16 : quality === 'standard' ? 34 : 52;
      spawnBurst({ x: pos.x, y: pos.y + 1.2, z: pos.z, theme, count, speed: 3.6, life: 0.9, up: 2.2, gravity: -0.2, spread: 2.2, colorMix: 0.6 });
      if (quality !== 'low') {
        spawnRing({ x: pos.x, y: pos.y + 0.15, z: pos.z, theme, from: 0.8, to: 9.5, life: 0.8, tiltX: -Math.PI / 2 });
      }
    },
    playPlayerHurtFx(pos) {
      const quality = options.getQuality();
      const count = quality === 'low' ? 4 : quality === 'standard' ? 8 : 12;
      spawnBurst({ x: pos.x, y: pos.y + 1.1, z: pos.z, theme: 'mire', count, speed: 2.4, life: 0.32, up: 1.2, gravity: 4.6, spread: 0.7, colorMix: 0.2 });
    },
    playDodgeFx(pos) {
      const quality = options.getQuality();
      if (quality === 'low') return;
      const count = quality === 'standard' ? 6 : 10;
      spawnBurst({ x: pos.x, y: pos.y + 0.35, z: pos.z, theme: 'frost', count, speed: 1.4, life: 0.34, up: 0.4, gravity: -0.3, spread: 0.8, colorMix: 0.4 });
    },
    update(dt) {
      if (!(dt > 0)) return;
      // Pending scheduled bursts/rings.
      for (let i = pending.length - 1; i >= 0; i -= 1) {
        const item = pending[i]!;
        item.delay -= dt;
        if (item.delay <= 0) {
          pending.splice(i, 1);
          if (item.kind === 'burst') spawnBurst(item.spawn as FxSpawnOptions);
          else spawnRing(item.spawn as Parameters<typeof spawnRing>[0]);
        }
      }
      // Particles.
      let anyParticle = false;
      for (let i = 0; i < MAX_PARTICLES; i += 1) {
        const s = particles[i]!;
        if (!s.alive) { if (positions[i * 3 + 1] !== -9999) { positions[i * 3 + 1] = -9999; colors[i * 3] = 0; colors[i * 3 + 1] = 0; colors[i * 3 + 2] = 0; } continue; }
        s.life += dt;
        if (s.life >= s.maxLife) {
          s.alive = false;
          positions[i * 3 + 1] = -9999;
          continue;
        }
        anyParticle = true;
        s.vy -= s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.vx *= 1 - 1.6 * dt;
        s.vz *= 1 - 1.6 * dt;
        const fade = 1 - s.life / s.maxLife;
        positions[i * 3] = s.x;
        positions[i * 3 + 1] = s.y;
        positions[i * 3 + 2] = s.z;
        colors[i * 3] = s.r * fade;
        colors[i * 3 + 1] = s.g * fade;
        colors[i * 3 + 2] = s.b * fade;
      }
      aliveParticles = 0;
      for (let i = 0; i < MAX_PARTICLES; i += 1) if (particles[i]!.alive) aliveParticles += 1;
      if (anyParticle || points.visible) {
        particleGeo.attributes.position.needsUpdate = true;
        particleGeo.attributes.color.needsUpdate = true;
      }
      points.visible = anyParticle;
      // Rings.
      aliveRings = 0;
      for (let i = 0; i < MAX_RINGS; i += 1) {
        const s = ringState[i]!;
        const mesh = rings[i]!;
        if (!s.alive) { if (mesh.visible) mesh.visible = false; continue; }
        s.t += dt;
        const k = s.t / s.life;
        if (k >= 1) {
          s.alive = false;
          mesh.visible = false;
          continue;
        }
        aliveRings += 1;
        const eased = 1 - Math.pow(1 - k, 2.2);
        mesh.scale.setScalar(s.from + (s.to - s.from) * eased);
        (mesh.material as THREE.MeshBasicMaterial).opacity = 0.78 * (1 - k);
      }
      // Slashes.
      aliveSlashes = 0;
      for (let i = 0; i < MAX_SLASHES; i += 1) {
        const s = slashState[i]!;
        const mesh = slashes[i]!;
        if (!s.alive) { if (mesh.visible) mesh.visible = false; continue; }
        s.t += dt;
        const k = s.t / s.life;
        if (k >= 1) {
          s.alive = false;
          mesh.visible = false;
          continue;
        }
        aliveSlashes += 1;
        mesh.scale.setScalar(s.scale * (0.75 + k * 0.55));
        (mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k * k);
      }
    },
    reset() {
      for (const s of particles) s.alive = false;
      for (let i = 0; i < MAX_PARTICLES; i += 1) { positions[i * 3 + 1] = -9999; colors[i * 3] = 0; colors[i * 3 + 1] = 0; colors[i * 3 + 2] = 0; }
      for (let i = 0; i < MAX_RINGS; i += 1) { ringState[i]!.alive = false; rings[i]!.visible = false; }
      for (let i = 0; i < MAX_SLASHES; i += 1) { slashState[i]!.alive = false; slashes[i]!.visible = false; }
      pending.length = 0;
      aliveParticles = 0;
      aliveRings = 0;
      aliveSlashes = 0;
      points.visible = false;
      particleGeo.attributes.position.needsUpdate = true;
      particleGeo.attributes.color.needsUpdate = true;
    },
    dispose() {
      manager.reset();
      scene.remove(points);
      scene.remove(...rings);
      scene.remove(...slashes);
      particleGeo.dispose();
      particleMat.dispose();
      ringGeo.dispose();
      for (const mesh of rings) (mesh.material as THREE.Material).dispose();
      slashGeo.dispose();
      slashMat.dispose();
      for (const mesh of slashes) (mesh.material as THREE.Material).dispose();
    },
    getDebugState() {
      return {
        quality: options.getQuality(),
        aliveParticles,
        aliveRings,
        aliveSlashes,
        pending: pending.length,
        burstsSpawned,
        ringsSpawned,
        slashesSpawned,
        deathFxSpawned,
        droppedFx,
        liveFx: liveFxCount(),
      };
    },
  };

  return manager;
}

function themeForDeath(kind: string, rank: 'normal' | 'elite' | 'boss'): CombatFxTheme {
  if (kind.includes('frost')) return 'frost';
  if (kind.includes('mire') || kind === 'mire-marauder') return 'mire';
  if (kind.includes('gate') || kind === 'sentinel-captain') return 'star';
  if (kind.includes('grove') || kind.includes('reed') || kind === 'marauder') return 'moss';
  if (kind === 'sentinel') return 'frost';
  return rank === 'boss' ? 'star' : 'moss';
}
