import { describe, expect, it } from 'vitest';
import {
  claimMirrorReward,
  completeObservatory,
  createInitialFrostveil,
  cycleMirror,
  FROSTVEIL_REWARD_ITEM,
  frostveilInteractions,
  frostveilSideContentSummary,
  grantItemsAtomic,
  mirrorOrientations,
  progressSaltArchive,
  progressWindVow,
  readFrostveilClue,
  sanitizeFrostveil,
  SALT_ARCHIVE_REWARDS,
  WIND_VOW_REWARDS,
  MIRROR_PUZZLE_REWARDS,
} from '../src/game/frostveilData';
import {
  addItem,
  checkCraft,
  countItem,
  craftItem,
  createInventory,
  INVENTORY_CAPACITY,
} from '../src/game/inventory';
import {
  describeEquipmentStats,
  getItemDefinition,
  getRecipeDefinition,
  ITEM_DEFINITIONS,
  RECIPE_DEFINITIONS,
} from '../src/game/items';
import { frostveilWeatherAt, FROSTVEIL_WEATHER_SLOT_MINUTES } from '../src/game/frostveilWeather';

function inventoryWith(items: Array<[string, number]>, capacity = INVENTORY_CAPACITY) {
  let inventory = createInventory(capacity);
  for (const [itemId, count] of items) {
    const added = addItem(inventory, itemId, count);
    expect(added.ok).toBe(true);
    inventory = added.inventory;
  }
  return inventory;
}

function fillSlots(count: number) {
  const items: Array<[string, number]> = [];
  for (let i = 0; i < count; i += 1) items.push(['ward-charm', 1]);
  return inventoryWith(items);
}

describe('Phase 09-C Frostveil side content', () => {
  it('keeps save v6 slice additive and sanitizes new primitive fields', () => {
    const legacy = sanitizeFrostveil({ visited: true, gateClue: true, rewardClaimed: true });
    expect(legacy).toMatchObject({
      visited: true,
      gateClue: true,
      rewardClaimed: true,
      observatoryLit: true,
      saltArchiveStage: 0,
      windVowStage: 0,
      mirrorA: 0,
      mirrorB: 0,
      mirrorC: 0,
      mirrorSolved: false,
      mirrorRewardClaimed: false,
    });
    const dirty = sanitizeFrostveil({
      saltArchiveStage: 99,
      windVowStage: -4,
      mirrorA: 7,
      mirrorB: '2',
      mirrorC: 1.9,
      mirrorSolved: false,
    });
    expect(dirty.saltArchiveStage).toBe(4);
    expect(dirty.windVowStage).toBe(0);
    expect(dirty.mirrorA).toBe(3);
    expect(dirty.mirrorB).toBe(0);
    expect(dirty.mirrorC).toBe(1);
    expect(dirty.mirrorSolved).toBe(false);
    const solvedByOrientation = sanitizeFrostveil({ mirrorA: 0, mirrorB: 1, mirrorC: 0 });
    expect(solvedByOrientation.mirrorSolved).toBe(true);
  });

  it('registers all Phase 09 Frostveil interaction points once with in-bounds coordinates', () => {
    const interactions = frostveilInteractions(createInitialFrostveil());
    const keys = interactions.map((item) => item.key);
    expect(interactions).toHaveLength(15);
    expect(new Set(keys).size).toBe(15);
    for (const key of [
      'archive-case', 'archive-mirror', 'archive-ledger',
      'wind-strip', 'ridge-overlook', 'wind-stele',
      'mirror-0', 'mirror-1', 'mirror-2', 'puzzle-clue', 'puzzle-claim',
    ]) {
      expect(keys).toContain(key);
    }
    for (const item of interactions) {
      expect(item.radius).toBeGreaterThan(0);
      expect(item.x).toBeGreaterThanOrEqual(-56);
      expect(item.x).toBeLessThanOrEqual(56);
      expect(item.z).toBeGreaterThanOrEqual(-192);
      expect(item.z).toBeLessThanOrEqual(-56);
    }
  });

  it('runs side quest A with ordered steps, completion reward and idempotency', () => {
    let state = createInitialFrostveil();
    const inventory = inventoryWith([['starlight-grass', 2]]);

    // Wrong-step interactions before starting neither advance nor grant.
    const earlyMirror = progressSaltArchive(inventory, state, 'mirror');
    expect(earlyMirror.outcome).toBe('wrong-step');
    expect(earlyMirror.state.saltArchiveStage).toBe(0);

    const started = progressSaltArchive(inventory, state, 'case');
    expect(started.outcome).toBe('started');
    state = started.state;
    expect(state.saltArchiveStage).toBe(1);
    expect(progressSaltArchive(inventory, state, 'ledger').outcome).toBe('info');

    const mirrorStep = progressSaltArchive(inventory, state, 'mirror');
    expect(mirrorStep.outcome).toBe('progress');
    state = mirrorStep.state;
    expect(state.saltArchiveStage).toBe(2);
    expect(progressSaltArchive(inventory, state, 'mirror').outcome).toBe('info');

    const ledgerStep = progressSaltArchive(inventory, state, 'ledger');
    expect(ledgerStep.outcome).toBe('progress');
    state = ledgerStep.state;
    expect(state.saltArchiveStage).toBe(3);
    expect(progressSaltArchive(inventory, state, 'ledger').outcome).toBe('info');

    const beforeSalt = countItem(inventory, 'frost-salt');
    const beforePotion = countItem(inventory, 'healing-potion');
    const done = progressSaltArchive(inventory, state, 'case');
    expect(done.outcome).toBe('completed');
    expect(done.state.saltArchiveStage).toBe(4);
    expect(done.granted).toEqual(SALT_ARCHIVE_REWARDS.map((grant) => ({ ...grant })));
    expect(countItem(done.inventory, 'frost-salt')).toBe(beforeSalt + 3);
    expect(countItem(done.inventory, 'healing-potion')).toBe(beforePotion + 1);

    const again = progressSaltArchive(done.inventory, done.state, 'case');
    expect(again.outcome).toBe('already-done');
    expect(again.granted).toEqual([]);
    expect(again.state).toEqual(done.state);
    expect(countItem(again.inventory, 'frost-salt')).toBe(beforeSalt + 3);
  });

  it('keeps side quest A open at stage 3 when the backpack cannot hold all rewards', () => {
    const state = { ...createInitialFrostveil(), saltArchiveStage: 3 };
    const inventory = fillSlots(INVENTORY_CAPACITY - 1);
    const blocked = progressSaltArchive(inventory, state, 'case');
    expect(blocked.ok).toBe(false);
    expect(blocked.outcome).toBe('inventory-full');
    expect(blocked.state.saltArchiveStage).toBe(3);
    expect(countItem(blocked.inventory, 'frost-salt')).toBe(0);
    expect(countItem(blocked.inventory, 'healing-potion')).toBe(0);
    expect(blocked.inventory).toBe(inventory);

    // With room for both stacks, hand-in succeeds.
    const roomy = fillSlots(INVENTORY_CAPACITY - 2);
    const ok = progressSaltArchive(roomy, state, 'case');
    expect(ok.outcome).toBe('completed');
    expect(ok.state.saltArchiveStage).toBe(4);
    expect(countItem(ok.inventory, 'frost-salt')).toBe(3);
  });

  it('runs side quest B with ordered steps, atomic reward and idempotency', () => {
    let state = createInitialFrostveil();
    let inventory = createInventory();
    expect(progressWindVow(inventory, state, 'overlook').outcome).toBe('wrong-step');
    expect(progressWindVow(inventory, state, 'stele').outcome).toBe('wrong-step');

    const started = progressWindVow(inventory, state, 'strip');
    expect(started.outcome).toBe('started');
    state = started.state;
    expect(state.windVowStage).toBe(1);
    expect(progressWindVow(inventory, state, 'stele').outcome).toBe('info');

    const listened = progressWindVow(inventory, state, 'overlook');
    expect(listened.outcome).toBe('progress');
    state = listened.state;
    expect(state.windVowStage).toBe(2);

    const done = progressWindVow(inventory, state, 'stele');
    expect(done.outcome).toBe('completed');
    state = done.state;
    inventory = done.inventory;
    expect(state.windVowStage).toBe(3);
    expect(done.granted).toEqual(WIND_VOW_REWARDS.map((grant) => ({ ...grant })));
    expect(countItem(inventory, 'lamp-oil')).toBe(2);
    expect(countItem(inventory, 'frost-salt')).toBe(2);
    expect(countItem(inventory, FROSTVEIL_REWARD_ITEM)).toBe(0);

    for (const target of ['strip', 'overlook', 'stele'] as const) {
      const again = progressWindVow(inventory, state, target);
      expect(again.outcome).toBe('already-done');
      expect(again.granted).toEqual([]);
    }
    expect(countItem(inventory, 'lamp-oil')).toBe(2);
  });

  it('keeps side quest B open at stage 2 when the backpack is full', () => {
    const state = { ...createInitialFrostveil(), windVowStage: 2 };
    const inventory = fillSlots(INVENTORY_CAPACITY - 1);
    const blocked = progressWindVow(inventory, state, 'stele');
    expect(blocked.outcome).toBe('inventory-full');
    expect(blocked.state.windVowStage).toBe(2);
    expect(blocked.inventory).toBe(inventory);
  });

  it('solves the three-mirror puzzle deterministically with unlimited retries', () => {
    let state = createInitialFrostveil();
    expect(state.mirrorSolved).toBe(false);
    // Try a full wrong cycle on the left mirror: 4 clicks return to start.
    for (let i = 0; i < 4; i += 1) {
      const r = cycleMirror(state, 0);
      expect(r.outcome).toBe('rotated');
      state = r.state;
    }
    expect(mirrorOrientations(state)).toEqual([0, 0, 0]);
    expect(state.mirrorSolved).toBe(false);

    // Middle mirror to east = one click, right stays north, left north.
    state = cycleMirror(state, 1).state;
    expect(state.mirrorB).toBe(1);
    expect(state.mirrorSolved).toBe(true);
    expect(mirrorOrientations(state)).toEqual([0, 1, 0]);

    const afterSolve = cycleMirror(state, 0);
    expect(afterSolve.outcome).toBe('already-done');
    expect(afterSolve.state).toEqual(state);
  });

  it('grants the mirror reward only when solved, atomically, and once', () => {
    let state = createInitialFrostveil();
    let inventory = createInventory();
    const early = claimMirrorReward(inventory, state);
    expect(early.ok).toBe(false);
    expect(early.outcome).toBe('not-solved');

    state = cycleMirror(state, 1).state;
    const full = fillSlots(INVENTORY_CAPACITY - 1);
    const blocked = claimMirrorReward(full, state);
    expect(blocked.outcome).toBe('inventory-full');
    expect(blocked.state.mirrorRewardClaimed).toBe(false);
    expect(countItem(blocked.inventory, 'frost-salt')).toBe(0);

    const claimed = claimMirrorReward(inventory, state);
    expect(claimed.ok).toBe(true);
    expect(claimed.outcome).toBe('claimed');
    expect(claimed.state.mirrorRewardClaimed).toBe(true);
    expect(claimed.granted).toEqual(MIRROR_PUZZLE_REWARDS.map((grant) => ({ ...grant })));
    inventory = claimed.inventory;
    state = claimed.state;
    expect(countItem(inventory, 'frost-salt')).toBe(2);
    expect(countItem(inventory, 'frost-salt-tonic')).toBe(1);

    const again = claimMirrorReward(inventory, state);
    expect(again.ok).toBe(false);
    expect(again.outcome).toBe('already-done');
    expect(countItem(again.inventory, 'frost-salt')).toBe(2);
    expect(countItem(again.inventory, 'frost-salt-tonic')).toBe(1);
  });

  it('does not affect the Phase 08 observatory loop or reward', () => {
    let state = createInitialFrostveil();
    let inventory = createInventory();
    state = readFrostveilClue(state, 'gate');
    state = readFrostveilClue(state, 'basin');
    state = readFrostveilClue(state, 'ridge');
    const result = completeObservatory(inventory, state);
    expect(result.ok).toBe(true);
    expect(result.grantedItemId).toBe('stargazer-lens');
    expect(result.state.observatoryLit).toBe(true);
    // Side-quest progression is independent from the observatory reward.
    expect(result.state.saltArchiveStage).toBe(0);
    expect(result.state.windVowStage).toBe(0);
    expect(result.state.mirrorSolved).toBe(false);
    inventory = result.inventory;
    expect(grantItemsAtomic(inventory, [{ itemId: 'no-such-item', count: 1 }]).ok).toBe(false);
  });

  it('summarizes side-content progress for the HUD', () => {
    const initial = frostveilSideContentSummary(createInitialFrostveil());
    expect(initial).toContain('盐镜旧影 · 未接');
    expect(initial).toContain('听风遗愿 · 未接');
    expect(initial).toContain('星光三镜 · 未解');
    const complete = frostveilSideContentSummary({
      ...createInitialFrostveil(),
      saltArchiveStage: 4,
      windVowStage: 3,
      mirrorSolved: true,
      mirrorRewardClaimed: true,
    });
    expect(complete).toBe('盐镜旧影 ✓ · 听风遗愿 ✓ · 星光三镜 ✓');
  });
});

describe('Phase 09-C Frost-salt recipes and items', () => {
  it('defines both recipes with valid ingredients/outputs and expected costs', () => {
    const tonic = getRecipeDefinition('recipe-frost-salt-tonic');
    const charm = getRecipeDefinition('recipe-frost-salt-charm');
    expect(tonic).toBeDefined();
    expect(charm).toBeDefined();
    expect(tonic?.ingredients).toEqual([
      { itemId: 'frost-salt', count: 1 },
      { itemId: 'starlight-grass', count: 2 },
    ]);
    expect(tonic?.output).toEqual({ itemId: 'frost-salt-tonic', count: 1 });
    expect(charm?.ingredients).toEqual([
      { itemId: 'frost-salt', count: 2 },
      { itemId: 'star-ore', count: 1 },
      { itemId: 'lamp-oil', count: 1 },
    ]);
    expect(charm?.output).toEqual({ itemId: 'frost-salt-charm', count: 1 });
    for (const recipe of RECIPE_DEFINITIONS) {
      expect(getItemDefinition(recipe.output.itemId)).toBeDefined();
      for (const ingredient of recipe.ingredients) expect(getItemDefinition(ingredient.itemId)).toBeDefined();
    }
  });

  it('crafts frost-salt-tonic and frost-salt-charm atomically through the existing crafting system', () => {
    const tonic = getRecipeDefinition('recipe-frost-salt-tonic')!;
    const charm = getRecipeDefinition('recipe-frost-salt-charm')!;
    let inventory = inventoryWith([
      ['frost-salt', 3],
      ['starlight-grass', 2],
      ['star-ore', 1],
      ['lamp-oil', 1],
    ]);
    expect(checkCraft(inventory, tonic).ok).toBe(true);
    const tonicCraft = craftItem(inventory, tonic);
    expect(tonicCraft.ok).toBe(true);
    inventory = tonicCraft.inventory;
    expect(countItem(inventory, 'frost-salt')).toBe(2);
    expect(countItem(inventory, 'starlight-grass')).toBe(0);
    expect(countItem(inventory, 'frost-salt-tonic')).toBe(1);

    expect(checkCraft(inventory, charm).ok).toBe(true);
    const charmCraft = craftItem(inventory, charm);
    expect(charmCraft.ok).toBe(true);
    inventory = charmCraft.inventory;
    expect(countItem(inventory, 'frost-salt')).toBe(0);
    expect(countItem(inventory, 'star-ore')).toBe(0);
    expect(countItem(inventory, 'lamp-oil')).toBe(0);
    expect(countItem(inventory, 'frost-salt-charm')).toBe(1);

    // Repeating without materials never consumes or grants anything.
    const blocked = craftItem(inventory, charm);
    expect(blocked.ok).toBe(false);
    expect(blocked.inventory).toBe(inventory);
    expect(countItem(blocked.inventory, 'frost-salt-charm')).toBe(1);
  });

  it('rejects crafting when the backpack is full and leaves materials untouched', () => {
    const charm = getRecipeDefinition('recipe-frost-salt-charm')!;
    let inventory = fillSlots(INVENTORY_CAPACITY);
    // No room for ingredients either; checkCraft must reject.
    expect(checkCraft(inventory, charm).ok).toBe(false);
    // Inventory with ingredients but every remaining slot occupied by stack-limit-1 items,
    // and no stack for the output: ingredients fill all 12 slots -> craft must fail cleanly.
    const packed = inventoryWith([
      ['frost-salt', 2],
      ['star-ore', 1],
      ['lamp-oil', 1],
      ...Array.from({ length: INVENTORY_CAPACITY - 3 }, () => ['ward-charm', 1] as [string, number]),
    ]);
    expect(checkCraft(packed, charm).ok).toBe(false);
    const result = craftItem(packed, charm);
    expect(result.ok).toBe(false);
    expect(result.inventory).toBe(packed);
    expect(countItem(result.inventory, 'frost-salt')).toBe(2);
    inventory = result.inventory;
    expect(countItem(inventory, 'star-ore')).toBe(1);
  });

  it('documents frost-salt-tonic use effect and frost-salt-charm stats without overshadowing unique lens', () => {
    const tonic = getItemDefinition('frost-salt-tonic');
    expect(tonic?.category).toBe('consumable');
    expect(tonic?.usable).toBe(true);
    expect(tonic?.useEffect).toMatchObject({ kind: 'tonic', amount: 14, stamina: 32 });
    expect(tonic?.stackLimit).toBe(5);

    const charm = getItemDefinition('frost-salt-charm');
    expect(charm?.category).toBe('equipment');
    expect(charm?.equipSlot).toBe('charm');
    expect(charm?.unique).toBeUndefined();
    expect(charm?.craftable).toBe(true);
    const stats = describeEquipmentStats('frost-salt-charm', 0);
    expect(stats).toContain('防御 +3');
    expect(stats).toContain('体力上限 +12');
    // Unique observatory lens remains the strongest single stamina charm.
    const lens = getItemDefinition('stargazer-lens');
    expect(lens?.unique).toBe(true);
    expect(describeEquipmentStats('stargazer-lens', 0)).toBe('装备：防御 +3 · 体力上限 +14');
    expect(ITEM_DEFINITIONS.filter((item) => item.id === 'frost-salt-charm')).toHaveLength(1);
  });
});

describe('Phase 09-C Frostveil environment events', () => {
  it('is deterministic per day and 8-hour slot', () => {
    const calm = frostveilWeatherAt(1, 60);
    expect(calm.kind).toBe('calm');
    expect(calm.fogMultiplier).toBe(1);
    expect(calm.windStrength).toBe(0);
    expect(calm.dustStrength).toBe(0);

    const wind = frostveilWeatherAt(1, 600);
    expect(wind.kind).toBe('cold-wind');
    expect(wind.label).toBe('风寒');
    expect(wind.fogMultiplier).toBeGreaterThan(1);
    expect(wind.windStrength).toBe(1);
    expect(wind.dustStrength).toBe(0);
    expect(wind.slotId).toBe('d1-s1');

    const dust = frostveilWeatherAt(3, 600);
    expect(dust.kind).toBe('salt-dust');
    expect(dust.label).toBe('盐尘');
    expect(dust.fogMultiplier).toBeGreaterThan(wind.fogMultiplier);
    expect(dust.dustStrength).toBe(1);

    // Same query repeats identically; adjacent 8h slot rotates.
    expect(frostveilWeatherAt(3, 600)).toEqual(dust);
    expect(frostveilWeatherAt(3, 1000).kind).toBe('calm');
    expect(FROSTVEIL_WEATHER_SLOT_MINUTES).toBe(480);
  });

  it('covers every kind within any four consecutive day+slot selectors and never returns invalid values', () => {
    const kinds = new Set<string>();
    for (let day = 1; day <= 4; day += 1) {
      const w = frostveilWeatherAt(day, 600);
      kinds.add(w.kind);
      expect(w.minutesRemaining).toBeGreaterThan(0);
      expect(w.fogMultiplier).toBeGreaterThanOrEqual(1);
      expect(w.windStrength).toBeGreaterThanOrEqual(0);
      expect(w.windStrength).toBeLessThanOrEqual(1);
      expect(w.dustStrength).toBeGreaterThanOrEqual(0);
      expect(w.dustStrength).toBeLessThanOrEqual(1);
    }
    expect(kinds).toEqual(new Set(['calm', 'cold-wind', 'salt-dust']));
    const clamped = frostveilWeatherAt(Number.NaN, Number.NaN);
    expect(clamped.kind).toBe('calm');
    expect(clamped.slotId).toBe('d1-s0');
  });
});