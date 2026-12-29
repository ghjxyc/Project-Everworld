import { describe, expect, it } from 'vitest';
import { createInitialProgress } from '../src/game/progression';
import {
  SAVE_VERSION,
  createSaveGame,
  parseSaveGame,
} from '../src/game/save';

const makeSave = () =>
  createSaveGame({
    player: { x: 4, y: 2.5, z: 12, yaw: 0.5 },
    camera: { yaw: 0.25, pitch: -0.2 },
    progress: { activatedBeacons: ['grove'], gateCompleted: false },
    stats: { playTime: 42, distanceTraveled: 12.5 },
    settings: { soundEnabled: true },
    savedAt: '2026-12-29T05:00:00.000Z',
  });

describe('save data codec', () => {
  it('round-trips a valid save', () => {
    const save = makeSave();
    const parsed = parseSaveGame(JSON.parse(JSON.stringify(save)));

    expect(parsed).toEqual(save);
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
});