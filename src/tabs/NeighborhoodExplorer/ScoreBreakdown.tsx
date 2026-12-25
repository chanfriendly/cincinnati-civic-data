/**
 * One neighborhood's scores, with the measured value behind each score, the
 * range across the city, and the caveats that apply to this neighborhood.
 * Replaces the old desktop pop-up (which showed only the overall number) and
 * the separate mobile drawer.
 */

import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Dimension, DimensionId, NeighborhoodScore } from '../../types';
import { getNeighborhood, tractShareNote } from '../../data/neighborhoods';
import { C } from '../../components/ui/DesignAtoms';
import { DIMENSION_BY_ID, rankedOn } from './dimensions';

interface Props {
  score: NeighborhoodScore;
  dimensions: Dimension[];
  ranges: Map<DimensionId, [number, number]>;
  onClose: () => void;
  onOpenProfile?: (key: string) => void;
}

const ScoreBreakdown = forwardRef<HTMLDivElement, Props>(function ScoreBreakdown(
  { score, dimensions, ranges, onClose, onOpenProfile }, ref,
) {
  const { t } = useTranslation();
  const n = getNeighborhood(score.key);
  const enabled = dimensions.filter((d) => d.enabled);
  // One explanation for every census measure this neighborhood is not ranked on.
  const tractNote = n
    ? enabled
      .map((d) => DIMENSION_BY_ID.get(d.id)!)
      .filter((def) => def.tractVintage && !rankedOn(def, n))
      .map((def) => tractShareNote(n, def.tractVintage!))
      .find((note): note is string => note !== null) ?? null
    : null;

  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby="explorer-breakdown-title"
      className="rounded-md p-5 outline-none"
      style={{ background: C.paper, border: `1px solid ${C.rule}` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 id="explorer-breakdown-title" className="text-xl font-semibold" style={{ color: C.riverDeep }}>{score.name}</h3>
          {n?.note && <p className="text-[13px] mt-0.5" style={{ color: C.muted }}>{n.note}</p>}
          {tractNote && <p className="text-[13px] mt-1" style={{ color: C.brick }}>{tractNote}</p>}
        </div>
        <button onClick={onClose} className="text-[15px] px-2 py-1 rounded" style={{ color: C.muted }} aria-label={`Close ${score.name} details`}>
          ✕
        </button>
      </div>

      {enabled.length > 0 && (
        <p className="mt-3 text-[15px]" style={{ color: C.ink }}>
          {score.hasInsufficientData
            ? 'Not enough data to give an overall score for every measure you chose.'
            : <>Overall score for your choices: <strong className="text-lg tnum" style={{ color: C.riverDeep }}>{score.compositeScore}</strong> of 100</>}
        </p>
      )}

      {enabled.length === 0 ? (
        <p className="mt-3 text-[15px]" style={{ color: C.muted }}>Choose one or more measures to see how {score.name} compares.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {enabled.map((d) => {
            const def = DIMENSION_BY_ID.get(d.id)!;
            const s = score.dimensionScores[d.id];
            const v = def.value(score.rawMetrics);
            const range = ranges.get(d.id);
            const context = def.context?.(score.rawMetrics);
            const notes = n && def.notes ? def.notes(n, score.rawMetrics) : [];
            return (
              <li key={d.id} className="pl-3" style={{ borderLeft: `3px solid ${C.river}` }}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold text-[15px]" style={{ color: C.ink }}>{t(def.labelKey, def.label)}</span>
                  {s !== null
                    ? <span className="text-[15px] tnum" style={{ color: C.riverDeep }}><strong className="text-base">{s}</strong> / 100</span>
                    : <span className="text-[13px]" style={{ color: C.muted }}>{v !== undefined ? 'Not ranked' : 'No data'}</span>}
                </div>
                {s !== null && (
                  <div className="w-full rounded-full h-1.5 mt-1" style={{ background: C.rule }} aria-hidden>
                    <div className="rounded-full h-1.5" style={{ width: `${s}%`, background: C.river }} />
                  </div>
                )}
                {v !== undefined && (
                  <p className="mt-1.5 text-[15px] tnum" style={{ color: C.ink }}>
                    {def.format(v)}
                    {range && (
                      <span style={{ color: C.muted }}> · city range {(def.short ?? def.format)(range[0])} to {(def.short ?? def.format)(range[1])}</span>
                    )}
                  </p>
                )}
                {context && <p className="text-[13px]" style={{ color: C.muted }}>{context}</p>}
                {notes.map((note) => (
                  <p key={note} className="text-[13px] mt-1" style={{ color: C.brick }}>{note}</p>
                ))}
                {s !== null && (
                  <p className="text-[13px] mt-1" style={{ color: C.muted }}>
                    As good as or better than {s}% of the other neighborhoods on this measure.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {onOpenProfile && (
        <button
          onClick={() => onOpenProfile(score.key)}
          className="mt-5 text-[15px] font-medium underline"
          style={{ color: C.river }}
        >
          Open the full {score.name} profile →
        </button>
      )}
    </section>
  );
});

export default ScoreBreakdown;
