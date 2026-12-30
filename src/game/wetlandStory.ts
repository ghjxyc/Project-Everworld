/**
 * Phase 04-C wetland story layer: five lore entries, NPC branch/greeting data,
 * transactional daily commissions and minimap objective resolution.
 *
 * This module is pure (no rendering / no DOM). Persistent mutations return new
 * state objects and the app commits inventory + daily + proficiency together
 * exactly once, so failed or repeated actions can never partially deduct
 * materials or double-pay rewards.
 */
import { ASTRAL_GATE, BEACONS, GATE_BEACON_IDS, WETLAND_SPOTS } from './config';
import { addItem, countItem, removeItem, type InventoryState } from './inventory';
import type { NpcId } from './npcData';
import {
  awardProficiency,
  grantDirectProficiencyXp,
  type ProficiencyState,
  type ProficiencyTrack,
} from './proficiency';

// ---------------------------------------------------------------------------
// Lore entries
// ---------------------------------------------------------------------------

export const LORE_IDS = [
  'lore-ferry-stone',
  'lore-ferry-log',
  'lore-tower-plate',
  'lore-tower-page',
  'lore-reed-post',
] as const;

export type LoreId = (typeof LORE_IDS)[number];

export type LoreCategory = '地方志' | '航行日志' | '观测记录' | '民间刻字';

export interface LoreEntry {
  id: LoreId;
  title: string;
  category: LoreCategory;
  /** Body shown on the single-page panel; restrained local-record voice. */
  body: string;
  x: number;
  z: number;
  radius: number;
  eventId: string;
}

export const LORE_ENTRIES: readonly LoreEntry[] = [
  {
    id: 'lore-ferry-stone',
    title: '渡口石碑',
    category: '地方志',
    body: '沉星渡。潮落可涉，潮起候灯。夜行者勿问对岸，只看脚下石阶。',
    x: -23.4,
    z: 86.6,
    radius: 1.5,
    eventId: 'lore:lore-ferry-stone',
  },
  {
    id: 'lore-ferry-log',
    title: '半截航簿',
    category: '航行日志',
    body: '第三十七日，雾。渡船未归。塔上灯自暮时亮至丑时，无人换芯。',
    x: -20.0,
    z: 87.5,
    radius: 1.55,
    eventId: 'lore:lore-ferry-log',
  },
  {
    id: 'lore-tower-plate',
    title: '观测塔铭牌',
    category: '地方志',
    body: '落星台，观测旧渡潮位与雾信。塔高三丈，今存其半。',
    x: 34.25,
    z: 104.25,
    radius: 1.42,
    eventId: 'lore:lore-tower-plate',
  },
  {
    id: 'lore-tower-page',
    title: '观测日志残页',
    category: '观测记录',
    body: '今夜潮位较昨低一指。雾自南来，灯须添油。苇荡有声，或为水鸟。记此，候明日换班。',
    x: 34.5,
    z: 112,
    radius: 1.42,
    eventId: 'lore:lore-tower-page',
  },
  {
    id: 'lore-reed-post',
    title: '旧灯柱刻字',
    category: '民间刻字',
    body: '灯在，路在。灯灭，等天亮再走。',
    x: 20.75,
    z: 95.55,
    radius: 1.7,
    eventId: 'lore:lore-reed-post',
  },
] as const;

const LORE_ID_SET = new Set<string>(LORE_IDS);

export function isLoreId(value: unknown): value is LoreId {
  return typeof value === 'string' && LORE_ID_SET.has(value);
}

export function getLoreEntry(id: string): LoreEntry | null {
  return LORE_ENTRIES.find((entry) => entry.id === id) ?? null;
}

export function sanitizeLoreRead(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const entry of raw) {
    if (isLoreId(entry) && !result.includes(entry)) {
      result.push(entry);
      if (result.length >= 32) break;
    }
  }
  return result;
}

export interface LoreReadResult {
  ok: boolean;
  /** Updated read list (same reference when nothing changed). */
  loreRead: string[];
  proficiency: ProficiencyState;
  firstRead: boolean;
  awarded: number;
  levelUps: ProficiencyTrack[];
}

/**
 * Pure, atomic lore-read transaction. `loreRead` de-duplication and the
 * one-time `lore:<id>` event live in the same result; repeat reads open the
 * text without paying XP, regardless of refresh/load/cross-day boundaries.
 */
export function readWetlandLore(
  loreId: string,
  loreRead: readonly string[],
  proficiency: ProficiencyState,
  currentDay: number,
): LoreReadResult {
  const entry = getLoreEntry(loreId);
  if (!entry) {
    return { ok: false, loreRead: [...loreRead], proficiency, firstRead: false, awarded: 0, levelUps: [] };
  }
  const firstRead = !loreRead.includes(entry.id);
  const nextLoreRead = firstRead ? [...loreRead, entry.id] : [...loreRead];
  const awarded = awardProficiency(proficiency, entry.eventId, currentDay);
  const changed = firstRead || awarded.changed;
  return {
    ok: true,
    loreRead: changed ? nextLoreRead : [...loreRead],
    proficiency: changed ? awarded.state : proficiency,
    firstRead,
    awarded: awarded.awarded,
    levelUps: awarded.levelUps,
  };
}

// ---------------------------------------------------------------------------
// NPC choices, greetings and Lv.7 milestone topics
// ---------------------------------------------------------------------------

export type NpcChoiceKey = 'keeper:ferry' | 'artisan:material' | 'ranger:lamp';
export type KeeperFerryChoice = 'guard' | 'visit';
export type ArtisanMaterialChoice = 'enhance' | 'steady';
export type RangerLampChoice = 'night' | 'day';
export type NpcChoiceValue = KeeperFerryChoice | ArtisanMaterialChoice | RangerLampChoice;

export type NpcChoices = Partial<Record<NpcChoiceKey, NpcChoiceValue>>;

export const NPC_CHOICE_OPTIONS: Record<NpcChoiceKey, readonly NpcChoiceValue[]> = {
  'keeper:ferry': ['guard', 'visit'],
  'artisan:material': ['enhance', 'steady'],
  'ranger:lamp': ['night', 'day'],
};

const NPC_CHOICE_KEYS = Object.keys(NPC_CHOICE_OPTIONS) as NpcChoiceKey[];

export function isNpcChoiceKey(value: string): value is NpcChoiceKey {
  return Object.prototype.hasOwnProperty.call(NPC_CHOICE_OPTIONS, value);
}

export function sanitizeNpcChoices(raw: unknown): NpcChoices {
  const result: NpcChoices = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  const record = raw as Record<string, unknown>;
  for (const key of NPC_CHOICE_KEYS) {
    const value = record[key];
    if (typeof value === 'string' && (NPC_CHOICE_OPTIONS[key] as readonly string[]).includes(value)) {
      result[key] = value as NpcChoiceValue;
    }
  }
  return result;
}

export function setNpcChoice(
  choices: NpcChoices,
  key: string,
  option: string,
): { ok: boolean; choices: NpcChoices } {
  if (!isNpcChoiceKey(key)) return { ok: false, choices };
  if (!(NPC_CHOICE_OPTIONS[key] as readonly string[]).includes(option)) return { ok: false, choices };
  return { ok: true, choices: { ...choices, [key]: option as NpcChoiceValue } };
}

/** Parses `npc-choice:<key>:<option>` dialogue action strings strictly. */
export function parseNpcChoiceAction(
  action: string,
): { key: NpcChoiceKey; option: NpcChoiceValue } | null {
  if (!action.startsWith('npc-choice:')) return null;
  const rest = action.slice('npc-choice:'.length);
  const separator = rest.lastIndexOf(':');
  if (separator <= 0) return null;
  const key = rest.slice(0, separator);
  const option = rest.slice(separator + 1);
  if (!isNpcChoiceKey(key)) return null;
  if (!(NPC_CHOICE_OPTIONS[key] as readonly string[]).includes(option)) return null;
  return { key, option: option as NpcChoiceValue };
}

export const NPC_BRANCH_META: Record<
  NpcId,
  {
    choiceKey: NpcChoiceKey;
    topicLabel: string;
    question: string[];
    options: Array<{ value: NpcChoiceValue; label: string; ack: string[] }>;
  }
> = {
  keeper: {
    choiceKey: 'keeper:ferry',
    topicLabel: '南边的旧渡',
    question: ['南边的旧渡？石阶还在，只是这些年少有人走。', '你打算怎么走？'],
    options: [
      { value: 'guard', label: '先守好驿火', ack: ['灯先亮着，路才有人走。南边雾重，别走太深。'] },
      { value: 'visit', label: '我去看看旧渡', ack: ['石阶湿，踩稳。渡口红柱上那盏灯，早没人添油了。'] },
    ],
  },
  artisan: {
    choiceKey: 'artisan:material',
    topicLabel: '工坊的新料',
    question: ['工坊的新料？你说的可是沉星砂。', '想听哪一句？'],
    options: [
      { value: 'enhance', label: '强化靠材料', ack: ['沉星砂吃火，别贪快。急了，刃口会裂。'] },
      { value: 'steady', label: '先把旧手艺磨稳', ack: ['慢慢来。东西用顺了，比什么都要紧。'] },
    ],
  },
  ranger: {
    choiceKey: 'ranger:lamp',
    topicLabel: '湿地的灯',
    question: ['湿地的灯？夜里雾一上来，浅滩和干地看着差不多。', '你打算什么时候去？'],
    options: [
      { value: 'night', label: '我夜里去', ack: ['夜里浅滩反光，看不清深浅。提灯，别信水面。'] },
      { value: 'day', label: '天亮再去', ack: ['天亮好。苇荡里那东西，最爱人低头看路的时候。'] },
    ],
  },
};

export const NPC_BRANCH_GREETINGS: Record<NpcId, Record<NpcChoiceValue, string>> = {
  keeper: {
    guard: '灯先亮着，路才有人走。南边雾重，别走太深。',
    visit: '石阶湿，踩稳。渡口红柱上那盏灯，早没人添油了。',
    enhance: '',
    steady: '',
    night: '',
    day: '',
  },
  artisan: {
    guard: '',
    visit: '',
    enhance: '沉星砂吃火，别贪快。急了，刃口会裂。',
    steady: '慢慢来。东西用顺了，比什么都要紧。',
    night: '',
    day: '',
  },
  ranger: {
    guard: '',
    visit: '',
    enhance: '',
    steady: '',
    night: '夜里浅滩反光，看不清深浅。提灯，别信水面。',
    day: '天亮好。苇荡里那东西，最爱人低头看路的时候。',
  },
};

export const NPC_DAILY_COMPLETE_GREETINGS: Record<NpcId, string> = {
  keeper: '今天的灯和砂都齐了，歇着吧。',
  artisan: '砂备齐了，灯油也换过了，今天炉边清闲。',
  ranger: '灯添了，砂也取了，今天湿地的路安静。',
};

export const NPC_WETLAND_GREETINGS: Record<NpcId, string> = {
  keeper: '南边的旧渡近来安静了些。',
  artisan: '沉星砂还够用？不够再去浅滩取。',
  ranger: '落星台那披旧甲的，起身时慢，别在浅滩跟它比远。',
};

export const NPC_MILESTONE_META: Record<
  NpcId,
  { eventId: string; track: ProficiencyTrack; xp: number; label: string; reply: string }
> = {
  keeper: {
    eventId: 'npc:keeper:ferry-lore',
    track: 'exploration',
    xp: 20,
    label: '让我去看看落星台。',
    reply: '塔里还剩几页旧日志。看完就回来。',
  },
  artisan: {
    eventId: 'npc:artisan:sand-lore',
    track: 'life',
    xp: 20,
    label: '沉星砂怎么磨',
    reply: '先干磨，再拿灯油收一遍。你手上稳了，我教你打坠子。',
  },
  ranger: {
    eventId: 'npc:ranger:captain-lore',
    track: 'combat',
    xp: 20,
    label: '落星台那个队长',
    reply: '披旧甲的，转身慢。别站在浅滩跟它比远。',
  },
};

export interface NpcGreetingInput {
  wetlandVisited: boolean;
  daily: SaveDaily;
  npcChoices: NpcChoices;
  wetland: { campCleared: boolean; captainDefeated: boolean };
  currentDay?: number;
}

export interface NpcGreeting {
  source: 'branch' | 'daily-all' | 'wetland' | 'default';
  text: string | null;
}

/**
 * State-based greeting priority shared by all three NPCs:
 * 1. one-time branch choice; 2. both dailies done today; 3. wetland progress;
 * 4. original root/time-of-day dialogue (returned as `default`).
 */
export function getNpcGreeting(npcId: NpcId, input: NpcGreetingInput): NpcGreeting {
  const meta = NPC_BRANCH_META[npcId];
  const selected = input.npcChoices[meta.choiceKey];
  if (selected) {
    const text = NPC_BRANCH_GREETINGS[npcId][selected];
    if (text) return { source: 'branch', text };
  }
  if (input.wetlandVisited) {
    const daily = normalizeDaily(input.daily, input.currentDay ?? input.daily.day);
    if (daily.completed.ferryLamp && daily.completed.shallowSample) {
      return { source: 'daily-all', text: NPC_DAILY_COMPLETE_GREETINGS[npcId] };
    }
    if (input.wetland.campCleared || input.wetland.captainDefeated) {
      return { source: 'wetland', text: NPC_WETLAND_GREETINGS[npcId] };
    }
  }
  return { source: 'default', text: null };
}

// ---------------------------------------------------------------------------
// Daily commissions
// ---------------------------------------------------------------------------

export type DailyQuestId = 'ferry-lamp' | 'shallow-sample';
export type DailyFlagKey = 'ferryLamp' | 'shallowSample';

export interface SaveDaily {
  day: number;
  accepted: { ferryLamp: boolean; shallowSample: boolean };
  lit: { ferryLamp: boolean };
  completed: { ferryLamp: boolean; shallowSample: boolean };
}

export const DAILY_XP_REWARD = 25;
export const FERRY_LAMP_OIL_COST = 1;
export const SHALLOW_SAND_COST = 1;
export const SHALLOW_GRASS_COST = 3;

export interface DailyQuestDefinition {
  id: DailyQuestId;
  flagKey: DailyFlagKey;
  title: string;
  giver: string;
  giverId: NpcId;
  objective: string;
  rewardText: string;
  xpTrack: ProficiencyTrack;
}

export const DAILY_QUESTS: Record<DailyQuestId, DailyQuestDefinition> = {
  'ferry-lamp': {
    id: 'ferry-lamp',
    flagKey: 'ferryLamp',
    title: '渡口换灯',
    giver: '岑岚',
    giverId: 'keeper',
    objective: '在古渡口旧灯柱添一次灯油（灯油 ×1），再回星岚驿向岑岚交付。',
    rewardText: '基础恢复药剂 ×1 · 生活熟练度 +25',
    xpTrack: 'life',
  },
  'shallow-sample': {
    id: 'shallow-sample',
    flagKey: 'shallowSample',
    title: '浅滩取样',
    giver: '闻砚',
    giverId: 'artisan',
    objective: '向闻砚交付沉星砂 ×1、星辉草 ×3。',
    rewardText: '灯油 ×1 · 生活熟练度 +25',
    xpTrack: 'life',
  },
};

function coerceDay(day: number, fallback = 1): number {
  return Math.max(1, Math.floor(Number.isFinite(day) ? day : fallback));
}

export function createInitialDaily(day = 1): SaveDaily {
  return {
    day: coerceDay(day),
    accepted: { ferryLamp: false, shallowSample: false },
    lit: { ferryLamp: false },
    completed: { ferryLamp: false, shallowSample: false },
  };
}

function cloneDaily(daily: SaveDaily): SaveDaily {
  return {
    day: daily.day,
    accepted: { ...daily.accepted },
    lit: { ...daily.lit },
    completed: { ...daily.completed },
  };
}

/** Resets all daily flags when the world day changes; otherwise returns a copy. */
export function normalizeDaily(daily: SaveDaily | null | undefined, currentDay: number): SaveDaily {
  const day = coerceDay(currentDay, daily?.day ?? 1);
  if (!daily || !daily.accepted || !daily.lit || !daily.completed) return createInitialDaily(day);
  if (daily.day !== day) return createInitialDaily(day);
  return cloneDaily(daily);
}

export function dailyEquals(a: SaveDaily, b: SaveDaily): boolean {
  return (
    a.day === b.day &&
    a.accepted.ferryLamp === b.accepted.ferryLamp &&
    a.accepted.shallowSample === b.accepted.shallowSample &&
    a.lit.ferryLamp === b.lit.ferryLamp &&
    a.completed.ferryLamp === b.completed.ferryLamp &&
    a.completed.shallowSample === b.completed.shallowSample
  );
}

/**
 * Save sanitizer: booleans only accept literal `true`; day mismatch resets the
 * whole day; impossible combinations are repaired toward the state machine
 * (completed => accepted + lit; lit => accepted; unaccepted => neither lit nor completed).
 */
export function sanitizeDaily(raw: unknown, currentDay: number): SaveDaily {
  const day = coerceDay(currentDay, 1);
  const result = createInitialDaily(day);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  const record = raw as Record<string, unknown>;
  const rawDay = typeof record.day === 'number' && Number.isFinite(record.day) ? Math.floor(record.day) : 0;
  if (rawDay !== day) return result;

  const obj = (value: unknown): Record<string, unknown> =>
    value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const accepted = obj(record.accepted);
  const lit = obj(record.lit);
  const completed = obj(record.completed);

  result.accepted.ferryLamp = accepted.ferryLamp === true;
  result.accepted.shallowSample = accepted.shallowSample === true;
  result.lit.ferryLamp = lit.ferryLamp === true;
  result.completed.ferryLamp = completed.ferryLamp === true;
  result.completed.shallowSample = completed.shallowSample === true;

  // Repair transactional invariants.
  if (result.completed.ferryLamp) {
    result.accepted.ferryLamp = true;
    result.lit.ferryLamp = true;
  }
  if (result.completed.shallowSample) result.accepted.shallowSample = true;
  if (!result.accepted.ferryLamp) {
    result.lit.ferryLamp = false;
    result.completed.ferryLamp = false;
  }
  if (!result.accepted.shallowSample) result.completed.shallowSample = false;
  return result;
}

export type DailyStatus = 'locked' | 'available' | 'accepted' | 'lit' | 'ready' | 'completed';

export function getFerryLampStatus(daily: SaveDaily, currentDay: number, wetlandVisited: boolean): DailyStatus {
  const state = normalizeDaily(daily, currentDay);
  if (!wetlandVisited) return 'locked';
  if (state.completed.ferryLamp) return 'completed';
  if (state.lit.ferryLamp) return 'ready';
  if (state.accepted.ferryLamp) return 'accepted';
  return 'available';
}

export function getShallowSampleStatus(daily: SaveDaily, currentDay: number, wetlandVisited: boolean): DailyStatus {
  const state = normalizeDaily(daily, currentDay);
  if (!wetlandVisited) return 'locked';
  if (state.completed.shallowSample) return 'completed';
  if (state.accepted.shallowSample) return 'ready';
  return 'available';
}

export function areBothDailiesCompleted(daily: SaveDaily, currentDay: number): boolean {
  const state = normalizeDaily(daily, currentDay);
  return state.completed.ferryLamp && state.completed.shallowSample;
}

export type DailyFailureReason =
  | 'invalid-id'
  | 'not-visited'
  | 'not-accepted'
  | 'already-completed'
  | 'already-lit'
  | 'not-lit'
  | 'missing-materials'
  | 'inventory-full';

export interface DailyMutationResult {
  ok: boolean;
  reason?: DailyFailureReason;
  daily: SaveDaily;
  inventory: InventoryState;
  proficiency: ProficiencyState | null;
  awardedXp: number;
  levelUps: ProficiencyTrack[];
  rewardItemId: string | null;
  rewardCount: number;
}

function failure(
  reason: DailyFailureReason,
  daily: SaveDaily,
  inventory: InventoryState,
  proficiency: ProficiencyState | null,
): DailyMutationResult {
  return {
    ok: false,
    reason,
    daily,
    inventory,
    proficiency,
    awardedXp: 0,
    levelUps: [],
    rewardItemId: null,
    rewardCount: 0,
  };
}

/** Idempotently accepts a daily commission for today (requires wetland visited). */
export function acceptDaily(
  daily: SaveDaily,
  currentDay: number,
  wetlandVisited: boolean,
  questId: DailyQuestId,
): { ok: boolean; reason?: DailyFailureReason; daily: SaveDaily; rewardItemId: null; rewardCount: 0 } {
  const state = normalizeDaily(daily, currentDay);
  if (!wetlandVisited) return { ok: false, reason: 'not-visited', daily: state, rewardItemId: null, rewardCount: 0 };
  if (questId === 'ferry-lamp') {
    if (state.completed.ferryLamp) {
      return { ok: false, reason: 'already-completed', daily: state, rewardItemId: null, rewardCount: 0 };
    }
    if (state.accepted.ferryLamp) return { ok: true, daily: state, rewardItemId: null, rewardCount: 0 };
    state.accepted.ferryLamp = true;
    return { ok: true, daily: state, rewardItemId: null, rewardCount: 0 };
  }
  if (questId === 'shallow-sample') {
    if (state.completed.shallowSample) {
      return { ok: false, reason: 'already-completed', daily: state, rewardItemId: null, rewardCount: 0 };
    }
    if (state.accepted.shallowSample) return { ok: true, daily: state, rewardItemId: null, rewardCount: 0 };
    state.accepted.shallowSample = true;
    return { ok: true, daily: state, rewardItemId: null, rewardCount: 0 };
  }
  return { ok: false, reason: 'invalid-id', daily: state, rewardItemId: null, rewardCount: 0 };
}

/**
 * Ferry-lamp add-oil interaction. Requires visited + accepted + not lit/done,
 * actually removes one lamp oil, and flips `lit.ferryLamp` in the same result.
 * Missing materials or any other failed precondition changes nothing.
 */
export function lightFerryLamp(
  daily: SaveDaily,
  inventory: InventoryState,
  currentDay: number,
  wetlandVisited: boolean,
): DailyMutationResult {
  const state = normalizeDaily(daily, currentDay);
  if (!wetlandVisited) return failure('not-visited', state, inventory, null);
  if (state.completed.ferryLamp) return failure('already-completed', state, inventory, null);
  if (state.lit.ferryLamp) return failure('already-lit', state, inventory, null);
  if (!state.accepted.ferryLamp) return failure('not-accepted', state, inventory, null);
  const removed = removeItem(inventory, 'lamp-oil', FERRY_LAMP_OIL_COST);
  if (!removed.ok) {
    return failure('missing-materials', state, inventory, null);
  }
  state.lit.ferryLamp = true;
  return {
    ok: true,
    daily: state,
    inventory: removed.inventory,
    proficiency: null,
    awardedXp: 0,
    levelUps: [],
    rewardItemId: null,
    rewardCount: 0,
  };
}

/**
 * Turn in the ferry-lamp commission. Reward (healing potion +1, direct life
 * +25 XP) and `completed.ferryLamp` are returned together; if the bag is full
 * nothing changes. Repeating after completion returns `already-completed`
 * without consuming oil or granting XP again.
 */
export function turnInFerryLamp(
  daily: SaveDaily,
  inventory: InventoryState,
  proficiency: ProficiencyState,
  currentDay: number,
): DailyMutationResult {
  const state = normalizeDaily(daily, currentDay);
  if (state.completed.ferryLamp) return failure('already-completed', state, inventory, proficiency);
  if (!state.accepted.ferryLamp) return failure('not-accepted', state, inventory, proficiency);
  if (!state.lit.ferryLamp) return failure('not-lit', state, inventory, proficiency);
  const added = addItem(inventory, 'healing-potion', 1);
  if (!added.ok) return failure('inventory-full', state, inventory, proficiency);
  state.completed.ferryLamp = true;
  const xp = grantDirectProficiencyXp(proficiency, DAILY_QUESTS['ferry-lamp'].xpTrack, DAILY_XP_REWARD, state.day);
  return {
    ok: true,
    daily: state,
    inventory: added.inventory,
    proficiency: xp.state,
    awardedXp: xp.awarded,
    levelUps: xp.levelUps,
    rewardItemId: 'healing-potion',
    rewardCount: 1,
  };
}

/**
 * Turn in the shallow-sample commission: removes 1 sunken sand + 3 starlight
 * grass, adds 1 lamp oil, marks completed and grants direct life +25 XP as one
 * atomic result. Insufficient materials, full bag, or already-completed all
 * leave inventory / daily / proficiency untouched.
 */
export function turnInShallowSample(
  daily: SaveDaily,
  inventory: InventoryState,
  proficiency: ProficiencyState,
  currentDay: number,
): DailyMutationResult {
  const state = normalizeDaily(daily, currentDay);
  if (state.completed.shallowSample) return failure('already-completed', state, inventory, proficiency);
  if (!state.accepted.shallowSample) return failure('not-accepted', state, inventory, proficiency);
  if (
    countItem(inventory, 'sunken-sand') < SHALLOW_SAND_COST ||
    countItem(inventory, 'starlight-grass') < SHALLOW_GRASS_COST
  ) {
    return failure('missing-materials', state, inventory, proficiency);
  }
  const removedSand = removeItem(inventory, 'sunken-sand', SHALLOW_SAND_COST);
  if (!removedSand.ok) return failure('missing-materials', state, inventory, proficiency);
  const removedGrass = removeItem(removedSand.inventory, 'starlight-grass', SHALLOW_GRASS_COST);
  if (!removedGrass.ok) return failure('missing-materials', state, inventory, proficiency);
  const addedOil = addItem(removedGrass.inventory, 'lamp-oil', 1);
  if (!addedOil.ok) return failure('inventory-full', state, inventory, proficiency);
  state.completed.shallowSample = true;
  const xp = grantDirectProficiencyXp(
    proficiency,
    DAILY_QUESTS['shallow-sample'].xpTrack,
    DAILY_XP_REWARD,
    state.day,
  );
  return {
    ok: true,
    daily: state,
    inventory: addedOil.inventory,
    proficiency: xp.state,
    awardedXp: xp.awarded,
    levelUps: xp.levelUps,
    rewardItemId: 'lamp-oil',
    rewardCount: 1,
  };
}

// ---------------------------------------------------------------------------
// Minimap objective resolution
// ---------------------------------------------------------------------------

export interface MinimapObjective {
  source: 'daily' | 'main-quest' | 'gate-beacon' | 'gate' | 'none';
  dailyId?: DailyQuestId;
  targetId?: string;
  x: number | null;
  z: number | null;
}

export interface MinimapObjectiveInput {
  playerX: number;
  playerZ: number;
  activatedBeacons: readonly string[];
  gateCompleted: boolean;
  daily: SaveDaily;
  wetlandVisited: boolean;
  currentDay?: number;
  npcPositions: Partial<Record<NpcId, { x: number; z: number }>>;
}

/**
 * Objective arrow resolution:
 * - an accepted, unfinished daily wins: ferry-lamp unlit -> old lamp post;
 *   lit -> keeper turn-in; otherwise shallow-sample -> artisan turn-in.
 *   When both are accepted, ferry-lamp takes deterministic priority.
 * - with no tracked daily: nearest inactive legacy gate beacon, then the
 *   astral gate when all three are active, otherwise hidden (`none`).
 * - the fourth wetland beacon is never an arrow target.
 */
export function resolveMinimapObjective(input: MinimapObjectiveInput): MinimapObjective {
  const daily = normalizeDaily(input.daily, input.currentDay ?? input.daily.day);
  if (input.wetlandVisited) {
    if (daily.accepted.ferryLamp && !daily.completed.ferryLamp) {
      if (!daily.lit.ferryLamp) {
        return {
          source: 'daily',
          dailyId: 'ferry-lamp',
          targetId: 'ferry-lamp-post',
          x: WETLAND_SPOTS.ferryLamp.x,
          z: WETLAND_SPOTS.ferryLamp.z,
        };
      }
      const keeper = input.npcPositions.keeper;
      if (keeper) {
        return {
          source: 'daily',
          dailyId: 'ferry-lamp',
          targetId: 'keeper',
          x: keeper.x,
          z: keeper.z,
        };
      }
    }
    if (daily.accepted.shallowSample && !daily.completed.shallowSample) {
      const artisan = input.npcPositions.artisan;
      if (artisan) {
        return {
          source: 'daily',
          dailyId: 'shallow-sample',
          targetId: 'artisan',
          x: artisan.x,
          z: artisan.z,
        };
      }
    }
  }

  if (!input.gateCompleted) {
    const gateIds = new Set(GATE_BEACON_IDS);
    const inactive = BEACONS.filter(
      (beacon) => gateIds.has(beacon.id) && !input.activatedBeacons.includes(beacon.id),
    );
    if (inactive.length > 0) {
      let nearest = inactive[0]!;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (const beacon of inactive) {
        const distance = Math.hypot(input.playerX - beacon.x, input.playerZ - beacon.z);
        if (distance < bestDistance - 1e-9) {
          bestDistance = distance;
          nearest = beacon;
        }
      }
      return {
        source: 'gate-beacon',
        targetId: nearest.id,
        x: nearest.x,
        z: nearest.z,
      };
    }
    return { source: 'gate', targetId: ASTRAL_GATE.id, x: ASTRAL_GATE.x, z: ASTRAL_GATE.z };
  }
  return { source: 'none', x: null, z: null };
}