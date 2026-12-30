export type OverlayKind = 'inventory' | 'station' | 'dialogue' | 'questLog' | 'lore' | 'journal' | 'ending';

export interface OverlayEntry {
  kind: OverlayKind;
  id?: string;
}

export interface OverlayStack {
  /** Replaces the whole stack with one mutually exclusive panel. */
  open(kind: OverlayKind, id?: string): boolean;
  /** Adds a nested panel while keeping the previous one beneath it. */
  push(kind: OverlayKind, id?: string): boolean;
  closeTop(): OverlayEntry | null;
  close(kind?: OverlayKind): boolean;
  clear(): void;
  top(): OverlayEntry | null;
  isOpen(kind?: OverlayKind): boolean;
  size(): number;
  entries(): OverlayEntry[];
}

/**
 * Unified UI overlay state stack shared by inventory, workbench, dialogue and
 * quest log. Only the top entry is visible; Escape pops one entry at a time.
 * Opening a new primary panel replaces the stack, which enforces mutual
 * exclusion across all overlays and keeps pointer-lock / input rules in one
 * place.
 */
export function createOverlayStack(): OverlayStack {
  let stack: OverlayEntry[] = [];

  const stackApi: OverlayStack = {
    open(kind, id) {
      if (stack.length === 1 && stack[0]!.kind === kind && stack[0]!.id === id) return false;
      stack = [{ kind, ...(id !== undefined ? { id } : {}) }];
      return true;
    },
    push(kind, id) {
      if (stack.some((entry) => entry.kind === kind)) return false;
      stack.push({ kind, ...(id !== undefined ? { id } : {}) });
      return true;
    },
    closeTop() {
      return stack.pop() ?? null;
    },
    close(kind) {
      if (!kind) {
        const had = stack.length > 0;
        stack = [];
        return had;
      }
      const index = stack.map((entry) => entry.kind).lastIndexOf(kind);
      if (index < 0) return false;
      stack.splice(index, 1);
      return true;
    },
    clear() {
      stack = [];
    },
    top() {
      return stack.length > 0 ? stack[stack.length - 1]! : null;
    },
    isOpen(kind) {
      return kind === undefined ? stack.length > 0 : stack.some((entry) => entry.kind === kind);
    },
    size() {
      return stack.length;
    },
    entries() {
      return stack.map((entry) => ({ ...entry }));
    },
  };
  return stackApi;
}