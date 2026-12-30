import { describe, expect, it } from 'vitest';
import { createInitialProgress } from '../src/game/progression';
import {
  INVENTORY_CAPACITY,
  addItem,
  createInventory,
  equipFromSlot,
} from '../src/game/inventory';
import {
  SAVE_VERSION,
  createInitialWetland,
  createSaveGame,
  migrateSaveGame,
  parseSaveGame,
} from '../src/game/save';
import { MAX_LANTERN_OIL_MS, MAX_RESOURCE_RESPAWN_MS } from '../src/game/lifeData';
import {
  DAILY_REPEAT_XP_CAP,
  PROFICIENCY_MAX_XP,
  createInitialProficiency,
} from '../src/game/proficiency';

const makeSave = () => {
  const inventory = createInventory();
  const withItems = addItem(addItem(inventory, 'starlight-grass', 3).inventory, 'lamp-oil', 1).inventory;
  return createSaveGame({
    player: { x: 4, y: 2.5, z: 12, yaw: 0.5 },
    camera: { yaw: 0.25, pitch: -0.2 },
    progress: { activatedBeacons: ['grove'], gateCompleted: false },
    stats: { playTime: 42, distanceTraveled: 12.5 },
    settings: { soundEnabled: true },
    combat: {
      playerHp: 87,
      maxHp: 120,
      defeatedEnemies: ['marauder-1'],
      enemiesDefeated: 1,
    },
    world: { flags: { campCleared: false, gateAwakened: true } },
    inventory: { ...withItems, equipment: { weapon: null, charm: 'ward-charm' } },
    life: {
      depletedNodes: { 'herb-1': 1_800_000_020_000 },
      lanternOilUntil: 0,
      restCount: 2,
      crafts: 3,
      totalGathered: 7,
    },
    savedAt: '2026-12-29T05:00:00.000Z',
  });
};

describe('save data codec', () => {
  it('round-trips a valid v6 save including inventory, life and proficiency slices', () => {
    const save = makeSave();
    const parsed = parseSaveGame(JSON.parse(JSON.stringify(save)), 1_800_000_000_000);

    expect(parsed).toEqual(save);
    expect(SAVE_VERSION).toBe(6);
    expect(parsed!.inventory.slots[0]).toEqual({ itemId: 'starlight-grass', count: 3 });
    expect(parsed!.inventory.equipment).toEqual({ weapon: null, charm: 'ward-charm' });
    expect(parsed!.life.restCount).toBe(2);
    expect(parsed!.life.crafts).toBe(3);
    expect(parsed!.proficiency).toEqual(createInitialProficiency());
  });

  it('rejects unsupported versions and malformed input', () => {
    expect(parseSaveGame(null)).toBeNull();
    expect(parseSaveGame({ version: SAVE_VERSION + 1 })).toBeNull();
    expect(parseSaveGame({ version: SAVE_VERSION, player: {} })).toBeNull();
  });

  it('filters duplicate or unknown beacon ids and clamps values', () => {
    const parsed = parseSaveGame({
      version: SAVE_VERSION,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 999, y: -100, z: -999, yaw: 1 },
      camera: { yaw: 2, pitch: 99 },
      progress: { activatedBeacons: ['grove', 'grove', 'fake'], gateCompleted: true },
      stats: { playTime: -3, distanceTraveled: 5 },
      settings: { soundEnabled: false },
    });

    expect(parsed).not.toBeNull();
    // Phase 08-C adds the northern Frostveil rectangle; after box clamping
    // (74, −192) is projected onto the north-west? eastern edge: x=56−0.42, z=−192+0.42.
    expect(parsed!.player.x).toBeCloseTo(56 - 0.42, 4);
    expect(parsed!.player.z).toBeCloseTo(-192 + 0.42, 4);
    expect(parsed!.frostveil).toEqual({
      visited: false,
      gateClue: false,
      basinClue: false,
      ridgeClue: false,
      observatoryLit: false,
      rewardClaimed: false,
      saltArchiveStage: 0,
      windVowStage: 0,
      mirrorA: 0,
      mirrorB: 0,
      mirrorC: 0,
      mirrorSolved: false,
      mirrorRewardClaimed: false,
    });
    expect(parsed!.camera.pitch).toBe(0.92);
    expect(parsed!.progress.activatedBeacons).toEqual(['grove']);
    expect(parsed!.progress.gateCompleted).toBe(false);
    expect(parsed!.stats.playTime).toBe(0);
    expect(parsed!.settings.soundEnabled).toBe(false);
    expect(parsed!.combat.playerHp).toBe(120);
    expect(parsed!.combat.defeatedEnemies).toEqual([]);
    expect(parsed!.world.flags).toEqual({});
    expect(parsed!.inventory.slots.every((slot) => slot === null)).toBe(true);
    expect(parsed!.inventory.capacity).toBe(INVENTORY_CAPACITY);
    expect(parsed!.life).toEqual({ depletedNodes: {}, lanternOilUntil: 0, restCount: 0, crafts: 0, totalGathered: 0 });
  });

  it('handles an empty initial progress object', () => {
    const parsed = parseSaveGame({
      version: SAVE_VERSION,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: -0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 0, distanceTraveled: 0 },
      settings: { soundEnabled: true },
    });

    expect(parsed?.progress.activatedBeacons).toEqual([]);
    expect(parsed?.progress.gateCompleted).toBe(false);
  });

  it('sanitizes combat and world slices', () => {
    const parsed = parseSaveGame({
      version: SAVE_VERSION,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      combat: {
        playerHp: 9999,
        maxHp: 100,
        defeatedEnemies: ['marauder-1', 'marauder-1', 'bad id!', 42],
        enemiesDefeated: -5,
      },
      world: { flags: { campCleared: true, badKey: 'yes', 'bad key': true } },
    });

    expect(parsed).not.toBeNull();
    expect(parsed!.combat.playerHp).toBe(100);
    expect(parsed!.combat.maxHp).toBe(100);
    expect(parsed!.combat.defeatedEnemies).toEqual(['marauder-1']);
    expect(parsed!.combat.enemiesDefeated).toBe(1);
    expect(parsed!.world.flags).toEqual({ campCleared: true });
  });

  it('migrates Phase 02 v1 saves into v5 with default combat/world/inventory/life/proficiency slices', () => {
    const v1 = {
      version: 1,
      savedAt: '2026-12-29T04:47:00.000Z',
      player: { x: 0, y: 2.17, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.24 },
      progress: { activatedBeacons: ['grove', 'pool'], gateCompleted: false },
      stats: { playTime: 30, distanceTraveled: 20 },
      settings: { soundEnabled: false },
    };
    const migrated = migrateSaveGame(v1);
    expect(migrated).not.toBeNull();
    expect(migrated!.fromVersion).toBe(1);
    expect(migrated!.save.version).toBe(SAVE_VERSION);
    expect(migrated!.save.progress.activatedBeacons).toEqual(['grove', 'pool']);
    expect(migrated!.save.combat.playerHp).toBe(120);
    expect(migrated!.save.combat.defeatedEnemies).toEqual([]);
    expect(migrated!.save.world.flags).toEqual({});
    expect(migrated!.save.settings.soundEnabled).toBe(false);
    expect(migrated!.save.inventory.slots).toHaveLength(INVENTORY_CAPACITY);
    expect(migrated!.save.life).toEqual({ depletedNodes: {}, lanternOilUntil: 0, restCount: 0, crafts: 0, totalGathered: 0 });
  });

  it('migrates Phase 03-A v2 saves preserving combat/world and adding empty inventory/life/worldTime', () => {
    const v2 = {
      version: 2,
      savedAt: '2026-12-29T13:25:00.000Z',
      player: { x: -3, y: 2.2, z: 30, yaw: 0.4 },
      camera: { yaw: 0.4, pitch: 0.24 },
      progress: { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true },
      stats: { playTime: 120, distanceTraveled: 88 },
      settings: { soundEnabled: true },
      combat: {
        playerHp: 95,
        maxHp: 120,
        defeatedEnemies: ['marauder-1', 'marauder-2', 'sentinel-1'],
        enemiesDefeated: 3,
      },
      world: { flags: { campCleared: true } },
    };
    const migrated = migrateSaveGame(v2, 1_800_000_000_000);
    expect(migrated).not.toBeNull();
    expect(migrated!.fromVersion).toBe(2);
    expect(migrated!.save.version).toBe(SAVE_VERSION);
    expect(migrated!.save.combat.playerHp).toBe(95);
    expect(migrated!.save.combat.defeatedEnemies).toHaveLength(3);
    expect(migrated!.save.world.flags).toEqual({ campCleared: true });
    expect(migrated!.save.progress.gateCompleted).toBe(true);
    expect(migrated!.save.inventory.slots.every((slot) => slot === null)).toBe(true);
    expect(migrated!.save.inventory.equipment).toEqual({ weapon: null, charm: null });
    expect(migrated!.save.proficiency).toEqual(createInitialProficiency());
    expect(migrated!.save.life).toEqual({ depletedNodes: {}, lanternOilUntil: 0, restCount: 0, crafts: 0, totalGathered: 0 });
  });

  it('sanitizes v3 inventory: drops unknown items, clamps counts, merges stacks, validates equipment', () => {
    const parsed = parseSaveGame({
      version: 3,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      inventory: {
        capacity: 999,
        slots: [
          { itemId: 'starlight-grass', count: 999 },
          { itemId: 'starlight-grass', count: 3 },
          { itemId: 'not-a-real-item', count: 4 },
          { itemId: 'ward-charm', count: 7 },
          { itemId: 'healing-potion', count: -2 },
          { count: 3 },
          null,
          { itemId: 'star-ore', count: 2.9 },
        ],
        equipment: { charm: 'starlight-grass' },
      },
    });
    expect(parsed).not.toBeNull();
    const inventory = parsed!.inventory;
    expect(inventory.capacity).toBe(INVENTORY_CAPACITY);
    expect(inventory.slots).toHaveLength(INVENTORY_CAPACITY);
    // starlight-grass clamps to 20 then merges 3 → 23 splits across two stacks.
    const grassStacks = inventory.slots.filter((slot) => slot?.itemId === 'starlight-grass');
    expect(grassStacks.reduce((sum, slot) => sum + (slot?.count ?? 0), 0)).toBe(23);
    expect(grassStacks.every((slot) => (slot?.count ?? 0) <= 20)).toBe(true);
    // ward-charm clamps to stackLimit 1.
    const charms = inventory.slots.filter((slot) => slot?.itemId === 'ward-charm');
    expect(charms).toHaveLength(1);
    expect(charms[0]!.count).toBe(1);
    // Non-equippable item in equipment slot is rejected.
    expect(inventory.equipment.charm).toBeNull();
    // Fractional count floors to 2.
    expect(inventory.slots.find((slot) => slot?.itemId === 'star-ore')?.count).toBe(2);
    expect(inventory.slots.find((slot) => slot?.itemId === 'healing-potion')).toBeUndefined();
  });

  it('sanitizes v3 life timestamps and counters against tampering and time travel', () => {
    const now = 1_800_000_000_000;
    const parsed = parseSaveGame(
      {
        version: 3,
        savedAt: '2026-12-29T05:00:00.000Z',
        player: { x: 0, y: 2, z: 35, yaw: 0 },
        camera: { yaw: 0, pitch: 0.2 },
        progress: createInitialProgress(),
        stats: { playTime: 1, distanceTraveled: 2 },
        settings: { soundEnabled: true },
        life: {
          depletedNodes: {
            'herb-1': now + 5_000,
            'ore-1': now + 999_999_999, // absurd future → clamped
            'herb-2': now - 10_000, // expired → ready
            unknown: now + 5_000,
            'wood-1': 'soon',
          },
          lanternOilUntil: now + 999_999_999,
          restCount: -4,
          crafts: 12.9,
          totalGathered: 'many',
        },
      },
      now,
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.life.depletedNodes['herb-1']).toBe(now + 5_000);
    expect(parsed!.life.depletedNodes['ore-1']).toBe(now + MAX_RESOURCE_RESPAWN_MS);
    expect(parsed!.life.depletedNodes['herb-2']).toBeUndefined();
    expect(parsed!.life.depletedNodes.unknown).toBeUndefined();
    expect(parsed!.life.depletedNodes['wood-1']).toBeUndefined();
    expect(parsed!.life.lanternOilUntil).toBe(now + MAX_LANTERN_OIL_MS);
    expect(parsed!.life.restCount).toBe(0);
    expect(parsed!.life.crafts).toBe(12);
    expect(parsed!.life.totalGathered).toBe(0);
  });

  it('falls back to safe defaults when inventory/life are corrupt while keeping valid progress', () => {
    const parsed = parseSaveGame({
      version: 3,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 2, y: 2, z: 31, yaw: 0.1 },
      camera: { yaw: 0.1, pitch: 0.2 },
      progress: { activatedBeacons: ['grove'], gateCompleted: false },
      stats: { playTime: 9, distanceTraveled: 4 },
      settings: { soundEnabled: true },
      inventory: 'corrupted',
      life: [1, 2, 3],
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.progress.activatedBeacons).toEqual(['grove']);
    expect(parsed!.inventory.slots.every((slot) => slot === null)).toBe(true);
    expect(parsed!.life).toEqual({ depletedNodes: {}, lanternOilUntil: 0, restCount: 0, crafts: 0, totalGathered: 0 });
    expect(parsed!.worldTime).toEqual({ day: 1, minuteOfDay: 1050, timeScale: 0.8 });
  });

  it('sanitizes v4 worldTime: wraps minutes, clamps day and timeScale, recovers corrupt slices', () => {
    const parsed = parseSaveGame({
      version: 4,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      worldTime: { day: -9.8, minuteOfDay: 1500.5, timeScale: 99 },
    });
    expect(parsed!.worldTime.day).toBe(1);
    expect(parsed!.worldTime.minuteOfDay).toBeCloseTo(60.5, 5);
    expect(parsed!.worldTime.timeScale).toBe(10);

    const corrupt = parseSaveGame({
      version: 4,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      worldTime: 'corrupted',
    });
    expect(corrupt!.worldTime).toEqual({ day: 1, minuteOfDay: 1050, timeScale: 0.8 });
  });

  it('migrates Phase 03-B v3 saves into v5 preserving inventory, equipment, life and combat state', () => {
    const now = 1_800_000_000_000;
    const v3 = {
      version: 3,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 5, y: 2.1, z: 28, yaw: 0.3 },
      camera: { yaw: 0.3, pitch: 0.24 },
      progress: { activatedBeacons: ['grove'], gateCompleted: false },
      stats: { playTime: 77, distanceTraveled: 44 },
      settings: { soundEnabled: true },
      combat: { playerHp: 101, maxHp: 120, defeatedEnemies: ['marauder-1'], enemiesDefeated: 1 },
      world: { flags: { campCleared: true } },
      inventory: {
        capacity: 12,
        slots: [
          { itemId: 'lamp-oil', count: 2 },
          { itemId: 'ward-charm', count: 1 },
          null,
        ],
        equipment: { charm: 'ward-charm' },
      },
      life: {
        depletedNodes: { 'herb-1': now + 10_000 },
        lanternOilUntil: now + 30_000,
        restCount: 4,
        crafts: 5,
        totalGathered: 11,
      },
    };
    const migrated = migrateSaveGame(v3, now);
    expect(migrated).not.toBeNull();
    expect(migrated!.fromVersion).toBe(3);
    expect(migrated!.save.version).toBe(SAVE_VERSION);
    expect(migrated!.save.combat.playerHp).toBe(101);
    expect(migrated!.save.inventory.equipment).toEqual({ weapon: null, charm: 'ward-charm' });
    expect(migrated!.save.inventory.slots[0]).toEqual({ itemId: 'lamp-oil', count: 2 });
    expect(migrated!.save.life.restCount).toBe(4);
    expect(migrated!.save.life.depletedNodes['herb-1']).toBe(now + 10_000);
    expect(migrated!.save.worldTime).toEqual({ day: 1, minuteOfDay: 1050, timeScale: 0.8 });
    expect(migrated!.save.npcs).toEqual({ talked: {} });
  });

  it('sanitizes v4 NPC talk state: keeps known ids, drops unknown/negative/fractional garbage', () => {
    const parsed = parseSaveGame({
      version: 4,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      npcs: {
        talked: {
          keeper: 3.9,
          artisan: -2,
          ranger: 'many',
          stranger: 99,
        },
      },
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.npcs.talked).toEqual({ keeper: 3 });
  });

  it('v2 saves migrate with default quest and NPC slices', () => {
    const migrated = migrateSaveGame({
      version: 2,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
    });
    expect(migrated?.fromVersion).toBe(2);
    expect(migrated?.save.version).toBe(SAVE_VERSION);
    expect(migrated?.save.quests.ember).toEqual({ status: 'not-started', step: '' });
    expect(migrated?.save.quests.highland.status).toBe('not-started');
    expect(migrated?.save.quests.night.status).toBe('not-started');
  });

  it('v4 round-trips active quest progress, patrol sites and flags', () => {
    const raw = {
      version: 4,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 5, distanceTraveled: 20 },
      settings: { soundEnabled: true },
      quests: {
        ember: { status: 'completed', step: 'done' },
        highland: { status: 'completed', step: 'done' },
        night: { status: 'active', step: 'patrol' },
        flags: { campCleared: true, rewardEmber: true, rewardHighland: true, rewardNight: false },
        patrolSites: { square: true, grove: true, pool: false },
      },
    };
    const parsed = parseSaveGame(raw);
    expect(parsed?.quests.night).toEqual({ status: 'active', step: 'patrol' });
    expect(parsed?.quests.patrolSites).toEqual({ square: true, grove: true, pool: false });
    expect(parsed?.quests.flags.rewardNight).toBe(false);
    const resaved = parseSaveGame(JSON.parse(JSON.stringify(parsed)));
    expect(resaved?.quests).toEqual(parsed?.quests);
  });

  it('v4 tampered quest slices are repaired rather than trusted', () => {
    const raw = {
      version: 4,
      savedAt: '2026-12-29T05:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      quests: {
        ember: { status: 'active', step: 'deliver' },
        highland: { status: 'completed', step: 'done' },
        night: { status: 'completed', step: 'done' },
        flags: { rewardHighland: true, rewardNight: true },
      },
    };
    const parsed = parseSaveGame(raw);
    expect(parsed?.quests.ember).toEqual({ status: 'active', step: 'deliver' });
    expect(parsed?.quests.highland.status).toBe('not-started');
    expect(parsed?.quests.night.status).toBe('not-started');
    expect(parsed?.quests.flags.rewardHighland).toBe(false);
    expect(parsed?.quests.flags.rewardNight).toBe(false);
  });

  it('v4 saves migrate to v5 with default proficiency slice and no weapon equipped', () => {
    const migrated = migrateSaveGame({
      version: 4,
      savedAt: '2026-12-29T06:00:00.000Z',
      player: { x: 2, y: 2.1, z: 31, yaw: 0.2 },
      camera: { yaw: 0.2, pitch: 0.24 },
      progress: { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true },
      stats: { playTime: 300, distanceTraveled: 210 },
      settings: { soundEnabled: true },
      combat: { playerHp: 88, maxHp: 130, defeatedEnemies: ['marauder-1'], enemiesDefeated: 1 },
      world: { flags: { campCleared: true } },
      inventory: {
        capacity: 12,
        slots: [{ itemId: 'ward-charm', count: 1 }, { itemId: 'lamp-oil', count: 2 }, null],
        equipment: { charm: 'ward-charm' },
      },
      life: { depletedNodes: {}, lanternOilUntil: 0, restCount: 3, crafts: 4, totalGathered: 9 },
      worldTime: { day: 3, minuteOfDay: 615, timeScale: 0.8 },
      npcs: { talked: { keeper: 2 } },
      quests: { ember: { status: 'completed', step: 'done' }, highland: { status: 'active', step: 'clear-camp' } },
    });
    expect(migrated).not.toBeNull();
    expect(migrated!.fromVersion).toBe(4);
    expect(migrated!.save.version).toBe(SAVE_VERSION);
    expect(migrated!.save.inventory.equipment).toEqual({ weapon: null, charm: 'ward-charm' });
    expect(migrated!.save.proficiency).toEqual(createInitialProficiency(3));
    expect(migrated!.save.worldTime.day).toBe(3);
    expect(migrated!.save.quests.ember.status).toBe('completed');
    expect(migrated!.save.npcs.talked).toEqual({ keeper: 2 });
    expect(migrated!.save.combat.playerHp).toBe(88);
  });

  it('v5 round-trips proficiency growth and both equipment slots', () => {
    let inventory = addItem(createInventory(), 'gale-blade', 1).inventory;
    inventory = addItem(inventory, 'frost-charm', 1).inventory;
    inventory = equipFromSlot(inventory, inventory.slots.findIndex((slot) => slot?.itemId === 'gale-blade')).inventory;
    inventory = equipFromSlot(inventory, inventory.slots.findIndex((slot) => slot?.itemId === 'frost-charm')).inventory;
    const save = createSaveGame({
      player: { x: 4, y: 2.5, z: 12, yaw: 0.5 },
      camera: { yaw: 0.25, pitch: -0.2 },
      progress: { activatedBeacons: ['grove'], gateCompleted: false },
      stats: { playTime: 500, distanceTraveled: 120 },
      settings: { soundEnabled: true },
      inventory,
      proficiency: {
        exploration: { xp: 125, level: 3 },
        combat: { xp: 150, level: 3 },
        life: { xp: 330, level: 5 },
        claimedEvents: ['beacon:grove', 'landmark:square', 'enemy:marauder-1', 'quest:ember', 'camp:cleared'],
        daily: { day: 4, exploration: 0, combat: 16, life: 24 },
      },
      worldTime: { day: 4, minuteOfDay: 700, timeScale: 0.8 },
    });
    const parsed = parseSaveGame(JSON.parse(JSON.stringify(save)));
    expect(parsed).toEqual(save);
    expect(parsed!.proficiency.exploration.level).toBe(3);
    expect(parsed!.proficiency.life.level).toBe(5);
    expect(parsed!.proficiency.claimedEvents).toHaveLength(5);
    expect(parsed!.inventory.equipment).toEqual({ weapon: 'gale-blade', charm: 'frost-charm' });
  });

  it('sanitizes tampered v5 proficiency and equipment data instead of trusting it', () => {
    const parsed = parseSaveGame({
      version: SAVE_VERSION,
      savedAt: '2026-12-29T06:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      worldTime: { day: 2, minuteOfDay: 1080, timeScale: 0.8 },
      inventory: {
        capacity: 12,
        slots: [{ itemId: 'gale-blade', count: 1 }],
        equipment: { weapon: 'ward-charm', charm: 'not-real' },
      },
      proficiency: {
        exploration: { xp: 50_000, level: -3 },
        combat: { xp: 'lots', level: 9 },
        life: 300,
        claimedEvents: ['quest:ember', 'quest:ember', 'quest:fake', 'gather', 7],
        daily: { day: 2, exploration: 75, combat: -1, life: 999 },
      },
    });
    expect(parsed).not.toBeNull();
    const p = parsed!.proficiency;
    expect(p.exploration).toEqual({ xp: PROFICIENCY_MAX_XP, level: 10 });
    expect(p.combat).toEqual({ xp: 0, level: 1 });
    expect(p.life).toEqual({ xp: 300, level: 4 });
    expect(p.claimedEvents).toEqual(['quest:ember']);
    expect(p.daily).toEqual({
      day: 2,
      exploration: DAILY_REPEAT_XP_CAP.exploration,
      combat: 0,
      life: DAILY_REPEAT_XP_CAP.life,
    });
    // Wrong-slot and unknown equipment are dropped.
    expect(parsed!.inventory.equipment).toEqual({ weapon: null, charm: null });
  });

  it('falls back to default proficiency when the v5 slice is corrupt', () => {
    const parsed = parseSaveGame({
      version: SAVE_VERSION,
      savedAt: '2026-12-29T06:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      worldTime: { day: 5, minuteOfDay: 1050, timeScale: 0.8 },
      proficiency: ['corrupt', 'array'],
    });
    expect(parsed).not.toBeNull();
    expect(parsed!.proficiency).toEqual(createInitialProficiency(5));
  });

  it('rejects structurally broken v5 saves safely', () => {
    expect(parseSaveGame('not-an-object')).toBeNull();
    expect(parseSaveGame({ version: 5, savedAt: '2026-12-29T06:00:00.000Z', player: 'x' })).toBeNull();
    expect(parseSaveGame({ version: 5, savedAt: 'not-a-date', player: { x: 0, y: 0, z: 0 }, camera: {} })).toBeNull();
  });

  it('migrates v5 saves to v6 keeping gateCompleted and three gate beacons intact', () => {
    const v5 = {
      version: 5,
      savedAt: '2026-12-29T06:00:00.000Z',
      player: { x: 30, y: 2.5, z: 100, yaw: 0.4 },
      camera: { yaw: 0.4, pitch: 0.2 },
      progress: { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true },
      stats: { playTime: 900, distanceTraveled: 600 },
      settings: { soundEnabled: true },
      combat: { playerHp: 110, maxHp: 120, defeatedEnemies: ['marauder-1'], enemiesDefeated: 1 },
      world: { flags: { campCleared: true, gateAwakened: true } },
      inventory: { capacity: 12, slots: [{ itemId: 'gale-blade', count: 1 }, null], equipment: { weapon: 'gale-blade' } },
      life: { depletedNodes: {}, lanternOilUntil: 0, restCount: 3, crafts: 4, totalGathered: 9 },
      worldTime: { day: 4, minuteOfDay: 700, timeScale: 0.8 },
      npcs: { talked: { keeper: 2 } },
      quests: { ember: { status: 'completed', step: 'done' } },
      proficiency: {
        exploration: { xp: 125, level: 3 },
        combat: { xp: 150, level: 3 },
        life: { xp: 330, level: 5 },
        claimedEvents: ['beacon:grove', 'beacon:pool', 'beacon:ridge', 'gate:completed'],
        daily: { day: 4, exploration: 0, combat: 16, life: 24 },
      },
    };
    const migrated = migrateSaveGame(v5);
    expect(migrated).not.toBeNull();
    expect(migrated!.fromVersion).toBe(5);
    expect(migrated!.save.version).toBe(6);
    expect(migrated!.save.progress).toEqual({
      activatedBeacons: ['grove', 'pool', 'ridge'],
      gateCompleted: true,
    });
    expect(migrated!.save.wetland).toEqual(createInitialWetland());
    expect(migrated!.save.player.x).toBe(30);
    expect(migrated!.save.player.z).toBe(100);
    expect(migrated!.save.proficiency.exploration.level).toBe(3);
    expect(migrated!.save.inventory.equipment.weapon).toBe('gale-blade');
    expect(migrated!.save.quests.ember.status).toBe('completed');
    expect(migrated!.save.world.flags.gateAwakened).toBe(true);
    expect(migrated!.save.worldTime.day).toBe(4);
  });

  it('keeps legacy partial gateCompleted true on old saves but rejects tampered v6 flag', () => {
    const legacy = migrateSaveGame({
      version: 5,
      savedAt: '2026-12-29T06:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: { activatedBeacons: ['grove'], gateCompleted: true },
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
    });
    expect(legacy!.save.progress.gateCompleted).toBe(true);
    expect(legacy!.save.progress.activatedBeacons).toEqual(['grove']);

    const current = parseSaveGame({
      version: 6,
      savedAt: '2026-12-29T06:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: { activatedBeacons: ['grove', 'wetland'], gateCompleted: true },
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
    });
    expect(current!.progress.gateCompleted).toBe(false);
    expect(current!.progress.activatedBeacons).toEqual(['grove', 'wetland']);
  });

  it('sanitizes v6 wetland slice and resets daily drops across world days', () => {
    const parsed = parseSaveGame({
      version: 6,
      savedAt: '2026-12-29T06:00:00.000Z',
      player: { x: 0, y: 2, z: 35, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      worldTime: { day: 3, minuteOfDay: 600, timeScale: 0.8 },
      wetland: {
        visited: 'yes',
        loreRead: ['lore:fake', 7],
        campCleared: 1,
        captainDefeated: null,
        openedChests: ['wetland-camp', 'wetland-camp', 'unknown', 'captain-cache'],
        dailyDrops: { day: 2, mireKills: 99, captainDay: 2 },
      },
    });
    expect(parsed!.wetland).toEqual({
      visited: false,
      loreRead: [],
      campCleared: false,
      captainDefeated: false,
      openedChests: ['wetland-camp', 'captain-cache'],
      dailyDrops: { day: 0, mireKills: 0, captainDay: 0 },
      eventDay: 0,
      eventClaims: 0,
    });

    const sameDay = parseSaveGame({
      version: 6,
      savedAt: '2026-12-29T06:00:00.000Z',
      player: { x: 28, y: 2.5, z: 110, yaw: 0 },
      camera: { yaw: 0, pitch: 0.2 },
      progress: createInitialProgress(),
      stats: { playTime: 1, distanceTraveled: 2 },
      settings: { soundEnabled: true },
      worldTime: { day: 3, minuteOfDay: 600, timeScale: 0.8 },
      wetland: {
        visited: true,
        campCleared: true,
        openedChests: ['wetland-camp'],
        dailyDrops: { day: 3, mireKills: -4, captainDay: 2.9 },
      },
    });
    expect(sameDay!.wetland.visited).toBe(true);
    expect(sameDay!.wetland.openedChests).toEqual(['wetland-camp']);
    expect(sameDay!.wetland.dailyDrops).toEqual({ day: 3, mireKills: 0, captainDay: 2 });
    expect(sameDay!.player.x).toBe(28);
    expect(sameDay!.player.z).toBe(110);
  });
});