import { describe, expect, it } from 'vitest';
import { dialogueChoiceIndexFromCode, isDialogueChoiceArmed } from '../src/game/dialogueKeys';
import {
  shouldCancelGatherForMove,
  updateGatherArming,
} from '../src/game/interactionRules';
import { pickNewerSave, saveStamp } from '../src/game/storage';
import {
  createInitialTutorial,
  createTutorialContext,
  pickTutorialHint,
} from '../src/game/tutorial';
import { DEFAULT_TIME_SCALE, advanceWorldTime, createInitialWorldTime } from '../src/game/worldTime';

describe('Phase 15-A: dialogue number keys and choice click arming', () => {
  it('maps top-row and numpad 1-9 to zero-based choice indexes', () => {
    expect(dialogueChoiceIndexFromCode('Digit1')).toBe(0);
    expect(dialogueChoiceIndexFromCode('Digit2')).toBe(1);
    expect(dialogueChoiceIndexFromCode('Digit9')).toBe(8);
    expect(dialogueChoiceIndexFromCode('Numpad1')).toBe(0);
    expect(dialogueChoiceIndexFromCode('Numpad9')).toBe(8);
  });

  it('ignores non-choice keys and out-of-range digits', () => {
    expect(dialogueChoiceIndexFromCode('Digit0')).toBeNull();
    expect(dialogueChoiceIndexFromCode('KeyE')).toBeNull();
    expect(dialogueChoiceIndexFromCode('Enter')).toBeNull();
    expect(dialogueChoiceIndexFromCode('Escape')).toBeNull();
  });

  it('keeps fresh choice buttons disarmed against double-click carry-over', () => {
    expect(isDialogueChoiceArmed(1000, 1050, 260)).toBe(false);
    expect(isDialogueChoiceArmed(1000, 1260, 260)).toBe(true);
    expect(isDialogueChoiceArmed(0, 50, 260)).toBe(true);
  });
});

describe('Phase 15-A: gather channel movement arming', () => {
  it('does not cancel when movement keys were already held at channel start', () => {
    // E pressed while W is still held: channel starts with armed = false.
    let armed = false;
    // Next frames: W remains held (hasAxes = true).
    armed = updateGatherArming(armed, true);
    expect(armed).toBe(false);
    expect(shouldCancelGatherForMove(armed, true)).toBe(false);
  });

  it('cancels only after the held keys were released and movement is pressed again', () => {
    let armed = false;
    armed = updateGatherArming(armed, true);
    expect(shouldCancelGatherForMove(armed, true)).toBe(false);
    // Player releases W.
    armed = updateGatherArming(armed, false);
    expect(armed).toBe(true);
    expect(shouldCancelGatherForMove(armed, false)).toBe(false);
    // Player presses a movement key again -> cancels.
    expect(shouldCancelGatherForMove(armed, true)).toBe(true);
  });

  it('arms immediately when no movement key was held at start', () => {
    const armed = updateGatherArming(true, false);
    expect(armed).toBe(true);
    expect(shouldCancelGatherForMove(armed, true)).toBe(true);
    expect(shouldCancelGatherForMove(armed, false)).toBe(false);
  });
});

describe('Phase 15-A: save mirror selection', () => {
  it('prefers the newer snapshot regardless of which mirror produced it', () => {
    const primary = { savedAt: 1000, from: 'indexeddb' };
    const fallback = { savedAt: 1500, from: 'localstorage' };
    expect(pickNewerSave(primary, fallback)).toBe(fallback);
    expect(pickNewerSave(fallback, primary)).toBe(fallback);
  });

  it('keeps the primary copy on equal timestamps and tolerates missing copies', () => {
    const primary = { savedAt: 1000, from: 'indexeddb' };
    const fallback = { savedAt: 1000, from: 'localstorage' };
    expect(pickNewerSave(primary, fallback)).toBe(primary);
    expect(pickNewerSave(null, fallback)).toBe(fallback);
    expect(pickNewerSave(primary, null)).toBe(primary);
    expect(pickNewerSave(null, null)).toBeNull();
  });

  it('parses ISO string savedAt (the format saveFromState actually writes)', () => {
    const older = { savedAt: '2026-12-30T10:00:00.000Z', from: 'indexeddb' };
    const newer = { savedAt: '2026-12-30T10:00:20.000Z', from: 'localstorage' };
    expect(saveStamp(newer)).toBeGreaterThan(saveStamp(older));
    expect(pickNewerSave(older, newer)).toBe(newer);
    expect(pickNewerSave(newer, older)).toBe(newer);
  });

  it('treats malformed savedAt as oldest', () => {
    expect(saveStamp(null)).toBe(Number.NEGATIVE_INFINITY);
    expect(saveStamp({ savedAt: 'oops' })).toBe(Number.NEGATIVE_INFINITY);
    expect(saveStamp({ savedAt: Number.NaN })).toBe(Number.NEGATIVE_INFINITY);
    const valid = { savedAt: 10 };
    const invalid = { savedAt: 'oops' };
    expect(pickNewerSave(invalid, valid)).toBe(valid);
  });
});

describe('Phase 15-A: tutorial hint priority', () => {
  it('shows the gather hint (not generic interact) when standing at a resource node', () => {
    const tutorial = createInitialTutorial();
    const ctx = createTutorialContext({
      elapsed: 20,
      anyPrompt: true,
      promptKind: 'resource',
      gatheredCount: 0,
    });
    const hint = pickTutorialHint(tutorial, ctx, null, 0);
    expect(hint?.id).toBe('gather');
  });

  it('still honors cooldown, active hint and the master switch', () => {
    const tutorial = createInitialTutorial();
    const ctx = createTutorialContext({ anyPrompt: true, promptKind: 'resource' });
    expect(pickTutorialHint(tutorial, ctx, null, 3)).toBeNull();
    expect(pickTutorialHint(tutorial, ctx, 'move', 0)).toBeNull();
    expect(pickTutorialHint({ ...tutorial, enabled: false }, ctx, null, 0)).toBeNull();
  });
});

describe('Phase 15-G: world clock FPS consistency', () => {
  const FPS_SAMPLES = [10, 15, 30, 60, 144];
  const REAL_SECONDS = 30;
  const CLOCK_DT_CAP = 0.25;

  function simulate(fps: number, clampSeconds: number) {
    let time = createInitialWorldTime();
    const frames = Math.round(fps * REAL_SECONDS);
    const rawDt = 1 / fps;
    for (let i = 0; i < frames; i += 1) {
      time = advanceWorldTime(time, Math.min(rawDt, clampSeconds));
    }
    return time;
  }

  it('advances the same game minutes at 10-144 fps when clock dt is capped at 0.25 s', () => {
    const expectedDelta = REAL_SECONDS * DEFAULT_TIME_SCALE;
    for (const fps of FPS_SAMPLES) {
      const time = simulate(fps, CLOCK_DT_CAP);
      const delta = time.minuteOfDay - createInitialWorldTime().minuteOfDay;
      expect(delta).toBeCloseTo(expectedDelta, 4);
    }
  });

  it('documents the old bug: the 0.05 s simulation clamp slowed the clock below 20 fps', () => {
    const tenFps = simulate(10, 0.05);
    const sixtyFps = simulate(60, 0.05);
    const tenDelta = tenFps.minuteOfDay - createInitialWorldTime().minuteOfDay;
    const sixtyDelta = sixtyFps.minuteOfDay - createInitialWorldTime().minuteOfDay;
    // 10 fps only advanced half of the real-time minutes at 0.05 s per frame.
    expect(tenDelta).toBeCloseTo(sixtyDelta / 2, 4);
    // The 30-minute day baseline itself is unchanged.
    expect(DEFAULT_TIME_SCALE).toBeCloseTo(0.8, 6);
  });
});
