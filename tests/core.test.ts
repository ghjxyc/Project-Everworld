import { describe, expect, it } from 'vitest';
import { createStore } from '../src/core/store';
import { EcsWorld } from '../src/core/ecs';
import {
  PLAYER_BASE_ATTRIBUTES,
  PLAYER_LIGHT_COMBO,
  calculateDamage,
  deriveAttributes,
  isInsideAttackArc,
  mitigateDamage,
} from '../src/core/combat';
import { PerformanceMonitor, percentile } from '../src/core/perf';

describe('createStore', () => {
  it('notifies subscribers with previous state and reason', () => {
    const store = createStore({ count: 0, label: 'a' });
    const seen: string[] = [];
    const unsubscribe = store.subscribe((state, previous, reason) => {
      seen.push(`${reason}:${previous.count}->${state.count}`);
    });
    store.setState((s) => ({ ...s, count: s.count + 1 }), 'inc');
    store.setState((s) => s, 'same');
    store.setState((s) => ({ ...s, count: s.count + 2 }), 'inc2');
    unsubscribe();
    store.setState((s) => ({ ...s, count: 99 }), 'ignored');
    expect(seen).toEqual(['inc:0->1', 'inc2:1->3']);
    expect(store.getState().count).toBe(99);
  });

  it('supports reset', () => {
    const store = createStore({ value: 1 });
    store.reset({ value: 5 }, 'reset');
    expect(store.getState().value).toBe(5);
  });
});

describe('EcsWorld', () => {
  it('creates, queries and destroys entities with components', () => {
    const world = new EcsWorld();
    const a = world.createEntity();
    const b = world.createEntity();
    world.addComponent(a, 'health', { hp: 10 });
    world.addComponent(a, 'transform', { x: 1, z: 2 });
    world.addComponent(b, 'health', { hp: 5 });
    expect(world.query('health')).toEqual([a, b]);
    expect(world.query('health', 'transform')).toEqual([a]);
    expect(world.getComponent<{ hp: number }>(a, 'health')?.hp).toBe(10);
    world.destroyEntity(a);
    expect(world.isAlive(a)).toBe(false);
    expect(world.query('health')).toEqual([b]);
    expect(world.getComponent(b, 'health')).toEqual({ hp: 5 });
  });

  it('runs registered systems and can remove them', () => {
    const world = new EcsWorld();
    let ticks = 0;
    const remove = world.addSystem((dt) => {
      ticks += dt;
    });
    world.update(0.5);
    world.update(0.25);
    remove();
    world.update(1);
    expect(ticks).toBe(0.75);
  });

  it('rejects adding components to unknown entities', () => {
    const world = new EcsWorld();
    expect(() => world.addComponent(42, 'health', { hp: 1 })).toThrow();
  });
});

describe('attribute and damage model', () => {
  it('derives flat and percent modifiers with clamps', () => {
    const derived = deriveAttributes(PLAYER_BASE_ATTRIBUTES, [
      { id: 'sword', stat: 'attack', mode: 'flat', value: 6 },
      { id: 'ring', stat: 'attack', mode: 'percent', value: 0.1 },
      { id: 'crit', stat: 'critChance', mode: 'flat', value: 2 },
    ]);
    expect(derived.attack).toBeCloseTo((18 + 6) * 1.1, 6);
    expect(derived.critChance).toBe(1);
    expect(derived.maxHp).toBe(120);
  });

  it('mitigates with diminishing returns and keeps a floor', () => {
    expect(mitigateDamage(100, 0)).toBe(100);
    expect(mitigateDamage(100, 10)).toBeCloseTo(100 * (100 / 140), 6);
    expect(mitigateDamage(100, 1_000_000)).toBe(1);
    expect(mitigateDamage(0, 10)).toBe(1);
  });

  it('computes deterministic critical and normal damage', () => {
    const crit = calculateDamage({
      attack: 20,
      defense: 10,
      power: 1.5,
      critChance: 1,
      critMultiplier: 2,
      rng: () => 0.5,
    });
    expect(crit.critical).toBe(true);
    expect(crit.raw).toBeCloseTo(60, 6);
    expect(crit.amount).toBe(Math.round(60 * (100 / 140)));

    const normal = calculateDamage({
      attack: 20,
      defense: 10,
      power: 1.5,
      critChance: 0,
      critMultiplier: 2,
      rng: () => 0.5,
    });
    expect(normal.critical).toBe(false);
    expect(normal.amount).toBe(Math.round(30 * (100 / 140)));
  });

  it('returns zero damage for non-positive attack or power', () => {
    const result = calculateDamage({
      attack: 0,
      defense: 0,
      power: 2,
      critChance: 1,
      critMultiplier: 2,
    });
    expect(result.amount).toBe(0);
  });

  it('checks melee arc around facing direction', () => {
    // yaw 0 faces -Z.
    expect(isInsideAttackArc(0, 0, 0, 0, -2, 2.8, 1.6)).toBe(true);
    expect(isInsideAttackArc(0, 0, 0, 0, 2, 2.8, 1.6)).toBe(false);
    expect(isInsideAttackArc(0, 0, 0, 6, 0, 2.8, 1.6)).toBe(false);
    expect(isInsideAttackArc(0, 0, 0, 0, -3.05, 2.8, 1.6, 0.45)).toBe(true);
    expect(PLAYER_LIGHT_COMBO).toHaveLength(3);
  });
});

describe('PerformanceMonitor', () => {
  it('computes percentile correctly', () => {
    expect(percentile([], 95)).toBe(0);
    expect(percentile([1, 2, 3, 4, 5], 50)).toBe(3);
    expect(percentile([5, 1, 3, 2, 4], 95)).toBe(5);
  });

  it('aggregates frame, CPU, render and heap metrics without a GPU context', () => {
    const monitor = new PerformanceMonitor(null);
    monitor.beginFrame(1000);
    monitor.beginFrame(1016);
    monitor.endFrame(16, 3, 2.5, { calls: 10, triangles: 2000, points: 1, geometries: 3, textures: 2 });
    monitor.beginFrame(1036);
    monitor.endFrame(20, 4, 3, { calls: 12, triangles: 2400, points: 1, geometries: 3, textures: 2 });
    monitor.setSceneLoadMs(321);

    const summary = monitor.getSummary();
    expect(summary.sampleCount).toBe(2);
    expect(summary.elapsedSeconds).toBeCloseTo(0.04, 6);
    expect(summary.frameMsAvg).toBe(18);
    expect(summary.frameMsP95).toBe(20);
    expect(summary.cpuFrameMsAvg).toBe(3.5);
    expect(summary.renderMsAvg).toBe(2.75);
    expect(summary.drawCalls).toBe(12);
    expect(summary.triangles).toBe(2400);
    expect(summary.sceneLoadMs).toBe(321);
    expect(summary.gpuFrameMs).toBeNull();
    expect(summary.gpuTimerSupported).toBe(false);
    expect(summary.gpuMemoryMb).toBeNull();
    expect(summary.notes.gpuMemory).toContain('null');

    monitor.resetSamples();
    const cleared = monitor.getSummary();
    expect(cleared.sampleCount).toBe(0);
    expect(cleared.frameMsAvg).toBe(0);
    expect(cleared.sceneLoadMs).toBe(321);
  });
});