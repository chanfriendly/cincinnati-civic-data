/**
 * What kind of force, and where, from the City's downloadable file (CPD Use of
 * Force Incidents, Cincinnati Open Data 7mnm-yh6m).
 *
 * On 8 December 2026 the City cut the file to 7 records, none with a date. It
 * still answers normally, so every dated query comes back empty, and an earlier
 * version of this page said "0 incidents". With too few dated records to be the
 * real file, this section says so instead. The rest returns on its own if the
 * City restores the records.
 *
 * Counting: incidents are distinct report numbers, as the City's notes direct.
 * The public table had one row for each incident, with the most severe force
 * used, and nothing about the people involved. A few records carry impossible
 * future dates; every query stops at today.
 */

import { Suspense, lazy, useState } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import { Out } from '../../components/v2/Evidence';
import RankBars from '../../components/v2/RankBars';
import TallyBars from '../../components/v2/TallyBars';
import { FORCE_DASHBOARD_COPIED, FORCE_DASHBOARD_URL } from '../../data/forceDashboard';
import { getNeighborhood } from '../../data/neighborhoods';
import { count, pct } from '../../facts/words';
import { fetchSODA } from '../../utils/api';
import { fmtDay, num } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import { CURRENT_YEAR, Gap, YearPicker, share, throughToday, useLast, yearWhere, yearWords, yearsSince } from './shared';

const ForceMap = lazy(() => import('./ForceMap'));

const UID = '7mnm-yh6m';
const FIRST_YEAR = 2020;
const OUTSIDE = 'Unknown or Outside of City Limits';
/** Fewer dated incidents than this since FIRST_YEAR means the file is broken, not that force is rare. */
const MIN_DATED = 100;
/** Older than this, the file has stopped updating. The City says it updates daily. */
const STALE_DAYS = 45;

/** The City's kinds of force, in plain words. */
const MORE: Record<string, string> = {
  'Taser': 'An electric stun weapon',
  'Hard hands': 'Physical control without strikes',
  'Chemical irritant': 'Such as pepper spray',
  'Physical strikes': 'Such as punches or kicks',
  'Other projectile weapon': 'Such as beanbag or foam rounds',
  'Impact weapon': 'Such as a baton',
};

interface File { incidents: number; latest: string | null; records: number; dated: number }

async function loadFile(): Promise<File> {
  const [since, size] = await Promise.all([
    fetchSODA<{ n?: string; last?: string }>(UID, {
      $select: 'count(distinct reportnumber) as n, max(eventdate) as last', $where: throughToday('eventdate', `${FIRST_YEAR}-01-01`),
    }),
    fetchSODA<{ n?: string; dated?: string }>(UID, { $select: 'count(*) as n, count(eventdate) as dated' }),
  ]);
  return {
    incidents: num(since.data[0]?.n), latest: since.data[0]?.last?.slice(0, 10) ?? null,
    records: num(size.data[0]?.n), dated: num(size.data[0]?.dated),
  };
}

interface Row { t?: string; n?: string }
export interface Spot { lat: number; lng: number }
interface Year { year: number; kinds: Array<{ label: string; value: number }>; places: Array<{ name: string; value: number }>; spots: Spot[] }

async function loadYear(year: number): Promise<Year> {
  const where = yearWhere('eventdate', year);
  const by = (field: string) => fetchSODA<Row>(UID, { $select: `${field} as t, count(distinct reportnumber) as n`, $where: where, $group: 't', $order: 'n DESC', $limit: 100 });
  const [kinds, places, spots] = await Promise.all([
    by('highestseverityforcetypeused'), by('snaneighborhood'),
    fetchSODA<{ lat_x?: string; lon_x?: string }>(UID, { $select: 'lat_x, lon_x', $where: `${where} AND lat_x IS NOT NULL AND lon_x IS NOT NULL`, $limit: 5000 }),
  ]);
  return {
    year,
    // "Hard Hands" in the file, "Hard hands" here.
    kinds: kinds.data.map((r) => ({ label: r.t ? r.t.charAt(0) + r.t.slice(1).toLowerCase() : 'Not recorded', value: num(r.n) })),
    places: places.data.map((r) => ({ name: r.t || OUTSIDE, value: num(r.n) })),
    spots: spots.data.map((r) => ({ lat: num(r.lat_x), lng: num(r.lon_x) })).filter((s) => s.lat !== 0 && s.lng !== 0),
  };
}

function Detail({ file }: { file: File }) {
  const [year, setYear] = useState(CURRENT_YEAR - 1);
  const { data, error, retry } = useLoad(`force-${year}`, () => loadYear(year));
  const shown = useLast(data);
  const total = shown?.kinds.reduce((s, k) => s + k.value, 0) ?? 0;
  const [most] = shown?.kinds ?? [];
  const guns = shown?.kinds.find((k) => k.label === 'Firearm')?.value ?? 0;
  const places = shown?.places.flatMap((p) => {
    const n = p.name === OUTSIDE ? undefined : getNeighborhood(p.name);
    return n ? [{ key: n.key, name: n.name, value: p.value, display: count(p.value) }] : [];
  }) ?? [];
  const unplaced = total - places.reduce((s, p) => s + p.value, 0);
  const late = file.latest ? Math.floor((Date.now() - Date.parse(file.latest)) / 86_400_000) : 0;
  const when = yearWords(shown?.year ?? year, file.latest);

  return (
    <>
      <YearPicker id="force-detail-year" label="Show incidents in" years={yearsSince(FIRST_YEAR)} value={year} onChange={setYear} />
      {error ? <ErrorState message={error} onRetry={retry} />
        : !shown ? <p className="fact-asking topic-wait">Counting the incidents in the City’s file…</p>
        : total === 0 ? (
          <Gap title={`The City’s file has no records for ${shown.year}`}>
            <p>That’s a gap in the file. It doesn’t mean police used no force that year.</p>
          </Gap>
        ) : (
          <div aria-busy={shown.year !== year}>
            <div className="topic-split">
              <div className="topic-words">
                <p>
                  In {pct(share(most.value, total))} of incidents in {when}, the most severe force used was “{most.label.toLowerCase()}”.
                  {guns > 0 && ` In ${count(guns)} it was a firearm.`}
                </p>
                <p className="fine">
                  When officers use more than one kind of force, the City records the most severe one. Force used on several people in one
                  incident counts once.
                  {late > STALE_DAYS && file.latest && ` The City says this file updates daily, but its latest record is from ${fmtDay(file.latest)}, so recent months may be missing.`}
                </p>
              </div>
              <TallyBars titled caption={`Most severe force used in each incident, ${when}`} rows={shown.kinds.map((k) => ({ ...k, more: MORE[k.label] }))} />
            </div>
            <div className="topic-split" style={{ marginTop: 40 }}>
              <div className="topic-words">
                <p>
                  {places.length > 0 && `Police recorded the most in ${places[0].name}, with ${count(places[0].value)}. `}These are
                  counts. Officers use force where they work, including downtown and nightlife areas that draw people from across the region,
                  so a high count says little about the people who live there.
                </p>
                <RankBars title={`Neighborhoods with the most incidents, ${when}`} rows={places.slice(0, 10)} max={places[0]?.value ?? 1} />
              </div>
              <div>
                <Suspense fallback={<div className="street-map" />}><ForceMap spots={shown.spots} year={shown.year} /></Suspense>
                <p className="fine" style={{ marginTop: 8 }}>
                  Each dot is one incident at an approximate place. The City moves them to protect privacy.
                  {unplaced > 0 && ` ${count(unplaced)} incidents have no neighborhood, or were outside the city.`}
                </p>
              </div>
            </div>
          </div>
        )}
    </>
  );
}

export default function ForceDetail() {
  const { data: file, error, retry } = useLoad('force-file', loadFile);
  return (
    <section className="topic-part">
      <h2 className="heading">What kind of force, and where?</h2>
      {error ? <div style={{ marginTop: 18 }}><ErrorState message={error} onRetry={retry} /></div>
        : !file ? <p className="fact-asking topic-wait">Checking the City’s file…</p>
        : file.incidents >= MIN_DATED ? <Detail file={file} />
        : (
          <Gap title="We can’t show this right now">
            <p>
              The City’s public file lost almost all its records in December 2026. It now has {count(file.records)}{' '}
              {file.records === 1 ? 'record' : 'records'}, {file.dated === 0 ? 'none' : `only ${count(file.dated)}`} with a date. This part
              comes back if the City restores them.
            </p>
            <p>
              Until then, <Out href={FORCE_DASHBOARD_URL}>the City’s dashboard</Out> has its own map. On {fmtDay(FORCE_DASHBOARD_COPIED)} it
              still had every year.
            </p>
          </Gap>
        )}
      <p className="fine" style={{ marginTop: 16, maxWidth: '46rem' }}>
        We can’t count every police shooting. The City no longer publishes that file, and its list of reported shootings doesn’t say whether
        an officer fired. The Citizen Complaint Authority investigates them, and <a className="link" href="#police/complaints">its closed
        cases</a> are public. <a className="link" href="#story/police-reform">The story of the police reform</a> counts the people police
        have killed since 1995.
      </p>
    </section>
  );
}
