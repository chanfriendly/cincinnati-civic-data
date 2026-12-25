/**
 * "What happens when someone complains about an officer?" (#police/complaints).
 *
 * The steps come from the Citizen Complaint Authority's own pages and its 2023
 * annual report (read December 2026); how many it keeps, from its 2024 patterns
 * report (data/complaintIntake.ts); the rest is counted from its file of closed
 * complaints (complaints.ts). A finding is about one allegation, not about an
 * officer. Never show officers here, not even by number.
 */

import { useState } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import { Out } from '../../components/v2/Evidence';
import TallyBars from '../../components/v2/TallyBars';
import { CCA_ANNUAL_URL, CCA_REPORTS_URL, INTAKE } from '../../data/complaintIntake';
import { count, pct } from '../../facts/words';
import { fmtDay } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import { Columns } from '../Citywide/charts';
import { COMPLAINT_FORM, COMPLAINT_PHONE } from './ComplainHere';
import { CURRENT_YEAR, Gap, TODAY, YearPicker, share, unfinishedIn, yearsSince } from './shared';
import { FINDINGS, FIRST_YEAR, GOAL_DAYS, KIND_MORE, SERIOUS, casesIn, loadComplaints, paceOf, type Allegation } from './complaints';

/** Fewer allegations than this, and the share upheld says little. */
const MIN_ALLEGATIONS = 10;
/** Years recent enough to matter, and old enough that nearly all their cases are closed. */
const PACE_YEARS: [number, number] = [CURRENT_YEAR - 4, CURRENT_YEAR - 2];

const upheld = (r: Allegation) => r.finding === 'SUSTAINED';

function Steps({ rows }: { rows: Allegation[] }) {
  const pace = paceOf(rows.filter((r) => Number(r.got.slice(0, 4)) >= PACE_YEARS[0] && Number(r.got.slice(0, 4)) <= PACE_YEARS[1]));
  const decided = rows.filter((r) => upheld(r) && r.manager);
  const agreed = decided.filter((r) => r.manager === 'AGREE').length;
  return (
    <ol className="steps">
      <li>
        <h3>You file it</h3>
        <p>With the Authority or with the police: by phone, online, by mail or in person.</p>
      </li>
      <li>
        <h3>The Authority decides who looks into it</h3>
        <p>
          It keeps the most serious ones, such as shootings, force, searches, stops and discrimination. In {INTAKE.year} it
          kept {INTAKE.kept} of the {INTAKE.received} it received. Another {INTAKE.sentToPolice} went to the police department, which
          handles things like rudeness and lack of service.
        </p>
      </li>
      <li>
        <h3>An investigator gathers the evidence</h3>
        <p>
          The goal is {GOAL_DAYS} days.
          {pace && ` For complaints made from ${PACE_YEARS[0]} to ${PACE_YEARS[1]} and since closed, half took longer than ${Math.round(pace.medianDays / 30.4)} months, and ${pct(pace.onTime)} met the goal.`}
        </p>
      </li>
      <li>
        <h3>The Authority’s board votes on the findings</h3>
        <p>In public, usually on the first Monday of the month at 5:00 PM in the Council chambers at City Hall.</p>
      </li>
      <li>
        <h3>The City Manager has the last word</h3>
        <p>
          There’s no appeal.{decided.length > 0 && ` The file shows the Manager’s decision on ${count(decided.length)} upheld allegations. The Manager agreed with ${count(agreed)} of them (${pct(share(agreed, decided.length))}).`}
          {' '}An upheld allegation isn’t a record of discipline.
        </p>
      </li>
    </ol>
  );
}

/** `year` is 0 for every year up to `lastYear`. */
function Findings({ rows, year, lastYear }: { rows: Allegation[]; year: number; lastYear: number }) {
  const cases = casesIn(rows), winning = casesIn(rows.filter(upheld));
  const kinds = [...new Set(rows.map((r) => r.kind))].map((kind) => {
    const of = rows.filter((r) => r.kind === kind);
    return { kind, all: of.length, share: share(of.filter(upheld).length, of.length) };
  });
  const shown = kinds.filter((k) => k.all >= MIN_ALLEGATIONS).sort((a, b) => b.share - a.share || b.all - a.all);
  const few = kinds.length - shown.length;
  const force = shown.find((k) => k.kind === 'Use of force');
  const when = year ? String(year) : `${FIRST_YEAR} to ${lastYear}`;
  const serious = Object.entries(SERIOUS).map(([key, label]) => ({ label, value: casesIn(rows.filter((r) => r.serious === key)) }))
    .filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  return (
    <>
      <div className="topic-split">
        <div className="topic-words">
          <p>
            The Authority has closed {count(cases)} {cases === 1 ? 'case' : 'cases'} from complaints
            made {year ? `in ${year}` : `since ${FIRST_YEAR}`}. In {count(winning)} of them
            ({pct(share(winning, cases))}), it upheld at least one allegation.
          </p>
          <p>
            One case can hold many allegations against several officers. Counted one by one, it
            upheld {pct(share(rows.filter(upheld).length, rows.length))} of {count(rows.length)}.
          </p>
          {year >= CURRENT_YEAR - 1 && <p className="fine">Many complaints from {year} are still open, so these figures will change.</p>}
        </div>
        <TallyBars titled caption={`What it found on each allegation, ${when}`}
          rows={FINDINGS.map((f) => {
            const n = rows.filter((r) => r.finding === f.key).length;
            return { label: f.label, more: f.more, value: n, display: pct(share(n, rows.length)) };
          })} />
      </div>
      <div className="topic-split" style={{ marginTop: 44 }}>
        <div className="topic-words">
          <h3 className="topic-sub">What it upholds most often</h3>
          <p>
            {shown[0] && `${shown[0].kind === 'Procedure' ? 'Allegations about procedure' : `“${shown[0].kind}”`}: ${pct(shown[0].share)} were upheld.`}
            {force && shown[0] !== force && ` For use of force it was ${pct(force.share)}.`}
          </p>
          <p className="fine">
            We put the Authority’s own labels, about a hundred of them, into these groups.
            {few > 0 && ` Groups with fewer than ${MIN_ALLEGATIONS} allegations are left out.`}
          </p>
          {serious.length > 0 && (
            <>
              <h3 className="topic-sub" style={{ marginTop: 12 }}>The gravest cases</h3>
              <p>It investigates every time an officer fires a gun, and every death in custody.</p>
              <TallyBars titled caption={`Cases it has closed, ${when}`} rows={serious} />
            </>
          )}
        </div>
        <TallyBars titled caption={`Share of each kind that it upheld, ${when}`} max={100}
          rows={shown.map((k) => ({ label: k.kind, more: KIND_MORE[k.kind], value: k.share, display: pct(k.share), note: `of ${count(k.all)}` }))} />
      </div>
    </>
  );
}

export default function ComplaintsSection() {
  const [year, setYear] = useState(0);
  const { data, error, retry } = useLoad('complaints', loadComplaints);
  const rows = data?.filter((r) => !year || Number(r.got.slice(0, 4)) === year) ?? [];
  const latest = data?.reduce((m, r) => (r.got > m && r.got <= TODAY ? r.got : m), '') || null;
  // Stop where the file does. A year it hasn't reached isn't a year without complaints.
  const lastYear = latest ? Number(latest.slice(0, 4)) : CURRENT_YEAR;
  const years = yearsSince(FIRST_YEAR).filter((y) => y <= lastYear);
  return (
    <>
      <p className="topic-urgent">
        <strong>Want to make a complaint?</strong> Call <a className="link whitespace-nowrap" href={`tel:+1${COMPLAINT_PHONE.replace(/-/g, '')}`}>{COMPLAINT_PHONE}</a> or
        fill in <Out href={COMPLAINT_FORM}>the Authority’s form</Out> within a year of what happened. You don’t have to give your name, and
        you can do it for someone else.
      </p>

      {error ? <div style={{ marginTop: 28 }}><ErrorState message={error} onRetry={retry} /></div>
        : !data ? <p className="fact-asking topic-wait">Reading the Authority’s closed cases…</p>
        : data.length === 0 ? (
          <Gap title="The Authority’s file is empty right now">
            <p>That’s a gap in what the City publishes. It doesn’t mean there were no complaints.</p>
          </Gap>
        ) : (
          <>
            <section className="topic-part">
              <h2 className="heading">What happens, step by step</h2>
              <Steps rows={data} />
              <p className="fine" style={{ marginTop: 14 }}>
                From the Authority’s own pages, its <Out href={CCA_ANNUAL_URL}>2023 annual report</Out> and
                its <Out href={CCA_REPORTS_URL}>{INTAKE.year} patterns report</Out>, the latest we could find. We counted the times and the City
                Manager’s decisions from its file of closed complaints.
              </p>
            </section>

            <section className="topic-part">
              <h2 className="heading">What does it find?</h2>
              <YearPicker id="complaints-year" label="Show complaints received in" years={years} value={year} onChange={setYear} all={`Every year since ${FIRST_YEAR}`} />
              {rows.length > 0 ? <Findings rows={rows} year={year} lastYear={lastYear} />
                : <Gap title={`No closed cases from ${year} yet`}><p>Complaints made in {year} may still be under investigation.</p></Gap>}
            </section>

            <section className="topic-part">
              <h2 className="heading">How many cases does it close?</h2>
              <div className="topic-split">
                <div className="topic-words">
                  <p>These are the cases it investigated itself and has closed, by the year each complaint came in. Recent years will rise as open cases close.</p>
                  <p className="fine">
                    A rise can mean more people complaining, or an Authority able to take more on.
                    {latest && ` The latest complaint in the file came in on ${fmtDay(latest)}.`}
                  </p>
                </div>
                <Columns title="Closed cases, by the year the complaint was made" unit="Closed cases"
                  rows={[...years].reverse().map((y) => ({ label: String(y), value: casesIn(data.filter((r) => r.got.startsWith(String(y)))) }))}
                  unfinished={unfinishedIn(years, latest)} />
              </div>
            </section>
          </>
        )}
    </>
  );
}
