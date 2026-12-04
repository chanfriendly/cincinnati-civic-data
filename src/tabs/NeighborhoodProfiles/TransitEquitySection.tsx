/**
 * TransitEquitySection — How many residents can walk to a bus, and to a
 * frequent bus, compared with income.
 *
 * Data: /data/neighborhood_transit_equity.json (scripts/build_transit.py)
 *   pctNearStop      share of residents (2020 census blocks) within ¼ mile
 *                    of a Metro stop served on a typical weekday
 *   pctNearFrequent  … within ¼ mile of a stop with at least 48 departures
 *                    between 7am and 7pm (one every 15 minutes on average,
 *                    all routes combined)
 *   medianIncome     from neighborhood_acs.json (Census ACS 5-year)
 *
 * An earlier version counted bus stops within 0.4 mile of each neighborhood's
 * center. Stop counts mostly measure how big a neighborhood is and say little
 * about whether residents can reach a bus that comes often, so this version
 * measures people, not stops.
 */

import { useState, useEffect, useMemo } from 'react';
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, ResponsiveContainer, Cell,
} from 'recharts';
import { stripNeighborhoodName } from '../../utils/api';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';

interface Props {
  neighborhood: string;
}

interface TransitRecord {
  key: string;
  name: string;
  population: number;
  stopCount: number;
  routeCount: number;
  weekdayTrips: number;
  pctNearStop: number;
  pctNearFrequent: number;
  medianIncome: number | null;
  feedPeriod: string;
  asOf: string;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  if (!s.length) return 0;
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function feedLabel(period: string): string {
  // "20261206-20270307" → "Dec 2026 – Mar 2027"
  const m = period.match(/^(\d{4})(\d{2})\d{2}-(\d{4})(\d{2})\d{2}$/);
  if (!m) return period;
  const mon = (y: string, mo: string) => new Date(Number(y), Number(mo) - 1, 1)
    .toLocaleString('en-US', { month: 'short', year: 'numeric' });
  return `${mon(m[1], m[2])} – ${mon(m[3], m[4])}`;
}

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload?.[0]) return null;
  const d: TransitRecord = payload[0].payload;
  return (
    <div className="rounded-md p-2.5 text-xs" style={{ background: C.paper, border: `1px solid ${C.rule}` }}>
      <p className="font-semibold mb-0.5" style={{ color: C.ink }}>{d.name}</p>
      <p style={{ color: C.muted }}>{d.pctNearFrequent}% near frequent service</p>
      <p style={{ color: C.muted }}>{d.pctNearStop}% near any stop</p>
      {d.medianIncome !== null && <p style={{ color: C.muted }}>Median household income ${d.medianIncome.toLocaleString()}</p>}
    </div>
  );
}

export default function TransitEquitySection({ neighborhood }: Props) {
  const [data, setData] = useState<TransitRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/data/neighborhood_transit_equity.json')
      .then((r) => r.json())
      .then(setData)
      .catch(() => setError('Failed to load transit data'))
      .finally(() => setLoading(false));
  }, []);

  const key = stripNeighborhoodName(neighborhood);
  const selected = useMemo(() => data.find((d) => d.key === key) ?? null, [data, key]);

  const city = useMemo(() => {
    const pop = data.reduce((s, d) => s + d.population, 0);
    const weighted = (f: 'pctNearStop' | 'pctNearFrequent') =>
      pop ? data.reduce((s, d) => s + d[f] * d.population, 0) / pop : 0;
    return {
      nearStop: weighted('pctNearStop'),
      nearFrequent: weighted('pctNearFrequent'),
      medianFrequent: median(data.map((d) => d.pctNearFrequent)),
      medianIncome: median(data.filter((d) => d.medianIncome != null).map((d) => d.medianIncome as number)),
    };
  }, [data]);

  const scatterData = useMemo(() => data.filter((d) => d.medianIncome !== null), [data]);

  const reading = useMemo(() => {
    if (!selected || selected.medianIncome == null) return null;
    const frequent = selected.pctNearFrequent >= city.medianFrequent;
    const lowerIncome = selected.medianIncome < city.medianIncome;
    if (lowerIncome && !frequent) {
      return 'Lower-income than most neighborhoods, with less frequent service nearby than most. Lower-income households are less likely to own a car, so a gap in frequent service weighs more.';
    }
    if (lowerIncome && frequent) {
      return 'Lower-income than most neighborhoods, and more residents than in most live near frequent service.';
    }
    if (!lowerIncome && frequent) {
      return 'Higher-income than most neighborhoods, with more frequent service nearby than most.';
    }
    return 'Higher-income than most neighborhoods, with less frequent service nearby than most.';
  }, [selected, city]);

  return (
    <DataCard
      title="Getting to a bus"
      loading={loading}
      error={error}
      empty={!loading && !error && data.length === 0}
    >
      {selected ? (
        <>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="p-3 rounded-md" style={{ background: C.riverLight }}>
              <div className="text-2xl font-bold tnum" style={{ color: C.river }}>{Math.round(selected.pctNearStop)}%</div>
              <div className="text-[11px] mt-0.5" style={{ color: C.ink }}>of residents within ¼ mi of a bus stop</div>
              <div className="text-[10px]" style={{ color: C.muted }}>City {Math.round(city.nearStop)}%</div>
            </div>
            <div className="p-3 rounded-md" style={{ background: C.riverLight }}>
              <div className="text-2xl font-bold tnum" style={{ color: C.river }}>{Math.round(selected.pctNearFrequent)}%</div>
              <div className="text-[11px] mt-0.5" style={{ color: C.ink }}>within ¼ mi of frequent service</div>
              <div className="text-[10px]" style={{ color: C.muted }}>City {Math.round(city.nearFrequent)}%</div>
            </div>
            <div className="p-3 rounded-md" style={{ background: C.limestone }}>
              <div className="text-2xl font-bold tnum" style={{ color: C.ink }}>{selected.routeCount}</div>
              <div className="text-[11px] mt-0.5" style={{ color: C.ink }}>routes stop in {selected.name}</div>
              <div className="text-[10px]" style={{ color: C.muted }}>{selected.stopCount} stops</div>
            </div>
          </div>
          {reading && (
            <p className="text-[12px] rounded-md px-3 py-2 mb-5" style={{ background: C.limestone, color: C.ink }}>
              {reading}
            </p>
          )}
        </>
      ) : (
        !loading && (
          <p className="text-sm italic mb-4" style={{ color: C.muted }}>No transit figures for {neighborhood}.</p>
        )
      )}

      {scatterData.length > 0 && (
        <>
          <div className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: C.muted }}>
            All 50 neighborhoods — frequent service vs. income
          </div>
          <p className="text-[10px] mb-3" style={{ color: C.muted }}>
            Each dot is a neighborhood{selected ? `; ${selected.name} is highlighted` : ''}. Dashed lines mark the middle
            neighborhood on each measure.
          </p>
          <ResponsiveContainer width="100%" height={240}>
            <ScatterChart margin={{ top: 8, right: 12, bottom: 24, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.rule} />
              <XAxis
                dataKey="medianIncome"
                type="number"
                name="Median household income"
                domain={['auto', 'auto']}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                tick={{ fontSize: 10 }}
                label={{ value: 'Median household income', position: 'insideBottom', offset: -14, fontSize: 10, fill: C.muted }}
              />
              <YAxis
                dataKey="pctNearFrequent"
                type="number"
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 10 }}
                label={{ value: 'Near frequent service', angle: -90, position: 'insideLeft', offset: 10, fontSize: 10, fill: C.muted }}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine x={city.medianIncome} stroke={C.muted} strokeDasharray="4 4" />
              <ReferenceLine y={city.medianFrequent} stroke={C.muted} strokeDasharray="4 4" />
              <Scatter data={scatterData} isAnimationActive={false}>
                {scatterData.map((entry) => {
                  const isSelected = entry.key === key;
                  return (
                    <Cell
                      key={entry.key}
                      fill={isSelected ? C.ochre : C.riverLight}
                      stroke={isSelected ? C.brick : C.river}
                      strokeWidth={isSelected ? 2 : 1}
                    />
                  );
                })}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
          <p className="text-[10px] mt-2" style={{ color: C.muted }}>
            "Frequent" means a stop with a bus at least every 15 minutes on average, weekdays 7am–7pm, counting
            all routes that stop there. Walking distance is measured in a straight line, so hills, highways and
            missing sidewalks can make real walks longer.
          </p>
        </>
      )}

      <div className="mt-4 pt-3 border-t flex flex-wrap gap-4" style={{ borderColor: C.rule }}>
        <DataAttribution
          source={`Metro (SORTA) GTFS schedule${selected ? `, ${feedLabel(selected.feedPeriod)}` : ''}`}
          url="https://www.go-metro.com/about-metro/developer-data/"
        />
        <DataAttribution source="U.S. Census Bureau (2020 blocks; ACS income)" url="https://www.census.gov/" />
      </div>
    </DataCard>
  );
}
