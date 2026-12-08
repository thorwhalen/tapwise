/**
 * Where tapwise keeps its few things (finished lessons, settings): a small key-value store.
 *
 * Code reads and writes through `KeyValueStore`, never through `localStorage` directly, so the
 * storage can change (IndexedDB, a sync service, native preferences in the app shells) by passing
 * another store. Values are JSON. Every key is prefixed with the app's name, because several apps
 * may share one web origin.
 *
 * Nothing leaves the device.
 */

export interface KeyValueStore {
  get<T>(key: string): T | undefined;
  set<T>(key: string, value: T): void;
  delete(key: string): void;
}

/** Keeps values in memory only: used when the browser refuses storage, and in tests. */
export function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    get: (key) => {
      const raw = data.get(key);
      return raw === undefined ? undefined : JSON.parse(raw);
    },
    set: (key, value) => void data.set(key, JSON.stringify(value)),
    delete: (key) => void data.delete(key),
  };
}

/**
 * The browser's localStorage under a prefix. Falls back to memory, silently, when storage is
 * unavailable (private browsing on some phones, storage full): practising must never fail because
 * progress cannot be saved.
 */
export function localStore(prefix = 'tapwise:', storage: Storage | undefined = globalThis.localStorage): KeyValueStore {
  const fallback = memoryStore();
  if (!storage) return fallback;
  return {
    get(key) {
      try {
        const raw = storage.getItem(prefix + key);
        return raw === null ? fallback.get(key) : JSON.parse(raw);
      } catch {
        return fallback.get(key);
      }
    },
    set(key, value) {
      fallback.set(key, value);
      try {
        storage.setItem(prefix + key, JSON.stringify(value));
      } catch {
        /* kept in memory */
      }
    },
    delete(key) {
      fallback.delete(key);
      try {
        storage.removeItem(prefix + key);
      } catch {
        /* nothing to do */
      }
    },
  };
}
