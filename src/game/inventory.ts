import {
  EQUIPMENT_SLOTS,
  MAX_EQUIPMENT_UPGRADE_LEVEL,
  clampEquipmentUpgradeLevel,
  getEquipmentTypeId,
  getEquipmentUpgradeLevel,
  getEquipmentUpgradeRule,
  getItemDefinition,
  getItemStackLimit,
  isEquippableItem,
  type EquipmentSlot,
  type EquipmentUpgradeMap,
  type RecipeDefinition,
} from './items';

export const INVENTORY_CAPACITY = 12;

export interface ItemStack {
  itemId: string;
  count: number;
}

export type InventoryEquipment = Record<EquipmentSlot, string | null>;

export interface InventoryState {
  capacity: number;
  slots: (ItemStack | null)[];
  equipment: InventoryEquipment;
}

export type InventoryFailureReason =
  | 'invalid-count'
  | 'unknown-item'
  | 'inventory-full'
  | 'invalid-slot'
  | 'empty-slot'
  | 'not-equippable'
  | 'empty-equipment'
  | 'missing-materials'
  | 'already-owned'
  | 'max-upgrade'
  | 'not-owned';

export interface InventoryResult {
  ok: boolean;
  inventory: InventoryState;
  reason?: InventoryFailureReason;
}

export interface AddItemResult extends InventoryResult {
  added: number;
  overflow: number;
}

export interface RemoveItemResult extends InventoryResult {
  removed: number;
}

export interface MissingIngredient {
  itemId: string;
  need: number;
  have: number;
}

export interface CraftCheck {
  ok: boolean;
  missing: MissingIngredient[];
  outputFits: boolean;
  reason?: 'missing-materials' | 'inventory-full' | 'already-owned';
}

export interface CraftResult extends InventoryResult {
  missing?: MissingIngredient[];
}

export function createEmptyEquipment(): InventoryEquipment {
  return { weapon: null, charm: null };
}

export function createInventory(capacity = INVENTORY_CAPACITY): InventoryState {
  const safeCapacity = Math.max(1, Math.min(24, Math.floor(capacity)));
  return {
    capacity: safeCapacity,
    slots: Array.from({ length: safeCapacity }, () => null),
    equipment: createEmptyEquipment(),
  };
}

export function cloneInventory(inventory: InventoryState): InventoryState {
  return {
    capacity: inventory.capacity,
    slots: inventory.slots.map((slot) => (slot ? { ...slot } : null)),
    equipment: {
      weapon: inventory.equipment.weapon ?? null,
      charm: inventory.equipment.charm ?? null,
    },
  };
}

export function countItem(inventory: InventoryState, itemId: string): number {
  let total = 0;
  for (const slot of inventory.slots) {
    if (slot && slot.itemId === itemId) total += slot.count;
  }
  return total;
}

/**
 * Real-time uniqueness check over backpack + equipment slots. There is no
 * mutable boolean flag that a tampered save could forge.
 */
export function hasUniqueItem(inventory: InventoryState, itemId: string): boolean {
  const def = getItemDefinition(itemId);
  if (!def?.unique) return false;
  for (const slot of inventory.slots) {
    if (slot && slot.itemId === itemId && slot.count > 0) return true;
  }
  for (const slot of EQUIPMENT_SLOTS) {
    if (inventory.equipment[slot] === itemId) return true;
  }
  return false;
}

export function countUsedSlots(inventory: InventoryState): number {
  let used = 0;
  for (const slot of inventory.slots) if (slot && slot.count > 0) used += 1;
  return used;
}

/**
 * Pure transactional add. Either the full count fits (stacking into existing
 * stacks first, then empty slots) or the original inventory is returned
 * unchanged. This prevents item duplication and partial-loss on full bags.
 */
export function addItem(inventory: InventoryState, itemId: string, count: number): AddItemResult {
  if (!Number.isInteger(count) || count <= 0) {
    return { ok: false, inventory, added: 0, overflow: 0, reason: 'invalid-count' };
  }
  const limit = getItemStackLimit(itemId);
  if (!getItemDefinition(itemId) || limit <= 0) {
    return { ok: false, inventory, added: 0, overflow: count, reason: 'unknown-item' };
  }
  if (hasUniqueItem(inventory, itemId)) {
    return { ok: false, inventory, added: 0, overflow: count, reason: 'already-owned' };
  }
  const next = cloneInventory(inventory);
  let remaining = count;

  // Fill existing matching stacks first.
  for (let i = 0; i < next.slots.length && remaining > 0; i += 1) {
    const slot = next.slots[i];
    if (!slot || slot.itemId !== itemId) continue;
    const room = limit - slot.count;
    if (room <= 0) continue;
    const take = Math.min(room, remaining);
    slot.count += take;
    remaining -= take;
  }

  // Then consume empty slots.
  for (let i = 0; i < next.slots.length && remaining > 0; i += 1) {
    if (next.slots[i] !== null) continue;
    const take = Math.min(limit, remaining);
    next.slots[i] = { itemId, count: take };
    remaining -= take;
  }

  if (remaining > 0) {
    return { ok: false, inventory, added: 0, overflow: count, reason: 'inventory-full' };
  }
  return { ok: true, inventory: next, added: count, overflow: 0 };
}

export function removeItem(inventory: InventoryState, itemId: string, count: number): RemoveItemResult {
  if (!Number.isInteger(count) || count <= 0) {
    return { ok: false, inventory, removed: 0, reason: 'invalid-count' };
  }
  if (countItem(inventory, itemId) < count) {
    return { ok: false, inventory, removed: 0, reason: 'missing-materials' };
  }
  const next = cloneInventory(inventory);
  let remaining = count;
  for (let i = next.slots.length - 1; i >= 0 && remaining > 0; i -= 1) {
    const slot = next.slots[i];
    if (!slot || slot.itemId !== itemId) continue;
    const take = Math.min(slot.count, remaining);
    slot.count -= take;
    remaining -= take;
    if (slot.count <= 0) next.slots[i] = null;
  }
  return { ok: true, inventory: next, removed: count };
}

/** Drops up to `count` items from a specific slot (defaults to one item). */
export function dropFromSlot(inventory: InventoryState, slotIndex: number, count = 1): RemoveItemResult {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= inventory.slots.length) {
    return { ok: false, inventory, removed: 0, reason: 'invalid-slot' };
  }
  if (!Number.isInteger(count) || count <= 0) {
    return { ok: false, inventory, removed: 0, reason: 'invalid-count' };
  }
  const slot = inventory.slots[slotIndex];
  if (!slot) return { ok: false, inventory, removed: 0, reason: 'empty-slot' };
  const removed = Math.min(slot.count, count);
  const next = cloneInventory(inventory);
  const target = next.slots[slotIndex]!;
  target.count -= removed;
  if (target.count <= 0) next.slots[slotIndex] = null;
  return { ok: true, inventory: next, removed };
}

export function consumeFromSlot(inventory: InventoryState, slotIndex: number): RemoveItemResult {
  return dropFromSlot(inventory, slotIndex, 1);
}

/**
 * Moves an equippable item from an inventory slot into its equipment slot.
 * Any previously equipped item is returned to the inventory within the same
 * transaction; if it cannot fit, nothing changes.
 */
export function equipFromSlot(inventory: InventoryState, slotIndex: number): InventoryResult {
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= inventory.slots.length) {
    return { ok: false, inventory, reason: 'invalid-slot' };
  }
  const slot = inventory.slots[slotIndex];
  if (!slot) return { ok: false, inventory, reason: 'empty-slot' };
  const def = getItemDefinition(slot.itemId);
  if (!def || !def.equippable || !def.equipSlot) {
    return { ok: false, inventory, reason: 'not-equippable' };
  }
  const next = cloneInventory(inventory);
  const removed = dropFromSlot(next, slotIndex, 1);
  if (!removed.ok) return { ok: false, inventory, reason: removed.reason };
  const targetSlot: EquipmentSlot = def.equipSlot;
  let working = removed.inventory;
  const previous = working.equipment[targetSlot];
  working = { ...working, equipment: { ...working.equipment } };
  if (previous) {
    const returned = addItem(working, previous, 1);
    if (!returned.ok) return { ok: false, inventory, reason: 'inventory-full' };
    working = returned.inventory;
  }
  working = { ...working, equipment: { ...working.equipment, [targetSlot]: slot.itemId } };
  return { ok: true, inventory: working };
}

/** Moves the equipped item of `slot` back into the inventory if there is room. */
export function unequipSlot(inventory: InventoryState, slot: EquipmentSlot = 'charm'): InventoryResult {
  const equipped = inventory.equipment[slot];
  if (!equipped) return { ok: false, inventory, reason: 'empty-equipment' };
  // Clear the equipment slot before adding back so a unique item does not
  // collide with itself.
  const cleared = cloneInventory(inventory);
  cleared.equipment[slot] = null;
  const added = addItem(cleared, equipped, 1);
  if (!added.ok) return { ok: false, inventory, reason: 'inventory-full' };
  return { ok: true, inventory: added.inventory };
}

export function checkCraft(inventory: InventoryState, recipe: RecipeDefinition): CraftCheck {
  const missing: MissingIngredient[] = [];
  for (const ingredient of recipe.ingredients) {
    const have = countItem(inventory, ingredient.itemId);
    if (have < ingredient.count) missing.push({ itemId: ingredient.itemId, need: ingredient.count, have });
  }
  if (hasUniqueItem(inventory, recipe.output.itemId)) {
    const outputCheck = addItem(inventory, recipe.output.itemId, recipe.output.count);
    return { ok: false, missing, outputFits: outputCheck.ok, reason: 'already-owned' };
  }
  const outputCheck = addItem(inventory, recipe.output.itemId, recipe.output.count);
  const outputFits = outputCheck.ok;
  if (missing.length > 0) return { ok: false, missing, outputFits, reason: 'missing-materials' };
  if (!outputFits) return { ok: false, missing, outputFits, reason: 'inventory-full' };
  return { ok: true, missing, outputFits };
}

/**
 * Atomic craft transaction: validates materials and output space first, then
 * applies every removal and the add on cloned state. Failure leaves the
 * original inventory untouched, so double-clicks or failed crafts can never
 * consume materials without producing the item.
 */
export function craftItem(inventory: InventoryState, recipe: RecipeDefinition): CraftResult {
  const check = checkCraft(inventory, recipe);
  if (!check.ok) {
    return {
      ok: false,
      inventory,
      reason: check.reason,
      missing: check.missing,
    };
  }
  let working = cloneInventory(inventory);
  for (const ingredient of recipe.ingredients) {
    const removed = removeItem(working, ingredient.itemId, ingredient.count);
    if (!removed.ok) {
      return { ok: false, inventory, reason: 'missing-materials', missing: check.missing };
    }
    working = removed.inventory;
  }
  const added = addItem(working, recipe.output.itemId, recipe.output.count);
  if (!added.ok) {
    return { ok: false, inventory, reason: 'inventory-full', missing: [] };
  }
  return { ok: true, inventory: added.inventory };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Rebuilds a trustworthy inventory from untrusted save/network data:
 * unknown items are dropped, counts are clamped to stack limits, duplicate
 * stacks merge, capacity is restored to the fixed value, and only a valid
 * charm can remain equipped.
 */
export function sanitizeInventory(raw: unknown, capacity = INVENTORY_CAPACITY): InventoryState {
  let result = createInventory(capacity);
  const keptUnique = new Set<string>();
  if (isRecord(raw)) {
    const rawEquipment = isRecord(raw.equipment) ? raw.equipment : null;
    if (rawEquipment) {
      for (const slot of EQUIPMENT_SLOTS) {
        const itemId = rawEquipment[slot];
        if (typeof itemId === 'string' && isEquippableItem(itemId, slot)) {
          const def = getItemDefinition(itemId);
          if (def?.unique) {
            if (keptUnique.has(itemId)) continue;
            keptUnique.add(itemId);
          }
          result.equipment[slot] = itemId;
        }
      }
    }
    if (Array.isArray(raw.slots)) {
      for (const entry of raw.slots.slice(0, capacity * 2)) {
        if (!isRecord(entry)) continue;
        const itemId = entry.itemId;
        const count = entry.count;
        if (typeof itemId !== 'string' || typeof count !== 'number' || !Number.isFinite(count)) continue;
        const limit = getItemStackLimit(itemId);
        if (limit <= 0) continue;
        const def = getItemDefinition(itemId);
        if (def?.unique) {
          // Prefer the equipped copy; otherwise keep the first backpack copy.
          if (keptUnique.has(itemId)) continue;
          keptUnique.add(itemId);
        }
        const safeCount = def?.unique ? 1 : Math.min(limit, Math.floor(count));
        if (safeCount <= 0) continue;
        const added = addItem(result, itemId, safeCount);
        if (added.ok) result = added.inventory;
      }
    }
  }
  return result;
}

/** Rebuilds a trustworthy upgrade map from untrusted save data. */
export function sanitizeEquipmentUpgrades(raw: unknown): Record<string, number> {
  const result: Record<string, number> = {};
  if (!isRecord(raw)) return result;
  for (const [key, value] of Object.entries(raw)) {
    let itemId: string | null = null;
    if (key.startsWith('type:')) itemId = key.slice('type:'.length);
    else if (getEquipmentTypeId(key)) itemId = key;
    if (!itemId) continue;
    const typeId = getEquipmentTypeId(itemId);
    if (!typeId) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) continue;
    const safe = clampEquipmentUpgradeLevel(value);
    if (safe <= 0) continue;
    result[typeId] = Math.max(result[typeId] ?? 0, safe);
  }
  return result;
}

export function isEquipmentOwned(inventory: InventoryState, itemId: string): boolean {
  if (countItem(inventory, itemId) > 0) return true;
  return EQUIPMENT_SLOTS.some((slot) => inventory.equipment[slot] === itemId);
}

export interface EnhanceCheck {
  ok: boolean;
  nextLevel: number;
  reason?: 'not-owned' | 'max-upgrade' | 'missing-materials';
  missing: MissingIngredient[];
}

export function checkEnhanceEquipment(
  inventory: InventoryState,
  upgrades: EquipmentUpgradeMap,
  itemId: string,
): EnhanceCheck {
  const def = getItemDefinition(itemId);
  if (!def?.equippable || !isEquipmentOwned(inventory, itemId)) {
    return { ok: false, nextLevel: 0, reason: 'not-owned', missing: [] };
  }
  const current = getEquipmentUpgradeLevel(upgrades, itemId);
  const rule = getEquipmentUpgradeRule(current);
  if (!rule) return { ok: false, nextLevel: current, reason: 'max-upgrade', missing: [] };
  const missing: MissingIngredient[] = [];
  for (const ingredient of rule.ingredients) {
    const have = countItem(inventory, ingredient.itemId);
    if (have < ingredient.count) missing.push({ itemId: ingredient.itemId, need: ingredient.count, have });
  }
  if (missing.length > 0) {
    return { ok: false, nextLevel: rule.level, reason: 'missing-materials', missing };
  }
  return { ok: true, nextLevel: rule.level, missing: [] };
}

export interface EnhanceResult extends InventoryResult {
  upgrades: Record<string, number>;
  level: number;
  missing?: MissingIngredient[];
}

/**
 * Atomic enhancement: validates ownership, level cap and materials up front,
 * then consumes materials and records the new level under the stable type key.
 * Failure returns the original inventory/upgrades untouched.
 */
export function enhanceEquipment(
  inventory: InventoryState,
  upgrades: EquipmentUpgradeMap,
  itemId: string,
): EnhanceResult {
  const check = checkEnhanceEquipment(inventory, upgrades, itemId);
  const current = getEquipmentUpgradeLevel(upgrades, itemId);
  if (!check.ok) {
    return { ok: false, inventory, upgrades: { ...upgrades }, level: current, reason: check.reason, missing: check.missing };
  }
  const typeId = getEquipmentTypeId(itemId);
  const rule = getEquipmentUpgradeRule(current);
  if (!typeId || !rule) {
    return { ok: false, inventory, upgrades: { ...upgrades }, level: current, reason: 'max-upgrade', missing: [] };
  }
  let working = cloneInventory(inventory);
  for (const ingredient of rule.ingredients) {
    const removed = removeItem(working, ingredient.itemId, ingredient.count);
    if (!removed.ok) {
      return { ok: false, inventory, upgrades: { ...upgrades }, level: current, reason: 'missing-materials', missing: check.missing };
    }
    working = removed.inventory;
  }
  const nextUpgrades = { ...upgrades, [typeId]: Math.min(MAX_EQUIPMENT_UPGRADE_LEVEL, rule.level) };
  return { ok: true, inventory: working, upgrades: nextUpgrades, level: rule.level };
}

export function inventoryItemCountTotal(inventory: InventoryState): number {
  let total = 0;
  for (const slot of inventory.slots) if (slot) total += slot.count;
  return total;
}