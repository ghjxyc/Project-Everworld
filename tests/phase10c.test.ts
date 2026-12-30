import { describe, expect, it } from 'vitest';
import { wetlandEcologyBudget } from '../src/game/nature';
import { frostveilWindAt } from '../src/game/frostveil';

describe('Phase 10-C world liveliness pure budgets', () => {
  it('wetland ecology scales fireflies and ripples across quality tiers', () => {
    const high = wetlandEcologyBudget(1, 0.8);
    const standard = wetlandEcologyBudget(0.66, 0.8);
    const low = wetlandEcologyBudget(0.45, 0.8);
    expect(high.fireflies).toBeGreaterThan(standard.fireflies);
    expect(standard.fireflies).toBeGreaterThan(low.fireflies);
    expect(high.ripples).toBeGreaterThanOrEqual(standard.ripples);
    expect(standard.ripples).toBeGreaterThanOrEqual(low.ripples);
    expect(low.ripples).toBeGreaterThanOrEqual(2);
  });

  it('fireflies stay hidden in daylight and fade in only after dusk', () => {
    const day = wetlandEcologyBudget(1, 0.1);
    const dusk = wetlandEcologyBudget(1, 0.4);
    expect(day.fireflies).toBe(0);
    expect(day.fireflyOpacity).toBe(0);
    expect(dusk.fireflies).toBeGreaterThan(0);
    expect(dusk.fireflyOpacity).toBeGreaterThan(0);
  });

  it('frostveil wind angle and gust are deterministic and bounded', () => {
    const a = frostveilWindAt(12.5);
    const b = frostveilWindAt(12.5);
    expect(a).toEqual(b);
    for (const t of [0, 15, 60, 180, 600]) {
      const w = frostveilWindAt(t);
      expect(w.gust).toBeGreaterThanOrEqual(0.45);
      expect(w.gust).toBeLessThanOrEqual(1.11);
      expect(w.angle).toBeGreaterThanOrEqual(-0.36);
      expect(w.angle).toBeLessThanOrEqual(0.72);
      expect(Math.hypot(w.dirX, w.dirZ)).toBeGreaterThan(0.5);
    }
  });
});