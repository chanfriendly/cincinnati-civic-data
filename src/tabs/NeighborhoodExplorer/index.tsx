/**
 * Neighborhood Explorer ("Map & Compare" on the Neighborhoods tab): rank the
 * City's 50 neighborhoods by the measures a visitor chooses.
 *
 *   ./dimensions.ts  what each measure is, how it is described and formatted
 *   ./data.ts        where each measure comes from (static files + City data)
 *   ./scoring.ts     rank-based scores and the weighted overall score
 *
 * Rebuilt for launch (see the launch audit): the earlier version fetched
 * neighborhood outlines from ArcGIS URLs that no longer exist, read three
 * static files in formats they no longer have, queried a retired crime
 * dataset, assigned census tracts (including suburban ones) to the nearest
 * neighborhood center, judged flood risk and park access from a single center
 * point, and scaled scores between the extremes, which squeezed most
 * neighborhoods into a narrow band.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { C } from '../../components/ui/DesignAtoms';
import type { Dimension, DimensionId, NeighborhoodRawMetrics } from '../../types';
import { NEIGHBORHOODS } from '../../data/neighborhoods';
import { DIMENSIONS, DIMENSION_BY_ID, type MethodContext } from './dimensions';
import { DIMENSION_SOURCE, LOADERS, SOURCE_LABEL, loadBoundaries, type Boundaries, type SourceId } from './data';
import { computeScores, valueRanges } from './scoring';
import DimensionPanel, { type DimensionStatus } from './DimensionPanel';
import ChoroplethMap from './ChoroplethMap';
import TopNeighborhoods from './TopNeighborhoods';
import ScoreBreakdown from './ScoreBreakdown';
import NeighborhoodComparison from './NeighborhoodComparison';

const SOURCES = Object.keys(LOADERS) as SourceId[];

interface Props {
  /** Open a neighborhood's full profile (Profiles view). */
  onOpenProfile?: (key: string) => void;
}

export default function NeighborhoodExplorer({ onOpenProfile }: Props) {
  const { t } = useTranslation();

  const [dimensions, setDimensions] = useState<Dimension[]>(() =>
    DIMENSIONS.map((d) => ({ id: d.id, enabled: false, weight: 3, ...(d.id === 'income' ? { incomeSub: 'higher' as const } : {}) })));
  const [rows, setRows] = useState<Map<string, NeighborhoodRawMetrics>>(
    () => new Map(NEIGHBORHOODS.map((n) => [n.key, { population: n.population2020 }])));
  const [sourceStatus, setSourceStatus] = useState<Record<SourceId, DimensionStatus>>(
    () => Object.fromEntries(SOURCES.map((s) => [s, 'loading'])) as Record<SourceId, DimensionStatus>);
  const [ctx, setCtx] = useState<MethodContext>({ acsYears: 'the most recent five years', crimeThrough: null });
  const [boundaries, setBoundaries] = useState<Boundaries | null>(null);
  const [boundaryError, setBoundaryError] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [view, setView] = useState<'rankings' | 'compare'>('rankings');
  const [showAll, setShowAll] = useState(false);
  const breakdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    for (const id of SOURCES) {
      LOADERS[id]()
        .then((res) => {
          if (!live) return;
          setRows((prev) => {
            const next = new Map(prev);
            for (const [key, m] of res.rows) {
              const merged: NeighborhoodRawMetrics = { ...next.get(key) };
              for (const [field, v] of Object.entries(m)) {
                if (v !== undefined) (merged as Record<string, unknown>)[field] = v;
              }
              next.set(key, merged);
            }
            return next;
          });
          if (res.acsYears) setCtx((c) => ({ ...c, acsYears: res.acsYears! }));
          if (res.crimeThrough) setCtx((c) => ({ ...c, crimeThrough: res.crimeThrough! }));
          setSourceStatus((s) => ({ ...s, [id]: 'ok' }));
        })
        .catch((err) => {
          console.warn(`Explorer: ${id} could not be loaded`, err);
          if (live) setSourceStatus((s) => ({ ...s, [id]: 'error' }));
        });
    }
    loadBoundaries()
      .then((b) => { if (live) setBoundaries(b); })
      .catch(() => { if (live) setBoundaryError(true); });
    return () => { live = false; };
  }, []);

  const dimStatus = useMemo(
    () => Object.fromEntries(DIMENSIONS.map((d) => [d.id, sourceStatus[DIMENSION_SOURCE[d.id]]])) as Record<DimensionId, DimensionStatus>,
    [sourceStatus],
  );

  // Only measures whose data has arrived take part in the ranking.
  const effective = useMemo(
    () => dimensions.map((d) => (dimStatus[d.id] === 'ok' ? d : { ...d, enabled: false })),
    [dimensions, dimStatus],
  );
  const scores = useMemo(() => computeScores(rows, effective), [rows, effective]);
  const ranges = useMemo(() => valueRanges(rows), [rows]);
  const anyEnabled = effective.some((d) => d.enabled);
  const waiting = dimensions.filter((d) => d.enabled && dimStatus[d.id] === 'loading');
  const failed = SOURCES.filter((s) => sourceStatus[s] === 'error');
  const selected = scores.find((s) => s.key === selectedKey) ?? null;

  const toggle = useCallback((id: DimensionId) =>
    setDimensions((prev) => prev.map((d) => (d.id === id ? { ...d, enabled: !d.enabled } : d))), []);
  const setWeight = useCallback((id: DimensionId, weight: number) =>
    setDimensions((prev) => prev.map((d) => (d.id === id ? { ...d, weight } : d))), []);
  const setIncomeSub = useCallback((sub: 'higher' | 'lower') =>
    setDimensions((prev) => prev.map((d) => (d.id === 'income' ? { ...d, incomeSub: sub } : d))), []);

  const select = useCallback((key: string) => setSelectedKey(key), []);
  useEffect(() => {
    if (selectedKey && breakdownRef.current) {
      breakdownRef.current.focus({ preventScroll: true });
      breakdownRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedKey]);

  return (
    <div className="px-4 lg:px-8 py-6">
      <header className="mb-5 max-w-3xl">
        <h1 className="text-3xl font-bold" style={{ color: C.riverDeep }}>
          {t('explorer.title', 'Neighborhood Explorer')}
        </h1>
        <p className="mt-2 text-[14px]" style={{ color: C.ink }}>
          Rank Cincinnati's 50 neighborhoods by the measures you choose. A ranking reflects only those measures;
          every neighborhood has strengths and needs these numbers miss.
        </p>
        <details className="mt-2">
          <summary className="text-[13px] cursor-pointer select-none hover:underline" style={{ color: C.river }}>
            How the scores work
          </summary>
          <div className="mt-2 space-y-2 text-[13px] leading-relaxed" style={{ color: C.muted }}>
            <p>
              Each measure scores a neighborhood by how many of the other 49 it does as well as or better than:
              a score of 80 means as good as or better than 80% of them. The overall score is the average of the
              measures you turn on, weighted by your stars.
            </p>
            <p>
              Scores show order, not the size of a difference. Two neighborhoods can be far apart in rank but close
              in the measured value, so select a neighborhood to see its actual numbers and the range across the city.
            </p>
            <p>
              Neighborhoods are the City's 50 Statistical Neighborhood Approximations. Census figures are apportioned
              to them by where residents live. A neighborhood without a usable value for a measure you chose is
              listed last and drawn hollow on the map: either the data is missing, or the census tracts behind the
              figure mostly hold residents of other areas, so it would describe somewhere else.
            </p>
          </div>
        </details>
        {failed.length > 0 && (
          <p className="mt-3 text-[13px]" role="status" style={{ color: C.brick }}>
            Some data could not be loaded right now ({failed.map((s) => SOURCE_LABEL[s]).join(', ')}), so those
            measures are unavailable. Reload the page to try again.
          </p>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-1 lg:sticky lg:top-[67px] lg:max-h-[calc(100vh-83px)] lg:overflow-y-auto">
          <DimensionPanel
            dimensions={dimensions}
            status={dimStatus}
            methodContext={ctx}
            onToggle={toggle}
            onWeightChange={setWeight}
            onIncomeSubChange={setIncomeSub}
          />
        </div>

        <div className="lg:col-span-2 flex flex-col gap-5">
          <div className="flex gap-1 rounded-md p-1 self-start" style={{ background: C.rule }}>
            {([['rankings', 'Map and ranking'], ['compare', 'Compare two']] as const).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setView(id)}
                aria-pressed={view === id}
                className="px-4 py-1.5 rounded-md text-sm font-medium transition-colors"
                style={view === id ? { background: C.paper, color: C.riverDeep, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' } : { color: C.muted }}
              >
                {label}
              </button>
            ))}
          </div>

          {waiting.length > 0 && (
            <p className="text-[12px]" role="status" style={{ color: C.muted }}>
              Still loading: {waiting.map((d) => t(DIMENSION_BY_ID.get(d.id)!.labelKey, DIMENSION_BY_ID.get(d.id)!.label)).join(', ')}.
              The ranking updates when they arrive.
            </p>
          )}

          {view === 'compare' ? (
            <NeighborhoodComparison scores={scores} dimensions={effective} />
          ) : (
            <>
              {boundaryError ? (
                <p className="text-sm rounded-md p-4" style={{ background: C.limestone, color: C.muted }}>
                  The map could not be loaded. The ranking below still works.
                </p>
              ) : (
                <div className="h-[460px]">
                  <ChoroplethMap
                    boundaries={boundaries}
                    scores={scores}
                    selectedKey={selectedKey}
                    onSelect={select}
                    anyDimensionEnabled={anyEnabled}
                  />
                </div>
              )}

              {selected && (
                <ScoreBreakdown
                  ref={breakdownRef}
                  score={selected}
                  dimensions={effective}
                  ranges={ranges}
                  onClose={() => setSelectedKey(null)}
                  onOpenProfile={onOpenProfile}
                />
              )}

              <TopNeighborhoods
                scores={scores}
                onSelect={select}
                selectedKey={selectedKey}
                anyDimensionEnabled={anyEnabled}
                showAll={showAll}
                onShowAllChange={setShowAll}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
