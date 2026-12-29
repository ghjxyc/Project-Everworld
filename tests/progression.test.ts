import { describe, expect, it } from 'vitest';
import { BEACONS, GATE_BEACON_COUNT } from '../src/game/config';
import {
  GATE_BEACONS,
  activateBeacon,
  areAllBeaconsActivated,
  completeGate,
  createInitialProgress,
  getActivatedBeaconCount,
  getNearestUnactivatedBeacon,
  getObjective,
} from '../src/game/progression';

describe('progression state machine', () => {
  it('activates each beacon once and updates the objective', () => {
    let progress = createInitialProgress();
    const first = activateBeacon(progress, 'grove');

    expect(first.changed).toBe(true);
    expect(getActivatedBeaconCount(first.progress)).toBe(1);
    expect(getObjective(first.progress).title).toContain('1 / 3');

    const duplicate = activateBeacon(first.progress, 'grove');
    expect(duplicate.changed).toBe(false);
    progress = first.progress;
    expect(getActivatedBeaconCount(progress)).toBe(1);
  });

  it('does not unlock the gate before every gate beacon is active (wetland beacon excluded)', () => {
    let progress = createInitialProgress();
    for (const beacon of GATE_BEACONS.slice(0, 2)) {
      progress = activateBeacon(progress, beacon.id).progress;
    }
    // Fourth wetland beacon alone must not advance or unlock the gate.
    progress = activateBeacon(progress, 'wetland').progress;

    expect(getActivatedBeaconCount(progress)).toBe(2);
    expect(areAllBeaconsActivated(progress)).toBe(false);
    expect(completeGate(progress).changed).toBe(false);
    expect(getObjective(progress).title).toContain('2 / 3');
  });

  it('moves the objective to the gate, then completes it once', () => {
    let progress = createInitialProgress();
    for (const beacon of GATE_BEACONS) {
      progress = activateBeacon(progress, beacon.id).progress;
    }

    expect(getActivatedBeaconCount(progress)).toBe(GATE_BEACON_COUNT);
    expect(areAllBeaconsActivated(progress)).toBe(true);
    expect(getObjective(progress).title).toBe('回到北侧星门');
    const completed = completeGate(progress);
    expect(completed.changed).toBe(true);
    expect(completed.progress.gateCompleted).toBe(true);
    expect(getObjective(completed.progress).complete).toBe(true);
    expect(completeGate(completed.progress).changed).toBe(false);
  });

  it('tracks the fourth wetland beacon independently from the gate', () => {
    let progress = createInitialProgress();
    for (const beacon of GATE_BEACONS) {
      progress = activateBeacon(progress, beacon.id).progress;
    }
    const gateCompleted = completeGate(progress).progress;
    const withWetland = activateBeacon(gateCompleted, 'wetland');
    expect(withWetland.changed).toBe(true);
    expect(withWetland.progress.activatedBeacons).toContain('wetland');
    expect(getActivatedBeaconCount(withWetland.progress)).toBe(3);
    expect(getObjective(withWetland.progress).progressText).toBe('3 / 3');
    expect(getObjective(withWetland.progress).complete).toBe(true);
    expect(activateBeacon(withWetland.progress, 'wetland').changed).toBe(false);
    expect(BEACONS).toHaveLength(4);
  });

  it('nearest unfinished beacon guidance only points at gate beacons', () => {
    const progress = { activatedBeacons: ['grove', 'pool', 'ridge'], gateCompleted: true };
    expect(getNearestUnactivatedBeacon(progress, 28.5, 108.5)).toBeUndefined();

    const partial = { activatedBeacons: [], gateCompleted: false };
    // Standing right beside the wetland beacon still points at the nearest gate beacon.
    const nearest = getNearestUnactivatedBeacon(partial, 28.5, 108.5);
    expect(nearest?.id).toBe('ridge');
  });

  it('ignores unknown beacon identifiers', () => {
    const result = activateBeacon(createInitialProgress(), 'unknown');
    expect(result.changed).toBe(false);
    expect(result.progress.activatedBeacons).toEqual([]);
  });
});