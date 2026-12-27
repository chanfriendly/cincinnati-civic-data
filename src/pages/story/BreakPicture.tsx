/**
 * The picture beside the tax break story. It opens the way the front page shows
 * it: 100 coins on the city map, piled where the tax breaks went. The same coins
 * then move to where they'd be if every home had gotten an equal share, and into
 * the bars that say what a break is worth. The 300 squares come from the
 * neighborhoods they count, and go back to them. Whatever moves is on its way to
 * what it stands for next.
 *
 * The four neighborhoods on the east side are the darkest color wherever they
 * are compared with others. The words say everything the picture does. Numbers
 * are written on the marks, and pointing at a neighborhood or a year only adds
 * to them.
 */

import React, { useMemo, useState } from 'react';
import { getNeighborhood } from '../../data/neighborhoods';
import { exactRate, pct } from '../../facts/words';
import {
  BIGGEST, CITY_RATE, EAST, LIFT, PLACES, REST, TERMS, TYPICAL, YEARS, CITY, inTier, rateOf, tierOf, type Tier,
} from './breaks';
import { COIN, EDGE, EVEN, FACE, WENT } from './coins';
import { Bar, CityShapes, Frame, Key, NO_FIGURE, Ride, SHADES, SHAPES, STONE, TINT, Tag, WHOLE, fit, moved, useSize, type Point } from './drawing';

export type Scene = 'coins' | 'even' | 'typical' | 'rate' | 'remodeled' | 'tiers' | 'since' | 'years' | 'yours';

const [FAINT, , MIDDLE, DARK] = SHADES;

/** Breaks for every 100 homes, darker where there were more. */
const RATE_NAMES = ['Under 2 for every 100 homes', '2 to 6', '6 to 12', '12 or more'];
const rateShade = (key: string) => {
  const r = rateOf(key);
  return r === null ? NO_FIGURE : SHADES[r < 2 ? 0 : r < 6 ? 1 : r < 12 ? 2 : 3];
};

/** How long a break lasts, darker where it is longer. */
const TIERS: Tier[] = ['Sustain', 'Expand', 'Lift'];
const TIER_SHADES = [FAINT, SHADES[1], DARK];
const yearsIn = (tier: Tier) => {
  const { fixedUp, newHouse } = TERMS[tier];
  return fixedUp === newHouse ? `${fixedUp} years` : `${fixedUp} years, or ${newHouse} for a new house`;
};

const thousands = (v: number) => `$${(Math.round(v / 1000) * 1000).toLocaleString('en-US')}`;
const KINDS = [['newHouse', 'A new house'], ['fixedUp', 'Fixing up a house']] as const;
const SINCE = [['before', 'To October 2023'], ['olderRules', 'Since, old rules'], ['newRules', 'Since, new rules']] as const;
const LIFT_HOMES = inTier('Lift').homes;

const LABELS: Record<Scene, string> = {
  coins: `A map of Cincinnati with 100 coins piled on its neighborhoods, one for each 1% of the value left untaxed. ${Math.round(EAST.value)} of them are on four neighborhoods side by side on the east side, which have ${pct(EAST.homes)} of the homes. The four with the most homes, farther west, have ${Math.round(BIGGEST.value)}.`,
  even: `The same 100 coins, spread as if every home had gotten an equal share. Now ${Math.round(EAST.homes)} are on the four neighborhoods on the east side, and ${Math.round(BIGGEST.homes)} on the four with the most homes.`,
  typical: `Four bars. A new house typically had ${thousands(TYPICAL.east.newHouse)} left untaxed in the four neighborhoods on the east side and ${thousands(TYPICAL.elsewhere.newHouse)} everywhere else. For fixing up a house it was ${thousands(TYPICAL.east.fixedUp)} and ${thousands(TYPICAL.elsewhere.fixedUp)}.`,
  rate: 'A map of Cincinnati’s neighborhoods, darker where there were more tax breaks for every 100 homes. The darkest are downtown, along the river to the east, and in Northside. Most of the west side is the lightest.',
  remodeled: `Three grids of 100 squares, one for every 100 remodeled homes. ${Math.round(EAST.helped)} are filled in for the four neighborhoods on the east side, ${Math.round(REST.helped)} for the other ${REST.keys.length}, and ${Math.round(BIGGEST.helped)} for Westwood, College Hill and both Price Hills.`,
  tiers: 'A map of Cincinnati in three shades, darker where a tax break now lasts longer. Most of the city is the darkest shade. The four neighborhoods on the east side are the lightest.',
  since: `Bars for the share of breaks that went to the ${inTier('Lift').keys.length} neighborhoods where a break now lasts longest. For fixing up a house: ${pct(LIFT.fixedUp.before)} before, then ${pct(LIFT.fixedUp.olderRules)} under the old rules and ${pct(LIFT.fixedUp.newRules)} under the new ones. For new houses: ${pct(LIFT.newHouse.before)}, ${pct(LIFT.newHouse.olderRules)} and ${pct(LIFT.newHouse.newRules)}.`,
  years: 'Two lines from 2012 to 2022, the share of the value left untaxed each year. The four neighborhoods on the east side stay far above the four larger ones.',
  yours: 'The map of tax breaks for every 100 homes, with the neighborhood you chose outlined.',
};

/** A hundred remodeled homes for each group, and the neighborhood each one comes from when it isn't in the picture. */
const GRIDS = [EAST, REST, BIGGEST];
const SQUARES = GRIDS.flatMap((g, grid) => Array.from({ length: 100 }, (_, i) => ({ grid, i, from: g.keys[i % g.keys.length], dark: i < Math.round(g.helped) })));
const LIFTED = inTier('Lift').keys;

export default function BreakPicture({ scene, yours }: { scene: Scene; yours: string | null }) {
  const [ref, { w, h }] = useSize();
  const [near, setNear] = useState<string | null>(null);
  const [nearYear, setNearYear] = useState<number | null>(null);
  const small = w < 520, low = h < 270;
  const map = scene === 'rate' || scene === 'tiers' || scene === 'yours', coins = scene === 'coins' || scene === 'even';
  const shown = (...scenes: Scene[]) => ({ opacity: scenes.includes(scene) ? 1 : 0 });
  // With coins on it, the map leaves room for the numbers above.
  const under = coins ? (low ? 40 : small ? 44 : 56) : 0, whole = fit(WHOLE, w, h - under);
  const view = { ...whole, y: whole.y + under };
  const at = (x: number, y: number): Point => [view.x + x * view.s, view.y + y * view.s];
  const mid = (key: string) => at(...SHAPES[key].mid);

  // A map on its way out keeps its colors until it is gone.
  const fill = useMemo(() => {
    if (scene === 'coins' || scene === 'even') return (key: string) => (EAST.keys.includes(key) ? TINT : BIGGEST.keys.includes(key) ? '#ddd3c4' : '#ece5da');
    if (scene === 'tiers' || scene === 'since') return (key: string) => TIER_SHADES[TIERS.indexOf(tierOf(key))];
    return rateShade;
  }, [scene]);

  // ── What the line under the picture says ──
  const told = () => {
    if (scene === 'years' && nearYear !== null) {
      const y = YEARS[nearYear];
      return `${y.year}: ${pct(y.east)} in the four on the east side, ${pct(y.biggest)} in the four larger ones`;
    }
    if (!near || !(map || coins)) return null;
    const { name } = getNeighborhood(near)!, p = PLACES[near], r = rateOf(near);
    if (scene === 'tiers') return `${name}: ${yearsIn(tierOf(near))}`;
    if (coins) return `${name}: ${pct((p.homes / CITY.homes) * 100)} of the homes, ${pct((p.value / CITY.value) * 100)} of the value`;
    return r === null ? `${name}: too few homes to say` : `${name}: ${exactRate(r)} for every 100 homes`;
  };
  const captions: Record<Scene, React.ReactNode> = {
    coins: <>Each coin is 1% of the value left untaxed. Dark: {EAST.names.join(' ')}.</>,
    even: 'The same 100 coins, if every house and condo had gotten an equal share.',
    typical: 'What a typical break left untaxed, 2012 to 2023.',
    rate: <Key names={RATE_NAMES} none="Too few homes" />,
    remodeled: 'Homes with a City permit to remodel or add on, 2017 to 2021.',
    tiers: <Key names={TIERS.map(yearsIn)} shades={TIER_SHADES} />,
    since: `The share of breaks that went to the ${inTier('Lift').keys.length} neighborhoods where one now lasts longest. The line is their share of the city’s homes.`,
    years: 'Share of the value left untaxed, by the year people applied.',
    yours: <Key names={RATE_NAMES} none="Too few homes" />,
  };

  // ── Where things go ──
  const edge = small ? 2 : 8;
  // The numbers above the coins.
  const line1 = small ? 26 : 34;

  // Two kinds of work, two bars each.
  const thick = low ? 13 : small ? 17 : 24, name = low ? 16 : small ? 17 : 21, gap = low ? 7 : small ? 8 : 14;
  const block = 22 + 2 * (name + thick + gap), typicalTop = (h - 2 * block - (low ? 8 : 22)) / 2;
  const dollars = (v: number) => (v / TYPICAL.east.newHouse) * (w - edge - 84);
  const typicalBar = (kind: number, who: number): Point => [edge, typicalTop + kind * (block + (low ? 8 : 22)) + 22 + who * (name + thick + gap) + name];

  // Three grids of 100.
  const apart = low ? 11 : small ? 15 : 34, pitch = Math.min(small ? 8.6 : 15, (h - 2 * apart - 8) / 30);
  const gridTop = (h - 30 * pitch - 2 * apart) / 2, beside = edge + 10 * pitch + (small ? 14 : 26);

  // Two kinds of work, three bars each. Names and numbers go to the left, so the line for homes never crosses them.
  const numbers = edge + (small ? 142 : 162), bars0 = numbers + (small ? 9 : 14), row = low ? 23 : small ? 27 : 38, bars = low ? 13 : small ? 16 : 22;
  const half = 24 + 3 * row, sinceTop = (h - 2 * half - (low ? 14 : 34)) / 2 + (low ? 6 : 10);
  const share = (v: number) => bars0 + (v / 100) * (w - bars0 - edge);
  const sinceBar = (kind: number, when: number): Point => [bars0, sinceTop + kind * (half + (low ? 14 : 34)) + 24 + when * row];

  /** Where a coin is: on the map, or on its way into the bar for its neighborhood. */
  const coinAt = (i: number): { key: string; at: Point } => {
    const { key, x, y } = (scene === 'even' ? EVEN : WENT)[i];
    if (scene !== 'typical') return { key, at: at(x, y) };
    const [bx, by] = typicalBar(i % 2, EAST.keys.includes(key) ? 0 : 1);
    return { key, at: [bx + COIN.wide * view.s, by + thick / 2] };
  };

  // One line for each group, by year.
  const left = 36, right = w - 14, top = small ? 14 : 34, bottom = h - (small ? 30 : 44);
  const atYear = (i: number) => left + 8 + (i / (YEARS.length - 1)) * (right - left - 16);
  const atShare = (v: number) => bottom - (v / 50) * (bottom - top);
  const path = (of: 'east' | 'biggest') => YEARS.map((y, i) => `${i ? 'L' : 'M'}${atYear(i)},${atShare(y[of])}`).join('');
  const recent = YEARS.slice(-6); // the years the names sit beside
  const narrow = w < 480;
  const eastNames = narrow ? ['Hyde Park, Oakley,', 'Mt. Lookout and', 'Columbia-Tusculum'] : [EAST.names.join(' ')];
  const biggestNames = narrow ? BIGGEST.names : [BIGGEST.names.join(' ')];
  const highest = (of: 'east' | 'biggest') => YEARS.reduce((a, y, i) => (y[of] > YEARS[a][of] ? i : a), 0);
  const lowest = YEARS.reduce((a, y, i) => (y.east < YEARS[a].east ? i : a), 0);
  const onYears = (e: React.PointerEvent<SVGRectElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setNearYear(Math.max(0, Math.min(YEARS.length - 1, Math.round(((x - left - 8) / (right - left - 16)) * (YEARS.length - 1)))));
  };

  const mine = scene === 'yours' && yours ? { name: getNeighborhood(yours)!.name, rate: rateOf(yours) } : null;

  return (
    <Frame box={ref} w={w} h={h} scene={scene} label={LABELS[scene]} caption={told() ?? captions[scene]} onLeave={() => { setNear(null); setNearYear(null); }}>
      <CityShapes view={view} on={map || coins} fill={fill} onPoint={setNear}>
        {mine && <path d={SHAPES[yours!].d} className="story-chosen" />}
      </CityShapes>

      {WENT.map((_, i) => {
        const { key, at: [x, y] } = coinAt(i);
        return (
          <g key={i} className={`story-piece story-coin${EAST.keys.includes(key) ? ' is-ours' : ''}${coins ? '' : ' is-gone'}`} style={{ ...moved(x, y, `scale(${view.s.toFixed(3)})`, coins ? i * 0.004 : 0), opacity: coins ? 1 : 0 }}>
            <path d={EDGE} /><path d={FACE} className="is-face" />
          </g>
        );
      })}
      {/* The neighborhoods where a break now lasts longest go from the map into the bars that count them. */}
      {LIFTED.map((key, i) => {
        const [bx, by] = sinceBar(i % 2, i % 3), [x, y] = scene === 'since' ? [bx + 4, by + bars / 2] : mid(key);
        return <circle key={key} r={scene === 'since' ? 4 : 6} fill={DARK} className={`story-piece is-gone${scene === 'since' ? ' story-pass' : ''}`} style={{ ...moved(x, y), opacity: 0 }} />;
      })}
      {([['coins', 'value', 'of the value'], ['even', 'homes', 'of the homes']] as const).map(([when, of, words]) => (
        <g key={when} className="story-fade" style={shown(when)}>
          {([[edge, 'start', BIGGEST[of], ['Westwood, College Hill', 'and both Price Hills']], [w - edge, 'end', EAST[of], ['The four on', 'the east side']]] as const).map(([x, anchor, v, who]) => (
            <g key={anchor} textAnchor={anchor}>
              <text x={x} y={line1}><tspan className="story-big">{pct(v)}</tspan><tspan className="story-name" dx="6">{words}</tspan></text>
              {who.map((line, i) => <text key={line} x={x} y={line1 + (small ? 18 : 23) + i * 17} className="story-note">{line}</text>)}
            </g>
          ))}
        </g>
      ))}

      <g className="story-fade" style={shown('typical')}>
        {KINDS.map(([kind, title], k) => (
          <g key={kind}>
            <text x={edge} y={typicalBar(k, 0)[1] - name - 9} className="story-name">{title}</text>
            {([['The four on the east side', TYPICAL.east[kind], DARK], ['Everywhere else', TYPICAL.elsewhere[kind], STONE]] as const).map(([who, value, color], i) => {
              const [x, y] = typicalBar(k, i), on = scene === 'typical', wait = 0.3 + k * 0.15;
              return (
                <g key={who}>
                  <text x={x} y={y - 5} className="story-tick">{who}</text>
                  <Bar x={x} y={y} length={dollars(value)} thick={thick} fill={color} on={on} wait={wait} />
                  <Ride from={[x, y]} to={[x + dollars(value), y]} on={on} wait={wait}><text x="7" y={thick / 2 + 5} className="story-name">{thousands(value)}</text></Ride>
                </g>
              );
            })}
          </g>
        ))}
      </g>

      <g style={shown('rate')} className="story-fade">
        <Tag on from={mid('overtherhine')} at={small ? at(548, 408) : at(588, 392)} end={small ? 'end' : 'start'} name="Over-the-Rhine" value={exactRate(rateOf('overtherhine')!)} />
        <Tag on from={mid('westwood')} at={[Math.max(100, at(small ? 404 : 374, 0)[0]), at(0, small ? 112 : 128)[1]]} end="end" name="Westwood" value={exactRate(rateOf('westwood')!)} />
        {!small && <Tag on from={mid('hydepark')} at={at(742, 96)} name="Hyde Park" value={exactRate(rateOf('hydepark')!)} />}
      </g>

      <g className={`story-fade${scene === 'remodeled' ? ' story-late' : ''}`} style={shown('remodeled')}>
        {GRIDS.map((g, i) => {
          const first = gridTop + i * (10 * pitch + apart) + (low ? 24 : small ? 30 : 50);
          return (
            <g key={g.names[0]}>
              <text x={beside} y={first} className="story-big">{Math.round(g.helped)}<tspan className="story-name" dx="7">of every 100</tspan></text>
              {g.names.map((line, l) => <text key={line} x={beside} y={first + (low ? 18 : 24) + l * (small ? 17 : 20)} className={small ? 'story-note' : 'story-name'}>{line}</text>)}
            </g>
          );
        })}
      </g>
      {SQUARES.map(({ grid, i, from, dark }) => {
        const on = scene === 'remodeled', [mx, my] = mid(from);
        return (
          <rect
            key={`${grid}-${i}`} width={pitch - 2} height={pitch - 2} className={`story-square${on ? '' : ' is-gone'}`}
            style={{
              ...(on ? moved(edge + (i % 10) * pitch, gridTop + grid * (10 * pitch + apart) + Math.floor(i / 10) * pitch, '', i * 0.004) : moved(mx, my, 'scale(.4)')),
              opacity: on ? 1 : 0, fill: on && dark ? DARK : SHADES[1],
            }}
          />
        );
      })}

      <g className="story-fade" style={shown('since')}>
        {KINDS.map(([kind, title], k) => {
          const y = sinceBar(k, 0)[1] - 24, on = scene === 'since';
          return (
            <g key={kind}>
              <text x={edge} y={y + 13} className="story-name">{kind === 'newHouse' ? 'New houses' : title}</text>
              {SINCE.map(([when, label], i) => {
                const v = LIFT[kind][when], barTop = sinceBar(k, i)[1];
                return (
                  <g key={when}>
                    <text x={edge} y={barTop + bars / 2 + 5} className="story-tick">{label}</text>
                    <text x={numbers} y={barTop + bars / 2 + 5} textAnchor="end" className="story-name">{pct(v)}</text>
                    <Bar x={bars0} y={barTop} length={share(v) - bars0} thick={bars} fill={when === 'newRules' ? DARK : STONE} on={on} wait={0.5 + i * 0.12} />
                  </g>
                );
              })}
              <line x1={share(LIFT_HOMES)} x2={share(LIFT_HOMES)} y1={y + 18} y2={y + 24 + 3 * row - (row - bars) + 5} className="story-cityline" />
            </g>
          );
        })}
        <text x={share(LIFT_HOMES)} y={sinceTop + 12} textAnchor="middle" className="story-tick">{pct(LIFT_HOMES)} of homes</text>
      </g>

      <g className="story-fade" style={shown('years')}>
        {[0, 10, 20, 30, 40, 50].map((v) => (
          <g key={v}>
            <line x1={left} x2={right} y1={atShare(v)} y2={atShare(v)} className="story-grid" />
            <text x={left - 6} y={atShare(v) + 4} textAnchor="end" className="story-tick">{v}{v === 50 && '%'}</text>
          </g>
        ))}
        {YEARS.map((y, i) => (i % (small ? 5 : 2) === 0) && (
          <text key={y.year} x={atYear(i)} y={bottom + 20} textAnchor="middle" className="story-tick">{y.year}</text>
        ))}
        {nearYear !== null && <line x1={atYear(nearYear)} x2={atYear(nearYear)} y1={top} y2={bottom} className="story-cityline" />}
        {([['biggest', MIDDLE], ['east', DARK]] as const).map(([of, color]) => (
          <path key={of} d={path(of)} pathLength="1" strokeDasharray="1.02" strokeDashoffset={scene === 'years' ? 0 : 1.02} className={`story-line story-draw${scene === 'years' ? '' : ' is-off'}`} stroke={color} />
        ))}
      </g>
      <g className={`story-fade${scene === 'years' ? ' story-late' : ''}`} style={shown('years')}>
        {([['east', lowest, 0, 19], ['east', highest('east'), 0, -10], ['biggest', highest('biggest'), -24, 3]] as const).map(([of, i, dx, dy]) => (
          <g key={of + i}>
            <circle cx={atYear(i)} cy={atShare(YEARS[i][of])} r="4.5" fill={of === 'east' ? DARK : MIDDLE} className="story-point" />
            <text x={atYear(i) + dx} y={atShare(YEARS[i][of]) + dy} textAnchor="middle" className="story-name">{pct(YEARS[i][of])}</text>
          </g>
        ))}
        {eastNames.map((line, i) => (
          <text key={line} x={right - 8} y={atShare(Math.min(...recent.map((y) => y.east))) + 20 + i * 16} textAnchor="end" className="story-note">{line}</text>
        ))}
        {biggestNames.map((line, i, all) => (
          <text key={line} x={right - 8} y={atShare(Math.max(...recent.map((y) => y.biggest))) - 11 - (all.length - 1 - i) * 16} textAnchor="end" className="story-note">{line}</text>
        ))}
      </g>
      {scene === 'years' && <rect x="0" y="0" width={w} height={h} fill="transparent" onPointerMove={onYears} onPointerDown={onYears} />}

      {/* Under the map, because the last step scrolls the top of the picture away. */}
      {mine && (
        <g className="story-fade">
          {mine.rate !== null && <text x={edge} y={h - (low ? 22 : small ? 42 : 62)} className="story-big">{exactRate(mine.rate)}</text>}
          <text x={edge} y={h - (low ? 4 : small ? 22 : 38)} className="story-name">{mine.name}</text>
          {!low && <text x={edge} y={h - (small ? 5 : 18)} className="story-note">{mine.rate === null ? 'Too few homes to say' : `The city: ${exactRate(CITY_RATE)}`}</text>}
        </g>
      )}
    </Frame>
  );
}
