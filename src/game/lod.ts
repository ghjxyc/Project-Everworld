/**
 * Phase 05-A: distance LOD helpers with hysteresis and smooth transitions
 * (addresses KI-32 — hard pop-in/pop-out at 55 m enemies / 58 m NPCs).
 *
 * Pure functions only: no Three.js dependency, directly unit-testable.
 * Scene code (enemySystem / npcSystem / nature) owns the mutable state and
 * calls these helpers once per frame / update.
 */

export interface VisibilityHysteresis {
  /** Distance at (or below) which a hidden visual becomes visible. */
  showDistance: number;
  /** Distance above which a visible visual is hidden. Must be > showDistance. */
  hideDistance: number;
}

export type LodTier = 'full' | 'reduced' | 'hidden';

export interface LodTierThresholds {
  /** Full detail while distance <= fullUntil. */
  fullUntil: number;
  /** Reduced detail between fullUntil and hiddenAfter. */
  reducedUntil: number;
  /** Hysteresis margin (metres) applied when returning to a closer tier. */
  hysteresis: number;
}

export interface LodTierState {
  tier: LodTier;
}

export function createLodTierState(): LodTierState {
  return { tier: 'full' };
}

/** Validates thresholds; throws RangeError so misconfiguration fails tests loudly. */
export function assertVisibilityHysteresis(gate: VisibilityHysteresis): void {
  if (!Number.isFinite(gate.showDistance) || !Number.isFinite(gate.hideDistance)) {
    throw new RangeError('visibility hysteresis distances must be finite');
  }
  if (gate.showDistance < 0 || gate.hideDistance <= gate.showDistance) {
    throw new RangeError('hideDistance must be greater than showDistance');
  }
}

/**
 * Next visibility boolean with hysteresis:
 * - hidden stays hidden until distance <= showDistance;
 * - visible stays visible until distance > hideDistance.
 */
export function nextHysteresisVisibility(
  wasVisible: boolean,
  distance: number,
  gate: VisibilityHysteresis,
): boolean {
  assertVisibilityHysteresis(gate);
  if (!Number.isFinite(distance)) return wasVisible;
  if (wasVisible) return distance <= gate.hideDistance;
  return distance <= gate.showDistance;
}

/**
 * Tiered LOD with separate enter/exit thresholds (hysteresis):
 * - full -> reduced when d > fullUntil; reduced -> full when d <= fullUntil - hysteresis
 * - reduced -> hidden when d > hiddenAfter; hidden -> reduced when d <= hiddenAfter - hysteresis
 */
export function nextLodTier(
  state: LodTierState,
  distance: number,
  thresholds: LodTierThresholds,
): LodTier {
  const { fullUntil, reducedUntil, hysteresis } = thresholds;
  const margin = Math.max(0, hysteresis);
  if (!Number.isFinite(distance)) return state.tier;
  let tier = state.tier;
  if (tier === 'full') {
    if (distance > fullUntil + margin) tier = 'reduced';
  } else if (tier === 'reduced') {
    if (distance > reducedUntil + margin) tier = 'hidden';
    else if (distance <= fullUntil - margin) tier = 'full';
  } else {
    if (distance <= reducedUntil - margin) tier = 'reduced';
  }
  state.tier = tier;
  return tier;
}

/**
 * Smooth scale-in / shrink-out envelope for LOD transitions (0..1).
 * Appear: eases from `appearStart` (e.g. 0.85) to 1 over `appearSeconds`.
 * Disappear: eases from 1 toward `appearStart` over `shrinkSeconds`, then the
 * caller hides the root once the tween reaches 0.
 */
export interface LodEnvelope {
  readonly scale: number;
  readonly visible: boolean;
  snap(isVisible: boolean): void;
  /**
   * Advances the envelope. Returns true while the root should stay visible.
   * When it returns false the caller hides the root; `scale` is then 0.
   */
  update(dt: number, wantVisible: boolean): boolean;
}

export function createLodEnvelope(hideScale = 0.82, appearSeconds = 0.28, shrinkSeconds = 0.2): LodEnvelope {
  let visible = true;
  let scale = 1;
  const appearRate = (1 - hideScale) / Math.max(0.02, appearSeconds);
  const shrinkRate = (1 - hideScale) / Math.max(0.02, shrinkSeconds);
  return {
    get scale(): number {
      return scale;
    },
    get visible(): boolean {
      return visible;
    },
    snap(isVisible: boolean): void {
      visible = isVisible;
      scale = isVisible ? 1 : 0;
    },
    update(dt: number, wantVisible: boolean): boolean {
      const step = Math.max(0, Number.isFinite(dt) ? dt : 0);
      if (wantVisible) {
        if (!visible) {
          visible = true;
          scale = hideScale;
        }
        if (scale < 1) scale = Math.min(1, scale + appearRate * step);
        return true;
      }
      if (!visible) {
        scale = 0;
        return false;
      }
      if (scale > hideScale) scale = Math.max(hideScale, scale - shrinkRate * step);
      if (scale <= hideScale + 1e-4) {
        visible = false;
        scale = 0;
        return false;
      }
      return true;
    },
  };
}