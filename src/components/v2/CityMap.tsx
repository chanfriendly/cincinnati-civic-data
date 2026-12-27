/**
 * The city, drawn: 50 neighborhoods around a bend in the Ohio River, from the
 * City's own boundaries (src/data/cityMap.json, scripts/build_city_map.py).
 * It is a picture to point at, not a map to measure on.
 *
 * Pointing and tapping work here, but nothing is reachable only here: every
 * page that uses the map also has a plain list of links.
 */

import React, { memo } from 'react';
import cityMap from '../../data/cityMap.json';
import { NEIGHBORHOODS } from '../../data/neighborhoods';

interface Label { x: number; y: number; lines: string[] }
interface Shape { d: string; box: [number, number, number, number]; spot: [number, number]; label: Label | null; big: Label | null; next: string[] }

const SHAPES = cityMap.neighborhoods as unknown as Record<string, Shape>;
const PLACES = cityMap.places as Label[];
const [WIDTH, HEIGHT] = cityMap.viewBox;
const FRAME = cityMap.frame;

/** The part of the drawing that holds the city, for places with no room for the rest of the river. */
export const CITY_CROP: Crop = [236, 40, 592, 412];
export type Crop = [x: number, y: number, w: number, h: number];

/** A crop around one neighborhood that keeps enough of the city to place it. */
export function cropAround(key: string, share = 0.62): Crop {
  const [x0, y0, x1, y1] = SHAPES[key].box;
  const w = CITY_CROP[2] * share, h = CITY_CROP[3] * share;
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  return [
    clamp((x0 + x1) / 2 - w / 2, CITY_CROP[0], CITY_CROP[0] + CITY_CROP[2] - w),
    clamp((y0 + y1) / 2 - h / 2, CITY_CROP[1], CITY_CROP[1] + CITY_CROP[3] - h), w, h,
  ];
}

function MapText({ at, size, className }: { at: Label; size: number; className: string }) {
  const n = at.lines.length;
  return (
    <text className={className} fontSize={size} textAnchor="middle" aria-hidden="true">
      {at.lines.map((line, i) => (
        <tspan key={line} x={at.x} y={at.y + (i - (n - 1) / 2) * size * 1.08 + size * 0.34}>{line}</tspan>
      ))}
    </text>
  );
}

export interface Mark { key: string; text: string }

/** Numbers in small circles, nudged apart where neighborhoods are too small to hold them. */
function Marks({ marks, r }: { marks: Mark[]; r: number }) {
  const at = marks.map((m) => [...SHAPES[m.key].spot] as [number, number]);
  const room = 2 * r + 1;
  for (let pass = 0; pass < 40; pass++) {
    for (let i = 0; i < at.length; i++) {
      for (let j = i + 1; j < at.length; j++) {
        const dx = at[j][0] - at[i][0], dy = at[j][1] - at[i][1];
        const apart = Math.hypot(dx, dy) || 0.01;
        if (apart >= room) continue;
        const push = (room - apart) / 2 / apart;
        at[i] = [at[i][0] - dx * push, at[i][1] - dy * push];
        at[j] = [at[j][0] + dx * push, at[j][1] + dy * push];
      }
    }
  }
  return (
    <g className="citymap-marks" aria-hidden="true">
      {marks.map((m, i) => (
        <g key={m.key}>
          <circle cx={at[i][0]} cy={at[i][1]} r={r} />
          <text x={at[i][0]} y={at[i][1] + r * 0.45} fontSize={r * 1.3} textAnchor="middle">{m.text}</text>
        </g>
      ))}
    </g>
  );
}

/** A dot for each place, in one path so that thousands of them draw quickly. */
function Dots({ at, r }: { at: Array<[lat: number, lng: number]>; r: number }) {
  const d = at.map(([lat, lng]) => `M${((lng - FRAME.west) * FRAME.x).toFixed(1)} ${((FRAME.north - lat) * FRAME.y).toFixed(1)}h.01`).join('');
  return <path d={d} className="citymap-dots" strokeWidth={2 * r} />;
}

export interface Bubble { key: string; value: number }

/** A circle for each neighborhood, its area in proportion, with the number inside where it fits. */
function Bubbles({ of, most, size }: { of: Bubble[]; most: number; size: number }) {
  return (
    <g className="citymap-bubbles" aria-hidden="true">
      {NEIGHBORHOODS.map(({ key }) => {
        const value = of.find((b) => b.key === key)?.value ?? 0, r = Math.sqrt(value / most) * size, [x, y] = SHAPES[key].spot;
        return (
          <g key={key} style={{ transform: `translate(${x}px, ${y}px)` }}>
            <circle r={size} style={{ transform: `scale(${(r / size).toFixed(3)})` }} />
            {r > 9.5 && <text y="3.6">{value}</text>}
          </g>
        );
      })}
    </g>
  );
}

export interface CityMapProps {
  /** What the picture shows, for people who can't see it. */
  label: string;
  /** The neighborhood the page is about, in gold. */
  selected?: string | null;
  /** Pointed at right now: gold, or a dark outline when the map shows a figure. */
  pointed?: string | null;
  /** A fill for each neighborhood, when the map shows a figure. The river goes quiet, so only the figure is in color. */
  fills?: Record<string, string | undefined>;
  /** Drawn with a heavier line. */
  outlined?: string[];
  /** Numbers to place on neighborhoods, and the size of their circles in the drawing's units. */
  marks?: Mark[];
  markSize?: number;
  /** Places to mark with a dot. Like `fills`, they turn the river quiet. */
  dots?: Array<[lat: number, lng: number]>;
  /** A circle on each neighborhood, sized by a count; `most` is the count that gets the largest circle. */
  bubbles?: { of: Bubble[]; most: number };
  /** Anything else drawn over the fills, in this drawing's units. */
  over?: React.ReactNode;
  /** An area to tint under the neighborhoods' lines, as a path in this drawing's units. */
  wash?: string;
  /** Names that fit inside their neighborhoods; 'big' fits fewer, for a map drawn smaller. */
  names?: boolean | 'big';
  crop?: Crop;
  onPick?: (key: string) => void;
  onPoint?: (key: string | null) => void;
  className?: string;
  style?: React.CSSProperties;
}

function CityMap({ label, selected, pointed, fills, outlined, marks, markSize = 9, dots, bubbles, over, wash, names = false, crop, onPick, onPoint, className = '', style }: CityMapProps) {
  const live = !!onPick || !!onPoint;
  const size = names === 'big' ? cityMap.bigFontSize : cityMap.fontSize;
  return (
    <svg
      viewBox={(crop ?? [0, 0, WIDTH, HEIGHT]).join(' ')}
      role="img" aria-label={label}
      className={`citymap ${live ? 'citymap-live' : ''} ${fills || dots || bubbles ? 'citymap-filled' : ''} ${dots ? 'citymap-dotted' : ''} ${className}`} style={style}
      onPointerLeave={onPoint ? () => onPoint(null) : undefined}
    >
      <path d={cityMap.river} className="citymap-river" />
      {NEIGHBORHOODS.map(({ key }) => (
        <path
          key={key} d={SHAPES[key].d}
          className={`citymap-place ${key === selected ? 'is-selected' : ''} ${key === pointed ? 'is-pointed' : ''}`}
          style={fills?.[key] ? { fill: fills[key] } : undefined}
          onPointerEnter={onPoint ? (e) => e.pointerType === 'mouse' && onPoint(key) : undefined}
          onClick={onPick ? () => onPick(key) : undefined}
        />
      ))}
      {wash && <path d={wash} className="citymap-wash" fillRule="evenodd" />}
      {over}
      {/* Under the names, which have a pale edge to stay readable. */}
      {dots && <Dots at={dots} r={dots.length > 1000 ? 1.6 : dots.length > 200 ? 2.4 : 3.4} />}
      {names && NEIGHBORHOODS.map(({ key }) => {
        const at = SHAPES[key][names === 'big' ? 'big' : 'label'];
        return at && <MapText key={key} at={at} size={size} className={`citymap-name ${key === selected || key === pointed ? 'is-on' : ''}`} />;
      })}
      {names && PLACES.map((p) => <MapText key={p.lines.join(' ')} at={p} size={size} className="citymap-elsewhere" />)}
      {/* On top, or the neighborhoods next door would cover half of the line. */}
      {[...new Set([...(outlined ?? []), ...((fills || bubbles) && pointed ? [pointed] : [])])].map((key) => <path key={key} d={SHAPES[key].d} className="citymap-outline" />)}
      {bubbles && <Bubbles {...bubbles} size={26} />}
      {marks && <Marks marks={marks} r={markSize} />}
    </svg>
  );
}

export default memo(CityMap);
