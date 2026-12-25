/**
 * The City's own records for one neighborhood, over dates the reader picks.
 * Every figure is added up on the City's server from all the records in range.
 *
 * What this page has to get right:
 *   - A City file can answer normally and be empty. Crime is checked against
 *     the whole city, so a gap in the file never reads as "no crime".
 *   - "Part 2" offenses are kept apart from the rest, because many are
 *     recorded when police stop or arrest someone.
 *   - The City fills in the neighborhood on a permit months late, so recent
 *     permits are undercounted. The share still blank is shown.
 *   - It adds whole tax breaks months late. The date of the newest application
 *     says how far that file has got.
 */

import { useState, type ReactNode } from 'react';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import TallyBars from '../../components/v2/TallyBars';
import { ErrorState, LoadingSkeleton } from '../../components/ui';
import { lotCleanupLabel } from '../../data/lotCleanup';
import {
  CITY_POPULATION_2020, DAYTIME_CENTERS, SMALL_POPULATION, deptPopulation, neighborhoodsForJointLabel, soqlIn, type Neighborhood,
} from '../../data/neighborhoods';
import { requestWords } from '../../facts/live';
import { count, exactRate, list, pct } from '../../facts/words';
import { fmtDay, isoDay, localDay, num, per1000, soqlDateRange } from '../../utils/soql';
import type { Loaded } from '../../utils/useLoad';
import FoodInspections from './FoodInspections';
import { callKind, CALL_KINDS } from './fireCalls';
import ResidentSurvey from './ResidentSurvey';
import { useCityFile } from './useCityFile';

export interface Dates { start: string; end: string }
interface PartProps { nb: Neighborhood; dates: Dates }

const dataset = (id: string) => `https://data.cincinnati-oh.gov/d/${id}`;
const some = (n: number, one: string, many: string) => `${count(n)} ${n === 1 ? one : many}`;
const each = (n: number, people: number) => exactRate(per1000(n, people) ?? 0);

/** One file's figures: a heading on the left, and what it says on the right. */
export function RecordPart({ title, says, children }: { title: string; says: ReactNode; children: ReactNode }) {
  return (
    <section className="record-part">
      <div>
        <h3 className="record-title">{title}</h3>
        <p>{says}</p>
      </div>
      <div>{children}</div>
    </section>
  );
}

/** Waits for every file a part needs, and says so when one doesn't answer. */
export function Ready({ files, children }: { files: Array<Loaded<unknown>>; children: () => ReactNode }) {
  const failed = files.find((f) => f.error);
  if (failed) return <ErrorState message={`The City’s data portal didn’t answer. ${failed.error}`} onRetry={() => files.forEach((f) => f.error && f.retry())} />;
  if (files.some((f) => f.data === null)) return <LoadingSkeleton lines={4} />;
  return <>{children()}</>;
}

// ── Crime ────────────────────────────────────────────────────────────────────

const CRIME = 't9kw-3jfx';
const OUTSIDE = 'Unknown / Outside City Limits';
const CRIME_FROM = '2020-01-01';
const CRIME_KINDS = [
  { type: 'Violent Crime', name: 'Violent crime', of: [['Homicide', 'Homicide'], ['Rape', 'Rape'], ['Robbery', 'Robbery'], ['Aggravated Assault', 'Aggravated assault'], ['Strangulation', 'Strangulation']] },
  { type: 'Property Crime', name: 'Property crime', of: [['Burglary/BE', 'Burglary and break-ins'], ['Auto Theft', 'Stolen cars'], ['Theft from Auto', 'Theft from a car'], ['Personal/Other Theft', 'Other theft']] },
] as const;
interface CrimeRow { starscategorytype?: string; starscategory?: string; n?: string }

function Crime({ nb, dates }: PartProps) {
  const range = soqlDateRange('reportdate', dates.start, dates.end);
  const ask = (where: string) => ({
    $select: 'starscategorytype, starscategory, count(*) as n', $where: `${where} AND ${range}`,
    $group: 'starscategorytype, starscategory', $limit: 100,
  });
  const here = useCityFile<CrimeRow>(CRIME, ask(soqlIn('snaneighborhood', nb)));
  const city = useCityFile<CrimeRow>(CRIME, ask(`snaneighborhood != '${OUTSIDE}'`));
  const people = nb.population2020;

  return (
    <RecordPart
      title="Crimes reported to police"
      says="Offenses in police reports, by the date someone reported them. One report can list more than one."
    >
      <Ready files={[here, city]}>
        {() => {
          const total = (rows: CrimeRow[], test: (r: CrimeRow) => boolean) => rows.reduce((s, r) => s + (test(r) ? num(r.n) : 0), 0);
          if (total(city.data!, () => true) === 0) {
            return (
              <p role="status">
                The City’s crime file has no records for these dates anywhere in the city. That is a gap in the file. It
                doesn’t mean there was no crime.
              </p>
            );
          }
          const row = (label: string, test: (r: CrimeRow) => boolean, main = false) => {
            const n = total(here.data!, test);
            return (
              <tr key={label} className={main ? 'record-total' : undefined}>
                <th scope="row">{label}</th>
                <td>{count(n)}</td>
                <td>{each(n, people)}</td>
                <td>{each(total(city.data!, test), CITY_POPULATION_2020)}</td>
              </tr>
            );
          };
          const known = CRIME_KINDS.map((k) => k.type as string);
          return (
            <table className="source-table record-table record-plain">
              <thead>
                <tr><th scope="col">What was reported</th><th scope="col">Offenses here</th><th scope="col">Per 1,000 residents here</th><th scope="col">Per 1,000 in the city</th></tr>
              </thead>
              {CRIME_KINDS.map((k) => (
                <tbody key={k.type}>
                  {row(k.name, (r) => r.starscategorytype === k.type, true)}
                  {k.of.map(([id, label]) => row(label, (r) => r.starscategory === id))}
                </tbody>
              ))}
              <tbody>{row('Everything else', (r) => !known.includes(r.starscategorytype ?? ''), true)}</tbody>
            </table>
          );
        }}
      </Ready>
      <ul className="record-notes">
        <li>
          “Everything else” is what police call Part 2: simple assault, vandalism, fraud, drug and weapons charges and
          others. Many of these are written up when police stop or arrest someone, so the count says as much about where
          officers patrol as about how often these things happen.
        </li>
        <li>Many crimes are never reported, and how often people report them differs from place to place.</li>
        {DAYTIME_CENTERS.has(nb.key) && (
          <li>Far more people work, study or visit here than live here, so a rate per resident makes the risk to any one person look higher than it is.</li>
        )}
        {people < SMALL_POPULATION && <li>Fewer than {count(SMALL_POPULATION)} people live here, so a few reports move the rate a lot.</li>}
        {dates.start < CRIME_FROM && <li>The file starts January 1, 2020, so earlier dates add nothing.</li>}
      </ul>
      <p className="source-line">Source: <Out href={dataset(CRIME)}>Cincinnati Police, reported crime</Out>.</p>
    </RecordPart>
  );
}

// ── Fire and medical calls ───────────────────────────────────────────────────

const FIRE = 'vnsz-a3wp';
const bothPlaces = (nb: Neighborhood) =>
  nb.sharedDeptLabel ? 'The City counts North Avondale and Paddock Hills together here, so this covers both.' : null;

function FireCalls({ nb, dates }: PartProps) {
  const range = soqlDateRange('create_time_incident', dates.start, dates.end);
  const here = useCityFile<{ incident_type_id?: string; n?: string }>(FIRE, {
    $select: 'incident_type_id, count(*) as n', $where: `${soqlIn('neighborhood', nb)} AND ${range}`,
    $group: 'incident_type_id', $limit: 5000,
  });
  const city = useCityFile<{ n?: string }>(FIRE, {
    $select: 'count(*) as n', $where: `neighborhood IS NOT NULL AND upper(neighborhood) != 'N/A' AND ${range}`,
  });
  return (
    <RecordPart title="Calls to the Fire Department" says="Every call crews answered, sorted by what the dispatcher was told. Most are medical.">
      <Ready files={[here, city]}>
        {() => {
          const total = here.data!.reduce((s, r) => s + num(r.n), 0), all = num(city.data![0]?.n);
          if (all === 0) return <p role="status">The City’s file has no calls for these dates anywhere in the city, so it can’t be used for them.</p>;
          return (
            <>
              <p className="record-say">
                {some(total, 'call', 'calls')}, or {each(total, deptPopulation(nb))} for every 1,000 residents. In the
                city it was {each(all, CITY_POPULATION_2020)}.
              </p>
              <TallyBars
                caption={`Fire Department calls in ${nb.name}, by kind`}
                rows={CALL_KINDS.map((k) => ({
                  label: k.label, value: here.data!.reduce((s, r) => s + (callKind(r.incident_type_id) === k.id ? num(r.n) : 0), 0),
                }))}
              />
            </>
          );
        }}
      </Ready>
      {bothPlaces(nb) && <p className="fine">{bothPlaces(nb)}</p>}
      <p className="source-line">Source: <Out href={dataset(FIRE)}>Cincinnati Fire Department, incidents</Out>.</p>
    </RecordPart>
  );
}

// ── 311 ──────────────────────────────────────────────────────────────────────

const REQUESTS = 'gcej-gmiw';
const DAYS = 'median(date_diff_d(date_closed, date_created)) as days';
const dayWords = (v: string | undefined) => {
  if (v == null) return 'None closed yet';
  const n = Math.round(num(v));
  return num(v) < 1 ? 'Same day' : `${n} ${n === 1 ? 'day' : 'days'}`;
};
/** Request types that share plain words with a more common one, told apart here because each has its own row. */
const APART: Record<string, string> = {
  'VEHICLE, PARKED > 24 HOURS ON STREET': 'cars left on the street over 24 hours',
  'ROW FURNITURE/TRASH DUMPING': 'furniture dumped on streets and sidewalks',
  'SLIPPERY STREETS, REQUEST': 'slippery streets',
};
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Requests({ nb, dates }: PartProps) {
  const range = soqlDateRange('date_created', dates.start, dates.end);
  const where = `${soqlIn('neighborhood', nb)} AND ${range}`;
  const totals = `count(*) as n, sum(case(sr_status_flag='OPEN',1,true,0)) as open, ${DAYS}`;
  type Total = { n?: string; open?: string; days?: string };
  const here = useCityFile<Total>(REQUESTS, { $select: totals, $where: where });
  const city = useCityFile<Total>(REQUESTS, {
    $select: totals, $where: `neighborhood IS NOT NULL AND upper(neighborhood) != 'N/A' AND ${range}`,
  });
  const types = useCityFile<{ sr_type_desc?: string; n?: string; days?: string }>(REQUESTS, {
    $select: `sr_type_desc, count(*) as n, ${DAYS}`, $where: where, $group: 'sr_type_desc', $order: 'n DESC', $limit: 12,
  });
  return (
    <RecordPart title="Requests to 311" says="What people asked the City to fix, and how long half of the requests took to close.">
      <Ready files={[here, city, types]}>
        {() => {
          const h = here.data![0] ?? {}, c = city.data![0] ?? {}, n = num(h.n);
          if (num(c.n) === 0) return <p role="status">The City’s 311 file has no requests for these dates anywhere in the city, so it can’t be used for them.</p>;
          if (n === 0) return <p className="record-say">No requests on file for these dates.</p>;
          return (
            <>
              <p className="record-say">
                {some(n, 'request', 'requests')}. {pct((num(h.open) / n) * 100)} are still open. In the city it
                is {pct((num(c.open) / num(c.n)) * 100)}.
              </p>
              <table className="source-table record-table record-plain">
                <thead><tr><th scope="col">Most common requests</th><th scope="col">How many</th><th scope="col">Half were closed within</th></tr></thead>
                <tbody>
                  {types.data!.map((t) => {
                    const type = (t.sr_type_desc ?? 'No type given').replace(/\s+/g, ' ').trim();
                    return (
                      <tr key={type}>
                        <th scope="row">{upperFirst(APART[type] ?? requestWords(type))}</th>
                        <td>{count(num(t.n))}</td>
                        <td>{dayWords(t.days)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">Every request</th>
                    <td>{count(n)}</td>
                    <td>{dayWords(h.days)}<span className="record-city"> City {dayWords(c.days).toLowerCase()}</span></td>
                  </tr>
                </tfoot>
              </table>
            </>
          );
        }}
      </Ready>
      <ul className="record-notes">
        <li>A count shows who called as well as what is wrong. Fewer requests doesn’t have to mean fewer problems.</li>
        <li>“Closed” can mean the work was done, a crew found nothing to fix, or someone had already asked.</li>
        {bothPlaces(nb) && <li>{bothPlaces(nb)}</li>}
      </ul>
      <p className="source-line">Source: <Out href={dataset(REQUESTS)}>City of Cincinnati, 311 service requests</Out>.</p>
    </RecordPart>
  );
}

// ── Building permits, tax breaks and lot clean-ups ───────────────────────────

const PERMITS = 'uhjb-xac9';
const TAX = 'tkp7-yf64';
const LOTS = 'pk9w-99n6';
interface PermitRow { permittypemapped?: string; workclassmapped?: string; n?: string }

function Permits({ nb, dates }: PartProps) {
  const range = soqlDateRange('issueddate', dates.start, dates.end);
  const here = useCityFile<PermitRow>(PERMITS, {
    $select: 'permittypemapped, workclassmapped, count(distinct permitnum) as n',
    $where: `${soqlIn('neighborhood', nb)} AND ${range}`, $group: 'permittypemapped, workclassmapped', $limit: 200,
  });
  const whole = useCityFile<{ n?: string }>(PERMITS, { $select: 'count(distinct permitnum) as n', $where: range });
  const blank = useCityFile<{ n?: string }>(PERMITS, {
    $select: 'count(distinct permitnum) as n', $where: `(neighborhood IS NULL OR upper(neighborhood) = 'N/A') AND ${range}`,
  });
  return (
    <RecordPart title="Building permits" says="Permission from the City to build, change, repair or tear down.">
      <Ready files={[here, whole, blank]}>
        {() => {
          const all = num(whole.data![0]?.n), missing = num(blank.data![0]?.n);
          if (all === 0) return <p role="status">The City’s file has no permits for these dates anywhere in the city, so it can’t be used for them.</p>;
          const sum = (test: (r: PermitRow) => boolean) => here.data!.reduce((s, r) => s + (test(r) ? num(r.n) : 0), 0);
          const building = (r: PermitRow) => r.permittypemapped === 'Building';
          const wrecking = (r: PermitRow) => r.permittypemapped === 'Wrecking';
          return (
            <>
              <TallyBars
                caption={`Building permits in ${nb.name}, by kind`}
                rows={[
                  { label: 'New buildings', value: sum((r) => building(r) && r.workclassmapped === 'New') },
                  { label: 'Work on existing buildings', value: sum((r) => building(r) && r.workclassmapped !== 'New') },
                  { label: 'Demolitions', value: sum(wrecking) },
                  { label: 'Heating, plumbing, signs and the rest', value: sum((r) => !building(r) && !wrecking(r)) },
                ]}
              />
              <p className="fine">
                These counts are low. The City fills in a permit’s neighborhood months after issuing it,
                and {pct((missing / all) * 100)} of permits across the city for these dates still have none.
                {bothPlaces(nb) && ` ${bothPlaces(nb)}`}
              </p>
            </>
          );
        }}
      </Ready>
      <p className="source-line">Source: <Out href={dataset(PERMITS)}>City of Cincinnati, building permits</Out>.</p>
    </RecordPart>
  );
}

function money(v: number): string {
  if (v >= 1e6) return `$${(v / 1e6).toFixed(1)} million`;
  return `$${(Math.round(v / 1000) * 1000).toLocaleString('en-US')}`;
}

function TaxBreaks({ nb, dates }: PartProps) {
  const day = (d: string) => d.replace(/-/g, '');
  const file = useCityFile<{ ccd_neigh?: string; n?: string; cost?: string; fresh?: string }>(TAX, {
    $select: "ccd_neigh, count(*) as n, sum(total_cost_constr) as cost, sum(case(yn_new_construction='Yes',1,true,0)) as fresh",
    $where: `city_approval_date >= '${day(dates.start)}' AND city_approval_date <= '${day(dates.end)}'`,
    $group: 'ccd_neigh', $limit: 500,
  });
  const upTo = useCityFile<{ day?: string }>(TAX, { $select: 'max(date_added) as day' });
  return (
    <RecordPart
      title="Tax breaks for building or fixing up a home"
      says="The City can excuse an owner from property tax on the value that a new home or a renovation adds, for a set number of years."
    >
      <Ready files={[file, upTo]}>
        {() => {
          const newest = isoDay(upTo.data![0]?.day?.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3'));
          const late = newest !== null && dates.end > newest && `The City adds tax breaks to its file months late. The newest application in it is from ${fmtDay(newest)}.`;
          const mine = file.data!.map((r) => ({ r, places: neighborhoodsForJointLabel(r.ccd_neigh) })).filter((x) => x.places.some((p) => p.key === nb.key));
          const add = (f: (x: (typeof mine)[number]) => number) => mine.reduce((s, x) => s + f(x), 0);
          const n = add((x) => num(x.r.n)), fresh = add((x) => num(x.r.fresh)), joint = add((x) => (x.places.length > 1 ? num(x.r.n) : 0));
          if (n === 0) {
            return <p className="record-say">{dates.end < '2023-11-01' ? 'The City’s file can’t say. It starts in November 2023.' : late ? `None listed yet for these dates. ${late}` : 'None approved for these dates.'}</p>;
          }
          return (
            <>
              <p className="record-say">
                {count(n)} approved: {list([
                  ...(fresh ? [some(fresh, 'new home', 'new homes')] : []), ...(n > fresh ? [some(n - fresh, 'renovation', 'renovations')] : []),
                ])}, with {money(add((x) => num(x.r.cost)))} of construction reported.
                {joint > 0 && ` The City lists ${count(joint)} of them under two neighborhoods at once.`}
              </p>
              {late && <p className="fine">This count is low. {late}</p>}
            </>
          );
        }}
      </Ready>
      <p className="fine">The City’s file holds only applications made since November 2023. It doesn’t say who can afford the homes.</p>
      <p className="source-line">Source: <Out href={dataset(TAX)}>City of Cincinnati, residential tax abatements</Out>.</p>
    </RecordPart>
  );
}

function LotCleanUps({ nb, dates }: PartProps) {
  const file = useCityFile<{ sr_sub_type?: string; n?: string }>(LOTS, {
    $select: 'sr_sub_type, count(distinct sr_number_key) as n', $where: `${soqlIn('neighborhood', nb)} AND ${soqlDateRange('sr_recd_date', dates.start, dates.end)}`,
    $group: 'sr_sub_type', $limit: 50,
  });
  return (
    <RecordPart
      title="City lot clean-ups"
      says="Cases of tall grass, litter or dumping on private land. If the owner doesn’t deal with it, City crews clean the lot and bill the owner."
    >
      <Ready files={[file]}>
        {() => {
          const by = new Map<string, number>();
          for (const r of file.data!) by.set(lotCleanupLabel(r.sr_sub_type), (by.get(lotCleanupLabel(r.sr_sub_type)) ?? 0) + num(r.n));
          const rows = [...by].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
          return rows.length
            ? <TallyBars rows={rows} caption={`City lot clean-up cases in ${nb.name}, by kind`} />
            : <p className="record-say">No cases on file for these dates.</p>;
        }}
      </Ready>
      {bothPlaces(nb) && <p className="fine">{bothPlaces(nb)}</p>}
      <p className="source-line">Source: <Out href={dataset(LOTS)}>City of Cincinnati, Private Lot Abatement Program</Out>.</p>
    </RecordPart>
  );
}

// ── All of them, with the dates ──────────────────────────────────────────────

function lastYear(): Dates {
  const end = new Date(), start = new Date(end);
  start.setFullYear(start.getFullYear() - 1);
  start.setDate(start.getDate() + 1);
  return { start: localDay(start), end: localDay(end) };
}

export default function CityRecords({ nb }: { nb: Neighborhood }) {
  const [typed, setTyped] = useState<Dates>(lastYear);
  const start = isoDay(typed.start), end = isoDay(typed.end);
  const ok = !!start && !!end && start <= end;
  const dates = ok ? { start, end } : lastYear();
  const parts = { nb, dates };
  return (
    <>
      <div className="record-dates">
        <p className="no-print">
          <label htmlFor="record-from">From</label>
          <input id="record-from" type="date" value={typed.start} max={typed.end || undefined} onChange={(e) => setTyped({ ...typed, start: e.target.value })} />
        </p>
        <p className="no-print">
          <label htmlFor="record-to">To</label>
          <input id="record-to" type="date" value={typed.end} min={typed.start || undefined} onChange={(e) => setTyped({ ...typed, end: e.target.value })} />
        </p>
        <p className="record-showing" role="status">
          {!ok && (start && end ? 'The first date has to come before the second. ' : 'Pick a date in both boxes. ')}Showing {fmtDay(dates.start)} to {fmtDay(dates.end)}.
        </p>
      </div>
      <Crime {...parts} />
      <FireCalls {...parts} />
      <Requests {...parts} />
      <Permits {...parts} />
      <TaxBreaks {...parts} />
      <LotCleanUps {...parts} />
      <FoodInspections {...parts} />
      <Point title="How residents across the city rate City services">
        <ResidentSurvey />
      </Point>
    </>
  );
}
