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
] as const;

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
] as const;