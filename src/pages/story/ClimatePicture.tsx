/**
 * The picture beside "Is Cincinnati a climate haven?". Three sets of marks carry
 * it. A column for each large county puts itself in order twice, by the cost of
 * all bad weather and then of tornadoes. A bar for each year hangs above or
 * below the 1971 to 2000 average, first for temperature and then for rain. A dot for each neighborhood leaves the heat map, lines up
 * by its trees, and goes home as the count of its flooded basements.
 *
 * The sets never turn into each other: a county isn't a year, and a year isn't a
 * neighborhood. One fades before the next comes in.
 */

import React, { useState } from 'react';
import flood from '../../data/floodZones.json';
import { NEIGHBORHOODS, getNeighborhood } from '../../data/neighborhoods';
import { count, pct } from '../../facts/words';
import { dayOf } from '../../utils/soql';
import { Bar, CityShapes, Frame, Key, SHADES, SHAPES, Tag, WHOLE, fit, moved, useSize, type Point } from './drawing';
import {
  ABOVE_SINCE, AHEAD, APART, BARE, COUNTIES, FIRST_YEAR, HEAT, HOTTER, LAST_YEAR, LATELY, LEAFY, MOVED, RISK, STORM_2026, THEN, YEARS, hotStep, over, type Hazard,
} from './climate';
import { person } from './shapes';

export type Scene = 'all' | 'claim' | 'tornado' | 'warmer' | 'wetter' | 'ahead' | 'hot' | 'trees' | 'basements' | 'people' | 'check' | 'yours';

const [, LIGHT, MIDDLE, DARK] = SHADES;
const RANK = (hazard: Hazard) => {
  const order = [...COUNTIES].sort((a, b) => a.cost[hazard] - b.cost[hazard]);
  return { order, place: new Map(order.map((c, i) => [c, i])), most: order[order.length - 1].cost[hazard] };
};
const BY: Record<'weather' | 'tornado', ReturnType<typeof RANK>> = { weather: RANK('weather'), tornado: RANK('tornado') };
const HAMILTON = COUNTIES.find((c) => c.here)!;

/** Counties named in the picture, by the city people know. `up` is how far up its line goes, as a share of the height. */
const NAMED: Array<{ in: 'weather' | 'tornado'; name: string; state: string; says: string; short?: string; up?: number }> = [
  { in: 'weather', name: 'Miami-Dade County', state: 'FL', says: 'Miami', up: 0.6 },
  { in: 'weather', name: 'Harris County', state: 'TX', says: 'Houston' },
  { in: 'weather', name: 'King County', state: 'WA', says: 'Seattle' },
  { in: 'tornado', name: 'Oklahoma County', state: 'OK', says: 'Oklahoma City', up: 0.5 },
  { in: 'tornado', name: 'Jefferson County', state: 'KY', says: 'Louisville', up: 0.66 },
  { in: 'tornado', name: 'Collin County', state: 'TX', says: 'Collin County, near Dallas', short: 'Near Dallas' },
];
const dollars = (v: number) => `$${v < 1 ? v.toFixed(2) : Math.round(v).toLocaleString('en-US')}`;

/** The two charts of years. Each scale runs from the largest shortfall to the largest excess, in °F or in inches. */
const BY_YEAR = {
  temp: { least: -4.4, most: 4.4, ticks: [4, 2, -2, -4], tick: (t: number) => `${Math.abs(t)}° ${t > 0 ? 'warmer' : 'cooler'}`, title: 'Average temperature of each year, °F', short: 'Average temperature, °F' },
  rain: { least: -21, most: 23, ticks: [20, 10, -10, -20], tick: (t: number) => `${Math.abs(t)}″ ${t > 0 ? 'more' : 'less'}`, title: 'Rain and melted snow in each year, inches', short: 'Rain and snow, inches' },
};
const USUAL = { temp: over('temp', THEN), rain: over('rain', THEN) }, NOW = { temp: over('temp', LATELY), rain: over('rain', LATELY) };

const TREES = { most: 76, from: 68, to: 73.6 };
const inTrees = ['overtherhine', 'mtadams', 'oakley', 'eastwestwood'];
const average = (list: string[]) => list.reduce((n, k) => n + HEAT[k].dawn, 0) / list.length;
const FEW = NEIGHBORHOODS.map((n) => n.key).filter((k) => HEAT[k].trees < BARE), MANY = NEIGHBORHOODS.map((n) => n.key).filter((k) => HEAT[k].trees >= LEAFY);
const MOST_BACKUPS = Math.max(...Object.values(STORM_2026.at));

/** One figure for every 1,000 people. */
const CROWDS = [
  { n: MOVED.elsewhere, fill: LIGHT, says: 'more left for the rest of the country than came from it', short: 'left for the rest of the country' },
  { n: MOVED.abroad, fill: DARK, says: 'more came from other countries than left for them', short: 'came from other countries' },
  { n: MOVED.births, fill: MIDDLE, says: 'more were born than died', short: 'more births than deaths' },
].map((c) => ({ ...c, n: Math.abs(c.n), figures: Math.round(Math.abs(c.n) / 1000) }));

const LABELS: Record<Scene, string> = {
  all: `${COUNTIES.length} columns, one for each large county, from the lowest expected cost of bad weather to the highest. Hamilton County is number ${BY.weather.place.get(HAMILTON)! + 1}, at ${dollars(HAMILTON.cost.weather)} a person each year.`,
  claim: `The same columns. Hamilton County, ${dollars(HAMILTON.cost.weather)}, among them ${NAMED.filter((c) => c.in === 'weather').map((c) => `${c.says}, ${dollars(COUNTIES.find((x) => x.name === c.name && x.state === c.state)!.cost.weather)}`).join('; ')}.`,
  tornado: `The columns in a new order, for tornadoes alone. Hamilton County moves far to the right, to number ${BY.tornado.place.get(HAMILTON)! + 1} of ${COUNTIES.length}, at ${dollars(HAMILTON.cost.tornado)} a person.`,
  warmer: `A bar for each year from ${FIRST_YEAR} to ${LAST_YEAR}, above a line if the year was warmer than the ${THEN.from} to ${THEN.to} average of ${USUAL.temp.toFixed(1)} degrees Fahrenheit, and below it if cooler. Every bar since ${ABOVE_SINCE} is above the line. From ${LATELY.from} to ${LATELY.to} the average was ${NOW.temp.toFixed(1)} degrees.`,
  wetter: `The same years, above the line if they had more rain and melted snow than the ${THEN.from} to ${THEN.to} average of ${USUAL.rain.toFixed(1)} inches, and below it if they had less. From ${LATELY.from} to ${LATELY.to} the average was ${NOW.rain.toFixed(1)} inches.`,
  ahead: `Bars for how many more days at 95 degrees Fahrenheit or hotter each city can expect: ${AHEAD.map((c) => `${c.place} ${Math.round(c.days95)}`).join(', ')}.`,
  hot: 'A map of temperatures at 6 in the morning. The neighborhoods around downtown are darkest. The western hills and the far east side are palest.',
  trees: `A dot for each neighborhood. The fewer trees, the hotter: ${average(FEW).toFixed(1)} degrees where trees cover under ${BARE}% of the land, ${average(MANY).toFixed(1)} where they cover half or more.`,
  basements: 'A map with circles for sewer backups after the storm of July 2026. The largest are in Oakley, Pleasant Ridge and Hyde Park, away from the flood zones along the rivers.',
  people: `Figures for every 1,000 people from ${MOVED.from} to ${MOVED.to}: ${CROWDS.map((c) => `${count(c.n)} ${c.says}`).join('; ')}.`,
  check: `The ${COUNTIES.length} counties again, in order of expected cost.`,
  yours: 'The map of temperatures at 6 in the morning, with your neighborhood outlined.',
};

export default function ClimatePicture({ scene, yours }: { scene: Scene; yours: string | null }) {
  const [ref, { w, h }] = useSize();
  const [near, setNear] = useState<string | null>(null);
  const small = w < 520;
  const is = (...scenes: Scene[]) => scenes.includes(scene);
  const shown = (...scenes: Scene[]) => ({ opacity: is(...scenes) ? 1 : 0 });
  const late = (...scenes: Scene[]) => ({ className: `story-fade${is(...scenes) ? ' story-late' : ''}`, style: shown(...scenes) });
  const edge = small ? 2 : 8, floor = h - (small ? 24 : 40), roof = small ? 22 : 40;
  const note = small ? 'story-note' : 'story-name';

  // ── A column for each county ──
  const costs = is('all', 'claim', 'tornado', 'check'), hazard = is('tornado') ? 'tornado' : 'weather', by = BY[hazard];
  const slot = (w - 2 * edge) / COUNTIES.length, wide = slot * 0.7;
  const columnOf = (c: (typeof COUNTIES)[number], on = hazard as 'weather' | 'tornado') => ({
    x: edge + (BY[on].place.get(c)! + 0.15) * slot, tall: (c.cost[on] / BY[on].most) * (floor - roof),
  });
  const us = columnOf(HAMILTON), ourLine = floor * (is('tornado') ? 0.66 : small ? 0.14 : 0.28);

  // ── A bar for each year, up or down from the usual ──
  const years = is('warmer', 'wetter'), what = is('wetter') ? 'rain' : 'temp';
  const yearsLeft = small ? 73 : 78, across = (w - yearsLeft - edge) / YEARS.length, yearsTop = small ? 58 : 84, yearsBase = floor - (small ? 2 : 8);
  const atYear = (year: number) => yearsLeft + (year - FIRST_YEAR) * across;
  const upTo = (v: number, of: 'temp' | 'rain' = what) => yearsBase - ((v - BY_YEAR[of].least) / (BY_YEAR[of].most - BY_YEAR[of].least)) * (yearsBase - yearsTop);
  const usual = upTo(0);

  // ── Trees across, heat up ──
  const left = small ? 30 : 44, base = floor - 6, top = small ? 34 : 40;

  // ── The map, and a dot for each neighborhood ──
  const view = fit(WHOLE, w, h);
  const place = ([x, y]: Point): Point => [view.x + x * view.s, view.y + y * view.s];
  const atTrees = (trees: number) => left + (trees / TREES.most) * (w - left - (small ? 10 : 20)), atHeat = (v: number) => base - ((v - TREES.from) / (TREES.to - TREES.from)) * (base - top - (small ? 14 : 10));
  const largest = 30 * Math.min(1, view.s / 1.35);
  const dotOf = (key: string) => {
    const [x, y] = place(SHAPES[key].mid);
    if (is('trees')) return { x: atTrees(HEAT[key].trees), y: atHeat(HEAT[key].dawn), r: small ? 4 : 6.5 };
    if (is('basements')) return { x, y, r: Math.sqrt((STORM_2026.at[key] ?? 0) / MOST_BACKUPS) * largest };
    return { x, y, r: small ? 3 : 5 };
  };
  const tagged = (key: string, dx: number, dy: number, end: 'start' | 'end', value: string, on: boolean) => {
    const from = place(SHAPES[key].mid);
    return <Tag key={key} from={from} at={[from[0] + dx * view.s, from[1] + dy * view.s]} end={end} name={getNeighborhood(key)!.name} value={value} on={on} />;
  };

  // ── Days to come ──
  const row = (h - (small ? 26 : 56)) / AHEAD.length, first = small ? 22 : 44, names = small ? 80 : 104, longest = w - names - (small ? 34 : 52), days = Math.max(...AHEAD.map((c) => c.days95));

  // ── People ──
  const perRow = h < 420 && !small ? 24 : 12, step = Math.min((w - 2 * edge) / perRow, (h - 3 * (small ? 22 : 34)) / 5.8, 62), body = step * 0.9, head = small ? 22 : 34;
  const lines = CROWDS.map((c) => Math.ceil(c.figures / perRow)), space = Math.min(small ? 12 : 30, (h - lines.reduce((a, b) => a + b, 0) * step * 1.08 - 3 * head) / 3);
  const crowdTop = (i: number) => lines.slice(0, i).reduce((a, b) => a + b, 0) * step * 1.08 + i * (head + space) + (small ? 0 : space / 2);

  const told = () => {
    if (!near) return null;
    if (costs) {
      const c = by.order[Number(near)];
      return c && `${c.name}, ${c.state}: ${dollars(c.cost[hazard])} a person each year${is('tornado') ? ' from tornadoes' : ''}`;
    }
    if (years) {
      const y = YEARS.find((v) => String(v.year) === near);
      if (!y) return null;
      const more = y[what] - USUAL[what], far = Math.abs(more).toFixed(1);
      if (what === 'temp') return `${y.year} averaged ${y.temp.toFixed(1)}°F, ${far === '0.0' ? 'the same as usual' : `${far}° ${more > 0 ? 'warmer' : 'cooler'} than usual`}`;
      return `${y.year} had ${y.rain.toFixed(1)} inches, ${far === '0.0' ? 'the same as usual' : `${far} ${more > 0 ? 'more' : 'less'} than usual`}`;
    }
    const nb = getNeighborhood(near), here = nb && HEAT[nb.key];
    if (!nb || !here) return null;
    if (is('basements')) return `${nb.name}: ${count(STORM_2026.at[nb.key] ?? 0)} ${STORM_2026.at[nb.key] === 1 ? 'address' : 'addresses'}`;
    return `${nb.name}: ${here.dawn.toFixed(1)}°F at 6 AM, with ${pct(here.trees)} of its land under trees`;
  };
  const eachCounty = `Each column is one of the ${COUNTIES.length} U.S. counties with at least ${count(RISK.least)} people.`;
  const warmerThan = small ? 'Warmer than the coolest by, 6 AM, August 10, 2020. Modeled.' : 'How much warmer than the coolest neighborhood at 6 AM, August 10, 2020. Modeled.';
  const shades = <Key names={HOTTER} />;
  const captions: Record<Scene, React.ReactNode> = {
    all: `${eachCounty} Height: what FEMA expects bad weather to cost each person in a year.`,
    claim: `${eachCounty} Height: what FEMA expects bad weather to cost each person in a year.`,
    tornado: 'The same counties, for tornadoes alone. The columns are drawn to a larger scale than before.',
    warmer: `Each bar is a year. Dark ones were warmer than the average from ${THEN.from} to ${THEN.to}. Pale ones were cooler.`,
    wetter: `Each bar is a year. Dark ones were wetter than the average from ${THEN.from} to ${THEN.to}. Pale ones were drier.`,
    ahead: 'Modeled, for a world 3.6°F warmer than in the late 1800s.',
    hot: <>{warmerThan} {shades}</>,
    trees: 'Each dot is a neighborhood. Trees were measured. Temperatures are from the modeled map.',
    basements: `Circles: addresses where the sewer backed up, ${dayOf(STORM_2026.from)} to ${dayOf(STORM_2026.to)}, 2026. Shaded: FEMA’s flood zones.`,
    people: `Each figure is about 1,000 people in Hamilton County, July ${MOVED.from} to July ${MOVED.to}. Census Bureau estimates.`,
    check: `${eachCounty} Height: what FEMA expects bad weather to cost each person in a year.`,
    yours: <>{warmerThan} {shades}</>,
  };
  const point = (e: React.PointerEvent<SVGRectElement>) => {
    const x = e.clientX - e.currentTarget.ownerSVGElement!.getBoundingClientRect().left;
    setNear(String(costs
      ? Math.min(COUNTIES.length - 1, Math.max(0, Math.floor((x - edge) / slot)))
      : Math.min(LAST_YEAR, Math.max(FIRST_YEAR, FIRST_YEAR + Math.floor((x - yearsLeft) / across)))));
  };
  const label = is('yours') && yours ? `${LABELS.yours} ${getNeighborhood(yours)!.name}: ${HEAT[yours].dawn.toFixed(1)} degrees Fahrenheit.` : LABELS[scene];

  return (
    <Frame box={ref} w={w} h={h} scene={scene} label={label} caption={told() ?? captions[scene]} onLeave={() => setNear(null)}>
      {/* The city: hot, then flooded */}
      <CityShapes view={view} on={is('hot', 'basements', 'yours')} fill={(k) => (is('basements') ? 'var(--paper)' : SHADES[hotStep(k, 'dawn')])} onPoint={setNear}>
        <path d={flood.d} fillRule="evenodd" className="story-fade" style={{ fill: '#8fb0b3', fillOpacity: 0.6, ...shown('basements') }} />
        {yours && <path d={SHAPES[yours].d} className="story-chosen story-fade" style={shown('yours')} />}
      </CityShapes>
      {tagged('overtherhine', -4, 104, 'end', small ? '' : `${HEAT.overtherhine.dawn.toFixed(1)}°F`, is('hot'))}
      {tagged('eastwestwood', w < 320 ? -28 : small ? -50 : -62, -58, 'end', small ? '' : `${HEAT.eastwestwood.dawn.toFixed(1)}°F`, is('hot'))}

      {/* A column for each county */}
      {COUNTIES.map((c) => {
        const { x, tall } = columnOf(c), lit = costs && near !== null && by.order[Number(near)] === c;
        return (
          <rect key={c.name + c.state} width="1" height="1" fill={c.here || lit ? DARK : NAMED.some((n) => n.in === hazard && n.name === c.name && n.state === c.state) && is('claim', 'tornado') ? MIDDLE : LIGHT}
            className={`story-piece${costs ? '' : ' is-gone'}`}
            style={{ ...moved(x, floor - tall, `scale(${(c.here ? Math.max(wide, small ? 2.5 : 5) : wide).toFixed(2)}, ${tall.toFixed(2)})`, is('tornado') ? by.place.get(c)! * 0.002 : 0), '--rest': '-.75s', opacity: costs ? 1 : 0 } as React.CSSProperties} />
        );
      })}
      <line x1={edge} x2={w - edge} y1={floor} y2={floor} className="story-grid story-fade" style={{ opacity: costs ? 1 : 0 }} />
      <g className="story-fade" style={{ opacity: costs ? 1 : 0 }}>
        <text x={edge} y={floor + (small ? 17 : 22)} className="story-tick">Costs least</text>
        <text x={w - edge} y={floor + (small ? 17 : 22)} textAnchor="end" className="story-tick">Costs most</text>
      </g>
      {/* Our own name rides with our column. */}
      <g className="story-piece" style={{ ...moved(us.x + 2, ourLine), opacity: costs ? 1 : 0 }}>
        <line y1={0} y2={1} className="story-lead story-size" style={{ transform: `scale(1, ${(floor - us.tall - ourLine - 3).toFixed(1)})` }} vectorEffect="non-scaling-stroke" />
        <text x={is('tornado') ? -7 : 7} y={small ? 9 : 11} textAnchor={is('tornado') ? 'end' : 'start'} className={note}>Hamilton County {dollars(HAMILTON.cost[hazard])}</text>
      </g>
      {NAMED.filter((n) => !small || n.says !== 'Miami').map((n) => {
        const c = COUNTIES.find((x) => x.name === n.name && x.state === n.state)!, at = columnOf(c, n.in), on = n.in === 'weather' ? is('claim') : is('tornado');
        const y = n.up ? floor * (1 - n.up) : floor - at.tall, after = n.in === 'weather' && !!n.up; // its words go right of its line, clear of ours
        return (
          <g key={n.name} {...(on ? { className: 'story-fade story-late' } : { className: 'story-fade' })} style={{ opacity: on ? 1 : 0 }}>
            {n.up && <line x1={at.x + wide / 2} x2={at.x + wide / 2} y1={y} y2={floor - at.tall - 3} className="story-lead" />}
            <text x={after ? at.x + 7 : Math.max(82, at.x + (n.up ? -5 : wide - 1))} y={y + (n.up ? (small ? 9 : 11) : -7)} textAnchor={after ? 'start' : 'end'} className={note}>{small && n.short ? n.short : n.says} {dollars(c.cost[n.in])}</text>
          </g>
        );
      })}

      {/* A bar for each year. It grows out of the line, and from temperature to rain it stretches or flips to the other side. */}
      {(['temp', 'rain'] as const).map((of) => (
        <g key={of} className="story-fade" style={shown(of === 'temp' ? 'warmer' : 'wetter')}>
          {BY_YEAR[of].ticks.map((t) => (
            <g key={t}>
              <line x1={yearsLeft} x2={w - edge} y1={upTo(t, of)} y2={upTo(t, of)} className="story-grid" />
              <text x={yearsLeft - 8} y={upTo(t, of) + 4} textAnchor="end" className="story-tick">{BY_YEAR[of].tick(t)}</text>
            </g>
          ))}
          <text x={yearsLeft - 8} y={upTo(0, of) + 4} textAnchor="end" className="story-tick" style={{ fill: 'var(--ink)', fontWeight: 600 }}>Usual</text>
          <text x={edge} y={small ? 13 : 24} className={note}>{small ? BY_YEAR[of].short : BY_YEAR[of].title}</text>
          {!small && <text x={edge} y={44} className="story-tick">Hamilton County{of === 'temp' && ', every day and night of the year'}</text>}
        </g>
      ))}
      <g className="story-fade" style={{ opacity: years ? 1 : 0 }}>
        {(small ? [1900, 1950, 2000] : [1900, 1925, 1950, 1975, 2000, 2025]).map((y) => <text key={y} x={y === 2025 ? w - edge : atYear(y + 0.5)} y={floor + (small ? 14 : 18)} textAnchor={y === 2025 ? 'end' : 'middle'} className="story-tick">{y}</text>)}
      </g>
      {APART.map((y) => (
        <rect key={y.year} width="1" height="1" fill={near === String(y.year) && years ? 'var(--ink)' : y[what] > 0 ? DARK : LIGHT} className="story-piece"
          style={{ ...moved(atYear(y.year) + across * 0.1, usual, `scale(${(across * 0.8).toFixed(2)}, ${years ? (upTo(y[what]) - usual).toFixed(2) : 0})`, years ? (y.year - FIRST_YEAR) * 0.004 : 0), opacity: years ? 1 : 0 }} />
      ))}
      <line x1={yearsLeft} x2={w - edge} y1={0} y2={0} stroke="var(--ink)" strokeWidth="1.5" className="story-piece" style={{ ...moved(0, usual), opacity: years ? 1 : 0 }} />
      {(['temp', 'rain'] as const).map((of) => {
        const on = is(of === 'temp' ? 'warmer' : 'wetter'), x1 = atYear(LATELY.from), x2 = atYear(LATELY.to + 1), y = yearsTop - (small ? 5 : 8), more = (NOW[of] - USUAL[of]).toFixed(1);
        const under = small ? upTo(BY_YEAR[of].least, of) - 2 : upTo(BY_YEAR[of].least * 0.62, of), mid = atYear(2016);
        return (
          <g key={of} {...(on ? { className: 'story-fade story-late' } : { className: 'story-fade' })} style={{ opacity: on ? 1 : 0 }}>
            <path d={`M${x1},${y + 5}V${y}H${x2}V${y + 5}`} fill="none" stroke="var(--ink)" strokeWidth="1.5" />
            <text x={x2} y={y - (small ? 7 : 27)} textAnchor="end" className={note}>{small && `${LATELY.from}–${String(LATELY.to).slice(2)}: `}{of === 'temp' ? `${more}°F warmer than usual` : `${more} inches more than usual`}</text>
            {!small && <text x={x2} y={y - 9} textAnchor="end" className="story-tick" style={{ fill: 'var(--ink)' }}>on average, {LATELY.from} to {LATELY.to}</text>}
            <line x1={mid} x2={mid} y1={usual + 3} y2={under - (small ? 13 : 15)} className="story-lead" />
            <text x={w - edge} y={under} textAnchor="end" className={note}>Usual: {USUAL[of].toFixed(1)}{of === 'temp' ? '°F' : ' inches'}</text>
            {!small && <text x={w - edge} y={under + 19} textAnchor="end" className="story-tick" style={{ fill: 'var(--ink)' }}>the average from {THEN.from} to {THEN.to}</text>}
          </g>
        );
      })}

      {/* Days to come */}
      <g className="story-fade" style={shown('ahead')}>
        <text x={edge} y={small ? 13 : 24} className={note}>More days each year at 95°F or hotter</text>
      </g>
      {AHEAD.map((c, i) => {
        const here = c.place === 'Cincinnati', y = first + i * row, long = (c.days95 / days) * longest;
        return (
          <g key={c.place}>
            <text x={edge} y={y + row / 2 + 5} className={`${here ? note : 'story-tick'} story-fade`} style={{ ...shown('ahead'), fill: 'var(--ink)' }}>{c.place}</text>
            <Bar x={edge + names} y={y + row * 0.16} length={long} thick={row * 0.68} fill={here ? DARK : LIGHT} on={is('ahead')} wait={0.2 + i * 0.05} />
            <text x={edge + names + long + 7} y={y + row / 2 + 5} {...late('ahead')} className={`${note} story-fade${is('ahead') ? ' story-late' : ''}`}>{Math.round(c.days95)}</text>
          </g>
        );
      })}

      {/* Trees across, heat up */}
      <g {...late('trees')}>
        {[68, 70, 72].map((t) => (
          <g key={t}>
            <line x1={left} x2={w - edge} y1={atHeat(t)} y2={atHeat(t)} className="story-grid" />
            <text x={left - 7} y={atHeat(t) + 4} textAnchor="end" className="story-tick">{t}°</text>
          </g>
        ))}
        {[0, 20, 40, 60].map((t) => <text key={t} x={atTrees(t)} y={floor + (small ? 14 : 18)} textAnchor="middle" className="story-tick">{t}%</text>)}
        <text x={left} y={small ? 12 : 22} className={note}>Temperature at 6 AM, °F</text>
        <text x={left + 4} y={base - (small ? 8 : 12)} className={note}>Land under trees</text>
        {([[FEW, 0, BARE], [MANY, LEAFY, TREES.most]] as const).map(([list, from, to]) => (
          <line key={from} x1={atTrees(from)} x2={atTrees(to)} y1={atHeat(average(list))} y2={atHeat(average(list))} className="story-gap is-solid" />
        ))}
      </g>

      {/* A dot for each neighborhood, and a circle for its basements */}
      {NEIGHBORHOODS.map(({ key }) => {
        const d = dotOf(key), on = is('trees', 'basements');
        return (
          <g key={key} className={`story-piece${on ? '' : ' is-gone'}`} style={{ ...moved(d.x, d.y), '--rest': '-.65s', opacity: on ? 1 : 0, pointerEvents: is('trees') ? undefined : 'none' } as React.CSSProperties} onPointerEnter={() => setNear(key)}>
            <circle r="1" fill={near === key && is('trees') ? 'var(--ink)' : DARK} fillOpacity={is('trees') ? 0.72 : 0.88} stroke="var(--limestone)" strokeWidth="1" vectorEffect="non-scaling-stroke" className="story-size" style={{ transform: `scale(${d.r.toFixed(2)})` }} />
          </g>
        );
      })}
      <g {...late('trees')}>
        {inTrees.map((k) => {
          const x = atTrees(HEAT[k].trees), y = atHeat(HEAT[k].dawn), end = HEAT[k].trees > 60;
          return <text key={k} x={x + (end ? 0 : 10)} y={end ? y + (small ? 16 : 23) : y + 4} textAnchor={end ? 'end' : 'start'} className="story-tick" style={{ fill: 'var(--ink)' }}>{getNeighborhood(k)!.name}</text>;
        })}
        <text x={atTrees(BARE) + (small ? 4 : 8)} y={atHeat(average(FEW)) + (small ? 13 : 5)} className={note}>{average(FEW).toFixed(1)}°F{!small && ' on average'}</text>
        <text x={atTrees(TREES.most)} y={atHeat(average(MANY)) - (small ? 26 : 34)} textAnchor="end" className={note}>{average(MANY).toFixed(1)}°F{!small && ' on average'}</text>
      </g>
      <g {...late('basements')}>
        {NEIGHBORHOODS.map(({ key }) => {
          const { x, y, r } = dotOf(key);
          return is('basements') && r > 12 && (
            <g key={key}>
              <text x={x} y={y + 4.5} textAnchor="middle" className="story-in" style={{ fill: '#fff' }}>{STORM_2026.at[key]}</text>
              {r > largest * 0.7 && <text x={x - r - 6} y={y + 5} textAnchor="end" className={note}>{getNeighborhood(key)!.name}</text>}
            </g>
          );
        })}
      </g>

      {/* Who came and who left */}
      {CROWDS.map((c, i) => (
        <g key={c.says}>
          <text x={edge} y={crowdTop(i) + (small ? 14 : 20)} className={`story-fade ${note}`} style={shown('people')}>{count(c.n)} {small ? c.short : c.says}</text>
          {[...Array(c.figures)].map((_, j) => {
            const x = edge + (j % perRow) * step, y = crowdTop(i) + head + Math.floor(j / perRow) * step * 1.08, on = is('people');
            return (
              <path key={j} d={person(0, 0, 1)} fill={c.fill} stroke={i === 0 ? MIDDLE : 'none'} strokeWidth="1" vectorEffect="non-scaling-stroke" className="story-piece"
                style={{ ...moved(x + (on ? 0 : 46), y, `scale(${body.toFixed(2)})`, on ? 0.1 + i * 0.25 + j * 0.012 : 0), opacity: on ? 1 : 0 }} />
            );
          })}
        </g>
      ))}

      {is('all', 'claim', 'tornado', 'warmer', 'wetter', 'check') && <rect x="0" y="0" width={w} height={h} fill="transparent" onPointerMove={point} onPointerDown={point} />}
    </Frame>
  );
}
