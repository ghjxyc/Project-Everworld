const DB_NAME = 'everworld-save';
const DB_VERSION = 1;
const STORE_NAME = 'saves';
const FALLBACK_KEY = 'everworld-save-slot-1';

export type StorageBackend = 'indexeddb' | 'localstorage';

export interface SaveStorage {
  load(): Promise<unknown | null>;
  save(data: unknown): Promise<StorageBackend>;
  clear(): Promise<void>;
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

function readFallback(): unknown | null {
  try {
    const raw = window.localStorage.getItem(FALLBACK_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function writeFallback(data: unknown): boolean {
  try {
    window.localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function createSaveStorage(): SaveStorage {
  return {
    async load() {
      try {
        const db = await openDatabase();
        const value = await new Promise<unknown | null>((resolve, reject) => {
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
        if (value !== null) return value;
      } catch {
        // Fall through to localStorage.
      }
      return readFallback();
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
        writeFallback(data);
        return 'indexeddb';
      } catch {
        if (writeFallback(data)) return 'localstorage';
        throw new Error('No persistent save storage available');
      }
    },

    async clear() {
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