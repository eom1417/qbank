import { useSyncExternalStore } from 'react';

/**
 * A tiny persisted store standing in for the server: one JSON document in localStorage.
 * Screens read the whole document and derive what they show; writes go through `change`.
 */
export function createStore<T>(key: string, version: number, seed: () => T) {
  const listeners = new Set<() => void>();
  const load = (): T => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as {
        v: number;
        data: T;
      } | null;
      if (saved?.v === version) return saved.data;
    } catch {
      // A damaged or older document is replaced by a fresh seed.
    }
    return seed();
  };
  let state = load();
  const publish = (next: T) => {
    state = next;
    localStorage.setItem(key, JSON.stringify({ v: version, data: state }));
    listeners.forEach((listener) => listener());
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    get: () => state,
    change: (update: (current: T) => T) => publish(update(state)),
    reset: () => publish(seed()),
    use: () => useSyncExternalStore(subscribe, () => state),
  };
}
