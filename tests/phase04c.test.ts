import { describe, expect, it } from 'vitest';
import {
  BEACONS,
  GATE_BEACON_IDS,
  WETLAND_SPOTS,
} from '../src/game/config';
import {
  createInventory,
  addItem,
  countItem,
  type InventoryState,
} from '../src/game/inventory';
import {
  LANDMARKS,
  PROFICIENCY_LEVEL_THRESHOLDS,
  PROFICIENCY_MAX_XP,
  awardProficiency,
  createInitialProficiency,
  grantDirectProficiencyXp,
  type ProficiencyState,
} from '../src/game/proficiency';
import {
  buildDialogueTree,
  type DialogueContext,
} from '../src/game/dialogues';
import {
  INTERACTION_PRIORITY,
  INTERACTION_TIE_EPSILON,
  resolveInteractionTarget,
  type InteractionCandidate,
} from '../src/game/interactables';
import {
  SAVE_VERSION,
  createInitialWetland,
  createSaveGame,
  parseSaveGame,
} from '../src/game/save';
import {
  DAILY_QUESTS,
  DAILY_XP_REWARD,
  LORE_ENTRIES,
  LORE_IDS,
  NPC_BRANCH_META,
  NPC_MILESTONE_META,
  acceptDaily,
  areBothDailiesCompleted,
  createInitialDaily,
  dailyEquals,
  getFerryLampStatus,
  getNpcGreeting,
  getShallowSampleStatus,
  lightFerryLamp,
  normalizeDaily,
  parseNpcChoiceAction,
  readWetlandLore,
  resolveMinimapObjective,
  sanitizeDaily,
  sanitizeLoreRead,
  sanitizeNpcChoices,
  setNpcChoice,
  turnInFerryLamp,
  turnInShallowSample,
  type SaveDaily,
} from '../src/game/wetlandStory';

const makeInventory = (...items: Array<{ itemId: string; count: number }>): InventoryState => {
  let inv = createInventory();
  for (const item of items) {
    const result = addItem(inv, item.itemId, item.count);
    expect(result.ok).toBe(true);
    inv = result.inventory;
  }
  return inv;
};

const baseDialogueContext = (overrides: Partial<DialogueContext> = {}): DialogueContext => ({
  phase: 'day',
  ember: { status: 'not-started', step: '' },
  highland: { status: 'not-started', step: '' },
  night: { status: 'not-started', step: '' },
  hasLampOil: false,
  lanternActive: false,
  campCleared: false,
  patrolVisited: 0,
  ...overrides,
});

const startChoices = (tree: ReturnType<typeof buildDialogueTree>) =>
  tree.nodes[tree.start]?.choices ?? [];

describe('Phase 04-C unified interaction resolver', () => {
  it('selects exactly one target and breaks near ties by priority then id', () => {
    expect(INTERACTION_TIE_EPSILON).toBe(0.05);
    const candidates: InteractionCandidate[] = [
      { kind: 'resource', id: 'herb-4', x: 0, z: 0, radius: 2, distance: 1.0, text: '采集' },
      { kind: 'lore', id: 'lore-reed-post', x: 0, z: 0, radius: 2, distance: 1.0, text: '细看' },
      { kind: 'lore', id: 'lore-tower-page', x: 0, z: 0, radius: 2, distance: 1.04, text: '细看2' },
    ];
    const target = resolveInteractionTarget(candidates);
    expect(target).not.toBeNull();
    expect(target!.priority).toBe(INTERACTION_PRIORITY.lore);
    // Tie bucket: two lore entries at 1.00 and 1.04 (<= min + 0.05); lexicographic id wins.
    expect(target!.id).toBe('lore-reed-post');
    expect(target!.tied).toBe(true);
  });

  it('prefers priority inside the tie bucket, true nearest outside it, and ignores disabled or out-of-range', () => {
    const priority = resolveInteractionTarget([
      { kind: 'chest', id: 'chest-a', x: 0, z: 0, radius: 2, distance: 1.02, text: '箱' },
      { kind: 'ferry-lamp', id: 'lamp-a', x: 0, z: 0, radius: 2, distance: 1.03, text: '灯' },
    ]);
    expect(priority!.id).toBe('lamp-a');

    const nearest = resolveInteractionTarget([
      { kind: 'chest', id: 'chest-a', x: 0, z: 0, radius: 2, distance: 1.1, text: '箱' },
      { kind: 'ferry-lamp', id: 'lamp-a', x: 0, z: 0, radius: 2, distance: 1.0, text: '灯' },
    ]);
    expect(nearest!.id).toBe('lamp-a');
    expect(nearest!.tied).toBe(false);

    const filtered = resolveInteractionTarget([
      { kind: 'chest', id: 'disabled', x: 0, z: 0, radius: 3, distance: 0.2, text: '关', enabled: false },
      { kind: 'resource', id: 'far', x: 0, z: 0, radius: 1, distance: 1.5, text: '远' },
      { kind: 'resource', id: 'bad', x: 0, z: 0, radius: 1, distance: Number.NaN, text: '坏' },
    ]);
    expect(filtered).toBeNull();
  });

  it('uses id order for same-priority ties regardless of input order', () => {
    const make = (reversed: boolean) => {
      const list: InteractionCandidate[] = [
        { kind: 'lore', id: 'lore-b', x: 0, z: 0, radius: 2, distance: 1.0, text: 'b' },
        { kind: 'lore', id: 'lore-a', x: 0, z: 0, radius: 2, distance: 1.01, text: 'a' },
      ];
      return reversed ? [...list].reverse() : list;
    };
    expect(resolveInteractionTarget(make(false))!.id).toBe('lore-a');
    expect(resolveInteractionTarget(make(true))!.id).toBe('lore-a');
  });
});

describe('Phase 04-C lore entries and one-time rewards', () => {
  it('defines five restrained lore entries with stable ids, positions and no endgame spoilers', () => {
    expect(LORE_IDS).toEqual([
      'lore-ferry-stone',
      'lore-ferry-log',
      'lore-tower-plate',
      'lore-tower-page',
      'lore-reed-post',
    ]);
    expect(LORE_ENTRIES.map((entry) => entry.eventId)).toEqual(LORE_IDS.map((id) => `lore:${id}`));
    expect(new Set(LORE_ENTRIES.map((entry) => entry.id)).size).toBe(5);
    expect(new Set(LORE_ENTRIES.map((entry) => entry.category))).toEqual(
      new Set(['地方志', '航行日志', '观测记录', '民间刻字']),
    );
    for (const entry of LORE_ENTRIES) {
      expect(entry.radius).toBeGreaterThan(1);
      expect(entry.body.length).toBeGreaterThan(10);
      expect(entry.body).not.toMatch(/星门|镜界|终极|寰序|天穹/);
    }
    expect(LORE_ENTRIES[0]!.body).toContain('沉星渡');
    expect(LORE_ENTRIES[4]!.body).toBe('灯在，路在。灯灭，等天亮再走。');
  });

  it('awards +15 exploration exactly once per lore entry across repeat read, cross-day and save/load', () => {
    let prof = createInitialProficiency(1);
    let loreRead: string[] = [];
    for (const entry of LORE_ENTRIES) {
      const first = readWetlandLore(entry.id, loreRead, prof, 1);
      expect(first.ok).toBe(true);
      expect(first.firstRead).toBe(true);
      expect(first.awarded).toBe(15);
      expect(first.proficiency.exploration.xp).toBe(prof.exploration.xp + 15);
      expect(first.loreRead).toContain(entry.id);
      prof = first.proficiency;
      loreRead = first.loreRead;

      // Repeat in the same day, next day, and after a save round-trip: zero XP, still opens.
      for (const day of [1, 2]) {
        const repeat = readWetlandLore(entry.id, loreRead, prof, day);
        expect(repeat.ok).toBe(true);
        expect(repeat.firstRead).toBe(false);
        expect(repeat.awarded).toBe(0);
        expect(repeat.proficiency.exploration.xp).toBe(prof.exploration.xp);
        expect(repeat.proficiency.claimedEvents).toEqual(prof.claimedEvents);
      }
    }
    expect(prof.exploration.xp).toBe(75);
    expect(new Set(prof.claimedEvents)).toEqual(new Set(LORE_IDS.map((id) => `lore:${id}`)));
    expect(prof.daily.exploration).toBe(0); // one-time event does not consume repeat daily cap
    expect(readWetlandLore('unknown-lore', loreRead, prof, 1).ok).toBe(false);
    expect(sanitizeLoreRead(['lore-reed-post', 'fake', 'lore-reed-post', 7])).toEqual(['lore-reed-post']);
  });

  it('adds three wetland landmarks worth +25 exploration and keeps beacon:wetland at +50 once', () => {
    const ids = LANDMARKS.map((landmark) => landmark.id);
    expect(ids).toEqual(expect.arrayContaining(['wetland', 'ancient-ferry', 'lost-tower']));
    expect(LANDMARKS.find((entry) => entry.id === 'ancient-ferry')!.name).toBe('古渡口');
    expect(LANDMARKS.find((entry) => entry.id === 'lost-tower')!.name).toBe('落星台');
    let prof = createInitialProficiency(1);
    for (const id of ['landmark:wetland', 'landmark:ancient-ferry', 'landmark:lost-tower']) {
      const first = awardProficiency(prof, id, 1);
      expect(first.awarded).toBe(25);
      prof = first.state;
      expect(awardProficiency(prof, id, 3).awarded).toBe(0);
    }
    const beacon = awardProficiency(prof, 'beacon:wetland', 1);
    expect(beacon.awarded).toBe(50);
    expect(awardProficiency(beacon.state, 'beacon:wetland', 9).awarded).toBe(0);
  });
});

describe('Phase 04-C NPC choices, greetings and milestones', () => {
  it('whitelists branch choices and parses action strings strictly', () => {
    expect(sanitizeNpcChoices({ 'keeper:ferry': 'visit', 'artisan:material': 'hack', other: 'x' })).toEqual({
      'keeper:ferry': 'visit',
    });
    expect(setNpcChoice({}, 'ranger:lamp', 'night').choices).toEqual({ 'ranger:lamp': 'night' });
    expect(setNpcChoice({}, 'ranger:lamp', 'noon').ok).toBe(false);
    expect(parseNpcChoiceAction('npc-choice:keeper:ferry:guard')).toEqual({ key: 'keeper:ferry', option: 'guard' });
    expect(parseNpcChoiceAction('npc-choice:keeper:ferry:visit')).toEqual({ key: 'keeper:ferry', option: 'visit' });
    expect(parseNpcChoiceAction('npc-choice:keeper:ferry:bad')).toBeNull();
    expect(parseNpcChoiceAction('npc-choice:other:x:y')).toBeNull();
  });

  it('resolves greeting priority: branch > both dailies done > wetland progress > default', () => {
    const daily = createInitialDaily(1);
    daily.accepted.ferryLamp = true;
    daily.lit.ferryLamp = true;
    daily.completed.ferryLamp = true;
    daily.accepted.shallowSample = true;
    daily.completed.shallowSample = true;
    const wetland = { campCleared: true, captainDefeated: true };
    for (const npc of ['keeper', 'artisan', 'ranger'] as const) {
      const baseInput = {
        wetlandVisited: true,
        daily,
        npcChoices: {},
        wetland,
        currentDay: 1,
      };
      expect(getNpcGreeting(npc, baseInput)).toEqual({
        source: 'daily-all',
        text: expect.any(String),
      });
      const branchOption = NPC_BRANCH_META[npc].options[0]!.value;
      const branch = getNpcGreeting(npc, {
        ...baseInput,
        npcChoices: { [NPC_BRANCH_META[npc].choiceKey]: branchOption },
      });
      expect(branch.source).toBe('branch');
      expect(branch.text).toBe(NPC_BRANCH_META[npc].options[0]!.ack[0]);

      const partial = createInitialDaily(1);
      partial.accepted.ferryLamp = true;
      partial.completed.ferryLamp = true;
      expect(
        getNpcGreeting(npc, { ...baseInput, daily: partial, npcChoices: {} }).source,
      ).toBe('wetland');
      expect(
        getNpcGreeting(npc, {
          ...baseInput,
          daily: createInitialDaily(1),
          wetland: { campCleared: false, captainDefeated: false },
          npcChoices: {},
        }),
      ).toEqual({ source: 'default', text: null });
    }
    expect(
      getNpcGreeting('keeper', {
        wetlandVisited: false,
        daily: createInitialDaily(1),
        npcChoices: {},
        wetland: { campCleared: false, captainDefeated: false },
      }),
    ).toEqual({ source: 'default', text: null });
  });

  it('keeps pre-04-C trees stable and exposes daily, branch, milestone choices only when unlocked', () => {
    const legacyTree = buildDialogueTree('keeper', baseDialogueContext());
    const legacyLabels = startChoices(legacyTree).map((choice) => choice.label);
    expect(legacyLabels.some((label) => label.includes('委托 · 渡口换灯') || label.includes('话题 · 南边的旧渡') || label.includes('落星台'))).toBe(false);

    const visited = createInitialDaily(1);
    const ctx = baseDialogueContext({
      phase: 'day',
      ember: { status: 'completed', step: 'done' },
      wetlandVisited: true,
      daily: visited,
      npcChoices: {},
      currentDay: 1,
      levels: { exploration: 7, combat: 7, life: 7 },
      wetlandProgress: { campCleared: false, captainDefeated: false },
      claimedEvents: [],
      craftedEquipment: true,
    });
    const keeperTree = buildDialogueTree('keeper', ctx);
    const keeperLabels = startChoices(keeperTree).map((choice) => choice.label);
    expect(keeperLabels.some((label) => label.includes('委托 · 渡口换灯'))).toBe(true);
    expect(keeperLabels.some((label) => label.includes('话题 · 南边的旧渡'))).toBe(true);
    expect(keeperLabels).toContain('让我去看看落星台。');

    const artisanTree = buildDialogueTree('artisan', ctx);
    const artisanLabels = startChoices(artisanTree).map((choice) => choice.label);
    expect(artisanLabels.some((label) => label.includes('委托 · 浅滩取样'))).toBe(true);
    expect(artisanLabels.some((label) => label.includes('话题 · 工坊的新料'))).toBe(true);

    const rangerTree = buildDialogueTree('ranger', {
      ...ctx,
      night: { status: 'completed', step: 'done' },
    });
    const rangerLabels = startChoices(rangerTree).map((choice) => choice.label);
    expect(rangerLabels.some((label) => label.includes('话题 · 湿地的灯'))).toBe(true);

    // Once claimed, the Lv.7 topic is no longer offered.
    const afterClaim = buildDialogueTree('keeper', {
      ...ctx,
      claimedEvents: [NPC_MILESTONE_META.keeper.eventId],
      npcChoices: { 'keeper:ferry': 'visit' },
      daily: (() => {
        const done = createInitialDaily(1);
        done.accepted.ferryLamp = true;
        done.lit.ferryLamp = true;
        done.completed.ferryLamp = true;
        done.accepted.shallowSample = true;
        done.completed.shallowSample = true;
        return done;
      })(),
    });
    const afterLabels = startChoices(afterClaim).map((choice) => choice.label);
    expect(afterLabels).not.toContain('让我去看看落星台。');
    expect(afterLabels.some((label) => label.includes('话题 · 南边的旧渡'))).toBe(false);
    expect(afterClaim.nodes[afterClaim.start]!.lines[0]).toBe('石阶湿，踩稳。渡口红柱上那盏灯，早没人添油了。');
  });

  it('awards +20 to the matching proficiency track once per NPC milestone', () => {
    let prof = createInitialProficiency(1);
    const cases = [
      ['keeper', 'exploration'],
      ['artisan', 'life'],
      ['ranger', 'combat'],
    ] as const;
    for (const [npc, track] of cases) {
      const meta = NPC_MILESTONE_META[npc];
      const first = awardProficiency(prof, meta.eventId, 1);
      expect(first.awarded).toBe(20);
      expect(first.state[track].xp).toBe(prof[track].xp + 20);
      prof = first.state;
      expect(awardProficiency(prof, meta.eventId, 2).awarded).toBe(0);
    }
    expect(prof.exploration.xp).toBe(20);
    expect(prof.life.xp).toBe(20);
    expect(prof.combat.xp).toBe(20);
  });
});

describe('Phase 04-C daily commissions are transactional and idempotent', () => {
  it('ferry-lamp: requires accept, consumes exactly 1 oil, rejects repeat light/turn-in, resets next day', () => {
    let daily = createInitialDaily(1);
    let inv = makeInventory({ itemId: 'lamp-oil', count: 2 });
    let prof = createInitialProficiency(1);

    // Not visited / not accepted / oil-less boundaries.
    expect(acceptDaily(daily, 1, false, 'ferry-lamp').ok).toBe(false);
    expect(lightFerryLamp(daily, inv, 1, true).reason).toBe('not-accepted');
    expect(turnInFerryLamp(daily, inv, prof, 1).reason).toBe('not-accepted');

    const accepted = acceptDaily(daily, 1, true, 'ferry-lamp');
    expect(accepted.ok).toBe(true);
    daily = accepted.daily;
    expect(daily.accepted.ferryLamp).toBe(true);
    expect(acceptDaily(daily, 1, true, 'ferry-lamp').ok).toBe(true); // idempotent accept

    // Accepted but accepted unchanged until lamp: no turn-in possible.
    expect(turnInFerryLamp(daily, inv, prof, 1).reason).toBe('not-lit');

    // Missing oil: no state change, no deduction.
    const dryInv = makeInventory();
    const dry = lightFerryLamp(daily, dryInv, 1, true);
    expect(dry.ok).toBe(false);
    expect(dry.reason).toBe('missing-materials');
    expect(dry.daily.lit.ferryLamp).toBe(false);
    expect(countItem(dry.inventory, 'lamp-oil')).toBe(0);

    const lit = lightFerryLamp(daily, inv, 1, true);
    expect(lit.ok).toBe(true);
    expect(lit.daily.lit.ferryLamp).toBe(true);
    expect(countItem(lit.inventory, 'lamp-oil')).toBe(1);
    daily = lit.daily;
    inv = lit.inventory;
    expect(getFerryLampStatus(daily, 1, true)).toBe('ready');

    // Repeat light does not consume the second oil.
    const relight = lightFerryLamp(daily, inv, 1, true);
    expect(relight.ok).toBe(false);
    expect(relight.reason).toBe('already-lit');
    expect(countItem(relight.inventory, 'lamp-oil')).toBe(1);

    // Turn in: +1 healing potion and +25 life XP bypassing repeat daily cap.
    prof = { ...prof, daily: { day: 1, exploration: 0, combat: 0, life: 60 } };
    const turned = turnInFerryLamp(daily, inv, prof, 1);
    expect(turned.ok).toBe(true);
    expect(turned.daily.completed.ferryLamp).toBe(true);
    expect(countItem(turned.inventory, 'healing-potion')).toBe(1);
    expect(turned.proficiency!.life.xp).toBe(prof.life.xp + DAILY_XP_REWARD);
    expect(turned.proficiency!.daily.life).toBe(60); // not charged against repeat cap
    expect(turned.awardedXp).toBe(25);
    const beforeRefs = turned;
    daily = turned.daily;
    inv = turned.inventory;
    prof = turned.proficiency!;

    // Same-day repeat turn-in returns already-completed and changes nothing.
    const repeat = turnInFerryLamp(daily, inv, prof, 1);
    expect(repeat.ok).toBe(false);
    expect(repeat.reason).toBe('already-completed');
    expect(countItem(repeat.inventory, 'healing-potion')).toBe(1);
    expect(repeat.proficiency!.life.xp).toBe(beforeRefs.proficiency!.life.xp);
    expect(repeat.inventory).toBe(inv);

    // Next day resets to available and light/turn-in can run again.
    const day2 = normalizeDaily(daily, 2);
    expect(dailyEquals(day2, createInitialDaily(2))).toBe(true);
    expect(getFerryLampStatus(day2, 2, true)).toBe('available');
    const accept2 = acceptDaily(day2, 2, true, 'ferry-lamp');
    const lit2 = lightFerryLamp(accept2.daily, makeInventory({ itemId: 'lamp-oil', count: 1 }), 2, true);
    expect(lit2.daily.lit.ferryLamp).toBe(true);
    const turned2 = turnInFerryLamp(lit2.daily, lit2.inventory, createInitialProficiency(2), 2);
    expect(turned2.ok).toBe(true);
    expect(turned2.daily.day).toBe(2);
    expect(turned2.daily.completed.ferryLamp).toBe(true);
  });

  it('ferry-lamp turn-in is atomic when the bag is full (no completion, no XP, no reward)', () => {
    const daily = createInitialDaily(1);
    daily.accepted.ferryLamp = true;
    daily.lit.ferryLamp = true;
    const base = createInventory();
    const fullInv: InventoryState = {
      ...base,
      slots: base.slots.map(() => ({ itemId: 'healing-potion', count: 99 })),
    };
    const prof = createInitialProficiency(1);
    const result = turnInFerryLamp(daily, fullInv, prof, 1);
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('inventory-full');
    expect(result.daily.completed.ferryLamp).toBe(false);
    expect(result.inventory).toBe(fullInv);
    expect(result.proficiency).toBe(prof);
    expect(result.awardedXp).toBe(0);
  });

  it('shallow-sample: consumes 1 sand + 3 grass, adds lamp oil, rejects missing/repeat/cross-day, atomic rollback', () => {
    let daily = createInitialDaily(1);
    const prof = createInitialProficiency(1);
    expect(acceptDaily(daily, 1, false, 'shallow-sample').ok).toBe(false);
    expect(acceptDaily(daily, 1, true, 'shallow-sample').ok).toBe(true);
    daily = acceptDaily(daily, 1, true, 'shallow-sample').daily;
    expect(getShallowSampleStatus(daily, 1, true)).toBe('ready');

    // Missing one grass: no deduction, no completion.
    const almost = makeInventory(
      { itemId: 'sunken-sand', count: 2 },
      { itemId: 'starlight-grass', count: 2 },
    );
    const missing = turnInShallowSample(daily, almost, prof, 1);
    expect(missing.ok).toBe(false);
    expect(missing.reason).toBe('missing-materials');
    expect(missing.inventory).toBe(almost);
    expect(missing.daily).toEqual(daily);
    expect(countItem(missing.inventory, 'sunken-sand')).toBe(2);
    expect(countItem(missing.inventory, 'starlight-grass')).toBe(2);

    const materials = makeInventory(
      { itemId: 'sunken-sand', count: 2 },
      { itemId: 'starlight-grass', count: 4 },
    );
    const turned = turnInShallowSample(daily, materials, prof, 1);
    expect(turned.ok).toBe(true);
    expect(countItem(turned.inventory, 'sunken-sand')).toBe(1);
    expect(countItem(turned.inventory, 'starlight-grass')).toBe(1);
    expect(countItem(turned.inventory, 'lamp-oil')).toBe(1);
    expect(turned.daily.completed.shallowSample).toBe(true);
    expect(turned.proficiency!.life.xp).toBe(25);
    expect(turned.awardedXp).toBe(25);
    daily = turned.daily;

    const repeat = turnInShallowSample(daily, turned.inventory, turned.proficiency!, 1);
    expect(repeat.ok).toBe(false);
    expect(repeat.reason).toBe('already-completed');
    expect(countItem(repeat.inventory, 'sunken-sand')).toBe(1);
    expect(countItem(repeat.inventory, 'starlight-grass')).toBe(1);
    expect(countItem(repeat.inventory, 'lamp-oil')).toBe(1);
    expect(repeat.proficiency).toBe(turned.proficiency);

    // Bag full without freeing a slot: remove 1 of 2 sand and 3 of 4 grass leaves both stacks, no empty slot.
    const fullBase = createInventory();
    const fullInv: InventoryState = {
      ...fullBase,
      slots: fullBase.slots.map((_, index) => {
        if (index === 0) return { itemId: 'sunken-sand', count: 2 };
        if (index === 1) return { itemId: 'starlight-grass', count: 4 };
        return { itemId: 'healing-potion', count: 99 };
      }),
    };
    const freshDaily = acceptDaily(createInitialDaily(1), 1, true, 'shallow-sample').daily;
    const fullResult = turnInShallowSample(freshDaily, fullInv, createInitialProficiency(1), 1);
    expect(fullResult.ok).toBe(false);
    expect(fullResult.reason).toBe('inventory-full');
    expect(fullResult.inventory).toBe(fullInv);
    expect(fullResult.daily.completed.shallowSample).toBe(false);
    expect(countItem(fullInv, 'sunken-sand')).toBe(2);
    expect(countItem(fullInv, 'starlight-grass')).toBe(4);

    // Cross-day reset: fresh daily can complete once with new materials.
    const day2 = normalizeDaily(daily, 2);
    expect(day2.completed.shallowSample).toBe(false);
    const day2Daily = acceptDaily(day2, 2, true, 'shallow-sample').daily;
    const day2Done = turnInShallowSample(
      day2Daily,
      makeInventory({ itemId: 'sunken-sand', count: 1 }, { itemId: 'starlight-grass', count: 3 }),
      createInitialProficiency(2),
      2,
    );
    expect(day2Done.ok).toBe(true);
    expect(areBothDailiesCompleted(day2Done.daily, 2)).toBe(false);
    expect(DAILY_QUESTS['ferry-lamp'].xpTrack).toBe('life');
    expect(DAILY_QUESTS['shallow-sample'].xpTrack).toBe('life');
    expect(DAILY_QUESTS['shallow-sample'].rewardText).toBe('灯油 ×1 · 生活熟练度 +25');
  });

  it('sanitizes daily state, repairing invariants and resetting day mismatches', () => {
    const raw = {
      day: 3,
      accepted: { ferryLamp: 'true', shallowSample: 1 },
      lit: { ferryLamp: true },
      completed: { ferryLamp: 1, shallowSample: 1 },
    };
    const cleaned = sanitizeDaily(raw, 3);
    expect(cleaned).toEqual({
      day: 3,
      accepted: { ferryLamp: false, shallowSample: false },
      lit: { ferryLamp: false },
      completed: { ferryLamp: false, shallowSample: false },
    });
    const repaired = sanitizeDaily(
      {
        day: 3,
        accepted: { ferryLamp: false, shallowSample: true },
        lit: { ferryLamp: false },
        completed: { ferryLamp: true, shallowSample: true },
      },
      3,
    );
    expect(repaired.accepted.ferryLamp).toBe(true); // completed implies accepted
    expect(repaired.lit.ferryLamp).toBe(true); // completed implies lit
    expect(repaired.completed.shallowSample).toBe(true);
    expect(sanitizeDaily(repaired, 4)).toEqual(createInitialDaily(4)); // day mismatch resets
    expect(sanitizeDaily({ ...repaired, day: 3 }, 4).completed.ferryLamp).toBe(false);
    expect(sanitizeDaily(null, 5)).toEqual(createInitialDaily(5));
    expect(sanitizeDaily({ day: 5, accepted: { ferryLamp: true, shallowSample: false }, lit: { ferryLamp: false }, completed: { ferryLamp: false, shallowSample: true } }, 5)).toEqual({
      day: 5,
      accepted: { ferryLamp: true, shallowSample: true }, // completed shallowSample implies accepted
      lit: { ferryLamp: false },
      completed: { ferryLamp: false, shallowSample: true },
    });
    expect(sanitizeDaily({ day: 5, accepted: { ferryLamp: true, shallowSample: false }, lit: { ferryLamp: false }, completed: { ferryLamp: false, shallowSample: false } }, 5).completed.shallowSample).toBe(false);
  });
});

describe('Phase 04-C save v6 increments and compatibility', () => {
  const baseSave = () =>
    createSaveGame({
      player: { x: 1, y: 2, z: 3, yaw: 0 },
      camera: { yaw: 0, pitch: 0 },
      progress: { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true },
      stats: { playTime: 1, distanceTraveled: 1 },
      settings: { soundEnabled: true },
      combat: { playerHp: 100, maxHp: 120, defeatedEnemies: [], enemiesDefeated: 0 },
      world: { flags: {} },
      wetland: {
        ...createInitialWetland(),
        visited: true,
        campCleared: true,
        captainDefeated: true,
      },
      savedAt: '2026-12-29T00:00:00.000Z',
    });

  it('defaults 04-B v6 saves without daily/npcChoices and preserves gate/beacon progress', () => {
    expect(SAVE_VERSION).toBe(6);
    const base = baseSave();
    const legacyRaw = JSON.parse(JSON.stringify(base));
    delete legacyRaw.daily;
    delete legacyRaw.npcChoices;
    legacyRaw.wetland.loreRead = ['lore-reed-post', 'fake-lore'];
    const parsed = parseSaveGame(legacyRaw, Date.parse('2026-12-29T00:01:00.000Z'));
    expect(parsed).not.toBeNull();
    expect(parsed!.version).toBe(6);
    expect(parsed!.progress).toEqual({ activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true });
    expect(parsed!.daily).toEqual(createInitialDaily(base.worldTime.day));
    expect(parsed!.npcChoices).toEqual({});
    expect(parsed!.wetland.loreRead).toEqual(['lore-reed-post']);
  });

  it('round-trips daily, npc choices and lore and cleans tampered values', () => {
    const daily: SaveDaily = {
      day: 5,
      accepted: { ferryLamp: true, shallowSample: true },
      lit: { ferryLamp: true },
      completed: { ferryLamp: false, shallowSample: true },
    };
    const save = createSaveGame({
      player: { x: 1, y: 2, z: 3, yaw: 0 },
      camera: { yaw: 0, pitch: 0 },
      progress: { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true },
      stats: { playTime: 1, distanceTraveled: 1 },
      settings: { soundEnabled: true },
      combat: { playerHp: 100, maxHp: 120, defeatedEnemies: [], enemiesDefeated: 0 },
      world: { flags: {} },
      worldTime: { ...baseSave().worldTime, day: 5 },
      daily,
      npcChoices: { 'keeper:ferry': 'guard', 'artisan:material': 'enhance' },
      wetland: { ...createInitialWetland(), visited: true, loreRead: ['lore-reed-post', 'lore-tower-page'] },
      savedAt: '2026-12-29T00:02:00.000Z',
    });
    const roundTrip = parseSaveGame(JSON.parse(JSON.stringify(save)), Date.parse('2026-12-29T00:03:00.000Z'));
    expect(roundTrip).toEqual(save);

    const tampered = JSON.parse(JSON.stringify(save));
    tampered.daily = {
      day: 999,
      accepted: { ferryLamp: true, shallowSample: false },
      lit: { ferryLamp: true },
      completed: { ferryLamp: true, shallowSample: true },
    };
    tampered.npcChoices = { 'keeper:ferry': 'visit', 'artisan:material': 'invalid', 'bad:key': 'x' };
    tampered.wetland.loreRead = ['lore-reed-post', 'lore-reed-post', 'not-a-lore', 3];
    const cleaned = parseSaveGame(tampered, Date.parse('2026-12-29T00:04:00.000Z'));
    expect(cleaned!.daily).toEqual(createInitialDaily(save.worldTime.day));
    expect(cleaned!.npcChoices).toEqual({ 'keeper:ferry': 'visit' });
    expect(cleaned!.wetland.loreRead).toEqual(['lore-reed-post']);

    // Same-day tampered daily is repaired rather than reset.
    const sameDay = JSON.parse(JSON.stringify(save));
    sameDay.daily = {
      day: save.worldTime.day,
      accepted: { ferryLamp: false, shallowSample: true },
      lit: { ferryLamp: true },
      completed: { ferryLamp: true, shallowSample: false },
    };
    const repaired = parseSaveGame(sameDay, Date.parse('2026-12-29T00:05:00.000Z'));
    expect(repaired!.daily.accepted.ferryLamp).toBe(true);
    expect(repaired!.daily.lit.ferryLamp).toBe(true);
    expect(repaired!.daily.completed.ferryLamp).toBe(true);
    expect(repaired!.daily.completed.shallowSample).toBe(false);
  });

  it('direct XP grant bypasses repeat cap but still clamps at level 10 max', () => {
    const prof = createInitialProficiency(1);
    prof.daily.life = 60;
    const direct = grantDirectProficiencyXp(prof, 'life', 25, 1);
    expect(direct.awarded).toBe(25);
    expect(direct.state.life.xp).toBe(25);
    expect(direct.state.daily.life).toBe(60);
    expect(direct.changed).toBe(true);

    const maxed: ProficiencyState = {
      ...createInitialProficiency(1),
      life: { xp: PROFICIENCY_MAX_XP, level: 10 },
      daily: { day: 1, exploration: 0, combat: 0, life: 60 },
    };
    const none = grantDirectProficiencyXp(maxed, 'life', 25, 1);
    expect(none.awarded).toBe(0);
    expect(none.changed).toBe(false);
    expect(none.state.life.xp).toBe(PROFICIENCY_MAX_XP);
    expect(PROFICIENCY_LEVEL_THRESHOLDS[9]).toBe(PROFICIENCY_MAX_XP);
  });
});

describe('Phase 04-C minimap objective resolution', () => {
  const npcPositions = {
    keeper: { x: 1, z: 1 },
    artisan: { x: 2, z: 2 },
    ranger: { x: 3, z: 3 },
  };

  it('prioritizes tracked daily objectives in deterministic order', () => {
    const base = {
      playerX: 0,
      playerZ: 0,
      activatedBeacons: [] as string[],
      gateCompleted: false,
      wetlandVisited: true,
      currentDay: 1,
      npcPositions,
    };
    const daily = createInitialDaily(1);
    daily.accepted.ferryLamp = true;
    const lampTarget = resolveMinimapObjective({ ...base, daily });
    expect(lampTarget).toMatchObject({
      source: 'daily',
      dailyId: 'ferry-lamp',
      targetId: 'ferry-lamp-post',
      x: WETLAND_SPOTS.ferryLamp.x,
      z: WETLAND_SPOTS.ferryLamp.z,
    });

    daily.lit.ferryLamp = true;
    expect(resolveMinimapObjective({ ...base, daily })).toMatchObject({
      source: 'daily',
      dailyId: 'ferry-lamp',
      targetId: 'keeper',
      x: 1,
      z: 1,
    });

    // Ferry ready to turn in wins over shallow sample when both are tracked.
    const both = createInitialDaily(1);
    both.accepted.ferryLamp = true;
    both.lit.ferryLamp = true;
    both.accepted.shallowSample = true;
    expect(resolveMinimapObjective({ ...base, daily: both })!.targetId).toBe('keeper');
    both.completed.ferryLamp = true;
    expect(resolveMinimapObjective({ ...base, daily: both })).toMatchObject({
      source: 'daily',
      dailyId: 'shallow-sample',
      targetId: 'artisan',
      x: 2,
      z: 2,
    });
    both.accepted.shallowSample = true;
    both.completed.shallowSample = true;
    const fallback = resolveMinimapObjective({ ...base, daily: both });
    expect(fallback.source).not.toBe('daily');
    expect([WETLAND_SPOTS.towerBeacon.x]).not.toContain(fallback.x);
  });

  it('falls back to the nearest inactive legacy gate beacon, then gate, then none', () => {
    const gateIds = new Set(GATE_BEACON_IDS);
    const gates = BEACONS.filter((beacon) => gateIds.has(beacon.id));
    const player = { x: 30, z: 85 };
    const nearest = [...gates].sort(
      (a, b) => Math.hypot(player.x - a.x, player.z - a.z) - Math.hypot(player.x - b.x, player.z - b.z),
    )[0]!;
    const daily = createInitialDaily(1);
    const result = resolveMinimapObjective({
      playerX: player.x,
      playerZ: player.z,
      activatedBeacons: [],
      gateCompleted: false,
      daily,
      wetlandVisited: true,
      npcPositions,
    });
    expect(result).toMatchObject({ source: 'gate-beacon', targetId: nearest.id, x: nearest.x, z: nearest.z });

    // Activating the nearest moves the arrow to the next nearest inactive legacy beacon.
    const remaining = gates.filter((beacon) => beacon.id !== nearest.id);
    const next = [...remaining].sort(
      (a, b) => Math.hypot(player.x - a.x, player.z - a.z) - Math.hypot(player.x - b.x, player.z - b.z),
    )[0]!;
    expect(
      resolveMinimapObjective({
        playerX: player.x,
        playerZ: player.z,
        activatedBeacons: [nearest.id],
        gateCompleted: false,
        daily,
        wetlandVisited: true,
        npcPositions,
      }),
    ).toMatchObject({ source: 'gate-beacon', targetId: next.id });

    // All three active but gate incomplete -> gate; completed -> none. Wetland is never targeted.
    const allGate = resolveMinimapObjective({
      playerX: player.x,
      playerZ: player.z,
      activatedBeacons: [...GATE_BEACON_IDS],
      gateCompleted: false,
      daily,
      wetlandVisited: true,
      npcPositions,
    });
    expect(allGate.source).toBe('gate');
    expect(allGate.targetId).toBe('astral-gate');
    const done = resolveMinimapObjective({
      playerX: player.x,
      playerZ: player.z,
      activatedBeacons: [...GATE_BEACON_IDS, 'wetland'],
      gateCompleted: true,
      daily,
      wetlandVisited: true,
      npcPositions,
    });
    expect(done).toEqual({ source: 'none', x: null, z: null });
    const wetlandIndex = BEACONS.findIndex((beacon) => beacon.id === 'wetland');
    expect(wetlandIndex).toBeGreaterThanOrEqual(0);
    expect(result.targetId).not.toBe('wetland');
  });

  it('ignores stale daily tracking before the wetland is visited', () => {
    const daily = createInitialDaily(1);
    daily.accepted.ferryLamp = true;
    const objective = resolveMinimapObjective({
      playerX: 0,
      playerZ: 0,
      activatedBeacons: [...GATE_BEACON_IDS],
      gateCompleted: true,
      daily,
      wetlandVisited: false,
      npcPositions,
    });
    expect(objective).toEqual({ source: 'none', x: null, z: null });
  });
});