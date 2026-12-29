export type StoreListener<S> = (state: S, previous: S, reason?: string) => void;

export interface Store<S> {
  getState(): S;
  setState(updater: (previous: S) => S, reason?: string): S;
  subscribe(listener: StoreListener<S>): () => void;
  reset(next: S, reason?: string): void;
}

/**
 * Small synchronous state container used as the single source of truth for
 * persistent and cross-system game state. Updates are immutable replacements,
 * so listeners can cheaply compare the previous and next slices.
 */
export function createStore<S>(initial: S): Store<S> {
  let state = initial;
  const listeners = new Set<StoreListener<S>>();

  const store: Store<S> = {
    getState() {
      return state;
    },
    setState(updater, reason) {
      const previous = state;
      const next = updater(previous);
      if (Object.is(next, previous)) return previous;
      state = next;
      for (const listener of [...listeners]) {
        listener(state, previous, reason);
      }
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    reset(next, reason) {
      store.setState(() => next, reason);
    },
  };

  return store;
}