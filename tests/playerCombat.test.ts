import { describe, expect, it } from 'vitest';
import {
  DODGE_SPEC,
  PLAYER_HEAVY_ATTACK,
  PLAYER_LIGHT_COMBO,
  type AttackSpec,
} from '../src/core/combat';
import { createPlayerCombat, type PlayerCombatController } from '../src/game/playerCombat';

interface Harness {
  combat: PlayerCombatController;
  stamina: { value: number };
  events: {
    starts: Array<{ id: string; comboIndex: number; heavy: boolean }>;
    hits: string[];
    dodges: number;
    denied: number;
    hurts: number[];
    deaths: number;
    hpChanges: number[];
  };
  step: (dt: number, extra?: Partial<{ facingYaw: number; playerX: number; playerZ: number; moveX: number; moveZ: number }>) => ReturnType<PlayerCombatController['update']>;
}

function createHarness(maxHp = 120, initialHp?: number, initialStamina = 100): Harness {
  const stamina = { value: initialStamina };
  const events: Harness['events'] = {
    starts: [],
    hits: [],
    dodges: 0,
    denied: 0,
    hurts: [],
    deaths: 0,
    hpChanges: [],
  };
  const combat = createPlayerCombat(
    maxHp,
    {
      onAttackStart: (spec: AttackSpec, comboIndex, heavy) => {
        events.starts.push({ id: spec.id, comboIndex, heavy });
      },
      onAttackHit: (spec) => {
        events.hits.push(spec.id);
      },
      onDodge: () => {
        events.dodges += 1;
      },
      onStaminaDenied: () => {
        events.denied += 1;
      },
      onHurt: (amount) => {
        events.hurts.push(amount);
      },
      onDeath: () => {
        events.deaths += 1;
      },
      onHpChanged: (hp) => {
        events.hpChanges.push(hp);
      },
    },
    initialHp,
  );
  const step: Harness['step'] = (dt, extra = {}) =>
    combat.update(dt, {
      moveX: extra.moveX ?? 0,
      moveZ: extra.moveZ ?? 0,
      facingYaw: extra.facingYaw ?? 0,
      playerX: extra.playerX ?? 0,
      playerZ: extra.playerZ ?? 0,
      spendStamina: (amount) => {
        if (stamina.value < amount) return false;
        stamina.value -= amount;
        return true;
      },
    });
  return { combat, stamina, events, step };
}

describe('PlayerCombat', () => {
  it('starts idle, spends stamina and dispatches exactly one hit per light attack', () => {
    const h = createHarness();
    expect(h.combat.phase).toBe('idle');
    expect(h.combat.canAct()).toBe(true);

    h.combat.requestLight();
    const first = h.step(0.016);
    expect(first.phase).toBe('attack');
    expect(first.weaponDrawn).toBe(true);
    expect(first.action?.kind).toBe('attack');
    expect(h.combat.attackCount).toBe(1);
    expect(h.stamina.value).toBe(100 - PLAYER_LIGHT_COMBO[0]!.staminaCost);
    expect(h.events.starts).toHaveLength(1);
    expect(h.events.starts[0]).toEqual({ id: PLAYER_LIGHT_COMBO[0]!.id, comboIndex: 0, heavy: false });

    for (let i = 0; i < 40; i += 1) h.step(0.016);
    expect(h.events.hits).toEqual([PLAYER_LIGHT_COMBO[0]!.id]);
    expect(h.combat.phase).toBe('idle');
  });

  it('chains a three-hit light combo when the next input is queued during recovery', () => {
    const h = createHarness();
    h.combat.requestLight();
    h.step(0.016);
    for (let i = 0; i < 600; i += 1) {
      h.step(0.016);
      if (
        h.combat.phase === 'attack' &&
        h.combat.canAct() &&
        h.events.starts.length < PLAYER_LIGHT_COMBO.length
      ) {
        h.combat.requestLight();
      }
      if (h.events.starts.length >= PLAYER_LIGHT_COMBO.length && h.combat.phase === 'idle') break;
    }
    expect(h.events.starts.map((entry) => entry.comboIndex)).toEqual([0, 1, 2]);
    expect(h.events.starts.map((entry) => entry.id)).toEqual(PLAYER_LIGHT_COMBO.map((spec) => spec.id));
    expect(h.events.hits.length).toBeGreaterThanOrEqual(2);
  });

  it('uses the heavy attack spec and reports heavy=true', () => {
    const h = createHarness();
    h.combat.requestHeavy();
    const frame = h.step(0.016);
    expect(frame.action?.kind).toBe('heavy');
    expect(h.events.starts[0]).toEqual({ id: PLAYER_HEAVY_ATTACK.id, comboIndex: 0, heavy: true });
    expect(h.stamina.value).toBe(100 - PLAYER_HEAVY_ATTACK.staminaCost);
  });

  it('refuses to act and reports denial when stamina is insufficient', () => {
    const h = createHarness(120, undefined, 4);
    h.combat.requestLight();
    h.step(0.016);
    expect(h.combat.phase).toBe('idle');
    expect(h.combat.attackCount).toBe(0);
    expect(h.events.denied).toBe(1);
    expect(h.events.starts).toHaveLength(0);
  });

  it('dodges in the input direction with i-frames and a forced burst', () => {
    const h = createHarness();
    h.combat.requestDodge();
    const frame = h.step(0.016, { moveX: 1, moveZ: 0 });
    expect(frame.phase).toBe('dodge');
    expect(frame.forcedVx).toBeCloseTo(DODGE_SPEC.speed, 5);
    expect(frame.forcedVz).toBeCloseTo(0, 5);
    expect(h.combat.dodgeCount).toBe(1);
    expect(h.stamina.value).toBe(100 - DODGE_SPEC.staminaCost);
    // Move past the short start-up, then inside the invulnerable window.
    for (let i = 0; i < 3; i += 1) h.step(0.016);
    expect(h.combat.getInvulnerable()).toBe(true);
    const dodged = h.combat.takeDamage(20, 1, 0, 0, 0);
    expect(dodged).toEqual({ applied: false, dodged: true });
    expect(h.combat.hp).toBe(120);

    // Finish the roll; damage lands afterwards and knocks the player into hurt state.
    for (let i = 0; i < 40; i += 1) h.step(0.016);
    expect(h.combat.phase).toBe('idle');
    const hurt = h.combat.takeDamage(20, 1, 0, 0, 0);
    expect(hurt).toEqual({ applied: true, dodged: false });
    expect(h.combat.hp).toBeLessThan(120);
    expect(h.events.hurts).toHaveLength(1);
    const hurtFrame = h.step(0.016);
    expect(hurtFrame.phase).toBe('hurt');
    expect(hurtFrame.lockFacing).toBe(true);
  });

  it('enters dead state on lethal damage and revives with a chosen hp value', () => {
    const h = createHarness(80);
    h.combat.forceDamage(500);
    expect(h.combat.phase).toBe('dead');
    expect(h.combat.hp).toBe(0);
    expect(h.events.deaths).toBe(1);
    expect(h.combat.getInvulnerable()).toBe(true);
    expect(h.combat.takeDamage(10, 1, 0, 0, 0).applied).toBe(false);

    h.combat.revive(30);
    expect(h.combat.phase).toBe('idle');
    expect(h.combat.hp).toBe(30);
    const frame = h.step(0.016);
    expect(frame.phase).toBe('idle');
    expect(frame.invulnerable).toBe(true);
  });

  it('soft-locks toward the nearest target and reports facing', () => {
    const h = createHarness();
    let facedYaw = 0;
    h.combat.requestLight();
    h.combat.update(0.016, {
      moveX: 0,
      moveZ: 0,
      facingYaw: 0,
      playerX: 0,
      playerZ: 0,
      findSoftTarget: () => ({ x: 2, z: 0 }),
      faceYaw: (yaw) => {
        facedYaw = yaw;
      },
      spendStamina: () => true,
    });
    // Target is due east (+X); yaw convention: forward = (-sin(yaw), -cos(yaw)) => yaw = -PI/2.
    expect(facedYaw).toBeCloseTo(-Math.PI / 2, 4);
  });

  it('raises max HP with optional heal delta and clamps current HP when lowering', () => {
    const h = createHarness(120, 100);
    h.combat.setMaxHp(130, true);
    expect(h.combat.maxHp).toBe(130);
    expect(h.combat.hp).toBe(110);
    expect(h.events.hpChanges.at(-1)).toBe(110);
    h.combat.setMaxHp(120, false);
    expect(h.combat.maxHp).toBe(120);
    expect(h.combat.hp).toBe(110);
    h.combat.setHp(120);
    h.combat.setMaxHp(120, false);
    expect(h.combat.hp).toBe(120);
    h.combat.setHp(60);
    h.combat.setMaxHp(50, false);
    expect(h.combat.hp).toBe(50);
  });

  it('keeps a dead player at zero HP when max HP changes', () => {
    const h = createHarness(120, 100);
    h.combat.forceDamage(999);
    expect(h.combat.phase).toBe('dead');
    expect(h.combat.hp).toBe(0);
    h.combat.setMaxHp(130, true);
    expect(h.combat.hp).toBe(0);
    expect(h.combat.phase).toBe('dead');
  });
});