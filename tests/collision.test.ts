import { describe, expect, it } from 'vitest';
import {
  resolveCircleMovement,
  resolveCircleMovementInBounds,
  type BoxCollider,
  type CircleCollider,
} from '../src/core/collision';

describe('resolveCircleMovement', () => {
  it('pushes the actor out of a circular collider', () => {
    const collider: CircleCollider = { kind: 'circle', x: 2, z: 0, radius: 1 };
    const result = resolveCircleMovement(0, 0, 1.2, 0, 0.5, [collider], 64);

    expect(result.collided).toBe(true);
    expect(result.x).toBeCloseTo(0.5, 5);
    expect(result.z).toBeCloseTo(0, 5);
  });

  it('keeps the actor outside a box while allowing movement along its side', () => {
    const box: BoxCollider = { kind: 'box', x: 0, z: 0, halfX: 2, halfZ: 2 };
    const result = resolveCircleMovement(2.4, -3, 0, 4.5, 0.5, [box], 64);

    expect(result.collided).toBe(true);
    expect(result.x).toBeCloseTo(2.5, 5);
    expect(result.z).toBeCloseTo(1.5, 5);
  });

  it('clamps movement to the playable world boundary', () => {
    const result = resolveCircleMovement(63, 0, 10, 0, 0.5, [], 64);

    expect(result.collided).toBe(true);
    expect(Math.hypot(result.x, result.z)).toBeLessThanOrEqual(63.5 + 1e-6);
  });

  it('does not report collision for unobstructed movement', () => {
    const result = resolveCircleMovement(0, 0, 1, 1, 0.5, [], 64);

    expect(result.collided).toBe(false);
    expect(result.x).toBeCloseTo(1, 6);
    expect(result.z).toBeCloseTo(1, 6);
  });

  it('supports a custom bounds projector for the union playable region', () => {
    // Min x = 0, max x = 20, z unconstrained: keep the body inside x∈[0,20].
    const projector = (x: number, z: number, radius: number) => {
      const clampedX = Math.max(radius, Math.min(20 - radius, x));
      return { x: clampedX, z, collided: clampedX !== x };
    };
    const blocked = resolveCircleMovementInBounds(5, 0, 25, 0, 0.5, [], projector);
    expect(blocked.collided).toBe(true);
    expect(blocked.x).toBeCloseTo(19.5, 6);
    expect(blocked.z).toBe(0);

    const inside = resolveCircleMovementInBounds(5, 0, 1, 0, 0.5, [], projector);
    expect(inside.collided).toBe(false);
    expect(inside.x).toBeCloseTo(6, 6);

    // Obstacle push-out near the boundary is re-projected so the boundary stays authoritative.
    const obstacle: CircleCollider = { kind: 'circle', x: 19.2, z: 0, radius: 0.6 };
    const pushed = resolveCircleMovementInBounds(19, 0, 0, 0, 0.5, [obstacle], projector);
    expect(pushed.collided).toBe(true);
    expect(pushed.x).toBeLessThanOrEqual(19.5 + 1e-6);
    expect(pushed.x).toBeGreaterThanOrEqual(0.5 - 1e-6);
  });
});