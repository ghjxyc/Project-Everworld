import * as THREE from 'three';
import { clamp, damp, smoothstep } from '../core/math';
import type { Collider } from '../core/collision';
import { terrainHeightAt } from './terrain';

export interface CameraController {
  camera: THREE.PerspectiveCamera;
  yaw: number;
  pitch: number;
  distance: number;
  applyLook(dx: number, dy: number): void;
  addZoom(delta: number): void;
  setDistance(distance: number): void;
  getForward(): THREE.Vector3;
  getRight(): THREE.Vector3;
  update(dt: number, target: THREE.Vector3, colliders: Collider[], immediate?: boolean): void;
  snap(): void;
  setView(yaw: number, pitch: number): void;
  /** Phase 07-D (KI-40): optional aim point used to widen the shoulder offset smoothly. */
  setFocusPoint(point: THREE.Vector3 | null): void;
  readonly shoulderOffset: number;
  /** Phase 08-B: 0..1 fraction of the requested boom that is unobstructed. */
  readonly occlusionRatio: number;
  /** Phase 08-B: true when a collider/terrain shortened the boom this frame. */
  readonly occluded: boolean;
  /**
   * EW-01: camera-only obstacles (tree canopies) checked by the boom probe in
   * addition to terrain and gameplay colliders. Never fed to movement code.
   */
  setObstacles(obstacles: readonly CanopyObstacle[]): void;
}

/**
 * EW-01: a camera-only canopy volume — a vertical stack of horizontal circles
 * sampled from the rendered tree geometry. `radii[i]` is the canopy radius at
 * height `baseY + i * stepY`; outside [baseY, baseY + (radii.length - 1) * stepY]
 * the canopy does not exist. Trees are InstancedMeshes and gameplay colliders
 * only cover the trunk, so this is what keeps the third-person boom outside
 * the crown.
 */
export interface CanopyObstacle {
  x: number;
  z: number;
  baseY: number;
  stepY: number;
  radii: readonly number[];
}

/** Horizontal canopy radius at world height `y` (0 when outside the canopy). */
export function canopyRadiusAt(obstacle: CanopyObstacle, y: number): number {
  const { radii, baseY, stepY } = obstacle;
  if (radii.length === 0 || stepY <= 0) return 0;
  const topIndex = radii.length - 1;
  const t = (y - baseY) / stepY;
  if (t < 0 || t > topIndex) return 0;
  if (topIndex === 0) return radii[0] ?? 0;
  const index = Math.min(topIndex - 1, Math.floor(t));
  const frac = t - index;
  return (radii[index] ?? 0) + ((radii[index + 1] ?? 0) - (radii[index] ?? 0)) * frac;
}

const SHOULDER_OFFSET = 0.56;
const SHOULDER_OCCLUSION_BOOST = 0.34;
const PIVOT_HEIGHT = 1.48;
const MIN_DISTANCE = 2.8;
const MAX_DISTANCE = 6.4;
const CAMERA_PROBE_RADIUS = 0.28;
const BOOM_STEPS = 26;

export interface BoomSample {
  allowed: number;
  blocked: boolean;
}

/**
 * Phase 08-B: swept-sphere equivalent for the third-person boom. Instead of a
 * zero-radius line test, each step probes a sphere of `radius` against terrain
 * and collider footprints (with 0.2 m clearance) so the lens cannot clip
 * walls/ridges between steps. Pure and unit-testable.
 */
export function sampleBoomOcclusion(
  pivot: THREE.Vector3 | { x: number; y: number; z: number },
  desired: THREE.Vector3 | { x: number; y: number; z: number },
  colliders: Collider[],
  radius = CAMERA_PROBE_RADIUS,
  steps = BOOM_STEPS,
  canopies: readonly CanopyObstacle[] = [],
): BoomSample {
  const clearance = 0.2 + radius;
  // EW-01: a canopy that already encloses the pivot cannot be escaped by
  // shortening the boom, so it is ignored for this frame (pulling the lens in
  // would only move it deeper or keep it inside the crown).
  const activeCanopies = canopies.length === 0
    ? canopies
    : canopies.filter((canopy) => {
        const canopyRadius = canopyRadiusAt(canopy, pivot.y);
        if (canopyRadius <= 0) return true;
        const dx = pivot.x - canopy.x;
        const dz = pivot.z - canopy.z;
        const reach = canopyRadius + clearance;
        return dx * dx + dz * dz >= reach * reach;
      });
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = pivot.x + (desired.x - pivot.x) * t;
    const y = pivot.y + (desired.y - pivot.y) * t;
    const z = pivot.z + (desired.z - pivot.z) * t;
    if (y < terrainHeightAt(x, z) + 0.42 + radius * 0.5) {
      return { allowed: Math.max(0.12, (i - 1) / steps), blocked: true };
    }
    if (hitsCameraObstacle(x, z, colliders, clearance)) {
      return { allowed: Math.max(0.12, (i - 1) / steps), blocked: true };
    }
    if (activeCanopies.length > 0 && hitsCanopy(x, y, z, activeCanopies, clearance)) {
      return { allowed: Math.max(0.12, (i - 1) / steps), blocked: true };
    }
  }
  return { allowed: 1, blocked: false };
}

function hitsCanopy(
  x: number,
  y: number,
  z: number,
  canopies: readonly CanopyObstacle[],
  clearance: number,
): boolean {
  for (const canopy of canopies) {
    const canopyRadius = canopyRadiusAt(canopy, y);
    if (canopyRadius <= 0) continue;
    const dx = x - canopy.x;
    const dz = z - canopy.z;
    const reach = canopyRadius + clearance;
    if (dx * dx + dz * dz < reach * reach) return true;
  }
  return false;
}

/**
 * Phase 07-D (KI-40): pure helper — widen the over-shoulder lateral offset when
 * an aim target (NPC/enemy) sits close to the camera forward axis ahead of the
 * player. Larger offset increases the angular separation between the player
 * silhouette and the farther target, keeping the shoulder style intact and
 * avoiding abrupt side swaps. Returns base 0.56..0.90.
 */
export function computeOcclusionShoulder(
  playerX: number,
  playerZ: number,
  forwardX: number,
  forwardZ: number,
  focusX: number,
  focusZ: number,
  base = SHOULDER_OFFSET,
): number {
  const dx = focusX - playerX;
  const dz = focusZ - playerZ;
  const dist = Math.hypot(dx, dz);
  if (!Number.isFinite(dist) || dist < 0.8 || dist > 12) return base;
  const forwardDist = dx * forwardX + dz * forwardZ;
  if (forwardDist <= 0.25) return base;
  const cosAngle = Math.max(-1, Math.min(1, forwardDist / dist));
  const angle = Math.acos(cosAngle);
  if (angle >= 0.5) return base;
  const angleWeight = 1 - smoothstep(0.1, 0.5, angle);
  const distWeight = 1 - smoothstep(4, 12, dist);
  return Math.round(Math.min(base + SHOULDER_OCCLUSION_BOOST, base + SHOULDER_OCCLUSION_BOOST * angleWeight * Math.max(0.35, distWeight)) * 1e6) / 1e6;
}

export function createThirdPersonCamera(): CameraController {
  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / Math.max(window.innerHeight, 1), 0.1, 460);
  camera.rotation.order = 'YXZ';

  let currentDistance = 4.35;
  let targetDistance = 4.35;
  const smoothedPivot = new THREE.Vector3();
  let hasPivot = false;
  const forward = new THREE.Vector3(0, 0, -1);
  const right = new THREE.Vector3(1, 0, 0);
  const pivot = new THREE.Vector3();
  const desired = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  let focusPoint: THREE.Vector3 | null = null;
  let currentShoulder = SHOULDER_OFFSET;
  let smoothedBoom = 1;
  let currentOcclusionRatio = 1;
  let currentOccluded = false;
  let canopyObstacles: readonly CanopyObstacle[] = [];

  const controller: CameraController = {
    camera,
    yaw: 0,
    pitch: 0.24,
    distance: 4.35,
    get shoulderOffset() {
      return currentShoulder;
    },
    get occlusionRatio() {
      return currentOcclusionRatio;
    },
    get occluded() {
      return currentOccluded;
    },
    setObstacles(obstacles) {
      canopyObstacles = obstacles;
    },
    setFocusPoint(point) {
      if (!point) {
        focusPoint = null;
        return;
      }
      if (!focusPoint) focusPoint = new THREE.Vector3();
      focusPoint.copy(point);
    },
    applyLook(dx, dy) {
      controller.yaw -= dx * 0.00235;
      controller.pitch = clamp(controller.pitch + dy * 0.00205, -0.2, 0.92);
    },
    addZoom(delta) {
      targetDistance = clamp(targetDistance + delta, MIN_DISTANCE, MAX_DISTANCE);
      controller.distance = targetDistance;
    },
    setDistance(distance) {
      targetDistance = clamp(distance, MIN_DISTANCE, MAX_DISTANCE);
      controller.distance = targetDistance;
      currentDistance = targetDistance;
    },
    getForward() {
      return forward.clone();
    },
    getRight() {
      return right.clone();
    },
    update(dt, target, colliders, immediate = false) {
      const yaw = controller.yaw;
      const pitch = controller.pitch;
      forward.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      right.set(Math.cos(yaw), 0, -Math.sin(yaw));

      let desiredShoulder = SHOULDER_OFFSET;
      if (focusPoint) {
        desiredShoulder = computeOcclusionShoulder(
          target.x,
          target.z,
          forward.x,
          forward.z,
          focusPoint.x,
          focusPoint.z,
          SHOULDER_OFFSET,
        );
      }
      currentShoulder = immediate || !hasPivot ? desiredShoulder : damp(currentShoulder, desiredShoulder, 7, dt);

      pivot.set(
        target.x + right.x * currentShoulder,
        target.y + PIVOT_HEIGHT,
        target.z + right.z * currentShoulder,
      );

      if (!hasPivot || immediate || smoothedPivot.distanceToSquared(pivot) > 64) {
        smoothedPivot.copy(pivot);
        hasPivot = true;
      } else {
        smoothedPivot.lerp(pivot, 1 - Math.exp(-26 * dt));
      }

      currentDistance = damp(currentDistance, targetDistance, 9, dt);

      const horizontal = Math.cos(pitch) * currentDistance;
      const vertical = Math.sin(pitch) * currentDistance;
      desired.copy(smoothedPivot);
      desired.addScaledVector(forward, -horizontal);
      desired.y += vertical;

      // Keep camera above terrain and above water surface.
      const groundY = Math.max(terrainHeightAt(desired.x, desired.z) + 0.52, 0.35);
      if (desired.y < groundY) desired.y = groundY;

      // Pull camera forward when a large obstacle or terrain blocks the boom.
      // Phase 08-B: swept-sphere probe + asymmetric smoothing — snap inward
      // quickly to never clip, recover outward gently to avoid camera pops.
      const sample = sampleBoomOcclusion(smoothedPivot, desired, colliders, CAMERA_PROBE_RADIUS, BOOM_STEPS, canopyObstacles);
      currentOcclusionRatio = sample.allowed;
      currentOccluded = sample.blocked;
      if (immediate || !hasPivot) {
        smoothedBoom = sample.allowed;
      } else if (sample.allowed < smoothedBoom) {
        smoothedBoom = Math.min(sample.allowed, damp(smoothedBoom, sample.allowed, 24, dt));
      } else {
        smoothedBoom = damp(smoothedBoom, sample.allowed, 4.5, dt);
      }
      const allowed = Math.min(sample.allowed, Math.max(0.12, smoothedBoom));
      if (allowed < 0.999) {
        const safeX = lerpNumber(smoothedPivot.x, desired.x, allowed);
        const safeZ = lerpNumber(smoothedPivot.z, desired.z, allowed);
        const safeY = Math.max(
          lerpNumber(smoothedPivot.y, desired.y, allowed),
          terrainHeightAt(safeX, safeZ) + 0.46,
        );
        desired.set(safeX, safeY, safeZ);
      }

      if (immediate || camera.position.distanceToSquared(desired) > 144) {
        camera.position.copy(desired);
      } else {
        camera.position.lerp(desired, 1 - Math.exp(-22 * dt));
        const minY = terrainHeightAt(camera.position.x, camera.position.z) + 0.4;
        if (camera.position.y < minY) camera.position.y = minY;
      }

      lookTarget.copy(smoothedPivot);
      lookTarget.addScaledVector(forward, 2.6);
      lookTarget.y += 0.12 - pitch * 0.42;
      camera.lookAt(lookTarget);
    },
    snap() {
      hasPivot = false;
    },
    setView(yaw, pitch) {
      controller.yaw = yaw;
      controller.pitch = clamp(pitch, -0.2, 0.92);
      hasPivot = false;
      smoothedBoom = 1;
      currentOcclusionRatio = 1;
      currentOccluded = false;
      currentDistance = targetDistance;
      currentShoulder = SHOULDER_OFFSET;
    },
  };

  // Initialize forward/right so first frame movement uses the right basis.
  forward.set(-Math.sin(controller.yaw), 0, -Math.cos(controller.yaw));
  right.set(Math.cos(controller.yaw), 0, -Math.sin(controller.yaw));
  return controller;
}

function lerpNumber(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function hitsCameraObstacle(x: number, z: number, colliders: Collider[], clearance = 0.22): boolean {
  for (const collider of colliders) {
    if (collider.kind === 'circle') {
      if (collider.radius < 0.58) continue;
      const dx = x - collider.x;
      const dz = z - collider.z;
      const r = collider.radius + clearance;
      if (dx * dx + dz * dz < r * r) return true;
    } else {
      const dx = Math.abs(x - collider.x);
      const dz = Math.abs(z - collider.z);
      if (dx < collider.halfX + clearance && dz < collider.halfZ + clearance) return true;
    }
  }
  return false;
}

// Exported for subtle camera shake or future cinematic interpolation.
export function easedAngleWeight(t: number): number {
  return smoothstep(0, 1, t);
}