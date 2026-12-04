/**
 * Explorer scores.
 *
 * Each measure scores a neighborhood by rank: the share of the other
 * neighborhoods that it does as well as or better than. 80 means "as good as
 * or better than 80% of the others on this measure". The overall score is the
 * average of the chosen measures' scores, weighted by the user's stars.
 *
 * Why rank instead of scaling between the lowest and highest value (min–max):
 * one extreme value squeezes everyone else. With min–max, Linwood's 737 park
 * acres per 1,000 residents put 49 of 50 neighborhoods between 0 and 4 on
 * parks, and Camp Washington's crime rate put most neighborhoods in a narrow
 * band. Ranking is how the CDC's Social Vulnerability Index combines
 * measures, for the same reason. The cost: ranks show order, not the size of
 * a difference, so the breakdown always shows the measured values too.
 */

import type { Dimension, DimensionId, NeighborhoodRawMetrics, NeighborhoodScore } from '../../types';
import { NEIGHBORHOODS } from '../../data/neighborhoods';
import { DIMENSIONS, DIMENSION_BY_ID, higherIsBetter, rankedOn, type DimensionDef } from './dimensions';

const BY_KEY = new Map(NEIGHBORHOODS.map((n) => [n.key, n]));

/** Values of a measure that take part in the ranking (finite, and the neighborhood is ranked on it). */
function rankedValues(rows: Map<string, NeighborhoodRawMetrics>, def: DimensionDef): number[] {
  const out: number[] = [];
  for (const [key, m] of rows) {
    const v = def.value(m);
    if (v !== undefined && Number.isFinite(v) && rankedOn(def, BY_KEY.get(key))) out.push(v);
  }
  return out;
}

/** Share (0–100) of the other values that `value` is as good as or better than. */
export function rankScore(value: number | undefined, all: number[], higher: boolean): number | null {
  if (value === undefined || !Number.isFinite(value) || all.length < 2) return null;
  let notBetter = -1; // don't count the neighborhood itself
  for (const v of all) if (higher ? v <= value : v >= value) notBetter++;
  return Math.round((100 * notBetter) / (all.length - 1));
}

/** Smallest and largest ranked value of each measure, for "city range" in the breakdown. */
export function valueRanges(rows: Map<string, NeighborhoodRawMetrics>): Map<DimensionId, [number, number]> {
  const out = new Map<DimensionId, [number, number]>();
  for (const def of DIMENSIONS) {
    const vals = rankedValues(rows, def);
    if (vals.length) out.set(def.id, [Math.min(...vals), Math.max(...vals)]);
  }
  return out;
}

export function computeScores(rows: Map<string, NeighborhoodRawMetrics>, dimensions: Dimension[]): NeighborhoodScore[] {
  const enabled = dimensions.filter((d) => d.enabled);
  const values = new Map<DimensionId, number[]>();
  for (const d of enabled) {
    const def = DIMENSION_BY_ID.get(d.id)!;
    values.set(d.id, rankedValues(rows, def));
  }

  const scores = NEIGHBORHOODS.map((n): NeighborhoodScore => {
    const metrics = rows.get(n.key) ?? {};
    const dimensionScores = Object.fromEntries(DIMENSIONS.map((d) => [d.id, null])) as Record<DimensionId, number | null>;
    let sum = 0, weights = 0, missing = false;
    for (const d of enabled) {
      const def = DIMENSION_BY_ID.get(d.id)!;
      const s = rankedOn(def, n)
        ? rankScore(def.value(metrics), values.get(d.id)!, higherIsBetter(def, d.incomeSub))
        : null;
      dimensionScores[d.id] = s;
      if (s === null) missing = true;
      else { sum += s * d.weight; weights += d.weight; }
    }
    return {
      key: n.key,
      name: n.name,
      compositeScore: weights > 0 ? Math.round(sum / weights) : 0,
      dimensionScores,
      rawMetrics: metrics,
      hasInsufficientData: enabled.length > 0 && missing,
    };
  });

  return scores.sort((a, b) =>
    Number(a.hasInsufficientData) - Number(b.hasInsufficientData)
    || b.compositeScore - a.compositeScore
    || a.name.localeCompare(b.name));
}
