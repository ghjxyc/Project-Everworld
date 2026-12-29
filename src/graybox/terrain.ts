/**
 * Phase 07-C graybox technical probe ONLY. This is an isolated, dev-only
 * heightfield for candidate region A ("霜垣盐原 / Frostwall Salt Flats").
 * It is NOT connected to the main game, NOT reachable from index.html and
 * MUST NEVER write to or read from the player's save.
 */
export const GRAYBOX_TERRAIN = {
  width: 180,
  depth: 150,
  minX: -90,
  maxX: 90,
  minZ: -75,
  maxZ: 75,
  segmentsX: 90,
  segmentsZ: 75,
} as const;

export interface GrayboxZone {
  id: 'gate-ramp' | 'salt-basin' | 'wind-ridge' | 'east-shelf';
  name: string;
  x: number;
  z: number;
  radius: number;
}

export const GRAYBOX_ZONES: readonly GrayboxZone[] = [
  { id: 'gate-ramp', name: '南侧驿道入口', x: 0, z: 64, radius: 14 },
  { id: 'salt-basin', name: '盐镜盆地', x: -8, z: 0, radius: 34 },
  { id: 'wind-ridge', name: '风蚀脊地', x: 38, z: -34, radius: 28 },
  { id: 'east-shelf', name: '东台地', x: 55, z: 22, radius: 22 },
];

export const GRAYBOX_GATE = { x: 0, z: 66 } as const;

/** Deterministic low-frequency pseudo-noise (no Math.random, no runtime deps). */
function hash2(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi);
  const b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1);
  const d = hash2(xi + 1, zi + 1);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function gauss(x: number, z: number, cx: number, cz: number, radius: number): number {
  const dx = x - cx;
  const dz = z - cz;
  return Math.exp(-(dx * dx + dz * dz) / (2 * radius * radius));
}

/**
 * Heightfield for the graybox. Flat-ish south gate ramp (z 50..75) leads into
 * a shallow salt basin, rising east to a wind ridge and an east shelf. Edge
 * rim rises to keep the player inside the probe bounds.
 */
export function grayboxHeightAt(x: number, z: number): number {
  const n1 = valueNoise(x * 0.035 + 11.2, z * 0.035 - 4.7) - 0.5;
  const n2 = valueNoise(x * 0.11 - 3.1, z * 0.11 + 8.4) - 0.5;
  let h = 2.4 + n1 * 1.7 + n2 * 0.45;

  // South gate ramp: gentle, flattened approach corridor.
  const gateMask = Math.exp(-(x * x) / (2 * 10 * 10)) * Math.max(0, Math.min(1, (z - 34) / 26));
  h = h * (1 - gateMask) + 1.55 * gateMask;

  // Central salt basin: shallow low flat with a soft rim.
  const basin = gauss(x, z, -8, 0, 30);
  h -= basin * 1.15;

  // Wind ridge (east / north-east) and east shelf.
  h += gauss(x, z, 38, -34, 22) * 5.2;
  h += gauss(x, z, 55, 22, 18) * 3.2;

  // Wind-carved ridge serration (kept small enough to stay walkable).
  h += gauss(x, z, 38, -34, 24) * n2 * 0.9;

  // Outer rim wall: higher near the playable boundary.
  const edge = Math.min(
    GRAYBOX_TERRAIN.maxX - Math.abs(x),
    GRAYBOX_TERRAIN.maxZ - Math.abs(z),
  );
  const rim = Math.max(0, 1 - edge / 9);
  h += rim * rim * 7.5;
  return h;
}

export function isInsideGraybox(x: number, z: number, margin = 3): boolean {
  return (
    x >= GRAYBOX_TERRAIN.minX + margin &&
    x <= GRAYBOX_TERRAIN.maxX - margin &&
    z >= GRAYBOX_TERRAIN.minZ + margin &&
    z <= GRAYBOX_TERRAIN.maxZ - margin
  );
}

/** Walkable: inside bounds and local slope <= limit (dh per meter). */
export function isGrayboxWalkable(x: number, z: number, maxSlope = 0.95): boolean {
  if (!isInsideGraybox(x, z)) return false;
  const e = 0.35;
  const dx = (grayboxHeightAt(x + e, z) - grayboxHeightAt(x - e, z)) / (2 * e);
  const dz = (grayboxHeightAt(x, z + e) - grayboxHeightAt(x, z - e)) / (2 * e);
  return Math.hypot(dx, dz) <= maxSlope;
}

/** Returns the nearest walkable point around x,z within a small search radius. */
export function resolveGrayboxPosition(x: number, z: number): { x: number; z: number } {
  if (isGrayboxWalkable(x, z)) return { x, z };
  for (let radius = 0.5; radius <= 4; radius += 0.5) {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const nx = x + Math.cos(a) * radius;
      const nz = z + Math.sin(a) * radius;
      if (isGrayboxWalkable(nx, nz)) return { x: nx, z: nz };
    }
  }
  return { x: GRAYBOX_GATE.x, z: GRAYBOX_GATE.z };
}