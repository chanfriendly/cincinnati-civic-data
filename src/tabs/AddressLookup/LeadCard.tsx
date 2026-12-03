/**
 * Lead service line information for one address: GCWW's replacement program
 * record for the address if there is one, the program's progress in the
 * neighborhood, and what the resident can do.
 *
 * Sources: Cincinnati Open Data b4xq-u3su (queried live for the address) and
 * /data/lead_service_lines.json (scripts/build_lead.py, neighborhood totals
 * from the same dataset). These are replacement program records, not an
 * inventory of every service line, so the absence of a record says nothing
 * about whether a line is lead. That is why this card has no risk rating:
 * the earlier "Lower Risk / Elevated Risk" label read an absence of records
 * as safety.
 */

import { useEffect, useState } from 'react';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { fetchNeighborhoodLeadStats, searchLeadByAddress, type LeadReplacementRecord } from '../../utils/api';
import { addressKey } from '../../utils/address';
import {
  GCWW_MAP_URL, GCWW_CONTACT_URL, GCWW_PHONE, LEAD_DATASET_UID,
  materialLabel, statusLabel, recordTone,
} from '../../utils/lead';
import type { NeighborhoodLeadStats } from '../../types';
import type { Neighborhood } from '../../data/neighborhoods';

const link = { color: C.river } as const;

interface Props {
  street: string | undefined;
  neighborhood: Neighborhood | null;
}

export default function LeadCard({ street, neighborhood }: Props) {
  const [records, setRecords] = useState<LeadReplacementRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [stats, setStats] = useState<NeighborhoodLeadStats | null>(null);

  const key = addressKey(street);
  useEffect(() => {
    let live = true;
    setRecords(null);
    setFailed(false);
    if (!key) {
      setRecords([]);
      return;
    }
    searchLeadByAddress(street ?? '', { cincinnatiOnly: true })
      .then((r) => { if (live) setRecords(r); })
      .catch(() => { if (live) { setFailed(true); setRecords([]); } });
    return () => { live = false; };
    // key fields identify the address; street text alone can differ in case
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key?.num, key?.dir, key?.word]);

  useEffect(() => {
    let live = true;
    setStats(null);
    if (!neighborhood) return;
    fetchNeighborhoodLeadStats()
      .then((m) => { if (live) setStats(m.get(neighborhood.key) ?? null); })
      .catch(() => { if (live) setStats(null); });
    return () => { live = false; };
  }, [neighborhood]);

  return (
    <DataCard title="Lead service line" loading={records === null} error={null}>
      <div className="space-y-4">
        {failed ? (
          <p className="text-[13px]" role="alert" style={{ color: C.brick }}>
            GCWW's program records could not be reached just now. Check GCWW's{' '}
            <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>service line map</a>{' '}
            or call GCWW at <a href={`tel:${GCWW_PHONE}`} className="underline" style={link}>{GCWW_PHONE}</a>.
          </p>
        ) : records && records.length > 0 ? (
          <div className="space-y-2">
            <p className="text-[12px]" style={{ color: C.muted }}>
              Greater Cincinnati Water Works (GCWW) has {records.length === 1 ? 'a record' : `${records.length} records`} for{' '}
              {key?.label ?? 'this address'} in its lead line replacement program:
            </p>
            {records.map((r, i) => {
              const tone = recordTone(r);
              return (
                <div key={i} className="rounded-md p-3" style={{ background: tone.bg, border: `1px solid ${C.rule}` }}>
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <p className="font-semibold text-[13px]" style={{ color: C.ink }}>{r.address ?? 'Address not listed'}</p>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded" style={{ color: tone.fg, border: `1px solid ${tone.fg}` }}>
                      {statusLabel(r)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px]" style={{ color: C.ink }}>
                    <span style={{ color: C.muted }}>Private side now: </span>{materialLabel(r.privatematerialtype)}
                    <span style={{ color: C.muted }}> · Public side now: </span>{materialLabel(r.publicmaterialtype)}
                  </p>
                </div>
              );
            })}
            <p className="text-[11px]" style={{ color: C.muted }}>
              The private side runs from the property line to the building; the public side from the water main
              to the property line. Both need to be lead-free.
            </p>
          </div>
        ) : (
          <div className="rounded-md p-3 text-[13px]" style={{ background: C.limestone, border: `1px solid ${C.rule}`, color: C.ink }}>
            <p className="font-semibold mb-1">No replacement program record for this address</p>
            <p style={{ color: C.muted }}>
              That does <strong>not</strong> mean the service line is lead-free, only that GCWW's replacement
              program has not recorded work here. GCWW's{' '}
              <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>service line map</a>{' '}
              shows what it knows about every address, or call GCWW at{' '}
              <a href={`tel:${GCWW_PHONE}`} className="underline" style={link}>{GCWW_PHONE}</a>.
            </p>
          </div>
        )}

        {neighborhood && stats && stats.total > 0 && (
          <p className="text-[12px]" style={{ color: C.ink }}>
            In {neighborhood.name}, GCWW's program records show{' '}
            <strong>{stats.replaced.toLocaleString()}</strong> lead lines replaced,{' '}
            <strong>{stats.inProgress.toLocaleString()}</strong> in progress and{' '}
            <strong>{stats.leadRemaining.toLocaleString()}</strong> still recorded as lead and not replaced.
            <span style={{ color: C.muted }}> These are program records, not a count of every lead line.</span>
          </p>
        )}

        <div className="rounded-md p-3 space-y-1.5 text-[12px]" style={{ background: C.riverLight, color: C.riverDeep }}>
          <p className="font-semibold">What you can do</p>
          <p>
            Replacing a residential lead service line costs the owner nothing. Ask GCWW about your property at{' '}
            <a href={`tel:${GCWW_PHONE}`} className="underline" style={link}>{GCWW_PHONE}</a>.
          </p>
          <p>
            Get a free water test kit from GCWW (
            <a href={GCWW_CONTACT_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>contact GCWW</a>).
            Until you know, use cold water for drinking, cooking and baby formula, and a filter certified to
            remove lead (NSF/ANSI Standard 53).
          </p>
          <p>
            In homes built before 1986, pipes, solder and fixtures inside the building can also contain lead,
            even when the service line is not.
          </p>
        </div>

        <DataAttribution source="GCWW Lead Service Line Replacement records" uid={LEAD_DATASET_UID} />
      </div>
    </DataCard>
  );
}
