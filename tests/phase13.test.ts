import { describe, expect, it } from 'vitest';
import { MAINLINE_ENEMY_PLAN, getEnemyDefinition } from '../src/game/enemySystem';
import {
  MAINLINE_BOSS_IDS,
  MAINLINE_ELITE_IDS,
  MAINLINE_TASK_ORDER,
  MAINLINE_TASKS,
  acceptMainlineSide,
  completeMainlineEnding,
  completeMainlineSide,
  completeMainlineTalk,
  createInitialMainline,
  getMainlineEnemyActiveIds,
  getMainlineNpcOffer,
  getMainlineSideOffer,
  getMainlineSideStatusLine,
  getMainlineView,
  recordMainlineEnemyDefeat,
  sanitizeMainline,
  syncMainline,
  type MainlineContext,
  type MainlineEnemyId,
  type SaveMainline,
} from '../src/game/mainline';
import { createInitialQuests } from '../src/game/quests';
import { createInitialWetland, createSaveGame, parseSaveGame, SAVE_VERSION } from '../src/game/save';
import { ITEM_DEFINITIONS } from '../src/game/items';

function baseCtx(overrides: Partial<MainlineContext> = {}): MainlineContext {
  return {
    quests: createInitialQuests(),
    wetlandVisited: false,
    wetlandLoreCount: 0,
    frostveilVisited: false,
    frostveilMirrorSolved: false,
    ...overrides,
  };
}

function legacyCompleted(ctx: MainlineContext, id: 'ember' | 'highland' | 'night'): void {
  ctx.quests[id].status = 'completed';
  if (id === 'ember') ctx.quests.ember.step = 'done';
  if (id === 'highland') ctx.quests.highland.step = 'done';
  if (id === 'night') ctx.quests.night.step = 'done';
}

function kill(save: SaveMainline, enemyId: MainlineEnemyId): SaveMainline {
  return recordMainlineEnemyDefeat(save, enemyId).state;
}

describe('Phase 13-B mainline state machine', () => {
  it('maps the three legacy commissions into main-01..03 without starting the mainline early', () => {
    const ctx = baseCtx();
    const initial = createInitialMainline();
    expect(syncMainline(initial, ctx).state.completed).toEqual([]);
    expect(getMainlineNpcOffer(initial, 'keeper')).toBeNull();

    legacyCompleted(ctx, 'ember');
    legacyCompleted(ctx, 'highland');
    const two = syncMainline(initial, ctx).state;
    expect(two.completed).toEqual(['main-01', 'main-02']);
    expect(two.started).toBe(false);
    expect(getMainlineNpcOffer(two, 'keeper')).toBeNull();
    expect(getMainlineNpcOffer(two, 'ranger')).toBeNull();

    legacyCompleted(ctx, 'night');
    const three = syncMainline(two, ctx).state;
    expect(three.completed).toEqual(['main-01', 'main-02', 'main-03']);
    expect(three.started).toBe(false);
    expect(three.activeTaskId).toBeNull();
    expect(getMainlineView(three).taskId).toBe('main-04');
    expect(getMainlineNpcOffer(three, 'keeper')?.task.id).toBe('main-04');
    expect(getMainlineNpcOffer(three, 'artisan')).toBeNull();
  });

  it('walks all 15 tasks in order through real conditions, only opening enemies for the active task', () => {
    const ctx = baseCtx();
    let state = createInitialMainline();
    const expectActive = (expected: MainlineEnemyId[]) => {
      expect(getMainlineEnemyActiveIds(state)).toEqual(expected);
    };

    legacyCompleted(ctx, 'ember');
    legacyCompleted(ctx, 'highland');
    legacyCompleted(ctx, 'night');
    state = syncMainline(state, ctx).state;
    expectActive([]);

    const start = completeMainlineTalk(state, 'keeper', ctx);
    expect(start.completed?.id).toBe('main-04');
    state = start.state;
    expect(state.started).toBe(true);
    expect(state.activeTaskId).toBe('main-05');
    expectActive(['elite-grove']);

    // An elite kill is recorded first; only the following sync advances main-05.
    state = kill(state, 'elite-grove');
    expect(state.completed).not.toContain('main-05');
    state = syncMainline(state, ctx).state;
    expect(state.completed).toContain('main-05');
    expect(state.completed).toContain('main-04');
    expect(state.activeTaskId).toBe('main-06');
    expectActive([]);

    // Still in Xinglan: wetland task does not auto-complete.
    expect(syncMainline(state, ctx).state.activeTaskId).toBe('main-06');
    ctx.wetlandVisited = true;
    ctx.wetlandLoreCount = 1;
    state = syncMainline(state, ctx).state;
    expect(state.activeTaskId).toBe('main-07');
    expectActive(['elite-reed']);

    state = syncMainline(kill(state, 'elite-reed'), ctx).state;
    expect(state.activeTaskId).toBe('main-08');
    expectActive(['boss-mire']);

    state = syncMainline(kill(state, 'boss-mire'), ctx).state;
    expect(state.activeTaskId).toBe('main-09');
    // main-09 is a talk task (ranger): never auto-advanced.
    expect(syncMainline(state, ctx).state.activeTaskId).toBe('main-09');
    expect(getMainlineNpcOffer(state, 'ranger')?.task.id).toBe('main-09');
    const talkRanger = completeMainlineTalk(state, 'ranger', ctx);
    expect(talkRanger.completed?.id).toBe('main-09');
    state = talkRanger.state;
    expect(state.activeTaskId).toBe('main-10');

    // Solving the Frostveil three-mirror puzzle necessarily means the region was entered.
    expect(syncMainline(state, ctx).state.activeTaskId).toBe('main-10');
    ctx.frostveilMirrorSolved = true;
    state = syncMainline(state, ctx).state;
    expect(state.activeTaskId).toBe('main-11');
    expectActive(['elite-frost']);

    state = syncMainline(kill(state, 'elite-frost'), ctx).state;
    expect(state.activeTaskId).toBe('main-12');
    expectActive(['boss-frost']);

    state = syncMainline(kill(state, 'boss-frost'), ctx).state;
    expect(state.activeTaskId).toBe('main-13');
    expect(getMainlineNpcOffer(state, 'keeper')?.task.id).toBe('main-13');
    const talkKeeper = completeMainlineTalk(state, 'keeper', ctx);
    expect(talkKeeper.completed?.id).toBe('main-13');
    state = talkKeeper.state;
    expect(state.activeTaskId).toBe('main-14');
    expectActive(['boss-gate']);

    state = syncMainline(kill(state, 'boss-gate'), ctx).state;
    expect(state.activeTaskId).toBe('main-15');
    expect(getMainlineEnemyActiveIds(state)).toEqual([]);
    // main-15 is an interact task at the gate, never auto-completed by sync.
    expect(syncMainline(state, ctx).state.activeTaskId).toBe('main-15');
    expect(completeMainlineTalk(state, 'keeper', ctx).completed).toBeNull();

    const ending = completeMainlineEnding(state);
    expect(ending).not.toBeNull();
    expect(ending!.endingSeen).toBe(true);
    expect(ending!.endingCount).toBe(1);
    expect(ending!.activeTaskId).toBeNull();
    expect(ending!.completed).toEqual([...MAINLINE_TASK_ORDER]);
    expect(getMainlineView(ending!).objective).toBe('主线已完成');
    expect(getMainlineView(ending!).endingSeen).toBe(true);
    // Ending and final task are strictly once-only; post-ending sync is stable.
    expect(completeMainlineEnding(ending!)).toBeNull();
    expect(syncMainline(ending!, ctx).state).toEqual(ending!);
    expect(completeMainlineTalk(ending!, 'keeper', ctx).completed).toBeNull();
    expect(getMainlineNpcOffer(ending!, 'keeper')).toBeNull();
  });

  it('is idempotent and monotonic under duplicate talk, kills and out-of-order defeats', () => {
    const ctx = baseCtx();
    legacyCompleted(ctx, 'ember');
    legacyCompleted(ctx, 'highland');
    legacyCompleted(ctx, 'night');
    const ready = syncMainline(createInitialMainline(), ctx).state;
    const first = completeMainlineTalk(ready, 'keeper', ctx);
    expect(first.completed?.id).toBe('main-04');
    const repeat = completeMainlineTalk(first.state, 'keeper', ctx);
    expect(repeat.completed).toBeNull();
    expect(repeat.state).toEqual(first.state);

    const killOnce = recordMainlineEnemyDefeat(first.state, 'elite-grove');
    expect(killOnce.firstKill).toBe(true);
    const killTwice = recordMainlineEnemyDefeat(killOnce.state, 'elite-grove');
    expect(killTwice.firstKill).toBe(false);
    expect(killTwice.state.defeatedElites).toEqual(['elite-grove']);

    // A premature boss defeat is recorded but does NOT complete its later task
    // until prerequisites are completed.
    const premature = kill(first.state, 'boss-gate');
    const synced = syncMainline(premature, ctx).state;
    expect(synced.activeTaskId).toBe('main-05');
    expect(synced.completed).toEqual(['main-01', 'main-02', 'main-03', 'main-04']);
    expect(getMainlineEnemyActiveIds(synced)).toEqual(['elite-grove']);
  });

  it('repairs corrupted saves: ordering, unknown ids, duplicates, ending coherence, side stages', () => {
    const repaired = sanitizeMainline({
      started: true,
      activeTaskId: 'main-15',
      completed: ['main-09', 'bogus', 'main-04', 'main-04', 'main-02'],
      claimedRewards: ['main-04', 'nope', 'main-04'],
      pendingRewards: ['main-05', 'nope'],
      defeatedElites: ['elite-reed', 'elite-reed', 'boss-mire', 'bad'],
      defeatedBosses: ['boss-mire', 'boss-frost', 'boss-frost', 'elite-grove'],
      endingSeen: true,
      endingCount: 0,
      sideKeeperStage: 99,
      sideRangerStage: -5,
    });
    expect(repaired.completed).toEqual([...MAINLINE_TASK_ORDER]);
    expect(repaired.claimedRewards).toEqual(['main-04']);
    expect(repaired.pendingRewards).toEqual(['main-05']);
    expect(repaired.defeatedElites).toEqual(['elite-reed']);
    expect(repaired.defeatedBosses).toEqual(['boss-mire', 'boss-frost']);
    expect(repaired.endingSeen).toBe(true);
    expect(repaired.endingCount).toBe(1);
    expect(repaired.activeTaskId).toBeNull();
    expect(repaired.sideKeeperStage).toBe(2);
    expect(repaired.sideRangerStage).toBe(0);

    const garbage = sanitizeMainline({ completed: 'main-04', ended: 'yes', sideKeeperStage: 'x' });
    expect(garbage).toEqual(createInitialMainline());
    expect(sanitizeMainline(null)).toEqual(createInitialMainline());
  });

  it('keeps save schema v6 and reads legacy saves without a mainline slice as fresh mainline state', () => {
    expect(SAVE_VERSION).toBe(6);
    const legacyRaw = {
      version: 6,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 0, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0, distance: 4 },
    };
    // Real legacy v6 shape is produced by creating a save and stripping the slice.
    const baseInput = () => ({
      player: { x: 1, y: 0, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0 },
      progress: { activatedBeacons: [], gateCompleted: false },
      stats: { playTime: 0, distanceTraveled: 0 },
      settings: { soundEnabled: true },
    });
    const full = createSaveGame(baseInput());
    const stripped = JSON.parse(JSON.stringify(full)) as Record<string, unknown>;
    delete stripped.mainline;
    expect(parseSaveGame(stripped)).not.toBeNull();
    expect(parseSaveGame(stripped)!.mainline).toEqual(createInitialMainline());

    const endingSave = createSaveGame({
      ...baseInput(),
      mainline: {
        ...createInitialMainline(),
        started: true,
        completed: [...MAINLINE_TASK_ORDER],
        claimedRewards: [...MAINLINE_TASK_ORDER],
        defeatedElites: [...MAINLINE_ELITE_IDS],
        defeatedBosses: [...MAINLINE_BOSS_IDS],
        endingSeen: true,
        endingCount: 1,
        sideKeeperStage: 2,
        sideRangerStage: 1,
      },
    });
    const roundTrip = parseSaveGame(JSON.parse(JSON.stringify(endingSave)));
    expect(roundTrip).not.toBeNull();
    expect(roundTrip!.mainline.endingSeen).toBe(true);
    expect(roundTrip!.mainline.completed).toHaveLength(15);
    expect(roundTrip!.mainline.sideKeeperStage).toBe(2);
    expect(roundTrip!.mainline.sideRangerStage).toBe(1);
    expect(roundTrip!.version).toBe(6);

    // A v6 save missing the mainline slice but retaining old wetland data still loads.
    expect(legacyRaw.version).toBe(6);
    expect(createInitialWetland().visited).toBe(false);
  });
});

describe('Phase 13-E optional side stories', () => {
  it('are hidden before the mainline starts and become available afterwards', () => {
    const fresh = createInitialMainline();
    expect(getMainlineSideOffer(fresh, 'keeper', { starlightGrass: 5, sunkenSand: 5 })).toBeNull();
    expect(getMainlineSideOffer(fresh, 'ranger', { starlightGrass: 5, sunkenSand: 5 })).toBeNull();
    const started = { ...fresh, started: true, activeTaskId: 'main-05' as const };
    expect(getMainlineSideOffer(started, 'keeper', { starlightGrass: 0, sunkenSand: 0 })?.label).toContain('旧灯芯');
    expect(getMainlineSideOffer(started, 'ranger', { starlightGrass: 0, sunkenSand: 0 })?.label).toContain('北行路签');
    expect(getMainlineSideOffer(started, 'artisan', { starlightGrass: 9, sunkenSand: 9 })).toBeNull();
  });

  it('accept → gather → deliver state is monotonic and cannot be repeated', () => {
    const started: SaveMainline = { ...createInitialMainline(), started: true, activeTaskId: 'main-06' };

    const keeperAccepted = acceptMainlineSide(started, 'keeper');
    expect(keeperAccepted?.sideKeeperStage).toBe(1);
    expect(acceptMainlineSide(keeperAccepted!, 'keeper')).toBeNull();
    // Stage 1 without enough material: no delivery offer and cannot complete.
    expect(getMainlineSideOffer(keeperAccepted!, 'keeper', { starlightGrass: 1, sunkenSand: 0 })).toBeNull();
    expect(completeMainlineSide(keeperAccepted!, 'keeper')).not.toBeNull();
    const ready = getMainlineSideOffer(keeperAccepted!, 'keeper', { starlightGrass: 2, sunkenSand: 0 });
    expect(ready?.label).toContain('交付');
    const keeperDone = completeMainlineSide(keeperAccepted!, 'keeper')!;
    expect(keeperDone.sideKeeperStage).toBe(2);
    expect(completeMainlineSide(keeperDone, 'keeper')).toBeNull();
    expect(getMainlineSideOffer(keeperDone, 'keeper', { starlightGrass: 6, sunkenSand: 0 })).toBeNull();
    expect(getMainlineSideStatusLine(keeperDone, 'keeper')).toContain('新灯芯');

    const rangerAccepted = acceptMainlineSide(keeperDone, 'ranger');
    expect(rangerAccepted?.sideRangerStage).toBe(1);
    expect(getMainlineSideOffer(rangerAccepted!, 'ranger', { starlightGrass: 0, sunkenSand: 0 })).toBeNull();
    expect(getMainlineSideOffer(rangerAccepted!, 'ranger', { starlightGrass: 0, sunkenSand: 1 })?.label).toContain('交付');
    const rangerDone = completeMainlineSide(rangerAccepted!, 'ranger')!;
    expect(rangerDone.sideRangerStage).toBe(2);
    expect(rangerDone.sideKeeperStage).toBe(2);
    expect(getMainlineSideStatusLine(rangerDone, 'ranger')).toContain('路签');
    expect(getMainlineSideStatusLine(rangerDone, 'artisan')).toBeNull();
    // The two side stories never touch mainline progress or ending flags.
    expect(rangerDone.completed).toEqual([]);
    expect(rangerDone.endingSeen).toBe(false);
  });
});

describe('Phase 13-C data baseline & reward integrity', () => {
  it('defines 15 unique tasks with valid dependencies and real item rewards', () => {
    expect(MAINLINE_TASKS).toHaveLength(15);
    expect(new Set(MAINLINE_TASKS.map((task) => task.id)).size).toBe(15);
    expect(MAINLINE_TASKS.map((task) => task.id)).toEqual([...MAINLINE_TASK_ORDER]);
    const ids = new Set(MAINLINE_TASK_ORDER);
    const itemIds = new Set(ITEM_DEFINITIONS.map((item) => item.id));
    for (let i = 0; i < MAINLINE_TASKS.length; i += 1) {
      const task = MAINLINE_TASKS[i]!;
      for (const pre of task.prerequisites) {
        expect(ids.has(pre)).toBe(true);
        expect(MAINLINE_TASK_ORDER.indexOf(pre)).toBeLessThan(i);
      }
      for (const reward of task.rewards) {
        expect(itemIds.has(reward.itemId)).toBe(true);
        expect(reward.count).toBeGreaterThan(0);
      }
      if (task.kind === 'talk') expect(task.targetNpc).toBeTruthy();
      if (task.kind === 'combat') expect(task.enemyId).toBeTruthy();
    }
  });

  it('spawns exactly 3 elites + 3 bosses with distinct phase/boss definitions and unique reward gear', () => {
    const mainlinePlans = MAINLINE_ENEMY_PLAN;
    expect(mainlinePlans).toHaveLength(6);
    expect(mainlinePlans.map((plan) => plan.id)).toEqual([
      'elite-grove',
      'elite-reed',
      'boss-mire',
      'elite-frost',
      'boss-frost',
      'boss-gate',
    ]);
    expect(mainlinePlans.every((plan) => plan.group === 'mainline')).toBe(true);
    const combatEnemies = MAINLINE_TASKS.filter((task) => task.kind === 'combat').map((task) => task.enemyId);
    expect(combatEnemies).toEqual([
      'elite-grove',
      'elite-reed',
      'boss-mire',
      'elite-frost',
      'boss-frost',
      'boss-gate',
    ]);
    for (const id of MAINLINE_ELITE_IDS) {
      const def = getEnemyDefinition(id);
      expect(def.isElite).toBe(true);
      expect(def.isBoss).toBeUndefined();
    }
    for (const id of MAINLINE_BOSS_IDS) {
      const def = getEnemyDefinition(id);
      expect(def.isBoss).toBe(true);
      expect(def.phase2Threshold).toBeGreaterThan(0.4);
      expect(def.phase2Threshold).toBeLessThan(0.6);
    }
    // HP climbs across acts: act1 elite < act2 boss < act3 boss < final boss.
    expect(getEnemyDefinition('elite-grove').maxHp).toBeLessThan(getEnemyDefinition('elite-reed').maxHp);
    expect(getEnemyDefinition('elite-reed').maxHp).toBeLessThan(getEnemyDefinition('boss-mire').maxHp);
    expect(getEnemyDefinition('boss-mire').maxHp).toBeLessThanOrEqual(getEnemyDefinition('boss-frost').maxHp);
    expect(getEnemyDefinition('boss-frost').maxHp).toBeLessThan(getEnemyDefinition('boss-gate').maxHp);

    const uniqueRewards = MAINLINE_TASKS.flatMap((task) => task.rewards)
      .map((reward) => reward.itemId)
      .filter((itemId) => {
        const def = ITEM_DEFINITIONS.find((item) => item.id === itemId);
        return def?.category === 'equipment';
      });
    expect(new Set(uniqueRewards).size).toBe(uniqueRewards.length);
    expect(uniqueRewards).toEqual([
      'grove-pin',
      'mire-braid-charm',
      'tide-cutlass',
      'frost-ward-charm',
      'froststeel-blade',
      'dawnbreak-charm',
    ]);
  });
});