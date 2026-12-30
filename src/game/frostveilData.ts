import {
  addItem,
  type InventoryState,
} from './inventory';

/** Phase 08-C: additive save slice for the Frostveil Saltlands vertical slice. */
export interface SaveFrostveil {
  visited: boolean;
  gateClue: boolean;
  basinClue: boolean;
  ridgeClue: boolean;
  observatoryLit: boolean;
  rewardClaimed: boolean;
}

export function createInitialFrostveil(): SaveFrostveil {
  return {
    visited: false,
    gateClue: false,
    basinClue: false,
    ridgeClue: false,
    observatoryLit: false,
    rewardClaimed: false,
  };
}

export function cloneFrostveil(state: SaveFrostveil): SaveFrostveil {
  return { ...state };
}

/** Sanitizes additive fields; older v1–v6 saves without `frostveil` get defaults. */
export function sanitizeFrostveil(value: unknown): SaveFrostveil {
  const result = createInitialFrostveil();
  if (!value || typeof value !== 'object') return result;
  const raw = value as Record<string, unknown>;
  result.visited = raw.visited === true;
  result.gateClue = raw.gateClue === true;
  result.basinClue = raw.basinClue === true;
  result.ridgeClue = raw.ridgeClue === true;
  result.rewardClaimed = raw.rewardClaimed === true;
  result.observatoryLit = raw.observatoryLit === true || result.rewardClaimed;
  return result;
}

export const FROSTVEIL_CLUES = [
  { id: 'gate', name: '北门盐碑', hint: '星岚北门外的盐蚀路碑。' },
  { id: 'basin', name: '盐镜刻痕', hint: '盐镜盆地边缘的旧观测刻度。' },
  { id: 'ridge', name: '听风石', hint: '听风脊上的风蚀测风石。' },
] as const;

export type FrostveilClueId = (typeof FROSTVEIL_CLUES)[number]['id'];

export interface FrostveilInteractionState {
  key: 'gate' | 'basin-clue' | 'ridge-clue' | 'observatory';
  x: number;
  z: number;
  radius: number;
  text: string;
  enabled: boolean;
}

export const FROSTVEIL_REWARD_ITEM = 'stargazer-lens';

export function observatoryReady(state: SaveFrostveil): boolean {
  return state.visited && state.gateClue && state.basinClue && state.ridgeClue;
}

export function frostveilClueCount(state: SaveFrostveil): number {
  return (state.gateClue ? 1 : 0) + (state.basinClue ? 1 : 0) + (state.ridgeClue ? 1 : 0);
}

export function readFrostveilClue(state: SaveFrostveil, id: FrostveilClueId): SaveFrostveil {
  if (id === 'gate') return { ...state, visited: true, gateClue: true };
  if (id === 'basin') return { ...state, basinClue: true };
  return { ...state, ridgeClue: true };
}

export interface ObservatoryResult {
  ok: boolean;
  reason?: 'missing-clues' | 'already-claimed' | 'inventory-full';
  state: SaveFrostveil;
  inventory: InventoryState;
  grantedItemId?: string;
}

/**
 * Idempotent observatory reward: requires all three clues and grants one
 * unique `stargazer-lens`. A full backpack keeps the objective open.
 */
export function completeObservatory(
  inventory: InventoryState,
  state: SaveFrostveil,
): ObservatoryResult {
  if (state.rewardClaimed) {
    return { ok: false, reason: 'already-claimed', state, inventory };
  }
  if (!observatoryReady(state)) {
    return { ok: false, reason: 'missing-clues', state, inventory };
  }
  const added = addItem(inventory, FROSTVEIL_REWARD_ITEM, 1);
  if (!added.ok) {
    return { ok: false, reason: 'inventory-full', state, inventory };
  }
  return {
    ok: true,
    state: { ...state, observatoryLit: true, rewardClaimed: true },
    inventory: added.inventory,
    grantedItemId: FROSTVEIL_REWARD_ITEM,
  };
}

export function frostveilInteractions(state: SaveFrostveil): FrostveilInteractionState[] {
  return [
    {
      key: 'gate',
      x: 0,
      z: -59.6,
      radius: 3.4,
      text: state.gateClue ? '查看 · 星岚北门盐碑' : '察看 · 星岚北门盐碑',
      enabled: true,
    },
    {
      key: 'basin-clue',
      x: 11,
      z: -112,
      radius: 2.9,
      text: state.basinClue ? '回看 · 盐镜刻痕' : '辨认 · 盐镜刻痕',
      enabled: true,
    },
    {
      key: 'ridge-clue',
      x: 26,
      z: -144,
      radius: 3.0,
      text: state.ridgeClue ? '回看 · 听风石' : '聆听 · 听风石',
      enabled: true,
    },
    {
      key: 'observatory',
      x: -10,
      z: -168.6,
      radius: 3.6,
      text: state.rewardClaimed
        ? '回望 · 旧观星台星晷'
        : observatoryReady(state)
          ? '校准 · 旧观星台星晷'
          : `检查 · 旧观星台星晷（线索 ${frostveilClueCount(state)} / 3）`,
      enabled: true,
    },
  ];
}