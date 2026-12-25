/**
 * Your meeting sheet: the findings you picked and what you want to ask for.
 *
 * It lives in this browser only (localStorage). If the browser blocks storage
 * the sheet still works until the page is closed. A shared link carries the
 * findings, never what you wrote.
 */

import { useSyncExternalStore } from 'react';

export interface SheetItem {
  /** Neighborhood key */
  nb: string;
  /** Measure id (facts/measures.ts, facts/live.ts) */
  id: string;
}

export interface Sheet {
  items: SheetItem[];
  /** What you want to ask for, in your own words. Never leaves the device. */
  ask: string;
}

/** More than this doesn't fit on one printed page, charts included. */
export const SHEET_MAX = 4;

const KEY = 'civic-sheet';
const EMPTY: Sheet = { items: [], ask: '' };

function load(): Sheet {
  try {
    const s = JSON.parse(window.localStorage.getItem(KEY) ?? 'null') as Partial<Sheet> | null;
    if (!s || !Array.isArray(s.items)) return EMPTY;
    const items = s.items.filter((i): i is SheetItem => typeof i?.nb === 'string' && typeof i?.id === 'string');
    return { items: items.slice(0, SHEET_MAX), ask: typeof s.ask === 'string' ? s.ask : '' };
  } catch {
    return EMPTY;
  }
}

let sheet: Sheet = load();
const listeners = new Set<() => void>();

function save(next: Sheet): void {
  sheet = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is blocked or full: keep the sheet in memory.
  }
  listeners.forEach((l) => l());
}

// Another tab changed it.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  sheet = load();
  listeners.forEach((l) => l());
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const useSheet = (): Sheet => useSyncExternalStore(subscribe, () => sheet);

const same = (a: SheetItem, b: SheetItem) => a.nb === b.nb && a.id === b.id;
export const onSheet = (s: Sheet, item: SheetItem) => s.items.some((i) => same(i, item));

export function toggleOnSheet(item: SheetItem): void {
  if (onSheet(sheet, item)) save({ ...sheet, items: sheet.items.filter((i) => !same(i, item)) });
  else if (sheet.items.length < SHEET_MAX) save({ ...sheet, items: [...sheet.items, item] });
}

export function moveOnSheet(index: number, by: -1 | 1): void {
  const items = [...sheet.items];
  const to = index + by;
  if (to < 0 || to >= items.length) return;
  [items[index], items[to]] = [items[to], items[index]];
  save({ ...sheet, items });
}

export const setAsk = (ask: string) => save({ ...sheet, ask });
export const replaceItems = (items: SheetItem[]) => save({ ...sheet, items: items.slice(0, SHEET_MAX) });
export const clearSheet = () => save(EMPTY);

/** "avondale.life,avondale.rent": what goes in a shared link. */
export const encodeItems = (items: SheetItem[]) => items.map((i) => `${i.nb}.${i.id}`).join(',');

export function decodeItems(text: string | undefined): SheetItem[] {
  return (text ?? '').split(',').flatMap((pair) => {
    const [nb, id] = pair.split('.');
    return nb && id ? [{ nb, id }] : [];
  }).slice(0, SHEET_MAX);
}
