/**
 * js/core/stateStore.js — Petit store observable (merge superficiel).
 * `set` ne notifie que si une valeur a réellement changé.
 * Une erreur de listener est capturée (jamais propagée) et conservée dans `errors`.
 */
export function createStore(initial = {}, options = {}) {
  const onError = typeof options.onError === "function" ? options.onError : null;
  let state = { ...initial };
  const listeners = new Set();
  const errors = [];

  function get(key) {
    if (key === undefined) return state;
    return state[key];
  }

  function set(patch) {
    if (patch == null || typeof patch !== "object") return false;
    let changed = false;
    const next = { ...state };
    for (const k of Object.keys(patch)) {
      if (next[k] !== patch[k]) {
        next[k] = patch[k];
        changed = true;
      }
    }
    if (!changed) return false;
    state = next;
    for (const fn of Array.from(listeners)) {
      try {
        fn(state);
      } catch (e) {
        errors.push(e);
        if (onError) onError(e);
      }
    }
    return true;
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  return {
    get,
    set,
    subscribe,
    errors,
    get state() {
      return state;
    },
  };
}
