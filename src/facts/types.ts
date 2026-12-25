/**
 * The shared shape of every figure on the 2.0 pages.
 *
 * A Measure is one thing we can say about all 50 neighborhoods: the values,
 * where they come from, how they are worked out, what they can't tell you, and
 * who decides about it. A Fact is that measure for one neighborhood, in words.
 *
 * Pages never format a number or write a caveat of their own. If a sentence is
 * wrong, it is wrong in one place (measures.ts or live.ts) and fixed there.
 */

import type { Neighborhood } from '../data/neighborhoods';
import type { DeciderId } from './deciders';
import type { SourceId } from './sources';

/** The five questions on a neighborhood page. */
export type QuestionId = 'who' | 'health' | 'home' | 'calls' | 'reach';

/**
 * How solid a figure is.
 *   counted    every person or record is in the tally; no sampling
 *   estimated  from a survey or a model, with a range the true figure likely falls in
 *   rough      an estimate too uncertain to tell this place from most others
 */
export type Certainty = 'counted' | 'estimated' | 'rough';

export type Range = [number, number];
/**
 * Against the city:
 *   higher / lower   a gap worth remarking on, and wider than the uncertainty
 *   same             close enough that the difference doesn't matter
 *   unclear          a gap, but the city's figure is inside this one's range
 *   none             no city figure to compare with
 */
export type Compare = 'higher' | 'lower' | 'same' | 'unclear' | 'none';

/** One slice of a makeup (race, age), with the city's figure for the same slice. */
export interface Part {
  label: string;
  value: number;
  city: number;
}

/** One line of a short tally: "Under way", 27. */
export interface Tally {
  label: string;
  value: number;
}

export interface Measure {
  /** Short and permanent: it goes into links to meeting sheets. */
  id: string;
  question: QuestionId;
  /** "Life expectancy at birth" */
  label: string;
  source: SourceId;
  /** The exact period, when it is known only after the figures load. */
  years?: string;
  kind: 'counted' | 'estimated';
  /** Value by neighborhood key. Missing or null means no figure is published. */
  values: Record<string, number | null | undefined>;
  ranges?: Record<string, Range | null | undefined>;
  /** The whole city's figure; null where comparing makes no sense. */
  city: number | null;
  /** Census-tract vintage the values rest on, when they rest on tracts. */
  tracts?: '2020' | '2010';
  /** The value as shown in tables and on charts: "70.6 years" */
  format: (v: number) => string;
  /** The value as short as it can be: "71" */
  short: (v: number) => string;
  /** The value beside a dot on a chart, where it needs to be finer than `short`: "70.6" */
  tick?: (v: number) => string;
  /** Which way is good news. Null when it is neither. */
  better: 'higher' | 'lower' | null;
  /** The smallest gap from the city worth remarking on. */
  minGap: number;
  /** Whether it may appear under "What stands out here". */
  canStandOut: boolean;
  /** Whether it appears in the list under its question (some only ever stand out). */
  listed: boolean;
  /** How the figure is worked out, in plain words. */
  method: string;
  /** What it can't tell you. */
  limits: string[];
  /** Who has a say over it, most direct first. */
  deciders: DeciderId[];
  /** Extra reason to call one neighborhood's figure rough. */
  roughBecause?: (nb: Neighborhood) => string | null;
  /** Neighborhoods to leave off the line of fifty, beyond the usual rules. */
  notRanked?: (key: string) => boolean;
  /** What to say where no figure is published. */
  missing?: (nb: Neighborhood) => string;
}

export interface Fact {
  measure: Measure;
  nb: Neighborhood;
  value: number;
  range: Range | null;
  certainty: Certainty;
  /** One plain sentence behind the certainty label. */
  certaintyNote: string;
  compare: Compare;
  /** The finding as a short claim: "Rent is lower." */
  claim: string;
  /** The finding in full, with its number and the city's. */
  sentence: string;
  /** A second line that adds something ("In 13 properties."). */
  detail: string | null;
  /** The one thing to know before quoting it. Always visible. */
  caveat: string | null;
  /** A makeup is drawn as bars instead of a point on the line of fifty. */
  parts?: Part[];
  /** So is a tally of records, where neighborhoods can't fairly be lined up. */
  tally?: Tally[];
  /** Whether this neighborhood can fairly be placed among the others. */
  ranked: boolean;
}
