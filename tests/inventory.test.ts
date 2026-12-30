import { describe, expect, it } from 'vitest';
import { deriveAttributes, PLAYER_BASE_ATTRIBUTES } from '../src/core/combat';
import {
  INVENTORY_CAPACITY,
  addItem,
  checkCraft,
  consumeFromSlot,
  countItem,
  countUsedSlots,
  craftItem,
  createInventory,
  dropFromSlot,
  equipFromSlot,
  inventoryItemCountTotal,
  removeItem,
  sanitizeInventory,
  unequipSlot,
  type InventoryState,
} from '../src/game/inventory';
import {
  ITEM_DEFINITIONS,
  RECIPE_DEFINITIONS,
  getEquipmentModifiers,
  getItemDefinition,
  getItemStackLimit,
  getRecipeDefinition,
} from '../src/game/items';
import {
  RESOURCE_NODES,
  getNodeRespawnRemainingMs,
  isResourceNodeReady,
} from '../src/game/lifeData';

function invWith(items: [string, number][]): InventoryState {
  let inventory = createInventory();
  for (const [id, count] of items) {
    const result = addItem(inventory, id, count);
    expect(result.ok).toBe(true);
    inventory = result.inventory;
  }
  return inventory;
}

function fillEmptySlots(inventory: InventoryState, itemId = 'ward-charm'): InventoryState {
  let result = inventory;
  while (countUsedSlots(result) < result.capacity) {
    const added = addItem(result, itemId, 1);
    expect(added.ok).toBe(true);
    result = added.inventory;
  }
  return result;
}

describe('item definitions', () => {
  it('exposes material, consumable and equipment categories with valid recipes', () => {
    const categories = new Set(ITEM_DEFINITIONS.map((item) => item.category));
    expect(categories).toEqual(new Set(['material', 'consumable', 'equipment']));
    for (const item of ITEM_DEFINITIONS) {
      expect(item.id.length).toBeGreaterThan(0);
      expect(item.name.length).toBeGreaterThan(0);
      expect(item.description.length).toBeGreaterThan(8);
      expect(item.icon.length).toBeGreaterThan(0);
      expect(item.stackLimit).toBeGreaterThanOrEqual(1);
      expect(item.baseQuantity).toBeGreaterThanOrEqual(1);
    }
    for (const recipe of RECIPE_DEFINITIONS) {
      expect(getItemDefinition(recipe.output.itemId)).toBeDefined();
      for (const ingredient of recipe.ingredients) {
        expect(getItemDefinition(ingredient.itemId)).toBeDefined();
        expect(ingredient.count).toBeGreaterThan(0);
      }
      expect(recipe.craftTimeMs).toBeGreaterThanOrEqual(300);
    }
  });

  it('covers all gatherable resources with world nodes and valid item yields', () => {
    const kinds = new Set(RESOURCE_NODES.map((node) => node.kind));
    expect(kinds).toEqual(new Set(['herb', 'ore', 'wood']));
    const yieldedItems = new Set(RESOURCE_NODES.map((node) => node.itemId));
    expect(yieldedItems).toEqual(new Set(['starlight-grass', 'star-ore', 'frostwood', 'sunken-sand', 'frost-salt']));
    for (const node of RESOURCE_NODES) {
      expect(node.yieldCount).toBeGreaterThanOrEqual(1);
      expect(node.gatherTime).toBeGreaterThan(0.5);
      expect(node.respawnSeconds).toBeGreaterThanOrEqual(10);
      expect(node.interactRadius).toBeGreaterThan(1.5);
    }
  });
});

describe('inventory add/remove/drop', () => {
  it('adds new items into empty slots and counts them', () => {
    const added = addItem(createInventory(), 'starlight-grass', 3);
    expect(added.ok).toBe(true);
    expect(added.added).toBe(3);
    expect(added.inventory.slots[0]).toEqual({ itemId: 'starlight-grass', count: 3 });
    expect(countItem(added.inventory, 'starlight-grass')).toBe(3);
    expect(countUsedSlots(added.inventory)).toBe(1);
    expect(inventoryItemCountTotal(added.inventory)).toBe(3);
  });

  it('stacks into existing stacks before using new slots', () => {
    const once = addItem(createInventory(), 'starlight-grass', 7).inventory;
    const twice = addItem(once, 'starlight-grass', 5);
    expect(twice.ok).toBe(true);
    expect(twice.inventory.slots[0]).toEqual({ itemId: 'starlight-grass', count: 12 });
    expect(countUsedSlots(twice.inventory)).toBe(1);
  });

  it('splits stacks at the per-item stack limit', () => {
    const result = addItem(createInventory(), 'starlight-grass', 23);
    expect(result.ok).toBe(true);
    expect(result.inventory.slots[0]).toEqual({ itemId: 'starlight-grass', count: 20 });
    expect(result.inventory.slots[1]).toEqual({ itemId: 'starlight-grass', count: 3 });
    expect(getItemStackLimit('starlight-grass')).toBe(20);
  });

  it('rejects the whole add when the backpack is full, leaving state untouched', () => {
    const full = fillEmptySlots(invWith([['starlight-grass', 2]]));
    const result = addItem(full, 'healing-potion', 1);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('inventory-full');
    expect(result.added).toBe(0);
    expect(result.overflow).toBe(1);
    expect(result.inventory).toBe(full);
  });

  it('rejects an add that only partially fits (no silent partial loss)', () => {
    const capacityOne = { ...createInventory(1), slots: [{ itemId: 'starlight-grass', count: 19 }] };
    const result = addItem(capacityOne, 'starlight-grass', 2);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('inventory-full');
    expect(result.inventory.slots[0]).toEqual({ itemId: 'starlight-grass', count: 19 });
  });

  it('rejects unknown items and invalid counts', () => {
    const base = createInventory();
    expect(addItem(base, 'mystery-relic', 1)).toMatchObject({ ok: false, reason: 'unknown-item', inventory: base });
    expect(addItem(base, 'starlight-grass', 0)).toMatchObject({ ok: false, reason: 'invalid-count', inventory: base });
    expect(addItem(base, 'starlight-grass', 1.5)).toMatchObject({ ok: false, reason: 'invalid-count', inventory: base });
  });

  it('removes items across stacks and rejects removing more than owned', () => {
    const base = invWith([['starlight-grass', 22]]);
    const removed = removeItem(base, 'starlight-grass', 5);
    expect(removed.ok).toBe(true);
    expect(removed.removed).toBe(5);
    expect(countItem(removed.inventory, 'starlight-grass')).toBe(17);
    const failed = removeItem(base, 'starlight-grass', 23);
    expect(failed.ok).toBe(false);
    expect(failed.inventory).toBe(base);
  });

  it('drops items from a specific slot and clears emptied slots', () => {
    const base = invWith([['starlight-grass', 2], ['healing-potion', 1]]);
    const dropOne = dropFromSlot(base, 1, 1);
    expect(dropOne.ok).toBe(true);
    expect(dropOne.removed).toBe(1);
    expect(dropOne.inventory.slots[1]).toBeNull();
    const dropFromEmpty = dropFromSlot(dropOne.inventory, 1, 1);
    expect(dropFromEmpty).toMatchObject({ ok: false, reason: 'empty-slot' });
    const badSlot = dropFromSlot(base, 99, 1);
    expect(badSlot).toMatchObject({ ok: false, reason: 'invalid-slot' });
    const partial = dropFromSlot(invWith([['starlight-grass', 3]]), 0, 5);
    expect(partial.inventory.slots[0]).toBeNull();
    expect(partial.removed).toBe(3);
  });

  it('consumes exactly one item from the selected slot', () => {
    const base = invWith([['healing-potion', 2]]);
    const used = consumeFromSlot(base, 0);
    expect(used.ok).toBe(true);
    expect(used.removed).toBe(1);
    expect(used.inventory.slots[0]).toEqual({ itemId: 'healing-potion', count: 1 });
    expect(consumeFromSlot(used.inventory, 0).inventory.slots[0]).toBeNull();
  });
});

describe('equipment transfers', () => {
  it('equips an equippable item from inventory and deducts it', () => {
    const base = invWith([['ward-charm', 1], ['healing-potion', 1]]);
    const equipped = equipFromSlot(base, 0);
    expect(equipped.ok).toBe(true);
    expect(equipped.inventory.equipment.charm).toBe('ward-charm');
    expect(equipped.inventory.slots[0]).toBeNull();
    expect(equipped.inventory.slots[1]).toEqual({ itemId: 'healing-potion', count: 1 });
  });

  it('swaps the active charm back into inventory atomically', () => {
    const equipped = equipFromSlot(invWith([['ward-charm', 1]]), 0).inventory;
    const withSecond = addItem(equipped, 'ward-charm', 1).inventory;
    const swapped = equipFromSlot(withSecond, 0);
    expect(swapped.ok).toBe(true);
    expect(swapped.inventory.equipment.charm).toBe('ward-charm');
    // Equipped one + returned one = 2 total charms across inventory + equipment.
    expect(countItem(swapped.inventory, 'ward-charm') + (swapped.inventory.equipment.charm ? 1 : 0)).toBe(2);
    expect(countUsedSlots(swapped.inventory)).toBe(1);
  });

  it('rejects equipping non-equippable items and empty slots', () => {
    const base = invWith([['healing-potion', 1]]);
    expect(equipFromSlot(base, 0)).toMatchObject({ ok: false, reason: 'not-equippable', inventory: base });
    expect(equipFromSlot(base, 5)).toMatchObject({ ok: false, reason: 'empty-slot' });
    expect(equipFromSlot(base, -1)).toMatchObject({ ok: false, reason: 'invalid-slot' });
  });

  it('unequips a charm back into the backpack and rejects when the bag is full', () => {
    const equipped = equipFromSlot(invWith([['ward-charm', 1]]), 0).inventory;
    const unequipped = unequipSlot(equipped);
    expect(unequipped.ok).toBe(true);
    expect(unequipped.inventory.equipment.charm).toBeNull();
    expect(unequipped.inventory.slots[0]).toEqual({ itemId: 'ward-charm', count: 1 });
    expect(unequipSlot(unequipped.inventory)).toMatchObject({ ok: false, reason: 'empty-equipment' });

    const fullWithEquipped = fillEmptySlots(equipped);
    const blocked = unequipSlot(fullWithEquipped);
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('inventory-full');
    expect(blocked.inventory.equipment.charm).toBe('ward-charm');
  });

  it('feeds equipment modifiers into the shared attribute derivation', () => {
    const none = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getEquipmentModifiers({ charm: null }));
    expect(none.defense).toBe(6);
    expect(none.maxHp).toBe(120);
    const withCharm = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getEquipmentModifiers({ charm: 'ward-charm' }));
    expect(withCharm.defense).toBe(9);
    expect(withCharm.maxHp).toBe(130);
    expect(withCharm.attack).toBe(none.attack);
    // Invalid equipped IDs are ignored instead of corrupting attributes.
    const invalid = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getEquipmentModifiers({ charm: 'starlight-grass' }));
    expect(invalid).toEqual(none);
  });
});

describe('crafting transactions', () => {
  const potionRecipe = getRecipeDefinition('recipe-healing-potion')!;
  const oilRecipe = getRecipeDefinition('recipe-lamp-oil')!;
  const charmRecipe = getRecipeDefinition('recipe-ward-charm')!;

  it('reports missing materials without mutating inventory', () => {
    const base = invWith([['starlight-grass', 1], ['star-ore', 1]]);
    const check = checkCraft(base, potionRecipe);
    expect(check.ok).toBe(false);
    expect(check.reason).toBe('missing-materials');
    expect(check.missing).toEqual([{ itemId: 'starlight-grass', need: 2, have: 1 }]);
    const result = craftItem(base, potionRecipe);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('missing-materials');
    expect(result.inventory).toBe(base);
    expect(result.missing).toEqual(check.missing);
  });

  it('crafts a potion atomically, removing materials and adding one output', () => {
    const base = invWith([['starlight-grass', 3], ['star-ore', 2], ['frostwood', 1]]);
    const result = craftItem(base, potionRecipe);
    expect(result.ok).toBe(true);
    expect(countItem(result.inventory, 'starlight-grass')).toBe(1);
    expect(countItem(result.inventory, 'star-ore')).toBe(1);
    expect(countItem(result.inventory, 'frostwood')).toBe(1);
    expect(countItem(result.inventory, 'healing-potion')).toBe(1);
  });

  it('repeated craft calls cannot duplicate output once materials run out', () => {
    const base = invWith([['starlight-grass', 2], ['star-ore', 1]]);
    const first = craftItem(base, potionRecipe);
    expect(first.ok).toBe(true);
    const second = craftItem(first.inventory, potionRecipe);
    expect(second.ok).toBe(false);
    expect(second.inventory).toBe(first.inventory);
    expect(countItem(second.inventory, 'healing-potion')).toBe(1);
    expect(countItem(second.inventory, 'starlight-grass')).toBe(0);
  });

  it('rejects crafting when the backpack has no room for the output and keeps materials', () => {
    // 12 occupied slots, but the two ingredient stacks remain non-empty after removal.
    let base = createInventory();
    base = { ...base, slots: base.slots.map((_, index) => (index === 0 ? { itemId: 'starlight-grass', count: 20 } : index === 1 ? { itemId: 'star-ore', count: 20 } : { itemId: 'ward-charm', count: 1 })) };
    expect(countUsedSlots(base)).toBe(INVENTORY_CAPACITY);
    const check = checkCraft(base, potionRecipe);
    expect(check.ok).toBe(false);
    expect(check.reason).toBe('inventory-full');
    expect(check.outputFits).toBe(false);
    const result = craftItem(base, potionRecipe);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('inventory-full');
    expect(result.inventory).toBe(base);
    expect(countItem(result.inventory, 'starlight-grass')).toBe(20);
    expect(countItem(result.inventory, 'star-ore')).toBe(20);
    expect(countItem(result.inventory, 'healing-potion')).toBe(0);
  });

  it('supports the full chain: gather materials → lamp oil → ward charm', () => {
    let inventory = invWith([
      ['starlight-grass', 4],
      ['frostwood', 3],
      ['star-ore', 2],
    ]);
    const oil = craftItem(inventory, oilRecipe);
    expect(oil.ok).toBe(true);
    inventory = oil.inventory;
    expect(countItem(inventory, 'lamp-oil')).toBe(1);
    expect(countItem(inventory, 'starlight-grass')).toBe(2);
    expect(countItem(inventory, 'frostwood')).toBe(2);
    const charm = craftItem(inventory, charmRecipe);
    expect(charm.ok).toBe(true);
    inventory = charm.inventory;
    expect(countItem(inventory, 'ward-charm')).toBe(1);
    expect(countItem(inventory, 'lamp-oil')).toBe(0);
    expect(countItem(inventory, 'star-ore')).toBe(0);
    expect(countItem(inventory, 'frostwood')).toBe(0);
    const equipped = equipFromSlot(inventory, inventory.slots.findIndex((slot) => slot?.itemId === 'ward-charm'));
    expect(equipped.ok).toBe(true);
    expect(equipped.inventory.equipment.charm).toBe('ward-charm');
  });

  it('does not allow crafting a recipe whose materials are only partially present across stacks', () => {
    const base = invWith([['starlight-grass', 1], ['star-ore', 1]]);
    const oil = craftItem(base, oilRecipe);
    expect(oil.ok).toBe(false);
    expect(oil.reason).toBe('missing-materials');
    expect(oil.missing?.some((entry) => entry.itemId === 'starlight-grass' && entry.need === 2 && entry.have === 1)).toBe(true);
    expect(oil.missing?.some((entry) => entry.itemId === 'frostwood' && entry.need === 1 && entry.have === 0)).toBe(true);
  });
});

describe('sanitization and life helpers', () => {
  it('sanitizes duplicate stacks and stops at fixed capacity without crashing', () => {
    const slots = Array.from({ length: 30 }, () => ({ itemId: 'starlight-grass', count: 20 }));
    const inventory = sanitizeInventory({ capacity: 99, slots, equipment: { charm: 'ward-charm' } });
    expect(inventory.capacity).toBe(INVENTORY_CAPACITY);
    expect(inventory.slots).toHaveLength(INVENTORY_CAPACITY);
    expect(inventory.equipment.charm).toBe('ward-charm');
    // 12 slots * 20 per stack = 240, overflow beyond capacity is dropped.
    expect(countItem(inventory, 'starlight-grass')).toBe(240);
  });

  it('computes resource node readiness and remaining respawn from timestamps', () => {
    const now = 100_000;
    const depleted = { 'herb-1': now + 5_000 };
    expect(isResourceNodeReady(depleted, 'herb-1', now)).toBe(false);
    expect(isResourceNodeReady(depleted, 'herb-1', now + 5_000)).toBe(true);
    expect(isResourceNodeReady(depleted, 'herb-2', now)).toBe(true);
    expect(getNodeRespawnRemainingMs(depleted, 'herb-1', now)).toBe(5_000);
    expect(getNodeRespawnRemainingMs(depleted, 'herb-1', now + 6_000)).toBe(0);
    expect(getNodeRespawnRemainingMs(depleted, 'herb-2', now)).toBe(0);
  });
});