import { getTimePhase, normalizeMinuteOfDay, type TimePhase } from './worldTime';

/**
 * Continuous day/night environment sample. Every field is numeric so it can be
 * scaled by Three.js systems without allocating Color objects per frame.
 */
export interface DayNightSample {
  phase: TimePhase;
  sunDirectionX: number;
  sunDirectionY: number;
  sunDirectionZ: number;
  sunColor: number;
  topColor: number;
  horizonColor: number;
  groundColor: number;
  fogColor: number;
  cloudShadowColor: number;
  cloudLitColor: number;
  hemiSkyColor: number;
  hemiGroundColor: number;
  rimColor: number;
  waterDeepColor: number;
  waterShallowColor: number;
  waterSkyColor: number;
  moteTint: number;
  sunIntensity: number;
  hemiIntensity: number;
  rimIntensity: number;
  fogDensity: number;
  exposure: number;
  starIntensity: number;
  moteIntensity: number;
  lampFactor: number;
  bloomStrength: number;
}

interface EnvironmentKeyframe extends Omit<DayNightSample, 'phase'> {
  minute: number;
}

function hex(value: string): number {
  return Number.parseInt(value.replace('#', ''), 16);
}

const NIGHT_FIELDS = {
  sunDirectionX: 0.28,
  sunDirectionY: 0.55,
  sunDirectionZ: 0.55,
  sunColor: hex('#9db7e6'),
  topColor: hex('#060d1d'),
  horizonColor: hex('#16233b'),
  groundColor: hex('#0a111c'),
  fogColor: hex('#0d1726'),
  cloudShadowColor: hex('#0e1626'),
  cloudLitColor: hex('#2a3d5c'),
  hemiSkyColor: hex('#34496f'),
  hemiGroundColor: hex('#151b25'),
  rimColor: hex('#5a7bb5'),
  waterDeepColor: hex('#06131c'),
  waterShallowColor: hex('#17313f'),
  waterSkyColor: hex('#1e3556'),
  moteTint: hex('#b9d4ff'),
  sunIntensity: 0.34,
  hemiIntensity: 0.78,
  rimIntensity: 0.38,
  fogDensity: 0.0085,
  exposure: 0.84,
  starIntensity: 0.85,
  moteIntensity: 0.92,
  lampFactor: 1,
  bloomStrength: 0.42,
} as const;

const KEYFRAMES: readonly EnvironmentKeyframe[] = [
  {
    minute: 0,
    ...NIGHT_FIELDS,
  },
  {
    minute: 300,
    ...NIGHT_FIELDS,
    starIntensity: 0.62,
    lampFactor: 1,
    exposure: 0.88,
  },
  {
    minute: 375, // 06:15 dawn
    sunDirectionX: 0.62,
    sunDirectionY: 0.1,
    sunDirectionZ: -0.77,
    sunColor: hex('#ffcfad'),
    topColor: hex('#254b66'),
    horizonColor: hex('#ffb58f'),
    groundColor: hex('#6f4d4c'),
    fogColor: hex('#d59b88'),
    cloudShadowColor: hex('#4a4658'),
    cloudLitColor: hex('#ffd0ae'),
    hemiSkyColor: hex('#9bb8d8'),
    hemiGroundColor: hex('#433833'),
    rimColor: hex('#8c9fd0'),
    waterDeepColor: hex('#123842'),
    waterShallowColor: hex('#4e807d'),
    waterSkyColor: hex('#e7aa9a'),
    moteTint: hex('#ffe6c8'),
    sunIntensity: 1.65,
    hemiIntensity: 1.08,
    rimIntensity: 0.7,
    fogDensity: 0.0068,
    exposure: 0.98,
    starIntensity: 0.12,
    moteIntensity: 0.85,
    lampFactor: 0.4,
    bloomStrength: 0.3,
  },
  {
    minute: 540, // 09:00 day
    sunDirectionX: 0.45,
    sunDirectionY: 0.7,
    sunDirectionZ: -0.55,
    sunColor: hex('#fff1d4'),
    topColor: hex('#2c6a9e'),
    horizonColor: hex('#a9d7e8'),
    groundColor: hex('#71806c'),
    fogColor: hex('#9fc4d0'),
    cloudShadowColor: hex('#7f93ad'),
    cloudLitColor: hex('#fff5e6'),
    hemiSkyColor: hex('#b7d9f0'),
    hemiGroundColor: hex('#5f5946'),
    rimColor: hex('#86b5da'),
    waterDeepColor: hex('#104657'),
    waterShallowColor: hex('#4fa4b0'),
    waterSkyColor: hex('#8fc4dc'),
    moteTint: hex('#fff4d8'),
    sunIntensity: 3.25,
    hemiIntensity: 1.55,
    rimIntensity: 0.95,
    fogDensity: 0.0042,
    exposure: 1.0,
    starIntensity: 0,
    moteIntensity: 0.55,
    lampFactor: 0,
    bloomStrength: 0.24,
  },
  {
    minute: 750, // 12:30 noon
    sunDirectionX: 0.16,
    sunDirectionY: 0.92,
    sunDirectionZ: -0.36,
    sunColor: hex('#fff6e2'),
    topColor: hex('#2f6fa3'),
    horizonColor: hex('#b6deeb'),
    groundColor: hex('#78856f'),
    fogColor: hex('#acd0da'),
    cloudShadowColor: hex('#8d9bb0'),
    cloudLitColor: hex('#ffffff'),
    hemiSkyColor: hex('#c2e0f4'),
    hemiGroundColor: hex('#655d48'),
    rimColor: hex('#8fbcdf'),
    waterDeepColor: hex('#114b5c'),
    waterShallowColor: hex('#56aab5'),
    waterSkyColor: hex('#9ccde2'),
    moteTint: hex('#fff7df'),
    sunIntensity: 3.45,
    hemiIntensity: 1.62,
    rimIntensity: 1.0,
    fogDensity: 0.0039,
    exposure: 1.01,
    starIntensity: 0,
    moteIntensity: 0.5,
    lampFactor: 0,
    bloomStrength: 0.22,
  },
  {
    minute: 930, // 15:30 late afternoon
    sunDirectionX: -0.05,
    sunDirectionY: 0.55,
    sunDirectionZ: -0.83,
    sunColor: hex('#ffe3ba'),
    topColor: hex('#285f86'),
    horizonColor: hex('#e2bd92'),
    groundColor: hex('#91745d'),
    fogColor: hex('#d3ae89'),
    cloudShadowColor: hex('#636780'),
    cloudLitColor: hex('#ffd4ad'),
    hemiSkyColor: hex('#adcbe0'),
    hemiGroundColor: hex('#594a3a'),
    rimColor: hex('#80aed6'),
    waterDeepColor: hex('#0d3f47'),
    waterShallowColor: hex('#4a908c'),
    waterSkyColor: hex('#dbb191'),
    moteTint: hex('#ffe8c3'),
    sunIntensity: 3.45,
    hemiIntensity: 1.5,
    rimIntensity: 0.9,
    fogDensity: 0.0049,
    exposure: 1.04,
    starIntensity: 0,
    moteIntensity: 0.85,
    lampFactor: 0.12,
    bloomStrength: 0.28,
  },
  {
    minute: 1050, // 17:30 dusk — matches the established Phase 02/03 look
    sunDirectionX: -0.42,
    sunDirectionY: 0.24,
    sunDirectionZ: -0.88,
    sunColor: hex('#ffd8a3'),
    topColor: hex('#17324a'),
    horizonColor: hex('#efa56b'),
    groundColor: hex('#b86d4e'),
    fogColor: hex('#c99067'),
    cloudShadowColor: hex('#3d4057'),
    cloudLitColor: hex('#ffab73'),
    hemiSkyColor: hex('#9ec7df'),
    hemiGroundColor: hex('#4b392b'),
    rimColor: hex('#76aede'),
    waterDeepColor: hex('#0b363c'),
    waterShallowColor: hex('#3f8b86'),
    waterSkyColor: hex('#f2b07b'),
    moteTint: hex('#ffdcae'),
    sunIntensity: 3.6,
    hemiIntensity: 1.45,
    rimIntensity: 0.85,
    fogDensity: 0.0058,
    exposure: 1.06,
    starIntensity: 0,
    moteIntensity: 1.0,
    lampFactor: 0.55,
    bloomStrength: 0.34,
  },
  {
    minute: 1140, // 19:00 twilight
    sunDirectionX: -0.34,
    sunDirectionY: 0.04,
    sunDirectionZ: -0.94,
    sunColor: hex('#d9a08d'),
    topColor: hex('#12233b'),
    horizonColor: hex('#c27a68'),
    groundColor: hex('#513c43'),
    fogColor: hex('#7f5e66'),
    cloudShadowColor: hex('#24293d'),
    cloudLitColor: hex('#9a6470'),
    hemiSkyColor: hex('#6e8eb0'),
    hemiGroundColor: hex('#342d35'),
    rimColor: hex('#6683b0'),
    waterDeepColor: hex('#08212b'),
    waterShallowColor: hex('#2b5660'),
    waterSkyColor: hex('#8e6c76'),
    moteTint: hex('#d0c9ff'),
    sunIntensity: 0.75,
    hemiIntensity: 0.98,
    rimIntensity: 0.55,
    fogDensity: 0.0072,
    exposure: 0.94,
    starIntensity: 0.35,
    moteIntensity: 1.12,
    lampFactor: 0.9,
    bloomStrength: 0.38,
  },
  {
    minute: 1230, // 20:30 night
    ...NIGHT_FIELDS,
  },
];

const SAMPLE_KEYS: readonly (keyof EnvironmentKeyframe)[] = [
  'sunDirectionX',
  'sunDirectionY',
  'sunDirectionZ',
  'sunColor',
  'topColor',
  'horizonColor',
  'groundColor',
  'fogColor',
  'cloudShadowColor',
  'cloudLitColor',
  'hemiSkyColor',
  'hemiGroundColor',
  'rimColor',
  'waterDeepColor',
  'waterShallowColor',
  'waterSkyColor',
  'moteTint',
  'sunIntensity',
  'hemiIntensity',
  'rimIntensity',
  'fogDensity',
  'exposure',
  'starIntensity',
  'moteIntensity',
  'lampFactor',
  'bloomStrength',
];

function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}

function lerpHex(from: number, to: number, t: number): number {
  const fromR = (from >> 16) & 0xff;
  const fromG = (from >> 8) & 0xff;
  const fromB = from & 0xff;
  const toR = (to >> 16) & 0xff;
  const toG = (to >> 8) & 0xff;
  const toB = to & 0xff;
  const r = Math.round(lerp(fromR, toR, t));
  const g = Math.round(lerp(fromG, toG, t));
  const b = Math.round(lerp(fromB, toB, t));
  return (r << 16) | (g << 8) | b;
}

const COLOR_KEYS = new Set<keyof EnvironmentKeyframe>([
  'sunColor',
  'topColor',
  'horizonColor',
  'groundColor',
  'fogColor',
  'cloudShadowColor',
  'cloudLitColor',
  'hemiSkyColor',
  'hemiGroundColor',
  'rimColor',
  'waterDeepColor',
  'waterShallowColor',
  'waterSkyColor',
  'moteTint',
]);

export function createDayNightSample(): DayNightSample {
  const sample = {} as DayNightSample;
  sampleDayNight(1050, sample);
  return sample;
}

/**
 * Pure, allocation-free (when `out` is provided) environment interpolation.
 * Color fields are packed sRGB hex numbers; values change continuously across
 * every phase boundary and across midnight.
 */
export function sampleDayNight(minuteOfDay: number, out?: DayNightSample): DayNightSample {
  const target = out ?? ({} as DayNightSample);
  const minute = normalizeMinuteOfDay(minuteOfDay);
  let from = KEYFRAMES[KEYFRAMES.length - 1]!;
  let to = KEYFRAMES[0]!;
  let fromMinute = from.minute - 1440;
  let toMinute = to.minute;

  for (let i = 0; i < KEYFRAMES.length; i += 1) {
    const current = KEYFRAMES[i]!;
    const next = KEYFRAMES[i + 1];
    const start = current.minute;
    const end = next ? next.minute : KEYFRAMES[0]!.minute + 1440;
    if (minute >= start && minute < end) {
      from = current;
      to = next ?? KEYFRAMES[0]!;
      fromMinute = start;
      toMinute = end;
      break;
    }
  }

  if (minute < KEYFRAMES[0]!.minute) {
    from = KEYFRAMES[KEYFRAMES.length - 1]!;
    to = KEYFRAMES[0]!;
    fromMinute = from.minute - 1440;
    toMinute = to.minute;
  }

  const rawT = (minute - fromMinute) / Math.max(1, toMinute - fromMinute);
  const t = rawT * rawT * (3 - 2 * rawT);
  for (const key of SAMPLE_KEYS) {
    const fromValue = from[key];
    const toValue = to[key];
    const value = COLOR_KEYS.has(key) ? lerpHex(fromValue, toValue, t) : lerp(fromValue, toValue, t);
    (target as unknown as Record<string, number>)[key] = value;
  }
  target.phase = getTimePhase(minute);
  return target;
}