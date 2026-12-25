/**
 * From a measure to a fact about one place: how it compares with the city, how
 * sure we are, and where it falls among the 50 neighborhoods.
 */

import { NEIGHBORHOODS, getNeighborhood, tractFiguresFit, type Neighborhood } from '../data/neighborhoods';
import { MEASURES, MEASURE_BY_ID, type StaticMeasure } from './measures';
import type { Certainty, Compare, Fact, Range } from './types';

const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Whether this neighborhood can fairly be placed among the others on a measure. */
export function isRanked(m: StaticMeasure, nb: Neighborhood): boolean {
  if (!isNumber(m.values[nb.key]) || m.notRanked?.(nb.key)) return false;
  return !m.tracts || tractFiguresFit(nb, m.tracts);
}

const spreads = new Map<string, number>();

/** How far apart neighborhoods usually are on a measure (their standard deviation). */
export function spreadOf(m: StaticMeasure): number {
  const known = spreads.get(m.id);
  if (known !== undefined) return known;
  const v = NEIGHBORHOODS.filter((n) => isRanked(m, n)).map((n) => m.values[n.key] as number);
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / v.length);
  spreads.set(m.id, sd);
  return sd;
}

export function compareWithCity(m: StaticMeasure, value: number, range: Range | null): Compare {
  if (m.city === null) return 'none';
  const gap = value - m.city;
  if (Math.abs(gap) < m.minGap) return 'same';
  if (range && range[0] <= m.city && m.city <= range[1]) return 'unclear';
  return gap > 0 ? 'higher' : 'lower';
}

/**
 * The words on the label. The rule, in full:
 *   rough      the census areas mostly hold other people; or the likely range is
 *              wider than the usual difference between neighborhoods; or the
 *              measure gives its own reason (too few renters, too few people)
 *   estimated  everything else that comes from a survey or a model
 *   counted    everything that tallies every person or record
 */
function certaintyOf(m: StaticMeasure, nb: Neighborhood, range: Range | null): { certainty: Certainty; note: string } {
  if (m.tracts && !tractFiguresFit(nb, m.tracts)) {
    return {
      certainty: 'rough',
      note: `This comes from census areas where only ${nb.tractShare[m.tracts].share}% of the people live in ${nb.name}. Read it as describing the wider area.`,
    };
  }
  const reason = m.roughBecause?.(nb);
  if (reason) return { certainty: 'rough', note: reason };
  if (m.kind === 'counted') {
    return { certainty: 'counted', note: 'Every one is tallied, so there is no margin of error. A count can still miss things.' };
  }
  if (range && (range[1] - range[0]) / 2 > spreadOf(m)) {
    return {
      certainty: 'rough',
      note: `The true figure could be anywhere from ${m.short(range[0])} to ${m.short(range[1])}. That is wider than the usual difference between neighborhoods.`,
    };
  }
  return {
    certainty: 'estimated',
    note: range
      ? `The true figure is most likely between ${m.short(range[0])} and ${m.short(range[1])}.`
      : 'This is worked out from census areas, so it is close but not exact.',
  };
}

/** Where the census areas behind a figure mostly hold other people, "here" would be wrong. */
const placeWords = (nb: Neighborhood, fits: boolean) => (fits ? 'here' : `in the census areas around ${nb.name}`);

export function factFor(m: StaticMeasure, nb: Neighborhood): Fact | null {
  const value = m.values[nb.key];
  if (!isNumber(value)) return null;
  const range = m.ranges?.[nb.key] ?? null;
  const fits = !m.tracts || tractFiguresFit(nb, m.tracts);
  const compare = compareWithCity(m, value, range);
  const { certainty, note } = certaintyOf(m, nb, range);
  const said = m.say({ nb, v: value, compare, fits, here: placeWords(nb, fits) });
  return {
    measure: m, nb, value, range, certainty, certaintyNote: note, compare,
    claim: compare === 'higher' ? m.claims.higher : compare === 'lower' ? m.claims.lower : '',
    sentence: said.sentence,
    detail: said.detail ?? null,
    caveat: said.caveat ?? null,
    parts: said.parts,
    tally: said.tally,
    ranked: isRanked(m, nb),
  };
}

export function fact(measureId: string, place: string | Neighborhood): Fact | null {
  const m = MEASURE_BY_ID.get(measureId);
  const nb = typeof place === 'string' ? getNeighborhood(place) : place;
  return m && nb ? factFor(m, nb) : null;
}

/** "Estimated, likely 69 to 72" */
export function certaintyLabel(f: Fact): string {
  if (f.certainty === 'counted') return 'Counted';
  if (f.certainty === 'rough') return 'Rough';
  if (!f.range) return 'Estimated';
  const [lo, hi] = f.range.map(f.measure.short);
  return lo === hi ? 'Estimated' : `Estimated, likely ${lo} to ${hi}`;
}

// ── What stands out here ─────────────────────────────────────────────────────

const PICKS = 3;
/** A rough figure has to be further from the city to earn its place. */
const ROUGH_WEIGHT = 0.75;
/** Closer to the city than this (in usual gaps between neighborhoods), and it doesn't stand out. */
const MIN_SCORE = 0.5;

export interface StandOut {
  fact: Fact;
  /** How many times the usual gap between neighborhoods this one is from the city. */
  score: number;
  /** Good news, bad news, or neither. */
  tone: 'better' | 'worse' | 'neither';
}

function candidates(nb: Neighborhood): StandOut[] {
  return MEASURES.flatMap((m) => {
    if (!m.canStandOut) return [];
    const f = factFor(m, nb);
    if (!f || !f.ranked || (f.compare !== 'higher' && f.compare !== 'lower') || !f.claim) return [];
    const score = (Math.abs(f.value - (m.city as number)) / spreadOf(m)) * (f.certainty === 'rough' ? ROUGH_WEIGHT : 1);
    if (score < MIN_SCORE) return [];
    const tone = m.better === null ? 'neither' as const : m.better === f.compare ? 'better' as const : 'worse' as const;
    return [{ fact: f, score, tone }];
  });
}

/**
 * The three ways a neighborhood differs most from the city. At most one from
 * each question, and when there is both good and bad news, one of each.
 * Fewer than three if fewer are clear. Race and crime are never candidates.
 */
export function standOuts(nb: Neighborhood): StandOut[] {
  const all = candidates(nb).sort((a, b) => b.score - a.score);
  const has = (picks: StandOut[], tone: StandOut['tone']) => picks.some((c) => c.tone === tone);
  const total = (picks: StandOut[]) => picks.reduce((sum, c) => sum + c.score, 0);

  /** Every way to pick up to three, no two from the same question. */
  const sets: StandOut[][] = [];
  const walk = (start: number, picked: StandOut[]) => {
    if (picked.length) sets.push(picked);
    if (picked.length === PICKS) return;
    for (let i = start; i < all.length; i++) {
      if (!picked.some((c) => c.fact.measure.question === all[i].fact.measure.question)) walk(i + 1, [...picked, all[i]]);
    }
  };
  walk(0, []);

  const both = sets.filter((p) => has(p, 'better') && has(p, 'worse'));
  const pool = both.length ? both : sets;
  const best = pool.sort((a, b) => b.length - a.length || total(b) - total(a))[0] ?? [];
  return best.slice().sort((a, b) => b.score - a.score);
}
