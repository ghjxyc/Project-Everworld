import { clamp } from '../core/math';
import { PLAYER_BASE_ATTRIBUTES } from '../core/combat';
import { BEACONS, GATE_BEACON_COUNT, GATE_BEACON_IDS, PLAYER_RADIUS, START_POSITION } from './config';
import { clampToPlayableRegion } from './terrain';
import type { GameProgress } from './progression';
import {
  cloneInventory,
  createInventory,
  sanitizeEquipmentUpgrades,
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
import {
  createInitialDaily,
  sanitizeDaily,
  sanitizeLoreRead,
  sanitizeNpcChoices,
  type NpcChoices,
  type SaveDaily,
} from './wetlandStory';
import {
  createInitialArtisan,
  sanitizeArtisan,
  type SaveArtisan,
} from './artisanStory';
import {
  createInitialFrostveil,
  sanitizeFrostveil,
  type SaveFrostveil,
} from './frostveilData';
import {
  cloneJournal,
  createInitialJournal,
  sanitizeJournal,
  type SaveJournal,
} from './journal';
import {
  cloneCrossRegion,
  createInitialCrossRegion,
  sanitizeCrossRegion,
  type SaveCrossRegion,
} from './crossRegion';
import {
  cloneTutorial,
  createInitialTutorial,
  sanitizeTutorial,
  type SaveTutorial,
} from './tutorial';
import {
  cloneMainline,
  createInitialMainline,
  sanitizeMainline,
  type SaveMainline,
} from './mainline';

export interface SaveNpcs {
  talked: Record<string, number>;
}

export function createInitialNpcs(): SaveNpcs {
  return { talked: {} };
}

export const SAVE_VERSION = 6;
export const SAVE_KEY = 'slot-1';

/**
 * Wetland slice (Phase 04, save v6). 04-A only writes `visited` at runtime;
 * the remaining fields are sanitised scaffolding enabled by 04-B/04-C.
 */
export interface SaveWetland {
  visited: boolean;
  loreRead: string[];
  campCleared: boolean;
  captainDefeated: boolean;
  openedChests: string[];
  dailyDrops: { day: number; mireKills: number; captainDay: number };
  /** Phase 07-B wetland event rotation: last claimed world day + lifetime claim count (additive in v6). */
  eventDay?: number;
  eventClaims?: number;
}

export function createInitialWetland(): SaveWetland {
  return {
    visited: false,
    loreRead: [],
    campCleared: false,
    captainDefeated: false,
    openedChests: [],
    dailyDrops: { day: 0, mireKills: 0, captainDay: 0 },
    eventDay: 0,
    eventClaims: 0,
  };
}

const WETLAND_CHEST_IDS: readonly string[] = ['wetland-camp', 'captain-cache'];

function sanitizeStringList(value: unknown, whitelist: readonly string[], limit: number): string[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(whitelist);
  const result: string[] = [];
  for (const entry of value) {
    if (typeof entry === 'string' && allowed.has(entry) && !result.includes(entry)) {
      result.push(entry);
      if (result.length >= limit) break;
    }
  }
  return result;
}

export function sanitizeWetland(value: unknown, currentDay = 0): SaveWetland {
  const result = createInitialWetland();
  if (!value || typeof value !== 'object') return result;
  const raw = value as Record<string, unknown>;
  result.visited = raw.visited === true;
  result.loreRead = sanitizeLoreRead(raw.loreRead);
  result.campCleared = raw.campCleared === true;
  result.captainDefeated = raw.captainDefeated === true;
  result.openedChests = sanitizeStringList(raw.openedChests, WETLAND_CHEST_IDS, 16);
  if (raw.dailyDrops && typeof raw.dailyDrops === 'object') {
    const drops = raw.dailyDrops as Record<string, unknown>;
    const day = isFiniteNumber(drops.day) ? clamp(Math.floor(drops.day), 0, 999_999) : 0;
    if (day === currentDay && day > 0) {
      result.dailyDrops = {
        day,
        mireKills: isFiniteNumber(drops.mireKills) ? clamp(Math.floor(drops.mireKills), 0, 9999) : 0,
        captainDay: isFiniteNumber(drops.captainDay) ? clamp(Math.floor(drops.captainDay), 0, day) : 0,
      };
    }
  }
  // Phase 07-B: legacy v6 slices lack these fields; default to "never claimed".
  // eventDay is persisted independently of currentDay so a reload after day
  // rollover still rejects a same-day re-claim.
  result.eventDay = isFiniteNumber(raw.eventDay) ? clamp(Math.floor(raw.eventDay), 0, 999_999) : 0;
  result.eventClaims = isFiniteNumber(raw.eventClaims) ? clamp(Math.floor(raw.eventClaims), 0, 999_999) : 0;
  return result;
}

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
  wetland: SaveWetland;
  /** Per equipment-type upgrade levels keyed by `getEquipmentTypeId()` (0–3 omitted when 0). */
  equipmentUpgrades: Record<string, number>;
  /** Phase 04-C daily commissions, reset by `worldTime.day` (still save v6). */
  daily: SaveDaily;
  /** Phase 04-C one-time NPC branch choices (whitelisted keys/options). */
  npcChoices: NpcChoices;
  /** Phase 07-A artisan 闻砚 relationship, side story and daily commission (additive in save v6). */
  artisan: SaveArtisan;
  /** Phase 08-C Frostveil Saltlands exploration state (additive, still save v6). */
  frostveil: SaveFrostveil;
  /** Phase 11-C Traveller's Journal (additive in save v6; defaults keep old saves valid). */
  journal: SaveJournal;
  /** Phase 11-C cross-region commissions (additive in save v6). */
  crossRegion: SaveCrossRegion;
  /** Phase 11-C lightweight tutorial hint state (additive in save v6). */
  tutorial: SaveTutorial;
  /** Phase 13 mainline, boss defeat, ending and optional side-story state (additive in save v6). */
  mainline: SaveMainline;
}

export function createInitialEquipmentUpgrades(): Record<string, number> {
  return {};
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
  wetland?: SaveWetland;
  equipmentUpgrades?: Record<string, number>;
  daily?: SaveDaily;
  npcChoices?: NpcChoices;
  artisan?: SaveArtisan;
  frostveil?: SaveFrostveil;
  journal?: SaveJournal;
  crossRegion?: SaveCrossRegion;
  tutorial?: SaveTutorial;
  mainline?: SaveMainline;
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
    wetland: input.wetland
      ? {
          visited: input.wetland.visited === true,
          loreRead: [...input.wetland.loreRead],
          campCleared: input.wetland.campCleared === true,
          captainDefeated: input.wetland.captainDefeated === true,
          openedChests: [...input.wetland.openedChests],
          dailyDrops: { ...input.wetland.dailyDrops },
          eventDay: input.wetland.eventDay ?? 0,
          eventClaims: input.wetland.eventClaims ?? 0,
        }
      : createInitialWetland(),
    equipmentUpgrades: input.equipmentUpgrades
      ? sanitizeEquipmentUpgrades(input.equipmentUpgrades)
      : createInitialEquipmentUpgrades(),
    daily: input.daily
      ? sanitizeDaily(input.daily, input.worldTime?.day ?? input.daily.day)
      : createInitialDaily(input.worldTime?.day ?? 1),
    npcChoices: input.npcChoices ? sanitizeNpcChoices(input.npcChoices) : {},
    artisan: input.artisan
      ? sanitizeArtisan(input.artisan, input.worldTime?.day ?? 1)
      : createInitialArtisan(input.worldTime?.day ?? 1),
    frostveil: input.frostveil ? sanitizeFrostveil(input.frostveil) : createInitialFrostveil(),
    journal: input.journal ? cloneJournal(sanitizeJournal(input.journal)) : createInitialJournal(),
    crossRegion: input.crossRegion
      ? cloneCrossRegion(sanitizeCrossRegion(input.crossRegion))
      : createInitialCrossRegion(),
    tutorial: input.tutorial ? cloneTutorial(sanitizeTutorial(input.tutorial)) : createInitialTutorial(),
    mainline: input.mainline ? cloneMainline(sanitizeMainline(input.mainline)) : createInitialMainline(),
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
  const rawVersion = isFiniteNumber(raw.version) ? raw.version : 0;
  const gateActivatedCount = activatedBeacons.filter((id) =>
    (GATE_BEACON_IDS as readonly string[]).includes(id),
  ).length;
  const worldTime = sanitizeWorldTime(raw.worldTime);
  const rawX = clamp(player.x, -74, 74);
  const rawZ = clamp(player.z, -196, 122);
  const projected = clampToPlayableRegion(rawX, rawZ, PLAYER_RADIUS);

  return {
    version: SAVE_VERSION,
    savedAt: typeof raw.savedAt === 'string' ? raw.savedAt : new Date(0).toISOString(),
    player: {
      x: projected.x,
      y: isFiniteNumber(player.y) ? clamp(player.y, -10, 30) : 2,
      z: projected.z,
      yaw: isFiniteNumber(player.yaw) ? player.yaw : START_POSITION.yaw,
    },
    camera: {
      yaw: camera.yaw,
      pitch: clamp(camera.pitch, -0.2, 0.92),
    },
    progress: {
      activatedBeacons,
      // Gate completion ignores the fourth wetland beacon. Legacy saves
      // (v1–v5) that already had gateCompleted true are never downgraded;
      // current saves must still have all three gate beacons active.
      gateCompleted:
        progress.gateCompleted === true &&
        (gateActivatedCount === GATE_BEACON_COUNT || rawVersion <= 5),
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
    wetland: sanitizeWetland(raw.wetland, worldTime.day),
    equipmentUpgrades: sanitizeEquipmentUpgrades(raw.equipmentUpgrades),
    daily: sanitizeDaily(raw.daily, worldTime.day),
    npcChoices: sanitizeNpcChoices(raw.npcChoices),
    artisan: sanitizeArtisan(raw.artisan, worldTime.day),
    frostveil: sanitizeFrostveil(raw.frostveil),
    journal: sanitizeJournal(raw.journal),
    crossRegion: sanitizeCrossRegion(raw.crossRegion),
    // Old v6 saves have no tutorial key at all: mark every hint seen so
    // returning players are not shown the newcomer notes again.
    tutorial: sanitizeTutorial(raw.tutorial, raw.tutorial === undefined),
    // Phase 13 additive slice: legacy v1–v6 saves without `mainline` start at
    // the untouched default and keep every earlier field verbatim.
    mainline: sanitizeMainline(raw.mainline),
  };
}

/**
 * Full migration chain: v1 -> v2 (combat/world slices) -> v3 (inventory/life)
 * -> v4 (world clock, NPC and quest slices) -> v5 (proficiency growth slice,
 * weapon equipment slot and deterministic affixes) -> v6 (wetland slice and
 * four-beacon progress compatibility). Each version runs through the same
 * sanitizer, filling defaults for slices absent in older saves.
 */
export function parseSaveGame(raw: unknown, now = Date.now()): SaveGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (
    value.version === 1 ||
    value.version === 2 ||
    value.version === 3 ||
    value.version === 4 ||
    value.version === 5 ||
    value.version === SAVE_VERSION
  ) {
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

// ---------------------------------------------------------------------------
// EW-03: portable save codes (export / import). The payload is the same
// SaveGame object that is written to IndexedDB, JSON-encoded, UTF-8 bytes in
// base64, behind a short version prefix so pasted/garbled text is rejected
// with a clear reason. Import always goes through migrateSaveGame(), so an
// exported v1–v6 save takes the existing migration chain instead of a second
// parser.
// ---------------------------------------------------------------------------

export const SAVE_CODE_PREFIX = 'EWSAVE1:';

export type SaveCodeFailure = 'empty' | 'format' | 'corrupt' | 'unsupported-version' | 'invalid-save';

export type SaveCodeDecodeResult =
  | { ok: true; save: SaveGame; fromVersion: number }
  | { ok: false; reason: SaveCodeFailure };

export function saveCodeErrorMessage(reason: SaveCodeFailure): string {
  switch (reason) {
    case 'empty':
      return '请先粘贴存档码。';
    case 'format':
      return '这不是有效的星岚驿存档码（应以 EWSAVE1: 开头）。';
    case 'corrupt':
      return '存档码已损坏或不完整，请重新复制整段导出码。';
    case 'unsupported-version':
      return '存档码来自更新版本的游戏，当前版本无法读取。';
    default:
      return '存档码内容不完整，未能通过校验；现有存档未改动。';
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(text: string): Uint8Array {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encodeSaveCode(save: SaveGame): string {
  const bytes = new TextEncoder().encode(JSON.stringify(save));
  return `${SAVE_CODE_PREFIX}${bytesToBase64(bytes)}`;
}

export function decodeSaveCode(input: string, now = Date.now()): SaveCodeDecodeResult {
  const compact = typeof input === 'string' ? input.replace(/\s+/g, '') : '';
  if (!compact) return { ok: false, reason: 'empty' };
  if (!compact.startsWith(SAVE_CODE_PREFIX)) return { ok: false, reason: 'format' };
  const payload = compact.slice(SAVE_CODE_PREFIX.length);
  if (payload.length === 0 || payload.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload)) {
    return { ok: false, reason: 'corrupt' };
  }
  let parsed: unknown;
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(base64ToBytes(payload));
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, reason: 'corrupt' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'invalid-save' };
  }
  const version = (parsed as Record<string, unknown>).version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, reason: 'invalid-save' };
  }
  if (version > SAVE_VERSION) return { ok: false, reason: 'unsupported-version' };
  const migrated = migrateSaveGame(parsed, now);
  if (!migrated) return { ok: false, reason: 'invalid-save' };
  return { ok: true, save: migrated.save, fromVersion: migrated.fromVersion };
}