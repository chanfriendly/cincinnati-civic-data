/**
 * Every neighborhood by income and by how many people live near a frequent
 * bus. Neighborhoods whose census areas mostly hold other people are left out,
 * because the income figure would not be theirs.
 */

import { useState } from 'react';
import transitFile from '../../../public/data/neighborhood_transit_equity.json';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { NEIGHBORHOODS, tractFiguresFit, type Neighborhood } from '../../data/neighborhoods';
import { incomeMoney, pct } from '../../facts/words';
import { useWide } from '../../utils/useWide';

interface Row { key: string; name: string; pctNearFrequent: number; medianIncome: number }

const FITS = new Set(NEIGHBORHOODS.filter((n) => tractFiguresFit(n, '2020')).map((n) => n.key));
const ROWS: Row[] = transitFile.filter((r): r is typeof r & { medianIncome: number } => r.medianIncome !== null && FITS.has(r.key));

function middle(values: number[]): number {
  const s = [...values].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
const MID_INCOME = middle(ROWS.map((r) => r.medianIncome));
const MID_BUS = middle(ROWS.map((r) => r.pctNearFrequent));

/** Beside, above or below the dot: the first spot that stays on the chart and covers the fewest other dots. */
function placeLabel(name: string, cx: number, cy: number, width: number, dots: number[][]): { x: number; y: number } {
  const w = name.length * 8.4;
  const spots = [[cx + 12, cy + 5], [cx - 12 - w, cy + 5], [cx - w / 2, cy - 13], [cx - w / 2, cy + 23], [cx + 8, cy - 11], [cx - 8 - w, cy - 11]]
    .filter(([x]) => x >= 0 && x + w <= width);
  const hidden = ([x, y]: number[]) => dots.filter(([dx, dy]) => dx > x - 6 && dx < x + w + 6 && dy > y - 18 && dy < y + 9).length;
  const [x, y] = spots.reduce((a, b) => (hidden(b) < hidden(a) ? b : a));
  return { x, y };
}

const TICKS = [0, 50_000, 100_000, 150_000];
const TOP = 180_000;

export default function BusesAndIncome({ nb }: { nb: Neighborhood }) {
  const wide = useWide(720);
  const [pointed, setPointed] = useState<string | null>(null);
  const me = ROWS.find((r) => r.key === nb.key);
  const other = pointed && pointed !== nb.key ? ROWS.find((r) => r.key === pointed) : undefined;
  const told = other ?? me;

  const W = wide ? 700 : 350, H = wide ? 380 : 330;
  const L = 46, R = 14, T = 26, B = 44;
  const x = (v: number) => L + (Math.min(v, TOP) / TOP) * (W - L - R);
  const y = (v: number) => T + (1 - v / 100) * (H - T - B);
  const label = me && placeLabel(nb.name, x(me.medianIncome), y(me.pctNearFrequent), W, ROWS.filter((r) => r !== me).map((r) => [x(r.medianIncome), y(r.pctNearFrequent)]));

  return (
    <>
      <p className="record-say">
        {me ? (
          <>
            {nb.name} has {me.medianIncome < MID_INCOME ? 'lower' : 'higher'} incomes than most neighborhoods, and{' '}
            {me.pctNearFrequent < MID_BUS ? 'fewer' : 'more'} of its people live near a frequent bus than in most.
          </>
        ) : (
          <>
            {nb.name} isn’t on this chart. Its census areas mostly hold people who live elsewhere, so the income figure
            isn’t its own.
          </>
        )}
      </p>
      <figure className="record-chart">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${ROWS.length} neighborhoods by household income and the share of people near a frequent bus. The table below has every figure.`}>
          <text x={L} y={14} className="record-axis">People near a frequent bus</text>
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} className="record-grid" />
              <text x={L - 8} y={y(v) + 4.5} textAnchor="end" className="record-axis">{v}%</text>
            </g>
          ))}
          {TICKS.map((v) => (
            <text key={v} x={x(v)} y={H - B + 19} textAnchor="middle" className="record-axis">{v === 0 ? '$0' : `$${v / 1000}k`}</text>
          ))}
          <text x={W - R} y={H - 4} textAnchor="end" className="record-axis">Typical household income</text>
          <line x1={x(MID_INCOME)} x2={x(MID_INCOME)} y1={y(100)} y2={y(0)} className="record-mid" />
          <line x1={L} x2={W - R} y1={y(MID_BUS)} y2={y(MID_BUS)} className="record-mid" />
          {ROWS.map((r) => (
            <g key={r.key} onPointerEnter={() => setPointed(r.key)} onPointerLeave={() => setPointed(null)} onClick={() => setPointed(r.key)}>
              <circle cx={x(r.medianIncome)} cy={y(r.pctNearFrequent)} r={13} fill="transparent" />
              <circle
                cx={x(r.medianIncome)} cy={y(r.pctNearFrequent)} r={r.key === nb.key ? 7 : 5}
                className={`record-dot${r.key === nb.key ? ' is-here' : ''}${r.key === pointed ? ' is-pointed' : ''}`}
              />
            </g>
          ))}
          {me && (
            <text x={label!.x} y={label!.y} className="record-name">{nb.name}</text>
          )}
        </svg>
        <figcaption>
          {told
            ? <><strong>{told.name}.</strong> {pct(told.pctNearFrequent)} of people live near a frequent bus. The typical household makes {incomeMoney(told.medianIncome)} a year.</>
            : 'Point at a dot to see which neighborhood it is.'}
        </figcaption>
      </figure>
      <p className="fine">
        Each dot is a neighborhood. The dashed lines mark the one in the middle. “Near” is a quarter mile in a straight
        line, and “frequent” is a bus about every 15 minutes on weekdays from 7 AM to 7 PM, counting every route at the
        stop. Income alone doesn’t explain where buses run. Routes also follow jobs and how many people live nearby.
      </p>
      <Point title="The same figures as a table">
        <table className="source-table record-table record-plain">
          <thead><tr><th scope="col">Neighborhood</th><th scope="col">Near a frequent bus</th><th scope="col">Typical household income</th></tr></thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.key}>
                <th scope="row">{r.name}</th>
                <td>{pct(r.pctNearFrequent)}</td>
                <td>{incomeMoney(r.medianIncome)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Point>
      <p className="source-line">
        Sources: <Out href="https://www.go-metro.com/about-metro/developer-data/">Metro’s published schedule</Out>;{' '}
        <Out href="https://data.census.gov/">U.S. Census Bureau</Out>, 2020 Census and American Community Survey.
      </p>
    </>
  );
}
