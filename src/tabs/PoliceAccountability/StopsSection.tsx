/**
 * "Who do police stop?" (#police). How stops are counted, and why, is at the
 * top of stops.ts; read it before changing a figure here.
 *
 * Residents are an imperfect baseline for stops, and the gap neither proves nor
 * rules out bias. Both are said at the top of the page (data/topicNotes.ts), so
 * don't remove them there.
 */

import { useState } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import Point from '../../components/v2/Point';
import TallyBars from '../../components/v2/TallyBars';
import { count, list, pct, rate } from '../../facts/words';
import { fmtDay } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import { Columns } from '../Citywide/charts';
import { ComplainHere } from './ComplainHere';
import { CURRENT_YEAR, Gap, RESIDENTS, YearPicker, dayOf, isPartial, share, useLast, yearsSince } from './shared';
import { FIRST_DETAIL_YEAR, OUTCOMES, REASONS, loadYear, loadYears, timesAsOften, type Group, type StopsByYear, type YearOfStops } from './stops';

/** Fewest stops for a group to have its own column under reasons and outcomes. */
const MIN_STOPS = 200;
/** Fewest stops on foot, in the smaller group, to compare them. */
const MIN_ON_FOOT = 100;

const of = (groups: Group[], id: Group['id']) => groups.find((g) => g.id === id);
const inYear = (year: number) => (year === CURRENT_YEAR ? `${year} so far` : String(year));

function HowOften({ data }: { data: YearOfStops }) {
  const { year, stops, groups } = data;
  const black = of(groups, 'black'), white = of(groups, 'white'), other = of(groups, 'other');
  const gap = timesAsOften(black, white, (g) => g.stops);
  const records = timesAsOften(black, white, (g) => g.records);
  const onFoot = Math.min(black?.onFoot ?? 0, white?.onFoot ?? 0) >= MIN_ON_FOOT ? timesAsOften(black, white, (g) => g.onFoot) : null;
  const drivers = timesAsOften(black, white, (g) => g.drivers);
  const rated = groups.flatMap((g) => (g.rate === null ? [] : [{ ...g, rate: g.rate }]));

  if (!black || !white || !black.residents || !white.residents || gap === null) {
    return (
      <Gap title={`The City’s file doesn’t say the race of the people stopped in ${year}`}>
        <p>Police recorded {count(stops)} stops. Without race, we can’t compare groups.</p>
      </Gap>
    );
  }
  return (
    <>
      <div className="topic-split">
        <div className="topic-words">
          <p>
            Police recorded {count(stops)} stops in {inYear(year)}. Black people are {pct(share(black.residents, RESIDENTS.total))} of the
            city’s residents, and {pct(share(black.stops, stops))} of stops included someone recorded as Black. White people
            are {pct(share(white.residents, RESIDENTS.total))} of residents and {pct(share(white.stops, stops))} of stops.
          </p>
          <p>Compared with how many live here, Black people were stopped {gap.toFixed(1)} times as often as white people.</p>
          {onFoot !== null && drivers !== null && (
            <p>
              Most stops are of drivers. In about {Math.round(share(data.onFoot, stops))}% someone was on foot, and
              there the gap {onFoot - drivers >= 0.3 ? 'is wider' : drivers - onFoot >= 0.3 ? 'is narrower' : 'is about the same'}: {onFoot.toFixed(1)} times
              as often, against {drivers.toFixed(1)} times for drivers.
            </p>
          )}
          <p className="fine">
            Stops happen most where officers are sent, which follows calls for service and reported crime. Race is what the officer
            wrote on the card.{other && ` About ${pct(share(other.stops, stops))} of stops include someone listed as other, unknown or not recorded.`}
            {!of(groups, 'hispanic') && ` The ${year} records don’t list Hispanic or Latino as its own group, so Hispanic people are counted under another race.`}
          </p>
        </div>
        <TallyBars titled caption={`Stops for every 1,000 residents of each group, ${inYear(year)}`}
          rows={rated.map((g) => ({ label: g.label, value: g.rate, display: rate(g.rate), note: `${count(g.stops)} stops` }))} />
      </div>
      <div style={{ marginTop: 26 }}>
        <Point title="The numbers behind these bars">
          <div className="table-scroll">
            <table className="source-table record-plain count-table">
              <caption className="sr-only">Stops by race of the people stopped, {inYear(year)}, next to the city’s residents</caption>
              <thead><tr><th scope="col">Recorded as</th><th scope="col" className="num">Stops</th><th scope="col" className="num">Share of stops</th><th scope="col" className="num">Share of residents</th></tr></thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.id}>
                    <th scope="row">{g.label}</th>
                    <td className="num tnum">{count(g.stops)}</td>
                    <td className="num tnum">{pct(share(g.stops, stops))}</td>
                    <td className="num tnum">{g.residents ? pct(share(g.residents, RESIDENTS.total)) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            Shares add up to a little more than 100%, because a stop with people of two groups counts once for each. Residents are from
            the Census Bureau’s {RESIDENTS.years} survey. Black, white and Asian there mean one race and not Hispanic. About 7% of
            residents are another race, or more than one.
          </p>
        </Point>
        <Point title="Why we count stops and not people">
          <p>
            The City’s file is meant to have one record for each person, but it repeats many of them. In 2025, about 1 in 5 stops listed
            the driver twice. Counting each stop once for each group avoids that.
            {records !== null && records.toFixed(1) !== gap.toFixed(1) && ` Counting every record would put the ${year} gap at ${records.toFixed(1)} times.`}
          </p>
        </Point>
      </div>
    </>
  );
}

/** Reasons or outcomes down the side, groups across the top. */
function ByGroup<K extends string>({ caption, head, rows, groups, value }: {
  caption: string; head: string; rows: ReadonlyArray<{ key: K; label: string }>; groups: Group[]; value: (g: Group, key: K) => number;
}) {
  return (
    <div className="table-scroll">
      <table className="source-table record-plain count-table by-group">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">{head}</th>{groups.map((g) => <th key={g.id} scope="col" className="num">{g.id === 'other' ? 'Other or unknown' : g.label}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row">{r.label}</th>
              {groups.map((g) => <td key={g.id} className="num tnum">{pct(share(value(g, r.key), g.stops))}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WhyAndThen({ data }: { data: YearOfStops }) {
  const { year, groups } = data;
  const shown = groups.filter((g) => g.stops >= MIN_STOPS);
  const left = groups.filter((g) => g.stops < MIN_STOPS).map((g) => g.label);
  const black = of(shown, 'black'), white = of(shown, 'white');
  if (!black || !white) return null;
  const why = (g: Group, k: keyof Group['reasons']) => share(g.reasons[k], g.stops);
  const then = (g: Group, k: keyof Group['outcomes']) => share(g.outcomes[k], g.stops);
  const more = why(black, 'equipment') / why(white, 'equipment');
  return (
    <>
      <section className="topic-part">
        <h2 className="heading">What are people stopped for?</h2>
        <div className="topic-split">
          <div className="topic-words">
            <p>
              Mostly traffic violations: {pct(why(black, 'traffic'))} of the stops of Black people and {pct(why(white, 'traffic'))} of
              the stops of white people.
            </p>
            <p>
              Equipment violations, such as a light that’s out, were a reason in {pct(why(black, 'equipment'))} and {pct(why(white, 'equipment'))}.
              {more >= 1.25 && ' Research on traffic stops has found the widest racial gaps in stops like these, which leave the most to an officer’s judgment.'}
            </p>
            <p className="fine">
              A stop can have more than one reason, so a column can add up to more than 100%.
              {left.length > 0 && ` Groups with fewer than ${MIN_STOPS} stops are left out: ${list(left)}.`} The research: Charles Epp, Steven
              Maynard-Moody and Donald Haider-Markel, <cite>Pulled Over</cite>, 2014.
            </p>
          </div>
          <ByGroup caption={`Reasons for stops by race, ${inYear(year)}`} head="Reason" rows={REASONS} groups={shown} value={(g, k) => g.reasons[k]} />
        </div>
      </section>

      <section className="topic-part">
        <h2 className="heading">What happens next?</h2>
        <div className="topic-split">
          <div className="topic-words">
            <p>
              Most stops end in a citation or a warning. An arrest was recorded in {pct(then(black, 'arrest'))} of the stops of Black
              people and {pct(then(white, 'arrest'))} of the stops of white people.
            </p>
            <p className="fine">
              This is the most serious action recorded for anyone of that group in the stop. It’s the officer’s decision at the scene, not
              a charge, a conviction or a court’s decision. Arrests include those on outstanding warrants. What happens also depends on
              why people were stopped, and that differs between groups.
            </p>
          </div>
          <ByGroup caption={`What happened in stops by race, ${inYear(year)}`} head="Outcome" rows={OUTCOMES} groups={shown} value={(g, k) => g.outcomes[k]} />
        </div>
      </section>
    </>
  );
}

function OverTime({ data }: { data: StopsByYear }) {
  const { years, latest } = data;
  const full = years.filter((y) => !isPartial(y.year, latest));
  const first = years[0], last = full[full.length - 1];
  const low = full.reduce((a, b) => (b.stops < a.stops ? b : a), full[0]);
  const now = years.find((y) => y.year > last.year);
  return (
    <section className="topic-part">
      <h2 className="heading">Are there fewer stops than there used to be?</h2>
      <div className="topic-split">
        <div className="topic-words">
          <p>
            Far fewer. Police recorded {count(first.stops)} in {first.year} and {count(low.stops)} in {low.year}, the lowest.
            {last.year !== low.year && ` In ${last.year} there were ${count(last.stops)}.`}
            {now && latest && now.stops > last.stops && ` In ${now.year} there were already ${count(now.stops)} by ${dayOf(latest)}.`}
          </p>
          <p>
            Part of that drop may be paperwork. The records changed in 2020. Before then, 24% to 37% of each year’s records don’t say
            what happened, and 35% to 46% don’t say why. The data can’t show how much of the drop is real.
          </p>
          {latest && <p className="fine">The latest stop in the City’s file is from {fmtDay(latest)}.</p>}
        </div>
        <Columns title="Stops recorded each year" unit="Stops" rows={years.map((y) => ({ label: String(y.year), value: y.stops }))}
          soFar={years.filter((y) => isPartial(y.year, latest)).map((y) => String(y.year))} />
      </div>
    </section>
  );
}

export default function StopsSection() {
  const [year, setYear] = useState(CURRENT_YEAR - 1);
  const all = useLoad('stops-years', loadYears);
  const one = useLoad(`stops-${year}`, () => loadYear(year));
  const shown = useLast(one.data);

  if (all.data && all.data.years.length === 0) {
    return (
      <Gap title="Stop figures aren’t available right now">
        <p>The City’s file of contact cards has no usable records at the moment. That’s a gap in the file. It doesn’t mean police made no stops.</p>
      </Gap>
    );
  }
  return (
    <>
      <section>
        <h2 className="heading">How often is each group stopped?</h2>
        <YearPicker id="stops-year" label="Show stops in" years={yearsSince(FIRST_DETAIL_YEAR)} value={year} onChange={setYear} />
        {one.error ? <ErrorState message={one.error} onRetry={one.retry} />
          : !shown ? <p className="fact-asking topic-wait">Counting the stops in the City’s file…</p>
          : shown.groups.length === 0 ? (
            <Gap title={`The City’s file has no stops for ${shown.year}`}>
              <p>That’s a gap in the file. It doesn’t mean police made no stops that year.</p>
            </Gap>
          ) : <div aria-busy={shown.year !== year}><HowOften data={shown} /></div>}
      </section>
      {!one.error && shown && shown.groups.length > 0 && <WhyAndThen data={shown} />}
      {all.data ? <OverTime data={all.data} /> : all.error && (
        <section className="topic-part">
          <h2 className="heading">Are there fewer stops than there used to be?</h2>
          <div style={{ marginTop: 18 }}><ErrorState message={all.error} onRetry={all.retry} /></div>
        </section>
      )}
      <ComplainHere title="If a stop went wrong" />
    </>
  );
}
