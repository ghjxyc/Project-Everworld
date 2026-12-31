/**
 * Phase 16-B: combat presentation planner (pure, unit-testable).
 *
 * Turns combat events into presentation specs: impact rings/motes, hit-stop,
 * camera kicks, per-enemy death styles and per-boss defeat cinematics, scaled
 * by the three existing quality profiles. app.ts/combatFx.ts only execute specs.
 */
import type { CombatQualityName } from './combatFx';

export type CombatRank = 'normal' | 'elite' | 'boss';
export type CombatFxTheme = 'moss' | 'mire' | 'frost' | 'star';
export type AttackKind = 'light' | 'heavy' | 'dodgeCounter';

export interface ThemePalette {
  primary: number;
  secondary: number;
  accent: number;
  css: string;
}

export const FX_PALETTES: Record<CombatFxTheme, ThemePalette> = {
  moss: { primary: 0x9fd36a, secondary: 0xd8e27a, accent: 0xfff2b0, css: '#c9e37a' },
  mire: { primary: 0x3f8f86, secondary: 0x7fe4d2, accent: 0xb9ffe9, css: '#7fe4d2' },
  frost: { primary: 0x8fd8ff, secondary: 0xd8f2ff, accent: 0xffffff, css: '#8fd8ff' },
  star: { primary: 0xffd27a, secondary: 0xffe9b8, accent: 0xfff6dc, css: '#ffd27a' },
};

export function themeForEnemy(kind: string, role?: CombatRank): CombatFxTheme {
  switch (kind) {
    case 'elite-grove':
    case 'elite-reed':
      return 'moss';
    case 'mire-marauder':
    case 'boss-mire':
      return 'mire';
    case 'sentinel':
    case 'elite-frost':
    case 'boss-frost':
      return 'frost';
    case 'sentinel-captain':
    case 'boss-gate':
      return 'star';
    case 'marauder':
    default:
      return role === 'boss' ? 'star' : 'moss';
  }
}

export function rankForEnemy(role?: string, kind?: string): CombatRank {
  if (role === 'boss') return 'boss';
  if (role === 'elite') return 'elite';
  if (kind && (kind.startsWith('boss-') || kind === 'mire-marauder' || kind === 'sentinel-captain')) {
    // Legacy wetland captains/marsh marauders are mini-boss-like fights; treat as elite.
    return kind.startsWith('boss-') ? 'boss' : 'elite';
  }
  return 'normal';
}

export interface QualityFxScale {
  quality: CombatQualityName;
  /** Multiplier applied to every particle count (rounded, min 1). */
  particleMultiplier: number;
  /** Whether hit rings / death shock rings are spawned. */
  rings: boolean;
  /** Whether directional impact slashes are spawned. */
  slashes: boolean;
  /** Multiplier for camera kick strength (0 disables kicks). */
  cameraKickScale: number;
  /** Multiplier for hit-stop duration (low quality keeps a tiny snap only). */
  hitStopScale: number;
  /** Boss defeat cinematic duration in seconds (0 = instant banner only). */
  bossCinematicSeconds: number;
  /** Cap on simultaneous live FX objects (pool size). */
  maxLiveFx: number;
  /** Maximum particles per single burst. */
  maxBurstParticles: number;
}

export function fxScaleForQuality(name: CombatQualityName): QualityFxScale {
  if (name === 'low') {
    return {
      quality: 'low',
      particleMultiplier: 0.25,
      rings: false,
      slashes: false,
      cameraKickScale: 0,
      hitStopScale: 0.5,
      bossCinematicSeconds: 0.9,
      maxLiveFx: 10,
      maxBurstParticles: 12,
    };
  }
  if (name === 'standard') {
    return {
      quality: 'standard',
      particleMultiplier: 0.6,
      rings: true,
      slashes: true,
      cameraKickScale: 0.65,
      hitStopScale: 0.85,
      bossCinematicSeconds: 1.6,
      maxLiveFx: 20,
      maxBurstParticles: 28,
    };
  }
  return {
    quality: 'high',
    particleMultiplier: 1,
    rings: true,
    slashes: true,
    cameraKickScale: 1,
    hitStopScale: 1,
    bossCinematicSeconds: 2.2,
    maxLiveFx: 32,
    maxBurstParticles: 58,
  };
}

export function scaleParticles(base: number, quality: CombatQualityName): number {
  const scale = fxScaleForQuality(quality);
  if (base <= 0) return 0;
  return Math.max(1, Math.min(scale.maxBurstParticles, Math.round(base * scale.particleMultiplier)));
}

export interface HitStopInput {
  attack: AttackKind;
  critical?: boolean;
  killed?: boolean;
  rank?: CombatRank;
}

/**
 * Hit stop is intentionally tiny (30–85 ms). It scales simulation dt for the
 * player/enemy step only; world clock, cooldowns ticking in real time in UI and
 * Boss phase thresholds keep using un-scaled logic so mechanics are unchanged.
 */
export function hitStopSeconds(input: HitStopInput, quality: CombatQualityName = 'high'): number {
  const scale = fxScaleForQuality(quality);
  let seconds = input.attack === 'heavy' ? 0.055 : input.attack === 'dodgeCounter' ? 0.05 : 0.03;
  if (input.critical) seconds += 0.012;
  if (input.killed) seconds += 0.018;
  if (input.rank === 'boss') seconds = Math.min(seconds, 0.07);
  return Math.round(Math.min(0.09, Math.max(0, seconds)) * scale.hitStopScale * 1000) / 1000;
}

export type CameraKickEvent =
  | 'hit-light'
  | 'hit-heavy'
  | 'hit-critical'
  | 'enemy-kill'
  | 'elite-kill'
  | 'boss-phase'
  | 'boss-death'
  | 'player-hurt'
  | 'dodge';

export interface CameraKickSpec {
  /** Displacement in metres (camera local: back / up / side). */
  back: number;
  up: number;
  side: number;
  /** Radians of pitch impulse (positive = look up). */
  pitch: number;
  roll: number;
  /** Seconds until the impulse has fully decayed. */
  duration: number;
}

export function cameraKickSpec(event: CameraKickEvent, quality: CombatQualityName = 'high'): CameraKickSpec {
  const k = fxScaleForQuality(quality).cameraKickScale;
  const table: Record<CameraKickEvent, CameraKickSpec> = {
    'hit-light': { back: 0.035, up: 0.012, side: 0.01, pitch: 0.004, roll: 0.004, duration: 0.14 },
    'hit-heavy': { back: 0.09, up: 0.03, side: 0.02, pitch: 0.01, roll: 0.011, duration: 0.22 },
    'hit-critical': { back: 0.1, up: 0.036, side: 0.028, pitch: 0.013, roll: 0.014, duration: 0.24 },
    'enemy-kill': { back: 0.075, up: 0.02, side: 0.015, pitch: 0.007, roll: 0.008, duration: 0.24 },
    'elite-kill': { back: 0.16, up: 0.045, side: 0.03, pitch: 0.014, roll: 0.018, duration: 0.42 },
    'boss-phase': { back: 0.22, up: 0.05, side: 0.02, pitch: 0.016, roll: 0.02, duration: 0.5 },
    'boss-death': { back: 0.3, up: 0.07, side: 0.02, pitch: 0.02, roll: 0.024, duration: 0.6 },
    'player-hurt': { back: 0.12, up: 0.025, side: 0.055, pitch: -0.012, roll: 0.02, duration: 0.3 },
    dodge: { back: -0.03, up: 0.01, side: 0, pitch: 0.002, roll: 0.008, duration: 0.18 },
  };
  const spec = table[event];
  return {
    back: spec.back * k,
    up: spec.up * k,
    side: spec.side * k,
    pitch: spec.pitch * k,
    roll: spec.roll * k,
    duration: spec.duration,
  };
}

export type DeathFxStyle =
  | 'dust-collapse'
  | 'leaf-dissolve'
  | 'shard-shatter'
  | 'mist-wisps'
  | 'star-motes'
  | 'elite-moss-bloom'
  | 'elite-reed-burst'
  | 'elite-frost-shatter'
  | 'boss-mire-tide'
  | 'boss-frost-mirror'
  | 'boss-gate-veil';

export interface DeathFxSpec {
  style: DeathFxStyle;
  particleCount: number;
  ringCount: number;
  ringRadius: number;
  /** Flash/afterimage seconds on the corpse area. */
  glowSeconds: number;
  camera: CameraKickEvent | null;
  /** Extra ember burst height (m). */
  rise: number;
  screenFlash: boolean;
}

export function deathFxSpec(kind: string, rank: CombatRank, quality: CombatQualityName): DeathFxSpec {
  const scale = fxScaleForQuality(quality);
  const ring = (n: number): number => (scale.rings ? n : 0);
  switch (kind) {
    case 'boss-mire':
      return {
        style: 'boss-mire-tide',
        particleCount: scaleParticles(54, quality),
        ringCount: ring(3),
        ringRadius: 7.2,
        glowSeconds: 1.9,
        camera: 'boss-death',
        rise: 2.6,
        screenFlash: quality !== 'low',
      };
    case 'boss-frost':
      return {
        style: 'boss-frost-mirror',
        particleCount: scaleParticles(52, quality),
        ringCount: ring(3),
        ringRadius: 6.8,
        glowSeconds: 1.8,
        camera: 'boss-death',
        rise: 2.2,
        screenFlash: quality !== 'low',
      };
    case 'boss-gate':
      return {
        style: 'boss-gate-veil',
        particleCount: scaleParticles(58, quality),
        ringCount: ring(3),
        ringRadius: 7.6,
        glowSeconds: 2.0,
        camera: 'boss-death',
        rise: 3.1,
        screenFlash: quality !== 'low',
      };
    case 'elite-grove':
      return {
        style: 'elite-moss-bloom',
        particleCount: scaleParticles(32, quality),
        ringCount: ring(2),
        ringRadius: 4.4,
        glowSeconds: 1.1,
        camera: 'elite-kill',
        rise: 1.8,
        screenFlash: false,
      };
    case 'elite-reed':
      return {
        style: 'elite-reed-burst',
        particleCount: scaleParticles(30, quality),
        ringCount: ring(2),
        ringRadius: 4.0,
        glowSeconds: 1.0,
        camera: 'elite-kill',
        rise: 2.4,
        screenFlash: false,
      };
    case 'elite-frost':
      return {
        style: 'elite-frost-shatter',
        particleCount: scaleParticles(34, quality),
        ringCount: ring(2),
        ringRadius: 4.2,
        glowSeconds: 1.05,
        camera: 'elite-kill',
        rise: 2.0,
        screenFlash: false,
      };
    case 'sentinel-captain':
    case 'mire-marauder':
      return {
        style: kind === 'sentinel-captain' ? 'shard-shatter' : 'mist-wisps',
        particleCount: scaleParticles(22, quality),
        ringCount: ring(1),
        ringRadius: 3.0,
        glowSeconds: 0.85,
        camera: 'elite-kill',
        rise: 1.6,
        screenFlash: false,
      };
    case 'sentinel':
      return {
        style: 'shard-shatter',
        particleCount: scaleParticles(18, quality),
        ringCount: ring(1),
        ringRadius: 2.4,
        glowSeconds: 0.7,
        camera: 'enemy-kill',
        rise: 1.4,
        screenFlash: false,
      };
    case 'marauder':
      return {
        style: 'dust-collapse',
        particleCount: scaleParticles(16, quality),
        ringCount: ring(1),
        ringRadius: 2.2,
        glowSeconds: 0.65,
        camera: 'enemy-kill',
        rise: 1.0,
        screenFlash: false,
      };
    default:
      return {
        style: rank === 'elite' ? 'elite-reed-burst' : 'dust-collapse',
        particleCount: scaleParticles(16, quality),
        ringCount: ring(1),
        ringRadius: 2.2,
        glowSeconds: 0.65,
        camera: rank === 'normal' ? 'enemy-kill' : 'elite-kill',
        rise: 1.2,
        screenFlash: false,
      };
  }
}

export interface HitImpactSpec {
  particles: number;
  ringRadius: number;
  ringSeconds: number;
  slash: boolean;
  slashScale: number;
  hitStop: number;
  kick: CameraKickSpec;
}

export function hitImpactSpec(
  attack: AttackKind,
  critical: boolean,
  killed: boolean,
  rank: CombatRank,
  quality: CombatQualityName,
): HitImpactSpec {
  const heavy = attack === 'heavy';
  const baseParticles = heavy || attack === 'dodgeCounter' ? 18 : 10;
  const kickEvent: CameraKickEvent = critical ? 'hit-critical' : heavy ? 'hit-heavy' : 'hit-light';
  let kick = cameraKickSpec(kickEvent, quality);
  if (killed) {
    const killKick = cameraKickSpec(rank === 'boss' || rank === 'elite' ? 'elite-kill' : 'enemy-kill', quality);
    if (killKick.back > kick.back) kick = killKick;
  }
  return {
    particles: scaleParticles(baseParticles + (critical ? 8 : 0) + (killed ? 6 : 0), quality),
    ringRadius: heavy || critical ? 1.35 : 0.9,
    ringSeconds: heavy ? 0.3 : 0.2,
    slash: fxScaleForQuality(quality).slashes,
    slashScale: heavy ? 1.35 : attack === 'dodgeCounter' ? 1.15 : 1,
    hitStop: hitStopSeconds({ attack, critical, killed, rank }, quality),
    kick,
  };
}

export interface BossDefeatCinematicSpec {
  bossId: string;
  kicker: string;
  title: string;
  subtitle: string;
  skipHint: string;
  theme: CombatFxTheme;
  voiceSpeaker: string;
  voiceKind: 'boss-death';
}

export function bossDefeatCinematicSpec(enemyId: string): BossDefeatCinematicSpec | null {
  switch (enemyId) {
    case 'boss-mire':
      return {
        bossId: enemyId,
        kicker: '讨伐成功 · 沉星渡',
        title: '蚀潮沼主 · 潮退',
        subtitle: '潮门沉寂，落星台前的雾缓缓退开。',
        skipHint: '按 E / 空格 跳过演出',
        theme: 'mire',
        voiceSpeaker: 'boss-mire',
        voiceKind: 'boss-death',
      };
    case 'boss-frost':
      return {
        bossId: enemyId,
        kicker: '讨伐成功 · 霜垣盐原',
        title: '霜镜司辰 · 镜散',
        subtitle: '残像崩作流霜，旧观星台的星晷重新亮起。',
        skipHint: '按 E / 空格 跳过演出',
        theme: 'frost',
        voiceSpeaker: 'boss-frost',
        voiceKind: 'boss-death',
      };
    case 'boss-gate':
      return {
        bossId: enemyId,
        kicker: '讨伐成功 · 星门',
        title: '守夜残影 · 无相 · 礼成',
        subtitle: '旧规矩散作星屑。它守了百年的门，今夜终于为来者敞开。',
        skipHint: '按 E / 空格 跳过演出',
        theme: 'star',
        voiceSpeaker: 'boss-gate',
        voiceKind: 'boss-death',
      };
    default:
      return null;
  }
}

/** Pure boss voice cue table lookup (voice keys resolved via voiceKey at runtime). */
export const BOSS_VOICE_KINDS = ['boss-intro', 'boss-battle', 'boss-phase2', 'boss-hint', 'boss-death'] as const;
export type BossVoiceKind = (typeof BOSS_VOICE_KINDS)[number];

/** Seconds after combat starts before the "key attack hint" line fires once. */
export const BOSS_HINT_DELAY_SECONDS = 5.5;

export interface BossCinematicState {
  bossId: string;
  elapsed: number;
  duration: number;
}

export interface BossCinematicStep {
  active: boolean;
  elapsed: number;
  progress: number;
  finished: boolean;
  skipped: boolean;
}

export function stepBossCinematic(
  state: BossCinematicState,
  dt: number,
  options: { skipRequested?: boolean } = {},
): BossCinematicStep {
  const elapsed = Math.max(0, state.elapsed + Math.max(0, dt));
  const duration = Math.max(0.05, state.duration);
  const progress = Math.min(1, elapsed / duration);
  const skipped = Boolean(options.skipRequested) && elapsed >= 0.12;
  const finished = skipped || progress >= 1;
  return { active: !finished, elapsed, progress, finished, skipped };
}

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface BossCinematicCameraPose {
  x: number;
  y: number;
  z: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  fov: number;
}

function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutSine(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

/**
 * Orbit-dolly shot: starts from the gameplay camera's current vantage and
 * swings to a lower three-quarter view of the falling boss, pushing in a few
 * metres. Deterministic in (t, player, boss, yaw) so it can be unit tested.
 */
export function computeBossCinematicCamera(
  progress: number,
  player: Vec3Like,
  boss: Vec3Like,
  startYaw: number,
  startPos?: Vec3Like,
): BossCinematicCameraPose {
  const p = easeInOutSine(progress);
  const dx = player.x - boss.x;
  const dz = player.z - boss.z;
  const dist = Math.hypot(dx, dz);
  const baseAngle = dist > 0.8 ? Math.atan2(dz, dx) : startYaw + Math.PI;
  const orbit = startYaw + (baseAngle - startYaw) * 0.35 + p * 0.55;
  const radius = 6.4 - p * 1.8;
  const targetX = boss.x + Math.cos(orbit) * radius;
  const targetZ = boss.z + Math.sin(orbit) * radius;
  const targetY = boss.y + 2.5 - p * 0.5;
  const start = startPos ?? { x: player.x + Math.sin(startYaw) * 4.2, y: player.y + 2.3, z: player.z + Math.cos(startYaw) * 4.2 };
  const blend = easeOutCubic(Math.min(1, progress * 1.6));
  const x = start.x + (targetX - start.x) * blend;
  const y = start.y + (targetY - start.y) * blend;
  const z = start.z + (targetZ - start.z) * blend;
  return {
    x,
    y,
    z,
    lookX: boss.x,
    lookY: boss.y + 1.45 - p * 0.35,
    lookZ: boss.z,
    fov: 56 - p * 8,
  };
}

/**
 * Phase 16-C: boss voice subtitle text. Kept verbatim in sync with
 * tools/voice/voice-script.json (unit tests assert every line resolves to a
 * manifest entry). These lines are Phase 16 additions for voice/subtitle only;
 * existing battle banners and story text are unchanged.
 */
export const BOSS_VOICE_LINES: Record<string, Record<BossVoiceKind, string>> = {
  'boss-mire': {
    'boss-intro': '潮门已开。留下你的灯火，喂这片雾。',
    'boss-battle': '蚀潮沼主在此——凡入潮门者，皆为潮食。',
    'boss-phase2': '潮怒！退无可退，你们都得沉下去。',
    'boss-hint': '看脚下——震地之前，潮水先退。',
    'boss-death': '潮……退了。可雾……还会回来……',
  },
  'boss-frost': {
    'boss-intro': '镜中无路。你们看到的，只是自己的影子。',
    'boss-battle': '霜镜司辰，奉命守晷。擅近星晷者，照影而碎。',
    'boss-phase2': '镜裂……万千残像，皆为吾眼。',
    'boss-hint': '霜环将合，退开——镜面之下，没有活路。',
    'boss-death': '镜光……散作尘……星晷，归你们了……',
  },
  'boss-gate': {
    'boss-intro': '守夜未竟，门不可启。来者，报上你的旧誓。',
    'boss-battle': '守夜残影·无相。旧规在此，一步不让。',
    'boss-phase2': '无相·星陨。旧规不可违。',
    'boss-hint': '环与十字，是规矩留下的空隙。看准，再穿过。',
    'boss-death': '旧规矩……到今夜为止。长夜之后，自有人在。',
  },
};

export const BOSS_SPEAKER_NAMES: Record<string, string> = {
  'boss-mire': '蚀潮沼主',
  'boss-frost': '霜镜司辰',
  'boss-gate': '守夜残影·无相',
};
