import { countItem, type InventoryState } from './inventory';
import type { NpcId } from './npcData';
import {
  PATROL_SITE_IDS,
  PATROL_SITES,
  QUEST_DEFINITIONS,
  QUEST_ORDER,
  computeEmberStep,
  isQuestPrerequisiteMet,
  type QuestId,
  type SaveQuests,
} from './quests';

/**
 * Phase 12-C: first-hour guidance for the three Xinglan main commissions.
 *
 * The HUD tracker already tells the player *what* to do; this module resolves
 * *where* that step lives in the world so the minimap can pulse the right
 * target and the tracker can show a short distance line. It only covers the
 * Xinglan region; wetland / Frostveil keep their own region objectives.
 */

export interface GuidanceNode {
  id: string;
  itemId: string;
  x: number;
  z: number;
  ready: boolean;
}

export interface QuestGuidance {
  targetId: string;
  label: string;
  x: number;
  z: number;
  distance: number;
  text: string;
}

export interface FirstHourGuidanceInput {
  playerX: number;
  playerZ: number;
  inXinglan: boolean;
  quests: SaveQuests;
  inventory: InventoryState;
  nodes: readonly GuidanceNode[];
  npcPositions: Partial<Record<NpcId, { x: number; z: number }>>;
}

const XINGLAN_WORKBENCH = { id: 'workbench', label: '星岚工坊', x: -5.2, z: 33.4 } as const;
const XINGLAN_REST = { id: 'rest', label: '驿火休憩处', x: 6.8, z: 30.0 } as const;
const HIGHLAND_CAMP = { id: 'highland-camp', label: '星风营地', x: -16, z: 14 } as const;
/** Resource nodes north of this Z belong to wetland / other regions. */
const XINGLAN_NODE_MAX_Z = 52;

const ITEM_LABELS: Record<string, string> = {
  'starlight-grass': '星辉草',
  frostwood: '沉霜木',
};

interface Target {
  id: string;
  label: string;
  x: number;
  z: number;
}

function distanceBetween(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function npcTarget(
  npcPositions: Partial<Record<NpcId, { x: number; z: number }>>,
  npcId: NpcId,
  fallback: Target,
): Target {
  const pos = npcPositions[npcId];
  if (pos) {
    return {
      id: npcId,
      label: QUEST_DEFINITIONS[QUEST_ORDER.find((id) => QUEST_DEFINITIONS[id].giverNpc === npcId) ?? 'ember'].giver,
      x: pos.x,
      z: pos.z,
    };
  }
  return fallback;
}

function activeQuestId(quests: SaveQuests): QuestId | null {
  for (const id of QUEST_ORDER) {
    if (quests[id].status === 'active') return id;
  }
  return null;
}

function availableQuestId(quests: SaveQuests): QuestId | null {
  let found: QuestId | null = null;
  for (const id of QUEST_ORDER) {
    const status = quests[id].status;
    if (status === 'not-started' && isQuestPrerequisiteMet(quests, id)) {
      if (found) return null;
      found = id;
    }
  }
  return found;
}

function nearestNodeTarget(
  playerX: number,
  playerZ: number,
  nodes: readonly GuidanceNode[],
  neededItems: readonly string[],
): { target: Target; waiting: boolean } | null {
  const candidates = nodes.filter(
    (node) => node.z < XINGLAN_NODE_MAX_Z && neededItems.includes(node.itemId),
  );
  if (candidates.length === 0) return null;
  const ready = candidates.filter((node) => node.ready);
  const pool = ready.length > 0 ? ready : candidates;
  let best = pool[0]!;
  let bestDistance = distanceBetween(playerX, playerZ, best.x, best.z);
  for (const node of pool.slice(1)) {
    const d = distanceBetween(playerX, playerZ, node.x, node.z);
    if (d < bestDistance) {
      best = node;
      bestDistance = d;
    }
  }
  return {
    target: {
      id: best.id,
      label: ITEM_LABELS[best.itemId] ?? best.itemId,
      x: best.x,
      z: best.z,
    },
    waiting: ready.length === 0,
  };
}

function resolveTarget(
  input: FirstHourGuidanceInput,
  activeId: QuestId | null,
  availableId: QuestId | null,
): { target: Target; waiting: boolean } | null {
  const { quests, inventory, nodes, npcPositions, playerX, playerZ } = input;
  const keeperFallback: Target = { id: 'keeper', label: '岑岚', x: 0, z: 26 };
  const rangerFallback: Target = { id: 'ranger', label: '云朔', x: 12, z: 22 };

  if (activeId === 'ember') {
    const step = computeEmberStep(inventory);
    if (step === 'deliver') {
      return { target: npcTarget(npcPositions, 'keeper', keeperFallback), waiting: false };
    }
    if (step === 'craft') {
      return { target: { ...XINGLAN_WORKBENCH }, waiting: false };
    }
    const needed: string[] = [];
    if (countItem(inventory, 'starlight-grass') < 2) needed.push('starlight-grass');
    if (countItem(inventory, 'frostwood') < 1) needed.push('frostwood');
    const nodeTarget = nearestNodeTarget(playerX, playerZ, nodes, needed);
    if (nodeTarget) return nodeTarget;
    return { target: { ...XINGLAN_WORKBENCH }, waiting: false };
  }

  if (activeId === 'highland') {
    if (quests.highland.step === 'clear') {
      return { target: { ...HIGHLAND_CAMP }, waiting: false };
    }
    return { target: npcTarget(npcPositions, 'keeper', keeperFallback), waiting: false };
  }

  if (activeId === 'night') {
    if (quests.night.step === 'prepare') {
      if (countItem(inventory, 'lamp-oil') < 1) {
        return { target: { ...XINGLAN_WORKBENCH }, waiting: false };
      }
      return { target: { ...XINGLAN_REST }, waiting: false };
    }
    if (quests.night.step === 'patrol') {
      let bestSiteId: (typeof PATROL_SITE_IDS)[number] | null = null;
      let bestDistance = Infinity;
      for (const siteId of PATROL_SITE_IDS) {
        if (quests.patrolSites[siteId]) continue;
        const site = PATROL_SITES[siteId];
        const d = distanceBetween(playerX, playerZ, site.x, site.z);
        if (d < bestDistance) {
          bestDistance = d;
          bestSiteId = siteId;
        }
      }
      if (bestSiteId) {
        const site = PATROL_SITES[bestSiteId];
        return { target: { id: `patrol-${site.id}`, label: site.name, x: site.x, z: site.z }, waiting: false };
      }
      return { target: npcTarget(npcPositions, 'ranger', rangerFallback), waiting: false };
    }
    return { target: npcTarget(npcPositions, 'ranger', rangerFallback), waiting: false };
  }

  if (availableId === 'ember' || availableId === 'highland') {
    return { target: npcTarget(npcPositions, 'keeper', keeperFallback), waiting: false };
  }
  if (availableId === 'night') {
    return { target: npcTarget(npcPositions, 'ranger', rangerFallback), waiting: false };
  }
  return null;
}

export function formatGuidanceText(label: string, distance: number, waiting: boolean): string {
  if (waiting) return `${label}（等待再生）`;
  if (distance < 3) return `就在附近：${label}`;
  return `最近目标：${label} · 约 ${Math.max(1, Math.round(distance))} m`;
}

/**
 * Resolve the current main-quest target for HUD / minimap guidance.
 * Returns null outside Xinglan or when all three main commissions are done.
 */
export function resolveQuestGuidance(input: FirstHourGuidanceInput): QuestGuidance | null {
  if (!input.inXinglan) return null;
  const activeId = activeQuestId(input.quests);
  const availableId = activeId ? null : availableQuestId(input.quests);
  const resolved = resolveTarget(input, activeId, availableId);
  if (!resolved) return null;
  const { target, waiting } = resolved;
  const distance = distanceBetween(input.playerX, input.playerZ, target.x, target.z);
  return {
    targetId: target.id,
    label: target.label,
    x: target.x,
    z: target.z,
    distance,
    text: formatGuidanceText(target.label, distance, waiting),
  };
}

/**
 * Build the post-turn-in "what now" line. Uses the quest tracker so the next
 * quest title / step stays single-sourced with the HUD.
 */
export function describeNextStep(
  quests: SaveQuests,
  tracker: { title: string; step: string } | null,
): string {
  if (!tracker) return '三件委托均已完成，可北行探索沉星渡湿地。';
  const nextActive = activeQuestId(quests);
  const prefix = nextActive ? '当前目标' : '下一步';
  return `${prefix}：${tracker.title} · ${tracker.step}。`;
}