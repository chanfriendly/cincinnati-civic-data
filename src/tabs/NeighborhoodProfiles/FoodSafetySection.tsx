/**
 * FoodSafetySection — Cincinnati Health Department food inspections for one
 * neighborhood (Cincinnati Open Data rg6p-b3h3), latest result per business.
 *
 * The dataset has one row per violation, so it is grouped on the City's
 * server into one row per inspection, and each business is shown with its
 * most recent inspection in the selected dates.
 *
 * An earlier version read a 500-row sample and labelled "Approved - Minor
 * Violations" as an "active violation" while missing "Not In Compliance"
 * altogether. The statuses mean:
 *   Approved - No Violations     passed, nothing found
 *   Approved - Minor Violations  passed, minor issues noted
 *   Approved - Violations Abated passed a follow-up: earlier issues fixed
 *   Not In Compliance            issues that need a follow-up inspection
 */

import { useMemo, useState } from 'react';
import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { soqlIn, type Neighborhood } from '../../data/neighborhoods';
import { soqlDateRange, fmtDay } from '../../utils/soql';

interface Props {
  nb: Neighborhood;
  startDate: string;
  endDate: string;
}

interface InspRow {
  license_no?: string;
  business_name?: string;
  recordnum_insp?: string;
  action_date?: string;
  action_status?: string;
}

type Outcome = 'clean' | 'minor' | 'abated' | 'followup' | 'other';
const OUTCOMES: { id: Outcome; label: string; color: string }[] = [
  { id: 'clean', label: 'Passed, no violations', color: C.hill },
  { id: 'minor', label: 'Passed, minor violations', color: C.river },
  { id: 'abated', label: 'Passed a follow-up (issues fixed)', color: '#7fa3a6' },
  { id: 'followup', label: 'Not in compliance (follow-up needed)', color: C.brick },
  { id: 'other', label: 'Other', color: C.rule },
];

function outcome(status: string | undefined): Outcome {
  const s = (status ?? '').toLowerCase();
  if (s.startsWith('approved - no violation')) return 'clean';
  if (s.startsWith('approved - minor')) return 'minor';
  if (s.startsWith('approved - violations abated')) return 'abated';
  if (s.startsWith('not in compliance')) return 'followup';
  return 'other';
}

function cleanName(s: string | undefined): string {
  return (s ?? '').replace(/^"+|"+$/g, '').trim() || 'Unnamed business';
}

const SHOW = 24;

export default function FoodSafetySection({ nb, startDate, endDate }: Props) {
  const [showAll, setShowAll] = useState(false);
  const inspections = useSODA<InspRow>('rg6p-b3h3', {
    $select: 'license_no, business_name, recordnum_insp, action_date, action_status',
    $where: `${soqlIn('neighborhood', nb)} AND ${soqlDateRange('action_date', startDate, endDate)}`,
    $group: 'license_no, business_name, recordnum_insp, action_date, action_status',
    $limit: 5000,
  });

  const latest = useMemo(() => {
    const byBusiness = new Map<string, InspRow>();
    for (const r of inspections.data) {
      const k = r.license_no || cleanName(r.business_name);
      const prev = byBusiness.get(k);
      if (!prev || (r.action_date ?? '') > (prev.action_date ?? '')
        || ((r.action_date ?? '') === (prev.action_date ?? '') && (r.recordnum_insp ?? '') > (prev.recordnum_insp ?? ''))) {
        byBusiness.set(k, r);
      }
    }
    return [...byBusiness.values()]
      .map((r) => ({ name: cleanName(r.business_name), date: (r.action_date ?? '').slice(0, 10), outcome: outcome(r.action_status) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [inspections.data]);

  const counts = useMemo(() => {
    const m = new Map<Outcome, number>();
    for (const b of latest) m.set(b.outcome, (m.get(b.outcome) ?? 0) + 1);
    return OUTCOMES.map((o) => ({ ...o, count: m.get(o.id) ?? 0 })).filter((o) => o.count > 0);
  }, [latest]);

  const shown = showAll ? latest : latest.slice(0, SHOW);

  return (
    <DataCard title="Food safety inspections" loading={inspections.loading} error={inspections.error}>
      <div className="space-y-5">
        <p className="text-[12px]" style={{ color: C.muted }}>
          {fmtDay(startDate)} – {fmtDay(endDate)} · {latest.length.toLocaleString()} businesses inspected
          {nb.sharedDeptLabel && ' · Health Department records list North Avondale and Paddock Hills together, so this covers both.'}
        </p>

        {latest.length === 0 ? (
          <p className="text-[13px]" style={{ color: C.muted }}>No inspections recorded for these dates.</p>
        ) : (
          <>
            <div>
              <div className="smallcaps mb-2" style={{ color: C.muted }}>Result of each business's latest inspection</div>
              <div className="flex h-3 rounded-full overflow-hidden" role="img"
                aria-label={counts.map((o) => `${o.label}: ${o.count}`).join(', ')}>
                {counts.map((o) => (
                  <div key={o.id} style={{ width: `${(o.count / latest.length) * 100}%`, background: o.color }} />
                ))}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[11px]" style={{ color: C.ink }}>
                {counts.map((o) => (
                  <span key={o.id} className="inline-flex items-center gap-1.5 tnum">
                    <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: o.color }} />
                    {o.label}: {o.count.toLocaleString()}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
              {shown.map((b, i) => {
                const o = OUTCOMES.find((x) => x.id === b.outcome)!;
                return (
                  <div key={`${b.name}-${i}`} className="pb-1.5" style={{ borderBottom: `1px solid ${C.rule}` }}>
                    <div className="text-[13px] font-medium truncate" style={{ color: C.ink }}>{b.name}</div>
                    <div className="text-[11px]" style={{ color: b.outcome === 'followup' ? C.brick : C.muted }}>
                      {o.label} · {fmtDay(b.date)}
                    </div>
                  </div>
                );
              })}
            </div>
            {latest.length > SHOW && (
              <button onClick={() => setShowAll((v) => !v)} className="text-[12px] underline" style={{ color: C.river }}>
                {showAll ? 'Show fewer' : `Show all ${latest.length.toLocaleString()}`}
              </button>
            )}
          </>
        )}

        <p className="text-[11px]" style={{ color: C.muted }}>
          "Not in compliance" means the inspector found problems and will come back. It does not mean the
          business was closed. A business inspected again after the dates shown may already have passed. Minor violations
          are noted but do not stop a business from passing.
        </p>
        <DataAttribution source="Food Safety Inspections, Cincinnati Health Department" uid="rg6p-b3h3" />
      </div>
    </DataCard>
  );
}
