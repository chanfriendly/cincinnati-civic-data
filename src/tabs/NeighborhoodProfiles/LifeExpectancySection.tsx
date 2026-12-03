/**
 * LifeExpectancySection — Neighborhood life expectancy at birth from CDC USALEEP
 * (United States Small-Area Life Expectancy Estimates Project, 2010–2015).
 *
 * Source: /data/neighborhood_life_expectancy.json
 * Built by: scripts/build_life_expectancy.py
 * Data: CDC NCHS/NVSS USALEEP — tract estimates combined into the City's
 * statistical neighborhoods with 2020 census-block population weights.
 * The city figure (`cityLifeExpectancy`) is the same population-weighted
 * calculation over every city tract with an estimate.
 *
 * 2010–2015 is the newest small-area life expectancy NCHS has published;
 * the card says so wherever the number appears.
 */

import { useState, useEffect, useMemo } from 'react';
import { stripNeighborhoodName } from '../../utils/api';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';

interface Props {
  neighborhood: string;
}

interface LifeExpRecord {
  name: string;
  lifeExpectancy: number;
  tractCount: number;
  tractSuppressed: number;
  cityLifeExpectancy: number;
  dataYears: string;
  asOf: string;
}

type LifeExpData = Record<string, LifeExpRecord>;

function cityStats(data: LifeExpData) {
  const records = Object.values(data);
  const vals = records.map(r => r.lifeExpectancy);
  if (vals.length === 0) return { avg: null, min: null, max: null, minName: '', maxName: '' };
  const lo = records.reduce((a, b) => (b.lifeExpectancy < a.lifeExpectancy ? b : a));
  const hi = records.reduce((a, b) => (b.lifeExpectancy > a.lifeExpectancy ? b : a));
  return {
    // Population-weighted city figure from the build, not the plain average of neighborhoods
    avg: records[0].cityLifeExpectancy ?? null,
    minName: lo.name,
    maxName: hi.name,
    min: Math.min(...vals),
    max: Math.max(...vals),
  };
}

export default function LifeExpectancySection({ neighborhood }: Props) {
  const [data, setData] = useState<LifeExpData>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/data/neighborhood_life_expectancy.json')
      .then(r => r.json())
      .then(setData)
      .catch(() => setError('Failed to load life expectancy data'))
      .finally(() => setLoading(false));
  }, []);

  const key = stripNeighborhoodName(neighborhood);
  const record = data[key] ?? null;
  const stats = useMemo(() => cityStats(data), [data]);
  const noData = !loading && !error && record == null;

  // Position on the city range for the gradient bar
  const rangePosition = useMemo(() => {
    if (!record || stats.min == null || stats.max == null) return null;
    const range = stats.max - stats.min;
    return range > 0 ? Math.round(((record.lifeExpectancy - stats.min) / range) * 100) : 50;
  }, [record, stats]);

  // Years below/above city average
  const diffFromAvg = record && stats.avg != null
    ? Math.round((record.lifeExpectancy - stats.avg) * 10) / 10
    : null;

  return (
    <DataCard
      title="Life Expectancy"
      loading={loading}
      error={error}
      empty={noData}
    >
      {noData && (
        <p className="text-sm italic" style={{ color: C.muted }}>
          No life expectancy estimate for {neighborhood}: USALEEP did not publish estimates for
          census tracts with too few residents or deaths for a reliable figure.
        </p>
      )}

      {record && stats.avg != null && stats.min != null && stats.max != null && (
        <div className="space-y-5">
          {/* Headline number */}
          <div className="flex items-end gap-4">
            <div>
              <div className="serif font-medium leading-none tnum" style={{ fontSize: 48, color: C.river }}>
                {record.lifeExpectancy}
              </div>
              <div className="text-xs mt-1 uppercase tracking-widest" style={{ color: C.muted }}>
                years at birth
              </div>
            </div>
            <div className="mb-1">
              {diffFromAvg != null && (
                <span
                  className="text-sm font-semibold px-2 py-1 rounded-full border"
                  style={
                    diffFromAvg >= 2
                      ? { background: C.hillLight, color: C.hill, borderColor: C.hill }
                      : diffFromAvg <= -2
                      ? { background: C.brickLight, color: C.brick, borderColor: '#e6c5b2' }
                      : { background: C.limestone, color: C.muted, borderColor: C.rule }
                  }
                >
                  {diffFromAvg > 0 ? '+' : ''}{diffFromAvg} yrs vs city ({stats.avg})
                </span>
              )}
            </div>
          </div>

          {/* City-range position bar */}
          {rangePosition != null && (
            <div>
              <div className="flex justify-between text-[10px] mb-1" style={{ color: C.muted }}>
                <span>{stats.min} yrs</span>
                <span className="font-medium">City range</span>
                <span>{stats.max} yrs</span>
              </div>
              <div className="relative h-2 rounded-full overflow-hidden"
                style={{ background: C.rule }}>
                {stats.min != null && stats.max != null && (() => {
                  const avgPos = Math.round(((stats.avg - stats.min) / (stats.max - stats.min)) * 100)
                  const isAbove = rangePosition > avgPos
                  const fillLeft = Math.min(avgPos, rangePosition)
                  const fillWidth = Math.abs(rangePosition - avgPos)
                  return (
                    <>
                      {/* Colored fill between city avg and neighborhood */}
                      <div
                        className="absolute top-0 bottom-0"
                        style={{
                          left: `${fillLeft}%`,
                          width: `${fillWidth}%`,
                          background: isAbove ? C.hill : C.brick,
                          opacity: 0.7,
                        }}
                      />
                      {/* City average marker */}
                      <div
                        className="absolute top-0 bottom-0 w-0.5"
                        style={{ left: `${avgPos}%`, background: C.muted }}
                        title={`City avg: ${stats.avg}`}
                      />
                    </>
                  )
                })()}
                {/* Neighborhood marker */}
                <div
                  className="absolute top-0 bottom-0 w-1 rounded-full"
                  style={{ left: `calc(${rangePosition}% - 2px)`, background: diffFromAvg != null && diffFromAvg >= 0 ? C.hill : C.brick }}
                />
              </div>
              <div className="text-[10px] mt-1 text-center" style={{ color: C.muted }}>
                Gray line = city · colored mark = {record.name} · range = Cincinnati neighborhoods, 2010–2015
              </div>
            </div>
          )}

          {/* Equity callout — the 23-year gap */}
          <div className="rounded-md p-3" style={{ background: C.brickLight, border: `1px solid #e6c5b2` }}>
            <div className="smallcaps mb-1" style={{ color: C.brick }}>
              A {Math.round(stats.max - stats.min)}-year gap inside one city
            </div>
            <div className="text-xs leading-relaxed" style={{ color: C.ink }}>
              In 2010–2015, life expectancy at birth ranged from {stats.min} years in {stats.minName} to{' '}
              {stats.max} in {stats.maxName}. Gaps like this track differences in income, housing,
              environment and access to care more than anything about individual choices.
            </div>
          </div>

          {/* Data note */}
          <div className="text-[10px] italic space-y-0.5" style={{ color: C.muted }}>
            <p>
              Estimate based on {record.tractCount} census tract{record.tractCount !== 1 ? 's' : ''}.
              {record.tractCount === 1 && (
                <span className="font-medium" style={{ color: C.ochre }}> Single-tract estimate — interpret with caution.</span>
              )}
              {record.tractSuppressed > 0 && (
                <span> {record.tractSuppressed} additional tract{record.tractSuppressed !== 1 ? 's' : ''} suppressed due to small population.</span>
              )}
            </p>
            <p>Data period: {record.dataYears}. Tract estimates combined into the neighborhood by where people live.</p>
          </div>
        </div>
      )}

      <div className="mt-4 pt-3" style={{ borderTop: `1px solid ${C.rule}` }}>
        <DataAttribution
          source="CDC NCHS / NVSS · USALEEP 2010–2015"
          url="https://www.cdc.gov/nchs/nvss/usaleep/usaleep.html"
        />
      </div>
    </DataCard>
  );
}
