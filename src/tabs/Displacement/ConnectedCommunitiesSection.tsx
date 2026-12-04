/**
 * Zoning Reform Tracker: building permits before and after Connected Communities.
 *
 * What the reform did (City Council passed it 6–3 in June 2024): it allows
 * buildings of up to four homes in areas near neighborhood business districts
 * and along major transit corridors that had allowed only single-family
 * houses, allows rowhouses in the densest single-family zone (SF-2), reduces
 * or removes parking requirements and per-building caps on homes in those
 * areas, and adds a one-story height bonus on major corridors. Single-family
 * zoning remains in the rest of the city, and accessory dwelling units came
 * from a separate council action. (City of Cincinnati Department of City
 * Planning; WVXU, June 2024.)
 *
 * An earlier version of this page said the reform legalized duplexes,
 * triplexes and ADUs "by-right in most residential zones" and "eliminated
 * parking minimums city-wide", credited the reform with every permit filed in
 * the following year, counted sign and demolition permits as housing, and
 * colored growth green and decline red. This version reports what was filed,
 * year by year, and measures the buildings the reform is about: new buildings
 * with two to four homes.
 *
 * Data: Cincinnati Building Permits (uhjb-xac9), permits of type "Building",
 * by the date applied. Years run July to June around the reform; the City's
 * records assign a neighborhood to recent permits a few months late, which
 * does not affect these completed years.
 */

import { useMemo } from 'react';
import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { NEIGHBORHOODS, neighborhoodsForLabel } from '../../data/neighborhoods';
import { num } from '../../utils/soql';

const PERIODS = [
  { id: 'b', label: 'Year before', range: 'Jul 2023 – Jun 2024' },
  { id: 'y1', label: 'Year 1', range: 'Jul 2024 – Jun 2025' },
  { id: 'y2', label: 'Year 2', range: 'Jul 2025 – Jun 2026' },
] as const;
type PeriodId = (typeof PERIODS)[number]['id'];

const PERIOD = "case(applieddate < '2024-07-01T00:00:00', 'b', applieddate < '2025-07-01T00:00:00', 'y1', true, 'y2')";
const WINDOW = "permittypemapped = 'Building' AND applieddate >= '2023-07-01T00:00:00' AND applieddate < '2026-07-01T00:00:00'";

/** Homes per new building, as entered on the permit; 0 or blank is "not recorded". */
const BAND = "case(units::number >= 5, '5+', units::number >= 2, '2-4', units::number = 1, '1', true, 'none')";

type ByPeriod = Record<PeriodId, number>;
const zero = (): ByPeriod => ({ b: 0, y1: 0, y2: 0 });

function isPeriod(v: string | undefined): v is PeriodId {
  return v === 'b' || v === 'y1' || v === 'y2';
}

interface Row {
  label: string;
  values: ByPeriod;
  indent?: boolean;
  strong?: boolean;
}

function fmtChange(before: number, after: number): string {
  if (before < 20) return '—';
  const pct = ((after - before) / before) * 100;
  return `${pct > 0 ? '+' : ''}${pct.toFixed(0)}%`;
}

export default function ConnectedCommunitiesSection() {
  const byWork = useSODA<{ w?: string; workclassmapped?: string; n?: string }>('uhjb-xac9', {
    $select: `${PERIOD} as w, workclassmapped, count(*) as n`,
    $where: WINDOW,
    $group: 'w, workclassmapped',
    $limit: 50,
  });
  const residential = useSODA<{ w?: string; band?: string; permits?: string; homes?: string }>('uhjb-xac9', {
    $select: `${PERIOD} as w, ${BAND} as band, count(*) as permits, sum(units::number) as homes`,
    $where: `${WINDOW} AND workclass = 'RNEW'`,
    $group: 'w, band',
    $limit: 50,
  });
  const larger = useSODA<{ w?: string; n?: string; homes?: string }>('uhjb-xac9', {
    $select: `${PERIOD} as w, count(*) as n, sum(units::number) as homes`,
    $where: `${WINDOW} AND workclass = 'CNEW'`,
    $group: 'w',
    $limit: 10,
  });
  const byPlace = useSODA<{ w?: string; neighborhood?: string; n?: string }>('uhjb-xac9', {
    $select: `${PERIOD} as w, neighborhood, count(*) as n`,
    $where: `${WINDOW} AND workclassmapped = 'New'`,
    $group: 'w, neighborhood',
    $limit: 1000,
  });

  const all = [byWork, residential, larger, byPlace];
  const loading = all.some((q) => q.loading || q.status === 'idle');
  const error = all.find((q) => q.error)?.error ?? null;

  const t = useMemo(() => {
    const permits = zero(), existing = zero(), created = zero();
    for (const r of byWork.data) {
      if (!isPeriod(r.w)) continue;
      permits[r.w] += num(r.n);
      if (r.workclassmapped === 'New') created[r.w] += num(r.n);
      else existing[r.w] += num(r.n);
    }
    const band = { '1': zero(), '2-4': zero(), '5+': zero(), none: zero() } as Record<string, ByPeriod>;
    const resHomes = zero(), resTotal = zero();
    for (const r of residential.data) {
      if (!isPeriod(r.w) || !r.band || !(r.band in band)) continue;
      band[r.band][r.w] += num(r.permits);
      resTotal[r.w] += num(r.permits);
      resHomes[r.w] += num(r.homes);
    }
    const big = zero(), bigHomes = zero();
    for (const r of larger.data) {
      if (!isPeriod(r.w)) continue;
      big[r.w] += num(r.n);
      bigHomes[r.w] += num(r.homes);
    }
    return { permits, existing, created, band, resHomes, resTotal, big, bigHomes };
  }, [byWork.data, residential.data, larger.data]);

  // New-building permits by neighborhood. One City label covers two neighborhoods, so that row is shared.
  const places = useMemo(() => {
    const rows = new Map<string, { name: string; values: ByPeriod }>();
    for (const nb of NEIGHBORHOODS) {
      const id = nb.sharedDeptLabel ?? nb.key;
      if (rows.has(id)) continue;
      const names = nb.sharedDeptLabel
        ? NEIGHBORHOODS.filter((m) => m.sharedDeptLabel === nb.sharedDeptLabel).map((m) => m.name).join(' & ')
        : nb.name;
      rows.set(id, { name: names, values: zero() });
    }
    const unplaced = zero();
    for (const r of byPlace.data) {
      if (!isPeriod(r.w)) continue;
      const nbs = neighborhoodsForLabel(r.neighborhood);
      if (!nbs.length) { unplaced[r.w] += num(r.n); continue; }
      const row = rows.get(nbs[0].sharedDeptLabel ?? nbs[0].key);
      if (row) row.values[r.w] += num(r.n);
      else unplaced[r.w] += num(r.n);
    }
    const list = [...rows.values()].sort((a, b) =>
      (b.values.y1 + b.values.y2) - (a.values.y1 + a.values.y2) || a.name.localeCompare(b.name));
    return { list, unplaced };
  }, [byPlace.data]);

  const middle = t.band['2-4'];
  const citywide: Row[] = [
    { label: 'Building permits filed', values: t.permits, strong: true },
    { label: 'for work on existing buildings', values: t.existing, indent: true },
    { label: 'for new buildings', values: t.created, indent: true },
    { label: 'New houses, two- to four-home buildings and rowhouses (residential code)', values: t.resTotal, strong: true },
    { label: 'with 1 home', values: t.band['1'], indent: true },
    { label: 'with 2 to 4 homes, the buildings the reform is about', values: middle, indent: true },
    { label: 'with 5 or more homes (rowhouses)', values: t.band['5+'], indent: true },
    { label: 'number of homes not recorded', values: t.band.none, indent: true },
    { label: 'homes in these buildings', values: t.resHomes, indent: true },
    { label: 'New apartment, mixed-use and other buildings (commercial code)', values: t.big, strong: true },
    { label: 'homes in these buildings', values: t.bigHomes, indent: true },
  ];

  return (
    <div>
      <div className="mb-8">
        <div className="flex items-baseline gap-3 mb-2">
          <span className="smallcaps" style={{ color: C.muted, fontSize: 11, letterSpacing: '0.1em' }}>Connected Communities</span>
        </div>
        <h2 className="serif font-medium leading-tight mb-3" style={{ fontSize: 30, letterSpacing: '-0.015em', color: C.ink, maxWidth: 720 }}>
          Building permits before and after Cincinnati&rsquo;s 2024 zoning reform
        </h2>
        <p className="serif mb-3" style={{ fontSize: 16, lineHeight: 1.65, color: C.muted, maxWidth: 700 }}>
          In June 2024 City Council passed Connected Communities. It allows buildings of up to four homes in areas
          near neighborhood business districts and along major transit corridors that had allowed only single-family
          houses, allows rowhouses in the densest single-family zone, reduces or removes parking requirements and
          per-building caps on homes in those areas, and adds a one-story height bonus on major corridors. The rest of
          the city keeps its single-family zoning.
        </p>
        {!loading && !error && (
          <p className="serif" style={{ fontSize: 16, lineHeight: 1.65, color: C.ink, maxWidth: 700 }}>
            Permits for new buildings with two to four homes numbered {middle.b} in the year before the reform,{' '}
            {middle.y1} in its first year and {middle.y2} in its second.
          </p>
        )}
      </div>

      <DataCard title="Citywide permits, July to June" loading={loading} error={error}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse" style={{ minWidth: 560 }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${C.rule}` }}>
                <th scope="col" className="text-left py-2 pr-3 font-medium" style={{ color: C.muted }}>Permits by date applied</th>
                {PERIODS.map((p) => (
                  <th key={p.id} scope="col" className="text-right py-2 px-2 font-medium" style={{ color: C.ink }}>
                    {p.label}
                    <div className="text-[10px] font-normal" style={{ color: C.muted }}>{p.range}</div>
                  </th>
                ))}
                <th scope="col" className="text-right py-2 pl-2 font-medium" style={{ color: C.muted }}>
                  Year 2 vs. year before
                </th>
              </tr>
            </thead>
            <tbody>
              {citywide.map((r) => (
                <tr key={r.label} style={{ borderBottom: `1px solid ${C.rule}` }}>
                  <th scope="row" className={`text-left py-1.5 pr-3 ${r.strong ? 'font-semibold' : 'font-normal'}`}
                    style={{ color: C.ink, paddingLeft: r.indent ? 16 : 0 }}>
                    {r.label}
                  </th>
                  {PERIODS.map((p) => (
                    <td key={p.id} className="text-right py-1.5 px-2 tnum" style={{ color: C.ink }}>
                      {r.values[p.id].toLocaleString()}
                    </td>
                  ))}
                  <td className="text-right py-1.5 pl-2 tnum" style={{ color: C.muted }}>
                    {fmtChange(r.values.b, r.values.y2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <ul className="mt-4 text-[12px] space-y-1.5 list-disc pl-4" style={{ color: C.muted }}>
          <li>
            These counts show what was filed before and after the reform, not what the reform caused. Interest rates,
            building costs and other City programs changed over the same years, and the reform applies only in parts
            of the city.
          </li>
          <li>
            Most permits are repairs and alterations that the reform does not affect. A permit is an application, not a
            finished home, and some projects are never built.
          </li>
          <li>
            Houses, two- and three-family homes and rowhouses are permitted under the residential building code;
            apartment and mixed-use buildings under the commercial code. The number of homes is as entered on each
            permit. Changes are shown only where the year before had at least 20 permits.
          </li>
        </ul>
        <div className="mt-3 flex flex-wrap gap-4">
          <DataAttribution source="Building Permits" uid="uhjb-xac9" />
          <a
            href="https://www.wvxu.org/politics/2024-06-04/city-council-approves-sweeping-zoning-reform"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[12px] underline"
            style={{ color: C.river }}
          >
            About the reform (WVXU)
          </a>
        </div>
      </DataCard>

      <details className="mt-6 page-paper rounded-md" style={{ border: `1px solid ${C.rule}` }}>
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium" style={{ color: C.ink }}>
          Permits for new buildings, by neighborhood
        </summary>
        <div className="px-4 pb-4 overflow-x-auto">
          <table className="w-full text-sm border-collapse" style={{ minWidth: 480 }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${C.rule}` }}>
                <th scope="col" className="text-left py-2 pr-3 font-medium" style={{ color: C.muted }}>Neighborhood</th>
                {PERIODS.map((p) => (
                  <th key={p.id} scope="col" className="text-right py-2 px-2 font-medium" style={{ color: C.ink }}>{p.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {places.list.map((r) => (
                <tr key={r.name} style={{ borderBottom: `1px solid ${C.rule}` }}>
                  <th scope="row" className="text-left py-1.5 pr-3 font-normal" style={{ color: C.ink }}>{r.name}</th>
                  {PERIODS.map((p) => (
                    <td key={p.id} className="text-right py-1.5 px-2 tnum" style={{ color: C.ink }}>{r.values[p.id]}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row" className="text-left py-1.5 pr-3 font-normal" style={{ color: C.muted }}>No neighborhood in City records</th>
                {PERIODS.map((p) => (
                  <td key={p.id} className="text-right py-1.5 px-2 tnum" style={{ color: C.muted }}>{places.unplaced[p.id]}</td>
                ))}
              </tr>
            </tbody>
          </table>
          <p className="mt-3 text-[12px]" style={{ color: C.muted }}>
            Sorted by permits in the two years after the reform. North Avondale and Paddock Hills share one label in
            the City&rsquo;s permit records, so they share a row.
          </p>
        </div>
      </details>
    </div>
  );
}
