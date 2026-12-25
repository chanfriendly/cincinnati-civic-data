/**
 * The figures behind the story of where eviction cases come from. Rates are the
 * site's own, averaged over three years. The rest is one year, counted from the
 * Eviction Lab's list by scripts/build_eviction_addresses.py. What is typed here
 * by hand says so: re-read it whenever that script is run.
 */

import file from '../../../public/data/eviction_addresses.json';
import acs from '../../../public/data/neighborhood_acs.json';
import evictions from '../../../public/data/neighborhood_evictions.json';
import { NEIGHBORHOODS } from '../../data/neighborhoods';
import { isRanked } from '../../facts/facts';
import { MEASURE_BY_ID } from '../../facts/measures';
import { monthOf, partOfMonth } from '../../utils/soql';

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** The year the list covers. */
export const PERIOD = { from: monthOf(file.meta.from), to: monthOf(file.meta.through) };
export const CITY_CASES = file.cityCases;
const BY_PLACE = file.neighborhoods as Record<string, { cases: number; listed: number[] }>;

/** Every listed address in the city: its neighborhood and its cases, most first. */
export const ADDRESSES = Object.entries(BY_PLACE).flatMap(([key, p]) => p.listed.map((cases) => ({ key, cases }))).sort((a, b) => b.cases - a.cases);
export const LISTED_CASES = sum(ADDRESSES.map((a) => a.cases));
export const OTHER_CASES = CITY_CASES - LISTED_CASES;
export const LISTED_SHARE = (LISTED_CASES / CITY_CASES) * 100;

export interface Place { key: string; name: string; cases: number; addresses: number; listed: number; share: number }
/** Neighborhoods by the number of cases in the year, most first. */
export const PLACES: Place[] = NEIGHBORHOODS.map(({ key, name }) => {
  const { cases, listed: list } = BY_PLACE[key], listed = sum(list);
  return { key, name, cases, addresses: list.length, listed, share: cases ? (listed / cases) * 100 : 0 };
}).sort((a, b) => b.cases - a.cases);
export const placeOf = (key: string) => PLACES.find((p) => p.key === key)!;

/** Cases for every 100 renter households in an average year. No figure where the census areas don't fit, or where few people rent. */
const measure = MEASURE_BY_ID.get('evictions')!;
export const CITY_RATE = evictions.city.ratePer100Renters;
export const CITY_YEARLY = evictions.city.filingsPerYear;
export const RATE_YEARS = evictions.meta.rateYears;
const poverty = acs.neighborhoods as Record<string, { povertyRate: number | null }>;

export interface Rate { key: string; name: string; rate: number; poverty: number }
export const RATES: Rate[] = NEIGHBORHOODS.filter((n) => isRanked(measure, n) && poverty[n.key].povertyRate !== null)
  .map((n) => ({ key: n.key, name: n.name, rate: measure.values[n.key] as number, poverty: poverty[n.key].povertyRate! }))
  .sort((a, b) => b.rate - a.rate);
export const rateOf = (key: string) => RATES.find((r) => r.key === key) ?? null;

/** The two by the university, where many of the people counted as poor are students. */
const CAMPUS = ['corryville', 'cuf'];
const filed = evictions.neighborhoods as Record<string, { filingsPerYear: number; renterHouseholds: number }>;
/** The rate for every neighborhood in a range of poverty, taken together: all their cases over all their renter households. */
const together = (from: number, to: number, without: string[] = []) => {
  const group = RATES.filter((r) => r.poverty >= from && r.poverty < to && !without.includes(r.key)).map((r) => filed[r.key]);
  return { from, to, rate: (sum(group.map((f) => f.filingsPerYear)) / sum(group.map((f) => f.renterHouseholds))) * 100 };
};
export const BY_POVERTY = [together(0, 10), together(10, 20), together(20, 40), together(40, 90)];
export const POOREST_WITHOUT_CAMPUS = together(40, 90, CAMPUS).rate;

/**
 * Winton Hills, where the housing authority is the largest landlord. "usual" is
 * the yearly average from 2012 to 2016. "homes" is how many of its apartments
 * there were rented in October 2026, from HUD, typed by hand. "renterHouseholds"
 * is every renter household in the neighborhood.
 */
export const WINTON_HILLS = {
  usual: { from: 2012, to: 2016, cases: file.wintonHills.usual },
  years: file.wintonHills.years,
  /** Its last year stops here: "mid-December". */
  through: partOfMonth(file.meta.monthlyUpdated).replace(/ \d{4}$/, ''),
  homes: 1105,
  renterHouseholds: filed.wintonhills.renterHouseholds,
  authority: file.housingAuthority.wintonhills,
};

/**
 * Mt. Airy in two years: every case, and those at the complex with the most.
 * Typed by hand. The first year is from the list WCPO published in July 2024,
 * and "one" in the second is that same complex on the list in use now.
 */
export const MT_AIRY = [
  { from: 'March 2023', to: 'February 2024', all: 629, one: 285 },
  { ...PERIOD, all: BY_PLACE.mtairy.cases, one: 84 },
];
/** Apartments in that complex, from Yardi Matrix. Typed by hand. */
export const MT_AIRY_HOMES = 283;

/** From Stout's evaluation of the City's eviction help, as WVXU reported it in November 2025. Copied by hand. */
export const COURT = { landlordsWithLawyer: 90, tenantsWithLawyer: 10, avoided: 92 };
/** The Eviction Lab's estimate for Hamilton County, December 2025 through November 2026. Copied by hand. */
export const BLACK = { ofFiledAgainst: 59, ofRenters: 42 };
