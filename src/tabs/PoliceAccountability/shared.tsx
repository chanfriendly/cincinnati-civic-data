/**
 * Shared pieces for the Police tab: year handling, the city's population by
 * race (the baseline for stop rates) and small display components.
 */

import { useEffect, useState } from 'react';
import { C } from '../../components/ui/DesignAtoms';
import { fetchNeighborhoodRacialEquityStats } from '../../utils/api';
import { soqlDateRange, localDay } from '../../utils/soql';

/** Today, YYYY-MM-DD, in the visitor's time zone. */
export const TODAY = localDay(new Date());
export const CURRENT_YEAR = new Date().getFullYear();

/** Calendar years from `first` through this year, newest first. */
export function yearsSince(first: number): number[] {
  const out: number[] = [];
  for (let y = CURRENT_YEAR; y >= first; y--) out.push(y);
  return out;
}

/**
 * SoQL condition for one calendar year of a timestamp field, never later
 * than today. Some police records carry impossible future dates (2029,
 * 2330); capping at today keeps them out of every count.
 */
export function yearWhere(field: string, year: number): string {
  return soqlDateRange(field, `${year}-01-01`, year >= CURRENT_YEAR ? TODAY : `${year}-12-31`);
}

/** SoQL condition for `field` from `firstDay` through today. */
export function throughToday(field: string, firstDay: string): string {
  return soqlDateRange(field, firstDay, TODAY);
}

export function pct(n: number, d: number): number {
  return d > 0 ? (n / d) * 100 : 0;
}

export function fmtPct(p: number): string {
  if (p > 0 && p < 1) return '<1%';
  return `${Math.round(p)}%`;
}

/** "Sep 7, 2026" from a SODA timestamp. */
export function fmtTimestamp(ts: string | undefined): string | null {
  if (!ts) return null;
  const d = new Date(ts.slice(0, 10) + 'T12:00:00');
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * True when `year` is only partly covered: it is this year, or the file's last
 * record (`latest`, a SODA timestamp) falls inside it before December 31. The
 * City's files sometimes stop updating, so a past year is not always complete.
 */
export function isPartialYear(year: number, latest?: string): boolean {
  if (year >= CURRENT_YEAR) return true;
  const day = latest?.slice(0, 10);
  return !!day && day >= `${year}-01-01` && day < `${year}-12-31`;
}

/** "through Dec 8, 2026" for a partly covered year, otherwise "in 2025". */
export function yearNote(year: number, latest?: string): string {
  const day = fmtTimestamp(latest);
  return day && isPartialYear(year, latest) ? `through ${day}` : `in ${year}`;
}

/** For running text: "2025", "2026 so far" or "2026 (records end Dec 8, 2026)". */
export function yearPhrase(year: number, latest?: string): string {
  if (year >= CURRENT_YEAR) return `${year} so far`;
  return isPartialYear(year, latest) ? `${year} (records end ${fmtTimestamp(latest)})` : String(year);
}

// ── City population by race ─────────────────────────────────────────────────

export interface CityPopulation {
  total: number;
  /** Black alone, not Hispanic. */
  black: number;
  /** White alone, not Hispanic. */
  white: number;
  /** Hispanic or Latino, any race. */
  hispanic: number;
  /** Asian alone, not Hispanic. */
  asian: number;
  /** e.g. "2020–2024" */
  period: string | null;
}

/**
 * The city's population by race and ethnicity: the sum over the 50
 * neighborhoods of the ACS 5-year estimates in neighborhood_racial_equity.json
 * (census table B03002), so it matches every other race figure on the site.
 */
export function useCityPopulation(): CityPopulation | null {
  const [pop, setPop] = useState<CityPopulation | null>(null);
  useEffect(() => {
    let live = true;
    fetchNeighborhoodRacialEquityStats()
      .then((map) => {
        if (!live || map.size === 0) return;
        const sum = { total: 0, black: 0, white: 0, hispanic: 0, asian: 0 };
        let year: string | undefined;
        for (const s of map.values()) {
          sum.total += s.totalPop ?? 0;
          sum.black += s.popBlack ?? 0;
          sum.white += s.popWhiteNH ?? 0;
          sum.hispanic += s.popHispanic ?? 0;
          sum.asian += s.popAsian ?? 0;
          year = year ?? s.dataYear;
        }
        const y = Number(year);
        setPop({ ...sum, period: Number.isFinite(y) && y > 2000 ? `${y - 4}–${y}` : null });
      })
      .catch(() => { /* the stops card shows counts without rates */ });
    return () => { live = false; };
  }, []);
  return pop;
}

// ── Display pieces ──────────────────────────────────────────────────────────

const selectStyle: React.CSSProperties = {
  background: C.paper,
  color: C.ink,
  border: `1px solid ${C.rule}`,
  fontSize: 14,
  padding: '6px 12px',
  borderRadius: 6,
  cursor: 'pointer',
};

export function YearSelect({ id, label, years, value, onChange, allLabel }: {
  id: string;
  label: string;
  years: number[];
  /** A year, or 0 for "all years" when `allLabel` is given. */
  value: number;
  onChange: (year: number) => void;
  allLabel?: string;
}) {
  return (
    <div className="page-paper rounded-md p-4 flex flex-wrap items-center gap-3 text-[13px]" style={{ color: C.muted }}>
      <label htmlFor={id} className="smallcaps">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} style={selectStyle}>
        {allLabel && <option value={0}>{allLabel}</option>}
        {years.map((y) => (
          <option key={y} value={y}>{y === CURRENT_YEAR ? `${y} (so far)` : y}</option>
        ))}
      </select>
    </div>
  );
}

export function Tile({ label, value, note }: { label: string; value: string; note?: React.ReactNode }) {
  return (
    <div className="rounded-md p-3" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
      <div className="smallcaps mb-1" style={{ color: C.muted }}>{label}</div>
      <div className="serif tnum font-medium" style={{ fontSize: 26, color: C.ink, lineHeight: 1.1 }}>{value}</div>
      {note && <div className="text-[11px] mt-1" style={{ color: C.muted }}>{note}</div>}
    </div>
  );
}

/** Labelled horizontal bars, longest first as given. */
export function HBars({ items, color, valueLabel }: {
  items: { label: string; value: number; note?: string }[];
  color: string;
  valueLabel?: (v: number) => string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="space-y-2">
      {items.map((i) => (
        <div key={i.label}>
          <div className="flex justify-between gap-3 text-[12px] mb-0.5">
            <span style={{ color: C.ink }}>
              {i.label}
              {i.note && <span style={{ color: C.muted }}> · {i.note}</span>}
            </span>
            <span className="tnum shrink-0" style={{ color: C.muted }}>
              {valueLabel ? valueLabel(i.value) : i.value.toLocaleString()}
            </span>
          </div>
          <div className="h-1.5 rounded-full" style={{ background: C.limestone }}>
            <div className="h-1.5 rounded-full" style={{ width: `${(i.value / max) * 100}%`, background: color }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Compact year-by-year columns. Partly covered years are faded; pass the file's last record as `latest`. */
export function YearColumns({ rows, color, selected, unit, latest }: {
  rows: { year: number; value: number }[];
  color: string;
  selected?: number;
  unit: string;
  latest?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div>
      <div className="flex items-end gap-1" style={{ height: 120 }} role="img"
        aria-label={rows.map((r) => `${yearPhrase(r.year, latest)}: ${r.value.toLocaleString()} ${unit}`).join(', ')}>
        {rows.map((r) => (
          <div key={r.year} className="flex-1 flex flex-col justify-end items-center" style={{ height: '100%' }}
            title={`${yearPhrase(r.year, latest)}: ${r.value.toLocaleString()} ${unit}`}>
            <div style={{
              height: `${Math.max(2, (r.value / max) * 100)}%`,
              width: '100%',
              background: r.year === selected ? C.ink : color,
              opacity: isPartialYear(r.year, latest) ? 0.45 : 1,
              borderRadius: '2px 2px 0 0',
            }} />
          </div>
        ))}
      </div>
      <div className="flex gap-1 mt-1">
        {rows.map((r) => (
          <div key={r.year} className="flex-1 text-center text-[9px] tnum" style={{ color: C.muted }}>
            {rows.length > 10 ? `’${String(r.year).slice(2)}` : r.year}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Shown in place of figures when the City's file answers but holds no usable
 * records. An empty file must never read as "zero stops" or "zero force".
 */
export function DataUnavailable({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-md p-4 text-[13px] leading-relaxed space-y-2"
      style={{ background: C.brickLight, border: `1px solid ${C.brickBorder}`, color: C.ink }}>
      <p className="font-semibold">{title}</p>
      {children}
    </div>
  );
}

export function Notes({ children }: { children: React.ReactNode }) {
  return (
    <ul className="text-[11px] space-y-1.5 list-disc pl-4 leading-relaxed" style={{ color: C.muted }}>
      {children}
    </ul>
  );
}
