export type ResourceKind = 'herb' | 'ore' | 'wood';
export type StationKind = 'workbench' | 'rest';

export interface ResourceNodeDefinition {
  id: string;
  kind: ResourceKind;
  name: string;
  itemId: string;
  /** Amount added to the backpack per completed harvest. */
  yieldCount: number;
  /** Channel time in seconds before the node yields its resource. */
  gatherTime: number;
  /** Seconds until a depleted node regrows. */
  respawnSeconds: number;
  /** Interaction distance in metres. */
  interactRadius: number;
  x: number;
  z: number;
  colliderRadius: number;
}

export interface StationDefinition {
  id: string;
  kind: StationKind;
  name: string;
  subtitle: string;
  prompt: string;
  x: number;
  z: number;
  yaw: number;
  interactRadius: number;
  /** QA/placement helper: position player at z + approachOffset facing north (yaw 0). */
  approachOffset: number;
}

export const MAX_RESOURCE_RESPAWN_MS = 60_000;
export const LANTERN_OIL_DURATION_MS = 90_000;
export const MAX_LANTERN_OIL_MS = LANTERN_OIL_DURATION_MS;

export const RESOURCE_NODES: readonly ResourceNodeDefinition[] = [
  {
    id: 'herb-1',
    kind: 'herb',
    name: '东径星辉草',
    itemId: 'starlight-grass',
    yieldCount: 2,
    gatherTime: 1.05,
    respawnSeconds: 14,
    interactRadius: 2.25,
    x: -5.6,
    z: 39.2,
    colliderRadius: 0.22,
  },
  {
    id: 'herb-2',
    kind: 'herb',
    name: '南坡星辉草',
    itemId: 'starlight-grass',
    yieldCount: 2,
    gatherTime: 1.05,
    respawnSeconds: 14,
    interactRadius: 2.25,
    x: 6.2,
    z: 24.8,
    colliderRadius: 0.22,
  },
  {
    id: 'herb-3',
    kind: 'herb',
    name: '林缘星辉草',
    itemId: 'starlight-grass',
    yieldCount: 2,
    gatherTime: 1.15,
    respawnSeconds: 16,
    interactRadius: 2.25,
    x: 33.5,
    z: 7.6,
    colliderRadius: 0.22,
  },
  {
    id: 'ore-1',
    kind: 'ore',
    name: '西坡星铁矿',
    itemId: 'star-ore',
    yieldCount: 2,
    gatherTime: 1.55,
    respawnSeconds: 20,
    interactRadius: 2.35,
    x: -7.8,
    z: 26.8,
    colliderRadius: 0.36,
  },
  {
    id: 'ore-2',
    kind: 'ore',
    name: '东道星铁矿',
    itemId: 'star-ore',
    yieldCount: 2,
    gatherTime: 1.55,
    respawnSeconds: 20,
    interactRadius: 2.35,
    x: 18.5,
    z: 10.5,
    colliderRadius: 0.36,
  },
  {
    id: 'wood-1',
    kind: 'wood',
    name: '南林沉霜木',
    itemId: 'frostwood',
    yieldCount: 2,
    gatherTime: 1.35,
    respawnSeconds: 18,
    interactRadius: 2.35,
    x: 9.5,
    z: 21.5,
    colliderRadius: 0.34,
  },
  {
    id: 'wood-2',
    kind: 'wood',
    name: '林径沉霜木',
    itemId: 'frostwood',
    yieldCount: 2,
    gatherTime: 1.35,
    respawnSeconds: 18,
    interactRadius: 2.35,
    x: 26.5,
    z: 2.5,
    colliderRadius: 0.34,
  },
  {
    id: 'herb-4',
    kind: 'herb',
    name: '芦苇星辉草',
    itemId: 'starlight-grass',
    yieldCount: 1,
    gatherTime: 1.2,
    respawnSeconds: 16,
    interactRadius: 2.25,
    x: 18,
    z: 91,
    colliderRadius: 0.22,
  },
  {
    id: 'ore-3',
    kind: 'ore',
    name: '浅滩沉星砂',
    itemId: 'sunken-sand',
    yieldCount: 1,
    gatherTime: 1.7,
    respawnSeconds: 24,
    interactRadius: 2.35,
    x: 26,
    z: 99,
    colliderRadius: 0.36,
  },
  {
    id: 'ore-4',
    kind: 'ore',
    name: '西塘沉星砂',
    itemId: 'sunken-sand',
    yieldCount: 1,
    gatherTime: 1.7,
    respawnSeconds: 24,
    interactRadius: 2.35,
    x: -38,
    z: 98,
    colliderRadius: 0.36,
  },
{
    id: 'frost-salt-1',
    kind: 'ore',
    name: '盐镜霜盐晶',
    itemId: 'frost-salt',
    yieldCount: 1,
    gatherTime: 1.15,
    respawnSeconds: 60,
    interactRadius: 2.4,
    x: 14,
    z: -100,
    colliderRadius: 0.3,
  },
  {
    id: 'frost-salt-2',
    kind: 'ore',
    name: '听风脊霜盐晶',
    itemId: 'frost-salt',
    yieldCount: 1,
    gatherTime: 1.2,
    respawnSeconds: 60,
    interactRadius: 2.4,
    x: 32,
    z: -137,
    colliderRadius: 0.3,
  },
] as const;

export const RESOURCE_NODE_IDS: readonly string[] = RESOURCE_NODES.map((node) => node.id);
const RESOURCE_NODE_INDEX = new Map<string, ResourceNodeDefinition>(RESOURCE_NODES.map((node) => [node.id, node]));

export const LIFE_STATIONS: readonly StationDefinition[] = [
  {
    id: 'workbench',
    kind: 'workbench',
    name: '星岚工坊',
    subtitle: 'XINGLAN WORKBENCH · 工作台',
    prompt: '使用 · 星岚工坊',
    x: -5.2,
    z: 33.4,
    yaw: 0.18,
    interactRadius: 2.75,
    approachOffset: 2.15,
  },
  {
    id: 'rest',
    kind: 'rest',
    name: '驿火休憩处',
    subtitle: 'WAYSTATION EMBER · 休息点',
    prompt: '休憩 · 驿火',
    x: 6.8,
    z: 30.0,
    yaw: -0.42,
    interactRadius: 2.85,
    approachOffset: 2.35,
  },
] as const;

const STATION_INDEX = new Map<string, StationDefinition>(LIFE_STATIONS.map((station) => [station.id, station]));

export function getResourceNodeDefinition(id: string): ResourceNodeDefinition | undefined {
  return RESOURCE_NODE_INDEX.get(id);
}

export function getStationDefinition(id: string): StationDefinition | undefined {
  return STATION_INDEX.get(id);
}

export function isResourceNodeReady(depletedNodes: Readonly<Record<string, number>>, nodeId: string, now: number): boolean {
  const readyAt = depletedNodes[nodeId];
  return !(typeof readyAt === 'number' && Number.isFinite(readyAt) && readyAt > now);
}

export function getNodeRespawnRemainingMs(depletedNodes: Readonly<Record<string, number>>, nodeId: string, now: number): number {
  const readyAt = depletedNodes[nodeId];
  if (typeof readyAt !== 'number' || !Number.isFinite(readyAt)) return 0;
  return Math.max(0, readyAt - now);
}