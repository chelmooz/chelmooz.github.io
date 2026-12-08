/**
 * js/core/eventBus.js — Bus d'événements unique du Web-OS (0..N abonnés).
 * Une exception dans un listener n'interrompt jamais les autres.
 * Import-safe : aucun accès window/document au top-level.
 */
export function createEventBus() {
  const map = new Map();
  return {
    on(ev, fn) {
      if (!map.has(ev)) map.set(ev, new Set());
      map.get(ev).add(fn);
      return () => {
        const set = map.get(ev);
        if (set) {
          set.delete(fn);
          if (!set.size) map.delete(ev);
        }
      };
    },
    off(ev, fn) {
      const set = map.get(ev);
      if (!set) return;
      if (fn) set.delete(fn);
      else map.delete(ev);
    },
    emit(ev, payload) {
      const set = map.get(ev);
      if (!set) return 0;
      let called = 0;
      for (const fn of Array.from(set)) {
        called++;
        try {
          fn(payload);
        } catch (e) {
          try {
            console.warn("bus:" + ev, e);
          } catch {
            /* noop */
          }
        }
      }
      return called;
    },
    listeners(ev) {
      return map.get(ev)?.size ?? 0;
    },
    clear() {
      map.clear();
    },
  };
}
