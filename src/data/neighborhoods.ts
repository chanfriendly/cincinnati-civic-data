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
