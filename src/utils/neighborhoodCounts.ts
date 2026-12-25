/** Turning a City file's counts by neighborhood label into counts for the 50 neighborhoods. */

import { NEIGHBORHOODS, neighborhoodsForLabel, type Neighborhood } from '../data/neighborhoods';
import { num } from './soql';

interface LabelCount { label?: string | null; n?: string }

interface GroupCount {
  count: number;
  /** Residents of every neighborhood the label covers (2020 Census). */
  population: number;
  /** The City's label when it covers more than one neighborhood. */
  sharedLabel?: string;
}

/**
 * Labels for the same place are added together ("LOWER PRICE HILL" +
 * "QUEENSGATE"). A label that covers two neighborhoods ("NORTH AVONDALE -
 * PADDOCK HILLS") gives both the combined count and population. Every
 * neighborhood gets an entry, so one with no records counts 0 rather than
 * going missing.
 */
export function countByNeighborhood(rows: LabelCount[]): Map<string, GroupCount> {
  type Group = { members: Set<string>; count: number; labels: Set<string> };
  let groups: Group[] = NEIGHBORHOODS.map((n) => ({ members: new Set([n.key]), count: 0, labels: new Set<string>() }));
  for (const r of rows) {
    const members = neighborhoodsForLabel(r.label);
    if (members.length === 0) continue; // "N/A", blank, outside the city
    const keys = new Set(members.map((m) => m.key));
    const touching = groups.filter((g) => [...g.members].some((k) => keys.has(k)));
    const merged: Group = { members: new Set(keys), count: num(r.n), labels: new Set(members.length > 1 ? [String(r.label)] : []) };
    for (const g of touching) {
      g.members.forEach((k) => merged.members.add(k));
      g.labels.forEach((l) => merged.labels.add(l));
      merged.count += g.count;
    }
    groups = groups.filter((g) => !touching.includes(g)).concat(merged);
  }
  const byKey = new Map(NEIGHBORHOODS.map((n) => [n.key, n]));
  const out = new Map<string, GroupCount>();
  for (const g of groups) {
    const members = [...g.members].map((k) => byKey.get(k)).filter((n): n is Neighborhood => !!n);
    const population = members.reduce((s, n) => s + n.population2020, 0);
    const sharedLabel = members.length > 1 ? ([...g.labels][0] ?? members.map((n) => n.name).join(' - ')) : undefined;
    for (const n of members) out.set(n.key, { count: g.count, population, sharedLabel });
  }
  return out;
}
