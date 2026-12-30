export const WORLD_RADIUS = 72;
export const PLAYABLE_RADIUS = 64;
export const WATER_LEVEL = -0.15;
export const PLAYER_RADIUS = 0.42;

export interface Point2 {
  x: number;
  z: number;
}

export interface BeaconDefinition {
  id: string;
  order: number;
  name: string;
  subtitle: string;
  x: number;
  z: number;
  color: number;
  interactRadius: number;
  hint: string;
}

export interface GateDefinition {
  id: string;
  name: string;
  x: number;
  z: number;
  interactRadius: number;
}

export interface BridgeDefinition {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  width: number;
  deckY: number;
}

export const WETLAND_BOUNDS = {
  minX: -48,
  maxX: 48,
  minZ: 64,
  maxZ: 120,
  corridorMinX: -13,
  corridorMaxX: 13,
  corridorMinZ: 52,
  corridorMaxZ: 80,
} as const;

export const WETLAND_SPOTS = {
  entry: { x: 0, z: 68 },
  pool: { x: 2, z: 90 },
  ferry: { x: -22, z: 86 },
  ferryStele: { x: -23.4, z: 86.6 },
  ferryLamp: { x: -24.2, z: 87.6 },
  ferryLog: { x: -20, z: 87.5 },
  reeds: { x: 16, z: 92 },
  camp: { x: -10, z: 102 },
  tower: { x: 34, z: 108 },
  towerBeacon: { x: 28.5, z: 108.5 },
  westPool: { x: -38, z: 98 },
} as const;

/**
 * Phase 08-C: Frostveil Saltlands — approved vertical slice north of Xinglan.
 * Region IDs and bounds are shared by terrain, collision, minimap and save.
 */
export const FROSTVEIL_BOUNDS = {
  minX: -56,
  maxX: 56,
  minZ: -192,
  maxZ: -64,
  corridorMinX: -10,
  corridorMaxX: 10,
  corridorMinZ: -86,
  corridorMaxZ: -56,
} as const;

export const FROSTVEIL_SPOTS = {
  northGate: { x: 0, z: -60 },
  trailMarker: { x: 0, z: -82 },
  basin: { x: 0, z: -108 },
  basinShrine: { x: 11, z: -112 },
  windRidge: { x: 26, z: -144 },
  ridgeOverlook: { x: 22, z: -139 },
  observatory: { x: -10, z: -174 },
  observatoryDial: { x: -10, z: -168.6 },
  saltNode: { x: 14, z: -100 },
  crystalNode: { x: 32, z: -137 },
} as const;

export const FROSTVEIL_PATH: readonly Point2[] = [
  { x: 0, z: -60 },
  { x: 0, z: -82 },
  { x: 0, z: -98 },
  { x: 0, z: -108 },
  { x: 8, z: -118 },
  { x: 16, z: -128 },
  { x: 23, z: -139 },
  { x: 26, z: -144 },
  { x: 16, z: -154 },
  { x: 2, z: -164 },
  { x: -10, z: -172 },
];

export interface DeckDefinition {
  id: string;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  width: number;
  deckY: number;
}

export const WETLAND_DECKS: readonly DeckDefinition[] = [
  {
    id: 'ferry-pier',
    ax: -22.4,
    az: 86.1,
    bx: -15.2,
    bz: 90.4,
    width: 1.9,
    deckY: 1.32,
  },
  {
    id: 'reed-boardwalk',
    ax: 12.2,
    az: 91.0,
    bx: 20.0,
    bz: 95.2,
    width: 1.7,
    deckY: 0.42,
  },
] as const;

export const START_POSITION: Point2 & { yaw: number } = {
  x: 0,
  z: 35,
  yaw: 0,
};

export const BEACONS: readonly BeaconDefinition[] = [
  {
    id: 'grove',
    order: 1,
    name: '东林信标',
    subtitle: '苔金林',
    x: 40,
    z: 4,
    color: 0x8fe8d0,
    interactRadius: 3.6,
    hint: '沿东侧林径前行，穿过金色树影。',
  },
  {
    id: 'pool',
    order: 2,
    name: '镜池信标',
    subtitle: '水镜岛',
    x: -42,
    z: -18,
    color: 0x9dccff,
    interactRadius: 3.6,
    hint: '经西侧石桥进入镜池中央的小岛。',
  },
  {
    id: 'ridge',
    order: 3,
    name: '高坡信标',
    subtitle: '残垣台',
    x: -26,
    z: 40,
    color: 0xffd38d,
    interactRadius: 3.6,
    hint: '从驿站西南侧缓坡登上残垣高台。',
  },
  {
    id: 'wetland',
    order: 4,
    name: '落星台信标',
    subtitle: '沉星渡',
    x: WETLAND_SPOTS.towerBeacon.x,
    z: WETLAND_SPOTS.towerBeacon.z,
    color: 0xa6efcf,
    interactRadius: 3.6,
    hint: '从南坡缺口下行，沿沉星潭浅滩往落星台。',
  },
] as const;

/** The three legacy beacons that unlock the Astral Gate. `wetland` is an independent 4th beacon. */
export const GATE_BEACON_IDS: readonly string[] = ['grove', 'pool', 'ridge'];
export const GATE_BEACON_COUNT = GATE_BEACON_IDS.length;

export function isGateBeaconId(id: string): boolean {
  return GATE_BEACON_IDS.includes(id);
}

export const ASTRAL_GATE: GateDefinition = {
  id: 'astral-gate',
  name: '星门',
  x: 0,
  z: -34,
  interactRadius: 5.4,
};

export const BRIDGE: BridgeDefinition = {
  ax: -23.2,
  az: -13.6,
  bx: -39.2,
  bz: -17.8,
  width: 3.2,
  deckY: 0.78,
};

export const PAVILION = {
  x: 12,
  z: 32.5,
};

export const OBSERVATORY = {
  x: 47,
  z: -25,
};

export const PATHS: readonly (readonly Point2[])[] = [
  [
    { x: 0, z: 39 },
    { x: 0, z: 27 },
    { x: 2, z: 15 },
    { x: 0, z: 2 },
    { x: 0, z: -10 },
    { x: 0, z: -28 },
  ],
  [
    { x: 0, z: 2 },
    { x: 9, z: -1 },
    { x: 22, z: 5 },
    { x: 35, z: 4 },
  ],
  [
    { x: 0, z: 2 },
    { x: -10, z: -5 },
    { x: -19, z: -11 },
    { x: -23.2, z: -13.6 },
  ],
  [
    { x: 0, z: 27 },
    { x: -9, z: 30 },
    { x: -18, z: 36 },
    { x: -25, z: 39.5 },
  ],
  [
    { x: 35, z: 4 },
    { x: 43, z: -5 },
    { x: 47, z: -21 },
  ],
  [
    { x: 0, z: -28 },
    { x: 0, z: -34 },
  ],
  [
    { x: 0, z: 39 },
    { x: 0, z: 50 },
    { x: 0, z: 60 },
    { x: 0, z: 68 },
    { x: -8, z: 73 },
    { x: -15, z: 79 },
    { x: -22, z: 86 },
  ],
  [
    { x: 0, z: 68 },
    { x: 2, z: 77 },
    { x: 2, z: 86 },
    { x: 8, z: 90 },
    { x: 16, z: 92 },
  ],
  [
    { x: 16, z: 92 },
    { x: 23, z: 96 },
    { x: 27, z: 102 },
    { x: 30, z: 106 },
    { x: 34, z: 108 },
  ],
  [
    { x: -22, z: 86 },
    { x: -20, z: 94 },
    { x: -14, z: 99 },
    { x: -10, z: 102 },
  ],
  [
    { x: -10, z: 102 },
    { x: -2, z: 103 },
    { x: 8, z: 105 },
    { x: 18, z: 106 },
    { x: 26, z: 107 },
    { x: 30, z: 108 },
    { x: 34, z: 108 },
  ],
  [
    { x: -22, z: 86 },
    { x: -30, z: 92 },
    { x: -38, z: 98 },
  ],
] as const;