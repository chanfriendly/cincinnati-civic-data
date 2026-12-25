/** A short list with bars: what people ask 311 for, how often each group is stopped, what a complaint led to. */

import { Fragment } from 'react';
import type { Tally } from '../../facts/types';
import { count } from '../../facts/words';

export interface TallyRow extends Tally {
  /** The figure as it should be written, when it isn't a plain count. */
  display?: string;
  /** What the label means, in small print under it. */
  more?: string;
  /** A second figure in small print, such as the count behind a rate. */
  note?: string;
}

interface Props {
  rows: TallyRow[];
  /** What the list shows. Read aloud only, unless `titled`. */
  caption: string;
  titled?: boolean;
  /** Value at the end of the bar, if not the largest one here. */
  max?: number;
}

export default function TallyBars({ rows, caption, titled, max }: Props) {
  const top = max ?? Math.max(1e-9, ...rows.map((r) => r.value));
  return (
    // Roles are spelled out because the phone layout changes how rows are drawn, and some browsers then stop reading them as a table.
    <table role="table" className={titled ? 'tally tally-titled' : 'tally'}>
      <caption className={titled ? 'label' : 'sr-only'}>{caption}</caption>
      <tbody>
        {rows.map((r) => (
          <Fragment key={r.label}>
            <tr role="row">
              <th role="rowheader" scope="row">{r.label}</th>
              <td className="parts-bar" aria-hidden="true">
                <span className="parts-fill" style={{ width: `${Math.min(100, (r.value / top) * 100)}%` }} />
              </td>
              <td role="cell" className="tnum parts-value">{r.display ?? count(r.value)}{r.note && <><span className="sr-only">, </span><small>{r.note}</small></>}</td>
            </tr>
            {r.more && <tr role="row" className="tally-more"><td role="cell" colSpan={3}>{r.more}</td></tr>}
          </Fragment>
        ))}
      </tbody>
    </table>
  );
}
