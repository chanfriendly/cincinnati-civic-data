/**
 * The picture beside the story of who owns the city's houses. Companies'
 * houses are the darkest color wherever they are compared with others.
 *
 * The words say everything the picture does. No address is named: the circles
 * show only how many houses each one has.
 */

import React, { useMemo, useState } from 'react';
import { getNeighborhood } from '../../data/neighborhoods';
import { count, list, pct } from '../../facts/words';
import {
  BANDS, CASES, CITY_SHARE, FIFTY_OR_MORE, JUST_ONE, LARGEST, OF_100, PLACES, PURCHASES, RANKED, SIZES, shareIn, type Who,
} from './companyHouses';
import { Bar, CityShapes, Frame, Key, NO_FIGURE, SHADES, SHAPES, STONE, Tag, WHOLE, fit, useSize, type Point } from './drawing';
import { houses } from './shapes';

export type Scene = 'hundred' | 'value' | 'map' | 'owners' | 'cases' | 'market' | 'check' | 'yours';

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
  map: `A map of Cincinnati’s neighborhoods, darker where companies own more of the houses. The darkest, at 28% or more, are ${list(RANKED.filter((k) => shareIn(k)! >= 28).map((k) => PLACES[k].name))}.`,
  owners: `${count(SIZES.length)} circles, one for each address, larger where it has more houses. One large circle of ${LARGEST} is in the middle, the other ${count(SIZES.filter((n) => n >= 10).length - 1)} with 10 houses or more are around it, and thousands with one house fill the rest.`,
  cases: `Bars for the share of houses with a City case in three years. Trash or tall grass: ${said('litter')}. Building code: ${said('building')}.`,
  market: `Three bars for the share of house purchases made by investors: ${PURCHASES.map((p) => `${p.share}% in ${p.year}`).join(', ')}.`,
  check: `The same bars without Corryville and CUF. The share still falls from ${pct(BANDS[0].away)} to ${pct(BANDS[BANDS.length - 1].away)}.`,
  yours: 'The map of houses that belong to companies, with the neighborhood you chose outlined.',
};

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
  const money = (v: number) => (small ? `$${v / 1000}k` : `$${v.toLocaleString('en-US')}`);
  const bandName = ({ from, to }: { from: number; to: number | null }) =>
    (to === null ? `${money(from)} or more` : from === 0 ? `Under ${money(to)}` : `${money(from)} to ${money(to)}`);

  // A circle for each address.
  const drawn = scene === 'map' || scene === 'owners' || scene === 'cases';
  const circles = useMemo(() => {
    const { all, reach } = seeds(), k = (Math.min(w, h) / 2 - 4) / reach;
    const path = (keep: (n: number) => boolean) => all.filter((c) => keep(c.n)).map(({ r, x, y }) => {
      const size = (r * k * 0.94).toFixed(2), across = (r * k * 1.88).toFixed(2);
      return `M${(x * k - r * k * 0.94).toFixed(1)},${(y * k).toFixed(1)}a${size},${size} 0 1 0 ${across},0a${size},${size} 0 1 0 -${across},0`;
    }).join('');
    return w > 0 ? { k, paths: [path((n) => n === 1), path((n) => n > 1 && n < 10), path((n) => n >= 10)] } : null;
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
          const from = OWNERS.slice(0, i).reduce((n, o) => n + OF_100[o.who], 0), y = labelsTop + i * apart;
          return (
            <g key={who}>
              <path d={houses(from, from + OF_100[who], pitch)} transform={`translate(${edge}, ${gridTop})`} fill={color} />
              <path d={houses(0, 1, close ? 24 : 32)} transform={`translate(${beside}, ${y + (close ? 3 : 1)})`} fill={color} />
              <text x={beside + (close ? 24 : 32)} y={y + (close ? 21 : 26)} className="story-big">{OF_100[who]}</text>
              {inLine
                ? <text x={beside + 72} y={y + 19} className="story-name">{lines.join(' ')}</text>
                : lines.map((line, l) => <text key={line} x={beside} y={y + (low ? 35 : small ? 40 : 50) + l * (low ? 13 : small ? 15 : 19)} className={small ? 'story-note' : 'story-name'}>{line}</text>)}
            </g>
          );
        })}
      </g>

      <g className="story-fade" style={shown('value', 'check')}>
        {scene !== 'check' && (
          <>
            <line x1={edge + names + wide(CITY_SHARE)} x2={edge + names + wide(CITY_SHARE)} y1={top - 6} y2={top + row * BANDS.length - (row - thick) + 5} className="story-cityline" />
            <text x={edge + names + wide(CITY_SHARE)} y={top - 11} textAnchor="middle" className="story-tick">All houses, {pct(CITY_SHARE)}</text>
          </>
        )}
        {BANDS.map((b, i) => {
          const y = top + i * row, v = scene === 'check' ? b.away : b.share;
          return (
            <g key={b.from}>
              <text x={edge} y={y + thick / 2 + 5} className="story-tick">{bandName(b)}</text>
              {scene === 'check' && <Bar x={edge + names} y={y} length={wide(b.share)} thick={thick} fill={LIGHT} />}
              <Bar x={edge + names} y={y} length={wide(v)} thick={thick} fill={DARK} />
              <text x={edge + names + wide(b.share) + 8} y={y + thick / 2 + 5} className="story-name" style={{ strokeWidth: 12 }}>{pct(v)}</text>
            </g>
          );
        })}
      </g>

      <g style={shown('map')} className="story-fade">
        <Tag on from={mid('corryville')} at={small ? at(474, 74) : at(716, 72)} end={small ? 'end' : 'start'} name="Corryville" value={pct(shareIn('corryville')!)} />
        <Tag on from={mid('eastpricehill')} at={small ? at(504, 404) : at(452, 396)} end="end" name="East Price Hill" value={pct(shareIn('eastpricehill')!)} />
        <Tag on={w > 330} from={mid('mtwashington')} at={small ? at(690, 432) : at(704, 420)} end="end" name="Mt. Washington" value={pct(shareIn('mtwashington')!)} />
      </g>

      {drawn && circles && (
        <g className="story-fade" style={shown('owners')}>
          <g transform={`translate(${w / 2}, ${h / 2})`}>
            {circles.paths.map((d, i) => <path key={i} d={d} fill={SEED_SHADES[i]} />)}
            <text y={close ? 5 : 2} textAnchor="middle" className="story-name" style={{ fill: '#fff', stroke: 'none', fontSize: low ? 12 : small ? 15 : 26 }}>{LARGEST}</text>
            {!close && <text y="20" textAnchor="middle" className="story-note" style={{ fill: '#fff', stroke: 'none' }}>houses</text>}
          </g>
        </g>
      )}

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
                    <Bar x={bars0} y={barTop} length={share(all[who]) - bars0} thick={caseBar} fill={color} />
                    <line x1={share(alike[who])} x2={share(alike[who])} y1={barTop - 3} y2={barTop + caseBar + 3} className="story-lead" style={{ strokeWidth: 2.5 }} />
                  </g>
                );
              })}
            </g>
          );
        })}
      </g>

      <g className="story-fade" style={shown('market')}>
        {PURCHASES.map(({ year, share: v }, i) => {
          const x = (w * (2 * i + 1)) / 6 - column / 2;
          return (
            <g key={year}>
              <rect x={x} y={floor - tall(v)} width={column} height={tall(v)} rx="4" fill={i === PURCHASES.length - 1 ? DARK : STONE} />
              <rect x={x} y={floor - 5} width={column} height="5" fill={i === PURCHASES.length - 1 ? DARK : STONE} />
              <text x={x + column / 2} y={floor - tall(v) - 10} textAnchor="middle" className="story-big">{v}%</text>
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
