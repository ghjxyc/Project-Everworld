export type VirtualInputAction = 'jump' | 'interact' | 'pause' | 'light' | 'heavy' | 'dodge';

export interface InputController {
  attach(): void;
  detach(): void;
  setEnabled(enabled: boolean): void;
  isEnabled(): boolean;
  requestPointerLock(): void;
  releasePointerLock(): void;
  isPointerLocked(): boolean;
  getMoveAxes(): { x: number; z: number };
  isSprinting(): boolean;
  consumeJump(): boolean;
  consumeInteract(): boolean;
  consumePause(): boolean;
  consumeLightAttack(): boolean;
  consumeHeavyAttack(): boolean;
  consumeDodge(): boolean;
  consumePerfToggle(): boolean;
  consumeLook(): { x: number; y: number };
  consumeZoom(): number;
  clearTransient(): void;
  /** Clears held keys, drag state and every transient queue (focus recovery). */
  resetState(): void;
  /** EW-02: virtual (touch) movement axes in -1..1, merged with keyboard axes. */
  setVirtualAxes(x: number, z: number): void;
  /** EW-02: virtual sprint latch (touch double-tap on the stick). */
  setVirtualSprint(active: boolean): void;
  /** EW-02: queue a one-shot action from the touch buttons. */
  queueVirtualAction(action: VirtualInputAction): void;
  /** EW-02: add a touch-drag look delta (pixels, same units as mouse drag). */
  addLookDelta(dx: number, dy: number): void;
  /** EW-02: fires whenever setEnabled() actually changes state. */
  onEnabledChange: ((enabled: boolean) => void) | null;
  onPointerLockLost: (() => void) | null;
}

export function createInput(canvas: HTMLCanvasElement): InputController {
  const keys = new Set<string>();
  let enabled = false;
  let dragging = false;
  let dragPointerId: number | null = null;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let jumpQueued = false;
  let interactQueued = false;
  let pauseQueued = false;
  let lightQueued = false;
  let heavyQueued = false;
  let dodgeQueued = false;
  let perfToggleQueued = false;
  let lookX = 0;
  let lookY = 0;
  let zoom = 0;
  let suppressingLockLoss = false;
  // EW-02: touch/virtual input state (always zero when no touch UI is active).
  let virtualX = 0;
  let virtualZ = 0;
  let virtualSprint = false;

  const controller: InputController = {
    onPointerLockLost: null,
    onEnabledChange: null,
    attach() {
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', onBlur);
      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      canvas.addEventListener('contextmenu', onContextMenu);
      document.addEventListener('pointerlockchange', onPointerLockChange);
    },
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    },
    setEnabled(value) {
      if (enabled === value) return;
      enabled = value;
      // Phase 15-A: both transitions drop transient queues. A queued pause /
      // interact / attack from before an overlay opened must never leak into
      // the next playing frame; disabling also forgets held keys.
      clearTransientQueue();
      if (!value) {
        keys.clear();
        dragging = false;
        dragPointerId = null;
        virtualX = 0;
        virtualZ = 0;
        virtualSprint = false;
      }
      controller.onEnabledChange?.(value);
    },
    isEnabled() {
      return enabled;
    },
    requestPointerLock() {
      if (document.pointerLockElement === canvas) return;
      try {
        const request = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
        if (request && typeof request.catch === 'function') {
          request.catch(() => {
            // Pointer lock rejection is expected in headless or embedded contexts; drag-look stays available.
          });
        }
      } catch {
        // Ignore unsupported pointer lock implementations.
      }
    },
    releasePointerLock() {
      if (document.pointerLockElement === canvas) {
        suppressingLockLoss = true;
        document.exitPointerLock();
      }
    },
    isPointerLocked() {
      return document.pointerLockElement === canvas;
    },
    getMoveAxes() {
      if (!enabled) return { x: 0, z: 0 };
      let x = virtualX;
      let z = virtualZ;
      if (keys.has('KeyW') || keys.has('ArrowUp')) z += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) z -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      const length = Math.hypot(x, z);
      if (length > 1) {
        x /= length;
        z /= length;
      }
      return { x, z };
    },
    isSprinting() {
      return enabled && (keys.has('ShiftLeft') || keys.has('ShiftRight') || virtualSprint);
    },
    consumeJump() {
      const result = jumpQueued;
      jumpQueued = false;
      return result;
    },
    consumeInteract() {
      const result = interactQueued;
      interactQueued = false;
      return result;
    },
    consumePause() {
      const result = pauseQueued;
      pauseQueued = false;
      return result;
    },
    consumeLightAttack() {
      const result = lightQueued;
      lightQueued = false;
      return result;
    },
    consumeHeavyAttack() {
      const result = heavyQueued;
      heavyQueued = false;
      return result;
    },
    consumeDodge() {
      const result = dodgeQueued;
      dodgeQueued = false;
      return result;
    },
    consumePerfToggle() {
      const result = perfToggleQueued;
      perfToggleQueued = false;
      return result;
    },
    consumeLook() {
      const result = { x: lookX, y: lookY };
      lookX = 0;
      lookY = 0;
      return result;
    },
    consumeZoom() {
      const result = zoom;
      zoom = 0;
      return result;
    },
    clearTransient() {
      clearTransientQueue();
    },
    resetState() {
      keys.clear();
      dragging = false;
      dragPointerId = null;
      virtualX = 0;
      virtualZ = 0;
      virtualSprint = false;
      clearTransientQueue();
    },
    setVirtualAxes(x, z) {
      virtualX = Number.isFinite(x) ? Math.max(-1, Math.min(1, x)) : 0;
      virtualZ = Number.isFinite(z) ? Math.max(-1, Math.min(1, z)) : 0;
    },
    setVirtualSprint(active) {
      virtualSprint = active === true;
    },
    queueVirtualAction(action) {
      if (!enabled) return;
      if (action === 'jump') jumpQueued = true;
      else if (action === 'interact') interactQueued = true;
      else if (action === 'pause') pauseQueued = true;
      else if (action === 'light') lightQueued = true;
      else if (action === 'heavy') heavyQueued = true;
      else if (action === 'dodge') dodgeQueued = true;
    },
    addLookDelta(dx, dy) {
      if (!enabled) return;
      if (Number.isFinite(dx)) lookX += dx;
      if (Number.isFinite(dy)) lookY += dy;
    },
  };

  function clearTransientQueue(): void {
    jumpQueued = false;
    interactQueued = false;
    // Phase 15-A: pauseQueued used to survive pauseGame()/resumeAfterLifeOverlay(),
    // re-pausing the game on the first resumed frame (Esc "lost"/time frozen).
    pauseQueued = false;
    lightQueued = false;
    heavyQueued = false;
    dodgeQueued = false;
    lookX = 0;
    lookY = 0;
    zoom = 0;
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.code === 'F3') {
      event.preventDefault();
      if (!event.repeat) perfToggleQueued = true;
      return;
    }
    if (event.code === 'Escape') {
      if (enabled) pauseQueued = true;
      return;
    }
    if (event.code === 'KeyP' && enabled && !event.repeat) {
      pauseQueued = true;
      return;
    }
    if (!enabled) return;
    if (
      event.code === 'Space' ||
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight'
    ) {
      event.preventDefault();
    }
    keys.add(event.code);
    if (event.repeat) return;
    if (event.code === 'Space') jumpQueued = true;
    if (event.code === 'KeyE') interactQueued = true;
    if (event.code === 'KeyJ') lightQueued = true;
    if (event.code === 'KeyK') heavyQueued = true;
    if (event.code === 'KeyF') dodgeQueued = true;
  }

  function onKeyUp(event: KeyboardEvent): void {
    keys.delete(event.code);
  }

  function onBlur(): void {
    keys.clear();
    dragging = false;
    dragPointerId = null;
  }

  function onPointerDown(event: PointerEvent): void {
    if (!enabled) return;
    // EW-02: touch drag-look. Touch pointers never take pointer lock (meaningless on
    // phones, and the synthetic lock acquired in tests would zero out movementX), so
    // the look delta is always derived from client coordinates.
    if (event.pointerType === 'touch') {
      dragging = true;
      dragPointerId = event.pointerId;
      lastPointerX = event.clientX;
      lastPointerY = event.clientY;
      return;
    }
    if (document.pointerLockElement === canvas) {
      if (event.button === 0) lightQueued = true;
      if (event.button === 2) heavyQueued = true;
      return;
    }
    if (event.button !== 0) return;
    dragging = true;
    dragPointerId = event.pointerId;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    controller.requestPointerLock();
  }

  function onPointerMove(event: PointerEvent): void {
    if (!enabled) return;
    if (event.pointerType !== 'touch' && document.pointerLockElement === canvas) {
      lookX += event.movementX;
      lookY += event.movementY;
      return;
    }
    if (!dragging || event.pointerId !== dragPointerId) return;
    lookX += event.clientX - lastPointerX;
    lookY += event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
  }

  function onPointerUp(event: PointerEvent): void {
    if (event.pointerId === dragPointerId) {
      dragging = false;
      dragPointerId = null;
    }
  }

  function onWheel(event: WheelEvent): void {
    if (!enabled) return;
    event.preventDefault();
    zoom += Math.sign(event.deltaY) * 0.38;
  }

  function onContextMenu(event: MouseEvent): void {
    if (enabled) event.preventDefault();
  }

  function onPointerLockChange(): void {
    if (document.pointerLockElement === canvas) {
      // Phase 15-A: re-acquiring the lock always clears any stale suppression
      // flag left by a release whose unlock event never arrived.
      suppressingLockLoss = false;
      return;
    }
    if (suppressingLockLoss) {
      suppressingLockLoss = false;
      return;
    }
    if (!enabled) return;
    // Losing the lock means the browser swallowed the Esc keydown; drop held
    // keys so no stale movement survives the pause.
    keys.clear();
    dragging = false;
    dragPointerId = null;
    controller.onPointerLockLost?.();
  }

  return controller;
}