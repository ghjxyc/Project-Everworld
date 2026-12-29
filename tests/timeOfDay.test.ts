import { describe, expect, it } from 'vitest';
import { createDayNightSample, sampleDayNight } from '../src/game/timeOfDay';

const fields = [
  'sunIntensity',
  'hemiIntensity',
  'rimIntensity',
  'fogDensity',
  'exposure',
  'starIntensity',
  'moteIntensity',
  'lampFactor',
  'bloomStrength',
] as const;

describe('day/night environment sampling (Phase 03-C)', () => {
  it('preserves the established dusk palette at 17:30', () => {
    const sample = sampleDayNight(17 * 60 + 30);
    expect(sample.phase).toBe('dusk');
    expect(sample.topColor).toBe(0x17324a);
    expect(sample.horizonColor).toBe(0xefa56b);
    expect(sample.fogColor).toBe(0xc99067);
    expect(sample.sunIntensity).toBeCloseTo(3.6, 5);
    expect(sample.hemiIntensity).toBeCloseTo(1.45, 5);
    expect(sample.exposure).toBeCloseTo(1.06, 5);
    expect(sample.lampFactor).toBeCloseTo(0.55, 5);
    expect(sample.starIntensity).toBe(0);
  });

  it('produces distinct, physically plausible day, dusk and night samples', () => {
    const day = sampleDayNight(12 * 60);
    const dusk = sampleDayNight(17 * 60 + 30);
    const night = sampleDayNight(23 * 60);
    expect(day.phase).toBe('day');
    expect(night.phase).toBe('night');
    expect(day.sunIntensity).toBeGreaterThan(3);
    expect(day.sunIntensity).toBeGreaterThan(night.sunIntensity * 5);
    expect(day.hemiIntensity).toBeGreaterThan(dusk.hemiIntensity);
    expect(day.lampFactor).toBe(0);
    expect(day.starIntensity).toBe(0);
    expect(night.lampFactor).toBe(1);
    expect(night.starIntensity).toBeGreaterThan(0.7);
    expect(night.exposure).toBeLessThan(dusk.exposure);
    expect(night.sunDirectionY).toBeGreaterThan(0);
  });

  it('marks all four phases from the shared world-time boundaries', () => {
    expect(sampleDayNight(5 * 60 + 30).phase).toBe('dawn');
    expect(sampleDayNight(8 * 60).phase).toBe('day');
    expect(sampleDayNight(18 * 60).phase).toBe('dusk');
    expect(sampleDayNight(21 * 60).phase).toBe('night');
  });

  it('lamp factor is zero by day, warms before dusk, and reaches full at night', () => {
    expect(sampleDayNight(9 * 60).lampFactor).toBe(0);
    expect(sampleDayNight(15 * 60 + 30).lampFactor).toBeGreaterThan(0);
    expect(sampleDayNight(17 * 60 + 30).lampFactor).toBeGreaterThan(0.4);
    expect(sampleDayNight(19 * 60).lampFactor).toBeGreaterThan(0.8);
    expect(sampleDayNight(20 * 60 + 30).lampFactor).toBe(1);
  });

  it('stars fade in only after dusk and fade out by dawn', () => {
    const samples = [15 * 60, 17 * 60 + 30, 19 * 60, 20 * 60 + 30, 4 * 60, 5 * 60 + 30, 9 * 60].map((m) =>
      sampleDayNight(m),
    );
    expect(samples[0]!.starIntensity).toBe(0);
    expect(samples[1]!.starIntensity).toBe(0);
    expect(samples[2]!.starIntensity).toBeGreaterThan(0);
    expect(samples[3]!.starIntensity).toBeGreaterThan(samples[2]!.starIntensity);
    expect(samples[4]!.starIntensity).toBeGreaterThan(0.6);
    expect(samples[5]!.starIntensity).toBeLessThan(samples[4]!.starIntensity);
    expect(samples[6]!.starIntensity).toBe(0);
  });

  it('changes continuously minute-to-minute across the whole 24h cycle', () => {
    const previous = sampleDayNight(0);
    const maxJump: Record<string, number> = {};
    for (let minute = 1; minute <= 1440; minute += 1) {
      const current = sampleDayNight(minute % 1440);
      for (const field of fields) {
        const delta = Math.abs(current[field] - previous[field]);
        maxJump[field] = Math.max(maxJump[field] ?? 0, delta);
      }
      previous.sunDirectionX = current.sunDirectionX;
      previous.sunDirectionY = current.sunDirectionY;
      previous.sunDirectionZ = current.sunDirectionZ;
      previous.topColor = current.topColor;
      previous.horizonColor = current.horizonColor;
      previous.groundColor = current.groundColor;
      previous.fogColor = current.fogColor;
      previous.hemiSkyColor = current.hemiSkyColor;
      previous.hemiGroundColor = current.hemiGroundColor;
      previous.rimColor = current.rimColor;
      previous.sunColor = current.sunColor;
      previous.waterDeepColor = current.waterDeepColor;
      previous.waterShallowColor = current.waterShallowColor;
      previous.waterSkyColor = current.waterSkyColor;
      previous.moteTint = current.moteTint;
      previous.cloudShadowColor = current.cloudShadowColor;
      previous.cloudLitColor = current.cloudLitColor;
      for (const field of fields) previous[field] = current[field];
    }
    expect(maxJump.sunIntensity!).toBeLessThan(0.1);
    expect(maxJump.hemiIntensity!).toBeLessThan(0.05);
    expect(maxJump.exposure!).toBeLessThan(0.01);
    expect(maxJump.lampFactor!).toBeLessThan(0.02);
    expect(maxJump.starIntensity!).toBeLessThan(0.03);
    expect(maxJump.fogDensity!).toBeLessThan(0.0002);
  });

  it('has no discontinuity at midnight wrap-around', () => {
    const before = sampleDayNight(1439);
    const after = sampleDayNight(0);
    for (const field of fields) {
      expect(Math.abs(before[field] - after[field])).toBeLessThan(0.04);
    }
    expect(before.topColor).toBe(after.topColor);
    expect(before.fogColor).toBe(after.fogColor);
  });

  it('supports allocation-free sampling into a reusable target object', () => {
    const target = createDayNightSample();
    const returned = sampleDayNight(600, target);
    expect(returned).toBe(target);
    expect(target.phase).toBe('day');
    expect(target.sunIntensity).toBeGreaterThan(3);
    expect(Number.isInteger(target.topColor)).toBe(true);
    expect(target.exposure).toBeGreaterThan(0.7);
    expect(target.exposure).toBeLessThan(1.2);
  });

  it('clamps wrapped inputs and produces valid 24-bit colors', () => {
    const wrapped = sampleDayNight(1440 + 1050);
    const direct = sampleDayNight(1050);
    expect(wrapped.topColor).toBe(direct.topColor);
    expect(wrapped.phase).toBe(direct.phase);
    for (let minute = 0; minute < 1440; minute += 37) {
      const sample = sampleDayNight(minute);
      for (const key of [
        'topColor',
        'horizonColor',
        'groundColor',
        'fogColor',
        'sunColor',
        'waterDeepColor',
        'waterShallowColor',
        'waterSkyColor',
        'moteTint',
      ] as const) {
        expect(sample[key]).toBeGreaterThanOrEqual(0);
        expect(sample[key]).toBeLessThanOrEqual(0xffffff);
      }
    }
  });
});