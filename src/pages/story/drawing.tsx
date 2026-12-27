/** What the pictures in the stories are drawn with: the map, its colors, name tags and the frame around them. */

import React, { useLayoutEffect, useRef, useState } from 'react';
import cityMap from '../../data/cityMap.json';
import { NEIGHBORHOODS } from '../../data/neighborhoods';

export type Box = [x: number, y: number, w: number, h: number];
export type Point = [x: number, y: number];
/** Where the map sits in the picture: how far it is moved, and how much it is enlarged. */
export interface View { s: number; x: number; y: number }

export const SHAPES = cityMap.neighborhoods as unknown as Record<string, { d: string; mid: Point }>;
export const WHOLE: Box = [236, 44, 592, 400];

/** Four steps of one color: the darker, the more. */
export const SHADES = ['#e2ebea', '#a9c5c7', '#6c9699', '#2f5d62'];
/** Temperature is the one thing with colors of its own. In blue-green, the hottest places look cold. */
export const HEATS = ['#f3e6d3', '#ebc49a', '#d98d5f', '#b34728'];
export const TINT = '#cfe0e0';
/** Stripes, for a neighborhood without a figure. */
export const NO_FIGURE = 'url(#no-figure)';

export function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, size] as const;
}

/** The scene before this one, for a move that only makes sense coming from there. */
export function useBefore<S>(scene: S): S | null {
  const [seen, setSeen] = useState<{ now: S; before: S | null }>({ now: scene, before: null });
  if (seen.now === scene) return seen.before;
  setSeen({ now: scene, before: seen.now });
  return seen.now;
}

/** For what the dark bars are compared with. */
export const STONE = '#9a8f82';

/**
 * Where a mark is now. Marks that keep their place in the drawing travel from
 * one scene to the next, because v2.css gives their classes a transition:
 * story-piece for a mark that moves, story-grow for a bar or a number on its
 * end, story-draw for a line. `wait` starts one a little after the others.
 */
export const moved = (x: number, y: number, more = '', wait = 0) =>
  ({ transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) ${more}`, '--wait': `${wait.toFixed(3)}s` }) as React.CSSProperties;
/** For what grows when its scene comes on. When the scene ends it fades first, and goes back to nothing out of sight. */
export const growing = (on: boolean) => `story-grow${on ? '' : ' is-off'}`;

/**
 * A bar with a straight edge at zero and round corners at the end that shows the
 * number. It grows from zero when `on` turns true. Give `full` when the length
 * changes from one scene to another, so the bar stretches to the new one.
 */
export function Bar({ x, y, length, thick, fill, on = true, full = length, wait = 0 }: {
  x: number; y: number; length: number; thick: number; fill: string; on?: boolean; full?: number; wait?: number;
}) {
  const r = Math.min(4, full / 2);
  return (
    <path
      d={`M0,0h${full - r}a${r},${r} 0 0 1 ${r},${r}v${thick - 2 * r}a${r},${r} 0 0 1 ${-r},${r}h${r - full}z`} fill={fill}
      className={growing(on)} style={moved(x, y, `scale(${on && full > 0 ? length / full : 0}, 1)`, wait)}
    />
  );
}

/** A column that rises from the floor, straight at the bottom and round at the top. */
export function Column({ x, floor, wide, tall, fill, on = true, wait = 0 }: {
  x: number; floor: number; wide: number; tall: number; fill: string; on?: boolean; wait?: number;
}) {
  const r = Math.min(4, tall / 2);
  return (
    <path
      d={`M0,0v${r - tall}a${r},${r} 0 0 1 ${r},${-r}h${wide - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${tall - r}z`} fill={fill}
      className={growing(on)} style={moved(x, floor, `scale(1, ${on ? 1 : 0})`, wait)}
    />
  );
}

/** Words that ride on the end of a bar or a column, from where it starts to where it ends. */
export function Ride({ from, to, on, wait = 0, children }: { from: Point; to: Point; on: boolean; wait?: number; children: React.ReactNode }) {
  return <g className={`${growing(on)} story-ride`} style={{ ...moved(...(on ? to : from), '', wait), opacity: on ? 1 : 0 }}>{children}</g>;
}

/** The largest view of part of the map that fits in the picture. */
export function fit([bx, by, bw, bh]: Box, w: number, h: number): View {
  const s = Math.min(w / bw, h / bh);
  return { s, x: (w - bw * s) / 2 - bx * s, y: (h - bh * s) / 2 - by * s };
}

/** The picture, its description for people who can't see it, and the line under it. */
export function Frame({ box, w, h, scene, label, caption, onLeave, children }: {
  box: React.RefObject<HTMLDivElement>; w: number; h: number; scene: string; label: string;
  caption: React.ReactNode; onLeave: () => void; children: React.ReactNode;
}) {
  return (
    <figure className={`story-picture is-${scene}`}>
      <div className="story-canvas" ref={box}>
        {w > 0 && (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} onPointerLeave={onLeave}>
            <defs>
              <pattern id="no-figure" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="5" height="5" fill="#fbf8f3" /><line x1="0" y1="0" x2="0" y2="5" stroke="#b9ad9d" strokeWidth="1.2" />
              </pattern>
            </defs>
            {children}
          </svg>
        )}
      </div>
      <figcaption className="story-caption">{caption}</figcaption>
    </figure>
  );
}

/** The city's neighborhoods and its river. What is passed inside is drawn on top, in the map's own units. */
export function CityShapes({ view, on, fill, onPoint, children }: {
  view: View; on: boolean; fill: (key: string) => string | undefined; onPoint: (key: string) => void; children?: React.ReactNode;
}) {
  return (
    <g className="story-map" style={{ opacity: on ? 1 : 0, pointerEvents: on ? undefined : 'none', transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
      <path d={cityMap.river} className="story-river" />
      {NEIGHBORHOODS.map(({ key }) => (
        <path key={key} d={SHAPES[key].d} className="story-place" style={{ fill: fill(key) }} onPointerEnter={() => onPoint(key)} />
      ))}
      {children}
    </g>
  );
}

/** A name set off from its mark by a thin line. */
export function Tag({ from, at, end = 'start', name, value, on }: {
  from: Point; at: Point; end?: 'start' | 'end'; name: string; value?: string; on: boolean;
}) {
  return (
    <g className="story-tag" style={{ opacity: on ? 1 : 0 }}>
      <line x1={from[0]} y1={from[1]} x2={at[0]} y2={at[1] - 5} />
      <text x={at[0] + (end === 'end' ? -5 : 5)} y={at[1]} textAnchor={end}>{name}{value && ` ${value}`}</text>
    </g>
  );
}

/** What each shade on the map means, and the stripes. */
export function Key({ names, shades = SHADES, none }: { names: string[]; shades?: string[]; none?: string }) {
  return (
    <span className="story-key">
      {names.map((name, i) => <span key={name}><i style={{ background: shades[i] }} />{name}</span>)}
      {none && <span><i className="is-none" />{none}</span>}
    </span>
  );
}
