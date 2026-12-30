import type { AttributeKey, AttributeModifier } from '../core/combat';
import { BEACONS } from './config';

/**
 * Phase 03-D character growth system.
 *
 * `progression.ts` owns the world objective state (beacons / astral gate).
 * This module owns the traveler's persistent proficiency tracks and is the
 * single source of truth for growth numbers: level thresholds, attribute
 * bonuses and event rewards all live in the tables below and nowhere else.
 */

export type ProficiencyTrack = 'exploration' | 'combat' | 'life';

export const PROFICIENCY_TRACKS: readonly ProficiencyTrack[] = ['exploration', 'combat', 'life'];

export interface ProficiencyTrackDefinition {
  id: ProficiencyTrack;
  name: string;
  shortName: string;
  description: string;
}

export const PROFICIENCY_TRACK_DEFINITIONS: Record<ProficiencyTrack, ProficiencyTrackDefinition> = {
  exploration: {
    id: 'exploration',
    name: '探索熟练度',
    shortName: '探索',
    description: '唤醒信标、发现地标时积累。提升体力上限与移动速度。',
  },
  combat: {
    id: 'combat',
    name: '战斗熟练度',
    shortName: '战斗',
    description: '击败敌人、肃清营地与完成战斗委托时积累。提升攻击力与生命上限。',
  },
  life: {
    id: 'life',
    name: '生活熟练度',
    shortName: '生活',
    description: '采集、制作与完成生活委托时积累。提升生命上限、防御与采集速度。',
  },
};

/** Cumulative XP required to reach level (index + 1). Level 10 is the cap. */
export const PROFICIENCY_LEVEL_THRESHOLDS: readonly number[] = [
  0, 50, 120, 210, 320, 450, 600, 770, 960, 1170,
];

export const PROFICIENCY_MAX_LEVEL = PROFICIENCY_LEVEL_THRESHOLDS.length;
export const PROFICIENCY_MAX_XP = PROFICIENCY_LEVEL_THRESHOLDS[PROFICIENCY_MAX_LEVEL - 1]!;

export type ProficiencyRuleRewardKind = 'wading-multiplier' | 'gather-multiplier' | 'unlock';

export interface ProficiencyRuleReward {
  /** Stable ID, e.g. `exploration-wading` or `life-unlock-recipe-ferry-charm`. */
  id: string;
  kind: ProficiencyRuleRewardKind;
  /** Multiplier for rule kinds or 1 for unlocks. */
  value: number;
  /** Human-readable label for HUD/description. */
  label: string;
}

export interface ProficiencyBonusRule {
  /** Flat attribute gain applied for every level above 1. */
  perLevel: Partial<Record<AttributeKey, number>>;
  /** Additional flat gains unlocked at specific levels. */
  milestones: Array<{ level: number; stat: AttributeKey; value: number }>;
  /** Non-attribute milestones (water speed, gather speed, NPC/recipe unlocks). */
  ruleRewards?: Array<{ level: number; reward: ProficiencyRuleReward }>;
}

/** Deliberately restrained: early levels are small, cap stays below a full weapon tier. */
export const PROFICIENCY_BONUS_RULES: Record<ProficiencyTrack, ProficiencyBonusRule> = {
  exploration: {
    perLevel: { maxStamina: 2, moveSpeed: 0.02 },
    milestones: [
      { level: 4, stat: 'maxStamina', value: 6 },
      { level: 10, stat: 'moveSpeed', value: 0.1 },
    ],
    ruleRewards: [
      {
        level: 7,
        reward: { id: 'exploration-wading', kind: 'wading-multiplier', value: 0.9, label: '涉水减速 ×0.90' },
      },
      {
        level: 7,
        reward: { id: 'unlock-npc-cenlan', kind: 'unlock', value: 1, label: '解锁岑岚「南边的旧渡」' },
      },
    ],
  },
  combat: {
    perLevel: { attack: 1, maxHp: 2 },
    milestones: [
      { level: 4, stat: 'attack', value: 1 },
      { level: 7, stat: 'critChance', value: 0.02 },
      { level: 10, stat: 'defense', value: 2 },
    ],
  },
  life: {
    perLevel: { maxHp: 2 },
    milestones: [
      { level: 4, stat: 'defense', value: 1 },
      { level: 7, stat: 'defense', value: 1 },
      { level: 7, stat: 'maxHp', value: 10 },
      { level: 10, stat: 'defense', value: 1 },
    ],
    ruleRewards: [
      {
        level: 10,
        reward: { id: 'life-gather-extra', kind: 'gather-multiplier', value: 0.94, label: '采集耗时额外 ×0.94' },
      },
      {
        level: 7,
        reward: { id: 'unlock-npc-wenyan', kind: 'unlock', value: 1, label: '解锁闻砚「沉星砂怎么磨」' },
      },
      {
        level: 10,
        reward: { id: 'unlock-recipe-ferry-charm', kind: 'unlock', value: 1, label: '工坊解锁渡灯坠配方' },
      },
    ],
  },
};

/** One-time and repeatable XP events. All XP values are defined in one table. */
export interface ProficiencyEventRule {
  track: ProficiencyTrack;
  xp: number;
  repeatable: boolean;
}

export const PROFICIENCY_ONCE_EVENTS: Record<string, ProficiencyEventRule> = {
  'gate:completed': { track: 'exploration', xp: 100, repeatable: false },
  'camp:cleared': { track: 'combat', xp: 60, repeatable: false },
  'camp:wetland:cleared': { track: 'combat', xp: 60, repeatable: false },
  'enemy:mire-marauder:first': { track: 'combat', xp: 25, repeatable: false },
  'enemy:sentinel-captain:first': { track: 'combat', xp: 60, repeatable: false },
  'quest:ember': { track: 'life', xp: 50, repeatable: false },
  'quest:highland': { track: 'combat', xp: 80, repeatable: false },
  'quest:night': { track: 'exploration', xp: 70, repeatable: false },
  // Phase 04-C: five environmental lore entries (once each, +15 exploration).
  'lore:lore-ferry-stone': { track: 'exploration', xp: 15, repeatable: false },
  'lore:lore-ferry-log': { track: 'exploration', xp: 15, repeatable: false },
  'lore:lore-tower-plate': { track: 'exploration', xp: 15, repeatable: false },
  'lore:lore-tower-page': { track: 'exploration', xp: 15, repeatable: false },
  'lore:lore-reed-post': { track: 'exploration', xp: 15, repeatable: false },
  // Phase 04-C: three NPC Lv.7 milestone topics (once each).
  'npc:keeper:ferry-lore': { track: 'exploration', xp: 20, repeatable: false },
  'npc:artisan:sand-lore': { track: 'life', xp: 20, repeatable: false },
  'npc:ranger:captain-lore': { track: 'combat', xp: 20, repeatable: false },
  // Phase 11-C: cross-region commissions (once each, modest XP matching mid-game events).
  'cross:twin-winds': { track: 'exploration', xp: 20, repeatable: false },
  'cross:ferry-salt': { track: 'life', xp: 20, repeatable: false },
  'cross:north-road-ledger': { track: 'exploration', xp: 20, repeatable: false },
  // Phase 13: mainline milestones, elites and bosses (once each, no grinding loop).
  'mainline:act1-start': { track: 'exploration', xp: 30, repeatable: false },
  'mainline:elite-grove': { track: 'combat', xp: 55, repeatable: false },
  'mainline:act2-start': { track: 'exploration', xp: 45, repeatable: false },
  'mainline:elite-reed': { track: 'combat', xp: 65, repeatable: false },
  'mainline:boss-mire': { track: 'combat', xp: 90, repeatable: false },
  'mainline:act2-end': { track: 'exploration', xp: 45, repeatable: false },
  'mainline:act3-start': { track: 'exploration', xp: 60, repeatable: false },
  'mainline:elite-frost': { track: 'combat', xp: 70, repeatable: false },
  'mainline:boss-frost': { track: 'combat', xp: 100, repeatable: false },
  'mainline:act3-end': { track: 'exploration', xp: 55, repeatable: false },
  'mainline:boss-gate': { track: 'combat', xp: 120, repeatable: false },
  // Phase 13-E optional NPC side stories.
  'side:keeper-wick': { track: 'life', xp: 35, repeatable: false },
  'side:ranger-tag': { track: 'exploration', xp: 35, repeatable: false },
};

export const PROFICIENCY_REPEAT_EVENTS: Record<string, ProficiencyEventRule> = {
  gather: { track: 'life', xp: 4, repeatable: true },
  craft: { track: 'life', xp: 12, repeatable: true },
  'combat:repeat-kill': { track: 'combat', xp: 8, repeatable: true },
  'combat:repeat-mire': { track: 'combat', xp: 8, repeatable: true },
  'combat:repeat-captain': { track: 'combat', xp: 12, repeatable: true },
};

export const PROFICIENCY_EVENT_XP = {
  beacon: 50,
  landmark: 25,
  enemyFirstDefeat: 25,
} as const;

/** Per in-game-day cap for repeatable XP. One-time events ignore this cap. */
export const DAILY_REPEAT_XP_CAP: Record<ProficiencyTrack, number> = {
  exploration: 30,
  combat: 48,
  life: 60,
};

export const MAX_CLAIMED_PROFICIENCY_EVENTS = 256;

/** Named discovery zones; first entry grants one-time exploration XP. */
export interface LandmarkDefinition {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

export const LANDMARKS: readonly LandmarkDefinition[] = [
  { id: 'square', name: '星道广场', x: 0, z: 30, radius: 10 },
  { id: 'grove', name: '苔金林', x: 40, z: 4, radius: 14 },
  { id: 'pool', name: '镜池', x: -42, z: -18, radius: 14 },
  { id: 'camp', name: '星风营地', x: -16, z: 15, radius: 12 },
  { id: 'gate', name: '北侧星门', x: 0, z: -34, radius: 12 },
  { id: 'observatory', name: '观星台', x: 47, z: -25, radius: 11 },
  { id: 'ridge', name: '残垣台', x: -26, z: 40, radius: 12 },
  // Phase 04-C: three wetland discovery landmarks (one-time +25 exploration each).
  { id: 'wetland', name: '沉星渡湿地', x: 2, z: 90, radius: 26 },
  { id: 'ancient-ferry', name: '古渡口', x: -22, z: 86, radius: 8 },
  { id: 'lost-tower', name: '落星台', x: 34, z: 108, radius: 9 },
] as const;

export interface ProficiencyTrackState {
  /** Cumulative XP for this track, clamped to [0, PROFICIENCY_MAX_XP]. */
  xp: number;
  /** Derived from xp; persisted for readability and re-derived on load. */
  level: number;
}

export interface ProficiencyDailyState {
  day: number;
  exploration: number;
  combat: number;
  life: number;
}

export interface ProficiencyState {
  exploration: ProficiencyTrackState;
  combat: ProficiencyTrackState;
  life: ProficiencyTrackState;
  /** Stable IDs of one-time events that have already paid out. */
  claimedEvents: string[];
  /** Repeatable XP earned on `day`; resets when the in-game day advances. */
  daily: ProficiencyDailyState;
}

export interface ProficiencyTrackView {
  track: ProficiencyTrack;
  name: string;
  shortName: string;
  level: number;
  xp: number;
  levelProgress: number;
  xpIntoLevel: number;
  xpForNextLevel: number | null;
  maxLevel: boolean;
}

export interface ResolvedProficiencyEvent {
  id: string;
  track: ProficiencyTrack;
  xp: number;
  repeatable: boolean;
}

export interface ProficiencyAwardResult {
  state: ProficiencyState;
  changed: boolean;
  awarded: number;
  capped: boolean;
  levelUps: ProficiencyTrack[];
  event: ResolvedProficiencyEvent | null;
}

export function getProficiencyLevelForXp(xp: number): number {
  const safeXp = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  let level = 1;
  for (let index = 1; index < PROFICIENCY_LEVEL_THRESHOLDS.length; index += 1) {
    if (safeXp >= PROFICIENCY_LEVEL_THRESHOLDS[index]!) level = index + 1;
    else break;
  }
  return level;
}

export function createInitialProficiency(day = 1): ProficiencyState {
  return {
    exploration: { xp: 0, level: 1 },
    combat: { xp: 0, level: 1 },
    life: { xp: 0, level: 1 },
    claimedEvents: [],
    daily: { day: Math.max(1, Math.floor(Number.isFinite(day) ? day : 1)), exploration: 0, combat: 0, life: 0 },
  };
}

export function cloneProficiency(state: ProficiencyState): ProficiencyState {
  return {
    exploration: { ...state.exploration },
    combat: { ...state.combat },
    life: { ...state.life },
    claimedEvents: [...state.claimedEvents],
    daily: { ...state.daily },
  };
}

const BEACON_IDS = new Set(BEACONS.map((beacon) => beacon.id));
const LANDMARK_IDS = new Set(LANDMARKS.map((landmark) => landmark.id));
const ENEMY_EVENT_PATTERN = /^enemy:[a-z0-9][a-z0-9_-]{0,31}$/;

/**
 * Resolves a stable event ID into its configured reward. Unknown or malformed
 * IDs return null so arbitrary input can never mint XP.
 */
export function resolveProficiencyEvent(eventId: string): ResolvedProficiencyEvent | null {
  if (typeof eventId !== 'string' || eventId.length === 0 || eventId.length > 64) return null;
  const repeatable = Object.prototype.hasOwnProperty.call(PROFICIENCY_REPEAT_EVENTS, eventId)
    ? PROFICIENCY_REPEAT_EVENTS[eventId]
    : undefined;
  if (repeatable) return { id: eventId, track: repeatable.track, xp: repeatable.xp, repeatable: true };
  const once = Object.prototype.hasOwnProperty.call(PROFICIENCY_ONCE_EVENTS, eventId)
    ? PROFICIENCY_ONCE_EVENTS[eventId]
    : undefined;
  if (once) return { id: eventId, track: once.track, xp: once.xp, repeatable: false };
  if (eventId.startsWith('beacon:')) {
    const beaconId = eventId.slice('beacon:'.length);
    if (BEACON_IDS.has(beaconId)) {
      return { id: eventId, track: 'exploration', xp: PROFICIENCY_EVENT_XP.beacon, repeatable: false };
    }
    return null;
  }
  if (eventId.startsWith('landmark:')) {
    const landmarkId = eventId.slice('landmark:'.length);
    if (LANDMARK_IDS.has(landmarkId)) {
      return { id: eventId, track: 'exploration', xp: PROFICIENCY_EVENT_XP.landmark, repeatable: false };
    }
    return null;
  }
  if (ENEMY_EVENT_PATTERN.test(eventId)) {
    return { id: eventId, track: 'combat', xp: PROFICIENCY_EVENT_XP.enemyFirstDefeat, repeatable: false };
  }
  return null;
}

export function getClaimedProficiencyEvents(state: ProficiencyState): readonly string[] {
  return state.claimedEvents;
}

export function hasClaimedProficiencyEvent(state: ProficiencyState, eventId: string): boolean {
  return state.claimedEvents.includes(eventId);
}

/**
 * Pure, idempotent XP award. One-time events are recorded in `claimedEvents`
 * and never pay twice; repeatable events are bounded by the per-day cap for
 * their track. XP beyond the level-10 threshold is clamped.
 */
export function awardProficiency(
  state: ProficiencyState,
  eventId: string,
  currentDay: number,
): ProficiencyAwardResult {
  const event = resolveProficiencyEvent(eventId);
  if (!event) {
    return { state, changed: false, awarded: 0, capped: false, levelUps: [], event: null };
  }
  const day = Math.max(1, Math.floor(Number.isFinite(currentDay) ? currentDay : state.daily.day));
  const working = cloneProficiency(state);
  let changed = false;
  if (working.daily.day !== day) {
    working.daily = { day, exploration: 0, combat: 0, life: 0 };
    changed = true;
  }

  const trackState = working[event.track];
  const room = Math.max(0, PROFICIENCY_MAX_XP - trackState.xp);
  if (room <= 0) {
    return { state: changed ? working : state, changed, awarded: 0, capped: !event.repeatable, levelUps: [], event };
  }

  if (!event.repeatable) {
    if (working.claimedEvents.includes(eventId)) {
      return { state: changed ? working : state, changed, awarded: 0, capped: false, levelUps: [], event };
    }
    const awarded = Math.min(event.xp, room);
    working.claimedEvents = [...working.claimedEvents, eventId].slice(-MAX_CLAIMED_PROFICIENCY_EVENTS);
    return finishAward(state, working, event, awarded, false, true);
  }

  const cap = DAILY_REPEAT_XP_CAP[event.track];
  const dailyUsed = working.daily[event.track];
  const dailyRoom = Math.max(0, cap - dailyUsed);
  if (dailyRoom <= 0) {
    return { state: changed ? working : state, changed, awarded: 0, capped: true, levelUps: [], event };
  }
  const awarded = Math.min(event.xp, room, dailyRoom);
  working.daily[event.track] = dailyUsed + awarded;
  return finishAward(state, working, event, awarded, awarded < event.xp, true);
}

export interface DirectProficiencyGrantResult {
  state: ProficiencyState;
  changed: boolean;
  awarded: number;
  levelUps: ProficiencyTrack[];
}

/**
 * Grants fixed XP directly to a track, bypassing the daily repeat cap and
 * claimed-event table. Used only by transactional daily commissions whose
 * idempotency is owned by `daily.completed` (same-day repeat is rejected
 * before this is called, and the completed flag + XP commit atomically).
 */
export function grantDirectProficiencyXp(
  state: ProficiencyState,
  track: ProficiencyTrack,
  amount: number,
  currentDay: number,
): DirectProficiencyGrantResult {
  if (!Number.isFinite(amount) || amount <= 0) {
    return { state, changed: false, awarded: 0, levelUps: [] };
  }
  const day = Math.max(1, Math.floor(Number.isFinite(currentDay) ? currentDay : state.daily.day));
  const working = cloneProficiency(state);
  let changed = false;
  if (working.daily.day !== day) {
    working.daily = { day, exploration: 0, combat: 0, life: 0 };
    changed = true;
  }
  const trackState = working[track];
  const room = Math.max(0, PROFICIENCY_MAX_XP - trackState.xp);
  const awarded = Math.min(Math.floor(amount), room);
  if (awarded <= 0) {
    return { state: changed ? working : state, changed, awarded: 0, levelUps: [] };
  }
  const previousLevel = trackState.level;
  trackState.xp = Math.min(PROFICIENCY_MAX_XP, trackState.xp + awarded);
  trackState.level = getProficiencyLevelForXp(trackState.xp);
  const levelUps: ProficiencyTrack[] = trackState.level > previousLevel ? [track] : [];
  return { state: working, changed: true, awarded, levelUps };
}

function finishAward(
  original: ProficiencyState,
  working: ProficiencyState,
  event: ResolvedProficiencyEvent,
  awarded: number,
  capped: boolean,
  claimed: boolean,
): ProficiencyAwardResult {
  const trackState = working[event.track];
  const previousLevel = trackState.level;
  trackState.xp = Math.min(PROFICIENCY_MAX_XP, trackState.xp + awarded);
  trackState.level = getProficiencyLevelForXp(trackState.xp);
  const levelUps: ProficiencyTrack[] = trackState.level > previousLevel ? [event.track] : [];
  const changed = claimed ? true : original !== working;
  return { state: changed ? working : original, changed, awarded, capped, levelUps, event };
}

export function getProficiencyTrackView(state: ProficiencyState, track: ProficiencyTrack): ProficiencyTrackView {
  const def = PROFICIENCY_TRACK_DEFINITIONS[track];
  const trackState = state[track];
  const level = getProficiencyLevelForXp(trackState.xp);
  const floor = PROFICIENCY_LEVEL_THRESHOLDS[level - 1]!;
  const next = level < PROFICIENCY_MAX_LEVEL ? PROFICIENCY_LEVEL_THRESHOLDS[level]! : null;
  const xpIntoLevel = Math.max(0, trackState.xp - floor);
  const xpForNextLevel = next === null ? null : next - floor;
  const levelProgress = xpForNextLevel === null ? 1 : Math.min(1, xpIntoLevel / Math.max(1, xpForNextLevel));
  return {
    track,
    name: def.name,
    shortName: def.shortName,
    level,
    xp: trackState.xp,
    levelProgress,
    xpIntoLevel,
    xpForNextLevel,
    maxLevel: level >= PROFICIENCY_MAX_LEVEL,
  };
}

export function getProficiencyViews(state: ProficiencyState): ProficiencyTrackView[] {
  return PROFICIENCY_TRACKS.map((track) => getProficiencyTrackView(state, track));
}

/**
 * Converts proficiency levels into attribute modifiers consumed by the shared
 * deriveAttributes() pipeline alongside equipment modifiers.
 */
export function getProficiencyModifiers(state: ProficiencyState): AttributeModifier[] {
  const result: AttributeModifier[] = [];
  for (const track of PROFICIENCY_TRACKS) {
    const level = getProficiencyLevelForXp(state[track].xp);
    const rule = PROFICIENCY_BONUS_RULES[track];
    const totalByStat: Partial<Record<AttributeKey, number>> = {};
    if (level > 1) {
      for (const [stat, value] of Object.entries(rule.perLevel) as Array<[AttributeKey, number | undefined]>) {
        if (value === undefined) continue;
        totalByStat[stat] = (totalByStat[stat] ?? 0) + value * (level - 1);
      }
    }
    for (const milestone of rule.milestones) {
      if (level >= milestone.level) {
        totalByStat[milestone.stat] = (totalByStat[milestone.stat] ?? 0) + milestone.value;
      }
    }
    for (const [stat, value] of Object.entries(totalByStat) as Array<[AttributeKey, number | undefined]>) {
      if (!value) continue;
      result.push({
        id: `proficiency-${track}-${stat}`,
        stat,
        mode: 'flat',
        value: Math.round(value * 100) / 100,
      });
    }
  }
  return result;
}

/** Life proficiency shortens gather channels by 2% per level above 1 (max -18%),
 * multiplied by the Life Lv.10 milestone ×0.94 → ×0.7708 at Lv.10. */
export function getGatherDurationMultiplier(state: ProficiencyState): number {
  const level = getProficiencyLevelForXp(state.life.xp);
  const base = Math.max(0.7, 1 - 0.02 * (level - 1));
  const extra = hasProficiencyRuleReward(state, 'life', 'life-gather-extra')
    ? getProficiencyRuleReward('life', 'life-gather-extra')!.value
    : 1;
  return Math.round(base * extra * 10000) / 10000;
}

/** Exploration Lv.7 wading slow multiplier, applied after the continuous water-depth formula. */
export function getWadingSpeedMultiplier(state: ProficiencyState): number {
  return hasProficiencyRuleReward(state, 'exploration', 'exploration-wading')
    ? getProficiencyRuleReward('exploration', 'exploration-wading')!.value
    : 1;
}

export function getProficiencyRuleReward(track: ProficiencyTrack, rewardId: string): ProficiencyRuleReward | null {
  const rules = PROFICIENCY_BONUS_RULES[track].ruleRewards ?? [];
  for (const entry of rules) {
    if (entry.reward.id === rewardId) return entry.reward;
  }
  return null;
}

export function hasProficiencyRuleReward(state: ProficiencyState, track: ProficiencyTrack, rewardId: string): boolean {
  const entries = PROFICIENCY_BONUS_RULES[track].ruleRewards ?? [];
  const level = getProficiencyLevelForXp(state[track].xp);
  return entries.some((entry) => entry.reward.id === rewardId && level >= entry.level);
}

export function hasProficiencyUnlock(state: ProficiencyState, rewardId: string): boolean {
  for (const track of PROFICIENCY_TRACKS) {
    if (hasProficiencyRuleReward(state, track, rewardId)) return true;
  }
  return false;
}

export function getTrackLevel(state: ProficiencyState, track: ProficiencyTrack): number {
  return getProficiencyLevelForXp(state[track].xp);
}

const BONUS_STAT_NAMES: Record<AttributeKey, string> = {
  maxHp: '生命上限',
  maxStamina: '体力上限',
  attack: '攻击',
  defense: '防御',
  critChance: '暴击率',
  critMultiplier: '暴击伤害',
  moveSpeed: '移动速度',
  attackSpeed: '攻击速度',
};

/** Human-readable summary of the cumulative bonuses a track has at `level`. */
export function describeProficiencyBonuses(track: ProficiencyTrack, level: number): string {
  const rule = PROFICIENCY_BONUS_RULES[track];
  const totals: Partial<Record<AttributeKey, number>> = {};
  if (level > 1) {
    for (const [stat, value] of Object.entries(rule.perLevel) as Array<[AttributeKey, number | undefined]>) {
      if (value === undefined) continue;
      totals[stat] = (totals[stat] ?? 0) + value * (level - 1);
    }
  }
  for (const milestone of rule.milestones) {
    if (level >= milestone.level) totals[milestone.stat] = (totals[milestone.stat] ?? 0) + milestone.value;
  }
  const parts = (Object.entries(totals) as Array<[AttributeKey, number | undefined]>)
    .filter(([, value]) => value !== undefined && Math.round(value * 100) !== 0)
    .map(([stat, value]) => `${BONUS_STAT_NAMES[stat]} +${Math.round((value ?? 0) * 100) / 100}`);
  for (const entry of rule.ruleRewards ?? []) {
    if (level >= entry.level) parts.push(entry.reward.label);
  }
  return parts.length > 0 ? parts.join(' · ') : '继续积累以解锁属性加成';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeTrack(raw: unknown): ProficiencyTrackState {
  let xp = 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    xp = raw;
  } else if (isRecord(raw) && typeof raw.xp === 'number' && Number.isFinite(raw.xp)) {
    xp = raw.xp;
  }
  const safeXp = Math.min(PROFICIENCY_MAX_XP, Math.max(0, Math.floor(xp)));
  return { xp: safeXp, level: getProficiencyLevelForXp(safeXp) };
}

/**
 * Rebuilds trustworthy proficiency state from untrusted save data: XP is
 * clamped and floored, levels are always re-derived, unknown or repeatable
 * IDs are dropped from claimedEvents, and daily counters are clamped to caps.
 */
export function sanitizeProficiency(raw: unknown, fallbackDay = 1): ProficiencyState {
  const baseDay = Math.max(1, Math.floor(Number.isFinite(fallbackDay) ? fallbackDay : 1));
  const result = createInitialProficiency(baseDay);
  if (!isRecord(raw)) return result;
  result.exploration = sanitizeTrack(raw.exploration);
  result.combat = sanitizeTrack(raw.combat);
  result.life = sanitizeTrack(raw.life);

  if (Array.isArray(raw.claimedEvents)) {
    const seen = new Set<string>();
    for (const entry of raw.claimedEvents.slice(0, MAX_CLAIMED_PROFICIENCY_EVENTS * 2)) {
      if (typeof entry !== 'string' || seen.has(entry)) continue;
      const resolved = resolveProficiencyEvent(entry);
      if (!resolved || resolved.repeatable) continue;
      seen.add(entry);
      if (result.claimedEvents.length < MAX_CLAIMED_PROFICIENCY_EVENTS) result.claimedEvents.push(entry);
    }
  }

  if (isRecord(raw.daily)) {
    const day = raw.daily.day;
    result.daily.day = typeof day === 'number' && Number.isFinite(day) ? Math.min(999_999, Math.max(1, Math.floor(day))) : baseDay;
    for (const track of PROFICIENCY_TRACKS) {
      const value = raw.daily[track];
      result.daily[track] =
        typeof value === 'number' && Number.isFinite(value)
          ? Math.min(DAILY_REPEAT_XP_CAP[track], Math.max(0, Math.floor(value)))
          : 0;
    }
  }
  return result;
}