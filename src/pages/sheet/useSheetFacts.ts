/** The findings behind a sheet's items, including the ones read live from the City. */

import { useCallback, useEffect, useState } from 'react';
import { getNeighborhood } from '../../data/neighborhoods';
import { fact, factFor } from '../../facts/facts';
import { LIVE_MEASURES, loadLive, type LiveGroup } from '../../facts/live';
import { MEASURE_BY_ID, type StaticMeasure } from '../../facts/measures';
import type { Fact } from '../../facts/types';
import type { SheetItem } from '../../sheet/store';

export interface SheetRow {
  item: SheetItem;
  fact: Fact | null;
  /** 'gone' when a link asks for something the site no longer has, or never had here. */
  state: 'ready' | 'loading' | 'failed' | 'gone';
}

export function useSheetFacts(items: SheetItem[]): { rows: SheetRow[]; retry: () => void } {
  const [live, setLive] = useState<Record<string, StaticMeasure>>({});
  const [failed, setFailed] = useState<Partial<Record<LiveGroup, boolean>>>({});
  const [tries, setTries] = useState(0);
  const needed = [...new Set(items.flatMap((i) => LIVE_MEASURES[i.id] ?? []))].sort().join();

  useEffect(() => {
    let gone = false;
    for (const group of needed.split(',').filter(Boolean) as LiveGroup[]) {
      loadLive(group).then(
        (measures) => { if (!gone) setLive((now) => ({ ...now, ...Object.fromEntries(measures.map((m) => [m.id, m])) })); },
        () => { if (!gone) setFailed((now) => ({ ...now, [group]: true })); },
      );
    }
    return () => { gone = true; };
  }, [needed, tries]);

  const rows = items.map((item): SheetRow => {
    const nb = getNeighborhood(item.nb);
    const group = LIVE_MEASURES[item.id];
    if (!nb || (!group && !MEASURE_BY_ID.has(item.id))) return { item, fact: null, state: 'gone' };
    if (!group) {
      const f = fact(item.id, nb);
      return { item, fact: f, state: f ? 'ready' : 'gone' };
    }
    const f = live[item.id] ? factFor(live[item.id], nb) : null;
    return { item, fact: f, state: f ? 'ready' : live[item.id] ? 'gone' : failed[group] ? 'failed' : 'loading' };
  });
  const retry = useCallback(() => { setFailed({}); setTries((n) => n + 1); }, []);
  return { rows, retry };
}
