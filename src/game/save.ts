import { clamp } from '../core/math';
import { PLAYER_BASE_ATTRIBUTES } from '../core/combat';
import { BEACONS, START_POSITION } from './config';
import type { GameProgress } from './progression';
import {
  cloneInventory,
  createInventory,
  sanitizeInventory,
  type InventoryState,
} from './inventory';
import {
  MAX_LANTERN_OIL_MS,
  MAX_RESOURCE_RESPAWN_MS,
  RESOURCE_NODE_IDS,
} from './lifeData';
import {
  DEFAULT_TIME_SCALE,
  MAX_TIME_SCALE,
  MIN_TIME_SCALE,
  createInitialWorldTime,
  normalizeMinuteOfDay,
  type WorldTimeState,
} from './worldTime';
import { NPC_IDS } from './npcData';
import { cloneQuests, createInitialQuests, sanitizeQuests, type SaveQuests } from './quests';
import {
  cloneProficiency,
  createInitialProficiency,
  sanitizeProficiency,
  type ProficiencyState,
} from './proficiency';

export interface SaveNpcs {
  talked: Record<string, number>;
}

export function createInitialNpcs(): SaveNpcs {
  return { talked: {} };
}

export const SAVE_VERSION = 5;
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

/**
 * Persistent life-simulation slice (Phase 03-B). Timestamps are absolute
 * epoch milliseconds so refreshing the page or closing the tab never resets
 * node respawn or lantern oil duration.
 */
export interface SaveLife {
  depletedNodes: Record<string, number>;
  lanternOilUntil: number;
  restCount: number;
  crafts: number;
  totalGathered: number;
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
  inventory: InventoryState;
  life: SaveLife;
  worldTime: WorldTimeState;
  npcs: SaveNpcs;
  quests: SaveQuests;
  proficiency: ProficiencyState;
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

export function createInitialLife(): SaveLife {
  return {
    depletedNodes: {},
    lanternOilUntil: 0,
    restCount: 0,
    crafts: 0,
    totalGathered: 0,
  };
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

function sanitizeLife(value: unknown, now: number): SaveLife {
  const result = createInitialLife();
  if (!value || typeof value !== 'object') return result;
  const raw = value as Record<string, unknown>;

  if (raw.depletedNodes && typeof raw.depletedNodes === 'object' && !Array.isArray(raw.depletedNodes)) {
    const entries = raw.depletedNodes as Record<string, unknown>;
    for (const nodeId of RESOURCE_NODE_IDS) {
      const readyAt = entries[nodeId];
      if (!isFiniteNumber(readyAt) || readyAt <= 0) continue;
      // Expired nodes are ready again; absurdly distant timestamps are clamped
      // so a tampered save cannot lock a resource out for longer than its
      // maximum respawn window.
      if (readyAt <= now) continue;
      result.depletedNodes[nodeId] = Math.min(readyAt, now + MAX_RESOURCE_RESPAWN_MS);
    }
  }

  if (isFiniteNumber(raw.lanternOilUntil) && raw.lanternOilUntil > now) {
    result.lanternOilUntil = Math.min(raw.lanternOilUntil, now + MAX_LANTERN_OIL_MS);
  }

  const counter = (input: unknown): number =>
    isFiniteNumber(input) ? clamp(Math.floor(input), 0, 1_000_000_000) : 0;
  result.restCount = counter(raw.restCount);
  result.crafts = counter(raw.crafts);
  result.totalGathered = counter(raw.totalGathered);
  return result;
}

function sanitizeNpcs(value: unknown): SaveNpcs {
  const result: SaveNpcs = { talked: {} };
  if (!value || typeof value !== 'object') return result;
  const rawTalked = (value as Record<string, unknown>).talked;
  if (!rawTalked || typeof rawTalked !== 'object') return result;
  for (const id of NPC_IDS) {
    const count = (rawTalked as Record<string, unknown>)[id];
    if (isFiniteNumber(count) && count > 0) {
      result.talked[id] = clamp(Math.floor(count), 0, 1_000_000);
    }
  }
  return result;
}

function sanitizeWorldTime(value: unknown): WorldTimeState {
  const defaults = createInitialWorldTime();
  if (!value || typeof value !== 'object') return defaults;
  const raw = value as Record<string, unknown>;
  const day = isFiniteNumber(raw.day) ? clamp(Math.floor(raw.day), 1, 999_999) : defaults.day;
  const minuteOfDay = isFiniteNumber(raw.minuteOfDay)
    ? normalizeMinuteOfDay(raw.minuteOfDay)
    : defaults.minuteOfDay;
  const timeScale = isFiniteNumber(raw.timeScale)
    ? clamp(raw.timeScale, MIN_TIME_SCALE, MAX_TIME_SCALE)
    : DEFAULT_TIME_SCALE;
  return { day, minuteOfDay, timeScale };
}

export function createSaveGame(input: {
  player: SaveGame['player'];
  camera: SaveGame['camera'];
  progress: GameProgress;
  stats: SaveGame['stats'];
  settings: SaveGame['settings'];
  combat?: SaveCombat;
  world?: SaveWorld;
  inventory?: InventoryState;
  life?: SaveLife;
  worldTime?: WorldTimeState;
  npcs?: SaveNpcs;
  quests?: SaveQuests;
  proficiency?: ProficiencyState;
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
    inventory: input.inventory ? cloneInventory(input.inventory) : createInventory(),
    life: input.life
      ? { ...input.life, depletedNodes: { ...input.life.depletedNodes } }
      : createInitialLife(),
    worldTime: input.worldTime ? { ...input.worldTime } : createInitialWorldTime(),
    npcs: input.npcs
      ? { talked: { ...input.npcs.talked } }
      : createInitialNpcs(),
    quests: input.quests ? cloneQuests(input.quests) : createInitialQuests(),
    proficiency: input.proficiency
      ? cloneProficiency(input.proficiency)
      : createInitialProficiency(),
  };
}

function parseCommon(raw: Record<string, unknown>, now: number): SaveGame | null {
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
  const worldTime = sanitizeWorldTime(raw.worldTime);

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
    inventory: sanitizeInventory(raw.inventory),
    life: sanitizeLife(raw.life, now),
    worldTime,
    npcs: sanitizeNpcs(raw.npcs),
    quests: sanitizeQuests(raw.quests),
    proficiency: sanitizeProficiency(raw.proficiency, worldTime.day),
  };
}

/**
 * Full migration chain: v1 -> v2 (combat/world slices) -> v3 (inventory/life)
 * -> v4 (world clock, NPC and quest slices) -> v5 (proficiency growth slice,
 * weapon equipment slot and deterministic affixes). Each version runs through
 * the same sanitizer, filling defaults for slices absent in older saves.
 */
export function parseSaveGame(raw: unknown, now = Date.now()): SaveGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (value.version === 1 || value.version === 2 || value.version === 3 || value.version === 4 || value.version === SAVE_VERSION) {
    return parseCommon(value, now);
  }
  return null;
}

export function migrateSaveGame(raw: unknown, now = Date.now()): { save: SaveGame; fromVersion: number } | null {
  if (!raw || typeof raw !== 'object') return null;
  const version = (raw as Record<string, unknown>).version;
  if (typeof version !== 'number') return null;
  const save = parseSaveGame(raw, now);
  if (!save) return null;
  return { save, fromVersion: version };
}