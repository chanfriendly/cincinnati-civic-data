/**
 * The figures behind the life expectancy story: CDC's estimate for each
 * neighborhood, its likely range, and household income in the same years.
 * The story's sentences are worked out from these, so they can't drift apart.
 */

import incomeFile from '../../../public/data/neighborhood_income_2015.json';
import cityMap from '../../data/cityMap.json';
import { NEIGHBORHOODS } from '../../data/neighborhoods';
import { MEASURES } from '../../facts/measures';

export interface Life {
  key: string;
  name: string;
  years: number;
  range: [number, number];
  /** Median household income, 2011 through 2015. */
  income: number;
  /** The middle of the neighborhood on the drawn map. */
  mid: [number, number];
}

const measure = MEASURES.find((m) => m.id === 'life')!;
const incomes = incomeFile.neighborhoods as Record<string, number>;
const drawn = cityMap.neighborhoods as unknown as Record<string, { mid: [number, number] }>;

/** Every neighborhood with a figure, shortest life expectancy first. */
export const LIVES: Life[] = NEIGHBORHOODS.flatMap((n) => {
  const years = measure.values[n.key], range = measure.ranges?.[n.key];
  if (years == null || !range) return [];
  return [{ key: n.key, name: n.name, years, range: range as [number, number], income: incomes[n.key], mid: drawn[n.key].mid }];
}).sort((a, b) => a.years - b.years);

export const CITY = measure.city as number;
export const lifeOf = (key: string | null) => LIVES.find((l) => l.key === key);

const mean = (of: Life[]) => of.reduce((t, l) => t + l.years, 0) / of.length;
const byIncome = [...LIVES].sort((a, b) => a.income - b.income);

/** How many neighborhoods make up "the lowest" and "the highest" incomes. */
export const THIRD = Math.round(LIVES.length / 3);
export const LOW_INCOME_YEARS = Math.round(mean(byIncome.slice(0, THIRD)));
export const HIGH_INCOME_YEARS = Math.round(mean(byIncome.slice(-THIRD)));
