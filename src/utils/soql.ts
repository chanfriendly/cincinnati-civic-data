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

/** "12.3" for rates ≥ 1, "0.42" below 1, "—" for null. */
export function fmtRate(r: number | null): string {
  if (r == null) return '—';
  return r >= 1 ? r.toFixed(1) : r.toFixed(2);
}

/** "Mar 4, 2026" for a YYYY-MM-DD day. */
export function fmtDay(day: string): string {
  const d = new Date(`${day}T12:00:00`);
  return Number.isNaN(d.getTime())
    ? day
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
