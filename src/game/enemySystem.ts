import * as THREE from 'three';
import { EcsWorld } from '../core/ecs';
import { clamp, damp, dampAngle, lerp } from '../core/math';
import { resolveCircleMovementInBounds, type Collider } from '../core/collision';
import {
  calculateDamage,
  isInsideAttackArc,
  type AttackSpec,
  type Attributes,
} from '../core/combat';
import { isInPlayableRegion, clampToPlayableRegion, walkableHeightAt, waterDepthAt } from './terrain';
import { createGlowTexture } from './textures';
import { bakeStaticGroup } from './renderBatch';
import { createLodEnvelope, nextHysteresisVisibility, type LodEnvelope, type VisibilityHysteresis } from './lod';
import { createShadowLodController, type ShadowLodController } from './lodScene';
import {
  createMireMarauderSkin,
  type MireMarauderSkin,
  type MireMarauderSource,
} from './enemyAsset';

/** Enemies are visible up to `hideDistance` once shown, and reappear at `showDistance`. */
export const ENEMY_LOD_HYSTERESIS: VisibilityHysteresis = { showDistance: 48, hideDistance: 58 };
/** Near/mid shadow tier: shadow casting turns off beyond 44 m and back on within 36 m. */
export const ENEMY_SHADOW_LOD = { fullUntil: 36, reducedUntil: 44, hysteresis: 0 };

export type EnemyKind = 'marauder' | 'sentinel' | 'mire-marauder' | 'sentinel-captain';
export type EnemyGroup = 'old-camp' | 'wetland-camp' | 'wetland-wild' | 'tower-front' | 'captain';
export type EnemyAIState =
  | 'idle'
  | 'patrol'
  | 'alert'
  | 'chase'
  | 'windup'
  | 'recover'
  | 'stagger'
  | 'return'
  | 'dead';

export interface EnemySnapshot {
  id: string;
  kind: EnemyKind;
  name: string;
  hp: number;
  maxHp: number;
  state: EnemyAIState;
  x: number;
  y: number;
  z: number;
  yaw: number;
  aggro: boolean;
  alive: boolean;
  homeX: number;
  homeZ: number;
  group?: EnemyGroup;
  respawnRemaining?: number;
}

export interface PlayerHitInfo {
  enemyId: string;
  name: string;
  damage: number;
  critical: boolean;
  killed: boolean;
  x: number;
  y: number;
  z: number;
}

export interface PlayerDamageResult {
  applied: boolean;
  dodged: boolean;
}

export interface EnemyUpdateContext {
  playerX: number;
  playerY: number;
  playerZ: number;
  colliders: readonly Collider[];
  hitPlayer: (
    damage: number,
    sourceX: number,
    sourceZ: number,
    enemy: EnemySnapshot,
  ) => PlayerDamageResult;
}

export interface EnemySystemEvents {
  onAlert?: (enemy: EnemySnapshot) => void;
  onDefeated?: (enemy: EnemySnapshot) => void;
  onCampCleared?: (group: 'old-camp' | 'wetland-camp') => void;
  onProjectileImpact?: (hit: boolean, dodged: boolean) => void;
}

export interface EnemySystem {
  group: THREE.Group;
  update(dt: number, time: number, context: EnemyUpdateContext): void;
  applyPlayerHit(
    spec: AttackSpec,
    player: { x: number; z: number; yaw: number },
    attributes: Attributes,
    rng?: () => number,
  ): PlayerHitInfo[];
  getEnemies(): EnemySnapshot[];
  getNearestEnemy(x: number, z: number, maxDistance: number): EnemySnapshot | null;
  /**
   * Phase 05-A: distance to the nearest alive enemy that is actively hostile
   * (aggro or in alert/chase/windup/recover/stagger) within `radius`, else null.
   * Used by the combat-aware interaction rules.
   */
  getThreatDistance(x: number, z: number, radius: number): number | null;
  /** Phase 05-A: QA/debug view of LOD state for automated hysteresis checks. */
  getLodStates(): Array<{
    id: string;
    visible: boolean;
    scale: number;
    wantedVisible: boolean;
    shadowTier: 'full' | 'reduced' | 'hidden';
  }>;
  getHudTarget(x: number, z: number): EnemySnapshot | null;
  getEnemyColliders(): Collider[];
  restoreDefeated(ids: readonly string[]): void;
  /** QA-only: shortens the captain's remaining respawn countdown for E2E timing. */
  setCaptainRespawnRemaining(seconds: number): void;
  /** Resets camp enemies; captain only resets when `includeCaptain` is true (default false). */
  resetAll(includeCaptain?: boolean): void;
  getAliveCount(): number;
  isCampCleared(): boolean;
  isWetlandCampCleared(): boolean;
  getEcsEntityCount(): number;
  getProjectileCount(): number;
  /**
   * Phase 06-C: mount (or detach with `enabled=false` / null source) the
   * rigged mire-marauder GLB skin on all `mire-marauder` enemies. Combat
   * logic, stats, AI, loot and camp state stay unchanged.
   */
  attachMireMarauderSource(source: MireMarauderSource | null, enabled?: boolean): void;
  getAssetStates(): Array<{ id: string; kind: EnemyKind; mode: 'procedural' | 'glb'; activeClip: string; variant: 'default' | 'elite' | 'alpha' }>;
}

/** Phase 07-B: same mire-marauder skeleton/clips/AI, only visual variant differs. */
export function mireVariantFor(id: string): 'default' | 'elite' | 'alpha' {
  if (id === 'mire-2' || id === 'mire-3') return 'elite';
  if (id === 'mire-4') return 'alpha';
  return 'default';
}

interface EnemyDefinition {
  kind: EnemyKind;
  name: string;
  maxHp: number;
  attack: number;
  defense: number;
  speed: number;
  radius: number;
  aggroRange: number;
  leashRange: number;
  attackRange: number;
  attackArc: number;
  windupTime: number;
  recoverTime: number;
  attackCooldown: number;
  damage: number;
  patrolRadius: number;
  /** Drives melee vs ranged decision branches; never infer from kind strings. */
  attackStyle: 'melee' | 'ranged';
  /** Optional independent respawn window in seconds (captain only). */
  respawnSeconds?: number;
}

const DEFINITIONS: Record<EnemyKind, EnemyDefinition> = {
  marauder: {
    kind: 'marauder',
    name: '苔铠游荡者',
    maxHp: 48,
    attack: 11,
    defense: 5,
    speed: 2.85,
    radius: 0.55,
    aggroRange: 7.2,
    leashRange: 15,
    attackRange: 2.0,
    attackArc: 1.7,
    windupTime: 0.62,
    recoverTime: 0.85,
    attackCooldown: 1.35,
    damage: 11,
    patrolRadius: 2.2,
    attackStyle: 'melee',
  },
  sentinel: {
    kind: 'sentinel',
    name: '星辉哨兵',
    maxHp: 40,
    attack: 9,
    defense: 3,
    speed: 2.05,
    radius: 0.58,
    aggroRange: 9.5,
    leashRange: 17,
    attackRange: 9.2,
    attackArc: 1.2,
    windupTime: 0.95,
    recoverTime: 1.0,
    attackCooldown: 2.3,
    damage: 9,
    patrolRadius: 1.5,
    attackStyle: 'ranged',
  },
  'mire-marauder': {
    kind: 'mire-marauder',
    name: '湿地游荡者',
    maxHp: 54,
    attack: 12,
    defense: 5,
    speed: 2.55,
    radius: 0.55,
    aggroRange: 6.4,
    leashRange: 14,
    attackRange: 2.05,
    attackArc: 1.7,
    windupTime: 0.72,
    recoverTime: 0.95,
    attackCooldown: 1.5,
    damage: 12,
    patrolRadius: 2.6,
    attackStyle: 'melee',
  },
  'sentinel-captain': {
    kind: 'sentinel-captain',
    name: '哨兵队长',
    maxHp: 150,
    attack: 15,
    defense: 8,
    speed: 1.95,
    radius: 0.68,
    aggroRange: 10.5,
    leashRange: 18,
    attackRange: 10.0,
    attackArc: 1.2,
    windupTime: 1.05,
    recoverTime: 1.05,
    attackCooldown: 2.0,
    damage: 15,
    patrolRadius: 0.6,
    attackStyle: 'ranged',
    respawnSeconds: 120,
  },
};

export const CAMP_CENTER = { x: -16, z: 15 } as const;
export const WETLAND_CAMP_CENTER = { x: -10.5, z: 102.5 } as const;
export const CAPTAIN_RESPAWN_SECONDS = 120;

export const ENEMY_SPAWN_PLAN: readonly {
  id: string;
  kind: EnemyKind;
  group: EnemyGroup;
  x: number;
  z: number;
}[] = [
  // Phase 03 legacy Xingfeng camp (unchanged numbers/positions/behaviour).
  { id: 'marauder-1', kind: 'marauder', group: 'old-camp', x: -14.4, z: 16.4 },
  { id: 'marauder-2', kind: 'marauder', group: 'old-camp', x: -18.3, z: 12.3 },
  { id: 'sentinel-1', kind: 'sentinel', group: 'old-camp', x: -13.5, z: 12.0 },
  // Phase 04-B wetland placements.
  { id: 'mire-1', kind: 'mire-marauder', group: 'wetland-wild', x: 17, z: 90 },
  { id: 'mire-2', kind: 'mire-marauder', group: 'wetland-camp', x: -12.5, z: 100.8 },
  { id: 'mire-3', kind: 'mire-marauder', group: 'wetland-camp', x: -8.2, z: 104.6 },
  { id: 'sentinel-2', kind: 'sentinel', group: 'wetland-camp', x: -6, z: 101.2 },
  { id: 'captain-1', kind: 'sentinel-captain', group: 'captain', x: 34, z: 106 },
  { id: 'mire-4', kind: 'mire-marauder', group: 'tower-front', x: 30, z: 104 },
];

export function getEnemyDefinition(kind: EnemyKind): Readonly<EnemyDefinition> {
  return DEFINITIONS[kind];
}

interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  group: EnemyGroup;
  def: EnemyDefinition;
  entityId: number;
  /** Remaining captain respawn window; 0 when not applicable/alive. */
  respawnTimer: number;
  x: number;
  z: number;
  y: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  hp: number;
  state: EnemyAIState;
  stateTime: number;
  attackCooldown: number;
  attackTimer: number;
  staggerDuration: number;
  knockVx: number;
  knockVz: number;
  aggro: boolean;
  alertFired: boolean;
  hitFlash: number;
  charge: number;
  stride: number;
  moveBlend: number;
  patrolPoints: { x: number; z: number }[];
  patrolIndex: number;
  waitTimer: number;
  deadTimer: number;
  visual: EnemyVisual;
  /** Phase 06-C rigged GLB skin (mire-marauder only); null → procedural visual. */
  skin: MireMarauderSkin | null;
  root: THREE.Group;
  hasFiredStrike: boolean;
  /** Base scale authored by the visual (mire 0.9 / captain 1.22 / default 1). */
  baseScale: number;
  lodEnvelope: LodEnvelope;
  lodWantedVisible: boolean;
  shadowLod: ShadowLodController;
  /** Phase 11-D KI-46: sentinel/captain light kept active in enemyLights even when LOD hides the root. */
  light: THREE.PointLight | null;
}

interface EnemyVisualUpdate {
  time: number;
  dt: number;
  moveBlend: number;
  stride: number;
  state: EnemyAIState;
  stateTime: number;
  windupTime: number;
  recoverTime: number;
  staggerDuration: number;
  charge: number;
  hitFlash: number;
  deadTimer: number;
}

function enemyVisualUpdateFrom(info: EnemyVisualUpdate): EnemyVisualUpdate {
  return info;
}

interface EnemyVisual {
  root: THREE.Group;
  /** Phase 11-D KI-46: persistent point light decoupled from LOD-hidden roots. */
  light?: THREE.PointLight;
  update(info: EnemyVisualUpdate): void;
  dispose?(): void;
}

interface Projectile {
  mesh: THREE.Mesh;
  glow: THREE.Sprite;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  damage: number;
  owner: EnemySnapshot;
}

function createMarauderVisual(variant: 'default' | 'mire' = 'default'): EnemyVisual {
  const mire = variant === 'mire';
  const root = new THREE.Group();
  root.name = mire ? 'mire-marauder' : 'marauder';
  if (mire) root.scale.setScalar(0.9);

  const cloakMat = new THREE.MeshStandardMaterial({ color: mire ? '#36503f' : '#3d4a35', roughness: 0.92, metalness: 0.02 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: mire ? '#3f4a36' : '#463126', roughness: 0.8 });
  const armorMat = new THREE.MeshStandardMaterial({ color: mire ? '#56755c' : '#6f6553', roughness: 0.52, metalness: 0.55 });
  const boneMat = new THREE.MeshStandardMaterial({ color: mire ? '#b6c79a' : '#d2bc93', roughness: 0.75 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#191c1b', roughness: 0.85 });
  const bladeMat = new THREE.MeshStandardMaterial({
    color: '#9aa1a0',
    roughness: 0.36,
    metalness: 0.75,
    emissive: '#b4612c',
    emissiveIntensity: 0.35,
  });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#ffbd66', emissive: '#ff9a3c', emissiveIntensity: 2.2, roughness: 0.2 });

  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.34, 6, 14), cloakMat);
  torso.position.set(0, 1.2, 0);
  torso.scale.set(1.06, 1, 0.8);
  torso.castShadow = true;
  body.add(torso);

  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.25, 0.34, 12), leatherMat);
  belly.position.set(0, 0.98, 0);
  belly.scale.set(1, 1, 0.8);
  belly.castShadow = true;
  body.add(belly);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.1), armorMat);
  chestPlate.position.set(0, 1.3, -0.2);
  chestPlate.rotation.x = -0.08;
  chestPlate.castShadow = true;
  body.add(chestPlate);

  const rags = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.37, 0.36, 12, 2, true), cloakMat);
  rags.material.side = THREE.DoubleSide;
  rags.position.set(0, 0.72, 0.02);
  rags.scale.set(1, 1, 0.85);
  body.add(rags);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.66, -0.02);
  body.add(headGroup);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), darkMat);
  head.scale.set(0.95, 1.02, 0.96);
  head.castShadow = true;
  headGroup.add(head);

  const mask = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 8), boneMat);
  mask.rotation.x = -Math.PI / 2;
  mask.position.set(0, 0.04, -0.16);
  headGroup.add(mask);

  const antlerMat = boneMat;
  for (const side of [-1, 1]) {
    const antler = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.42, 6), antlerMat);
    antler.position.set(side * 0.13, 0.26, 0.02);
    antler.rotation.z = side * -0.45;
    antler.rotation.x = -0.2;
    headGroup.add(antler);
    const tine = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.22, 5), antlerMat);
    tine.position.set(side * 0.22, 0.36, 0.02);
    tine.rotation.z = side * 0.35;
    headGroup.add(tine);
  }

  for (const x of [-0.062, 0.062]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeMat);
    eye.position.set(x, 0.045, -0.16);
    headGroup.add(eye);
  }

  const shoulderL = new THREE.Group();
  shoulderL.position.set(-0.34, 1.42, 0);
  body.add(shoulderL);
  const shoulderR = new THREE.Group();
  shoulderR.position.set(0.34, 1.42, 0);
  body.add(shoulderR);

  const padGeo = new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const padL = new THREE.Mesh(padGeo, armorMat);
  padL.scale.set(1.1, 0.8, 1.1);
  shoulderL.add(padL);
  const padR = new THREE.Mesh(padGeo, armorMat);
  padR.scale.set(1.1, 0.8, 1.1);
  shoulderR.add(padR);
  if (mire) {
    // Shared-geometry reed plumes: two small cones per shoulder, no new textures.
    const plumeGeo = new THREE.ConeGeometry(0.045, 0.44, 5);
    for (const side of [-1, 1]) {
      const plume = new THREE.Mesh(plumeGeo, boneMat);
      plume.position.set(side * 0.05, 0.24, 0.02);
      plume.rotation.z = side * 0.28;
      plume.rotation.x = -0.18;
      (side < 0 ? shoulderL : shoulderR).add(plume);
      const seed = new THREE.Mesh(plumeGeo, armorMat);
      seed.position.set(side * 0.12, 0.16, -0.03);
      seed.rotation.z = side * 0.42;
      seed.scale.set(0.72, 0.7, 0.72);
      (side < 0 ? shoulderL : shoulderR).add(seed);
    }
  }

  const upperArmGeo = new THREE.CapsuleGeometry(0.075, 0.2, 4, 8);
  const armL = new THREE.Mesh(upperArmGeo, leatherMat);
  armL.position.y = -0.18;
  armL.castShadow = true;
  shoulderL.add(armL);
  const armR = new THREE.Mesh(upperArmGeo, leatherMat);
  armR.position.y = -0.18;
  armR.castShadow = true;
  shoulderR.add(armR);

  const forearmGeo = new THREE.CylinderGeometry(0.07, 0.06, 0.3, 8);
  const foreL = new THREE.Mesh(forearmGeo, cloakMat);
  foreL.position.y = -0.4;
  shoulderL.add(foreL);
  const foreR = new THREE.Mesh(forearmGeo, leatherMat);
  foreR.position.y = -0.4;
  shoulderR.add(foreR);

  // Rusty cleaver in the right hand.
  const cleaver = new THREE.Group();
  cleaver.position.set(0, -0.56, 0);
  shoulderR.add(cleaver);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.26, 8), darkMat);
  cleaver.add(handle);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.82, 0.11), bladeMat);
  blade.position.set(0, -0.52, 0);
  blade.castShadow = true;
  cleaver.add(blade);
  const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), bladeMat);
  bladeTip.rotation.x = Math.PI;
  bladeTip.position.y = -1.03;
  cleaver.add(bladeTip);

  const legL = new THREE.Group();
  legL.position.set(-0.15, 0.78, 0);
  body.add(legL);
  const legR = new THREE.Group();
  legR.position.set(0.15, 0.78, 0);
  body.add(legR);
  const legGeo = new THREE.CapsuleGeometry(0.09, 0.26, 4, 8);
  for (const leg of [legL, legR]) {
    const thigh = new THREE.Mesh(legGeo, leatherMat);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.36, 8), armorMat);
    shin.position.y = -0.58;
    shin.castShadow = true;
    leg.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.27), darkMat);
    boot.position.set(0, -0.82, -0.05);
    leg.add(boot);
  }

  // Tattered back cape for silhouette.
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.0, 4, 5), cloakMat);
  cape.material.side = THREE.DoubleSide;
  cape.position.set(0, 1.08, 0.24);
  cape.rotation.x = 0.16;
  body.add(cape);

  // Phase 03-D (D4)：按刚体部件合批（躯干直接件、头、双肩、双腿）；动画只驱动枢轴 Group 的变换。
  bakeStaticGroup(body, { directOnly: true });
  bakeStaticGroup(headGroup);
  bakeStaticGroup(shoulderL);
  bakeStaticGroup(shoulderR);
  bakeStaticGroup(legL);
  bakeStaticGroup(legR);

  return {
    root,
    update(info) {
      const t = info.time;
      const stride = Math.sin(info.stride);
      const move = info.moveBlend;
      body.position.y = Math.abs(Math.cos(info.stride)) * 0.035 * move + Math.sin(t * 1.5) * 0.012;
      body.rotation.set(0, 0, 0);

      legL.rotation.x = stride * 0.58 * move;
      legR.rotation.x = -stride * 0.58 * move;
      shoulderL.rotation.x = -stride * 0.4 * move;
      shoulderL.rotation.z = -0.08;
      shoulderR.rotation.x = stride * 0.35 * move;
      shoulderR.rotation.z = 0.1;
      cleaver.rotation.x = 0.2;

      if (info.state === 'windup') {
        const p = clamp(info.stateTime / info.windupTime, 0, 1);
        body.rotation.x = -0.12 * p;
        shoulderR.rotation.x = lerp(0.1, -2.55, p);
        shoulderR.rotation.z = 0.18;
        shoulderL.rotation.x = 0.4 * p;
        bladeMat.emissiveIntensity = 0.4 + p * 1.8;
      } else if (info.state === 'recover') {
        const p = clamp(info.stateTime / Math.max(0.05, info.recoverTime), 0, 1);
        const arc = 1 - Math.pow(1 - p, 2);
        body.rotation.x = lerp(-0.22, 0.08, arc);
        shoulderR.rotation.x = lerp(1.35, 0.15, arc);
        shoulderR.rotation.z = 0.1;
        shoulderL.rotation.x = lerp(0.7, 0.05, arc);
        bladeMat.emissiveIntensity = lerp(1.8, 0.35, p);
      } else {
        bladeMat.emissiveIntensity = 0.35;
      }

      if (info.state === 'stagger') {
        const p = clamp(info.stateTime / Math.max(0.01, info.staggerDuration), 0, 1);
        body.rotation.x = 0.42 * Math.sin(p * Math.PI);
        body.rotation.z = 0.16 * Math.sin(p * Math.PI);
        shoulderL.rotation.x = 0.5;
        shoulderR.rotation.x = 0.4;
      }

      const flash = clamp(info.hitFlash, 0, 1);
      armorMat.emissive.set('#ffd9a0');
      armorMat.emissiveIntensity = flash * 1.4;
      eyeMat.emissiveIntensity = 2.0 + Math.sin(t * 5) * 0.3 + (info.state === 'chase' ? 0.8 : 0);

      if (info.state === 'dead') {
        const fall = clamp(info.deadTimer / 0.55, 0, 1);
        const eased = 1 - Math.pow(1 - fall, 2);
        root.rotation.x = eased * 1.45;
        bladeMat.emissiveIntensity = Math.max(0, 0.35 * (1 - eased));
        eyeMat.emissiveIntensity = Math.max(0, 1.6 * (1 - eased));
      } else {
        root.rotation.x = 0;
      }
    },
  };
}

function createSentinelVisual(variant: 'default' | 'captain' = 'default'): EnemyVisual {
  const captain = variant === 'captain';
  const root = new THREE.Group();
  root.name = captain ? 'sentinel-captain' : 'sentinel';
  if (captain) root.scale.setScalar(1.22);
  const hover = new THREE.Group();
  root.add(hover);

  const brassMat = new THREE.MeshStandardMaterial({ color: captain ? '#7a5a36' : '#a6834e', roughness: 0.35, metalness: 0.85 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: captain ? '#4a3428' : '#37454a', roughness: 0.45, metalness: 0.8 });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: captain ? '#ffd08a' : '#7fe5dd',
    emissive: captain ? '#ff9c4a' : '#39c9bf',
    emissiveIntensity: 1.7,
    roughness: 0.16,
    metalness: 0.2,
  });

  const rotor = new THREE.Group();
  hover.add(rotor);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.055, 8, 30), brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = true;
  rotor.add(ring);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.04, 8, 24), darkMetalMat);
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = -0.18;
  rotor.add(ring2);

  for (let i = 0; i < 3; i += 1) {
    const angle = (i / 3) * Math.PI * 2;
    const leg = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 6), brassMat);
    leg.position.set(Math.cos(angle) * 0.42, -0.32, Math.sin(angle) * 0.42);
    leg.rotation.z = Math.cos(angle) * 0.22;
    leg.rotation.x = -Math.sin(angle) * 0.22;
    rotor.add(leg);
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), crystalMat);
    shard.position.set(Math.cos(angle) * 0.7, 0.08, Math.sin(angle) * 0.7);
    rotor.add(shard);
  }

  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), crystalMat);
  crystal.position.y = 0.1;
  crystal.scale.set(0.85, 1.35, 0.85);
  crystal.castShadow = true;
  hover.add(crystal);

  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 6, 24), crystalMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.1;
  hover.add(halo);

  if (captain) {
    // Shoulder lantern and a tattered helmet crest: low-poly shared primitives only.
    const shoulderLamp = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), crystalMat);
    shoulderLamp.position.set(0.46, 0.26, 0.06);
    hover.add(shoulderLamp);
    const lampHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.135, 0.12, 8), brassMat);
    lampHousing.position.set(0.46, 0.18, 0.06);
    hover.add(lampHousing);
    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.44, 5), darkMetalMat);
    crest.position.set(0, 0.46, 0.02);
    crest.rotation.x = 0.28;
    hover.add(crest);
    // Phase 07-B: crown of three crystal shards + shoulder pauldrons for a clearer
    // captain silhouette; geometry only, stats/AI/collider untouched.
    for (const [cx, cy, cz, h] of [[0, 0.54, 0.08, 0.34], [-0.17, 0.49, 0.02, 0.24], [0.17, 0.49, 0.02, 0.24]] as const) {
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.045, h, 5), crystalMat);
      crown.position.set(cx, cy, cz);
      hover.add(crown);
    }
    for (const side of [-1, 1]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55), brassMat);
      pauldron.position.set(0.3 * side, 0.18, 0);
      pauldron.scale.set(1, 0.7, 1);
      hover.add(pauldron);
    }
  }

  const glowMat = new THREE.SpriteMaterial({
    map: createGlowTexture(),
    color: captain ? '#ffd08a' : '#7ff0e2',
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glow = new THREE.Sprite(glowMat);
  glow.position.y = 0.1;
  glow.scale.setScalar(1.6);
  hover.add(glow);

  const light = new THREE.PointLight('#78e8dc', 2.2, 7);
  // Phase 11-D KI-46: not parented under the LOD-hidden root; the enemy system
  // owns this light in its always-visible light group and zeroes intensity
  // while the enemy is culled/dead. Keeping the active light count constant
  // prevents Three.js from recompiling every visible material on wetland entry.
  light.position.y = 0.2;

  return {
    root,
    light,
    update(info) {
      const t = info.time;
      const bob = Math.sin(t * 2.1 + 1.3) * 0.1;
      const charge = clamp(info.charge, 0, 1);
      hover.position.y = 1.38 + bob - charge * 0.08;
      rotor.rotation.y += info.dt * (0.8 + charge * 3.4);
      ring.rotation.z = Math.sin(t * 1.1) * 0.08;
      crystal.rotation.y += info.dt * (1.5 + charge * 6);
      crystal.rotation.x = Math.sin(t * 1.8) * 0.14;
      const pulse = 1 + Math.sin(t * 3.4) * 0.08;
      crystal.scale.set(0.85 * pulse + charge * 0.25, 1.35 * pulse + charge * 0.25, 0.85 * pulse + charge * 0.25);
      crystalMat.emissiveIntensity = 1.5 + charge * 3.2 + info.hitFlash * 2.2;
      glowMat.opacity = 0.42 + charge * 0.45 + Math.sin(t * 4) * 0.05;
      glow.scale.setScalar(1.4 + charge * 0.9 + info.hitFlash * 0.5);
      light.intensity = 1.6 + charge * 5;

      if (info.state === 'dead') {
        const fall = clamp(info.deadTimer / 0.7, 0, 1);
        const eased = 1 - Math.pow(1 - fall, 2);
        hover.position.y = lerp(1.38, -0.6, eased);
        hover.rotation.z = eased * 1.1;
        hover.scale.setScalar(Math.max(0.05, 1 - eased * 0.75));
        crystalMat.emissiveIntensity = Math.max(0.1, 1.5 * (1 - eased));
        glowMat.opacity = Math.max(0, 0.5 * (1 - eased));
        light.intensity = Math.max(0, 1.6 * (1 - eased));
      } else {
        hover.rotation.set(0, 0, 0);
        hover.scale.setScalar(1);
      }
    },
  };
}

function createCampProps(colliders: Collider[]): THREE.Group {
  const group = new THREE.Group();
  group.name = 'enemy-camp';
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#575b58', roughness: 0.9 });
  const darkStone = new THREE.MeshStandardMaterial({ color: '#363b3a', roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#4c3829', roughness: 0.86 });
  const emberMat = new THREE.MeshStandardMaterial({
    color: '#ffb060',
    emissive: '#ff7b2a',
    emissiveIntensity: 2.4,
    roughness: 0.4,
  });
  const clothMat = new THREE.MeshStandardMaterial({
    color: '#7a4632',
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  const baseY = walkableHeightAt(CAMP_CENTER.x, CAMP_CENTER.z);
  // Central rune stone.
  const monolith = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 2.2, 6), darkStone);
  monolith.position.set(CAMP_CENTER.x, baseY + 1.1, CAMP_CENTER.z);
  monolith.rotation.y = 0.35;
  monolith.castShadow = true;
  group.add(monolith);
  const runeMat = new THREE.MeshBasicMaterial({ color: '#ffb46b' });
  const rune = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.25, 0.03), runeMat);
  rune.position.set(CAMP_CENTER.x - 0.04, baseY + 1.15, CAMP_CENTER.z - 0.33);
  rune.rotation.y = 0.35;
  group.add(rune);
  colliders.push({ kind: 'circle', x: CAMP_CENTER.x, z: CAMP_CENTER.z, radius: 0.6 });

  // Three standing stones around the clearing.
  const stoneRing = [
    { x: -19.5, z: 17.2, h: 1.5 },
    { x: -12.2, z: 18.1, h: 1.25 },
    { x: -20.2, z: 12.0, h: 1.35 },
  ];
  for (const stone of stoneRing) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.38, stone.h, 5), stoneMat);
    mesh.position.set(stone.x, walkableHeightAt(stone.x, stone.z) + stone.h * 0.5, stone.z);
    mesh.rotation.z = 0.08;
    mesh.castShadow = true;
    group.add(mesh);
    colliders.push({ kind: 'circle', x: stone.x, z: stone.z, radius: 0.38 });
  }

  // Torn banners on poles.
  for (const flag of [
    { x: -19.0, z: 14.0, rot: 0.3 },
    { x: -13.1, z: 17.8, rot: -0.4 },
  ]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.7, 6), woodMat);
    pole.position.set(flag.x, walkableHeightAt(flag.x, flag.z) + 1.35, flag.z);
    group.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.35, 4, 5), clothMat);
    cloth.position.set(flag.x + 0.4, walkableHeightAt(flag.x, flag.z) + 2.0, flag.z);
    cloth.rotation.y = flag.rot;
    group.add(cloth);
    colliders.push({ kind: 'circle', x: flag.x, z: flag.z, radius: 0.2 });
  }

  // Camp fire ring with embers and light.
  const fireX = -15.6;
  const fireZ = 14.4;
  const fireY = walkableHeightAt(fireX, fireZ);
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), stoneMat);
    rock.position.set(fireX + Math.cos(angle) * 0.44, fireY + 0.08, fireZ + Math.sin(angle) * 0.44);
    group.add(rock);
  }
  const ember = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6), emberMat);
  ember.position.set(fireX, fireY + 0.24, fireZ);
  group.add(ember);
  const campLight = new THREE.PointLight('#ff9a4a', 4.5, 8.5, 1.6);
  campLight.position.set(fireX, fireY + 0.6, fireZ);
  group.add(campLight);
  colliders.push({ kind: 'circle', x: fireX, z: fireZ, radius: 0.42 });

  // Crates.
  for (const crate of [
    { x: -17.7, z: 15.8 },
    { x: -17.2, z: 16.4 },
  ]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.52), woodMat);
    box.position.set(crate.x, walkableHeightAt(crate.x, crate.z) + 0.24, crate.z);
    box.rotation.y = crate.x * 1.3;
    box.castShadow = true;
    group.add(box);
    colliders.push({ kind: 'circle', x: crate.x, z: crate.z, radius: 0.34 });
  }

  return group;
}

export function createEnemySystem(
  colliders: Collider[],
  events: EnemySystemEvents = {},
  initialDefeated: readonly string[] = [],
  sharedEcs?: EcsWorld,
): EnemySystem {
  const group = new THREE.Group();
  group.name = 'enemies';
  const enemyLights = new THREE.Group();
  enemyLights.name = 'enemy-lights';
  group.add(enemyLights);
  const camp = createCampProps(colliders);
  group.add(camp);

  // Sharing the ECS registry with resource nodes and stations gives the game
  // one entity space for enemies, gatherables and interactables.
  const ecs = sharedEcs ?? new EcsWorld();
  const enemies: EnemyEntity[] = [];
  const projectiles: Projectile[] = [];
  const projectileGeometry = new THREE.SphereGeometry(0.14, 12, 10);
  const projectileMaterial = new THREE.MeshStandardMaterial({
    color: '#a8fff4',
    emissive: '#52e3d4',
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });
  const projectileGlowTexture = createGlowTexture();
  let oldCampClearedNotified = false;
  let wetlandCampClearedNotified = false;

  function isSpotFree(x: number, z: number, radius: number): boolean {
    if (!isInPlayableRegion(x, z, radius + 1)) return false;
    if (waterDepthAt(x, z) > 0.25) return false;
    for (const collider of colliders) {
      if (collider.kind === 'circle') {
        if (Math.hypot(x - collider.x, z - collider.z) < radius + collider.radius + 0.15) return false;
      } else if (
        Math.abs(x - collider.x) < collider.halfX + radius + 0.15 &&
        Math.abs(z - collider.z) < collider.halfZ + radius + 0.15
      ) {
        return false;
      }
    }
    return true;
  }

  function findFreeSpot(x: number, z: number, radius: number): { x: number; z: number } {
    if (isSpotFree(x, z, radius)) return { x, z };
    for (let ring = 1; ring <= 8; ring += 1) {
      for (let step = 0; step < 12; step += 1) {
        const angle = (step / 12) * Math.PI * 2 + ring * 0.37;
        const candidateX = x + Math.cos(angle) * ring * 0.9;
        const candidateZ = z + Math.sin(angle) * ring * 0.9;
        if (isSpotFree(candidateX, candidateZ, radius)) return { x: candidateX, z: candidateZ };
      }
    }
    return { x, z };
  }

  function snapshot(enemy: EnemyEntity): EnemySnapshot {
    return {
      id: enemy.id,
      kind: enemy.def.kind,
      name: enemy.def.name,
      hp: Math.max(0, Math.round(enemy.hp)),
      maxHp: enemy.def.maxHp,
      state: enemy.state,
      x: Number(enemy.x.toFixed(2)),
      y: Number(enemy.y.toFixed(2)),
      z: Number(enemy.z.toFixed(2)),
      yaw: Number(enemy.yaw.toFixed(3)),
      aggro: enemy.aggro,
      alive: enemy.state !== 'dead',
      homeX: enemy.homeX,
      homeZ: enemy.homeZ,
      group: enemy.group,
      respawnRemaining: enemy.respawnTimer > 0 ? Number(enemy.respawnTimer.toFixed(2)) : 0,
    };
  }

  function setState(enemy: EnemyEntity, state: EnemyAIState): void {
    enemy.state = state;
    enemy.stateTime = 0;
    if (state === 'alert') {
      enemy.aggro = true;
      enemy.alertFired = false;
    }
    if (state === 'idle' || state === 'patrol' || state === 'return') {
      enemy.aggro = false;
    }
  }

  function buildEnemy(plan: { id: string; kind: EnemyKind; group: EnemyGroup; x: number; z: number }): void {
    const def = DEFINITIONS[plan.kind];
    const spot = findFreeSpot(plan.x, plan.z, def.radius);
    const visual =
      plan.kind === 'marauder'
        ? createMarauderVisual()
        : plan.kind === 'mire-marauder'
          ? createMarauderVisual('mire')
          : plan.kind === 'sentinel-captain'
            ? createSentinelVisual('captain')
            : createSentinelVisual();
    const root = visual.root;
    root.position.set(spot.x, walkableHeightAt(spot.x, spot.z), spot.z);
    group.add(root);
    if (visual.light) {
      visual.light.position.set(spot.x, root.position.y + 1.56, spot.z);
      enemyLights.add(visual.light);
    }

    const entityId = ecs.createEntity();
    ecs.addComponent(entityId, 'transform', { x: spot.x, y: root.position.y, z: spot.z, yaw: 0 });
    ecs.addComponent(entityId, 'health', { hp: def.maxHp, maxHp: def.maxHp });
    ecs.addComponent(entityId, 'enemy', { id: plan.id, kind: plan.kind });

    const patrolPoints: { x: number; z: number }[] = [];
    for (let i = 0; i < 3; i += 1) {
      const angle = (i / 3) * Math.PI * 2 + (plan.x + plan.z) * 0.21;
      const targetX = spot.x + Math.cos(angle) * def.patrolRadius;
      const targetZ = spot.z + Math.sin(angle) * def.patrolRadius;
      if (isSpotFree(targetX, targetZ, def.radius)) patrolPoints.push({ x: targetX, z: targetZ });
    }
    if (patrolPoints.length === 0) patrolPoints.push({ x: spot.x, z: spot.z });

    const enemy: EnemyEntity = {
      id: plan.id,
      kind: plan.kind,
      group: plan.group,
      def,
      entityId,
      respawnTimer: 0,
      x: spot.x,
      z: spot.z,
      y: root.position.y,
      homeX: spot.x,
      homeZ: spot.z,
      yaw: 0,
      hp: def.maxHp,
      state: 'idle',
      stateTime: 0,
      attackCooldown: 0.6 + Math.random() * 0.6,
      attackTimer: 0,
      staggerDuration: 0.25,
      knockVx: 0,
      knockVz: 0,
      aggro: false,
      alertFired: false,
      hitFlash: 0,
      charge: 0,
      stride: Math.random() * Math.PI * 2,
      moveBlend: 0,
      patrolPoints,
      patrolIndex: 0,
      waitTimer: 0.8 + Math.random() * 1.8,
      deadTimer: 0,
      visual,
      skin: null,
      root,
      hasFiredStrike: false,
      baseScale: root.scale.x,
      lodEnvelope: createLodEnvelope(),
      lodWantedVisible: true,
      shadowLod: createShadowLodController(root, ENEMY_SHADOW_LOD),
      light: visual.light ?? null,
    };
    ecs.addComponent(entityId, 'ai', { state: enemy.state, homeX: enemy.homeX, homeZ: enemy.homeZ });
    enemies.push(enemy);
  }

  for (const plan of ENEMY_SPAWN_PLAN) buildEnemy(plan);
  if (initialDefeated.length > 0) restoreDefeated(initialDefeated);

  function respawnEnemy(entity: EnemyEntity): void {
    const def = entity.def;
    entity.hp = def.maxHp;
    entity.state = 'idle';
    entity.stateTime = 0;
    entity.attackCooldown = 0.7 + Math.random() * 0.6;
    entity.attackTimer = 0;
    entity.staggerDuration = 0.25;
    entity.alertFired = false;
    entity.hasFiredStrike = false;
    entity.x = entity.homeX;
    entity.z = entity.homeZ;
    entity.y = walkableHeightAt(entity.homeX, entity.homeZ);
    entity.yaw = 0;
    entity.aggro = false;
    entity.hitFlash = 0;
    entity.charge = 0;
    entity.stride = Math.random() * Math.PI * 2;
    entity.moveBlend = 0;
    entity.waitTimer = 0.8 + Math.random() * 1.8;
    entity.patrolIndex = 0;
    entity.knockVx = 0;
    entity.knockVz = 0;
    entity.deadTimer = 0;
    entity.respawnTimer = 0;
    entity.lodWantedVisible = true;
    entity.lodEnvelope.snap(true);
    entity.root.scale.setScalar(entity.baseScale);
    entity.root.visible = true;
    entity.root.rotation.set(0, 0, 0);
    entity.root.position.set(entity.x, entity.y, entity.z);
    ecs.addComponent(entity.entityId, 'transform', { x: entity.x, y: entity.y, z: entity.z, yaw: 0 });
    ecs.addComponent(entity.entityId, 'health', { hp: entity.hp, maxHp: def.maxHp });
    ecs.addComponent(entity.entityId, 'ai', { state: entity.state, homeX: entity.homeX, homeZ: entity.homeZ });
    const initialRespawnInfo: EnemyVisualUpdate = {
      time: 0,
      dt: 0.016,
      moveBlend: 0,
      stride: 0,
      state: 'idle',
      stateTime: 0,
      windupTime: def.windupTime,
      recoverTime: def.recoverTime,
      staggerDuration: entity.staggerDuration,
      charge: 0,
      hitFlash: 0,
      deadTimer: 0,
    };
    if (entity.skin) entity.skin.update({ ...initialRespawnInfo, distance: 0 });
    else entity.visual.update(initialRespawnInfo);
    syncEnemyLight(entity, entity.lodWantedVisible);
  }

  function syncEnemyLight(entity: EnemyEntity, showVisual: boolean): void {
    const light = entity.light;
    if (!light) return;
    light.position.set(entity.x, entity.y + 1.56, entity.z);
    if (!showVisual) light.intensity = 0;
  }

  function resetEnemyEntity(entity: EnemyEntity): void {
    respawnEnemy(entity);
  }

  function updateEnemy(entity: EnemyEntity, dt: number, time: number, context: EnemyUpdateContext): void {
    const def = entity.def;
    const dxPlayer = context.playerX - entity.x;
    const dzPlayer = context.playerZ - entity.z;
    const distPlayer = Math.hypot(dxPlayer, dzPlayer);
    // Phase 05-A LOD (KI-32): hysteresis show/hide + smooth scale envelope +
    // shadow tiering replace the Phase 04-B hard 55 m visibility cut.
    entity.lodWantedVisible = nextHysteresisVisibility(
      entity.lodWantedVisible,
      distPlayer,
      ENEMY_LOD_HYSTERESIS,
    );
    const deadHidden = entity.state === 'dead' && entity.deadTimer >= 0.9;
    const showVisual = entity.lodEnvelope.update(dt, entity.lodWantedVisible && !deadHidden);
    entity.root.visible = showVisual;
    if (showVisual) {
      entity.root.scale.setScalar(entity.baseScale * entity.lodEnvelope.scale);
      entity.shadowLod.update(distPlayer);
    }
    const distHome = Math.hypot(entity.x - entity.homeX, entity.z - entity.homeZ);
    entity.stateTime += dt;
    entity.attackCooldown = Math.max(0, entity.attackCooldown - dt);
    entity.hitFlash = Math.max(0, entity.hitFlash - dt * 3.6);

    if (entity.state === 'dead') {
      entity.deadTimer += dt;
      entity.charge = 0;
      // Captain-only independent respawn; camp enemies revive via resetAll().
      if (def.respawnSeconds && entity.respawnTimer > 0) {
        entity.respawnTimer = Math.max(0, entity.respawnTimer - dt);
        if (entity.respawnTimer <= 0) {
          respawnEnemy(entity);
          return;
        }
      }
      entity.moveBlend = damp(entity.moveBlend, 0, 8, dt);
      if (entity.skin) {
        entity.skin.update({
          time,
          dt,
          moveBlend: entity.moveBlend,
          state: 'dead',
          stateTime: entity.stateTime,
          windupTime: def.windupTime,
          recoverTime: def.recoverTime,
          staggerDuration: entity.staggerDuration,
          charge: 0,
          hitFlash: entity.hitFlash,
          deadTimer: entity.deadTimer,
          distance: distPlayer,
        });
      } else {
        entity.visual.update({
          time,
          dt,
          moveBlend: entity.moveBlend,
          stride: entity.stride,
          state: 'dead',
          stateTime: entity.stateTime,
          windupTime: def.windupTime,
          recoverTime: def.recoverTime,
          staggerDuration: entity.staggerDuration,
          charge: 0,
          hitFlash: entity.hitFlash,
          deadTimer: entity.deadTimer,
        });
      }
      syncEnemyLight(entity, showVisual);
      return;
    }

    let moveX = 0;
    let moveZ = 0;
    let desiredYaw = entity.yaw;
    const towardPlayerYaw = Math.atan2(-dxPlayer, -dzPlayer);

    const alertNow = (): void => {
      if (entity.state === 'idle' || entity.state === 'patrol' || entity.state === 'return') {
        setState(entity, 'alert');
      }
    };

    switch (entity.state) {
      case 'idle': {
        if (entity.waitTimer > 0) {
          entity.waitTimer -= dt;
        } else if (entity.patrolPoints.length > 0) {
          entity.patrolIndex = (entity.patrolIndex + 1) % entity.patrolPoints.length;
          setState(entity, 'patrol');
        }
        if (distPlayer < def.aggroRange && distHome < def.leashRange) alertNow();
        break;
      }
      case 'patrol': {
        const point = entity.patrolPoints[entity.patrolIndex]!;
        const dx = point.x - entity.x;
        const dz = point.z - entity.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 0.45) {
          entity.waitTimer = 1.1 + Math.random() * 1.4;
          setState(entity, 'idle');
        } else {
          moveX = (dx / distance) * def.speed * 0.55;
          moveZ = (dz / distance) * def.speed * 0.55;
          desiredYaw = Math.atan2(-dx, -dz);
        }
        if (distPlayer < def.aggroRange && distHome < def.leashRange) alertNow();
        break;
      }
      case 'alert': {
        desiredYaw = towardPlayerYaw;
        if (!entity.alertFired && entity.stateTime >= 0.42) {
          entity.alertFired = true;
          setState(entity, 'chase');
          events.onAlert?.(snapshot(entity));
        }
        break;
      }
      case 'chase': {
        if (distPlayer > def.leashRange || distHome > def.leashRange + 2.5) {
          setState(entity, 'return');
          break;
        }
        if (distPlayer <= 0.001) {
          desiredYaw = entity.yaw;
          break;
        }
        desiredYaw = towardPlayerYaw;
        if (def.attackStyle === 'melee') {
          if (distPlayer > 1.72) {
            moveX = (dxPlayer / distPlayer) * def.speed;
            moveZ = (dzPlayer / distPlayer) * def.speed;
          } else if (entity.attackCooldown <= 0) {
            entity.hasFiredStrike = false;
            setState(entity, 'windup');
          }
        } else {
          if (distPlayer > def.attackRange) {
            moveX = (dxPlayer / distPlayer) * def.speed;
            moveZ = (dzPlayer / distPlayer) * def.speed;
          } else if (distPlayer < 4.4) {
            moveX = -(dxPlayer / distPlayer) * def.speed * 0.8;
            moveZ = -(dzPlayer / distPlayer) * def.speed * 0.8;
          } else if (entity.attackCooldown <= 0 && distPlayer <= def.attackRange + 1.2) {
            entity.hasFiredStrike = false;
            setState(entity, 'windup');
          } else {
            // Slow orbit strafing while waiting for cooldown.
            const side = entity.id.endsWith('1') ? 1 : -1;
            moveX = (-dzPlayer / distPlayer) * def.speed * 0.3 * side;
            moveZ = (dxPlayer / distPlayer) * def.speed * 0.3 * side;
          }
        }
        if (entity.attackCooldown > 0 && def.attackStyle === 'melee' && distPlayer < 2.6) {
          const side = 1;
          moveX = (-dzPlayer / Math.max(distPlayer, 0.01)) * def.speed * 0.25 * side;
          moveZ = (dxPlayer / Math.max(distPlayer, 0.01)) * def.speed * 0.25 * side;
        }
        break;
      }
      case 'windup': {
        const lockAt = def.windupTime * 0.68;
        if (entity.stateTime < lockAt) {
          desiredYaw = towardPlayerYaw;
          entity.yaw = dampAngle(entity.yaw, desiredYaw, 12, dt);
        }
        entity.charge = clamp(entity.stateTime / def.windupTime, 0, 1);
        if (entity.stateTime >= def.windupTime) {
          if (def.attackStyle === 'melee') {
            const verticalGap = Math.abs(context.playerY - entity.y);
            if (distPlayer <= def.attackRange + 0.55 && verticalGap < 1.45) {
              context.hitPlayer(def.damage, entity.x, entity.z, snapshot(entity));
            }
          } else {
            spawnProjectile(entity, context, time);
          }
          entity.charge = 0;
          entity.attackCooldown = def.attackCooldown;
          entity.attackTimer = def.recoverTime;
          setState(entity, 'recover');
        }
        break;
      }
      case 'recover': {
        if (entity.stateTime >= entity.attackTimer) {
          if (distPlayer < def.leashRange + 4 && distHome < def.leashRange + 2) setState(entity, 'chase');
          else setState(entity, 'return');
        }
        break;
      }
      case 'stagger': {
        if (entity.stateTime >= entity.staggerDuration) {
          setState(entity, 'chase');
        }
        break;
      }
      case 'return': {
        const dxHome = entity.homeX - entity.x;
        const dzHome = entity.homeZ - entity.z;
        const distHomeToTarget = Math.hypot(dxHome, dzHome);
        if (distHomeToTarget < 0.6) {
          entity.hp = def.maxHp;
          ecs.addComponent(entity.entityId, 'health', { hp: entity.hp, maxHp: def.maxHp });
          setState(entity, 'idle');
          entity.waitTimer = 1.5;
        } else {
          moveX = (dxHome / distHomeToTarget) * def.speed * 1.05;
          moveZ = (dzHome / distHomeToTarget) * def.speed * 1.05;
          desiredYaw = Math.atan2(-dxHome, -dzHome);
          entity.hp = Math.min(def.maxHp, entity.hp + 5 * dt);
        }
        if (distPlayer < def.aggroRange * 0.65 && distHome < def.leashRange * 0.7) {
          alertNow();
        }
        break;
      }
      default:
        break;
    }

    // Knockback decays quickly and is applied even while staggered.
    const knockSpeed = Math.hypot(entity.knockVx, entity.knockVz);
    if (knockSpeed > 0.05) {
      moveX += entity.knockVx;
      moveZ += entity.knockVz;
      const decay = Math.exp(-9 * dt);
      entity.knockVx *= decay;
      entity.knockVz *= decay;
    } else {
      entity.knockVx = 0;
      entity.knockVz = 0;
    }

    // Keep enemies from overlapping each other.
    for (const other of enemies) {
      if (other === entity || other.state === 'dead') continue;
      const dx = entity.x - other.x;
      const dz = entity.z - other.z;
      const distance = Math.hypot(dx, dz);
      const minimum = def.radius + other.def.radius + 0.05;
      if (distance > 0.001 && distance < minimum) {
        const push = ((minimum - distance) / distance) * 0.5;
        entity.x += dx * push;
        entity.z += dz * push;
      }
    }

    const moveLength = Math.hypot(moveX, moveZ);
    if (moveLength > 0.001) {
      let vx = moveX;
      let vz = moveZ;
      // Avoid walking into deep water.
      const probeX = entity.x + vx * dt * 3.2;
      const probeZ = entity.z + vz * dt * 3.2;
      if (waterDepthAt(probeX, probeZ) > 0.4) {
        vx = 0;
        vz = 0;
      }
      const resolved = resolveCircleMovementInBounds(entity.x, entity.z, vx * dt, vz * dt, def.radius, context.colliders, (x, z, radius) => {
        const projected = clampToPlayableRegion(x, z, radius);
        return { x: projected.x, z: projected.z, collided: projected.clamped };
      });
      entity.x = resolved.x;
      entity.z = resolved.z;
      entity.y = walkableHeightAt(entity.x, entity.z);
    }

    if (entity.state !== 'windup') {
      entity.yaw = dampAngle(entity.yaw, desiredYaw, entity.state === 'chase' ? 9 : 5, dt);
    }
    const velocity = moveLength > 0.001 ? 1 : 0;
    entity.moveBlend = damp(entity.moveBlend, velocity, 7, dt);
    if (velocity > 0) entity.stride += dt * (def.attackStyle === 'melee' ? 8.2 : 4.2);
    if (entity.state === 'windup' && entity.stateTime < 0.012) entity.hasFiredStrike = false;

    ecs.addComponent(entity.entityId, 'transform', { x: entity.x, y: entity.y, z: entity.z, yaw: entity.yaw });
    ecs.addComponent(entity.entityId, 'health', { hp: entity.hp, maxHp: def.maxHp });
    entity.root.position.set(entity.x, entity.y, entity.z);
    entity.root.rotation.y = entity.yaw;
    const visualInfo: EnemyVisualUpdate = {
      time,
      dt,
      moveBlend: entity.moveBlend,
      stride: entity.stride,
      state: entity.state,
      stateTime: entity.stateTime,
      windupTime: def.windupTime,
      recoverTime: def.recoverTime,
      staggerDuration: entity.staggerDuration,
      charge: entity.charge,
      hitFlash: entity.hitFlash,
      deadTimer: entity.deadTimer,
    };
    if (entity.skin) entity.skin.update({ ...visualInfo, distance: distPlayer });
    else entity.visual.update(enemyVisualUpdateFrom(visualInfo));
    syncEnemyLight(entity, showVisual);
  }

  function spawnProjectile(enemy: EnemyEntity, context: EnemyUpdateContext, time: number): void {
    const startX = enemy.x;
    const startY = enemy.y + 1.55;
    const startZ = enemy.z;
    const targetX = context.playerX;
    const targetY = context.playerY + 0.95;
    const targetZ = context.playerZ;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const dz = targetZ - startZ;
    const length = Math.hypot(dx, dy, dz) || 1;
    const speed = 10.5;
    const mesh = new THREE.Mesh(projectileGeometry, projectileMaterial);
    mesh.position.set(startX, startY, startZ);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: projectileGlowTexture,
        color: '#82f4e7',
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.scale.setScalar(1.1);
    mesh.add(glow);
    group.add(mesh);
    projectiles.push({
      mesh,
      glow,
      x: startX,
      y: startY,
      z: startZ,
      vx: (dx / length) * speed,
      vy: (dy / length) * speed,
      vz: (dz / length) * speed,
      life: 2.6,
      damage: enemy.def.damage,
      owner: snapshot(enemy),
    });
    void time;
  }

  function updateProjectiles(dt: number, context: EnemyUpdateContext): void {
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const projectile = projectiles[i]!;
      projectile.life -= dt;
      projectile.x += projectile.vx * dt;
      projectile.y += projectile.vy * dt;
      projectile.z += projectile.vz * dt;
      projectile.mesh.position.set(projectile.x, projectile.y, projectile.z);
      projectile.mesh.rotation.y += dt * 5;
      const dx = projectile.x - context.playerX;
      const dz = projectile.z - context.playerZ;
      const dy = projectile.y - (context.playerY + 0.95);
      const hitPlayer = Math.hypot(dx, dz) < 0.58 && Math.abs(dy) < 0.95;
      const hitGround = projectile.y <= walkableHeightAt(projectile.x, projectile.z) + 0.12;
      const expired = projectile.life <= 0;
      if (hitPlayer) {
        const result = context.hitPlayer(projectile.damage, projectile.x, projectile.z, projectile.owner);
        events.onProjectileImpact?.(result.applied, result.dodged);
        removeProjectile(i);
      } else if (hitGround || expired) {
        events.onProjectileImpact?.(false, false);
        removeProjectile(i);
      }
    }
  }

  function removeProjectile(index: number): void {
    const projectile = projectiles[index]!;
    group.remove(projectile.mesh);
    (projectile.glow.material as THREE.SpriteMaterial).dispose();
    projectiles.splice(index, 1);
  }

  function resetAll(includeCaptain = false): void {
    for (const enemy of enemies) {
      if (enemy.group === 'captain' && !includeCaptain) continue;
      resetEnemyEntity(enemy);
    }
    for (let i = projectiles.length - 1; i >= 0; i -= 1) removeProjectile(i);
    oldCampClearedNotified = false;
    wetlandCampClearedNotified = false;
  }

  function restoreDefeated(ids: readonly string[]): void {
    const defeated = new Set(ids);
    for (const enemy of enemies) {
      // Respawnable captain is never persisted as permanently dead; its
      // 120 s window is runtime state and the first-kill flag lives in wetland.
      if (enemy.group === 'captain') continue;
      if (!defeated.has(enemy.id)) continue;
      enemy.hp = 0;
      enemy.state = 'dead';
      enemy.deadTimer = 5;
      enemy.aggro = false;
      enemy.lodWantedVisible = false;
      enemy.lodEnvelope.snap(false);
      enemy.root.visible = false;
      ecs.addComponent(enemy.entityId, 'health', { hp: 0, maxHp: enemy.def.maxHp });
    }
    oldCampClearedNotified = areGroupMembersDead('old-camp');
    wetlandCampClearedNotified = areGroupMembersDead('wetland-camp');
  }

  function areGroupMembersDead(group: EnemyGroup): boolean {
    const members = enemies.filter((enemy) => enemy.group === group);
    return members.length > 0 && members.every((enemy) => enemy.state === 'dead');
  }

  function getAliveCount(): number {
    let count = 0;
    for (const enemy of enemies) {
      if (enemy.group === 'old-camp' && enemy.state !== 'dead') count += 1;
    }
    return count;
  }

  function notifyCampClearedIfNeeded(): void {
    if (!oldCampClearedNotified && areGroupMembersDead('old-camp')) {
      oldCampClearedNotified = true;
      events.onCampCleared?.('old-camp');
    }
    if (!wetlandCampClearedNotified && areGroupMembersDead('wetland-camp')) {
      wetlandCampClearedNotified = true;
      events.onCampCleared?.('wetland-camp');
    }
  }

  let mireSource: MireMarauderSource | null = null;
  const applyMireSkins = (enabled: boolean): void => {
    for (const entity of enemies) {
      if (entity.kind !== 'mire-marauder') continue;
      if (entity.skin) {
        entity.root.remove(entity.skin.root);
        entity.skin.dispose();
        entity.skin = null;
        for (const child of entity.root.children) child.visible = true;
      }
      if (enabled && mireSource) {
        const skin = createMireMarauderSkin(mireSource, mireVariantFor(entity.id));
        for (const child of entity.root.children) child.visible = false;
        entity.root.add(skin.root);
        entity.skin = skin;
      }
      entity.shadowLod.dispose();
      entity.shadowLod = createShadowLodController(entity.root, ENEMY_SHADOW_LOD);
    }
  };

  const system: EnemySystem = {
    group,
    update(dt, time, context) {
      const safeDt = Math.min(Math.max(dt, 0), 0.05);
      for (const enemy of enemies) updateEnemy(enemy, safeDt, time, context);
      updateProjectiles(safeDt, context);
      notifyCampClearedIfNeeded();
      ecs.update(safeDt);
    },
    applyPlayerHit(spec, player, attributes, rng = Math.random) {
      const candidates = enemies
        .filter((enemy) => enemy.state !== 'dead')
        .filter((enemy) =>
          isInsideAttackArc(player.x, player.z, player.yaw, enemy.x, enemy.z, spec.range, spec.arc, enemy.def.radius),
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z),
        );
      const maxTargets = spec.id === 'heavy' ? 3 : 2;
      const hits: PlayerHitInfo[] = [];
      for (const enemy of candidates.slice(0, maxTargets)) {
        const result = calculateDamage({
          attack: attributes.attack,
          defense: enemy.def.defense,
          power: spec.damageMultiplier,
          critChance: attributes.critChance,
          critMultiplier: attributes.critMultiplier,
          rng,
        });
        enemy.hp = Math.max(0, enemy.hp - result.amount);
        enemy.hitFlash = 1;
        enemy.attackCooldown = Math.max(enemy.attackCooldown, 0.35);
        const dx = enemy.x - player.x;
        const dz = enemy.z - player.z;
        const length = Math.hypot(dx, dz) || 1;
        enemy.knockVx += (dx / length) * spec.knockback * 2.4;
        enemy.knockVz += (dz / length) * spec.knockback * 2.4;
        enemy.aggro = true;
        enemy.charge = 0;
        enemy.root.visible = true;
        let killed = false;
        if (enemy.hp <= 0) {
          killed = true;
          enemy.hp = 0;
          enemy.state = 'dead';
          enemy.stateTime = 0;
          enemy.deadTimer = 0;
          enemy.respawnTimer = enemy.def.respawnSeconds ?? 0;
          events.onDefeated?.(snapshot(enemy));
          notifyCampClearedIfNeeded();
        } else {
          enemy.state = 'stagger';
          enemy.stateTime = 0;
          enemy.staggerDuration = 0.24 + spec.stagger * 0.35;
        }
        ecs.addComponent(enemy.entityId, 'health', { hp: enemy.hp, maxHp: enemy.def.maxHp });
        ecs.addComponent(enemy.entityId, 'ai', { state: enemy.state, homeX: enemy.homeX, homeZ: enemy.homeZ });
        hits.push({
          enemyId: enemy.id,
          name: enemy.def.name,
          damage: result.amount,
          critical: result.critical,
          killed,
          x: enemy.x,
          y: enemy.y + 1.55,
          z: enemy.z,
        });
      }
      return hits;
    },
    getEnemies() {
      return enemies.map(snapshot);
    },
    getNearestEnemy(x, z, maxDistance) {
      let best: EnemyEntity | null = null;
      let bestDistance = maxDistance;
      for (const enemy of enemies) {
        if (enemy.state === 'dead') continue;
        const distance = Math.hypot(enemy.x - x, enemy.z - z);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = enemy;
        }
      }
      return best ? snapshot(best) : null;
    },
    getThreatDistance(x, z, radius) {
      let best: number | null = null;
      for (const enemy of enemies) {
        if (enemy.state === 'dead') continue;
        const hostile =
          enemy.aggro ||
          enemy.state === 'alert' ||
          enemy.state === 'chase' ||
          enemy.state === 'windup' ||
          enemy.state === 'recover' ||
          enemy.state === 'stagger';
        if (!hostile) continue;
        const distance = Math.hypot(enemy.x - x, enemy.z - z);
        if (distance > radius) continue;
        if (best === null || distance < best) best = distance;
      }
      return best;
    },
    getLodStates() {
      return enemies.map((enemy) => ({
        id: enemy.id,
        visible: enemy.root.visible,
        scale: enemy.lodEnvelope.scale,
        wantedVisible: enemy.lodWantedVisible,
        shadowTier: enemy.shadowLod.tier,
      }));
    },
    getHudTarget(x, z) {
      let best: EnemyEntity | null = null;
      let bestScore = Infinity;
      for (const enemy of enemies) {
        if (enemy.state === 'dead') continue;
        const distance = Math.hypot(enemy.x - x, enemy.z - z);
        if (distance > 13) continue;
        if (!enemy.aggro && enemy.state !== 'alert' && enemy.state !== 'windup' && enemy.state !== 'stagger' && distance > 8.5) continue;
        const score = distance - (enemy.aggro ? 4 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = enemy;
        }
      }
      return best ? snapshot(best) : null;
    },
    getEnemyColliders() {
      const result: Collider[] = [];
      for (const enemy of enemies) {
        if (enemy.state === 'dead') continue;
        result.push({ kind: 'circle', x: enemy.x, z: enemy.z, radius: enemy.def.radius * 0.92 });
      }
      return result;
    },
    restoreDefeated(ids) {
      restoreDefeated(ids);
    },
    setCaptainRespawnRemaining(seconds) {
      for (const enemy of enemies) {
        if (enemy.group === 'captain' && enemy.state === 'dead') {
          enemy.respawnTimer = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
        }
      }
    },
    resetAll,
    getAliveCount,
    isCampCleared() {
      return oldCampClearedNotified || areGroupMembersDead('old-camp');
    },
    isWetlandCampCleared() {
      return wetlandCampClearedNotified || areGroupMembersDead('wetland-camp');
    },
    getEcsEntityCount() {
      return ecs.getEntityCount();
    },
    getProjectileCount() {
      return projectiles.length;
    },
    attachMireMarauderSource(source, enabled = true) {
      if (source) mireSource = source;
      applyMireSkins(Boolean(mireSource) && enabled);
    },
    getAssetStates() {
      return enemies.map((entity) => ({
        id: entity.id,
        kind: entity.kind,
        mode: entity.skin ? 'glb' as const : 'procedural' as const,
        activeClip: entity.skin ? entity.skin.activeClip : 'procedural',
        variant: entity.kind === 'mire-marauder' ? mireVariantFor(entity.id) : 'default' as const,
      }));
    },
  };

  return system;
}