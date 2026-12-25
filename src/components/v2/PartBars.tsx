/** A makeup (race, age) as bars, with a notch where the city is. */

import type { Part } from '../../facts/types';
import { pct } from '../../facts/words';

export default function PartBars({ parts, name }: { parts: Part[]; name: string }) {
  const top = Math.max(...parts.flatMap((p) => [p.value, p.city]));
  return (
    <figure className="parts">
      <table>
        <caption className="sr-only">{name} and the city, by share of residents</caption>
        <thead className="sr-only"><tr><th>Group</th><th>{name}</th><th>City</th></tr></thead>
        <tbody>
          {parts.map((p) => (
            <tr key={p.label}>
              <th scope="row">{p.label}</th>
              <td className="parts-bar" aria-hidden="true">
                <span className="parts-fill" style={{ width: `${(p.value / top) * 100}%` }} />
                <span className="parts-city" style={{ left: `${(p.city / top) * 100}%` }} />
              </td>
              <td className="tnum parts-value">{pct(p.value)}</td>
              <td className="tnum parts-value parts-cityvalue"><span className="parts-citylabel">City </span>{pct(p.city)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <figcaption className="strip-caption">Bars are {name}. The notch is the city.</figcaption>
    </figure>
  );
}
