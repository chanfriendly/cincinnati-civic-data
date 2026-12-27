/**
 * The picture beside the story. It is one drawing that changes as the words go
 * by: the map colors in, its neighborhoods become dots, and the dots line up by
 * income and then in order. A dot is the same neighborhood on both charts, and
 * its height is its life expectancy. At the end, small dots are people who died
 * early in Avondale and Hyde Park, first together and then by cause.
 *
 * The words say everything the picture does. It moves only when the reader
 * scrolls, and it changes without moving for people who ask for less motion.
 */

import React, { useMemo, useState } from 'react';
import cityMap from '../../data/cityMap.json';
import { getNeighborhood } from '../../data/neighborhoods';
import { CityShapes, Frame, Key, NO_FIGURE, SHADES, TINT, Tag, WHOLE, fit, useSize, type Box, type Point } from './drawing';
import { count } from '../../facts/words';
import { CAUSES, EARLY, FROM, TO } from './early';
import { CITY, LIVES, lifeOf, type Life } from './lives';
import { crowd } from './shapes';

export type Scene = 'two' | 'city' | 'all' | 'care' | 'income' | 'sure' | 'early' | 'causes' | 'yours';

const NEAR_AVONDALE: Box = [540, 170, 118, 112];

/** The darker, the longer. */
const SHADE_NAMES = ['Under 70 years', '70 to 75', '75 to 80', '80 or more'];
const shade = (years: number) => SHADES[years < 70 ? 0 : years < 75 ? 1 : years < 80 ? 2 : 3];

const CHARTS: Scene[] = ['income', 'sure', 'yours'];
const TWO = ['avondale', 'hydepark'];
/** Early deaths, a dot for each. */
const PAIR = [
  { name: 'Avondale', n: EARLY.avondale, color: SHADES[3], ...crowd(EARLY.avondale, EARLY.avondale) },
  { name: 'Hyde Park', n: EARLY.hydepark, color: SHADES[1], ...crowd(EARLY.hydepark, EARLY.hydepark) },
];
/** `n` dots in columns of `tall`, one unit apart. */
const strip = (n: number, tall: number) => Array.from({ length: n }, (_, i) => `M${Math.floor(i / tall) + 0.5} ${(i % tall) + 0.5}h.01`).join('');

const YEARS: [number, number] = [57, 94];
const MOST_INCOME = 108000;

/** Where each hospital's name goes, from its mark. */
const HOSPITAL_NAMES: Record<string, { dx: number; dy: number; end?: 'middle' }> = {
  'Cincinnati Children’s': { dx: 14, dy: 1 },
  'UC Medical Center': { dx: 14, dy: 9 },
  VA: { dx: 0, dy: -14, end: 'middle' },
  'Good Samaritan': { dx: 0, dy: 24, end: 'middle' },
  'Christ Hospital': { dx: 14, dy: 5 },
};

const LABELS: Record<Scene, string> = {
  two: 'A map of Cincinnati with two neighborhoods filled in: Avondale, 70.6 years, and Hyde Park, 83.4 years, three miles apart.',
  city: `A map of Cincinnati. Life expectancy for the whole city: ${CITY} years.`,
  all: 'A map of Cincinnati’s neighborhoods, darker where life expectancy is longer. The darkest are east of Interstate 75.',
  care: 'A close map of Avondale with five hospitals marked just outside it.',
  income: 'A chart with a dot for each neighborhood. Where incomes are higher, life expectancy is longer.',
  sure: 'A chart of every neighborhood from lowest to highest, each with a bar for the range its true figure likely falls in.',
  early: `Two crowds of dots, one for each person who died before their mid-70s from ${FROM} through ${TO}: ${count(EARLY.avondale)} in Avondale and ${count(EARLY.hydepark)} in Hyde Park.`,
  causes: `The same deaths by cause, Avondale and then Hyde Park. ${CAUSES.map((c) => `${c.name}: ${c.avondale} and ${c.hydepark ?? 'fewer than 10'}`).join('. ')}.`,
  yours: 'A chart of every neighborhood in order, with the neighborhood you chose picked out.',
};

export default function Picture({ scene, yours }: { scene: Scene; yours: string | null }) {
  const [ref, { w, h }] = useSize();
  const [near, setNear] = useState<string | null>(null);
  const chart = CHARTS.includes(scene), deaths = scene === 'early' || scene === 'causes';
  const small = w < 520;

  // Where the map sits: the whole city, or close in on Avondale.
  const whole = fit(WHOLE, w, h), view = scene === 'care' ? fit(NEAR_AVONDALE, w, h) : whole;
  const onMap = ([x, y]: Point): Point => [view.x + x * view.s, view.y + y * view.s];

  // Where the charts sit.
  const left = 34, right = w - 14, top = small ? 24 : 34, bottom = h - (small ? 34 : 44);
  const atYears = (v: number) => bottom - ((v - YEARS[0]) / (YEARS[1] - YEARS[0])) * (bottom - top);
  const atIncome = (v: number) => left + 12 + (v / MOST_INCOME) * (right - left - 12);
  const atPlace = (i: number) => left + 16 + (i / (LIVES.length - 1)) * (right - left - 32);
  const dotAt = (l: Life, i: number): Point =>
    !chart && !deaths ? [whole.x + l.mid[0] * whole.s, whole.y + l.mid[1] * whole.s]
      : [scene === 'income' || deaths ? atIncome(l.income) : atPlace(i), atYears(l.years)];

  // Where the early deaths are.
  const room = small ? 56 : 84, between = small ? 24 : 56, bothWide = 2 * (PAIR[0].r + PAIR[1].r);
  const dot = Math.max(0.1, Math.min((w - between - 8) / bothWide, (h - room - 12) / (2 * PAIR[0].r)));
  const start = (w - bothWide * dot - between) / 2, middle = (h + room) / 2 - 4;
  const tall = small ? 3 : 4, causeRow = Math.min(86, h / CAUSES.length), causesTop = Math.max(0, (h - causeRow * CAUSES.length) / 2);
  const pitch = Math.max(0.1, Math.min((w - 40) / Math.ceil(CAUSES[0].avondale / tall), (causeRow - (small ? 20 : 30)) / (2 * tall)));

  const fills = useMemo(() => {
    if (scene === 'all') return (key: string) => { const l = lifeOf(key); return l ? shade(l.years) : NO_FIGURE; };
    if (scene === 'city') return () => TINT;
    if (scene === 'care') return (key: string) => (key === 'avondale' ? TINT : undefined);
    return (key: string) => (TWO.includes(key) ? SHADES[3] : undefined);
  }, [scene]);

  const onChart = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const px = e.clientX - box.left, py = e.clientY - box.top;
    let best = Infinity, key: string | null = null;
    LIVES.forEach((l, i) => {
      const [x, y] = dotAt(l, i);
      const far = scene === 'income' ? Math.hypot(x - px, y - py) : Math.abs(x - px);
      if (far < best) { best = far; key = l.key; }
    });
    setNear(best < 60 ? key : null);
  };

  const lit = scene === 'yours' ? (yours ? [yours] : []) : TWO;
  const place = (key: string) => LIVES.findIndex((l) => l.key === key);
  const tag = (key: string) => { const i = place(key); return { life: LIVES[i], at: dotAt(LIVES[i], i) }; };
  const two = TWO.map((k) => lifeOf(k)!);
  const [midA, midH] = two.map((l) => onMap(l.mid));
  const mine = scene === 'yours' && yours && place(yours) >= 0 ? tag(yours) : null;

  const nearLife = near ? lifeOf(near) : null;
  const told = near && (nearLife
    ? `${nearLife.name}, ${nearLife.years.toFixed(1)} years${scene === 'income' ? `, median income $${nearLife.income.toLocaleString('en-US')}` : scene === 'sure' || scene === 'yours' ? `, likely ${nearLife.range[0].toFixed(1)} to ${nearLife.range[1].toFixed(1)}` : ''}`
    : `${getNeighborhood(near)?.name}: no figure`);

  const caption = told ?? (
    deaths ? `${scene === 'early' ? 'Each dot is a person who died before their mid-70s' : 'Dark: Avondale. Pale: Hyde Park. Not every cause is here'}, ${FROM} through ${TO}.` :
    scene === 'all' ? <Key names={SHADE_NAMES} none="No figure" />
      : scene === 'care' ? 'Two smaller specialty hospitals nearby aren’t marked.'
        : scene === 'sure' || scene === 'yours' ? 'Each bar is the range the true figure likely falls in.'
          : scene === 'income' ? `Each dot is a neighborhood. ${small ? 'Tap' : 'Point at'} one to see which.`
            : 'Life expectancy at birth, 2010 through 2015.'
  );

  return (
    <Frame box={ref} w={w} h={h} scene={scene} label={LABELS[scene]} caption={caption} onLeave={() => setNear(null)}>
      <CityShapes view={view} on={!chart && !deaths} fill={fills} onPoint={setNear}>
        <g className="story-road" style={{ opacity: scene === 'all' ? 1 : 0 }}><path d={cityMap.i75} /><path d={cityMap.i75} /></g>
      </CityShapes>

      <g className="story-fade" style={{ opacity: scene === 'two' ? 1 : 0 }}>
        <line x1={midA[0]} y1={midA[1]} x2={midH[0]} y2={midH[1]} className="story-miles" />
        <circle cx={midA[0]} cy={midA[1]} r="3.5" className="story-end" /><circle cx={midH[0]} cy={midH[1]} r="3.5" className="story-end" />
        <text x={(midA[0] + midH[0]) / 2 + 4} y={(midA[1] + midH[1]) / 2 - (small ? 9 : 13)} textAnchor="middle" className="story-note">3 miles</text>
        <text x={midA[0] - 40 * view.s} y={midA[1] - 18} textAnchor="end" className="story-big">{two[0].years.toFixed(1)}</text>
        <text x={midA[0] - 40 * view.s} y={midA[1]} textAnchor="end" className="story-name">Avondale</text>
        {/* Beside the neighborhood where there is room, above it on a phone. */}
        <text x={small ? w - 2 : midH[0] + 62 * view.s} y={midH[1] - (small ? 46 : 18)} textAnchor={small ? 'end' : 'start'} className="story-big">{two[1].years.toFixed(1)}</text>
        <text x={small ? w - 2 : midH[0] + 62 * view.s} y={midH[1] - (small ? 28 : 0)} textAnchor={small ? 'end' : 'start'} className="story-name">Hyde Park</text>
      </g>

      <g className="story-fade" style={{ opacity: scene === 'city' ? 1 : 0 }}>
        <text x={small ? 2 : 8} y={small ? 26 : 44} className="story-big">{CITY} years</text>
        <text x={small ? 2 : 8} y={small ? 44 : 66} className="story-name">The whole city</text>
      </g>

      <g className="story-fade" style={{ opacity: scene === 'all' ? 1 : 0 }}>
        <text x={onMap([690, 55])[0] + 8} y={Math.max(12, onMap([690, 62])[1])} className="story-note">I-75</text>
      </g>

      <g className="story-fade" style={{ opacity: scene === 'care' ? 1 : 0 }}>
        <text x={onMap([612, 203])[0]} y={onMap([612, 203])[1]} textAnchor="middle" className="story-name">Avondale</text>
        {cityMap.hospitals.map((p) => {
          const [x, y] = onMap([p.x, p.y]), at = HOSPITAL_NAMES[p.name];
          return (
            <g key={p.name}>
              <circle cx={x} cy={y} r="8.5" className="story-hospital" />
              <path d={`M${x - 4} ${y}h8M${x} ${y - 4}v8`} stroke="#fff" strokeWidth="2.2" />
              <text x={x + at.dx} y={y + at.dy} textAnchor={at.end ?? 'start'} className="story-note">{p.name}</text>
            </g>
          );
        })}
      </g>

      <g className="story-fade" style={{ opacity: chart ? 1 : 0 }}>
        {[60, 70, 80, 90].map((v) => (
          <g key={v}>
            <line x1={left} x2={right} y1={atYears(v)} y2={atYears(v)} className="story-grid" />
            <text x={left - 8} y={atYears(v) + 4} textAnchor="end" className="story-tick">{v}</text>
          </g>
        ))}
        <text x="0" y={top - (small ? 12 : 16)} className="story-axis">Life expectancy in years</text>
        <line x1={left} x2={right} y1={atYears(CITY)} y2={atYears(CITY)} className="story-cityline" />
        <text x={right} y={atYears(CITY) - 6} textAnchor="end" className="story-tick" style={{ opacity: scene === 'income' ? 1 : 0 }}>City {CITY}</text>
        <text x={left} y={atYears(CITY) - 6} className="story-tick" style={{ opacity: scene === 'income' ? 0 : 1 }}>City {CITY}</text>
      </g>
      <g className="story-fade" style={{ opacity: scene === 'income' ? 1 : 0 }}>
        {(small ? [0, 50000, 100000] : [0, 25000, 50000, 75000, 100000]).map((v) => (
          <text key={v} x={atIncome(v)} y={bottom + 17} textAnchor="middle" className="story-tick">${v.toLocaleString('en-US')}</text>
        ))}
        <text x={right} y={bottom + (small ? 32 : 38)} textAnchor="end" className="story-axis">Median household income</text>
      </g>
      <g className="story-fade" style={{ opacity: scene === 'sure' || scene === 'yours' ? 1 : 0 }}>
        <text x={left} y={bottom + 20} className="story-axis">Lowest</text>
        <text x={right} y={bottom + 20} textAnchor="end" className="story-axis">Highest</text>
      </g>

      {LIVES.map((l, i) => {
        const [x, y] = dotAt(l, i), on = lit.includes(l.key), hot = near === l.key;
        return (
          <g key={l.key} className={`story-dot ${on ? 'is-lit' : ''} ${hot ? 'is-near' : ''}`} style={{ opacity: chart ? 1 : 0, transform: `translate(${x}px, ${y}px)` }}>
            <line y1={atYears(l.range[1]) - atYears(l.years)} y2={atYears(l.range[0]) - atYears(l.years)} style={{ opacity: chart && scene !== 'income' ? undefined : 0 }} />
            <circle r={on ? 7 : small ? 4 : 5} />
          </g>
        );
      })}

      {/* Early deaths: one crowd for each neighborhood, and then a pair of strips for each cause. */}
      <g className={`story-fade${scene === 'early' ? ' story-late' : ''}`} style={{ opacity: scene === 'early' ? 1 : 0 }}>
        {PAIR.map((p, i) => (
          <g key={p.name} transform={`translate(${(i === 0 ? start + p.r * dot : start + (2 * PAIR[0].r + p.r) * dot + between).toFixed(1)} ${middle.toFixed(1)})`}>
            <g className="story-crowd" transform={`scale(${dot.toFixed(3)})`} strokeWidth="0.74"><path d={p.dark} stroke={p.color} /></g>
            <text y={-p.r * dot - (small ? 32 : 46)} textAnchor="middle" className="story-name">{p.name}</text>
            <text y={-p.r * dot - (small ? 9 : 14)} textAnchor="middle" className="story-big" style={small ? { fontSize: 24 } : undefined}>{count(p.n)}</text>
          </g>
        ))}
      </g>
      <g className={`story-fade${scene === 'causes' ? ' story-late' : ''}`} style={{ opacity: scene === 'causes' ? 1 : 0 }}>
        {CAUSES.map((c, i) => (
          <g key={c.name} transform={`translate(1 ${(causesTop + i * causeRow).toFixed(1)})`}>
            <text y={small ? 10 : 13} className={small ? 'story-note' : 'story-name'}>{c.name}</text>
            {([[c.avondale, SHADES[3]], [c.hydepark, SHADES[1]]] as const).map(([n, color], j) => {
              const y = (small ? 14 : 20) + j * (tall * pitch + 2);
              return (
                <g key={color} transform={`translate(0 ${y.toFixed(1)})`}>
                  {n !== null && <g className="story-crowd" transform={`scale(${pitch.toFixed(3)})`} strokeWidth="0.78"><path d={strip(n, tall)} stroke={color} /></g>}
                  <text x={n === null ? 0 : Math.ceil(n / tall) * pitch + 6} y={(tall * pitch) / 2 + 4} className="story-tick" style={{ fill: 'var(--ink)', fontSize: small ? 11.5 : 13 }}>{n ?? 'Hyde Park: fewer than 10'}</text>
                </g>
              );
            })}
          </g>
        ))}
      </g>

      <Tag on={scene === 'income'} from={tag('avondale').at} at={[atIncome(small ? 40000 : 33000), atYears(65)]} name="Avondale" value="70.6" />
      <Tag on={scene === 'income'} from={tag('hydepark').at} at={[atIncome(62000), atYears(88.5)]} end="end" name="Hyde Park" value="83.4" />
      <Tag on={scene === 'sure'} from={[atPlace(place('avondale')), atYears(69)]} at={[atPlace(place('avondale')), atYears(62.6)]} name="Avondale" value="70.6" />
      <Tag on={scene === 'sure'} from={[atPlace(place('hydepark')), atYears(85.3)]} at={[atPlace(place('hydepark')), atYears(89.4)]} end="end" name="Hyde Park" value="83.4" />
      <g className="story-fade" style={{ opacity: scene === 'sure' ? 1 : 0 }}>
        <line x1={atPlace(place('avondale'))} x2={atPlace(place('hydepark'))} y1={atYears(two[0].range[1])} y2={atYears(two[0].range[1])} className="story-gap" />
        <line x1={atPlace(place('hydepark'))} x2={atPlace(place('hydepark'))} y1={atYears(two[0].range[1])} y2={atYears(two[1].range[0])} className="story-gap is-solid" />
        <text x={atPlace(0) + 9} y={atYears(59.4)} className="story-note">{LIVES[0].name} {LIVES[0].years.toFixed(1)}</text>
        <text x={atPlace(LIVES.length - 1) - 9} y={atYears(92)} textAnchor="end" className="story-note">{LIVES[LIVES.length - 1].name} {LIVES[LIVES.length - 1].years.toFixed(1)}</text>
        <text x={atPlace(place('hydepark')) + 3} y={atYears(two[0].range[1]) + 17} textAnchor="end" className="story-note">{Math.floor(two[1].range[0] - two[0].range[1])} years</text>
      </g>
      {mine && (() => {
        const i = place(mine.life.key), low = i < LIVES.length / 2, x = atPlace(i);
        return low
          ? <Tag on from={[x, atYears(mine.life.range[0])]} at={[x, atYears(Math.min(62.6, mine.life.range[0] - 1.6))]} name={mine.life.name} value={mine.life.years.toFixed(1)} />
          : <Tag on from={[x, atYears(mine.life.range[1])]} at={[x, atYears(Math.max(89.4, mine.life.range[1] + .7))]} end="end" name={mine.life.name} value={mine.life.years.toFixed(1)} />;
      })()}

      {chart && <rect x="0" y="0" width={w} height={h} fill="transparent" onPointerMove={onChart} onPointerDown={onChart} />}
    </Frame>
  );
}
