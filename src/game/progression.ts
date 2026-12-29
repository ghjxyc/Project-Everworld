import { BEACONS, type BeaconDefinition } from './config';

export interface GameProgress {
  activatedBeacons: string[];
  gateCompleted: boolean;
}

export interface ObjectiveView {
  title: string;
  detail: string;
  progressText: string;
  complete: boolean;
}

export const createInitialProgress = (): GameProgress => ({
  activatedBeacons: [],
  gateCompleted: false,
});

export const getBeaconById = (id: string): BeaconDefinition | undefined =>
  BEACONS.find((beacon) => beacon.id === id);

export const isBeaconActivated = (progress: GameProgress, id: string): boolean =>
  progress.activatedBeacons.includes(id);

export const getActivatedBeaconCount = (progress: GameProgress): number =>
  BEACONS.filter((beacon) => progress.activatedBeacons.includes(beacon.id)).length;

export const areAllBeaconsActivated = (progress: GameProgress): boolean =>
  getActivatedBeaconCount(progress) === BEACONS.length;

export function activateBeacon(
  progress: GameProgress,
  id: string,
): { progress: GameProgress; changed: boolean } {
  if (!getBeaconById(id) || progress.activatedBeacons.includes(id)) {
    return { progress, changed: false };
  }

  return {
    progress: {
      ...progress,
      activatedBeacons: [...progress.activatedBeacons, id],
    },
    changed: true,
  };
}

export function completeGate(
  progress: GameProgress,
): { progress: GameProgress; changed: boolean } {
  if (!areAllBeaconsActivated(progress) || progress.gateCompleted) {
    return { progress, changed: false };
  }

  return {
    progress: { ...progress, gateCompleted: true },
    changed: true,
  };
}

export function getObjective(progress: GameProgress): ObjectiveView {
  const count = getActivatedBeaconCount(progress);
  const total = BEACONS.length;

  if (progress.gateCompleted) {
    return {
      title: '星门已苏醒',
      detail: '三座信标与暮辉之环重新共鸣。继续在星岚驿自由漫步。',
      progressText: `${count} / ${total}`,
      complete: true,
    };
  }

  if (count === total) {
    return {
      title: '回到北侧星门',
      detail: '三座信标已经亮起。前往高台，让星门重新睁开眼。',
      progressText: `${count} / ${total}`,
      complete: false,
    };
  }

  const nextBeacon = BEACONS.find((beacon) => !progress.activatedBeacons.includes(beacon.id));
  return {
    title: `唤醒星辉信标（${count} / ${total}）`,
    detail: nextBeacon ? nextBeacon.hint : '继续探索星岚驿。',
    progressText: `${count} / ${total}`,
    complete: false,
  };
}

export function getNearestUnactivatedBeacon(
  progress: GameProgress,
  x: number,
  z: number,
): BeaconDefinition | undefined {
  let nearest: BeaconDefinition | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const beacon of BEACONS) {
    if (progress.activatedBeacons.includes(beacon.id)) continue;
    const distance = Math.hypot(x - beacon.x, z - beacon.z);
    if (distance < nearestDistance) {
      nearest = beacon;
      nearestDistance = distance;
    }
  }

  return nearest;
}