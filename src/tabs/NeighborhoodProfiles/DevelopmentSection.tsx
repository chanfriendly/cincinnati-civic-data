/**
 * DevelopmentSection — building permits, residential tax abatements and
 * private-lot clean-up cases for one neighborhood over the selected dates.
 *
 * Sources (Cincinnati Open Data, aggregated on the City's server):
 *   - Building permits, uhjb-xac9, by date issued. About one permit in six
 *     has no neighborhood in the City's records (its address has no map
 *     location); the card reports that share for the chosen dates.
 *   - Residential tax abatements, tkp7-yf64, by City approval date (stored
 *     as text YYYYMMDD). The dataset begins in late 2023 and labels
 *     neighborhoods with community council names, sometimes two joined by a
 *     hyphen ("Hyde Park - Oakley"); those joint records count for both.
 *   - Private Lot Abatement Program cases, pk9w-99n6, by date received.
 *
 * Wording is deliberately neutral: an earlier version called these "blight"
 * records "flagged for displacement tracking", which the data does not
 * support.
 */

import { useMemo } from 'react';
import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { soqlIn, neighborhoodsForLabel, type Neighborhood } from '../../data/neighborhoods';
import { soqlDateRange, num, fmtDay } from '../../utils/soql';

interface Props {
  nb: Neighborhood;
  startDate: string;
  endDate: string;
}

interface PermitRow { permittypemapped?: string; workclassmapped?: string; n?: string }
interface CoverageRow { total?: string; na?: string }
interface AbatementRow { ccd_neigh?: string; n?: string; cost?: string; newbuild?: string }
interface PlapRow { sr_sub_type?: string; n?: string }

const PLAP_LABEL: Record<string, string> = {
  'TLGR-PRV': 'Tall grass and weeds',
  'LITR-PRV': 'Litter',
  'DUMP-PVS': 'Illegal dumping',
  'TRASH-I': 'Trash',
};

/** Every neighborhood a tax-abatement label names ("Hyde Park - Oakley" → both). */
function abatementNeighborhoods(label: string): Neighborhood[] {
  const whole = neighborhoodsForLabel(label);
  if (whole.length) return whole;
  return label.split(/\s*-\s*/).flatMap((part) => neighborhoodsForLabel(part));
}

function money(v: number): string {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)} million`;
  if (v >= 1e3) return `$${Math.round(v / 1e3).toLocaleString()} thousand`;
  return `$${Math.round(v).toLocaleString()}`;
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-md p-3" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
      <div className="smallcaps mb-1" style={{ color: C.muted }}>{label}</div>
      <div className="serif tnum font-medium" style={{ fontSize: 24, color: C.ink }}>{value}</div>
      {note && <div className="text-[11px]" style={{ color: C.muted }}>{note}</div>}
    </div>
  );
}

export default function DevelopmentSection({ nb, startDate, endDate }: Props) {
  const permitRange = soqlDateRange('issueddate', startDate, endDate);
  const permits = useSODA<PermitRow>('uhjb-xac9', {
    $select: 'permittypemapped, workclassmapped, count(*) as n',
    $where: `${soqlIn('neighborhood', nb)} AND ${permitRange}`,
    $group: 'permittypemapped, workclassmapped',
    $limit: 200,
  });
  const coverage = useSODA<CoverageRow>('uhjb-xac9', {
    $select: "count(*) as total, sum(case(upper(neighborhood)='N/A' OR neighborhood IS NULL,1,true,0)) as na",
    $where: permitRange,
  });
  const abatements = useSODA<AbatementRow>('tkp7-yf64', {
    $select: "ccd_neigh, count(*) as n, sum(total_cost_constr) as cost, sum(case(yn_new_construction='Yes',1,true,0)) as newbuild",
    $where: `city_approval_date >= '${startDate.replace(/-/g, '')}' AND city_approval_date <= '${endDate.replace(/-/g, '')}'`,
    $group: 'ccd_neigh',
    $limit: 500,
  });
  const plap = useSODA<PlapRow>('pk9w-99n6', {
    $select: 'sr_sub_type, count(*) as n',
    $where: `${soqlIn('neighborhood', nb)} AND ${soqlDateRange('sr_recd_date', startDate, endDate)}`,
    $group: 'sr_sub_type',
    $limit: 50,
  });

  const p = useMemo(() => {
    let total = 0, newBuildings = 0, renovations = 0, demolitions = 0;
    const byType = new Map<string, number>();
    for (const r of permits.data) {
      const n = num(r.n);
      total += n;
      const type = r.permittypemapped ?? 'Other';
      byType.set(type, (byType.get(type) ?? 0) + n);
      if (type === 'Building' && r.workclassmapped === 'New') newBuildings += n;
      else if (type === 'Building') renovations += n;
      else if (type === 'Wrecking') demolitions += n;
    }
    const types = [...byType.entries()]
      .map(([type, count]) => ({ type: type === 'Wrecking' ? 'Wrecking (demolition)' : type, count }))
      .sort((a, b) => b.count - a.count);
    return { total, newBuildings, renovations, demolitions, types };
  }, [permits.data]);

  const a = useMemo(() => {
    let count = 0, cost = 0, newbuild = 0, joint = 0;
    for (const r of abatements.data) {
      const nbs = abatementNeighborhoods(r.ccd_neigh ?? '');
      if (!nbs.some((m) => m.key === nb.key)) continue;
      count += num(r.n);
      cost += num(r.cost);
      newbuild += num(r.newbuild);
      if (nbs.length > 1) joint += num(r.n);
    }
    return { count, cost, newbuild, joint };
  }, [abatements.data, nb.key]);

  const plapRows = useMemo(
    () => plap.data
      .map((r) => ({ label: PLAP_LABEL[r.sr_sub_type ?? ''] ?? (r.sr_sub_type || 'Other'), count: num(r.n) }))
      .sort((x, y) => y.count - x.count),
    [plap.data],
  );
  const plapTotal = plapRows.reduce((s, r) => s + r.count, 0);

  const cov = coverage.data[0];
  const unplacedPct = cov && num(cov.total) ? Math.round((num(cov.na) / num(cov.total)) * 100) : null;
  const maxType = Math.max(1, ...p.types.map((t) => t.count));

  const loading = permits.loading || coverage.loading || abatements.loading || plap.loading;
  const error = permits.error || coverage.error || abatements.error || plap.error;

  return (
    <DataCard title="Building permits, tax abatements and lot clean-ups" loading={loading} error={error}>
      <div className="space-y-6">
        <p className="text-[12px]" style={{ color: C.muted }}>
          {fmtDay(startDate)} – {fmtDay(endDate)}
          {nb.sharedDeptLabel && ' · City permit and clean-up records list North Avondale and Paddock Hills together, so those figures cover both.'}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Tile label="All permits" value={p.total.toLocaleString()} note="incl. plumbing, HVAC, signs" />
          <Tile label="New buildings" value={p.newBuildings.toLocaleString()} note="building permits, new" />
          <Tile label="Renovations" value={p.renovations.toLocaleString()} note="building permits, existing" />
          <Tile label="Demolitions" value={p.demolitions.toLocaleString()} note="wrecking permits" />
        </div>

        {p.types.length > 0 && (
          <div>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>Permits by type</div>
            <div className="space-y-1.5">
              {p.types.map((t) => (
                <div key={t.type} className="grid items-center gap-3 text-[12px]" style={{ gridTemplateColumns: '170px 1fr 48px' }}>
                  <span className="truncate" style={{ color: C.ink }}>{t.type}</span>
                  <div className="h-1.5 rounded-full" style={{ background: C.limestone }}>
                    <div className="h-1.5 rounded-full" style={{ width: `${(t.count / maxType) * 100}%`, background: C.river }} />
                  </div>
                  <span className="tnum text-right" style={{ color: C.muted }}>{t.count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="rounded-md p-4" style={{ border: `1px solid ${C.rule}` }}>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>Residential tax abatements approved</div>
            <div className="serif tnum font-medium" style={{ fontSize: 24, color: C.ink }}>{a.count.toLocaleString()}</div>
            {a.count > 0 && (
              <p className="text-[12px] mt-1" style={{ color: C.ink }}>
                {a.newbuild.toLocaleString()} new home{a.newbuild === 1 ? '' : 's'}, {(a.count - a.newbuild).toLocaleString()} renovation{a.count - a.newbuild === 1 ? '' : 's'};
                {' '}construction cost reported: {money(a.cost)}.
              </p>
            )}
            <p className="text-[11px] mt-2" style={{ color: C.muted }}>
              An abatement excuses the owner from property tax on the value a new home or renovation adds,
              for a set number of years. The City's dataset starts in late 2023.
              {a.joint > 0 && ` ${a.joint} of these are listed jointly with a neighboring area.`}
            </p>
          </div>
          <div className="rounded-md p-4" style={{ border: `1px solid ${C.rule}` }}>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>Private-lot clean-up cases</div>
            <div className="serif tnum font-medium" style={{ fontSize: 24, color: C.ink }}>{plapTotal.toLocaleString()}</div>
            {plapRows.length > 0 && (
              <p className="text-[12px] mt-1" style={{ color: C.ink }}>
                {plapRows.map((r) => `${r.label} ${r.count.toLocaleString()}`).join(' · ')}
              </p>
            )}
            <p className="text-[11px] mt-2" style={{ color: C.muted }}>
              Cases opened under the City's Private Lot Abatement Program, which cuts grass and removes
              litter or dumped items on private property when the owner does not, and bills the owner.
            </p>
          </div>
        </div>

        <ul className="text-[11px] space-y-1.5 list-disc pl-4" style={{ color: C.muted }}>
          {unplacedPct != null && (
            <li>
              {unplacedPct}% of permits issued city-wide in these dates have no neighborhood in the City's
              records (no map location), so neighborhood permit counts are somewhat low.
            </li>
          )}
          <li>
            Permit counts measure activity, not its effect. They do not show who is building, for whom, or
            whether existing residents benefit.
          </li>
        </ul>

        <div className="flex flex-wrap gap-4 pt-3" style={{ borderTop: `1px solid ${C.rule}` }}>
          <DataAttribution source="Building Permits" uid="uhjb-xac9" />
          <DataAttribution source="Residential Tax Abatements" uid="tkp7-yf64" />
          <DataAttribution source="Private Lot Abatement Program" uid="pk9w-99n6" />
        </div>
      </div>
    </DataCard>
  );
}
