import { describe, expect, it } from 'vitest';
import {
  INVENTORY_CAPACITY,
  addItem,
  checkCraft,
  checkEnhanceEquipment,
  craftItem,
  createInventory,
  dropFromSlot,
  enhanceEquipment,
  equipFromSlot,
  hasUniqueItem,
  removeItem,
  sanitizeEquipmentUpgrades,
  sanitizeInventory,
  unequipSlot,
} from '../src/game/inventory';
import {
  EQUIPMENT_UPGRADE_BONUSES,
  EQUIPMENT_UPGRADE_RULES,
  MAX_EQUIPMENT_UPGRADE_LEVEL,
  describeEquipmentStats,
  getEquipmentModifiers,
  getEquipmentTotalModifiers,
  getEquipmentTypeId,
  getEquipmentUpgradeLevel,
  getEquipmentUpgradeModifiers,
  getItemDefinition,
  getRecipeDefinition,
  isRecipeUnlocked,
  type EquipmentSlot,
} from '../src/game/items';
import {
  PROFICIENCY_LEVEL_THRESHOLDS,
  PROFICIENCY_MAX_XP,
  awardProficiency,
  createInitialProficiency,
  getGatherDurationMultiplier,
  getProficiencyModifiers,
  getWadingSpeedMultiplier,
  hasProficiencyRuleReward,
  type ProficiencyState,
} from '../src/game/proficiency';
import { deriveAttributes, PLAYER_BASE_ATTRIBUTES } from '../src/core/combat';
import {
  CAPTAIN_RESPAWN_SECONDS,
  ENEMY_SPAWN_PLAN,
  WETLAND_CAMP_CENTER,
  getEnemyDefinition,
} from '../src/game/enemySystem';
import {
  WETLAND_CHESTS,
  applyWetlandDailyDrop,
  canOpenWetlandChest,
  getWetlandChest,
  getWetlandEnemyEventIds,
  openWetlandChest,
} from '../src/game/wetlandDrops';
import {
  SAVE_VERSION,
  createInitialWetland,
  createSaveGame,
  parseSaveGame,
} from '../src/game/save';

const stateAtLevel = (track: 'exploration' | 'combat' | 'life', level: number, base?: ProficiencyState): ProficiencyState => {
  const state = base ?? createInitialProficiency(1);
  return {
    ...state,
    [track]: { xp: PROFICIENCY_LEVEL_THRESHOLDS[level - 1] ?? 0, level },
  };
};

const richMaterialsInventory = (ore = 6, sand = 6, oil = 1) => {
  let inv = createInventory();
  inv = addItem(inv, 'star-ore', ore).inventory;
  inv = addItem(inv, 'sunken-sand', sand).inventory;
  if (oil > 0) inv = addItem(inv, 'lamp-oil', oil).inventory;
  return inv;
};

describe('Phase 04-B equipment definitions and enhancement rules', () => {
  it('defines the unique ferry-charm with exact base + affix totals and stable type key', () => {
    const def = getItemDefinition('ferry-charm');
    expect(def).toMatchObject({
      name: '渡灯坠',
      description: '古渡口守灯人的铜坠，灯芯早熄，铜面仍温。',
      equipSlot: 'charm',
      unique: true,
      affixIds: ['steadfast', 'swift'],
    });
    expect(getEquipmentTotalModifiers('ferry-charm', 0).reduce<Record<string, number>>((acc, mod) => {
      acc[mod.stat] = (acc[mod.stat] ?? 0) + mod.value;
      return acc;
    }, {})).toEqual({ defense: 1, maxStamina: 14, moveSpeed: 0.08 });
    expect(describeEquipmentStats('ferry-charm', 0)).toBe('装备：防御 +1 · 体力上限 +14 · 移动速度 +0.08');
    expect(getEquipmentTypeId('ferry-charm')).toBe('type:ferry-charm');
    expect(getEquipmentTypeId('gale-blade')).toBe('type:gale-blade');
    expect(getEquipmentTypeId('star-ore')).toBeNull();
  });

  it('encodes cumulative enhancement bonuses 0–3 and exact costs/durations', () => {
    expect(MAX_EQUIPMENT_UPGRADE_LEVEL).toBe(3);
    expect(EQUIPMENT_UPGRADE_BONUSES.weapon).toEqual([{ attack: 1 }, { attack: 2 }, { attack: 3 }]);
    expect(EQUIPMENT_UPGRADE_BONUSES.charm).toEqual([
      { defense: 1 },
      { defense: 1, maxHp: 4 },
      { defense: 3, maxHp: 4, maxStamina: 6 },
    ]);
    expect(EQUIPMENT_UPGRADE_RULES.map((rule) => [rule.level, rule.durationMs])).toEqual([
      [1, 620],
      [2, 820],
      [3, 1100],
    ]);
    expect(EQUIPMENT_UPGRADE_RULES[0]!.ingredients).toEqual([
      { itemId: 'star-ore', count: 1 },
      { itemId: 'sunken-sand', count: 1 },
    ]);
    expect(EQUIPMENT_UPGRADE_RULES[2]!.ingredients).toEqual([
      { itemId: 'star-ore', count: 3 },
      { itemId: 'sunken-sand', count: 3 },
      { itemId: 'lamp-oil', count: 1 },
    ]);
    const compile = (mods: ReturnType<typeof getEquipmentUpgradeModifiers>) =>
      mods.reduce<Record<string, number>>((acc, mod) => {
        acc[mod.stat] = (acc[mod.stat] ?? 0) + mod.value;
        return acc;
      }, {});
    expect(compile(getEquipmentUpgradeModifiers('gale-blade', 1))).toEqual({ attack: 1 });
    expect(compile(getEquipmentUpgradeModifiers('gale-blade', 2))).toEqual({ attack: 2 });
    expect(compile(getEquipmentUpgradeModifiers('gale-blade', 3))).toEqual({ attack: 3 });
    expect(compile(getEquipmentUpgradeModifiers('ferry-charm', 1))).toEqual({ defense: 1 });
    expect(compile(getEquipmentUpgradeModifiers('ferry-charm', 2))).toEqual({ defense: 1, maxHp: 4 });
    expect(compile(getEquipmentUpgradeModifiers('ferry-charm', 3))).toEqual({ defense: 3, maxHp: 4, maxStamina: 6 });
    expect(compile(getEquipmentUpgradeModifiers('ferry-charm', 0))).toEqual({});
  });

  it('unlocks the ferry-charm recipe only at Life Lv.10', () => {
    const recipe = getRecipeDefinition('recipe-ferry-charm');
    expect(recipe).toBeDefined();
    expect(recipe!.ingredients).toEqual([
      { itemId: 'sunken-sand', count: 3 },
      { itemId: 'lamp-oil', count: 1 },
      { itemId: 'star-ore', count: 2 },
    ]);
    expect(recipe!.craftTimeMs).toBe(780);
    expect(recipe!.output).toEqual({ itemId: 'ferry-charm', count: 1 });
    expect(recipe!.unlock).toEqual({ track: 'life', level: 10 });
    expect(isRecipeUnlocked(recipe!, 9)).toBe(false);
    expect(isRecipeUnlocked(recipe!, 10)).toBe(true);
    for (const other of ['recipe-healing-potion', 'recipe-lamp-oil', 'recipe-ward-charm', 'recipe-frost-charm']) {
      expect(isRecipeUnlocked(getRecipeDefinition(other)!, 1)).toBe(true);
    }
  });
});

describe('Phase 04-B enhancement, unique ferry-charm, and remake inheritance', () => {
  it('enhances a weapon 0→3 through the single modifier chain and consumes exact materials', () => {
    let inv = richMaterialsInventory();
    inv = addItem(inv, 'gale-blade', 1).inventory;
    const bladeIndex = inv.slots.findIndex((slot) => slot?.itemId === 'gale-blade');
    inv = equipFromSlot(inv, bladeIndex).inventory;
    let upgrades: Record<string, number> = {};
    const attack = (inventory: typeof inv, map: Record<string, number>) =>
      getEquipmentModifiers(inventory.equipment, map)
        .filter((mod) => mod.stat === 'attack')
        .reduce((sum, mod) => sum + mod.value, 0);
    expect(attack(inv, upgrades)).toBe(7);

    for (const expected of [1, 2, 3]) {
      const result = enhanceEquipment(inv, upgrades, 'gale-blade');
      expect(result.ok).toBe(true);
      expect(result.level).toBe(expected);
      inv = result.inventory;
      upgrades = result.upgrades;
      expect(attack(inv, upgrades)).toBe(7 + expected);
      expect(getEquipmentUpgradeLevel(upgrades, 'gale-blade')).toBe(expected);
    }
    expect(inv.slots.every((slot) => slot === null)).toBe(true);
    expect(enhanceEquipment(inv, upgrades, 'gale-blade').reason).toBe('max-upgrade');
    expect(checkEnhanceEquipment(inv, upgrades, 'gale-blade').reason).toBe('max-upgrade');
    expect(getEquipmentModifiers(inv.equipment, upgrades).filter((m) => m.stat === 'attack')).toHaveLength(3);
    const attrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getEquipmentModifiers(inv.equipment, upgrades));
    expect(attrs.attack).toBe(PLAYER_BASE_ATTRIBUTES.attack + 10);
  });

  it('enhances a charm with charm-only cumulative tables and no affix changes', () => {
    let inv = richMaterialsInventory(6, 6, 1);
    inv = addItem(inv, 'ferry-charm', 1).inventory;
    let upgrades: Record<string, number> = {};
    const totalStats = (inventory: typeof inv, map: Record<string, number>) =>
      getEquipmentModifiers(inventory.equipment, map).reduce<Record<string, number>>((acc, mod) => {
        acc[mod.stat] = (acc[mod.stat] ?? 0) + mod.value;
        return acc;
      }, {});
    const l0 = enhanceEquipment(inv, upgrades, 'ferry-charm');
    expect(l0.ok).toBe(true);
    inv = l0.inventory;
    upgrades = l0.upgrades;
    expect(totalStats({ ...inv, equipment: { ...inv.equipment, charm: 'ferry-charm' } }, upgrades)).toEqual({
      defense: 2,
      maxStamina: 14,
      moveSpeed: 0.08,
    });
    const l1 = enhanceEquipment(inv, upgrades, 'ferry-charm');
    inv = l1.inventory;
    upgrades = l1.upgrades;
    expect(totalStats({ ...inv, equipment: { ...inv.equipment, charm: 'ferry-charm' } }, upgrades)).toEqual({
      defense: 2,
      maxHp: 4,
      maxStamina: 14,
      moveSpeed: 0.08,
    });
    const l2 = enhanceEquipment(inv, upgrades, 'ferry-charm');
    inv = l2.inventory;
    upgrades = l2.upgrades;
    expect(totalStats({ ...inv, equipment: { ...inv.equipment, charm: 'ferry-charm' } }, upgrades)).toEqual({
      defense: 4,
      maxHp: 4,
      maxStamina: 20,
      moveSpeed: 0.08,
    });
    expect(describeEquipmentStats('ferry-charm', 3)).toBe('装备：防御 +4 · 体力上限 +20 · 移动速度 +0.08 · 生命上限 +4');
    // Failure is atomic and does not consume materials.
    const before = JSON.stringify(inv);
    const failed = enhanceEquipment(inv, upgrades, 'ferry-charm');
    expect(failed.ok).toBe(false);
    expect(failed.reason).toBe('max-upgrade');
    expect(JSON.stringify(failed.inventory)).toBe(before);
  });

  it('rejects enhancement for unowned gear or missing materials without consuming anything', () => {
    const inv = createInventory();
    expect(checkEnhanceEquipment(inv, {}, 'gale-blade').reason).toBe('not-owned');
    expect(enhanceEquipment(inv, {}, 'gale-blade').ok).toBe(false);

    let partial = addItem(createInventory(), 'gale-blade', 1).inventory;
    partial = addItem(partial, 'star-ore', 1).inventory;
    const check = checkEnhanceEquipment(partial, {}, 'gale-blade');
    expect(check.ok).toBe(false);
    expect(check.reason).toBe('missing-materials');
    expect(check.missing).toEqual([{ itemId: 'sunken-sand', need: 1, have: 0 }]);
    const result = enhanceEquipment(partial, {}, 'gale-blade');
    expect(result.ok).toBe(false);
    expect(result.inventory).toBe(partial);
    expect(result.upgrades).toEqual({});
  });

  it('enforces global uniqueness across bag, equipment, craft and sanitize', () => {
    let inv = createInventory();
    inv = addItem(inv, 'ferry-charm', 1).inventory;
    expect(hasUniqueItem(inv, 'ferry-charm')).toBe(true);
    expect(addItem(inv, 'ferry-charm', 1)).toMatchObject({ ok: false, reason: 'already-owned' });
    expect(addItem(inv, 'star-ore', 2).ok).toBe(true);
    inv = addItem(inv, 'star-ore', 2).inventory;
    inv = addItem(inv, 'sunken-sand', 3).inventory;
    inv = addItem(inv, 'lamp-oil', 1).inventory;
    const before = JSON.stringify(inv);
    expect(checkCraft(inv, getRecipeDefinition('recipe-ferry-charm')!)).toMatchObject({
      ok: false,
      reason: 'already-owned',
    });
    expect(craftItem(inv, getRecipeDefinition('recipe-ferry-charm')!)).toMatchObject({
      ok: false,
      reason: 'already-owned',
    });
    expect(JSON.stringify(inv)).toBe(before);

    // Equip then confirm uniqueness still sees the equipped copy, and unequip round-trips.
    const index = inv.slots.findIndex((slot) => slot?.itemId === 'ferry-charm');
    inv = equipFromSlot(inv, index).inventory;
    expect(inv.equipment.charm).toBe('ferry-charm');
    expect(hasUniqueItem(inv, 'ferry-charm')).toBe(true);
    expect(addItem(inv, 'ferry-charm', 1).reason).toBe('already-owned');
    const unequipped = unequipSlot(inv, 'charm');
    expect(unequipped.ok).toBe(true);
    expect(unequipped.inventory.equipment.charm).toBeNull();
    expect(unequipped.inventory.slots.filter((slot) => slot?.itemId === 'ferry-charm')).toHaveLength(1);

    // Sanitize prefers the equipped copy and deletes duplicates.
    const raw = {
      capacity: INVENTORY_CAPACITY,
      equipment: { weapon: null, charm: 'ferry-charm' },
      slots: [
        { itemId: 'ferry-charm', count: 5 },
        { itemId: 'star-ore', count: 2 },
        { itemId: 'ferry-charm', count: 1 },
      ],
    };
    const sanitized = sanitizeInventory(raw);
    expect(sanitized.equipment.charm).toBe('ferry-charm');
    expect(sanitized.slots.filter((slot) => slot?.itemId === 'ferry-charm')).toHaveLength(0);
    expect(sanitized.slots[0]).toEqual({ itemId: 'star-ore', count: 2 });

    // With no equipped copy, keep the first backpack copy only.
    const sanitizedBagFirst = sanitizeInventory({
      capacity: INVENTORY_CAPACITY,
      equipment: { weapon: null, charm: null },
      slots: [
        { itemId: 'star-ore', count: 1 },
        { itemId: 'ferry-charm', count: 3 },
        { itemId: 'ferry-charm', count: 1 },
      ],
    });
    expect(sanitizedBagFirst.equipment.charm).toBeNull();
    expect(sanitizedBagFirst.slots.filter((slot) => slot?.itemId === 'ferry-charm')).toEqual([
      { itemId: 'ferry-charm', count: 1 },
    ]);
  });

  it('inherits enhancement level after ferry-charm loss and remake without relying on same item instance', () => {
    const typeId = getEquipmentTypeId('ferry-charm')!;
    expect(typeId).toBe('type:ferry-charm');
    let inv = richMaterialsInventory(10, 10, 2);
    inv = addItem(inv, 'ferry-charm', 1).inventory;
    inv = equipFromSlot(inv, inv.slots.findIndex((slot) => slot?.itemId === 'ferry-charm')).inventory;
    let upgrades: Record<string, number> = {};
    for (let i = 0; i < 2; i += 1) {
      const result = enhanceEquipment(inv, upgrades, 'ferry-charm');
      inv = result.inventory;
      upgrades = result.upgrades;
    }
    expect(upgrades).toEqual({ 'type:ferry-charm': 2 });

    // Lose the charm completely (equipment + bag), keep the upgrade ledger.
    inv = { ...inv, equipment: { ...inv.equipment, charm: null } };
    expect(hasUniqueItem(inv, 'ferry-charm')).toBe(false);
    expect(getEquipmentUpgradeLevel(upgrades, 'ferry-charm')).toBe(2);

    const crafted = craftItem(inv, getRecipeDefinition('recipe-ferry-charm')!);
    expect(crafted.ok).toBe(true);
    inv = crafted.inventory;
    const craftedIndex = inv.slots.findIndex((slot) => slot?.itemId === 'ferry-charm');
    inv = equipFromSlot(inv, craftedIndex).inventory;
    // The newly crafted copy immediately inherits +2 because the key is the stable type ID.
    expect(getEquipmentUpgradeLevel(upgrades, 'ferry-charm')).toBe(2);
    const stats = getEquipmentModifiers(inv.equipment, upgrades).reduce<Record<string, number>>((acc, mod) => {
      acc[mod.stat] = (acc[mod.stat] ?? 0) + mod.value;
      return acc;
    }, {});
    expect(stats).toMatchObject({ defense: 2, maxHp: 4, maxStamina: 14, moveSpeed: 0.08 });

    // Drop-from-slot path also allows remake and keeps the ledger.
    const dropped = dropFromSlot({ ...inv, equipment: { ...inv.equipment, charm: null }, slots: [{ itemId: 'ferry-charm', count: 1 }] }, 0);
    expect(dropped.ok).toBe(true);
    expect(hasUniqueItem(dropped.inventory, 'ferry-charm')).toBe(false);
    expect(enhanceEquipment(dropped.inventory, upgrades, 'ferry-charm').reason).toBe('not-owned');
  });

  it('sanitizes upgrade records: unknown keys dropped, levels clamped/zeroed, missing filled empty', () => {
    expect(sanitizeEquipmentUpgrades(undefined)).toEqual({});
    expect(sanitizeEquipmentUpgrades(null)).toEqual({});
    expect(sanitizeEquipmentUpgrades('broken')).toEqual({});
    expect(
      sanitizeEquipmentUpgrades({
        'type:ferry-charm': 9,
        'type:gale-blade': -2,
        'type:starlight-blade': 2.9,
        'gale-blade': 1,
        'type:star-ore': 3,
        'type:unknown': 2,
        junk: 'x',
        'type:frost-charm': Number.NaN,
      }),
    ).toEqual({ 'type:ferry-charm': 3, 'type:starlight-blade': 2, 'type:gale-blade': 1 });
  });
});

describe('Phase 04-B proficiency: first/repeat combat XP, daily cap, reset and milestones', () => {
  it('pays wetland first-kill XP once outside the daily cap, repeat XP inside the 48 cap', () => {
    let state = createInitialProficiency(1);
    const mireIds = getWetlandEnemyEventIds('mire-marauder');
    const captainIds = getWetlandEnemyEventIds('sentinel-captain');
    expect(mireIds).toEqual({ firstId: 'enemy:mire-marauder:first', repeatId: 'combat:repeat-mire' });
    expect(captainIds).toEqual({ firstId: 'enemy:sentinel-captain:first', repeatId: 'combat:repeat-captain' });

    let res = awardProficiency(state, mireIds.firstId, 1);
    state = res.state;
    expect(res.awarded).toBe(25);
    expect(state.combat.xp).toBe(25);
    expect(state.daily.combat).toBe(0); // first-kill reward does not touch the daily cap
    expect(awardProficiency(state, mireIds.firstId, 1).awarded).toBe(0);
    expect(awardProficiency(state, mireIds.firstId, 2).awarded).toBe(0);

    // Six mire repeats × 8 = 48 fills the daily cap exactly; the seventh pays 0.
    for (let i = 0; i < 6; i += 1) {
      res = awardProficiency(state, mireIds.repeatId, 1);
      expect(res.awarded).toBe(8);
      state = res.state;
    }
    expect(state.daily.combat).toBe(48);
    expect(awardProficiency(state, mireIds.repeatId, 1).awarded).toBe(0);
    expect(awardProficiency(state, captainIds.repeatId, 1).awarded).toBe(0);
    expect(state.combat.xp).toBe(25 + 48);

    // Captain first-kill 60 still pays once even though the daily repeat bucket is capped.
    res = awardProficiency(state, captainIds.firstId, 1);
    state = res.state;
    expect(res.awarded).toBe(60);
    expect(state.combat.xp).toBe(25 + 48 + 60);
    expect(state.daily.combat).toBe(48);
    expect(awardProficiency(state, captainIds.firstId, 1).awarded).toBe(0);

    // Cross-day: daily bucket resets, repeat-captain pays 12 until the 48 cap.
    res = awardProficiency(state, captainIds.repeatId, 2);
    state = res.state;
    expect(res.awarded).toBe(12);
    expect(state.daily).toMatchObject({ day: 2, combat: 12 });
    for (let i = 0; i < 3; i += 1) state = awardProficiency(state, captainIds.repeatId, 2).state;
    expect(state.daily.combat).toBe(48);
    expect(awardProficiency(state, captainIds.repeatId, 2).awarded).toBe(0);
    expect(awardProficiency(state, captainIds.repeatId, 3).awarded).toBe(12);
  });

  it('keeps beacon:wetland as a one-time +50 exploration reward outside the new milestone event table', () => {
    let state = createInitialProficiency(1);
    const first = awardProficiency(state, 'beacon:wetland', 1);
    expect(first.awarded).toBe(50);
    expect(first.state.exploration.xp).toBe(50);
    state = first.state;
    expect(awardProficiency(state, 'beacon:wetland', 1).awarded).toBe(0);
    expect(awardProficiency(state, 'beacon:wetland', 2).awarded).toBe(0);
    // New camp clear one-time event pays combat +60.
    const camp = awardProficiency(state, 'camp:wetland:cleared', 1);
    expect(camp.awarded).toBe(60);
    expect(camp.state.combat.xp).toBe(60);
    // Old enemy event shape remains +25.
    const old = awardProficiency(state, 'enemy:marauder-1', 1);
    expect(old.awarded).toBe(25);
  });

  it('produces the exact Lv1–Lv10 cumulative attribute table for every track', () => {
    const exploreStamina: number[] = [];
    const exploreMove: number[] = [];
    const wading: number[] = [];
    for (let level = 1; level <= 10; level += 1) {
      const s = stateAtLevel('exploration', level);
      const attrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getProficiencyModifiers(s));
      exploreStamina.push(attrs.maxStamina - PLAYER_BASE_ATTRIBUTES.maxStamina);
      exploreMove.push(Math.round((attrs.moveSpeed - PLAYER_BASE_ATTRIBUTES.moveSpeed) * 100) / 100);
      wading.push(getWadingSpeedMultiplier(s));
    }
    expect(exploreStamina).toEqual([0, 2, 4, 12, 14, 16, 18, 20, 22, 24]);
    expect(exploreMove).toEqual([0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.12, 0.14, 0.16, 0.28]);
    expect(wading).toEqual([1, 1, 1, 1, 1, 1, 0.9, 0.9, 0.9, 0.9]);

    const combatAttack: number[] = [];
    const combatHp: number[] = [];
    const combatCrit: number[] = [];
    const combatDef: number[] = [];
    for (let level = 1; level <= 10; level += 1) {
      const s = stateAtLevel('combat', level);
      const attrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getProficiencyModifiers(s));
      combatAttack.push(attrs.attack - PLAYER_BASE_ATTRIBUTES.attack);
      combatHp.push(attrs.maxHp - PLAYER_BASE_ATTRIBUTES.maxHp);
      combatCrit.push(Math.round((attrs.critChance - PLAYER_BASE_ATTRIBUTES.critChance) * 100) / 100);
      combatDef.push(attrs.defense - PLAYER_BASE_ATTRIBUTES.defense);
    }
    expect(combatAttack).toEqual([0, 1, 2, 4, 5, 6, 7, 8, 9, 10]);
    expect(combatHp).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18]);
    expect(combatCrit).toEqual([0, 0, 0, 0, 0, 0, 0.02, 0.02, 0.02, 0.02]);
    expect(combatDef).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 2]);

    const lifeHp: number[] = [];
    const lifeDef: number[] = [];
    const gather: number[] = [];
    for (let level = 1; level <= 10; level += 1) {
      const s = stateAtLevel('life', level);
      const attrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, getProficiencyModifiers(s));
      lifeHp.push(attrs.maxHp - PLAYER_BASE_ATTRIBUTES.maxHp);
      lifeDef.push(attrs.defense - PLAYER_BASE_ATTRIBUTES.defense);
      gather.push(getGatherDurationMultiplier(s));
    }
    expect(lifeHp).toEqual([0, 2, 4, 6, 8, 10, 22, 24, 26, 28]);
    expect(lifeDef).toEqual([0, 0, 0, 1, 1, 1, 2, 2, 2, 3]);
    expect(gather.map((value) => Math.round(value * 10000) / 10000)).toEqual([
      1, 0.98, 0.96, 0.94, 0.92, 0.9, 0.88, 0.86, 0.84, 0.7708,
    ]);
  });

  it('exposes milestone rule unlocks without enabling 04-C behaviors', () => {
    const explore6 = stateAtLevel('exploration', 6);
    const explore7 = stateAtLevel('exploration', 7);
    expect(getWadingSpeedMultiplier(explore6)).toBe(1);
    expect(getWadingSpeedMultiplier(explore7)).toBe(0.9);
    expect(hasProficiencyRuleReward(explore6, 'exploration', 'exploration-wading')).toBe(false);
    expect(hasProficiencyRuleReward(explore7, 'exploration', 'exploration-wading')).toBe(true);
    expect(hasProficiencyRuleReward(explore7, 'exploration', 'unlock-npc-cenlan')).toBe(true);

    const life6 = stateAtLevel('life', 6);
    const life7 = stateAtLevel('life', 7);
    const life9 = stateAtLevel('life', 9);
    const life10 = stateAtLevel('life', 10);
    expect(hasProficiencyRuleReward(life6, 'life', 'unlock-npc-wenyan')).toBe(false);
    expect(hasProficiencyRuleReward(life7, 'life', 'unlock-npc-wenyan')).toBe(true);
    expect(hasProficiencyRuleReward(life9, 'life', 'unlock-recipe-ferry-charm')).toBe(false);
    expect(hasProficiencyRuleReward(life10, 'life', 'unlock-recipe-ferry-charm')).toBe(true);
    expect(hasProficiencyRuleReward(life9, 'life', 'life-gather-extra')).toBe(false);
    expect(hasProficiencyRuleReward(life10, 'life', 'life-gather-extra')).toBe(true);
    expect(getGatherDurationMultiplier(life10)).toBeCloseTo(0.7708, 5);
    expect(getWadingSpeedMultiplier(explore7)).toBe(0.9); // does not alter water thresholds; pure multiplier only
  });

  it('checks attribute balance redlines at theoretical maximum', () => {
    const maxed = {
      exploration: { xp: PROFICIENCY_MAX_XP, level: 10 },
      combat: { xp: PROFICIENCY_MAX_XP, level: 10 },
      life: { xp: PROFICIENCY_MAX_XP, level: 10 },
      claimedEvents: [],
      daily: { day: 1, exploration: 0, combat: 0, life: 0 },
    };
    const upgrades = { 'type:gale-blade': 3, 'type:ferry-charm': 3 };
    const equipment: Record<EquipmentSlot, string | null> = { weapon: 'gale-blade', charm: 'ferry-charm' };
    const attrs = deriveAttributes(PLAYER_BASE_ATTRIBUTES, [
      ...getProficiencyModifiers(maxed),
      ...getEquipmentModifiers(equipment, upgrades),
    ]);
    expect(attrs.attack).toBe(38);
    expect(attrs.attack).toBeLessThan(48); // never one-shots a 48 HP mire marauder with non-crit
    expect(attrs.maxHp).toBe(PLAYER_BASE_ATTRIBUTES.maxHp + 28 + 18 + 4);
    expect(attrs.maxStamina).toBe(PLAYER_BASE_ATTRIBUTES.maxStamina + 24 + 20);
    // Unenhanced Lv.1 player vs 150 HP / 8 defense captain needs at least 8 effective hits.
    const unenhancedAttack = PLAYER_BASE_ATTRIBUTES.attack + 7;
    const hits = Math.ceil(150 / (unenhancedAttack - 8));
    expect(hits).toBe(9);
    expect(hits).toBeGreaterThanOrEqual(8);
  });
});

describe('Phase 04-B wetland enemies, chests and save v6 increments', () => {
  it('publishes exact enemy numbers, positions, groups and captain respawn', () => {
    const mire = getEnemyDefinition('mire-marauder');
    expect(mire).toMatchObject({
      name: '湿地游荡者',
      maxHp: 54,
      attack: 12,
      defense: 5,
      speed: 2.55,
      radius: 0.55,
      aggroRange: 6.4,
      leashRange: 14,
      attackRange: 2.05,
      attackArc: 1.7,
      windupTime: 0.72,
      recoverTime: 0.95,
      attackCooldown: 1.5,
      damage: 12,
      patrolRadius: 2.6,
      attackStyle: 'melee',
    });
    const captain = getEnemyDefinition('sentinel-captain');
    expect(captain).toMatchObject({
      name: '哨兵队长',
      maxHp: 150,
      attack: 15,
      defense: 8,
      speed: 1.95,
      radius: 0.68,
      aggroRange: 10.5,
      leashRange: 18,
      attackRange: 10.0,
      attackArc: 1.2,
      windupTime: 1.05,
      recoverTime: 1.05,
      attackCooldown: 2.0,
      damage: 15,
      patrolRadius: 0.6,
      attackStyle: 'ranged',
      respawnSeconds: 120,
    });
    expect(CAPTAIN_RESPAWN_SECONDS).toBe(120);
    expect(WETLAND_CAMP_CENTER).toEqual({ x: -10.5, z: 102.5 });
    const ids = ENEMY_SPAWN_PLAN.map((entry) => `${entry.id}:${entry.kind}:${entry.group}:${entry.x},${entry.z}`);
    expect(ids).toEqual([
      'marauder-1:marauder:old-camp:-14.4,16.4',
      'marauder-2:marauder:old-camp:-18.3,12.3',
      'sentinel-1:sentinel:old-camp:-13.5,12',
      'mire-1:mire-marauder:wetland-wild:17,90',
      'mire-2:mire-marauder:wetland-camp:-12.5,100.8',
      'mire-3:mire-marauder:wetland-camp:-8.2,104.6',
      'sentinel-2:sentinel:wetland-camp:-6,101.2',
      'captain-1:sentinel-captain:captain:34,106',
      'mire-4:mire-marauder:tower-front:30,104',
    ]);
  });

  it('opens both chests deterministically once with prerequisites and atomic full-bag rejection', () => {
    const camp = getWetlandChest('chest:wetland-camp')!;
    const cache = getWetlandChest('captain-cache')!;
    expect(WETLAND_CHESTS).toHaveLength(2);
    expect(camp.key).toBe('wetland-camp');
    expect(cache.key).toBe('captain-cache');

    let wetland = createInitialWetland();
    let inv = createInventory();
    expect(canOpenWetlandChest(camp, wetland)).toEqual({ allowed: false, reason: 'camp-not-cleared' });
    expect(openWetlandChest(inv, wetland, camp.id)).toMatchObject({ ok: false, reason: 'camp-not-cleared' });

    wetland = { ...wetland, campCleared: true };
    const openedCamp = openWetlandChest(inv, wetland, camp.id);
    expect(openedCamp.ok).toBe(true);
    expect(openedCamp.wetland.openedChests).toEqual(['wetland-camp']);
    expect(openedCamp.granted).toEqual(camp.rewards);
    expect(openedCamp.inventory).toEqual(
      addItem(
        addItem(
          addItem(addItem(createInventory(), 'star-ore', 2).inventory, 'frostwood', 2).inventory,
          'sunken-sand',
          1,
        ).inventory,
        'healing-potion',
        1,
      ).inventory,
    );
    inv = openedCamp.inventory;
    wetland = openedCamp.wetland;
    // Lifetime once: second open rejected, inventory unchanged.
    const again = openWetlandChest(inv, wetland, camp.id);
    expect(again.ok).toBe(false);
    expect(again.reason).toBe('already-opened');
    expect(again.inventory).toBe(inv);

    // Captain cache locked before captain defeated.
    expect(openWetlandChest(inv, wetland, cache.id)).toMatchObject({ ok: false, reason: 'captain-not-defeated' });
    wetland = { ...wetland, captainDefeated: true };

    // Full bag: atomic rejection grants nothing and does NOT record opened.
    let full = createInventory();
    for (let i = 0; i < INVENTORY_CAPACITY; i += 1) {
      full = addItem(full, 'starlight-grass', 20).inventory;
    }
    expect(full.slots.every((slot) => slot !== null)).toBe(true);
    const fullTry = openWetlandChest(full, wetland, cache.id);
    expect(fullTry.ok).toBe(false);
    expect(fullTry.reason).toBe('inventory-full');
    expect(fullTry.wetland.openedChests).toEqual(['wetland-camp']);
    expect(fullTry.inventory).toBe(full);

    // Enough room: gets ferry-charm + sand×2 + lamp-oil×1.
    const openedCache = openWetlandChest(createInventory(), wetland, cache.id);
    expect(openedCache.ok).toBe(true);
    expect(openedCache.granted).toEqual(cache.rewards);
    expect(openedCache.wetland.openedChests).toEqual(['wetland-camp', 'captain-cache']);
    expect(hasUniqueItem(openedCache.inventory, 'ferry-charm')).toBe(true);
    expect(openedCache.skippedUnique).toEqual([]);
  });

  it('lantern cache skips ferry-charm if already owned (e.g. crafted first) but still grants the rest and opens', () => {
    const wetland = { ...createInitialWetland(), captainDefeated: true };
    const owned = addItem(createInventory(), 'ferry-charm', 1).inventory;
    const result = openWetlandChest(owned, wetland, 'chest:captain-cache');
    expect(result.ok).toBe(true);
    expect(result.skippedUnique).toEqual(['ferry-charm']);
    expect(result.granted).toEqual([
      { itemId: 'sunken-sand', count: 2 },
      { itemId: 'lamp-oil', count: 1 },
    ]);
    expect(result.inventory.slots.filter((slot) => slot?.itemId === 'ferry-charm')).toHaveLength(1);
    expect(result.wetland.openedChests).toEqual(['captain-cache']);
    // Second attempt remains locked as opened.
    expect(openWetlandChest(result.inventory, result.wetland, 'chest:captain-cache').reason).toBe('already-opened');
  });

  it('applies daily material drops with day reset, per-kind limits and full-bag retry safety', () => {
    let wetland = createInitialWetland();
    let inv = createInventory();
    // Mire kills 1 & 2 each grant sand; kill 3 grants none.
    const m1 = applyWetlandDailyDrop(wetland, inv, 1, 'mire-marauder');
    expect(m1.grantedSunkenSand).toBe(1);
    wetland = m1.wetland;
    inv = m1.inventory;
    const m2 = applyWetlandDailyDrop(wetland, inv, 1, 'mire-marauder');
    expect(m2.grantedSunkenSand).toBe(1);
    wetland = m2.wetland;
    inv = m2.inventory;
    expect(wetland.dailyDrops).toEqual({ day: 1, mireKills: 2, captainDay: 0 });
    const m3 = applyWetlandDailyDrop(wetland, inv, 1, 'mire-marauder');
    expect(m3.grantedSunkenSand).toBe(0);
    expect(m3.wetland.dailyDrops.mireKills).toBe(2);
    expect(m3.inventory).toBe(inv);

    // Captain first win of the day grants one sand, repeats do not.
    const c1 = applyWetlandDailyDrop(wetland, inv, 1, 'sentinel-captain');
    expect(c1.grantedSunkenSand).toBe(1);
    expect(c1.wetland.dailyDrops.captainDay).toBe(1);
    wetland = c1.wetland;
    inv = c1.inventory;
    const c2 = applyWetlandDailyDrop(wetland, inv, 1, 'sentinel-captain');
    expect(c2.grantedSunkenSand).toBe(0);
    expect(c2.wetland.dailyDrops.captainDay).toBe(1);

    // Next day resets both counters.
    const day2 = applyWetlandDailyDrop(wetland, inv, 2, 'mire-marauder');
    expect(day2.grantedSunkenSand).toBe(1);
    expect(day2.wetland.dailyDrops).toEqual({ day: 2, mireKills: 1, captainDay: 0 });
    const day2cap = applyWetlandDailyDrop(day2.wetland, day2.inventory, 2, 'sentinel-captain');
    expect(day2cap.grantedSunkenSand).toBe(1);
    expect(day2cap.wetland.dailyDrops).toEqual({ day: 2, mireKills: 1, captainDay: 2 });

    // Full bag: claim not advanced so retry after freeing space still pays, no double.
    let full = createInventory();
    for (let i = 0; i < INVENTORY_CAPACITY; i += 1) full = addItem(full, 'starlight-grass', 20).inventory;
    const fullDrop = applyWetlandDailyDrop(createInitialWetland(), full, 1, 'mire-marauder');
    expect(fullDrop).toMatchObject({ grantedSunkenSand: 0, inventoryFull: true });
    expect(fullDrop.wetland.dailyDrops).toEqual({ day: 1, mireKills: 0, captainDay: 0 });
    const freed = removeItem(full, 'starlight-grass', 20).inventory;
    const retry = applyWetlandDailyDrop(fullDrop.wetland, freed, 1, 'mire-marauder');
    expect(retry.grantedSunkenSand).toBe(1);
    expect(retry.wetland.dailyDrops).toEqual({ day: 1, mireKills: 1, captainDay: 0 });
  });

  it('persists equipmentUpgrades in schema-v6 saves, fills missing 04-A fields, and sanitizes tampering', () => {
    expect(SAVE_VERSION).toBe(6);
    const base = createSaveGame({
      player: { x: 1, y: 2, z: 3, yaw: 0 },
      camera: { yaw: 0, pitch: 0 },
      progress: { activatedBeacons: [], gateCompleted: true },
      stats: { playTime: 1, distanceTraveled: 1 },
      settings: { soundEnabled: true },
      combat: { playerHp: 100, maxHp: 120, defeatedEnemies: [], enemiesDefeated: 0 },
      world: { flags: {} },
      savedAt: '2026-12-29T00:00:00.000Z',
    });
    // 04-A v6 shape: no equipmentUpgrades key at all.
    const legacyRaw = JSON.parse(JSON.stringify(base));
    delete legacyRaw.equipmentUpgrades;
    legacyRaw.progress = { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true }; // old gate/beacon completion survives
    const legacy = parseSaveGame(legacyRaw, Date.parse('2026-12-29T00:01:00.000Z'));
    expect(legacy).not.toBeNull();
    expect(legacy!.equipmentUpgrades).toEqual({});
    expect(legacy!.progress.gateCompleted).toBe(true);

    const withUpgrades = createSaveGame({
      player: { x: 1, y: 2, z: 3, yaw: 0 },
      camera: { yaw: 0, pitch: 0 },
      progress: { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true },
      stats: { playTime: 1, distanceTraveled: 1 },
      settings: { soundEnabled: true },
      combat: { playerHp: 100, maxHp: 120, defeatedEnemies: [], enemiesDefeated: 0 },
      world: { flags: {} },
      wetland: {
        visited: true,
        loreRead: [],
        campCleared: true,
        captainDefeated: true,
        openedChests: ['wetland-camp', 'captain-cache'],
        dailyDrops: { day: base.worldTime.day, mireKills: 2, captainDay: base.worldTime.day },
        eventDay: 0,
        eventClaims: 0,
      },
      equipmentUpgrades: { 'type:ferry-charm': 3, 'type:gale-blade': 2 },
      savedAt: '2026-12-29T00:00:00.000Z',
    });
    const roundTrip = parseSaveGame(JSON.parse(JSON.stringify(withUpgrades)), Date.parse('2026-12-29T00:01:00.000Z'));
    expect(roundTrip).toEqual(withUpgrades);

    // Tampered v6 increment fields are cleaned.
    const tampered = JSON.parse(JSON.stringify(withUpgrades));
    tampered.equipmentUpgrades = { 'type:ferry-charm': 99, 'type:gale-blade': -4, 'type:junk': 3, junk: 2 };
    tampered.wetland.openedChests = ['wetland-camp', 'cheat-crate', 'captain-cache', 'wetland-camp'];
    tampered.wetland.dailyDrops = { day: 999999, mireKills: -8, captainDay: 999999 };
    const cleaned = parseSaveGame(tampered, Date.parse('2026-12-29T00:01:00.000Z'));
    expect(cleaned!.equipmentUpgrades).toEqual({ 'type:ferry-charm': 3 });
    expect(cleaned!.wetland.openedChests).toEqual(['wetland-camp', 'captain-cache']);
    expect(cleaned!.wetland.dailyDrops.mireKills).toBe(0);
    expect(cleaned!.wetland.dailyDrops.captainDay).toBe(cleaned!.wetland.dailyDrops.day);
  });
});