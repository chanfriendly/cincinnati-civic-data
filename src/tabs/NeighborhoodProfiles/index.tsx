/**
 * Neighborhood Profiles — one page per City of Cincinnati statistical
 * neighborhood (the City's 50 SNAs, src/data/neighborhoods.ts).
 *
 * Every section receives the canonical Neighborhood record, so each data
 * source is matched on all of the spellings it uses (see soqlIn). City-wide
 * comparison figures come from the data files themselves, never from
 * hardcoded numbers, and every figure names its source and years.
 *
 * Audit notes (Dec 2026): the earlier version listed 53 names that did not
 * match the City's neighborhoods, filtered the list against a retired crime
 * dataset, compared incomes with a hardcoded "$40,000 city median", showed
 * Avondale-specific text on every page, and opened each page with an
 * unsourced descriptive paragraph that contained factual errors. Those
 * paragraphs were removed rather than corrected: descriptions of a
 * neighborhood's character should come from its residents.
 */

import { useState, useEffect, useMemo } from 'react';
import { fetchSODA, fetchNeighborhoodAcs } from '../../utils/api';
import type { NeighborhoodAcsData } from '../../utils/api';
import { NEIGHBORHOODS, soqlIn, tractShareNote, type Neighborhood } from '../../data/neighborhoods';
import { readRoute, writeRoute } from '../../utils/route';
import { isoDay, soqlDateRange, fmtDay } from '../../utils/soql';
import demographicsData from '../../../public/data/neighborhood_demographics.json';
import lifeExpData from '../../../public/data/neighborhood_life_expectancy.json';
import { Chip, Section, PaintHeadline, Lede, C } from '../../components/ui/DesignAtoms';
import VisitBriefSidebar from './VisitBriefSidebar';
import UnifiedEquitySection from '../RacialEquity/UnifiedEquitySection';
import PublicSafetySection from './PublicSafetySection';
import CityServicesSection from './CityServicesSection';
import DevelopmentSection from './DevelopmentSection';
import FoodSafetySection from './FoodSafetySection';
import HousingInventorySection from './HousingInventorySection';
import TransitEquitySection from './TransitEquitySection';
import HealthOutcomesSection from './HealthOutcomesSection';
import LifeExpectancySection from './LifeExpectancySection';
import SeniorHealthSection from './SeniorHealthSection';
import ExpandedDemographicsSection from './ExpandedDemographicsSection';
import CommunityCouncilSection from './CommunityCouncilSection';
import RecreationCentersSection from './RecreationCentersSection';
import { CivicOrgsPanel } from '../../components/ui';

interface LifeRecord { lifeExpectancy: number; cityLifeExpectancy: number; dataYears: string }
interface DemoRecord {
  totalPopulation?: number; medianAge?: number; under18Pct?: number; over65Pct?: number;
  foreignBornPct?: number; nonEnglishHomePct?: number; bachelorsPlusPct?: number;
  broadbandPct?: number; livingAlonePct?: number; dataYear?: string;
}
const LIFE = lifeExpData as unknown as Record<string, LifeRecord>;
const DEMO = demographicsData as unknown as Record<string, DemoRecord>;

interface NeighborhoodProfilesProps {
  onViewMap?: () => void;
}

function defaultRange(): { start: string; end: string } {
  const end = new Date();
  const start = new Date();
  start.setFullYear(start.getFullYear() - 1);
  const day = (d: Date) => d.toISOString().slice(0, 10);
  return { start: day(start), end: day(end) };
}

function dollarsK(v: number): string {
  // The Census Bureau's top income bracket is $200,000 or more; a median in it is reported as its floor.
  if (v >= 200_000) return '$200k+';
  return `$${Math.round(v / 1000).toLocaleString()}k`;
}

/** How a neighborhood figure compares with the city's, in words. */
function relative(ratio: number): string {
  if (ratio < 0.4) return 'well under half';
  if (ratio < 0.6) return 'about half';
  if (ratio < 0.85) return 'below';
  if (ratio <= 1.15) return 'close to';
  if (ratio < 1.6) return 'above';
  if (ratio < 2.4) return 'about twice';
  return 'more than twice';
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

/** One CSV cell, quoted; text that a spreadsheet would run as a formula is neutralised. */
function csvCell(v: string | number | null | undefined): string {
  if (v == null) return '""';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export default function NeighborhoodProfiles({ onViewMap }: NeighborhoodProfilesProps = {}) {
  // Opened from a link such as #neighborhoods/overtherhine (utils/route.ts)?
  const [key, setKeyState] = useState<string>(() => readRoute().neighborhood ?? NEIGHBORHOODS[0].key);
  const setKey = (k: string) => {
    setKeyState(k);
    writeRoute('neighborhoods', k);
  };
  const nb: Neighborhood = NEIGHBORHOODS.find((n) => n.key === key) ?? NEIGHBORHOODS[0];

  const [startInput, setStartInput] = useState(() => defaultRange().start);
  const [endInput, setEndInput] = useState(() => defaultRange().end);
  const start = isoDay(startInput);
  const end = isoDay(endInput);
  const rangeOk = !!start && !!end && start <= end;
  const range = rangeOk ? { start: start!, end: end! } : defaultRange();

  // ── Census (ACS) figures, with the city's own figures for comparison ────────
  const [acs, setAcs] = useState<NeighborhoodAcsData | null>(null);
  const [acsLoading, setAcsLoading] = useState(true);
  useEffect(() => {
    fetchNeighborhoodAcs()
      .then(setAcs)
      .catch(() => setAcs(null))
      .finally(() => setAcsLoading(false));
  }, []);
  const census = acs?.neighborhoods.get(nb.key) ?? null;
  const city = acs?.city ?? null;
  const vintage = acs?.meta?.vintageLabel?.replace(/^ACS 5-year /, '') ?? null;

  // ── Top 311 requests (for the sidebar and the City Services headline) ──────
  const [topRequests, setTopRequests] = useState<Array<{ label: string; count: number }>>([]);
  const [requestsLoaded, setRequestsLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setRequestsLoaded(false);
    fetchSODA<{ sr_type_desc?: string; n?: string }>('gcej-gmiw', {
      $select: 'sr_type_desc, count(*) as n',
      $where: `${soqlIn('neighborhood', nb)} AND ${soqlDateRange('date_created', range.start, range.end)}`,
      $group: 'sr_type_desc',
      $order: 'n DESC',
      $limit: 5,
    })
      .then(({ data }) => {
        if (cancelled) return;
        setTopRequests(data.map((r) => ({ label: titleCase(r.sr_type_desc ?? 'Unknown'), count: Number(r.n) || 0 })));
      })
      .catch(() => { if (!cancelled) setTopRequests([]); })
      .finally(() => { if (!cancelled) setRequestsLoaded(true); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nb.key, range.start, range.end]);

  const life = LIFE[nb.key];
  const lifeGap = life ? life.lifeExpectancy - life.cityLifeExpectancy : null;
  const demo = DEMO[nb.key];

  // Where the census tracts behind a figure mostly hold residents of other
  // areas (California, Linwood, ...), say so and keep those figures out of the
  // headlines. ACS, CDC PLACES and HMDA use 2020 tracts; life expectancy 2010.
  const acsNote = tractShareNote(nb, '2020');
  const lifeNote = tractShareNote(nb, '2010');
  const censusNote = acsNote ?? lifeNote;

  const income = census?.medianHouseholdIncome ?? null;
  const cityIncome = city?.medianHouseholdIncome ?? null;
  const incomeRatio = income != null && cityIncome ? income / cityIncome : null;

  const demoSentence = useMemo(() => {
    if (!demo?.totalPopulation) return null;
    const pop = Math.round(demo.totalPopulation / 10) * 10;
    const parts = [`About ${pop.toLocaleString()} residents`];
    if (demo.under18Pct != null && demo.over65Pct != null) {
      parts.push(`${Math.round(demo.under18Pct)}% under 18 and ${Math.round(demo.over65Pct)}% 65 or older`);
    }
    return `${parts.join(': ')} (Census estimate${demo.dataYear ? `, ${Number(demo.dataYear) - 4}–${demo.dataYear}` : ''}).`;
  }, [demo]);

  const downloadCSV = () => {
    const rows: [string, string | number | null | undefined][] = [
      ['Neighborhood', nb.name],
      ['City statistical neighborhood (SNA)', nb.sna],
      ['Note', nb.note ?? ''],
      ['Census caveat', censusNote ?? ''],
      ['Population, 2020 Census', nb.population2020],
      [`Population estimate, ACS ${vintage ?? ''}`.trim(), demo?.totalPopulation],
      [`Median household income ($), ACS ${vintage ?? ''}`.trim(), census?.medianHouseholdIncome],
      ['  City of Cincinnati', city?.medianHouseholdIncome],
      ['Median gross rent ($/month)', census?.medianGrossRent],
      ['  City of Cincinnati', city?.medianGrossRent],
      ['Renter households paying 30%+ of income on rent (%)', census?.rentBurdenRate],
      ['  City of Cincinnati', city?.rentBurdenRate],
      ['Renter households paying 50%+ of income on rent (%)', census?.severeRentBurdenRate],
      ['  City of Cincinnati', city?.severeRentBurdenRate],
      ['Homes that are rented (%)', census?.renterShare],
      ['  City of Cincinnati', city?.renterShare],
      ['Poverty rate (%)', census?.povertyRate],
      ['  City of Cincinnati', city?.povertyRate],
      ['Median age', demo?.medianAge],
      ['Under 18 (%)', demo?.under18Pct],
      ['65 or older (%)', demo?.over65Pct],
      ['Born outside the U.S. (%)', demo?.foreignBornPct],
      ['Speak a language other than English at home (%)', demo?.nonEnglishHomePct],
      ["Adults 25+ with a bachelor's degree or higher (%)", demo?.bachelorsPlusPct],
      ['Households with broadband (%)', demo?.broadbandPct],
      [`Life expectancy at birth (years), ${life?.dataYears ?? ''}`.trim(), life?.lifeExpectancy],
      ['  City of Cincinnati', life?.cityLifeExpectancy],
      ['311 requests: dates', `${range.start} to ${range.end}`],
      ...topRequests.map((r, i) => [`311 request type #${i + 1}`, `${r.label} (${r.count})`] as [string, string]),
      ['Sources', 'U.S. Census Bureau (2020 Census; ACS 5-year); CDC USALEEP; City of Cincinnati Open Data (311, gcej-gmiw)'],
    ];
    const csv = rows.map(([k, v]) => `${csvCell(k)},${csvCell(v)}`).join('\r\n');
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${nb.key}_profile.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="px-8 py-2">

      {/* ── Top controls bar ─────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-4 py-5 text-[13px] no-print" style={{ color: C.muted }}>
        <label htmlFor="profile-neighborhood" className="smallcaps">Neighborhood</label>
        <select
          id="profile-neighborhood"
          value={nb.key}
          onChange={(e) => setKey(e.target.value)}
          className="appearance-none pl-3 pr-8 py-1.5 rounded-md font-medium text-[14px] cursor-pointer"
          style={{ background: C.paper, color: C.ink, border: `1px solid ${C.rule}`, fontFamily: 'Newsreader, serif' }}
        >
          {NEIGHBORHOODS.map((n) => (
            <option key={n.key} value={n.key}>{n.name}</option>
          ))}
        </select>

        <span style={{ color: C.rule }}>·</span>

        <label htmlFor="profile-from" className="smallcaps">From</label>
        <input
          id="profile-from"
          type="date"
          value={startInput}
          max={endInput || undefined}
          onChange={(e) => setStartInput(e.target.value)}
          className="px-2 py-1 rounded-md text-[13px]"
          style={{ background: C.paper, border: `1px solid ${C.rule}`, color: C.ink }}
        />
        <label htmlFor="profile-to" className="smallcaps">To</label>
        <input
          id="profile-to"
          type="date"
          value={endInput}
          min={startInput || undefined}
          onChange={(e) => setEndInput(e.target.value)}
          className="px-2 py-1 rounded-md text-[13px]"
          style={{ background: C.paper, border: `1px solid ${C.rule}`, color: C.ink }}
        />
        {!rangeOk && (
          <span className="text-[12px]" style={{ color: C.brick }}>
            Pick a start date on or before the end date. Showing the last 12 months.
          </span>
        )}

        <div className="flex-1" />

        <button onClick={() => window.print()} className="hover:underline" style={{ color: C.river }}>
          Print brief
        </button>
        <button onClick={downloadCSV} className="hover:underline" style={{ color: C.river }}>
          Download summary (CSV)
        </button>
        {onViewMap && (
          <button onClick={onViewMap} className="hover:underline" style={{ color: C.river }}>
            Compare all →
          </button>
        )}
      </div>

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <header className="page-paper rounded-md px-6 pt-8 pb-7 md:px-10 md:pt-10 md:pb-9 mb-8">
        <div className="smallcaps mb-3" style={{ color: C.brick }}>Neighborhood Profile</div>
        <h1
          className="serif font-medium leading-none"
          style={{ fontSize: 'clamp(48px, 7vw, 96px)', letterSpacing: '-0.025em', color: C.ink }}
        >
          {nb.name}<span style={{ color: C.brick }}>.</span>
        </h1>

        <div className={`mt-6 grid gap-8 md:gap-10 items-start ${census && city ? 'md:grid-cols-[1fr_auto]' : ''}`}>
          <div style={{ maxWidth: 760 }}>
            {demoSentence && (
              <p className="serif leading-relaxed" style={{ fontSize: 18, color: C.ink }}>{demoSentence}</p>
            )}
            <p className="serif mt-2" style={{ fontSize: 15, color: C.muted }}>
              One of the City of Cincinnati's 50 statistical neighborhoods
              {nb.sna !== nb.name ? ` (the City's "${nb.sna.replace(/_/g, ' / ')}" area)` : ''}.
              {nb.note ? ` ${nb.note}` : ''}
            </p>
            {censusNote && (
              <p className="mt-3 text-[13px] leading-snug" style={{ color: C.brick }}>{censusNote}</p>
            )}
          </div>

          {census && city && (
            <div className="border-t pt-5 md:border-t-0 md:pt-0 md:border-l md:pl-6 md:min-w-[220px] self-stretch shrink-0 space-y-3" style={{ borderColor: C.rule }}>
              <div className="smallcaps" style={{ color: C.muted }}>Compared with the city</div>
              {[
                { label: 'Median household income', v: census.medianHouseholdIncome, c: city.medianHouseholdIncome, fmt: dollarsK },
                { label: 'Renters paying 30%+ on rent', v: census.rentBurdenRate, c: city.rentBurdenRate, fmt: (x: number) => `${Math.round(x)}%` },
                { label: 'Poverty rate', v: census.povertyRate, c: city.povertyRate, fmt: (x: number) => `${Math.round(x)}%` },
              ].map((row) => (
                <div key={row.label} className="tnum">
                  <div className="text-[11px]" style={{ color: C.muted }}>{row.label}</div>
                  <span className="serif font-medium" style={{ fontSize: 20, color: C.river }}>
                    {row.v != null ? row.fmt(row.v) : '—'}
                  </span>
                  <span className="text-[12px]" style={{ color: C.muted }}> · city {row.c != null ? row.fmt(row.c) : '—'}</span>
                </div>
              ))}
              {vintage && <p className="text-[10px]" style={{ color: C.muted }}>Census ACS 5-year estimates, {vintage}</p>}
            </div>
          )}
        </div>
      </header>

      {/* ── Two-column body: Visit Brief (sticky) + scrolling sections ────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-10 pb-16 items-start">

        <aside className="no-print lg:sticky lg:top-[67px] lg:max-h-[calc(100vh-83px)] lg:overflow-y-auto">
          <VisitBriefSidebar
            neighborhoodKey={nb.key}
            neighborhood={nb.name}
            topRequests={topRequests}
            requestsLoaded={requestsLoaded}
          />
        </aside>

        <article className="min-w-0 space-y-14">

          {/* ── 1. Public Health ──────────────────────────────────────────── */}
          <Section num={1} eyebrow="Public Health">
            <PaintHeadline>
              {life && lifeGap != null && !lifeNote
                ? Math.abs(lifeGap) < 1
                  ? <>In {life.dataYears.replace('-', '–')}, life expectancy here was close to the city average.</>
                  : <>In {life.dataYears.replace('-', '–')}, people born here could expect to live{' '}
                      <span style={{ color: lifeGap < 0 ? C.brick : C.hill }}>
                        {Math.abs(lifeGap).toFixed(1)} years {lifeGap < 0 ? 'less' : 'longer'}
                      </span>{' '}than the city average.</>
                : <>Chronic disease, disability and life expectancy estimates for {nb.name}.</>}
            </PaintHeadline>
            <Lede>
              {life
                ? <>Life expectancy at birth: <Chip tone={lifeGap != null && lifeGap <= -3 ? 'warn' : 'default'}>{life.lifeExpectancy.toFixed(1)} years</Chip>, against <Chip>{life.cityLifeExpectancy.toFixed(1)} years</Chip> for the city.{' '}</>
                : null}
              Research ties differences like these to income, housing, environment and access to care; these
              figures alone can't say which matter most here. Each card below names its source and years.
            </Lede>
            {censusNote && (
              <p className="mt-3 text-[13px] leading-snug" style={{ color: C.brick }}>{censusNote}</p>
            )}
            <div className="mt-8 space-y-6">
              <LifeExpectancySection neighborhood={nb.name} />
              <HealthOutcomesSection neighborhood={nb.name} />
              <SeniorHealthSection neighborhood={nb.name} />
            </div>
          </Section>

          {/* ── 2. Income & Housing ──────────────────────────────────────── */}
          <Section num={2} eyebrow="Income & Housing">
            <PaintHeadline>
              {income != null && cityIncome != null && incomeRatio != null && !acsNote
                ? <>Median household income here is <span style={{ color: C.river }}>{dollarsK(income)}</span>,{' '}
                    {relative(incomeRatio)} the city median of {dollarsK(cityIncome)}.</>
                : <>Census income, rent and housing figures for {nb.name}.</>}
            </PaintHeadline>
            <Lede>
              A household is "rent-burdened" when it pays 30% or more of its income for rent and utilities, the
              federal standard for housing that is not affordable. These are Census survey estimates
              {vintage ? ` for ${vintage}` : ''}; for small neighborhoods the margins of error are wide.
            </Lede>
            {acsNote && (
              <p className="mt-3 text-[13px] leading-snug" style={{ color: C.brick }}>{acsNote}</p>
            )}
            <div className="mt-8 space-y-6">
              <div className="page-paper rounded-md p-6">
                <div className="smallcaps mb-4" style={{ color: C.muted }}>
                  Census ACS 5-year estimates{vintage ? `, ${vintage}` : ''}
                </div>
                {acsLoading ? (
                  <div className="text-[13px]" style={{ color: C.muted }}>Loading…</div>
                ) : !census ? (
                  <div className="text-[13px]" style={{ color: C.muted }}>No Census estimates for this neighborhood.</div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    {[
                      { label: 'Median household income', v: census.medianHouseholdIncome, c: city?.medianHouseholdIncome, fmt: dollarsK },
                      { label: 'Median rent', v: census.medianGrossRent, c: city?.medianGrossRent, fmt: (x: number) => `$${Math.round(x).toLocaleString()}/mo` },
                      { label: 'Renters paying 30%+', v: census.rentBurdenRate, c: city?.rentBurdenRate, fmt: (x: number) => `${Math.round(x)}%` },
                    ].map((row) => (
                      <div key={row.label}>
                        <div className="smallcaps mb-1.5" style={{ color: C.muted }}>{row.label}</div>
                        <div className="serif tnum font-medium" style={{ fontSize: 28, color: C.ink }}>
                          {row.v != null ? row.fmt(row.v) : '—'}
                        </div>
                        <div className="text-[11px] tnum" style={{ color: C.muted }}>City: {row.c != null ? row.fmt(row.c) : '—'}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <UnifiedEquitySection neighborhood={nb.name} />
              <ExpandedDemographicsSection neighborhood={nb.name} />
              <HousingInventorySection neighborhood={nb.name} />
            </div>
          </Section>

          {/* ── 3. Public Safety ─────────────────────────────────────────── */}
          <Section num={3} eyebrow="Public Safety">
            <PaintHeadline>Reported crime and fire & EMS calls, per resident and next to the city's rates.</PaintHeadline>
            <Lede>
              Offenses reported to police and calls answered by the fire department for the dates you pick. The
              notes under the figures explain what these counts can and cannot tell you.
            </Lede>
            <div className="mt-8">
              <PublicSafetySection nb={nb} startDate={range.start} endDate={range.end} />
            </div>
          </Section>

          {/* ── 4. City Services ─────────────────────────────────────────── */}
          <Section num={4} eyebrow="City Services (311)">
            <PaintHeadline>
              {topRequests.length > 0
                ? <>The most common 311 request here was <span style={{ color: C.river }}>{topRequests[0].label.toLowerCase()}</span>.</>
                : <>311 service requests and how long they took to close.</>}
            </PaintHeadline>
            <Lede>
              311 is the City's line for non-emergency problems such as missed trash pickups, potholes, tall grass
              and building complaints. {fmtDay(range.start)} – {fmtDay(range.end)}.
            </Lede>
            <div className="mt-8">
              <CityServicesSection nb={nb} startDate={range.start} endDate={range.end} />
            </div>
          </Section>

          {/* ── 5. Transportation ────────────────────────────────────────── */}
          <Section num={5} eyebrow="Transportation">
            <PaintHeadline>How close residents live to a bus stop, and to frequent service.</PaintHeadline>
            <Lede>
              Walking distance is measured from where people live (2020 Census blocks) to Metro stops; frequency
              comes from Metro's published weekday schedule.
            </Lede>
            <div className="mt-8">
              <TransitEquitySection neighborhood={nb.name} />
            </div>
          </Section>

          {/* ── 6. Development ───────────────────────────────────────────── */}
          <Section num={6} eyebrow="Development & Land Use">
            <PaintHeadline>Building permits, tax abatements and private-lot clean-ups.</PaintHeadline>
            <Lede>
              These show building activity and property upkeep for the dates you pick. They don't show who
              benefits or whether residents are being pushed out; the Displacement tab looks at that question
              with other data.
            </Lede>
            <div className="mt-8">
              <DevelopmentSection nb={nb} startDate={range.start} endDate={range.end} />
            </div>
          </Section>

          {/* ── 7. Food Safety ───────────────────────────────────────────── */}
          <Section num={7} eyebrow="Food Safety">
            <PaintHeadline>Health Department inspections of restaurants, groceries and other food businesses.</PaintHeadline>
            <Lede>Each business is shown with the result of its most recent inspection in the dates you pick.</Lede>
            <div className="mt-8">
              <FoodSafetySection nb={nb} startDate={range.start} endDate={range.end} />
            </div>
          </Section>

          {/* ── 8. Community & Civic ─────────────────────────────────────── */}
          <Section num={8} eyebrow="Community & Civic">
            <PaintHeadline>Community councils and recreation centers.</PaintHeadline>
            <Lede>
              Community councils are volunteer neighborhood groups the City recognizes and consults; people who
              live, work or own property in a neighborhood can usually join. Recreation centers are run by the
              Cincinnati Recreation Commission.
            </Lede>
            <div className="mt-8 space-y-6">
              <CommunityCouncilSection neighborhood={nb.name} />
              <RecreationCentersSection neighborhood={nb.name} />
            </div>
          </Section>

          {/* ── 9. Organizations ─────────────────────────────────────────── */}
          <Section num={9} eyebrow="Resources & Organizations">
            <PaintHeadline>Local organizations that work on these issues.</PaintHeadline>
            <Lede>
              A hand-picked, city-wide list. Contact details were last checked in April 2026; confirm them on each
              organization's website.
            </Lede>
            <div className="mt-8 page-paper rounded-md p-6">
              <CivicOrgsPanel compact intro="Organizations that serve residents across Cincinnati." />
            </div>
          </Section>

          <p className="serif italic text-[12px] pt-6 mt-8" style={{ color: C.muted, borderTop: `1px solid ${C.rule}` }}>
            Sources: City of Cincinnati Open Data (311 requests, reported crime, fire & EMS incidents, building
            permits, residential tax abatements, Private Lot Abatement Program cases, food inspections, community
            council directory, 2025 Community Perceptions Survey); Cincinnati Recreation Commission; U.S. Census
            Bureau (2020 Census and American Community Survey 5-year estimates{vintage ? `, ${vintage}` : ''});
            CDC PLACES; CDC/NCHS U.S. Small-Area Life Expectancy Estimates (USALEEP); Greater Cincinnati Water
            Works lead service line records; Metro (SORTA) schedule data; HUD assisted-housing data; HRSA and
            OpenStreetMap health facility locations. Each card names its own source and dates.
          </p>
        </article>
      </div>
    </div>
  );
}
