import {
  clamp,
  fbm2D,
  gaussian,
  lerp,
  smoothstep,
} from '../core/math';
import {
  ASTRAL_GATE,
  BEACONS,
  BRIDGE,
  FROSTVEIL_BOUNDS,
  FROSTVEIL_PATH,
  FROSTVEIL_SPOTS,
  OBSERVATORY,
  PATHS,
  PAVILION,
  PLAYABLE_RADIUS,
  START_POSITION,
  WATER_LEVEL,
  WETLAND_BOUNDS,
  WETLAND_DECKS,
  WETLAND_SPOTS,
  WORLD_RADIUS,
  type Point2,
} from './config';

/** Unified water rules shared by movement, collision, visuals and minimap. */
export const MAX_WADE_DEPTH = 0.88;
export const WADE_START_DEPTH = 0.06;
export const SPRINT_MAX_DEPTH = 0.35;
export const WADE_SPEED_DEPTH_REF = 0.95;
export const WADE_SPEED_PENALTY = 0.58;

const flatten = (
  height: number,
  x: number,
  z: number,
  centerX: number,
  centerZ: number,
  radius: number,
  target: number,
  blend: number,
): number => {
  const distance = Math.hypot(x - centerX, z - centerZ);
  const weight = 1 - smoothstep(radius, radius + blend, distance);
  return lerp(height, target, weight);
};

/** Smooth 0→1 influence of the southern wetland basin (for height and palette). */
export function wetlandMaskAt(x: number, z: number): number {
  const zIn = smoothstep(58, 66, z) * (1 - smoothstep(120, 130, z));
  const xIn = 1 - smoothstep(46, 56, Math.abs(x));
  return zIn * xIn;
}

function wetlandHeightAt(x: number, z: number): number {
  // Low, soft mud flats so the water table naturally forms shallow ponds.
  let height =
    0.38 +
    fbm2D(x * 0.06 + 11.7, z * 0.06 - 4.2, 3) * 0.5 +
    fbm2D(x * 0.17 - 7.3, z * 0.17 + 3.1, 2) * 0.14;

  // Central shallow basin (沉星潭), the reed/west shallows and connecting falls.
  height = flatten(height, x, z, WETLAND_SPOTS.pool.x, WETLAND_SPOTS.pool.z, 14.2, -0.34, 8.0);
  height = flatten(height, x, z, WETLAND_SPOTS.reeds.x, WETLAND_SPOTS.reeds.z, 6.4, -0.26, 5.0);
  height = flatten(height, x, z, WETLAND_SPOTS.westPool.x, WETLAND_SPOTS.westPool.z, 7.0, -0.16, 4.5);
  height = flatten(height, x, z, -22, 95, 5.5, -0.24, 4.5);
  height = flatten(height, x, z, 24, 99, 4.5, -0.22, 4.0);
  height = flatten(height, x, z, 0, 110, 5.5, -0.28, 5.0);
  height = flatten(height, x, z, 30, 72, 4.5, -0.24, 4.0);
  height = flatten(height, x, z, -35, 72, 4.5, -0.24, 4.0);
  height = flatten(height, x, z, -15.5, 90.5, 3.2, -0.32, 3.5);

  // Impassable deep pools (awash below -1.03 m => depth > MAX_WADE_DEPTH).
  // Placed off the main trails so they divide the basin without blocking routes.
  height = flatten(height, x, z, -7, 83, 4.0, -1.75, 3.5);
  height = flatten(height, x, z, 10, 80.5, 3.6, -1.6, 3.2);
  height = flatten(height, x, z, 11, 113, 3.8, -1.7, 3.4);
  height = flatten(height, x, z, 28, 116, 3.8, -1.65, 3.4);
  height = flatten(height, x, z, -31, 110, 4.0, -1.65, 3.4);
  height = flatten(height, x, z, -43, 79, 3.8, -1.6, 3.4);
  height = flatten(height, x, z, 42, 92, 3.8, -1.6, 3.4);

  // Walkable pads for landmarks, structures and resource nodes.
  height = flatten(height, x, z, WETLAND_SPOTS.entry.x, WETLAND_SPOTS.entry.z, 4.2, 1.25, 4.5);
  height = flatten(height, x, z, WETLAND_SPOTS.ferry.x, WETLAND_SPOTS.ferry.z, 3.6, 1.2, 3.8);
  height = flatten(height, x, z, WETLAND_DECKS[1]!.ax, WETLAND_DECKS[1]!.az, 1.7, 0.38, 2.0);
  height = flatten(height, x, z, WETLAND_DECKS[1]!.bx, WETLAND_DECKS[1]!.bz, 1.8, 0.38, 2.0);
  height = flatten(height, x, z, WETLAND_SPOTS.camp.x, WETLAND_SPOTS.camp.z, 5.8, 1.45, 5.0);
  height = flatten(height, x, z, WETLAND_SPOTS.tower.x, WETLAND_SPOTS.tower.z, 6.8, 2.55, 5.0);
  height = flatten(height, x, z, WETLAND_SPOTS.westPool.x, WETLAND_SPOTS.westPool.z, 2.5, 0.25, 2.2);
  height = flatten(height, x, z, 18, 91, 1.7, 0.16, 1.8);
  height = flatten(height, x, z, 26, 99, 2.2, 0.22, 2.0);
  return height;
}

/** Smooth 0→1 influence of the northern Frostveil Saltlands (Phase 08-C). */
export function frostveilMaskAt(x: number, z: number): number {
  const zIn = smoothstep(60, 70, -z) * (1 - smoothstep(186, 196, -z));
  const xIn = 1 - smoothstep(54, 63, Math.abs(x));
  return zIn * xIn;
}

/**
 * Phase 08-C: crystal-salt basin, wind-eroded ridge and the old observatory
 * plateau. Kept continuous with Xinglan's flattened north gate pad.
 */
export function frostveilHeightAt(x: number, z: number): number {
  let height =
    2.45 +
    fbm2D(x * 0.045 + 7.3, z * 0.045 + 3.1, 4) * 0.9 +
    fbm2D(x * 0.15 - 2.6, z * 0.15 + 8.4, 2) * 0.22;

  // The salt mirror basin: a broad low pan with soft wind ripples.
  const basinDistance = Math.hypot(x - FROSTVEIL_SPOTS.basin.x, (z - FROSTVEIL_SPOTS.basin.z) * 0.82);
  const basinMask = 1 - smoothstep(14, 23, basinDistance);
  const ripple = fbm2D(x * 0.22 + 1.1, z * 0.22 - 6.2, 2) * 0.045;
  height = lerp(height, 1.12 + ripple, basinMask);

  // Listening Wind Ridge rises east of the basin; paths cross its saddle.
  height += gaussian(x, z, 27, -145, 17) * 6.3;
  height += gaussian(x, z, 35, -147, 8.5) * 2.1;
  height += gaussian(x, z, 18, -134, 8.5) * 1.45;
  // Wind-carved outcrops flanking the route (visual, non-blocking silhouettes).
  height += gaussian(x, z, -29, -139, 8.5) * 2.4;
  height += gaussian(x, z, 39, -112, 8.5) * 1.9;
  height += gaussian(x, z, -36, -116, 7.5) * 1.6;

  // Walkable route pads: gentle saddles keep the full loop traversable.
  const pads: Array<[number, number, number, number, number]> = [
    [FROSTVEIL_SPOTS.northGate.x, FROSTVEIL_SPOTS.northGate.z, 5.5, 2.2, 4.5],
    [FROSTVEIL_SPOTS.trailMarker.x, FROSTVEIL_SPOTS.trailMarker.z, 5.5, 2.35, 4.5],
    [0, -96, 5.5, 1.9, 4.5],
    [FROSTVEIL_SPOTS.basin.x, FROSTVEIL_SPOTS.basin.z, 12.5, 1.12, 7.5],
    [8, -118, 5.2, 2.0, 4.5],
    [16, -128, 5.2, 3.2, 4.5],
    [FROSTVEIL_SPOTS.ridgeOverlook.x, FROSTVEIL_SPOTS.ridgeOverlook.z, 5.4, 6.35, 4.5],
    [FROSTVEIL_SPOTS.windRidge.x, FROSTVEIL_SPOTS.windRidge.z, 5.5, 6.65, 4.5],
    [16, -154, 5.2, 4.65, 4.5],
    [2, -164, 5.2, 4.75, 4.5],
    [FROSTVEIL_SPOTS.observatory.x, FROSTVEIL_SPOTS.observatory.z, 8.2, 5.05, 5.5],
  ];
  for (const [px, pz, radius, target, blend] of pads) {
    height = flatten(height, x, z, px, pz, radius, target, blend);
  }
  return height;
}

export function terrainHeightAt(x: number, z: number): number {
  const radius = Math.hypot(x, z);

  let height =
    0.35 +
    fbm2D(x * 0.035, z * 0.035, 4) * 1.3 +
    fbm2D(x * 0.105 + 17.3, z * 0.105 - 11.2, 3) * 0.34;

  height += gaussian(x, z, 0, -34, 14) * 2.8;
  height += gaussian(x, z, 40, 4, 14) * 0.9;
  height += gaussian(x, z, -26, 40, 11) * 1.8;
  height -= gaussian(x, z, -38, -16, 12) * 4.15;
  height += gaussian(x, z, -42, -18, 3.2) * 2.7;

  // Outer rim: keep the legacy ring, but open a smooth southern gap into the wetland.
  const ridge = smoothstep(54, 74, radius) * 6.2;
  const entryGap =
    (1 - smoothstep(8, 16, Math.abs(x))) *
    smoothstep(50, 58, z) *
    (1 - smoothstep(76, 90, z));
  // Phase 08-C: matching northern gap opens the valley wall at Xinglan North Gate.
  const northGap =
    (1 - smoothstep(9, 18, Math.abs(x))) *
    smoothstep(50, 58, -z) *
    (1 - smoothstep(80, 96, -z));
  height += ridge * (1 - entryGap) * (1 - northGap);

  const wetlandMask = wetlandMaskAt(x, z);
  if (wetlandMask > 0) {
    height = lerp(height, wetlandHeightAt(x, z), wetlandMask);
  }
  const frostMask = frostveilMaskAt(x, z);
  if (frostMask > 0) {
    height = lerp(height, frostveilHeightAt(x, z), frostMask);
  }

  height = flatten(height, x, z, START_POSITION.x, START_POSITION.z, 7.5, 2.15, 3.4);
  height = flatten(height, x, z, PAVILION.x, PAVILION.z, 4.0, 2.3, 2.6);
  height = flatten(height, x, z, ASTRAL_GATE.x, ASTRAL_GATE.z, 10, 5.05, 4.4);
  height = flatten(height, x, z, OBSERVATORY.x, OBSERVATORY.z, 4.4, 2.8, 3.2);

  for (const beacon of BEACONS) {
    if (beacon.id === 'pool') {
      height = flatten(height, x, z, beacon.x, beacon.z, 3.9, 0.72, 2.3);
    } else if (beacon.id === 'wetland') {
      height = flatten(height, x, z, beacon.x, beacon.z, 4.8, 2.5, 3.2);
    } else {
      height = flatten(height, x, z, beacon.x, beacon.z, 6.2, beacon.id === 'ridge' ? 4.2 : 2.45, 3.4);
    }
  }

  return height;
}

export function terrainSlopeAt(x: number, z: number): number {
  const eps = 0.65;
  const dx = terrainHeightAt(x + eps, z) - terrainHeightAt(x - eps, z);
  const dz = terrainHeightAt(x, z + eps) - terrainHeightAt(x, z - eps);
  return Math.hypot(dx, dz) / (2 * eps);
}

export function bridgeHeightAt(x: number, z: number): number | null {
  const abx = BRIDGE.bx - BRIDGE.ax;
  const abz = BRIDGE.bz - BRIDGE.az;
  const lengthSq = abx * abx + abz * abz;
  const t = ((x - BRIDGE.ax) * abx + (z - BRIDGE.az) * abz) / lengthSq;

  if (t < 0 || t > 1) return null;

  const px = BRIDGE.ax + abx * t;
  const pz = BRIDGE.az + abz * t;
  const distance = Math.hypot(x - px, z - pz);

  if (distance > BRIDGE.width / 2) return null;
  return BRIDGE.deckY;
}

/** Absolute deck height for the legacy bridge plus the wetland pier and boardwalk. */
export function deckHeightAt(x: number, z: number): number | null {
  let best: number | null = bridgeHeightAt(x, z);
  for (const deck of WETLAND_DECKS) {
    const abx = deck.bx - deck.ax;
    const abz = deck.bz - deck.az;
    const lengthSq = abx * abx + abz * abz;
    const t = ((x - deck.ax) * abx + (z - deck.az) * abz) / lengthSq;
    if (t < 0 || t > 1) continue;
    const px = deck.ax + abx * t;
    const pz = deck.az + abz * t;
    if (Math.hypot(x - px, z - pz) > deck.width / 2) continue;
    best = best === null ? deck.deckY : Math.max(best, deck.deckY);
  }
  return best;
}

export function structureOffsetAt(x: number, z: number): number {
  let offset = 0;

  // Astral gate dais, sloped transition ring and southern stair slabs.
  const gateX = ASTRAL_GATE.x;
  const gateZ = ASTRAL_GATE.z;
  const gateDistance = Math.hypot(x - gateX, z - gateZ);
  const localDx = x - gateX;
  const localDz = z - gateZ;
  if (Math.abs(localDx) <= 2.9 && localDz >= 7.8 && localDz <= 9.7) {
    if (localDz <= 8.5) offset = Math.max(offset, 0.32);
    else if (localDz <= 9.1) offset = Math.max(offset, 0.21);
    else offset = Math.max(offset, 0.1);
  } else if (gateDistance <= 7.9) {
    if (gateDistance <= 6.8) offset = Math.max(offset, 0.46);
    else if (gateDistance <= 7.2) {
      offset = Math.max(offset, lerp(0.46, 0.24, (gateDistance - 6.8) / 0.4));
    } else {
      offset = Math.max(offset, 0.24);
    }
  }

  // Waystation pavilion floor.
  const pavilionDx = Math.abs(x - PAVILION.x);
  const pavilionDz = Math.abs(z - PAVILION.z);
  if (pavilionDx <= 3.25 && pavilionDz <= 2.55) {
    offset = Math.max(offset, pavilionDx <= 2.9 && pavilionDz <= 2.2 ? 0.42 : 0.34);
  }

  // Waystation plaza disk.
  if (Math.hypot(x - START_POSITION.x, z - START_POSITION.z) <= 4.95) {
    offset = Math.max(offset, 0.02);
  }

  // Beacon daises.
  for (const beacon of BEACONS) {
    const distance = Math.hypot(x - beacon.x, z - beacon.z);
    if (distance <= 3.08) {
      offset = Math.max(offset, distance <= 2.12 ? 0.44 : 0.28);
    }
  }

  // Wetland entrance stone landing (flush with the flattened pad).
  const entryDx = Math.abs(x - WETLAND_SPOTS.entry.x);
  const entryDz = Math.abs(z - WETLAND_SPOTS.entry.z);
  if (entryDx <= 1.9 && entryDz <= 2.5) {
    offset = Math.max(offset, entryDz <= 1.7 ? 0.12 : 0.06);
  }

  // Lost tower raised stone floor.
  if (Math.hypot(x - WETLAND_SPOTS.tower.x, z - WETLAND_SPOTS.tower.z) <= 3.05) {
    offset = Math.max(offset, 0.18);
  }

  // Frostveil: low salt-crust rim at the north gate and observatory dial dais.
  if (Math.abs(x) <= 3.4 && Math.abs(z - FROSTVEIL_SPOTS.northGate.z) <= 2.2) {
    offset = Math.max(offset, 0.06);
  }
  if (Math.hypot(x - FROSTVEIL_SPOTS.observatory.x, z - FROSTVEIL_SPOTS.observatory.z) <= 4.8) {
    offset = Math.max(offset, 0.18);
  }

  return offset;
}

export function walkableHeightAt(x: number, z: number): number {
  const terrain = terrainHeightAt(x, z) + structureOffsetAt(x, z);
  const deck = deckHeightAt(x, z);
  return deck === null ? terrain : Math.max(terrain, deck);
}

export function waterDepthAt(x: number, z: number): number {
  return Math.max(0, WATER_LEVEL - walkableHeightAt(x, z));
}

export function waterSpeedMultiplier(depth: number): number {
  return 1 - clamp(depth / WADE_SPEED_DEPTH_REF, 0, 1) * WADE_SPEED_PENALTY;
}

export function isDeepWater(x: number, z: number): boolean {
  return waterDepthAt(x, z) > MAX_WADE_DEPTH;
}

export function distanceToSegment(
  x: number,
  z: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lengthSq = abx * abx + abz * abz;
  if (lengthSq === 0) return Math.hypot(x - ax, z - az);
  const t = clamp(((x - ax) * abx + (z - az) * abz) / lengthSq, 0, 1);
  return Math.hypot(x - (ax + abx * t), z - (az + abz * t));
}

export function distanceToPath(x: number, z: number): number {
  let minimum = Number.POSITIVE_INFINITY;

  const lineSets: readonly (readonly Point2[])[] = [...PATHS, FROSTVEIL_PATH];
  for (const path of lineSets) {
    for (let index = 0; index < path.length - 1; index += 1) {
      const a: Point2 = path[index]!;
      const b: Point2 = path[index + 1]!;
      minimum = Math.min(minimum, distanceToSegment(x, z, a.x, a.z, b.x, b.z));
    }
  }

  return minimum;
}

type Rgb = [number, number, number];

const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

const GRASS_COOL: Rgb = [0.26, 0.38, 0.25];
const GRASS_WARM: Rgb = [0.42, 0.47, 0.27];
const DRY_GOLD: Rgb = [0.56, 0.48, 0.29];
const PATH_EARTH: Rgb = [0.62, 0.54, 0.4];
const SHORE_SAND: Rgb = [0.59, 0.52, 0.38];
const ROCK: Rgb = [0.42, 0.41, 0.37];
const POND_BED: Rgb = [0.2, 0.27, 0.24];
const MARSH_GREEN: Rgb = [0.22, 0.31, 0.23];
const MARSH_BED: Rgb = [0.16, 0.24, 0.23];
// EW-06: Frostveil salt palette recalibrated against the high-quality capture
// (docs/evidence/phase10d-perf-frostveil-basin-high.png): the old near-white
// crust clipped to pure white under the day sun and erased the character
// silhouette. Mid-highlights now sit below clipping with a cooler shadow tone.
const SALT_CRUST: Rgb = [0.6, 0.66, 0.7];
const SALT_CRUST_SHADE: Rgb = [0.44, 0.53, 0.6];
const SALT_MIRROR: Rgb = [0.38, 0.53, 0.61];
const FROST_ROCK: Rgb = [0.34, 0.39, 0.47];
const FROST_PATH: Rgb = [0.52, 0.56, 0.61];

export function terrainColorAt(x: number, z: number, height: number, slope: number): Rgb {
  const variation = fbm2D(x * 0.09 + 3.7, z * 0.09 - 8.1, 3) * 0.5 + 0.5;
  const fine = fbm2D(x * 0.27 - 1.4, z * 0.27 + 9.2, 2) * 0.5 + 0.5;

  let color = mixRgb(GRASS_COOL, GRASS_WARM, clamp(variation * 0.85 + fine * 0.2, 0, 1));

  const marsh = wetlandMaskAt(x, z);
  if (marsh > 0) {
    const marshColor = mixRgb(
      MARSH_GREEN,
      [0.36, 0.4, 0.26],
      clamp(variation * 0.7 + fine * 0.3, 0, 1),
    );
    color = mixRgb(color, marshColor, marsh * 0.72);
  }

  const dryWeight = smoothstep(2.9, 5.2, height) * 0.65 * (1 - marsh * 0.8);
  color = mixRgb(color, DRY_GOLD, dryWeight);

  if (height < 0.42) {
    const shoreWeight = 1 - smoothstep(0.02, 0.46, height);
    color = mixRgb(color, SHORE_SAND, shoreWeight * (marsh > 0.5 ? 0.8 : 0.9));
  }

  if (height < WATER_LEVEL - 0.08) {
    color = mixRgb(color, marsh > 0.5 ? MARSH_BED : POND_BED, 0.76);
  }

  const rockWeight = smoothstep(0.52, 0.92, slope);
  color = mixRgb(color, ROCK, rockWeight * 0.88);

  const pathDistance = distanceToPath(x, z);
  const pathNoise = (fine - 0.5) * 0.65;
  const pathWeight = 1 - smoothstep(1.5 + pathNoise, 3.1 + pathNoise, pathDistance);

  const frost = frostveilMaskAt(x, z);
  if (frost > 0) {
    const salt = mixRgb(SALT_CRUST, SALT_CRUST_SHADE, clamp(variation * 0.7 + fine * 0.3, 0, 1));
    const basinDistance = Math.hypot(x - FROSTVEIL_SPOTS.basin.x, (z - FROSTVEIL_SPOTS.basin.z) * 0.82);
    const mirrorWeight = 1 - smoothstep(14, 20, basinDistance);
    let frostColor = mixRgb(salt, SALT_MIRROR, mirrorWeight * 0.82);
    frostColor = mixRgb(frostColor, FROST_ROCK, smoothstep(0.44, 0.82, slope) * 0.9);
    frostColor = mixRgb(frostColor, FROST_PATH, pathWeight * 0.5);
    const frostGrain = 0.96 + fine * 0.07;
    color = mixRgb(color, [
      clamp(frostColor[0] * frostGrain, 0, 1),
      clamp(frostColor[1] * frostGrain, 0, 1),
      clamp(frostColor[2] * frostGrain, 0, 1),
    ], frost);
  }

  color = mixRgb(color, PATH_EARTH, pathWeight * (marsh > 0.5 ? 0.55 : 0.86) * (1 - frost));

  const grain = 0.94 + fine * 0.1;
  return [clamp(color[0] * grain, 0, 1), clamp(color[1] * grain, 0, 1), clamp(color[2] * grain, 0, 1)];
}

/** Walkable bounds = legacy circle ∪ entrance corridor ∪ wetland rectangle. */
export function isInPlayableRegion(x: number, z: number, margin = 0): boolean {
  if (Math.hypot(x, z) <= PLAYABLE_RADIUS - margin + 1e-9) return true;
  if (
    x >= WETLAND_BOUNDS.corridorMinX + margin &&
    x <= WETLAND_BOUNDS.corridorMaxX - margin &&
    z >= WETLAND_BOUNDS.corridorMinZ + margin &&
    z <= WETLAND_BOUNDS.corridorMaxZ - margin
  ) {
    return true;
  }
  return (
    x >= WETLAND_BOUNDS.minX + margin &&
    x <= WETLAND_BOUNDS.maxX - margin &&
    z >= WETLAND_BOUNDS.minZ + margin &&
    z <= WETLAND_BOUNDS.maxZ - margin
  ) || (
    x >= FROSTVEIL_BOUNDS.corridorMinX + margin &&
    x <= FROSTVEIL_BOUNDS.corridorMaxX - margin &&
    z >= FROSTVEIL_BOUNDS.corridorMinZ + margin &&
    z <= FROSTVEIL_BOUNDS.corridorMaxZ - margin
  ) || (
    x >= FROSTVEIL_BOUNDS.minX + margin &&
    x <= FROSTVEIL_BOUNDS.maxX - margin &&
    z >= FROSTVEIL_BOUNDS.minZ + margin &&
    z <= FROSTVEIL_BOUNDS.maxZ - margin
  );
}

interface RegionProjection {
  x: number;
  z: number;
  distanceSq: number;
}

/** Projects a point back onto the nearest point of the unified playable region. */
export function clampToPlayableRegion(
  x: number,
  z: number,
  margin = 0,
): { x: number; z: number; clamped: boolean } {
  if (isInPlayableRegion(x, z, margin)) return { x, z, clamped: false };

  const candidates: RegionProjection[] = [];
  const circleRadius = Math.max(0, PLAYABLE_RADIUS - margin);
  const radialDistance = Math.hypot(x, z);
  if (radialDistance > 1e-6) {
    const scale = Math.min(1, circleRadius / radialDistance);
    const px = x * scale;
    const pz = z * scale;
    candidates.push({ x: px, z: pz, distanceSq: (px - x) ** 2 + (pz - z) ** 2 });
  } else {
    candidates.push({ x: 0, z: 0, distanceSq: 0 });
  }

  const rects = [
    {
      minX: WETLAND_BOUNDS.corridorMinX + margin,
      maxX: WETLAND_BOUNDS.corridorMaxX - margin,
      minZ: WETLAND_BOUNDS.corridorMinZ + margin,
      maxZ: WETLAND_BOUNDS.corridorMaxZ - margin,
    },
    {
      minX: WETLAND_BOUNDS.minX + margin,
      maxX: WETLAND_BOUNDS.maxX - margin,
      minZ: WETLAND_BOUNDS.minZ + margin,
      maxZ: WETLAND_BOUNDS.maxZ - margin,
    },
    {
      minX: FROSTVEIL_BOUNDS.corridorMinX + margin,
      maxX: FROSTVEIL_BOUNDS.corridorMaxX - margin,
      minZ: FROSTVEIL_BOUNDS.corridorMinZ + margin,
      maxZ: FROSTVEIL_BOUNDS.corridorMaxZ - margin,
    },
    {
      minX: FROSTVEIL_BOUNDS.minX + margin,
      maxX: FROSTVEIL_BOUNDS.maxX - margin,
      minZ: FROSTVEIL_BOUNDS.minZ + margin,
      maxZ: FROSTVEIL_BOUNDS.maxZ - margin,
    },
  ];
  for (const rect of rects) {
    if (rect.minX > rect.maxX || rect.minZ > rect.maxZ) continue;
    const px = clamp(x, rect.minX, rect.maxX);
    const pz = clamp(z, rect.minZ, rect.maxZ);
    candidates.push({ x: px, z: pz, distanceSq: (px - x) ** 2 + (pz - z) ** 2 });
  }

  candidates.sort((a, b) => a.distanceSq - b.distanceSq);
  const best = candidates[0]!;
  return { x: best.x, z: best.z, clamped: true };
}

export function isWithinWorld(x: number, z: number, margin = 0): boolean {
  return Math.hypot(x, z) <= WORLD_RADIUS - margin || isInPlayableRegion(x, z, margin);
}
