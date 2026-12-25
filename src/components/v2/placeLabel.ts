/** Finding room for a name on a chart of dots. */

export interface Box { left: number; right: number; top: number; bottom: number }

/** Public Sans at 15px, semibold: close enough to keep a name on the chart. */
const LETTER = 8.4;

/**
 * Beside, above or below the dot: the first spot that stays on the chart and
 * covers the fewest other dots and names already placed.
 */
export function placeLabel(
  name: string, cx: number, cy: number, width: number, dots: number[][], taken: Box[] = [], letter = LETTER,
): { x: number; y: number; hides: number; box: Box } {
  const w = name.length * letter;
  const spots = [[cx + 12, cy + 5], [cx - 12 - w, cy + 5], [cx - w / 2, cy - 13], [cx - w / 2, cy + 23], [cx + 8, cy - 11], [cx - 8 - w, cy - 11]]
    .filter(([x]) => x >= 0 && x + w <= width)
    .map(([x, y]) => {
      const box = { left: x - 4, right: x + w + 4, top: y - 15, bottom: y + 5 };
      const onDots = dots.filter(([dx, dy]) => dx > box.left - 3 && dx < box.right + 3 && dy > box.top - 3 && dy < box.bottom + 3).length;
      const onNames = taken.filter((t) => t.left < box.right && t.right > box.left && t.top < box.bottom && t.bottom > box.top).length;
      return { x, y, box, hides: onDots + onNames * 3 };
    });
  return spots.reduce((a, b) => (b.hides < a.hides ? b : a));
}
