/**
 * The measures the Neighborhood Explorer can rank neighborhoods by: one
 * definition per measure, shared by the panel, the breakdown and the
 * comparison view, so each measure is described and formatted one way.
 *
 * Every measure counts residents or uses a per-resident rate for the City's 50
 * neighborhoods (src/data/neighborhoods.ts). Where a measure could be misread,
 * its methodology says so, and notes() flags the neighborhoods it fits worst.
 */

import type { DimensionId, NeighborhoodRawMetrics } from '../../types';
import {
  DAYTIME_CENTERS, SMALL_POPULATION, tractFiguresFit,
  type CensusVintage, type Neighborhood,
} from '../../data/neighborhoods';

/** Facts about the loaded data that the methodology text mentions. */
export interface MethodContext {
  /** e.g. "2020–2024" */
  acsYears: string;
  /** Latest report date in the crime data, e.g. "Nov 30, 2026" */
  crimeThrough: string | null;
}

export interface DimensionDef {
  id: DimensionId;
  labelKey: string;
  label: string;
  descriptionKey: string;
  description: string;
  methodology: (ctx: MethodContext) => string;
  /** A larger value is better (income: decided by the user's choice instead). */
  higherIsBetter: boolean;
  /** The value neighborhoods are ranked by. */
  value: (m: NeighborhoodRawMetrics) => number | undefined;
  /** The value with its unit. */
  format: (v: number) => string;
  /** The bare number, for ranges ("city range 6.0 to 182.3"). Defaults to format. */
  short?: (v: number) => string;
  /** A supporting figure shown under the value. */
  context?: (m: NeighborhoodRawMetrics) => string | null;
  source: string;
  /**
   * Set for measures built from census tracts. A neighborhood is not ranked on
   * such a measure when its tracts mostly hold other people (tract share
   * under 50%): the figure describes somewhere else.
   */
  tractVintage?: CensusVintage;
  /** Warnings about this neighborhood's value. */
  notes?: (n: Neighborhood, m: NeighborhoodRawMetrics) => string[];
}

// ── Formatting ───────────────────────────────────────────────────────────────

const money = (v: number) => `$${Math.round(v).toLocaleString()}`;
const pct = (v: number) => `${v > 0 && v < 10 ? v.toFixed(1) : Math.round(v)}%`;
const perK = (v: number) => `${v.toFixed(1)} per 1,000 residents`;

const SHARED = (m: NeighborhoodRawMetrics) =>
  m.deptLabelShared
    ? [`The City publishes ${titleCase(m.deptLabelShared)} as one area, so this is the combined figure for both.`]
    : [];

function titleCase(label: string): string {
  return label.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(' - ', ' and ');
}

const smallSurvey = (n: Neighborhood) =>
  n.population2020 < SMALL_POPULATION
    ? [`Fewer than ${SMALL_POPULATION.toLocaleString()} people live here, so this survey estimate has a wide margin of error.`]
    : [];

/**
 * Caveats for a census-tract measure: why it is not ranked here (the full
 * explanation, tractShareNote, is shown once at the top of the breakdown),
 * else the survey margin.
 */
const censusNotes = (n: Neighborhood, vintage: CensusVintage, survey: boolean) => {
  if (!tractFiguresFit(n, vintage)) {
    return ['Not ranked: the census tracts behind this figure mostly hold residents of other areas (see the note above).'];
  }
  return survey ? smallSurvey(n) : [];
};

const NOT_RANKED =
  ' A neighborhood is not ranked on this measure when fewer than half of the residents of its census tracts ' +
  'live in it, because the figures then mostly describe somewhere else.';

const smallRate = (n: Neighborhood) =>
  n.population2020 < SMALL_POPULATION
    ? [`Fewer than ${SMALL_POPULATION.toLocaleString()} people live here, so a few cases move this rate a lot.`]
    : [];

// ── Definitions (in panel order) ─────────────────────────────────────────────

export const DIMENSIONS: DimensionDef[] = [
  {
    id: 'affordability',
    labelKey: 'explorer.dim.affordability.label',
    label: 'Rent',
    descriptionKey: 'explorer.dim.affordability.description',
    description: 'Median monthly rent, including utilities, that renters here pay. Lower rent scores higher.',
    methodology: ({ acsYears }) =>
      `Median gross rent: the middle of what renter households here pay each month for rent plus utilities. ` +
      `Source: U.S. Census Bureau, American Community Survey 5-year estimates for ${acsYears}, apportioned from ` +
      `census tracts to the City's neighborhoods by where residents live. This is what current renters pay, ` +
      `including subsidized and long-held apartments, so apartments listed for rent today usually cost more. ` +
      `Shown alongside: the share of renters who spend 30% or more of their income on rent. Lower rent scores higher.` +
      NOT_RANKED,
    higherIsBetter: false,
    value: (m) => m.medianGrossRent,
    format: (v) => `${money(v)} a month`,
    short: money,
    context: (m) => m.rentBurdenRate !== undefined
      ? `${pct(m.rentBurdenRate)} of renters spend 30% or more of their income on rent`
      : null,
    source: 'U.S. Census Bureau, American Community Survey 5-year estimates',
    tractVintage: '2020',
    notes: (n) => censusNotes(n, '2020', true),
  },
  {
    id: 'income',
    labelKey: 'explorer.dim.income.label',
    label: 'Household income',
    descriptionKey: 'explorer.dim.income.description',
    description: 'Median household income. You choose whether higher or lower incomes score higher.',
    methodology: ({ acsYears }) =>
      `Median household income: half of the households here earn more and half earn less. Source: U.S. Census ` +
      `Bureau, American Community Survey 5-year estimates for ${acsYears}, apportioned from census tracts by where ` +
      `residents live. The Census Bureau's top income bracket is $200,000 or more, so a median in that bracket ` +
      `is shown as "$200,000 or more". You choose whether higher or lower incomes score higher.` + NOT_RANKED,
    higherIsBetter: true,
    value: (m) => m.medianHouseholdIncome,
    format: (v) => (v >= 200_000 ? '$200,000 or more' : money(v)),
    short: (v) => (v >= 200_000 ? '$200,000+' : money(v)),
    source: 'U.S. Census Bureau, American Community Survey 5-year estimates',
    tractVintage: '2020',
    notes: (n) => censusNotes(n, '2020', true),
  },
  {
    id: 'transit',
    labelKey: 'explorer.dim.transit.label',
    label: 'Frequent transit',
    descriptionKey: 'explorer.dim.transit.description',
    description: 'Share of residents within ¼ mile of a bus stop served about every 15 minutes on weekdays.',
    methodology: () =>
      `Share of residents (2020 Census blocks) who live within ¼ mile, in a straight line, of a Metro bus stop with ` +
      `at least 48 departures between 7 a.m. and 7 p.m. on a weekday, counting all routes: a bus about every ` +
      `15 minutes on average. Source: Metro's published schedule (GTFS). Shown alongside: the share within ¼ mile of ` +
      `any stop. This counts scheduled service, not reliability, crowding or where the buses go. More residents near ` +
      `frequent service scores higher.`,
    higherIsBetter: true,
    value: (m) => m.pctNearFrequentTransit,
    format: (v) => `${pct(v)} of residents`,
    short: pct,
    context: (m) => m.pctNearTransit !== undefined ? `${pct(m.pctNearTransit)} live within ¼ mile of any stop` : null,
    source: 'Metro (SORTA) GTFS schedule; 2020 Census blocks',
  },
  {
    id: 'parks',
    labelKey: 'explorer.dim.parks.label',
    label: 'Park land nearby',
    descriptionKey: 'explorer.dim.parks.description',
    description: 'Acres of public park land within ½ mile of the typical resident.',
    methodology: () =>
      `Acres of public park land within ½ mile, in a straight line, of where residents live (2020 Census blocks), ` +
      `averaged over the neighborhood's residents. Park land comes from Hamilton County CAGIS's Parks and Green ` +
      `Spaces map, including parks just across the city line, without private, school, church, club and cemetery ` +
      `land or the Zoo. A straight line is shorter than the walk on streets, so access is overstated where a ` +
      `highway, rail line, river or steep hill is in the way. Acreage does not measure what a park offers or how ` +
      `well it is kept. Shown alongside: the share of residents within ½ mile of any park. More park land scores higher.`,
    higherIsBetter: true,
    value: (m) => m.parkAcresNearby,
    format: (v) => `${Math.round(v).toLocaleString()} acres`,
    context: (m) => m.pctNearPark !== undefined ? `${pct(m.pctNearPark)} of residents live within ½ mile of a park` : null,
    source: 'Hamilton County CAGIS Parks and Green Spaces; 2020 Census blocks',
  },
  {
    id: 'food',
    labelKey: 'explorer.dim.food.label',
    label: 'Grocery access',
    descriptionKey: 'explorer.dim.food.description',
    description: 'Share of residents in areas where many households have no car and live over ½ mile from a supermarket.',
    methodology: () =>
      `Share of residents who live in census tracts that the U.S. Department of Agriculture's Food Access Research ` +
      `Atlas (2019) flags as low income, with at least 100 households that have no car and live more than ½ mile from ` +
      `a supermarket, supercenter or large grocery store. Tracts are apportioned to neighborhoods by where residents ` +
      `live. The figures are for 2019, so stores that opened or closed since then are not reflected. USDA's ` +
      `better-known 1-mile measure flags few tracts in a dense city, so it is shown alongside instead of scored. ` +
      `A lower share scores higher.` + NOT_RANKED,
    higherIsBetter: false,
    value: (m) => m.pctLowVehicleAccess,
    format: (v) => `${pct(v)} of residents`,
    short: pct,
    context: (m) => m.pctLowAccess !== undefined
      ? `${pct(m.pctLowAccess)} live in tracts flagged on USDA's 1-mile measure`
      : null,
    source: 'USDA Food Access Research Atlas 2019',
    tractVintage: '2010',
    notes: (n) => censusNotes(n, '2010', false),
  },
  {
    id: 'air',
    labelKey: 'explorer.dim.air.label',
    label: 'Air toxics',
    descriptionKey: 'explorer.dim.air.description',
    description: 'Estimated lifetime cancer risk from outdoor air toxics (EPA, 2019). Lower risk scores higher.',
    methodology: () =>
      `Estimated lifetime cancer risk from breathing outdoor air toxics, in cases per million people, from the U.S. ` +
      `Environmental Protection Agency's AirToxScreen for 2019, averaged over each neighborhood's residents. EPA has ` +
      `since published estimates for 2020, which this site has not switched to yet. These are model estimates, not ` +
      `measurements, and they do not reflect changes since 2019. Differences between Cincinnati neighborhoods are small (about 30 to 37 in a ` +
      `million), so the ranking separates neighborhoods more than the estimates do. Lower risk scores higher.` +
      NOT_RANKED,
    higherIsBetter: false,
    value: (m) => m.airCancerRisk,
    format: (v) => `${v.toFixed(1)} in a million`,
    short: (v) => v.toFixed(1),
    source: 'EPA AirToxScreen 2019',
    tractVintage: '2010',
    notes: (n) => censusNotes(n, '2010', false),
  },
  {
    id: 'flood',
    labelKey: 'explorer.dim.flood.label',
    label: 'Floodplain',
    descriptionKey: 'explorer.dim.flood.description',
    description: "Share of residents living in FEMA's 1%-annual-chance (“100-year”) floodplain.",
    methodology: () =>
      `Share of residents (2020 Census blocks) who live in a Special Flood Hazard Area on FEMA's current flood map ` +
      `for Hamilton County: land with at least a 1% chance of flooding in any year, where federally backed mortgages ` +
      `require flood insurance. Areas behind levees and the 0.2%-chance zone are not counted. Most neighborhoods ` +
      `have no residents in this zone and share the top score. The map is not a forecast, and homes outside it can ` +
      `flood. To check one property, use Address Lookup. Fewer residents in the floodplain scores higher.`,
    higherIsBetter: false,
    value: (m) => m.pctInFloodplain,
    format: (v) => (v === 0 ? 'No residents' : `${pct(v)} of residents`),
    short: pct,
    context: (m) => m.residentsInFloodplain
      ? `About ${m.residentsInFloodplain.toLocaleString()} residents in the 1% floodplain`
      : null,
    source: 'FEMA flood map for Hamilton County (via CAGIS); 2020 Census blocks',
  },
  {
    id: 'crime',
    labelKey: 'explorer.dim.crime.label',
    label: 'Reported crime',
    descriptionKey: 'explorer.dim.crime.description',
    description: 'Violent and property crimes reported to police in the past 12 months, per 1,000 residents.',
    methodology: ({ crimeThrough }) =>
      `Violent crimes (homicide, rape, robbery, aggravated assault, strangulation) and property crimes (burglary, ` +
      `vehicle theft, theft from vehicles, other theft) reported to the Cincinnati Police Department in the 12 months ` +
      `through ${crimeThrough ?? 'the latest weekly update'}, per 1,000 residents (2020 Census). Counted the way ` +
      `CPD's weekly reports count: each crime category on a police report counts once. The City's "Part 2" group of ` +
      `lesser offenses is left out; many of those are recorded when police stop or arrest someone, so their counts ` +
      `follow police activity. Reported crime is not the same as risk: not every crime is reported, and willingness ` +
      `to report differs between communities. Where far more people work, study or visit than live (Downtown, ` +
      `Over-the-Rhine, the West End, Clifton Heights–University Heights–Fairview, Corryville, Lower Price Hill & ` +
      `Queensgate and Camp Washington), a rate per resident overstates the risk to any one person. Neighborhood ` +
      `Profiles show each neighborhood's reports by type next to the city rate. Fewer reports per resident scores higher.`,
    higherIsBetter: false,
    value: (m) => m.crimePer1000,
    format: (v) => perK(v),
    short: (v) => v.toFixed(1),
    context: (m) => m.crimeOffenses !== undefined ? `${m.crimeOffenses.toLocaleString()} reported in 12 months` : null,
    source: 'Cincinnati Police Department, Reported Crime (Cincinnati Open Data t9kw-3jfx)',
    notes: (n) => [
      ...(DAYTIME_CENTERS.has(n.key)
        ? ['Far more people work, study or visit here than live here, so a rate per resident overstates the risk to any one person.']
        : []),
      ...smallRate(n),
    ],
  },
  {
    id: 'lots',
    labelKey: 'explorer.dim.lots.label',
    label: 'Lot clean-up cases',
    descriptionKey: 'explorer.dim.lots.description',
    description: 'City cases about tall grass, litter or dumping on private property in the past 3 years, per 1,000 residents.',
    methodology: () =>
      `Cases opened in the past 3 years under the City's Private Lot Abatement Program (Cincinnati Open Data ` +
      `pk9w-99n6), per 1,000 residents (2020 Census): mostly tall grass and weeds, litter and dumping on private ` +
      `property. Cases start from complaints and inspections, so they also reflect who reports problems and where ` +
      `inspectors look. Fewer cases per resident scores higher.`,
    higherIsBetter: false,
    value: (m) => m.lotCasesPer1000,
    format: (v) => perK(v),
    short: (v) => v.toFixed(1),
    context: (m) => m.lotCases !== undefined ? `${m.lotCases.toLocaleString()} cases in 3 years` : null,
    source: 'City of Cincinnati, Private Lot Abatement Program (Cincinnati Open Data pk9w-99n6)',
    notes: (n, m) => [...SHARED(m), ...smallRate(n)],
  },
  {
    id: 'permits',
    labelKey: 'explorer.dim.permits.label',
    label: 'Building permit trend',
    descriptionKey: 'explorer.dim.permits.description',
    description: 'Change in building permit applications: the last 3 years compared with the 3 years before.',
    methodology: () =>
      `Building permit applications filed with the City (Cincinnati Open Data uhjb-xac9) in the last 3 years, ` +
      `compared with the 3 years before, as a percent change. Growth scores higher. Permits measure activity, not ` +
      `outcomes: growth can mean owners reinvesting, new construction, or rising prices that make it harder for ` +
      `current residents to stay (see the Displacement tab). About one permit in ten has no neighborhood and is ` +
      `left out.`,
    higherIsBetter: true,
    value: (m) => m.permitChangePct,
    format: (v) => `${v > 0 ? '+' : ''}${Math.round(v)}%`,
    context: (m) => m.permitsRecent !== undefined && m.permitsPrior !== undefined
      ? `${m.permitsRecent.toLocaleString()} permits in the last 3 years; ${m.permitsPrior.toLocaleString()} in the 3 years before`
      : null,
    source: 'City of Cincinnati building permits (Cincinnati Open Data uhjb-xac9)',
    notes: (_n, m) => [
      ...SHARED(m),
      ...(m.permitsPrior !== undefined && m.permitsPrior < 50
        ? ['Few permits in the earlier period, so the percent change swings widely.']
        : []),
    ],
  },
];

export const DIMENSION_BY_ID = new Map(DIMENSIONS.map((d) => [d.id, d]));

/** Whether a neighborhood is ranked on a measure (census-tract measures skip poorly fitting tracts). */
export function rankedOn(def: DimensionDef, n: Neighborhood | undefined): boolean {
  return !def.tractVintage || !n || tractFiguresFit(n, def.tractVintage);
}

/** Whether a larger value scores higher, for this dimension and the user's income choice. */
export function higherIsBetter(def: DimensionDef, incomeSub?: 'higher' | 'lower'): boolean {
  return def.id === 'income' ? incomeSub !== 'lower' : def.higherIsBetter;
}
