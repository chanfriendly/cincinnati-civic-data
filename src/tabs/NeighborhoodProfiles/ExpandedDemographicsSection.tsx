/**
 * ExpandedDemographicsSection — Age structure, language, place of birth,
 * education, household type, and internet access for one neighborhood.
 *
 * Source: /data/neighborhood_demographics.json (scripts/build_acs.py)
 * Census ACS 5-year tract estimates apportioned to the City's statistical
 * neighborhoods with 2020 census-block population weights.
 *
 * Comparisons with the city are neutral ("higher" / "lower"), not "better" /
 * "worse": most of these describe who lives somewhere, and a value judgment
 * (an earlier version called speaking another language at home "worse than
 * average") does not belong on them.
 */

import { useState, useEffect, useMemo } from 'react';
import { stripNeighborhoodName } from '../../utils/api';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';

interface Props {
  neighborhood: string;
}

interface DemoRecord {
  name: string;
  tractCount: number;
  totalPopulation: number;
  medianAge: number | null;
  under18Pct: number | null;
  over65Pct: number | null;
  nonEnglishHomePct: number | null;
  foreignBornPct: number | null;
  hsCompletionPct: number | null;
  bachelorsPlusPct: number | null;
  livingAlonePct: number | null;
  broadbandPct: number | null;
  noInternetPct: number | null;
  dataYear: string;
}

type DemoData = Record<string, DemoRecord>;
type PctField = 'under18Pct' | 'over65Pct' | 'nonEnglishHomePct' | 'foreignBornPct' | 'hsCompletionPct'
  | 'bachelorsPlusPct' | 'livingAlonePct' | 'broadbandPct' | 'noInternetPct';

const PCT_FIELDS: PctField[] = ['under18Pct', 'over65Pct', 'nonEnglishHomePct', 'foreignBornPct',
  'hsCompletionPct', 'bachelorsPlusPct', 'livingAlonePct', 'broadbandPct', 'noInternetPct'];

/**
 * City-wide figure for each measure: neighborhood values weighted by
 * population. Approximate — each measure has its own base (adults 25+,
 * households, …) — but far closer than the plain average of 50
 * neighborhoods that an earlier version used.
 */
function cityFigures(data: DemoData): Partial<Record<PctField, number>> {
  const out: Partial<Record<PctField, number>> = {};
  const records = Object.values(data);
  for (const f of PCT_FIELDS) {
    let num = 0;
    let den = 0;
    for (const r of records) {
      const v = r[f];
      if (typeof v === 'number' && r.totalPopulation > 0) {
        num += v * r.totalPopulation;
        den += r.totalPopulation;
      }
    }
    if (den > 0) out[f] = Math.round((num / den) * 10) / 10;
  }
  return out;
}

function MiniBar({ value, max = 100, color = C.river }: { value: number; max?: number; color?: string }) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div className="h-1.5 w-full rounded-full overflow-hidden mt-1" style={{ background: C.rule }}>
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
    </div>
  );
}

/** Neutral comparison with the city figure (±3 points counts as "about the same"). */
function CmpBadge({ value, city }: { value: number; city: number | undefined }) {
  if (city == null) return null;
  const diff = value - city;
  const text = diff > 3 ? 'higher than city' : diff < -3 ? 'lower than city' : 'about the same as city';
  return (
    <span
      className="ml-1.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full"
      style={{ background: C.limestone, color: C.muted, border: `1px solid ${C.rule}` }}
      title={`City: ${city}%`}
    >
      {text}
    </span>
  );
}

function StatRow({ label, value, city }: { label: string; value: number | null; city?: number }) {
  if (value == null) return null;
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs" style={{ color: C.muted }}>{label}</span>
        <div className="flex items-center">
          <span className="text-xs font-semibold tnum" style={{ color: C.ink }}>{value}%</span>
          <CmpBadge value={value} city={city} />
        </div>
      </div>
      <MiniBar value={value} />
    </div>
  );
}

export default function ExpandedDemographicsSection({ neighborhood }: Props) {
  const [data, setData] = useState<DemoData>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/data/neighborhood_demographics.json')
      .then(r => r.json())
      .then(setData)
      .catch(() => setError('Failed to load demographics data'))
      .finally(() => setLoading(false));
  }, []);

  const key = stripNeighborhoodName(neighborhood);
  const record = data[key] ?? null;
  const city = useMemo(() => cityFigures(data), [data]);
  const vintage = record?.dataYear ? `${Number(record.dataYear) - 4}–${record.dataYear}` : '';

  return (
    <DataCard
      title="Who lives here"
      loading={loading}
      error={error}
      empty={!loading && !error && record == null}
    >
      {record && (
        <div className="space-y-5">
          <div className="flex items-center gap-6 pb-3" style={{ borderBottom: `1px solid ${C.rule}` }}>
            <div>
              <div className="text-xl font-bold tnum" style={{ color: C.river }}>{record.totalPopulation.toLocaleString()}</div>
              <div className="text-[10px] uppercase tracking-widest" style={{ color: C.muted }}>Residents (estimate)</div>
            </div>
            {record.medianAge != null && (
              <div>
                <div className="text-xl font-bold tnum" style={{ color: C.river }}>{record.medianAge}</div>
                <div className="text-[10px] uppercase tracking-widest" style={{ color: C.muted }}>Median age</div>
              </div>
            )}
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>Age</div>
            <StatRow label="Under 18" value={record.under18Pct} city={city.under18Pct} />
            <StatRow label="65 and older" value={record.over65Pct} city={city.over65Pct} />
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>Language & place of birth</div>
            <StatRow label="Speak a language other than English at home (age 5+)" value={record.nonEnglishHomePct} city={city.nonEnglishHomePct} />
            <StatRow label="Born outside the U.S." value={record.foreignBornPct} city={city.foreignBornPct} />
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>Education (adults 25+)</div>
            <StatRow label="High school diploma or more" value={record.hsCompletionPct} city={city.hsCompletionPct} />
            <StatRow label="Bachelor's degree or more" value={record.bachelorsPlusPct} city={city.bachelorsPlusPct} />
          </div>

          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: C.muted }}>Households</div>
            <StatRow label="One-person households" value={record.livingAlonePct} city={city.livingAlonePct} />
            <StatRow label="Have a broadband subscription (any type, incl. cellular)" value={record.broadbandPct} city={city.broadbandPct} />
            <StatRow label="No internet access at home" value={record.noInternetPct} city={city.noInternetPct} />
          </div>

          <p className="text-[10px] italic pt-1" style={{ color: C.muted }}>
            Census estimates pooled over {vintage}, from {record.tractCount} census tract{record.tractCount === 1 ? '' : 's'} apportioned
            to the neighborhood by where people live. Small neighborhoods have wide margins of error.
            City figures are population-weighted and approximate.
          </p>
        </div>
      )}

      <div className="mt-4 pt-3 border-t" style={{ borderColor: C.rule }}>
        <DataAttribution
          source={`U.S. Census Bureau · American Community Survey 5-year${vintage ? ` ${vintage}` : ''}`}
          url="https://www.census.gov/programs-surveys/acs"
        />
      </div>
    </DataCard>
  );
}
