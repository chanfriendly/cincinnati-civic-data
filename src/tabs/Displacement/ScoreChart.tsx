/**
 * Every scored neighborhood as a dot: residents more stretched toward the
 * top, more money coming in toward the right. The dashed lines are the middle
 * neighborhood on each score. The corner where both are high is the one the
 * page is about, so only its dots are brick and carry names.
 */

import { useEffect, useRef, useState } from 'react';
import { placeLabel, type Box } from '../../components/v2/placeLabel';
import type { Costs } from './costs';

interface Props {
  places: Costs[];
  chosen: string;
  onChoose: (key: string) => void;
}

export default function ScoreChart({ places, chosen, onChoose }: Props) {
  const box = useRef<HTMLElement>(null);
  const [W, setW] = useState(700);
  const [pointed, setPointed] = useState<string | null>(null);
  useEffect(() => {
    if (!box.current) return;
    const watch = new ResizeObserver(([e]) => setW(Math.round(Math.max(300, e.contentRect.width))));
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);

  const H = Math.round(Math.min(480, Math.max(340, W * 0.66)));
  const L = 26, R = 10, T = 10, B = 28;
  const x = (v: number) => L + (v / 100) * (W - L - R);
  const y = (v: number) => T + (1 - v / 100) * (H - T - B);
  const dots = places.filter((p) => p.stretched !== null && p.money !== null).map((p) => ({ ...p, cx: x(p.money!), cy: y(p.stretched!) }));

  // Names: the one you chose first, then the corner in question, then whatever you point at.
  const wanted = [
    ...dots.filter((d) => d.nb.key === chosen),
    ...(W > 520 ? dots.filter((d) => d.group === 'both' && d.nb.key !== chosen).sort((a, b) => b.stretched! + b.money! - a.stretched! - a.money!) : []),
  ];
  const taken: Box[] = [];
  const names = wanted.flatMap((d) => {
    const others = dots.filter((o) => o !== d).map((o) => [o.cx, o.cy]);
    const spot = placeLabel(d.nb.name, d.cx, d.cy, W, others, taken, d.nb.key === chosen ? 8.4 : 7);
    if (spot.hides > 0 && d.nb.key !== chosen) return [];
    taken.push(spot.box);
    return [{ d, ...spot }];
  });
  const near = pointed && !names.some((n) => n.d.nb.key === pointed) ? dots.find((d) => d.nb.key === pointed) : undefined;
  const nearSpot = near && placeLabel(near.nb.name, near.cx, near.cy, W, []);

  return (
    <figure ref={box} className="dots">
      <svg
        viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label={`${dots.length} neighborhoods by two scores: how stretched residents are, and how much money is coming in. ${dots.filter((d) => d.group === 'both').length} are above the middle on both. The table further down lists every score.`}
      >
        <rect x={x(50)} y={y(100)} width={x(100) - x(50)} height={y(50) - y(100)} className="dots-corner" />
        <rect x={x(0)} y={y(100)} width={x(100) - x(0)} height={y(0) - y(100)} className="dots-frame" />
        <line x1={x(50)} x2={x(50)} y1={y(100)} y2={y(0)} className="dots-mid" />
        <line x1={x(0)} x2={x(100)} y1={y(50)} y2={y(50)} className="dots-mid" />
        <text x={x(0)} y={H - 6} className="dots-axis">Less money coming in</text>
        <text x={x(100)} y={H - 6} textAnchor="end" className="dots-axis">More money coming in</text>
        <text transform={`translate(15 ${y(50) - 10}) rotate(-90)`} className="dots-axis">More stretched</text>
        <text transform={`translate(15 ${y(50) + 10}) rotate(-90)`} textAnchor="end" className="dots-axis">Less stretched</text>
        {dots.map((d) => (
          <g key={d.nb.key} style={{ cursor: 'pointer' }} onPointerEnter={() => setPointed(d.nb.key)} onPointerLeave={() => setPointed(null)} onClick={() => onChoose(d.nb.key)}>
            <circle cx={d.cx} cy={d.cy} r={13} fill="transparent" />
            <circle
              cx={d.cx} cy={d.cy} r={d.nb.key === chosen ? 7.5 : 5.5}
              className={`dots-dot${d.group === 'both' ? ' is-claim' : ''}${d.nb.key === chosen ? ' is-here' : ''}${d.nb.key === pointed ? ' is-pointed' : ''}`}
            />
          </g>
        ))}
        {names.map(({ d, x: nx, y: ny }) => (
          <text key={d.nb.key} x={nx} y={ny} className={d.nb.key === chosen ? 'dots-name' : 'dots-name is-small'}>{d.nb.name}</text>
        ))}
        {near && nearSpot && <text x={nearSpot.x} y={nearSpot.y} className="dots-name">{near.nb.name}</text>}
      </svg>
      <figcaption className="fine">
        Each dot is a neighborhood. The dashed lines mark the one in the middle. Choose a dot to see its figures.
      </figcaption>
    </figure>
  );
}
