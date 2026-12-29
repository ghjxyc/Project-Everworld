import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TIME_SCALE,
  INITIAL_WORLD_MINUTE,
  MINUTES_PER_DAY,
  REST_TIME_ADVANCE_MINUTES,
  advanceWorldTime,
  advanceWorldTimeByGameMinutes,
  createInitialWorldTime,
  formatWorldClock,
  getTimePhase,
  getTimePhaseLabel,
  normalizeMinuteOfDay,
  setWorldClock,
  setWorldTimeScale,
} from '../src/game/worldTime';

describe('world time core (Phase 03-C)', () => {
  it('starts at day 1, 17:30 dusk with configurable 30-minute-day baseline', () => {
    const time = createInitialWorldTime();
    expect(time.day).toBe(1);
    expect(time.minuteOfDay).toBe(INITIAL_WORLD_MINUTE);
    expect(time.timeScale).toBeCloseTo(DEFAULT_TIME_SCALE, 6);
    expect(DEFAULT_TIME_SCALE).toBeCloseTo(0.8, 6);
    expect(getTimePhase(time.minuteOfDay)).toBe('dusk');
    expect(formatWorldClock(time)).toEqual({
      time: '17:30',
      phaseLabel: '黄昏',
      label: '第 1 日 · 17:30 · 黄昏',
    });
  });

  it('advances purely from real seconds and handles day rollover exactly once', () => {
    const start = createInitialWorldTime();
    // 6 real minutes = 360 s => 288 game minutes => 22:18 same day.
    const later = advanceWorldTime(start, 360);
    expect(later.day).toBe(1);
    expect(later.minuteOfDay).toBeCloseTo(INITIAL_WORLD_MINUTE + 288, 5);
    // 9 real minutes total => 432 game minutes => 17:30 + 7:12 = day 2 00:42.
    const overnight = advanceWorldTime(start, 540);
    expect(overnight.day).toBe(2);
    expect(overnight.minuteOfDay).toBeCloseTo(42, 5);
  });

  it('advances 24 real hours (1800 s) into exactly one full game day without drift', () => {
    const start = createInitialWorldTime();
    const next = advanceWorldTime(start, 1800);
    expect(next.day).toBe(2);
    expect(next.minuteOfDay).toBeCloseTo(INITIAL_WORLD_MINUTE, 4);
  });

  it('ignores zero, negative and non-finite deltas to prevent duplicate ticks', () => {
    const start = createInitialWorldTime();
    expect(advanceWorldTime(start, 0)).toBe(start);
    expect(advanceWorldTime(start, -5)).toBe(start);
    expect(advanceWorldTime(start, Number.NaN)).toBe(start);
    expect(advanceWorldTime(start, Number.POSITIVE_INFINITY)).toBe(start);
  });

  it('clamps configurable timeScale and applies it consistently', () => {
    const base = createInitialWorldTime();
    const fast = setWorldTimeScale(base, 100);
    expect(fast.timeScale).toBe(10);
    const fastAdvance = advanceWorldTime(fast, 60);
    expect(fastAdvance.day).toBe(2);
    expect(fastAdvance.minuteOfDay).toBeCloseTo(210, 5);
    const slow = setWorldTimeScale(base, -3);
    expect(slow.timeScale).toBe(0.05);
    expect(setWorldTimeScale(base, Number.NaN)).toBe(base);
  });

  it('handles all time-phase boundaries explicitly', () => {
    expect(getTimePhase(299.9)).toBe('night');
    expect(getTimePhase(300)).toBe('dawn');
    expect(getTimePhase(419.9)).toBe('dawn');
    expect(getTimePhase(420)).toBe('day');
    expect(getTimePhase(1019.9)).toBe('day');
    expect(getTimePhase(1020)).toBe('dusk');
    expect(getTimePhase(1169.9)).toBe('dusk');
    expect(getTimePhase(1170)).toBe('night');
    expect(getTimePhase(0)).toBe('night');
    expect(getTimePhaseLabel(300)).toBe('黎明');
    expect(getTimePhaseLabel(600)).toBe('白昼');
    expect(getTimePhaseLabel(1100)).toBe('黄昏');
    expect(getTimePhaseLabel(1200)).toBe('夜晚');
  });

  it('normalizes wrapped and negative minute inputs', () => {
    expect(normalizeMinuteOfDay(-1)).toBe(MINUTES_PER_DAY - 1);
    expect(normalizeMinuteOfDay(MINUTES_PER_DAY + 15)).toBe(15);
    expect(normalizeMinuteOfDay(Number.NaN)).toBe(0);
  });

  it('rest completion advances exactly 2 game hours and can cross midnight into next day', () => {
    const late = setWorldClock(createInitialWorldTime(), 2, 23 * 60 + 15);
    const rested = advanceWorldTimeByGameMinutes(late, REST_TIME_ADVANCE_MINUTES);
    expect(rested.day).toBe(3);
    expect(rested.minuteOfDay).toBe(75);
    expect(rested.timeScale).toBe(late.timeScale);
    const partial = advanceWorldTimeByGameMinutes(createInitialWorldTime(), 0);
    expect(partial).toEqual(createInitialWorldTime());
  });

  it('supports deterministic QA time injection for day, minute and phase', () => {
    const injected = setWorldClock(createInitialWorldTime(), 4, 19 * 60 + 45);
    expect(injected.day).toBe(4);
    expect(injected.minuteOfDay).toBe(1185);
    expect(getTimePhase(injected.minuteOfDay)).toBe('night');
    const wrapped = setWorldClock(injected, 0, 1445);
    expect(wrapped.day).toBe(1);
    expect(wrapped.minuteOfDay).toBe(5);
  });

  it('formats midnight and single-digit minutes correctly', () => {
    const clock = formatWorldClock(setWorldClock(createInitialWorldTime(), 9, 7));
    expect(clock.time).toBe('00:07');
    expect(clock.label).toBe('第 9 日 · 00:07 · 夜晚');
  });
});