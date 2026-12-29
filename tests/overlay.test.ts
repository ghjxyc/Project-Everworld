import { describe, expect, it } from 'vitest';
import { createOverlayStack } from '../src/game/overlay';

describe('unified overlay stack (Phase 03-C)', () => {
  it('opens a single panel exclusively and rejects duplicate no-op opens', () => {
    const overlays = createOverlayStack();
    expect(overlays.top()).toBeNull();
    expect(overlays.open('inventory')).toBe(true);
    expect(overlays.top()).toEqual({ kind: 'inventory' });
    expect(overlays.open('inventory')).toBe(false);
    expect(overlays.open('questLog')).toBe(true);
    expect(overlays.size()).toBe(1);
    expect(overlays.top()).toEqual({ kind: 'questLog' });
  });

  it('supports nested pushes while enforcing per-kind uniqueness', () => {
    const overlays = createOverlayStack();
    overlays.open('dialogue', 'keeper');
    expect(overlays.push('questLog')).toBe(true);
    expect(overlays.push('questLog')).toBe(false);
    expect(overlays.push('inventory')).toBe(true);
    expect(overlays.size()).toBe(3);
    expect(overlays.isOpen('dialogue')).toBe(true);
    expect(overlays.isOpen('inventory')).toBe(true);
    expect(overlays.top()).toEqual({ kind: 'inventory' });
  });

  it('closes top in LIFO order for Escape handling', () => {
    const overlays = createOverlayStack();
    overlays.open('dialogue', 'keeper');
    overlays.push('questLog');
    expect(overlays.closeTop()).toEqual({ kind: 'questLog' });
    expect(overlays.top()).toEqual({ kind: 'dialogue', id: 'keeper' });
    expect(overlays.closeTop()).toEqual({ kind: 'dialogue', id: 'keeper' });
    expect(overlays.closeTop()).toBeNull();
  });

  it('closes a specific kind without disturbing entries above it', () => {
    const overlays = createOverlayStack();
    overlays.open('dialogue');
    overlays.push('questLog');
    overlays.push('inventory');
    expect(overlays.close('dialogue')).toBe(true);
    expect(overlays.entries()).toEqual([{ kind: 'questLog' }, { kind: 'inventory' }]);
    expect(overlays.close('station')).toBe(false);
    expect(overlays.close()).toBe(true);
    expect(overlays.size()).toBe(0);
    expect(overlays.close()).toBe(false);
  });

  it('clears all panels and returns defensive entry copies', () => {
    const overlays = createOverlayStack();
    overlays.open('station', 'workbench');
    const entries = overlays.entries();
    entries[0]!.kind = 'inventory';
    expect(overlays.top()).toEqual({ kind: 'station', id: 'workbench' });
    overlays.clear();
    expect(overlays.isOpen()).toBe(false);
    expect(overlays.top()).toBeNull();
  });
});