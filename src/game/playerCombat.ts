import { clamp, dampAngle } from '../core/math';
import {
  DODGE_SPEC,
  PLAYER_HEAVY_ATTACK,
  PLAYER_LIGHT_COMBO,
  type AttackSpec,
} from '../core/combat';
import type { CharacterActionState } from './character';

export type PlayerCombatPhase = 'idle' | 'attack' | 'dodge' | 'hurt' | 'dead';

export interface PlayerCombatTarget {
  x: number;
  z: number;
}

export interface PlayerCombatEvents {
  onAttackStart?: (spec: AttackSpec, comboIndex: number, heavy: boolean) => void;
  onAttackHit?: (spec: AttackSpec, comboIndex: number, heavy: boolean) => void;
  onDodge?: () => void;
  onStaminaDenied?: () => void;
  onHurt?: (amount: number, hpLeft: number) => void;
  onDeath?: () => void;
  onHpChanged?: (hp: number) => void;
}

export interface PlayerCombatFrame {
  phase: PlayerCombatPhase;
  speedScale: number;
  forcedVx?: number;
  forcedVz?: number;
  lockFacing: boolean;
  invulnerable: boolean;
  action: CharacterActionState | null;
  weaponDrawn: boolean;
}

export interface PlayerCombatController {
  hp: number;
  maxHp: number;
  phase: PlayerCombatPhase;
  attackSpec: AttackSpec | null;
  comboIndex: number;
  dodgeCount: number;
  attackCount: number;
  hitsLanded: number;
  getInvulnerable(): boolean;
  isBusy(): boolean;
  canAct(): boolean;
  requestLight(): void;
  requestHeavy(): void;
  requestDodge(): void;
  update(
    dt: number,
    options: {
      moveX: number;
      moveZ: number;
      facingYaw: number;
      playerX: number;
      playerZ: number;
      findSoftTarget?: () => PlayerCombatTarget | null;
      faceYaw?: (yaw: number) => void;
      spendStamina: (amount: number) => boolean;
    },
  ): PlayerCombatFrame;
  /** Enemy/projectile damage. Respects dodge i-frames and hurt grace. */
  takeDamage(amount: number, sourceX: number, sourceZ: number, playerX: number, playerZ: number): { applied: boolean; dodged: boolean };
  /** QA/debug damage path that ignores invulnerability. */
  forceDamage(amount: number): void;
  revive(hp?: number): void;
  /**
   * Phase 16-B: drop the current attack/dodge/hurt pose back to idle without touching HP.
   * Used when a boss-defeat cinematic takes over the frame so the blade is not left
   * frozen mid-swing for the length of the shot and control returns cleanly afterwards.
   */
  cancelAction(): void;
  refillHp(): void;
  setHp(hp: number): void;
  /** Adjusts max HP from derived attributes (equipment). Optionally heals the added delta. */
  setMaxHp(nextMaxHp: number, healDelta?: boolean): void;
  getAnimationAction(): CharacterActionState | null;
}

const COMBO_GRACE = 0.62;
const HURT_DURATION = 0.3;
const HURT_GRACE = 0.35;

export function createPlayerCombat(maxHp: number, events: PlayerCombatEvents, initialHp?: number): PlayerCombatController {
  let phase: PlayerCombatPhase = 'idle';
  let attackSpec: AttackSpec | null = null;
  let attackHeavy = false;
  let comboIndex = 0;
  let lastComboIndex = -1;
  let comboResetTimer = 0;
  let attackElapsed = 0;
  let hitDispatched = false;
  let queued: 'light' | 'heavy' | null = null;
  let attackFacing = 0;
  let dodgeElapsed = 0;
  let dodgeVx = 0;
  let dodgeVz = 0;
  let hurtElapsed = 0;
  let hurtGrace = 0;
  let knockX = 0;
  let knockZ = 0;
  let pendingLight = false;
  let pendingHeavy = false;
  let pendingDodge = false;
  let attackCount = 0;
  const hitsLanded = 0;
  let dodgeCount = 0;

  const controller: PlayerCombatController = {
    hp: clamp(initialHp ?? maxHp, 1, maxHp),
    maxHp,
    get phase() {
      return phase;
    },
    get attackSpec() {
      return attackSpec;
    },
    get comboIndex() {
      return comboIndex;
    },
    get dodgeCount() {
      return dodgeCount;
    },
    get attackCount() {
      return attackCount;
    },
    get hitsLanded() {
      return hitsLanded;
    },

    getInvulnerable() {
      if (phase === 'dead') return true;
      if (phase === 'dodge') {
        return dodgeElapsed >= DODGE_SPEC.invulnerableStart && dodgeElapsed <= DODGE_SPEC.invulnerableEnd;
      }
      return hurtGrace > 0;
    },

    isBusy() {
      return phase !== 'idle';
    },

    canAct() {
      return phase === 'idle' || (phase === 'attack' && attackSpec !== null && attackElapsed >= attackSpec.windup + attackSpec.active);
    },

    requestLight() {
      if (phase === 'dead' || phase === 'hurt') return;
      if (phase === 'dodge') return;
      if (phase === 'idle') {
        pendingLight = true;
        return;
      }
      if (attackSpec && attackElapsed >= attackSpec.windup) queued = 'light';
    },

    requestHeavy() {
      if (phase === 'dead' || phase === 'hurt' || phase === 'dodge') return;
      if (phase === 'idle') {
        pendingHeavy = true;
        return;
      }
      if (attackSpec && attackElapsed >= attackSpec.windup) queued = 'heavy';
    },

    requestDodge() {
      if (phase === 'dead' || phase === 'hurt' || phase === 'dodge') return;
      pendingDodge = true;
    },

    update(dt, options) {
      const safeDt = Math.min(Math.max(dt, 0), 0.05);
      if (comboResetTimer > 0) {
        comboResetTimer = Math.max(0, comboResetTimer - safeDt);
        if (comboResetTimer === 0) lastComboIndex = -1;
      }
      if (hurtGrace > 0) hurtGrace = Math.max(0, hurtGrace - safeDt);

      if (phase === 'idle') {
        if (pendingDodge) {
          pendingDodge = false;
          pendingLight = false;
          pendingHeavy = false;
          startDodge(options);
        } else if (pendingHeavy) {
          pendingHeavy = false;
          pendingLight = false;
          startAttack(PLAYER_HEAVY_ATTACK, 0, true, options);
        } else if (pendingLight) {
          pendingLight = false;
          const nextIndex = lastComboIndex >= 0 ? (lastComboIndex + 1) % PLAYER_LIGHT_COMBO.length : 0;
          startAttack(PLAYER_LIGHT_COMBO[nextIndex]!, nextIndex, false, options);
        }
      } else if (phase === 'attack' && attackSpec) {
        attackElapsed += safeDt;
        if (pendingDodge) {
          const spec = attackSpec;
          if (attackElapsed >= spec.windup + spec.active * 0.4) {
            pendingDodge = false;
            startDodge(options);
          } else {
            pendingDodge = false;
          }
        }
        if (phase === 'attack' && attackSpec) {
          const current = attackSpec;
          if (!hitDispatched && attackElapsed >= current.windup) {
            hitDispatched = true;
            events.onAttackHit?.(current, comboIndex, attackHeavy);
          }
          const activeEnd = current.windup + current.active;
          if (queued && attackElapsed >= activeEnd) {
            const next = queued;
            queued = null;
            if (next === 'heavy') {
              startAttack(PLAYER_HEAVY_ATTACK, 0, true, options);
            } else {
              const nextIndex = attackHeavy ? 0 : (comboIndex + 1) % PLAYER_LIGHT_COMBO.length;
              startAttack(PLAYER_LIGHT_COMBO[nextIndex]!, nextIndex, false, options);
            }
          }
          if (phase === 'attack' && attackSpec) {
            const spec = attackSpec;
            if (attackElapsed >= spec.windup + spec.active + spec.recovery) {
              phase = 'idle';
              attackSpec = null;
              comboTimerAfterAttack();
            }
          }
        }
      } else if (phase === 'dodge') {
        dodgeElapsed += safeDt;
        if (dodgeElapsed >= DODGE_SPEC.duration) {
          phase = 'idle';
        }
      } else if (phase === 'hurt') {
        hurtElapsed += safeDt;
        if (hurtElapsed >= HURT_DURATION) {
          phase = 'idle';
        }
      }

      const frame = buildFrame(options);
      if (phase !== 'attack' && phase !== 'dodge' && phase !== 'hurt' && phase !== 'dead') {
        pendingLight = false;
        pendingHeavy = false;
        pendingDodge = false;
      }
      return frame;
    },

    takeDamage(amount, sourceX, sourceZ, playerX, playerZ) {
      if (phase === 'dead') return { applied: false, dodged: false };
      const dodging = controller.getInvulnerable();
      if (dodging) return { applied: false, dodged: phase === 'dodge' };
      const safeAmount = Math.max(0, Math.round(amount));
      if (safeAmount <= 0) return { applied: false, dodged: false };
      controller.hp = Math.max(0, controller.hp - safeAmount);
      events.onHpChanged?.(controller.hp);
      const dx = playerX - sourceX;
      const dz = playerZ - sourceZ;
      const length = Math.hypot(dx, dz) || 1;
      knockX = (dx / length) * 6;
      knockZ = (dz / length) * 6;
      hurtElapsed = 0;
      hurtGrace = HURT_GRACE;
      attackSpec = null;
      queued = null;
      pendingLight = false;
      pendingHeavy = false;
      pendingDodge = false;
      hurtGrace = HURT_GRACE;
      if (controller.hp <= 0) {
        phase = 'dead';
        events.onHurt?.(safeAmount, 0);
        events.onDeath?.();
      } else {
        phase = 'hurt';
        events.onHurt?.(safeAmount, controller.hp);
      }
      return { applied: true, dodged: false };
    },

    forceDamage(amount) {
      if (phase === 'dead') return;
      controller.hp = Math.max(0, controller.hp - Math.max(0, Math.round(amount)));
      events.onHpChanged?.(controller.hp);
      events.onHurt?.(amount, controller.hp);
      attackSpec = null;
      queued = null;
      if (controller.hp <= 0) {
        phase = 'dead';
        events.onDeath?.();
      }
    },

    revive(hp) {
      controller.hp = clamp(hp ?? Math.round(controller.maxHp * 0.6), 1, controller.maxHp);
      events.onHpChanged?.(controller.hp);
      phase = 'idle';
      attackSpec = null;
      queued = null;
      pendingLight = false;
      pendingHeavy = false;
      pendingDodge = false;
      hurtGrace = 0.8;
    },

    cancelAction() {
      if (phase === 'dead') return;
      phase = 'idle';
      attackSpec = null;
      queued = null;
      pendingLight = false;
      pendingHeavy = false;
      pendingDodge = false;
      knockX = 0;
      knockZ = 0;
      comboIndex = 0;
      lastComboIndex = -1;
      comboResetTimer = 0;
    },

    refillHp() {
      controller.hp = controller.maxHp;
      events.onHpChanged?.(controller.hp);
    },

    setHp(hp) {
      controller.hp = clamp(Math.round(hp), 1, controller.maxHp);
      events.onHpChanged?.(controller.hp);
    },

    setMaxHp(nextMaxHp, healDelta = false) {
      const next = Math.max(1, Math.round(nextMaxHp));
      const previous = controller.maxHp;
      if (next === previous) return;
      controller.maxHp = next;
      if (healDelta && next > previous && controller.hp > 0) {
        controller.hp = Math.min(next, controller.hp + (next - previous));
      } else {
        controller.hp = Math.min(controller.hp, next);
      }
      events.onHpChanged?.(controller.hp);
    },

    getAnimationAction() {
      return buildAction();
    },
  };

  function comboTimerAfterAttack(): void {
    if (attackHeavy) {
      lastComboIndex = -1;
      comboResetTimer = 0;
    } else {
      lastComboIndex = comboIndex;
      comboResetTimer = COMBO_GRACE;
    }
    attackHeavy = false;
  }

  function faceTarget(options: Parameters<PlayerCombatController['update']>[1]): void {
    const target = options.findSoftTarget?.() ?? null;
    if (!target) {
      attackFacing = options.facingYaw;
      return;
    }
    const dx = target.x - options.playerX;
    const dz = target.z - options.playerZ;
    if (dx * dx + dz * dz > 4.2 * 4.2) {
      attackFacing = options.facingYaw;
      return;
    }
    attackFacing = Math.atan2(-dx, -dz);
    options.faceYaw?.(attackFacing);
  }

  function startAttack(
    spec: AttackSpec,
    index: number,
    heavy: boolean,
    options: Parameters<PlayerCombatController['update']>[1],
  ): void {
    if (!options.spendStamina(spec.staminaCost)) {
      events.onStaminaDenied?.();
      return;
    }
    faceTarget(options);
    phase = 'attack';
    attackSpec = spec;
    attackHeavy = heavy;
    comboIndex = index;
    attackElapsed = 0;
    hitDispatched = false;
    queued = null;
    attackCount += 1;
    events.onAttackStart?.(spec, index, heavy);
  }

  function startDodge(options: Parameters<PlayerCombatController['update']>[1]): void {
    if (!options.spendStamina(DODGE_SPEC.staminaCost)) {
      events.onStaminaDenied?.();
      return;
    }
    let dirX = options.moveX;
    let dirZ = options.moveZ;
    const length = Math.hypot(dirX, dirZ);
    if (length > 0.15) {
      dirX /= length;
      dirZ /= length;
    } else {
      dirX = -Math.sin(options.facingYaw);
      dirZ = -Math.cos(options.facingYaw);
    }
    phase = 'dodge';
    dodgeElapsed = 0;
    dodgeVx = dirX * DODGE_SPEC.speed;
    dodgeVz = dirZ * DODGE_SPEC.speed;
    dodgeCount += 1;
    const dodgeYaw = Math.atan2(-dirX, -dirZ);
    options.faceYaw?.(dodgeYaw);
    attackSpec = null;
    queued = null;
    lastComboIndex = -1;
    comboResetTimer = 0;
    events.onDodge?.();
  }

  function buildAction(): CharacterActionState | null {
    if (phase === 'attack' && attackSpec) {
      const total = attackSpec.windup + attackSpec.active + attackSpec.recovery;
      return {
        kind: attackHeavy ? 'heavy' : 'attack',
        progress: clamp(attackElapsed / total, 0, 1),
        comboIndex,
      };
    }
    if (phase === 'dodge') {
      return { kind: 'dodge', progress: clamp(dodgeElapsed / DODGE_SPEC.duration, 0, 1), comboIndex: 0 };
    }
    if (phase === 'hurt') {
      return { kind: 'hurt', progress: clamp(hurtElapsed / HURT_DURATION, 0, 1), comboIndex: 0 };
    }
    if (phase === 'dead') {
      return { kind: 'dead', progress: 1, comboIndex: 0 };
    }
    return null;
  }

  function buildFrame(options: Parameters<PlayerCombatController['update']>[1]): PlayerCombatFrame {
    const action = buildAction();
    const weaponDrawn = phase === 'attack' || phase === 'dodge' || phase === 'hurt' || comboResetTimer > 0.12;
    if (phase === 'dead') {
      return { phase, speedScale: 0, lockFacing: true, invulnerable: true, action, weaponDrawn: false };
    }
    if (phase === 'dodge') {
      return {
        phase,
        speedScale: 0,
        forcedVx: dodgeVx,
        forcedVz: dodgeVz,
        lockFacing: true,
        invulnerable: controller.getInvulnerable(),
        action,
        weaponDrawn: true,
      };
    }
    if (phase === 'hurt') {
      const decay = 1 - clamp(hurtElapsed / HURT_DURATION, 0, 1);
      return {
        phase,
        speedScale: 0,
        forcedVx: knockX * decay,
        forcedVz: knockZ * decay,
        lockFacing: true,
        invulnerable: hurtGrace > 0,
        action,
        weaponDrawn: false,
      };
    }
    if (phase === 'attack' && attackSpec) {
      const spec = attackSpec;
      const active = attackElapsed < spec.windup + spec.active;
      const facingX = -Math.sin(attackFacing || options.facingYaw);
      const facingZ = -Math.cos(attackFacing || options.facingYaw);
      const lungeDuration = spec.windup + spec.active * 0.65;
      const lungeSpeed = attackElapsed < lungeDuration ? spec.lunge / lungeDuration : 0;
      return {
        phase,
        speedScale: active ? 0.08 : 0.32,
        forcedVx: lungeSpeed > 0 ? facingX * lungeSpeed : undefined,
        forcedVz: lungeSpeed > 0 ? facingZ * lungeSpeed : undefined,
        lockFacing: true,
        invulnerable: false,
        action,
        weaponDrawn: true,
      };
    }
    return {
      phase,
      speedScale: 1,
      lockFacing: false,
      invulnerable: controller.getInvulnerable(),
      action,
      weaponDrawn,
    };
  }

  return controller;
}

/** Smoothly turns the character toward a soft-locked target. */
export function softAimYaw(currentYaw: number, dx: number, dz: number, dt: number): number {
  return dampAngle(currentYaw, Math.atan2(-dx, -dz), 28, Math.min(dt, 0.05));
}