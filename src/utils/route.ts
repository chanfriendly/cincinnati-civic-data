/**
 * Pages and links. The part of the address after # names the page:
 *
 *   (nothing)                       the front door
 *   #address                        look up one property
 *   #neighborhoods                  choose a neighborhood
 *   #neighborhoods/avondale         Avondale's page
 *   #neighborhoods/avondale/home    the same page with "Can people afford to stay?" open
 *   #neighborhoods/avondale/all     every number we have for Avondale
 *   #neighborhoods/compare          which neighborhood fits, by what you care about
 *   #neighborhoods/compare/bus+park/avondale+cuf   the same, with two things chosen and two places shown
 *   #topics                         everything that covers the whole city
 *   #police/force                   one topic; police and housing have several each
 *   #displacement/owners/VB%20ONE%20LLC   everything the county lists under one company's name
 *   #climate/heat                   heat and trees; #climate/basements is flooded basements
 *   #citywide/overdoses             a topic that exists only for the whole city or county
 *   #about/future                   ideas nobody has built yet
 *   #story                          the life expectancy story; #story/avondale starts with Avondale chosen
 *   #story/tax-breaks               the story about tax breaks for fixing up or building a home
 *   #story/company-houses           the story about who owns the city's houses
 *   #story/evictions                the story about where eviction cases come from
 *   #story/police-reform            the story about whether the police reform lasted
 *   #story/climate-haven            the story about how safe the city is as the weather changes
 *   #sheet                          your meeting sheet
 *
 * A hash is used rather than a path because the site is one static page: a
 * path such as /police would need a server rewrite rule to load at all.
 *
 * Links are ordinary <a href="#police">, so they can be copied, opened in a
 * new tab and followed with a keyboard. One listener (startRouter) handles
 * plain clicks: a new page starts at the top, and Back returns to where you were.
 */

import { useMemo, useSyncExternalStore } from 'react';
import { getNeighborhood } from '../data/neighborhoods';
import { topicAt } from '../data/topics';
import { companyCase, isCompany } from './companies';
import type { TabId } from '../types';

export type PageId = 'home' | 'topics' | 'story' | 'sheet' | TabId;

const PAGES: PageId[] = [
  'home', 'address', 'neighborhoods', 'topics', 'story', 'sheet',
  'displacement', 'lead', 'police', 'accessibility', 'tax', 'climate', 'citywide', 'about',
];

export interface Route {
  page: PageId;
  /** What follows the page's name: ['avondale', 'home'] */
  parts: string[];
  /** Neighborhood key (src/data/neighborhoods.ts), only on the Neighborhoods pages */
  neighborhood: string | null;
}

export function parseRoute(hash: string): Route {
  const [name = '', ...rest] = hash.replace(/^#\/?/, '').split('/');
  const page = (PAGES as string[]).includes(name) ? (name as PageId) : 'home';
  const parts = rest.filter(Boolean).map((p) => {
    try {
      return decodeURIComponent(p);
    } catch {
      return p; // malformed escape in a hand-typed link
    }
  });
  const neighborhood = page === 'neighborhoods' && parts[0] ? getNeighborhood(parts[0])?.key ?? null : null;
  return { page, parts, neighborhood };
}

export const readRoute = (): Route => parseRoute(window.location.hash);

// ── Telling React when the address changes ───────────────────────────────────

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return useMemo(() => parseRoute(hash), [hash]);
}

// ── Moving between pages ─────────────────────────────────────────────────────

interface HistoryState { y?: number }

/** Remember how far down the page we are, for when Back brings us here. */
function rememberScroll(): void {
  window.history.replaceState({ ...(window.history.state as HistoryState | null), y: window.scrollY }, '');
}

const addressOf = (hash: string) =>
  hash === '#' || hash === '#home' ? window.location.pathname + window.location.search : hash;

/**
 * Go to a page: go('neighborhoods/avondale'). `replace` changes the address
 * without adding a step for Back to undo; `stay` keeps the scroll position.
 */
export function go(to: string, { replace = false, stay = false }: { replace?: boolean; stay?: boolean } = {}): void {
  const hash = `#${to.replace(/^#/, '')}`;
  const same = parseRoute(hash).page === readRoute().page && addressOf(hash) === addressOf(window.location.hash || '#');
  if (!same) {
    if (replace) {
      window.history.replaceState(window.history.state, '', addressOf(hash));
    } else {
      rememberScroll();
      window.history.pushState({}, '', addressOf(hash));
    }
    changed();
  }
  if (!stay) window.scrollTo({ top: 0, behavior: 'instant' });
}

/** Put the page back where it was, waiting for late content to give it its height. */
function restoreScroll(y: number): void {
  const giveUp = performance.now() + 1500;
  let stop = false;
  const cancel = () => { stop = true; };
  window.addEventListener('wheel', cancel, { once: true, passive: true });
  window.addEventListener('touchstart', cancel, { once: true, passive: true });
  const step = () => {
    if (stop) return;
    window.scrollTo({ top: y, behavior: 'instant' });
    if (Math.abs(window.scrollY - y) > 2 && performance.now() < giveUp) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

let started = false;

/** Called once, from App. */
export function startRouter(): void {
  if (started) return;
  started = true;
  window.history.scrollRestoration = 'manual';
  const saved = (window.history.state as HistoryState | null)?.y;
  if (saved) restoreScroll(saved);

  window.addEventListener('pagehide', rememberScroll);
  window.addEventListener('popstate', () => {
    changed();
    restoreScroll((window.history.state as HistoryState | null)?.y ?? 0);
  });
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as Element | null)?.closest?.('a[href^="#"]');
    if (!a || a.getAttribute('target') === '_blank') return;
    e.preventDefault();
    go(a.getAttribute('href')!);
  });
}

// ── What each page is called in the browser's tab ────────────────────────────

const TITLES: Record<PageId, string> = {
  home: '', address: 'Look up an address', neighborhoods: 'Neighborhoods', topics: 'Questions about the whole city', story: 'How long people live',
  sheet: 'Your meeting sheet', displacement: 'Housing', lead: 'Lead pipes', police: 'Police', accessibility: 'Disability',
  tax: 'Taxes', climate: 'Heat and flooding', citywide: 'The whole city', about: 'About',
};
const SITE_NAME = 'Cincinnati Civic Data';

export function pageTitle(route: Route): string {
  const place = route.neighborhood ? getNeighborhood(route.neighborhood)?.name : undefined;
  const company = route.page === 'displacement' && route.parts[0] === 'owners' && isCompany(route.parts[1]) ? companyCase(route.parts[1]) : undefined;
  const name = company ?? (place
    ? (route.parts[1] === 'all' ? `Every number for ${place}` : place)
    : topicAt(route.page, route.parts[0])?.question
      ?? topicAt(route.page)?.question
      ?? (route.page === 'about' && route.parts[0] === 'future' ? 'Ideas for later' : TITLES[route.page]));
  return name ? `${name} | ${SITE_NAME}` : SITE_NAME;
}
