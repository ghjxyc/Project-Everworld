import { describe, expect, it } from 'vitest';
import {
  INTERACTION_BLOCK_SUFFIX,
  INTERACTION_POLICY,
  INTERACTION_THREAT_RADIUS,
  describeInteractionBlock,
  evaluateInteractionCombat,
  formatInteractionPrompt,
} from '../src/game/interactionRules';
import {
  createLodEnvelope,
  createLodTierState,
  nextHysteresisVisibility,
  nextLodTier,
} from '../src/game/lod';
import { createInteractionCandidate, resolveInteractionTarget, type InteractionKind } from '../src/game/interactables';

describe('Phase 05-A interaction combat rules (KI-33)', () => {
  const idleNoThreat = { playerPhase: 'idle' as const, threatDistance: null };

  it('allows every interaction kind when idle and not threatened', () => {
    for (const kind of Object.keys(INTERACTION_POLICY) as InteractionKind[]) {
      const result = evaluateInteractionCombat(kind, idleNoThreat);
      expect(result.allowed).toBe(true);
      expect(result.reason).toBeNull();
      expect(result.inCombatThreat).toBe(false);
    }
  });

  it('allows instant world actions and lore reading while an enemy threatens nearby', () => {
    const threat = { playerPhase: 'idle' as const, threatDistance: 4.2 };
    for (const kind of ['beacon', 'gate', 'lore'] as InteractionKind[]) {
      const result = evaluateInteractionCombat(kind, threat);
      expect(result.allowed).toBe(true);
      expect(result.reason).toBeNull();
      expect(result.inCombatThreat).toBe(true);
    }
  });

  it('blocks service interactions (npc/workbench/rest/resource/chest/ferry-lamp) under threat', () => {
    const threat = { playerPhase: 'idle' as const, threatDistance: 3.5 };
    for (const kind of ['npc', 'workbench', 'rest', 'resource', 'chest', 'ferry-lamp'] as InteractionKind[]) {
      const result = evaluateInteractionCombat(kind, threat);
      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('combat');
    }
  });

  it('treats threats just outside the radius as clear, and borderline distance as threat', () => {
    const outside = evaluateInteractionCombat('chest', {
      playerPhase: 'idle',
      threatDistance: INTERACTION_THREAT_RADIUS + 0.01,
    });
    expect(outside.allowed).toBe(true);
    expect(outside.inCombatThreat).toBe(false);
    const borderline = evaluateInteractionCombat('chest', {
      playerPhase: 'idle',
      threatDistance: INTERACTION_THREAT_RADIUS,
    });
    expect(borderline.allowed).toBe(false);
    expect(borderline.reason).toBe('combat');
  });

  it('blocks all interactions while the player is mid action or dead, even without threat', () => {
    for (const phase of ['attack', 'dodge', 'hurt'] as const) {
      for (const kind of ['beacon', 'lore', 'chest'] as InteractionKind[]) {
        const result = evaluateInteractionCombat(kind, { playerPhase: phase, threatDistance: null });
        expect(result.allowed).toBe(false);
        expect(result.reason).toBe('busy');
      }
    }
    const dead = evaluateInteractionCombat('beacon', { playerPhase: 'dead', threatDistance: null });
    expect(dead.allowed).toBe(false);
    expect(dead.reason).toBe('dead');
  });

  it('eventually allows service interactions again once threat clears and the player is idle', () => {
    expect(evaluateInteractionCombat('chest', { playerPhase: 'idle', threatDistance: 3 }).allowed).toBe(false);
    expect(evaluateInteractionCombat('chest', { playerPhase: 'idle', threatDistance: null }).allowed).toBe(true);
    expect(evaluateInteractionCombat('chest', { playerPhase: 'idle', threatDistance: 20 }).allowed).toBe(true);
  });

  it('formats the HUD prompt with the exact block suffix the executor enforces', () => {
    const blocked = evaluateInteractionCombat('chest', { playerPhase: 'idle', threatDistance: 2 });
    expect(formatInteractionPrompt('开启 · 营地旧箱', blocked)).toBe(
      `开启 · 营地旧箱${INTERACTION_BLOCK_SUFFIX.combat}`,
    );
    expect(formatInteractionPrompt('开启 · 营地旧箱', blocked)).toContain('战斗中不可用');
    const allowed = evaluateInteractionCombat('chest', idleNoThreat);
    expect(formatInteractionPrompt('开启 · 营地旧箱', allowed)).toBe('开启 · 营地旧箱');
    expect(describeInteractionBlock('combat')).toContain('战斗中无法');
    expect(describeInteractionBlock('busy')).toContain('动作');
    expect(describeInteractionBlock('dead')).toContain('倒地');
  });

  it('does not change distance/priority/id target resolution', () => {
    const candidates = [
      createInteractionCandidate({ kind: 'lore', id: 'lore-b', x: 0, z: 0, radius: 2, distance: 1.2, text: 'lore b' }),
      createInteractionCandidate({ kind: 'chest', id: 'chest-a', x: 0, z: 0, radius: 2, distance: 1.21, text: 'chest a' }),
      createInteractionCandidate({ kind: 'resource', id: 'node-c', x: 0, z: 0, radius: 2, distance: 0.4, text: 'node c' }),
    ];
    const resolved = resolveInteractionTarget(candidates);
    expect(resolved?.id).toBe('node-c');
    // Tie within 0.05 m: lower priority wins (lore 30 beats chest 40) regardless of combat state.
    const tie = resolveInteractionTarget([
      { ...candidates[0]!, distance: 1.2 },
      { ...candidates[1]!, distance: 1.21 },
    ]);
    expect(tie?.id).toBe('lore-b');
  });
});

describe('Phase 05-A LOD helpers (KI-32)', () => {
  it('keeps hysteresis: hidden objects only show at showDistance, visible only hide past hideDistance', () => {
    const gate = { showDistance: 48, hideDistance: 58 };
    expect(nextHysteresisVisibility(false, 52, gate)).toBe(false);
    expect(nextHysteresisVisibility(false, 47.9, gate)).toBe(true);
    expect(nextHysteresisVisibility(true, 57.9, gate)).toBe(true);
    expect(nextHysteresisVisibility(true, 58.1, gate)).toBe(false);
    // A wobble at the boundary never flips an object that is already visible/hidden.
    expect(nextHysteresisVisibility(true, 55, gate)).toBe(true);
    expect(nextHysteresisVisibility(false, 50, gate)).toBe(false);
  });

  it('rejects misconfigured hysteresis gates', () => {
    expect(() => nextHysteresisVisibility(false, 1, { showDistance: 60, hideDistance: 50 })).toThrow(RangeError);
  });

  it('tiered LOD transitions with separate enter/exit margins', () => {
    const thresholds = { fullUntil: 36, reducedUntil: 44, hysteresis: 0 };
    const state = createLodTierState();
    expect(nextLodTier(state, 10, thresholds)).toBe('full');
    expect(nextLodTier(state, 37, thresholds)).toBe('reduced');
    expect(nextLodTier(state, 40, thresholds)).toBe('reduced');
    expect(nextLodTier(state, 44.5, thresholds)).toBe('hidden');
    expect(nextLodTier(state, 44, thresholds)).toBe('reduced');
    expect(nextLodTier(state, 43.9, thresholds)).toBe('reduced');
    expect(nextLodTier(state, 36, thresholds)).toBe('full');
  });

  it('applies the hysteresis margin symmetrically on tier boundaries', () => {
    const thresholds = { fullUntil: 30, reducedUntil: 46, hysteresis: 4 };
    const state = createLodTierState();
    expect(nextLodTier(state, 30, thresholds)).toBe('full');
    expect(nextLodTier(state, 34, thresholds)).toBe('full');
    expect(nextLodTier(state, 34.1, thresholds)).toBe('reduced');
    expect(nextLodTier(state, 26.5, thresholds)).toBe('reduced');
    expect(nextLodTier(state, 26, thresholds)).toBe('full');
    expect(nextLodTier(state, 40, thresholds)).toBe('reduced');
    expect(nextLodTier(state, 50.1, thresholds)).toBe('hidden');
    expect(nextLodTier(state, 42.5, thresholds)).toBe('hidden');
    expect(nextLodTier(state, 41.9, thresholds)).toBe('reduced');
  });

  it('smooth envelope eases in/out and exposes a final hidden state', () => {
    const envelope = createLodEnvelope(0.82, 0.28, 0.2);
    expect(envelope.visible).toBe(true);
    expect(envelope.scale).toBe(1);
    // Shrink-out: visible for a few frames, then hidden at scale 0.
    expect(envelope.update(0.05, false)).toBe(true);
    expect(envelope.scale).toBeLessThan(1);
    expect(envelope.scale).toBeGreaterThanOrEqual(0.82);
    expect(envelope.update(5, false)).toBe(false);
    expect(envelope.visible).toBe(false);
    expect(envelope.scale).toBe(0);
    // Reappear starts at hideScale and eases back to 1.
    expect(envelope.update(0.01, true)).toBe(true);
    expect(envelope.scale).toBeGreaterThanOrEqual(0.82);
    expect(envelope.scale).toBeLessThan(1);
    expect(envelope.update(5, true)).toBe(true);
    expect(envelope.scale).toBe(1);
  });

  it('snap sets an immediate deterministic state (used on respawn/load)', () => {
    const envelope = createLodEnvelope();
    envelope.snap(false);
    expect(envelope.visible).toBe(false);
    expect(envelope.scale).toBe(0);
    envelope.snap(true);
    expect(envelope.visible).toBe(true);
    expect(envelope.scale).toBe(1);
  });
});