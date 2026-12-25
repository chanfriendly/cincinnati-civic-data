/**
 * The ranking as a list: the top five, or all 50 on request. This is also
 * the accessible alternative to the map.
 */

import type { NeighborhoodScore } from '../../types';
import { C } from '../../components/ui/DesignAtoms';

interface Props {
  scores: NeighborhoodScore[];
  onSelect: (key: string) => void;
  selectedKey: string | null;
  anyDimensionEnabled: boolean;
  /** Kept by the parent so the list stays expanded across view switches. */
  showAll: boolean;
  onShowAllChange: (showAll: boolean) => void;
}

export default function TopNeighborhoods({ scores, onSelect, selectedKey, anyDimensionEnabled, showAll, onShowAllChange }: Props) {

  if (!anyDimensionEnabled) {
    return (
      <div className="rounded-md p-5" style={{ background: C.paper, border: `1px solid ${C.rule}` }}>
        <h3 className="text-lg font-semibold mb-2" style={{ color: C.riverDeep }}>Ranking</h3>
        <p className="text-[15px]" style={{ color: C.muted }}>Choose at least one measure to rank the neighborhoods.</p>
      </div>
    );
  }

  const shown = showAll ? scores : scores.slice(0, 5);
  let rank = 0;

  return (
    <div className="rounded-md p-5" style={{ background: C.paper, border: `1px solid ${C.rule}` }}>
      <h3 className="text-lg font-semibold" style={{ color: C.riverDeep }}>
        {showAll ? 'All 50 neighborhoods for your choices' : 'Top five for your choices'}
      </h3>
      <p className="text-[13px] mb-3" style={{ color: C.muted }}>
        Select a neighborhood to see the numbers behind its score.
      </p>

      <ol className="space-y-2">
        {shown.map((s) => {
          if (!s.hasInsufficientData) rank += 1;
          const selected = selectedKey === s.key;
          return (
            <li key={s.key}>
              <button
                onClick={() => onSelect(s.key)}
                aria-current={selected ? 'true' : undefined}
                className="w-full text-left px-3 py-2 rounded-md border transition"
                style={selected ? { borderColor: C.ochre, background: C.limestone } : { borderColor: C.rule, background: '#fff' }}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-[15px]" style={{ color: C.riverDeep }}>
                    {s.hasInsufficientData ? '–' : `${rank}.`} {s.name}
                  </span>
                  {s.hasInsufficientData ? (
                    <span className="text-[13px]" style={{ color: C.muted }}>Not enough data</span>
                  ) : (
                    <span className="text-[15px] tnum" style={{ color: C.riverDeep }}>
                      <strong>{s.compositeScore}</strong><span className="text-[13px]" style={{ color: C.muted }}> / 100</span>
                    </span>
                  )}
                </div>
                {!s.hasInsufficientData && (
                  <div className="w-full rounded-full h-1.5 mt-1.5" style={{ background: C.rule }} aria-hidden>
                    <div className="rounded-full h-1.5" style={{ width: `${s.compositeScore}%`, background: C.river }} />
                  </div>
                )}
              </button>
            </li>
          );
        })}
      </ol>

      <button
        onClick={() => onShowAllChange(!showAll)}
        className="mt-3 text-[15px] font-medium underline"
        style={{ color: C.river }}
        aria-expanded={showAll}
      >
        {showAll ? 'Show the top five only' : 'Show all 50 neighborhoods'}
      </button>
    </div>
  );
}
