/**
 * Reported crime near an address: offenses in police reports filed in the
 * past 12 months within a quarter mile.
 *
 * Source: Cincinnati Police "Reported Crime" (Open Data t9kw-3jfx), updated
 * weekly on Mondays. Per the City's methodology, one row is one STARS crime
 * category in one police report, so a report can appear more than once; the
 * City shifts every location to its block to protect privacy.
 *
 * Design choices (launch audit):
 *   - Counts of offenses by kind, not a "crime score" or a red/green rating:
 *     a raw count near one address mostly reflects how many people pass
 *     through (shops, nightlife, transit), not the risk to the people who
 *     live there. Rates per resident are on the neighborhood page.
 *   - Rape and strangulation reports are counted but never mapped or listed.
 *     They often happen in homes, and a dot with a date on a residential
 *     block could identify a survivor to neighbors.
 *   - "Part 2" (less serious offenses, many recorded when police stop someone)
 *     is shown separately because it tracks patrol activity.
 */

import { useMemo } from 'react';
import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { distanceMiles } from '../../utils/api';
import { soqlBox } from '../../utils/address';
import { soqlDateRange, localDay, fmtDay } from '../../utils/soql';
import type { Neighborhood } from '../../data/neighborhoods';

export const CRIME_UID = 't9kw-3jfx';
export const CRIME_RADIUS_MILES = 0.25;

/** Counted, but never placed on the map or listed with a date and block. */
export const NOT_PLACED = new Set(['Rape', 'Strangulation']);

const TYPES = [
  { key: 'Violent Crime', label: 'Violent crime' },
  { key: 'Property Crime', label: 'Property crime' },
  { key: 'Part 2', label: 'Part 2 offenses' },
] as const;

/** Plain names for STARS categories. */
const CATEGORY_LABEL: Record<string, string> = {
  'Personal/Other Theft': 'Theft (not from a vehicle)',
  'Theft from Auto': 'Theft from a vehicle',
  'Auto Theft': 'Vehicle theft',
  'Burglary/BE': 'Burglary or breaking and entering',
  'Part 2': 'Part 2 offense',
};

export function categoryLabel(c: string | undefined): string {
  return c ? CATEGORY_LABEL[c] ?? c : 'Unknown';
}

interface OffenseRow {
  reportnumber?: string;
  reportdate?: string;
  starscategory?: string;
  starscategorytype?: string;
  lat_x?: string;
  lon_x?: string;
  addressx?: string;
}

export interface Offense extends OffenseRow {
  lat: number;
  lng: number;
}

export interface NearbyCrime {
  /** Offenses within the radius, newest first. */
  offenses: Offense[];
  loading: boolean;
  error: string | null;
  /** First and last day of the period queried, YYYY-MM-DD. */
  start: string;
  end: string;
  /** Latest report date anywhere in the dataset, YYYY-MM-DD. */
  latest: string | null;
}

/** Offenses reported within a quarter mile of the point over the past 12 months. */
export function useNearbyCrime(point: { lat: number; lng: number } | null): NearbyCrime {
  const lat = point?.lat;
  const lng = point?.lng;
  const { start, end } = useMemo(() => {
    const today = new Date();
    const yearAgo = new Date(today);
    yearAgo.setFullYear(today.getFullYear() - 1);
    yearAgo.setDate(yearAgo.getDate() + 1);
    return { start: localDay(yearAgo), end: localDay(today) };
  }, []);

  const skip = lat === undefined || lng === undefined;
  const radiusM = CRIME_RADIUS_MILES * 1609.344;
  const q = useSODA<OffenseRow>(
    CRIME_UID,
    lat === undefined || lng === undefined
      ? null
      : {
          $select: 'reportnumber, reportdate, starscategory, starscategorytype, lat_x, lon_x, addressx',
          // The box is a little larger than the circle; the circle is applied below.
          $where: `${soqlBox('lat_x', 'lon_x', lat, lng, radiusM + 20)} AND ${soqlDateRange('reportdate', start, end)}`,
          $order: 'reportdate DESC, reportnumber',
          $limit: 5000,
        },
    skip,
  );
  const latest = useSODA<{ mx?: string }>(CRIME_UID, { $select: 'max(reportdate) as mx' }, skip);

  const offenses = useMemo(() => {
    if (lat === undefined || lng === undefined) return [];
    return q.data
      .map((r) => ({ ...r, lat: Number(r.lat_x), lng: Number(r.lon_x) }))
      .filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lng)
        && distanceMiles(lat, lng, r.lat, r.lng) <= CRIME_RADIUS_MILES);
  }, [q.data, lat, lng]);

  // "No crimes were reported" is only true if the City's file covers the period.
  const latestDay = latest.data[0]?.mx?.slice(0, 10) ?? null;
  const noCoverage = latest.status === 'success' && (!latestDay || latestDay < start);

  return {
    offenses,
    // useSODA reports 'idle' on the render before its first fetch starts.
    loading: !skip && (q.loading || q.status === 'idle' || latest.loading || latest.status === 'idle'),
    error: q.error ?? latest.error
      ?? (noCoverage ? "The City's crime file has no records for the past 12 months, so no count can be shown." : null),
    start,
    end,
    latest: latestDay,
  };
}

interface CardProps {
  crime: NearbyCrime;
  neighborhood: Neighborhood | null;
  onOpenNeighborhood?: () => void;
}

export function CrimeNearbyCard({ crime, neighborhood, onOpenNeighborhood }: CardProps) {
  const summary = useMemo(() => {
    const byType = new Map<string, number>();
    const byCategory = new Map<string, { type: string; n: number }>();
    const reports = new Set<string>();
    for (const o of crime.offenses) {
      const type = o.starscategorytype ?? 'Part 2';
      byType.set(type, (byType.get(type) ?? 0) + 1);
      const cat = o.starscategory ?? 'Unknown';
      const cur = byCategory.get(cat) ?? { type, n: 0 };
      cur.n += 1;
      byCategory.set(cat, cur);
      if (o.reportnumber) reports.add(o.reportnumber);
    }
    const categories = [...byCategory.entries()]
      .filter(([, v]) => v.type !== 'Part 2')
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.n - a.n);
    return { byType, categories, reports: reports.size };
  }, [crime.offenses]);

  const recent = crime.offenses.filter((o) => !NOT_PLACED.has(o.starscategory ?? '')).slice(0, 6);
  const maxCat = summary.categories[0]?.n ?? 0;
  const total = crime.offenses.length;

  return (
    <DataCard title="Reported crime within ¼ mile" loading={crime.loading} error={crime.error}>
      <div className="space-y-4">
        <p className="text-[12px]" style={{ color: C.muted }}>
          Offenses in police reports filed {fmtDay(crime.start)} – {fmtDay(crime.end)}.
        </p>

        {total === 0 ? (
          <p className="text-sm" style={{ color: C.ink }}>
            No crimes were reported to police within a quarter mile in the past 12 months.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {TYPES.map((t) => (
                <div key={t.key} className="rounded-md px-2 py-3 text-center" style={{ background: C.limestone }}>
                  <div className="text-xl font-semibold tnum" style={{ color: C.ink }}>
                    {(summary.byType.get(t.key) ?? 0).toLocaleString()}
                  </div>
                  <div className="text-[10px] uppercase tracking-wide mt-0.5" style={{ color: C.muted }}>{t.label}</div>
                </div>
              ))}
            </div>
            <p className="text-[12px]" style={{ color: C.muted }}>
              {summary.reports.toLocaleString()} police report{summary.reports === 1 ? '' : 's'} in all. One report
              can list more than one offense.
            </p>

            {summary.categories.length > 0 && (
              <div>
                <div className="smallcaps mb-2" style={{ color: C.muted }}>Violent and property offenses</div>
                <ul className="space-y-1.5">
                  {summary.categories.map((c) => (
                    <li key={c.name}>
                      <div className="flex justify-between text-[12px]">
                        <span style={{ color: C.ink }}>{categoryLabel(c.name)}</span>
                        <span className="tnum" style={{ color: C.muted }}>{c.n.toLocaleString()}</span>
                      </div>
                      <div className="h-1.5 rounded-full mt-0.5" style={{ background: C.limestone }}>
                        <div className="h-1.5 rounded-full" style={{ width: `${(c.n / maxCat) * 100}%`, background: C.river }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {recent.length > 0 && (
              <div>
                <div className="smallcaps mb-2" style={{ color: C.muted }}>Most recent reports</div>
                <ul className="space-y-1.5">
                  {recent.map((o, i) => (
                    <li key={`${o.reportnumber}-${o.starscategory}-${i}`} className="text-[12px] pb-1.5"
                      style={{ borderBottom: `1px solid ${C.rule}` }}>
                      <span style={{ color: C.ink }}>{categoryLabel(o.starscategory)}</span>
                      <span style={{ color: C.muted }}>
                        {' '}· {o.reportdate ? fmtDay(o.reportdate.slice(0, 10)) : 'date unknown'}
                        {o.addressx ? ` · ${o.addressx} block` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        <ul className="text-[11px] space-y-1.5 list-disc pl-4" style={{ color: C.muted }}>
          <li>
            Only crimes reported to police appear, and many are never reported. Streets with shops,
            nightlife or heavy traffic draw more reports because more people are there, so a count near
            one address does not measure the risk to the people who live there.
            {neighborhood && ' For rates per resident, see the neighborhood page.'}
          </li>
          <li>
            Part 2 is a catch-all for less serious offenses, such as simple assault, vandalism, fraud,
            drug and weapons violations and disorderly conduct. Many are recorded when police stop someone,
            so the count also reflects where police patrol.
          </li>
          <li>
            Locations are approximate: the City moves each one to its block to protect privacy. Rape and
            strangulation reports are counted above but not mapped or listed, because they often happen in
            homes and could identify survivors.
          </li>
          <li>
            The City updates this data weekly, and reports can be reclassified or removed as investigations
            continue.{crime.latest && ` Latest report in the data: ${fmtDay(crime.latest)}.`}
          </li>
        </ul>

        {neighborhood && onOpenNeighborhood && (
          <button onClick={onOpenNeighborhood} className="text-[12px] font-medium hover:underline" style={{ color: C.river }}>
            Crime rates for {neighborhood.name} compared with the city →
          </button>
        )}
        <DataAttribution source="Reported Crime (STARS), Cincinnati Police" uid={CRIME_UID} />
      </div>
    </DataCard>
  );
}
