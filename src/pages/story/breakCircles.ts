/**
 * The city as circles, one for each neighborhood, for the tax break story and
 * its picture on the front page. All the circles together cover the same area
 * both times: once shared out by homes, and once by the value left untaxed. So
 * a neighborhood whose circle swells got more than its share.
 */

import cityMap from '../../data/cityMap.json';
import { BIGGEST, CITY, EAST, PLACES } from './breaks';

export interface Circle { key: string; x: number; y: number; r: number }

const MIDS = cityMap.neighborhoods as unknown as Record<string, { mid: number[] }>;
/** The two groups the story compares. */
const TOLD = [...EAST.keys, ...BIGGEST.keys];

export const homesShare = (key: string) => (PLACES[key].homes / CITY.homes) * 100;
export const valueShare = (key: string) => (PLACES[key].value / CITY.value) * 100;
/** How large a circle is for a share of the city, in the map's units. */
const radius = (share: number) => 14 * Math.sqrt(share);
/** The size of a neighborhood's circle by homes, drawn as a ring once the circles go by value. */
export const ringOf = (key: string) => radius(homesShare(key));

/** Puts each circle as near its neighborhood as it can be without covering another. `room` is how much space it needs. */
function placed(sizeOf: (key: string) => number, room = sizeOf): Circle[] {
  const all = Object.keys(PLACES).map((key) => {
    const [x, y] = MIDS[key].mid;
    return { key, x, y, r: room(key), home: [x, y] };
  });
  for (let round = 0; round < 260; round += 1) {
    if (round < 130) for (const c of all) { c.x += (c.home[0] - c.x) * 0.04; c.y += (c.home[1] - c.y) * 0.04; }
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        const a = all[i], b = all[j], apart = a.r + b.r + 1.6, dx = b.x - a.x, dy = b.y - a.y;
        if (Math.abs(dx) >= apart || Math.abs(dy) >= apart) continue;
        const far = Math.hypot(dx, dy) || 0.01, over = apart - far;
        if (over <= 0) continue;
        const part = b.r / (a.r + b.r), ux = (dx / far) * over, uy = (dy / far) * over; // the smaller one gives way
        a.x -= ux * part; a.y -= uy * part; b.x += ux * (1 - part); b.y += uy * (1 - part);
      }
    }
  }
  return all.map(({ key, x, y }) => ({ key, x, y, r: sizeOf(key) }));
}

export const BY_HOMES = placed(ringOf);
const byValue = (key: string) => radius(valueShare(key));
/** The eight the story follows keep room for their rings. */
export const BY_VALUE = placed(byValue, (key) => (TOLD.includes(key) ? Math.max(byValue(key), ringOf(key)) : byValue(key)));

/** The part of the map that holds every circle, both times. */
const both = [...BY_HOMES, ...BY_VALUE].map((c) => ({ ...c, r: Math.max(c.r, TOLD.includes(c.key) ? ringOf(c.key) : 0) }));
const left = Math.min(...both.map((c) => c.x - c.r)), top = Math.min(...both.map((c) => c.y - c.r));
export const EXTENT: [x: number, y: number, w: number, h: number] =
  [left, top, Math.max(...both.map((c) => c.x + c.r)) - left, Math.max(...both.map((c) => c.y + c.r)) - top];
