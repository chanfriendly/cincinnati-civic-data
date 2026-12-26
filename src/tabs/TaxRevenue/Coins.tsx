/**
 * Piles of coins: what goes to state and local taxes out of every $100 a
 * household makes. One coin is one dollar, and a part of a dollar is a thinner
 * coin. The first picture is the page's answer, so it stays the only large one.
 */

import itep from '../../../public/data/itep_ohio_incidence.json';
import { SHADES } from '../../pages/story/drawing';
import { useWidth } from '../Citywide/charts';

type Group = (typeof itep.groups)[number];
const groups = itep.groups;
export const lowest = groups[0];
export const top = groups[groups.length - 1];

const NAMES = ['Lowest fifth', 'Second fifth', 'Middle fifth', 'Fourth fifth', 'Next 15%', 'Next 4%', 'Top 1%'];
const [, LIGHT, MIDDLE, DARK] = SHADES;
/** Nobody stacks coins perfectly. */
const NUDGE = [0, 0.02, -0.012, 0.026, -0.02, 0.008, -0.026, 0.014];

export const dollars = (v: number) => `$${v.toFixed(2)}`;
const thousands = (v: number) => `$${Math.round(v / 1000)}k`;
const usd = (v: number) => `$${v.toLocaleString('en-US')}`;

function Pile({ x, floor, value, wide, thick, dark }: { x: number; floor: number; value: number; wide: number; thick: number; dark: boolean }) {
  const rx = wide / 2, ry = rx * 0.2, n = Math.ceil(value - 1e-6);
  return (
    <g stroke="var(--limestone)" strokeWidth="1.1" fill={dark ? DARK : LIGHT}>
      {Array.from({ length: n }, (_, i) => {
        const low = floor - i * thick, high = low - Math.min(1, value - i) * thick, cx = x + NUDGE[i % NUDGE.length] * wide;
        return (
          <g key={i}>
            <path d={`M${cx - rx} ${high}V${low}A${rx} ${ry} 0 0 0 ${cx + rx} ${low}V${high}Z`} />
            <ellipse cx={cx} cy={high} rx={rx} ry={ry} fill={i === n - 1 ? (dark ? MIDDLE : SHADES[0]) : undefined} />
          </g>
        );
      })}
    </g>
  );
}

/** All seven income groups, lowest first. */
export function EveryGroup() {
  const { ref, width: w } = useWidth(1100);
  const small = w < 620, tight = w < 330, pitch = w / groups.length, wide = Math.min(104, pitch * (small ? 0.8 : 0.6)), thick = small ? 13 : 18;
  const head = small ? 24 : 40, floor = head + Math.ceil(lowest.effective_tax_rate_pct) * thick + wide * 0.1, h = floor + (small ? 46 : 62);
  const range = (g: Group, i: number): [string, string] => (
    i === 0 ? ['under', small ? thousands(g.income_high!) : usd(g.income_high!)]
      : g.income_high === null ? ['over', small ? thousands(g.income_low) : usd(g.income_low)]
        : small ? ['to', thousands(g.income_high)] : [pitch > 152 ? `${usd(g.income_low)} to` : 'to', usd(g.income_high)]
  );
  return (
    <figure ref={ref} className="coins">
      <svg
        viewBox={`0 0 ${w} ${h}`} role="img"
        aria-label={`Seven piles of coins, one for each income group in Ohio, for the dollars that go to state and local taxes out of every $100 of income. ${groups.map((g, i) => `${NAMES[i]}, ${g.income_range.toLowerCase()}: ${dollars(g.effective_tax_rate_pct)}`).join('. ')}.`}
      >
        {groups.map((g, i) => {
          const x = (i + 0.5) * pitch, end = i === 0 || i === groups.length - 1, up = floor - g.effective_tax_rate_pct * thick - wide * 0.1;
          return (
            <g key={g.id} textAnchor="middle">
              <Pile x={x} floor={floor} value={g.effective_tax_rate_pct} wide={wide} thick={thick} dark={end} />
              <text x={x} y={up - (small ? 7 : 11)} className={end ? 'coins-big' : 'coins-value'} style={tight && end ? { fontSize: 17 } : undefined}>{small && !end ? g.effective_tax_rate_pct.toFixed(1) : dollars(g.effective_tax_rate_pct)}</text>
              {small ? (
                <>
                  <text x={x} y={floor + 26} className="coins-range" style={tight ? { fontSize: 11.5 } : undefined}>{range(g, i)[0]}</text>
                  <text x={x} y={floor + 41} className="coins-range" style={tight ? { fontSize: 11.5 } : undefined}>{range(g, i)[1]}</text>
                </>
              ) : (
                <>
                  <text x={x} y={floor + 34} className="coins-name">{NAMES[i]}</text>
                  <text x={x} y={floor + 53} className="coins-range">{range(g, i).join(' ')}</text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

const KINDS = [['Sales tax', 'sales_pct'], ['Property tax', 'property_pct'], ['Income tax', 'income_pct']] as const;

/** The lowest fifth beside the top 1%, for each kind of tax. */
export function EachKind() {
  const { ref, width: w } = useWidth(560);
  const small = w < 440, part = w / KINDS.length, wide = Math.min(72, part * 0.36), thick = small ? 12 : 15;
  const most = Math.max(...KINDS.flatMap(([, k]) => [lowest[k], top[k]]));
  const head = 52, floor = head + most * thick + wide * 0.1, h = floor + (small ? 46 : 34);
  return (
    <figure ref={ref} className="coins">
      <svg
        viewBox={`0 0 ${w} ${h}`} role="img"
        aria-label={`Piles of coins for each kind of tax, out of every $100 of income. ${KINDS.map(([name, k]) => `${name}: ${dollars(lowest[k])} from the lowest fifth, ${dollars(top[k])} from the top 1%`).join('. ')}.`}
      >
        {KINDS.map(([name, k], i) => {
          const mid = (i + 0.5) * part, off = wide * (small ? 0.62 : 0.7);
          return (
            <g key={k} textAnchor="middle">
              <text x={mid} y="14" className="coins-name">{name}</text>
              {[lowest, top].map((g, j) => {
                const x = mid + (j ? off : -off), words = j ? ['Top', '1%'] : ['Lowest', 'fifth'];
                return (
                  <g key={g.id}>
                    <Pile x={x} floor={floor} value={g[k]} wide={wide} thick={thick} dark={j === 0} />
                    <text x={x} y={floor - g[k] * thick - wide * 0.1 - 8} className="coins-value">{dollars(g[k])}</text>
                    {small
                      ? words.map((word, l) => <text key={word} x={x} y={floor + 25 + l * 15} className="coins-range">{word}</text>)
                      : <text x={x} y={floor + 28} className="coins-range">{words.join(' ')}</text>}
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
