/**
 * HealthOutcomesSection — CDC PLACES health outcome data by neighborhood.
 *
 * Displays 10 health measures from CDC PLACES (census-tract model estimates,
 * apportioned to the City's statistical neighborhoods with 2020 census-block
 * population weights) for the selected neighborhood, compared with the city.
 *
 * Comparisons are worded "higher / lower than the city", not "better /
 * worse": these are model estimates with wide uncertainty, and red/green
 * grading invites ranking neighborhoods on them.
 *
 * Data source: /data/neighborhood_health_outcomes.json
 *   — pre-built by scripts/build_health_outcomes.py
 *   — Source: CDC PLACES Local Data for Better Health (Hamilton County, OH)
 *
 * Measures shown:
 *   Chronic conditions: diabetes, obesity, high blood pressure
 *   Mental health:      depression, mental health distress (≥14 bad days/mo)
 *   Behaviors:          smoking, physical inactivity
 *   Access/prevention:  dental visit (share who went), no insurance, annual checkup
 */

import { useState, useEffect, useMemo } from 'react';
import { stripNeighborhoodName } from '../../utils/api';
import { NEIGHBORHOODS } from '../../data/neighborhoods';

const POPULATION = new Map(NEIGHBORHOODS.map((n) => [n.key, n.population2020]));
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';

interface Props {
  neighborhood: string; // Display name, e.g. "Avondale"
}

interface HealthOutcomeRecord {
  name: string;
  diabetes?: number;
  obesity?: number;
  highBloodPressure?: number;
  depression?: number;
  mentalHealthDistress?: number;
  smoking?: number;
  physicalInactivity?: number;
  dentalVisit?: number;
  noHealthInsurance?: number;
  annualCheckup?: number;
  tractCount: number;
  dataYear: string;
  asOf: string;
}

type HealthData = Record<string, HealthOutcomeRecord>;

// Metric display config
interface MetricConfig {
  key: keyof Omit<HealthOutcomeRecord, 'name' | 'tractCount' | 'dataYear' | 'asOf'>;
  label: string;
  description: string;
  /** If true, lower = better (green). If false, higher = better (green). */
  lowerIsBetter: boolean;
  unit: string;
}

const METRICS: MetricConfig[] = [
  // Chronic conditions
  { key: 'diabetes',           label: 'Diagnosed Diabetes',      description: 'Adults diagnosed with diabetes',                     lowerIsBetter: true,  unit: '%' },
  { key: 'obesity',            label: 'Obesity',                  description: 'Adults with BMI ≥ 30',                               lowerIsBetter: true,  unit: '%' },
  { key: 'highBloodPressure',  label: 'High Blood Pressure',      description: 'Adults with diagnosed hypertension',                 lowerIsBetter: true,  unit: '%' },
  // Mental health
  { key: 'depression',         label: 'Depression',               description: 'Adults ever diagnosed with depression',             lowerIsBetter: true,  unit: '%' },
  { key: 'mentalHealthDistress', label: 'Mental Health Distress', description: 'Adults with ≥14 poor mental health days/month',     lowerIsBetter: true,  unit: '%' },
  // Behaviors
  { key: 'smoking',            label: 'Current Smoking',          description: 'Adults who currently smoke cigarettes',             lowerIsBetter: true,  unit: '%' },
  { key: 'physicalInactivity', label: 'Physical Inactivity',      description: 'Adults with no leisure-time physical activity',     lowerIsBetter: true,  unit: '%' },
  // Access / prevention
  { key: 'dentalVisit',        label: 'Dental Visit',             description: 'Adults who saw a dentist in the past year',        lowerIsBetter: false, unit: '%' },
  { key: 'noHealthInsurance',  label: 'No Health Insurance',      description: 'Adults age 18–64 without health insurance',          lowerIsBetter: true,  unit: '%' },
  { key: 'annualCheckup',      label: 'Annual Checkup',           description: 'Adults who had a routine checkup in the past year', lowerIsBetter: false, unit: '%' },
];

const METRIC_GROUPS = [
  { label: 'Chronic Conditions', keys: ['diabetes', 'obesity', 'highBloodPressure'] },
  { label: 'Mental Health',      keys: ['depression', 'mentalHealthDistress'] },
  { label: 'Health Behaviors',   keys: ['smoking', 'physicalInactivity'] },
  { label: 'Access & Prevention', keys: ['dentalVisit', 'noHealthInsurance', 'annualCheckup'] },
] as const;

// City-wide figure for a metric: neighborhood estimates weighted by 2020 population
function cityAverage(data: Record<string, HealthOutcomeRecord>, key: MetricConfig['key']): number | null {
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

// Neutral comparison with the city figure (±3 points counts as "about the same")
function comparison(value: number, cityAvg: number): string {
  if (value > cityAvg + 3) return 'Higher than city';
  if (value < cityAvg - 3) return 'Lower than city';
  return 'About the same as city';
}

// Horizontal mini-bar component
function MiniBar({ value, cityAvg }: { value: number; cityAvg: number | null }) {
  // Bar represents the value as a share of 0–100%
  const barWidth = Math.min(value, 100);
  const avgWidth = cityAvg !== null ? Math.min(cityAvg, 100) : null;
  return (
    <div className="relative h-2 rounded-full overflow-visible mt-1" style={{ background: C.limestone }}>
      <div
        className="absolute left-0 top-0 h-2 rounded-full"
        style={{
          width: `${barWidth}%`,
          backgroundColor: C.river,
        }}
      />
      {avgWidth !== null && (
        <div
          className="absolute top-[-2px] w-0.5 h-3 rounded-full"
          style={{ left: `${avgWidth}%`, background: C.muted }}
          title={`City average: ${cityAvg?.toFixed(1)}%`}
        />
      )}
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function HealthOutcomesSection({ neighborhood }: Props) {
  const [rawData, setRawData] = useState<HealthData>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch('/data/neighborhood_health_outcomes.json')
      .then((r) => r.json())
      .then(setRawData)
      .catch(() => setError('Failed to load health outcome data'))
      .finally(() => setLoading(false));
  }, []);

  const key = stripNeighborhoodName(neighborhood);

  const selected = useMemo<HealthOutcomeRecord | null>(
    () => rawData[key] ?? null,
    [rawData, key]
  );

  // City-wide figures for each metric
  const cityAvgs = useMemo(() => {
    return Object.fromEntries(
      METRICS.map((m) => [m.key, cityAverage(rawData, m.key)])
    ) as Record<string, number | null>;
  }, [rawData]);

  const metricLookup = useMemo(
    () => Object.fromEntries(METRICS.map((m) => [m.key, m])),
    []
  );

  return (
    <DataCard
      title="Health Outcomes (CDC PLACES)"
      loading={loading}
      error={error}
      empty={!loading && !error && !selected}
    >
      {!selected && !loading && (
        <p className="text-sm italic" style={{ color: C.muted }}>
          No health outcome data available for {neighborhood}. CDC PLACES covers most, but not all, Cincinnati neighborhoods.
        </p>
      )}

      {selected && (
        <>
          {/* Header row */}
          <div className="flex items-center gap-3 mb-4">
            <div className="rounded-md px-3 py-2 text-center" style={{ background: C.riverLight }}>
              <div className="text-xl font-bold" style={{ color: C.river }}>{selected.tractCount}</div>
              <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: C.river }}>Census Tracts</div>
            </div>
            <div className="text-xs" style={{ color: C.muted }}>
              <p>Model estimates for <span className="font-medium" style={{ color: C.ink }}>{(selected as { dataYears?: string[] }).dataYears?.join('–') ?? selected.dataYear}</span>. Values are percentages of adults.</p>
              <p className="mt-0.5">The vertical bar (|) on each row marks the city-wide figure.</p>
            </div>
          </div>

          {/* Metric groups */}
          {METRIC_GROUPS.map((group) => (
            <div key={group.label} className="mb-5">
              <div className="text-[10px] font-bold uppercase tracking-widest mb-2 pb-1" style={{ color: C.muted, borderBottom: `1px solid ${C.rule}` }}>
                {group.label}
              </div>
              <div className="space-y-3">
                {group.keys.map((metricKey) => {
                  const cfg = metricLookup[metricKey];
                  if (!cfg) return null;
                  const val = selected[metricKey as keyof HealthOutcomeRecord] as number | undefined;
                  const avg = cityAvgs[metricKey];
                  if (val === undefined) return null;

                  const rating = avg !== null ? comparison(val, avg) : null;

                  return (
                    <div key={metricKey}>
                      <div className="flex items-baseline justify-between">
                        <div>
                          <span className="text-sm font-medium" style={{ color: C.ink }}>{cfg.label}</span>
                          <span className="text-[10px] ml-1.5" style={{ color: C.muted }}>{cfg.description}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          <span className="text-sm font-bold" style={{ color: C.ink }}>{val.toFixed(1)}{cfg.unit}</span>
                          {rating && (
                            <span
                              className="text-[9px] font-medium px-1.5 py-0.5 rounded-full"
                              style={{ backgroundColor: C.limestone, color: C.muted, border: `1px solid ${C.rule}` }}
                            >
                              {rating}
                            </span>
                          )}
                        </div>
                      </div>
                      <MiniBar value={val} cityAvg={avg} />
                      {avg !== null && (
                        <div className="text-[9px] mt-0.5" style={{ color: C.muted }}>
                          City: {avg.toFixed(1)}%
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Disclosure */}
          <div className="rounded-md p-3 mt-2 text-[11px]" style={{ background: C.limestone, border: `1px solid ${C.rule}`, color: C.ink }}>
            <p className="font-semibold mb-0.5">How these numbers are made</p>
            <p>
              CDC PLACES estimates each census tract's rates with a statistical model built on a national
              phone survey (BRFSS) and the tract's age, sex, race and income mix. They are not counts of
              diagnosed residents, and differences of a few points are within their uncertainty. Tract
              estimates are combined into neighborhoods by where people live.
            </p>
          </div>
        </>
      )}

      <div className="mt-4 pt-3 border-t" style={{ borderColor: C.rule }}>
        <DataAttribution
          source={`CDC PLACES: Local Data for Better Health · Hamilton County, OH · ${selected?.dataYear ?? 'N/A'}`}
          url="https://www.cdc.gov/places/"
        />
      </div>
    </DataCard>
  );
}
