import { describe, expect, it } from 'vitest';
import {
  ASTRAL_GATE,
  BEACONS,
  BRIDGE,
  PAVILION,
  START_POSITION,
  WATER_LEVEL,
} from '../src/game/config';
import {
  bridgeHeightAt,
  structureOffsetAt,
  terrainHeightAt,
  terrainSlopeAt,
  walkableHeightAt,
  waterDepthAt,
} from '../src/game/terrain';

describe('terrain model', () => {
  it('keeps start and gate plazas near their authored elevations', () => {
    expect(terrainHeightAt(START_POSITION.x, START_POSITION.z)).toBeCloseTo(2.15, 1);
    expect(terrainHeightAt(ASTRAL_GATE.x, ASTRAL_GATE.z)).toBeCloseTo(5.05, 1);
  });

  it('places the mirror pool island above water and the basin below it', () => {
    const poolBeacon = BEACONS.find((beacon) => beacon.id === 'pool');
    expect(poolBeacon).toBeDefined();
    expect(terrainHeightAt(poolBeacon!.x, poolBeacon!.z)).toBeGreaterThan(WATER_LEVEL + 0.5);

    const basinHeight = terrainHeightAt(-30, -19);
    expect(basinHeight).toBeLessThan(WATER_LEVEL);
    expect(waterDepthAt(-30, -19)).toBeGreaterThan(0.2);
  });

  it('provides an elevated walkable bridge deck over the water', () => {
    const midX = (BRIDGE.ax + BRIDGE.bx) / 2;
    const midZ = (BRIDGE.az + BRIDGE.bz) / 2;

    expect(bridgeHeightAt(midX, midZ)).toBeCloseTo(BRIDGE.deckY, 6);
    expect(walkableHeightAt(midX, midZ)).toBeGreaterThanOrEqual(BRIDGE.deckY);
    expect(bridgeHeightAt(0, 0)).toBeNull();
  });

  it('produces finite, moderate slopes at the playable landmarks', () => {
    for (const point of [START_POSITION, ASTRAL_GATE, ...BEACONS]) {
      const height = terrainHeightAt(point.x, point.z);
      const slope = terrainSlopeAt(point.x, point.z);
      expect(Number.isFinite(height)).toBe(true);
      expect(slope).toBeLessThan(0.45);
    }
  });

  it('raises walkable surfaces onto built platforms without floating the terrain', () => {
    expect(structureOffsetAt(START_POSITION.x, START_POSITION.z)).toBeCloseTo(0.02, 2);
    expect(structureOffsetAt(ASTRAL_GATE.x, ASTRAL_GATE.z + 4.5)).toBeCloseTo(0.46, 2);
    expect(walkableHeightAt(ASTRAL_GATE.x, ASTRAL_GATE.z + 4.5)).toBeCloseTo(
      terrainHeightAt(ASTRAL_GATE.x, ASTRAL_GATE.z + 4.5) + 0.46,
      2,
    );
    expect(structureOffsetAt(PAVILION.x, PAVILION.z)).toBeCloseTo(0.42, 2);

    const poolBeacon = BEACONS.find((beacon) => beacon.id === 'pool')!;
    const approach = walkableHeightAt(poolBeacon.x, poolBeacon.z + 2.95);
    expect(structureOffsetAt(poolBeacon.x, poolBeacon.z + 2.95)).toBeCloseTo(0.28, 2);
    expect(approach).toBeGreaterThan(WATER_LEVEL + 0.5);
    expect(waterDepthAt(poolBeacon.x, poolBeacon.z + 2.95)).toBe(0);
  });
});