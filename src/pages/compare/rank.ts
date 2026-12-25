/**
 * Putting the 50 neighborhoods in order on what someone says matters to them.
 *
 * For each thing chosen, a neighborhood's share is how many of the others it
 * does as well as, or better than. A gap smaller than the measure's `minGap`
 * counts as no difference, so 98% near a bus isn't beaten by 100%, and a
 * survey's wobble doesn't decide a place. The shares are averaged; something
 * that counts double goes in twice.
 *
 * A neighborhood without a fair figure on anything chosen (see isRanked) isn't
 * placed at all. Leaving out only that figure would compare it on less.
 */

import { NEIGHBORHOODS, type Neighborhood } from '../../data/neighborhoods';
import { isRanked } from '../../facts/facts';
import type { StaticMeasure } from '../../facts/measures';
import { list } from '../../facts/words';
import type { Choice } from './choices';

export interface Weighed { choice: Choice; measure: StaticMeasure; double: boolean }

export interface Placed {
  nb: Neighborhood;
  /** 1 is the best fit. Neighborhoods that tie share a number. */
  place: number;
  /** Average share of the others it does as well as or better than, 0 to 100. */
  score: number;
}
export interface Unplaced { nb: Neighborhood; because: Choice[] }
export interface Order { placed: Placed[]; unplaced: Unplaced[] }

/** A neighborhood's figure as this page judges it; null when there isn't a fair one. */
function figure({ choice, measure }: Weighed, nb: Neighborhood): number | null {
  // Having a recreation center is what counts, not having two.
  if (choice.id === 'rec') return Math.min(1, measure.values[nb.key] ?? 0);
  return isRanked(measure, nb) ? (measure.values[nb.key] as number) : null;
}

const SAME = 1e-9;

export function putInOrder(weighed: Weighed[]): Order {
  const missing = new Map<string, Choice[]>(NEIGHBORHOODS.map((n) => [n.key, []]));
  const total = new Map<string, { score: number; exact: number }>(NEIGHBORHOODS.map((n) => [n.key, { score: 0, exact: 0 }]));
  const weights = weighed.reduce((s, w) => s + (w.double ? 2 : 1), 0);

  for (const w of weighed) {
    const all: Array<{ key: string; v: number }> = [];
    for (const nb of NEIGHBORHOODS) {
      const v = figure(w, nb);
      if (v === null) missing.get(nb.key)!.push(w.choice);
      else all.push({ key: nb.key, v: w.choice.better === 'lower' ? -v : v });
    }
    const share = (mine: number, slack: number) => ((all.filter((o) => mine >= o.v - slack - SAME).length - 1) / (all.length - 1)) * 100;
    for (const { key, v } of all) {
      const t = total.get(key)!;
      t.score += (share(v, w.measure.minGap) * (w.double ? 2 : 1)) / weights;
      // Only sorts neighborhoods that tie, so the list reads sensibly.
      t.exact += (share(v, 0) * (w.double ? 2 : 1)) / weights;
    }
  }

  const fair = weighed.length ? NEIGHBORHOODS.filter((n) => missing.get(n.key)!.length === 0) : [];
  const scoreOf = (n: Neighborhood) => total.get(n.key)!;
  const placed = fair
    .map((nb) => ({
      nb, score: scoreOf(nb).score,
      place: 1 + fair.filter((o) => scoreOf(o).score > scoreOf(nb).score + SAME).length,
    }))
    .sort((a, b) => a.place - b.place || scoreOf(b.nb).exact - scoreOf(a.nb).exact || a.nb.name.localeCompare(b.nb.name));
  const unplaced = NEIGHBORHOODS.filter((n) => missing.get(n.key)!.length > 0).map((nb) => ({ nb, because: missing.get(nb.key)! }));
  return { placed, unplaced };
}

/** "Its rent and supermarket figures come from census areas where most people live somewhere else." */
function reasonFor(whose: string, because: Choice[], values: (c: Choice) => unknown): string {
  const missing = because.filter((c) => values(c) == null);
  if (missing.length) return `There is no figure for ${whose} ${list(missing.map((c) => c.noun ?? c.phrase))}.`;
  const nouns = list(because.map((c) => c.noun ?? c.phrase));
  return `${whose.charAt(0).toUpperCase()}${whose.slice(1)} ${nouns} ${because.length > 1 ? 'figures come' : 'figure comes'} from census areas where most people live somewhere else.`;
}

const valueIn = (weighed: Weighed[], key: string) => (c: Choice) => weighed.find((w) => w.choice.id === c.id)?.measure.values[key];

/** Why one neighborhood has no place in the order. */
export const whyNot = ({ nb, because }: Unplaced, weighed: Weighed[]) =>
  `${nb.name} can’t be placed. ${reasonFor('its', because, valueIn(weighed, nb.key))}`;

/** The same for all of them at once, under the table. */
export function notPlaced(unplaced: Unplaced[], weighed: Weighed[]): string {
  const groups = new Map<string, string[]>();
  for (const u of unplaced) {
    const why = reasonFor('their', u.because, valueIn(weighed, u.nb.key));
    groups.set(why, [...(groups.get(why) ?? []), u.nb.name]);
  }
  return [...groups].map(([why, names]) => `Not placed: ${list(names)}. ${names.length === 1 ? why.replace(/^Their/, 'Its').replace(' their ', ' its ') : why}`).join(' ');
}

/** Past this many names, "the best fits" stops meaning anything. */
const MOST = 7;

/** The first five, and any that tie with the fifth; fewer when that would be a crowd. */
export function bestFits(placed: Placed[]): Placed[] {
  const first = placed.filter((p) => p.place <= 5);
  if (first.length <= MOST) return first;
  const crowd = first[first.length - 1].place;
  return first.filter((p) => p.place < crowd);
}

/** Darkest first. Drawn on the map and in its key. */
export const SHADES = ['#1f3f43', '#2d666c', '#3f8e98', '#75b4bd', '#bbd7db'];

/** Which fifth of the order a place falls in. */
export const shadeOf = (p: Placed, of: number) => SHADES[Math.min(4, Math.floor(((p.place - 1) / of) * 5))];

export const ordinal = (n: number) => {
  const tail = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${tail}`;
};
