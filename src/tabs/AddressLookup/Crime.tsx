/**
 * Offenses in police reports filed in the past 12 months within a quarter mile.
 *
 * Source: Cincinnati Police "Reported Crime" (t9kw-3jfx), updated weekly. One
 * row is one kind of offense in one report, so a report can appear more than
 * once. The City hides the end of every address and moves the point nearby.
 *
 * What this deliberately does and doesn't do:
 *   - Counts by kind, never a score or a red-to-green rating. A count near one
 *     address mostly reflects how many people pass through, not the risk to
 *     the people who live there. Rates per resident are on the neighborhood page.
 *   - Rape and strangulation are counted but never mapped or listed. They often
 *     happen in homes, and a dot with a date could identify a survivor.
 *   - "Part 2" offenses are kept apart: many are recorded when police stop
 *     someone, so the count follows where police patrol.
 */

import { useMemo } from 'react';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import TallyBars from '../../components/v2/TallyBars';
import type { Neighborhood } from '../../data/neighborhoods';
import { count } from '../../facts/words';
import { escapeHtml, maskedAddress, soqlBox } from '../../utils/address';
import { distanceMiles, fetchSODA } from '../../utils/api';
import { fmtDay, localDay, soqlDateRange } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import type { Place } from './geocode';
import Question from './Question';
import StreetMap, { type Dot } from './StreetMap';

const UID = 't9kw-3jfx';
const RADIUS_MILES = 0.25;
const RADIUS_M = RADIUS_MILES * 1609.344;

/** Counted, but never placed on the map or listed with a date and a block. */
const NOT_PLACED = new Set(['Rape', 'Strangulation']);

const KIND: Record<string, string> = {
  'Personal/Other Theft': 'Theft, not from a vehicle',
  'Theft from Auto': 'Theft from a vehicle',
  'Auto Theft': 'Stolen vehicle',
  'Burglary/BE': 'Burglary or break-in',
  'Aggravated Assault': 'Aggravated assault',
  'Part 2': 'Less serious offense (Part 2)',
};
const kindOf = (c: string | undefined) => (c ? KIND[c] ?? c : 'Not stated');

interface Row { reportnumber?: string; reportdate?: string; starscategory?: string; starscategorytype?: string; lat_x?: string; lon_x?: string; addressx?: string }
interface Offense { report: string | null; day: string | null; category: string; type: string; where: string | null; lat: number; lng: number }

interface Crime {
  /** Newest first. */
  offenses: Offense[];
  reports: number;
  violent: number;
  property: number;
  lesser: number;
  start: string;
  end: string;
  /** The newest report anywhere in the City's file. */
  latest: string;
}

async function loadCrime({ lat, lng }: Place): Promise<Crime> {
  const today = new Date();
  const from = new Date(today);
  from.setFullYear(today.getFullYear() - 1);
  from.setDate(from.getDate() + 1);
  const start = localDay(from);
  const end = localDay(today);

  const [rows, newest] = await Promise.all([
    fetchSODA<Row>(UID, {
      $select: 'reportnumber, reportdate, starscategory, starscategorytype, lat_x, lon_x, addressx',
      // A box a little larger than the circle; the circle itself is applied below.
      $where: `${soqlBox('lat_x', 'lon_x', lat, lng, RADIUS_M + 20)} AND ${soqlDateRange('reportdate', start, end)}`,
      $order: 'reportdate DESC, reportnumber',
      $limit: 5000,
    }),
    fetchSODA<{ mx?: string }>(UID, { $select: 'max(reportdate) as mx' }),
  ]);
  // "No crime was reported" is only true if the City's file covers the period.
  const latest = newest.data[0]?.mx?.slice(0, 10);
  if (!latest || latest < start) throw new Error('The City’s file has nothing from the past 12 months');

  const offenses = rows.data
    .map((r): Offense => ({
      report: r.reportnumber ?? null, day: r.reportdate?.slice(0, 10) ?? null, category: r.starscategory ?? '',
      type: r.starscategorytype ?? 'Part 2', where: maskedAddress(r.addressx), lat: Number(r.lat_x), lng: Number(r.lon_x),
    }))
    .filter((o) => Number.isFinite(o.lat) && Number.isFinite(o.lng) && distanceMiles(lat, lng, o.lat, o.lng) <= RADIUS_MILES);
  const ofType = (t: string) => offenses.filter((o) => o.type === t).length;
  const violent = ofType('Violent Crime');
  const property = ofType('Property Crime');
  return {
    offenses, violent, property, lesser: offenses.length - violent - property,
    reports: new Set(offenses.map((o) => o.report).filter(Boolean)).size, start, end, latest,
  };
}

function answer({ offenses, reports, violent, property, lesser }: Crime): string {
  const n = offenses.length;
  if (!n) return 'None in the past 12 months, within a quarter mile, that someone reported to police.';
  return `${count(n)} ${n === 1 ? 'offense' : 'offenses'} within a quarter mile in the past 12 months, from ${count(reports)} police ${reports === 1 ? 'report' : 'reports'}: `
    + `${count(violent)} violent, ${count(property)} property and ${count(lesser)} less serious. Busy streets have more because more people pass through them.`;
}

function Details({ crime, place, nb }: { crime: Crime; place: Place; nb: Neighborhood | null }) {
  const { offenses, start, end, latest } = crime;
  const { dots, kinds, recent } = useMemo(() => {
    const placed = offenses.filter((o) => !NOT_PLACED.has(o.category));
    const tally = new Map<string, number>();
    for (const o of offenses) if (o.type !== 'Part 2') tally.set(o.category, (tally.get(o.category) ?? 0) + 1);
    return {
      dots: placed.map((o): Dot => ({
        lat: o.lat, lng: o.lng,
        html: [`<strong>${escapeHtml(kindOf(o.category))}</strong>`, o.day && escapeHtml(fmtDay(o.day)), o.where && escapeHtml(o.where)].filter(Boolean).join('<br>'),
      })),
      kinds: [...tally].sort((a, b) => b[1] - a[1]).map(([c, value]) => ({ label: kindOf(c), value })),
      recent: placed.slice(0, 6),
    };
  }, [offenses]);

  return (
    <>
      <div className="topic-split">
        <div>
          <StreetMap at={place} radius={RADIUS_M} dots={dots} label="Map of offenses reported within a quarter mile" />
          <p className="fine" style={{ marginTop: 8 }}>
            Each dot is an offense, placed near where it happened, not at the exact address. The dashed circle is a
            quarter mile out. Reports of rape and strangulation are counted but not mapped.
          </p>
        </div>
        <div>
          <h4 className="topic-sub">Violent and property offenses, by kind</h4>
          {kinds.length > 0
            ? <TallyBars rows={kinds} caption="Violent and property offenses reported within a quarter mile, by kind" />
            : <p className="fine">None in the past 12 months.</p>}
          <p className="fine" style={{ marginTop: 10 }}>{fmtDay(start)} to {fmtDay(end)}. One report can list more than one offense.</p>
        </div>
      </div>
      <div className="addr-part">
        <Point title="A count near one address isn’t a measure of risk">
          <p>
            Shops, bars and busy roads draw more reports because more people are there, so this says little about the risk to
            the people who live here. Many crimes are never reported, and those aren’t counted.{' '}
            {nb && <>For rates next to the city’s, see <a className="link" href={`#neighborhoods/${nb.key}/calls`}>what people in {nb.name} call the City about</a>.</>}
          </p>
        </Point>
        <Point title="What “less serious” covers">
          <p>
            The police call these Part 2 offenses: simple assault, vandalism, fraud, drug and weapons violations, disorderly
            conduct and others. Many are recorded when police stop someone, so the count also follows where police patrol.
          </p>
        </Point>
        {recent.length > 0 && (
          <Point title="The most recent reports">
            <ul>
              {recent.map((o, i) => (
                <li key={`${o.report}${i}`}>{kindOf(o.category)}, {o.day ? fmtDay(o.day) : 'no date'}{o.where && `, ${o.where}`}</li>
              ))}
            </ul>
          </Point>
        )}
        <Point title="Where and when the City’s file can be off">
          <p>
            To protect people’s privacy, the City hides the end of each address and moves the point. It adds new reports weekly, and may reclassify or
            remove one as an investigation goes on. The newest report in the file is from {fmtDay(latest)}. We leave rape and
            strangulation off the map and the list because they often happen in homes, and a dot could identify a survivor.
          </p>
        </Point>
      </div>
      <p className="source-line">
        Source: <Out href={`https://data.cincinnati-oh.gov/d/${UID}`}>Cincinnati Police, reported crime</Out>, from the City’s open data.
      </p>
    </>
  );
}

export default function CrimeQuestion({ place, nb }: { place: Place; nb: Neighborhood | null }) {
  const from = useLoad(`crime:${place.lat},${place.lng}`, () => loadCrime(place));
  return (
    <Question
      text="What crime gets reported nearby?" from={from} asking="Asking the City for its crime reports…" missing="Crime reports"
      answer={(d) => <p>{answer(d)}</p>} more={() => 'See the map'}
    >
      {(d) => <Details crime={d} place={place} nb={nb} />}
    </Question>
  );
}
