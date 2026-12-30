/**
 * Phase 11-C: lightweight, state-driven newcomer hints.
 *
 * Hints are short single-line "travel notes" shown one at a time in a
 * non-blocking HUD card. They never pause the game, never gate combat or
 * exploration and never form a scripted tutorial chain. Each hint is shown at
 * most once, can be dismissed individually, and can be turned off entirely
 * from the card or the pause menu. Legacy saves (no `tutorial` field) start
 * with every hint already marked seen so returning players are not taught
 * things they already know.
 */

export type TutorialHintId =
  | 'move'
  | 'interact'
  | 'gather'
  | 'combat'
  | 'inventory'
  | 'craft'
  | 'npc'
  | 'map'
  | 'journal';

export interface TutorialHintDefinition {
  id: TutorialHintId;
  keyHint: string;
  title: string;
  text: string;
}

export const TUTORIAL_HINTS: readonly TutorialHintDefinition[] = [
  {
    id: 'move',
    keyHint: 'WASD · 鼠标',
    title: '先四处走走',
    text: 'WASD 移动，鼠标转动视角；Shift 疾跑，空格跳跃，F 翻滚。',
  },
  {
    id: 'interact',
    keyHint: 'E',
    title: '靠近后按 E',
    text: '准星或脚步靠近可交互目标时，按 E 唤醒星标、采集或查看。',
  },
  {
    id: 'gather',
    keyHint: 'E · 采集',
    title: '路边的材料',
    text: '发亮的资源点可以采集。材料会自动放进背包，也会随日子重新长出来。',
  },
  {
    id: 'combat',
    keyHint: 'J / K / 鼠标',
    title: '拔剑应对',
    text: 'J 或左键轻击，K 或右键重击；敌人抬手时按 F 翻滚躲开，再找空隙反击。',
  },
  {
    id: 'inventory',
    keyHint: 'B',
    title: '打开行囊',
    text: '按 B 查看背包、装备与使用物品。采集到的东西都在这里。',
  },
  {
    id: 'craft',
    keyHint: '工作台',
    title: '工坊与营火',
    text: '星岚驿的工作台可以制作与强化，余烬旁可以休整回复。',
  },
  {
    id: 'npc',
    keyHint: 'E · 交谈',
    title: '和驿站的人聊聊',
    text: '靠近岑岚、闻砚或云朔按 E 交谈。留意他们说的话，有时会托付事情。',
  },
  {
    id: 'map',
    keyHint: 'L · 任务札记',
    title: '看看任务札记',
    text: '按 L 打开札记，查看任务、区域线索与熟练度进度；小地图始终在右上角。',
  },
  {
    id: 'journal',
    keyHint: 'V · 旅者见闻录',
    title: '记下沿途见闻',
    text: '按 V 翻开旅者见闻录：走过的地标、遇到的人、经历的天气，都会留下短记。',
  },
];

export const TUTORIAL_HINT_IDS: readonly TutorialHintId[] = TUTORIAL_HINTS.map((hint) => hint.id);
const TUTORIAL_HINT_ID_SET: ReadonlySet<string> = new Set(TUTORIAL_HINT_IDS);
export const TUTORIAL_HINT_MAP: ReadonlyMap<TutorialHintId, TutorialHintDefinition> = new Map(
  TUTORIAL_HINTS.map((hint) => [hint.id, hint]),
);

export interface SaveTutorial {
  /** Hint ids that have already been shown (or, for legacy saves, all ids). */
  seen: string[];
  /** Master switch; turning it off hides the card and suppresses future hints. */
  enabled: boolean;
}

export function createInitialTutorial(): SaveTutorial {
  return { seen: [], enabled: true };
}

export function cloneTutorial(tutorial: SaveTutorial): SaveTutorial {
  return { seen: [...tutorial.seen], enabled: tutorial.enabled };
}

/**
 * Sanitizes persisted tutorial state. `legacy` is true when the raw save had no
 * `tutorial` key at all (old v6 saves created before Phase 11): those return
 * every hint as already seen, while a corrupted-but-present field keeps only
 * the valid ids it contains.
 */
export function sanitizeTutorial(value: unknown, legacy = false): SaveTutorial {
  if (value === null || value === undefined || typeof value !== 'object') {
    if (legacy) return { seen: [...TUTORIAL_HINT_IDS], enabled: true };
    return createInitialTutorial();
  }
  const raw = value as Record<string, unknown>;
  const seen: string[] = [];
  if (Array.isArray(raw.seen)) {
    for (const item of raw.seen) {
      if (typeof item === 'string' && TUTORIAL_HINT_ID_SET.has(item) && !seen.includes(item)) {
        seen.push(item);
      }
    }
  }
  const enabled = raw.enabled === false ? false : true;
  return { seen, enabled };
}

export function markTutorialSeen(tutorial: SaveTutorial, id: string): SaveTutorial {
  if (!TUTORIAL_HINT_ID_SET.has(id) || tutorial.seen.includes(id)) return cloneTutorial(tutorial);
  return { seen: [...tutorial.seen, id], enabled: tutorial.enabled };
}

export function setTutorialEnabled(tutorial: SaveTutorial, enabled: boolean): SaveTutorial {
  return { seen: [...tutorial.seen], enabled };
}

export function allTutorialHintsSeen(tutorial: SaveTutorial): boolean {
  return TUTORIAL_HINT_IDS.every((id) => tutorial.seen.includes(id));
}

/** Behaviour signals gathered by the app each tick; all are cheap booleans/counts. */
export interface TutorialContext {
  /** Seconds since entering active exploration for this life. */
  elapsed: number;
  /** Whether any interaction target is currently offered. */
  anyPrompt: boolean;
  /** Resolved interaction kind (`resource`, `npc`, `workbench`, …) or null. */
  promptKind: string | null;
  /** Player requested an attack at least once. */
  hasAttacked: boolean;
  /** Total items gathered this life. */
  gatheredCount: number;
  /** Inventory panel opened at least once this life. */
  inventoryOpened: boolean;
  /** Station panel opened at least once this life. */
  stationOpened: boolean;
  /** Dialogue opened at least once this life. */
  dialogueOpened: boolean;
  /** Number of journal entries currently unlocked. */
  journalUnlockedCount: number;
}

export function createTutorialContext(partial: Partial<TutorialContext> = {}): TutorialContext {
  return {
    elapsed: 0,
    anyPrompt: false,
    promptKind: null,
    hasAttacked: false,
    gatheredCount: 0,
    inventoryOpened: false,
    stationOpened: false,
    dialogueOpened: false,
    journalUnlockedCount: 0,
    ...partial,
  };
}

/** Per-hint condition; kept exported so unit tests can pin each trigger. */
export function tutorialHintCondition(id: TutorialHintId, ctx: TutorialContext): boolean {
  switch (id) {
    case 'move':
      return ctx.elapsed >= 1.2;
    case 'interact':
      return ctx.anyPrompt;
    case 'gather':
      return ctx.promptKind === 'resource' || ctx.gatheredCount > 0;
    case 'combat':
      return ctx.hasAttacked;
    case 'inventory':
      return ctx.inventoryOpened || ctx.gatheredCount > 0;
    case 'craft':
      return ctx.promptKind === 'workbench' || ctx.stationOpened;
    case 'npc':
      return ctx.promptKind === 'npc' || ctx.dialogueOpened;
    case 'map':
      return ctx.elapsed >= 12;
    case 'journal':
      return ctx.elapsed >= 14 && ctx.journalUnlockedCount > 0;
    default:
      return false;
  }
}

/**
 * Picks at most one hint to show. Returns null while another hint is active,
 * during cooldown, when hints are disabled, or when nothing new applies.
 */
export function pickTutorialHint(
  tutorial: SaveTutorial,
  ctx: TutorialContext,
  activeHint: TutorialHintId | null,
  cooldownSeconds: number,
): TutorialHintDefinition | null {
  if (!tutorial.enabled || activeHint !== null || cooldownSeconds > 0) return null;
  // Phase 15-A: prefer the hint that matches the interaction the player is
  // actually standing at (resource -> gather, npc -> npc, station -> craft)
  // instead of always showing the generic "press E" note first.
  const promptHint: TutorialHintId | null =
    ctx.promptKind === 'resource'
      ? 'gather'
      : ctx.promptKind === 'npc'
        ? 'npc'
        : ctx.promptKind === 'workbench' || ctx.promptKind === 'rest'
          ? 'craft'
          : null;
  if (promptHint) {
    const specific = TUTORIAL_HINT_MAP.get(promptHint);
    if (specific && !tutorial.seen.includes(specific.id) && tutorialHintCondition(specific.id, ctx)) {
      return specific;
    }
  }
  for (const hint of TUTORIAL_HINTS) {
    if (tutorial.seen.includes(hint.id)) continue;
    if (tutorialHintCondition(hint.id, ctx)) return hint;
  }
  return null;
}

export function tutorialHintView(hint: TutorialHintDefinition): {
  id: TutorialHintId;
  keyHint: string;
  title: string;
  text: string;
} {
  return { id: hint.id, keyHint: hint.keyHint, title: hint.title, text: hint.text };
}