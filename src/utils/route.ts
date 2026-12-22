/**
 * Shareable links. The hash in the address bar names the tab and, on the
 * Neighborhoods tab, the neighborhood:
 *
 *   #police                       the Police tab
 *   #neighborhoods/overtherhine   Over-the-Rhine's profile
 *
 * A hash is used rather than a path because the site is one static page: a
 * path such as /police would need a server rewrite rule to load at all.
 */

import type { TabId } from '../types';
import { getNeighborhood } from '../data/neighborhoods';

const TABS: TabId[] = ['address', 'neighborhoods', 'displacement', 'lead', 'police', 'accessibility', 'tax', 'citywide', 'about'];

export interface Route {
  tab: TabId | null;
  /** Neighborhood key (src/data/neighborhoods.ts), only on the Neighborhoods tab */
  neighborhood: string | null;
}

export function readRoute(): Route {
  const [tab = '', sub = ''] = window.location.hash.replace(/^#\/?/, '').split('/');
  const t = (TABS as string[]).includes(tab) ? (tab as TabId) : null;
  let neighborhood: string | null = null;
  if (t === 'neighborhoods' && sub) {
    try {
      neighborhood = getNeighborhood(decodeURIComponent(sub))?.key ?? null;
    } catch {
      neighborhood = null; // malformed escape in a hand-typed link
    }
  }
  return { tab: t, neighborhood };
}

/**
 * Show this tab (and neighborhood) in the address bar. `push` adds a history
 * entry so the browser's Back button returns to the previous tab; choosing
 * another neighborhood replaces the entry instead of adding one per choice.
 */
export function writeRoute(tab: TabId, neighborhood: string | null = null, push = false): void {
  const hash = `#${tab}${neighborhood ? `/${neighborhood}` : ''}`;
  if (window.location.hash === hash) return;
  if (push) window.history.pushState(null, '', hash);
  else window.history.replaceState(null, '', hash);
}
