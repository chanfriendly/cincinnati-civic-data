/** What the two climate pages share: choosing a neighborhood, and the switch above a map. */

import { NEIGHBORHOODS } from '../../data/neighborhoods';

export function PickPlace({ id, value, onChange }: { id: string; value: string; onChange: (key: string) => void }) {
  return (
    <>
      <label htmlFor={id} className="picker-place" style={{ marginTop: 16 }}>Neighborhood</label>
      <select id={id} className="select" style={{ maxWidth: 420 }} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose one</option>
        {NEIGHBORHOODS.map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}
      </select>
    </>
  );
}

export function Switch<T extends string | number>({ name, legend, options, value, onChange }: {
  name: string; legend: string; options: Array<{ id: T; name: string }>; value: T; onChange: (id: T) => void;
}) {
  return (
    <fieldset className="map-switch">
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.id}><input type="radio" name={name} checked={o.id === value} onChange={() => onChange(o.id)} />{o.name}</label>
      ))}
    </fieldset>
  );
}
