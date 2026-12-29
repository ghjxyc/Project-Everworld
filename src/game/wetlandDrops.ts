import { addItem, countItem, hasUniqueItem, type InventoryState } from './inventory';
import { getItemDefinition, type RecipeIngredient } from './items';
import type { SaveWetland } from './save';

export type WetlandRewardEnemyKind = 'mire-marauder' | 'sentinel-captain';

export interface WetlandChestDefinition {
  /** Stable interaction ID (also used by debug APIs). */
  id: string;
  /** Key persisted in `wetland.openedChests`. */
  key: string;
  name: string;
  requires: 'camp-cleared' | 'captain-defeated';
  rewards: readonly RecipeIngredient[];
  /** World position for the physical chest prop/interaction. */
  x: number;
  z: number;
}

/** Deterministic reward table; unique items are skipped if already owned. */
export const WETLAND_CHESTS: readonly WetlandChestDefinition[] = [
  {
    id: 'chest:wetland-camp',
    key: 'wetland-camp',
    name: '沉星营地旧箱',
    requires: 'camp-cleared',
    rewards: [
      { itemId: 'star-ore', count: 2 },
      { itemId: 'frostwood', count: 2 },
      { itemId: 'sunken-sand', count: 1 },
      { itemId: 'healing-potion', count: 1 },
    ],
    x: -11.4,
    z: 102.0,
  },
  {
    id: 'chest:captain-cache',
    key: 'captain-cache',
    name: '落星台灯匣',
    requires: 'captain-defeated',
    rewards: [
      { itemId: 'ferry-charm', count: 1 },
      { itemId: 'sunken-sand', count: 2 },
      { itemId: 'lamp-oil', count: 1 },
    ],
    x: 35.6,
    z: 104.4,
  },
] as const;

export function getWetlandChest(chestId: string): WetlandChestDefinition | undefined {
  return WETLAND_CHESTS.find((chest) => chest.id === chestId || chest.key === chestId);
}

export function canOpenWetlandChest(
  chest: WetlandChestDefinition,
  wetland: SaveWetland,
): { allowed: boolean; reason?: 'already-opened' | 'camp-not-cleared' | 'captain-not-defeated' } {
  if (wetland.openedChests.includes(chest.key)) return { allowed: false, reason: 'already-opened' };
  if (chest.requires === 'camp-cleared' && !wetland.campCleared) return { allowed: false, reason: 'camp-not-cleared' };
  if (chest.requires === 'captain-defeated' && !wetland.captainDefeated) {
    return { allowed: false, reason: 'captain-not-defeated' };
  }
  return { allowed: true };
}

export interface OpenChestResult {
  ok: boolean;
  reason?: 'already-opened' | 'camp-not-cleared' | 'captain-not-defeated' | 'inventory-full';
  inventory: InventoryState;
  wetland: SaveWetland;
  granted: RecipeIngredient[];
  skippedUnique: string[];
}

/**
 * Atomic chest opening: simulates every reward add on a clone first, only
 * records the chest as opened when the complete reward set fits. Unique items
 * already owned (e.g. ferry-charm crafted before opening the lantern cache)
 * are skipped while the remaining rewards and opened flag still apply.
 */
export function openWetlandChest(
  inventory: InventoryState,
  wetland: SaveWetland,
  chestId: string,
): OpenChestResult {
  const empty = { inventory, wetland, granted: [], skippedUnique: [] };
  const chest = getWetlandChest(chestId);
  if (!chest) return { ok: false, reason: 'already-opened', ...empty };
  const check = canOpenWetlandChest(chest, wetland);
  if (!check.allowed) return { ok: false, reason: check.reason, ...empty };

  let working = inventory;
  const granted: RecipeIngredient[] = [];
  const skippedUnique: string[] = [];
  for (const reward of chest.rewards) {
    const def = getItemDefinition(reward.itemId);
    if (def?.unique && hasUniqueItem(working, reward.itemId)) {
      skippedUnique.push(reward.itemId);
      continue;
    }
    const added = addItem(working, reward.itemId, reward.count);
    if (!added.ok) {
      return { ok: false, reason: 'inventory-full', inventory, wetland, granted: [], skippedUnique: [] };
    }
    working = added.inventory;
    granted.push({ ...reward });
  }
  return {
    ok: true,
    inventory: working,
    wetland: { ...wetland, openedChests: [...wetland.openedChests, chest.key] },
    granted,
    skippedUnique,
  };
}

export interface DailyDropsResult {
  wetland: SaveWetland;
  inventory: InventoryState;
  grantedSunkenSand: number;
  inventoryFull: boolean;
}

/**
 * Deterministic daily material drops reset by worldTime.day.
 * - captain: first defeat each world day grants sunken-sand ×1.
 * - mire-marauder: first two claimed defeats each world day grant sunken-sand ×1;
 *   later defeats pay only repeat XP.
 * If the backpack cannot fit the sand, the daily claim counter is NOT advanced
 * so the reward is not silently lost and cannot be double-claimed.
 */
export function applyWetlandDailyDrop(
  wetland: SaveWetland,
  inventory: InventoryState,
  day: number,
  kind: WetlandRewardEnemyKind,
): DailyDropsResult {
  const safeDay = Math.max(1, Math.floor(Number.isFinite(day) ? day : 1));
  let workingWetland: SaveWetland = wetland;
  if (wetland.dailyDrops.day !== safeDay) {
    workingWetland = {
      ...wetland,
      dailyDrops: { day: safeDay, mireKills: 0, captainDay: 0 },
    };
  }
  if (kind === 'mire-marauder') {
    if (workingWetland.dailyDrops.mireKills >= 2) {
      return { wetland: workingWetland, inventory, grantedSunkenSand: 0, inventoryFull: false };
    }
    const added = addItem(inventory, 'sunken-sand', 1);
    if (!added.ok) {
      return { wetland: workingWetland, inventory, grantedSunkenSand: 0, inventoryFull: true };
    }
    return {
      wetland: {
        ...workingWetland,
        dailyDrops: { ...workingWetland.dailyDrops, mireKills: workingWetland.dailyDrops.mireKills + 1 },
      },
      inventory: added.inventory,
      grantedSunkenSand: 1,
      inventoryFull: false,
    };
  }
  if (workingWetland.dailyDrops.captainDay >= safeDay) {
    return { wetland: workingWetland, inventory, grantedSunkenSand: 0, inventoryFull: false };
  }
  const added = addItem(inventory, 'sunken-sand', 1);
  if (!added.ok) {
    return { wetland: workingWetland, inventory, grantedSunkenSand: 0, inventoryFull: true };
  }
  return {
    wetland: {
      ...workingWetland,
      dailyDrops: { ...workingWetland.dailyDrops, captainDay: safeDay },
    },
    inventory: added.inventory,
    grantedSunkenSand: 1,
    inventoryFull: false,
  };
}

/** Stable first/repeat proficiency event IDs for wetland enemy kinds. */
export function getWetlandEnemyEventIds(kind: WetlandRewardEnemyKind): { firstId: string; repeatId: string } {
  if (kind === 'mire-marauder') {
    return { firstId: 'enemy:mire-marauder:first', repeatId: 'combat:repeat-mire' };
  }
  return { firstId: 'enemy:sentinel-captain:first', repeatId: 'combat:repeat-captain' };
}

export function describeWetlandRewards(rewards: readonly RecipeIngredient[]): string {
  return rewards
    .map((reward) => `${getItemDefinition(reward.itemId)?.name ?? reward.itemId}×${reward.count}`)
    .join('、');
}

/** Convenience for UI/logs: does the player currently hold a unique item? */
export function wetlandUniqueOwned(inventory: InventoryState, itemId: string): boolean {
  return hasUniqueItem(inventory, itemId);
}

export function wetlandCount(inventory: InventoryState, itemId: string): number {
  return countItem(inventory, itemId);
}