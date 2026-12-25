/**
 * Small helpers for building Socrata (SoQL) queries safely.
 */

/** A date as YYYY-MM-DD in the visitor's time zone. */
export function localDay(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The string if it is a calendar day in YYYY-MM-DD form, otherwise null. */
export function isoDay(s: string | null | undefined): string | null {
  return s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) ? s : null;
}

/**
 * SoQL condition for a timestamp field falling on any day from `start` to
 * `end`, both included. (Comparing to a bare date would stop at midnight at
 * the start of `end` and drop that whole day.)
 */
export function soqlDateRange(field: string, start: string, end: string): string {
  return `${field} >= '${start}T00:00:00' AND ${field} <= '${end}T23:59:59'`;
}

/**
 * The first row for each key, in order. Some City files repeat a record word
 * for word (Code Enforcement, cncm-znd6, lists some cases several times), so
 * lists and counts of cases go through this. Rows without a key are kept.
 */
export function uniqueBy<T>(rows: T[], key: (r: T) => string | null | undefined): T[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = key(r);
    if (!k) return true;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** A SODA aggregate value (always a string or missing) as a number; 0 if missing. */
export function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

/** Rate per 1,000 people, or null without a population. */
export function per1000(count: number, population: number): number | null {
  return population > 0 ? (count / population) * 1000 : null;
}

/** "Mar 4, 2026" for a YYYY-MM-DD day. */
export function fmtDay(day: string): string {
  const d = new Date(`${day}T12:00:00`);
  return Number.isNaN(d.getTime())
    ? day
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** "Mar 4", for a sentence that already names the year. */
export const dayOf = (day: string) => fmtDay(day).replace(/, \d{4}$/, '');

/** "March 2026" for a day or a month, YYYY-MM-DD or YYYY-MM. */
export const monthOf = (day: string) =>
  new Date(`${day.slice(0, 7)}-15T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/** "mid-March 2026": for a count that stops some days before its file was updated. */
export function partOfMonth(day: string): string {
  const d = Number(day.slice(8));
  return `${d <= 10 ? 'early ' : d <= 20 ? 'mid-' : 'late '}${monthOf(day)}`;
}
