import { describe, expect, it } from 'vitest';
import {
  SAVE_CODE_PREFIX,
  SAVE_VERSION,
  createSaveGame,
  decodeSaveCode,
  encodeSaveCode,
  saveCodeErrorMessage,
  type SaveGame,
} from '../src/game/save';

function sampleSave(): SaveGame {
  return createSaveGame({
    player: { x: 12.5, y: 2.1, z: -18.25, yaw: 0.75 },
    camera: { yaw: 1.1, pitch: 0.24 },
    progress: { activatedBeacons: ['grove', 'pool'], gateCompleted: false },
    stats: { playTime: 321.5, distanceTraveled: 187.4 },
    settings: { soundEnabled: true },
    savedAt: '2027-01-02T04:00:00.000Z',
  });
}

describe('EW-03 portable save codes', () => {
  it('round-trips a v6 save without losing any slice', () => {
    const save = sampleSave();
    const code = encodeSaveCode(save);
    expect(code.startsWith(SAVE_CODE_PREFIX)).toBe(true);
    const decoded = decodeSaveCode(code);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.fromVersion).toBe(SAVE_VERSION);
    expect(decoded.save).toEqual(save);
    expect(decoded.save.player.x).toBeCloseTo(12.5, 6);
    expect(decoded.save.progress.activatedBeacons).toEqual(['grove', 'pool']);
  });

  it('tolerates line breaks and surrounding whitespace from copy/paste', () => {
    const code = encodeSaveCode(sampleSave());
    const wrapped = `  ${code.slice(0, 40)}\n${code.slice(40, 120)}\r\n${code.slice(120)}  `;
    const decoded = decodeSaveCode(wrapped);
    expect(decoded.ok).toBe(true);
  });

  it('accepts an older version code and runs the existing migration chain', () => {
    const legacy = {
      version: 3,
      savedAt: '2025-05-01T00:00:00.000Z',
      player: { x: 0, y: 2, z: 0, yaw: 0 },
      camera: { yaw: 0, pitch: 0.24 },
      progress: { activatedBeacons: [], gateCompleted: false },
      stats: { playTime: 10, distanceTraveled: 5 },
      settings: { soundEnabled: false },
    };
    const payload = Buffer.from(JSON.stringify(legacy), 'utf8').toString('base64');
    const decoded = decodeSaveCode(`${SAVE_CODE_PREFIX}${payload}`);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.fromVersion).toBe(3);
    expect(decoded.save.version).toBe(SAVE_VERSION);
    expect(decoded.save.settings.soundEnabled).toBe(false);
  });

  it('rejects empty, foreign, corrupt, future and incomplete codes with distinct reasons', () => {
    expect(decodeSaveCode('   \n ')).toEqual({ ok: false, reason: 'empty' });
    expect(decodeSaveCode('{"version":6}')).toEqual({ ok: false, reason: 'format' });
    expect(decodeSaveCode(`${SAVE_CODE_PREFIX}not base64 !!`)).toEqual({ ok: false, reason: 'corrupt' });
    expect(decodeSaveCode(`${SAVE_CODE_PREFIX}AAAA`)).toEqual({ ok: false, reason: 'corrupt' });

    const future = Buffer.from(JSON.stringify({ version: SAVE_VERSION + 1 }), 'utf8').toString('base64');
    expect(decodeSaveCode(`${SAVE_CODE_PREFIX}${future}`)).toEqual({ ok: false, reason: 'unsupported-version' });

    const incomplete = Buffer.from(JSON.stringify({ version: SAVE_VERSION, player: {} }), 'utf8').toString('base64');
    expect(decodeSaveCode(`${SAVE_CODE_PREFIX}${incomplete}`)).toEqual({ ok: false, reason: 'invalid-save' });

    for (const reason of ['empty', 'format', 'corrupt', 'unsupported-version', 'invalid-save'] as const) {
      expect(saveCodeErrorMessage(reason).length).toBeGreaterThan(4);
    }
  });

  it('clamps tampered player coordinates through the standard sanitizer', () => {
    const save = sampleSave();
    const tampered = { ...save, player: { ...save.player, x: 9999, z: -9999 } };
    const decoded = decodeSaveCode(encodeSaveCode(tampered as SaveGame));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(Math.abs(decoded.save.player.x)).toBeLessThanOrEqual(74);
    expect(decoded.save.player.z).toBeGreaterThanOrEqual(-196);
    expect(decoded.save.player.z).toBeLessThanOrEqual(122);
  });
});
