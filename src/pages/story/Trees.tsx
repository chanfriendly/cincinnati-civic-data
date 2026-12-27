/**
 * Little trees over the heat map, for the climate story and #climate/heat. Apart
 * from drawing.tsx, so that pages without trees don't download where they stand.
 */

import { memo } from 'react';
import treeMarks from '../../data/treeMarks.json';
import { SHAPES } from './drawing';

const LEAVES = '#3d5a2c', [TREES_X, TREES_Y] = SHAPES.overtherhine.mid, BANDS = 8;
const FARTHEST = Math.max(...treeMarks.at.map(([x, y]) => Math.hypot(x - TREES_X, y - TREES_Y)));
/** Every mark, or every other one drawn larger, in rings from the edge of the city in to its middle. */
const ringsOf = (few: boolean) => treeMarks.at.reduce<number[][][]>((rings, at, i) => {
  if (!few || i % 2 === 0) rings[BANDS - 1 - Math.min(BANDS - 1, Math.floor((Math.hypot(at[0] - TREES_X, at[1] - TREES_Y) / FARTHEST) * BANDS))].push(at);
  return rings;
}, Array.from({ length: BANDS }, () => []));
const RINGS = { all: ringsOf(false), few: ringsOf(true) };
export const treeAcres = (few: boolean) => treeMarks.acres * (few ? 2 : 1);

/** Little trees on the city map, in its own units. They come in from the edges, and stop where the trees do. */
export const Trees = memo(function Trees({ on = true, few = false }: { on?: boolean; few?: boolean }) {
  const r = few ? 3.3 : 2.25;
  return (
    <g className="map-trees" aria-hidden="true">
      {RINGS[few ? 'few' : 'all'].map((ring, i) => {
        const crowns = ring.map(([x, y]) => `M${x} ${(y - r * 0.5).toFixed(1)}h.01`).join('');
        return (
          <g key={i} style={{ opacity: on ? 1 : 0, '--wait': `${(on ? i * 0.11 : 0).toFixed(2)}s` } as React.CSSProperties}>
            <path d={crowns} stroke="var(--limestone)" strokeWidth={2 * r + 1.1} />
            <path d={ring.map(([x, y]) => `M${x} ${y}v${(r * 1.35).toFixed(1)}`).join('')} stroke={LEAVES} strokeWidth={r * 0.4} />
            <path d={crowns} stroke={LEAVES} strokeWidth={2 * r} />
          </g>
        );
      })}
    </g>
  );
});
