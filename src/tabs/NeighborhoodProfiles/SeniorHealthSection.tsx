/**
 * SeniorHealthSection — Older adults, disability and isolation in one
 * neighborhood.
 *
 * Data:
 *   - /data/neighborhood_demographics.json — Census ACS 5-year (share of
 *     residents 65+, one-person households)
 *   - /data/neighborhood_health_outcomes.json — CDC PLACES model estimates
 *     for ALL adults 18+ (PLACES has no age-specific estimates for small
 *     areas, so none of these are "senior" rates)
 *
 * What changed in the 2026 launch audit, and why
 * -----------------------------------------------
 * The earlier version of this card
 *   - presented PLACES' "short sleep" measure (under 7 hours a night) under
 *     a sleep-apnea narrative; PLACES does not measure sleep apnea;
 *   - showed county and national "clinical context" figures that were not
 *     verified, including one attributed to an AARP report about caregiving
 *     that does not contain it;
 *   - ranked every neighborhood with a 0–100 "Senior Vulnerability Score"
 *     built by stretching each all-adult model estimate across the city's
 *     min–max range, which makes small differences look large and labels
 *     whole neighborhoods "vulnerable".
 * It now shows the measures themselves, labeled for what they are, next to
 * the city figure.
 */

import { useState, useEffect, useMemo } from 'react';
import { stripNeighborhoodName } from '../../utils/api';
import { NEIGHBORHOODS } from '../../data/neighborhoods';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';

interface Props {
  neighborhood: string;
}

type HealthRecord = Record<string, number | string | string[] | undefined> & { dataYears?: string[] };

interface DemoRecord {
  over65Pct?: number;
  over65Count?: number;
  livingAlonePct?: number;
  totalPopulation?: number;
  dataYear?: string;
}

const POPULATION = new Map(NEIGHBORHOODS.map((n) => [n.key, n.population2020]));

const GROUPS: { label: string; measures: { key: string; label: string }[] }[] = [
  {
    label: 'Disability (adults 18+)',
    measures: [
      { key: 'anyDisability', label: 'Any disability' },
      { key: 'mobilityDisability', label: 'Serious difficulty walking or climbing stairs' },
      { key: 'cognitiveDisability', label: 'Serious difficulty concentrating, remembering or deciding' },
      { key: 'independentLivingDisability', label: 'Difficulty doing errands alone' },
      { key: 'selfCareDisability', label: 'Difficulty dressing or bathing' },
    ],
  },
  {
    label: 'Isolation and well-being (adults 18+)',
    measures: [
      { key: 'loneliness', label: 'Feel lonely always, usually or sometimes' },
      { key: 'lackSocialSupport', label: 'Rarely or never get the social and emotional support they need' },
      { key: 'poorSelfRatedHealth', label: 'Rate their health fair or poor' },
      { key: 'shortSleep', label: 'Sleep less than 7 hours a night' },
    ],
  },
  {
    label: 'Chronic disease (adults 18+)',
    measures: [
      { key: 'heartDisease', label: 'Coronary heart disease' },
      { key: 'stroke', label: 'Ever had a stroke' },
      { key: 'copd', label: 'COPD' },
      { key: 'arthritis', label: 'Arthritis' },
    ],
  },
];

/** Population-weighted city figure for a PLACES measure */
function cityFigure(data: Record<string, HealthRecord>, key: string): number | null {
  let num = 0;
  let den = 0;
  for (const [k, rec] of Object.entries(data)) {
    const v = rec[key];
    const w = POPULATION.get(k) ?? 0;
    if (typeof v === 'number' && w > 0) {
      num += v * w;
      den += w;
    }
  }
  return den > 0 ? num / den : null;
}

function Row({ label, value, city }: { label: string; value: number; city: number | null }) {
  const diff = city != null ? value - city : 0;
  const cmp = city == null ? null : diff > 2 ? 'higher than city' : diff < -2 ? 'lower than city' : 'about the same as city';
  return (
    <div className="py-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-[12px]" style={{ color: C.ink }}>{label}</span>
        <span className="text-[12px] font-semibold tnum shrink-0" style={{ color: C.ink }}>{value.toFixed(1)}%</span>
      </div>
      <div className="relative h-1.5 rounded-full mt-1" style={{ background: C.limestone }}>
        <div className="absolute left-0 top-0 h-1.5 rounded-full" style={{ width: `${Math.min(value, 100)}%`, background: C.river }} />
        {city != null && (
          <div
            className="absolute top-[-2px] w-0.5 h-2.5 rounded-full"
            style={{ left: `${Math.min(city, 100)}%`, background: C.ink }}
            title={`City: ${city.toFixed(1)}%`}
          />
        )}
      </div>
      {city != null && (
        <div className="text-[10px] mt-0.5" style={{ color: C.muted }}>
          City {city.toFixed(1)}% · {cmp}
        </div>
      )}
    </div>
  );
}

export default function SeniorHealthSection({ neighborhood }: Props) {
  const [healthData, setHealthData] = useState<Record<string, HealthRecord>>({});
  const [demoData, setDemoData] = useState<Record<string, DemoRecord>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/data/neighborhood_health_outcomes.json').then((r) => r.json()),
      fetch('/data/neighborhood_demographics.json').then((r) => r.json()),
    ])
      .then(([h, d]) => {
        setHealthData(h);
        setDemoData(d);
      })
      .catch(() => setError('Failed to load data'))
      .finally(() => setLoading(false));
  }, []);

  const key = stripNeighborhoodName(neighborhood);
  const health = healthData[key];
  const dem = demoData[key];

  const cityOver65 = useMemo(() => {
    let older = 0;
    let total = 0;
    for (const d of Object.values(demoData)) {
      older += d.over65Count ?? 0;
      total += d.totalPopulation ?? 0;
    }
    return total ? (100 * older) / total : null;
  }, [demoData]);

  const cityFigures = useMemo(() => {
    const out: Record<string, number | null> = {};
    for (const g of GROUPS) for (const m of g.measures) out[m.key] = cityFigure(healthData, m.key);
    return out;
  }, [healthData]);

  return (
    <DataCard
      title="Older adults, disability and isolation"
      loading={loading}
      error={error}
      empty={!loading && !error && !health && !dem}
    >
      <div className="space-y-5">
        {dem && (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-md p-3" style={{ background: C.limestone }}>
              <div className="text-2xl font-bold tnum" style={{ color: C.river }}>
                {dem.over65Pct != null ? `${dem.over65Pct.toFixed(0)}%` : '—'}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: C.ink }}>
                of residents are 65 or older
                {dem.over65Count ? <> (about {dem.over65Count.toLocaleString()})</> : null}
              </div>
              {cityOver65 != null && (
                <div className="text-[10px] mt-0.5" style={{ color: C.muted }}>City {cityOver65.toFixed(0)}%</div>
              )}
            </div>
            <div className="rounded-md p-3" style={{ background: C.limestone }}>
              <div className="text-2xl font-bold tnum" style={{ color: C.river }}>
                {dem.livingAlonePct != null ? `${dem.livingAlonePct.toFixed(0)}%` : '—'}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: C.ink }}>of households are one person living alone</div>
              <div className="text-[10px] mt-0.5" style={{ color: C.muted }}>All ages — the Census table used here is not split by age</div>
            </div>
          </div>
        )}

        {health ? (
          GROUPS.map((g) => (
            <div key={g.label}>
              <div className="text-[10px] font-bold uppercase tracking-widest mb-1 pb-1" style={{ color: C.muted, borderBottom: `1px solid ${C.rule}` }}>
                {g.label}
              </div>
              {g.measures.map((m) => {
                const v = health[m.key];
                return typeof v === 'number'
                  ? <Row key={m.key} label={m.label} value={v} city={cityFigures[m.key] ?? null} />
                  : null;
              })}
            </div>
          ))
        ) : (
          !loading && (
            <p className="text-sm italic" style={{ color: C.muted }}>
              No CDC PLACES estimates for {neighborhood}.
            </p>
          )
        )}

        <div className="rounded-md p-3 text-[11px] leading-relaxed" style={{ background: C.limestone, border: `1px solid ${C.rule}`, color: C.ink }}>
          <p className="font-semibold mb-0.5">Read these carefully</p>
          <p>
            The health measures are CDC model estimates for all adults, not just older residents, built
            from a national phone survey and each census tract's population mix. Differences of a couple
            of points are within their uncertainty. The black tick on each bar marks the city figure
            (weighted by population).
          </p>
        </div>

        <div className="pt-3 flex flex-wrap gap-4" style={{ borderTop: `1px solid ${C.rule}` }}>
          <DataAttribution
            source={`CDC PLACES${health?.dataYears ? ` (survey years ${health.dataYears.join('–')})` : ''}`}
            url="https://www.cdc.gov/places/"
          />
          <DataAttribution
            source={`U.S. Census Bureau ACS 5-year${dem?.dataYear ? ` ${Number(dem.dataYear) - 4}–${dem.dataYear}` : ''}`}
            url="https://www.census.gov/programs-surveys/acs"
          />
        </div>
      </div>
    </DataCard>
  );
}
