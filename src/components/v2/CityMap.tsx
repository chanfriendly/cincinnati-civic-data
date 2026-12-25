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
interface Shape { d: string; box: [number, number, number, number]; label: Label | null; big: Label | null; next: string[] }

const SHAPES = cityMap.neighborhoods as unknown as Record<string, Shape>;
const PLACES = cityMap.places as Label[];
const [WIDTH, HEIGHT] = cityMap.viewBox;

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

export interface CityMapProps {
  /** What the picture shows, for people who can't see it. */
  label: string;
  /** Drawn in solid river. */
  selected?: string | null;
  /** Pointed at right now. */
  pointed?: string | null;
  /** A fill for each neighborhood, for the story's maps. */
  fills?: Record<string, string | undefined>;
  /** Names that fit inside their neighborhoods; 'big' fits fewer, for a map drawn smaller. */
  names?: boolean | 'big';
  crop?: Crop;
  onPick?: (key: string) => void;
  onPoint?: (key: string | null) => void;
  className?: string;
  style?: React.CSSProperties;
}

function CityMap({ label, selected, pointed, fills, names = false, crop, onPick, onPoint, className = '', style }: CityMapProps) {
  const live = !!onPick || !!onPoint;
  const size = names === 'big' ? cityMap.bigFontSize : cityMap.fontSize;
  return (
    <svg
      viewBox={(crop ?? [0, 0, WIDTH, HEIGHT]).join(' ')}
      role="img" aria-label={label}
      className={`citymap ${live ? 'citymap-live' : ''} ${className}`} style={style}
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
      {names && NEIGHBORHOODS.map(({ key }) => {
        const at = SHAPES[key][names === 'big' ? 'big' : 'label'];
        return at && <MapText key={key} at={at} size={size} className={`citymap-name ${key === selected || key === pointed ? 'is-on' : ''}`} />;
      })}
      {names && PLACES.map((p) => <MapText key={p.lines.join(' ')} at={p} size={size} className="citymap-elsewhere" />)}
    </svg>
  );
}

export default memo(CityMap);
