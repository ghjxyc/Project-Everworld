import { clamp } from '../core/math';
import { PLAYER_BASE_ATTRIBUTES } from '../core/combat';
import { BEACONS, START_POSITION } from './config';
import type { GameProgress } from './progression';

export const SAVE_VERSION = 2;
export const SAVE_KEY = 'slot-1';

export interface SaveCombat {
  playerHp: number;
  maxHp: number;
  defeatedEnemies: string[];
  enemiesDefeated: number;
}

export interface SaveWorld {
  flags: Record<string, boolean>;
}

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
  combat: SaveCombat;
  world: SaveWorld;
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

function defaultCombat(): SaveCombat {
  return {
    playerHp: PLAYER_BASE_ATTRIBUTES.maxHp,
    maxHp: PLAYER_BASE_ATTRIBUTES.maxHp,
    defeatedEnemies: [],
    enemiesDefeated: 0,
  };
}

function defaultWorld(): SaveWorld {
  return { flags: {} };
}

function sanitizeFlags(value: unknown): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  if (!value || typeof value !== 'object') return result;
  const entries = Object.entries(value as Record<string, unknown>);
  for (const [key, flag] of entries.slice(0, 64)) {
    if (/^[a-zA-Z0-9_.-]{1,48}$/.test(key) && typeof flag === 'boolean') {
      result[key] = flag;
    }
  }
  return result;
}

function parseCombat(value: unknown): SaveCombat {
  const defaults = defaultCombat();
  if (!value || typeof value !== 'object') return defaults;
  const raw = value as Record<string, unknown>;
  const maxHp = isFiniteNumber(raw.maxHp) ? clamp(Math.round(raw.maxHp), 40, 999) : defaults.maxHp;
  const playerHp = isFiniteNumber(raw.playerHp)
    ? clamp(Math.round(raw.playerHp), 1, maxHp)
    : maxHp;
  const defeatedEnemies = Array.isArray(raw.defeatedEnemies)
    ? [
        ...new Set(
          raw.defeatedEnemies.filter(
            (id): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,32}$/.test(id),
          ),
        ),
      ].slice(0, 64)
    : [];
  const enemiesDefeated = isFiniteNumber(raw.enemiesDefeated)
    ? Math.max(defeatedEnemies.length, Math.floor(raw.enemiesDefeated))
    : defeatedEnemies.length;
  return { playerHp, maxHp, defeatedEnemies, enemiesDefeated };
}

export function createSaveGame(input: {
  player: SaveGame['player'];
  camera: SaveGame['camera'];
  progress: GameProgress;
  stats: SaveGame['stats'];
  settings: SaveGame['settings'];
  combat?: SaveCombat;
  world?: SaveWorld;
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
    combat: input.combat
      ? {
          playerHp: input.combat.playerHp,
          maxHp: input.combat.maxHp,
          defeatedEnemies: [...input.combat.defeatedEnemies],
          enemiesDefeated: input.combat.enemiesDefeated,
        }
      : defaultCombat(),
    world: input.world ? { flags: { ...input.world.flags } } : defaultWorld(),
  };
}

function parseCommon(raw: Record<string, unknown>): SaveGame | null {
  const player = raw.player as Record<string, unknown> | undefined;
  const camera = raw.camera as Record<string, unknown> | undefined;
  const progress = raw.progress as Record<string, unknown> | undefined;
  const stats = raw.stats as Record<string, unknown> | undefined;
  const settings = raw.settings as Record<string, unknown> | undefined;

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
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date(0).toISOString(),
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
    combat: parseCombat(raw.combat),
    world: raw.world && typeof raw.world === 'object'
      ? { flags: sanitizeFlags((raw.world as Record<string, unknown>).flags) }
      : defaultWorld(),
  };
}

/**
 * Parses any supported save version. Version 1 (Phase 02) is migrated in
 * memory by filling the new combat/world slices with safe defaults; unknown
 * or corrupt versions return null so the caller can offer a fresh start.
 */
export function parseSaveGame(raw: unknown): SaveGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (value.version === 1) {
    const migrated = parseCommon(value);
    if (!migrated) return null;
    // v1 had no combat or world slices; parseCommon already supplies defaults.
    return migrated;
  }
  if (value.version === SAVE_VERSION) {
    return parseCommon(value);
  }
  return null;
}

export function migrateSaveGame(raw: unknown): { save: SaveGame; fromVersion: number } | null {
  if (!raw || typeof raw !== 'object') return null;
  const version = (raw as Record<string, unknown>).version;
  if (typeof version !== 'number') return null;
  const save = parseSaveGame(raw);
  if (!save) return null;
  return { save, fromVersion: version };
}