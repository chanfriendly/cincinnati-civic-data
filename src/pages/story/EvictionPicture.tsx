/**
 * The picture beside the story of where eviction cases come from. The listed
 * addresses are the darkest color in every scene.
 *
 * Never put an address on the map or name a private landlord here. The
 * neighborhood is as close as this gets.
 */

import React, { useMemo, useState } from 'react';
import { getNeighborhood } from '../../data/neighborhoods';
import { count, exactRate, pct, whole } from '../../facts/words';
import { CityShapes, Frame, Key, NO_FIGURE, SHADES, SHAPES, STONE, Tag, WHOLE, fit, useSize, type Point } from './drawing';
import { ADDRESSES, BY_POVERTY, CITY_RATE, COURT, LISTED_CASES, MT_AIRY, OTHER_CASES, PERIOD, PLACES, RATES, WINTON_HILLS, rateOf } from './evictionCases';
import { blocksIn } from './shapes';

export type Scene = 'blocks' | 'map' | 'poverty' | 'few' | 'complex' | 'public' | 'court' | 'check' | 'yours';

const [, LIGHT, MIDDLE, DARK] = SHADES;
const STEPS = ['Under 5', '5 to 10', '10 to 15', '15 or more'];
const NO_RATE = 'No fair figure';
const shade = (key: string) => {
  const r = rateOf(key);
  return r === null ? NO_FIGURE : SHADES[r.rate < 5 ? 0 : r.rate < 10 ? 1 : r.rate < 15 ? 2 : 3];
};
/** Neighborhoods with enough cases for a share to mean something. */
const BUSY = PLACES.filter((p) => p.cases >= 200);
const [then, now] = MT_AIRY;
const { usual, years: wintonYears } = WINTON_HILLS;
const rest = (y: { all: number; one: number }) => y.all - y.one;

const LABELS: Record<Scene, string> = {
  blocks: `${count(LISTED_CASES)} cases in ${ADDRESSES.length} dark blocks, one for each address. Beside them, ${count(OTHER_CASES)} small dots for the cases at every other address.`,
  map: `A map of Cincinnati’s neighborhoods, darker where there are more eviction cases for every 100 renter households. ${RATES[0].name} is highest, at ${whole(RATES[0].rate)}.`,
  poverty: `A dot for each neighborhood, further right where more people live in poverty and higher where there are more cases. Lines give the rate for four groups: ${BY_POVERTY.map((b) => `${exactRate(b.rate)} where poverty is ${b.from}% to ${b.to}%`).join(', ')}.`,
  few: `Bars for the ${BUSY.length} neighborhoods with 200 cases or more. The dark part is cases at the listed addresses. It’s most of the bar in Hartwell, Winton Hills and Mt. Airy, and nearly none of it in Avondale and East Price Hill.`,
  complex: `Two columns for Mt. Airy. ${then.from} to ${then.to}: ${then.one} cases at one complex and ${rest(then)} elsewhere. ${now.from} to ${now.to}: ${now.one} and ${rest(now)}.`,
  public: `Columns for eviction cases in Winton Hills: about ${usual.cases} a year from ${usual.from} to ${usual.to}, then ${WINTON_HILLS.years.map((y) => `${y.cases} in ${y.year}`).join(', ')}.`,
  court: 'Two rows of ten people. Nine of the ten landlords have a lawyer, and one of the ten tenants does.',
  check: 'The blocks and dots from the start of the story.',
  yours: 'The map of cases for every 100 renter households, with the neighborhood you chose outlined.',
};

const person = (x: number, y: number, s: number) =>
  `M${x + s / 2},${y}a${s * 0.21},${s * 0.21} 0 1 1 -.01,0zM${x},${y + s * 1.02}v${-s * 0.2}a${s * 0.3},${s * 0.3} 0 0 1 ${s * 0.3},${-s * 0.3}h${s * 0.4}a${s * 0.3},${s * 0.3} 0 0 1 ${s * 0.3},${s * 0.3}v${s * 0.2}z`;

export default function EvictionPicture({ scene, yours }: { scene: Scene; yours: string | null }) {
  const [ref, { w, h }] = useSize();
  const [near, setNear] = useState<string | null>(null);
  const [block, setBlock] = useState<number | null>(null);
  const small = w < 520, low = h < 270;
  const map = scene === 'map' || scene === 'yours';
  const shown = (...scenes: Scene[]) => ({ opacity: scenes.includes(scene) ? 1 : 0 });
  const edge = small ? 2 : 8;

  const view = fit(WHOLE, w, h);
  const at = (x: number, y: number): Point => [view.x + x * view.s, view.y + y * view.s];
  const mid = (key: string) => at(...SHAPES[key].mid);

  // ── Blocks and dots: the same area for a case in both ──
  const head = low ? 54 : small ? 56 : 74;
  const field = useMemo(() => {
    if (w < 100 || h < head + 40) return null; // no room to draw, and the loop below would never end
    const all = LISTED_CASES + OTHER_CASES, gap = small ? 8 : 14, wide = w - 2 * edge - gap, high = h - head - 6;
    let pitch = Math.sqrt((wide * high) / all), across = 0, rows = 0;
    // Whole rows of dots can come out taller than the space, so shrink until they fit.
    for (;;) {
      across = Math.floor((wide * (OTHER_CASES / all)) / pitch);
      rows = Math.ceil(OTHER_CASES / across);
      if (rows * pitch <= high) break;
      pitch *= 0.996;
    }
    const tall = rows * pitch, column = (LISTED_CASES * pitch * pitch) / tall, full = Math.floor(OTHER_CASES / across);
    return { pitch, across, full, left: OTHER_CASES % across, dots: edge + column + gap, blocks: blocksIn(ADDRESSES.map((a) => a.cases), edge, head, column, tall) };
  }, [w, h, small, edge, head]);

  // ── The scatter ──
  const x0 = small ? 26 : 34, x1 = w - (small ? 8 : 14), y0 = h - (small ? 34 : 46), y1 = small ? 24 : 36;
  const atPoverty = (v: number) => x0 + (v / 90) * (x1 - x0), atRate = (v: number) => y0 - (v / 25) * (y0 - y1);
  const named = small ? ['mtairy', 'avondale', 'rollhill'] : ['mtairy', 'avondale', 'rollhill', 'southfairmount', 'hydepark'];

  // ── A bar for each busy neighborhood ──
  const bars = BUSY.slice(0, Math.max(6, Math.min(BUSY.length, Math.floor((h - 4) / (small ? 17 : 22)))));
  const barRow = Math.min(38, (h - 4) / bars.length), barThick = Math.min(20, barRow * 0.62), names = small ? 100 : 128, ends = small ? 94 : 112;
  const barsTop = (h - barRow * bars.length) / 2, long = (v: number) => (v / BUSY[0].cases) * (w - 2 * edge - names - ends);

  // ── Columns: Mt. Airy's two years, and Winton Hills by year ──
  const floor = h - (low ? 34 : small ? 46 : 84), roof = small ? 34 : 70;
  const tall = (v: number) => (v / then.all) * (floor - roof);
  const airy = Math.min(180, w * 0.27);
  const short = (year: number) => String(year).slice(2);
  const years = [{ label: w < 330 ? `’${short(usual.from)}–’${short(usual.to)}` : `${usual.from}–${short(usual.to)}`, cases: usual.cases, old: true }, ...wintonYears.map((y) => ({ label: String(y.year), cases: y.cases, old: false }))];
  const slot = (w - 2 * edge) / years.length, column = Math.min(62, slot * 0.68), high = (v: number) => (v / Math.max(330, ...years.map((y) => y.cases))) * (floor - roof);

  // ── Who has a lawyer ──
  const each = Math.min((w - 2 * edge) / 10, 58), body = each * 0.72, rowsApart = low ? h / 2 : Math.min(170, h / 2.2), peopleTop = (h - rowsApart - body - 40) / 2 + 40;

  const mine = scene === 'yours' && yours ? { name: getNeighborhood(yours)!.name, rate: rateOf(yours) } : null;

  const told = () => {
    if (block !== null && (scene === 'blocks' || scene === 'check')) {
      const { key, cases } = ADDRESSES[block];
      return `One address in ${getNeighborhood(key)!.name}: ${cases} cases`;
    }
    if (!near) return null;
    const name = getNeighborhood(near)!.name, r = rateOf(near);
    if (scene === 'poverty' && r) return `${name}: ${exactRate(r.rate)} cases for every 100 renter households, ${pct(r.poverty)} of people in poverty`;
    if (map) return r ? `${name}: ${exactRate(r.rate)} cases for every 100 renter households` : `${name}: no fair figure`;
    return null;
  };
  const captions: Record<Scene, React.ReactNode> = {
    blocks: 'Each dark block is an address, sized by its cases. Each small dot is a case at some other address.',
    map: <Key names={STEPS} none={NO_RATE} />,
    poverty: `Each dot is a neighborhood. ${small ? 'Tap' : 'Point at'} one to see which. Each line is the rate for a group of them together.`,
    few: `The ${bars.length} neighborhoods with the most cases, ${PERIOD.from} to ${PERIOD.to}. Dark: cases at the listed addresses.`,
    complex: 'Eviction cases in Mt. Airy. Dark: the one complex. Pale: everywhere else in the neighborhood.',
    public: `Eviction cases in Winton Hills. The first column is a yearly average. ${wintonYears[wintonYears.length - 1].year} runs to ${WINTON_HILLS.through}.`,
    court: 'Dark: has a lawyer.',
    check: 'The dark blocks are the addresses on the list. We can’t say how many addresses the dots belong to.',
    yours: <Key names={STEPS} none={NO_RATE} />,
  };

  const onChart = (e: React.PointerEvent<SVGRectElement>) => {
    const box = e.currentTarget.ownerSVGElement!.getBoundingClientRect(), px = e.clientX - box.left, py = e.clientY - box.top;
    const best = RATES.map((r) => ({ key: r.key, far: Math.hypot(atPoverty(r.poverty) - px, atRate(r.rate) - py) })).sort((a, b) => a.far - b.far)[0];
    setNear(best.far < 60 ? best.key : null);
  };

  return (
    <Frame box={ref} w={w} h={h} scene={scene} label={LABELS[scene]} caption={told() ?? captions[scene]} onLeave={() => { setNear(null); setBlock(null); }}>
      <CityShapes view={view} on={map} fill={shade} onPoint={setNear}>
        {mine && <path d={SHAPES[yours!].d} className="story-chosen" />}
      </CityShapes>

      {field && (
        <g className="story-fade" style={{ ...shown('blocks', 'check'), pointerEvents: scene === 'blocks' || scene === 'check' ? 'auto' : 'none' }}>
          <defs>
            <pattern id="case-dot" x={field.dots} y={head} width={field.pitch} height={field.pitch} patternUnits="userSpaceOnUse">
              <circle cx={field.pitch / 2} cy={field.pitch / 2} r={field.pitch * 0.34} fill={MIDDLE} />
            </pattern>
          </defs>
          <text x={edge} y={small || low ? 28 : 34} className="story-big">{count(LISTED_CASES)}</text>
          <text x={edge} y={small || low ? 45 : 56} className={small ? 'story-note' : 'story-name'}>{ADDRESSES.length} addresses</text>
          <text x={small ? w - edge : field.dots} y={small || low ? 28 : 34} textAnchor={small ? 'end' : 'start'} className="story-big">{count(OTHER_CASES)}</text>
          <text x={small ? w - edge : field.dots} y={small || low ? 45 : 56} textAnchor={small ? 'end' : 'start'} className={small ? 'story-note' : 'story-name'}>all other addresses</text>
          {field.blocks.map((b, i) => <rect key={i} x={b.x + 0.75} y={b.y + 0.75} width={Math.max(1, b.w - 1.5)} height={Math.max(1, b.h - 1.5)} rx="1.5" fill={block === i ? MIDDLE : DARK} onPointerEnter={() => setBlock(i)} onPointerDown={() => setBlock(i)} />)}
          <rect x={field.dots} y={head} width={field.across * field.pitch} height={field.full * field.pitch} fill="url(#case-dot)" />
          <rect x={field.dots} y={head + field.full * field.pitch} width={field.left * field.pitch} height={field.pitch} fill="url(#case-dot)" />
        </g>
      )}

      <g className="story-fade" style={shown('map')}>
        <Tag on from={mid('mtairy')} at={small ? at(404, 74) : at(398, 78)} end="end" name="Mt. Airy" value={whole(rateOf('mtairy')!.rate)} />
        <Tag on={w > 330} from={mid('southfairmount')} at={small ? at(478, 408) : at(440, 396)} end="end" name="South Fairmount" value={whole(rateOf('southfairmount')!.rate)} />
        <Tag on from={mid('hydepark')} at={small ? at(690, 400) : at(690, 404)} end="end" name="Hyde Park" value={exactRate(rateOf('hydepark')!.rate)} />
      </g>

      <g className="story-fade" style={shown('poverty')}>
        {[0, 5, 10, 15, 20, 25].map((v) => (
          <g key={v}>
            <line x1={x0} x2={x1} y1={atRate(v)} y2={atRate(v)} className="story-grid" />
            <text x={x0 - 8} y={atRate(v) + 4} textAnchor="end" className="story-tick">{v}</text>
          </g>
        ))}
        <text x="0" y={y1 - (small ? 12 : 18)} className="story-axis">Cases for every 100 renter households</text>
        {[0, 20, 40, 60, 80].map((v) => <text key={v} x={atPoverty(v)} y={y0 + 18} textAnchor="middle" className="story-tick">{v}%</text>)}
        <text x={x1} y={y0 + (small ? 32 : 40)} textAnchor="end" className="story-axis">People in poverty</text>
        {BY_POVERTY.map((b, i) => (
          <g key={b.from}>
            <line x1={atPoverty(b.from) + 2} x2={atPoverty(b.to) - 2} y1={atRate(b.rate)} y2={atRate(b.rate)} stroke={STONE} strokeWidth="4" strokeLinecap="round" />
            {/* Where the dots leave room: above the two short lines, and not at all there on a phone. */}
            {(i > 1 || !small) && <text x={atPoverty(i === 3 ? 60 : b.from) + 2} y={atRate(b.rate) + (i > 1 ? 17 : -7)} className="story-note">{exactRate(b.rate)}</text>}
          </g>
        ))}
        {RATES.map((r) => <circle key={r.key} cx={atPoverty(r.poverty)} cy={atRate(r.rate)} r={named.includes(r.key) || near === r.key ? 7 : small ? 4 : 5} fill={named.includes(r.key) || near === r.key ? DARK : MIDDLE} className="story-point" />)}
        {named.map((key) => {
          const r = rateOf(key)!, last = r.poverty > 70, above = last || (small && r.poverty > 40);
          return <text key={key} x={last ? x1 : atPoverty(r.poverty) + (above ? 0 : 11)} y={atRate(r.rate) + (above ? -14 : 5)} textAnchor={last ? 'end' : above ? 'middle' : 'start'} className="story-note">{r.name}</text>;
        })}
      </g>

      <g className="story-fade" style={shown('few')}>
        {bars.map((p, i) => {
          const y = barsTop + i * barRow, line = y + barThick / 2 + 4.5;
          return (
            <g key={p.key}>
              <text x={edge} y={line} className="story-tick">{p.name}</text>
              <rect x={edge + names} y={y} width={long(p.cases)} height={barThick} rx="2" fill={LIGHT} />
              {p.listed > 0 && <rect x={edge + names} y={y} width={long(p.listed)} height={barThick} rx="2" fill={DARK} />}
              <text x={edge + names + long(p.cases) + 7} y={line} className="story-note">{p.listed === 0 ? 'none' : pct(p.share)}<tspan style={{ fontWeight: 400 }}>{` of ${count(p.cases)}`}</tspan></text>
            </g>
          );
        })}
      </g>

      <g className="story-fade" style={shown('complex')}>
        {MT_AIRY.map((y, i) => {
          const x = w * (i === 0 ? 0.27 : 0.73) - airy / 2, base = floor - tall(y.one);
          return (
            <g key={y.from}>
              <rect x={x} y={floor - tall(y.all)} width={airy} height={tall(rest(y)) - 2} rx="3" fill={LIGHT} />
              <rect x={x} y={base} width={airy} height={tall(y.one)} rx="3" fill={DARK} />
              <text x={x + airy / 2} y={floor - tall(y.all) - 10} textAnchor="middle" className="story-big">{y.all}</text>
              <text x={x + airy / 2} y={(floor - tall(y.all) + base) / 2 + 5} textAnchor="middle" className="story-name" style={{ stroke: 'none' }}>{rest(y)}{!small && ' elsewhere'}</text>
              <text x={x + airy / 2} y={(base + floor) / 2 + 5} textAnchor="middle" className="story-name" style={{ fill: '#fff', stroke: 'none' }}>{y.one}{!small && ' at one complex'}</text>
              <text x={x + airy / 2} y={floor + (low ? 14 : 20)} textAnchor="middle" className={small ? 'story-note' : 'story-name'}>{small ? y.from : `${y.from} to`}</text>
              <text x={x + airy / 2} y={floor + (low ? 29 : small ? 36 : 40)} textAnchor="middle" className={small ? 'story-note' : 'story-name'}>{small ? `to ${y.to}` : y.to}</text>
            </g>
          );
        })}
      </g>

      <g className="story-fade" style={shown('public')}>
        <line x1={edge} x2={w - edge} y1={floor} y2={floor} className="story-grid" />
        {years.map((y, i) => {
          const x = edge + slot * i + (slot - column) / 2;
          return (
            <g key={y.label}>
              <rect x={x} y={floor - high(y.cases)} width={column} height={high(y.cases)} rx="3" fill={y.old ? STONE : DARK} />
              <text x={x + column / 2} y={floor - high(y.cases) - 8} textAnchor="middle" className="story-name">{y.cases}</text>
              <text x={x + column / 2} y={floor + 19} textAnchor="middle" className="story-tick">{y.label}</text>
            </g>
          );
        })}
      </g>

      <g className="story-fade" style={shown('court')}>
        {([['Landlords', COURT.landlordsWithLawyer], ['Tenants', COURT.tenantsWithLawyer]] as const).map(([who, v], row) => {
          const y = peopleTop + row * rowsApart;
          return (
            <g key={who}>
              <text x={edge} y={y - (low ? 8 : 14)} className="story-name">{who}: {v / 10} in 10 with a lawyer</text>
              {Array.from({ length: 10 }, (_, i) => <path key={i} d={person(edge + i * each, y + body * 0.42, body)} fill={i < v / 10 ? DARK : LIGHT} />)}
            </g>
          );
        })}
      </g>

      {/* Under the map, because the last step scrolls the top of the picture away. */}
      {mine && (
        <g className="story-fade">
          {mine.rate && <text x={edge} y={h - (low ? 22 : small ? 42 : 62)} className="story-big">{exactRate(mine.rate.rate)}</text>}
          <text x={edge} y={h - (low ? 4 : small ? 22 : 38)} className="story-name">{mine.name}</text>
          {!low && <text x={edge} y={h - (small ? 5 : 18)} className="story-note">{mine.rate ? `The city: ${exactRate(CITY_RATE)}` : 'No fair figure'}</text>}
        </g>
      )}

      {scene === 'poverty' && <rect x="0" y="0" width={w} height={h} fill="transparent" onPointerMove={onChart} onPointerDown={onChart} />}
    </Frame>
  );
}
