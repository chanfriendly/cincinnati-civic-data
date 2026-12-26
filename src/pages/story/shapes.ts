/** Shapes that more than one picture is drawn with: small houses, and a rectangle filled with blocks. */

/** The outlines of some houses in a grid, `across` to a row, counted from the top left. */
export function houses(from: number, to: number, pitch: number, across = 10): string {
  const s = pitch * 0.76, roof = s * 0.42;
  return Array.from({ length: to - from }, (_, i) => from + i)
    .map((i) => `M${(i % across) * pitch},${Math.floor(i / across) * pitch + roof}l${s / 2},${-roof}l${s / 2},${roof}v${s * 0.56}h${-s}z`).join('');
}

export interface Block { x: number; y: number; w: number; h: number }
/** Fills a rectangle with one block for each number, each block's area in proportion and as near to square as it can be. */
export function blocksIn(sizes: number[], x: number, y: number, w: number, h: number): Block[] {
  const all = sizes.reduce((a, b) => a + b, 0), scale = (w * h) / all, out: Block[] = [];
  let i = 0;
  while (i < sizes.length) {
    const side = Math.min(w, h);
    const worst = (row: number[]) => {
      const area = row.reduce((a, b) => a + b, 0) * scale;
      return Math.max((side * side * Math.max(...row) * scale) / (area * area), (area * area) / (side * side * Math.min(...row) * scale));
    };
    let row = [sizes[i]];
    while (i + row.length < sizes.length && worst([...row, sizes[i + row.length]]) <= worst(row)) row = [...row, sizes[i + row.length]];
    const deep = (row.reduce((a, b) => a + b, 0) * scale) / side;
    let along = 0;
    for (const n of row) {
      const long = (n * scale) / deep;
      out.push(w < h ? { x: x + along, y, w: long, h: deep } : { x, y: y + along, w: deep, h: long });
      along += long;
    }
    if (w < h) { y += deep; h -= deep; } else { x += deep; w -= deep; }
    i += row.length;
  }
  return out;
}

/** A head and shoulders, `s` wide and a little taller, with its top left corner at x, y. */
export const person = (x: number, y: number, s: number) =>
  `M${x + s / 2},${y}a${s * 0.21},${s * 0.21} 0 1 1 -.01,0zM${x},${y + s * 1.02}v${-s * 0.2}a${s * 0.3},${s * 0.3} 0 0 1 ${s * 0.3},${-s * 0.3}h${s * 0.4}a${s * 0.3},${s * 0.3} 0 0 1 ${s * 0.3},${s * 0.3}v${s * 0.2}z`;
