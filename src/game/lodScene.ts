/**
 * Phase 05-A: scene-side LOD helpers (hysteresis + shadow tiering).
 * Keeps Three.js traversal out of the pure `lod.ts` math module.
 */

import type * as THREE from 'three';
import { createLodTierState, nextLodTier, type LodTier, type LodTierThresholds } from './lod';

export interface ShadowLodController {
  /** Current tier after the last update. */
  readonly tier: LodTier;
  /** Re-evaluates the shadow tier for `distance` and toggles castShadow on tagged meshes. */
  update(distance: number): LodTier;
  dispose(): void;
}

/**
 * Turns castShadow off for meshes that were originally shadow casters once the
 * object is beyond `reducedUntil`, and restores it when returning within
 * `fullUntil` (with `hysteresis`). Meshes that were never shadow casters are
 * ignored. Icons/sprites are skipped.
 */
export function createShadowLodController(
  root: THREE.Object3D,
  thresholds: LodTierThresholds = { fullUntil: 30, reducedUntil: 48, hysteresis: 4 },
): ShadowLodController {
  const casters: THREE.Mesh[] = [];
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh && mesh.castShadow) casters.push(mesh);
  });
  const state = createLodTierState();
  let current: LodTier = 'full';
  let applied: LodTier | null = null;
  return {
    get tier() {
      return current;
    },
    update(distance: number): LodTier {
      current = nextLodTier(state, distance, thresholds);
      if (current !== applied) {
        applied = current;
        const cast = current === 'full';
        for (const mesh of casters) mesh.castShadow = cast;
      }
      return current;
    },
    dispose() {
      for (const mesh of casters) mesh.castShadow = true;
    },
  };
}