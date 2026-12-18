import { useSyncExternalStore } from "react";
import type { z } from "zod";

/**
 * A tiny persisted store: validated reads from localStorage, synchronous writes, cross-tab sync,
 * and a React hook built on useSyncExternalStore. Corrupt or outdated data falls back instead of crashing.
 */
export interface Store<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(fn: () => void): () => void;
  readonly storageKey: string;
}

const PREFIX = "sde.";

export function createStore<S extends z.ZodType>(name: string, schema: S, fallback: () => z.output<S>, storage: Storage = localStorage): Store<z.output<S>> {
  type T = z.output<S>;
  const storageKey = PREFIX + name;
  const listeners = new Set<() => void>();

  const read = (): T => {
    try {
      const raw = storage.getItem(storageKey);
      if (raw == null) return fallback();
      const parsed = schema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : fallback();
    } catch { return fallback(); }
  };
  let value = read();
  const emit = () => listeners.forEach((l) => l());

  if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => { if (e.key === storageKey) { value = read(); emit(); } });
  }

  return {
    storageKey,
    get: () => value,
    set(next) {
      value = typeof next === "function" ? (next as (p: T) => T)(value) : next;
      try { storage.setItem(storageKey, JSON.stringify(value)); } catch (e) { console.error("Could not persist", storageKey, e); }
      emit();
    },
    subscribe(fn) { listeners.add(fn); return () => { listeners.delete(fn); }; },
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
