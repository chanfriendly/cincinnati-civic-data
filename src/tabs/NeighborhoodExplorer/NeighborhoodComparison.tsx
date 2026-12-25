/**
 * Two neighborhoods side by side on the measures the user chose: each
 * measure's score and the value behind it.
 *
 * Series use the fixed keys "a" and "b": Recharts reads a dot in a dataKey as
 * a path, so keying bars by name ("Mt. Adams") drew nothing for the five
 * "Mt." neighborhoods.
 */

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import type { Dimension, NeighborhoodScore } from '../../types';
import { C } from '../../components/ui/DesignAtoms';
import { DIMENSION_BY_ID } from './dimensions';

const COLOR_A = C.riverDeep;
const COLOR_B = C.ochre;

interface Props {
  scores: NeighborhoodScore[];
  dimensions: Dimension[];
}

export default function NeighborhoodComparison({ scores, dimensions }: Props) {
  const { t } = useTranslation();
  const [keyA, setKeyA] = useState('');
  const [keyB, setKeyB] = useState('');

  const options = useMemo(() => [...scores].sort((x, y) => x.name.localeCompare(y.name)), [scores]);
  const A = scores.find((s) => s.key === keyA) ?? null;
  const B = scores.find((s) => s.key === keyB) ?? null;
  const active = dimensions.filter((d) => d.enabled);

  const rows = useMemo(() => {
    if (!A || !B) return [];
    return active.map((d) => {
      const def = DIMENSION_BY_ID.get(d.id)!;
      const rawA = def.value(A.rawMetrics);
      const rawB = def.value(B.rawMetrics);
      return {
        id: d.id,
        label: t(def.labelKey, def.label),
        a: A.dimensionScores[d.id],
        b: B.dimensionScores[d.id],
        valueA: rawA !== undefined ? def.format(rawA) : 'No data',
        valueB: rawB !== undefined ? def.format(rawB) : 'No data',
      };
    });
  }, [A, B, active, t]);

  const select = (value: string, onChange: (v: string) => void, other: string, label: string, color: string) => (
    <div className="flex-1">
      <label className="block text-[13px] font-semibold mb-1" style={{ color }}>
        {label}
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="mt-1 w-full text-[15px] px-3 py-2 rounded-md normal-case tracking-normal font-normal"
          style={{ border: `1px solid ${color}`, color: C.ink, background: '#fff' }}
        >
          <option value="">Select…</option>
          {options.filter((s) => s.key !== other).map((s) => (
            <option key={s.key} value={s.key}>{s.name}</option>
          ))}
        </select>
      </label>
    </div>
  );

  return (
    <div className="rounded-md p-5" style={{ background: C.paper, border: `1px solid ${C.rule}` }}>
      <h2 className="text-lg font-semibold mb-1" style={{ color: C.ink }}>Compare two neighborhoods</h2>
      <p className="text-[13px] mb-4" style={{ color: C.muted }}>
        Scores on the measures you chose, with the numbers behind them.
      </p>

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        {select(keyA, setKeyA, keyB, 'First neighborhood', COLOR_A)}
        {select(keyB, setKeyB, keyA, 'Second neighborhood', COLOR_B)}
      </div>

      {(!A || !B) && (
        <p className="text-center text-[15px] py-8" style={{ color: C.muted }}>Choose two neighborhoods to compare them.</p>
      )}

      {A && B && active.length === 0 && (
        <p className="text-center text-[15px] py-8" style={{ color: C.muted }}>
          Turn on at least one measure in the panel to compare these neighborhoods.
        </p>
      )}

      {A && B && active.length > 0 && (
        <>
          <p className="text-[15px] mb-4" style={{ color: C.ink }}>
            Overall score for your choices:{' '}
            <strong style={{ color: COLOR_A }}>{A.name} {A.hasInsufficientData ? '(not enough data)' : A.compositeScore}</strong>
            {' · '}
            <strong style={{ color: COLOR_B }}>{B.name} {B.hasInsufficientData ? '(not enough data)' : B.compositeScore}</strong>
          </p>

          <div className="flex gap-5 mb-2 text-[13px]" style={{ color: C.ink }}>
            {[{ n: A.name, c: COLOR_A }, { n: B.name, c: COLOR_B }].map(({ n, c }) => (
              <span key={n} className="inline-flex items-center gap-1.5">
                <span aria-hidden style={{ display: 'inline-block', width: 12, height: 12, borderRadius: 2, background: c }} />
                {n}
              </span>
            ))}
          </div>

          <div aria-hidden>
            <ResponsiveContainer width="100%" height={Math.max(160, rows.length * 48)}>
              <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 16, bottom: 16, left: 8 }} barCategoryGap="28%" barGap={2}>
                <CartesianGrid horizontal={false} stroke={C.rule} />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 10, fill: C.muted }} ticks={[0, 25, 50, 75, 100]} />
                <YAxis dataKey="label" type="category" tick={{ fontSize: 11, fill: C.ink }} width={130} />
                <Tooltip
                  formatter={(value, _name, item) => {
                    const p = item.payload as (typeof rows)[number];
                    const isA = item.dataKey === 'a';
                    const raw = isA ? p.valueA : p.valueB;
                    const shown = value === null || value === undefined
                      ? (raw === 'No data' ? 'No data' : `Not ranked (${raw})`)
                      : `${value} / 100 (${raw})`;
                    return [shown, isA ? A.name : B.name];
                  }}
                  contentStyle={{ fontSize: 12 }}
                />
                <Bar dataKey="a" name={A.name} fill={COLOR_A} radius={[0, 3, 3, 0]} maxBarSize={16} />
                <Bar dataKey="b" name={B.name} fill={COLOR_B} radius={[0, 3, 3, 0]} maxBarSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto mt-4">
            <table className="w-full text-[13px]">
              <caption className="sr-only">Scores and values for {A.name} and {B.name}</caption>
              <thead>
                <tr style={{ borderBottom: `1px solid ${C.rule}` }}>
                  <th scope="col" className="text-left py-1.5 pr-3 font-semibold" style={{ color: C.muted }}>Measure</th>
                  <th scope="col" className="text-right py-1.5 px-2 font-semibold" style={{ color: COLOR_A }}>{A.name}</th>
                  <th scope="col" className="text-right py-1.5 pl-2 font-semibold" style={{ color: COLOR_B }}>{B.name}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} style={{ borderTop: `1px solid ${C.rule}` }}>
                    <th scope="row" className="py-2 pr-3 text-left font-medium" style={{ color: C.ink }}>{r.label}</th>
                    <td className="py-2 px-2 text-right tnum">
                      <span className={r.a !== null && r.b !== null && r.a > r.b ? 'font-semibold' : ''} style={{ color: C.ink }}>
                        {r.a === null ? (r.valueA === 'No data' ? '—' : 'Not ranked') : `${r.a} / 100`}
                      </span>
                      <br />
                      <span style={{ color: C.muted }}>{r.valueA}</span>
                    </td>
                    <td className="py-2 pl-2 text-right tnum">
                      <span className={r.a !== null && r.b !== null && r.b > r.a ? 'font-semibold' : ''} style={{ color: C.ink }}>
                        {r.b === null ? (r.valueB === 'No data' ? '—' : 'Not ranked') : `${r.b} / 100`}
                      </span>
                      <br />
                      <span style={{ color: C.muted }}>{r.valueB}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="text-[13px] mt-3" style={{ color: C.muted }}>
            A score of 70 means as good as or better than 70% of the other neighborhoods on that measure.
            Scores show order, not the size of a difference; compare the values underneath.
          </p>
        </>
      )}
    </div>
  );
}
