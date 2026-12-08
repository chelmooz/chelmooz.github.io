/**
 * js/core/storage.js — Persistance JSON tolérante aux pannes.
 * Quota plein / navigation privée / absence de localStorage → dégradation silencieuse.
 * API alignée sur l'ancien `store` (get/set/del) + alias set/remove.
 */
export function createStorage(options = {}) {
  const prefix = options.prefix ?? "chelmooz-os:";
  let backend = options.backend;
  if (backend === undefined) {
    try {
      backend = typeof localStorage !== "undefined" ? localStorage : null;
    } catch {
      backend = null;
    }
  }

  const read = (k) => {
    try {
      return backend ? backend.getItem(k) : null;
    } catch {
      return null;
    }
  };
  const write = (k, v) => {
    try {
      if (!backend) return false;
      backend.setItem(k, v);
      return true;
    } catch {
      return false;
    }
  };
  const erase = (k) => {
    try {
      if (backend) backend.removeItem(k);
    } catch {
      /* noop */
    }
  };

  return {
    prefix,
    get available() {
      return !!backend;
    },
    get(key, fallback) {
      const raw = read(prefix + key);
      if (raw == null) return fallback;
      try {
        return JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      return write(prefix + key, JSON.stringify(value));
    },
    del(key) {
      erase(prefix + key);
    },
    remove(key) {
      erase(prefix + key);
    },
  };
}
