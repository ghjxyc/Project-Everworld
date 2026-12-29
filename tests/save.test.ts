import { describe, expect, it } from 'vitest';
import { createInitialProgress } from '../src/game/progression';
import {
  SAVE_VERSION,
  createSaveGame,
  migrateSaveGame,
  parseSaveGame,
} from '../src/game/save';

const makeSave = () =>
  createSaveGame({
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
    savedAt: '2026-12-29T05:00:00.000Z',
  });

describe('save data codec', () => {
  it('round-trips a valid v2 save', () => {
    const save = makeSave();
    const parsed = parseSaveGame(JSON.parse(JSON.stringify(save)));

    expect(parsed).toEqual(save);
    expect(SAVE_VERSION).toBe(2);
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
    expect(parsed!.player.x).toBe(70);
    expect(parsed!.player.z).toBe(-70);
    expect(parsed!.camera.pitch).toBe(0.92);
    expect(parsed!.progress.activatedBeacons).toEqual(['grove']);
    expect(parsed!.progress.gateCompleted).toBe(false);
    expect(parsed!.stats.playTime).toBe(0);
    expect(parsed!.settings.soundEnabled).toBe(false);
    expect(parsed!.combat.playerHp).toBe(120);
    expect(parsed!.combat.defeatedEnemies).toEqual([]);
    expect(parsed!.world.flags).toEqual({});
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

  it('migrates Phase 02 v1 saves into v2 with default combat/world slices', () => {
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
    expect(migrated!.save.version).toBe(2);
    expect(migrated!.save.progress.activatedBeacons).toEqual(['grove', 'pool']);
    expect(migrated!.save.combat.playerHp).toBe(120);
    expect(migrated!.save.combat.defeatedEnemies).toEqual([]);
    expect(migrated!.save.world.flags).toEqual({});
    expect(migrated!.save.settings.soundEnabled).toBe(false);
  });
});