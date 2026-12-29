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
}

const SHOULDER_OFFSET = 0.56;
const PIVOT_HEIGHT = 1.48;
const MIN_DISTANCE = 2.8;
const MAX_DISTANCE = 6.4;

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

  const controller: CameraController = {
    camera,
    yaw: 0,
    pitch: 0.24,
    distance: 4.35,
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

      pivot.set(
        target.x + right.x * SHOULDER_OFFSET,
        target.y + PIVOT_HEIGHT,
        target.z + right.z * SHOULDER_OFFSET,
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

      // Pull camera forward when a large obstacle blocks the boom.
      let allowed = 1;
      const steps = 26;
      for (let i = 3; i <= steps; i += 1) {
        const t = i / steps;
        const x = lerpNumber(smoothedPivot.x, desired.x, t);
        const y = lerpNumber(smoothedPivot.y, desired.y, t);
        const z = lerpNumber(smoothedPivot.z, desired.z, t);
        if (y < terrainHeightAt(x, z) + 0.42) {
          allowed = Math.max(0.12, (i - 1) / steps);
          break;
        }
        if (hitsCameraObstacle(x, z, colliders)) {
          allowed = Math.max(0.12, (i - 1) / steps);
          break;
        }
      }
      if (allowed < 1) {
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
      currentDistance = targetDistance;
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

function hitsCameraObstacle(x: number, z: number, colliders: Collider[]): boolean {
  for (const collider of colliders) {
    if (collider.kind === 'circle') {
      if (collider.radius < 0.58) continue;
      const dx = x - collider.x;
      const dz = z - collider.z;
      const r = collider.radius + 0.2;
      if (dx * dx + dz * dz < r * r) return true;
    } else {
      const dx = Math.abs(x - collider.x);
      const dz = Math.abs(z - collider.z);
      if (dx < collider.halfX + 0.2 && dz < collider.halfZ + 0.2) return true;
    }
  }
  return false;
}

// Exported for subtle camera shake or future cinematic interpolation.
export function easedAngleWeight(t: number): number {
  return smoothstep(0, 1, t);
}