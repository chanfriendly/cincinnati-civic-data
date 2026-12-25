/**
 * Neighborhoods in order, as bars, with a line for the whole city. Each name
 * opens that neighborhood's page, so a list never ends in a dead end.
 */

export interface RankRow {
  key: string;
  name: string;
  value: number;
  /** The figure as it should be written. */
  display: string;
  /** A second figure in small print, such as the count behind a rate. */
  note?: string;
}

interface Props {
  title: string;
  rows: RankRow[];
  /** Value at the end of the bar; keep it the same when the list grows. */
  max: number;
  line?: { value: number; label: string };
}

export default function RankBars({ title, rows, max, line }: Props) {
  const at = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  return (
    <figure className="rank">
      <figcaption className="label">{title}</figcaption>
      <ol>
        {rows.map((r) => (
          <li key={r.key}>
            <a href={`#neighborhoods/${r.key}`}>{r.name}</a>
            <span className="rank-bar" aria-hidden="true">
              <span className="parts-fill" style={{ width: at(r.value) }} />
              {line && <span className="rank-line" style={{ left: at(line.value) }} />}
            </span>
            <span className="tnum rank-value">{r.display}{r.note && <small>{r.note}</small>}</span>
          </li>
        ))}
      </ol>
      {line && <p className="fine">Black line: {line.label}.</p>}
    </figure>
  );
}
