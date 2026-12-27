/**
 * The tax breaks as 100 coins on the city map, one for each 1% of the value left
 * untaxed. They are piled on the neighborhoods that got them, or on the ones that
 * would have if every home had gotten the same. The front page draws the first
 * set. The story moves the coins from one to the other.
 */

import { CITY, PLACES } from './breaks';
import { SHAPES } from './drawing';

export interface Pile { key: string; x: number; y: number; coins: number }

export const COIN = { wide: 12, deep: 4.6, thick: 5.2 };

export const homesShare = (key: string) => (PLACES[key].homes / CITY.homes) * 100;
export const valueShare = (key: string) => (PLACES[key].value / CITY.value) * 100;

/** Whole coins that add up to 100: everyone's share rounded down, and the rest to those who lost most by it. */
function dealt(shareOf: (key: string) => number): Array<[key: string, coins: number]> {
  const shares = Object.keys(PLACES).map((key) => ({ key, share: shareOf(key), coins: Math.floor(shareOf(key)) }));
  const left = 100 - shares.reduce((n, s) => n + s.coins, 0);
  [...shares].sort((a, b) => (b.share - b.coins) - (a.share - a.coins)).slice(0, left).forEach((s) => { s.coins += 1; });
  return shares.filter((s) => s.coins > 0).map((s) => [s.key, s.coins]);
}

/** Each pile stands in its neighborhood, or just beside it where they'd cover each other. The nearest is drawn last. */
function placed(shareOf: (key: string) => number): Pile[] {
  const all = dealt(shareOf).map(([key, coins]) => ({ key, coins, x: SHAPES[key].mid[0], y: SHAPES[key].mid[1] }));
  for (let round = 0; round < 80; round += 1) {
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        const a = all[i], b = all[j], dx = b.x - a.x, dy = (b.y - a.y) * 1.3, far = Math.hypot(dx, dy) || 0.01, over = 2 * COIN.wide + 1.5 - far;
        if (over <= 0) continue;
        const ux = (dx / far) * over * 0.5, uy = (dy / far) * over * 0.38;
        a.x -= ux; a.y -= uy; b.x += ux; b.y += uy;
      }
    }
  }
  return all.sort((a, b) => a.y - b.y);
}
/** Where the breaks went. */
export const PILES = placed(valueShare);

/** Every coin from the back of the map to the front, and from the bottom of its pile up. */
const single = (piles: Pile[]) => piles.flatMap(({ key, x, y, coins }) => [...Array(coins)].map((_, i) => ({ key, x, y: y - i * COIN.thick })));
/** The same 100 coins, where they went and where an equal share for every home would put them. In that order none is ever drawn over one in front of it. */
export const WENT = single(PILES), EVEN = single(placed(homesShare));

/** One coin seen from a little above: its edge, and its face. */
const { wide: W, deep: D, thick: T } = COIN;
export const EDGE = `M${-W} ${-T}v${T}a${W} ${D} 0 0 0 ${2 * W} 0v${-T}z`;
export const FACE = `M${-W} ${-T}a${W} ${D} 0 0 1 ${2 * W} 0a${W} ${D} 0 0 1 ${-2 * W} 0z`;
