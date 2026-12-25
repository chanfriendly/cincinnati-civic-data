/**
 * Figures read from the City's open data portal as you look: 311 requests,
 * lot clean-ups, fire and medical calls, and reported crime.
 *
 * Each file is asked once per visit for counts by neighborhood (never for
 * individual records), which gives all 50 neighborhoods at once. The results
 * take the same shape as the saved measures, so pages treat them alike.
 *
 * A City file can answer normally and still be empty (it happened to the
 * use-of-force file in December 2026). Nothing is shown from a file with no
 * records city-wide; the page says it is unavailable.
 */

import {
  CITY_POPULATION_2020, DAYTIME_CENTERS, NEIGHBORHOODS, SMALL_POPULATION, neighborhoodsForLabel, soqlIn, type Neighborhood,
} from '../data/neighborhoods';
import { fetchSODA } from '../utils/api';
import { countByNeighborhood } from '../utils/neighborhoodCounts';
import { localDay, num, soqlDateRange } from '../utils/soql';
import type { StaticMeasure } from './measures';
import { againstCity, count, exactRate, list, rate, roughly } from './words';

export type LiveGroup = 'requests' | 'lots' | 'fire' | 'crime';
export const LIVE_GROUPS: LiveGroup[] = ['requests', 'lots', 'fire', 'crime'];

/** Which file each live figure comes from, so a saved sheet knows what to load. */
export const LIVE_MEASURES: Record<string, LiveGroup> = {
  requests: 'requests', closing: 'requests', lots: 'lots', fire: 'fire', property: 'crime', violent: 'crime',
};

const TIMEOUT_MS = 25_000;

function withTimeout<T>(p: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('The City’s data portal took too long to answer.')), TIMEOUT_MS);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/** The 12 months ending today, as whole days. */
function lastYear(): { start: string; end: string } {
  const end = new Date();
  const start = new Date(end);
  start.setFullYear(start.getFullYear() - 1);
  start.setDate(start.getDate() + 1);
  return { start: localDay(start), end: localDay(end) };
}

const longDay = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** "December 25, 2025 to December 21, 2026, the newest record" */
function periodWords(start: string, newest: string | undefined): string {
  return newest ? `${longDay(start)} to ${longDay(newest)}, the newest record` : `The 12 months from ${longDay(start)}`;
}

const EMPTY = 'The City’s file has no records for the last 12 months anywhere in the city, so it can’t be used right now.';

// ── Rates per 1,000 residents ────────────────────────────────────────────────

interface Counted {
  counts: Record<string, number>;
  rates: Record<string, number>;
  /** Residents behind the rate: both neighborhoods' when the City counts two together. */
  people: Record<string, number>;
  city: number;
  /** The City label that covers two neighborhoods, by neighborhood. */
  shared: Record<string, string | undefined>;
}

function tally(rows: Array<{ label: string | undefined; n: string | undefined }>): Counted {
  const groups = countByNeighborhood(rows);
  const counts: Record<string, number> = {}, rates: Record<string, number> = {}, people: Record<string, number> = {};
  const shared: Record<string, string | undefined> = {};
  for (const nb of NEIGHBORHOODS) {
    const g = groups.get(nb.key)!;
    counts[nb.key] = g.count;
    rates[nb.key] = (g.count / g.population) * 1000;
    people[nb.key] = g.population;
    if (g.sharedLabel) {
      shared[nb.key] = list(NEIGHBORHOODS.filter((m) => groups.get(m.key)!.sharedLabel === g.sharedLabel).map((m) => m.name));
    }
  }
  const total = rows.reduce((s, r) => s + (neighborhoodsForLabel(r.label).length ? num(r.n) : 0), 0);
  if (total === 0) throw new Error(EMPTY);
  return { counts, rates, people, city: (total / CITY_POPULATION_2020) * 1000, shared };
}

const PER_1000 = 'We divide by the number of residents at the 2020 census. The city figure is worked out the same way.';
const crowds = (nb: Neighborhood) =>
  DAYTIME_CENTERS.has(nb.key)
    ? 'Far more people work, study or visit here than live here, so a rate per resident runs high.' : null;
const together = (t: Counted, nb: Neighborhood) =>
  t.shared[nb.key] ? `The City counts ${t.shared[nb.key]} together, so this covers both.` : null;
/** Why a rate is only a hint here: too few people, or mostly somebody else's records. Shown beside `together`, so it doesn't repeat it. */
const tooFew = (t: Counted, nb: Neighborhood) =>
  t.shared[nb.key]
    ? nb.population2020 < t.people[nb.key] / 2
      ? `Most of the people in this count live in ${t.shared[nb.key]!.split(' and ').find((name) => name !== nb.name)}.` : null
    : nb.population2020 < SMALL_POPULATION
      ? `Fewer than ${count(SMALL_POPULATION)} people live here, so a few records move the rate a lot.` : null;
const notes = (...n: Array<string | null>) => n.filter(Boolean).join(' ') || null;

interface RateSpec {
  id: string;
  label: string;
  source: StaticMeasure['source'];
  minGap: number;
  method: string;
  limits: string[];
  deciders: StaticMeasure['deciders'];
  /** "Police took about 640 reports of property crime here" */
  opening: (n: number) => string;
  caveat: string;
  detail?: (nb: Neighborhood) => string | null;
}

function rateMeasure(spec: RateSpec, t: Counted, years: string): StaticMeasure {
  return {
    id: spec.id, question: 'calls', label: spec.label, source: spec.source, years, kind: 'counted',
    values: t.rates, city: t.city,
    format: (v) => `${exactRate(v)} per 1,000 residents`, short: exactRate,
    better: null, minGap: spec.minGap, canStandOut: false, listed: true,
    method: `${spec.method} ${PER_1000}`, limits: spec.limits, deciders: spec.deciders,
    roughBecause: (nb) => tooFew(t, nb),
    claims: { higher: '', lower: '' },
    say: ({ nb, v, compare }) => {
      const n = t.counts[nb.key];
      return {
        sentence: n === 0
          ? `${spec.opening(n)} here in the last 12 months. In the city it was ${rate(t.city)} for every 1,000 residents.`
          : `${spec.opening(n)} here in the last 12 months, or ${rate(v)} for every 1,000 residents. ${againstCity(compare, rate(t.city))}`,
        detail: spec.detail?.(nb) ?? null,
        caveat: notes(spec.caveat, crowds(nb), together(t, nb)),
      };
    },
  };
}

const about = (n: number) => (n === 0 ? 'no' : n < 20 ? count(n) : `about ${roughly(n)}`);
const s = (n: number, one: string, many: string) => (n === 1 ? one : many);

// ── 311 ──────────────────────────────────────────────────────────────────────

const REQUEST_WORDS: Record<string, string> = {
  'METAL FURNITURE, SPEC COLLECTN': 'metal furniture pick-ups',
  'TRASH, BULK ITEM PICK-UP': 'bulky trash pick-ups',
  'TRASH, BULK ITEM(S) MISSED': 'missed bulky trash pick-ups',
  'POTHOLE, REPAIR': 'potholes',
  'TRASH, MISSED COLLECTION': 'missed trash pick-ups',
  'TRASH, REQUEST FOR COLLECTION': 'trash pick-up requests',
  'TRASH, IMPROPER SET OUT': 'trash set out the wrong way',
  'SERVICE COMPLAINT, TRASH': 'complaints about trash service',
  'BUILDING, RESIDENTIAL': 'problems with a home or apartment',
  'MOLD, BUILDING OR APARTMENT': 'mold in a building',
  'TALL GRASS/WEEDS, PRIVATE PROP': 'tall grass and weeds',
  'YARD WASTE, MISSED COLLECTION': 'missed yard waste pick-ups',
  'YARD WASTE,RTC': 'yard waste pick-ups',
  'VEHICLE, OVERTIME PARKER': 'cars parked too long',
  'VEHICLE, PARKED > 24 HOURS ON STREET': 'cars parked too long',
  'VEHICLE, ROW JUNK/ABAN': 'abandoned cars',
  'SIGNAL, TRAF/PED/SCHOOL REPAIR': 'broken traffic signals',
  'LITTER, PRIVATE PROPERTY': 'litter on private property',
  'CORNER CAN, OVERFLOWING': 'overflowing corner cans',
  'RIGHT OF WAY- TRASH & DUMPING': 'dumping on streets and sidewalks',
  'ROW FURNITURE/TRASH DUMPING': 'dumping on streets and sidewalks',
  'RIGHT OF WAY, TIRE DUMPING': 'dumped tires',
  'TIRES, SPECIAL COLLECTION': 'tire pick-ups',
  'TRASH CART, REGISTRATION': 'trash cart registrations',
  'TRASH CART, REPAIR': 'trash cart repairs',
  'RECYCLING, COLLECT GREEN CART': 'recycling cart returns',
  'RECYCLING, NEW 96 GALLON CART': 'new recycling carts',
  'RECYCLING, REPAIR/REPLACE 96': 'recycling cart repairs',
  'RECYCLING, REPAIR 96': 'recycling cart repairs',
  'SIGN, DOWN/MISSING': 'missing street signs',
  'ICY, SNOWY STREETS': 'icy streets',
  'SLIPPERY STREETS, REQUEST': 'icy streets',
  'DEAD ANIMAL REMOVAL': 'dead animals',
  'ZONING, CODE ENFORCEMENT RES': 'zoning complaints',
  'WATER, LEAKS/BREAKS': 'water leaks',
  'LIGHT, REPAIR': 'street lights',
  'TREE, LIMBS DOWN ROW': 'fallen tree limbs',
  'SIDEWALK, OBSTRUCTIONS': 'blocked sidewalks',
  'HOMELESS ENCAMPMENT': 'encampments',
  'PAVEMENT MARKINGS, FADED': 'faded street markings',
  'GRAFFITI, REMOVAL': 'graffiti',
  'DAMAGE CLAIM - POTHOLE': 'pothole damage claims',
  'TRAFFIC, VERTICAL DELINEATOR': 'broken traffic posts',
  'RESTAURANT CONSULT, NEW LIC': 'new restaurant licenses',
  'BUILDING, FACADE/FIRE ESCAPE': 'fire escapes and building fronts',
  'BUILDING, VACANT AND OPEN RES': 'empty homes left open',
  'TALL GRASS/WEEDS, CITY MAINT': 'tall grass on City land',
  'INLETS, CLOGGED': 'clogged storm drains',
  'STREET LIGHTING REPAIR': 'street lights',
};

/** A 311 request type in plain words; the City's own label, tidied, when we have none. */
export function requestWords(label: string): string {
  const tidy = label.replace(/\s+/g, ' ').trim();
  return REQUEST_WORDS[tidy] ?? tidy.toLowerCase().replace(/\s*,\s*/g, ', ');
}

const cache = new Map<string, Promise<unknown>>();

/** Ask once per visit. A failed request is forgotten, so trying again works. */
function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  const known = cache.get(key) as Promise<T> | undefined;
  if (known) return known;
  const p = withTimeout(load());
  cache.set(key, p);
  p.catch(() => cache.delete(key));
  return p;
}

export interface RequestType { words: string; n: number }

/** What people in one neighborhood asked 311 for most, in the last 12 months. */
export function topRequests(nb: Neighborhood): Promise<RequestType[]> {
  return once(`types:${nb.key}`, async () => {
    const { start, end } = lastYear();
    const { data } = await fetchSODA<{ sr_type_desc?: string; n?: string }>('gcej-gmiw', {
      $select: 'sr_type_desc, count(*) as n',
      $where: `${soqlIn('neighborhood', nb)} AND ${soqlDateRange('date_created', start, end)}`,
      $group: 'sr_type_desc', $order: 'n DESC', $limit: 60,
    });
    const byWords = new Map<string, number>();
    for (const r of data) {
      if (!r.sr_type_desc) continue;
      const w = requestWords(r.sr_type_desc);
      byWords.set(w, (byWords.get(w) ?? 0) + num(r.n));
    }
    return [...byWords].map(([words, n]) => ({ words, n })).sort((a, b) => b.n - a.n);
  });
}

async function loadRequests(): Promise<StaticMeasure[]> {
  const { start, end } = lastYear();
  const range = soqlDateRange('date_created', start, end);
  const select = 'count(*) as n, median(date_diff_d(date_closed, date_created)) as days, max(date_created) as newest';
  type Row = { neighborhood?: string; n?: string; days?: string; newest?: string };
  const [each, whole] = await Promise.all([
    fetchSODA<Row>('gcej-gmiw', { $select: `neighborhood, ${select}`, $where: range, $group: 'neighborhood', $limit: 500 }),
    fetchSODA<Row>('gcej-gmiw', { $select: select, $where: `neighborhood IS NOT NULL AND upper(neighborhood) != 'N/A' AND ${range}` }),
  ]);
  const t = tally(each.data.map((r) => ({ label: r.neighborhood, n: r.n })));
  const years = periodWords(start, whole.data[0]?.newest);

  const days: Record<string, number> = {};
  for (const r of each.data) {
    if (r.days == null) continue;
    for (const nb of neighborhoodsForLabel(r.neighborhood)) days[nb.key] = num(r.days);
  }
  const cityDays = num(whole.data[0]?.days);
  const dayWords = (v: number) => (v < 1 ? 'the same day' : `${Math.round(v)} ${s(Math.round(v), 'day', 'days')}`);

  return [
    rateMeasure({
      id: 'requests', label: '311 requests', source: 'requests311', minGap: 45,
      method: 'We count every request the City logged here through 311: by phone, on the website or in the app.',
      limits: [
        'It counts what people reported, not what is wrong. A neighborhood that has given up on calling looks fine.',
        'The same pothole can be reported more than once.',
      ],
      deciders: ['councilServices'],
      opening: (n) => `People made ${about(n)} ${s(n, 'request', 'requests')} to 311`,
      caveat: 'More requests can mean more problems, or more people who speak up.',
    }, t, years),
    {
      id: 'closing', question: 'calls', label: 'Days for the City to close a 311 request', source: 'requests311', years, kind: 'counted',
      values: days, city: cityDays, format: dayWords, short: (v) => String(Math.round(v)),
      better: 'lower', minGap: 1.5, canStandOut: false, listed: true,
      method: 'For every request that has been closed, we count the days from when it was opened. This is the middle one: half took longer and half were quicker.',
      limits: [
        'Some requests take longer than others. A place with more fallen trees and fewer missed trash carts will look slower.',
        'Requests still open are not in the figure.',
      ],
      deciders: ['councilServices'],
      claims: { higher: '', lower: '' },
      say: ({ v, compare }) => ({
        sentence: `Half of closed requests here were closed ${v < 1 ? 'the same day' : `within ${dayWords(v)}`}. ${againstCity(compare, dayWords(cityDays), dayWords(v))}`,
        caveat: '“Closed” is the City’s word. It doesn’t always mean the problem was fixed.',
      }),
    },
  ];
}

// ── Lot clean-ups, fire calls, reported crime ────────────────────────────────

type LabelRow = { neighborhood?: string; n?: string; newest?: string };
const newestOf = (rows: Array<{ newest?: string }>) =>
  rows.reduce<string | undefined>((a, r) => (r.newest && (!a || r.newest > a) ? r.newest : a), undefined);

async function loadLots(): Promise<StaticMeasure[]> {
  const { start, end } = lastYear();
  const { data } = await fetchSODA<LabelRow>('pk9w-99n6', {
    // A case has a row for every clean-up it led to, so rows are not cases.
    $select: 'neighborhood, count(distinct sr_number_key) as n, max(sr_recd_date) as newest',
    $where: soqlDateRange('sr_recd_date', start, end), $group: 'neighborhood', $limit: 500,
  });
  return [rateMeasure({
    id: 'lots', label: 'City lot clean-ups', source: 'lots', minGap: 1.5,
    method: 'We count cases in the City’s Private Lot Abatement Program: tall grass, litter or dumping on private land. If the owner doesn’t deal with it, City crews clean the lot and bill the owner.',
    limits: ['A case starts with a report or an inspection, so it depends on who is looking.', 'It says nothing about who owns the land, or about anyone’s home.'],
    deciders: ['councilServices'],
    opening: (n) => `The City opened ${about(n)} lot clean-up ${s(n, 'case', 'cases')}`,
    caveat: 'These are for tall grass, litter or dumping on private lots.',
  }, tally(data.map((r) => ({ label: r.neighborhood, n: r.n }))), periodWords(start, newestOf(data)))];
}

async function loadFire(): Promise<StaticMeasure[]> {
  const { start, end } = lastYear();
  const { data } = await fetchSODA<LabelRow>('vnsz-a3wp', {
    $select: 'neighborhood, count(*) as n, max(create_time_incident) as newest',
    $where: soqlDateRange('create_time_incident', start, end), $group: 'neighborhood', $limit: 500,
  });
  return [rateMeasure({
    id: 'fire', label: 'Fire Department calls', source: 'fire', minGap: 40,
    method: 'We count every call the Fire Department answered here, including ambulance runs, alarms and crashes.',
    limits: ['It counts calls, not people. One person can call many times.', 'Hospitals, nursing homes and large buildings bring many calls to one address.'],
    deciders: ['councilSafety'],
    opening: (n) => `Fire crews answered ${about(n)} ${s(n, 'call', 'calls')}`,
    caveat: 'Most are medical emergencies, not fires.',
  }, tally(data.map((r) => ({ label: r.neighborhood, n: r.n }))), periodWords(start, newestOf(data)))];
}

export const CRIME_LIMITS = [
  'It counts reports, not crimes. Many crimes are never reported, and more police in an area can mean more reports.',
  'It says nothing about the people who live here. Many reports involve people who don’t.',
];
/** The smallest gap worth remarking on, in reports per 1,000 residents. */
export const CRIME_GAPS = { property: 5, violent: 1.5 };

async function loadCrime(): Promise<StaticMeasure[]> {
  const { start, end } = lastYear();
  type Row = { snaneighborhood?: string; starscategorytype?: string; n?: string; newest?: string };
  const { data } = await fetchSODA<Row>('t9kw-3jfx', {
    // A report has a row for every kind of crime in it (and for every person killed), so rows are not reports.
    $select: 'snaneighborhood, starscategorytype, count(distinct reportnumber) as n, max(reportdate) as newest',
    $where: soqlDateRange('reportdate', start, end), $group: 'snaneighborhood, starscategorytype', $limit: 1000,
  });
  const years = periodWords(start, newestOf(data));
  const of = (type: string) => tally(data.filter((r) => r.starscategorytype === type).map((r) => ({ label: r.snaneighborhood, n: r.n })));
  const shared = {
    source: 'crime' as const,
    limits: CRIME_LIMITS,
    deciders: ['councilSafety' as const],
  };
  return [
    rateMeasure({
      ...shared, id: 'property', label: 'Property crime reports', minGap: CRIME_GAPS.property,
      method: 'We count police reports of burglary, theft, theft from cars and stolen cars, using the Police Department’s own categories.',
      opening: (n) => `Police took ${about(n)} ${s(n, 'report', 'reports')} of property crime`,
      caveat: 'Thefts, break-ins and stolen cars that someone reported.',
    }, of('Property Crime'), years),
    rateMeasure({
      ...shared, id: 'violent', label: 'Violent crime reports', minGap: CRIME_GAPS.violent,
      method: 'We count police reports of homicide, rape, robbery, aggravated assault and strangulation, using the Police Department’s own categories.',
      opening: (n) => `Police took ${about(n)} ${s(n, 'report', 'reports')} of violent crime`,
      caveat: 'It depends on who calls the police, and where officers are.',
    }, of('Violent Crime'), years),
  ];
}

const LOADERS: Record<LiveGroup, () => Promise<StaticMeasure[]>> = {
  requests: loadRequests, lots: loadLots, fire: loadFire, crime: loadCrime,
};

export function loadLive(group: LiveGroup): Promise<StaticMeasure[]> {
  return once(group, LOADERS[group]);
}
