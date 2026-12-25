/**
 * "Did the 2024 zoning reform bring more small apartment buildings?"
 * (#displacement/zoning): building permits before and after Connected Communities.
 *
 * What the reform did (City Council passed it 6–3 in June 2024): it allows
 * buildings of up to four homes in areas near neighborhood business districts
 * and along major transit corridors that had allowed only single-family
 * houses, allows rowhouses in the densest single-family zone (SF-2), reduces
 * or removes parking requirements and per-building caps on homes in those
 * areas, and adds a one-story height bonus on major corridors. Single-family
 * zoning remains in the rest of the city, and accessory dwelling units came
 * from a separate council action. (City of Cincinnati Department of City
 * Planning; WVXU, June 2024.)
 *
 * An earlier version of this page said the reform legalized duplexes,
 * triplexes and ADUs "by-right in most residential zones" and "eliminated
 * parking minimums city-wide", credited the reform with every permit filed in
 * the following year, counted sign and demolition permits as housing, and
 * colored growth green and decline red. This version reports what was filed,
 * year by year, and measures the buildings the reform is about: new buildings
 * with two to four homes.
 *
 * Data: Cincinnati Building Permits (uhjb-xac9), permits of type "Building",
 * by the date applied. Years run July to June around the reform; the City's
 * records assign a neighborhood to recent permits a few months late, which
 * does not affect these completed years. A permit for work on an existing
 * building can have several rows, so permits are counted by number. (Permits
 * for new buildings had no repeats in December 2026, so their homes can be
 * added up.)
 */

import { useMemo } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import LoadingSkeleton from '../../components/ui/LoadingSkeleton';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { NEIGHBORHOODS, neighborhoodsForLabel } from '../../data/neighborhoods';
import { count } from '../../facts/words';
import { fetchSODA } from '../../utils/api';
import { num } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import { Columns } from '../Citywide/charts';

const PERIODS = [
  { id: 'b', label: 'Year before', range: 'Jul 2023 to Jun 2024' },
  { id: 'y1', label: 'First year', range: 'Jul 2024 to Jun 2025' },
  { id: 'y2', label: 'Second year', range: 'Jul 2025 to Jun 2026' },
] as const;
type PeriodId = (typeof PERIODS)[number]['id'];

const PERIOD = "case(applieddate < '2024-07-01T00:00:00', 'b', applieddate < '2025-07-01T00:00:00', 'y1', true, 'y2')";
const WINDOW = "permittypemapped = 'Building' AND applieddate >= '2023-07-01T00:00:00' AND applieddate < '2026-07-01T00:00:00'";

/** Homes per new building, as entered on the permit; 0 or blank is "not recorded". */
const BAND = "case(units::number >= 5, '5+', units::number >= 2, '2-4', units::number = 1, '1', true, 'none')";

/** A change is written out only when the year before had at least this many. */
const FEWEST_TO_COMPARE = 20;

type ByPeriod = Record<PeriodId, number>;
const zero = (): ByPeriod => ({ b: 0, y1: 0, y2: 0 });
const isPeriod = (v: string | undefined): v is PeriodId => v === 'b' || v === 'y1' || v === 'y2';

type CountRow = { w?: string; n?: string };
type HomesRow = { w?: string; band?: string; permits?: string; homes?: string };
type LargerRow = { w?: string; n?: string; homes?: string };
type PlaceRow = { w?: string; neighborhood?: string; n?: string };

async function loadPermits() {
  const ask = async <T,>(select: string, where: string, group: string) =>
    (await fetchSODA<T>('uhjb-xac9', { $select: `${PERIOD} as w, ${select}`, $where: `${WINDOW}${where}`, $group: `w${group}`, $limit: 1000 })).data;
  const [all, created, small, larger, places] = await Promise.all([
    ask<CountRow>('count(distinct permitnum) as n', '', ''),
    ask<CountRow>('count(distinct permitnum) as n', " AND workclassmapped = 'New'", ''),
    ask<HomesRow>(`${BAND} as band, count(distinct permitnum) as permits, sum(units::number) as homes`, " AND workclass = 'RNEW'", ', band'),
    ask<LargerRow>('count(distinct permitnum) as n, sum(units::number) as homes', " AND workclass = 'CNEW'", ''),
    ask<PlaceRow>('neighborhood, count(distinct permitnum) as n', " AND workclassmapped = 'New'", ', neighborhood'),
  ]);
  if (!all.length) throw new Error('The City’s permit file came back empty.');
  return { all, created, small, larger, places };
}
type Permits = Awaited<ReturnType<typeof loadPermits>>;

function tally({ all, created, small, larger }: Permits) {
  const t = {
    all: zero(), existing: zero(), created: zero(),
    small: zero(), smallHomes: zero(), one: zero(), middle: zero(), row: zero(), unknown: zero(),
    larger: zero(), largerHomes: zero(),
  };
  for (const r of all) if (isPeriod(r.w)) t.all[r.w] += num(r.n);
  for (const r of created) if (isPeriod(r.w)) t.created[r.w] += num(r.n);
  // A few permits have one row as a new building and one as an existing one. They count as new.
  for (const p of PERIODS) t.existing[p.id] = t.all[p.id] - t.created[p.id];
  const bands: Record<string, ByPeriod> = { '1': t.one, '2-4': t.middle, '5+': t.row, none: t.unknown };
  for (const r of small) {
    if (!isPeriod(r.w) || !r.band || !(r.band in bands)) continue;
    bands[r.band][r.w] += num(r.permits);
    t.small[r.w] += num(r.permits);
    t.smallHomes[r.w] += num(r.homes);
  }
  for (const r of larger) {
    if (!isPeriod(r.w)) continue;
    t.larger[r.w] += num(r.n);
    t.largerHomes[r.w] += num(r.homes);
  }
  return t;
}

/** Permits for new buildings by neighborhood. One City label covers two neighborhoods, so that row is shared. */
function tallyPlaces(rows: PlaceRow[]) {
  const places = new Map<string, { name: string; values: ByPeriod }>();
  for (const nb of NEIGHBORHOODS) {
    const id = nb.sharedDeptLabel ?? nb.key;
    if (places.has(id)) continue;
    const name = nb.sharedDeptLabel
      ? NEIGHBORHOODS.filter((m) => m.sharedDeptLabel === nb.sharedDeptLabel).map((m) => m.name).join(' and ')
      : nb.name;
    places.set(id, { name, values: zero() });
  }
  const unplaced = zero();
  for (const r of rows) {
    if (!isPeriod(r.w)) continue;
    const [nb] = neighborhoodsForLabel(r.neighborhood);
    const place = nb && places.get(nb.sharedDeptLabel ?? nb.key);
    (place ? place.values : unplaced)[r.w] += num(r.n);
  }
  const list = [...places.values()].sort((a, b) =>
    (b.values.y1 + b.values.y2) - (a.values.y1 + a.values.y2) || a.name.localeCompare(b.name));
  return { list, unplaced };
}

function change(before: number, after: number): string {
  if (before < FEWEST_TO_COMPARE) return 'Too few to say';
  const pct = Math.round(((after - before) / before) * 100);
  return pct === 0 ? 'No change' : `${pct > 0 ? 'Up' : 'Down'} ${Math.abs(pct)}%`;
}

const Heads = () => (
  <>
    {PERIODS.map((p) => <th key={p.id} scope="col" className="num">{p.label}<small>{p.range}</small></th>)}
  </>
);

export default function ConnectedCommunitiesSection() {
  const { data, error, retry } = useLoad('zoning-permits', loadPermits);
  const t = useMemo(() => (data ? tally(data) : null), [data]);
  const places = useMemo(() => (data ? tallyPlaces(data.places) : null), [data]);

  const groups = t && [
    {
      title: 'Houses, small buildings and rowhouses',
      rows: [
        { label: 'Permits', values: t.small },
        { label: 'For one home', values: t.one },
        { label: 'For two to four homes', values: t.middle },
        { label: 'For five or more homes (rowhouses)', values: t.row },
        { label: 'Number of homes not written down', values: t.unknown },
        { label: 'Homes planned in all of these', values: t.smallHomes },
      ],
    },
    {
      title: 'Larger apartment, mixed-use and other buildings',
      rows: [
        { label: 'Permits', values: t.larger },
        { label: 'Homes planned in them', values: t.largerHomes },
      ],
    },
    {
      title: 'Every building permit',
      rows: [
        { label: 'For new buildings', values: t.created },
        { label: 'For work on existing buildings', values: t.existing },
        { label: 'All of them', values: t.all },
      ],
    },
  ];

  return (
    <>
      <section>
        <h2 className="heading">What did the reform change?</h2>
        <div className="topic-split" style={{ marginTop: 18 }}>
          <div className="topic-words">
            <p>
              City Council passed Connected Communities in June 2024. Near neighborhood business districts and along
              the main bus corridors, it allows buildings with up to four homes where only single houses were allowed.
            </p>
            <p>
              In those areas it also asks for less parking or none, and lets some buildings be a story taller. The rest
              of the city keeps its single-family zoning.
            </p>
            <p className="fine">
              <Out href="https://www.wvxu.org/politics/2024-06-04/city-council-approves-sweeping-zoning-reform">WVXU’s report on the vote</Out> explains
              it in more detail.
            </p>
          </div>
          {t ? (
            <Columns
              title="Permits for new buildings with two to four homes" unit="Permits"
              rows={PERIODS.map((p) => ({ label: p.label, value: t.middle[p.id] }))}
            />
          ) : error ? <ErrorState message={error} onRetry={retry} /> : <LoadingSkeleton lines={5} />}
        </div>
      </section>

      {t && groups && places && (
        <section className="topic-part">
          <h2 className="heading">What else did people apply to build?</h2>
          <div className="topic-words" style={{ marginTop: 14 }}>
            <p>
              Homes planned in larger new buildings went from {count(t.largerHomes.b)} in the year before to{' '}
              {count(t.largerHomes.y1)} and then {count(t.largerHomes.y2)}. The City’s permit file doesn’t say which
              buildings used the new rules.
            </p>
          </div>
          <div className="table-scroll" style={{ marginTop: 22 }}>
            <table className="source-table record-plain count-table">
              <thead>
                <tr><th scope="col">Permits, by the date people applied</th><Heads /><th scope="col" className="num">Change<small>year before to second year</small></th></tr>
              </thead>
              {groups.map((g) => (
                <tbody key={g.title}>
                  <tr className="count-group"><th scope="rowgroup" colSpan={5}>{g.title}</th></tr>
                  {g.rows.map((r) => (
                    <tr key={r.label}>
                      <th scope="row">{r.label}</th>
                      {PERIODS.map((p) => <td key={p.id} className="num tnum">{count(r.values[p.id])}</td>)}
                      <td className="num">{change(r.values.b, r.values.y2)}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
          <div style={{ marginTop: 22 }}>
            <Point title="How to read these counts">
              <ul>
                <li>Each year runs from July to June, because the reform passed in June 2024. “Change” compares the second year with the year before.</li>
                <li>They show what was filed, not what the reform caused. Interest rates, building costs and other City programs changed over the same years.</li>
                <li>A permit is an application. Some projects are never built.</li>
                <li>The number of homes is as people entered it on each permit.</li>
                <li>Houses, two- and three-family homes and rowhouses come under the residential building code. Apartment and mixed-use buildings come under the commercial code. A four-home building can be under either.</li>
              </ul>
            </Point>
            <Point title="Permits for new buildings, by neighborhood">
              <div className="table-scroll">
                <table className="source-table record-plain count-table">
                  <thead><tr><th scope="col">Neighborhood</th><Heads /></tr></thead>
                  <tbody>
                    {places.list.map((r) => (
                      <tr key={r.name}>
                        <th scope="row">{r.name}</th>
                        {PERIODS.map((p) => <td key={p.id} className="num tnum">{r.values[p.id]}</td>)}
                      </tr>
                    ))}
                    <tr>
                      <th scope="row">No neighborhood in the City’s file</th>
                      {PERIODS.map((p) => <td key={p.id} className="num tnum">{places.unplaced[p.id]}</td>)}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="fine">
                Most permits since the reform first. North Avondale and Paddock Hills share a row because the City’s
                permit records give them one label.
              </p>
            </Point>
          </div>
        </section>
      )}

      <p className="sources topic-sources">
        Source: City of Cincinnati, <Out href="https://data.cincinnati-oh.gov/d/uhjb-xac9">building permits</Out>, read as you opened this page.
      </p>
    </>
  );
}
