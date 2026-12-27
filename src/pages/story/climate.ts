/**
 * The figures in the story at #story/climate-haven and on the two pages at
 * #climate, worked out from five saved files:
 *   climate.json             scripts/build_climate.py, every month
 *   neighborhood_heat.json   scripts/build_heat.py, by hand: one day in 2020, and the trees that year
 *   home_cooling.json        scripts/build_cooling.py, by hand: how homes are cooled, from a survey of the metro area
 *   heat_calls.json          scripts/build_heat_calls.py, every month: ambulance calls for heat illness
 *   sewer_backups.json       scripts/build_backups.py, by hand: two storms, and calls by year
 *
 * Easy to get wrong here:
 * - FEMA's total includes earthquakes. Ours leaves them out, because this is
 *   about weather, so it won't match the total on FEMA's site.
 * - FEMA's own ratings go by total dollars, so any large county looks bad on
 *   them. We compare dollars for each resident, among large counties only.
 * - Hamilton County hasn't had many tornadoes. FEMA expects them to cost a lot
 *   anyway, because it also counts the ones that hit nearby, and past ones in
 *   this area did more harm each. Say both.
 * - Tornadoes have shifted toward the Midwest and South. Don't say that they
 *   have increased here: near Cincinnati they haven't clearly changed (NEARBY).
 * - The heat map was modeled partly from trees. When you say that trees and
 *   heat go together, say so, or use the thermometers' own readings (DRIVEN).
 * - Every neighborhood gets the same warming from the forecasts, because they cover the whole
 *   county. Never say that one is warming faster than another.
 * - The survey of how homes are cooled covers the metro area. It can't say anything about a neighborhood.
 * - An ambulance call for heat is placed where someone got sick, not where they live. It can't say
 *   whose home is too hot, and downtown's crowds have many. Don't compare two neighborhoods on it.
 * - Income goes with having central air. It doesn't go with a cooler home once a home has central air.
 * - The two storms rained hardest on different parts of the city. Which
 *   neighborhoods had more backups says as much about the rain as the pipes.
 * - Never say that climate change caused a storm.
 */

import acs from '../../../public/data/neighborhood_acs.json';
import backups from '../../../public/data/sewer_backups.json';
import climate from '../../../public/data/climate.json';
import cooling from '../../../public/data/home_cooling.json';
import heatCalls from '../../../public/data/heat_calls.json';
import heat from '../../../public/data/neighborhood_heat.json';
import proximity from '../../../public/data/neighborhood_proximity.json';
import { NEIGHBORHOODS, tractFiguresFit } from '../../data/neighborhoods';

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const mean = (list: number[]) => sum(list) / list.length;

// ── What weather costs, by county ──

/** `weather` is every disaster FEMA counts except earthquakes, volcanoes and tsunamis. */
export type Hazard = 'weather' | 'tornado' | 'heat' | 'flood' | 'wildfire' | 'hurricane';
export interface County { name: string; state: string; here: boolean; /** On the map in data/usMap.json. */ x: number; y: number; cost: Record<Hazard, number> }

const { counties, fields, least, tornadoes, version } = climate.risk;
export const RISK = { least, tornadoes, version };
export const COUNTIES: County[] = (counties as Array<Array<string | number>>).map((row) => ({
  name: String(row[0]), state: String(row[1]), here: row[0] === 'Hamilton County' && row[1] === 'OH', x: Number(row[2]), y: Number(row[3]),
  cost: Object.fromEntries(fields.slice(4).map((f, i) => [f, Number(row[i + 4])])) as Record<Hazard, number>,
}));
export const HERE = COUNTIES.find((c) => c.here)!;
/** How many of these counties can expect a higher cost for each resident. */
export const worse = (hazard: Hazard) => COUNTIES.filter((c) => c.cost[hazard] > HERE.cost[hazard]).length;
/** The two dangers that stay away from here, whichever costs a county more. */
export const farOff = (c: County) => Math.max(c.cost.hurricane, c.cost.wildfire);
/** A circle's size on the map of the country, in its units, for dollars a person a year. */
export const circle = (dollars: number) => 1.6 * Math.sqrt(dollars);

/**
 * Tornadoes above the weakest rating that came within 50 miles, in each stretch
 * of 35 years. Counted from the Storm Prediction Center's record by
 * scripts/count_tornadoes.py. The years are fixed, so these don't go out of date.
 */
export const NEARBY = { miles: 50, before: { from: 1951, to: 1985 }, since: { from: 1986, to: 2020 }, cincinnati: [92, 82], louisville: [76, 145] };

// ── Warmer and wetter ──

export const YEARS = climate.years;
export const FIRST_YEAR = YEARS[0].year, LAST_YEAR = YEARS[YEARS.length - 1].year;
/** The thirty years we compare with, and the last nine. */
export const THEN = { from: 1971, to: 2000 }, LATELY = { from: LAST_YEAR - 8, to: LAST_YEAR };
export const over = (what: 'temp' | 'rain', { from, to }: { from: number; to: number }) =>
  mean(YEARS.filter((y) => y.year >= from && y.year <= to).map((y) => y[what]));
export const WARMEST = YEARS.reduce((a, b) => (b.temp > a.temp ? b : a));
/** How far each year was from the 1971 to 2000 average, in °F and in inches. */
export const APART = YEARS.map((y) => ({ year: y.year, temp: y.temp - over('temp', THEN), rain: y.rain - over('rain', THEN) }));
/** Every year from this one on has been warmer than that average. */
export const ABOVE_SINCE = [...APART].reverse().find((y) => y.temp <= 0)!.year + 1;
export const SUMMER = climate.summer;
export const AHEAD = climate.ahead;
export const ahead = (place: string) => AHEAD.find((c) => c.place === place)!.days95;
/**
 * Days at 95°F or hotter, at each city's airport and at Lunken. The 14 more to come haven't started:
 * the last nine years had fewer than usual. Don't say that hot days have increased.
 */
export const HOT = climate.hot;
/** A summer to come: the days that are that hot now, and then the ones to add, each on a date that has often been that hot. */
export const summerOf = (place: 'Cincinnati' | 'Buffalo') => {
  const now = Math.round(HOT[place].usual), more = Math.round(ahead(place));
  return { now, more, days: new Map(HOT[place].dates.slice(0, now + more).map((day, i) => [day, i])) };
};

// ── Heat and trees ──

export type Time = 'dawn' | 'afternoon' | 'evening';
export const TIMES: Array<{ id: Time; name: string; says: string }> = [
  { id: 'dawn', name: '6 AM', says: 'at 6 in the morning' },
  { id: 'afternoon', name: '3 PM', says: 'at 3 in the afternoon' },
  { id: 'evening', name: '7 PM', says: 'at 7 in the evening' },
];
interface Place {
  dawn: number; afternoon: number; evening: number; trees: number; trees2011: number;
  /** The Park Board counts these two neighborhoods' trees together. */
  treesWith: string | null;
  driven: Partial<Record<Time, number[]>>;
}
export const HEAT = heat.neighborhoods as unknown as Record<string, Place>;
export const HEAT_CITY = heat.city;
export const READINGS = heat.readings;
const placed = NEIGHBORHOODS.map(({ key, name }) => ({ key, name, ...HEAT[key] }));
const by = (what: Time | 'trees') => [...placed].sort((a, b) => b[what] - a[what]);
/** Hottest first, or the most trees first. */
export const inOrder = by;
export const gap = (time: Time) => by(time)[0][time] - by(time)[placed.length - 1][time];

/** Steps of one degree above the coolest neighborhood at that hour, by the figures as we write them: 0 to 3. */
export const HOTTER = ['less than 1°F', '1° to 2°F', '2° to 3°F', '3°F or more'];
export function hotStep(key: string, time: Time): number {
  const above = Math.round((HEAT[key][time] - by(time)[placed.length - 1][time]) * 10) / 10;
  return Math.max(0, Math.min(3, Math.floor(above)));
}

export const BARE = 20, LEAFY = 50;
/** Neighborhoods with few trees against those with many: on the map, and by the thermometers alone. */
export function treesAgainst(time: Time) {
  const few = placed.filter((p) => p.trees < BARE), many = placed.filter((p) => p.trees >= LEAFY);
  const driven = (list: typeof placed) => list.flatMap((p) => p.driven[time]?.[0] ?? []);
  return {
    few: few.length, many: many.length,
    map: mean(few.map((p) => p[time])) - mean(many.map((p) => p[time])),
    driven: mean(driven(few)) - mean(driven(many)), drivenIn: [driven(few).length, driven(many).length],
  };
}

/** Two neighborhoods beside downtown, and two farther out with the same tree cover. The first two stay hot overnight anyway. */
export const BESIDE = ['mtauburn', 'cuf'], ALIKE = ['pleasantridge', 'westpricehill'];
export const besideAgainst = (time: Time) => {
  const of = (keys: string[]) => mean(keys.map((k) => HEAT[k][time])), driven = (keys: string[]) => mean(keys.map((k) => HEAT[k].driven[time]![0]));
  return { map: of(BESIDE) - of(ALIKE), driven: driven(BESIDE) - driven(ALIKE) };
};

/**
 * How much hotter it was at 6 AM in the third of neighborhoods with the most
 * of something (renters, or income) than in the third with the least. Leaves
 * out neighborhoods whose census figures mostly describe other people.
 */
export function thirds(of: 'renterShare' | 'medianHouseholdIncome'): number {
  const survey = acs.neighborhoods as unknown as Record<string, Record<string, number | null> | undefined>;
  const known = placed.filter((p) => tractFiguresFit(NEIGHBORHOODS.find((n) => n.key === p.key)!, '2020') && survey[p.key]?.[of] != null)
    .sort((a, b) => survey[a.key]![of]! - survey[b.key]![of]!);
  const n = Math.floor(known.length / 3), dawn = (list: typeof placed) => mean(list.map((p) => p.dawn));
  return dawn(known.slice(-n)) - dawn(known.slice(0, n));
}

/** °F that climate models add to an average summer low once the world is 3.6°F warmer than in the late 1800s, from 1991 to 2020. */
export const WARMER = AHEAD.find((c) => c.place === 'Cincinnati')!.summerLow;
const tenth = (v: number) => Math.round(v * 10) / 10;
const HOTTEST = by('dawn')[0], COOLEST = by('dawn')[placed.length - 1];
/** With that added to one morning: who is as hot as the hottest was, and which neighborhood was already as hot as the coolest would be. */
export const LATER = {
  low: COOLEST, high: HOTTEST,
  asHot: placed.filter((p) => tenth(p.dawn + WARMER) >= HOTTEST.dawn).length,
  like: by('dawn').filter((p) => tenth(p.dawn) >= tenth(COOLEST.dawn + WARMER)).pop()!,
};
/** Steps of one degree above the coolest neighborhood that morning, with some added: 0 to 6. */
export const stepAbove = (key: string, added: number) => Math.max(0, Math.min(6, Math.floor(tenth(HEAT[key].dawn + added - COOLEST.dawn))));

const survey = acs.neighborhoods as unknown as Record<string, { medianHouseholdIncome: number; renterShare: number; povertyRate: number; range90: { medianHouseholdIncome: [number, number] } }>;
export const povertyIn = (key: string) => survey[key].povertyRate;
/** The hottest neighborhoods at 6 AM, which are also the ones with the fewest trees, by what the household in the middle makes. */
export const HOT_INCOMES = placed.filter((p) => p.trees < BARE)
  .map((p) => ({ key: p.key, name: p.name, dawn: p.dawn, income: survey[p.key].medianHouseholdIncome, range: survey[p.key].range90.medianHouseholdIncome, renters: survey[p.key].renterShare }))
  .sort((a, b) => b.income - a.income);
export const CITY_INCOME = acs.city.medianHouseholdIncome;

/** How homes in the metro area are cooled, and how many got too hot inside. */
export const COOLING = cooling;

/** Ambulance calls for heat illness. A neighborhood with one to four has null. */
export const CALLED = heatCalls as unknown as { from: number; through: number; hot: number; total: number; neighborhoods: Record<string, number | null> };
/** The hottest neighborhoods apart from downtown: their share of the city's residents, and at least this share of its heat calls. */
export const HOT_CALLS = (() => {
  const keys = HOT_INCOMES.map((p) => p.key).filter((k) => k !== 'downtown'), there = NEIGHBORHOODS.filter((n) => keys.includes(n.key));
  return {
    places: keys.length, calls: (sum(keys.map((k) => CALLED.neighborhoods[k] ?? 0)) / CALLED.total) * 100,
    residents: (sum(there.map((n) => n.population2020)) / sum(NEIGHBORHOODS.map((n) => n.population2020))) * 100,
  };
})();

// ── Sewers that backed up ──

export interface Storm { year: number; from: string; to: string; county: number; unplaced: number; city: number; inFloodZone: number; at: Record<string, number> }
export const STORMS: Storm[] = backups.storms.map(({ neighborhoods, ...s }) => ({ ...s, at: neighborhoods as unknown as Record<string, number> }));
export const [STORM_2016, STORM_2026] = STORMS;
export const BOTH = backups.both;
/** Different addresses, so one hit in both storms counts once. */
export const HIT = sum(STORMS.map((s) => s.city)) - BOTH;
export const IN_ZONE = sum(STORMS.map((s) => s.inFloodZone));
/** How many of the city's residents live in one of FEMA's flood zones, in percent. */
export const IN_FLOOD_ZONES = (sum(Object.values(proximity.neighborhoods).map((n) => n.residentsInFloodplain)) / sum(NEIGHBORHOODS.map((n) => n.population2020))) * 100;
export const backupsIn = (key: string) => STORMS.map((s) => s.at[key] ?? 0);
export const CALLS = backups.years, CALLS_THROUGH = backups.yearsThrough;
export const protectedIn = (year: number) => CALLS.find((y) => y.year === year)!.protected!;

// ── Who has moved ──

const people = climate.people;
export const MOVED = {
  from: people[0].year - 1, to: people[people.length - 1].year,
  elsewhere: sum(people.map((y) => y.elsewhere)), abroad: sum(people.map((y) => y.abroad)), births: sum(people.map((y) => y.births)),
  yearly: people,
};
