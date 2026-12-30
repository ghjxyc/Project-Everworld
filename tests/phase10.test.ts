import { describe, expect, it } from 'vitest';
import { frostveilWeatherAt, FROSTVEIL_WEATHER_SLOT_MINUTES } from '../src/game/frostveilWeather';

describe('Phase 10-B weather exposure and bloom guardrails', () => {
  it('calm weather uses neutral fog/exposure/bloom multipliers', () => {
    const calm = frostveilWeatherAt(1, 60);
    expect(calm.kind).toBe('calm');
    expect(calm.fogMultiplier).toBe(1);
    expect(calm.exposureMultiplier).toBe(1);
    expect(calm.bloomMultiplier).toBe(1);
  });

  it('cold-wind darkens exposure/bloom and keeps fog below the old 1.18 washout level', () => {
    const wind = frostveilWeatherAt(1, 600);
    expect(wind.kind).toBe('cold-wind');
    expect(wind.fogMultiplier).toBeGreaterThan(1);
    expect(wind.fogMultiplier).toBeLessThanOrEqual(1.1);
    expect(wind.exposureMultiplier).toBeLessThan(1);
    expect(wind.bloomMultiplier).toBeLessThan(1);
  });

  it('salt-dust caps fog at 1.24 and softens exposure/bloom without changing cycle order', () => {
    const dust = frostveilWeatherAt(3, 600);
    const wind = frostveilWeatherAt(1, 600);
    expect(dust.kind).toBe('salt-dust');
    expect(dust.fogMultiplier).toBeGreaterThan(wind.fogMultiplier);
    expect(dust.fogMultiplier).toBeLessThanOrEqual(1.24);
    expect(dust.exposureMultiplier).toBeLessThan(wind.exposureMultiplier);
    expect(dust.bloomMultiplier).toBeLessThan(wind.bloomMultiplier);
    expect(frostveilWeatherAt(3, 600)).toEqual(dust);
    expect(frostveilWeatherAt(3, 1000).kind).toBe('calm');
    for (let slot = 0; slot < 4; slot += 1) {
      const w = frostveilWeatherAt(4, slot * FROSTVEIL_WEATHER_SLOT_MINUTES + 1);
      expect(w.exposureMultiplier).toBeGreaterThan(0.8);
      expect(w.bloomMultiplier).toBeGreaterThan(0.6);
      expect(w.fogMultiplier).toBeLessThanOrEqual(1.24);
    }
  });
});