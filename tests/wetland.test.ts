import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BEACONS,
  GATE_BEACON_COUNT,
  GATE_BEACON_IDS,
  PATHS,
  WATER_LEVEL,
  WETLAND_BOUNDS,
  WETLAND_DECKS,
  WETLAND_SPOTS,
} from '../src/game/config';
import {
  MAX_WADE_DEPTH,
  SPRINT_MAX_DEPTH,
  WADE_SPEED_DEPTH_REF,
  WADE_SPEED_PENALTY,
  WADE_START_DEPTH,
  clampToPlayableRegion,
  deckHeightAt,
  isDeepWater,
  isInPlayableRegion,
  structureOffsetAt,
  terrainHeightAt,
  terrainSlopeAt,
  walkableHeightAt,
  waterDepthAt,
  waterSpeedMultiplier,
} from '../src/game/terrain';
import {
  classifyMinimapWater,
  isMinimapRevealed,
  sampleMinimapColor,
} from '../src/game/minimap';
import { RESOURCE_NODES } from '../src/game/lifeData';
import { getItemDefinition } from '../src/game/items';

const POI_SPOTS = [
  ['entry', WETLAND_SPOTS.entry],
  ['ferry', WETLAND_SPOTS.ferry],
  ['reeds', WETLAND_SPOTS.reeds],
  ['camp', WETLAND_SPOTS.camp],
  ['tower', WETLAND_SPOTS.tower],
  ['towerBeacon', WETLAND_SPOTS.towerBeacon],
  ['westPool', WETLAND_SPOTS.westPool],
] as const;

describe('wetland terrain, shorelines and connectivity (Phase 04-A)', () => {
  it('registers the fourth wetland beacon while keeping gate beacon ids to three', () => {
    expect(GATE_BEACON_COUNT).toBe(3);
    expect(GATE_BEACON_IDS).toEqual(['grove', 'pool', 'ridge']);
    expect(BEACONS.map((beacon) => beacon.id)).toEqual(['grove', 'pool', 'ridge', 'wetland']);
    const wetlandBeacon = BEACONS.find((beacon) => beacon.id === 'wetland')!;
    expect(wetlandBeacon.order).toBe(4);
    expect(wetlandBeacon.x).toBe(WETLAND_SPOTS.towerBeacon.x);
    expect(wetlandBeacon.z).toBe(WETLAND_SPOTS.towerBeacon.z);
    expect(terrainSlopeAt(wetlandBeacon.x, wetlandBeacon.z)).toBeLessThan(0.45);
    expect(waterDepthAt(wetlandBeacon.x, wetlandBeacon.z)).toBe(0);
  });

  it('keeps every wetland POI dry, walkable and on the unified map region', () => {
    for (const [name, point] of POI_SPOTS) {
      expect(waterDepthAt(point.x, point.z), name).toBe(0);
      expect(isInPlayableRegion(point.x, point.z, 0.42), name).toBe(true);
      expect(Number.isFinite(terrainHeightAt(point.x, point.z)), name).toBe(true);
    }
    for (const node of RESOURCE_NODES) {
      if (!['herb-4', 'ore-3', 'ore-4'].includes(node.id)) continue;
      expect(waterDepthAt(node.x, node.z), node.id).toBeLessThanOrEqual(MAX_WADE_DEPTH);
      expect(isInPlayableRegion(node.x, node.z, 0.42), node.id).toBe(true);
    }
  });

  it('keeps a continuous, wadeable entrance corridor from the legacy zone into the wetland', () => {
    let previous = walkableHeightAt(0, 48);
    let maxStep = 0;
    let maxDepth = 0;
    for (let z = 48; z <= 72; z += 0.5) {
      const x = 0;
      const height = walkableHeightAt(x, z);
      maxStep = Math.max(maxStep, Math.abs(height - previous));
      previous = height;
      maxDepth = Math.max(maxDepth, waterDepthAt(x, z));
      expect(isDeepWater(x, z)).toBe(false);
    }
    expect(maxDepth).toBeLessThanOrEqual(MAX_WADE_DEPTH);
    expect(maxStep).toBeLessThanOrEqual(0.46);
    // Both ends of the corridor are connected to the unified bounded region.
    expect(isInPlayableRegion(0, 52, 0.42)).toBe(true);
    expect(isInPlayableRegion(0, 68, 0.42)).toBe(true);
  });

  it('sculpts a shallow wetland basin with deeper pools and a natural stair-step-free path network', () => {
    // Central shallow pool.
    expect(waterDepthAt(WETLAND_SPOTS.pool.x, WETLAND_SPOTS.pool.z)).toBeGreaterThan(0.05);
    expect(waterDepthAt(WETLAND_SPOTS.pool.x, WETLAND_SPOTS.pool.z)).toBeLessThanOrEqual(MAX_WADE_DEPTH);

    // The wetland has shallow water, deep water and dry land in sane proportions.
    let total = 0;
    let water = 0;
    let shallow = 0;
    let deep = 0;
    for (let x = WETLAND_BOUNDS.minX; x <= WETLAND_BOUNDS.maxX; x += 2) {
      for (let z = WETLAND_BOUNDS.minZ; z <= WETLAND_BOUNDS.maxZ; z += 2) {
        total += 1;
        const depth = waterDepthAt(x, z);
        if (depth > 0) water += 1;
        if (depth > MAX_WADE_DEPTH) deep += 1;
        else if (depth > 0) shallow += 1;
      }
    }
    expect(water / total).toBeGreaterThan(0.22);
    expect(water / total).toBeLessThan(0.45);
    expect(shallow).toBeGreaterThan(0);
    expect(deep).toBeGreaterThan(0);
    expect(deep / total).toBeLessThan(0.16);

    // Every authored wetland path stays out of deep water and within step height.
    const wetlandPaths = PATHS.slice(6);
    expect(wetlandPaths.length).toBeGreaterThanOrEqual(5);
    for (const path of wetlandPaths) {
      let previous = walkableHeightAt(path[0]!.x, path[0]!.z);
      for (let i = 0; i < path.length - 1; i += 1) {
        const a = path[i]!;
        const b = path[i + 1]!;
        const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 4);
        for (let s = 0; s <= steps; s += 1) {
          const t = s / steps;
          const x = a.x + (b.x - a.x) * t;
          const z = a.z + (b.z - a.z) * t;
          expect(isDeepWater(x, z)).toBe(false);
          const h = walkableHeightAt(x, z);
          expect(Math.abs(h - previous)).toBeLessThanOrEqual(0.46);
          previous = h;
        }
      }
    }
  });

  it('connects every wetland POI and gathering node to the entrance while deep water blocks walking', () => {
    const step = 0.75;
    const minX = WETLAND_BOUNDS.minX;
    const maxX = WETLAND_BOUNDS.maxX;
    const minZ = 56;
    const maxZ = WETLAND_BOUNDS.maxZ;
    const nx = Math.round((maxX - minX) / step) + 1;
    const nz = Math.round((maxZ - minZ) / step) + 1;
    const blocked = new Uint8Array(nx * nz);
    for (let ix = 0; ix < nx; ix += 1) {
      for (let iz = 0; iz < nz; iz += 1) {
        const x = minX + ix * step;
        const z = minZ + iz * step;
        blocked[ix * nz + iz] = waterDepthAt(x, z) > MAX_WADE_DEPTH ? 1 : 0;
      }
    }
    const toIndex = (x: number, z: number): number => {
      const ix = Math.round((x - minX) / step);
      const iz = Math.round((z - minZ) / step);
      return ix * nz + iz;
    };
    const start = toIndex(WETLAND_SPOTS.entry.x, WETLAND_SPOTS.entry.z);
    expect(blocked[start]).toBe(0);
    const seen = new Uint8Array(nx * nz);
    const queue: number[] = [start];
    seen[start] = 1;
    while (queue.length > 0) {
      const current = queue.pop()!;
      const ix = Math.floor(current / nz);
      const iz = current % nz;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const jx = ix + dx;
        const jz = iz + dz;
        if (jx < 0 || jx >= nx || jz < 0 || jz >= nz) continue;
        const next = jx * nz + jz;
        if (seen[next] || blocked[next]) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    for (const [name, point] of POI_SPOTS) {
      expect(seen[toIndex(point.x, point.z)], name).toBe(1);
    }
    for (const node of RESOURCE_NODES) {
      if (!['herb-4', 'ore-3', 'ore-4'].includes(node.id)) continue;
      expect(seen[toIndex(node.x, node.z)], node.id).toBe(1);
    }
    let reachable = 0;
    let passable = 0;
    for (let i = 0; i < seen.length; i += 1) {
      if (!blocked[i]) passable += 1;
      if (seen[i]) reachable += 1;
    }
    expect(reachable / passable).toBeGreaterThanOrEqual(0.98);
    // Deep water actually exists and is blocked by the exact 0.88 threshold.
    let deepPoint: { x: number; z: number } | null = null;
    for (let ix = 0; ix < nx && !deepPoint; ix += 1) {
      for (let iz = 0; iz < nz; iz += 1) {
        if (blocked[ix * nz + iz] === 1) {
          deepPoint = { x: minX + ix * step, z: minZ + iz * step };
          break;
        }
      }
    }
    expect(deepPoint).not.toBeNull();
    expect(waterDepthAt(deepPoint!.x, deepPoint!.z)).toBeGreaterThan(MAX_WADE_DEPTH);
    expect(isDeepWater(deepPoint!.x, deepPoint!.z)).toBe(true);
  });
});

describe('unified water depth (movement, wading, decks and minimap)', () => {
  it('keeps threshold ordering and a continuous monotonic wading speed curve', () => {
    expect(WADE_START_DEPTH).toBeGreaterThanOrEqual(0);
    expect(WADE_START_DEPTH).toBeLessThan(SPRINT_MAX_DEPTH);
    expect(SPRINT_MAX_DEPTH).toBeLessThan(MAX_WADE_DEPTH);
    expect(MAX_WADE_DEPTH).toBe(0.88);
    expect(waterSpeedMultiplier(0)).toBe(1);
    expect(waterSpeedMultiplier(WADE_SPEED_DEPTH_REF)).toBeCloseTo(1 - WADE_SPEED_PENALTY, 6);
    expect(waterSpeedMultiplier(10)).toBeCloseTo(1 - WADE_SPEED_PENALTY, 6);
    let previous = 1;
    for (let depth = 0; depth <= 1.4; depth += 0.05) {
      const speed = waterSpeedMultiplier(depth);
      expect(speed).toBeLessThanOrEqual(previous + 1e-9);
      expect(speed).toBeGreaterThanOrEqual(1 - WADE_SPEED_PENALTY - 1e-9);
      previous = speed;
    }
  });

  it('treats both wetland decks as dry walkable wood above the water surface', () => {
    for (const deck of WETLAND_DECKS) {
      const midX = (deck.ax + deck.bx) / 2;
      const midZ = (deck.az + deck.bz) / 2;
      expect(deckHeightAt(midX, midZ)).toBeCloseTo(deck.deckY, 6);
      expect(walkableHeightAt(midX, midZ)).toBeGreaterThanOrEqual(deck.deckY - 1e-6);
      expect(waterDepthAt(midX, midZ)).toBe(0);
    }
    // Water exists alongside the reed boardwalk, proving the deck really bridges wet ground.
    const walk = WETLAND_DECKS[1]!;
    const dx = walk.bx - walk.ax;
    const dz = walk.bz - walk.az;
    const length = Math.hypot(dx, dz);
    const midX = (walk.ax + walk.bx) / 2 + (-dz / length) * 1.7;
    const midZ = (walk.az + walk.bz) / 2 + (dx / length) * 1.7;
    expect(waterDepthAt(midX, midZ)).toBeGreaterThan(0.05);
    expect(terrainHeightAt(midX, midZ)).toBeLessThan(WATER_LEVEL);
  });

  it('applies the same depth thresholds on the minimap as in movement collision', () => {
    expect(isMinimapRevealed(0, 0)).toBe(true);
    expect(isMinimapRevealed(0, 110)).toBe(true);
    expect(isMinimapRevealed(47, 110)).toBe(true);
    expect(isMinimapRevealed(100, 100)).toBe(false);
    expect(isMinimapRevealed(0, -90)).toBe(true); // Phase 08-C: Frostveil region is revealed
    expect(isMinimapRevealed(0, -220)).toBe(false);
    expect(sampleMinimapColor(0, -230)).toBeNull();

    let shallowPoint: { x: number; z: number } | null = null;
    let deepPoint: { x: number; z: number } | null = null;
    for (let x = -46; x <= 46; x += 2) {
      for (let z = 66; z <= 118; z += 2) {
        const depth = waterDepthAt(x, z);
        const kind = classifyMinimapWater(x, z);
        if (depth <= 0) expect(kind).toBe('dry');
        else if (depth > MAX_WADE_DEPTH) {
          expect(kind).toBe('deep');
          if (!deepPoint && depth > MAX_WADE_DEPTH + 0.2) deepPoint = { x, z };
        } else {
          expect(kind).toBe('shallow');
          if (!shallowPoint && depth > 0.12) shallowPoint = { x, z };
        }
      }
    }
    expect(shallowPoint).not.toBeNull();
    expect(deepPoint).not.toBeNull();
    const dry = sampleMinimapColor(WETLAND_SPOTS.entry.x, WETLAND_SPOTS.entry.z)!;
    const shallow = sampleMinimapColor(shallowPoint!.x, shallowPoint!.z)!;
    const deep = sampleMinimapColor(deepPoint!.x, deepPoint!.z)!;
    expect(dry[3]).toBe(255);
    expect(shallow[3]).toBe(255);
    expect(deep[3]).toBe(255);
    // Water is teal/blue and deep pools are distinctly darker than shallows.
    expect(shallow[2]).toBeGreaterThan(shallow[0]);
    expect(deep[2]).toBeGreaterThan(deep[0]);
    expect(deep[0] + deep[1] + deep[2]).toBeLessThan(shallow[0] + shallow[1] + shallow[2]);
  });
});

describe('unified playable region and wetland structure offsets', () => {
  it('keeps legacy circle points untouched while accepting corridor and wetland rectangle points', () => {
    expect(isInPlayableRegion(0, -60, 0.42)).toBe(true);
    expect(isInPlayableRegion(10, 60, 0.42)).toBe(true);
    expect(isInPlayableRegion(40, 110, 0.42)).toBe(true);
    expect(isInPlayableRegion(60, 110, 0.42)).toBe(false);
    expect(clampToPlayableRegion(0, -60, 0.42).clamped).toBe(false);
    expect(clampToPlayableRegion(10, 60, 0.42).clamped).toBe(false);
    expect(clampToPlayableRegion(40, 110, 0.42).clamped).toBe(false);
  });

  it('projects out-of-region points to the nearest legal point inside the union', () => {
    const east = clampToPlayableRegion(60, 100, 0.42);
    expect(east.clamped).toBe(true);
    expect(east.x).toBeCloseTo(WETLAND_BOUNDS.maxX - 0.42, 6);
    expect(east.z).toBe(100);
    expect(isInPlayableRegion(east.x, east.z, 0.42)).toBe(true);

    const northEast = clampToPlayableRegion(60, -60, 0.42);
    expect(northEast.clamped).toBe(true);
    expect(isInPlayableRegion(northEast.x, northEast.z, 0.42)).toBe(true);
    // Closest legal point is the north-east corner of the Frostveil rectangle.
    expect(northEast.x).toBeCloseTo(56 - 0.42, 4);
    expect(northEast.z).toBeCloseTo(-64 - 0.42, 4);

    // A point just south of the wetland rectangle (outside both legacy circle and corridor)
    // projects onto the wetland's southern edge.
    const south = clampToPlayableRegion(40, 62, 0.42);
    expect(south.clamped).toBe(true);
    expect(isInPlayableRegion(south.x, south.z, 0.42)).toBe(true);
    expect(south.x).toBe(40);
    expect(south.z).toBeCloseTo(WETLAND_BOUNDS.minZ + 0.42, 6);
  });

  it('raises the tower floor and entrance landing without changing legacy structure offsets', () => {
    expect(structureOffsetAt(WETLAND_SPOTS.tower.x, WETLAND_SPOTS.tower.z)).toBeCloseTo(0.18, 6);
    expect(structureOffsetAt(WETLAND_SPOTS.tower.x + 2.4, WETLAND_SPOTS.tower.z)).toBeCloseTo(0.18, 6);
    expect(structureOffsetAt(WETLAND_SPOTS.entry.x, WETLAND_SPOTS.entry.z)).toBeGreaterThanOrEqual(0.12);
    expect(structureOffsetAt(WETLAND_SPOTS.entry.x + 1.9, WETLAND_SPOTS.entry.z + 2.4)).toBeGreaterThanOrEqual(0.06);
  });
});

describe('wetland resource nodes and new material (04-A)', () => {
  it('adds the three 04-A wetland gathering nodes with valid yields and respawn timers', () => {
    const herb = RESOURCE_NODES.find((node) => node.id === 'herb-4')!;
    const oreShallow = RESOURCE_NODES.find((node) => node.id === 'ore-3')!;
    const oreWest = RESOURCE_NODES.find((node) => node.id === 'ore-4')!;
    expect(herb).toBeDefined();
    expect(oreShallow).toBeDefined();
    expect(oreWest).toBeDefined();
    expect(herb.itemId).toBe('starlight-grass');
    expect(oreShallow.itemId).toBe('sunken-sand');
    expect(oreWest.itemId).toBe('sunken-sand');
    expect(herb.yieldCount).toBe(1);
    expect(herb.respawnSeconds).toBe(16);
    expect(oreShallow.respawnSeconds).toBe(24);
    expect(oreWest.respawnSeconds).toBe(24);
    expect(getItemDefinition('sunken-sand')).toMatchObject({
      name: '沉星砂',
      category: 'material',
      stackLimit: 20,
      usable: false,
      equippable: false,
      craftable: false,
    });
  });
});

describe('wetland performance invariants (static batching and instancing)', () => {
  it('bakes wetland structures once and renders reeds/sedge as instanced meshes', () => {
    const structuresSource = readFileSync(new URL('../src/game/structures.ts', import.meta.url), 'utf8');
    expect(structuresSource).toContain("root.name = 'wetland-structures'");
    expect(structuresSource).toContain('createWetlandStructures(scene, colliders)');
    expect(structuresSource.match(/bakeStaticGroup\(root\)/g)?.length ?? 0).toBeGreaterThanOrEqual(1);

    const natureSource = readFileSync(new URL('../src/game/nature.ts', import.meta.url), 'utf8');
    expect(natureSource).toContain("wetlandReeds.name = 'wetland-reeds'");
    expect(natureSource).toContain("wetlandGrass.name = 'wetland-sedge'");
    expect(natureSource).toContain('new THREE.InstancedMesh(wetlandReedGeometry');
    expect(natureSource).toContain('new THREE.InstancedMesh(grassGeometry, grassMaterial');
  });
});