/**
 * Canonical Cincinnati neighborhoods — the City's 50 Statistical Neighborhood
 * Approximations (SNAs, 2020).
 *
 * Every neighborhood picker, every data file in public/data and every query to
 * the City's open data portal goes through this module, so a neighborhood is
 * spelled one way everywhere.
 *
 * Why this exists: City datasets spell neighborhoods differently. The police
 * data uses the SNA names ("Mt. Adams", "Lower Price Hill_Queensgate"), the
 * 311 / permit / fire / code-enforcement data uses an older departmental list
 * ("MT. ADAMS", "LOWER PRICE HILL", "QUEENSGATE", "VILLAGES AT ROLL HILL"),
 * GCWW uses "MOUNT ADAMS", and tax abatements use "Mount Adams" and "OTR".
 * Matching on one spelling silently returned zero records for the others.
 *
 * The table lives in neighborhoods.json so the Python build scripts
 * (scripts/sna_common.py) read exactly the same names and labels.
 */
import table from './neighborhoods.json';

/** Census vintage of the tracts a figure comes from (ACS uses 2020 tracts; older sources 2010). */
export type CensusVintage = '2020' | '2010';

/**
 * How well census-tract figures describe a neighborhood (written by
 * scripts/build_crosswalk.py from the tract crosswalk).
 */
export interface TractShare {
  /**
   * Of the residents of the tracts this neighborhood's figures come from
   * (weighted by where its own residents live), the percentage who live here.
   */
  share: number;
  /** Where most of the others live: a neighborhood key, 'outside' the city, or null at 100. */
  mostly: string | null;
  /** Tracts holding at least 1% of this neighborhood's residents. */
  tracts: number;
}

export interface Neighborhood {
  /** Stable key used by every file in public/data (lowercase letters/digits of the SNA name). */
  key: string;
  /** Display name. */
  name: string;
  /** Official SNA name (also the police datasets' `snaneighborhood` value). */
  sna: string;
  snaNumber: number;
  /** 2020 census population of the blocks inside the SNA. */
  population2020: number;
  /** Upper-case spellings City datasets use for this place. */
  labels: string[];
  /** Plain-language caveat about how this area is defined, if any. */
  note?: string;
  /**
   * Set when the City's departmental datasets (311, permits, fire, code
   * enforcement, food safety) only publish a label that combines this
   * neighborhood with another one.
   */
  sharedDeptLabel?: string;
  tractShare: Record<CensusVintage, TractShare>;
}

export const NEIGHBORHOODS: Neighborhood[] = (table.neighborhoods as Neighborhood[])
  .slice()
  .sort((a, b) => a.name.localeCompare(b.name));

export const NEIGHBORHOOD_NAMES: string[] = NEIGHBORHOODS.map((n) => n.name);

/** Lowercase letters and digits only — must match sna_key() in scripts/sna_common.py. */
export function neighborhoodKey(label: string | null | undefined): string {
  return (label ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const BY_LABEL = new Map<string, Neighborhood[]>();
for (const n of NEIGHBORHOODS) {
  for (const label of [n.key, n.name, n.sna, ...n.labels]) {
    const k = neighborhoodKey(label);
    const list = BY_LABEL.get(k) ?? [];
    if (!list.includes(n)) list.push(n);
    BY_LABEL.set(k, list);
  }
}

/**
 * Resolve any spelling (key, display name, SNA name, dataset label) to a
 * neighborhood. Returns undefined for labels that are not a single Cincinnati
 * neighborhood (e.g. "N/A", suburbs, or a combined label).
 */
export function getNeighborhood(label: string | null | undefined): Neighborhood | undefined {
  const matches = BY_LABEL.get(neighborhoodKey(label));
  return matches && matches.length === 1 ? matches[0] : undefined;
}

/** Every neighborhood a dataset label refers to (two for combined labels). */
export function neighborhoodsForLabel(label: string | null | undefined): Neighborhood[] {
  return BY_LABEL.get(neighborhoodKey(label)) ?? [];
}

/**
 * Every neighborhood a label names, including labels that join two names with
 * a hyphen ("Hyde Park - Oakley" gives both), as the residential tax
 * abatement data does for parcels on a community-council boundary. Callers
 * count such a record for each neighborhood named.
 */
export function neighborhoodsForJointLabel(label: string | null | undefined): Neighborhood[] {
  const whole = neighborhoodsForLabel(label);
  if (whole.length || !label) return whole;
  return Array.from(new Set(label.split(/\s*-\s*/).flatMap((part) => neighborhoodsForLabel(part))));
}

/** Key for any spelling, falling back to the stripped label itself. */
export function resolveNeighborhoodKey(label: string | null | undefined): string {
  return getNeighborhood(label)?.key ?? neighborhoodKey(label);
}

function soqlString(s: string): string {
  return `'${s.replace(/'/g, "''")}'`;
}

/**
 * SoQL condition matching every spelling of a neighborhood in `field`,
 * e.g. upper(neighborhood) IN ('MT. ADAMS','MOUNT ADAMS','MT ADAMS').
 * Works for any City dataset regardless of which naming scheme it uses.
 */
export function soqlIn(field: string, n: Neighborhood): string {
  const labels = Array.from(new Set([n.sna, n.name, ...n.labels].map((l) => l.toUpperCase())));
  return `upper(${field}) IN (${labels.map(soqlString).join(',')})`;
}

/**
 * Population to use as the denominator for a rate built from a City
 * department dataset: when the department combines two neighborhoods into
 * one label, the rate has to use both neighborhoods' residents.
 */
export function deptPopulation(n: Neighborhood): number {
  if (!n.sharedDeptLabel) return n.population2020;
  return NEIGHBORHOODS
    .filter((m) => m.sharedDeptLabel === n.sharedDeptLabel)
    .reduce((sum, m) => sum + m.population2020, 0);
}

/** Total 2020 population of the 50 neighborhoods (the city). */
export const CITY_POPULATION_2020 = NEIGHBORHOODS.reduce((s, n) => s + n.population2020, 0);

/**
 * Neighborhoods where far more people work, study or visit each day than
 * live there. A rate per resident (reported crime, for example) overstates
 * the risk to any one person in these places.
 */
export const DAYTIME_CENTERS: ReadonlySet<string> = new Set([
  'downtown', 'overtherhine', 'cuf', 'corryville', 'lowerpricehillqueensgate', 'campwashington', 'westend',
]);

/**
 * Below this many residents, a handful of records moves a per-resident rate a
 * lot, and survey (ACS) estimates have wide margins of error.
 */
export const SMALL_POPULATION = 2000;

/**
 * Below this tract share, a neighborhood's census-tract figures mostly
 * describe people who live somewhere else, so they are not ranked or compared
 * as the neighborhood's own. On 2020 tracts that is California (87% of its
 * tract's residents live outside the city), Linwood, English Woods, South
 * Cumminsville, Paddock Hills, Columbia-Tusculum and East Westwood.
 */
export const TRACT_SHARE_MIN = 50;

/** Whether census-tract figures of this vintage describe the neighborhood well enough to rank. */
export function tractFiguresFit(n: Neighborhood, vintage: CensusVintage): boolean {
  return n.tractShare[vintage].share >= TRACT_SHARE_MIN;
}

/**
 * Plain-language caveat for a neighborhood whose census-tract figures mostly
 * describe people who live elsewhere; null when the figures fit.
 */
export function tractShareNote(n: Neighborhood, vintage: CensusVintage): string | null {
  const t = n.tractShare[vintage];
  if (t.share >= TRACT_SHARE_MIN) return null;
  const one = t.tracts <= 1;
  const tracts = one ? 'a census tract' : 'census tracts';
  const whose = one ? "that tract's" : "those tracts'";
  const where = t.mostly === 'outside' || !t.mostly
    ? `${one ? 'that extends' : 'that extend'} outside the city`
    : `it shares mainly with ${getNeighborhood(t.mostly)?.name ?? 'a neighboring area'}`;
  return `Census figures for ${n.name} come from ${tracts} ${where}; only ${t.share}% of ${whose} residents ` +
    `live in ${n.name}. Read them as describing the wider area, not ${n.name} alone.`;
}
