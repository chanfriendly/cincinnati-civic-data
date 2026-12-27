/**
 * The picture beside "Is Cincinnati a climate haven?". Each scene should say its
 * piece with the words covered up.
 *
 * A circle for each large county sits on a map of the country, and swells or
 * shrinks as the danger changes: the coasts and the West, then the middle, where
 * we are. A bar for each year hangs above or below the 1971 to 2000 average.
 * A square for each summer day fills in as it gets hot. Then the city: its heat,
 * the trees that grow in over it, and circles for its flooded basements.
 *
 * The sets never turn into each other: a county isn't a year, and a day isn't a
 * neighborhood. One fades before the next comes in.
 */

import React, { useState } from 'react';
import flood from '../../data/floodZones.json';
import usMap from '../../data/usMap.json';
import { NEIGHBORHOODS, getNeighborhood } from '../../data/neighborhoods';
import { count, pct } from '../../facts/words';
import { dayOf } from '../../utils/soql';
import { CityShapes, Frame, HEATS, Key, SHADES, SHAPES, Tag, WHOLE, fit, moved, useSize, type Box, type Point } from './drawing';
import { Trees, treeAcres } from './Trees';
import {
  ABOVE_SINCE, APART, BARE, COUNTIES, FIRST_YEAR, HEAT, HERE, HOTTER, LAST_YEAR, LATELY, LEAFY, MOVED, RISK, STORM_2026, THEN, YEARS, circle, farOff, hotStep, over, summerOf,
} from './climate';
import { person } from './shapes';

export type Scene = 'all' | 'claim' | 'tornado' | 'warmer' | 'wetter' | 'ahead' | 'hot' | 'trees' | 'basements' | 'people' | 'check' | 'yours';

const [, LIGHT, MIDDLE, DARK] = SHADES;
/** The lower 48 states and Hawaii, with room over them for our own name. */
const COUNTRY: Box = [0, -6, usMap.viewBox[0], usMap.viewBox[1] + 6];
/** The largest first, so a small circle is never under a big one. */
const SPOTS = [...COUNTIES].sort((a, b) => Math.max(farOff(b), b.cost.tornado) - Math.max(farOff(a), a.cost.tornado));
const inside = (c: (typeof COUNTIES)[number]) => c.cost.tornado > farOff(c);
/** Where each danger is, named on the map itself. */
const DANGERS = [
  { says: 'Wildfires', x: 74, y: 172, end: 'start' },
  { says: 'Hurricanes', x: 446, y: 362, end: 'end' },
  { says: 'Tornadoes', x: 290, y: 88, end: 'end' },
] as const;
/** Counties named in the picture, by a name people know, and where the name goes. */
const NAMED: Array<{ in: 'claim' | 'tornado'; name: string; state: string; says: string; at: Point; end: 'start' | 'end' | 'middle' }> = [
  { in: 'claim', name: 'San Diego County', state: 'CA', says: 'San Diego', at: [96, 282], end: 'start' },
  { in: 'claim', name: 'Brevard County', state: 'FL', says: 'Cape Canaveral', at: [462, 372], end: 'end' },
  { in: 'tornado', name: 'Oklahoma County', state: 'OK', says: 'Oklahoma City', at: [222, 236], end: 'end' },
  { in: 'tornado', name: 'Collin County', state: 'TX', says: 'Near Dallas', at: [222, 300], end: 'end' },
  { in: 'tornado', name: 'Jefferson County', state: 'KY', says: 'Louisville', at: [452, 262], end: 'start' },
];
const dollars = (v: number) => (v < 1 ? `${Math.round(v * 100)} cents` : `$${Math.round(v).toLocaleString('en-US')}`);
const countyOf = (n: { name: string; state: string }) => COUNTIES.find((c) => c.name === n.name && c.state === n.state)!;

/** The two charts of years. Each scale runs from the largest shortfall to the largest excess, in °F or in inches. */
const BY_YEAR = {
  temp: { least: -4.4, most: 4.4, ticks: [4, 2, -2, -4], tick: (t: number) => `${Math.abs(t)}° ${t > 0 ? 'warmer' : 'cooler'}`, title: 'Average temperature of each year, °F', short: 'Average temperature, °F' },
  rain: { least: -21, most: 23, ticks: [20, 10, -10, -20], tick: (t: number) => `${Math.abs(t)}″ ${t > 0 ? 'more' : 'less'}`, title: 'Rain and melted snow in each year, inches', short: 'Rain and snow, inches' },
};
const USUAL = { temp: over('temp', THEN), rain: over('rain', THEN) }, NOW = { temp: over('temp', LATELY), rain: over('rain', LATELY) };

const average = (list: string[]) => list.reduce((n, k) => n + HEAT[k].dawn, 0) / list.length;
const FEW = NEIGHBORHOODS.map((n) => n.key).filter((k) => HEAT[k].trees < BARE), MANY = NEIGHBORHOODS.map((n) => n.key).filter((k) => HEAT[k].trees >= LEAFY);
const MOST_BACKUPS = Math.max(...Object.values(STORM_2026.at));

/** One figure for every 1,000 people. */
const CROWDS = [
  { n: MOVED.elsewhere, fill: LIGHT, says: 'more left for the rest of the country than came from it', short: 'left for the rest of the country' },
  { n: MOVED.abroad, fill: DARK, says: 'more came from other countries than left for them', short: 'came from other countries' },
  { n: MOVED.births, fill: MIDDLE, says: 'more were born than died', short: 'more births than deaths' },
].map((c) => ({ ...c, n: Math.abs(c.n), figures: Math.round(Math.abs(c.n) / 1000) }));

/** Three months for each city. A day is a square. */
const MONTHS = [{ month: '06', name: 'June', days: 30 }, { month: '07', name: 'July', days: 31 }, { month: '08', name: 'August', days: 31 }];
const SUMMERS = (['Cincinnati', 'Buffalo'] as const).map((place) => ({ place, ...summerOf(place) }));
const [OURS, THEIRS] = SUMMERS;

const LABELS: Record<Scene, string> = {
  all: `A map of the country with a circle for each of its ${COUNTIES.length} large counties. The circles for hurricanes line the Atlantic and the Gulf. The ones for wildfires are in California, Colorado and Utah. The ones for tornadoes fill the middle, and Cincinnati is among them.`,
  claim: `The same map with only hurricanes and wildfires. The circles are along the coasts and in the West. Around Cincinnati there is nothing: ${dollars(farOff(HERE))} a person each year.`,
  tornado: `The same map with only tornadoes. The coasts empty and the middle fills. ${NAMED.filter((n) => n.in === 'tornado').map((n) => `${n.says}, ${dollars(countyOf(n).cost.tornado)}`).join('; ')}; Cincinnati, ${dollars(HERE.cost.tornado)} a person each year.`,
  warmer: `A bar for each year from ${FIRST_YEAR} to ${LAST_YEAR}, above a line if the year was warmer than the ${THEN.from} to ${THEN.to} average of ${USUAL.temp.toFixed(1)} degrees Fahrenheit, and below it if cooler. Every bar since ${ABOVE_SINCE} is above the line. From ${LATELY.from} to ${LATELY.to} the average was ${NOW.temp.toFixed(1)} degrees.`,
  wetter: `The same years, above the line if they had more rain and melted snow than the ${THEN.from} to ${THEN.to} average of ${USUAL.rain.toFixed(1)} inches, and below it if they had less. From ${LATELY.from} to ${LATELY.to} the average was ${NOW.rain.toFixed(1)} inches.`,
  ahead: `Two calendars of a summer to come, with a square for each day from June to August. In Cincinnati ${OURS.now} days are marked as already 95 degrees Fahrenheit or hotter in a usual year, and ${OURS.more} more as days to add. In Buffalo it is ${THEIRS.now === 0 ? 'none' : THEIRS.now} now and ${THEIRS.more} to add.`,
  hot: 'A map of temperatures at 6 in the morning. The neighborhoods around downtown are darkest. The western hills and the far east side are palest.',
  trees: `The same map with a small tree for every ${treeAcres(false)} acres of them. They crowd the pale hills and stop at the hot neighborhoods around downtown: ${average(FEW).toFixed(1)} degrees where trees cover under ${BARE}% of the land, ${average(MANY).toFixed(1)} where they cover half or more.`,
  basements: 'A map with circles for sewer backups after the storm of July 2026. The largest are in Oakley, Pleasant Ridge and Hyde Park, away from the flood zones along the rivers.',
  people: `Figures for every 1,000 people from ${MOVED.from} to ${MOVED.to}: ${CROWDS.map((c) => `${count(c.n)} ${c.says}`).join('; ')}.`,
  check: 'The map of the country again, with hurricanes, wildfires and tornadoes.',
  yours: 'The map of temperatures at 6 in the morning and trees, with your neighborhood outlined.',
};

export default function ClimatePicture({ scene, yours }: { scene: Scene; yours: string | null }) {
  const [ref, { w, h }] = useSize();
  const [near, setNear] = useState<string | null>(null);
  const small = w < 520;
  const is = (...scenes: Scene[]) => scenes.includes(scene);
  const shown = (...scenes: Scene[]) => ({ opacity: is(...scenes) ? 1 : 0 });
  const late = (...scenes: Scene[]) => ({ className: `story-fade${is(...scenes) ? ' story-late' : ''}`, style: shown(...scenes) });
  const edge = small ? 2 : 8, floor = h - (small ? 24 : 40);
  const note = small ? 'story-note' : 'story-name';

  // ── A circle for each county ──
  const country = is('all', 'claim', 'tornado', 'check'), us = fit(COUNTRY, w, h);
  const onUs = ([x, y]: Point): Point => [us.x + x * us.s, us.y + y * us.s];
  const costOf = (c: (typeof COUNTIES)[number]) => (is('claim') ? farOff(c) : is('tornado') ? c.cost.tornado : is('all', 'check') ? Math.max(farOff(c), c.cost.tornado) : 0);
  const [homeX, homeY] = onUs([HERE.x, HERE.y]), ring = circle(HERE.cost.tornado) * us.s + (small ? 2.5 : 4), named = homeY - 128 * us.s;

  // ── A bar for each year, up or down from the usual ──
  const years = is('warmer', 'wetter'), what = is('wetter') ? 'rain' : 'temp';
  const yearsLeft = small ? 73 : 78, across = (w - yearsLeft - edge) / YEARS.length, yearsTop = small ? 58 : 84, yearsBase = floor - (small ? 2 : 8);
  const atYear = (year: number) => yearsLeft + (year - FIRST_YEAR) * across;
  const upTo = (v: number, of: 'temp' | 'rain' = what) => yearsBase - ((v - BY_YEAR[of].least) / (BY_YEAR[of].most - BY_YEAR[of].least)) * (yearsBase - yearsTop);
  const usual = upTo(0);

  // ── The map, and a dot for each neighborhood ──
  const view = fit(WHOLE, w, h);
  const place = ([x, y]: Point): Point => [view.x + x * view.s, view.y + y * view.s];
  const largest = 30 * Math.min(1, view.s / 1.35);
  const dotOf = (key: string) => {
    const [x, y] = place(SHAPES[key].mid);
    return { x, y, r: is('basements') ? Math.sqrt((STORM_2026.at[key] ?? 0) / MOST_BACKUPS) * largest : 0 };
  };
  const tagged = (key: string, dx: number, dy: number, end: 'start' | 'end', value: string, on: boolean) => {
    const from = place(SHAPES[key].mid);
    return <Tag key={key} from={from} at={[from[0] + dx * view.s, from[1] + dy * view.s]} end={end} name={getNeighborhood(key)!.name} value={value} on={on} />;
  };

  // ── A square for each summer day, in two calendars ──
  const apart = small ? 10 : 26, title = small ? 17 : 30, months = small ? 15 : 24, between = small ? 8 : 34;
  const cell = Math.min((w - 2 * edge - 2 * apart) / 21, (h - between - 2 * (title + months)) / 10, 34), half = title + months + 5 * cell;
  const calendars = (h - 2 * half - between) / 2, monthAt = (m: number) => edge + m * (7 * cell + apart), rowAt = (i: number) => calendars + i * (half + between);

  // ── People ──
  const perRow = h < 420 && !small ? 24 : 12, step = Math.min((w - 2 * edge) / perRow, (h - 3 * (small ? 22 : 34)) / 5.8, 62), body = step * 0.9, head = small ? 22 : 34;
  const lines = CROWDS.map((c) => Math.ceil(c.figures / perRow)), space = Math.min(small ? 12 : 30, (h - lines.reduce((a, b) => a + b, 0) * step * 1.08 - 3 * head) / 3);
  const crowdTop = (i: number) => lines.slice(0, i).reduce((a, b) => a + b, 0) * step * 1.08 + i * (head + space) + (small ? 0 : space / 2);

  const told = () => {
    if (!near) return null;
    if (country) {
      const c = COUNTIES.find((x) => x.name + x.state === near);
      return c && `${c.name}, ${c.state}: ${dollars(costOf(c))} a person each year${is('claim') ? (c.cost.hurricane > c.cost.wildfire ? ' from hurricanes' : ' from wildfires') : is('tornado') || inside(c) ? ' from tornadoes' : c.cost.hurricane > c.cost.wildfire ? ' from hurricanes' : ' from wildfires'}`;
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
  const eachCounty = `one of the ${COUNTIES.length} U.S. counties with at least ${count(RISK.least)} people`;
  const warmerThan = small ? 'Warmer than the coolest by, 6 AM, August 10, 2020. Modeled.' : 'How much warmer than the coolest neighborhood at 6 AM, August 10, 2020. Modeled.';
  const shades = <Key names={HOTTER} shades={HEATS} />;
  const captions: Record<Scene, React.ReactNode> = {
    all: `Each circle is ${eachCounty}. Size: what FEMA expects the costliest of the three to cost each person in a year.`,
    claim: `Hurricanes and wildfires only. Each circle is ${eachCounty}. Size: expected cost a person in a year.`,
    tornado: 'Tornadoes only, for the same counties and at the same scale.',
    warmer: `Each bar is a year. Red ones were warmer than the average from ${THEN.from} to ${THEN.to}. Blue ones were cooler.`,
    wetter: `Each bar is a year. Dark ones were wetter than the average from ${THEN.from} to ${THEN.to}. Pale ones were drier.`,
    ahead: <>Each square is a day, on the dates that have been that hot most often. The days to come are modeled. <Key names={['average, 1991 to 2020', 'more to come']} shades={[HEATS[2], HEATS[3]]} /></>,
    hot: <>{warmerThan} {shades}</>,
    trees: <>Each tree: about {treeAcres(small)} acres of them, measured in 2020. {warmerThan} {shades}</>,
    basements: `Circles: addresses where the sewer backed up, ${dayOf(STORM_2026.from)} to ${dayOf(STORM_2026.to)}, 2026. Shaded: FEMA’s flood zones.`,
    people: `Each figure is about 1,000 people in Hamilton County, July ${MOVED.from} to July ${MOVED.to}. Census Bureau estimates.`,
    check: `Each circle is ${eachCounty}. Size: what FEMA expects the costliest of the three to cost each person in a year.`,
    yours: <>Each tree: about {treeAcres(small)} acres of them. {warmerThan} {shades}</>,
  };
  const point = (e: React.PointerEvent<SVGRectElement>) => {
    const x = e.clientX - e.currentTarget.ownerSVGElement!.getBoundingClientRect().left;
    setNear(String(Math.min(LAST_YEAR, Math.max(FIRST_YEAR, FIRST_YEAR + Math.floor((x - yearsLeft) / across)))));
  };
  const label = is('yours') && yours ? `${LABELS.yours} ${getNeighborhood(yours)!.name}: ${HEAT[yours].dawn.toFixed(1)} degrees Fahrenheit.` : LABELS[scene];

  return (
    <Frame box={ref} w={w} h={h} scene={scene} label={label} caption={told() ?? captions[scene]} onLeave={() => setNear(null)}>
      {/* The city: hot, then with its trees, then flooded */}
      <CityShapes view={view} on={is('hot', 'trees', 'basements', 'yours')} fill={(k) => (is('basements') ? 'var(--paper)' : HEATS[hotStep(k, 'dawn')])} onPoint={setNear}>
        <path d={flood.d} fillRule="evenodd" className="story-fade" style={{ fill: '#8fb0b3', fillOpacity: 0.6, ...shown('basements') }} />
        <Trees on={is('trees', 'yours')} few={view.s < 0.9} />
        {yours && <path d={SHAPES[yours].d} className="story-chosen story-fade" style={shown('yours')} />}
      </CityShapes>
      {tagged('overtherhine', -4, 104, 'end', small ? '' : `${HEAT.overtherhine.dawn.toFixed(1)}°F`, is('hot'))}
      {tagged('eastwestwood', w < 320 ? -28 : small ? -50 : -62, -58, 'end', small ? '' : `${HEAT.eastwestwood.dawn.toFixed(1)}°F`, is('hot'))}
      <g {...late('trees')}>
        {([['downtown', [470, 432], 'end', 'Fewest trees', FEW], ['mtairy', [small ? 448 : 418, 66], 'end', 'Most trees', MANY]] as const).map(([key, to, end, says, list]) => (
          <Tag key={key} from={place(SHAPES[key].mid)} at={place(to as unknown as Point)} end={end} name={says} value={w < 320 ? '' : `${average(list).toFixed(1)}°F`} on={is('trees')} />
        ))}
      </g>

      {/* The country, and a circle for each large county */}
      <g className="story-fade" style={{ opacity: country ? 1 : 0, transform: `translate(${us.x.toFixed(1)}px, ${us.y.toFixed(1)}px) scale(${us.s.toFixed(3)})` }}>
        <path d={usMap.land} className="story-land" />
      </g>
      {SPOTS.map((c) => {
        const [x, y] = onUs([c.x, c.y]), size = circle(costOf(c)) * us.s, id = c.name + c.state;
        return (
          <g key={id} className={`story-piece${country ? '' : ' is-gone'}`} onPointerEnter={() => setNear(id)}
            style={{ ...moved(x, y), '--rest': '-.75s', opacity: country ? 1 : 0, pointerEvents: country ? undefined : 'none' } as React.CSSProperties}>
            <circle r="1" fill={near === id ? 'var(--ink)' : is('tornado') || (!is('claim') && inside(c)) ? DARK : MIDDLE} fillOpacity={is('tornado') || (!is('claim') && inside(c)) ? 0.86 : 0.72}
              stroke="var(--limestone)" strokeWidth="1" vectorEffect="non-scaling-stroke" className="story-size" style={{ transform: `scale(${size.toFixed(2)})` }} />
          </g>
        );
      })}
      <g className="story-fade" style={{ opacity: country ? 1 : 0 }}>
        <circle cx={homeX} cy={homeY} r={ring} fill="none" stroke="var(--limestone)" strokeWidth={small ? 5 : 6} />
        <circle cx={homeX} cy={homeY} r={ring} fill="none" stroke="var(--ink)" strokeWidth={small ? 2 : 2.5} />
        <line x1={homeX} x2={homeX} y1={named + 5} y2={homeY - ring} className="story-lead" style={{ strokeWidth: 1.5 }} />
        <text x={homeX} y={named} textAnchor="middle" className={note}>Cincinnati{is('claim') ? `: ${dollars(farOff(HERE))}` : is('tornado') ? `: ${dollars(HERE.cost.tornado)}` : ''}</text>
      </g>
      <g className="story-fade" style={shown('all', 'check')}>
        {DANGERS.map((d) => { const [x, y] = onUs([d.x, d.y]); return <text key={d.says} x={x} y={y} textAnchor={d.end} className={note}>{d.says}</text>; })}
      </g>
      {/* A phone has no room for Louisville, which the words name. */}
      {NAMED.filter((n) => !small || n.says !== 'Louisville').map((n) => {
        const c = countyOf(n), [x, y] = onUs(n.at), [cx, cy] = onUs([c.x, c.y]), on = is(n.in);
        return (
          <g key={n.name} {...(on ? { className: 'story-fade story-late' } : { className: 'story-fade' })} style={{ opacity: on ? 1 : 0 }}>
            <line x1={cx} y1={cy} x2={x} y2={y - 5} className="story-lead" />
            <text x={x + (n.end === 'end' ? -5 : 5)} y={y} textAnchor={n.end} className={note}>{n.says}{w < 320 && n.in === 'tornado' ? '' : `: ${dollars(n.in === 'claim' ? farOff(c) : c.cost.tornado)}`}</text>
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
        <rect key={y.year} width="1" height="1" fill={near === String(y.year) && years ? 'var(--ink)' : y[what] > 0 ? (what === 'temp' ? HEATS[3] : DARK) : LIGHT} className="story-piece"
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

      {/* Two summers to come, a square for each day. The hot ones fill in one after another. */}
      {SUMMERS.map(({ place: city, now, more, days }, i) => (
        <g key={city}>
          <text x={edge} y={rowAt(i) + (small ? 11 : 17)} className={`story-fade ${note}`} style={shown('ahead')}>{city}: {more} more {small ? 'days' : 'days a year'} at 95°F or hotter</text>
          {MONTHS.map(({ month, name, days: long }, m) => (
            <g key={month}>
              <text x={monthAt(m)} y={rowAt(i) + title + (small ? 9 : 13)} className="story-tick story-fade" style={shown('ahead')}>{name}</text>
              {[...Array(long)].map((_, d) => {
                const nth = days.get(`${month}-${String(d + 1).padStart(2, '0')}`), hot = nth !== undefined, on = is('ahead');
                const x = monthAt(m) + (d % 7) * cell, y = rowAt(i) + title + months + Math.floor(d / 7) * cell, side = cell - (small ? 1.5 : 3);
                return (
                  <g key={d} className="story-fade" style={shown('ahead')}>
                    <rect x={x} y={y} width={side} height={side} rx={small ? 1.5 : 3} className={`story-fill${on && hot ? '' : ' is-off'}`}
                      style={{ fill: on && hot ? HEATS[nth < now ? 2 : 3] : '#ebe4da', '--wait': `${(0.3 + (nth ?? 0) * 0.09).toFixed(2)}s` } as React.CSSProperties} />
                    {!small && <text x={x + side / 2} y={y + side / 2 + 4} textAnchor="middle" className="story-day" style={{ fill: hot && on ? '#fff' : undefined }}>{d + 1}</text>}
                  </g>
                );
              })}
            </g>
          ))}
        </g>
      ))}

      {/* A circle for each neighborhood's basements */}
      {NEIGHBORHOODS.map(({ key }) => {
        const d = dotOf(key);
        return (
          <g key={key} className="story-piece" style={{ ...moved(d.x, d.y), ...shown('basements'), pointerEvents: 'none' }}>
            <circle r="1" fill={DARK} fillOpacity="0.88" stroke="var(--limestone)" strokeWidth="1" vectorEffect="non-scaling-stroke" className="story-size" style={{ transform: `scale(${d.r.toFixed(2)})` }} />
          </g>
        );
      })}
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

      {years && <rect x="0" y="0" width={w} height={h} fill="transparent" onPointerMove={point} onPointerDown={point} />}
    </Frame>
  );
}
