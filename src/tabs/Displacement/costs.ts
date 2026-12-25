/**
 * The two scores behind "Where could rising costs push people out?"
 *
 * Every neighborhood is placed on two axes, scored as percentiles (scoring.ts):
 *   - stretched: rent burden and household income (Census survey,
 *     public/data/neighborhood_acs.json, apportioned to neighborhoods);
 *   - money coming in: the change in building permits (uhjb-xac9, three years
 *     against the three before, both ending PERMIT_LAG_MONTHS ago because the
 *     City assigns neighborhoods to new permits a few months late) and
 *     residential tax abatements approved since three years ago per 1,000
 *     residents (tkp7-yf64). The City adds those months late, so the count
 *     stops at the newest application in the file.
 * City records are matched to neighborhoods through src/data/neighborhoods.ts,
 * which knows every spelling the City's datasets use.
 */

import acsFile from '../../../public/data/neighborhood_acs.json';
import {
  NEIGHBORHOODS, neighborhoodsForJointLabel, neighborhoodsForLabel, soqlIn, tractFiguresFit, type Neighborhood,
} from '../../data/neighborhoods';
import { fetchSODA } from '../../utils/api';
import { localDay, num, uniqueBy } from '../../utils/soql';
import { houseNumbers } from '../AddressLookup/cutNumbers';
import { MIN_PRIOR_PERMITS, axisScores, percentileRanks, permitChange } from './scoring';

/** Months the permit comparison stops short of today, while the City assigns neighborhoods to new permits. */
export const PERMIT_LAG_MONTHS = 3;
export { MIN_PRIOR_PERMITS };

const ACS = acsFile.neighborhoods as unknown as Record<string, { rentBurdenRate: number | null; medianHouseholdIncome: number | null }>;
export const CITY = acsFile.city as { rentBurdenRate: number; medianHouseholdIncome: number };
export const SURVEY_YEARS: string = acsFile.meta.vintageLabel;

/** Where a neighborhood sits: above or below the middle neighborhood on each score. */
export type Group = 'both' | 'stretched' | 'money' | 'neither' | 'unscored';

export interface Costs {
  nb: Neighborhood;
  /** 0 to 100; 50 is the middle neighborhood. Null when it can't be scored fairly. */
  stretched: number | null;
  money: number | null;
  group: Group;
  rentBurden: number | null;
  income: number | null;
  permits: number;
  permitsBefore: number;
  permitChange: number | null;
  abatements: number;
  abatementRate: number | null;
}

export interface CityCosts { permitChange: number | null; abatementRate: number; permitsTo: string; breaksFrom: string; breaksTo: string }

interface CountRow { neighborhood?: string; ccd_neigh?: string; n?: string }
interface BreakRow { ccd_neigh?: string; city_approval_date?: string; date_added?: string }

/** Some City files write dates as 20260624. */
const compact = (day: string) => day.replace(/-/g, '');
const dashed = (day: string) => day.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3');

/** Three-year windows. The permit windows end PERMIT_LAG_MONTHS earlier. */
function windows() {
  const now = new Date();
  const back = (years: number, months = 0) => localDay(new Date(now.getFullYear() - years, now.getMonth() - months, now.getDate()));
  return { since: back(3), permitsTo: back(0, PERMIT_LAG_MONTHS), permitsFrom: back(3, PERMIT_LAG_MONTHS), permitsBefore: back(6, PERMIT_LAG_MONTHS) };
}

function groupOf(stretched: number | null, money: number | null): Group {
  if (stretched === null || money === null) return 'unscored';
  if (stretched > 50) return money > 50 ? 'both' : 'stretched';
  return money > 50 ? 'money' : 'neither';
}

const sum = (rows: CountRow[]) => rows.reduce((s, r) => s + num(r.n), 0);

export async function loadCosts(): Promise<{ places: Costs[]; city: CityCosts }> {
  const w = windows();
  const permits = async (from: string, to: string) => (await fetchSODA<CountRow>('uhjb-xac9', {
    $select: 'neighborhood, count(distinct permitnum) as n',
    $where: `permittypemapped = 'Building' AND applieddate >= '${from}T00:00:00' AND applieddate < '${to}T00:00:00'`,
    $group: 'neighborhood',
    $limit: 500,
  })).data;
  const [recent, before, approved] = await Promise.all([
    permits(w.permitsFrom, w.permitsTo),
    permits(w.permitsBefore, w.permitsFrom),
    fetchSODA<BreakRow>('tkp7-yf64', { $select: 'ccd_neigh, city_approval_date, date_added', $limit: 50_000 }).then((r) => r.data),
  ]);
  // Approvals newer than the newest application are a few stragglers, so counting them would favor the places they are in.
  const newest = approved.reduce((day, r) => (r.date_added && r.date_added > day ? r.date_added : day), '');
  const breaks: CountRow[] = approved
    .filter(({ city_approval_date: day = '' }) => day >= compact(w.since) && day <= newest)
    .map((r) => ({ ccd_neigh: r.ccd_neigh, n: '1' }));
  if (!sum(recent) || !sum(before) || !sum(breaks)) throw new Error('One of the City’s files came back empty, so the scores can’t be worked out.');

  const tally = (rows: CountRow[], places: (r: CountRow) => Neighborhood[]) => {
    const m = new Map<string, number>();
    for (const r of rows) for (const nb of places(r)) m.set(nb.key, (m.get(nb.key) ?? 0) + num(r.n));
    return m;
  };
  const now = tally(recent, (r) => neighborhoodsForLabel(r.neighborhood));
  const then = tally(before, (r) => neighborhoodsForLabel(r.neighborhood));
  // "Hyde Park - Oakley" counts for both (a parcel on the community-council boundary).
  const granted = tally(breaks, (r) => neighborhoodsForJointLabel(r.ccd_neigh));

  const base = NEIGHBORHOODS.map((nb) => {
    const c = ACS[nb.key];
    const n = now.get(nb.key) ?? 0, b = then.get(nb.key) ?? 0, a = granted.get(nb.key) ?? 0;
    return {
      nb, rentBurden: c?.rentBurdenRate ?? null, income: c?.medianHouseholdIncome ?? null,
      permits: n, permitsBefore: b, permitChange: permitChange(n, b),
      abatements: a, abatementRate: nb.population2020 > 0 ? (a / nb.population2020) * 1000 : null,
    };
  });

  /** Percentiles of one measure, over the neighborhoods that have it. */
  const ranks = (value: (b: (typeof base)[number]) => number | null) =>
    percentileRanks(new Map(base.flatMap((b) => { const v = value(b); return v === null ? [] : [[b.nb.key, v] as const]; })));
  const keys = NEIGHBORHOODS.map((n) => n.key);
  // Stretched: only where census-tract figures describe the neighborhood itself.
  const fits = (nb: Neighborhood) => tractFiguresFit(nb, '2020');
  const stretched = axisScores([
    ranks((b) => (fits(b.nb) ? b.rentBurden : null)),
    ranks((b) => (fits(b.nb) && b.income !== null ? -b.income : null)),
  ], keys, 2);
  const money = axisScores([ranks((b) => b.permitChange), ranks((b) => b.abatementRate)], keys, 1);

  const people = NEIGHBORHOODS.reduce((s, n) => s + n.population2020, 0);
  return {
    places: base.map((b) => {
      const s = stretched.get(b.nb.key) ?? null, m = money.get(b.nb.key) ?? null;
      return { ...b, stretched: s, money: m, group: groupOf(s, m) };
    }),
    city: { permitChange: permitChange(sum(recent), sum(before)), abatementRate: (sum(breaks) / people) * 1000, permitsTo: w.permitsTo, breaksFrom: w.since, breaksTo: dashed(newest) },
  };
}

// ── Records shown for one neighborhood, not scored ───────────────────────────

export interface RemovalRow { address?: string; units_removed?: string; permit_description?: string; issued_date?: string }
interface DemolitionRow { number_key?: string; full_address?: string; latitude?: string; longitude?: string; data_status_display?: string; entered_date?: string }

/** Statuses of City demolition cases that have not yet ended (cncm-znd6). */
const OPEN_DEMOLITIONS = ['INHAZARD', 'NUISANCE', 'CONTINUD', 'ADMNSTAY', 'OUTTOBID', 'CONTRACT'];

export async function loadBuildings(nb: Neighborhood) {
  const [removed, demolitions] = await Promise.all([
    // Issued dates are stored as text, YYYYMMDDhhmmss.
    fetchSODA<RemovalRow>('xedz-tk7q', {
      $select: 'address, units_removed, permit_description, issued_date',
      $where: `units_removed IS NOT NULL AND units_removed != '0' AND issued_date >= '${compact(windows().since)}' AND ${soqlIn('neighborhood', nb)}`,
      $order: 'issued_date DESC',
      $limit: 500,
    }),
    fetchSODA<DemolitionRow>('cncm-znd6', {
      $select: 'number_key, full_address, latitude, longitude, data_status_display, entered_date',
      $where: `comp_type_desc = 'Code Enforcement - Demolitions' AND data_status IN (${OPEN_DEMOLITIONS.map((s) => `'${s}'`).join(',')}) AND ${soqlIn('neighborhood', nb)}`,
      $order: 'entered_date DESC',
      $limit: 200,
    }),
  ]);
  // The City's code enforcement file repeats some cases word for word, and cuts some house numbers short.
  const cases = uniqueBy(demolitions.data, (d) => d.number_key);
  const numbers = await houseNumbers(cases);
  return { removed: removed.data, demolitions: cases.map((d) => ({ ...d, ...numbers.get(d)! })) };
}
