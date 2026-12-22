/**
 * EvictionsSection — eviction cases filed, by neighborhood (Housing Justice).
 *
 * Data: public/data/neighborhood_evictions.json, written by
 * scripts/build_evictions.py from a file downloaded by hand from the Eviction
 * Lab. Filings by census tract are split between neighborhoods by where
 * residents live, so neighborhood figures are estimates.
 *
 * Neighborhoods whose census tracts mostly hold other people, and those with
 * few renters, are listed but not ranked. Never show landlords, buildings or
 * tenants here: the source has none, and a filing is not a finding.
 */

import React, { useState } from 'react';
import CivicOrgsPanel from '../../components/ui/CivicOrgsPanel';
import { C, Chip, Lede, PaintHeadline, Section, Span } from '../../components/ui/DesignAtoms';
import { NEIGHBORHOODS, tractFiguresFit } from '../../data/neighborhoods';
import { fmtDay } from '../../utils/soql';
import evictions from '../../../public/data/neighborhood_evictions.json';
import { Columns } from '../Citywide/charts';

interface NeighborhoodFilings {
  filingsPerYear: number;
  renterHouseholds: number;
  ratePer100Renters: number | null;
}

/** Below this many renter households, a few cases move the rate a lot. */
const MIN_RENTERS = 500;
const SHOWN_AT_FIRST = 10;

const { city, county, meta } = evictions;
const byKey = evictions.neighborhoods as Record<string, NeighborhoodFilings>;
const span = `${meta.rateYears[0]}–${meta.rateYears[meta.rateYears.length - 1]}`;

const rows = NEIGHBORHOODS.flatMap(n => {
  const f = byKey[n.key];
  if (!f || f.ratePer100Renters === null) return [];
  return [{ key: n.key, name: n.name, ...f, rate: f.ratePer100Renters, ranked: tractFiguresFit(n, '2020') && f.renterHouseholds >= MIN_RENTERS }];
});
const ranked = rows.filter(r => r.ranked).sort((a, b) => b.rate - a.rate);
const unranked = rows.filter(r => !r.ranked).sort((a, b) => a.name.localeCompare(b.name));
const mostCases = [...rows].sort((a, b) => b.filingsPerYear - a.filingsPerYear)[0];

const EvictionsSection: React.FC = () => {
  const [showAll, setShowAll] = useState(false);
  const top = ranked[0];
  const latestYear = city.years[city.years.length - 1];
  const countyLatest = county.years[county.years.length - 1];
  const shown = showAll ? ranked : ranked.slice(0, SHOWN_AT_FIRST);

  return (
    <div className="page-paper rounded-md px-5 sm:px-8 py-8 space-y-12">
      <Section num={1} eyebrow="Eviction cases filed">
        <PaintHeadline>
          Each year, landlords file about <Span color={C.brick}>{Math.round(city.ratePer100Renters)} eviction cases</Span> for
          every 100 renter households in Cincinnati.
        </PaintHeadline>
        <Lede>
          That was about <Chip tone="warn">{city.filingsPerYear.toLocaleString()} cases a year</Chip> in {span}. A filing
          starts a court case. It does not always end with someone losing their home, but the case can stay on a tenant&rsquo;s
          record.
        </Lede>
        <div className="mt-8" style={{ maxWidth: 620 }}>
          <Columns
            title="Eviction cases filed in Cincinnati" unit="Cases"
            rows={city.years.map(y => ({ label: String(y.year), value: y.filings }))}
          />
          <p className="text-xs leading-relaxed mt-3" style={{ color: C.muted }}>
            Hamilton County as a whole had {countyLatest.filings.toLocaleString()} cases in {countyLatest.year}. From January
            to mid-December {city.yearToDate.year}, the city already had about {city.yearToDate.filings.toLocaleString()},
            compared with {latestYear.filings.toLocaleString()} in all of {latestYear.year}.
          </p>
        </div>
      </Section>

      <Section num={2} eyebrow="By neighborhood">
        <PaintHeadline>
          {top.name} has the highest rate: <Span color={C.brick}>about {Math.round(top.rate)} cases a year</Span> for every
          100 renter households.
        </PaintHeadline>
        <Lede>
          {mostCases.name} has the most cases, about {mostCases.filingsPerYear.toLocaleString()} a year. It also has the
          most renter households. The rate shows how common filings are where you live.
        </Lede>

        <p className="smallcaps mt-8 mb-3" style={{ color: C.muted }}>
          Cases a year for every 100 renter households, {span}
        </p>
        <ol className="space-y-2.5" style={{ maxWidth: 760 }}>
          {shown.map(r => (
            <li key={r.key} className="grid items-center gap-x-3 gap-y-1 grid-cols-[1fr_auto] sm:grid-cols-[180px_1fr_120px]">
              <span className="text-[13px] leading-tight" style={{ color: C.ink }}>{r.name}</span>
              <span className="relative h-2.5 rounded-sm order-last col-span-2 sm:order-none sm:col-span-1" style={{ background: C.rule }}>
                <span className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${(r.rate / top.rate) * 100}%`, background: C.river }} />
                <span aria-hidden="true" className="absolute" style={{ left: `${(city.ratePer100Renters / top.rate) * 100}%`, top: -3, bottom: -3, width: 2, background: C.ink }} />
              </span>
              <span className="text-right whitespace-nowrap">
                <span className="serif tnum font-medium" style={{ fontSize: 17, color: C.ink }}>{r.rate.toFixed(1)}</span>
                <span className="text-[11px] tnum ml-2" style={{ color: C.muted }}>{r.filingsPerYear.toLocaleString()} cases</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="text-xs mt-3" style={{ color: C.muted }}>Black line: the city as a whole, {city.ratePer100Renters}.</p>
        <button
          type="button"
          onClick={() => setShowAll(v => !v)}
          className="mt-4 text-[13px] font-medium underline underline-offset-2"
          style={{ color: C.riverDeep }}
        >
          {showAll ? 'Show fewer neighborhoods' : `Show all ${ranked.length} ranked neighborhoods`}
        </button>

        {showAll && (
          <p className="text-[13px] leading-relaxed mt-5" style={{ color: C.ink, maxWidth: 760 }}>
            <strong>Not ranked, with estimated cases a year:</strong>{' '}
            {unranked.map(r => `${r.name} (${r.filingsPerYear})`).join(', ')}. These have fewer than {MIN_RENTERS} renter
            households, or share census tracts with areas where most of the tracts&rsquo; residents live.
          </p>
        )}

        <div className="mt-8 rounded-md p-5 text-[13px] leading-relaxed" style={{ background: C.limestone, color: C.ink, maxWidth: 760 }}>
          <p className="font-semibold mb-2">How to read these numbers</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Neighborhood figures are estimates. Cases are reported by census tract, and some tracts cross neighborhood lines.</li>
            <li>One household can face more than one case in a year, so this is not the share of renters who were taken to court.</li>
            <li>
              The numbers do not show why a case was filed or who filed it. A few large apartment complexes can raise a whole
              neighborhood&rsquo;s rate.
            </li>
            <li>2020 is left out because about 40% of that year&rsquo;s cases had no usable address.</li>
          </ul>
        </div>
      </Section>

      <section>
        <h3 className="serif font-medium mb-2" style={{ fontSize: 20, color: C.ink }}>If you get an eviction notice</h3>
        <p className="text-[14px] leading-relaxed mb-4" style={{ color: C.ink, maxWidth: 700 }}>
          Do not ignore it, and do not miss the court date. Call the Legal Aid Society as soon as you can:{' '}
          <a href="tel:+15132419400" className="underline underline-offset-2 whitespace-nowrap">513-241-9400</a>.
        </p>
        <CivicOrgsPanel categories={['housing-eviction']} />
      </section>

      <p className="serif italic text-[12px] leading-relaxed pt-6" style={{ color: C.muted, borderTop: `1px solid ${C.rule}` }}>
        Sources: Peter Hepburn et al.,{' '}
        <a href="https://evictionlab.org/eviction-tracking/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Eviction Tracking System: Version 3.0</a>,
        Princeton University, 2026 (cases filed; updated {fmtDay(meta.sourceUpdated)}). U.S. Census Bureau, {meta.renterSource}{' '}
        (renter households). Neighborhood estimates are this site&rsquo;s.
      </p>
    </div>
  );
};

export default EvictionsSection;
