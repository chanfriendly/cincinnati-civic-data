/**
 * Everything the 2.0 pages say about a neighborhood that comes from the files
 * in public/data. (Figures read live from the City are in live.ts.)
 *
 * To add a measure: write it here, give it a source (sources.ts), a method,
 * limits and deciders. Then read what it says about all 50 neighborhoods:
 * node scripts/check_facts.mjs --print
 *
 * Wording rules, from CLAUDE.md and BRAND_BIBLE.md: compare with the city, say
 * what is uncertain next to the number, claim no causes the data can't show,
 * and never call a figure about people good or bad.
 */

import acsFile from '../../public/data/neighborhood_acs.json';
import census from '../../public/data/neighborhood_census2020.json';
import cityHealth from '../../public/data/city_health_outcomes.json';
import demographics from '../../public/data/neighborhood_demographics.json';
import evictionFile from '../../public/data/neighborhood_evictions.json';
import foodFile from '../../public/data/neighborhood_food_access.json';
import healthFile from '../../public/data/neighborhood_health_outcomes.json';
import hudFile from '../../public/data/hud_affordable_housing.json';
import leadFile from '../../public/data/lead_service_lines.json';
import lifeFile from '../../public/data/neighborhood_life_expectancy.json';
import proximityFile from '../../public/data/neighborhood_proximity.json';
import centerFile from '../../public/data/recreation_centers.json';
import breakFile from '../../public/data/tax_breaks.json';
import companyFile from '../../public/data/company_houses.json';
import transitFile from '../../public/data/neighborhood_transit_equity.json';
import { NEIGHBORHOODS, type Neighborhood } from '../data/neighborhoods';
import type { NeighborhoodHUDStats } from '../types';
import { distanceMiles } from '../utils/api';
import { localDay } from '../utils/soql';
import type { Compare, Measure, Part, Range, Tally } from './types';
import { againstCity, count, exactRate, incomeMoney, list, pct, pctFirst, rentMoney, roughly, shareOf, whole } from './words';

/** What a measure needs to put one neighborhood's figure into words. */
export interface Saying {
  nb: Neighborhood;
  v: number;
  compare: Compare;
  /** "here", or "in the census areas around California" when the areas mostly hold other people */
  here: string;
  /** False when the figure's census tracts mostly describe people who live elsewhere. */
  fits: boolean;
}

export interface Said {
  sentence: string;
  detail?: string | null;
  caveat?: string | null;
  parts?: Part[];
  tally?: Tally[];
}

export interface StaticMeasure extends Measure {
  claims: { higher: string; lower: string };
  say: (s: Saying) => Said;
}

// ── The files, as tables by neighborhood ─────────────────────────────────────

type ByKey<T> = Record<string, T | undefined>;

interface Acs {
  medianHouseholdIncome: number | null; medianGrossRent: number | null; rentBurdenRate: number | null;
  severeRentBurdenRate: number | null; range90: Record<string, Range | null | undefined>;
}
interface Demo { nonEnglishHomePct: number | null; noInternetPct: number | null; range90: Record<string, Range | null | undefined> }
interface Health { diabetes: number | null; noHealthInsurance: number | null; range90?: Record<string, Range | null | undefined> }
interface Life { lifeExpectancy: number | null; range90: Range | null; coverage: number; tractCount: number; cityLifeExpectancy: number }
interface Lead { total: number; replaced: number; inProgress: number; leadRemaining: number; notLead: number }
interface Eviction { filingsPerYear: number; renterHouseholds: number; ratePer100Renters: number | null }
type CensusRow = typeof census.city;

const acs = acsFile.neighborhoods as unknown as ByKey<Acs>;
const demo = demographics as unknown as ByKey<Demo>;
const health = healthFile as unknown as ByKey<Health>;
const life = lifeFile as unknown as ByKey<Life>;
const lead = leadFile as unknown as ByKey<Lead>;
const evictions = evictionFile.neighborhoods as unknown as ByKey<Eviction>;
const hud = hudFile as unknown as ByKey<NeighborhoodHUDStats>;
const people = census.neighborhoods as unknown as Record<string, CensusRow>;
const nearby = proximityFile.neighborhoods as ByKey<{ pctNearPark: number; parkAcresNearby: number; pctInFloodplain: number; residentsInFloodplain: number }>;
const food = foodFile.neighborhoods as ByKey<{ pctNearSupermarket: number | null; pctLowVehicleAccess: number | null }>;
const breaks = breakFile.neighborhoods as Record<string, { homes: number; breaks: number; buildings: number; value: number }>;
const owned = companyFile.neighborhoods as Record<string, { houses: number; company: number; livesThere: number; elsewhere: number }>;
const transit: ByKey<(typeof transitFile)[number]> = Object.fromEntries(transitFile.map((t) => [t.key, t]));

const KEYS = NEIGHBORHOODS.map((n) => n.key);
const table = <T,>(get: (key: string) => T): Record<string, T> => Object.fromEntries(KEYS.map((k) => [k, get(k)]));

/** The city's figure for a measure that counts residents: every neighborhood, weighted by its people. */
function residentsAverage(values: Record<string, number | null | undefined>): number {
  let sum = 0, n = 0;
  for (const nb of NEIGHBORHOODS) {
    const v = values[nb.key];
    if (typeof v === 'number') {
      sum += v * nb.population2020;
      n += nb.population2020;
    }
  }
  return sum / n;
}

/** Below this many renter households, a few cases move an eviction rate a lot. */
const MIN_RENTERS = 500;
/** Where this share of residents is 18 to 24, incomes and rent burdens mostly describe students. */
const STUDENT_SHARE = 40;
const isStudentArea = (key: string) => people[key].age18to24Pct >= STUDENT_SHARE;
const studentCaveat = (key: string) =>
  isStudentArea(key)
    ? 'Many residents are students. Their incomes look low on paper even when family helps pay the bills.'
    : null;

const SMALL_NUMBERS = 'In a small neighborhood, a few households can move this figure a lot.';
const SURVEY_LIMIT = 'It comes from a survey, so the true figure is likely somewhere in a range around it.';

// ── Who lives here? ──────────────────────────────────────────────────────────

const CENSUS_METHOD =
  'The 2020 Census counted people block by block. We add up the blocks inside the neighborhood’s borders, so this describes the right people even in the smallest neighborhoods.';
const CENSUS_LIMITS = [
  'It is one day, April 1, 2020, in the first weeks of the pandemic, when many students had gone home. A place that has changed since then will look different now.',
  'The Census Bureau makes small random changes to block counts to protect privacy. Over a whole neighborhood they mostly cancel out.',
];

const populations = table((k) => people[k].population);

const RACES: Array<{ key: keyof CensusRow['race']; label: string }> = [
  { key: 'black', label: 'Black' }, { key: 'white', label: 'White' }, { key: 'hispanic', label: 'Hispanic' },
  { key: 'asian', label: 'Asian' }, { key: 'twoOrMore', label: 'Two or more races' }, { key: 'other', label: 'Another race' },
];
const inSentence: Record<string, string> = { White: 'white' };

const who: StaticMeasure[] = [
  {
    id: 'people', question: 'who', label: 'Residents', source: 'census2020', kind: 'counted',
    values: populations, city: null, format: (v) => `${count(v)} people`, short: count,
    better: null, minGap: 0, canStandOut: false, listed: true,
    method: CENSUS_METHOD, limits: CENSUS_LIMITS, deciders: [],
    claims: { higher: '', lower: '' },
    say: ({ nb, v }) => {
      const group = people[nb.key].groupQuarters;
      return {
        sentence: `${count(v)} people lived here at the 2020 census.`,
        detail: group / v >= 0.08 ? `About ${roughly(group)} of them lived in dorms, nursing homes, shelters or jails.` : null,
      };
    },
  },
  {
    id: 'race', question: 'who', label: 'Race and ethnicity', source: 'census2020', kind: 'counted',
    values: table((k) => Math.max(...RACES.map((r) => people[k].race[r.key]))), city: null,
    format: pct, short: pct, better: null, minGap: 0, canStandOut: false, listed: true,
    method: `${CENSUS_METHOD} People described themselves. Hispanic residents can be of any race and are counted once, as Hispanic.`,
    limits: CENSUS_LIMITS, deciders: [],
    claims: { higher: '', lower: '' },
    say: ({ nb }) => {
      const here = people[nb.key].race;
      const parts = RACES.map((r) => ({ label: r.label, value: here[r.key], city: census.city.race[r.key] }))
        .sort((a, b) => b.value - a.value);
      const main = parts.filter((p) => p.value >= 2.5 && p.label !== 'Two or more races' && p.label !== 'Another race');
      const words = main.map((p, i) =>
        i === 0 ? `${pct(p.value)} of residents are ${inSentence[p.label] ?? p.label}` : `${pct(p.value)} ${inSentence[p.label] ?? p.label}`);
      return {
        sentence: `${list(words)}.`,
        detail: 'As people described themselves. Hispanic residents can be of any race.',
        parts,
      };
    },
  },
  {
    id: 'age', question: 'who', label: 'Age', source: 'census2020', kind: 'counted',
    values: table((k) => people[k].under18Pct), city: census.city.under18Pct,
    format: pct, short: pct, better: null, minGap: 0, canStandOut: false, listed: true,
    method: CENSUS_METHOD, limits: CENSUS_LIMITS, deciders: [],
    claims: { higher: '', lower: '' },
    say: ({ nb }) => {
      const h = people[nb.key], c = census.city;
      const middle = (r: CensusRow) => 100 - r.under18Pct - r.age18to24Pct - r.over65Pct;
      return {
        sentence: `${shareOf(h.under18Pct, 'residents', 'is', 'are')} under 18, and ${pct(h.over65Pct)} are 65 or older.`,
        detail: h.age18to24Pct >= 25 ? `${pct(h.age18to24Pct)} are 18 to 24, against ${pct(c.age18to24Pct)} in the city.` : null,
        parts: [
          { label: 'Under 18', value: h.under18Pct, city: c.under18Pct },
          { label: '18 to 24', value: h.age18to24Pct, city: c.age18to24Pct },
          { label: '25 to 64', value: middle(h), city: middle(c) },
          { label: '65 and older', value: h.over65Pct, city: c.over65Pct },
        ],
      };
    },
  },
  {
    id: 'renters', question: 'who', label: 'Homes that are rented', source: 'census2020', kind: 'counted',
    values: table((k) => people[k].renterShare), city: census.city.renterShare,
    format: (v) => `${pct(v)} of homes`, short: pct, better: null, minGap: 12, canStandOut: true, listed: true,
    method: `${CENSUS_METHOD} This counts occupied homes; empty ones are left out.`,
    limits: CENSUS_LIMITS, deciders: ['councilHousing'],
    claims: { higher: 'More homes are rented.', lower: 'More people own their homes.' },
    say: ({ v, compare }) => ({
      sentence: `${shareOf(v, 'homes here', 'is', 'are')} rented. ${againstCity(compare, pct(census.city.renterShare))}`,
    }),
  },
  {
    id: 'language', question: 'who', label: 'People who speak another language at home', source: 'acs', kind: 'estimated', tracts: '2020',
    values: table((k) => demo[k]?.nonEnglishHomePct), ranges: table((k) => demo[k]?.range90.nonEnglishHomePct),
    city: acsFile.city.nonEnglishHomePct,
    format: (v) => `${pct(v)} of people`, short: pct, better: null, minGap: 5, canStandOut: true, listed: true,
    method: 'From the Census Bureau’s yearly survey, five years combined, for people five and older. Census areas that cross a neighborhood’s border are split by where residents live.',
    limits: [SURVEY_LIMIT, SMALL_NUMBERS, 'Many people who speak another language at home also speak English very well.'], deciders: [],
    claims: { higher: 'More people speak a language other than English at home.', lower: '' },
    say: ({ v, compare, here }) => ({
      sentence: `${shareOf(v, `people ${here}`, 'speaks', 'speak')} a language other than English at home. ${againstCity(compare, pct(acsFile.city.nonEnglishHomePct))}`,
    }),
  },
  {
    id: 'internet', question: 'who', label: 'Homes with no internet', source: 'acs', kind: 'estimated', tracts: '2020',
    values: table((k) => demo[k]?.noInternetPct), ranges: table((k) => demo[k]?.range90.noInternetPct),
    city: acsFile.city.noInternetPct,
    format: (v) => `${pct(v)} of homes`, short: pct, better: 'lower', minGap: 3, canStandOut: true, listed: true,
    method: 'From the Census Bureau’s yearly survey, five years combined. A phone’s data plan counts as internet. Census areas that cross a neighborhood’s border are split by where homes are.',
    limits: [SURVEY_LIMIT, SMALL_NUMBERS], deciders: [],
    claims: { higher: 'More homes have no internet.', lower: 'More homes have internet.' },
    say: ({ v, compare, here }) => ({
      sentence: `${shareOf(v, `homes ${here}`, 'has', 'have')} no internet, not even on a phone. ${againstCity(compare, pct(acsFile.city.noInternetPct))}`,
    }),
  },
  // These never appear in the list; the age chart covers them. They can still stand out.
  ...([
    ['children', 'Residents under 18', 'under18Pct', 'under 18', 'There are more children.', 'There are fewer children.', 7],
    ['youngadults', 'Residents 18 to 24', 'age18to24Pct', '18 to 24', 'There are far more young adults.', 'There are fewer young adults.', 9],
    ['older', 'Residents 65 and older', 'over65Pct', '65 or older', 'There are more older residents.', 'There are fewer older residents.', 5],
  ] as const).map(([id, label, field, words, higher, lower, minGap]): StaticMeasure => ({
    id, question: 'who', label, source: 'census2020', kind: 'counted',
    values: table((k) => people[k][field]), city: census.city[field],
    format: (v) => `${pct(v)} of residents`, short: pct, better: null, minGap, canStandOut: true, listed: false,
    method: CENSUS_METHOD, limits: CENSUS_LIMITS, deciders: [],
    claims: { higher, lower },
    say: ({ v, compare }) => ({
      sentence: `${shareOf(v, 'residents', 'is', 'are')} ${words}. ${againstCity(compare, pct(census.city[field]))}`,
    }),
  })),
  {
    id: 'alone', question: 'who', label: 'Homes where someone lives alone', source: 'census2020', kind: 'counted',
    values: table((k) => people[k].livingAlonePct), city: census.city.livingAlonePct,
    format: (v) => `${pct(v)} of homes`, short: pct, better: null, minGap: 10, canStandOut: true, listed: false,
    method: CENSUS_METHOD, limits: CENSUS_LIMITS, deciders: [],
    claims: { higher: 'More people live alone.', lower: 'Fewer people live alone.' },
    say: ({ v, compare }) => ({
      sentence: `${shareOf(v, 'homes here', 'has', 'have')} one person living in ${v < 1 || (v >= 8.3 && v <= 11.7) ? 'it' : 'them'}. ${againstCity(compare, pct(census.city.livingAlonePct))}`,
    }),
  },
];

// ── How healthy is it to live here? ──────────────────────────────────────────

const cityLife = Object.values(life)[0]!.cityLifeExpectancy;
const floodValues = table((k) => nearby[k]?.pctInFloodplain);
const cityFlood = residentsAverage(floodValues);
const PLACES_METHOD =
  'CDC models this for every census tract from a national health survey and the makeup of the area. Tracts that cross a neighborhood’s border are weighted by where residents live. The city figure is CDC’s own for Cincinnati.';
const PLACES_LIMITS = [
  'It is a prediction from who lives here, not a count of anyone’s diagnosis. Something unusual about one neighborhood, good or bad, may not show up.',
  'The survey asks adults about themselves. People who have not seen a doctor may not know.',
];

const healthMeasures: StaticMeasure[] = [
  {
    id: 'life', question: 'health', label: 'Life expectancy at birth', source: 'life', kind: 'estimated', tracts: '2010',
    values: table((k) => life[k]?.lifeExpectancy), ranges: table((k) => life[k]?.range90), city: cityLife,
    format: (v) => `${v.toFixed(1)} years`, short: (v) => String(Math.round(v)), tick: (v) => v.toFixed(1),
    better: 'higher', minGap: 1.5, canStandOut: true, listed: true,
    method: 'CDC worked this out for each census tract from every death in 2010 through 2015. We combine the tracts by where residents live. The city figure is worked out the same way from every tract in the city.',
    limits: [
      'It is ten years old. CDC has not published a newer edition for areas this small.',
      'It describes how long people were living here then. It does not predict any one person’s life, and it does not say why.',
      'CDC left out tracts with too few deaths to measure.',
    ],
    deciders: ['health', 'councilHealth'],
    roughBecause: (nb) => {
      const r = life[nb.key];
      return r && r.coverage < 0.8
        ? `CDC published a figure for areas holding only ${Math.round(r.coverage * 100)}% of residents.`
        : null;
    },
    missing: (nb) => `CDC has not published a life expectancy for ${nb.name}. Too few people lived here to make a reliable one.`,
    claims: { higher: 'Life expectancy is longer.', lower: 'Life expectancy is shorter.' },
    say: ({ v, compare, here, fits }) => {
      const gap = Math.round(Math.abs(v - cityLife));
      const versus = fits && (compare === 'lower' || compare === 'higher')
        ? `That is about ${gap} years ${compare === 'lower' ? 'less' : 'more'} than the city’s ${cityLife}.`
        : againstCity(compare, String(cityLife));
      return {
        sentence: `Life expectancy ${here} is about ${Math.round(v)} years. ${versus}`,
        caveat: 'From 2010 through 2015, the newest figures CDC publishes for areas this small.',
      };
    },
  },
  {
    id: 'diabetes', question: 'health', label: 'Adults with diabetes', source: 'places', kind: 'estimated', tracts: '2020',
    values: table((k) => health[k]?.diabetes), ranges: table((k) => health[k]?.range90?.diabetes),
    city: cityHealth.values.diabetes,
    format: (v) => `${pct(v)} of adults`, short: pct, better: 'lower', minGap: 2, canStandOut: true, listed: true,
    method: PLACES_METHOD, limits: PLACES_LIMITS, deciders: ['health', 'councilHealth'],
    claims: { higher: 'Diabetes is more common.', lower: 'Diabetes is less common.' },
    say: ({ v, compare, here }) => ({
      sentence: `${shareOf(v, `adults ${here}`, 'has', 'have')} diabetes. ${againstCity(compare, pct(cityHealth.values.diabetes))}`,
      caveat: 'CDC predicts this from who lives here. It is not a count of diagnoses.',
    }),
  },
  {
    id: 'uninsured', question: 'health', label: 'Adults under 65 with no health insurance', source: 'places', kind: 'estimated', tracts: '2020',
    values: table((k) => health[k]?.noHealthInsurance), ranges: table((k) => health[k]?.range90?.noHealthInsurance),
    city: cityHealth.values.noHealthInsurance,
    format: (v) => `${pct(v)} of adults under 65`, short: pct, better: 'lower', minGap: 2, canStandOut: true, listed: true,
    method: PLACES_METHOD, limits: PLACES_LIMITS, deciders: ['health', 'councilHealth'],
    claims: { higher: 'More adults have no health insurance.', lower: 'More adults have health insurance.' },
    say: ({ v, compare, here }) => ({
      sentence: `${shareOf(v, `adults under 65 ${here}`, 'has', 'have')} no health insurance. ${againstCity(compare, pct(cityHealth.values.noHealthInsurance))}`,
    }),
  },
  {
    id: 'lead', question: 'health', label: 'Lead pipe replacements finished', source: 'lead', kind: 'counted',
    values: table((k) => lead[k]?.replaced ?? 0), city: null,
    format: (v) => `${count(v)} ${v === 1 ? 'property' : 'properties'}`, short: count,
    better: null, minGap: 0, canStandOut: false, listed: true,
    method: 'We count the Water Works’ own records of its lead pipe replacement program, by neighborhood. One record is one property. It covers the pipe from the property line to the building.',
    limits: [
      'This is a record of work, not a list of every lead pipe. A low number can mean few lead pipes or little work so far.',
      'A pipe the owner replaced without the program may not be here.',
    ],
    deciders: ['water', 'councilBudget'],
    // Neighborhoods had different numbers of lead pipes to begin with, so lining them up would mislead.
    notRanked: () => true,
    claims: { higher: '', lower: '' },
    say: ({ nb, v }) => {
      const r = lead[nb.key];
      if (!r) {
        return {
          sentence: 'The Water Works has no lead pipe replacement records here.',
          caveat: 'That doesn’t mean there are no lead pipes. Look up an address to check one property.',
        };
      }
      const more = [
        r.inProgress ? `${count(r.inProgress)} more ${r.inProgress === 1 ? 'is' : 'are'} under way.` : null,
        r.leadRemaining ? `At ${count(r.leadRemaining)} the record still shows lead, marked “do not replace.” It doesn’t say why.` : null,
      ].filter(Boolean).join(' ');
      return {
        sentence: `The Water Works has replaced lead pipes at ${count(v)} ${v === 1 ? 'property' : 'properties'} here.`,
        detail: more || null,
        tally: [
          { label: 'Replaced', value: r.replaced },
          { label: 'Under way', value: r.inProgress },
          { label: 'Still lead, marked “do not replace”', value: r.leadRemaining },
        ],
        caveat: 'This counts the replacement program’s work. It is not a list of every lead pipe.',
      };
    },
  },
  {
    id: 'flood', question: 'health', label: 'Residents in a flood zone', source: 'flood', kind: 'counted',
    values: floodValues, city: cityFlood,
    format: (v) => `${pct(v)} of residents`, short: pct, better: 'lower', minGap: 5, canStandOut: true, listed: true,
    method: 'We place each census block’s residents on FEMA’s flood map and count those inside the zone where a flood has at least a 1% chance of happening in any year.',
    limits: [
      'A block is treated as one point, so homes near the edge of the zone can land on the wrong side. Look up an address to check one property.',
      'The map covers rivers and creeks. Water that backs up from storm drains and sewers is not on it.',
    ],
    deciders: ['storm', 'councilBudget'],
    claims: { higher: 'More people live in a flood zone.', lower: '' },
    say: ({ nb, v }) =>
      v < 1
        ? {
            sentence: 'Almost nobody here lives in FEMA’s high-risk flood zone.',
            caveat: 'Basements can still flood when storm drains and sewers back up. That isn’t on the map.',
          }
        : {
            sentence: `${shareOf(v, 'residents', 'lives', 'live')} in FEMA’s high-risk flood zone, about ${roughly(nearby[nb.key]!.residentsInFloodplain)} people. In the city it is about ${pct(cityFlood)}.`,
            detail: 'High risk means at least a 1% chance of a flood in any year.',
          },
  },
];

// ── Can people afford to stay? ───────────────────────────────────────────────

const SURVEY_METHOD =
  'From the Census Bureau’s yearly survey, five years combined. Census areas that cross a neighborhood’s border are split by where homes are.';
const cityRow = acsFile.city;

const rented = (key: string) => (people[key].renterShare * people[key].households) / 100;
const share = (key: string) => ((hud[key]?.totalAssistedUnits ?? 0) / rented(key)) * 100;
const per100 = (v: number) => (v === 0 ? '0' : whole(v));
const cityHud =
  (KEYS.reduce((s, k) => s + (hud[k]?.totalAssistedUnits ?? 0), 0) / KEYS.reduce((s, k) => s + rented(k), 0)) * 100;

/** Contracts that end within five years, where the owner could leave the program. */
function endingSoon(key: string): string | null {
  const today = localDay(new Date());
  const ending = (hud[key]?.expiringProperties ?? []).filter((p) => p.contractEnd >= today);
  if (!ending.length) return null;
  const homes = count(ending.reduce((s, p) => s + p.units, 0));
  const last = new Date(`${ending[ending.length - 1].contractEnd}T12:00:00`);
  return ending.length === 1
    ? `The contract covering ${homes} homes ends in ${last.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}. The owner can then renew. Some owners can leave the program instead.`
    : `Contracts covering ${homes} homes end by ${last.getFullYear()}. Each owner can then renew. Some can leave the program instead.`;
}

/** With fewer houses and condos than this, a rate for every 100 of them means little. */
const MIN_HOMES = 100;
const cityBreaks = (breakFile.city.breaks / breakFile.city.homes) * 100;
const cityOwned = (companyFile.city.company / companyFile.city.houses) * 100;

const home: StaticMeasure[] = [
  {
    id: 'burden', question: 'home', label: 'Renters paying 30% or more of income', source: 'acs', kind: 'estimated', tracts: '2020',
    values: table((k) => acs[k]?.rentBurdenRate), ranges: table((k) => acs[k]?.range90.rentBurdenRate),
    city: cityRow.rentBurdenRate,
    format: (v) => `${pct(v)} of renters`, short: pct, better: 'lower', minGap: 7, canStandOut: true, listed: true,
    method: `${SURVEY_METHOD} Rent includes utilities. Housing programs treat 30% of income as the line where rent starts to crowd out other needs.`,
    limits: [SURVEY_LIMIT, SMALL_NUMBERS, 'A household’s income leaves out help from family, savings and student loans.'],
    deciders: ['stateRent', 'councilHousing'],
    claims: { higher: 'Rent takes up more of people’s income.', lower: 'Rent takes up less of people’s income.' },
    say: ({ nb, v, compare, here }) => {
      const severe = acs[nb.key]?.severeRentBurdenRate;
      return {
        sentence: `${shareOf(v, `renters ${here}`, 'pays', 'pay')} 30% or more of their income in rent. ${againstCity(compare, pct(cityRow.rentBurdenRate))}`,
        detail: severe != null && severe >= 1 ? `${pct(severe)} pay half their income or more.` : null,
        caveat: studentCaveat(nb.key),
      };
    },
  },
  {
    id: 'rent', question: 'home', label: 'Typical rent', source: 'acs', kind: 'estimated', tracts: '2020',
    values: table((k) => acs[k]?.medianGrossRent), ranges: table((k) => acs[k]?.range90.medianGrossRent),
    city: cityRow.medianGrossRent,
    format: (v) => `$${count(v)} a month`, short: rentMoney, better: null, minGap: 120, canStandOut: true, listed: true,
    method: `${SURVEY_METHOD} This is the middle rent: half of renters pay more and half pay less. Utilities are included.`,
    limits: [
      SURVEY_LIMIT,
      'It is what current tenants pay, including long-held and subsidized apartments, averaged over five years. An apartment listed today usually costs more.',
    ],
    deciders: ['stateRent', 'councilHousing'],
    claims: { higher: 'Rent is higher.', lower: 'Rent is lower.' },
    say: ({ v, compare, here }) => ({
      sentence: `The typical renter ${here} pays about ${rentMoney(v)} a month, utilities included. ${againstCity(compare, rentMoney(cityRow.medianGrossRent))}`,
      caveat: 'This is what current tenants pay. An apartment listed today usually costs more.',
    }),
  },
  {
    id: 'evictions', question: 'home', label: 'Eviction cases filed each year', source: 'evictions', kind: 'counted', tracts: '2020',
    values: table((k) => evictions[k]?.ratePer100Renters), city: evictionFile.city.ratePer100Renters,
    format: (v) => `${exactRate(v)} per 100 renter households`, short: exactRate,
    better: 'lower', minGap: 2.5, canStandOut: true, listed: true,
    method: 'The Eviction Lab counts eviction cases filed in court by census tract. We split tracts that cross a neighborhood’s border by where homes are, and divide by the number of renter households.',
    limits: [
      'One household can face more than one case in a year, so this is not the share of renters taken to court.',
      'It doesn’t show why a case was filed or who filed it. One or two large complexes can raise a whole neighborhood’s rate.',
    ],
    deciders: ['court', 'councilHealth'],
    notRanked: (key) => (evictions[key]?.renterHouseholds ?? 0) < MIN_RENTERS,
    roughBecause: (nb) =>
      (evictions[nb.key]?.renterHouseholds ?? 0) < MIN_RENTERS
        ? `Fewer than ${MIN_RENTERS} households rent here, so a few cases move the rate a lot.` : null,
    claims: { higher: 'Eviction cases are more common.', lower: 'Eviction cases are less common.' },
    say: ({ nb, v, compare }) => {
      const n = evictions[nb.key]!.filingsPerYear;
      return {
        sentence: n < 10
          ? 'Landlords file fewer than 10 eviction cases here a year.'
          : `Landlords file about ${roughly(n)} eviction cases here a year, or ${whole(v)} for every 100 renter households. ${againstCity(compare, whole(evictionFile.city.ratePer100Renters))}`,
        caveat: 'A filing starts a court case. It doesn’t always end with someone losing their home.',
      };
    },
  },
  {
    id: 'hud', question: 'home', label: 'Homes with HUD help tied to the building', source: 'hud', kind: 'counted',
    values: table((k) => Math.min(100, share(k))), city: cityHud,
    format: (v) => (v >= 99.5 ? 'about as many as all rented homes' : `${per100(v)} per 100 rented homes`), short: per100,
    better: null, minGap: 3, canStandOut: false, listed: true,
    method: 'HUD publishes every building where it helps pay the rent. We place each on the neighborhood map, add up the homes, and divide by the homes that were rented at the 2020 census.',
    limits: [
      'Public housing and vouchers that move with a family are not on this list.',
      'It doesn’t show how many people are waiting for one of these homes.',
    ],
    deciders: ['hud', 'councilHousing'],
    claims: { higher: '', lower: '' },
    say: ({ nb }) => {
      const homes = hud[nb.key]?.totalAssistedUnits ?? 0, n = hud[nb.key]?.propertyCount ?? 0;
      return homes === 0
        ? { sentence: 'No building here is on HUD’s list of apartments with lowered rents.', caveat: 'Public housing and vouchers that move with a family are not on this list.' }
        : {
            sentence: `HUD helps pay the rent at ${count(homes)} homes here, in ${count(n)} ${n === 1 ? 'property' : 'properties'}.`,
            detail: [
              share(nb.key) <= 60
                ? `That is ${share(nb.key) < 1 ? '' : 'about '}${whole(share(nb.key))} for every 100 rented homes. In the city it is about ${whole(cityHud)}.`
                : 'That is most of the rented homes here.',
              endingSoon(nb.key),
            ].filter(Boolean).join(' '),
            caveat: 'Public housing and vouchers that move with a family are not on this list.',
          };
    },
  },
  {
    // Not listed on the neighborhood pages. The tax break story uses it, and so can a meeting sheet.
    id: 'breaks', question: 'home', label: 'Tax breaks for new and fixed-up homes', source: 'taxBreaks', kind: 'counted',
    values: table((k) => (breaks[k].breaks / breaks[k].homes) * 100), city: cityBreaks,
    format: (v) => `${exactRate(v)} per 100 houses and condos`, short: exactRate,
    better: null, minGap: 1, canStandOut: false, listed: false,
    method: 'We count each application the City gave a tax break, place it on the neighborhood map, and divide by the houses and condos the county lists there now.',
    limits: [
      'It doesn’t show who owns the home, what they earn, or whether they would have done the work anyway.',
      'The City’s file for these years doesn’t say who applied and was turned down.',
    ],
    deciders: ['councilHousing'],
    notRanked: (key) => breaks[key].homes < MIN_HOMES,
    roughBecause: (nb) =>
      (breaks[nb.key].homes < MIN_HOMES ? `The county lists only ${count(breaks[nb.key].homes)} houses and condos here, so this says little about the neighborhood.` : null),
    claims: { higher: '', lower: '' },
    say: ({ nb, v, compare }) => {
      const b = breaks[nb.key], homes = (b.homes / breakFile.city.homes) * 100, value = (b.value / breakFile.city.value) * 100;
      return {
        sentence: b.breaks === 0
          ? `From 2012 to 2023 the City approved no tax breaks here for new or fixed-up homes. The city as a whole had about ${whole(cityBreaks)} for every 100 houses and condos.`
          : `From 2012 to 2023 the City approved ${b.breaks === 1 ? 'one tax break here for a new or fixed-up home' : `${count(b.breaks)} tax breaks here for new or fixed-up homes`}, ${v < 1 ? '' : 'about '}${whole(v)} for every 100 houses and condos. ${againstCity(compare, whole(cityBreaks), whole(v))}`,
        detail: homes >= 1 || value >= 1
          ? `The neighborhood has ${pct(homes)} of the city’s houses and condos, and got ${b.value > 0 ? pct(value) : 'none'} of the value left untaxed.`
          : null,
        caveat: b.buildings < b.breaks * 0.8 ? `Those breaks are in ${count(b.buildings)} buildings. Each condo gets its own, so one large project can move this a lot.` : null,
      };
    },
  },
  {
    // Not listed on the neighborhood pages. The story of who owns the city's houses uses it, and so can a meeting sheet.
    id: 'companyHouses', question: 'home', label: 'Houses owned by a company', source: 'companyHouses', kind: 'counted',
    values: table((k) => (owned[k].company / owned[k].houses) * 100), city: cityOwned,
    format: (v) => `${pct(v)} of houses`, short: pct,
    better: null, minGap: 3, canStandOut: false, listed: false,
    method: 'The county lists an owner for every house. We count a name as a company’s or an organization’s when it holds a word such as LLC, INC or CHURCH, and as a person’s when it’s unclear.',
    limits: [
      'It doesn’t show who lives in the house, what they pay, or whether it’s empty.',
      'Houses here are buildings with one, two or three homes. Condos and apartment buildings aren’t counted.',
    ],
    deciders: ['councilHousing'],
    notRanked: (key) => owned[key].houses < MIN_HOMES,
    roughBecause: (nb) => (owned[nb.key].houses < MIN_HOMES ? `The county lists only ${count(owned[nb.key].houses)} houses here, so this says little about the neighborhood.` : null),
    claims: { higher: '', lower: '' },
    say: ({ nb, v, compare }) => {
      const { houses, company, livesThere, elsewhere } = owned[nb.key];
      return {
        sentence: company === 0
          ? `None of the ${count(houses)} houses here belong to a company or an organization. In the city as a whole ${pct(cityOwned)} do.`
          : `Of the ${count(houses)} houses here, ${count(company)} belong to a company or an organization, or ${pct(v)}. ${againstCity(compare, pct(cityOwned), pct(v))}`,
        detail: `${pct((livesThere / houses) * 100)} belong to someone who lives in them, and ${pct((elsewhere / houses) * 100)} to a person with another address.`,
      };
    },
  },
  {
    id: 'income', question: 'home', label: 'Household income', source: 'acs', kind: 'estimated', tracts: '2020',
    values: table((k) => acs[k]?.medianHouseholdIncome), ranges: table((k) => acs[k]?.range90.medianHouseholdIncome),
    city: cityRow.medianHouseholdIncome,
    format: (v) => (v >= 200_000 ? '$200,000 or more' : `$${count(Math.round(v / 100) * 100)} a year`), short: incomeMoney,
    better: null, minGap: 9000, canStandOut: true, listed: true,
    method: `${SURVEY_METHOD} This is the middle household: half make more and half make less. Everyone’s income in the home is added together.`,
    limits: [SURVEY_LIMIT, SMALL_NUMBERS, 'It leaves out food assistance, help from family, and money saved.'],
    deciders: ['councilJobs'],
    claims: { higher: 'Household incomes are higher.', lower: 'Household incomes are lower.' },
    say: ({ nb, v, compare, here }) => ({
      sentence: `${v >= 200_000
        ? `At least half of the households ${here} make $200,000 a year or more.`
        : `Half of the households ${here} make less than about ${incomeMoney(v)} a year.`} ${againstCity(compare, incomeMoney(cityRow.medianHouseholdIncome))}`,
      caveat: studentCaveat(nb.key),
    }),
  },
];

// ── What can you reach without a car? ────────────────────────────────────────

const busValues = table((k) => transit[k]?.pctNearFrequent);
const parkValues = table((k) => nearby[k]?.parkAcresNearby);
const foodValues = table((k) => food[k]?.pctNearSupermarket);
const cityBus = residentsAverage(busValues);
const cityPark = residentsAverage(parkValues);
const cityFood = residentsAverage(foodValues);

function nearestCenter(key: string): { name: string; place: string | null; miles: number } {
  const from = transit[key]!;
  return centerFile
    .map((c) => ({ name: c.name, place: c.neighborhoodName, miles: distanceMiles(from.lat, from.lon, c.lat, c.lon) }))
    .reduce((a, b) => (b.miles < a.miles ? b : a));
}

const reach: StaticMeasure[] = [
  {
    id: 'bus', question: 'reach', label: 'People near a frequent bus', source: 'metro', kind: 'counted',
    values: busValues, city: cityBus,
    format: (v) => `${pct(v)} of residents`, short: pct, better: 'higher', minGap: 12, canStandOut: true, listed: true,
    method: 'From Metro’s published schedule and the 2020 Census. We count residents within a quarter mile, in a straight line, of a stop with at least 48 departures between 7 AM and 7 PM on a weekday: about one every 15 minutes, counting every route.',
    limits: [
      'It is the published schedule. It doesn’t show late buses, crowding or where the buses go.',
      'A straight line is shorter than the walk.',
    ],
    deciders: ['metro', 'councilServices'],
    claims: { higher: 'More people live near a frequent bus.', lower: 'Fewer people live near a frequent bus.' },
    say: ({ nb, v, compare }) => {
      const any = transit[nb.key]!.pctNearStop;
      const subject = v === 0 ? 'Nobody here lives' : shareOf(v, 'people here', 'lives', 'live');
      return {
        sentence: `${subject} within a five-minute walk of a frequent bus. ${againstCity(compare, pct(cityBus))}`,
        detail: any - v >= 5 ? `${pctFirst(any)} live that close to a bus stop of any kind.` : null,
        caveat: '“Frequent” means about every 15 minutes on weekdays, counting every route at the stop.',
      };
    },
  },
  {
    id: 'park', question: 'reach', label: 'Parkland within half a mile', source: 'parks', kind: 'counted',
    values: parkValues, city: cityPark,
    format: (v) => `${count(v)} acres`, short: count, better: 'higher', minGap: 10, canStandOut: true, listed: true,
    method: 'We measure the public parkland within half a mile, in a straight line, of where each resident lives, then average over the neighborhood. School grounds, cemeteries, golf clubs and the Zoo are left out.',
    limits: [
      'Acres don’t say what a park offers or how well it is kept.',
      'A straight line ignores highways, rail lines, the river and steep hills.',
    ],
    deciders: ['parks', 'councilServices'],
    claims: { higher: 'There is more parkland nearby.', lower: 'There is less parkland nearby.' },
    say: ({ nb, v, compare }) => {
      const near = nearby[nb.key]!.pctNearPark;
      return {
        sentence: `The average resident has ${count(v)} acres of public park within half a mile. ${againstCity(compare, count(cityPark))}`,
        detail: near >= 99.5 ? 'Everyone here lives that close to a park of some size.' : `${pctFirst(near)} of residents live that close to any park.`,
      };
    },
  },
  {
    id: 'groceries', question: 'reach', label: 'People near a supermarket', source: 'food', kind: 'estimated', tracts: '2010',
    values: foodValues, city: cityFood,
    // Never a headline: the list of stores is from 2019.
    format: (v) => `${pct(v)} of residents`, short: pct, better: 'higher', minGap: 12, canStandOut: false, listed: true,
    method: 'The USDA maps every supermarket, supercenter and large grocery store, and estimates how many people in each census tract live more than half a mile away, in a straight line. We turn that around, and average it over the neighborhood’s residents.',
    limits: [
      'It is from 2019, the newest edition. Stores have opened and closed since.',
      'Small groceries, corner stores and farmers markets don’t count as supermarkets.',
      'It goes by where people lived in 2010, and a straight line is shorter than the walk.',
    ],
    deciders: ['councilHousing'],
    claims: { higher: '', lower: '' },
    say: ({ nb, v, compare, here }) => {
      const marked = food[nb.key]!.pctLowVehicleAccess ?? 0;
      return {
        sentence: `${v < 0.5 ? `Almost nobody ${here} lives` : shareOf(v, `people ${here}`, 'lives', 'live')} within half a mile of a supermarket. ${againstCity(compare, pct(cityFood))}`,
        detail: marked >= 1
          ? `${marked >= 99.5 ? 'Everyone lives' : `${pct(marked)} live`} in an area the USDA marks as hard to buy groceries in without a car: incomes are low, and at least 100 homes have no car and no supermarket that close.`
          : null,
        caveat: 'From 2019, the USDA’s newest list. Stores have opened and closed since.',
      };
    },
  },
  {
    id: 'rec', question: 'reach', label: 'City recreation centers', source: 'recreation', kind: 'counted',
    values: table((k) => centerFile.filter((c) => c.neighborhood === k).length), city: null,
    format: (v) => (v === 0 ? 'None' : count(v)), short: count, better: null, minGap: 0, canStandOut: false, listed: true,
    method: 'From the Recreation Commission’s own list of centers. For a neighborhood without one, we measure from the middle of the neighborhood to the nearest center, in a straight line.',
    limits: ['Hours, programs and fees differ from center to center. Call before you go.'],
    deciders: ['recreation', 'councilServices'],
    notRanked: () => true,
    claims: { higher: '', lower: '' },
    say: ({ nb }) => {
      const here = centerFile.filter((c) => c.neighborhood === nb.key).map((c) => c.name);
      const near = nearestCenter(nb.key);
      return {
        sentence: here.length
          ? `The City runs ${here.length === 1 ? 'a recreation center' : `${here.length} recreation centers`} here: ${list(here)}.`
          : `There is no City recreation center here. The nearest is ${near.name}, about ${near.miles < 0.75 ? 'half a mile' : near.miles < 1.5 ? 'a mile' : `${Math.round(near.miles)} miles`} away${near.place ? ` in ${near.place}` : ''}.`,
      };
    },
  },
];

export const MEASURES: StaticMeasure[] = [...who, ...healthMeasures, ...home, ...reach];
export const MEASURE_BY_ID = new Map(MEASURES.map((m) => [m.id, m]));
