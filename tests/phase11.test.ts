import { describe, expect, it } from 'vitest';
import {
  JOURNAL_ENTRIES,
  JOURNAL_IDS,
  createInitialJournal,
  deriveJournalUnlocks,
  getJournalView,
  markJournalRead,
  markJournalUnread,
  sanitizeJournal,
  updateJournal,
} from '../src/game/journal';
import {
  CROSS_REGION_QUESTS,
  acceptCrossRegion,
  createInitialCrossRegion,
  getCrossRegionView,
  sanitizeCrossRegion,
  turnInCrossRegion,
  type CrossRegionContext,
} from '../src/game/crossRegion';
import {
  TUTORIAL_HINTS,
  TUTORIAL_HINT_IDS,
  allTutorialHintsSeen,
  createInitialTutorial,
  createTutorialContext,
  markTutorialSeen,
  pickTutorialHint,
  sanitizeTutorial,
  setTutorialEnabled,
  tutorialHintCondition,
} from '../src/game/tutorial';
import {
  assessDeviceProfile,
  hasSavedQualityPreference,
  normalizeDeviceSignals,
  shouldApplyRecommendedQuality,
} from '../src/game/deviceProfile';
import { addItem, countItem, createInventory } from '../src/game/inventory';
import { SAVE_VERSION, createSaveGame, parseSaveGame } from '../src/game/save';
import { createInitialFrostveil } from '../src/game/frostveilData';
import { createInitialGameState, createGameStateStore, saveFromState } from '../src/game/state';
import { createInitialDaily } from '../src/game/wetlandStory';
import { createInitialProficiency } from '../src/game/proficiency';

function baseContext(overrides: Partial<CrossRegionContext> = {}): CrossRegionContext {
  return {
    wetlandVisited: true,
    frostveilVisited: true,
    frostveilObservatoryLit: false,
    frostveilRewardClaimed: false,
    frostveilMirrorSolved: false,
    inventory: createInventory(),
    ...overrides,
  };
}

describe('Phase 11-C journal', () => {
  it('catalog has unique ids, valid categories and non-empty atmospheric text', () => {
    expect(new Set(JOURNAL_IDS).size).toBe(JOURNAL_IDS.length);
    expect(JOURNAL_IDS.length).toBeGreaterThanOrEqual(15);
    for (const entry of JOURNAL_ENTRIES) {
      expect(entry.title.length).toBeGreaterThan(1);
      expect(entry.body.length).toBeGreaterThan(12);
      expect(entry.lockedHint.length).toBeGreaterThan(4);
      expect(['region', 'landmark', 'npc', 'lore', 'weather', 'bond']).toContain(entry.category);
    }
  });

  it('locked entries never leak their real title or body in the view model', () => {
    const view = getJournalView(createInitialJournal());
    expect(view.unlockedCount).toBe(0);
    expect(view.totalCount).toBe(JOURNAL_ENTRIES.length);
    for (const entry of view.entries) {
      expect(entry.unlocked).toBe(false);
      expect(entry.title).toBe('尚未记录');
      expect(entry.body).toBe('');
      expect(entry.lockedHint.length).toBeGreaterThan(0);
    }
  });

  it('derives entries from persisted state and runtime observations', () => {
    const frostveil = { ...createInitialFrostveil(), visited: true, basinClue: true, saltArchiveStage: 4 };
    const ids = deriveJournalUnlocks({
      wetland: { visited: true, loreRead: ['lore-ferry-log', 'bogus'] },
      frostveil,
      npcsTalked: { keeper: 1, artisan: 2 },
      claimedEvents: ['landmark:grove', 'landmark:ancient-ferry', 'beacon:grove'],
      crossRegionCompleted: ['twin-winds'],
      runtime: { wetlandNight: true, frostveilWeatherSeen: ['cold-wind', 'salt-dust'] },
    });
    expect(ids).toContain('region-xinglan');
    expect(ids).toContain('region-wetland');
    expect(ids).toContain('region-frostveil');
    expect(ids).toContain('landmark-grove');
    expect(ids).toContain('landmark-ferry');
    expect(ids).toContain('npc-keeper');
    expect(ids).toContain('npc-artisan');
    expect(ids).not.toContain('npc-ranger');
    expect(ids).toContain('lore-ferry-log');
    expect(ids).toContain('frostveil-basin');
    expect(ids).toContain('frostveil-archive');
    expect(ids).not.toContain('frostveil-observatory');
    expect(ids).toContain('weather-coldwind');
    expect(ids).toContain('weather-saltdust');
    expect(ids).toContain('weather-wetland-night');
    expect(ids).toContain('bond-twin-winds');
    expect(ids).not.toContain('bond-ferry-salt');
  });

  it('unlock merge is idempotent and unread only appears once', () => {
    let journal = createInitialJournal();
    const first = updateJournal(journal, ['region-xinglan', 'region-wetland', 'region-xinglan', 'nope']);
    expect(first.unlockedNow).toEqual(['region-xinglan', 'region-wetland']);
    expect(first.journal.unlocked).toEqual(['region-xinglan', 'region-wetland']);
    expect(first.journal.unread).toEqual(['region-xinglan', 'region-wetland']);
    journal = first.journal;
    const second = updateJournal(journal, ['region-xinglan', 'region-wetland']);
    expect(second.unlockedNow).toEqual([]);
    expect(second.journal).toEqual(journal);
    const read = markJournalRead(journal, 'region-xinglan');
    expect(read.unread).toEqual(['region-wetland']);
    expect(markJournalRead(read, 'missing').unread).toEqual(['region-wetland']);
    const unreadAgain = markJournalUnread(read, ['region-wetland', 'ghost']);
    expect(unreadAgain.unread).toEqual(['region-wetland']);
  });

  it('sanitizes corrupted journal data safely', () => {
    expect(sanitizeJournal(null)).toEqual({ unlocked: [], unread: [] });
    expect(sanitizeJournal({ unlocked: 'bad' })).toEqual({ unlocked: [], unread: [] });
    expect(
      sanitizeJournal({
        unlocked: ['region-xinglan', 'region-xinglan', 42, '__proto__', 'nope'],
        unread: ['region-xinglan', 'nope'],
      }),
    ).toEqual({ unlocked: ['region-xinglan'], unread: ['region-xinglan'] });
  });
});

describe('Phase 11-C cross-region commissions', () => {
  it('defines three commissions with modest fixed rewards and unique ids', () => {
    expect(CROSS_REGION_QUESTS).toHaveLength(3);
    expect(new Set(CROSS_REGION_QUESTS.map((q) => q.id)).size).toBe(3);
    for (const quest of CROSS_REGION_QUESTS) {
      expect(quest.rewardItems.length).toBeLessThanOrEqual(1);
      expect(quest.rewardItems[0]?.count).toBe(1);
      expect(quest.objective.length).toBeGreaterThan(4);
    }
  });

  it('locks commissions until the relevant region is visited', () => {
    const ctx = baseContext({ wetlandVisited: false, frostveilVisited: false });
    const view = getCrossRegionView(createInitialCrossRegion(), ctx);
    expect(view.quests.every((q) => q.status === 'locked')).toBe(true);
    expect(acceptCrossRegion(createInitialCrossRegion(), 'twin-winds', ctx)).toMatchObject({
      ok: false,
      reason: 'locked',
    });
    const wetlandOnly = getCrossRegionView(
      createInitialCrossRegion(),
      baseContext({ wetlandVisited: true, frostveilVisited: false }),
    );
    expect(wetlandOnly.quests.find((q) => q.id === 'twin-winds')?.status).toBe('available');
    expect(wetlandOnly.quests.find((q) => q.id === 'north-road-ledger')?.status).toBe('locked');
  });

  it('accepting is idempotent and survives sanitize/serialization', () => {
    const initial = createInitialCrossRegion();
    const ctx = baseContext();
    const accepted = acceptCrossRegion(initial, 'twin-winds', ctx);
    expect(accepted.ok).toBe(true);
    expect(accepted.crossRegion.accepted).toEqual(['twin-winds']);
    const again = acceptCrossRegion(accepted.crossRegion, 'twin-winds', ctx);
    expect(again.ok).toBe(false);
    expect(again.reason).toBe('already-accepted');
    expect(again.crossRegion).toEqual(accepted.crossRegion);
    expect(sanitizeCrossRegion(JSON.parse(JSON.stringify(accepted.crossRegion)))).toEqual(accepted.crossRegion);
  });

  it('turn-in requires acceptance and paid-out state never pays twice', () => {
    const ctx = baseContext();
    const notAccepted = turnInCrossRegion(createInitialCrossRegion(), 'twin-winds', createInventory(), ctx);
    expect(notAccepted).toMatchObject({ ok: false, reason: 'not-accepted' });
    const accepted = acceptCrossRegion(createInitialCrossRegion(), 'twin-winds', ctx).crossRegion;
    const first = turnInCrossRegion(accepted, 'twin-winds', createInventory(), ctx);
    expect(first.ok).toBe(true);
    expect(first.crossRegion).toEqual({ accepted: [], completed: ['twin-winds'] });
    expect(countItem(first.inventory, 'lamp-oil')).toBe(1);
    expect(first.xpEvent).toBe('cross:twin-winds');
    expect(first.journalId).toBe('bond-twin-winds');
    const second = turnInCrossRegion(first.crossRegion, 'twin-winds', first.inventory, ctx);
    expect(second.ok).toBe(false);
    expect(second.reason).toBe('already-completed');
    expect(second.inventory).toBe(first.inventory);
    expect(countItem(second.inventory, 'lamp-oil')).toBe(1);
    // Even if the legacy/corrupt state lists accepted and completed together, completed wins.
    const corrupted = sanitizeCrossRegion({ accepted: ['twin-winds'], completed: ['twin-winds'] });
    expect(corrupted.accepted).toEqual([]);
    expect(turnInCrossRegion(corrupted, 'twin-winds', second.inventory, ctx).ok).toBe(false);
  });

  it('ferry-salt consumes exactly one sunken sand and one frost salt, and missing materials change nothing', () => {
    const ctx = baseContext();
    const accepted = acceptCrossRegion(createInitialCrossRegion(), 'ferry-salt', ctx).crossRegion;
    const empty = turnInCrossRegion(accepted, 'ferry-salt', createInventory(), ctx);
    expect(empty.ok).toBe(false);
    expect(empty.reason).toBe('requirements');
    expect(countItem(empty.inventory, 'healing-potion')).toBe(0);

    let inv = createInventory();
    inv = addItem(inv, 'sunken-sand', 2).inventory;
    inv = addItem(inv, 'frost-salt', 1).inventory;
    const onlySandInv = addItem(createInventory(), 'sunken-sand', 2).inventory;
    const onlySand = turnInCrossRegion(accepted, 'ferry-salt', onlySandInv, { ...ctx, inventory: onlySandInv });
    expect(onlySand.ok).toBe(false);
    expect(onlySand.reason).toBe('requirements');
    expect(countItem(onlySand.inventory, 'sunken-sand')).toBe(2);

    const done = turnInCrossRegion(accepted, 'ferry-salt', inv, ctx);
    expect(done.ok).toBe(true);
    expect(countItem(done.inventory, 'sunken-sand')).toBe(1);
    expect(countItem(done.inventory, 'frost-salt')).toBe(0);
    expect(countItem(done.inventory, 'healing-potion')).toBe(1);
    expect(done.xpEvent).toBe('cross:ferry-salt');
  });

  it('failed reward grant rolls back materials (full bag leaves inventory untouched)', () => {
    const accepted = acceptCrossRegion(createInitialCrossRegion(), 'twin-winds', baseContext()).crossRegion;
    const full = createInventory();
    for (let i = 0; i < full.slots.length; i += 1) {
      full.slots[i] = { itemId: i % 2 === 0 ? 'sunken-sand' : 'frost-salt', count: 1 };
    }
    const result = turnInCrossRegion(accepted, 'twin-winds', full, baseContext());
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('inventory-full');
    expect(result.inventory).toEqual(full);
    expect(result.crossRegion).toEqual(accepted);
  });

  it('north-road-ledger accepts observatory lit, reward claimed or mirror solved', () => {
    const accepted = acceptCrossRegion(createInitialCrossRegion(), 'north-road-ledger', baseContext()).crossRegion;
    for (const key of ['frostveilObservatoryLit', 'frostveilRewardClaimed', 'frostveilMirrorSolved'] as const) {
      const done = turnInCrossRegion(accepted, 'north-road-ledger', createInventory(), baseContext({ [key]: true }));
      expect(done.ok).toBe(true);
      expect(countItem(done.inventory, 'frost-salt-tonic')).toBe(1);
    }
    expect(turnInCrossRegion(accepted, 'north-road-ledger', createInventory(), baseContext()).ok).toBe(false);
  });

  it('view derives ready/completed and sanitizes malicious lists', () => {
    const accepted = acceptCrossRegion(createInitialCrossRegion(), 'twin-winds', baseContext()).crossRegion;
    const view = getCrossRegionView(accepted, baseContext());
    expect(view.quests.find((q) => q.id === 'twin-winds')?.status).toBe('ready');
    expect(view.readyCount).toBe(1);
    expect(sanitizeCrossRegion({ accepted: ['twin-winds', 'x', 7], completed: ['ferry-salt', 'ferry-salt'] })).toEqual({
      accepted: ['twin-winds'],
      completed: ['ferry-salt'],
    });
    expect(sanitizeCrossRegion('oops')).toEqual({ accepted: [], completed: [] });
  });
});

describe('Phase 11-C tutorial hints', () => {
  it('catalog has unique ids and short copy', () => {
    expect(new Set(TUTORIAL_HINT_IDS).size).toBe(TUTORIAL_HINT_IDS.length);
    expect(TUTORIAL_HINTS.length).toBeGreaterThanOrEqual(8);
    for (const hint of TUTORIAL_HINTS) {
      expect(hint.title.length).toBeLessThanOrEqual(16);
      expect(hint.text.length).toBeGreaterThan(8);
      expect(hint.keyHint.length).toBeGreaterThan(0);
    }
  });

  it('legacy saves mark every hint seen; fresh saves start empty and enabled', () => {
    const legacy = sanitizeTutorial(undefined, true);
    expect(legacy.enabled).toBe(true);
    expect(allTutorialHintsSeen(legacy)).toBe(true);
    expect(sanitizeTutorial(null, true).seen).toEqual([...TUTORIAL_HINT_IDS]);
    const fresh = sanitizeTutorial(undefined, false);
    expect(fresh).toEqual({ seen: [], enabled: true });
    expect(sanitizeTutorial({ seen: ['move', 'move', 'bogus'], enabled: false })).toEqual({
      seen: ['move'],
      enabled: false,
    });
  });

  it('mark seen is idempotent and unknown ids are ignored', () => {
    const once = markTutorialSeen(createInitialTutorial(), 'move');
    expect(once.seen).toEqual(['move']);
    expect(markTutorialSeen(once, 'move')).toEqual(once);
    expect(markTutorialSeen(once, 'not-a-hint')).toEqual(once);
    expect(setTutorialEnabled(once, false)).toEqual({ seen: ['move'], enabled: false });
  });

  it('each hint condition triggers from its real gameplay signal', () => {
    expect(tutorialHintCondition('move', createTutorialContext({ elapsed: 1.2 }))).toBe(true);
    expect(tutorialHintCondition('move', createTutorialContext({ elapsed: 0.5 }))).toBe(false);
    expect(tutorialHintCondition('interact', createTutorialContext({ anyPrompt: true }))).toBe(true);
    expect(tutorialHintCondition('gather', createTutorialContext({ promptKind: 'resource' }))).toBe(true);
    expect(tutorialHintCondition('gather', createTutorialContext({ gatheredCount: 1 }))).toBe(true);
    expect(tutorialHintCondition('combat', createTutorialContext({ hasAttacked: true }))).toBe(true);
    expect(tutorialHintCondition('inventory', createTutorialContext({ inventoryOpened: true }))).toBe(true);
    expect(tutorialHintCondition('craft', createTutorialContext({ promptKind: 'workbench' }))).toBe(true);
    expect(tutorialHintCondition('npc', createTutorialContext({ promptKind: 'npc' }))).toBe(true);
    expect(tutorialHintCondition('map', createTutorialContext({ elapsed: 12 }))).toBe(true);
    expect(tutorialHintCondition('journal', createTutorialContext({ elapsed: 14, journalUnlockedCount: 1 }))).toBe(true);
    expect(tutorialHintCondition('journal', createTutorialContext({ elapsed: 13, journalUnlockedCount: 1 }))).toBe(false);
  });

  it('picks only one unseen hint and respects disable, active hint and cooldown', () => {
    const ctx = createTutorialContext({ elapsed: 20, anyPrompt: true, journalUnlockedCount: 2 });
    const tutorial = createInitialTutorial();
    const first = pickTutorialHint(tutorial, ctx, null, 0);
    expect(first?.id).toBe('move');
    expect(pickTutorialHint(tutorial, ctx, 'move', 0)).toBeNull();
    expect(pickTutorialHint(tutorial, ctx, null, 0.5)).toBeNull();
    expect(pickTutorialHint(setTutorialEnabled(tutorial, false), ctx, null, 0)).toBeNull();
    const afterMove = markTutorialSeen(tutorial, 'move');
    expect(pickTutorialHint(afterMove, ctx, null, 0)?.id).toBe('interact');
    const allButMap = { seen: TUTORIAL_HINT_IDS.filter((id) => id !== 'map'), enabled: true };
    expect(pickTutorialHint(allButMap, ctx, null, 0)?.id).toBe('map');
    expect(pickTutorialHint(sanitizeTutorial(undefined, true), ctx, null, 0)).toBeNull();
  });
});

describe('Phase 11-B device profile', () => {
  const strong = {
    webgl2: true,
    renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 5060 Laptop GPU (0x00002D58) Direct3D11 vs_5_0 ps_5_0, D3D11)',
    dpr: 1,
    viewportWidth: 1920,
    viewportHeight: 1080,
    deviceMemoryGb: 16,
    hardwareConcurrency: 32,
    pointerCoarse: false,
  };

  it('recommends high for a strong discrete GPU with sufficient CPU/RAM', () => {
    const profile = assessDeviceProfile(strong);
    expect(profile.tier).toBe('high');
    expect(profile.recommended).toBe('high');
    expect(profile.confidence).toBe('high');
    expect(profile.unavailable.vram).toBe(true);
    expect(profile.unavailable.gpuModel).toBe(false);
    expect(profile.recommendationText).toContain('高画质');
  });

  it('recommends low for software renderers, coarse pointers or small screens', () => {
    expect(assessDeviceProfile({ ...strong, renderer: 'Google SwiftShader' }).tier).toBe('low');
    expect(assessDeviceProfile({ ...strong, renderer: 'llvmpipe (LLVM 15.0.7, 256 bits)' }).recommended).toBe('low');
    expect(assessDeviceProfile({ ...strong, pointerCoarse: true }).recommended).toBe('low');
    expect(assessDeviceProfile({ ...strong, viewportWidth: 390, viewportHeight: 844 }).recommended).toBe('low');
    expect(assessDeviceProfile({ ...strong, deviceMemoryGb: 4 }).recommended).toBe('low');
    expect(assessDeviceProfile({ ...strong, webgl2: false }).recommended).toBe('low');
  });

  it('recommends standard for integrated GPUs, low cores or unknown hardware (safe default)', () => {
    expect(
      assessDeviceProfile({ ...strong, renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 630, OpenGL 4.5)' }).recommended,
    ).toBe('standard');
    expect(assessDeviceProfile({ ...strong, hardwareConcurrency: 4 }).recommended).toBe('standard');
    expect(assessDeviceProfile({ webgl2: true }).recommended).toBe('standard');
    const unknown = assessDeviceProfile({ webgl2: true });
    expect(unknown.confidence).toBe('low');
    expect(unknown.unavailable.gpuModel).toBe(true);
    expect(unknown.unavailable.deviceMemory).toBe(true);
    expect(unknown.unavailable.vram).toBe(true);
    expect(unknown.reasons.join(' ')).toContain('安全默认');
  });

  it('normalizes junk fields to null instead of guessing', () => {
    const signals = normalizeDeviceSignals({
      webgl2: null,
      renderer: '   ',
      dpr: Number.NaN,
      viewportWidth: -5,
      deviceMemoryGb: Number.POSITIVE_INFINITY,
      hardwareConcurrency: null,
      pointerCoarse: null,
    });
    expect(signals.renderer).toBeNull();
    expect(signals.dpr).toBeNull();
    expect(signals.viewportWidth).toBe(1);
    expect(signals.deviceMemoryGb).toBeNull();
    expect(signals.pointerCoarse).toBeNull();
  });

  it('never overwrites an explicit saved preference', () => {
    expect(hasSavedQualityPreference()).toBe(false);
    expect(shouldApplyRecommendedQuality()).toBe(true);
  });
});

describe('Phase 11 save compatibility (still v6, additive slices)', () => {
  const minimalSave = () =>
    createSaveGame({
      player: { x: 0, y: 2, z: 30, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: { activatedBeacons: [], gateCompleted: false },
      stats: { playTime: 1, distanceTraveled: 0 },
      settings: { soundEnabled: true },
      worldTime: { day: 2, minuteOfDay: 600, timeScale: 1 },
      daily: createInitialDaily(2),
      savedAt: '2026-12-30T00:00:00.000Z',
    });

  it('keeps SAVE_VERSION at 6 and defaults new slices for brand-new saves', () => {
    const save = minimalSave();
    expect(SAVE_VERSION).toBe(6);
    expect(save.journal).toEqual({ unlocked: [], unread: [] });
    expect(save.crossRegion).toEqual({ accepted: [], completed: [] });
    expect(save.tutorial).toEqual({ seen: [], enabled: true });
  });

  it('legacy v6 save without the new keys loads with defaults and tutorial already seen', () => {
    const save = minimalSave();
    const raw = JSON.parse(JSON.stringify(save)) as Record<string, unknown>;
    delete raw.journal;
    delete raw.crossRegion;
    delete raw.tutorial;
    const parsed = parseSaveGame(raw, 1_800_000_000_000);
    expect(parsed).not.toBeNull();
    expect(parsed!.version).toBe(6);
    expect(parsed!.journal).toEqual({ unlocked: [], unread: [] });
    expect(parsed!.crossRegion).toEqual({ accepted: [], completed: [] });
    expect(parsed!.tutorial.enabled).toBe(true);
    expect(parsed!.tutorial.seen).toEqual([...TUTORIAL_HINT_IDS]);
    // Existing progress untouched.
    expect(parsed!.progress).toEqual({ activatedBeacons: [], gateCompleted: false });
    expect(parsed!.worldTime.day).toBe(2);
  });

  it('corrupted new fields are sanitized without losing existing progress', () => {
    const save = minimalSave();
    const raw = JSON.parse(JSON.stringify(save)) as Record<string, unknown>;
    raw.journal = { unlocked: ['region-xinglan', 'bogus', 9], unread: ['not-real'] };
    raw.crossRegion = { accepted: 'bad', completed: ['twin-winds', 'twin-winds', 'x'] };
    raw.tutorial = { seen: ['move', 'bogus'], enabled: 'yes' };
    const parsed = parseSaveGame(raw, 1_800_000_000_000)!;
    expect(parsed.journal).toEqual({ unlocked: ['region-xinglan'], unread: [] });
    expect(parsed.crossRegion).toEqual({ accepted: [], completed: ['twin-winds'] });
    expect(parsed.tutorial).toEqual({ seen: ['move'], enabled: true });
    expect(parsed.progress.gateCompleted).toBe(false);
  });

  it('round-trips new slices through JSON and state saveFromState', () => {
    const save = minimalSave();
    save.journal = { unlocked: ['region-xinglan', 'bond-twin-winds'], unread: ['bond-twin-winds'] };
    save.crossRegion = { accepted: ['ferry-salt'], completed: ['twin-winds'] };
    save.tutorial = { seen: ['move', 'interact'], enabled: false };
    const parsed = parseSaveGame(JSON.parse(JSON.stringify(save)), 1_800_000_000_000)!;
    expect(parsed.journal).toEqual(save.journal);
    expect(parsed.crossRegion).toEqual(save.crossRegion);
    expect(parsed.tutorial).toEqual(save.tutorial);

    const store = createGameStateStore(parsed);
    const state = store.getState();
    expect(state.journal).toEqual(save.journal);
    expect(state.crossRegion).toEqual(save.crossRegion);
    expect(state.tutorial).toEqual(save.tutorial);
    const resaved = saveFromState(state, {
      player: { x: 0, y: 2, z: 30, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      savedAt: '2026-12-30T01:00:00.000Z',
    });
    expect(resaved.journal).toEqual(save.journal);
    expect(resaved.crossRegion).toEqual(save.crossRegion);
    expect(resaved.tutorial).toEqual(save.tutorial);
    expect(resaved.version).toBe(6);
  });

  it('fresh state carries empty new slices and valid base fields', () => {
    const state = createInitialGameState();
    expect(state.journal).toEqual({ unlocked: [], unread: [] });
    expect(state.crossRegion).toEqual({ accepted: [], completed: [] });
    expect(state.tutorial).toEqual({ seen: [], enabled: true });
    expect(state.frostveil.visited).toBe(false);
    expect(createInitialProficiency().claimedEvents).toEqual([]);
  });
});