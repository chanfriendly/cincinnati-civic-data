/**
 * What the three police pages share: years, residents by race, and a notice
 * for when the City's file answers but has nothing in it.
 */

import { useRef } from 'react';
import acs from '../../../public/data/neighborhood_acs.json';
import { dayOf, localDay, soqlDateRange } from '../../utils/soql';

/** Today, YYYY-MM-DD, in the visitor's time zone. */
export const TODAY = localDay(new Date());
export const CURRENT_YEAR = new Date().getFullYear();

/** Calendar years from `first` through this year, newest first. */
export const yearsSince = (first: number) => Array.from({ length: CURRENT_YEAR - first + 1 }, (_, i) => CURRENT_YEAR - i);

/**
 * SoQL condition for one calendar year of a timestamp field, never later
 * than today. Some police records carry impossible future dates (2029,
 * 2330); capping at today keeps them out of every count.
 */
export const yearWhere = (field: string, year: number) =>
  soqlDateRange(field, `${year}-01-01`, year >= CURRENT_YEAR ? TODAY : `${year}-12-31`);

/** SoQL condition for `field` from `firstDay` through today. */
export const throughToday = (field: string, firstDay: string) => soqlDateRange(field, firstDay, TODAY);

/** `n` as a share of `d`, in percent. */
export const share = (n: number, d: number) => (d > 0 ? (n / d) * 100 : 0);

/**
 * True when `year` is only partly covered: it is this year, or the file's last
 * record (`latest`, YYYY-MM-DD) falls inside it before December 31. The City's
 * files sometimes stop updating, so a past year is not always complete.
 */
export function isPartial(year: number, latest?: string | null): boolean {
  if (year >= CURRENT_YEAR) return true;
  return !!latest && latest >= `${year}-01-01` && latest < `${year}-12-31`;
}

/** "2026, up to Dec 8" when the records stop before the year does, otherwise "2026". */
export const yearWords = (year: number, latest: string | null) =>
  latest?.startsWith(String(year)) && isPartial(year, latest) ? `${year}, up to ${dayOf(latest)}` : String(year);

/** For a chart with a column for each year: "to Dec 8" under the one the records don't finish. */
export const unfinishedIn = (years: number[], latest: string | null): Record<string, string> =>
  Object.fromEntries(years.flatMap((y) => (latest?.startsWith(String(y)) && isPartial(y, latest) ? [[y, `to ${dayOf(latest)}`]] : [])));

/**
 * Residents by race and ethnicity, as the Census Bureau publishes them for
 * Cincinnati (ACS 5-year, table B03002). Adding up the 50 neighborhoods
 * comes close, but shifts the rates slightly. Black, white and Asian mean one
 * race and not Hispanic.
 */
export const RESIDENTS = {
  total: acs.city.raceTotal,
  black: acs.city.popBlack,
  white: acs.city.popWhiteNH,
  hispanic: acs.city.popHispanic,
  asian: acs.city.popAsian,
  years: `${acs.meta.year - 4} to ${acs.meta.year}`,
};

/** The last answer, kept on screen while the next one is on its way. It has to carry its own year. */
export function useLast<T>(value: T | null): T | null {
  const last = useRef(value);
  if (value !== null) last.current = value;
  return value ?? last.current;
}

export function YearPicker({ id, label, years, value, onChange, all }: {
  id: string;
  label: string;
  years: number[];
  /** A year, or 0 for every year when `all` names that choice. */
  value: number;
  onChange: (year: number) => void;
  all?: string;
}) {
  return (
    <div className="year-picker">
      <label htmlFor={id} className="picker-place">{label}</label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(Number(e.target.value))}>
        {all && <option value={0}>{all}</option>}
        {years.map((y) => <option key={y} value={y}>{y === CURRENT_YEAR ? `${y}, so far` : y}</option>)}
      </select>
    </div>
  );
}

/**
 * In place of figures when the City's file answers but holds nothing usable.
 * An empty file must never read as "no stops" or "no force".
 */
export function Gap({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="trouble gap" role="status">
      <p><strong>{title}</strong></p>
      {children}
    </div>
  );
}
