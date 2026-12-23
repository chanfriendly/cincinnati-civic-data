/**
 * Data for the Neighborhood Explorer: one row of measures per neighborhood,
 * keyed by the canonical neighborhood key (src/data/neighborhoods.ts).
 *
 * Static files (public/data, rebuilt by scripts/refresh_all.py):
 *   neighborhood_acs.json             rent, income        scripts/build_acs.py
 *   neighborhood_transit_equity.json  frequent transit    scripts/build_transit.py
 *   neighborhood_proximity.json       parks, floodplain   scripts/build_proximity.py
 *   neighborhood_food_access.json     grocery access      scripts/build_food_access.py
 *   neighborhood_ejscreen.json        air toxics          scripts/build_ejscreen.py
 *   sna_boundaries.geojson            map outlines        scripts/build_crosswalk.py
 *
 * Live, aggregated on the City's open data portal (counts only, no records):
 *   t9kw-3jfx  Reported Crime (CPD)              grouped by snaneighborhood
 *   uhjb-xac9  Building permits                  grouped by neighborhood
 *   pk9w-99n6  Private Lot Abatement Program     grouped by neighborhood
 *
 * The City's departmental datasets (permits, lot cases) use older neighborhood
 * labels. Labels are resolved with neighborhoodsForLabel(); a label that
 * covers two neighborhoods ("NORTH AVONDALE - PADDOCK HILLS") gives both
 * neighborhoods the combined count over their combined population.
 */

import { fetchSODA } from '../../utils/api';
import { localDay, num, soqlDateRange } from '../../utils/soql';
import {
  NEIGHBORHOODS, getNeighborhood, neighborhoodsForLabel, type Neighborhood,
} from '../../data/neighborhoods';
import type { NeighborhoodRawMetrics } from '../../types';

export type SourceId = 'census' | 'transit' | 'proximity' | 'food' | 'air' | 'crime' | 'permits' | 'lots';
export type MetricRows = Map<string, Partial<NeighborhoodRawMetrics>>;
export interface Loaded { rows: MetricRows; acsYears?: string; crimeThrough?: string }

export const SOURCE_LABEL: Record<SourceId, string> = {
  census: 'Census rent and income estimates',
  transit: 'bus service',
  proximity: 'parks and floodplain',
  food: 'grocery access',
  air: 'air toxics',
  crime: 'reported crime',
  permits: 'building permits',
  lots: 'lot clean-up cases',
};

async function getJSON<T>(url: string): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json() as Promise<T>;
}

const finite = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? v : undefined;

/** Keyed static file ({ key: {...} } or { neighborhoods: { key: {...} } }) to rows. */
function rowsFrom<T>(table: Record<string, T>, pick: (r: T) => Partial<NeighborhoodRawMetrics>): MetricRows {
  const rows: MetricRows = new Map();
  for (const [key, r] of Object.entries(table)) {
    if (getNeighborhood(key)?.key === key) rows.set(key, pick(r));
  }
  return rows;
}

// ── Static files ─────────────────────────────────────────────────────────────

interface AcsRow { medianGrossRent?: number | null; rentBurdenRate?: number | null; medianHouseholdIncome?: number | null }

export async function loadCensus(): Promise<Loaded> {
  const doc = await getJSON<{ meta?: { vintageLabel?: string; year?: number }; neighborhoods: Record<string, AcsRow> }>(
    '/data/neighborhood_acs.json',
  );
  const label = doc.meta?.vintageLabel ?? '';
  const years = label.match(/\d{4}\D+\d{4}/)?.[0]?.replace(/\D+/, '–') ?? String(doc.meta?.year ?? '');
  return {
    acsYears: years,
    rows: rowsFrom(doc.neighborhoods, (r) => ({
      medianGrossRent: finite(r.medianGrossRent),
      rentBurdenRate: finite(r.rentBurdenRate),
      medianHouseholdIncome: finite(r.medianHouseholdIncome),
    })),
  };
}

export async function loadTransit(): Promise<Loaded> {
  const list = await getJSON<Array<{ key: string; pctNearFrequent?: number | null; pctNearStop?: number | null }>>(
    '/data/neighborhood_transit_equity.json',
  );
  const table = Object.fromEntries(list.map((r) => [r.key, r]));
  return {
    rows: rowsFrom(table, (r) => ({
      pctNearFrequentTransit: finite(r.pctNearFrequent),
      pctNearTransit: finite(r.pctNearStop),
    })),
  };
}

interface ProximityRow { pctNearPark?: number | null; parkAcresNearby?: number | null; pctInFloodplain?: number | null; residentsInFloodplain?: number | null }

export async function loadProximity(): Promise<Loaded> {
  const doc = await getJSON<{ neighborhoods: Record<string, ProximityRow> }>('/data/neighborhood_proximity.json');
  return {
    rows: rowsFrom(doc.neighborhoods, (r) => ({
      parkAcresNearby: finite(r.parkAcresNearby),
      pctNearPark: finite(r.pctNearPark),
      pctInFloodplain: finite(r.pctInFloodplain),
      residentsInFloodplain: finite(r.residentsInFloodplain),
    })),
  };
}

export async function loadFood(): Promise<Loaded> {
  const doc = await getJSON<{ neighborhoods: Record<string, { pctLowVehicleAccess?: number | null; pctLowAccess?: number | null }> }>(
    '/data/neighborhood_food_access.json',
  );
  return {
    rows: rowsFrom(doc.neighborhoods, (r) => ({
      pctLowVehicleAccess: finite(r.pctLowVehicleAccess),
      pctLowAccess: finite(r.pctLowAccess),
    })),
  };
}

export async function loadAir(): Promise<Loaded> {
  const table = await getJSON<Record<string, { ejIndex?: number | null }>>('/data/neighborhood_ejscreen.json');
  return { rows: rowsFrom(table, (r) => ({ airCancerRisk: finite(r.ejIndex) })) };
}

// ── City open data (aggregated server-side) ──────────────────────────────────

interface LabelCount { label?: string | null; n?: string }

interface GroupCount {
  count: number;
  /** Residents of every neighborhood the label covers (2020 Census). */
  population: number;
  /** The City's label when it covers more than one neighborhood. */
  sharedLabel?: string;
}

/**
 * Counts grouped by a department's neighborhood label, attributed to
 * canonical neighborhoods. Labels for the same place are added together
 * ("LOWER PRICE HILL" + "QUEENSGATE"); a label for two neighborhoods gives
 * both the combined count and population. Every neighborhood gets an entry,
 * so one with no records counts 0 rather than missing.
 */
export function countByNeighborhood(rows: LabelCount[]): Map<string, GroupCount> {
  type Group = { members: Set<string>; count: number; labels: Set<string> };
  let groups: Group[] = NEIGHBORHOODS.map((n) => ({ members: new Set([n.key]), count: 0, labels: new Set<string>() }));
  for (const r of rows) {
    const members = neighborhoodsForLabel(r.label);
    if (members.length === 0) continue; // "N/A", blank, outside the city
    const keys = new Set(members.map((m) => m.key));
    const touching = groups.filter((g) => [...g.members].some((k) => keys.has(k)));
    const merged: Group = { members: new Set(keys), count: num(r.n), labels: new Set(members.length > 1 ? [String(r.label)] : []) };
    for (const g of touching) {
      g.members.forEach((k) => merged.members.add(k));
      g.labels.forEach((l) => merged.labels.add(l));
      merged.count += g.count;
    }
    groups = groups.filter((g) => !touching.includes(g)).concat(merged);
  }
  const byKey = new Map(NEIGHBORHOODS.map((n) => [n.key, n]));
  const out = new Map<string, GroupCount>();
  for (const g of groups) {
    const members = [...g.members].map((k) => byKey.get(k)).filter((n): n is Neighborhood => !!n);
    const population = members.reduce((s, n) => s + n.population2020, 0);
    const sharedLabel = members.length > 1 ? ([...g.labels][0] ?? members.map((n) => n.name).join(' - ')) : undefined;
    for (const n of members) out.set(n.key, { count: g.count, population, sharedLabel });
  }
  return out;
}

const per1000 = (count: number, population: number) => (population > 0 ? (count / population) * 1000 : undefined);

function daysAgo(years: number, plusDays = 0): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  d.setDate(d.getDate() + plusDays);
  return localDay(d);
}

export async function loadCrime(): Promise<Loaded> {
  const start = daysAgo(1, 1);
  const end = localDay(new Date());
  const [{ data }, { data: latest }] = await Promise.all([
    fetchSODA<{ snaneighborhood?: string; n?: string }>('t9kw-3jfx', {
      $select: 'snaneighborhood, count(*) as n',
      $where: `starscategorytype in ('Violent Crime', 'Property Crime') AND ${soqlDateRange('reportdate', start, end)}`,
      $group: 'snaneighborhood',
      $limit: 200,
    }),
    fetchSODA<{ latest?: string }>('t9kw-3jfx', { $select: 'max(reportdate) as latest' }),
  ]);
  const counts = new Map<string, number>();
  for (const r of data) {
    const n = getNeighborhood(r.snaneighborhood);
    if (n) counts.set(n.key, (counts.get(n.key) ?? 0) + num(r.n));
  }
  // An empty file would rank all 50 neighborhoods on zero crime; fail instead.
  if (counts.size === 0) throw new Error('Reported Crime returned no offenses for the past 12 months');
  const rows: MetricRows = new Map();
  for (const n of NEIGHBORHOODS) {
    const c = counts.get(n.key) ?? 0;
    rows.set(n.key, { crimeOffenses: c, crimePer1000: per1000(c, n.population2020) });
  }
  const day = latest[0]?.latest?.slice(0, 10);
  const crimeThrough = day
    ? new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : undefined;
  return { rows, crimeThrough };
}

export async function loadPermits(): Promise<Loaded> {
  const query = (start: string, end: string) => fetchSODA<{ neighborhood?: string; n?: string }>('uhjb-xac9', {
    $select: 'neighborhood, count(distinct permitnum) as n',
    $where: soqlDateRange('applieddate', start, end),
    $group: 'neighborhood',
    $limit: 500,
  });
  const [recent, prior] = await Promise.all([
    query(daysAgo(3, 1), localDay(new Date())),
    query(daysAgo(6, 1), daysAgo(3)),
  ]);
  const r = countByNeighborhood(recent.data.map((x) => ({ label: x.neighborhood, n: x.n })));
  const p = countByNeighborhood(prior.data.map((x) => ({ label: x.neighborhood, n: x.n })));
  const rows: MetricRows = new Map();
  for (const n of NEIGHBORHOODS) {
    const a = r.get(n.key)!;
    const b = p.get(n.key)!;
    rows.set(n.key, {
      permitsRecent: a.count,
      permitsPrior: b.count,
      permitChangePct: b.count > 0 ? ((a.count - b.count) / b.count) * 100 : undefined,
      deptLabelShared: a.sharedLabel ?? b.sharedLabel,
    });
  }
  return { rows };
}

export async function loadLots(): Promise<Loaded> {
  const { data } = await fetchSODA<{ neighborhood?: string; n?: string }>('pk9w-99n6', {
    $select: 'neighborhood, count(*) as n',
    $where: soqlDateRange('sr_recd_date', daysAgo(3, 1), localDay(new Date())),
    $group: 'neighborhood',
    $limit: 500,
  });
  const g = countByNeighborhood(data.map((x) => ({ label: x.neighborhood, n: x.n })));
  const rows: MetricRows = new Map();
  for (const n of NEIGHBORHOODS) {
    const c = g.get(n.key)!;
    rows.set(n.key, {
      lotCases: c.count,
      lotCasesPer1000: per1000(c.count, c.population),
      deptLabelShared: c.sharedLabel,
    });
  }
  return { rows };
}

export const LOADERS: Record<SourceId, () => Promise<Loaded>> = {
  census: loadCensus,
  transit: loadTransit,
  proximity: loadProximity,
  food: loadFood,
  air: loadAir,
  crime: loadCrime,
  permits: loadPermits,
  lots: loadLots,
};

/** Which source each dimension's values come from. */
export const DIMENSION_SOURCE = {
  affordability: 'census',
  income: 'census',
  transit: 'transit',
  parks: 'proximity',
  flood: 'proximity',
  food: 'food',
  air: 'air',
  crime: 'crime',
  lots: 'lots',
  permits: 'permits',
} as const satisfies Record<string, SourceId>;

// ── Boundaries ───────────────────────────────────────────────────────────────

export interface BoundaryFeature {
  type: 'Feature';
  properties: { SNA_NAME: string; key: string };
  geometry: { type: string; coordinates: unknown };
}
export interface Boundaries { type: 'FeatureCollection'; features: BoundaryFeature[] }

export async function loadBoundaries(): Promise<Boundaries> {
  const gj = await getJSON<{ features: Array<{ properties: { SNA_NAME?: string }; geometry: BoundaryFeature['geometry'] }> }>(
    '/data/sna_boundaries.geojson',
  );
  const features: BoundaryFeature[] = [];
  for (const f of gj.features) {
    const n = getNeighborhood(f.properties?.SNA_NAME);
    if (n) features.push({ type: 'Feature', properties: { SNA_NAME: n.sna, key: n.key }, geometry: f.geometry });
  }
  return { type: 'FeatureCollection', features };
}
