/**
 * The picture beside the story of Cincinnati's police reform. Each scene should
 * say its piece with the words covered up.
 *
 * It opens on three crowds, a dot for each time police used force, dark for the
 * share that was on Black people: a big one, a small one, and one that has grown
 * back. The same crowds later stand for arrests, with force as the few dark dots
 * among them. In between, a column for each year stretches to show who force was
 * used on, and the newest six move over to stand beside stops. The people police
 * killed are figures. The first 15 line up by year, take their places on the
 * timeline, and the rest join them near the end.
 *
 * The figures never turn into anything else. A death is not a unit of anything
 * else here.
 */

import React, { useState } from 'react';
import { FORCE_DASHBOARD_COPIED } from '../../data/forceDashboard';
import { count, exactRate, pct, whole } from '../../facts/words';
import { RESIDENTS, share } from '../../tabs/PoliceAccountability/shared';
import { dayOf } from '../../utils/soql';
import { Frame, SHADES, STONE, moved, useSize } from './drawing';
import {
  ARRESTS, BEFORE, FIRST, FORCE, KILLED, NOW, SO_FAR, STOPS, STOPS_THROUGH, STRETCHES, timesIn, type ForceInYear,
} from './policeReform';
import { CROWDS } from './crowds';
import { crowd, person } from './shapes';

export type Scene = 'all' | 'before' | 'deal' | 'fell' | 'why' | 'share' | 'kept' | 'rise' | 'killed' | 'check' | 'yours';
/** Stops where the reader lives, or in the whole city until they choose. */
export interface Stopped { name: string; years: Array<{ year: number; stops: number }>; through: string }

const [PALE, LIGHT, MIDDLE, DARK] = SHADES;
const RESIDENT_SHARE = share(RESIDENTS.black, RESIDENTS.total);
const PEOPLE = KILLED.flatMap(({ year, black, others }) => [...Array(black + others)].map((_, nth) => ({ year, nth, black: nth < black })));
/** Each person's stretch of years, and their place in it with the Black people first. */
const PLACES = PEOPLE.map((p, i) => {
  const at = STRETCHES.findIndex((s) => p.year >= s.from && p.year <= s.to), { from, to, black } = STRETCHES[at];
  return { at, nth: PEOPLE.slice(0, i).filter((o) => o.year >= from && o.year <= to && o.black === p.black).length + (p.black ? 0 : black) };
});
const MOST = Math.max(...STRETCHES.map((s) => s.people));
const SHARED = FORCE.filter((y) => y.share !== null);
const RECENT = STOPS.map((y) => y.year);
const BLANK = FORCE.filter((y) => y.times === null).map((y) => y.year);
/** The court's oversight, from April 2002 to August 2008, in years and parts of years. */
const COURT = [2002 + 3 / 12, 2008 + 8 / 12];
const RULES = 2002 + 8 / 12;
/** Arrests, a dot for every 50, with a dark one for every 50 times police used force. */
const PER = 50;
const ARRESTED = ARRESTS.map((a) => ({ ...a, ...crowd(Math.round(a.people / PER), Math.round(timesIn(a.year) / PER)) }));

/** Years whose number is written on the column, and years named under the floor. */
const LIT: Partial<Record<Scene, number[]>> = { fell: [2000, 2008, 2021], check: [2000, NOW] };
const NAMED: Partial<Record<Scene, number[]>> = { fell: [2000, 2008, 2021], kept: [2000, 2008, 2015, 2018, NOW], check: [2000, ...BLANK, NOW], rise: RECENT };

const LABELS: Record<Scene, string> = {
  all: `Three crowds of dots, one dot for each time police used force: ${CROWDS.map((c) => `${count(c.times)} in ${c.year}`).join(', ')}. In all three, most of the dots are dark, for force on Black people.`,
  before: `${BEFORE} figures in rows by year, from 1995 to 2001, for the Black men and boys who died in arrests by Cincinnati police. The last is Timothy Thomas, 19.`,
  deal: 'A timeline. Timothy Thomas is killed in April 2001. The agreement is signed in April 2002, and a court oversees it until August 2008.',
  fell: `Columns falling from ${count(timesIn(2000))} times in 2000 to ${timesIn(2008)} in 2008, when the court’s oversight ended, and ${timesIn(2021)} in 2021.`,
  why: `Three crowds of dots for arrests, a few of them dark for force. ${ARRESTS.map((a) => `In ${a.year}, ${count(a.people)} arrests, and force ${whole(a.rate)} times for every 1,000`).join('. ')}.`,
  share: `Columns for the share of force that was on Black people: ${SHARED.map((y) => `${pct(y.share!)} in ${y.year}`).join(', ')}. A line marks their share of residents, ${pct(RESIDENT_SHARE)}.`,
  kept: `The yearly columns with four dates: court oversight ends in 2008, the agreement is called a national model in 2015, a review finds it abandoned in 2018, and the City recommits in 2026.`,
  rise: `Two sets of columns from 2021 to ${NOW}. Force: ${RECENT.map((y) => timesIn(y)).join(', ')}. Stops: ${STOPS.map((y) => count(y.stops)).join(', ')}.`,
  killed: `A figure for each person Cincinnati police killed, by year: ${STRETCHES.map((s) => `${s.people} from ${s.from} to ${s.to}`).join(', ')}.`,
  check: `The yearly columns, with nothing for ${BLANK.join(', ')} and a line at September 2002, when the rules changed.`,
  yours: `Columns for police stops each year from 2021 to ${NOW}.`,
};

export default function PolicePicture({ scene, stopped }: { scene: Scene; stopped: Stopped }) {
  const [ref, { w, h }] = useSize();
  const [near, setNear] = useState<number | null>(null);
  const small = w < 520;
  const is = (...scenes: Scene[]) => scenes.includes(scene);
  const shown = (...scenes: Scene[]) => ({ opacity: is(...scenes) ? 1 : 0 });
  const edge = small ? 2 : 8, floor = h - (small ? 26 : 44), roof = small ? 52 : 78;

  // ── A column for each year ──
  const slot = (w - 2 * edge) / FORCE.length, wide = slot * (small ? 0.72 : 0.68);
  const atYear = (year: number) => edge + (year - FIRST) * slot;
  const tall = (times: number) => (times / timesIn(FIRST)) * (floor - roof);
  /** Force with the years that have a share, 2000 set apart from the rest. */
  const shareSlot = (w - 2 * edge) / (SHARED.length + 0.8), shareAt = (i: number) => edge + (i + (i > 0 ? 0.8 : 0)) * shareSlot;
  const full = floor - (small ? 24 : 40);
  /** Force and stops side by side, each as tall in 2021 as the other. */
  const between = small ? 20 : 56, half = (w - 2 * edge - between) / 2, halfSlot = half / RECENT.length;
  const most = Math.max(...STOPS.map((y) => y.stops / STOPS[0].stops), ...RECENT.map((y) => timesIn(y) / timesIn(RECENT[0])));
  const against = (v: number, first: number) => (v / first / most) * (floor - roof - (small ? 14 : 22));
  /** Crowds side by side, each as wide as its dots need, on a line through the middle. */
  const spread = (list: Array<{ r: number }>, gap: number) => {
    const dot = Math.min((w - 2 * edge - gap * (list.length - 1)) / (2 * list.reduce((n, c) => n + c.r, 0)), (h - (small ? 78 : 130)) / (2 * list[0].r));
    const all = 2 * dot * list.reduce((n, c) => n + c.r, 0) + gap * (list.length - 1);
    return list.map((c, i) => ({ dot, r: c.r * dot, x: (w - all) / 2 + i * gap + dot * (2 * list.slice(0, i).reduce((n, b) => n + b.r, 0) + c.r) }));
  };
  const middle = h / 2 + (small ? 2 : 6);

  /** Where a year's column is now. One with nothing to show in this scene waits on the floor. */
  const columnOf = ({ year, times, share: part }: ForceInYear) => {
    const home = { x: atYear(year) + (slot - wide) / 2, wide, tall: 0 };
    const nth = SHARED.findIndex((y) => y.year === year), recent = RECENT.indexOf(year);
    if (is('share')) return part !== null ? { x: shareAt(nth) + shareSlot * 0.12, wide: shareSlot * 0.76, tall: full } : home;
    if (is('rise')) return recent >= 0 ? { x: edge + (recent + 0.13) * halfSlot, wide: halfSlot * 0.74, tall: against(times!, timesIn(RECENT[0])) } : home;
    if (times === null || !is('fell', 'kept', 'check') || (is('fell') && year > 2021)) return home;
    return { ...home, tall: tall(times) };
  };
  /** On their own the columns rise one after another, and their numbers with them. */
  const waitFor = (year: number) => (is('fell', 'check') ? (year - FIRST) * 0.012 : 0);
  const colorOf = (year: number) => {
    if (is('share')) return LIGHT;
    if (is('rise')) return DARK;
    if (is('kept')) return LIGHT;
    return LIT[scene]?.includes(year) || near === year ? DARK : MIDDLE;
  };

  // ── Stops: beside force first, then on their own ──
  const top = Math.max(1, ...stopped.years.map((y) => y.stops)), own = (w - 2 * edge) / RECENT.length;
  const stopsOf = (i: number) => {
    if (is('yours')) return { x: edge + (i + 0.14) * own, wide: own * 0.72, tall: ((stopped.years[i]?.stops ?? 0) / top) * (floor - roof - (small ? 8 : 20)) };
    const x = edge + half + between + (i + 0.13) * halfSlot;
    return { x, wide: halfSlot * 0.74, tall: is('rise') ? against(STOPS[i].stops, STOPS[0].stops) : 0 };
  };

  // ── People: in rows by year, then on a timeline, then in a stack for each stretch of years ──
  const line = Math.min((floor + 6) / 7, 84), figure = Math.min(line * 0.78, 60);
  const step = (w - 2 * edge) / 15, atTime = (year: number) => edge + (year - 1995) * step, tiny = Math.min(step * 0.86, 34);
  const between4 = small ? 12 : 34, group = (w - 2 * edge - 3 * between4) / 4, rows = Math.ceil(MOST / 3);
  const over = small ? 52 : 78, under = small ? 34 : 48, each = Math.min(group / 3, (h - over - under) / rows / 1.12), body = each * 0.86;
  const ground = (h + over + rows * each * 1.12 - under) / 2; // in the middle, when there's height to spare
  const stackAt = (i: number) => edge + i * (group + between4);
  /** The first 15 wait where they were last seen, so they fade in place and set out from there when the others come. */
  const personAt = ({ year, nth }: { year: number; nth: number }, i: number) => {
    if (i < BEFORE && is('all', 'before')) return { x: edge + (small ? 48 : 66) + nth * figure * 1.24, y: (year - 1995) * line + (line - figure) / 2, s: figure, on: is('before') };
    if (i < BEFORE && !is('killed', 'check', 'yours')) return { x: atTime(year) + (step - tiny) / 2, y: floor - (nth + 1) * tiny * 1.16, s: tiny, on: is('deal') };
    const place = PLACES[i];
    return { x: stackAt(place.at) + (place.nth % 3) * each, y: ground - (Math.floor(place.nth / 3) + 1) * each * 1.12, s: body, on: is('killed') };
  };
  const last = PEOPLE[BEFORE - 1];

  // ── The court's years, which slide from the long timeline to the columns ──
  const court = COURT.map(is('all', 'before', 'deal') ? atTime : atYear);
  /** Each starts lower than the one to its left, so no line runs through another's words. */
  const flags = [
    { year: 2008, at: COURT[1], y: small ? 13 : 24, says: ['Oversight ends'] },
    { year: 2015, at: 2015.4, y: small ? 32 : 56, says: [small ? 'Called a model' : 'Called a national model'] },
    { year: 2018, at: 2018, y: small ? 51 : 88, says: small ? ['A review:', '“abandoned”'] : ['A review finds', 'it “abandoned”'] },
    { year: NOW, at: NOW + 0.5, y: small ? 88 : 142, says: small ? ['The City', 'recommits'] : ['The City recommits'] },
  ];

  const told = () => {
    const year = FORCE.find((y) => y.year === near);
    if (!year) return null;
    if (is('fell', 'kept', 'check')) return `${year.year}: ${year.times === null ? 'no count made the same way' : `${count(year.times)} times`}`;
    return null;
  };
  const soFar = SO_FAR ? ` ${NOW} runs to ${dayOf(FORCE_DASHBOARD_COPIED)}.` : '';
  const yearly = 'Times police used force each year.', blank = 'A blank year has no count made the same way.';
  const captions: Record<Scene, string> = {
    all: `Each dot is a time police used force. Dark: on a Black person, going by that year’s share.${soFar}`,
    before: 'Each figure is a Black man or boy who died in an arrest by Cincinnati police, from the Associated Press’s list.',
    deal: 'The same 15 people, by year. Shaded: the years a court oversaw the agreement.',
    fell: `${yearly} ${blank}`,
    why: `Each dot is ${PER} arrests. Dark: one for every ${PER} times police used force.`,
    share: 'Dark: Black people. Reports without a race are left out, except in 2000, so that year’s share could be higher.',
    kept: `${yearly}${soFar}`,
    rise: `Both start at the same height.${SO_FAR ? ` In ${NOW}, force runs to ${dayOf(FORCE_DASHBOARD_COPIED)} and stops to ${dayOf(STOPS_THROUGH)}.` : ''}`,
    killed: 'Each figure is a person Cincinnati police killed. Dark: Black. Pale: white, Hispanic, or not reported.',
    check: `${yearly} Dotted years have no count made the same way.`,
    yours: `Times police stopped someone each year, from the City’s contact cards. ${NOW} runs to ${dayOf(stopped.through)}.`,
  };

  const point = (e: React.PointerEvent<SVGRectElement>) => {
    const x = e.clientX - e.currentTarget.ownerSVGElement!.getBoundingClientRect().left;
    setNear(Math.min(NOW, Math.max(FIRST, FIRST + Math.floor((x - edge) / slot))));
  };
  const label = is('yours') ? `Police stops in ${stopped.name}: ${stopped.years.map((y) => `${count(y.stops)} in ${y.year}`).join(', ')}.` : LABELS[scene];

  return (
    <Frame box={ref} w={w} h={h} scene={scene} label={label} caption={told() ?? captions[scene]} onLeave={() => setNear(null)}>
      {/* The years a court oversaw it */}
      <rect width="1" height="1" fill={PALE} className={`story-piece${is('deal', 'fell') ? '' : ' is-gone'}`}
        style={{ ...moved(court[0], small ? 0 : 8, `scale(${court[1] - court[0]}, ${floor - (small ? 0 : 8)})`), '--rest': '-.65s', ...shown('deal', 'fell') } as React.CSSProperties} />
      <g className="story-piece" style={{ ...moved(court[0] + (small ? 5 : 10), small ? 13 : 32), ...shown('deal', 'fell') }}>
        {(small ? ['A court', 'oversees it'] : ['A court oversees it']).map((t, i) => (
          <text key={t} y={i * (small ? 14 : 19)} className={small ? 'story-note' : 'story-name'} style={{ stroke: 'none' }}>{t}</text>
        ))}
      </g>

      {/* Force: a column for each year, and over it the part that was on Black people */}
      {FORCE.map((y) => {
        // The dark part grows where its column will stand, once the column has got there, and fades where it stood.
        const c = columnOf(y), nth = SHARED.indexOf(y), dark = is('share') ? (full * (y.share ?? 0)) / 100 : 0;
        return (
          <g key={y.year}>
            <rect width="1" height="1" fill={colorOf(y.year)} className="story-piece" style={moved(c.x, floor - c.tall, `scale(${c.wide.toFixed(2)}, ${c.tall.toFixed(2)})`, waitFor(y.year))} />
            {nth >= 0 && (
              <rect width="1" height="1" fill={DARK} className="story-piece"
                style={{ ...moved(shareAt(nth) + shareSlot * 0.12, floor - dark, `scale(${(shareSlot * 0.76).toFixed(2)}, ${dark.toFixed(2)})`, is('share') ? 0.6 + nth * 0.03 : 0), ...shown('share') }} />
            )}
          </g>
        );
      })}
      <line x1={edge} x2={w - edge} y1={floor} y2={floor} className="story-grid story-fade" style={{ opacity: is('all', 'before', 'why', 'killed') ? 0 : 1 }} />

      {/* The years under the floor, and the numbers on top */}
      {FORCE.map(({ year, times }) => {
        const c = columnOf({ year, times, share: SHARED.find((y) => y.year === year)?.share ?? null });
        const lit = small && is('check') ? year === NOW : LIT[scene]?.includes(year) || (is('rise') && !small && RECENT.includes(year));
        // On a phone the first and last columns are narrower than their labels, which would run off the edge.
        const side = small && !is('rise') ? (year === FIRST ? 'start' : year === NOW ? 'end' : 'middle') : 'middle';
        const x = side === 'start' ? edge : side === 'end' ? w - edge : c.x + c.wide / 2;
        return (
          <g key={year}>
            <text className="story-piece story-tick" textAnchor={side} style={{ ...moved(x, floor + (small ? 17 : 21)), opacity: NAMED[scene]?.includes(year) && !(small && is('check') && year === FIRST) ? 1 : 0 }}>
              {small && (is('rise') || (is('kept', 'check') && year !== FIRST && year !== NOW)) ? `’${String(year).slice(2)}` : year}
            </text>
            {times !== null && (
              <text className="story-piece story-name" textAnchor={side} style={{ ...moved(x, floor - c.tall - 8, '', waitFor(year)), opacity: lit ? 1 : 0 }}>{count(times)}</text>
            )}
          </g>
        );
      })}

      {/* 15 deaths, by year */}
      <g className="story-fade" style={shown('before')}>
        {[...Array(7)].map((_, i) => <text key={i} x={edge} y={(i + 0.5) * line + 5} className="story-tick">{1995 + i}</text>)}
        <text x={edge + (small ? 48 : 66) + (last.nth + 1) * figure * 1.24 + 4} y={6.5 * line + (small ? 5 : 6)} className={`story-name${is('before') ? ' story-in' : ''}`} style={{ fontSize: small ? 14 : 16 }}>Timothy Thomas, 19</text>
      </g>
      {PEOPLE.map((p, i) => {
        const { x, y, s, on } = personAt(p, i), dark = is('killed') ? p.black : is('deal') || i === BEFORE - 1;
        return (
          <path key={i} d={person(0, 0, 1)} fill={dark ? DARK : MIDDLE} fillOpacity={is('killed') && !p.black ? 0.55 : 1}
            className={`story-piece${on ? '' : ' is-gone'}`}
            style={{ ...moved(x, y, `scale(${s.toFixed(2)})`, is('killed') ? 0.15 + PLACES[i].at * 0.12 + PLACES[i].nth * 0.015 : 0), '--rest': '-.65s', opacity: on ? 1 : 0 } as React.CSSProperties} />
        );
      })}
      <g className="story-fade" style={shown('deal')}>
        {(small ? [1995, 1998, 2001, 2005, 2009] : [1995, 1997, 1999, 2001, 2003, 2005, 2007, 2009]).map((y) => (
          <text key={y} x={small && y === 1995 ? edge : small && y === 2009 ? w - edge : atTime(y) + step / 2} y={floor + (small ? 17 : 21)} textAnchor={small && y === 1995 ? 'start' : small && y === 2009 ? 'end' : 'middle'} className="story-tick">{y}</text>
        ))}
      </g>
      <g className={`story-fade${is('deal') ? ' story-late' : ''}`} style={shown('deal')}>
        {([[2001.5, 'April 2001', 'Timothy Thomas', 'is killed', 'end'], [COURT[0], 'April 2002', 'The agreement', 'is signed', 'start'], [COURT[1], 'August 2008', 'Oversight', 'ends', 'end']] as const).map(([when, date, one, two, side], i) => {
          // The dates sit left, right and left of their lines, so there's room for each.
          const x = atTime(when), y = small ? [0.24, 0.44, 0.24][i] * floor : [0.2, 0.42, 0.2][i] * floor, off = side === 'end' ? -7 : 7;
          const stroke = i > 0 ? 'none' : undefined; // the outline matches the page, not the shading
          return (
            <g key={date}>
              <line x1={x} x2={x} y1={y - 12} y2={i === 0 ? floor - 2 * tiny * 1.16 - 5 : floor} className="story-lead" />
              <text x={x + off} y={y} textAnchor={side} className={small ? 'story-note' : 'story-name'} style={{ stroke }}>{date}</text>
              <text x={x + off} y={y + (small ? 15 : 19)} textAnchor={side} className="story-tick" style={{ fill: 'var(--ink)', stroke }}>{one}</text>
              <text x={x + off} y={y + (small ? 30 : 36)} textAnchor={side} className="story-tick" style={{ fill: 'var(--ink)', stroke }}>{two}</text>
            </g>
          );
        })}
      </g>

      {/* Three crowds of force, and later three of arrests */}
      {([['all', CROWDS, LIGHT, small ? 12 : 30], ['why', ARRESTED, '#c9bfb2', small ? 16 : 44]] as const).map(([when, list, pale, space]) => (
        <g key={when}>
          {spread(list, space).map(({ x, r, dot }, i) => (
            <g key={list[i].year} className="story-piece" style={{ ...moved(x, middle, `scale(${is(when) ? 1 : 0.7})`, is(when) ? i * 0.18 : 0), ...shown(when) }}>
              <g className="story-crowd" transform={`scale(${dot.toFixed(3)})`} strokeWidth={when === 'why' ? 0.66 : 0.74}>
                <path d={list[i].rest} stroke={pale} />
                <path d={list[i].dark} stroke={DARK} />
              </g>
              <text y={-r - (small ? 28 : 42)} textAnchor="middle" className={small ? 'story-note' : 'story-name'}>{list[i].year}</text>
              <text y={-r - (small ? 8 : 13)} textAnchor="middle" className="story-big" style={small ? { fontSize: 22 } : { fontSize: 28 }}>{count(when === 'all' ? timesIn(list[i].year) : ARRESTS[i].people)}</text>
              {when === 'why' && <text y={r + (small ? 18 : 26)} textAnchor="middle" className="story-tick" style={{ fill: 'var(--ink)' }}>{small ? `Force: ${whole(ARRESTS[i].rate)}` : `Force ${whole(ARRESTS[i].rate)} times`}</text>}
              {when === 'why' && <text y={r + (small ? 34 : 45)} textAnchor="middle" className="story-tick" style={{ fill: 'var(--ink)' }}>{small ? 'per 1,000' : 'per 1,000 arrests'}</text>}
            </g>
          ))}
        </g>
      ))}

      {/* Who it was used on */}
      <g className={`story-fade${is('share') ? ' story-late' : ''}`} style={shown('share')}>
        {SHARED.map((y, i) => {
          const x = shareAt(i) + shareSlot / 2, says = !small || [0, 1, SHARED.length - 1, SHARED.length - 2].includes(i);
          return (
            <g key={y.year}>
              <text x={x} y={floor - (full * y.share!) / 100 + (small ? 16 : 20)} textAnchor="middle" className="story-note" style={{ fill: '#fff', stroke: 'none' }}>{Math.round(y.share!)}{!small && '%'}</text>
              {says && <text x={x} y={floor + (small ? 17 : 21)} textAnchor="middle" className="story-tick">{small && i > 0 ? `’${String(y.year).slice(2)}` : y.year}</text>}
            </g>
          );
        })}
        <line x1={edge} x2={w - edge} y1={floor - (full * RESIDENT_SHARE) / 100} y2={floor - (full * RESIDENT_SHARE) / 100} className="story-gap is-solid" style={{ stroke: 'var(--limestone)', strokeWidth: 5 }} />
        <line x1={edge} x2={w - edge} y1={floor - (full * RESIDENT_SHARE) / 100} y2={floor - (full * RESIDENT_SHARE) / 100} className="story-gap is-solid" />
        <text x={edge} y={small ? 14 : 24} className={small ? 'story-note' : 'story-name'}>The line: Black people are {pct(RESIDENT_SHARE)} of residents</text>
      </g>

      {/* What happened along the way */}
      <g className={`story-fade${is('kept') ? ' story-late' : ''}`} style={shown('kept')}>
        {flags.map((f) => {
          const x = atYear(f.at), end = f.year === NOW;
          return (
            <g key={f.year}>
              <line x1={x} x2={x} y1={f.y - (small ? 10 : 13)} y2={floor - tall(FORCE.find((v) => v.year === f.year)?.times ?? 0) - 2} className="story-lead" />
              {f.says.map((t, i) => <text key={t} x={x + (end ? -6 : 6)} y={f.y + 1 + i * (small ? 15 : 19)} textAnchor={end ? 'end' : 'start'} className={small ? 'story-note' : 'story-name'}>{t}</text>)}
            </g>
          );
        })}
      </g>

      {/* Stops */}
      {STOPS.map((y, i) => {
        const c = stopsOf(i);
        return <rect key={y.year} width="1" height="1" fill={STONE} className="story-piece" style={moved(c.x, floor - c.tall, `scale(${c.wide.toFixed(2)}, ${c.tall.toFixed(2)})`)} />;
      })}
      {STOPS.map((y, i) => {
        const c = stopsOf(i), x = c.x + c.wide / 2, ends = i === 0 || i === STOPS.length - 1;
        return (
          <g key={y.year}>
            <text className="story-piece story-name" textAnchor="middle" style={{ ...moved(x, floor - c.tall - 8), opacity: is('yours') || (is('rise') && !small && (ends || halfSlot > 50)) ? 1 : 0 }}>
              {count(is('yours') ? stopped.years[i]?.stops ?? 0 : y.stops)}
            </text>
            <text className="story-piece story-tick" textAnchor="middle" style={{ ...moved(x, floor + (small ? 17 : 21)), opacity: is('rise', 'yours') ? 1 : 0 }}>{is('rise') && small ? `’${String(y.year).slice(2)}` : y.year}</text>
          </g>
        );
      })}
      <g className="story-fade" style={shown('rise')}>
        {([[edge, 'Force', 'Times police used force', RECENT.map(timesIn)], [edge + half + between, 'Stops', 'Times police stopped people', STOPS.map((y) => y.stops)]] as const).map(([x, short, long, v]) => (
          <g key={short}>
            <text x={x} y={small ? 15 : 28} className={small ? 'story-note' : 'story-name'}>{small ? short : long}</text>
            {/* A phone's columns are too narrow for the numbers. */}
            {small && <text x={x} y="31" className="story-tick" style={{ fill: 'var(--ink)' }}>{count(v[0])} to {count(v[v.length - 1])}</text>}
          </g>
        ))}
      </g>
      <g className="story-fade" style={shown('yours')}>
        <text x={edge} y={small ? 15 : 28} className={small ? 'story-note' : 'story-name'}>Police stops in {stopped.name}</text>
      </g>

      {/* Everyone police killed */}
      <g className={`story-fade${is('killed') ? ' story-late' : ''}`} style={shown('killed')}>
        {STRETCHES.map((s, i) => {
          const x = stackAt(i), years = s.to - s.from + 1, top = ground - Math.ceil(s.people / 3) * each * 1.12;
          return (
            <g key={s.from}>
              <text x={x} y={top - (small ? 23 : 32)} className="story-big">{s.people}</text>
              <text x={x} y={top - (small ? 7 : 11)} className={small ? 'story-tick' : 'story-name'} style={{ fill: 'var(--ink)' }}>{exactRate(s.people / years)} a year</text>
              <text x={x} y={ground + (small ? 16 : 22)} className={small ? 'story-note' : 'story-name'}>{small ? `${s.from}–${String(s.to).slice(2)}` : `${s.from} to ${s.to}`}</text>
              <text x={x} y={ground + (small ? 31 : 41)} className="story-tick">{years} years</text>
            </g>
          );
        })}
      </g>

      {/* What the count can't say */}
      <g className={`story-fade${is('check') ? ' story-late' : ''}`} style={shown('check')}>
        {BLANK.map((y) => <line key={y} x1={atYear(y) + slot / 2} x2={atYear(y) + slot / 2} y1={floor - 3} y2={floor - tall(420)} className="story-gap" />)}
        <line x1={atYear(RULES)} x2={atYear(RULES)} y1={small ? 4 : 14} y2={floor} className="story-lead" />
        <text x={atYear(RULES) + 7} y={small ? 14 : 28} className={small ? 'story-note' : 'story-name'}>September 2002</text>
        <text x={atYear(RULES) + 7} y={small ? 30 : 48} className="story-tick" style={{ fill: 'var(--ink)' }}>New rules on reporting force</text>
      </g>

      {is('fell', 'kept', 'check') && <rect x="0" y="0" width={w} height={h} fill="transparent" onPointerMove={point} onPointerDown={point} />}
    </Frame>
  );
}
