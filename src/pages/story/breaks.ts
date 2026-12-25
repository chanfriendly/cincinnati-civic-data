/**
 * The figures behind the tax break story. scripts/build_tax_breaks.py counts
 * them from the City's files, and says how. The story's sentences are worked
 * out from these, so they can't drift apart.
 */

import file from '../../../public/data/tax_breaks.json';
import { BREAK_DASHBOARD } from '../../data/taxBreakDashboard';
import { MEASURE_BY_ID } from '../../facts/measures';

/** The City's names for its three groups of neighborhoods. A break lasts longest in Lift. */
export type Tier = 'Lift' | 'Expand' | 'Sustain';

interface Place {
  name: string; tier: string; homes: number; breaks: number; buildings: number; value: number;
  newHouses: number; remodeled: number; remodeledWithBreak: number; built: number;
}

export const PLACES = file.neighborhoods as Record<string, Place>;
export const CITY = file.city;
export const TERMS = file.terms as Record<Tier, { fixedUp: number; newHouse: number }>;
export const tierOf = (key: string) => PLACES[key].tier as Tier;

const KEYS = Object.keys(PLACES);
const shareOf = ([part, all]: number[]) => (part / all) * 100;
const sum = (keys: string[], field: Exclude<keyof Place, 'name' | 'tier'>) => keys.reduce((n, k) => n + PLACES[k][field], 0);

/** Several neighborhoods taken together: their share of the city's homes and of the untaxed value, and so on. */
function together(keys: string[]) {
  return {
    keys,
    homes: (sum(keys, 'homes') / CITY.homes) * 100,
    value: (sum(keys, 'value') / CITY.value) * 100,
    /** Remodeled buildings for every 100 homes. */
    remodeled: (sum(keys, 'remodeled') / sum(keys, 'homes')) * 100,
    /** How many of every 100 remodeled buildings got the break. */
    helped: (sum(keys, 'remodeledWithBreak') / sum(keys, 'remodeled')) * 100,
  };
}

const { east, biggest, rest } = file.groups;
/** Four neighborhoods side by side on the east side, and the four with the most homes of the rest. */
export const EAST = { ...together(east.keys), names: ['Hyde Park, Oakley, Mt. Lookout', 'and Columbia-Tusculum'] };
export const BIGGEST = { ...together(biggest.keys), names: ['Westwood, College Hill', 'and both Price Hills'] };
/** Everywhere else. Those two are compared with it, because next to each other alone they mislead. */
export const REST = { ...together(rest.keys), names: [`The other ${rest.keys.length}`, 'neighborhoods'] };
/** Three where about half of remodeled buildings got the break. */
export const HALF = together(['walnuthills', 'madisonville', 'evanston']);
export const inTier = (tier: Tier) => together(KEYS.filter((k) => tierOf(k) === tier));

/** How many of every 100 larger jobs, $25,000 or more, got the break. */
const helpedOf = ([jobs, helped]: number[]) => shareOf([helped, jobs]);
export const LARGE_JOBS = { biggest: helpedOf(biggest.largeJobs), rest: helpedOf(rest.largeJobs) };
/** New houses, as a share of the untaxed value in the first four. */
export const NEW_HOUSES = shareOf([east.newHousesValue, sum(east.keys, 'value')]);
/** How many of every 100 new houses had a green building certificate that raised the limit on a break. */
export const GREEN = {
  east: shareOf([east.greenNewHouses, sum(east.keys, 'newHouses')]),
  elsewhere: shareOf([CITY.greenNewHouses - east.greenNewHouses, CITY.newHouses - sum(east.keys, 'newHouses')]),
};
/** Breaks with no value on file, and what the first four's share would be if those had typical ones. */
export const NO_VALUE = shareOf([CITY.noValue, CITY.breaks]);
export const EAST_FILLED_IN = shareOf([east.filledIn, CITY.filledIn]);

/** What a typical break left untaxed, in dollars. The work can have added more, because a break stops at the City's limit. */
export const TYPICAL = { east: east.typical, elsewhere: file.typical.elsewhere };

const rates = MEASURE_BY_ID.get('breaks')!;
export const CITY_RATE = rates.city as number;
/** Breaks for every 100 homes; null where there are too few homes for a rate to mean much. */
export const rateOf = (key: string): number | null => (rates.notRanked!(key) ? null : (rates.values[key] as number));
export const FEW = KEYS.filter((k) => { const r = rateOf(k); return r !== null && r < 2; }).length;
/** Neighborhoods with no breaks, of those with enough homes to expect some. */
export const NONE = KEYS.filter((k) => rateOf(k) === 0).map((k) => PLACES[k].name);

/** Each year's share of the untaxed value, as a percentage. */
export const YEARS = file.years.map((y) => ({ year: y.year, east: (y.east / y.value) * 100, biggest: (y.biggest / y.value) * 100 }));
export const EAST_LOW = Math.min(...YEARS.map((y) => y.east));
export const EAST_HIGH = Math.max(...YEARS.map((y) => y.east));
export const BIGGEST_HIGH = Math.max(...YEARS.map((y) => y.biggest));

const liftOf = (tiers: Record<Tier, number>) => shareOf([tiers.Lift, tiers.Lift + tiers.Expand + tiers.Sustain]);
type Kind = 'fixedUp' | 'newHouse';

/** The share of breaks that went to the Lift neighborhoods in some years. */
export function liftShare(kind: Kind, from: number, through: number): number {
  const years = file.lift.filter((y) => y.year >= from && y.year <= through);
  return shareOf([0, 1].map((i) => years.reduce((n, y) => n + y[kind][i], 0)));
}

/** The same share before the rules changed, and since then under each set of rules. */
export const LIFT = Object.fromEntries((['fixedUp', 'newHouse'] as Kind[]).map((kind) => [kind, {
  before: liftShare(kind, 2012, 2023),
  olderRules: liftOf(file.recent.olderRules[kind]),
  newRules: liftOf(BREAK_DASHBOARD[kind]),
}])) as Record<Kind, { before: number; olderRules: number; newRules: number }>;
