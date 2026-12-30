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
  onPointerLockLost: (() => void) | null;
}

export function createInput(canvas: HTMLCanvasElement): InputController {
  const keys = new Set<string>();
  let enabled = false;
  let dragging = false;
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

  const controller: InputController = {
    onPointerLockLost: null,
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
      }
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
      let x = 0;
      let z = 0;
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
      return enabled && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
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
      clearTransientQueue();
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
  }

  function onPointerDown(event: PointerEvent): void {
    if (!enabled) return;
    if (document.pointerLockElement === canvas) {
      if (event.button === 0) lightQueued = true;
      if (event.button === 2) heavyQueued = true;
      return;
    }
    if (event.button !== 0) return;
    dragging = true;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
    controller.requestPointerLock();
  }

  function onPointerMove(event: PointerEvent): void {
    if (!enabled) return;
    if (document.pointerLockElement === canvas) {
      lookX += event.movementX;
      lookY += event.movementY;
      return;
    }
    if (!dragging) return;
    lookX += event.clientX - lastPointerX;
    lookY += event.clientY - lastPointerY;
    lastPointerX = event.clientX;
    lastPointerY = event.clientY;
  }

  function onPointerUp(): void {
    dragging = false;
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
    controller.onPointerLockLost?.();
  }

  return controller;
}