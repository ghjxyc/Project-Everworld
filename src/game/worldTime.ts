import { clamp } from '../core/math';

export type TimePhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface WorldTimeState {
  /** In-game calendar day, starting at 1. */
  day: number;
  /** Fractional minutes elapsed since in-game midnight, in [0, 1440). */
  minuteOfDay: number;
  /** Game minutes advanced per real second. Configurable via config / QA. */
  timeScale: number;
}

export const MINUTES_PER_DAY = 1440;
export const SECONDS_PER_MINUTE = 60;

/**
 * Default pacing: 0.8 game minutes per real second => 1440 / 0.8 = 1800 real
 * seconds, i.e. one in-game day lasts 30 real minutes. This is the Phase 03-C
 * playtest baseline and intentionally lives in one configurable place.
 */
export const DEFAULT_TIME_SCALE = MINUTES_PER_DAY / 1800;
export const MIN_TIME_SCALE = 0.05;
export const MAX_TIME_SCALE = 10;
/** World clock starts at 17:30 dusk to preserve the established opening mood. */
export const INITIAL_WORLD_MINUTE = 17 * 60 + 30;
export const REST_TIME_ADVANCE_MINUTES = 120;
/** Phase 14-D: after the formal ending the world settles into a calm dawn. */
export const ENDING_DAWN_MINUTE = 5 * 60 + 40;

export const TIME_PHASE_BOUNDARIES = {
  dawn: 5 * 60,
  day: 7 * 60,
  dusk: 17 * 60,
  night: 19 * 60 + 30,
} as const;

export const TIME_PHASE_LABELS: Record<TimePhase, string> = {
  dawn: '黎明',
  day: '白昼',
  dusk: '黄昏',
  night: '夜晚',
};

export function createInitialWorldTime(): WorldTimeState {
  return {
    day: 1,
    minuteOfDay: INITIAL_WORLD_MINUTE,
    timeScale: DEFAULT_TIME_SCALE,
  };
}

export function normalizeMinuteOfDay(minute: number): number {
  if (!Number.isFinite(minute)) return 0;
  const wrapped = minute % MINUTES_PER_DAY;
  return wrapped < 0 ? wrapped + MINUTES_PER_DAY : wrapped;
}

export function getTimePhase(minuteOfDay: number): TimePhase {
  const minute = normalizeMinuteOfDay(minuteOfDay);
  if (minute >= TIME_PHASE_BOUNDARIES.dawn && minute < TIME_PHASE_BOUNDARIES.day) return 'dawn';
  if (minute >= TIME_PHASE_BOUNDARIES.day && minute < TIME_PHASE_BOUNDARIES.dusk) return 'day';
  if (minute >= TIME_PHASE_BOUNDARIES.dusk && minute < TIME_PHASE_BOUNDARIES.night) return 'dusk';
  return 'night';
}

export function getTimePhaseLabel(minuteOfDay: number): string {
  return TIME_PHASE_LABELS[getTimePhase(minuteOfDay)];
}

/**
 * Pure clock advance. `realDeltaSeconds` is wall-clock gameplay time (already
 * clamped by the frame loop); world time never reads Date.now(), so pausing
 * and refreshing can never cause hidden catch-up jumps.
 */
export function advanceWorldTime(state: WorldTimeState, realDeltaSeconds: number): WorldTimeState {
  if (!Number.isFinite(realDeltaSeconds) || realDeltaSeconds <= 0) return state;
  const scale = clamp(
    Number.isFinite(state.timeScale) ? state.timeScale : DEFAULT_TIME_SCALE,
    MIN_TIME_SCALE,
    MAX_TIME_SCALE,
  );
  const totalMinutes = state.minuteOfDay + realDeltaSeconds * scale;
  const daysPassed = Math.floor(totalMinutes / MINUTES_PER_DAY);
  return {
    day: state.day + daysPassed,
    minuteOfDay: normalizeMinuteOfDay(totalMinutes),
    timeScale: state.timeScale,
  };
}

export function advanceWorldTimeByGameMinutes(state: WorldTimeState, gameMinutes: number): WorldTimeState {
  if (!Number.isFinite(gameMinutes) || gameMinutes === 0) return state;
  const totalMinutes = state.minuteOfDay + gameMinutes;
  const daysPassed = Math.floor(totalMinutes / MINUTES_PER_DAY);
  return {
    day: state.day + daysPassed,
    minuteOfDay: normalizeMinuteOfDay(totalMinutes),
    timeScale: state.timeScale,
  };
}

/** QA / deterministic test hook: jumps to an exact day and minute. */
export function setWorldClock(state: WorldTimeState, day: number, minuteOfDay: number): WorldTimeState {
  return {
    day: Number.isFinite(day) ? Math.max(1, Math.floor(day)) : state.day,
    minuteOfDay: normalizeMinuteOfDay(minuteOfDay),
    timeScale: state.timeScale,
  };
}

export function setWorldTimeScale(state: WorldTimeState, timeScale: number): WorldTimeState {
  if (!Number.isFinite(timeScale)) return state;
  return { ...state, timeScale: clamp(timeScale, MIN_TIME_SCALE, MAX_TIME_SCALE) };
}

export function formatWorldClock(state: WorldTimeState): { time: string; label: string; phaseLabel: string } {
  const totalMinutes = Math.floor(normalizeMinuteOfDay(state.minuteOfDay));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const time = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  const phaseLabel = getTimePhaseLabel(state.minuteOfDay);
  return {
    time,
    phaseLabel,
    label: `第 ${state.day} 日 · ${time} · ${phaseLabel}`,
  };
}

export function getWorldTimeSignature(state: WorldTimeState): string {
  return `${state.day}:${state.minuteOfDay.toFixed(2)}`;
}