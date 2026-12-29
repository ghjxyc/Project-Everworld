import { describe, expect, it } from 'vitest';
import {
  resolveCircleMovement,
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
});