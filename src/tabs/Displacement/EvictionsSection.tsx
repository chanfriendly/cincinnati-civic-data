/**
 * "How often do landlords file to evict?" (#displacement/evictions).
 *
 * Data: public/data/neighborhood_evictions.json, written by
 * scripts/build_evictions.py from a file downloaded by hand from the Eviction
 * Lab. Filings by census tract are split between neighborhoods by where
 * homes are, so neighborhood figures are estimates.
 *
 * Neighborhoods whose census tracts mostly hold other people, and those with
 * few renters, are listed but not ranked. Never show landlords, buildings or
 * tenants here: the source has none, and a filing is not a finding.
 */

import { useState } from 'react';
import evictions from '../../../public/data/neighborhood_evictions.json';
import CivicOrgsPanel from '../../components/ui/CivicOrgsPanel';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import RankBars from '../../components/v2/RankBars';
import { NEIGHBORHOODS, tractFiguresFit } from '../../data/neighborhoods';
import { count, list } from '../../facts/words';
import { fmtDay } from '../../utils/soql';
import { Columns } from '../Citywide/charts';

interface NeighborhoodFilings {
  filingsPerYear: number;
  renterHouseholds: number;
  ratePer100Renters: number | null;
}

/** Below this many renter households, a few cases move the rate a lot. */
const MIN_RENTERS = 500;
const SHOWN_AT_FIRST = 12;

const { city, county, meta } = evictions;
const byKey = evictions.neighborhoods as Record<string, NeighborhoodFilings>;
const span = `${meta.rateYears[0]} to ${meta.rateYears[meta.rateYears.length - 1]}`;

const rows = NEIGHBORHOODS.flatMap((n) => {
  const f = byKey[n.key];
  if (!f || f.ratePer100Renters === null) return [];
  return [{ key: n.key, name: n.name, ...f, rate: f.ratePer100Renters, ranked: tractFiguresFit(n, '2020') && f.renterHouseholds >= MIN_RENTERS }];
});
const ranked = rows.filter((r) => r.ranked).sort((a, b) => b.rate - a.rate);
const unranked = rows.filter((r) => !r.ranked).sort((a, b) => a.name.localeCompare(b.name));
const mostCases = [...rows].sort((a, b) => b.filingsPerYear - a.filingsPerYear)[0];

const latest = city.years[city.years.length - 1];
const countyLatest = county.years[county.years.length - 1];
const toDate = city.yearToDate;
/** The last four full years, for "has stayed between". */
const recent = city.years.slice(-4);
const hundred = (n: number) => count(Math.round(n / 100) * 100);
/** "mid-December 2026", from the day the source last updated its file. */
const soFar = (() => {
  const [year, month, day] = meta.sourceUpdated.split('-').map(Number);
  const part = day <= 10 ? 'early' : day <= 20 ? 'mid' : 'late';
  const name = new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'long' });
  return `${part === 'mid' ? 'mid-' : `${part} `}${name} ${year}`;
})();

export default function EvictionsSection() {
  const [all, setAll] = useState(false);
  const top = ranked[0];
  return (
    <>
      <p className="topic-urgent">
        <strong>Got an eviction notice?</strong> Don’t ignore it, and don’t miss the court date. Call the Legal Aid Society
        now: <a className="link whitespace-nowrap" href="tel:+15132419400">513-241-9400</a>.
      </p>

      <section className="topic-part">
        <h2 className="heading">How many cases are there?</h2>
        <div className="topic-split">
          <div className="topic-words">
            <p>
              Since {recent[0].year}, landlords have filed between {hundred(Math.min(...recent.map((y) => y.filings)))} and{' '}
              {hundred(Math.max(...recent.map((y) => y.filings)))} cases a year in the city.
              {toDate.filings > latest.filings
                ? ` By ${soFar} there were already ${count(toDate.filings)}, more than in all of ${latest.year}.`
                : ` By ${soFar} there were ${count(toDate.filings)}.`}
            </p>
            <p>
              Every case stays on the county court’s website, even one that was dismissed, where the next landlord can
              find it. The clerk took down cases more than three years old in 2022. The judges ordered them put back,
              and <Out href="https://www.courtnewsohio.gov/cases/2025/SCO/0618/241466.asp">the Ohio Supreme Court agreed</Out> in
              June 2025.
            </p>
            <p className="fine">All of Hamilton County had {count(countyLatest.filings)} cases in {countyLatest.year}.</p>
          </div>
          <Columns title="Eviction cases filed in Cincinnati" unit="Cases" rows={city.years.map((y) => ({ label: String(y.year), value: y.filings }))} />
        </div>
      </section>

      <section className="topic-part">
        <h2 className="heading">Where are they most common?</h2>
        <div className="topic-split">
          <div className="topic-words">
            <p>
              {top.name} has the highest rate: about {Math.round(top.rate)} cases a year for every 100 renter households.
              Across the city it’s about {Math.round(city.ratePer100Renters)}.
            </p>
            <p>
              {mostCases.name} has the most cases, about {hundred(mostCases.filingsPerYear)} a year. It also has the most
              renters.
            </p>
            <p className="fine">
              Neighborhood figures are estimates. Cases are reported by census tract, and some tracts cross neighborhood
              lines. A few large apartment complexes can raise a whole neighborhood’s rate.
            </p>
          </div>
          <div>
            <RankBars
              title={`Cases a year for every 100 renter households, ${span}`}
              rows={(all ? ranked : ranked.slice(0, SHOWN_AT_FIRST)).map((r) => ({
                key: r.key, name: r.name, value: r.rate, display: r.rate.toFixed(1), note: `${count(r.filingsPerYear)} cases`,
              }))}
              max={top.rate}
              line={{ value: city.ratePer100Renters, label: `the whole city, ${city.ratePer100Renters}` }}
            />
            <p style={{ marginTop: 14 }}>
              <button type="button" className="link" onClick={() => setAll(!all)}>
                {all ? 'Show fewer' : `Show all ${ranked.length} neighborhoods we can rank`}
              </button>
            </p>
          </div>
        </div>
        <div style={{ marginTop: 26 }}>
          <Point title={`The ${unranked.length} neighborhoods we don’t rank`}>
            <p>
              These have fewer than {MIN_RENTERS} renter households, or share census tracts with areas where most of the
              tracts’ residents live. Their estimated cases a year: {list(unranked.map((r) => `${r.name} (${r.filingsPerYear})`))}.
            </p>
          </Point>
          <Point title="Why 2020 is missing">
            <p>About 40% of that year’s cases had no usable address, so we can’t say which were in the city.</p>
          </Point>
        </div>
      </section>

      <section className="topic-do">
        <h2>Who can help</h2>
        <p>These groups help with court, rent and a place to go. Call before the court date if you have one.</p>
        <CivicOrgsPanel categories={['housing-eviction']} />
      </section>

      <p className="sources topic-sources">
        Sources: Peter Hepburn and others, <Out href="https://evictionlab.org/eviction-tracking/">Eviction Tracking System: Version 3.0</Out>,
        Princeton University, 2026 (cases filed; updated {fmtDay(meta.sourceUpdated)}). U.S. Census Bureau, {meta.renterSource}{' '}
        (renter households). The neighborhood estimates are ours.
      </p>
    </>
  );
}
