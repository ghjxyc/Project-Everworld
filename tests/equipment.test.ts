import { describe, expect, it } from 'vitest';
import {
  PLAYER_BASE_ATTRIBUTES,
  calculateDamage,
  deriveAttributes,
  mitigateDamage,
} from '../src/core/combat';
import {
  INVENTORY_CAPACITY,
  addItem,
  cloneInventory,
  countItem,
  countUsedSlots,
  createInventory,
  dropFromSlot,
  equipFromSlot,
  sanitizeInventory,
  unequipSlot,
  type InventoryState,
} from '../src/game/inventory';
import {
  AFFIX_DEFINITIONS,
  EQUIPMENT_SLOTS,
  ITEM_DEFINITIONS,
  RECIPE_DEFINITIONS,
  describeEquipmentComparison,
  describeModifiers,
  getEquipmentModifiers,
  getItemAffixes,
  getItemDefinition,
  getItemModifiers,
  getItemModifiersById,
  isEquippableItem,
  type EquipmentSlot,
} from '../src/game/items';
import {
  PROFICIENCY_LEVEL_THRESHOLDS,
  createInitialProficiency,
  getProficiencyModifiers,
  type ProficiencyState,
} from '../src/game/proficiency';
import { SAVE_VERSION, createSaveGame, parseSaveGame } from '../src/game/save';

function invWith(items: Array<[string, number]>): InventoryState {
  let inventory = createInventory();
  for (const [itemId, count] of items) {
    const result = addItem(inventory, itemId, count);
    expect(result.ok).toBe(true);
    inventory = result.inventory;
  }
  return inventory;
}

function slotOf(inventory: InventoryState, itemId: string): number {
  return inventory.slots.findIndex((slot) => slot?.itemId === itemId);
}

function fillEmptySlots(inventory: InventoryState, itemId = 'ward-charm'): InventoryState {
  let current = inventory;
  for (let index = 0; index < current.capacity; index += 1) {
    if (!current.slots[index]) {
      current = { ...current, slots: current.slots.map((slot, i) => (i === index ? { itemId, count: 1 } : slot)) };
    }
  }
  return current;
}

describe('deterministic equipment definitions', () => {
  it('defines weapon and charm slots with stable, reproducible affixes', () => {
    expect(EQUIPMENT_SLOTS).toEqual(['weapon', 'charm']);
    const equipmentItems = ITEM_DEFINITIONS.filter((def) => def.equippable);
    const weapons = equipmentItems.filter((def) => def.equipSlot === 'weapon');
    const charms = equipmentItems.filter((def) => def.equipSlot === 'charm');
    expect(weapons.length).toBeGreaterThanOrEqual(2);
    expect(charms.length).toBeGreaterThanOrEqual(2);
    for (const item of equipmentItems) {
      expect(item.stackLimit).toBe(1);
      expect(item.equipSlot).toBeDefined();
      expect(isEquippableItem(item.id, item.equipSlot!)).toBe(true);
      for (const other of EQUIPMENT_SLOTS) {
        if (other !== item.equipSlot) expect(isEquippableItem(item.id, other)).toBe(false);
      }
      // Affixes resolve from the shared table and total stats match the label.
      const affixes = getItemAffixes(item);
      expect(affixes.length).toBe(item.affixIds?.length ?? 0);
      for (const affix of affixes) {
        expect(AFFIX_DEFINITIONS[affix.id as keyof typeof AFFIX_DEFINITIONS]).toEqual(affix);
      }
      const modifiers = getItemModifiers(item);
      expect(modifiers.length).toBe((item.baseModifiers?.length ?? 0) + affixes.length);
      expect(describeModifiers(modifiers)).toBe((item.statsLabel ?? '').replace(/^装备：/, ''));
      // Calling twice yields identical values — no random rolls.
      expect(getItemModifiersById(item.id)).toEqual(modifiers);
    }
  });

  it('keeps the Phase 03-B ward charm numbers unchanged while expressing them through affixes', () => {
    const mods = getItemModifiersById('ward-charm');
    const totals = new Map<string, number>();
    for (const modifier of mods) totals.set(modifier.stat, (totals.get(modifier.stat) ?? 0) + modifier.value);
    expect(totals.get('defense')).toBe(3);
    expect(totals.get('maxHp')).toBe(10);
    expect(totals.size).toBe(2);
  });

  it('registers craft recipes for every equipment item', () => {
    for (const def of ITEM_DEFINITIONS.filter((item) => item.craftable)) {
      const recipe = RECIPE_DEFINITIONS.find((entry) => entry.output.itemId === def.id);
      expect(recipe, `missing recipe for ${def.id}`).toBeDefined();
      for (const ingredient of recipe!.ingredients) {
        expect(getItemDefinition(ingredient.itemId)).toBeDefined();
        expect(ingredient.count).toBeGreaterThan(0);
      }
    }
  });
});

describe('weapon and charm slots', () => {
  it('equips a weapon into the weapon slot and a charm into the charm slot independently', () => {
    const base = invWith([['starlight-blade', 1], ['ward-charm', 1], ['healing-potion', 1]]);
    const weaponSlot = slotOf(base, 'starlight-blade');
    const charmSlot = slotOf(base, 'ward-charm');
    const withWeapon = equipFromSlot(base, weaponSlot);
    expect(withWeapon.ok).toBe(true);
    expect(withWeapon.inventory.equipment).toEqual({ weapon: 'starlight-blade', charm: null });
    const withBoth = equipFromSlot(withWeapon.inventory, charmSlot);
    expect(withBoth.ok).toBe(true);
    expect(withBoth.inventory.equipment).toEqual({ weapon: 'starlight-blade', charm: 'ward-charm' });
    expect(countUsedSlots(withBoth.inventory)).toBe(1);
  });

  it('keeps slots mutually exclusive: a second weapon swaps out the first', () => {
    const base = invWith([['starlight-blade', 1], ['gale-blade', 1], ['ward-charm', 1]]);
    const first = equipFromSlot(base, slotOf(base, 'starlight-blade'));
    const swapped = equipFromSlot(first.inventory, slotOf(first.inventory, 'gale-blade'));
    expect(swapped.ok).toBe(true);
    expect(swapped.inventory.equipment.weapon).toBe('gale-blade');
    expect(swapped.inventory.equipment.charm).toBeNull();
    expect(countItem(swapped.inventory, 'starlight-blade')).toBe(1);
    // A charm never lands in the weapon slot.
    const charmAttempt = equipFromSlot(swapped.inventory, slotOf(swapped.inventory, 'ward-charm'));
    expect(charmAttempt.inventory.equipment).toEqual({ weapon: 'gale-blade', charm: 'ward-charm' });
  });

  it('unequips each slot independently and fails safely when the bag is full or slot empty', () => {
    let inventory = invWith([['starlight-blade', 1], ['frost-charm', 1]]);
    inventory = equipFromSlot(inventory, slotOf(inventory, 'starlight-blade')).inventory;
    inventory = equipFromSlot(inventory, slotOf(inventory, 'frost-charm')).inventory;
    expect(inventory.equipment).toEqual({ weapon: 'starlight-blade', charm: 'frost-charm' });

    const noWeapon = unequipSlot(inventory, 'weapon');
    expect(noWeapon.ok).toBe(true);
    expect(noWeapon.inventory.equipment).toEqual({ weapon: null, charm: 'frost-charm' });
    expect(countItem(noWeapon.inventory, 'starlight-blade')).toBe(1);
    expect(unequipSlot(noWeapon.inventory, 'weapon')).toMatchObject({ ok: false, reason: 'empty-equipment' });

    const full = fillEmptySlots({ ...noWeapon.inventory, slots: noWeapon.inventory.slots.map((slot) => (slot ? { ...slot } : null)) }, 'starlight-grass');
    const blocked = unequipSlot(full, 'charm');
    expect(blocked).toMatchObject({ ok: false, reason: 'inventory-full' });
    expect(blocked.inventory.equipment.charm).toBe('frost-charm');
  });

  it('defaults unequipSlot() to the charm slot for Phase 03-B compatibility', () => {
    const equipped = equipFromSlot(invWith([['ward-charm', 1]]), 0).inventory;
    const result = unequipSlot(equipped);
    expect(result.ok).toBe(true);
    expect(result.inventory.equipment).toEqual({ weapon: null, charm: null });
    expect(result.inventory.slots[0]).toEqual({ itemId: 'ward-charm', count: 1 });
  });

  it('handles weapon swaps into a completely full bag without losing items', () => {
    let inventory = invWith([['starlight-blade', 1], ['gale-blade', 1]]);
    inventory = equipFromSlot(inventory, slotOf(inventory, 'starlight-blade')).inventory;
    const full = fillEmptySlots(inventory, 'starlight-grass');
    expect(countUsedSlots(full)).toBe(INVENTORY_CAPACITY);
    const swapped = equipFromSlot(full, slotOf(full, 'gale-blade'));
    expect(swapped.ok).toBe(true);
    expect(swapped.inventory.equipment.weapon).toBe('gale-blade');
    expect(countItem(swapped.inventory, 'starlight-blade')).toBe(1);
    expect(countUsedSlots(swapped.inventory)).toBe(INVENTORY_CAPACITY);
    // Same-item re-equip from a full bag keeps counts stable.
    const reEquipBase = addItem(swapped.inventory, 'gale-blade', 1);
    expect(reEquipBase.ok).toBe(false); // no room for a second sword in a full bag
  });
});

describe('equipment, progression and derived attributes', () => {
  it('weapon changes derived attack and real damage output', () => {
    const weapon = invWith([['gale-blade', 1]]);
    const equipped = equipFromSlot(weapon, 0).inventory;
    const baseAttrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, []);
    const weaponAttrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getEquipmentModifiers(equipped.equipment));
    expect(baseAttrs.attack).toBe(18);
    expect(weaponAttrs.attack).toBe(25);
    expect(weaponAttrs.moveSpeed).toBeCloseTo(baseAttrs.moveSpeed + 0.08, 5);

    const light = { attack: 1, defense: 4, power: 0.82, critChance: 0, critMultiplier: 1.6, rng: () => 0.5 };
    const baseDamage = calculateDamage({ ...light, attack: baseAttrs.attack });
    const weaponDamage = calculateDamage({ ...light, attack: weaponAttrs.attack });
    expect(weaponDamage.amount).toBeGreaterThan(baseDamage.amount);
    expect(weaponDamage.critical).toBe(false);
    // Fixed rng gives a reproducible variance roll, so the damage gain is exact and deterministic.
    expect(weaponDamage.amount).toBe(18);
    expect(baseDamage.amount).toBe(13);
  });

  it('charm changes derived defense and actually mitigates incoming damage', () => {
    const charm = invWith([['frost-charm', 1]]);
    const equipped = equipFromSlot(charm, 0).inventory;
    const baseAttrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, []);
    const charmAttrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getEquipmentModifiers(equipped.equipment));
    expect(charmAttrs.defense).toBe(baseAttrs.defense + 3);
    expect(charmAttrs.maxHp).toBe(baseAttrs.maxHp + 14);
    expect(charmAttrs.maxStamina).toBe(baseAttrs.maxStamina + 6);
    const rawHit = 24;
    expect(Math.round(mitigateDamage(rawHit, charmAttrs.defense))).toBeLessThan(
      Math.round(mitigateDamage(rawHit, baseAttrs.defense)),
    );
  });

  it('stacks proficiency and equipment modifiers through the same derivation chain', () => {
    const proficiency: ProficiencyState = {
      ...createInitialProficiency(1),
      combat: { xp: PROFICIENCY_LEVEL_THRESHOLDS[2]!, level: 3 }, // +2 attack, +4 maxHp
      life: { xp: PROFICIENCY_LEVEL_THRESHOLDS[4]!, level: 5 }, // +8 maxHp, +1 defense
    };
    const equipped = equipFromSlot(invWith([['gale-blade', 1], ['frost-charm', 1]]), 0);
    const withCharm = equipFromSlot(equipped.inventory, slotOf(equipped.inventory, 'frost-charm')).inventory;
    const attrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, [
      ...getEquipmentModifiers(withCharm.equipment),
      ...getProficiencyModifiers(proficiency),
    ]);
    expect(attrs.attack).toBe(18 + 7 + 2);
    expect(attrs.maxHp).toBe(120 + 14 + 4 + 8);
    expect(attrs.defense).toBe(6 + 3 + 1);
    expect(attrs.maxStamina).toBe(100 + 6);

    // Switching equipment mid-run refreshes derived values immediately (no stale cache).
    const withoutCharm = unequipSlot(withCharm, 'charm').inventory;
    const afterSwitch = deriveAttributes(PLAYER_BASE_ATTRIBUTES, [
      ...getEquipmentModifiers(withoutCharm.equipment),
      ...getProficiencyModifiers(proficiency),
    ]);
    expect(afterSwitch.maxHp).toBe(attrs.maxHp - 14);
    expect(afterSwitch.defense).toBe(attrs.defense - 3);
    expect(afterSwitch.attack).toBe(attrs.attack);
  });

  it('describes equipment comparison against the currently equipped item', () => {
    expect(describeEquipmentComparison('gale-blade', null)?.status).toBe('new');
    expect(describeEquipmentComparison('gale-blade', null)?.text).toBe('装备后：攻击 +7 · 移动速度 +0.08');
    expect(describeEquipmentComparison('gale-blade', 'gale-blade')?.status).toBe('equipped');
    const swap = describeEquipmentComparison('gale-blade', 'starlight-blade');
    expect(swap?.status).toBe('swap');
    expect(swap?.text).toBe('替换当前装备：攻击 +2 · 移动速度 +0.08');
    const charmSwap = describeEquipmentComparison('frost-charm', 'ward-charm');
    expect(charmSwap?.text).toBe('替换当前装备：生命上限 +4 · 体力上限 +6');
    const downgrade = describeEquipmentComparison('starlight-blade', 'gale-blade');
    expect(downgrade?.text).toBe('替换当前装备：攻击 -2 · 移动速度 -0.08');
    expect(describeEquipmentComparison('starlight-grass', null)).toBeNull();
  });
});

describe('equipment sanitization and persistence', () => {
  it('cleans illegal weapons, wrong-slot items and unknown ids', () => {
    const cleaned = sanitizeInventory({
      capacity: 12,
      slots: [{ itemId: 'gale-blade', count: 1 }, { itemId: 'ward-charm', count: 1 }, null],
      equipment: { weapon: 'ward-charm', charm: 'gale-blade' },
    });
    expect(cleaned.equipment).toEqual({ weapon: null, charm: null });

    const validMixed = sanitizeInventory({
      capacity: 12,
      slots: [],
      equipment: { weapon: 'gale-blade', charm: 'frost-charm' },
    });
    expect(validMixed.equipment).toEqual({ weapon: 'gale-blade', charm: 'frost-charm' });

    const garbage = sanitizeInventory({
      capacity: 12,
      slots: [],
      equipment: { weapon: { id: 'gale-blade' }, charm: 42 },
    });
    expect(garbage.equipment).toEqual({ weapon: null, charm: null });

    const partialLegacy = sanitizeInventory({ capacity: 12, slots: [], equipment: { charm: 'ward-charm' } });
    expect(partialLegacy.equipment).toEqual({ weapon: null, charm: 'ward-charm' });
    expect(cloneInventory(cleaned).equipment).toEqual(cleaned.equipment);
  });

  it('persists both slots and restores them through v5 save parsing', () => {
    let inventory = invWith([['gale-blade', 1], ['frost-charm', 1], ['starlight-grass', 3]]);
    inventory = equipFromSlot(inventory, slotOf(inventory, 'gale-blade')).inventory;
    inventory = equipFromSlot(inventory, slotOf(inventory, 'frost-charm')).inventory;
    const save = createSaveGame({
      player: { x: 0, y: 2.17, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.24 },
      progress: { activatedBeacons: ['grove'], gateCompleted: false },
      stats: { playTime: 10, distanceTraveled: 5 },
      settings: { soundEnabled: true },
      inventory,
      savedAt: '2026-12-29T08:00:00.000Z',
    });
    expect(save.version).toBe(SAVE_VERSION);
    const parsed = parseSaveGame(JSON.parse(JSON.stringify(save)));
    // Sanitizer packs stacks left, so compare contents rather than raw slot indices.
    expect(parsed!.version).toBe(save.version);
    expect(parsed!.inventory.slots.filter(Boolean)).toEqual(save.inventory.slots.filter(Boolean));
    expect(parsed!.inventory.equipment).toEqual({ weapon: 'gale-blade', charm: 'frost-charm' });
    expect(parseSaveGame(JSON.parse(JSON.stringify(parsed)))).toEqual(parsed);
    const attrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getEquipmentModifiers(parsed!.inventory.equipment));
    expect(attrs.attack).toBe(18 + 7);
    expect(attrs.defense).toBe(6 + 3);
    expect(attrs.maxHp).toBe(120 + 14);
  });

  it('does not alias equipment state when cloning inventory', () => {
    const base = invWith([['ward-charm', 1], ['starlight-grass', 3]]);
    const equipped = equipFromSlot(base, 0).inventory;
    const clone = cloneInventory(equipped);
    clone.equipment.charm = null;
    expect(equipped.equipment.charm).toBe('ward-charm');
    const grassIndex = slotOf(equipped, 'starlight-grass');
    // Dropping a slot never mutates the source inventory.
    const dropped = dropFromSlot(equipped, grassIndex, 1);
    expect(dropped.ok).toBe(true);
    expect(equipped.equipment.charm).toBe('ward-charm');
    expect(equipped.slots[grassIndex]).toEqual({ itemId: 'starlight-grass', count: 3 });
    expect(dropped.inventory.slots[grassIndex]).toEqual({ itemId: 'starlight-grass', count: 2 });
  });

  it('ignores non-equipment or mismatched equipment records in getEquipmentModifiers', () => {
    expect(getEquipmentModifiers({ weapon: 'ward-charm', charm: 'gale-blade' })).toEqual([]);
    expect(getEquipmentModifiers({ weapon: 'not-real' })).toEqual([]);
    const slots: Array<EquipmentSlot> = ['weapon', 'charm'];
    expect(slots).toEqual([...EQUIPMENT_SLOTS]);
  });
});