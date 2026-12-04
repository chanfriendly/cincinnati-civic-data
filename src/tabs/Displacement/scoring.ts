/**
 * Scores for the Displacement Index.
 *
 * Every measure becomes a percentile among the neighborhoods that have it:
 * 0 is the lowest value, 100 the highest, 50 the middle neighborhood, and
 * neighborhoods with the same value share the average of their places. Each
 * axis averages its measures' percentiles and is then ranked again, so a
 * score above 50 means the neighborhood sits above the middle neighborhood
 * (the median) on that axis, which is what the page says it does.
 *
 * The earlier version scaled each measure between the smallest and largest
 * value (min–max), so one extreme neighborhood squeezed every other one
 * toward 0, and the "above 50" split did not match the median the page
 * described.
 */

/** Percentile (0–100) of each value among all of them; ties share their average place. */
export function percentileRanks(values: Map<string, number>): Map<string, number> {
  const entries = [...values.entries()].filter(([, v]) => Number.isFinite(v));
  const out = new Map<string, number>();
  const n = entries.length;
  if (n === 0) return out;
  if (n === 1) {
    out.set(entries[0][0], 50);
    return out;
  }
  for (const [key, v] of entries) {
    let below = 0;
    let equal = 0;
    for (const [, x] of entries) {
      if (x < v) below++;
      else if (x === v) equal++;
    }
    out.set(key, Math.round(((below + (equal - 1) / 2) / (n - 1)) * 100));
  }
  return out;
}

/**
 * One axis score per neighborhood: the average of its measures' percentiles,
 * ranked again. A neighborhood needs at least `minParts` of the measures.
 */
export function axisScores(
  parts: Map<string, number>[],
  keys: string[],
  minParts: number,
): Map<string, number> {
  const avg = new Map<string, number>();
  for (const key of keys) {
    const got = parts.map((p) => p.get(key)).filter((v): v is number => v !== undefined);
    if (got.length >= minParts && got.length > 0) {
      avg.set(key, got.reduce((a, b) => a + b, 0) / got.length);
    }
  }
  return percentileRanks(avg);
}

/** Building permits needed in the earlier three years before a change is computed. */
export const MIN_PRIOR_PERMITS = 20;

/** Percentage change from `prior` to `recent`, or null when `prior` is too small to compare. */
export function permitChange(recent: number, prior: number): number | null {
  if (prior < MIN_PRIOR_PERMITS) return null;
  return ((recent - prior) / prior) * 100;
}
