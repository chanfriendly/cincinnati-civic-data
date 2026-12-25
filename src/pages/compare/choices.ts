/**
 * What someone can say matters to them on the Compare page. Each choice is one
 * of the site's measures (src/facts), plus which end of it they would want.
 *
 * Left out on purpose, and explained on the page: who lives somewhere (income,
 * race, age), lot clean-up cases, air toxics, building permits and schools.
 */

import type { SourceId } from '../../facts/sources';
import { count, exactRate, pct, rentMoney } from '../../facts/words';

export type ChoiceId = 'rent' | 'hud' | 'flood' | 'bus' | 'park' | 'groceries' | 'rec' | 'violent' | 'property';

export interface Choice {
  /** Also the measure's id, and what goes in a shared link. */
  id: ChoiceId;
  label: string;
  hint: string;
  /** Inside a sentence: "Best fits for a frequent bus and parks nearby" */
  phrase: string;
  /** For "its rent figure", where some neighborhoods have no fair one */
  noun?: string;
  /** At the top of its column, and the unit under it */
  column: string;
  unit: string;
  source: SourceId;
  better: 'higher' | 'lower';
  /** One neighborhood's figure in a few words: "88% near a frequent bus" */
  brief: (v: number) => string;
  /** The gap we treat as no difference, in words: "$120 in rent" */
  close: (gap: number) => string;
  /** What to know before going by it. Shown as soon as it is chosen. */
  caution?: string;
}

const REPORTS = 'Crime figures are reports to police, not your risk. Where far more people visit than live, like Downtown and Corryville, the rate runs high.';

/** Three columns of three on a computer: home, what's nearby, everything else. */
export const CHOICES: Choice[] = [
  {
    id: 'rent', label: 'Lower rent', hint: 'What tenants pay now, utilities included', phrase: 'lower rent', noun: 'rent',
    column: 'Typical rent', unit: 'a month', source: 'acs', better: 'lower',
    brief: (v) => `rent about ${rentMoney(v)}`, close: (g) => `${rentMoney(g)} in rent`,
    caution: 'Rent is what current tenants pay, including people in subsidized homes. An apartment listed today usually costs more.',
  },
  {
    id: 'hud', label: 'Apartments with help paying rent', hint: 'Buildings where HUD pays part of it', phrase: 'apartments with help paying rent',
    column: 'Homes with HUD help', unit: 'per 100 rented', source: 'hud', better: 'higher',
    brief: (v) => (v === 0 ? 'no HUD buildings' : v >= 99.5 ? 'HUD help at most rented homes' : `HUD help at ${v < 1 ? 'fewer than 1' : count(v)} in 100 rented homes`),
    close: (g) => `${count(g)} in 100 homes with HUD help`,
    caution: 'This counts apartments, not openings. Public housing and vouchers are not on HUD’s list.',
  },
  {
    id: 'flood', label: 'Less flood risk', hint: 'Fewer people in FEMA’s high-risk zone', phrase: 'less flood risk',
    column: 'In a flood zone', unit: 'of residents', source: 'flood', better: 'lower',
    brief: (v) => (v === 0 ? 'nobody in a flood zone' : `${pct(v)} in a flood zone`), close: (g) => `${count(g)} in 100 people in a flood zone`,
    caution: 'Most neighborhoods have almost nobody in a high-risk zone, so they tie. Risk changes from street to street.',
  },
  {
    id: 'bus', label: 'A frequent bus', hint: 'Every 15 minutes or so, a 5-minute walk', phrase: 'a frequent bus',
    column: 'Near a frequent bus', unit: 'of residents', source: 'metro', better: 'higher',
    brief: (v) => `${pct(v)} near a frequent bus`, close: (g) => `${count(g)} in 100 people near a frequent bus`,
  },
  {
    id: 'park', label: 'Parks nearby', hint: 'Acres of parkland within half a mile', phrase: 'parks nearby',
    column: 'Parkland nearby', unit: 'acres', source: 'parks', better: 'higher',
    brief: (v) => `${count(v)} acres of park`, close: (g) => `${count(g)} acres of park`,
  },
  {
    id: 'groceries', label: 'A supermarket nearby', hint: 'Within half a mile, as of 2019', phrase: 'a supermarket nearby', noun: 'supermarket',
    column: 'Near a supermarket', unit: 'of residents', source: 'food', better: 'higher',
    brief: (v) => `${pct(v)} near a supermarket`, close: (g) => `${count(g)} in 100 people near a supermarket`,
    caution: 'The list of supermarkets is from 2019. Stores have opened and closed since.',
  },
  {
    id: 'rec', label: 'A recreation center', hint: 'Run by the City', phrase: 'a recreation center',
    column: 'Recreation centers', unit: 'run by the City', source: 'recreation', better: 'higher',
    brief: (v) => (v === 0 ? 'no recreation center' : v === 1 ? 'a recreation center' : `${count(v)} recreation centers`),
    close: () => '',
  },
  {
    id: 'violent', label: 'Fewer violent crime reports', hint: 'Per 1,000 residents, last 12 months', phrase: 'fewer violent crime reports',
    column: 'Violent crime reports', unit: 'per 1,000 residents', source: 'crime', better: 'lower',
    brief: (v) => `${exactRate(v)} violent crime reports per 1,000 residents`, close: (g) => `${g} violent crime reports per 1,000 residents`,
    caution: REPORTS,
  },
  {
    id: 'property', label: 'Fewer property crime reports', hint: 'Per 1,000 residents, last 12 months', phrase: 'fewer property crime reports',
    column: 'Property crime reports', unit: 'per 1,000 residents', source: 'crime', better: 'lower',
    brief: (v) => `${exactRate(v)} property crime reports per 1,000 residents`, close: (g) => `${g} property crime reports per 1,000 residents`,
    caution: REPORTS,
  },
];

export const CHOICE_BY_ID = new Map<string, Choice>(CHOICES.map((c) => [c.id, c]));

/** These are read from the City as you look, so they arrive a moment later. */
export const isLive = (id: ChoiceId) => id === 'violent' || id === 'property';

// ── The choices, as part of the page's address ───────────────────────────────

/**
 *   #neighborhoods/compare/bus+park*                 a frequent bus, and parks, which count double
 *   #neighborhoods/compare/bus+park/avondale+cuf     the same, with two neighborhoods kept in view
 *   #neighborhoods/compare/none                      nothing chosen
 */
export interface Picks {
  chosen: ChoiceId[];
  double: ChoiceId[];
  /** Neighborhoods kept in view. */
  kept: string[];
}

/** Something to look at on arrival; the page says so. */
const START: ChoiceId[] = ['bus', 'park'];

export function readPicks(parts: string[], isNeighborhood: (key: string) => boolean): Picks {
  const [first, second] = parts.map((p) => p.split('+').filter(Boolean));
  const ids = (first ?? []).map((p) => p.replace(/\*$/, ''));
  const asked = CHOICES.filter((c) => ids.includes(c.id)).map((c) => c.id);
  const chosen = asked.length || first?.[0] === 'none' ? asked : START;
  return {
    chosen,
    double: chosen.filter((id) => first?.includes(`${id}*`)),
    kept: [...new Set(second ?? [])].filter(isNeighborhood),
  };
}

export function linkTo({ chosen, double, kept }: Picks): string {
  const things = CHOICES.filter((c) => chosen.includes(c.id)).map((c) => `${c.id}${double.includes(c.id) ? '*' : ''}`);
  return ['neighborhoods/compare', things.join('+') || 'none', kept.join('+')].filter(Boolean).join('/');
}
