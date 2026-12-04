/**
 * CommunityCouncilSection — The community council(s) for a neighborhood,
 * from the City's live directory (Cincinnati Open Data h68y-9f7w).
 *
 * An earlier version read a 2012 snapshot of the directory; the City keeps
 * the live dataset current (most entries updated in 2025–2026).
 *
 * Shown: meeting schedule and place, website, election month, and the
 * council's email. Not shown: officers' names and phone numbers. Those are
 * volunteers' personal details; the City publishes them, and the card links
 * to the City's directory for anyone who needs them.
 */

import { useMemo } from 'react';
import { useSODA } from '../../hooks/useSODA';
import { stripNeighborhoodName } from '../../utils/api';
import { COUNCILS_BY_NEIGHBORHOOD } from '../../data/communityCouncils';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';

interface Props {
  neighborhood: string;
}

interface CouncilRow {
  council: string;
  meeting_place?: string;
  meeting_address?: string;
  meeting_date?: string;
  meeting_time?: string;
  election_month?: string;
  website?: string;
  email?: string;
  email_2?: string;
  notes?: string;
  last_update?: string;
}

const INACTIVE = 'inactive';

function clean(v: string | undefined): string | null {
  const t = (v ?? '').trim();
  return t && t.toLowerCase() !== 'n/a' && t.toLowerCase() !== INACTIVE ? t : null;
}

function websiteHref(v: string): string {
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

export default function CommunityCouncilSection({ neighborhood }: Props) {
  const key = stripNeighborhoodName(neighborhood);
  const names = COUNCILS_BY_NEIGHBORHOOD[key] ?? [];
  const where = names.length
    ? `council in (${names.map((n) => `'${n.replace(/'/g, "''")}'`).join(',')})`
    : null;

  const result = useSODA<CouncilRow>('h68y-9f7w', where ? { $where: where, $limit: 10 } : null, !where);

  const rows = useMemo(() => {
    const byName = new Map((result.data ?? []).map((r) => [r.council, r]));
    return names.map((n) => ({ name: n, row: byName.get(n) ?? null }));
  }, [result.data, names]);

  return (
    <DataCard
      title="Community council"
      loading={result.loading}
      error={result.error}
      empty={names.length === 0}
    >
      <div className="space-y-4">
        {rows.map(({ name, row }) => {
          const inactive = (row?.meeting_place ?? '').trim().toLowerCase() === INACTIVE;
          const website = clean(row?.website);
          const email = clean(row?.email_2) ?? clean(row?.email);
          return (
            <div key={name} className="rounded-md p-4" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
              <div className="font-semibold text-[14px]" style={{ color: C.ink }}>{name.replace(/\*$/, '')}</div>
              {!row ? (
                <p className="text-[12px] mt-1" style={{ color: C.muted }}>Not found in the City's current directory.</p>
              ) : inactive ? (
                <p className="text-[12px] mt-1" style={{ color: C.muted }}>The City lists this council as inactive.</p>
              ) : (
                <div className="mt-2 space-y-1 text-[12px]" style={{ color: C.ink }}>
                  {(clean(row.meeting_date) || clean(row.meeting_time)) && (
                    <div>
                      <span style={{ color: C.muted }}>Meets: </span>
                      {[clean(row.meeting_date), clean(row.meeting_time)].filter(Boolean).join(', ')}
                      {clean(row.notes) && <span style={{ color: C.muted }}> ({clean(row.notes)})</span>}
                    </div>
                  )}
                  {(clean(row.meeting_place) || clean(row.meeting_address)) && (
                    <div>
                      <span style={{ color: C.muted }}>Where: </span>
                      {[clean(row.meeting_place), clean(row.meeting_address)].filter(Boolean).join(', ')}
                    </div>
                  )}
                  {clean(row.election_month) && (
                    <div><span style={{ color: C.muted }}>Elections: </span>{clean(row.election_month)}</div>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1">
                    {website && (
                      <a href={websiteHref(website)} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: C.river }}>
                        Website
                      </a>
                    )}
                    {email && (
                      <a href={`mailto:${email}`} className="underline" style={{ color: C.river }}>{email}</a>
                    )}
                  </div>
                  {clean(row.last_update) && (
                    <div className="text-[10px] pt-1" style={{ color: C.muted }}>Directory entry updated {clean(row.last_update)}</div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <p className="text-[11px]" style={{ color: C.muted }}>
          Community councils are volunteer neighborhood groups the City recognizes and consults on
          development, budgets and services. Council boundaries don't always match the statistical
          neighborhoods used elsewhere on this page. Officers' names and phone numbers are in the City's directory.
        </p>
        <DataAttribution source="Community Council Information (City of Cincinnati)" uid="h68y-9f7w" />
      </div>
    </DataCard>
  );
}
