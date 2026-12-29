import { clamp } from '../core/math';
import { BEACONS, START_POSITION } from './config';
import type { GameProgress } from './progression';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'slot-1';

export interface SaveGame {
  version: number;
  savedAt: string;
  player: {
    x: number;
    y: number;
    z: number;
    yaw: number;
  };
  camera: {
    yaw: number;
    pitch: number;
  };
  progress: GameProgress;
  stats: {
    playTime: number;
    distanceTraveled: number;
  };
  settings: {
    soundEnabled: boolean;
  };
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export function createSaveGame(input: {
  player: SaveGame['player'];
  camera: SaveGame['camera'];
  progress: GameProgress;
  stats: SaveGame['stats'];
  settings: SaveGame['settings'];
  savedAt?: string;
}): SaveGame {
  return {
    version: SAVE_VERSION,
    savedAt: input.savedAt ?? new Date().toISOString(),
    player: { ...input.player },
    camera: { ...input.camera },
    progress: {
      activatedBeacons: [...input.progress.activatedBeacons],
      gateCompleted: input.progress.gateCompleted,
    },
    stats: { ...input.stats },
    settings: { ...input.settings },
  };
}

export function parseSaveGame(raw: unknown): SaveGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;

  if (value.version !== SAVE_VERSION) return null;
  const player = value.player as Record<string, unknown> | undefined;
  const camera = value.camera as Record<string, unknown> | undefined;
  const progress = value.progress as Record<string, unknown> | undefined;
  const stats = value.stats as Record<string, unknown> | undefined;
  const settings = value.settings as Record<string, unknown> | undefined;

  if (!player || !camera || !progress || !stats || !settings) return null;
  if (
    !isFiniteNumber(player.x) ||
    !isFiniteNumber(player.z) ||
    !isFiniteNumber(player.yaw) ||
    !isFiniteNumber(camera.yaw) ||
    !isFiniteNumber(camera.pitch)
  ) {
    return null;
  }

  const validIds = new Set(BEACONS.map((beacon) => beacon.id));
  const activatedBeacons = Array.isArray(progress.activatedBeacons)
    ? [...new Set(progress.activatedBeacons.filter((id): id is string => typeof id === 'string' && validIds.has(id)))]
    : [];

  return {
    version: SAVE_VERSION,
    savedAt: typeof value.savedAt === 'string' ? value.savedAt : new Date(0).toISOString(),
    player: {
      x: clamp(player.x, -70, 70),
      y: isFiniteNumber(player.y) ? clamp(player.y, -10, 30) : 2,
      z: clamp(player.z, -70, 70),
      yaw: isFiniteNumber(player.yaw) ? player.yaw : START_POSITION.yaw,
    },
    camera: {
      yaw: camera.yaw,
      pitch: clamp(camera.pitch, -0.2, 0.92),
    },
    progress: {
      activatedBeacons,
      gateCompleted: progress.gateCompleted === true && activatedBeacons.length === BEACONS.length,
    },
    stats: {
      playTime: isFiniteNumber(stats.playTime) ? Math.max(0, stats.playTime) : 0,
      distanceTraveled: isFiniteNumber(stats.distanceTraveled) ? Math.max(0, stats.distanceTraveled) : 0,
    },
    settings: {
      soundEnabled: settings.soundEnabled !== false,
    },
  };
}