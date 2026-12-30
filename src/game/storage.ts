const DB_NAME = 'everworld-save';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const FALLBACK_KEY = 'everworld-save-slot-1';

export type StorageBackend = 'indexeddb' | 'localstorage';

export interface SaveStorage {
  load(): Promise<unknown | null>;
  save(data: unknown): Promise<StorageBackend>;
  clear(): Promise<void>;
  /**
   * Phase 15-A: synchronous write of the localStorage mirror for pagehide /
   * visibilitychange(hidden), where an async IndexedDB transaction is usually
   * dropped before it commits. Refuses to overwrite the mirror if something
   * outside this session (another tab, or a manually injected legacy/corrupt
   * save) changed it since our last write/load.
   */
  saveSync(data: unknown): boolean;
  /** Returns the localStorage mirror only (used as a secondary load candidate). */
  loadFallback(): Promise<unknown | null>;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('IndexedDB open timeout'));
      }
    }, 1800);

    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (error) {
      window.clearTimeout(timer);
      reject(error);
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(request.error ?? new Error('IndexedDB open error'));
    };
    request.onblocked = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error('IndexedDB blocked'));
    };
    request.onsuccess = () => {
      if (settled) {
        request.result.close();
        return;
      }
      settled = true;
      window.clearTimeout(timer);
      resolve(request.result);
    };
  });
}

function readRawFallback(): string | null {
  try {
    return window.localStorage.getItem(FALLBACK_KEY);
  } catch {
    return null;
  }
}

function readFallback(): unknown | null {
  const raw = readRawFallback();
  if (!raw) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

/**
 * Extracts the save timestamp in ms. Real saves store `savedAt` as an ISO
 * string (see saveFromState); numeric timestamps and ISO strings are both
 * accepted. Malformed or legacy blobs sort as oldest.
 */
export function saveStamp(data: unknown): number {
  if (data === null || typeof data !== 'object') return Number.NEGATIVE_INFINITY;
  const savedAt = (data as { savedAt?: unknown }).savedAt;
  if (typeof savedAt === 'number' && Number.isFinite(savedAt)) return savedAt;
  if (typeof savedAt === 'string') {
    const parsed = Date.parse(savedAt);
    if (Number.isFinite(parsed)) return parsed;
  }
  return Number.NEGATIVE_INFINITY;
}

/** Chooses the freshest candidate by `savedAt` (ties keep the first argument). */
export function pickNewerSave(primary: unknown | null, fallback: unknown | null): unknown | null {
  if (primary === null || primary === undefined) return fallback ?? null;
  if (fallback === null || fallback === undefined) return primary;
  return saveStamp(fallback) > saveStamp(primary) ? fallback : primary;
}

export function createSaveStorage(): SaveStorage {
  // Last mirror content this session wrote or loaded; `undefined` = not seen yet.
  let lastKnownRaw: string | null | undefined;

  function rememberRaw(): void {
    lastKnownRaw = readRawFallback();
  }

  function writeFallback(data: unknown): boolean {
    try {
      window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
      rememberRaw();
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Writes the localStorage mirror without ever letting an older snapshot
   * overwrite a newer one (a queued async save finishing after a sync pagehide
   * flush must not roll the mirror back).
   */
  function writeFallbackIfNewer(data: unknown): boolean {
    const existing = readFallback();
    if (existing !== null && saveStamp(existing) > saveStamp(data)) {
      rememberRaw();
      return true;
    }
    return writeFallback(data);
  }

  return {
    async load() {
      lastKnownRaw = readRawFallback();
      let primary: unknown | null;
      try {
        const db = await openDatabase();
        primary = await new Promise<unknown | null>((resolve, reject) => {
          const transaction = db.transaction(STORE_NAME, 'readonly');
          const request = transaction.objectStore(STORE_NAME).get('slot-1');
          request.onsuccess = () => resolve(request.result ?? null);
          request.onerror = () => reject(request.error ?? new Error('IndexedDB read error'));
          transaction.oncomplete = () => db.close();
          transaction.onerror = () => {
            db.close();
            reject(transaction.error ?? new Error('IndexedDB transaction error'));
          };
        });
      } catch {
        primary = null;
      }
      // Phase 15-A: compare both copies instead of blindly trusting IndexedDB.
      // A sync pagehide flush may be newer than the last committed IDB write.
      return pickNewerSave(primary, readFallback());
    },

    async loadFallback() {
      return readFallback();
    },

    saveSync(data) {
      const raw = readRawFallback();
      // External change (another tab, or a raw legacy/corrupt save dropped in
      // while this session was live): do not clobber it on unload. The loader
      // picks the freshest copy next time.
      if (lastKnownRaw !== undefined && raw !== lastKnownRaw) return false;
      return writeFallbackIfNewer(data);
    },

    async save(data) {
      try {
        const db = await openDatabase();
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction(STORE_NAME, 'readwrite');
          transaction.objectStore(STORE_NAME).put(data, 'slot-1');
          transaction.oncomplete = () => {
            db.close();
            resolve();
          };
          transaction.onerror = () => {
            db.close();
            reject(transaction.error ?? new Error('IndexedDB write error'));
          };
          transaction.onabort = () => {
            db.close();
            reject(transaction.error ?? new Error('IndexedDB write aborted'));
          };
        });
        writeFallbackIfNewer(data);
        return 'indexeddb';
      } catch {
        if (writeFallbackIfNewer(data)) return 'localstorage';
        throw new Error('No persistent save storage available');
      }
    },

    async clear() {
      lastKnownRaw = null;
      try {
        window.localStorage.removeItem(FALLBACK_KEY);
      } catch {
        // Ignore localStorage errors.
      }
      try {
        const db = await openDatabase();
        await new Promise<void>((resolve, reject) => {
          const transaction = db.transaction(STORE_NAME, 'readwrite');
          transaction.objectStore(STORE_NAME).delete('slot-1');
          transaction.oncomplete = () => {
            db.close();
            resolve();
          };
          transaction.onerror = () => {
            db.close();
            reject(transaction.error ?? new Error('IndexedDB delete error'));
          };
        });
      } catch {
        // Already cleared fallback.
      }
    },
  };
}
