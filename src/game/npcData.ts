import { normalizeMinuteOfDay, getTimePhase, type TimePhase } from './worldTime';

export type NpcId = 'keeper' | 'artisan' | 'ranger';
export type NpcActivity = 'patrol' | 'idle' | 'rest' | 'work' | 'patrolNight';

export interface NpcPoint {
  x: number;
  z: number;
}

export interface NpcScheduleSlot {
  activity: NpcActivity;
  label: string;
  anchor: NpcPoint;
  /** Optional looping patrol path sampled deterministically from world time. */
  path?: NpcPoint[];
}

export interface NpcDefinition {
  id: NpcId;
  name: string;
  role: string;
  epithet: string;
  palette: {
    robe: string;
    trim: string;
    skin: string;
    hair: string;
    accent: string;
  };
  moveSpeed: number;
  interactRadius: number;
  schedules: Record<TimePhase, NpcScheduleSlot>;
}

export const NPC_PHASE_START: Record<TimePhase, number> = {
  dawn: 5 * 60,
  day: 7 * 60,
  dusk: 17 * 60,
  night: 19 * 60 + 30,
};

export const NPC_PHASE_DURATION: Record<TimePhase, number> = {
  dawn: 120,
  day: 600,
  dusk: 150,
  night: 570,
};

/** 0..1 progress through the current phase; deterministic from world time. */
export function getPhaseProgress(phase: TimePhase, minuteOfDay: number): number {
  if (!Number.isFinite(minuteOfDay)) return 0;
  const minute = normalizeMinuteOfDay(minuteOfDay);
  const elapsed = (minute - NPC_PHASE_START[phase] + 1440) % 1440;
  return Math.min(1, Math.max(0, elapsed / NPC_PHASE_DURATION[phase]));
}

export const NPC_DEFINITIONS: readonly NpcDefinition[] = [
  {
    id: 'keeper',
    name: '岑岚',
    role: '星岚守望者',
    epithet: '守着驿火与旧路的人',
    palette: {
      robe: '#214247',
      trim: '#d6b170',
      skin: '#e7c3a1',
      hair: '#2c3138',
      accent: '#ffcf8a',
    },
    moveSpeed: 1.45,
    interactRadius: 2.65,
    schedules: {
      dawn: {
        activity: 'patrol',
        label: '巡视星岚广场',
        anchor: { x: 3.1, z: 35.2 },
        path: [
          { x: 3.1, z: 35.2 },
          { x: 2.1, z: 37.4 },
          { x: -1.8, z: 37.4 },
          { x: -3.1, z: 35.0 },
          { x: 0.0, z: 33.2 },
        ],
      },
      day: {
        activity: 'patrol',
        label: '巡视星岚广场',
        anchor: { x: 3.1, z: 35.2 },
        path: [
          { x: 3.1, z: 35.2 },
          { x: 2.2, z: 37.6 },
          { x: -1.8, z: 37.6 },
          { x: -3.1, z: 35.0 },
          { x: 0.0, z: 33.2 },
        ],
      },
      dusk: {
        activity: 'rest',
        label: '在驿火旁添柴',
        anchor: { x: 4.35, z: 31.85 },
      },
      night: {
        activity: 'rest',
        label: '在廊下歇息',
        anchor: { x: 7.9, z: 31.0 },
      },
    },
  },
  {
    id: 'artisan',
    name: '闻砚',
    role: '星岚工坊匠人',
    epithet: '把星光熬进灯油里的人',
    palette: {
      robe: '#4a3528',
      trim: '#e2bd7a',
      skin: '#e8c3a4',
      hair: '#3a2e28',
      accent: '#7fe4d2',
    },
    moveSpeed: 1.3,
    interactRadius: 2.5,
    schedules: {
      dawn: {
        activity: 'patrol',
        label: '去工坊西侧井台打水',
        anchor: { x: -2.6, z: 34.35 },
        path: [
          { x: -2.6, z: 34.35 },
          { x: -1.5, z: 35.6 },
          { x: -0.1, z: 36.1 },
          { x: -2.6, z: 34.35 },
        ],
      },
      day: {
        activity: 'work',
        label: '在星岚工坊炉前忙碌',
        anchor: { x: -2.6, z: 34.35 },
      },
      dusk: {
        activity: 'patrol',
        label: '把工具收回东廊工坊间',
        anchor: { x: 8.6, z: 28.6 },
        path: [
          { x: -2.6, z: 34.35 },
          { x: 2.8, z: 32.4 },
          { x: 6.2, z: 30.2 },
          { x: 8.6, z: 28.6 },
        ],
      },
      night: {
        activity: 'rest',
        label: '在东廊工坊间歇息',
        anchor: { x: 8.6, z: 28.6 },
      },
    },
  },
  {
    id: 'ranger',
    name: '云朔',
    role: '夜巡旅人',
    epithet: '只在灯亮时出门的人',
    palette: {
      robe: '#1e2f4c',
      trim: '#b9d1ff',
      skin: '#e1bea2',
      hair: '#1d2430',
      accent: '#8fe6ff',
    },
    moveSpeed: 1.65,
    interactRadius: 2.6,
    schedules: {
      dawn: {
        activity: 'idle',
        label: '在广场东侧看天色',
        anchor: { x: 4.6, z: 36.6 },
      },
      day: {
        activity: 'rest',
        label: '在亭畔补眠',
        anchor: { x: 16.3, z: 32.4 },
      },
      dusk: {
        activity: 'patrol',
        label: '沿广场东缘巡看',
        anchor: { x: 5.0, z: 33.8 },
        path: [
          { x: 5.0, z: 33.8 },
          { x: 5.2, z: 36.6 },
          { x: 3.6, z: 38.0 },
        ],
      },
      night: {
        activity: 'patrolNight',
        label: '沿星道夜巡',
        anchor: { x: 0.0, z: 25.2 },
        path: [
          { x: 0.0, z: 25.2 },
          { x: 3.2, z: 24.2 },
          { x: 3.4, z: 21.2 },
          { x: 0.0, z: 20.4 },
          { x: -3.4, z: 21.2 },
          { x: -3.2, z: 24.2 },
        ],
      },
    },
  },
];

export const NPC_BY_ID: Record<NpcId, NpcDefinition> = NPC_DEFINITIONS.reduce(
  (acc, definition) => {
    acc[definition.id] = definition;
    return acc;
  },
  {} as Record<NpcId, NpcDefinition>,
);

export const NPC_IDS = NPC_DEFINITIONS.map((definition) => definition.id);

export interface NpcPose {
  x: number;
  z: number;
  activity: NpcActivity;
  label: string;
  phase: TimePhase;
}

function samplePath(path: NpcPoint[], progress: number): NpcPoint {
  if (path.length === 0) return { x: 0, z: 0 };
  if (path.length === 1) return { ...path[0]! };
  const segments = path.length - 1;
  const cycle = segments * 2;
  const u = Math.min(cycle - 1e-6, Math.max(0, progress * cycle));
  if (u <= segments) {
    const index = Math.min(segments - 1, Math.floor(u));
    const t = u - index;
    const from = path[index]!;
    const to = path[index + 1]!;
    return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
  }
  const backward = cycle - u;
  const index = Math.min(segments - 1, Math.floor(backward));
  const t = backward - index;
  const from = path[index + 1]!;
  const to = path[index]!;
  return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
}

/**
 * Pure schedule evaluation: same world minute always produces the same pose,
 * which is what lets a page refresh restore NPC state without extra timers.
 */
export function getNpcPose(definition: NpcDefinition, minuteOfDay: number): NpcPose {
  const phase = getTimePhase(minuteOfDay);
  const slot = definition.schedules[phase];
  const progress = getPhaseProgress(phase, minuteOfDay);
  const point = slot.path && slot.path.length > 1 ? samplePath(slot.path, progress) : slot.anchor;
  return { x: point.x, z: point.z, activity: slot.activity, label: slot.label, phase };
}

export function getNpcScheduleLabel(definition: NpcDefinition, minuteOfDay: number): string {
  return definition.schedules[getTimePhase(minuteOfDay)].label;
}