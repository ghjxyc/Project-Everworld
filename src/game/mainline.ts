import type { SaveQuests } from './quests';
import type { NpcId } from './npcData';
import { formatGuidanceText } from './firstHour';
import { WETLAND_SPOTS, ASTRAL_GATE, FROSTVEIL_SPOTS } from './config';

/**
 * Phase 13: unified mainline state machine (additive save v6 slice).
 *
 * Tasks are linear and monotonic: `completed` only grows and `activeTaskId` is
 * always the first unfinished task once the mainline has started. Legacy
 * Xinglan commissions map to `main-01..03` without modifying their old reward
 * or UI flow.
 */
export type MainlineTaskId =
  | 'main-01'
  | 'main-02'
  | 'main-03'
  | 'main-04'
  | 'main-05'
  | 'main-06'
  | 'main-07'
  | 'main-08'
  | 'main-09'
  | 'main-10'
  | 'main-11'
  | 'main-12'
  | 'main-13'
  | 'main-14'
  | 'main-15';

export type MainlineActId = 'act1' | 'act2' | 'act3' | 'ending';

export type MainlineEnemyId =
  | 'elite-grove'
  | 'elite-reed'
  | 'elite-frost'
  | 'boss-mire'
  | 'boss-frost'
  | 'boss-gate';

export interface MainlineRewardItem {
  itemId: string;
  count: number;
}

export interface SaveMainline {
  started: boolean;
  activeTaskId: MainlineTaskId | null;
  completed: MainlineTaskId[];
  claimedRewards: MainlineTaskId[];
  pendingRewards: MainlineTaskId[];
  defeatedElites: MainlineEnemyId[];
  defeatedBosses: MainlineEnemyId[];
  endingSeen: boolean;
  endingCount: number;
  /** Phase 13-E optional side story stages (0 = untouched). */
  sideKeeperStage: number;
  sideRangerStage: number;
}

export interface MainlineTaskDefinition {
  id: MainlineTaskId;
  name: string;
  chapter: MainlineActId;
  prerequisites: readonly MainlineTaskId[];
  kind: 'legacy' | 'talk' | 'auto' | 'combat' | 'interact';
  targetNpc?: NpcId;
  enemyId?: MainlineEnemyId;
  objective: string;
  detail: string;
  rewardText: string;
  rewards: readonly MainlineRewardItem[];
  proficiencyEvent?: string;
}

export interface MainlineContext {
  quests: SaveQuests;
  wetlandVisited: boolean;
  wetlandLoreCount: number;
  frostveilVisited: boolean;
  frostveilMirrorSolved: boolean;
}

export interface MainlineSyncResult {
  state: SaveMainline;
  completedNow: MainlineTaskDefinition[];
}

export interface MainlineTalkResult {
  state: SaveMainline;
  completed: MainlineTaskDefinition | null;
  completedNow: MainlineTaskDefinition[];
}

export const MAINLINE_TASK_ORDER: readonly MainlineTaskId[] = [
  'main-01',
  'main-02',
  'main-03',
  'main-04',
  'main-05',
  'main-06',
  'main-07',
  'main-08',
  'main-09',
  'main-10',
  'main-11',
  'main-12',
  'main-13',
  'main-14',
  'main-15',
];

export const MAINLINE_ELITE_IDS: readonly MainlineEnemyId[] = ['elite-grove', 'elite-reed', 'elite-frost'];
export const MAINLINE_BOSS_IDS: readonly MainlineEnemyId[] = ['boss-mire', 'boss-frost', 'boss-gate'];

export const MAINLINE_TASKS: readonly MainlineTaskDefinition[] = [
  {
    id: 'main-01',
    name: '驿火重燃',
    chapter: 'act1',
    prerequisites: [],
    kind: 'legacy',
    objective: '完成星岚驿委托「驿火重燃」',
    detail: '按岑岚所托熬好灯油、添入驿火，旧委托完成后主线自动记录。',
    rewardText: '由旧委托发放',
    rewards: [],
    proficiencyEvent: 'quest:ember',
  },
  {
    id: 'main-02',
    name: '高地驱扰',
    chapter: 'act1',
    prerequisites: ['main-01'],
    kind: 'legacy',
    objective: '完成星岚驿委托「高地驱扰」',
    detail: '肃清星风营地，旧委托完成后主线自动记录。',
    rewardText: '由旧委托发放',
    rewards: [],
    proficiencyEvent: 'quest:highland',
  },
  {
    id: 'main-03',
    name: '夜巡星岚',
    chapter: 'act1',
    prerequisites: ['main-02'],
    kind: 'legacy',
    objective: '完成星岚驿委托「夜巡星岚」',
    detail: '在入夜后巡完三处点位，旧委托完成后主线自动记录。',
    rewardText: '由旧委托发放',
    rewards: [],
    proficiencyEvent: 'quest:night',
  },
  {
    id: 'main-04',
    name: '星岚的异象',
    chapter: 'act1',
    prerequisites: ['main-03'],
    kind: 'talk',
    targetNpc: 'keeper',
    objective: '与岑岚交谈，接下主线委托',
    detail: '驿火虽续，火色仍弱。回到岑岚身边，听她说东林小径的异动。',
    rewardText: '基础恢复药剂 ×1',
    rewards: [{ itemId: 'healing-potion', count: 1 }],
    proficiencyEvent: 'mainline:act1-start',
  },
  {
    id: 'main-05',
    name: '林径的异动',
    chapter: 'act1',
    prerequisites: ['main-04'],
    kind: 'combat',
    enemyId: 'elite-grove',
    objective: '击败星岚精英「林径狩影」',
    detail: '沿东侧林径前往苔金林方向（约 22, 5），击败被旧校准纹侵蚀的林径狩影。',
    rewardText: '林径风针 ×1',
    rewards: [{ itemId: 'grove-pin', count: 1 }],
    proficiencyEvent: 'mainline:elite-grove',
  },
  {
    id: 'main-06',
    name: '渡口低语',
    chapter: 'act2',
    prerequisites: ['main-05'],
    kind: 'auto',
    objective: '进入沉星渡湿地并阅读一处旧记录',
    detail: '星岚驿火衰弱与南边潮雾有关。前往沉星渡湿地，在古渡口或观测塔一带阅读任意旧记录。',
    rewardText: '灯油 ×1',
    rewards: [{ itemId: 'lamp-oil', count: 1 }],
    proficiencyEvent: 'mainline:act2-start',
  },
  {
    id: 'main-07',
    name: '芦影哨卫',
    chapter: 'act2',
    prerequisites: ['main-06'],
    kind: 'combat',
    enemyId: 'elite-reed',
    objective: '击败湿地精英「芦影哨卫」',
    detail: '芦苇栈道东侧浅滩（约 34, 93）有异化的哨卫盘踞，击败它取回被截断的星络。',
    rewardText: '苇影织护 ×1',
    rewards: [{ itemId: 'mire-braid-charm', count: 1 }],
    proficiencyEvent: 'mainline:elite-reed',
  },
  {
    id: 'main-08',
    name: '潮下之门',
    chapter: 'act2',
    prerequisites: ['main-07'],
    kind: 'combat',
    enemyId: 'boss-mire',
    objective: '击败湿地 Boss「蚀潮沼主」',
    detail: '落星台前的潮门正在震荡（约 18, 106），击败盘踞潮下节点的蚀潮沼主。',
    rewardText: '潮纹短刃 ×1',
    rewards: [{ itemId: 'tide-cutlass', count: 1 }],
    proficiencyEvent: 'mainline:boss-mire',
  },
  {
    id: 'main-09',
    name: '回望与代价',
    chapter: 'act2',
    prerequisites: ['main-08'],
    kind: 'talk',
    targetNpc: 'ranger',
    objective: '与云朔交谈，询问北行旧路',
    detail: '潮雾只是暂退，根源仍在星门。回星岚驿找巡林人云朔，问他旧观测队北去的路。',
    rewardText: '霜盐醒神饮 ×1',
    rewards: [{ itemId: 'frost-salt-tonic', count: 1 }],
    proficiencyEvent: 'mainline:act2-end',
  },
  {
    id: 'main-10',
    name: '盐原的镜',
    chapter: 'act3',
    prerequisites: ['main-09'],
    kind: 'auto',
    objective: '进入霜垣盐原并完成三镜谜题',
    detail: '沿星岚北门进入霜垣盐原，在旧观星台将三面观星镜对齐，读取星晷留存的旧图景。',
    rewardText: '霜垣盐晶 ×2',
    rewards: [{ itemId: 'frost-salt', count: 2 }],
    proficiencyEvent: 'mainline:act3-start',
  },
  {
    id: 'main-11',
    name: '听风残卫',
    chapter: 'act3',
    prerequisites: ['main-10'],
    kind: 'combat',
    enemyId: 'elite-frost',
    objective: '击败霜垣精英「听风残卫」',
    detail: '听风脊旧路（约 16, -128）有残卫守着风蚀刻度，击败它以校准星晷的回响。',
    rewardText: '听风残甲 ×1',
    rewards: [{ itemId: 'frost-ward-charm', count: 1 }],
    proficiencyEvent: 'mainline:elite-frost',
  },
  {
    id: 'main-12',
    name: '旧观星台的真相',
    chapter: 'act3',
    prerequisites: ['main-11'],
    kind: 'combat',
    enemyId: 'boss-frost',
    objective: '击败霜垣 Boss「霜镜司辰」',
    detail: '旧观星台前（约 -10, -164）的霜镜司辰以镜面残像封锁星晷，击败它让星晷完成回响。',
    rewardText: '霜镜长剑 ×1',
    rewards: [{ itemId: 'froststeel-blade', count: 1 }],
    proficiencyEvent: 'mainline:boss-frost',
  },
  {
    id: 'main-13',
    name: '门前抉择',
    chapter: 'act3',
    prerequisites: ['main-12'],
    kind: 'talk',
    targetNpc: 'keeper',
    objective: '回到星岚驿，与岑岚商议共燃三域灯火',
    detail: '真相已明，星门需要一次真正的校准。回星岚驿与岑岚对话，选择不再让一个人独守长夜。',
    rewardText: '基础恢复药剂 ×2',
    rewards: [{ itemId: 'healing-potion', count: 2 }],
    proficiencyEvent: 'mainline:act3-end',
  },
  {
    id: 'main-14',
    name: '守夜之试',
    chapter: 'act3',
    prerequisites: ['main-13'],
    kind: 'combat',
    enemyId: 'boss-gate',
    objective: '击败星门前的最终 Boss「守夜残影·无相」',
    detail: '星门南侧（约 0, -25）现出守夜残影。通过它的两阶段试炼，证明你理解守夜的分量。',
    rewardText: '破晓星坠 ×1',
    rewards: [{ itemId: 'dawnbreak-charm', count: 1 }],
    proficiencyEvent: 'mainline:boss-gate',
  },
  {
    id: 'main-15',
    name: '长夜有灯',
    chapter: 'ending',
    prerequisites: ['main-14'],
    kind: 'interact',
    objective: '回到星门，完成守夜仪式',
    detail: '守夜残影已散去。走近星门按 E，将三域灯火汇入环心，触发正式结局。',
    rewardText: '正式结局 · 通关标记',
    rewards: [],
  },
];

const TASK_MAP = new Map<MainlineTaskId, MainlineTaskDefinition>(MAINLINE_TASKS.map((task) => [task.id, task]));
const TASK_ID_SET = new Set<string>(MAINLINE_TASK_ORDER);

export function getMainlineTask(id: MainlineTaskId): MainlineTaskDefinition {
  return TASK_MAP.get(id)!;
}

export function createInitialMainline(): SaveMainline {
  return {
    started: false,
    activeTaskId: null,
    completed: [],
    claimedRewards: [],
    pendingRewards: [],
    defeatedElites: [],
    defeatedBosses: [],
    endingSeen: false,
    endingCount: 0,
    sideKeeperStage: 0,
    sideRangerStage: 0,
  };
}

export function cloneMainline(state: SaveMainline): SaveMainline {
  return {
    ...state,
    completed: [...state.completed],
    claimedRewards: [...state.claimedRewards],
    pendingRewards: [...state.pendingRewards],
    defeatedElites: [...state.defeatedElites],
    defeatedBosses: [...state.defeatedBosses],
  };
}

function uniqueAllowed<T extends string>(value: unknown, allowed: readonly T[] | Set<string>, limit: number): T[] {
  if (!Array.isArray(value)) return [];
  const allow = allowed instanceof Set ? allowed : new Set<string>(allowed);
  const result: T[] = [];
  for (const entry of value) {
    if (typeof entry === 'string' && allow.has(entry) && !result.includes(entry as T)) {
      result.push(entry as T);
      if (result.length >= limit) break;
    }
  }
  return result;
}

function clampStage(value: unknown, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(max, Math.trunc(value)));
}

/** Recomputes the canonical active task; monotonic prefix only, safe on corrupted saves. */
function normalizeMainline(state: SaveMainline): SaveMainline {
  const completedSet = new Set(state.completed);
  // Only a monotonic prefix is a reachable progression state. Out-of-order or
  // fabricated completion entries from a corrupted save are discarded.
  const completed: MainlineTaskId[] = [];
  for (const id of MAINLINE_TASK_ORDER) {
    if (!completedSet.has(id)) break;
    completed.push(id);
  }
  const completedNow = new Set(completed);
  const started = state.started || completedNow.has('main-04');
  let activeTaskId: MainlineTaskId | null = null;
  if (started && !state.endingSeen) {
    activeTaskId = MAINLINE_TASK_ORDER.find((id) => !completedNow.has(id)) ?? null;
  }
  const defeatedElites = uniqueAllowed<MainlineEnemyId>(state.defeatedElites, MAINLINE_ELITE_IDS, 8);
  const defeatedBosses = uniqueAllowed<MainlineEnemyId>(state.defeatedBosses, MAINLINE_BOSS_IDS, 8);
  const claimed = uniqueAllowed<MainlineTaskId>(state.claimedRewards, TASK_ID_SET, MAINLINE_TASK_ORDER.length);
  const pending = uniqueAllowed<MainlineTaskId>(state.pendingRewards, TASK_ID_SET, MAINLINE_TASK_ORDER.length);
  return {
    started,
    activeTaskId,
    completed,
    claimedRewards: claimed,
    pendingRewards: pending,
    defeatedElites,
    defeatedBosses,
    endingSeen: state.endingSeen,
    endingCount: state.endingSeen ? Math.max(1, state.endingCount) : 0,
    sideKeeperStage: clampStage(state.sideKeeperStage, 2),
    sideRangerStage: clampStage(state.sideRangerStage, 2),
  };
}

export function sanitizeMainline(value: unknown): SaveMainline {
  const base = createInitialMainline();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return base;
  const raw = value as Record<string, unknown>;
  base.started = raw.started === true;
  base.completed = uniqueAllowed<MainlineTaskId>(raw.completed, TASK_ID_SET, MAINLINE_TASK_ORDER.length);
  base.claimedRewards = uniqueAllowed<MainlineTaskId>(raw.claimedRewards, TASK_ID_SET, MAINLINE_TASK_ORDER.length);
  base.pendingRewards = uniqueAllowed<MainlineTaskId>(raw.pendingRewards, TASK_ID_SET, MAINLINE_TASK_ORDER.length);
  base.defeatedElites = uniqueAllowed<MainlineEnemyId>(raw.defeatedElites, MAINLINE_ELITE_IDS, 8);
  base.defeatedBosses = uniqueAllowed<MainlineEnemyId>(raw.defeatedBosses, MAINLINE_BOSS_IDS, 8);
  base.endingSeen = raw.endingSeen === true;
  base.endingCount = typeof raw.endingCount === 'number' && Number.isFinite(raw.endingCount)
    ? Math.max(0, Math.floor(raw.endingCount))
    : base.endingSeen ? 1 : 0;
  base.sideKeeperStage = clampStage(raw.sideKeeperStage, 2);
  base.sideRangerStage = clampStage(raw.sideRangerStage, 2);
  // Honor a valid activeTaskId only as a hint; normalize recomputes canonical order.
  const normalized = normalizeMainline(base);
  if (normalized.endingSeen) {
    // An ending flag means the whole mainline is complete; keep saves coherent
    // even if earlier completion entries were lost or fabricated.
    normalized.started = true;
    normalized.completed = [...MAINLINE_TASK_ORDER];
    normalized.activeTaskId = null;
  }
  return normalized;
}

function completeTask(state: SaveMainline, task: MainlineTaskDefinition): void {
  if (!state.completed.includes(task.id)) state.completed.push(task.id);
  if (task.id === 'main-04') state.started = true;
  const order = MAINLINE_TASK_ORDER;
  state.completed = order.filter((id) => state.completed.includes(id));
}

function advanceActive(state: SaveMainline): void {
  if (!state.started || state.endingSeen) {
    state.activeTaskId = null;
    return;
  }
  state.activeTaskId = MAINLINE_TASK_ORDER.find((id) => !state.completed.includes(id)) ?? null;
}

function legacyDone(state: SaveMainline, id: 'main-01' | 'main-02' | 'main-03'): boolean {
  return state.completed.includes(id);
}

function autoConditionMet(task: MainlineTaskDefinition, state: SaveMainline, ctx: MainlineContext): boolean {
  if (task.id === 'main-05') return state.defeatedElites.includes('elite-grove');
  if (task.id === 'main-06') return ctx.wetlandVisited && ctx.wetlandLoreCount >= 1;
  if (task.id === 'main-07') return state.defeatedElites.includes('elite-reed');
  if (task.id === 'main-08') return state.defeatedBosses.includes('boss-mire');
  // The three-mirror puzzle only exists inside Frostveil; solving it
  // necessarily means the player entered the region (even if they skipped
  // examining the north-gate stele that sets frostveil.visited).
  if (task.id === 'main-10') return ctx.frostveilMirrorSolved;
  if (task.id === 'main-11') return state.defeatedElites.includes('elite-frost');
  if (task.id === 'main-12') return state.defeatedBosses.includes('boss-frost');
  if (task.id === 'main-14') return state.defeatedBosses.includes('boss-gate');
  return false;
}

/**
 * Pure sync: maps legacy quest completions into main-01..03 and advances any
 * currently active automatic/combat tasks whose real game conditions are met.
 * Never auto-skips talk or ending-interaction tasks.
 */
export function syncMainline(save: SaveMainline, ctx: MainlineContext): MainlineSyncResult {
  const state = cloneMainline(save);
  const completedNow: MainlineTaskDefinition[] = [];
  const mark = (id: MainlineTaskId): void => {
    if (state.completed.includes(id)) return;
    const task = getMainlineTask(id);
    completeTask(state, task);
    completedNow.push(task);
  };
  if (ctx.quests.ember.status === 'completed') mark('main-01');
  if (ctx.quests.highland.status === 'completed') mark('main-02');
  if (ctx.quests.night.status === 'completed') mark('main-03');
  if (state.started) {
    let guard = 0;
    while (guard < 20) {
      guard += 1;
      advanceActive(state);
      const active = state.activeTaskId;
      if (!active) break;
      const task = getMainlineTask(active);
      if (task.kind !== 'combat' && task.kind !== 'auto') break;
      if (!autoConditionMet(task, state, ctx)) break;
      completeTask(state, task);
      completedNow.push(task);
    }
  }
  const normalized = normalizeMainline(state);
  return { state: normalized, completedNow };
}

/** Returns the mainline talk offer for a given NPC, or null. */
export function getMainlineNpcOffer(
  save: SaveMainline,
  npcId: NpcId,
): { task: MainlineTaskDefinition; label: string } | null {
  if (save.endingSeen) return null;
  if (npcId === 'keeper' && !save.started && !save.completed.includes('main-04')) {
    if (legacyDone(save, 'main-01') && legacyDone(save, 'main-02') && legacyDone(save, 'main-03')) {
      return { task: getMainlineTask('main-04'), label: '主线 · 星岚的异象' };
    }
    return null;
  }
  if (save.started && save.activeTaskId) {
    const task = getMainlineTask(save.activeTaskId);
    if (task.kind === 'talk' && task.targetNpc === npcId) {
      return { task, label: `主线 · ${task.name}` };
    }
  }
  return null;
}

/** Complete a talk-gated mainline task for `npcId`; idempotent. */
export function completeMainlineTalk(save: SaveMainline, npcId: NpcId, ctx: MainlineContext): MainlineTalkResult {
  const synced = syncMainline(save, ctx).state;
  const offer = getMainlineNpcOffer(synced, npcId);
  if (!offer) return { state: synced, completed: null, completedNow: [] };
  const next = cloneMainline(synced);
  completeTask(next, offer.task);
  if (offer.task.id === 'main-04') next.started = true;
  advanceActive(next);
  // A talk task may unlock an auto condition already satisfied in the world.
  const chained = syncMainline(next, ctx);
  return { state: chained.state, completed: offer.task, completedNow: chained.completedNow };
}

/** Record a mainline elite/boss defeat; returns true on first kill. */
export function recordMainlineEnemyDefeat(
  save: SaveMainline,
  enemyId: MainlineEnemyId,
): { state: SaveMainline; firstKill: boolean } {
  const state = cloneMainline(save);
  const isElite = MAINLINE_ELITE_IDS.includes(enemyId);
  const list = isElite ? state.defeatedElites : state.defeatedBosses;
  const firstKill = !list.includes(enemyId);
  if (firstKill) list.push(enemyId);
  return { state, firstKill };
}

/** Ids of mainline enemies that should exist for the current task, excluding defeated ones. */
export function getMainlineEnemyActiveIds(save: SaveMainline): MainlineEnemyId[] {
  const active: MainlineEnemyId[] = [];
  const consider = (taskId: MainlineTaskId, enemyId: MainlineEnemyId): void => {
    if (save.activeTaskId !== taskId) return;
    const defeated = MAINLINE_ELITE_IDS.includes(enemyId) ? save.defeatedElites : save.defeatedBosses;
    if (!defeated.includes(enemyId)) active.push(enemyId);
  };
  consider('main-05', 'elite-grove');
  consider('main-07', 'elite-reed');
  consider('main-08', 'boss-mire');
  consider('main-11', 'elite-frost');
  consider('main-12', 'boss-frost');
  consider('main-14', 'boss-gate');
  return active;
}

/** All mainline enemies related to a task (for persisted-defeat restore logic). */
export function getMainlineEnemyIdsForTask(taskId: MainlineTaskId): MainlineEnemyId[] {
  const task = TASK_MAP.get(taskId);
  return task?.enemyId ? [task.enemyId] : [];
}

/** Marks the formal ending as seen, completing main-15. */
export function completeMainlineEnding(save: SaveMainline): SaveMainline | null {
  if (save.endingSeen) return null;
  if (save.activeTaskId !== 'main-15') return null;
  const state = cloneMainline(save);
  completeTask(state, getMainlineTask('main-15'));
  state.endingSeen = true;
  state.endingCount = Math.max(1, state.endingCount + 1);
  state.activeTaskId = null;
  return normalizeMainline(state);
}

export interface MainlineTaskView {
  taskId: MainlineTaskId | null;
  name: string;
  chapter: MainlineActId;
  actLabel: string;
  objective: string;
  detail: string;
  rewardText: string;
  progressText: string;
  completedCount: number;
  totalCount: number;
  started: boolean;
  endingSeen: boolean;
  offerLabel: string | null;
}

export function getMainlineActLabel(task: MainlineTaskDefinition): string {
  if (task.chapter === 'ending') return '终章 · 长夜有灯';
  if (task.chapter === 'act3') return '第三幕 · 霜垣盐原';
  if (task.chapter === 'act2') return '第二幕 · 沉星渡湿地';
  return '第一幕 · 星岚驿';
}

/** UI projection used by HUD, quest log and debug snapshot. */
export function getMainlineView(save: SaveMainline): MainlineTaskView {
  const completedCount = save.completed.length;
  const totalCount = MAINLINE_TASK_ORDER.length;
  if (save.endingSeen) {
    return {
      taskId: null,
      name: '长夜有灯',
      chapter: 'ending',
      actLabel: '终章 · 长夜有灯',
      objective: '主线已完成',
      detail: '三域灯火同燃，星门已完成黎明校准。世界仍可自由探索。',
      rewardText: '通关存档已记录',
      progressText: `主线完成 ${completedCount} / ${totalCount}`,
      completedCount,
      totalCount,
      started: true,
      endingSeen: true,
      offerLabel: null,
    };
  }
  if (!save.started) {
    const legacyCount = ['main-01', 'main-02', 'main-03'].filter((id) => save.completed.includes(id as MainlineTaskId)).length;
    const ready = legacyCount === 3;
    return {
      taskId: ready ? 'main-04' : 'main-01',
      name: ready ? '星岚的异象' : '驿火重燃',
      chapter: 'act1',
      actLabel: '第一幕 · 星岚驿',
      objective: ready ? '回到星岚驿，与岑岚交谈' : '完成星岚驿的三件旧委托',
      detail: ready
        ? '三件旧委托已完成。岑岚似乎还有话要说，回去找她。'
        : '完成驿火重燃、高地驱扰、夜巡星岚，星岚驿的异象会逐渐显露。',
      rewardText: ready ? '主线开启' : '旧委托奖励',
      progressText: ready ? '序章委托 3 / 3' : `序章委托 ${legacyCount} / 3`,
      completedCount,
      totalCount,
      started: false,
      endingSeen: false,
      offerLabel: ready ? '主线 · 星岚的异象' : null,
    };
  }
  const task = save.activeTaskId ? getMainlineTask(save.activeTaskId) : getMainlineTask('main-15');
  const taskIndex = MAINLINE_TASK_ORDER.indexOf(task.id) + 1;
  return {
    taskId: task.id,
    name: task.name,
    chapter: task.chapter,
    actLabel: getMainlineActLabel(task),
    objective: task.objective,
    detail: task.detail,
    rewardText: task.rewardText,
    progressText: `主线 ${taskIndex} / ${totalCount}`,
    completedCount,
    totalCount,
    started: true,
    endingSeen: false,
    offerLabel: null,
  };
}

/** Reward items are granted exactly once per completed task; full bags queue. */
export function getTaskRewardKey(taskId: MainlineTaskId): MainlineTaskId {
  return taskId;
}

export interface MainlineTalkCopy {
  offerLines: string[];
  offerLabel: string;
  ackLines: string[];
}

export function getMainlineTalkCopy(task: MainlineTaskDefinition): MainlineTalkCopy {
  switch (task.id) {
    case 'main-04':
      return {
        offerLabel: '主线 · 星岚的异象',
        offerLines: [
          '三件委托都办得稳妥。可驿火虽然续上了，火色还是偏冷。',
          '东边林径近来有东西在截星辉——不是寻常游荡者。你愿意替我去看看吗？',
        ],
        ackLines: ['沿东侧林径往苔金林方向走，留意一个带着旧校准纹的影子。', '记住：先看清它的起手，再还击。'],
      };
    case 'main-09':
      return {
        offerLabel: '主线 · 回望与代价',
        offerLines: [
          '你从湿地回来了？雾是不是退了又聚？',
          '我早知道南边不对，可一个人守不过来。旧观测队当年从渡口北上去过霜垣。',
        ],
        ackLines: ['从星岚北门出去就是盐原。旧观星台在听风脊更北，那里应该藏着星门的真事。', '路上小心，别只盯着脚下。'],
      };
    case 'main-13':
      return {
        offerLabel: '主线 · 门前抉择',
        offerLines: [
          '你看到星晷里的旧图景了。旧观测队想让一个人留在门里，做新的灯芯。',
          '我不愿你走那条路。可三域的灯若能一起点着，星门就不必再困住谁。',
        ],
        ackLines: ['去吧，到星门前。守夜残影会试着拦你——它只是在守旧规矩。', '别怕。这一次，我们都在。'],
      };
    default:
      return {
        offerLabel: `主线 · ${task.name}`,
        offerLines: [task.detail],
        ackLines: ['路上小心。'],
      };
  }
}

export function getMainlineEndingNpcLine(npcId: NpcId): string | null {
  if (npcId === 'keeper') return '天亮了。驿火这一回不是勉强续着，是暖的。';
  if (npcId === 'artisan') return '我把旧模重新开了一遍，多打了几枚灯芯。以后灯不用只靠一个人添。';
  if (npcId === 'ranger') return '北边的路我重新走过了。清晨的湿地，比夜里好认得多。';
  return null;
}

/** Phase 13-E optional side stories: 0 locked/not accepted, 1 in progress, 2 completed. */
export function acceptMainlineSide(save: SaveMainline, npcId: NpcId): SaveMainline | null {
  if (npcId === 'keeper' && save.sideKeeperStage === 0) {
    return { ...cloneMainline(save), sideKeeperStage: 1 };
  }
  if (npcId === 'ranger' && save.sideRangerStage === 0) {
    return { ...cloneMainline(save), sideRangerStage: 1 };
  }
  return null;
}

export function completeMainlineSide(save: SaveMainline, npcId: NpcId): SaveMainline | null {
  if (npcId === 'keeper' && save.sideKeeperStage === 1) {
    return { ...cloneMainline(save), sideKeeperStage: 2 };
  }
  if (npcId === 'ranger' && save.sideRangerStage === 1) {
    return { ...cloneMainline(save), sideRangerStage: 2 };
  }
  return null;
}

export function getMainlineSideOffer(
  save: SaveMainline,
  npcId: NpcId,
  items: { starlightGrass: number; sunkenSand: number },
): { label: string; lines: string[]; ackLines: string[] } | null {
  if (!save.started && !save.endingSeen) return null;
  if (npcId === 'keeper') {
    if (save.sideKeeperStage === 0) {
      return {
        label: '支线 · 岑岚的旧灯芯',
        lines: [
          '旧灯芯是我师父留下的，烧了很多年，芯里已经发脆。',
          '我想照着原样再编一枚备着——要两束星辉草。你路上要是见着，帮我带回来。',
        ],
        ackLines: ['不急。星辉草在林径和坡地都能见到，留意草叶背面的银光。'],
      };
    }
    if (save.sideKeeperStage === 1 && items.starlightGrass >= 2) {
      return {
        label: '支线 · 交付旧灯芯材料',
        lines: ['两束星辉草，正好够编一枚新灯芯。我这就把旧模重新穿上线。'],
        ackLines: ['这枚新灯芯留给你。旧灯芯我也收好了——不是念旧，是提醒灯要往下传。'],
      };
    }
    return null;
  }
  if (npcId === 'ranger') {
    if (save.sideRangerStage === 0) {
      return {
        label: '支线 · 云朔的北行路签',
        lines: [
          '旧观测队当年在湿地里留过沉星砂做的路签，夜里能反一点微光。',
          '我想沿着北去的路再系几枚，后来的人就不至于在雾里走岔。你能帮我带一撮沉星砂回来吗？',
        ],
        ackLines: ['沉星砂在湿地浅滩和旧营地附近能采到。带一撮就够。'],
      };
    }
    if (save.sideRangerStage === 1 && items.sunkenSand >= 1) {
      return {
        label: '支线 · 交付北行路签材料',
        lines: ['这就是沉星砂。握在手里还有一点水汽的凉。'],
        ackLines: ['路签我会系在北门和湿地之间。以后巡林，不用一个人摸黑了。'],
      };
    }
  }
  return null;
}

export function getMainlineSideStatusLine(save: SaveMainline, npcId: NpcId): string | null {
  if (npcId === 'keeper' && save.sideKeeperStage === 2) {
    return '新灯芯已经编好了。旧灯芯留着，是提醒；新灯芯亮着，是传下去。';
  }
  if (npcId === 'ranger' && save.sideRangerStage === 2) {
    return '路签系在北门了。后来的人顺着沉星砂的记号走，就不会在盐雾里迷路。';
  }
  return null;
}

/**
 * QA fixture only: builds a valid monotonic prefix that stops at `taskId` for
 * focused encounter tests (boss/side E2E). It never marks the ending and is
 * NOT used by the full-run completion script.
 */
export function createMainlinePrefix(taskId: MainlineTaskId): SaveMainline {
  const index = MAINLINE_TASK_ORDER.indexOf(taskId);
  const prefix = MAINLINE_TASK_ORDER.slice(0, Math.max(0, index));
  const base = createInitialMainline();
  const completed = [...prefix];
  const defeatedElites: MainlineEnemyId[] = [];
  const defeatedBosses: MainlineEnemyId[] = [];
  for (const id of prefix) {
    const task = MAINLINE_TASKS.find((entry) => entry.id === id);
    if (task?.kind === 'combat' && task.enemyId) {
      if (MAINLINE_BOSS_IDS.includes(task.enemyId)) defeatedBosses.push(task.enemyId);
      else if (MAINLINE_ELITE_IDS.includes(task.enemyId)) defeatedElites.push(task.enemyId);
    }
  }
  return sanitizeMainline({
    ...base,
    started: true,
    activeTaskId: taskId,
    completed,
    claimedRewards: [...completed],
    defeatedElites,
    defeatedBosses,
  });
}

/** Phase 14-B: nearest-goal guidance for the active mainline task (HUD + minimap). */
export interface MainlineGuidanceView {
  targetId: string;
  label: string;
  x: number;
  z: number;
  distance: number;
  text: string;
}

const NPC_GUIDANCE_FALLBACK: Record<NpcId, { x: number; z: number }> = {
  keeper: { x: 2, z: 35 },
  artisan: { x: -2.6, z: 34.35 },
  ranger: { x: 10, z: 33 },
};

export function getMainlineGuidance(
  save: SaveMainline,
  ctx: Pick<MainlineContext, 'wetlandVisited' | 'frostveilVisited'>,
  playerX: number,
  playerZ: number,
  npcPositions?: Partial<Record<NpcId, { x: number; z: number }>>,
): MainlineGuidanceView | null {
  if (!save.started || save.endingSeen || !save.activeTaskId) return null;
  let targetId = '';
  let label = '';
  let x = 0;
  let z = 0;
  const npc = (id: NpcId, text: string): void => {
    const pos = npcPositions?.[id] ?? NPC_GUIDANCE_FALLBACK[id];
    targetId = `npc-${id}`;
    label = text;
    x = pos.x;
    z = pos.z;
  };
  switch (save.activeTaskId) {
    case 'main-04':
    case 'main-13':
      npc('keeper', '星岚驿 · 岑岚');
      break;
    case 'main-05':
      targetId = 'elite-grove';
      label = '东林小径 · 林径狩影';
      x = 22;
      z = 5;
      break;
    case 'main-06':
      if (!ctx.wetlandVisited) {
        targetId = 'wetland-entry';
        label = '南坡缺口 · 沉星渡渡口';
        x = WETLAND_SPOTS.entry.x;
        z = WETLAND_SPOTS.entry.z;
      } else {
        targetId = 'wetland-ferry-log';
        label = '古渡口 · 旧记录';
        x = WETLAND_SPOTS.ferryLog.x;
        z = WETLAND_SPOTS.ferryLog.z;
      }
      break;
    case 'main-07':
      targetId = 'elite-reed';
      label = '芦苇栈道东侧 · 芦影哨卫';
      x = 34;
      z = 93;
      break;
    case 'main-08':
      targetId = 'boss-mire';
      label = '落星台潮门 · 蚀潮沼主';
      x = 18;
      z = 106;
      break;
    case 'main-09':
      npc('ranger', '星岚驿 · 云朔');
      break;
    case 'main-10':
      if (!ctx.frostveilVisited) {
        targetId = 'frostveil-gate';
        label = '星岚北门 · 盐碑';
        x = FROSTVEIL_SPOTS.northGate.x;
        z = FROSTVEIL_SPOTS.northGate.z;
      } else {
        targetId = 'frostveil-mirrors';
        label = '旧观星台 · 三面观星镜';
        x = FROSTVEIL_SPOTS.observatory.x;
        z = FROSTVEIL_SPOTS.observatory.z;
      }
      break;
    case 'main-11':
      targetId = 'elite-frost';
      label = '听风脊旧路 · 听风残卫';
      x = 16;
      z = -128;
      break;
    case 'main-12':
      targetId = 'boss-frost';
      label = '旧观星台前 · 霜镜司辰';
      x = -10;
      z = -164;
      break;
    case 'main-14':
      targetId = 'boss-gate';
      label = '星门南侧 · 守夜残影·无相';
      x = 0;
      z = -25;
      break;
    case 'main-15':
      targetId = 'astral-gate';
      label = '星门';
      x = ASTRAL_GATE.x;
      z = ASTRAL_GATE.z;
      break;
    default:
      return null;
  }
  const distance = Math.hypot(x - playerX, z - playerZ);
  return { targetId, label, x, z, distance, text: formatGuidanceText(label, distance, false) };
}

/** Phase 14-B: act-transition toast copy shown once when the next act becomes active. */
export function getActTransitionCopy(taskId: MainlineTaskId): { title: string; message: string } | null {
  if (taskId === 'main-06') {
    return {
      title: '第二幕 · 沉星渡湿地',
      message: '驿火的异样指向南方潮雾。从星岚南坡缺口下行，去沉星渡湿地读一处旧记录。',
    };
  }
  if (taskId === 'main-10') {
    return {
      title: '第三幕 · 霜垣盐原',
      message: '云朔的北行旧路指向霜垣。从星岚北门盐碑进入盐原，到旧观星台对齐三面观星镜。',
    };
  }
  if (taskId === 'main-15') {
    return {
      title: '终章 · 长夜有灯',
      message: '星门已在眼前。走近星门按 E，把三域灯火汇入环心。',
    };
  }
  return null;
}

/** Phase 14-B: context-sensitive progress hint appended to an NPC's opening dialogue lines. */
export function getMainlineProgressHint(save: SaveMainline, npcId: NpcId): string | null {
  if (!save.started || save.endingSeen || !save.activeTaskId) return null;
  if (getMainlineNpcOffer(save, npcId)) return null;
  const taskId = save.activeTaskId;
  if (npcId === 'keeper') {
    switch (taskId) {
      case 'main-05':
        return '东林那边的树影比往常沉。沿东侧林径走，留意旧校准纹的痕迹；它一蓄力就侧开，别硬接。';
      case 'main-06':
        return '南边的雾又压过来了。从南坡缺口下去就是沉星渡，渡口和塔边都有旧记录，读一页就好。';
      case 'main-07':
        return '湿地的芦影哨卫盘在栈道东侧。它横扫之前地上会亮圈，先退出去再回来。';
      case 'main-08':
        return '潮门在落星台前。蚀潮沼主半血后会连爪，看清预警再贴近，别贪最后一刀。';
      case 'main-10':
        return '出了北门先看盐碑。进了盐原别急着往深处闯，旧观星台的三面镜子会给你提示。';
      case 'main-11':
        return '听风脊上的残卫会用扇形霜晶远射。别站在它正前方，从侧面贴近。';
      case 'main-12':
        return '霜镜司辰半血后会开裂。它贴上来时会绽开霜环，先拉开距离，等它收招。';
      case 'main-14':
        return '星门前那道残影是在守旧规矩。看清地上的环和十字星爆，从空隙穿出去。';
      case 'main-15':
        return '只差最后一步了。去星门，把三域灯火汇进环心。天亮之后，这里还是你的家。';
      default:
        return null;
    }
  }
  if (npcId === 'ranger') {
    switch (taskId) {
      case 'main-05':
        return '东林的影子跑得快。它一蓄力你就侧开，等它突进落空再还击。';
      case 'main-06':
        return '渡口旧日志写着潮雾的来路。读完一页，星络就会把下一处异动标出来。';
      case 'main-07':
        return '芦影哨卫的横扫范围不小，但收招慢。退开预警圈，趁它收招再上。';
      case 'main-08':
        return '沼主第二阶段会震地也会连爪。别站在圈里硬拼，留一点体力闪避。';
      case 'main-10':
        return '从北门盐碑一路往北，听风脊后再到旧观星台。三面镜子对齐，星晷才会亮。';
      case 'main-11':
        return '听风残卫的霜晶是三连扇形，往它侧翼绕着走，别直线后退。';
      case 'main-12':
        return '霜镜司辰近身会放霜环。它冲上来时先拉开，等环散了再贴回去。';
      case 'main-14':
        return '残影的十字星爆看着密，其实中间有空隙。别站在环心，也别贪刀。';
      case 'main-15':
        return '星门在等你。去吧，云朔。';
      default:
        return null;
    }
  }
  if (npcId === 'artisan') {
    if (taskId === 'main-05' || taskId === 'main-07' || taskId === 'main-11') {
      return '要出门打架，先把武器强化一级，再带足恢复药剂。工坊的炉子一直热着。';
    }
    if (taskId === 'main-08' || taskId === 'main-12' || taskId === 'main-14') {
      return 'Boss 半血后会换招。别省药剂，也别把体力一次用空。';
    }
  }
  return null;
}