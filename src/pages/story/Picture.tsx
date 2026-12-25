/**
 * The picture beside the story. It is one drawing that changes as the words go
 * by: the map colors in, its neighborhoods become dots, and the dots line up by
 * income and then in order. A dot is the same neighborhood all the way through,
 * and on both charts its height is its life expectancy.
 *
 * The words say everything the picture does. It moves only when the reader
 * scrolls, and it changes without moving for people who ask for less motion.
 */

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import cityMap from '../../data/cityMap.json';
import { NEIGHBORHOODS, getNeighborhood } from '../../data/neighborhoods';
import { CITY, LIVES, lifeOf, type Life } from './lives';

export type Scene = 'two' | 'city' | 'all' | 'care' | 'income' | 'sure' | 'yours';

type Box = [x: number, y: number, w: number, h: number];
const SHAPES = cityMap.neighborhoods as unknown as Record<string, { d: string }>;
const WHOLE: Box = [236, 44, 592, 400];
const NEAR_AVONDALE: Box = [540, 170, 118, 112];

/** Four steps of one color: the darker, the longer. */
const SHADES = ['#e2ebea', '#a9c5c7', '#6c9699', '#2f5d62'];
const SHADE_NAMES = ['Under 70 years', '70 to 75', '75 to 80', '80 or more'];
const shade = (years: number) => SHADES[years < 70 ? 0 : years < 75 ? 1 : years < 80 ? 2 : 3];
const TINT = '#cfe0e0';

const CHARTS: Scene[] = ['income', 'sure', 'yours'];
const TWO = ['avondale', 'hydepark'];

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

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return [ref, size] as const;
}

/** A name set off from its dot by a thin line. */
function Tag({ from, at, end = 'start', name, value, on }: {
  from: [number, number]; at: [number, number]; end?: 'start' | 'end'; name: string; value?: string; on: boolean;
}) {
  return (
    <g className="story-tag" style={{ opacity: on ? 1 : 0 }}>
      <line x1={from[0]} y1={from[1]} x2={at[0]} y2={at[1] - 5} />
      <text x={at[0] + (end === 'end' ? -5 : 5)} y={at[1]} textAnchor={end}>{name}{value && ` ${value}`}</text>
    </g>
  );
}

const LABELS: Record<Scene, string> = {
  two: 'A map of Cincinnati with two neighborhoods filled in: Avondale, 70.6 years, and Hyde Park, 83.4 years, three miles apart.',
  city: `A map of Cincinnati. Life expectancy for the whole city: ${CITY} years.`,
  all: 'A map of Cincinnati’s neighborhoods, darker where life expectancy is longer. The darkest are east of Interstate 75.',
  care: 'A close map of Avondale with five hospitals marked just outside it.',
  income: 'A chart with a dot for each neighborhood. Where incomes are higher, life expectancy is longer.',
  sure: 'A chart of every neighborhood from lowest to highest, each with a bar for the range its true figure likely falls in.',
  yours: 'The same chart, with the neighborhood you chose picked out.',
};

export default function Picture({ scene, yours }: { scene: Scene; yours: string | null }) {
  const [ref, { w, h }] = useSize();
  const [near, setNear] = useState<string | null>(null);
  const chart = CHARTS.includes(scene);
  const small = w < 520;

  // Where the map sits: the whole city, or close in on Avondale.
  const fit = ([bx, by, bw, bh]: Box) => {
    const s = Math.min(w / bw, h / bh);
    return { s, x: (w - bw * s) / 2 - bx * s, y: (h - bh * s) / 2 - by * s };
  };
  const whole = fit(WHOLE), view = scene === 'care' ? fit(NEAR_AVONDALE) : whole;
  const onMap = ([x, y]: [number, number]): [number, number] => [view.x + x * view.s, view.y + y * view.s];

  // Where the charts sit.
  const left = 34, right = w - 14, top = small ? 24 : 34, bottom = h - (small ? 34 : 44);
  const atYears = (v: number) => bottom - ((v - YEARS[0]) / (YEARS[1] - YEARS[0])) * (bottom - top);
  const atIncome = (v: number) => left + 12 + (v / MOST_INCOME) * (right - left - 12);
  const atPlace = (i: number) => left + 16 + (i / (LIVES.length - 1)) * (right - left - 32);
  const dotAt = (l: Life, i: number): [number, number] =>
    !chart ? [whole.x + l.mid[0] * whole.s, whole.y + l.mid[1] * whole.s]
      : [scene === 'income' ? atIncome(l.income) : atPlace(i), atYears(l.years)];

  const fills = useMemo(() => {
    if (scene === 'all') return (key: string) => { const l = lifeOf(key); return l ? shade(l.years) : 'url(#no-figure)'; };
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

  return (
    <figure className={`story-picture is-${scene}`}>
      <div className="story-canvas" ref={ref}>
        {w > 0 && (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={LABELS[scene]} onPointerLeave={() => setNear(null)}>
            <defs>
              <pattern id="no-figure" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="5" height="5" fill="#fbf8f3" /><line x1="0" y1="0" x2="0" y2="5" stroke="#b9ad9d" strokeWidth="1.2" />
              </pattern>
            </defs>

            <g className="story-map" style={{ opacity: chart ? 0 : 1, pointerEvents: chart ? 'none' : undefined, transform: `translate(${view.x}px, ${view.y}px) scale(${view.s})` }}>
              <path d={cityMap.river} className="story-river" />
              {NEIGHBORHOODS.map(({ key }) => (
                <path key={key} d={SHAPES[key].d} className="story-place" style={{ fill: fills(key) }} onPointerEnter={() => setNear(key)} />
              ))}
              <path d={cityMap.i75} className="story-road" style={{ opacity: scene === 'all' ? 1 : 0 }} />
            </g>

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
              <text x={onMap([690, 40])[0]} y={Math.max(12, onMap([690, 62])[1])} className="story-note">I-75</text>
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
          </svg>
        )}
      </div>
      <figcaption className="story-caption">
        {told ?? (
          scene === 'all' ? (
            <span className="story-key">
              {SHADES.map((c, i) => <span key={c}><i style={{ background: c }} />{SHADE_NAMES[i]}</span>)}
              <span><i className="is-none" />No figure</span>
            </span>
          )
            : scene === 'care' ? 'Two smaller specialty hospitals nearby aren’t marked.'
              : scene === 'sure' || scene === 'yours' ? 'Each bar is the range the true figure likely falls in.'
                : scene === 'income' ? `Each dot is a neighborhood. ${small ? 'Tap' : 'Point at'} one to see which.`
                  : 'Life expectancy at birth, 2010 through 2015.'
        )}
      </figcaption>
    </figure>
  );
}
