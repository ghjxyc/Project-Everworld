/**
 * Phase 09-C: lightweight deterministic Frostveil environment events.
 *
 * One event per 480 in-game minutes (8 in-game hours), selected from the
 * in-game day + slot. No persistence is required: the state is derived from
 * the world clock, so saving/loading or changing graphics quality can never
 * strand the environment mid-event. Events never damage the player.
 */
export type FrostveilWeatherKind = 'calm' | 'cold-wind' | 'salt-dust';

export interface FrostveilWeatherState {
  kind: FrostveilWeatherKind;
  label: string;
  detail: string;
  /** Multiplier applied to scene.fog.density while the Saltlands are active. */
  fogMultiplier: number;
  /** Phase 10-B: multiplier on tone-mapping exposure during this weather. */
  exposureMultiplier: number;
  /** Phase 10-B: multiplier on bloom strength during this weather. */
  bloomMultiplier: number;
  /** 0..1 audio wind/ambience intensity. */
  windStrength: number;
  /** 0..1 visual salt-dust particle intensity. */
  dustStrength: number;
  /** Deterministic slot identifier (day + 8h block). */
  slotId: string;
  /** Minutes remaining in this event slot. */
  minutesRemaining: number;
}

export const FROSTVEIL_WEATHER_SLOT_MINUTES = 480;

export function frostveilWeatherAt(day: number, minuteOfDay: number): FrostveilWeatherState {
  const safeDay = Number.isFinite(day) ? Math.max(1, Math.trunc(day)) : 1;
  const safeMinute = Number.isFinite(minuteOfDay) ? Math.max(0, Math.min(1439.999, minuteOfDay)) : 0;
  const slotIndex = Math.floor(safeMinute / FROSTVEIL_WEATHER_SLOT_MINUTES);
  const selector = (((safeDay + slotIndex) % 4) + 4) % 4;
  const remaining = Math.max(1, Math.round((slotIndex + 1) * FROSTVEIL_WEATHER_SLOT_MINUTES - safeMinute));
  const slotId = `d${safeDay}-s${slotIndex}`;
  if (selector === 0) {
    return {
      kind: 'salt-dust',
      label: '盐尘',
      detail: '细盐随风掠过盐镜，远景能见度下降；盐晶表面浮起一层微光。',
      fogMultiplier: 1.24,
      exposureMultiplier: 0.87,
      bloomMultiplier: 0.74,
      windStrength: 0.55,
      dustStrength: 1,
      slotId,
      minutesRemaining: remaining,
    };
  }
  if (selector === 2) {
    return {
      kind: 'cold-wind',
      label: '风寒',
      detail: '听风脊上的冷风变紧，远景雾气轻微加浓，风声压过纸页。',
      fogMultiplier: 1.08,
      exposureMultiplier: 0.9,
      bloomMultiplier: 0.82,
      windStrength: 1,
      dustStrength: 0,
      slotId,
      minutesRemaining: remaining,
    };
  }
  return {
    kind: 'calm',
    label: '风歇',
    detail: '盐原短暂平静，盐镜映着天光。',
    fogMultiplier: 1,
    exposureMultiplier: 1,
    bloomMultiplier: 1,
    windStrength: 0,
    dustStrength: 0,
    slotId,
    minutesRemaining: remaining,
  };
}