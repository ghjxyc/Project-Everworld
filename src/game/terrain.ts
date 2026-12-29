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
  OBSERVATORY,
  PATHS,
  PAVILION,
  START_POSITION,
  WATER_LEVEL,
  WORLD_RADIUS,
  type Point2,
} from './config';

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
  height += smoothstep(54, 74, radius) * 6.2;

  height = flatten(height, x, z, START_POSITION.x, START_POSITION.z, 7.5, 2.15, 3.4);
  height = flatten(height, x, z, PAVILION.x, PAVILION.z, 4.0, 2.3, 2.6);
  height = flatten(height, x, z, ASTRAL_GATE.x, ASTRAL_GATE.z, 10, 5.05, 4.4);
  height = flatten(height, x, z, OBSERVATORY.x, OBSERVATORY.z, 4.4, 2.8, 3.2);

  for (const beacon of BEACONS) {
    if (beacon.id === 'pool') {
      height = flatten(height, x, z, beacon.x, beacon.z, 3.9, 0.72, 2.3);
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

  return offset;
}

export function walkableHeightAt(x: number, z: number): number {
  const terrain = terrainHeightAt(x, z) + structureOffsetAt(x, z);
  const bridge = bridgeHeightAt(x, z);
  return bridge === null ? terrain : Math.max(terrain, bridge);
}

export function waterDepthAt(x: number, z: number): number {
  return Math.max(0, WATER_LEVEL - walkableHeightAt(x, z));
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

  for (const path of PATHS) {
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

export function terrainColorAt(x: number, z: number, height: number, slope: number): Rgb {
  const variation = fbm2D(x * 0.09 + 3.7, z * 0.09 - 8.1, 3) * 0.5 + 0.5;
  const fine = fbm2D(x * 0.27 - 1.4, z * 0.27 + 9.2, 2) * 0.5 + 0.5;

  let color = mixRgb(GRASS_COOL, GRASS_WARM, clamp(variation * 0.85 + fine * 0.2, 0, 1));

  const dryWeight = smoothstep(2.9, 5.2, height) * 0.65;
  color = mixRgb(color, DRY_GOLD, dryWeight);

  if (height < 0.42) {
    const shoreWeight = 1 - smoothstep(0.02, 0.46, height);
    color = mixRgb(color, SHORE_SAND, shoreWeight * 0.9);
  }

  if (height < WATER_LEVEL - 0.08) {
    color = mixRgb(color, POND_BED, 0.72);
  }

  const rockWeight = smoothstep(0.52, 0.92, slope);
  color = mixRgb(color, ROCK, rockWeight * 0.88);

  const pathDistance = distanceToPath(x, z);
  const pathNoise = (fine - 0.5) * 0.65;
  const pathWeight = 1 - smoothstep(1.5 + pathNoise, 3.1 + pathNoise, pathDistance);
  color = mixRgb(color, PATH_EARTH, pathWeight * 0.86);

  const grain = 0.94 + fine * 0.1;
  return [clamp(color[0] * grain, 0, 1), clamp(color[1] * grain, 0, 1), clamp(color[2] * grain, 0, 1)];
}

export function isWithinWorld(x: number, z: number, margin = 0): boolean {
  return Math.hypot(x, z) <= WORLD_RADIUS - margin;
}