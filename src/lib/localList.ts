"use client";

import { useSyncExternalStore } from "react";

/**
 * A list saved in this browser (localStorage) and shared live between every component
 * that uses it. Next.js keeps recently visited pages mounted, so pages must read from a
 * shared store like this instead of their own copy.
 */
export function createLocalList<T extends { id: string }>(storageKey: string, isItem: (value: unknown) => value is T) {
  const EMPTY: T[] = [];
  let cache: T[] | null = null;
  const listeners = new Set<() => void>();

  const load = (): T[] => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return EMPTY;
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(isItem) : EMPTY;
    } catch {
      return EMPTY;
    }
  };

  const getSnapshot = () => (cache ??= load());

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key === storageKey) {
        cache = load();
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  };

  const commit = (next: T[]) => {
    cache = next;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Storage unavailable — still works for this visit.
    }
    listeners.forEach((l) => l());
  };

  return {
    add: (item: T) => commit([...getSnapshot(), item]),
    update: (item: T) => commit(getSnapshot().map((x) => (x.id === item.id ? item : x))),
    remove: (id: string) => commit(getSnapshot().filter((x) => x.id !== id)),
    clear: () => commit(EMPTY),
    useList: (): T[] => useSyncExternalStore(subscribe, getSnapshot, () => EMPTY),
  };
}

/** Today's date as YYYY-MM-DD, read only in the browser (null during server prerender). */
let todayCache: string | null = null;
export function useToday(): string | null {
  return useSyncExternalStore(
    () => () => {},
    () => (todayCache ??= new Date().toISOString().slice(0, 10)),
    () => null
  );
}

/** Whole months between two YYYY-MM-DD dates (at least 0), counting part-months as full. */
export function monthsBetween(from: string, to: string): number {
  const a = new Date(from + "T00:00:00Z");
  const b = new Date(to + "T00:00:00Z");
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b <= a) return 0;
  const days = (b.getTime() - a.getTime()) / 86_400_000;
  return Math.ceil(days / 30);
}
