import {
  addItem,
  type InventoryState,
} from './inventory';

/**
 * Phase 08-C / Phase 09-C: additive save slice for the Frostveil Saltlands.
 * All Phase 09 fields are primitives so SAVE_VERSION stays 6 and older saves
 * sanitize to the original vertical-slice defaults.
 */
export interface SaveFrostveil {
  visited: boolean;
  gateClue: boolean;
  basinClue: boolean;
  ridgeClue: boolean;
  observatoryLit: boolean;
  rewardClaimed: boolean;
  /** Side quest A "盐镜中的旧影": 0 locked, 1 case opened, 2 mirror read, 3 ledger read, 4 returned. */
  saltArchiveStage: number;
  /** Side quest B "听风者的遗愿": 0 locked, 1 strip taken, 2 ridge listened, 3 stele carved. */
  windVowStage: number;
  /** Observatory "星光三镜" puzzle: 0 north, 1 east, 2 south, 3 west. */
  mirrorA: number;
  mirrorB: number;
  mirrorC: number;
  mirrorSolved: boolean;
  mirrorRewardClaimed: boolean;
}

export const SALT_ARCHIVE_MAX_STAGE = 4;
export const WIND_VOW_MAX_STAGE = 3;
export const MIRROR_TARGET: readonly [number, number, number] = [0, 1, 0];
export const MIRROR_DIRECTION_NAMES = ['北', '东', '南', '西'] as const;

export function createInitialFrostveil(): SaveFrostveil {
  return {
    visited: false,
    gateClue: false,
    basinClue: false,
    ridgeClue: false,
    observatoryLit: false,
    rewardClaimed: false,
    saltArchiveStage: 0,
    windVowStage: 0,
    mirrorA: 0,
    mirrorB: 0,
    mirrorC: 0,
    mirrorSolved: false,
    mirrorRewardClaimed: false,
  };
}

export function cloneFrostveil(state: SaveFrostveil): SaveFrostveil {
  return { ...state };
}

function clampInt(value: unknown, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.trunc(value)));
}

function orientation(value: unknown): number {
  return clampInt(value, 0, 3);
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
  result.saltArchiveStage = clampInt(raw.saltArchiveStage, 0, SALT_ARCHIVE_MAX_STAGE);
  result.windVowStage = clampInt(raw.windVowStage, 0, WIND_VOW_MAX_STAGE);
  result.mirrorA = orientation(raw.mirrorA);
  result.mirrorB = orientation(raw.mirrorB);
  result.mirrorC = orientation(raw.mirrorC);
  result.mirrorSolved = raw.mirrorSolved === true || mirrorsMatchTarget(result);
  result.mirrorRewardClaimed = raw.mirrorRewardClaimed === true;
  return result;
}

export const FROSTVEIL_CLUES = [
  { id: 'gate', name: '北门盐碑', hint: '星岚北门外的盐蚀路碑。' },
  { id: 'basin', name: '盐镜刻痕', hint: '盐镜盆地边缘的旧观测刻度。' },
  { id: 'ridge', name: '听风石', hint: '听风脊上的风蚀测风石。' },
] as const;

export type FrostveilClueId = (typeof FROSTVEIL_CLUES)[number]['id'];

export type FrostveilInteractionKey =
  | 'gate'
  | 'basin-clue'
  | 'ridge-clue'
  | 'observatory'
  | 'archive-case'
  | 'archive-mirror'
  | 'archive-ledger'
  | 'wind-strip'
  | 'ridge-overlook'
  | 'wind-stele'
  | 'mirror-0'
  | 'mirror-1'
  | 'mirror-2'
  | 'puzzle-clue'
  | 'puzzle-claim';

export interface FrostveilInteractionState {
  key: FrostveilInteractionKey;
  x: number;
  z: number;
  radius: number;
  text: string;
  enabled: boolean;
}

export const FROSTVEIL_REWARD_ITEM = 'stargazer-lens';
export const FROST_SALT_TONIC_ITEM = 'frost-salt-tonic';
export const FROST_SALT_CHARM_ITEM = 'frost-salt-charm';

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

export interface FrostveilGrant {
  itemId: string;
  count: number;
}

export type FrostveilQuestOutcome =
  | 'started'
  | 'progress'
  | 'completed'
  | 'info'
  | 'already-done'
  | 'wrong-step'
  | 'inventory-full';

export interface FrostveilQuestResult {
  ok: boolean;
  outcome: FrostveilQuestOutcome;
  state: SaveFrostveil;
  inventory: InventoryState;
  granted: FrostveilGrant[];
}

/** Adds several stacks atomically on immutable inventory copies (no partial grants). */
export function grantItemsAtomic(
  inventory: InventoryState,
  grants: readonly FrostveilGrant[],
): { ok: true; inventory: InventoryState; granted: FrostveilGrant[] } | { ok: false; inventory: InventoryState; granted: [] } {
  let next = inventory;
  const applied: FrostveilGrant[] = [];
  for (const grant of grants) {
    if (grant.count <= 0) continue;
    const added = addItem(next, grant.itemId, grant.count);
    if (!added.ok) return { ok: false, inventory, granted: [] };
    next = added.inventory;
    applied.push({ ...grant });
  }
  return { ok: true, inventory: next, granted: applied };
}

export type SaltArchiveTarget = 'case' | 'mirror' | 'ledger';

export const SALT_ARCHIVE_REWARDS: readonly FrostveilGrant[] = [
  { itemId: 'frost-salt', count: 3 },
  { itemId: 'healing-potion', count: 1 },
];
export const WIND_VOW_REWARDS: readonly FrostveilGrant[] = [
  { itemId: 'lamp-oil', count: 2 },
  { itemId: 'frost-salt', count: 2 },
];
export const MIRROR_PUZZLE_REWARDS: readonly FrostveilGrant[] = [
  { itemId: 'frost-salt', count: 2 },
  { itemId: FROST_SALT_TONIC_ITEM, count: 1 },
];

/**
 * Side quest A "盐镜中的旧影": a 3-step investigation that starts and ends
 * at the salt-sealed case. Rewards are granted once, atomically, and only on
 * the final hand-in; a full backpack keeps stage 3 so the player can retry.
 */
export function progressSaltArchive(
  inventory: InventoryState,
  state: SaveFrostveil,
  target: SaltArchiveTarget,
): FrostveilQuestResult {
  const stage = state.saltArchiveStage;
  if (target === 'case') {
    if (stage === 0) {
      return { ok: true, outcome: 'started', state: { ...state, saltArchiveStage: 1 }, inventory, granted: [] };
    }
    if (stage === 1 || stage === 2) {
      return { ok: true, outcome: 'info', state, inventory, granted: [] };
    }
    if (stage === 3) {
      const granted = grantItemsAtomic(inventory, SALT_ARCHIVE_REWARDS);
      if (!granted.ok) {
        return { ok: false, outcome: 'inventory-full', state, inventory, granted: [] };
      }
      return {
        ok: true,
        outcome: 'completed',
        state: { ...state, saltArchiveStage: 4 },
        inventory: granted.inventory,
        granted: granted.granted,
      };
    }
    return { ok: false, outcome: 'already-done', state, inventory, granted: [] };
  }
  if (stage === 0) return { ok: false, outcome: 'wrong-step', state, inventory, granted: [] };
  if (stage >= 4) return { ok: false, outcome: 'already-done', state, inventory, granted: [] };
  if (target === 'mirror') {
    if (stage === 1) {
      return { ok: true, outcome: 'progress', state: { ...state, saltArchiveStage: 2 }, inventory, granted: [] };
    }
    return { ok: true, outcome: 'info', state, inventory, granted: [] };
  }
  // ledger
  if (stage === 2) {
    return { ok: true, outcome: 'progress', state: { ...state, saltArchiveStage: 3 }, inventory, granted: [] };
  }
  return { ok: true, outcome: 'info', state, inventory, granted: [] };
}

export type WindVowTarget = 'strip' | 'overlook' | 'stele';

/**
 * Side quest B "听风者的遗愿": take the faded strip on the ridge, stand at
 * the wind overlook to listen, then carve the name at the observatory stele.
 */
export function progressWindVow(
  inventory: InventoryState,
  state: SaveFrostveil,
  target: WindVowTarget,
): FrostveilQuestResult {
  const stage = state.windVowStage;
  if (target === 'strip') {
    if (stage === 0) {
      return { ok: true, outcome: 'started', state: { ...state, windVowStage: 1 }, inventory, granted: [] };
    }
    if (stage >= 3) return { ok: false, outcome: 'already-done', state, inventory, granted: [] };
    return { ok: true, outcome: 'info', state, inventory, granted: [] };
  }
  if (stage === 0) return { ok: false, outcome: 'wrong-step', state, inventory, granted: [] };
  if (stage >= 3) return { ok: false, outcome: 'already-done', state, inventory, granted: [] };
  if (target === 'overlook') {
    if (stage === 1) {
      return { ok: true, outcome: 'progress', state: { ...state, windVowStage: 2 }, inventory, granted: [] };
    }
    return { ok: true, outcome: 'info', state, inventory, granted: [] };
  }
  // stele
  if (stage === 2) {
    const granted = grantItemsAtomic(inventory, WIND_VOW_REWARDS);
    if (!granted.ok) {
      return { ok: false, outcome: 'inventory-full', state, inventory, granted: [] };
    }
    return {
      ok: true,
      outcome: 'completed',
      state: { ...state, windVowStage: 3 },
      inventory: granted.inventory,
      granted: granted.granted,
    };
  }
  return { ok: true, outcome: 'info', state, inventory, granted: [] };
}

export function mirrorOrientations(state: SaveFrostveil): [number, number, number] {
  return [state.mirrorA, state.mirrorB, state.mirrorC];
}

export function mirrorsMatchTarget(state: SaveFrostveil): boolean {
  return state.mirrorA === MIRROR_TARGET[0] && state.mirrorB === MIRROR_TARGET[1] && state.mirrorC === MIRROR_TARGET[2];
}

export interface MirrorRotateResult {
  ok: boolean;
  outcome: 'rotated' | 'solved' | 'already-done';
  state: SaveFrostveil;
  index: number;
  orientation: number;
}

/** "星光三镜": rotates one of three observatory mirrors clockwise; retries are unlimited. */
export function cycleMirror(state: SaveFrostveil, index: number): MirrorRotateResult {
  const safeIndex = Math.max(0, Math.min(2, Math.trunc(index)));
  const current = mirrorOrientations(state)[safeIndex];
  if (state.mirrorSolved) {
    return { ok: false, outcome: 'already-done', state, index: safeIndex, orientation: current };
  }
  const nextOrientation = (current + 1) % 4;
  const next: SaveFrostveil = { ...state };
  if (safeIndex === 0) next.mirrorA = nextOrientation;
  else if (safeIndex === 1) next.mirrorB = nextOrientation;
  else next.mirrorC = nextOrientation;
  if (mirrorsMatchTarget(next)) {
    next.mirrorSolved = true;
    return { ok: true, outcome: 'solved', state: next, index: safeIndex, orientation: nextOrientation };
  }
  return { ok: true, outcome: 'rotated', state: next, index: safeIndex, orientation: nextOrientation };
}

export interface MirrorClaimResult {
  ok: boolean;
  outcome: 'claimed' | 'not-solved' | 'already-done' | 'inventory-full';
  state: SaveFrostveil;
  inventory: InventoryState;
  granted: FrostveilGrant[];
}

export function claimMirrorReward(
  inventory: InventoryState,
  state: SaveFrostveil,
): MirrorClaimResult {
  if (!state.mirrorSolved) {
    return { ok: false, outcome: 'not-solved', state, inventory, granted: [] };
  }
  if (state.mirrorRewardClaimed) {
    return { ok: false, outcome: 'already-done', state, inventory, granted: [] };
  }
  const granted = grantItemsAtomic(inventory, MIRROR_PUZZLE_REWARDS);
  if (!granted.ok) {
    return { ok: false, outcome: 'inventory-full', state, inventory, granted: [] };
  }
  return {
    ok: true,
    outcome: 'claimed',
    state: { ...state, mirrorRewardClaimed: true },
    inventory: granted.inventory,
    granted: granted.granted,
  };
}

/** Short HUD summary of Phase 09-C Frostveil side content. */
export function frostveilSideContentSummary(state: SaveFrostveil): string {
  const archive = state.saltArchiveStage >= 4
    ? '盐镜旧影 ✓'
    : state.saltArchiveStage === 0 ? '盐镜旧影 · 未接' : `盐镜旧影 ${state.saltArchiveStage}/3`;
  const vow = state.windVowStage >= 3
    ? '听风遗愿 ✓'
    : state.windVowStage === 0 ? '听风遗愿 · 未接' : `听风遗愿 ${state.windVowStage}/2`;
  const mirrors = state.mirrorRewardClaimed
    ? '星光三镜 ✓'
    : state.mirrorSolved ? '星光三镜 · 待领取' : '星光三镜 · 未解';
  return `${archive} · ${vow} · ${mirrors}`;
}

function mirrorLabel(index: number, orientation: number): string {
  return `转动 · 观星镜${['左', '中', '右'][index] ?? ''}（${MIRROR_DIRECTION_NAMES[orientation] ?? '北'}）`;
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
    // Side quest A — 盐镜中的旧影
    {
      key: 'archive-case',
      x: 12.5,
      z: -103.2,
      radius: 3.0,
      text: state.saltArchiveStage === 0
        ? '撬开 · 盐封旧匣'
        : state.saltArchiveStage === 3
          ? '交付 · 盐封旧匣'
          : state.saltArchiveStage >= 4
            ? '回看 · 盐封旧匣'
            : '查看 · 盐封旧匣（调查中）',
      enabled: true,
    },
    {
      key: 'archive-mirror',
      x: 14.5,
      z: -107.5,
      radius: 2.8,
      text: state.saltArchiveStage === 1 ? '细看 · 盐镜里的旧影' : '察看 · 盐镜旧影',
      enabled: true,
    },
    {
      key: 'archive-ledger',
      x: 19.0,
      z: -131.0,
      radius: 2.9,
      text: state.saltArchiveStage === 2 ? '翻阅 · 听风脊观测手记' : '察看 · 风蚀木架',
      enabled: true,
    },
    // Side quest B — 听风者的遗愿
    {
      key: 'wind-strip',
      x: 28.5,
      z: -141.5,
      radius: 2.8,
      text: state.windVowStage === 0 ? '解下 · 旧布风幡' : state.windVowStage >= 3 ? '回看 · 旧布风幡' : '回看 · 旧布风幡（已取）',
      enabled: true,
    },
    {
      key: 'ridge-overlook',
      x: 22.0,
      z: -139.0,
      radius: 3.4,
      text: state.windVowStage === 1 ? '静立 · 听风崖口' : '驻足 · 听风崖口',
      enabled: true,
    },
    {
      key: 'wind-stele',
      x: -6.2,
      z: -171.5,
      radius: 2.9,
      text: state.windVowStage === 2 ? '刻名 · 观星台侧碑' : '察看 · 观星台侧碑',
      enabled: true,
    },
    // Ruin puzzle — 星光三镜
    {
      key: 'mirror-0',
      x: -15.0,
      z: -179.0,
      radius: 2.8,
      text: state.mirrorSolved ? '回看 · 左观星镜' : mirrorLabel(0, state.mirrorA),
      enabled: true,
    },
    {
      key: 'mirror-1',
      x: -10.0,
      z: -181.0,
      radius: 2.8,
      text: state.mirrorSolved ? '回看 · 中观星镜' : mirrorLabel(1, state.mirrorB),
      enabled: true,
    },
    {
      key: 'mirror-2',
      x: -5.0,
      z: -179.0,
      radius: 2.8,
      text: state.mirrorSolved ? '回看 · 右观星镜' : mirrorLabel(2, state.mirrorC),
      enabled: true,
    },
    {
      key: 'puzzle-clue',
      x: -13.0,
      z: -172.5,
      radius: 2.8,
      text: '读 · 星图刻石',
      enabled: true,
    },
    {
      key: 'puzzle-claim',
      x: -10.0,
      z: -177.2,
      radius: 3.0,
      text: state.mirrorRewardClaimed
        ? '回看 · 星晷馈赠座'
        : state.mirrorSolved
          ? '领取 · 星晷馈赠'
          : '察看 · 星晷馈赠座',
      enabled: true,
    },
  ];
}