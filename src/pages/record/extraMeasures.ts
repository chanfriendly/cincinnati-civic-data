/**
 * Figures that appear only in a neighborhood's full record, as rows in its
 * table. They use the same machinery as the measures on the short page (city
 * comparison, likely range, the "rough" rule) but have no sentence of their own.
 *
 * Labels for CDC's figures follow its definitions word for word where a word
 * matters: https://www.cdc.gov/places/measure-definitions/
 * (An earlier label said adults "rarely or never" get the support they need;
 * CDC also counts "sometimes".)
 */

import acsFile from '../../../public/data/neighborhood_acs.json';
import airFile from '../../../public/data/neighborhood_ejscreen.json';
import cityHealth from '../../../public/data/city_health_outcomes.json';
import demographics from '../../../public/data/neighborhood_demographics.json';
import disabilityFile from '../../../public/data/neighborhood_disability.json';
import evictionFile from '../../../public/data/neighborhood_evictions.json';
import healthFile from '../../../public/data/neighborhood_health_outcomes.json';
import hudFile from '../../../public/data/hud_affordable_housing.json';
import leadFile from '../../../public/data/lead_service_lines.json';
import proximityFile from '../../../public/data/neighborhood_proximity.json';
import transitFile from '../../../public/data/neighborhood_transit_equity.json';
import { NEIGHBORHOODS } from '../../data/neighborhoods';
import type { StaticMeasure } from '../../facts/measures';
import type { SourceId } from '../../facts/sources';
import type { QuestionId, Range } from '../../facts/types';
import { count, pct } from '../../facts/words';

type Row = Record<string, unknown> & { range90?: Record<string, Range | null | undefined> };
type Table = Record<string, Row | undefined>;

const acs = acsFile.neighborhoods as unknown as Table;
const demo = demographics as unknown as Table;
const health = healthFile as unknown as Table;
const disability = disabilityFile as unknown as Table;
const lead = leadFile as unknown as Table;
const hud = hudFile as unknown as Table;
const air = airFile as unknown as Table;
const evictions = evictionFile.neighborhoods as unknown as Table;
const nearby = proximityFile.neighborhoods as unknown as Table;
const transit = Object.fromEntries(transitFile.map((t) => [t.key, t])) as unknown as Table;

const number = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const each = <T,>(get: (key: string) => T) => Object.fromEntries(NEIGHBORHOODS.map((n) => [n.key, get(n.key)]));
const field = (from: Table, name: string) => each((k) => number(from[k]?.[name]));

/** The city's figure for something that describes residents: every neighborhood, weighted by its people. */
function byResidents(values: Record<string, number | null>): number {
  const known = NEIGHBORHOODS.filter((n) => values[n.key] !== null);
  return known.reduce((s, n) => s + (values[n.key] as number) * n.population2020, 0)
    / known.reduce((s, n) => s + n.population2020, 0);
}

interface Spec {
  id: string;
  question: QuestionId;
  label: string;
  source: SourceId;
  values: Record<string, number | null>;
  city?: number | null;
  ranges?: StaticMeasure['ranges'];
  /** Set for figures from a survey or model that rest on census tracts. */
  tracts?: '2020' | '2010';
  format?: (v: number) => string;
  /** Totals that mostly say how big a place is: shown, but not lined up. */
  total?: boolean;
  /** The short page's measure this one belongs under. Without it, the row goes at the end of its question. */
  after?: string;
}

/** Which rows go under which of the short page's measures. */
export const UNDER = new Map<string, string>();

function row({ format = pct, city = null, total = false, tracts, after, ...spec }: Spec): StaticMeasure {
  if (after) UNDER.set(spec.id, after);
  return {
    ...spec, city, tracts, kind: tracts ? 'estimated' : 'counted', format, short: format,
    better: null, minGap: 0, canStandOut: false, listed: false, method: '', limits: [], deciders: [],
    notRanked: total ? () => true : undefined,
    claims: { higher: '', lower: '' }, say: () => ({ sentence: '' }),
  };
}

const survey = (id: string, question: QuestionId, label: string, from: Table, name: string, city: number, more?: Partial<Spec>) =>
  row({ id, question, label, source: 'acs', tracts: '2020', values: field(from, name), ranges: each((k) => from[k]?.range90?.[name]), city, ...more });

const C = acsFile.city;

const people = [
  survey('medianage', 'who', 'Median age (half are younger, half older)', demo, 'medianAge', C.medianAge, {
    format: (v) => `${v.toFixed(0)} years`, ranges: undefined, after: 'age',
  }),
  survey('foreignborn', 'who', 'People born outside the United States', demo, 'foreignBornPct', C.foreignBornPct, { after: 'language' }),
  survey('hs', 'who', 'Adults 25 and older who finished high school', demo, 'hsCompletionPct', C.hsCompletionPct),
  survey('ba', 'who', 'Adults 25 and older with a bachelor’s degree', demo, 'bachelorsPlusPct', C.bachelorsPlusPct),
  survey('broadband', 'who', 'Homes with an internet plan, phone plans included', demo, 'broadbandPct', C.broadbandPct, { after: 'internet' }),
  (() => {
    const sum = (f: string) => NEIGHBORHOODS.reduce((s, n) => s + (number(disability[n.key]?.[f]) ?? 0), 0);
    return row({
      id: 'disability', question: 'who', label: 'People with a disability, all ages', source: 'acs', tracts: '2020',
      values: each((k) => {
        const r = disability[k], n = number(r?.anyDisability), of = number(r?.pop);
        return n !== null && of ? (100 * n) / of : null;
      }),
      city: (100 * sum('anyDisability')) / sum('pop'),
    });
  })(),
];

/** CDC's model, in the order a reader might look for them. */
const CDC: Array<[field: keyof typeof cityHealth.values, label: string]> = [
  ['poorSelfRatedHealth', 'Adults who call their own health fair or poor'],
  ['highBloodPressure', 'Adults told they have high blood pressure'],
  ['obesity', 'Adults with obesity'],
  ['heartDisease', 'Adults told they have heart disease'],
  ['stroke', 'Adults who have had a stroke'],
  ['copd', 'Adults told they have COPD, a lung disease'],
  ['arthritis', 'Adults told they have arthritis'],
  ['depression', 'Adults ever told they have depression'],
  ['mentalHealthDistress', 'Adults with poor mental health on 14 or more of the last 30 days'],
  ['loneliness', 'Adults who feel lonely sometimes or more often'],
  ['lackSocialSupport', 'Adults who get the emotional support they need only sometimes, or less'],
  ['shortSleep', 'Adults who sleep under 7 hours a night'],
  ['smoking', 'Adults who smoke'],
  ['physicalInactivity', 'Adults who got no exercise outside work in the last month'],
  ['annualCheckup', 'Adults who had a checkup in the last year'],
  ['dentalVisit', 'Adults who saw a dentist in the last year'],
  ['allTeethLost', 'Adults 65 and older who have lost all their teeth'],
  ['anyDisability', 'Adults with any disability, by CDC’s survey'],
  ['mobilityDisability', 'Adults who have serious trouble walking or climbing stairs'],
  ['cognitiveDisability', 'Adults who have serious trouble concentrating, remembering or deciding'],
  ['independentLivingDisability', 'Adults who have trouble doing errands alone'],
  ['selfCareDisability', 'Adults who have trouble dressing or bathing'],
];

const healthRows = [
  ...CDC.map(([f, label]) => row({
    id: `cdc-${f}`, question: 'health', label, source: 'places', tracts: '2020',
    values: field(health, f), ranges: each((k) => health[k]?.range90?.[f]), city: cityHealth.values[f],
  })),
  row({ id: 'leadnow', question: 'health', label: 'Lead pipe replacements under way', source: 'lead', after: 'lead', values: each((k) => number(lead[k]?.inProgress) ?? 0), format: count, total: true }),
  row({ id: 'leadleft', question: 'health', label: 'Lead pipes on record marked “do not replace”', source: 'lead', after: 'lead', values: each((k) => number(lead[k]?.leadRemaining) ?? 0), format: count, total: true }),
  (() => {
    const values = field(air, 'ejIndex');
    return row({
      id: 'air', question: 'health', label: 'Cancer risk from outdoor air, over a lifetime', source: 'air', tracts: '2010',
      values, city: byResidents(values), format: (v) => `${count(v)} per million people`,
    });
  })(),
];

const homes = [
  survey('severe', 'home', 'Renters paying half or more of income', acs, 'severeRentBurdenRate', C.severeRentBurdenRate, { after: 'burden' }),
  survey('poverty', 'home', 'People below the federal poverty line', acs, 'povertyRate', C.povertyRate, { after: 'income' }),
  survey('vacant', 'home', 'Homes standing empty, for any reason', acs, 'vacancyRate', C.vacancyRate),
  row({ id: 'filings', question: 'home', label: 'Eviction cases filed in a typical year', source: 'evictions', after: 'evictions', values: field(evictions, 'filingsPerYear'), format: count, total: true }),
  row({ id: 'hudhomes', question: 'home', label: 'Homes with HUD help, in all', source: 'hud', after: 'hud', values: each((k) => number(hud[k]?.totalAssistedUnits) ?? 0), format: count, total: true }),
];

const access = field(transit, 'pctInAccessArea');
const anyStop = field(transit, 'pctNearStop');
const nearPark = field(nearby, 'pctNearPark');

const reach = [
  row({ id: 'anystop', question: 'reach', label: 'People within a five-minute walk of any bus stop', source: 'metro', values: anyStop, city: byResidents(anyStop) }),
  row({ id: 'routes', question: 'reach', label: 'Bus routes that stop here', source: 'metro', values: field(transit, 'routeCount'), format: count, total: true }),
  row({ id: 'stops', question: 'reach', label: 'Bus stops', source: 'metro', values: field(transit, 'stopCount'), format: count, total: true }),
  row({ id: 'wheelchair', question: 'reach', label: 'Bus stops Metro’s file marks as usable in a wheelchair', source: 'metro', values: field(transit, 'stopsWheelchair'), format: count, total: true }),
  row({ id: 'access', question: 'reach', label: 'People inside the area for Metro’s Access rides', source: 'metro', values: access, city: byResidents(access) }),
  row({ id: 'nearpark', question: 'reach', label: 'People within half a mile of a public park', source: 'parks', values: nearPark, city: byResidents(nearPark) }),
];

export const EXTRA_MEASURES: StaticMeasure[] = [...people, ...healthRows, ...homes, ...reach];
