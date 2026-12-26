/**
 * $100 cut into its parts: one block for each thing the money went to, each
 * block's area in proportion. The largest two are dark, because they are what
 * the sentence above the picture is about. Every block carries its name: on a
 * narrow screen the ones too small for it become one block, listed underneath.
 */

import { blocksIn } from '../../pages/story/shapes';
import { useWidth } from '../Citywide/charts';

export interface Part { id: string; label: string; display: string; note?: string; value: number; dark?: boolean }

const GAP = 3;
const said = (p: Part) => `${p.label}: ${p.display}${p.note ? `, ${p.note}` : ''}`;
const lower = (label: string) => label.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());

/** Whether a name fits a block, from its longest word and about how many lines it takes. */
function fits(label: string, w: number, h: number, letter: number): boolean {
  const room = w - 18, longest = Math.max(...label.split(' ').map((word) => word.length));
  if (longest * letter > room) return false;
  let lines = 1, used = 0;
  for (const word of label.split(' ')) {
    const wide = (word.length + 1) * letter;
    if (used && used + wide > room + letter) { lines += 1; used = 0; }
    used += wide;
  }
  return lines * 18 + 38 <= h;
}

export default function Hundred({ caption, parts }: { caption: string; parts: Part[] }) {
  const { ref, width: w } = useWidth(1100);
  const small = w < 620, h = small ? Math.round(w * 1.5) : 440;
  const lay = (list: Part[]) => {
    const blocks = blocksIn(list.map((p) => p.value), 0, 0, w, h);
    return list.map((p, i) => ({ ...p, ...blocks[i], named: fits(p.label, blocks[i].w - GAP, blocks[i].h - GAP, p.dark ? 8.6 : 7.6) }));
  };
  let drawn = lay(parts), joined: Part[] = [];
  const unnamed = drawn.filter((p) => !p.named);
  if (unnamed.length > 1 || unnamed.some((p) => p.w < 48 || p.h < 42 || p.display.startsWith('under'))) {
    // Everything from the first block without room for its name to the end, so the blocks stay in order of size.
    joined = parts.slice(parts.findIndex((p) => p.id === unnamed[0].id));
    const value = joined.reduce((n, p) => n + p.value, 0), all = parts.reduce((n, p) => n + p.value, 0);
    drawn = lay([...parts.filter((p) => !joined.includes(p)), { id: 'joined', label: 'Smaller things', display: `$${Math.round((100 * value) / all)}`, value }]);
  }
  return (
    <figure className="hundred" ref={ref}>
      <figcaption className="label">{caption}</figcaption>
      <div
        className="hundred-box" style={{ height: h }} role="img"
        aria-label={`${caption}. ${parts.map(said).join('. ')}.`}
      >
        {drawn.map((p) => (
          <div
            key={p.id} className={p.dark ? 'is-dark' : undefined} title={said(p)}
            style={{ left: `${(100 * p.x) / w}%`, top: p.y, width: `calc(${(100 * p.w) / w}% - ${GAP}px)`, height: p.h - GAP }}
          >
            <b>{p.display}</b>
            {p.named && <span>{p.label}</span>}
            {p.named && p.note && p.w > 150 && p.h > 110 && <small>{p.note}</small>}
          </div>
        ))}
      </div>
      {joined.length > 0 && <p className="fine">Smaller things: {joined.map((p) => `${lower(p.label)} ${p.display}`).join(', ')}.</p>}
      {joined.length === 0 && unnamed.length === 1 && <p className="fine">The block marked {unnamed[0].display} is {lower(unnamed[0].label)}.</p>}
    </figure>
  );
}
