/** A short tally of records as a list with bars: what people ask 311 for, what the Water Works has done. */

import type { Tally } from '../../facts/types';
import { count } from '../../facts/words';

export default function TallyBars({ rows, caption }: { rows: Tally[]; caption: string }) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return (
    <table className="tally">
      <caption className="sr-only">{caption}</caption>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <th scope="row">{r.label}</th>
            <td className="parts-bar" aria-hidden="true">
              <span className="parts-fill" style={{ width: `${(r.value / top) * 100}%` }} />
            </td>
            <td className="tnum parts-value">{count(r.value)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
