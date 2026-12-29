import { addItem, countItem, removeItem, type InventoryState } from './inventory';
import type { TimePhase } from './worldTime';

export const QUEST_IDS = ['ember', 'highland', 'night'] as const;
export type QuestId = (typeof QUEST_IDS)[number];

export type QuestStatus = 'not-started' | 'active' | 'completed';

export interface QuestProgress {
  status: QuestStatus;
  step: string;
}

export const PATROL_SITE_IDS = ['square', 'grove', 'pool'] as const;
export type PatrolSiteId = (typeof PATROL_SITE_IDS)[number];

export interface PatrolSiteDefinition {
  id: PatrolSiteId;
  name: string;
  hint: string;
  x: number;
  z: number;
  radius: number;
}

/**
 * Three night-patrol beats reachable from Xinglan Crossing in a single night
 * cycle: the plaza in front of the station, the eastern grove beacon and the
 * western mirror-pool islet.
 */
export const PATROL_SITES: Record<PatrolSiteId, PatrolSiteDefinition> = {
  square: {
    id: 'square',
    name: '星道中段（广场）',
    hint: '驿堡前的星光广场',
    x: 0,
    z: 30,
    radius: 9,
  },
  grove: {
    id: 'grove',
    name: '东林口',
    hint: '星道东端的苔金林',
    x: 40,
    z: 4,
    radius: 12,
  },
  pool: {
    id: 'pool',
    name: '镜池岔口',
    hint: '西侧石桥后的水镜岛',
    x: -41,
    z: -18,
    radius: 11,
  },
};

export interface QuestFlags {
  campCleared: boolean;
  rewardEmber: boolean;
  rewardHighland: boolean;
  rewardNight: boolean;
}

export interface SaveQuests {
  ember: QuestProgress;
  highland: QuestProgress;
  night: QuestProgress;
  flags: QuestFlags;
  patrolSites: Record<PatrolSiteId, boolean>;
}

export interface QuestDefinition {
  id: QuestId;
  title: string;
  giver: string;
  giverNpc: 'keeper' | 'ranger';
  summary: string;
  prerequisite: QuestId | null;
}

export const QUEST_DEFINITIONS: Record<QuestId, QuestDefinition> = {
  ember: {
    id: 'ember',
    title: '驿火重燃',
    giver: '岑岚',
    giverNpc: 'keeper',
    summary: '为星岚驿的驿火熬一瓶灯油：采集星辉草与沉霜木，在工坊制作灯油后交给岑岚。',
    prerequisite: null,
  },
  highland: {
    id: 'highland',
    title: '高地驱扰',
    giver: '岑岚',
    giverNpc: 'keeper',
    summary: '星风营地的高地游荡者惊扰了驿道。肃清营地后回星岚驿向岑岚复命。',
    prerequisite: 'ember',
  },
  night: {
    id: 'night',
    title: '夜巡星岚',
    giver: '云朔',
    giverNpc: 'ranger',
    summary: '入夜后点亮提灯，沿星道巡查广场、东林与镜池三处，再回到星岚驿向云朔复命。',
    prerequisite: 'highland',
  },
};

export const QUEST_ORDER: readonly QuestId[] = ['ember', 'highland', 'night'];

export interface QuestReward {
  itemId: string;
  count: number;
}

export const QUEST_REWARDS: Record<QuestId, QuestReward[]> = {
  ember: [{ itemId: 'healing-potion', count: 2 }],
  highland: [
    { itemId: 'lamp-oil', count: 1 },
    { itemId: 'healing-potion', count: 1 },
  ],
  night: [
    { itemId: 'healing-potion', count: 1 },
    { itemId: 'lamp-oil', count: 1 },
  ],
};

const QUEST_STEPS: Record<QuestId, readonly string[]> = {
  ember: ['collect', 'craft', 'deliver', 'done'],
  highland: ['clear', 'return', 'done'],
  night: ['prepare', 'patrol', 'return', 'done'],
};

export function createInitialQuests(): SaveQuests {
  return {
    ember: { status: 'not-started', step: '' },
    highland: { status: 'not-started', step: '' },
    night: { status: 'not-started', step: '' },
    flags: {
      campCleared: false,
      rewardEmber: false,
      rewardHighland: false,
      rewardNight: false,
    },
    patrolSites: { square: false, grove: false, pool: false },
  };
}

export function cloneQuests(quests: SaveQuests): SaveQuests {
  return {
    ember: { ...quests.ember },
    highland: { ...quests.highland },
    night: { ...quests.night },
    flags: { ...quests.flags },
    patrolSites: { ...quests.patrolSites },
  };
}

function isQuestId(value: unknown): value is QuestId {
  return typeof value === 'string' && (QUEST_IDS as readonly string[]).includes(value);
}

function bool(value: unknown): boolean {
  return value === true;
}

/**
 * Rebuilds a trustworthy quest slice from untrusted input. Invalid steps are
 * snapped back to the first step of their status; completed quests always end
 * at "done"; prerequisites between completed quests are repaired so a save
 * can never contain highland completed without ember completed.
 */
export function sanitizeQuests(raw: unknown): SaveQuests {
  const result = createInitialQuests();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  const source = raw as Record<string, unknown>;

  for (const id of QUEST_IDS) {
    const entry = source[id];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const statusRaw = (entry as Record<string, unknown>).status;
    const stepRaw = (entry as Record<string, unknown>).step;
    const status: QuestStatus =
      statusRaw === 'completed' ? 'completed' : statusRaw === 'active' ? 'active' : 'not-started';
    if (status === 'not-started') continue;
    if (status === 'completed') {
      result[id] = { status: 'completed', step: 'done' };
      continue;
    }
    const steps = QUEST_STEPS[id];
    const fallback = steps[0]!;
    const step =
      typeof stepRaw === 'string' && stepRaw !== 'done' && steps.includes(stepRaw) ? stepRaw : fallback;
    result[id] = { status: 'active', step };
  }

  // Repair cross-quest state: followers cannot be active/completed without
  // their prerequisite chain being completed first.
  if (result.highland.status !== 'not-started' && result.ember.status !== 'completed') {
    result.highland = { status: 'not-started', step: '' };
    result.flags.rewardHighland = false;
  }
  if (result.night.status !== 'not-started' && result.highland.status !== 'completed') {
    result.night = { status: 'not-started', step: '' };
    result.flags.rewardNight = false;
    result.patrolSites = { square: false, grove: false, pool: false };
  }

  const rawFlags = source.flags;
  if (rawFlags && typeof rawFlags === 'object' && !Array.isArray(rawFlags)) {
    const flags = rawFlags as Record<string, unknown>;
    result.flags.campCleared = bool(flags.campCleared);
    result.flags.rewardEmber = result.ember.status === 'completed' && bool(flags.rewardEmber);
    result.flags.rewardHighland = result.highland.status === 'completed' && bool(flags.rewardHighland);
    result.flags.rewardNight = result.night.status === 'completed' && bool(flags.rewardNight);
  }
  if (result.highland.status === 'completed') {
    result.flags.campCleared = true;
    result.flags.rewardHighland = true;
  }
  if (result.ember.status === 'completed') result.flags.rewardEmber = true;
  if (result.night.status === 'completed') result.flags.rewardNight = true;

  const rawPatrol = source.patrolSites;
  if (rawPatrol && typeof rawPatrol === 'object' && !Array.isArray(rawPatrol)) {
    const patrol = rawPatrol as Record<string, unknown>;
    for (const site of PATROL_SITE_IDS) {
      result.patrolSites[site] = result.night.status === 'active' && bool(patrol[site]);
    }
  }
  if (result.night.status === 'active') {
    if (result.night.step === 'prepare') {
      result.patrolSites = { square: false, grove: false, pool: false };
    } else if (result.night.step === 'return') {
      result.patrolSites = { square: true, grove: true, pool: true };
    }
  } else if (result.night.status === 'completed') {
    // A completed night watch is an audit record of all three visited sites.
    result.patrolSites = { square: true, grove: true, pool: true };
  }
  return result;
}

/** Ember objective follows the player's real bag contents at all times. */
export function computeEmberStep(inventory: InventoryState): 'collect' | 'craft' | 'deliver' {
  if (countItem(inventory, 'lamp-oil') >= 1) return 'deliver';
  if (countItem(inventory, 'starlight-grass') >= 2 && countItem(inventory, 'frostwood') >= 1) return 'craft';
  return 'collect';
}

export function syncQuestsWithInventory(quests: SaveQuests, inventory: InventoryState): SaveQuests {
  if (quests.ember.status !== 'active') return quests;
  const step = computeEmberStep(inventory);
  if (quests.ember.step === step) return quests;
  return { ...cloneQuests(quests), ember: { status: 'active', step } };
}

export function isQuestPrerequisiteMet(quests: SaveQuests, id: QuestId): boolean {
  const prereq = QUEST_DEFINITIONS[id].prerequisite;
  if (!prereq) return true;
  return quests[prereq].status === 'completed';
}

export interface QuestAcceptResult {
  ok: boolean;
  quests: SaveQuests;
  reason?: 'unknown-quest' | 'already-started' | 'prerequisite-missing';
}

export function acceptQuest(quests: SaveQuests, id: QuestId, inventory: InventoryState): QuestAcceptResult {
  if (!isQuestId(id)) return { ok: false, quests, reason: 'unknown-quest' };
  if (quests[id].status !== 'not-started') return { ok: false, quests, reason: 'already-started' };
  if (!isQuestPrerequisiteMet(quests, id)) return { ok: false, quests, reason: 'prerequisite-missing' };
  const next = cloneQuests(quests);
  if (id === 'ember') next.ember = { status: 'active', step: computeEmberStep(inventory) };
  else if (id === 'highland') {
    next.highland = { status: 'active', step: next.flags.campCleared ? 'return' : 'clear' };
  } else {
    next.night = { status: 'active', step: 'prepare' };
    next.patrolSites = { square: false, grove: false, pool: false };
  }
  return { ok: true, quests: next };
}

export interface QuestTurnInResult {
  ok: boolean;
  quests: SaveQuests;
  inventory: InventoryState;
  rewards: QuestReward[];
  reason?: 'not-active' | 'wrong-step' | 'missing-materials' | 'inventory-full';
}

function addRewards(
  inventory: InventoryState,
  rewards: readonly QuestReward[],
): { ok: boolean; inventory: InventoryState } {
  let working = inventory;
  for (const reward of rewards) {
    const added = addItem(working, reward.itemId, reward.count);
    if (!added.ok) return { ok: false, inventory };
    working = added.inventory;
  }
  return { ok: true, inventory: working };
}

/**
 * Atomic quest turn-in. Validates the active step, consumes required items
 * (ember) and adds rewards on cloned state; any failure leaves both quest
 * progress and inventory completely unchanged, so double clicks or a full bag
 * can never duplicate rewards or eat materials.
 */
export function turnInQuest(
  quests: SaveQuests,
  inventory: InventoryState,
  id: QuestId,
): QuestTurnInResult {
  if (!isQuestId(id)) {
    return { ok: false, quests, inventory, rewards: [], reason: 'not-active' };
  }
  const progress = quests[id];
  if (progress.status !== 'active') {
    return { ok: false, quests, inventory, rewards: [], reason: 'not-active' };
  }
  const expectedStep = id === 'ember' ? 'deliver' : 'return';
  if (progress.step !== expectedStep) {
    return { ok: false, quests, inventory, rewards: [], reason: 'wrong-step' };
  }
  let working = inventory;
  if (id === 'ember') {
    if (countItem(working, 'lamp-oil') < 1) {
      return { ok: false, quests, inventory, rewards: [], reason: 'missing-materials' };
    }
    const removed = removeItem(working, 'lamp-oil', 1);
    if (!removed.ok) {
      return { ok: false, quests, inventory, rewards: [], reason: 'missing-materials' };
    }
    working = removed.inventory;
  }
  const rewards = QUEST_REWARDS[id];
  const rewarded = addRewards(working, rewards);
  if (!rewarded.ok) {
    return { ok: false, quests, inventory, rewards: [], reason: 'inventory-full' };
  }
  const next = cloneQuests(quests);
  next[id] = { status: 'completed', step: 'done' };
  if (id === 'ember') next.flags.rewardEmber = true;
  else if (id === 'highland') next.flags.rewardHighland = true;
  else next.flags.rewardNight = true;
  return { ok: true, quests: next, inventory: rewarded.inventory, rewards: [...rewards] };
}

export type QuestEvent =
  | 'ember-became-craftable'
  | 'ember-became-deliverable'
  | 'highland-return'
  | 'night-patrol-start'
  | `patrol-${PatrolSiteId}`
  | 'night-all-patrolled';

export interface QuestWorldContext {
  inventory: InventoryState;
  phase: TimePhase;
  lanternActive: boolean;
  x: number;
  z: number;
  campCleared: boolean;
}

export interface QuestAdvanceResult {
  quests: SaveQuests;
  events: QuestEvent[];
  changed: boolean;
}

/**
 * Pure per-tick world projection for quests: refreshes bag-dependent ember
 * steps, highland return state after camp clear, night patrol activation and
 * site visits. Persisted progress only moves forward; bag-driven ember steps
 * may move back if the player consumes the lamp oil before turning it in.
 */
export function advanceQuestState(quests: SaveQuests, ctx: QuestWorldContext): QuestAdvanceResult {
  const next = cloneQuests(quests);
  const events: QuestEvent[] = [];
  let changed = false;

  if (next.ember.status === 'active') {
    const step = computeEmberStep(ctx.inventory);
    if (step !== next.ember.step) {
      const previous = next.ember.step;
      next.ember.step = step;
      changed = true;
      if (step === 'craft' && previous === 'collect') events.push('ember-became-craftable');
      if (step === 'deliver') events.push('ember-became-deliverable');
    }
  }

  if (next.highland.status === 'active' && next.highland.step === 'clear' && ctx.campCleared) {
    next.highland.step = 'return';
    changed = true;
    events.push('highland-return');
  }

  if (next.flags.campCleared !== ctx.campCleared) {
    next.flags.campCleared = ctx.campCleared;
    changed = true;
  }

  if (next.night.status === 'active') {
    if (next.night.step === 'prepare' && ctx.phase === 'night' && ctx.lanternActive) {
      next.night.step = 'patrol';
      changed = true;
      events.push('night-patrol-start');
    }
    if (next.night.step === 'patrol' && ctx.phase === 'night' && ctx.lanternActive) {
      for (const siteId of PATROL_SITE_IDS) {
        if (next.patrolSites[siteId]) continue;
        const site = PATROL_SITES[siteId];
        if (Math.hypot(ctx.x - site.x, ctx.z - site.z) <= site.radius) {
          next.patrolSites[siteId] = true;
          changed = true;
          events.push(`patrol-${siteId}`);
        }
      }
      if (PATROL_SITE_IDS.every((siteId) => next.patrolSites[siteId])) {
        next.night.step = 'return';
        changed = true;
        events.push('night-all-patrolled');
      }
    }
  }

  return { quests: changed ? next : quests, events, changed };
}

export function countPatrolVisited(quests: SaveQuests): number {
  let count = 0;
  for (const siteId of PATROL_SITE_IDS) if (quests.patrolSites[siteId]) count += 1;
  return count;
}

export interface QuestTrackerData {
  questId: QuestId;
  title: string;
  step: string;
  hint: string;
  status: 'active' | 'completed' | 'available';
  progress?: string;
}

/** Compact HUD tracker: active quests take priority, otherwise next available or completion summary. */
export function getQuestTracker(quests: SaveQuests, inventory: InventoryState): QuestTrackerData | null {
  for (const id of QUEST_ORDER) {
    if (quests[id].status === 'active') {
      const step = id === 'ember' ? computeEmberStep(inventory) : quests[id].step;
      return buildTrackerEntry(id, 'active', step, quests, inventory);
    }
  }
  for (const id of QUEST_ORDER) {
    if (quests[id].status === 'not-started' && isQuestPrerequisiteMet(quests, id)) {
      return buildTrackerEntry(id, 'available', '', quests, inventory);
    }
  }
  if (QUEST_ORDER.every((id) => quests[id].status === 'completed')) {
    return {
      questId: 'night',
      title: '星岚驿的灯与路',
      step: '三件委托均已完成',
      hint: '驿火长明，星道安宁。可继续采集、制作或探索。',
      status: 'completed',
    };
  }
  return null;
}

function buildTrackerEntry(
  id: QuestId,
  status: 'active' | 'completed' | 'available',
  step: string,
  quests: SaveQuests,
  inventory: InventoryState,
): QuestTrackerData {
  const def = QUEST_DEFINITIONS[id];
  if (status === 'available') {
    return {
      questId: id,
      title: `待接取 · ${def.title}`,
      step: `与${def.giver}交谈接取委托`,
      hint: def.summary,
      status,
    };
  }
  if (id === 'ember') {
    if (step === 'collect') {
      const grass = Math.min(2, countItem(inventory, 'starlight-grass'));
      const wood = Math.min(1, countItem(inventory, 'frostwood'));
      return {
        questId: id,
        title: def.title,
        step: `采集材料：星辉草 ${grass}/2 · 沉霜木 ${wood}/1`,
        hint: '星辉草在东径与南坡，沉霜木在林缘；矿石可顺路采些备用。',
        status,
        progress: `${grass + wood}/3`,
      };
    }
    if (step === 'craft') {
      return {
        questId: id,
        title: def.title,
        step: '到星岚工坊制作 1 瓶灯油',
        hint: '星岚工坊在驿堡西侧；配方需要星辉草 ×2、沉霜木 ×1。',
        status,
      };
    }
    return {
      questId: id,
      title: def.title,
      step: '把灯油交给驿火旁的岑岚',
      hint: '与岑岚对话并选择交付灯油。',
      status,
    };
  }
  if (id === 'highland') {
    if (step === 'return') {
      return {
        questId: id,
        title: def.title,
        step: '回星岚驿向岑岚复命',
        hint: '与驿火旁的岑岚对话完成委托。',
        status,
      };
    }
    return {
      questId: id,
      title: def.title,
      step: '肃清西南星风营地',
      hint: '营地位于星岚驿西南高地，游荡者 × 3。',
      status,
    };
  }
  if (step === 'prepare') {
    return {
      questId: id,
      title: def.title,
      step: '入夜后喝一瓶灯油点亮提灯',
      hint: '可在驿火休憩处休息到入夜；灯油可在星岚工坊制作。',
      status,
    };
  }
  if (step === 'patrol') {
    const visited = countPatrolVisited(quests);
    const remaining = PATROL_SITE_IDS.filter((siteId) => !quests.patrolSites[siteId]).map(
      (siteId) => PATROL_SITES[siteId].name,
    );
    return {
      questId: id,
      title: def.title,
      step: `夜间巡查星岚三处（${visited}/3）`,
      hint: remaining.length > 0 ? `待巡查：${remaining.join('、')}。需保持夜间与提灯点亮。` : '返回星岚驿。',
      status,
      progress: `${visited}/3`,
    };
  }
  return {
    questId: id,
    title: def.title,
    step: '回星岚驿向云朔复命',
    hint: '与星岚广场的云朔对话完成委托。',
    status,
  };
}

export interface QuestLogEntry {
  id: QuestId;
  title: string;
  giver: string;
  status: QuestStatus;
  statusLabel: string;
  objective: string;
  hint: string;
  progress?: string;
}

export function getQuestLogEntries(quests: SaveQuests, inventory: InventoryState): QuestLogEntry[] {
  return QUEST_ORDER.map((id) => {
    const def = QUEST_DEFINITIONS[id];
    const progress = quests[id];
    let objective: string;
    let hint: string;
    let statusLabel: string;
    const displayStatus: QuestLogEntry['status'] = progress.status;
    let progressText: string | undefined;

    if (progress.status === 'not-started') {
      const prereq = def.prerequisite;
      if (prereq && quests[prereq].status !== 'completed') {
        objective = `需先完成「${QUEST_DEFINITIONS[prereq].title}」。`;
        statusLabel = '未解锁';
      } else {
        objective = `前往星岚驿与${def.giver}交谈接取。`;
        statusLabel = '可接取';
      }
      hint = def.summary;
    } else if (progress.status === 'completed') {
      statusLabel = '已完成';
      objective = '委托已经完成。';
      hint = def.summary;
    } else {
      statusLabel = '进行中';
      // Build the tracker entry directly for this quest so active ordering never leaks another quest.
      const own = buildTrackerEntry(
        id,
        'active',
        id === 'ember' ? computeEmberStep(inventory) : progress.step,
        quests,
        inventory,
      );
      objective = own.step;
      hint = own.hint;
      progressText = own.progress;
    }
    return {
      id,
      title: def.title,
      giver: def.giver,
      status: displayStatus,
      statusLabel,
      objective,
      hint,
      progress: progressText,
    };
  });
}