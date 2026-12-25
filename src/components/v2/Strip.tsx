/**
 * The line of fifty: every neighborhood is a tick, this one is the dot, the
 * city is the flag. A dot with a band around it is an estimate, and the band
 * is where the true figure likely falls. A hollow dot is a rough one.
 *
 * The same chart is used for every measure, so it only has to be learned once.
 * The full table of values is in the evidence panel ("Where this comes from").
 */

import React, { useMemo, useState } from 'react';
import { NEIGHBORHOODS } from '../../data/neighborhoods';
import { isRanked } from '../../facts/facts';
import type { StaticMeasure } from '../../facts/measures';
import type { Fact, Measure } from '../../facts/types';

export interface Point { key: string; name: string; value: number }

/** Every neighborhood that can fairly be placed on a measure, lowest first. */
export function pointsOf(m: StaticMeasure): Point[] {
  return NEIGHBORHOODS.filter((n) => isRanked(m, n))
    .map((n) => ({ key: n.key, name: n.name, value: m.values[n.key] as number }))
    .sort((a, b) => a.value - b.value);
}

const ordinal = (n: number) => {
  const tail = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th';
  return `${n}${tail}`;
};

/** "8th lowest of 45", said from the nearer end. Ties share the better-known word "tied". */
export function placeInLine(points: Point[], key: string): string | null {
  const me = points.find((p) => p.key === key);
  if (!me) return null;
  const below = points.filter((p) => p.value < me.value).length;
  const above = points.filter((p) => p.value > me.value).length;
  const ties = points.length - below - above - 1;
  const [n, end] = below <= above ? [below + 1, 'lowest'] : [above + 1, 'highest'];
  const rank = n === 1 ? `the ${end}` : `${ordinal(n)} ${end}`;
  return ties > 0 ? `tied for ${rank} of ${points.length}` : `${rank} of ${points.length}`;
}

const tick = (m: Measure, v: number) => (m.tick ?? m.short)(v);

/** One place on the line: its range, its dot and its name. */
function Mark({ fact, at }: { fact: Fact; at: (v: number) => number }) {
  const x = at(fact.value);
  const hang = x < 14 ? 'strip-from-left' : x > 86 ? 'strip-from-right' : '';
  return (
    <>
      {fact.range && (
        <span className="strip-range" style={{ left: `${at(fact.range[0])}%`, width: `${at(fact.range[1]) - at(fact.range[0])}%` }} />
      )}
      <span className="strip-dot" style={{ left: `${x}%` }} />
      <span className={`strip-me ${hang}`} style={{ left: `${x}%`, '--x': x } as React.CSSProperties}>
        <span>{fact.nb.name} {tick(fact.measure, fact.value)}</span>
      </span>
    </>
  );
}

/** `also` marks a second place on the same line, for comparing two. */
export default function Strip({ fact, also }: { fact: Fact; also?: Fact }) {
  const m = fact.measure as StaticMeasure;
  const points = useMemo(() => pointsOf(m), [m]);
  const [near, setNear] = useState<Point | null>(null);
  if (!fact.ranked || points.length < 5) return null;

  const all = [...points.map((p) => p.value), ...(fact.range ?? []), ...(also?.range ?? []), ...(m.city === null ? [] : [m.city])];
  const lo = Math.min(...all), hi = Math.max(...all);
  if (hi === lo) return null;
  const at = (v: number) => ((v - lo) / (hi - lo)) * 100;
  const pct = (v: number) => `${at(v)}%`;

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const v = lo + ((e.clientX - box.left) / box.width) * (hi - lo);
    setNear(points.reduce((a, b) => (Math.abs(b.value - v) < Math.abs(a.value - v) ? b : a)));
  };

  const place = placeInLine(points, fact.nb.key);
  const label = `${fact.nb.name}: ${m.format(fact.value)}, ${place}.${also ? ` ${also.nb.name}: ${m.format(also.value)}.` : ''}${m.city === null ? '' : ` The city: ${m.format(m.city)}.`}` +
    ` Lowest, ${points[0].name}, ${m.format(points[0].value)}. Highest, ${points[points.length - 1].name}, ${m.format(points[points.length - 1].value)}.`;

  return (
    <figure className={`strip strip-${fact.certainty}`}>
      <div className="strip-plot" role="img" aria-label={label} onPointerMove={onMove} onPointerLeave={() => setNear(null)}>
        {m.city !== null && (
          <span className={`strip-city ${at(m.city) > 86 ? 'strip-from-right' : ''}`} style={{ left: pct(m.city) }}>
            <span>City {tick(m, m.city)}</span>
          </span>
        )}
        <span className="strip-line" />
        {points.map((p) => (
          <span key={p.key} className={`strip-tick ${near?.key === p.key ? 'is-near' : ''}`} style={{ left: pct(p.value) }} />
        ))}
        <Mark fact={fact} at={at} />
        {also && <Mark fact={also} at={at} />}
      </div>
      <figcaption className="strip-caption">
        {near
          ? <>{near.name}, {m.format(near.value)}</>
          : <>{points[0].name} is lowest at {tick(m, points[0].value)}. {points[points.length - 1].name} is highest at {tick(m, points[points.length - 1].value)}.</>}
      </figcaption>
    </figure>
  );
}
