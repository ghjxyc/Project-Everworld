import { describe, expect, it } from 'vitest';
import { BEACONS } from '../src/game/config';
import {
  activateBeacon,
  areAllBeaconsActivated,
  completeGate,
  createInitialProgress,
  getActivatedBeaconCount,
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

  it('does not unlock the gate before every beacon is active', () => {
    let progress = createInitialProgress();
    for (const beacon of BEACONS.slice(0, -1)) {
      progress = activateBeacon(progress, beacon.id).progress;
    }

    expect(areAllBeaconsActivated(progress)).toBe(false);
    expect(completeGate(progress).changed).toBe(false);
    expect(getObjective(progress).title).toContain('2 / 3');
  });

  it('moves the objective to the gate, then completes it once', () => {
    let progress = createInitialProgress();
    for (const beacon of BEACONS) {
      progress = activateBeacon(progress, beacon.id).progress;
    }

    expect(getObjective(progress).title).toBe('回到北侧星门');
    const completed = completeGate(progress);
    expect(completed.changed).toBe(true);
    expect(completed.progress.gateCompleted).toBe(true);
    expect(getObjective(completed.progress).complete).toBe(true);
    expect(completeGate(completed.progress).changed).toBe(false);
  });

  it('ignores unknown beacon identifiers', () => {
    const result = activateBeacon(createInitialProgress(), 'unknown');
    expect(result.changed).toBe(false);
    expect(result.progress.activatedBeacons).toEqual([]);
  });
});