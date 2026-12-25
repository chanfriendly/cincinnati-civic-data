/**
 * What a page was showing, so that Back returns to it: the address someone
 * looked up, say. Kept in memory only. It is never part of the page's link, and
 * it is gone when the tab closes.
 */

import { useCallback, useState } from 'react';

const kept = new Map<string, unknown>();

/** A name for this step in the browser's history, given the first time it is asked for. */
function visit(): string {
  const state = (window.history.state ?? {}) as { visit?: string };
  if (state.visit) return state.visit;
  const id = Math.random().toString(36).slice(2);
  window.history.replaceState({ ...state, visit: id }, '');
  return id;
}

/** Like useState, for something Back should bring back. */
export function useKept<T>(name: string, start: T): [T, (value: T) => void] {
  const [key] = useState(() => `${visit()}/${name}`);
  const [value, setValue] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : start));
  const keep = useCallback((next: T) => { kept.set(key, next); setValue(() => next); }, [key]);
  return [value, keep];
}
