/**
 * Phase 16-B: short camera impulses (hit/kill/hurt kicks) + boss-defeat
 * cinematic camera pose application. Impulses are additive, decay in a few
 * hundred ms and are applied AFTER cameraController.update() each frame so
 * they never fight the player's look/zoom or the boom collision solver.
 */
import * as THREE from 'three';
import type { BossCinematicCameraPose } from './combatPresentation';
import type { CameraKickSpec } from './combatPresentation';

export interface CameraImpulseSample {
  back: number;
  up: number;
  side: number;
  pitch: number;
  roll: number;
}

export interface CameraImpulseState {
  add(spec: CameraKickSpec, scale?: number): void;
  update(dt: number): void;
  sample(): CameraImpulseSample;
  isActive(): boolean;
  reset(): void;
}

interface ActiveKick {
  spec: CameraKickSpec;
  elapsed: number;
  scale: number;
}

const MAX_KICKS = 6;

export function createCameraImpulse(): CameraImpulseState {
  const kicks: ActiveKick[] = [];
  const out: CameraImpulseSample = { back: 0, up: 0, side: 0, pitch: 0, roll: 0 };

  return {
    add(spec, scale = 1) {
      if (!(spec.duration > 0) || scale === 0) return;
      if (spec.back === 0 && spec.up === 0 && spec.side === 0 && spec.pitch === 0 && spec.roll === 0) return;
      if (kicks.length >= MAX_KICKS) kicks.shift();
      kicks.push({ spec, elapsed: 0, scale });
    },
    update(dt) {
      if (!(dt > 0)) return;
      for (let i = kicks.length - 1; i >= 0; i -= 1) {
        const kick = kicks[i]!;
        kick.elapsed += dt;
        if (kick.elapsed >= kick.spec.duration) kicks.splice(i, 1);
      }
    },
    sample() {
      out.back = 0;
      out.up = 0;
      out.side = 0;
      out.pitch = 0;
      out.roll = 0;
      for (const kick of kicks) {
        const k = Math.min(1, Math.max(0, kick.elapsed / kick.spec.duration));
        // Quick attack, smooth power decay: sin(pi * (1-k)) shaped envelope x (1-k)^2.
        const envelope = Math.pow(1 - k, 2) * Math.sin(Math.min(1, k * 6) * Math.PI * 0.5);
        const w = envelope * kick.scale;
        out.back += kick.spec.back * w;
        out.up += kick.spec.up * w;
        out.side += kick.spec.side * w;
        out.pitch += kick.spec.pitch * w;
        out.roll += kick.spec.roll * w;
      }
      return out;
    },
    isActive() {
      return kicks.length > 0;
    },
    reset() {
      kicks.length = 0;
    },
  };
}

const tmpRight = new THREE.Vector3();
const tmpUp = new THREE.Vector3();
const tmpFwd = new THREE.Vector3();

/**
 * Apply the current impulse sample to the live camera AFTER the controller has
 * positioned and oriented it. Pure offsets: rotation yaw/pitch/roll are layered
 * on top of the lookAt result and reset next frame by cameraController.update().
 */
export function applyCameraImpulse(camera: THREE.PerspectiveCamera, sample: CameraImpulseSample): void {
  if (sample.back === 0 && sample.up === 0 && sample.side === 0 && sample.pitch === 0 && sample.roll === 0) return;
  camera.updateMatrixWorld();
  tmpRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  tmpUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  tmpFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
  camera.position.addScaledVector(tmpFwd, -sample.back);
  camera.position.addScaledVector(tmpUp, sample.up);
  camera.position.addScaledVector(tmpRight, sample.side);
  camera.rotateX(sample.pitch);
  camera.rotateY(sample.side * 0.6);
  camera.rotateZ(sample.roll);
}

export function applyBossCinematicPose(camera: THREE.PerspectiveCamera, pose: BossCinematicCameraPose): void {
  camera.position.set(pose.x, pose.y, pose.z);
  if (Math.abs(camera.fov - pose.fov) > 0.01) {
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
  }
  camera.lookAt(pose.lookX, pose.lookY, pose.lookZ);
}

export function restoreCameraFov(camera: THREE.PerspectiveCamera, fov: number): void {
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}
