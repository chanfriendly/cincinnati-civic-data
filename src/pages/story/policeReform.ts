/**
 * The figures behind the story of Cincinnati's police reform. Nobody publishes
 * them as one series, so everything here is typed from the documents named
 * beside it. The years since 2020 come from data/forceDashboard.ts, and those
 * and STOPS are the only ones to update each January (YEARLY_UPDATES.md).
 *
 * A "time police used force" is one report. The counts below all include people
 * hurt in an arrest, because the City's do. That rules out the court monitor's
 * tables for 2003 (866) and 2006 (about 780), which leave them out, so those two
 * years are blank. 2018 is blank because we found only an average.
 */

import { FORCE_DASHBOARD, FORCE_DASHBOARD_COPIED } from '../../data/forceDashboard';

/**
 * People arrested, from CPD, Arrest Statistics 2000-2016 (June 2017), appendix C of
 * the City's review. 2019 is from the City Manager's summary. Keep all three years:
 * force per arrest barely moved until 2016, so 2000 against 2019 alone would hide
 * that most of the drop was fewer arrests. RAND said the same in 2009.
 */
const ARRESTED: Record<number, number> = { 2000: 47_188, 2016: 18_695, 2019: 21_487 };
/** The same appendix, felonies and misdemeanors together. */
export const CHILDREN_ARRESTED = { then: { year: 2000, people: 12_349 + 1_003 }, now: { year: 2016, people: 1_446 + 276 } };

const COUNTED: Record<number, number> = {
  2000: 1_266, // WVXU, April 2021, from police records
  2001: 1_115, 2002: 811, // the monitor's first report (April 2003), appendix 4
  2004: 1_067, 2005: 926, // RAND's first and second yearly reports
  2007: 734, 2008: 655, 2009: 623, 2010: 540, 2011: 549, 2012: 446, 2013: 418, 2014: 397, 2015: 438, 2016: 413, // the City's review, table 3
  2017: 413, 2019: 320, // WVXU, July 2021, from police records
  ...Object.fromEntries(FORCE_DASHBOARD.map((y) => [y.year, y.incidents])),
};
/**
 * The share of it that was on Black people, leaving out reports with no race.
 * For 2000 those can't be left out, so 68% is the least it could be. Through 2019
 * these are shares of reports, and after that of people.
 */
const SHARES: Record<number, number> = {
  2000: (100 * 857) / 1_266,
  2017: 73, 2018: 74, 2019: 73, // WVXU, July 2021
  ...Object.fromEntries(FORCE_DASHBOARD.map((y) => [y.year, (100 * y.black) / (y.people - y.other)])),
};

export const FIRST = 2000;
export const NOW = FORCE_DASHBOARD[FORCE_DASHBOARD.length - 1].year;
/** The day the count for the newest year was copied, or null once that year is whole. */
export const SO_FAR = FORCE_DASHBOARD_COPIED < `${NOW}-12-31` ? FORCE_DASHBOARD_COPIED : null;

export interface ForceInYear { year: number; /** Null when there is no count made the same way. */ times: number | null; share: number | null }
export const FORCE: ForceInYear[] = Array.from({ length: NOW - FIRST + 1 }, (_, i) => FIRST + i)
  .map((year) => ({ year, times: COUNTED[year] ?? null, share: SHARES[year] ?? null }));
export const timesIn = (year: number) => COUNTED[year];
export const shareIn = (year: number) => SHARES[year];
/** Years after the reform with a whole count. The year in progress can't be the lowest. */
export const LOWEST = FORCE.filter((y) => y.times !== null && y.year !== NOW).reduce((a, b) => (b.times! <= a.times! ? b : a));

/** `rate` is how many times police used force for every 1,000 arrests. */
export const ARRESTS = Object.entries(ARRESTED).map(([y, people]) => ({ year: Number(y), people, rate: (1000 * COUNTED[Number(y)]) / people }));
export const arrestsIn = (year: number) => ARRESTS.find((a) => a.year === year)!;

/** Police stops, from the City's contact cards, counted the way tabs/PoliceAccountability/stops.ts does. Older years were recorded differently. */
export const STOPS: Array<{ year: number; stops: number }> = [
  { year: 2021, stops: 10_956 }, { year: 2022, stops: 14_392 }, { year: 2023, stops: 18_599 },
  { year: 2024, stops: 15_190 }, { year: 2025, stops: 16_535 }, { year: 2026, stops: 18_788 },
];
/** The last day in that count. */
export const STOPS_THROUGH = '2026-12-08';
export const stopsIn = (year: number) => STOPS.find((y) => y.year === year)!.stops;

/**
 * People Cincinnati police killed, by year: shot, or dead after a Taser or a
 * struggle. Through April 7, 2001 it is the Associated Press's list, which has
 * only Black men and boys. From then through 2012 it is Fatal Encounters, and
 * after that Mapping Police Violence, plus one person in May 2016 that only the
 * first of those two lists, and one in September 2026 from news reports, which
 * don't give a race. Left out: suicides, overdoses, crashes in police chases, and
 * deaths caused by other police forces. Cross-checked against the Enquirer's
 * counts (5 in 2001, 18 from 2010 to January 2017, 6 in the five years to
 * September 2026).
 *
 * Never add a name, a date or an address here. The only person the story names
 * is Timothy Thomas.
 */
export const KILLED: Array<{ year: number; black: number; /** White, Hispanic, or not reported. */ others: number }> = [
  { year: 1995, black: 1, others: 0 }, { year: 1996, black: 1, others: 0 }, { year: 1997, black: 1, others: 0 }, { year: 1998, black: 3, others: 0 },
  { year: 1999, black: 3, others: 0 }, { year: 2000, black: 4, others: 0 }, { year: 2001, black: 4, others: 1 },
  { year: 2002, black: 1, others: 0 }, { year: 2003, black: 2, others: 0 }, { year: 2004, black: 1, others: 0 }, { year: 2005, black: 2, others: 0 },
  { year: 2006, black: 0, others: 1 }, { year: 2007, black: 1, others: 0 }, { year: 2009, black: 1, others: 0 },
  { year: 2010, black: 0, others: 1 }, { year: 2011, black: 2, others: 1 }, { year: 2012, black: 3, others: 0 }, { year: 2013, black: 0, others: 1 },
  { year: 2014, black: 2, others: 1 }, { year: 2015, black: 3, others: 0 }, { year: 2016, black: 3, others: 1 },
  { year: 2018, black: 1, others: 1 }, { year: 2022, black: 1, others: 1 }, { year: 2024, black: 1, others: 0 }, { year: 2025, black: 1, others: 0 }, { year: 2026, black: 1, others: 1 },
];
/** The list runs through this month. */
export const KILLED_THROUGH = 'September 2026';
/** Deaths up to and including Timothy Thomas's. The other three in 2001 came later that year. */
export const BEFORE = 15;

export interface Stretch { from: number; to: number; people: number; black: number }
const stretch = (from: number, to: number): Stretch => {
  const years = KILLED.filter((y) => y.year >= from && y.year <= to);
  return { from, to, black: years.reduce((n, y) => n + y.black, 0), people: years.reduce((n, y) => n + y.black + y.others, 0) };
};
export const STRETCHES = [stretch(1995, 2001), stretch(2002, 2009), stretch(2010, 2016), stretch(2017, 2026)];

/** What the 2018 review left the City to do, and how much of it the City said in July 2026 was done or under way (WVXU). */
export const TO_DO = { all: 52, underWay: 35 };
