/**
 * The picture beside the story of who owns the city's houses. It opens on a
 * hundred houses. They sort themselves by price, and turn into the bars that
 * say how many belong to a company. Later the companies' houses lift off
 * the map and come back as a circle for each owner.
 *
 * Companies' houses are the darkest color wherever they are compared with
 * others. The words say everything the picture does. No address is named: the
 * circles show only how many houses each one has.
 */

import React, { useMemo, useState } from 'react';
import { CITIES, NATION } from '../../data/housesElsewhere';
import { getNeighborhood } from '../../data/neighborhoods';
import { count, list, pct } from '../../facts/words';
import {
  BANDS, CASES, CITY_SHARE, FIFTY_OR_MORE, JUST_ONE, LARGEST, OF_100, PLACES, PURCHASES, RANKED, SIZES, shareIn, type Who,
} from './companyHouses';
import { Bar, CityShapes, Column, Frame, Key, NO_FIGURE, Ride, SHADES, SHAPES, STONE, TINT, Tag, WHOLE, fit, moved, useBefore, useSize, type Point } from './drawing';
import { houses } from './shapes';

export type Scene = 'hundred' | 'value' | 'cities' | 'map' | 'owners' | 'cases' | 'market' | 'check' | 'yours';

const [, LIGHT, MIDDLE, DARK] = SHADES;

const OWNERS: Array<{ who: Who; lines: [string, string]; short: string; color: string }> = [
  { who: 'company', lines: ['a company or', 'an organization'], short: 'Company', color: DARK },
  { who: 'elsewhere', lines: ['a person with', 'another address'], short: 'Owner elsewhere', color: STONE },
  { who: 'livesThere', lines: ['someone who', 'lives in it'], short: 'Owner lives there', color: LIGHT },
];

const STEPS = ['Under 10%', '10% to 20%', '20% to 28%', '28% or more'];
const shade = (key: string) => {
  const v = shareIn(key);
  return v === null ? NO_FIGURE : SHADES[v < 10 ? 0 : v < 20 ? 1 : v < 28 ? 2 : 3];
};
const NO_SHARE = 'Fewer than 100 houses';

const CASE_KINDS = [['litter', 'Trash or tall grass'], ['building', 'Building code']] as const;
const said = (kind: 'litter' | 'building') => OWNERS.map((o) => `${pct(CASES[kind].all[o.who])} (${o.short.toLowerCase()})`).join(', ');

const LABELS: Record<Scene, string> = {
  hundred: `A hundred small houses. ${OF_100.company} belong to a company or an organization, ${OF_100.elsewhere} to a person with another address, and ${OF_100.livesThere} to someone who lives there.`,
  value: `Bars for the share of houses that belong to a company, by the county’s value for the house. It falls from ${pct(BANDS[0].share)} of the cheapest to ${pct(BANDS[BANDS.length - 1].share)} of the most expensive.`,
  cities: `A row of small houses for each city, one house for each percent of its one-family houses that belong to a company or an organization. ${CITIES.map((c) => `${c.name}: ${pct(c.share)}`).join('. ')}. The United States: about ${NATION.share}%.`,
  map: `A map of Cincinnati’s neighborhoods, darker where companies own more of the houses. The darkest, at 28% or more, are ${list(RANKED.filter((k) => shareIn(k)! >= 28).map((k) => PLACES[k].name))}.`,
  owners: `${count(SIZES.length)} circles, one for each address, larger where it has more houses. One large circle of ${LARGEST} is in the middle, the other ${count(SIZES.filter((n) => n >= 10).length - 1)} with 10 houses or more are around it, and thousands with one house fill the rest.`,
  cases: `Bars for the share of houses with a City case in three years. Trash or tall grass: ${said('litter')}. Building code: ${said('building')}.`,
  market: `Three bars for the share of house purchases made by investors: ${PURCHASES.map((p) => `${p.share}% in ${p.year}`).join(', ')}.`,
  check: `The same bars without Corryville and CUF. The share still falls from ${pct(BANDS[0].away)} to ${pct(BANDS[BANDS.length - 1].away)}.`,
  yours: 'The map of houses that belong to companies, with the neighborhood you chose outlined.',
};

/** A row for each city, highest first, then one for the country. */
const PLACES_COMPARED = [...CITIES, { id: 'nation', name: 'United States', share: NATION.share }].map((c) => {
  const mine = c.id === 'cincinnati', nation = c.id === 'nation';
  return { ...c, mine, nation, of100: Math.round(c.share), color: mine ? DARK : nation ? STONE : LIGHT };
});
const MOST_OF_100 = Math.max(...PLACES_COMPARED.map((c) => c.of100));

/** A circle for each address, its area the number of houses, laid out like the seeds of a sunflower with the largest in the middle. */
function seeds() {
  const turn = Math.PI * (3 - Math.sqrt(5));
  let used = 0;
  const all = SIZES.map((n, i) => {
    const r = Math.sqrt(n), room = n * (1.2 + 0.4 * Math.exp(-i / 60)) ** 2;
    const out = i === 0 ? 0 : Math.sqrt(used + room / 2);
    used += room;
    return { n, r, x: out * Math.cos(i * turn), y: out * Math.sin(i * turn) };
  });
  return { all, reach: Math.sqrt(used) };
}
/** Shares `n` things out in proportion to some sizes, in whole numbers. */
function shareOut(n: number, sizes: number[]): number[] {
  const all = sizes.reduce((a, b) => a + b, 0), exact = sizes.map((s) => (s / all) * n), out = exact.map(Math.floor);
  const next = exact.map((e, i) => [e - out[i], i]).sort((a, b) => b[0] - a[0]);
  for (let i = 0; out.reduce((a, b) => a + b, 0) < n; i += 1) out[next[i][1]] += 1;
  return out;
}
/** The hundred houses: who each belongs to, which step in value it goes to, and its place in that row. Companies' houses come first. */
const HUNDRED = (() => {
  const dark = shareOut(OF_100.company, BANDS.map((b) => b.company)), pale = shareOut(100 - OF_100.company, BANDS.map((b) => b.houses - b.company));
  const rows = (counts: number[], after: number[]) => counts.flatMap((n, band) => Array.from({ length: n }, (_, i) => ({ band, place: after[band] + i })));
  const who = OWNERS.flatMap((o) => Array.from({ length: OF_100[o.who] }, () => o));
  return [...rows(dark, dark.map(() => 0)), ...rows(pale, dark)].map((at, i) => ({ ...at, who: who[i].who, color: who[i].color }));
})();
const LONGEST_ROW = Math.max(...HUNDRED.map((o) => o.place)) + 1;

const SEEDS = seeds();
/**
 * The circles for 10 houses or more come off the map one by one. As many leave
 * each neighborhood as it has company houses for its share. That says where the
 * houses are, and nothing about where any one owner's are.
 */
const LARGE = SEEDS.all.filter((c) => c.n >= 10);
const LEAVING = shareOut(LARGE.length, RANKED.map((k) => PLACES[k].company)).flatMap((n, i) => Array.from({ length: n }, (_, j) => ({ key: RANKED[i], j })));
/** Every so many of the largest first, so they don't all leave the same neighborhood. */
const FROM = LARGE.map((_, i) => LEAVING[(i * 37) % LEAVING.length]);

const SEED_NAMES = ['One house', '2 to 9', '10 or more'];
const SEED_SHADES = [LIGHT, MIDDLE, DARK];

export default function CompanyPicture({ scene, yours }: { scene: Scene; yours: string | null }) {
  const [ref, { w, h }] = useSize();
  const [near, setNear] = useState<string | null>(null);
  const small = w < 520, low = h < 270;
  const map = scene === 'map' || scene === 'yours';
  const shown = (...scenes: Scene[]) => ({ opacity: scenes.includes(scene) ? 1 : 0 });

  const view = fit(WHOLE, w, h);
  const at = (x: number, y: number): Point => [view.x + x * view.s, view.y + y * view.s];
  const mid = (key: string) => at(...SHAPES[key].mid);

  // ── What the line under the picture says ──
  const told = () => {
    if (!near || !map) return null;
    const v = shareIn(near), { name, houses: all, company } = PLACES[near];
    return v === null ? `${name}: only ${count(all)} houses` : `${name}: ${pct(v)}, or ${count(company)} of ${count(all)} houses`;
  };
  const captions: Record<Scene, React.ReactNode> = {
    hundred: 'If the city had 100 houses, this is who they would belong to.',
    value: 'The share of houses that belong to a company or an organization, by what the county says the house is worth.',
    cities: 'Each house stands for 1% of the one-family houses there. The U.S. figure was counted in other ways.',
    map: <Key names={STEPS} none={NO_SHARE} />,
    owners: <Key names={SEED_NAMES} shades={SEED_SHADES} />,
    cases: 'Bars: houses with a case in three years. Lines: the same, for houses like the ones companies own.',
    market: 'The share of house purchases made by investors, in seven large counties of Ohio and Pennsylvania.',
    check: 'The shares without Corryville and CUF, next to the University of Cincinnati. The pale ends are what those two add.',
    yours: <Key names={STEPS} none={NO_SHARE} />,
  };

  // ── Where things go ──
  const edge = small ? 2 : 8;

  // A hundred houses.
  const pitch = Math.min((h - 12) / 10, (w * (small ? 0.56 : 0.58)) / 10, 46), gridTop = (h - 10 * pitch) / 2;
  const beside = edge + 10 * pitch + (small ? 12 : 26);
  // In a low picture the words go beside the number if there's room for them.
  const inLine = low && !small, close = small || low, apart = inLine ? 46 : low ? 57 : small ? 76 : Math.max(pitch * 2.9, 64);
  const labelsTop = small ? (h - 2 * apart - (low ? 48 : 57)) / 2 : gridTop;

  // One bar for each step in value.
  const names = small ? 104 : 174, row = Math.min(52, (h - 26) / BANDS.length), thick = row * (low ? 0.6 : 0.54);
  const top = (h - row * BANDS.length - 18) / 2 + 18;
  const wide = (v: number) => (v / Math.max(34, BANDS[0].share)) * (w - edge - names - 46);
  const each = Math.min(thick * 1.1, (w - edge - names) / LONGEST_ROW);
  /** Coming from the hundred houses, the bars wait until those are sorted into their rows and have stayed there for a moment. */
  const sorting = useBefore(scene) === 'hundred', rest = { '--rest': sorting ? '.5s' : '0s' } as React.CSSProperties;
  const barAt = (i: number): Point => [edge + names, top + i * row];
  const money = (v: number) => (small ? `$${v / 1000}k` : `$${v.toLocaleString('en-US')}`);
  const bandName = ({ from, to }: { from: number; to: number | null }) =>
    (to === null ? `${money(from)} or more` : from === 0 ? `Under ${money(to)}` : `${money(from)} to ${money(to)}`);

  // A row of houses for each city, and a gap before the country.
  const cityNames = small ? 96 : 128, cityRow = Math.min(54, (h - 8) / (PLACES_COMPARED.length + 0.5)), cityTop = (h - cityRow * (PLACES_COMPARED.length + 0.5)) / 2;
  const cityHouse = Math.min(cityRow * 0.92, (w - edge - cityNames - 44) / MOST_OF_100);

  // A circle for each address.
  const drawn = scene === 'map' || scene === 'owners' || scene === 'cases';
  const circles = useMemo(() => {
    const k = (Math.min(w, h) / 2 - 4) / SEEDS.reach;
    const path = (keep: (n: number) => boolean) => SEEDS.all.filter((c) => keep(c.n)).map(({ r, x, y }) => {
      const size = (r * k * 0.94).toFixed(2), across = (r * k * 1.88).toFixed(2);
      return `M${(x * k - r * k * 0.94).toFixed(1)},${(y * k).toFixed(1)}a${size},${size} 0 1 0 ${across},0a${size},${size} 0 1 0 -${across},0`;
    }).join('');
    return w > 0 ? { k, paths: [path((n) => n === 1), path((n) => n > 1 && n < 10)] } : null;
  }, [w, h]);

  // City cases: two kinds, three bars each.
  const caseRow = low ? 24 : small ? 29 : 44, caseBar = low ? 14 : small ? 17 : 25, half = 25 + 3 * caseRow;
  const casesTop = (h - 2 * half - (low ? 8 : small ? 18 : 40)) / 2;
  const numbers = edge + (small ? 150 : 182), bars0 = numbers + (small ? 9 : 14);
  const share = (v: number) => bars0 + (v / Math.max(30, CASES.litter.all.company, CASES.litter.alike.company)) * (w - bars0 - edge);

  // Purchases, a column for each year.
  const column = Math.min(110, w / 5), floor = h - (low ? 30 : small ? 40 : 90), tall = (v: number) => (v / 22) * (floor - (small ? 44 : 110));

  const mine = scene === 'yours' && yours ? { name: getNeighborhood(yours)!.name, share: shareIn(yours) } : null;

  return (
    <Frame box={ref} w={w} h={h} scene={scene} label={LABELS[scene]} caption={told() ?? captions[scene]} onLeave={() => setNear(null)}>
      <CityShapes view={view} on={map} fill={shade} onPoint={setNear}>
        {mine && <path d={SHAPES[yours!].d} className="story-chosen" />}
      </CityShapes>

      <g className="story-fade" style={shown('hundred')}>
        {OWNERS.map(({ who, lines, color }, i) => {
          const y = labelsTop + i * apart;
          return (
            <g key={who}>
              <path d={houses(0, 1, close ? 24 : 32)} transform={`translate(${beside}, ${y + (close ? 3 : 1)})`} fill={color} />
              <text x={beside + (close ? 24 : 32)} y={y + (close ? 21 : 26)} className="story-big">{OF_100[who]}</text>
              {inLine
                ? <text x={beside + 72} y={y + 19} className="story-name">{lines.join(' ')}</text>
                : lines.map((line, l) => <text key={line} x={beside} y={y + (low ? 35 : small ? 40 : 50) + l * (low ? 13 : small ? 15 : 19)} className={small ? 'story-note' : 'story-name'}>{line}</text>)}
            </g>
          );
        })}
      </g>

      <g className={`story-fade${scene === 'value' ? ' story-late' : ''}`} style={{ ...shown('value'), ...rest }}>
        <line x1={edge + names + wide(CITY_SHARE)} x2={edge + names + wide(CITY_SHARE)} y1={top - 6} y2={top + row * BANDS.length - (row - thick) + 5} className="story-cityline" />
        <text x={edge + names + wide(CITY_SHARE)} y={top - 11} textAnchor="middle" className="story-tick">All houses, {pct(CITY_SHARE)}</text>
      </g>
      <g className="story-fade" style={shown('value', 'check')}>
        {BANDS.map((b, i) => {
          const [x, y] = barAt(i), check = scene === 'check', on = check || scene === 'value', wait = (sorting && !check ? 1.05 : 0) + i * 0.04;
          return (
            <g key={b.from}>
              <text x={edge} y={y + thick / 2 + 5} className="story-tick">{bandName(b)}</text>
              <Bar x={x} y={y} length={wide(b.share)} thick={thick} fill={LIGHT} on={on} wait={wait} />
              <Bar x={x} y={y} length={wide(check ? b.away : b.share)} full={wide(b.share)} thick={thick} fill={DARK} on={on} wait={wait} />
              <Ride from={[x, y]} to={[x + wide(b.share), y]} on={on} wait={wait}><text x="8" y={thick / 2 + 5} className="story-name" style={{ strokeWidth: 12 }}>{pct(check ? b.away : b.share)}</text></Ride>
            </g>
          );
        })}
      </g>
      {HUNDRED.map(({ band, place, who, color }, i) => {
        const on = scene === 'hundred', [x, y] = barAt(band);
        return (
          <path
            key={i} d={houses(0, 1, pitch)} className={`story-piece${on ? '' : ' is-gone'}`}
            style={{
              ...(on ? moved(edge + (i % 10) * pitch, gridTop + Math.floor(i / 10) * pitch) : moved(x + place * each, y + (thick - each * 0.74) / 2, `scale(${(each / pitch).toFixed(3)})`)),
              ...rest, opacity: on ? 1 : 0, fill: on || who === 'company' ? color : TINT, pointerEvents: 'none',
            }}
          />
        );
      })}

      {PLACES_COMPARED.map(({ id, name, of100, share: v, mine: ours, nation, color }, i) => {
        const on = scene === 'cities', x = edge + cityNames, y = cityTop + (i + (nation ? 0.5 : 0)) * cityRow, middle = y + cityRow / 2;
        return (
          <g key={id} className="story-fade" style={shown('cities')}>
            <text x={edge} y={middle + 5} className={ours ? 'story-name' : 'story-tick'}>{name}</text>
            {Array.from({ length: of100 }, (_, n) => (
              <path
                key={n} d={houses(0, 1, cityHouse)} fill={color} className={on ? 'story-dealt' : undefined}
                style={{ ...moved(x + n * cityHouse, middle - cityHouse * 0.4, '', i * 0.04), '--from': `translate(${x}px, ${middle - cityHouse * 0.4}px)` } as React.CSSProperties}
              />
            ))}
            <text
              x={x + of100 * cityHouse + 7} y={middle + 5} className={`${ours ? 'story-name' : 'story-note'}${on ? ' story-told' : ''}`}
              style={{ '--wait': `${i * 0.04}s` } as React.CSSProperties}
            >
              {nation ? `${v}%` : pct(v)}
            </text>
          </g>
        );
      })}

      <g style={shown('map')} className="story-fade">
        <Tag on from={mid('corryville')} at={small ? at(474, 74) : at(716, 72)} end={small ? 'end' : 'start'} name="Corryville" value={pct(shareIn('corryville')!)} />
        <Tag on from={mid('eastpricehill')} at={small ? at(504, 404) : at(452, 396)} end="end" name="East Price Hill" value={pct(shareIn('eastpricehill')!)} />
        <Tag on={w > 330} from={mid('mtwashington')} at={small ? at(690, 432) : at(704, 420)} end="end" name="Mt. Washington" value={pct(shareIn('mtwashington')!)} />
      </g>

      {drawn && circles && (
        <g className={`story-fade${scene === 'owners' ? ' story-after' : ''}`} style={shown('owners')}>
          {circles.paths.map((d, i) => (
            <path key={i} d={d} fill={SEED_SHADES[i]} className={`story-bloom${scene === 'owners' ? '' : ' is-off'}`} style={moved(w / 2, h / 2, `scale(${scene === 'owners' ? 1 : 0.8})`, (1 - i) * 0.15)} />
          ))}
        </g>
      )}
      {circles && LARGE.map(({ x, y, r: size }, i) => {
        const on = scene === 'owners', { key, j } = FROM[i], [mx, my] = mid(key), far = Math.sqrt(j) * 9 * view.s, big = size * circles.k * 0.94;
        return (
          <circle
            key={i} r={big} fill={DARK} className={`story-square${on ? '' : ' is-gone'}`}
            style={{ ...(on ? moved(w / 2 + x * circles.k, h / 2 + y * circles.k, '', (i % 12) * 0.02) : moved(mx + far * Math.cos(j * 2.4), my + far * Math.sin(j * 2.4), `scale(${(3 / big).toFixed(3)})`)), opacity: on ? 1 : 0 }}
          />
        );
      })}
      <g className={`story-fade${scene === 'owners' ? ' story-late' : ''}`} style={shown('owners')}>
        <g transform={`translate(${w / 2}, ${h / 2})`}>
          <text y={close ? 5 : 2} textAnchor="middle" className="story-name" style={{ fill: '#fff', stroke: 'none', fontSize: low ? 12 : small ? 15 : 26 }}>{LARGEST}</text>
          {!close && <text y="20" textAnchor="middle" className="story-note" style={{ fill: '#fff', stroke: 'none' }}>houses</text>}
        </g>
      </g>

      <g className="story-fade" style={shown('cases')}>
        {CASE_KINDS.map(([kind, title], k) => {
          const y = casesTop + k * (half + (low ? 8 : small ? 18 : 40));
          return (
            <g key={kind}>
              <text x={edge} y={y + 13} className="story-name">{title}</text>
              {OWNERS.map(({ who, short, color }, i) => {
                const { all, alike } = CASES[kind], barTop = y + 25 + i * caseRow;
                return (
                  <g key={who}>
                    <text x={edge} y={barTop + caseBar / 2 + 5} className="story-tick">{short}</text>
                    <text x={numbers} y={barTop + caseBar / 2 + 5} textAnchor="end" className="story-name">{pct(all[who])}</text>
                    <Bar x={bars0} y={barTop} length={share(all[who]) - bars0} thick={caseBar} fill={color} on={scene === 'cases'} wait={i * 0.08} />
                    {/* It starts at the end of the bar, and slides to where it belongs. */}
                    <line
                      y1={barTop - 3} y2={barTop + caseBar + 3} className={`story-lead${scene === 'cases' ? ' story-slip' : ''}`}
                      style={{ strokeWidth: 2.5, transform: `translateX(${share(alike[who])}px)`, '--from': `${share(all[who])}px` } as React.CSSProperties}
                    />
                  </g>
                );
              })}
            </g>
          );
        })}
      </g>

      <g className="story-fade" style={shown('market')}>
        {PURCHASES.map(({ year, share: v }, i) => {
          const x = (w * (2 * i + 1)) / 6 - column / 2, on = scene === 'market';
          return (
            <g key={year}>
              <Column x={x} floor={floor} wide={column} tall={tall(v)} fill={i === PURCHASES.length - 1 ? DARK : STONE} on={on} wait={i * 0.22} />
              <Ride from={[x + column / 2, floor]} to={[x + column / 2, floor - tall(v)]} on={on} wait={i * 0.22}><text y="-10" textAnchor="middle" className="story-big">{v}%</text></Ride>
              <text x={x + column / 2} y={floor + (small ? 20 : 26)} textAnchor="middle" className="story-name">{year}</text>
            </g>
          );
        })}
        <line x1={edge} x2={w - edge} y1={floor} y2={floor} className="story-grid" />
      </g>

      {/* Under the map, because the last step scrolls the top of the picture away. */}
      {mine && (
        <g className="story-fade">
          {mine.share !== null && <text x={edge} y={h - (low ? 22 : small ? 42 : 62)} className="story-big">{pct(mine.share)}</text>}
          <text x={edge} y={h - (low ? 4 : small ? 22 : 38)} className="story-name">{mine.name}</text>
          {!low && <text x={edge} y={h - (small ? 5 : 18)} className="story-note">{mine.share === null ? 'Too few houses to say' : `The city: ${pct(CITY_SHARE)}`}</text>}
        </g>
      )}
    </Frame>
  );
}

/** For the words beside it: how many addresses there are, and how many have only one house. */
export const ADDRESSES = { all: SIZES.length, one: JUST_ONE, large: FIFTY_OR_MORE.addresses };
