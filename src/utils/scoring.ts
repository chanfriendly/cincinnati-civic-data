/**
 * Min–max scaling, used by the Displacement tab's pressure index.
 *
 * The Neighborhood Explorer does not use this: it ranks neighborhoods instead
 * (see tabs/NeighborhoodExplorer/scoring.ts), because one extreme value, such
 * as a small neighborhood with a large park, squeezes every other
 * neighborhood into a narrow band of min–max scores.
 */

/**
 * Scale a value to 0–100 between the smallest and largest of allValues.
 * higherIsBetter: true = the largest value scores 100.
 * Returns null for a missing value or when no values are available.
 */
export function normalize(
  value: number | undefined,
  allValues: (number | undefined)[],
  higherIsBetter: boolean
): number | null {
  if (value === undefined || value === null || isNaN(value)) return null;
  const valid = allValues.filter((v): v is number => v !== undefined && v !== null && !isNaN(v));
  if (valid.length === 0) return null;
  const min = Math.min(...valid);
  const max = Math.max(...valid);
  if (max === min) return 50; // all same → neutral
  const normalized = (value - min) / (max - min);
  return Math.round((higherIsBetter ? normalized : 1 - normalized) * 100);
}
