import type { InputController, VirtualInputAction } from './input';

/**
 * EW-02: touch / mobile controls.
 *
 * Minimal viable set: a bottom-left virtual stick (double-tap to sprint), a
 * bottom-right cluster of action buttons (light / heavy / dodge / jump /
 * interact) and a pause button. Look is handled by dragging on the canvas,
 * which the existing InputController drag-look path already supports; the
 * canvas just needs `touch-action: none` so the browser does not steal the
 * gesture. The overlay reuses the existing DOM overlays for title, intro,
 * dialogue, inventory and pause.
 */

export const TOUCH_STICK_RADIUS = 52;
export const TOUCH_STICK_DEADZONE = 0.14;
export const TOUCH_DOUBLE_TAP_MS = 320;

export interface TouchDebugState {
  available: boolean;
  visible: boolean;
  axes: { x: number; z: number };
  sprint: boolean;
}

export interface TouchControls {
  attach(): void;
  detach(): void;
  setEnabled(enabled: boolean): void;
  isAvailable(): boolean;
  getDebugState(): TouchDebugState;
}

interface StickSample {
  x: number;
  z: number;
  knobX: number;
  knobY: number;
}

/**
 * Maps a pointer offset from the stick centre to game axes: screen right is
 * +x, screen up is forward (+z, same sign as KeyW). Offsets are clamped to the
 * ring radius and values inside the dead zone read as zero.
 */
export function computeStickAxes(dx: number, dy: number, radius = TOUCH_STICK_RADIUS): StickSample {
  const length = Math.hypot(dx, dy);
  const safeRadius = Math.max(1, radius);
  const clamped = Math.min(length, safeRadius);
  const knobX = length > 0.0001 ? (dx / length) * clamped : 0;
  const knobY = length > 0.0001 ? (dy / length) * clamped : 0;
  let x = knobX / safeRadius;
  let z = -knobY / safeRadius;
  if (Math.hypot(x, z) < TOUCH_STICK_DEADZONE) {
    x = 0;
    z = 0;
  }
  return { x, z, knobX, knobY };
}

/** True when the primary pointer is coarse (touch) or the UA is a mobile browser. */
export function isTouchUiPreferred(win: Window | null = typeof window !== 'undefined' ? window : null): boolean {
  if (!win) return false;
  try {
    const coarse = typeof win.matchMedia === 'function' && win.matchMedia('(pointer: coarse)').matches;
    if (coarse) return true;
    const nav = win.navigator as Navigator & { maxTouchPoints?: number };
    const hasTouch = (nav.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in win;
    return hasTouch && /android|iphone|ipad|ipod|mobile/i.test(nav.userAgent ?? '');
  } catch {
    return false;
  }
}

function createEl<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createTouchControls(input: InputController): TouchControls {
  const available = isTouchUiPreferred();
  let attached = false;
  let enabled = false;
  let stickPointerId: number | null = null;
  let stickCenterX = 0;
  let stickCenterY = 0;
  let lastStickDownAt = -1e9;
  let sprintLatched = false;
  let axesX = 0;
  let axesZ = 0;

  const root = createEl('div', 'touch-controls hidden');
  root.id = 'touch-controls';
  root.setAttribute('aria-hidden', 'true');

  const stick = createEl('div', 'touch-stick');
  stick.id = 'touch-stick';
  stick.setAttribute('role', 'group');
  stick.setAttribute('aria-label', '移动摇杆');
  const ring = createEl('div', 'touch-stick-ring');
  const knob = createEl('div', 'touch-stick-knob');
  knob.id = 'touch-stick-knob';
  stick.append(ring, knob);

  const actions = createEl('div', 'touch-actions');
  const actionButtons: Array<{ action: VirtualInputAction; label: string; className: string }> = [
    { action: 'interact', label: '互动', className: 'touch-btn-interact' },
    { action: 'jump', label: '跳跃', className: 'touch-btn-jump' },
    { action: 'light', label: '轻击', className: 'touch-btn-light' },
    { action: 'heavy', label: '重击', className: 'touch-btn-heavy' },
    { action: 'dodge', label: '翻滚', className: 'touch-btn-dodge' },
  ];
  for (const spec of actionButtons) {
    const button = createEl('button', `touch-btn ${spec.className}`, spec.label);
    button.type = 'button';
    button.dataset.action = spec.action;
    button.setAttribute('aria-label', spec.label);
    actions.appendChild(button);
  }

  const pauseButton = createEl('button', 'touch-btn touch-btn-pause', '暂停');
  pauseButton.id = 'touch-pause';
  pauseButton.type = 'button';
  pauseButton.dataset.action = 'pause';
  pauseButton.setAttribute('aria-label', '暂停');

  // The pause button fills the free top-left cell of the action grid so the bottom
  // centre stays clear for the vital card on short landscape phones.
  actions.appendChild(pauseButton);
  root.append(stick, actions);
  if (!available) root.dataset.unavailable = 'true';

  function resetStick(): void {
    stickPointerId = null;
    sprintLatched = false;
    axesX = 0;
    axesZ = 0;
    knob.style.transform = '';
    stick.classList.remove('active', 'sprint');
    input.setVirtualAxes(0, 0);
    input.setVirtualSprint(false);
  }

  function updateStick(clientX: number, clientY: number): void {
    const sample = computeStickAxes(clientX - stickCenterX, clientY - stickCenterY);
    axesX = sample.x;
    axesZ = sample.z;
    knob.style.transform = `translate(${sample.knobX.toFixed(1)}px, ${sample.knobY.toFixed(1)}px)`;
    input.setVirtualAxes(sample.x, sample.z);
  }

  function onStickDown(event: PointerEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!enabled || stickPointerId !== null) return;
    const rect = stick.getBoundingClientRect();
    stickCenterX = rect.left + rect.width / 2;
    stickCenterY = rect.top + rect.height / 2;
    stickPointerId = event.pointerId;
    try {
      stick.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is best-effort (synthetic events cannot be captured).
    }
    const now = performance.now();
    if (now - lastStickDownAt <= TOUCH_DOUBLE_TAP_MS) {
      // Double-tap the stick: sprint while it stays held (Shift equivalent).
      sprintLatched = true;
      input.setVirtualSprint(true);
      stick.classList.add('sprint');
    }
    lastStickDownAt = now;
    stick.classList.add('active');
    updateStick(event.clientX, event.clientY);
  }

  function onStickMove(event: PointerEvent): void {
    if (event.pointerId !== stickPointerId) return;
    event.preventDefault();
    if (!sprintLatched) input.setVirtualSprint(false);
    updateStick(event.clientX, event.clientY);
  }

  function onStickEnd(event: PointerEvent): void {
    if (event.pointerId !== stickPointerId) return;
    resetStick();
  }

  function onActionDown(event: PointerEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!enabled) return;
    const button = event.currentTarget as HTMLButtonElement | null;
    const action = button?.dataset.action as VirtualInputAction | undefined;
    if (!action) return;
    input.queueVirtualAction(action);
    button?.classList.add('pressed');
  }

  function onActionUp(event: PointerEvent): void {
    const button = event.currentTarget as HTMLButtonElement | null;
    button?.classList.remove('pressed');
  }

  function onBlur(): void {
    if (stickPointerId !== null) resetStick();
  }

  function bindActionButton(button: HTMLButtonElement): void {
    button.addEventListener('pointerdown', onActionDown);
    button.addEventListener('pointerup', onActionUp);
    button.addEventListener('pointercancel', onActionUp);
    button.addEventListener('pointerleave', onActionUp);
  }

  const actionButtonList = Array.from(actions.querySelectorAll<HTMLButtonElement>('.touch-btn'));
  actionButtonList.push(pauseButton);

  function syncVisibility(): void {
    const show = attached && available && enabled;
    root.classList.toggle('hidden', !show);
    root.setAttribute('aria-hidden', show ? 'false' : 'true');
    if (!show) resetStick();
  }

  input.onEnabledChange = () => {
    setEnabled(input.isEnabled());
  };

  function setEnabled(value: boolean): void {
    enabled = value === true;
    syncVisibility();
  }

  return {
    attach() {
      if (attached) return;
      attached = true;
      if (available) document.body.classList.add('touch-ui');
      document.body.appendChild(root);
      stick.addEventListener('pointerdown', onStickDown);
      stick.addEventListener('pointermove', onStickMove);
      stick.addEventListener('pointerup', onStickEnd);
      stick.addEventListener('pointercancel', onStickEnd);
      stick.addEventListener('lostpointercapture', onStickEnd);
      for (const button of actionButtonList) bindActionButton(button);
      window.addEventListener('blur', onBlur);
      syncVisibility();
    },
    detach() {
      if (!attached) return;
      attached = false;
      stick.removeEventListener('pointerdown', onStickDown);
      stick.removeEventListener('pointermove', onStickMove);
      stick.removeEventListener('pointerup', onStickEnd);
      stick.removeEventListener('pointercancel', onStickEnd);
      stick.removeEventListener('lostpointercapture', onStickEnd);
      for (const button of actionButtonList) {
        button.removeEventListener('pointerdown', onActionDown);
        button.removeEventListener('pointerup', onActionUp);
        button.removeEventListener('pointercancel', onActionUp);
        button.removeEventListener('pointerleave', onActionUp);
      }
      window.removeEventListener('blur', onBlur);
      resetStick();
      root.remove();
      document.body.classList.remove('touch-ui');
    },
    setEnabled(value) {
      setEnabled(value);
      syncVisibility();
    },
    isAvailable() {
      return available;
    },
    getDebugState() {
      return {
        available,
        visible: attached && available && enabled && !root.classList.contains('hidden'),
        axes: { x: axesX, z: axesZ },
        sprint: sprintLatched,
      };
    },
  };
}
