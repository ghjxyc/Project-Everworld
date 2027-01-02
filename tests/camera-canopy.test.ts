import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { canopyRadiusAt, sampleBoomOcclusion, type CanopyObstacle } from '../src/game/camera';
import { measureCanopyProfile } from '../src/game/nature';
import { terrainHeightAt } from '../src/game/terrain';

describe('EW-01 camera canopy obstacles', () => {
  it('interpolates the canopy radius by height and is zero outside the crown', () => {
    const canopy: CanopyObstacle = {
      x: 0,
      z: 0,
      baseY: 2,
      stepY: 0.5,
      radii: [2.6, 2.2, 1.6, 1.0, 0.5, 0.15],
    };
    expect(canopyRadiusAt(canopy, 1.99)).toBe(0);
    expect(canopyRadiusAt(canopy, 2)).toBeCloseTo(2.6, 5);
    expect(canopyRadiusAt(canopy, 2.25)).toBeCloseTo(2.4, 5);
    expect(canopyRadiusAt(canopy, 4.25)).toBeCloseTo(0.325, 5);
    expect(canopyRadiusAt(canopy, 4.6)).toBe(0);
  });

  it('blocks the boom when a tree crown sits between the player and the lens', () => {
    const ground = terrainHeightAt(0, 0);
    const pivot = new THREE.Vector3(0, ground + 1.48, 0);
    const desired = new THREE.Vector3(0, ground + 1.48 + 1.05, -4.35);
    const canopy: CanopyObstacle = {
      x: 0,
      z: -2.2,
      baseY: ground + 2.0,
      stepY: 0.5,
      radii: [2.6, 2.2, 1.6, 1.0, 0.5, 0.15],
    };
    // Control: the exact same boom is clear without the crown (empty colliders).
    expect(sampleBoomOcclusion(pivot, desired, []).blocked).toBe(false);
    const blocked = sampleBoomOcclusion(pivot, desired, [], undefined, undefined, [canopy]);
    expect(blocked.blocked).toBe(true);
    expect(blocked.allowed).toBeLessThan(1);
    expect(blocked.allowed).toBeGreaterThan(0);
  });

  it('leaves the boom alone when the crown is away from the boom path', () => {
    const ground = terrainHeightAt(0, 0);
    const pivot = new THREE.Vector3(0, ground + 1.48, 0);
    const desired = new THREE.Vector3(0, ground + 1.48 + 1.05, -4.35);
    const sideCanopy: CanopyObstacle = {
      x: 9,
      z: -2.2,
      baseY: ground + 2.0,
      stepY: 0.5,
      radii: [2.6, 2.2, 1.6, 1.0, 0.5, 0.15],
    };
    const sample = sampleBoomOcclusion(pivot, desired, [], undefined, undefined, [sideCanopy]);
    expect(sample).toEqual({ allowed: 1, blocked: false });
  });

  it('ignores a crown that already encloses the pivot (pulling in cannot help)', () => {
    const pivot = new THREE.Vector3(10, 12, 10);
    // Canopy spans y 10.5..13 around the pivot at radius 3.
    const canopy: CanopyObstacle = {
      x: 10,
      z: 10,
      baseY: 10.5,
      stepY: 0.5,
      radii: [2.4, 2.6, 3.0, 2.8, 2.4, 2.0],
    };
    const desired = new THREE.Vector3(10, 13.5, 5.65);
    const sample = sampleBoomOcclusion(pivot, desired, [], undefined, undefined, [canopy]);
    expect(sample.blocked).toBe(false);
    expect(sample.allowed).toBe(1);
  });

  it('measures a crown profile from geometry instead of hard-coded radii', () => {
    const cone = new THREE.ConeGeometry(2.9, 2.4, 8, 1);
    cone.translate(0, 3.2, 0);
    const profile = measureCanopyProfile(cone);
    expect(profile.minY).toBeCloseTo(2.0, 5);
    expect(profile.maxY).toBeCloseTo(4.4, 5);
    expect(profile.radii).toHaveLength(6);
    expect(profile.radii[0]).toBeCloseTo(2.9, 5);
    expect(profile.radii[5]!).toBeLessThan(profile.radii[0]!);

    // Trunk-only geometry (below the crown cutoff) yields no canopy at all.
    const trunk = new THREE.CylinderGeometry(0.3, 0.4, 1.6, 6, 1);
    trunk.translate(0, 0.8, 0);
    expect(measureCanopyProfile(trunk).radii).toHaveLength(0);
  });
});
