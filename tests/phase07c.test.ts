import { describe, expect, it } from 'vitest';
import {
  GRAYBOX_GATE,
  GRAYBOX_TERRAIN,
  GRAYBOX_ZONES,
  grayboxHeightAt,
  isGrayboxWalkable,
  resolveGrayboxPosition,
} from '../src/graybox/terrain';

describe('Phase 07-C isolated graybox terrain (candidate A technical probe)', () => {
  it('defines a bounded 180×150 m deterministic heightfield with 4 zones', () => {
    expect(GRAYBOX_TERRAIN.width).toBe(180);
    expect(GRAYBOX_TERRAIN.depth).toBe(150);
    expect(GRAYBOX_TERRAIN.segmentsX * GRAYBOX_TERRAIN.segmentsZ * 2).toBe(13500);
    expect(GRAYBOX_ZONES.map((z) => z.id)).toEqual(['gate-ramp', 'salt-basin', 'wind-ridge', 'east-shelf']);
    for (const [x, z] of [[0, 0], [-8, 0], [38, -34], [55, 22], [12, -40]]) {
      expect(grayboxHeightAt(x, z)).toBe(grayboxHeightAt(x, z));
      expect(Number.isFinite(grayboxHeightAt(x, z))).toBe(true);
    }
  });

  it('keeps south gate, basin center, ridge and east shelf walkable', () => {
    expect(isGrayboxWalkable(GRAYBOX_GATE.x, GRAYBOX_GATE.z)).toBe(true);
    for (const zone of GRAYBOX_ZONES) {
      expect(isGrayboxWalkable(zone.x, zone.z)).toBe(true);
    }
  });

  it('gate ramp connects to the basin and basin connects up to the wind ridge without a slope wall', () => {
    const path: Array<[number, number]> = [
      [0, 66], [0, 58], [0, 46], [0, 34], [0, 20], [0, 8], [-4, 2], [-8, 0],
    ];
    for (const [x, z] of path) expect(isGrayboxWalkable(x, z), `gate->basin ${x},${z}`).toBe(true);
    const ridgePath: Array<[number, number]> = [
      [-8, 0], [-2, -8], [6, -14], [14, -20], [22, -26], [30, -31], [38, -34],
    ];
    for (const [x, z] of ridgePath) expect(isGrayboxWalkable(x, z), `basin->ridge ${x},${z}`).toBe(true);
  });

  it('rejects out-of-bounds and steep outer rim, and resolve snaps back into walkable space', () => {
    expect(isGrayboxWalkable(200, 0)).toBe(false);
    expect(isGrayboxWalkable(89.5, 0)).toBe(false);
    expect(isGrayboxWalkable(-8, 74.5)).toBe(false);
    const snapped = resolveGrayboxPosition(200, 0);
    expect(isGrayboxWalkable(snapped.x, snapped.z)).toBe(true);
  });
});