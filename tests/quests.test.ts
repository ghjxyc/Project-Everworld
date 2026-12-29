import { describe, expect, it } from 'vitest';
import { addItem, countItem, createInventory, type InventoryState } from '../src/game/inventory';
import {
  PATROL_SITE_IDS,
  PATROL_SITES,
  QUEST_IDS,
  acceptQuest,
  advanceQuestState,
  cloneQuests,
  computeEmberStep,
  countPatrolVisited,
  createInitialQuests,
  getQuestLogEntries,
  getQuestTracker,
  isQuestPrerequisiteMet,
  sanitizeQuests,
  syncQuestsWithInventory,
  turnInQuest,
  type QuestWorldContext,
} from '../src/game/quests';

function give(inv: InventoryState, itemId: string, count: number): InventoryState {
  const result = addItem(inv, itemId, count);
  if (!result.ok) throw new Error(`test setup failed to grant ${itemId}`);
  return result.inventory;
}

function completeEmber(): { quests: ReturnType<typeof createInitialQuests>; inventory: InventoryState } {
  let inv = give(createInventory(), 'starlight-grass', 2);
  inv = give(inv, 'frostwood', 1);
  let quests = acceptQuest(createInitialQuests(), 'ember', inv).quests;
  inv = give(inv, 'lamp-oil', 1);
  quests = syncQuestsWithInventory(quests, inv);
  const done = turnInQuest(quests, inv, 'ember');
  expect(done.ok).toBe(true);
  return { quests: done.quests, inventory: done.inventory };
}

function completeHighland() {
  const base = completeEmber();
  const quests = acceptQuest(base.quests, 'highland', base.inventory).quests;
  const advanced = advanceQuestState(quests, {
    inventory: base.inventory,
    phase: 'day',
    lanternActive: false,
    x: 0,
    z: 35,
    campCleared: true,
  });
  const done = turnInQuest(advanced.quests, base.inventory, 'highland');
  expect(done.ok).toBe(true);
  return { quests: done.quests, inventory: done.inventory };
}

function nightCtx(overrides: Partial<QuestWorldContext> = {}): QuestWorldContext {
  return {
    inventory: createInventory(),
    phase: 'night',
    lanternActive: true,
    x: 25,
    z: 45,
    campCleared: true,
    ...overrides,
  };
}

describe('quest state machine (Phase 03-C)', () => {
  it('starts with three locked/unstarted quests, only ember available', () => {
    const quests = createInitialQuests();
    expect(QUEST_IDS).toEqual(['ember', 'highland', 'night']);
    for (const id of QUEST_IDS) expect(quests[id]).toEqual({ status: 'not-started', step: '' });
    expect(isQuestPrerequisiteMet(quests, 'ember')).toBe(true);
    expect(isQuestPrerequisiteMet(quests, 'highland')).toBe(false);
    expect(isQuestPrerequisiteMet(quests, 'night')).toBe(false);
    expect(countPatrolVisited(quests)).toBe(0);
  });

  it('accepting ember derives its first step from the current bag', () => {
    const empty = acceptQuest(createInitialQuests(), 'ember', createInventory());
    expect(empty.ok).toBe(true);
    expect(empty.quests.ember).toEqual({ status: 'active', step: 'collect' });

    const mats = give(give(createInventory(), 'starlight-grass', 2), 'frostwood', 1);
    expect(acceptQuest(createInitialQuests(), 'ember', mats).quests.ember.step).toBe('craft');

    const oil = give(createInventory(), 'lamp-oil', 1);
    expect(acceptQuest(createInitialQuests(), 'ember', oil).quests.ember.step).toBe('deliver');
  });

  it('enforces the ember → highland → night prerequisite chain and guards duplicate accepts', () => {
    const inv = createInventory();
    expect(acceptQuest(createInitialQuests(), 'highland', inv).reason).toBe('prerequisite-missing');
    expect(acceptQuest(createInitialQuests(), 'night', inv).reason).toBe('prerequisite-missing');

    const ember = completeEmber();
    const highland = acceptQuest(ember.quests, 'highland', ember.inventory);
    expect(highland.ok).toBe(true);
    expect(highland.quests.highland).toEqual({ status: 'active', step: 'clear' });
    expect(acceptQuest(highland.quests, 'highland', ember.inventory).reason).toBe('already-started');
    expect(acceptQuest(highland.quests, 'ember', ember.inventory).reason).toBe('already-started');

    const highlandDone = completeHighland();
    const night = acceptQuest(highlandDone.quests, 'night', highlandDone.inventory);
    expect(night.ok).toBe(true);
    expect(night.quests.night).toEqual({ status: 'active', step: 'prepare' });
    expect(PATROL_SITE_IDS.every((site) => night.quests.patrolSites[site] === false)).toBe(true);
  });

  it('accepting highland when camp is already flagged cleared starts directly at the return step', () => {
    const ember = completeEmber();
    const flagged = cloneQuests(ember.quests);
    flagged.flags.campCleared = true;
    const accepted = acceptQuest(flagged, 'highland', ember.inventory);
    expect(accepted.ok).toBe(true);
    expect(accepted.quests.highland).toEqual({ status: 'active', step: 'return' });
    expect(acceptQuest(accepted.quests, 'highland', ember.inventory).reason).toBe('already-started');
    expect(acceptQuest(accepted.quests, 'night', ember.inventory).reason).toBe('prerequisite-missing');
  });

  it('ember step follows materials and lamp oil, including regressing if oil is consumed before turn-in', () => {
    const active = acceptQuest(createInitialQuests(), 'ember', createInventory()).quests;
    let inv = give(createInventory(), 'starlight-grass', 2);
    let next = syncQuestsWithInventory(active, inv);
    expect(next.ember.step).toBe('collect');
    inv = give(inv, 'frostwood', 1);
    next = syncQuestsWithInventory(next, inv);
    expect(next.ember.step).toBe('craft');
    expect(computeEmberStep(inv)).toBe('craft');
    inv = give(inv, 'lamp-oil', 1);
    next = syncQuestsWithInventory(next, inv);
    expect(next.ember.step).toBe('deliver');
    const afterUsingOil = syncQuestsWithInventory(next, give(createInventory(), 'starlight-grass', 2));
    expect(afterUsingOil.ember.step).toBe('collect');
  });

  it('turns in ember atomically: consumes one lamp oil, grants two potions, marks completed exactly once', () => {
    const inv = give(give(createInventory(), 'lamp-oil', 2), 'star-ore', 1);
    const quests = acceptQuest(createInitialQuests(), 'ember', inv).quests;
    expect(quests.ember.step).toBe('deliver');
    const done = turnInQuest(quests, inv, 'ember');
    expect(done.ok).toBe(true);
    expect(done.quests.ember).toEqual({ status: 'completed', step: 'done' });
    expect(done.quests.flags.rewardEmber).toBe(true);
    expect(countItem(done.inventory, 'lamp-oil')).toBe(1);
    expect(countItem(done.inventory, 'healing-potion')).toBe(2);
    const again = turnInQuest(done.quests, done.inventory, 'ember');
    expect(again.ok).toBe(false);
    expect(again.reason).toBe('not-active');
    expect(again.inventory).toBe(done.inventory);
    expect(countItem(again.inventory, 'healing-potion')).toBe(2);
  });

  it('rejects ember turn-in without the required lamp oil and leaves state untouched', () => {
    const inv = createInventory();
    let quests = acceptQuest(createInitialQuests(), 'ember', inv).quests;
    quests = { ...quests, ember: { status: 'active', step: 'deliver' } };
    for (const wrong of [quests, { ...quests, ember: { status: 'active' as const, step: 'collect' as const } }]) {
      const result = turnInQuest(wrong, inv, 'ember');
      expect(result.ok).toBe(false);
      expect(result.inventory).toBe(inv);
      expect(result.quests).toBe(wrong);
    }
  });

  it('ember turn-in when the bag is full leaves oil and quest unchanged (no reward loss or duplication)', () => {
    let inv = createInventory();
    for (let i = 0; i < 11; i += 1) inv = give(inv, 'star-ore', 20);
    inv = give(inv, 'lamp-oil', 2);
    expect(countItem(inv, 'lamp-oil')).toBe(2);
    const quests = acceptQuest(createInitialQuests(), 'ember', inv).quests;
    expect(quests.ember.step).toBe('deliver');
    const result = turnInQuest(quests, inv, 'ember');
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('inventory-full');
    expect(result.inventory).toBe(inv);
    expect(result.quests).toBe(quests);
    expect(countItem(result.inventory, 'lamp-oil')).toBe(2);
    expect(countItem(result.inventory, 'healing-potion')).toBe(0);
  });

  it('highland advances clear → return once the camp is cleared and never regresses', () => {
    const ember = completeEmber();
    const quests = acceptQuest(ember.quests, 'highland', ember.inventory).quests;
    const base = { inventory: ember.inventory, phase: 'day' as const, lanternActive: false, x: 0, z: 35 };
    const notYet = advanceQuestState(quests, { ...base, campCleared: false });
    expect(notYet.changed).toBe(false);
    expect(notYet.quests.highland.step).toBe('clear');

    const cleared = advanceQuestState(quests, { ...base, campCleared: true });
    expect(cleared.changed).toBe(true);
    expect(cleared.quests.highland.step).toBe('return');
    expect(cleared.events).toContain('highland-return');
    expect(cleared.quests.flags.campCleared).toBe(true);

    const repeat = advanceQuestState(cleared.quests, { ...base, campCleared: true });
    expect(repeat.changed).toBe(false);
    expect(repeat.events).not.toContain('highland-return');
    const regress = advanceQuestState(cleared.quests, { ...base, campCleared: false });
    expect(regress.quests.highland.step).toBe('return');
  });

  it('highland turn-in requires return step, rewards once, and respects a full bag', () => {
    const ember = completeEmber();
    let quests = acceptQuest(ember.quests, 'highland', ember.inventory).quests;
    const tooEarly = turnInQuest(quests, ember.inventory, 'highland');
    expect(tooEarly.ok).toBe(false);
    expect(tooEarly.reason).toBe('wrong-step');

    quests = { ...quests, highland: { status: 'active', step: 'return' } };
    let full = createInventory();
    for (let i = 0; i < 12; i += 1) full = give(full, 'star-ore', 20);
    const blocked = turnInQuest(quests, full, 'highland');
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('inventory-full');
    expect(blocked.quests).toBe(quests);
    expect(blocked.inventory).toBe(full);

    const done = turnInQuest(quests, ember.inventory, 'highland');
    expect(done.ok).toBe(true);
    expect(done.quests.highland).toEqual({ status: 'completed', step: 'done' });
    expect(done.quests.flags.rewardHighland).toBe(true);
    expect(countItem(done.inventory, 'lamp-oil')).toBe(1);
    expect(countItem(done.inventory, 'healing-potion')).toBe(3); // 2 from ember + 1 from highland
    expect(turnInQuest(done.quests, done.inventory, 'highland').ok).toBe(false);
  });

  it('night starts patrol only at night with an active lantern, and does not record sites in daytime', () => {
    const highland = completeHighland();
    let quests = acceptQuest(highland.quests, 'night', highland.inventory).quests;
    const day = advanceQuestState(quests, nightCtx({ phase: 'day', lanternActive: true, inventory: highland.inventory }));
    expect(day.quests.night.step).toBe('prepare');
    const dark = advanceQuestState(quests, nightCtx({ lanternActive: false, inventory: highland.inventory }));
    expect(dark.quests.night.step).toBe('prepare');
    const patrol = advanceQuestState(quests, nightCtx({ inventory: highland.inventory }));
    expect(patrol.changed).toBe(true);
    expect(patrol.quests.night.step).toBe('patrol');
    expect(patrol.events).toContain('night-patrol-start');
    expect(countPatrolVisited(patrol.quests)).toBe(0);
    quests = patrol.quests;

    const square = PATROL_SITES.square;
    const dayAtSquare = advanceQuestState(quests, nightCtx({ phase: 'day', inventory: highland.inventory, x: square.x, z: square.z }));
    expect(dayAtSquare.changed).toBe(false);
    expect(dayAtSquare.quests.patrolSites.square).toBe(false);
    const darkAtSquare = advanceQuestState(quests, nightCtx({ lanternActive: false, inventory: highland.inventory, x: square.x, z: square.z }));
    expect(darkAtSquare.changed).toBe(false);
  });

  it('records each patrol site once, requires all three, and emits a completion event', () => {
    const highland = completeHighland();
    let quests = acceptQuest(highland.quests, 'night', highland.inventory).quests;
    quests = advanceQuestState(quests, nightCtx({ inventory: highland.inventory })).quests;

    const visit = (siteId: (typeof PATROL_SITE_IDS)[number]) => {
      const site = PATROL_SITES[siteId];
      return advanceQuestState(
        quests,
        nightCtx({ inventory: highland.inventory, x: site.x + 0.5, z: site.z - 0.5 }),
      );
    };
    const first = visit('square');
    expect(first.changed).toBe(true);
    expect(first.quests.patrolSites.square).toBe(true);
    expect(first.events).toContain('patrol-square');
    expect(first.quests.night.step).toBe('patrol');
    quests = first.quests;
    const repeat = visit('square');
    expect(repeat.changed).toBe(false);
    expect(repeat.events).toHaveLength(0);

    quests = visit('grove').quests;
    expect(countPatrolVisited(quests)).toBe(2);
    expect(quests.night.step).toBe('patrol');
    const last = visit('pool');
    expect(last.quests.patrolSites.pool).toBe(true);
    expect(countPatrolVisited(last.quests)).toBe(3);
    expect(last.quests.night.step).toBe('return');
    expect(last.events).toContain('night-all-patrolled');
    expect(last.events).toContain('patrol-pool');
  });

  it('night turn-in works only from return step, grants rewards once, and leaves full-bag state untouched', () => {
    const highland = completeHighland();
    let quests = acceptQuest(highland.quests, 'night', highland.inventory).quests;
    quests = advanceQuestState(quests, nightCtx({ inventory: highland.inventory })).quests;
    expect(turnInQuest(quests, highland.inventory, 'night').reason).toBe('wrong-step');

    quests = { ...quests, night: { status: 'active', step: 'return' } };
    let full = createInventory();
    for (let i = 0; i < 12; i += 1) full = give(full, 'star-ore', 20);
    const blocked = turnInQuest(quests, full, 'night');
    expect(blocked.ok).toBe(false);
    expect(blocked.reason).toBe('inventory-full');
    expect(blocked.inventory).toBe(full);

    const done = turnInQuest(quests, highland.inventory, 'night');
    expect(done.ok).toBe(true);
    expect(done.quests.night).toEqual({ status: 'completed', step: 'done' });
    expect(done.quests.flags.rewardNight).toBe(true);
    expect(countItem(done.inventory, 'lamp-oil')).toBe(2); // 1 highland + 1 night
    expect(countItem(done.inventory, 'healing-potion')).toBe(4); // 2 ember + 1 highland + 1 night
    const again = turnInQuest(done.quests, done.inventory, 'night');
    expect(again.ok).toBe(false);
    expect(again.inventory).toBe(done.inventory);
    expect(countItem(again.inventory, 'healing-potion')).toBe(4);
  });

  it('advanceQuestState never mutates the input quest object', () => {
    const quests = acceptQuest(createInitialQuests(), 'ember', createInventory()).quests;
    const snapshot = cloneQuests(quests);
    const inv = give(give(createInventory(), 'starlight-grass', 2), 'frostwood', 1);
    const result = advanceQuestState(quests, nightCtx({ inventory: inv }));
    expect(result.changed).toBe(true);
    expect(quests).toEqual(snapshot);
    expect(result.quests).not.toBe(quests);
    expect(result.quests.ember.step).toBe('craft');
  });

  it('sanitizeQuests rejects non-object input and repairs malformed slices', () => {
    for (const raw of [null, undefined, 42, 'bad', [], { ember: 'oops' }]) {
      expect(sanitizeQuests(raw)).toEqual(createInitialQuests());
    }
    const repaired = sanitizeQuests({
      ember: { status: 'active', step: 'nonsense' },
      highland: { status: 'completed', step: 'whatever' },
      night: { status: 'active', step: 'return' },
      flags: { campCleared: 'yes', rewardEmber: true, rewardHighland: true, rewardNight: true },
      patrolSites: { square: true, grove: 'true', pool: true },
    });
    expect(repaired.ember).toEqual({ status: 'active', step: 'collect' });
    expect(repaired.highland).toEqual({ status: 'not-started', step: '' });
    expect(repaired.night).toEqual({ status: 'not-started', step: '' });
    expect(repaired.flags).toEqual({
      campCleared: false,
      rewardEmber: false,
      rewardHighland: false,
      rewardNight: false,
    });
    expect(repaired.patrolSites).toEqual({ square: false, grove: false, pool: false });
  });

  it('sanitizeQuests keeps valid chains, forces completed steps to done and cleans patrol flags', () => {
    const valid = sanitizeQuests({
      ember: { status: 'completed', step: 'collect' },
      highland: { status: 'active', step: 'return' },
      flags: { campCleared: true, rewardEmber: true, rewardHighland: false },
    });
    expect(valid.ember).toEqual({ status: 'completed', step: 'done' });
    expect(valid.highland).toEqual({ status: 'active', step: 'return' });
    expect(valid.flags.rewardEmber).toBe(true);

    const validChain = sanitizeQuests({
      ember: { status: 'completed', step: 'done' },
      highland: { status: 'completed', step: 'done' },
      night: { status: 'active', step: 'patrol' },
      flags: { campCleared: true, rewardEmber: true, rewardHighland: true, rewardNight: false },
      patrolSites: { square: true, grove: false, pool: 'x' },
    });
    expect(validChain.night).toEqual({ status: 'active', step: 'patrol' });
    expect(validChain.patrolSites).toEqual({ square: true, grove: false, pool: false });
    expect(validChain.flags.rewardNight).toBe(false);

    const completedChain = sanitizeQuests({
      ember: { status: 'completed', step: 'done' },
      highland: { status: 'completed', step: 'done' },
      night: { status: 'completed', step: 'bogus' },
      flags: { rewardEmber: true, rewardHighland: true, rewardNight: true },
    });
    expect(completedChain.night).toEqual({ status: 'completed', step: 'done' });
    expect(completedChain.patrolSites).toEqual({ square: true, grove: true, pool: true });
    expect(completedChain.flags.rewardNight).toBe(true);

    const invalidNight = sanitizeQuests({
      ember: { status: 'completed', step: 'done' },
      highland: { status: 'completed', step: 'done' },
      night: { status: 'active', step: 'done' },
      flags: { rewardNight: true },
      patrolSites: { square: true, grove: true, pool: true },
    });
    expect(invalidNight.night).toEqual({ status: 'active', step: 'prepare' });
    expect(invalidNight.patrolSites).toEqual({ square: false, grove: false, pool: false });
    expect(invalidNight.flags.rewardNight).toBe(false);
    expect(invalidNight.flags.rewardHighland).toBe(true);
  });

  it('sanitizeQuests drops completed followers whose prerequisite chain is broken', () => {
    const broken = sanitizeQuests({
      ember: { status: 'not-started', step: '' },
      highland: { status: 'completed', step: 'done' },
      night: { status: 'completed', step: 'done' },
      flags: { rewardHighland: true, rewardNight: true },
    });
    expect(broken.highland.status).toBe('not-started');
    expect(broken.night.status).toBe('not-started');
    expect(broken.flags.rewardHighland).toBe(false);
    expect(broken.flags.rewardNight).toBe(false);
  });

  it('tracker prioritises the active quest and reports live collection progress', () => {
    let inv = give(createInventory(), 'starlight-grass', 1);
    let quests = acceptQuest(createInitialQuests(), 'ember', inv).quests;
    let tracker = getQuestTracker(quests, inv);
    expect(tracker?.questId).toBe('ember');
    expect(tracker?.status).toBe('active');
    expect(tracker?.step).toContain('1/2');
    expect(tracker?.step).toContain('0/1');
    expect(tracker?.progress).toBe('1/3');

    inv = give(inv, 'starlight-grass', 1);
    inv = give(inv, 'frostwood', 1);
    quests = syncQuestsWithInventory(quests, inv);
    tracker = getQuestTracker(quests, inv);
    expect(tracker?.step).toContain('制作 1 瓶灯油');
    expect(tracker?.hint).toContain('星岚工坊');

    inv = give(inv, 'lamp-oil', 1);
    quests = syncQuestsWithInventory(quests, inv);
    tracker = getQuestTracker(quests, inv);
    expect(tracker?.step).toContain('岑岚');
  });

  it('tracker offers the next available quest sequentially and summarises full completion', () => {
    const fresh = getQuestTracker(createInitialQuests(), createInventory());
    expect(fresh?.status).toBe('available');
    expect(fresh?.title).toContain('驿火重燃');

    const ember = completeEmber();
    const nextAvailable = getQuestTracker(ember.quests, ember.inventory);
    expect(nextAvailable?.status).toBe('available');
    expect(nextAvailable?.title).toContain('高地驱扰');

    const highland = completeHighland();
    let quests = acceptQuest(highland.quests, 'night', highland.inventory).quests;
    quests = advanceQuestState(quests, nightCtx({ inventory: highland.inventory })).quests;
    expect(getQuestTracker(quests, highland.inventory)?.questId).toBe('night');
    expect(getQuestTracker(quests, highland.inventory)?.step).toContain('0/3');
    for (const site of PATROL_SITE_IDS) {
      const def = PATROL_SITES[site];
      quests = advanceQuestState(quests, nightCtx({ inventory: highland.inventory, x: def.x, z: def.z })).quests;
    }
    expect(getQuestTracker(quests, highland.inventory)?.step).toContain('云朔');
    quests = { ...quests, night: { status: 'active', step: 'return' } };
    const done = turnInQuest(quests, highland.inventory, 'night');
    const allDone = getQuestTracker(done.quests, done.inventory);
    expect(allDone?.status).toBe('completed');
    expect(allDone?.step).toContain('三件委托均已完成');
  });

  it('quest log exposes prerequisite labels, active objectives and completion status', () => {
    const fresh = getQuestLogEntries(createInitialQuests(), createInventory());
    expect(fresh.map((entry) => entry.id)).toEqual(['ember', 'highland', 'night']);
    expect(fresh[0]!.statusLabel).toBe('可接取');
    expect(fresh[1]!.statusLabel).toBe('未解锁');
    expect(fresh[1]!.objective).toContain('驿火重燃');
    expect(fresh[2]!.statusLabel).toBe('未解锁');

    const ember = completeEmber();
    const quests = acceptQuest(ember.quests, 'highland', ember.inventory).quests;
    const activeLog = getQuestLogEntries(quests, ember.inventory);
    expect(activeLog[0]!.statusLabel).toBe('已完成');
    expect(activeLog[1]!.statusLabel).toBe('进行中');
    expect(activeLog[1]!.objective).toContain('星风营地');
    expect(activeLog[2]!.statusLabel).toBe('未解锁');

    const highland = completeHighland();
    let night = acceptQuest(highland.quests, 'night', highland.inventory).quests;
    night = advanceQuestState(night, nightCtx({ inventory: highland.inventory })).quests;
    night = advanceQuestState(night, nightCtx({ inventory: highland.inventory, x: PATROL_SITES.grove.x, z: PATROL_SITES.grove.z })).quests;
    const nightLog = getQuestLogEntries(night, highland.inventory);
    expect(nightLog[2]!.statusLabel).toBe('进行中');
    expect(nightLog[2]!.objective).toContain('1/3');
    expect(nightLog[2]!.progress).toBe('1/3');
  });
});