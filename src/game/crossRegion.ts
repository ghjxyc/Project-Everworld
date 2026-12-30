import {
  addItem,
  cloneInventory,
  countItem,
  removeItem,
  type InventoryState,
} from './inventory';

/**
 * Phase 11-C: lightweight cross-region commissions (驿使委托).
 *
 * Three hand-written commissions connect 星岚驿, 沉星渡湿地 and 霜垣盐原
 * through people, materials and weather rather than a checklist of three map
 * names. State is additive (`crossRegion` in the v6 save), rewards are modest
 * and fixed, and turn-in is atomic + idempotent: a completed commission can
 * never pay out twice, and a failed hand-in leaves both inventory and state
 * untouched.
 */

export type CrossRegionId = 'twin-winds' | 'ferry-salt' | 'north-road-ledger';

export interface CrossRegionRequirement {
  itemId: string;
  count: number;
}

export interface CrossRegionDefinition {
  id: CrossRegionId;
  title: string;
  giverNpcId: 'ranger' | 'artisan' | 'keeper';
  giverName: string;
  giverRole: string;
  region: string;
  summary: string;
  objective: string;
  rewardText: string;
  rewardItems: CrossRegionRequirement[];
  xpEvent: string;
  xpLabel: string;
  journalId: string;
}

export const CROSS_REGION_IDS: readonly CrossRegionId[] = [
  'twin-winds',
  'ferry-salt',
  'north-road-ledger',
];
export const CROSS_REGION_ID_SET: ReadonlySet<string> = new Set(CROSS_REGION_IDS);

export const CROSS_REGION_QUESTS: readonly CrossRegionDefinition[] = [
  {
    id: 'twin-winds',
    title: '风过两域',
    giverNpcId: 'ranger',
    giverName: '云朔',
    giverRole: '巡林人',
    region: '星岚驿 → 沉星渡 → 霜垣',
    summary: '“南边的苇风和北边的盐风，原本吹的是同一片天。替我走一趟，看看两边都还通畅。”',
    objective: '到过沉星渡湿地，也到过霜垣盐原，再回星岚驿找云朔。',
    rewardText: '灯油 ×1 · 探索熟练度',
    rewardItems: [{ itemId: 'lamp-oil', count: 1 }],
    xpEvent: 'cross:twin-winds',
    xpLabel: '探索熟练度 +20',
    journalId: 'bond-twin-winds',
  },
  {
    id: 'ferry-salt',
    title: '渡口的盐与砂',
    giverNpcId: 'artisan',
    giverName: '闻砚',
    giverRole: '工坊匠人',
    region: '沉星渡湿地 + 霜垣盐原 → 星岚工坊',
    summary: '“沉星砂带水汽，霜盐晶带冷意。两样东西放在一起，能试出些新东西。顺路带回来就行。”',
    objective: '交付 沉星砂 ×1 与 霜垣盐晶 ×1（在星岚工坊交给闻砚）。',
    rewardText: '基础恢复药剂 ×1 · 生活熟练度',
    rewardItems: [{ itemId: 'healing-potion', count: 1 }],
    xpEvent: 'cross:ferry-salt',
    xpLabel: '生活熟练度 +20',
    journalId: 'bond-ferry-salt',
  },
  {
    id: 'north-road-ledger',
    title: '北行札记',
    giverNpcId: 'keeper',
    giverName: '岑岚',
    giverRole: '星岚守望者',
    region: '霜垣盐原 → 星岚驿',
    summary: '“北边的路断了太久。若旧观星台重新亮起，回来告诉我一声，驿火也该添得更旺些。”',
    objective: '让旧观星台重新亮起（完成三镜校准），再回驿火旁告诉岑岚。',
    rewardText: '霜盐醒神饮 ×1 · 探索熟练度',
    rewardItems: [{ itemId: 'frost-salt-tonic', count: 1 }],
    xpEvent: 'cross:north-road-ledger',
    xpLabel: '探索熟练度 +20',
    journalId: 'bond-north-road-ledger',
  },
];

export const CROSS_REGION_MAP: ReadonlyMap<CrossRegionId, CrossRegionDefinition> = new Map(
  CROSS_REGION_QUESTS.map((quest) => [quest.id, quest]),
);

export interface SaveCrossRegion {
  /** Commission ids accepted from the giver (persisted so they survive reload). */
  accepted: string[];
  /** Commission ids whose rewards have already been paid out (idempotency guard). */
  completed: string[];
}

export function createInitialCrossRegion(): SaveCrossRegion {
  return { accepted: [], completed: [] };
}

export function cloneCrossRegion(value: SaveCrossRegion): SaveCrossRegion {
  return { accepted: [...value.accepted], completed: [...value.completed] };
}

export function sanitizeCrossRegion(value: unknown): SaveCrossRegion {
  if (!value || typeof value !== 'object') return createInitialCrossRegion();
  const raw = value as Record<string, unknown>;
  const clean = (list: unknown): string[] => {
    if (!Array.isArray(list)) return [];
    const out: string[] = [];
    for (const item of list) {
      if (typeof item === 'string' && CROSS_REGION_ID_SET.has(item) && !out.includes(item)) {
        out.push(item);
      }
    }
    return out;
  };
  const completed = clean(raw.completed);
  const completedSet = new Set(completed);
  // Accepted entries that are already completed are kept out of the accepted
  // list to keep status derivation unambiguous.
  const accepted = clean(raw.accepted).filter((id) => !completedSet.has(id));
  return { accepted, completed };
}

export interface CrossRegionContext {
  wetlandVisited: boolean;
  frostveilVisited: boolean;
  frostveilObservatoryLit: boolean;
  frostveilRewardClaimed: boolean;
  frostveilMirrorSolved: boolean;
  inventory: InventoryState;
}

function questUnlocked(quest: CrossRegionDefinition, ctx: CrossRegionContext): boolean {
  if (quest.id === 'twin-winds') return ctx.wetlandVisited;
  if (quest.id === 'ferry-salt') return ctx.wetlandVisited;
  return ctx.frostveilVisited;
}

function questObjectivesMet(quest: CrossRegionDefinition, ctx: CrossRegionContext): boolean {
  if (quest.id === 'twin-winds') return ctx.wetlandVisited && ctx.frostveilVisited;
  if (quest.id === 'ferry-salt') {
    return countItem(ctx.inventory, 'sunken-sand') >= 1 && countItem(ctx.inventory, 'frost-salt') >= 1;
  }
  return (
    ctx.frostveilObservatoryLit ||
    ctx.frostveilRewardClaimed ||
    ctx.frostveilMirrorSolved
  );
}

export type CrossRegionAcceptReason = 'ok' | 'not-found' | 'locked' | 'already-accepted' | 'already-completed';

export interface CrossRegionAcceptResult {
  ok: boolean;
  reason: CrossRegionAcceptReason;
  crossRegion: SaveCrossRegion;
  questId?: CrossRegionId;
}

export function acceptCrossRegion(
  state: SaveCrossRegion,
  questId: string,
  ctx: CrossRegionContext,
): CrossRegionAcceptResult {
  const current = sanitizeCrossRegion(state);
  const quest = CROSS_REGION_MAP.get(questId as CrossRegionId);
  if (!quest) return { ok: false, reason: 'not-found', crossRegion: current };
  if (current.completed.includes(quest.id)) {
    return { ok: false, reason: 'already-completed', crossRegion: current };
  }
  if (!questUnlocked(quest, ctx)) return { ok: false, reason: 'locked', crossRegion: current };
  if (current.accepted.includes(quest.id)) {
    return { ok: false, reason: 'already-accepted', crossRegion: current };
  }
  return {
    ok: true,
    reason: 'ok',
    crossRegion: { ...current, accepted: [...current.accepted, quest.id] },
    questId: quest.id,
  };
}

export type CrossRegionTurnInReason =
  | 'ok'
  | 'not-found'
  | 'not-accepted'
  | 'already-completed'
  | 'requirements'
  | 'inventory-full';

export interface CrossRegionTurnInResult {
  ok: boolean;
  reason: CrossRegionTurnInReason;
  crossRegion: SaveCrossRegion;
  inventory: InventoryState;
  questId?: CrossRegionId;
  rewardItems: CrossRegionRequirement[];
  xpEvent?: string;
  xpLabel?: string;
  journalId?: string;
}

/**
 * Atomic turn-in: checks completed first (idempotency), then requirements,
 * consumes materials and grants rewards on a cloned inventory. Any failure
 * returns the original inventory and state unchanged.
 */
export function turnInCrossRegion(
  state: SaveCrossRegion,
  questId: string,
  inventory: InventoryState,
  ctx: CrossRegionContext,
): CrossRegionTurnInResult {
  const current = sanitizeCrossRegion(state);
  const unchanged = (
    reason: CrossRegionTurnInReason,
    inv: InventoryState = inventory,
  ): CrossRegionTurnInResult => ({
    ok: false,
    reason,
    crossRegion: current,
    inventory: inv,
    rewardItems: [],
  });
  const quest = CROSS_REGION_MAP.get(questId as CrossRegionId);
  if (!quest) return unchanged('not-found');
  if (current.completed.includes(quest.id)) return unchanged('already-completed');
  if (!current.accepted.includes(quest.id)) return unchanged('not-accepted');

  // Fresh context: the caller's inventory is authoritative for materials.
  const localCtx: CrossRegionContext = { ...ctx, inventory };
  if (!questObjectivesMet(quest, localCtx)) return unchanged('requirements');

  const originalInventory = cloneInventory(inventory);
  let working = cloneInventory(inventory);
  const requirements: CrossRegionRequirement[] =
    quest.id === 'ferry-salt'
      ? [
          { itemId: 'sunken-sand', count: 1 },
          { itemId: 'frost-salt', count: 1 },
        ]
      : [];
  for (const req of requirements) {
    if (countItem(working, req.itemId) < req.count) {
      return unchanged('requirements', originalInventory);
    }
    const removed = removeItem(working, req.itemId, req.count);
    if (!removed.ok) return unchanged('requirements', originalInventory);
    working = removed.inventory;
  }
  for (const reward of quest.rewardItems) {
    const added = addItem(working, reward.itemId, reward.count);
    if (!added.ok) return unchanged('inventory-full', originalInventory);
    working = added.inventory;
  }
  return {
    ok: true,
    reason: 'ok',
    crossRegion: {
      accepted: current.accepted.filter((id) => id !== quest.id),
      completed: [...current.completed, quest.id],
    },
    inventory: working,
    questId: quest.id,
    rewardItems: quest.rewardItems.map((req) => ({ ...req })),
    xpEvent: quest.xpEvent,
    xpLabel: quest.xpLabel,
    journalId: quest.journalId,
  };
}

export type CrossRegionStatus = 'locked' | 'available' | 'accepted' | 'ready' | 'completed';

export interface CrossRegionRequirementView {
  itemId: string;
  name: string;
  need: number;
  have: number;
  ok: boolean;
}

export interface CrossRegionQuestView {
  id: CrossRegionId;
  title: string;
  giverName: string;
  giverRole: string;
  region: string;
  summary: string;
  objective: string;
  rewardText: string;
  xpLabel: string;
  status: CrossRegionStatus;
  statusLabel: string;
  canAccept: boolean;
  canTurnIn: boolean;
  requirements: CrossRegionRequirementView[];
}

export interface CrossRegionView {
  quests: CrossRegionQuestView[];
  activeCount: number;
  readyCount: number;
  completedCount: number;
  totalCount: number;
}

const ITEM_LABELS: Readonly<Record<string, string>> = {
  'sunken-sand': '沉星砂',
  'frost-salt': '霜垣盐晶',
  'lamp-oil': '灯油',
  'healing-potion': '基础恢复药剂',
  'frost-salt-tonic': '霜盐醒神饮',
};

function questRequirements(quest: CrossRegionDefinition, ctx: CrossRegionContext): CrossRegionRequirementView[] {
  const reqs: CrossRegionRequirement[] =
    quest.id === 'ferry-salt'
      ? [
          { itemId: 'sunken-sand', count: 1 },
          { itemId: 'frost-salt', count: 1 },
        ]
      : [];
  return reqs.map((req) => {
    const have = countItem(ctx.inventory, req.itemId);
    return {
      itemId: req.itemId,
      name: ITEM_LABELS[req.itemId] ?? req.itemId,
      need: req.count,
      have,
      ok: have >= req.count,
    };
  });
}

const STATUS_LABELS: Readonly<Record<CrossRegionStatus, string>> = {
  locked: '未解锁',
  available: '可接取',
  accepted: '进行中',
  ready: '可交付',
  completed: '已完成',
};

export function getCrossRegionView(state: SaveCrossRegion, ctx: CrossRegionContext): CrossRegionView {
  const safe = sanitizeCrossRegion(state);
  let activeCount = 0;
  let readyCount = 0;
  let completedCount = 0;
  const quests = CROSS_REGION_QUESTS.map((quest): CrossRegionQuestView => {
    const completed = safe.completed.includes(quest.id);
    const accepted = safe.accepted.includes(quest.id);
    const unlocked = questUnlocked(quest, ctx);
    const objectivesMet = questObjectivesMet(quest, ctx);
    let status: CrossRegionStatus;
    if (completed) status = 'completed';
    else if (accepted) status = objectivesMet ? 'ready' : 'accepted';
    else if (unlocked) status = 'available';
    else status = 'locked';
    if (status === 'accepted' || status === 'ready') activeCount += 1;
    if (status === 'ready') readyCount += 1;
    if (status === 'completed') completedCount += 1;
    return {
      id: quest.id,
      title: quest.title,
      giverName: quest.giverName,
      giverRole: quest.giverRole,
      region: quest.region,
      summary: quest.summary,
      objective: quest.objective,
      rewardText: quest.rewardText,
      xpLabel: quest.xpLabel,
      status,
      statusLabel: STATUS_LABELS[status],
      canAccept: status === 'available',
      canTurnIn: status === 'ready',
      requirements: questRequirements(quest, ctx),
    };
  });
  return {
    quests,
    activeCount,
    readyCount,
    completedCount,
    totalCount: CROSS_REGION_QUESTS.length,
  };
}

/** HUD summary, e.g. `1 可交付 · 1 进行中`. */
export function crossRegionSummary(view: CrossRegionView): string {
  if (view.readyCount > 0) return `${view.readyCount} 项可交付`;
  if (view.activeCount > 0) return `${view.activeCount} 项进行中`;
  return `${view.completedCount}/${view.totalCount} 已完成`;
}