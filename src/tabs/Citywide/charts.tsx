/**
 * Small charts for the topic pages: no axes or gridlines, a zero baseline,
 * and values written on the marks (BRAND_BIBLE.md §3.2). Each chart comes with
 * its numbers in a table for screen readers and anyone who wants them all.
 */

import { useEffect, useRef, useState } from 'react';
import { C } from '../../components/ui/DesignAtoms';

const format = (v: number) => v.toLocaleString();

export function useWidth(initial = 360) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(220, Math.round(entry.contentRect.width))));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

interface Row { label: string; value: number | null }
/** A second line on the same scale. Its rows may cover only some of the years. `name` labels the first line. */
interface Second { name: string; unit: string; label: string; rows: Array<{ label: string; value: number }>; color: string }

function Numbers({ rows, unit, fmt, also }: { rows: Row[]; unit: string; fmt: (v: number) => string; also?: Second }) {
  return (
    <details className="mt-2 text-[13px]" style={{ color: C.muted }}>
      <summary className="cursor-pointer select-none">Show the numbers</summary>
      <table className="mt-2 tnum">
        <thead>
          <tr>
            <th scope="col" className="text-left font-medium pr-6 pb-1">Year</th>
            <th scope="col" className="text-right font-medium pb-1">{unit}</th>
            {also && <th scope="col" className="text-right font-medium pb-1 pl-6">{also.unit}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.label}>
              <td className="pr-6">{r.label}</td>
              <td className="text-right" style={{ color: C.ink }}>{r.value === null ? 'no figure' : fmt(r.value)}</td>
              {also && <td className="text-right pl-6" style={{ color: C.ink }}>{(() => { const v = also.rows.find(a => a.label === r.label)?.value; return v === undefined ? '' : fmt(v); })()}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

interface ChartProps {
  title: string;
  rows: Row[];
  /** Column heading in the table of numbers. */
  unit: string;
  color?: string;
  height?: number;
  fmt?: (v: number) => string;
  /** Top of the scale; set it when two charts must share one. */
  max?: number;
  showNumbers?: boolean;
}

export function ChartTitle({ children }: { children: React.ReactNode }) {
  return <p className="label mb-2" style={{ color: C.muted }}>{children}</p>;
}

/** Line over evenly spaced years. `mark` lists the labels whose values are written on the line. */
export function LineTrend({
  title, rows, unit, color = C.river, height = 170, fmt = format, max, mark, showNumbers = true, also,
}: ChartProps & { mark: string[]; also?: Second }) {
  const { ref, width } = useWidth();
  const pad = { x: 26, top: 26, bottom: 24 };
  const top = max ?? Math.max(...rows.map(r => r.value ?? 0)) * 1.05;
  const x = (i: number) => pad.x + (i / (rows.length - 1)) * (width - pad.x * 2);
  const y = (v: number) => height - pad.bottom - (v / top) * (height - pad.top - pad.bottom);
  const points = rows.flatMap((r, i) => (r.value === null ? [] : [{ ...r, value: r.value, i }]));
  const step = (width - pad.x * 2) / (rows.length - 1);
  const second = also?.rows.map(r => ({ ...r, i: rows.findIndex(y => y.label === r.label) })).filter(r => r.i >= 0) ?? [];
  const end = second[second.length - 1];

  return (
    <figure ref={ref}>
      <ChartTitle>{title}</ChartTitle>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full h-auto" role="img"
        aria-label={`${title}. ${also ? `${also.name}: ` : ''}${points.filter(p => mark.includes(p.label)).map(p => `${p.label}: ${fmt(p.value)}`).join('; ')}${also && end ? `. ${also.label}: ${second[0].label}: ${fmt(second[0].value)}; ${end.label}: ${fmt(end.value)}` : ''}`}>
        <line x1={pad.x - 12} x2={width - pad.x + 12} y1={y(0)} y2={y(0)} stroke={C.rule} />
        <path d={`M${points.map(p => `${x(p.i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' L')}`}
          fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
        {also && end && (
          <g>
            <path d={`M${second.map(p => `${x(p.i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' L')}`}
              fill="none" stroke={also.color} strokeWidth={2} strokeLinejoin="round" />
            <circle cx={x(end.i)} cy={y(end.value)} r={4} fill={also.color} stroke={C.limestone} strokeWidth={2} />
            <text className="serif" x={x(end.i)} y={y(end.value) - 10} textAnchor="middle" fontSize={15} fontWeight={500} fill={C.ink}>{fmt(end.value)}</text>
            <text x={x(second[0].i) - 2} y={y(second[0].value) - 9} fontSize={13} fontWeight={600} fill={C.ink}>{also.label}</text>
            <text x={x(5)} y={y(points[5].value) + 24} textAnchor="end" fontSize={13} fontWeight={600} fill={C.ink}>{also.name}</text>
          </g>
        )}
        {points.map(p => (
          <g key={p.label} textAnchor="middle">
            <rect x={x(p.i) - step / 2} y={0} width={step} height={height} fill="transparent">
              <title>{`${p.label}: ${fmt(p.value)}${also ? (v => (v === undefined ? '' : `, ${also.label.toLowerCase()} ${fmt(v)}`))(second.find(s => s.i === p.i)?.value) : ''}`}</title>
            </rect>
            {mark.includes(p.label) && (
              <>
                <circle cx={x(p.i)} cy={y(p.value)} r={4} fill={color} stroke={C.limestone} strokeWidth={2} />
                <text className="serif" x={x(p.i)} y={y(p.value) - 10} fontSize={15} fontWeight={500} fill={C.ink}>{fmt(p.value)}</text>
                <text x={x(p.i)} y={height - 6} fontSize={13} fill={C.muted}>{p.label}</text>
              </>
            )}
          </g>
        ))}
      </svg>
      {showNumbers && <Numbers rows={rows} unit={unit} fmt={fmt} also={also} />}
    </figure>
  );
}

/**
 * Columns with the value above each one. A null value leaves a labelled gap.
 * When columns are too narrow for every value, only the last, first, highest
 * and lowest are written, where they fit, and the table of numbers is offered
 * instead. When they are too narrow for every year, some years are left out,
 * counting back from the last. `unfinished` says where the records stop in a year
 * they don't cover, such as { 2026: 'to Dec 8' }: that column is paler, and labelled.
 * An empty string makes a column paler without a label; say why under the chart.
 */
export function Columns({
  title, rows, unit, color = C.river, height = 170, fmt = format, max, showNumbers = false, shortLabels = false, unfinished = {},
}: ChartProps & { shortLabels?: boolean; unfinished?: Record<string, string> }) {
  const { ref, width } = useWidth();
  const pad = { top: 22, bottom: rows.some(r => unfinished[r.label]) ? 38 : 22 };
  const top = max ?? Math.max(...rows.map(r => r.value ?? 0));
  const slot = width / rows.length;
  const short = shortLabels || slot < 31;
  const every = Math.ceil((short ? 21 : 31) / slot);
  const bar = Math.min(52, slot - 6);
  const h = (v: number) => (v / top) * (height - pad.top - pad.bottom);
  const base = height - pad.bottom;
  const size = slot < 44 ? 13 : 15;
  const marks = rows.flatMap((r, i) => {
    if (r.value === null) return [];
    const cx = i * slot + slot / 2, half = (fmt(r.value).length * size * 0.54) / 2;
    // Over its column, but never past the edge of the chart.
    const x = Math.min(Math.max(cx, half), width - half);
    return [{ i, cx, half, x, tall: h(r.value) }];
  });
  const crowded = marks.some(m => m.half * 2 > slot - 5);
  const written = new Set<number>();
  if (!crowded) marks.forEach(m => written.add(m.i));
  else {
    const byHeight = [...marks].sort((a, b) => b.tall - a.tall);
    for (const m of [marks[marks.length - 1], marks[0], byHeight[0], byHeight[byHeight.length - 1]]) {
      const blocked = marks.some(o => o.i !== m.i && (
        (o.tall > m.tall + 4 && Math.abs(o.cx - m.x) < bar / 2 + m.half)
        || (written.has(o.i) && Math.abs(o.x - m.x) < o.half + m.half + 4 && Math.abs(o.tall - m.tall) < size)));
      if (!blocked) written.add(m.i);
    }
  }

  return (
    <figure ref={ref}>
      <ChartTitle>{title}</ChartTitle>
      <svg viewBox={`0 0 ${width} ${height}`} className="block w-full h-auto" role="img"
        aria-label={`${title}. ${rows.map(r => `${r.label}${unfinished[r.label] ? ` ${unfinished[r.label]}` : ''}: ${r.value === null ? 'no figure' : fmt(r.value)}`).join('; ')}`}>
        <line x1={0} x2={width} y1={base} y2={base} stroke={C.rule} />
        {rows.map((r, i) => {
          const cx = i * slot + slot / 2;
          return (
            <g key={r.label} textAnchor="middle">
              {r.value !== null && (
                <>
                  <path fill={r.label in unfinished ? '#9fb7b9' : color}
                    d={`M${cx - bar / 2} ${base} v${-Math.max(0, h(r.value) - 3)} q0 -3 3 -3 h${bar - 6} q3 0 3 3 v${Math.max(0, h(r.value) - 3)} Z`}>
                    <title>{`${r.label}: ${fmt(r.value)}`}</title>
                  </path>
                  {written.has(i) && (
                    <text className="serif tnum" x={marks.find(m => m.i === i)!.x} y={base - h(r.value) - 6} fontSize={size}
                      fontWeight={500} fill={C.ink}>{fmt(r.value)}</text>
                  )}
                </>
              )}
              {(rows.length - 1 - i) % every === 0 && (
                <text x={cx} y={base + 16} fontSize={slot < 44 ? 12 : 13} fill={C.muted}>
                  {short ? `’${r.label.slice(-2)}` : r.label}
                </text>
              )}
              {unfinished[r.label] && (
                <text x={Math.min(cx, width - unfinished[r.label].length * 3.3)} y={base + 32} fontSize={12} fill={C.muted}>{unfinished[r.label]}</text>
              )}
            </g>
          );
        })}
      </svg>
      {(showNumbers || crowded) && (
        <Numbers rows={rows.map(r => (unfinished[r.label] ? { ...r, label: `${r.label}, ${unfinished[r.label]}` } : r))} unit={unit} fmt={fmt} />
      )}
    </figure>
  );
}

interface BarRow { label: string; value: number; display: string; color?: string }

/** Horizontal bars, with an optional reference line such as a legal limit. */
export function Bars({ title, rows, max, line }: {
  title: string; rows: BarRow[]; max: number; line?: { value: number; label: string };
}) {
  return (
    <figure>
      <ChartTitle>{title}</ChartTitle>
      <div className="relative">
        <div className="space-y-3">
          {rows.map(r => (
            <div key={r.label}>
              <div className="flex justify-between items-baseline gap-3 mb-1">
                <span className="text-[13px]" style={{ color: C.ink }}>{r.label}</span>
                <span className="serif tnum font-medium whitespace-nowrap" style={{ fontSize: 17, color: C.ink }}>{r.display}</span>
              </div>
              <div className="relative h-2.5 rounded-sm" style={{ background: C.rule }}>
                <div className="h-full rounded-sm" style={{ width: `${Math.min(100, (r.value / max) * 100)}%`, background: r.color ?? C.river }} />
                {line && (
                  <span aria-hidden="true" className="absolute" style={{ left: `${(line.value / max) * 100}%`, top: -3, bottom: -3, width: 2, background: C.ink }} />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
      {line && <p className="fine mt-3">Black line: {line.label}</p>}
    </figure>
  );
}
