import { describe, expect, it } from 'vitest';
import { computeStickAxes, isTouchUiPreferred, TOUCH_STICK_DEADZONE, TOUCH_STICK_RADIUS } from '../src/game/touchControls';
import { createInput } from '../src/game/input';

describe('EW-02 touch controls (pure helpers)', () => {
  it('maps stick offsets to game axes: right = +x, up = forward (+z)', () => {
    const up = computeStickAxes(0, -TOUCH_STICK_RADIUS);
    expect(up.x).toBeCloseTo(0, 5);
    expect(up.z).toBeCloseTo(1, 5);
    expect(up.knobY).toBeCloseTo(-TOUCH_STICK_RADIUS, 5);

    const right = computeStickAxes(TOUCH_STICK_RADIUS / 2, 0);
    expect(right.x).toBeCloseTo(0.5, 5);
    expect(right.z).toBeCloseTo(0, 5);

    const down = computeStickAxes(0, TOUCH_STICK_RADIUS);
    expect(down.z).toBeCloseTo(-1, 5);
  });

  it('clamps the knob to the ring and zeroes the dead zone', () => {
    const far = computeStickAxes(400, 300);
    expect(Math.hypot(far.knobX, far.knobY)).toBeCloseTo(TOUCH_STICK_RADIUS, 5);
    expect(Math.hypot(far.x, far.z)).toBeCloseTo(1, 5);

    const tiny = computeStickAxes(TOUCH_STICK_DEADZONE * TOUCH_STICK_RADIUS * 0.5, 0);
    expect(tiny.x).toBe(0);
    expect(tiny.z).toBe(0);

    const center = computeStickAxes(0, 0);
    expect(center).toEqual({ x: 0, z: 0, knobX: 0, knobY: 0 });
  });

  it('detects coarse-pointer / mobile devices', () => {
    const coarseWindow = {
      matchMedia: () => ({ matches: true }),
      navigator: { maxTouchPoints: 5, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' },
    } as unknown as Window;
    expect(isTouchUiPreferred(coarseWindow)).toBe(true);

    const desktop = {
      matchMedia: () => ({ matches: false }),
      navigator: { maxTouchPoints: 0, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    } as unknown as Window;
    expect(isTouchUiPreferred(desktop)).toBe(false);
  });
});

describe('EW-02 virtual input merges into the existing input controller', () => {
  const fakeCanvas = {
    addEventListener() {},
    removeEventListener() {},
    requestPointerLock() {},
  } as unknown as HTMLCanvasElement;

  it('merges virtual axes with keyboard axes, normalizes and is cleared on disable', () => {
    const input = createInput(fakeCanvas);
    input.setEnabled(true);
    expect(input.getMoveAxes()).toEqual({ x: 0, z: 0 });

    input.setVirtualAxes(0, 1);
    expect(input.getMoveAxes()).toEqual({ x: 0, z: 1 });

    input.setVirtualAxes(1, 1);
    const diagonal = input.getMoveAxes();
    expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(1, 5);

    input.setEnabled(false);
    expect(input.getMoveAxes()).toEqual({ x: 0, z: 0 });
  });

  it('queues one-shot actions only while enabled and exposes look deltas', () => {
    const input = createInput(fakeCanvas);
    input.queueVirtualAction('light');
    expect(input.consumeLightAttack()).toBe(false);

    input.setEnabled(true);
    input.queueVirtualAction('light');
    input.queueVirtualAction('heavy');
    input.queueVirtualAction('dodge');
    input.queueVirtualAction('jump');
    input.queueVirtualAction('interact');
    expect(input.consumeLightAttack()).toBe(true);
    expect(input.consumeHeavyAttack()).toBe(true);
    expect(input.consumeDodge()).toBe(true);
    expect(input.consumeJump()).toBe(true);
    expect(input.consumeInteract()).toBe(true);
    expect(input.consumeLightAttack()).toBe(false);

    input.addLookDelta(12, -4);
    expect(input.consumeLook()).toEqual({ x: 12, y: -4 });
    expect(input.consumeLook()).toEqual({ x: 0, y: 0 });

    input.queueVirtualAction('pause');
    expect(input.consumePause()).toBe(true);
  });

  it('latches sprint from the stick double-tap and clears it on disable', () => {
    const input = createInput(fakeCanvas);
    input.setEnabled(true);
    expect(input.isSprinting()).toBe(false);
    input.setVirtualSprint(true);
    expect(input.isSprinting()).toBe(true);
    input.setEnabled(false);
    input.setEnabled(true);
    expect(input.isSprinting()).toBe(false);
  });

  it('notifies onEnabledChange exactly when the state flips', () => {
    const input = createInput(fakeCanvas);
    const seen: boolean[] = [];
    input.onEnabledChange = (value) => seen.push(value);
    input.setEnabled(true);
    input.setEnabled(true);
    input.setEnabled(false);
    expect(seen).toEqual([true, false]);
  });
});
