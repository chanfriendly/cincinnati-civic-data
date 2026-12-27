/** Shapes that more than one picture is drawn with: small houses, a rectangle filled with blocks, a figure, and a crowd of dots. */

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

/** The same shuffle every time, so a crowd never changes between visits. */
function shuffled(n: number): number[] {
  const list = Array.from({ length: n }, (_, i) => i);
  let seed = 11;
  for (let i = n - 1; i > 0; i -= 1) {
    seed = (seed * 48271) % 2147483647;
    const j = seed % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export interface Crowd { /** Its radius, when dots are one unit apart. */ r: number; dark: string; rest: string }
/**
 * A round crowd of `n` dots. A few `dark` ones are mixed in among the rest. When there are many, mixing makes the
 * whole crowd shimmer, so `settled` puts them together at the bottom. Draw each path as a line with round ends, as wide as a dot.
 */
export function crowd(n: number, dark: number, settled = false): Crowd {
  const turn = Math.PI * (3 - Math.sqrt(5)), apart = 1 / Math.sqrt(Math.PI);
  const dots = Array.from({ length: n }, (_, i) => {
    const far = apart * Math.sqrt(i + 0.5) * 1.06;
    return [far * Math.cos(i * turn), far * Math.sin(i * turn)];
  });
  /** The dots in the order they turn dark. */
  const order = settled ? dots.sort((a, b) => b[1] - a[1]) : shuffled(n).map((i) => dots[i]), paths = ['', ''];
  order.forEach(([x, y], i) => { paths[i < dark ? 0 : 1] += `M${x.toFixed(2)} ${y.toFixed(2)}h.01`; });
  return { r: apart * Math.sqrt(n) * 1.06 + 0.4, dark: paths[0], rest: paths[1] };
}
