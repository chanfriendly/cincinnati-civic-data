/** Turning numbers into words, the same way everywhere on the 2.0 pages. */

import type { Compare } from './types';

export function pct(v: number): string {
  if (v > 0 && v < 1) return 'under 1%';
  if (v > 99 && v < 100) return 'over 99%';
  return `${Math.round(v)}%`;
}

/** The same share as the first word of a sentence: "Over 99%". */
export const pctFirst = (v: number) => pct(v).replace(/^[a-z]/, (c) => c.toUpperCase());

/** Rent to the nearest $10; survey figures are not good to the dollar. */
export const rentMoney = (v: number) => `$${(Math.round(v / 10) * 10).toLocaleString('en-US')}`;

/** Income to the nearest $1,000. The survey's top bracket is $200,000 or more. */
export const incomeMoney = (v: number) =>
  v >= 200_000 ? '$200,000 or more' : `$${(Math.round(v / 1000) * 1000).toLocaleString('en-US')}`;

export const count = (v: number) => Math.round(v).toLocaleString('en-US');

/** A count said out loud: 549 is "about 550", 6,712 is "about 6,700", 34 is "about 34". */
export function roughly(v: number): string {
  const step = v >= 10_000 ? 1000 : v >= 1000 ? 100 : v >= 100 ? 10 : 1;
  return count(Math.round(v / step) * step);
}

/** A rate for a sentence or a chart: "1,203", "8.6", "fewer than 1", "0". */
export const rate = (v: number) => (v >= 9.95 ? count(v) : v >= 1 ? v.toFixed(1) : v > 0 ? 'fewer than 1' : '0');

/** The same rate for a table, where every row needs a number. */
export const exactRate = (v: number) => (v >= 9.95 ? count(v) : v >= 0.1 ? v.toFixed(1) : v > 0 ? v.toFixed(2) : '0');

/** A rate as a whole number, for sentences: 12.1 is "12", 0.4 is "fewer than 1". */
export const whole = (v: number) => (v < 1 ? 'fewer than 1' : count(v));

/** "a, b and c" */
export function list(items: string[]): string {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const FRACTIONS: Array<[number, string]> = [
  [10, '1 in 10'], [20, '1 in 5'], [25, '1 in 4'], [30, '3 in 10'], [33.3, '1 in 3'], [40, '4 in 10'],
  [50, 'half'], [60, '6 in 10'], [66.7, '2 in 3'], [70, '7 in 10'], [75, '3 in 4'], [80, '8 in 10'], [90, '9 in 10'],
];

/**
 * The subject and verb of a sentence about a share:
 *   shareOf(60.2, 'renters here', 'pays', 'pay')  → "About 6 in 10 renters here (60%) pay"
 *   shareOf(24.9, 'adults here', 'has', 'have')   → "About 1 in 4 adults here (25%) has"
 *   shareOf(56, 'homes here', 'is', 'are')        → "About 56% of homes here are"
 */
export function shareOf(p: number, noun: string, one: string, many: string): string {
  if (p <= 0) return `Almost no ${noun} ${many}`;
  if (p < 1) return `Fewer than 1 in 100 ${noun} ${many}`;
  if (p >= 99) return `Nearly all ${noun} ${many}`;
  const near = FRACTIONS.reduce((a, b) => (Math.abs(b[0] - p) < Math.abs(a[0] - p) ? b : a));
  if (Math.abs(near[0] - p) > Math.min(1.7, Math.max(0.8, near[0] * 0.06))) return `About ${pct(p)} of ${noun} ${many}`;
  if (near[1] === 'half') return `About half of ${noun} (${pct(p)}) ${many}`;
  return `About ${near[1]} ${noun} (${pct(p)}) ${near[1].startsWith('1 ') ? one : many}`;
}

/** "In the city it is 50%." and its variations. */
export function againstCity(compare: Compare, city: string, mine?: string): string {
  if (mine === city) return 'It is the same in the city as a whole.';
  if (compare === 'same') return `That is close to the city’s ${city}.`;
  if (compare === 'unclear') return `In the city it is ${city}. This figure is too uncertain to say the two differ.`;
  return `In the city it is ${city}.`;
}

/** A small number as a word, the way a sentence says it. */
const NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
export const inWords = (n: number) => NUMBERS[Math.round(n)] ?? count(Math.round(n));
