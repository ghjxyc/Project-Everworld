import * as THREE from 'three';
import { clamp, damp, dampAngle } from '../core/math';
import { resolveCircleMovementInBounds, type Collider } from '../core/collision';
import { PLAYER_RADIUS } from './config';
import type { CharacterMotionState } from './character';
import {
  MAX_WADE_DEPTH,
  SPRINT_MAX_DEPTH,
  WADE_START_DEPTH,
  clampToPlayableRegion,
  walkableHeightAt,
  waterDepthAt,
  waterSpeedMultiplier,
} from './terrain';

const WALK_SPEED = 4.3;
const SPRINT_SPEED = 7.4;
const GRAVITY = 18.5;
const JUMP_SPEED = 6.3;
const STEP_HEIGHT = 0.52;
const SNAP_DOWN = 0.46;
const STAMINA_MAX = 100;

const projectPlayerBounds = (x: number, z: number, radius: number) => {
  const projected = clampToPlayableRegion(x, z, radius);
  return { x: projected.x, z: projected.z, collided: projected.clamped };
};

export interface PlayerMoveOverride {
  /** Multiplier applied to normal input speed (0 while dead/staggered). */
  speedScale?: number;
  /** Forces horizontal velocity for dodge rolls and attack lunges. */
  forcedVx?: number;
  forcedVz?: number;
  /** Prevents input from turning the character (dodge/attack facing lock). */
  lockFacing?: boolean;
}

export interface PlayerController {
  position: THREE.Vector3;
  facingYaw: number;
  verticalVelocity: number;
  grounded: boolean;
  speed: number;
  sprinting: boolean;
  moving: boolean;
  wading: boolean;
  stamina: number;
  maxStamina: number;
  exhausted: boolean;
  distanceTraveled: number;
  update(
    dt: number,
    axes: { x: number; z: number },
    sprintHeld: boolean,
    jumpRequested: boolean,
    cameraYaw: number,
    colliders: Collider[],
    override?: PlayerMoveOverride,
    /** Extra wading multiplier from proficiency milestones, applied after the depth formula. */
    wadingMultiplier?: number,
  ): void;
  spendStamina(amount: number): boolean;
  /** Phase 03-D: stamina ceiling follows derived attributes (growth/equipment). */
  setMaxStamina(value: number, grantDelta?: boolean): void;
  teleport(x: number, z: number, yaw?: number): void;
  placeAt(x: number, z: number, yaw: number): void;
  getMotionState(): CharacterMotionState;
}

export function createPlayer(startX: number, startZ: number, startYaw: number): PlayerController {
  const position = new THREE.Vector3(startX, walkableHeightAt(startX, startZ), startZ);
  const moveDir = new THREE.Vector3();

  const controller: PlayerController = {
    position,
    facingYaw: startYaw,
    verticalVelocity: 0,
    grounded: true,
    speed: 0,
    sprinting: false,
    moving: false,
    wading: false,
    stamina: STAMINA_MAX,
    maxStamina: STAMINA_MAX,
    exhausted: false,
    distanceTraveled: 0,

    update(dt, axes, sprintHeld, jumpRequested, cameraYaw, colliders, override, wadingMultiplier = 1) {
      const safeDt = Math.min(dt, 0.05);
      const speedScale = clamp(override?.speedScale ?? 1, 0, 1);
      const forced = override?.forcedVx !== undefined && override?.forcedVz !== undefined;
      const forwardX = -Math.sin(cameraYaw);
      const forwardZ = -Math.cos(cameraYaw);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);

      moveDir.set(
        forwardX * axes.z + rightX * axes.x,
        0,
        forwardZ * axes.z + rightZ * axes.x,
      );
      const inputMagnitude = forced ? 1 : Math.min(1, moveDir.length());
      if (inputMagnitude > 0.001 && !forced) moveDir.normalize();

      const depthAtCurrent = waterDepthAt(position.x, position.z);
      const speedMultiplier = waterSpeedMultiplier(depthAtCurrent) * (Number.isFinite(wadingMultiplier) ? wadingMultiplier : 1);
      const wantsSprint =
        !forced &&
        speedScale > 0.5 &&
        sprintHeld &&
        inputMagnitude > 0.1 &&
        !controller.exhausted &&
        controller.stamina > 0.5 &&
        depthAtCurrent < SPRINT_MAX_DEPTH;
      const targetSpeed = forced
        ? 1
        : (wantsSprint ? SPRINT_SPEED : WALK_SPEED) * inputMagnitude * speedMultiplier * speedScale;

      const acceleration = forced ? 32 : inputMagnitude > 0.01 ? 14 : 18;
      const targetVx = forced ? override!.forcedVx! : moveDir.x * targetSpeed;
      const targetVz = forced ? override!.forcedVz! : moveDir.z * targetSpeed;
      const velocityX = damp(horizontalVelocity.x, targetVx, acceleration, safeDt);
      const velocityZ = damp(horizontalVelocity.z, targetVz, acceleration, safeDt);
      horizontalVelocity.set(velocityX, 0, velocityZ);

      const oldX = position.x;
      const oldZ = position.z;
      const oldY = position.y;

      const result = resolveCircleMovementInBounds(
        oldX,
        oldZ,
        velocityX * safeDt,
        velocityZ * safeDt,
        PLAYER_RADIUS,
        colliders,
        projectPlayerBounds,
      );
      let nextX = result.x;
      let nextZ = result.z;

      if (waterDepthAt(nextX, nextZ) > MAX_WADE_DEPTH) {
        const xOnly = resolveCircleMovementInBounds(
          oldX,
          oldZ,
          velocityX * safeDt,
          0,
          PLAYER_RADIUS,
          colliders,
          projectPlayerBounds,
        );
        const zOnly = resolveCircleMovementInBounds(
          oldX,
          oldZ,
          0,
          velocityZ * safeDt,
          PLAYER_RADIUS,
          colliders,
          projectPlayerBounds,
        );
        if (waterDepthAt(xOnly.x, xOnly.z) <= MAX_WADE_DEPTH) {
          nextX = xOnly.x;
          nextZ = xOnly.z;
        } else if (waterDepthAt(zOnly.x, zOnly.z) <= MAX_WADE_DEPTH) {
          nextX = zOnly.x;
          nextZ = zOnly.z;
        } else {
          nextX = oldX;
          nextZ = oldZ;
        }
        horizontalVelocity.x *= 0.35;
        horizontalVelocity.z *= 0.35;
      }

      let candidateGround = walkableHeightAt(nextX, nextZ);

      if (controller.grounded) {
        if (candidateGround - oldY > STEP_HEIGHT) {
          // Too steep to step up: hold position unless moving away.
          nextX = oldX;
          nextZ = oldZ;
          candidateGround = walkableHeightAt(oldX, oldZ);
          horizontalVelocity.x *= 0.25;
          horizontalVelocity.z *= 0.25;
        }
      } else if (candidateGround > oldY + 0.22) {
        nextX = oldX;
        nextZ = oldZ;
        candidateGround = walkableHeightAt(oldX, oldZ);
      }

      position.x = nextX;
      position.z = nextZ;

      if (controller.grounded) {
        if (candidateGround >= oldY - SNAP_DOWN) {
          position.y = candidateGround;
        } else {
          controller.grounded = false;
          controller.verticalVelocity = 0;
        }
      }

      if (jumpRequested && controller.grounded && speedScale > 0.5 && !forced) {
        controller.grounded = false;
        controller.verticalVelocity = JUMP_SPEED;
        position.y += controller.verticalVelocity * safeDt;
      }

      if (!controller.grounded) {
        controller.verticalVelocity -= GRAVITY * safeDt;
        position.y += controller.verticalVelocity * safeDt;
        if (controller.verticalVelocity <= 0 && position.y <= candidateGround) {
          position.y = candidateGround;
          controller.verticalVelocity = 0;
          controller.grounded = true;
        }
      } else {
        controller.verticalVelocity = 0;
      }

      const movedX = position.x - oldX;
      const movedZ = position.z - oldZ;
      const movedDistance = Math.hypot(movedX, movedZ);
      const actualSpeed = safeDt > 0 ? movedDistance / safeDt : 0;
      controller.speed = damp(controller.speed, actualSpeed, 16, safeDt);
      controller.distanceTraveled += movedDistance;
      controller.moving = actualSpeed > 0.25 || inputMagnitude > 0.1;
      controller.sprinting = wantsSprint && actualSpeed > WALK_SPEED + 0.5;
      controller.wading = waterDepthAt(position.x, position.z) > WADE_START_DEPTH;

      if (controller.sprinting) {
        controller.stamina = Math.max(0, controller.stamina - 17 * safeDt);
      } else {
        controller.stamina = Math.min(controller.maxStamina, controller.stamina + 12.5 * safeDt);
      }
      if (controller.stamina <= 0.2) controller.exhausted = true;
      if (controller.exhausted && controller.stamina >= 26) controller.exhausted = false;

      if (inputMagnitude > 0.08 && controller.moving && !override?.lockFacing && speedScale > 0.25) {
        const desiredYaw = Math.atan2(-moveDir.x, -moveDir.z);
        const turnRate = controller.sprinting ? 14 : 12;
        controller.facingYaw = dampAngle(controller.facingYaw, desiredYaw, turnRate, safeDt);
      }
    },

    spendStamina(amount) {
      if (!Number.isFinite(amount) || amount <= 0) return true;
      if (controller.exhausted || controller.stamina < amount) return false;
      controller.stamina = Math.max(0, controller.stamina - amount);
      if (controller.stamina <= 0.2) controller.exhausted = true;
      return true;
    },

    setMaxStamina(value, grantDelta = true) {
      const next = Number.isFinite(value) ? Math.max(1, value) : STAMINA_MAX;
      const previous = controller.maxStamina;
      controller.maxStamina = next;
      if (grantDelta && next > previous) {
        controller.stamina = Math.min(next, controller.stamina + (next - previous));
      } else {
        controller.stamina = Math.min(next, controller.stamina);
      }
    },

    teleport(x, z, yaw) {
      position.x = x;
      position.z = z;
      position.y = walkableHeightAt(x, z);
      horizontalVelocity.set(0, 0, 0);
      controller.verticalVelocity = 0;
      controller.grounded = true;
      controller.speed = 0;
      controller.sprinting = false;
      controller.moving = false;
      if (yaw !== undefined) controller.facingYaw = yaw;
    },

    placeAt(x, z, yaw) {
      position.x = x;
      position.z = z;
      position.y = walkableHeightAt(x, z);
      horizontalVelocity.set(0, 0, 0);
      controller.verticalVelocity = 0;
      controller.grounded = true;
      controller.facingYaw = yaw;
    },

    getMotionState() {
      return {
        speed: controller.speed,
        verticalVelocity: controller.verticalVelocity,
        grounded: controller.grounded,
        sprinting: controller.sprinting,
        moving: controller.moving,
      };
    },
  };

  const horizontalVelocity = new THREE.Vector3();
  return controller;
}