/**
 * Police stops, from the City's contact cards (Cincinnati Open Data
 * unm9-wj3w), which since mid-2026 combine the City's former traffic-stop and
 * pedestrian-stop files.
 *
 * Counting. The City's notes say each row is one person in one stop, but the
 * file repeats people. In 2025, 5,109 of 24,020 rows were word-for-word copies
 * and 22% of stops listed two drivers (99.9% of those pairs were the same
 * race). Identical passengers can be two real people, so rows can't be safely
 * de-duplicated into a count of people. We therefore count STOPS: a stop
 * counts once for each race recorded in it, with the most serious action
 * recorded for anyone of that race. Never go back to count(*) as "people": in
 * 2025 that put the Black-white gap at 3.2 instead of 2.9.
 *
 * Also from the City's notes: a recorded action is not a charge, conviction or
 * court outcome; compare vehicle stops with vehicle stops. The public file has
 * no field for the kind of stop, so the person's role (driver, pedestrian)
 * stands in for it. The notes also say race is not in the public file, though
 * it is: if the City ever removes it, `groups` comes back holding only "other".
 *
 * Coverage, checked December 2026: before 2020 about a third of records have
 * no action and about 40% no reason, so the detail starts in 2020; the yearly
 * count goes back to 2009 with that caveat. Hispanic or Latino is a separate
 * group only in 2009-2010 and from 2024. The officer's race is missing for
 * most recent records, so it is not shown.
 */

import { fetchSODA } from '../../utils/api';
import { neighborhoodsForLabel } from '../../data/neighborhoods';
import { num } from '../../utils/soql';
import { RESIDENTS, throughToday, yearWhere } from './shared';

const UID = 'unm9-wj3w';
export const FIRST_YEAR = 2009;
export const FIRST_DETAIL_YEAR = 2020;

export const REASONS = [
  { key: 'traffic', label: 'Traffic violation' },
  { key: 'equipment', label: 'Equipment violation' },
  { key: 'vehicle', label: 'Suspect or stolen vehicle' },
  { key: 'offense', label: 'Another offense' },
  { key: 'other', label: 'Other or not listed' },
] as const;

export const OUTCOMES = [
  { key: 'none', label: 'No action' },
  { key: 'warning', label: 'Warning' },
  { key: 'citation', label: 'Citation' },
  { key: 'arrest', label: 'Arrest' },
  { key: 'unrecorded', label: 'Other or not recorded' },
] as const;

export interface Group {
  id: 'black' | 'white' | 'hispanic' | 'asian' | 'other';
  label: string;
  /** Stops with at least one person of this group. */
  stops: number;
  /** Rows in the City's file, repeats included. */
  records: number;
  residents: number | null;
  /** Stops for every 1,000 residents of the group. */
  rate: number | null;
  drivers: number;
  onFoot: number;
  reasons: Record<(typeof REASONS)[number]['key'], number>;
  outcomes: Record<(typeof OUTCOMES)[number]['key'], number>;
}

export interface YearOfStops {
  year: number;
  /** Every stop, whatever was recorded. */
  stops: number;
  /** Stops of anyone on foot. */
  onFoot: number;
  /** Day of the year's last record, YYYY-MM-DD: the file sometimes stops before the year does. */
  latest: string | null;
  groups: Group[];
}

const GROUPS: Array<{ id: Group['id']; value: string; label: string }> = [
  { id: 'black', value: 'Black', label: 'Black' },
  { id: 'white', value: 'White', label: 'White' },
  { id: 'hispanic', value: 'Hispanic', label: 'Hispanic or Latino' },
  { id: 'asian', value: 'Asian', label: 'Asian' },
  { id: 'other', value: 'Other', label: 'Other, unknown or not recorded' },
];

/** 1 if any record in the stop (for this race) matches the condition. */
const any = (condition: string, name: string) => `max(case(${condition},1,true,0)) as ${name}`;

/** Two steps: one row for each stop and race, then totals for each race. */
const raceQuery = (where: string) => [
  'select reportnumber',
  "case(subjectrace in ('Black','White','Hispanic','Asian'),subjectrace,true,'Other') as race",
  'count(*) as records',
  any("primaryactiontaken like '%ARREST%'", 'a'),
  any("primaryactiontaken like 'CITATION%'", 'c'),
  any("primaryactiontaken='WARNING'", 'w'),
  any("primaryactiontaken='NONE'", 'z'),
  any("reasonsforstop like '%Traffic%'", 't'),
  any("reasonsforstop like '%Equipment%'", 'e'),
  any("reasonsforstop like '%Suspect Vehicle%' OR reasonsforstop like '%Stolen Vehicle%'", 's'),
  any("reasonsforstop like '%Offense%'", 'f'),
  any("reasonsforstop like '%Other%'", 'o'),
  any("subjectrole like '%Driver%'", 'd'),
  any("subjectrole like '%Pedestrian%'", 'p'),
].join(', ') + ` where ${where} group by reportnumber, race |> ` + [
  'select race',
  'count(*) as stops',
  'sum(records) as records',
  'sum(a) as arrest',
  'sum(case(a=0 AND c=1,1,true,0)) as citation',
  'sum(case(a=0 AND c=0 AND w=1,1,true,0)) as warning',
  'sum(case(a=0 AND c=0 AND w=0 AND z=1,1,true,0)) as none',
  'sum(t) as traffic',
  'sum(e) as equipment',
  'sum(s) as vehicle',
  'sum(f) as offense',
  'sum(case(o=1 OR (t=0 AND e=0 AND s=0 AND f=0),1,true,0)) as other',
  'sum(d) as drivers',
  'sum(p) as onfoot',
].join(', ') + ' group by race limit 20';

/** One year's stops by race, reason and outcome. */
export async function loadYear(year: number): Promise<YearOfStops> {
  const where = yearWhere('eventdate', year);
  const [byRace, all] = await Promise.all([
    fetchSODA<Record<string, string>>(UID, { $query: raceQuery(where) }),
    fetchSODA<{ n?: string; foot?: string; last?: string }>(UID, {
      $query: `select reportnumber, ${any("subjectrole like '%Pedestrian%'", 'p')}, max(eventdate) as day where ${where} group by reportnumber`
        + ' |> select count(*) as n, sum(p) as foot, max(day) as last',
    }),
  ]);
  const rows = new Map(byRace.data.map((r) => [r.race, r]));
  const groups = GROUPS.flatMap((g): Group[] => {
    const r = rows.get(g.value);
    const stops = num(r?.stops);
    if (!r || stops === 0) return [];
    const residents = g.id === 'other' ? null : RESIDENTS[g.id];
    const [none, warning, citation, arrest] = [num(r.none), num(r.warning), num(r.citation), num(r.arrest)];
    return [{
      id: g.id, label: g.label, stops, records: num(r.records), residents,
      rate: residents ? (stops / residents) * 1000 : null,
      drivers: num(r.drivers), onFoot: num(r.onfoot),
      reasons: { traffic: num(r.traffic), equipment: num(r.equipment), vehicle: num(r.vehicle), offense: num(r.offense), other: num(r.other) },
      outcomes: { none, warning, citation, arrest, unrecorded: Math.max(0, stops - none - warning - citation - arrest) },
    }];
  });
  const [every] = all.data;
  return { year, groups, stops: num(every?.n), onFoot: num(every?.foot), latest: every?.last?.slice(0, 10) ?? null };
}

export interface StopsByYear { years: Array<{ year: number; stops: number }>; /** Day of the last record, YYYY-MM-DD. */ latest: string | null }

/**
 * Stops for each year since 2009, and how recent the file is. In two steps,
 * because asking for distinct report numbers by year takes the City's server
 * up to nine seconds, and this under two.
 */
export async function loadYears(): Promise<StopsByYear> {
  const { data } = await fetchSODA<{ y?: string; n?: string; last?: string }>(UID, {
    $query: `select reportnumber, max(eventdate) as day where ${throughToday('eventdate', `${FIRST_YEAR}-01-01`)} group by reportnumber`
      + ' |> select date_extract_y(day) as y, count(*) as n, max(day) as last group by y order by y limit 60',
  });
  const latest = data.reduce<string | null>((m, r) => (r.last && (!m || r.last > m) ? r.last : m), null);
  return { years: data.map((r) => ({ year: num(r.y), stops: num(r.n) })).filter((r) => r.year >= FIRST_YEAR), latest: latest?.slice(0, 10) ?? null };
}

export interface StopsHere {
  /** Stops in each year since the first one asked for, oldest first. */
  years: Array<{ year: number; stops: number }>;
  /** Neighborhoods the City counts under one name, this one included, or null. */
  together: string[] | null;
}

/**
 * Stops in every neighborhood for each year since `first`. The City joins a few
 * neighborhoods under one name ("Riverside_Sedamsville"). Those stops count for
 * both, and `together` says so.
 */
export async function loadPlaces(first: number): Promise<{ places: Map<string, StopsHere>; latest: string | null }> {
  const { data } = await fetchSODA<{ place?: string; y?: string; n?: string; last?: string }>(UID, {
    $select: 'snaneighborhood as place, date_extract_y(eventdate) as y, count(distinct reportnumber) as n, max(eventdate) as last',
    $where: throughToday('eventdate', `${first}-01-01`),
    $group: 'place, y',
    $limit: 5000,
  });
  const latest = data.reduce<string | null>((m, r) => (r.last && (!m || r.last > m) ? r.last : m), null)?.slice(0, 10) ?? null;
  const upTo = latest ? Number(latest.slice(0, 4)) : first;
  const places = new Map<string, StopsHere>();
  for (const row of data) {
    const named = [...new Set((row.place ?? '').split('_').flatMap(neighborhoodsForLabel))];
    for (const n of named) {
      const here = places.get(n.key) ?? { years: Array.from({ length: upTo - first + 1 }, (_, i) => ({ year: first + i, stops: 0 })), together: null };
      const year = here.years.find((y) => y.year === num(row.y));
      if (year) year.stops += num(row.n);
      if (named.length > 1) here.together = named.map((m) => m.name);
      places.set(n.key, here);
    }
  }
  return { places, latest };
}

/** How many times as often one group is stopped as another, for its number of residents. */
export function timesAsOften(a: Group | undefined, b: Group | undefined, of: (g: Group) => number): number | null {
  if (!a?.residents || !b?.residents || of(b) === 0) return null;
  return of(a) / a.residents / (of(b) / b.residents);
}
