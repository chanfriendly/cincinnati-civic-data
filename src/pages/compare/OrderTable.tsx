/** All 50 in order, with the actual figures. The scores behind the order stay out: they mean nothing on their own. */

import { useMemo, useState } from 'react';
import { CertaintyMark } from '../../components/v2/Certainty';
import type { Neighborhood } from '../../data/neighborhoods';
import { factFor } from '../../facts/facts';
import { SOURCES } from '../../facts/sources';
import { saveTable, tidy } from '../record/spreadsheet';
import { notPlaced, type Order, type Weighed } from './rank';

/** Rows shown before "Show all". */
const FIRST = 10;

interface Row { nb: Neighborhood; place: number | null }

/** In a file the numbers stand alone, so the heading has to carry the $ or the %. */
const fullUnit = (unit: string) => (unit === 'of residents' ? '% of residents' : unit === 'a month' ? '$ a month' : unit);

function save(rows: Row[], weighed: Weighed[]): void {
  const head = ['Place', 'Neighborhood', ...weighed.map(({ choice, double }) => `${choice.column} (${fullUnit(choice.unit)})${double ? ', counted twice' : ''}`)];
  const line = (r: Row) => [r.place ?? 'Not placed', r.nb.name, ...weighed.map(({ measure }) => tidy(measure.values[r.nb.key] ?? null))];
  const sources = [...new Set(weighed.map((w) => w.choice.source))].map((id) => {
    const s = SOURCES[id];
    return ['Source', s.name, weighed.find((w) => w.choice.source === id)?.measure.years ?? s.years, s.url];
  });
  saveTable('neighborhoods-in-order', [
    head, ...rows.map(line), ['', 'Whole city', ...weighed.map(({ measure }) => tidy(measure.city))], [], ...sources,
  ]);
}

export default function OrderTable({ order, weighed, kept }: { order: Order; weighed: Weighed[]; kept: string[] }) {
  const [all, setAll] = useState(false);
  const rows = useMemo<Row[]>(() => [
    ...order.placed.map(({ nb, place }) => ({ nb, place })),
    ...order.unplaced.map(({ nb }) => ({ nb, place: null })),
  ], [order]);
  const yours = rows.filter((r) => kept.includes(r.nb.key));
  const shown = all ? rows : rows.slice(0, FIRST);
  const rough = useMemo(() => new Set(weighed.flatMap(({ measure }) =>
    rows.filter((r) => factFor(measure, r.nb)?.certainty === 'rough').map((r) => `${measure.id} ${r.nb.key}`))), [weighed, rows]);

  const row = ({ nb, place }: Row, extra = '') => (
    <tr key={`${extra}${nb.key}`} className={extra}>
      <td className="num">{place ?? <><span aria-hidden="true">–</span><span className="sr-only">Not placed</span></>}</td>
      <th scope="row"><a className="link" href={`#neighborhoods/${nb.key}`}>{nb.name}</a></th>
      {weighed.map(({ choice, measure }) => {
        const v = measure.values[nb.key];
        return (
          <td key={choice.id} className="num">
            {rough.has(`${choice.id} ${nb.key}`) && <><CertaintyMark level="rough" /><span className="sr-only">Rough: </span></>}
            {v == null ? 'No figure' : measure.short(v)}
          </td>
        );
      })}
    </tr>
  );

  return (
    <section className="topic-part" aria-labelledby="fit-all">
      <h2 id="fit-all" className="heading">All 50, in order</h2>
      <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="fit-all">
        <table className="source-table record-plain count-table fit-table">
          <thead>
            <tr>
              <th scope="col" className="num">Place</th>
              <th scope="col">Neighborhood</th>
              {weighed.map(({ choice, double }) => (
                <th key={choice.id} scope="col" className="num">{choice.column}<small>{choice.unit}{double && ', counts twice'}</small></th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="fit-city">
              <td />
              <th scope="row">Whole city</th>
              {weighed.map(({ choice, measure }) => <td key={choice.id} className="num">{measure.city === null ? '' : measure.short(measure.city)}</td>)}
            </tr>
            {yours.map((r) => row(r, 'fit-kept'))}
            {shown.map((r) => row(r))}
          </tbody>
        </table>
      </div>
      <div className="fit-tools">
        <button type="button" className="btn" aria-expanded={all} onClick={() => setAll(!all)}>{all ? `Show the first ${FIRST}` : `Show all ${rows.length}`}</button>
        <button type="button" className="btn" onClick={() => save(rows, weighed)}>Save as a spreadsheet</button>
      </div>
      {!all && <p className="print-only fine fit-note">Only the first {FIRST} are printed. To print all {rows.length}, press “Show all {rows.length}” on the page first.</p>}
      {rough.size > 0 && (
        <p className="fine fit-note"><CertaintyMark level="rough" /> marks a rough figure, too uncertain to tell that place from most others.</p>
      )}
      {order.unplaced.length > 0 && <p className="fine fit-note">{notPlaced(order.unplaced, weighed)}</p>}
    </section>
  );
}
