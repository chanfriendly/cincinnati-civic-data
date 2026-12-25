/**
 * "How often do police use force?" (#police/force).
 *
 * Yearly totals and race are copied by hand from the City's dashboard
 * (src/data/forceDashboard.ts), because the City's downloadable file never
 * said who was involved and, since 8 December 2026, holds almost nothing. What
 * kind of force and where comes from that file (ForceDetail.tsx), which shows
 * it again on its own if the City restores the records.
 *
 * The records don't say whether force was within policy. The page says so at
 * the top (data/topicNotes.ts); don't remove it there.
 */

import { useState } from 'react';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import TallyBars from '../../components/v2/TallyBars';
import { FORCE_DASHBOARD, FORCE_DASHBOARD_COPIED, FORCE_DASHBOARD_URL } from '../../data/forceDashboard';
import { count, exactRate, pct } from '../../facts/words';
import { fmtDay } from '../../utils/soql';
import { Columns } from '../Citywide/charts';
import { ComplainHere } from './ComplainHere';
import ForceDetail from './ForceDetail';
import { RESIDENTS, YearPicker, dayOf, isPartial, share } from './shared';

const YEARS = [...FORCE_DASHBOARD].reverse().map((r) => r.year);
const partial = (year: number) => isPartial(year, FORCE_DASHBOARD_COPIED);
const full = FORCE_DASHBOARD.filter((y) => !partial(y.year));
const unfinished = FORCE_DASHBOARD.find((y) => partial(y.year));
/** A year that isn't over can only be compared once it has passed the one before. */
const passed = !!unfinished && unfinished.incidents > full[full.length - 1].incidents;
const last = passed ? unfinished : full[full.length - 1];
const before = passed ? full[full.length - 1] : full[full.length - 2];
const isMost = FORCE_DASHBOARD.every((y) => y === last || y.incidents < last.incidents);
const inYear = (year: number) => (partial(year) ? `${year}, up to ${dayOf(FORCE_DASHBOARD_COPIED)}` : String(year));

function WhoItIsUsedOn() {
  const [year, setYear] = useState(YEARS.find((y) => !partial(y)) ?? YEARS[0]);
  const row = FORCE_DASHBOARD.find((r) => r.year === year)!;
  const groups = [
    { label: 'Black', people: row.black, residents: RESIDENTS.black },
    { label: 'White', people: row.white, residents: RESIDENTS.white },
    { label: 'Hispanic or Latino', people: row.hispanic, residents: RESIDENTS.hispanic },
  ].map((g) => ({ ...g, rate: (g.people / g.residents) * 1000 }));
  const [black, white] = groups;
  return (
    <section className="topic-part">
      <h2 className="heading">Who do police use force on?</h2>
      <YearPicker id="force-year" label="Show people in" years={YEARS} value={year} onChange={setYear} />
      <div className="topic-split">
        <div className="topic-words">
          <p>
            Police recorded using force on {count(row.people)} people in {inYear(year)}. They recorded {count(row.black)} of them as Black
            and {count(row.white)} as white.
          </p>
          <p>
            Black people are {pct(share(RESIDENTS.black, RESIDENTS.total))} of the city’s residents and white
            people {pct(share(RESIDENTS.white, RESIDENTS.total))}. Compared with how many live here, police used force on Black
            people {(black.rate / white.rate).toFixed(1)} times as often as on white people.
          </p>
          <p className="fine">
            Residents are an imperfect yardstick. Some of these people don’t live in Cincinnati, and force happens most where officers are
            sent. The gap is a reason to look closer. On its own it neither proves nor rules out bias.
          </p>
        </div>
        <TallyBars titled caption={`People police used force on, for every 1,000 residents of each group, ${inYear(year)}`}
          rows={groups.map((g) => ({ label: g.label, value: g.rate, display: exactRate(g.rate), note: `${count(g.people)} people` }))} />
      </div>
      <div style={{ marginTop: 26 }}>
        <Point title="The numbers behind these bars">
          <div className="table-scroll">
            <table className="source-table record-plain count-table">
              <caption className="sr-only">People police used force on by race, {inYear(year)}, next to the city’s residents</caption>
              <thead><tr><th scope="col">Recorded as</th><th scope="col" className="num">People</th><th scope="col" className="num">Share of people</th><th scope="col" className="num">Share of residents</th></tr></thead>
              <tbody>
                {[...groups, { label: 'Other, unknown or not listed', people: row.other, residents: null }].map((g) => (
                  <tr key={g.label}>
                    <th scope="row">{g.label}</th>
                    <td className="num tnum">{count(g.people)}</td>
                    <td className="num tnum">{pct(share(g.people, row.people))}</td>
                    <td className="num tnum">{g.residents ? pct(share(g.residents, RESIDENTS.total)) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Race is what police recorded. The City lists Asian and other groups together with people whose race is unknown. Residents are
            from the Census Bureau’s {RESIDENTS.years} survey.
          </p>
        </Point>
      </div>
    </section>
  );
}

export default function ForceSection() {
  return (
    <>
      <section>
        <h2 className="heading">{last.incidents > before.incidents ? 'Is it going up?' : 'Is it going down?'}</h2>
        <div className="topic-split" style={{ marginTop: 18 }}>
          <div className="topic-words">
            <p>
              Police recorded {count(before.incidents)} incidents in {before.year}.{' '}
              {passed ? `In ${last.year} there were already ${count(last.incidents)} by ${dayOf(FORCE_DASHBOARD_COPIED)}` : `In ${last.year} there were ${count(last.incidents)}`}
              {isMost && `, the most of any year since ${FORCE_DASHBOARD[0].year}`}.
            </p>
            <p>
              An incident is one police report, and it can involve more than one person. More reports can mean more force, or force reported
              more fully. The totals can’t say which.
            </p>
            <p className="fine">
              The City’s records begin in late August 2019, so {FORCE_DASHBOARD[0].year} is the first full year. We copied these totals
              from <Out href={FORCE_DASHBOARD_URL}>the City’s dashboard</Out> on {fmtDay(FORCE_DASHBOARD_COPIED)}.
            </p>
          </div>
          <Columns title="Use-of-force incidents each year" unit="Incidents" rows={FORCE_DASHBOARD.map((y) => ({ label: String(y.year), value: y.incidents }))}
            soFar={FORCE_DASHBOARD.filter((y) => partial(y.year)).map((y) => String(y.year))} />
        </div>
      </section>
      <WhoItIsUsedOn />
      <ForceDetail />
      <ComplainHere title="If police used force on you or someone you know" />
    </>
  );
}
