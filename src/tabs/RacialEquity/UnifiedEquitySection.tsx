/**
 * UnifiedEquitySection — Combined racial equity + mortgage lending panel.
 *
 * Merges RacialEquitySection (ACS) and MortgageLendingSection (HMDA) into one
 * component with three selectable views:
 *   A) Compare groups — each group's actual value on one shared scale per
 *                        measure, with all residents of the neighborhood and the
 *                        city as reference lines. No group is the zero line and
 *                        no color says "worse" (Urban Institute, Do No Harm Guide).
 *   B) Profile Grid   — compact 4×4 matrix (groups × metrics), values only
 *   C) Side by side   — the four measures together, with the Urban League's
 *                        Black–White gap figures in text
 *
 * Terminology: "White Non-Hispanic (White NH)" on first prose use, then "White NH".
 * This follows AP Style / CFPB HMDA conventions.
 *
 * TRANSPLANT NOTE: Same pattern as Section.tsx — wrap in a tab shell and wire
 * into App.tsx to promote this to its own tab.
 *
 * Data sources:
 *   ACS:  public/data/neighborhood_racial_equity.json  (build_racial_equity.py)
 *   HMDA: public/data/neighborhood_hmda.json           (build_hmda.py)
 */

import { useState, useEffect, useMemo } from 'react';
import {
  fetchNeighborhoodAcs,
  fetchNeighborhoodRacialEquityStats,
  fetchNeighborhoodHMDAStats,
  stripNeighborhoodName,
} from '../../utils/api';
import type { NeighborhoodRacialEquityStats, NeighborhoodHMDAStats } from '../../types';
import type { NeighborhoodCensusStats, CityCensusStats } from '../../utils/api';
import { DataCard } from '../../components/ui';
import { getNeighborhood, tractShareNote } from '../../data/neighborhoods';
import { C } from '../../components/ui/DesignAtoms';

// ── Constants ─────────────────────────────────────────────────────────────────

/** Journalistic first-use form (AP Style). Subsequent uses: "White NH". */
const WHITE_NH_FULL = 'White Non-Hispanic (White NH)';

interface GroupData {
  key: 'black' | 'white' | 'asian' | 'hispanic';
  /** Short label used in charts and compact contexts. */
  shortLabel: string;
  color: string;
  income: number | null;
  poverty: number | null;
  homeownership: number | null;
  mortgageApproval: number | null;
  mortgageTotal: number | null;
  popPct: number | null;
}

const GROUP_CONFIG: Pick<GroupData, 'key' | 'shortLabel' | 'color'>[] = [
  { key: 'black',    shortLabel: 'Black',    color: C.riverDeep },
  { key: 'white',    shortLabel: 'White NH', color: C.hill },
  { key: 'asian',    shortLabel: 'Asian',    color: C.river },
  { key: 'hispanic', shortLabel: 'Hispanic', color: C.muted },
];

// ── Data assembly ─────────────────────────────────────────────────────────────

function buildGroups(
  acs: NeighborhoodRacialEquityStats,
  hmda: NeighborhoodHMDAStats | null
): GroupData[] {
  const total = acs.totalPop ?? 1;
  return GROUP_CONFIG.map(cfg => {
    const k = cfg.key;
    const popField = { black: acs.popBlack, white: acs.popWhiteNH, asian: acs.popAsian, hispanic: acs.popHispanic }[k];
    return {
      ...cfg,
      income:          { black: acs.medIncomeBlack,     white: acs.medIncomeWhiteNH,    asian: acs.medIncomeAsian,    hispanic: acs.medIncomeHispanic    }[k] ?? null,
      poverty:         { black: acs.povertyRateBlack,   white: acs.povertyRateWhiteNH,  asian: acs.povertyRateAsian,  hispanic: acs.povertyRateHispanic  }[k] ?? null,
      homeownership:   { black: acs.homeownerRateBlack, white: acs.homeownerRateWhiteNH, asian: acs.homeownerRateAsian, hispanic: acs.homeownerRateHispanic }[k] ?? null,
      mortgageApproval: hmda ? (hmda[k]?.approvalRate ?? null) : null,
      mortgageTotal:    hmda ? (hmda[k]?.total ?? null) : null,
      popPct: popField != null && total > 0 ? Math.round((popField / total) * 1000) / 10 : null,
    };
  });
}

// ── Formatters ────────────────────────────────────────────────────────────────

const fmtIncome = (v: number | null) => v == null ? '—' : `$${(v / 1000).toFixed(0)}k`;
const fmtPct    = (v: number | null) => v == null ? '—' : `${v.toFixed(1)}%`;

// ── View A: Compare groups ────────────────────────────────────────────────────
// One shared scale per measure. Each group is a dot at its actual value; thin
// lines mark all residents of the neighborhood and the whole city. Colors only
// identify groups, so nothing is painted as a verdict on a group of people.

/** Figures for all residents, used as reference lines. */
interface RefFigures { income: number | null; poverty: number | null; homeownership: number | null; }

interface CompareMetric {
  key: string;
  label: string;
  note: string;
  value: (g: GroupData) => number | null;
  ref: (r: RefFigures) => number | null;
  fmt: (v: number | null) => string;
  /** Upper end of the scale before looking at the data. */
  floorMax: number;
  step: number;
}

const COMPARE_METRICS: CompareMetric[] = [
  { key: 'income', label: 'Median household income', note: '', value: g => g.income, ref: r => r.income,
    fmt: fmtIncome, floorMax: 100000, step: 25000 },
  { key: 'poverty', label: 'Poverty rate', note: 'Share of people below the federal poverty line', value: g => g.poverty, ref: r => r.poverty,
    fmt: fmtPct, floorMax: 40, step: 10 },
  { key: 'homeownership', label: 'Homeownership rate', note: 'Share of households that own their home', value: g => g.homeownership, ref: r => r.homeownership,
    fmt: fmtPct, floorMax: 100, step: 25 },
  { key: 'mortgage', label: 'Mortgage approval rate', note: 'Applications approved (HMDA)', value: g => g.mortgageApproval, ref: () => null,
    fmt: fmtPct, floorMax: 100, step: 25 },
];

function CompareView({ groups, here, city, acsYears, hmdaYear }: {
  groups: GroupData[]; here: RefFigures; city: RefFigures; acsYears: string; hmdaYear: string;
}) {
  const white = groups.find(g => g.key === 'white');
  const black = groups.find(g => g.key === 'black');
  const cents = white?.income && black?.income ? Math.round(black.income / white.income * 100) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: C.muted }}>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-0 h-3.5" style={{ borderLeft: `2px solid ${C.ink}` }} /> All residents of this neighborhood
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-0 h-3.5" style={{ borderLeft: `2px dashed ${C.muted}` }} /> Citywide
        </span>
      </div>

      {COMPARE_METRICS.map(m => {
        const vals = groups.map(m.value);
        if (vals.every(v => v == null)) return null;
        const refHere = m.ref(here);
        const refCity = m.ref(city);
        const top = Math.max(m.floorMax, ...[...vals, refHere, refCity].filter((v): v is number => v != null));
        const max = Math.ceil(top / m.step) * m.step;
        const pos = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
        const ticks = Array.from({ length: Math.round(max / m.step) + 1 }, (_, i) => i * m.step);
        const year = m.key === 'mortgage' ? `HMDA ${hmdaYear}` : `ACS ${acsYears}`;

        return (
          <figure key={m.key} className="m-0">
            <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 mb-1.5">
              <span className="text-sm font-semibold" style={{ color: C.ink }}>{m.label}</span>
              <span className="text-xs" style={{ color: C.muted }}>
                {m.note ? `${m.note} · ` : ''}{year}
                {refHere != null && ` · this neighborhood ${m.fmt(refHere)}`}
                {refCity != null && ` · city ${m.fmt(refCity)}`}
              </span>
            </figcaption>
            <div className="relative" role="list" aria-label={m.label}>
              {groups.map(g => {
                const v = m.value(g);
                return (
                  <div key={g.key} role="listitem" className="grid items-center gap-2 h-7"
                       style={{ gridTemplateColumns: '68px minmax(0,1fr) 52px' }}
                       aria-label={`${g.shortLabel}: ${v == null ? 'too few to estimate' : m.fmt(v)}`}>
                    <span className="text-xs text-right" style={{ color: C.ink }}>{g.shortLabel}</span>
                    <span className="relative h-full block">
                      <span className="absolute left-0 right-0 top-1/2 h-px" style={{ background: C.rule }} />
                      {refHere != null && <span className="absolute top-0 bottom-0" style={{ left: pos(refHere), borderLeft: `2px solid ${C.ink}`, opacity: 0.55 }} />}
                      {refCity != null && <span className="absolute top-0 bottom-0" style={{ left: pos(refCity), borderLeft: `2px dashed ${C.muted}` }} />}
                      {v != null && (
                        <span className="absolute top-1/2 w-3.5 h-3.5 rounded-full"
                              style={{ left: pos(v), transform: 'translate(-50%,-50%)', background: g.color, boxShadow: `0 0 0 2px ${C.paper}` }} />
                      )}
                    </span>
                    <span className="text-xs font-semibold tabular-nums" style={{ color: v == null ? C.muted : C.ink }}>
                      {v == null ? '—' : m.fmt(v)}
                    </span>
                  </div>
                );
              })}
              {/* Scale */}
              <div className="grid gap-2" style={{ gridTemplateColumns: '68px minmax(0,1fr) 52px' }}>
                <span />
                <span className="relative block h-4 text-[11px]" style={{ color: C.muted }}>
                  {ticks.map((t, i) => (
                    <span key={t} className="absolute top-0"
                          style={{ left: pos(t), transform: i === 0 ? 'none' : i === ticks.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}>
                      {m.key === 'income' ? (t === 0 ? '$0' : `$${t / 1000}k`) : `${t}%`}
                    </span>
                  ))}
                </span>
                <span />
              </div>
            </div>
          </figure>
        );
      })}

      {cents != null && (
        <p className="text-sm leading-relaxed" style={{ color: C.ink }}>
          The median income of Black households here is <strong>{cents}¢ for every $1</strong> of
          the median for {WHITE_NH_FULL} households, the measure the Urban League's{' '}
          <i>State of Black Cincinnati</i> uses.
        </p>
      )}
    </div>
  );
}

// ── View B: Profile Grid ──────────────────────────────────────────────────────
// 4×4 matrix: groups (columns) × metrics (rows).
// Cell shading = relative performance within each metric's range.

function ProfileGrid({ groups, hmdaSource, acsYears, hmdaYear }: { groups: GroupData[]; hmdaSource: string | null; acsYears: string; hmdaYear: string }) {
  const rows: { label: string; note: string; getValue: (g: GroupData) => number | null; fmt: (v: number | null) => string; max: number }[] = [
    { label: 'Median Income',      note: `ACS ${acsYears}`, getValue: g => g.income,         fmt: fmtIncome, max: 120000 },
    { label: 'Poverty Rate',       note: `ACS ${acsYears}`, getValue: g => g.poverty,         fmt: fmtPct,    max: 60 },
    { label: 'Homeownership',      note: `ACS ${acsYears}`, getValue: g => g.homeownership,   fmt: fmtPct,    max: 100 },
    { label: 'Mortgage Approval',  note: `HMDA ${hmdaYear}`, getValue: g => g.mortgageApproval, fmt: fmtPct,  max: 100 },
  ];

  return (
    <div>
      <p className="text-xs mb-3" style={{ color: C.muted }}>
        Scan across a row to compare groups on one metric.
        Scan down a column to see a group's full economic profile.
        Values are each group's own figures; no group is used as the baseline.
      </p>
      <p className="sm:hidden text-[11px] mb-2" style={{ color: C.muted }}>Swipe sideways to see every group.</p>

      {/* Five columns need about 430px: scroll sideways inside the card on phones. */}
      <div className="overflow-x-auto">
      <div className="min-w-[430px]">
      {/* Column headers */}
      <div className="grid gap-1.5 mb-1" style={{ gridTemplateColumns: '110px repeat(4, 1fr)' }}>
        <div />
        {groups.map(g => (
          <div key={g.key} className="text-center">
            <div className="text-xs font-semibold pb-1 border-b-2" style={{ color: g.color, borderColor: g.color }}>
              {g.shortLabel}
            </div>
            {g.popPct != null && (
              <div className="text-xs mt-1" style={{ color: C.muted }}>{g.popPct}% of pop.</div>
            )}
          </div>
        ))}
      </div>

      {/* Metric rows */}
      <div className="space-y-1.5 mt-2">
        {rows.map(row => {
          return (
            <div key={row.label} className="grid gap-1.5 items-center" style={{ gridTemplateColumns: '110px repeat(4, 1fr)' }}>
              {/* Row label */}
              <div className="pr-2">
                <div className="text-xs font-semibold leading-tight" style={{ color: C.ink }}>{row.label}</div>
                <div className="text-xs" style={{ color: C.muted }}>{row.note}</div>
              </div>
              {/* Cells */}
              {groups.map(g => {
                const val = row.getValue(g);
                const relPct = val != null ? Math.min(100, Math.round((val / row.max) * 100)) : 0;

                return (
                  <div key={g.key} className="rounded-md p-2 text-center"
                       style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
                    <div className="text-sm font-bold" style={{ color: C.ink }}>
                      {row.fmt(val)}
                    </div>
                    {/* Mini bar */}
                    <div className="h-1 rounded mt-1.5 overflow-hidden" style={{ background: C.rule }}>
                      <div className="h-full rounded" style={{ width: `${relPct}%`, background: g.color, opacity: 0.7 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      </div>
      </div>

      {hmdaSource === 'county_fallback' && (
        <p className="text-xs rounded-md p-2 mt-3" style={{ color: C.ochre, background: C.brickLight, border: '1px solid #e6c5b2' }}>
          Mortgage figures here are Hamilton County averages: too few applications in this neighborhood.
        </p>
      )}
    </div>
  );
}

// ── View C: Opportunity Chain ─────────────────────────────────────────────────
// Income/Poverty → Homeownership → Mortgage Approval as linked stages.
// Emphasizes how disadvantage at each stage feeds into the next.

function ChainBar({ groups, getValue, fmt, max }: {
  groups: GroupData[];
  getValue: (g: GroupData) => number | null;
  fmt: (v: number | null) => string;
  max: number;
}) {
  return (
    <div className="space-y-1.5">
      {groups.map(g => {
        const val = getValue(g);
        const pct = val != null ? Math.round((val / max) * 100) : 0;
        return (
          <div key={g.key} className="flex items-center gap-2">
            <div className="text-xs flex-shrink-0" style={{ width: 56, textAlign: 'right', color: C.muted }}>{g.shortLabel}</div>
            <div className="flex-1 h-3 rounded overflow-hidden" style={{ background: C.limestone }}>
              <div className="h-full rounded" style={{ width: `${pct}%`, background: g.color, opacity: 0.85 }} />
            </div>
            <div className="text-xs font-semibold flex-shrink-0" style={{ width: 38, color: g.color }}>{fmt(val)}</div>
          </div>
        );
      })}
    </div>
  );
}

function OpportunityChain({ groups, hmdaYear }: { groups: GroupData[]; hmdaYear: string }) {
  const white = groups.find(g => g.key === 'white')!;
  const black = groups.find(g => g.key === 'black')!;

  const incomeGap = (white.income != null && black.income != null && white.income > 0)
    ? Math.round(black.income / white.income * 100) : null;
  const hoGap = (white.homeownership != null && black.homeownership != null)
    ? +(white.homeownership - black.homeownership).toFixed(1) : null;
  const mortGap = (white.mortgageApproval != null && black.mortgageApproval != null)
    ? +(white.mortgageApproval - black.mortgageApproval).toFixed(1) : null;

  return (
    <div>
      {/* Headline */}
      <div className="rounded-md p-4 mb-5" style={{ background: C.ink, color: C.paper }}>
        <div className="text-xs uppercase tracking-wide mb-1" style={{ color: C.muted }}>In this neighborhood</div>
        <p className="text-sm font-medium leading-snug">
          {incomeGap != null
            ? <>The median income of Black households is <span className="text-yellow-300 font-bold">{incomeGap}¢ for every $1</span> of the median for {WHITE_NH_FULL} households.</>
            : <>Too few households in one or both groups to compare incomes.</>
          }
          {mortGap != null && (
            <> Mortgage applications from Black applicants were approved at a rate{' '}
              <span className="text-yellow-300 font-bold">{Math.abs(mortGap).toFixed(1)} points {mortGap >= 0 ? 'lower' : 'higher'}</span>{' '}
              than applications from White applicants ({hmdaYear}).</>
          )}
        </p>
      </div>

      {/* Three-stage chain */}
      <div className="grid grid-cols-3 gap-0 items-stretch">

        {/* Stage 1: Income */}
        <div className="rounded-l-md p-4" style={{ border: `1px solid ${C.rule}` }}>
          <div className="text-sm font-bold mb-3" style={{ color: C.ink }}>Income</div>
          <ChainBar groups={groups} getValue={g => g.income} fmt={fmtIncome} max={130000} />
          <div className="mt-3 pt-3" style={{ borderTop: `1px solid ${C.rule}` }}>
            <div className="text-xs mb-1.5" style={{ color: C.muted }}>Poverty rate</div>
            <ChainBar groups={groups} getValue={g => g.poverty} fmt={fmtPct} max={70} />
          </div>
        </div>

        {/* Arrow + Stage 2 label */}
        <div className="flex items-stretch">
          <div className="flex items-center justify-center w-4 flex-shrink-0">

          </div>
          <div className="flex-1 p-4" style={{ borderTop: `1px solid ${C.rule}`, borderBottom: `1px solid ${C.rule}` }}>
            <div className="text-sm font-bold mb-3" style={{ color: C.ink }}>Homeownership</div>
            <ChainBar groups={groups} getValue={g => g.homeownership} fmt={fmtPct} max={90} />
            <p className="text-xs mt-3" style={{ color: C.muted }}>
              Home equity is the largest source of wealth for most U.S. families.
            </p>
          </div>
          <div className="flex items-center justify-center w-4 flex-shrink-0">

          </div>
        </div>

        {/* Stage 3: Mortgage */}
        <div className="rounded-r-md p-4" style={{ border: `1px solid ${C.rule}` }}>
          <div className="text-sm font-bold mb-3" style={{ color: C.ink }}>Mortgage approval</div>
          {black.mortgageApproval != null
            ? <ChainBar groups={groups} getValue={g => g.mortgageApproval} fmt={fmtPct} max={100} />
            : <p className="text-xs italic" style={{ color: C.muted }}>Too few applications here to show approval rates.</p>
          }
          <p className="text-xs mt-3" style={{ color: C.muted }}>HMDA {hmdaYear}, all loan purposes.</p>
        </div>

      </div>

      {/* Gap summary stats */}
      <div className="grid grid-cols-3 gap-1.5 mt-3">
        {[
          { label: 'Median household income', value: incomeGap != null ? `${incomeGap}¢ per $1` : '—', note: 'Black vs. White NH households' },
          { label: 'Homeownership gap', value: hoGap != null ? `${hoGap > 0 ? '+' : ''}${hoGap}pp` : '—', note: 'White NH minus Black' },
          { label: 'Mortgage approval gap', value: mortGap != null ? `${mortGap.toFixed(1)}pp` : '—', note: 'White minus Black applicants' },
        ].map(stat => (
          <div key={stat.label} className="rounded-md p-3 text-center" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
            <div className="text-lg font-bold" style={{ color: C.ink }}>{stat.value}</div>
            <div className="text-xs mt-0.5" style={{ color: C.muted }}>{stat.label}</div>
            <div className="text-xs" style={{ color: C.muted }}>{stat.note}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** All-resident figures for the reference lines (homeownership = 100 − renter share). */
function refFigures(s: { medianHouseholdIncome: number | null; povertyRate: number | null; renterShare: number | null } | null): RefFigures {
  return {
    income: s?.medianHouseholdIncome ?? null,
    poverty: s?.povertyRate ?? null,
    homeownership: s?.renterShare != null ? +(100 - s.renterShare).toFixed(1) : null,
  };
}

// ── Main export ───────────────────────────────────────────────────────────────

interface UnifiedEquitySectionProps {
  neighborhood: string;
}

type ViewMode = 'compare' | 'grid' | 'chain';

const VIEWS: { id: ViewMode; label: string; desc: string }[] = [
  { id: 'compare', label: 'Compare groups', desc: 'Each group\'s own figure on one scale, with lines for all residents of this neighborhood and for the whole city.' },
  { id: 'grid',  label: 'Full breakdown', desc: 'Side-by-side grid of all four metrics across all racial groups — scan across a row to compare groups, or down a column to see one group\'s full profile.' },
  { id: 'chain', label: 'Side by side', desc: 'Income, poverty, homeownership and mortgage approval for each group in one view. These are separate measures; the data does not show how one leads to another.' },
];

export default function UnifiedEquitySection({ neighborhood }: UnifiedEquitySectionProps) {
  const [acsData, setAcsData] = useState<NeighborhoodRacialEquityStats | null>(null);
  const [hmdaData, setHmdaData] = useState<NeighborhoodHMDAStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [acsNotBuilt, setAcsNotBuilt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>('compare');
  const [hereStats, setHereStats] = useState<NeighborhoodCensusStats | null>(null);
  const [cityStats, setCityStats] = useState<CityCensusStats | null>(null);

  useEffect(() => {
    setLoading(true);
    setAcsData(null);
    setHmdaData(null);
    setError(null);
    setAcsNotBuilt(false);

    const key = stripNeighborhoodName(neighborhood);

    Promise.all([
      fetchNeighborhoodRacialEquityStats().then(map => {
        if (map.size === 0) { setAcsNotBuilt(true); return; }
        setAcsData(map.get(key) ?? null);
      }),
      fetchNeighborhoodHMDAStats().then(map => {
        if (map.size === 0) return;
        setHmdaData(map.get(key) ?? null);
      }),
      // Reference lines only: the section still works if this file fails.
      fetchNeighborhoodAcs().then(acs => {
        setHereStats(acs.neighborhoods.get(key) ?? null);
        setCityStats(acs.city);
      }).catch(() => undefined),
    ])
      .catch(e => setError(String(e)))
      .finally(() => setLoading(false));
  }, [neighborhood]);

  const groups = useMemo(
    () => (acsData ? buildGroups(acsData, hmdaData) : null),
    [acsData, hmdaData]
  );

  const activeView = VIEWS.find(v => v.id === view)!;
  // ACS and HMDA both use 2020 census tracts.
  const nbRecord = getNeighborhood(neighborhood);
  const fitNote = nbRecord ? tractShareNote(nbRecord, '2020') : null;
  const acsYears = acsData?.dataYear ? `${Number(acsData.dataYear) - 4}–${acsData.dataYear}` : 'latest';
  const hmdaYear = hmdaData?.year != null ? String(hmdaData.year) : 'latest year';

  // ── Not built ──────────────────────────────────────────────────────────────
  if (acsNotBuilt) {
    return (
      <DataCard title="Racial Equity & Mortgage Lending" loading={false} error={null}>
        <p className="text-sm" style={{ color: C.muted }}>Equity figures aren't available right now.</p>
      </DataCard>
    );
  }

  if (!loading && !error && acsData === null) {
    return (
      <DataCard title="Racial Equity & Mortgage Lending" loading={false} error={null}>
        <p className="text-sm" style={{ color: C.muted }}>No equity data found for {neighborhood}.</p>
      </DataCard>
    );
  }

  return (
    <DataCard
      title="Racial Equity & Mortgage Lending"
      loading={loading}
      error={error}
      attribution={{
        datasetName: `U.S. Census ACS 5-year ${acsYears} (B03002, B19001, B17001, B25003) · CFPB HMDA ${hmdaYear}`,
        lastUpdated: acsData?.asOf ?? null,
      }}
    >
      {fitNote && (
        <p className="text-[13px] mb-3 leading-snug" style={{ color: C.brick }}>{fitNote}</p>
      )}
      {groups && (
        <div>
          {/* View tab switcher */}
          <div className="flex gap-1.5 mb-1.5">
            {VIEWS.map(v => (
              <button
                key={v.id}
                onClick={() => setView(v.id)}
                className="px-3 py-1.5 text-xs font-medium rounded-md transition-colors"
                style={{
                  background: view === v.id ? C.river : C.limestone,
                  color: view === v.id ? C.paper : C.ink,
                }}
              >
                {v.label}
              </button>
            ))}
          </div>
          <p className="text-xs mb-4 italic" style={{ color: C.muted }}>{activeView.desc}</p>

          {/* Population composition pill bar */}
          <div className="mb-4">
            {acsData?.totalPop != null && (
              <div className="text-xs mb-1" style={{ color: C.muted }}>
                Population · {acsData.totalPop.toLocaleString()} residents
              </div>
            )}
            <div className="flex h-3.5 rounded-md overflow-hidden w-full" style={{ background: C.limestone }}>
              {groups.filter(g => g.popPct != null && g.popPct > 0).map(g => (
                <div key={g.key} style={{ width: `${g.popPct}%`, background: g.color }}
                     title={`${g.shortLabel} ${g.popPct}%`} />
              ))}
            </div>
            <div className="flex gap-3 mt-1 flex-wrap">
              {groups.filter(g => g.popPct != null && g.popPct > 0.5).map(g => (
                <span key={g.key} className="text-xs" style={{ color: C.muted }}>
                  <span style={{ color: g.color }}>■</span> {g.shortLabel} {g.popPct}%
                </span>
              ))}
            </div>
          </div>

          {/* Active view */}
          {view === 'compare' && (
            <CompareView groups={groups} here={refFigures(hereStats)} city={refFigures(cityStats)} acsYears={acsYears} hmdaYear={hmdaYear} />
          )}
          {view === 'grid'  && <ProfileGrid groups={groups} hmdaSource={hmdaData?.source ?? null} acsYears={acsYears} hmdaYear={hmdaYear} />}
          {view === 'chain' && <OpportunityChain groups={groups} hmdaYear={hmdaYear} />}

          {/* Shared methodology note */}
          <div className="mt-5 pt-4 text-xs space-y-1" style={{ borderTop: `1px solid ${C.rule}`, color: C.muted }}>
            <p>
              Race groups follow Census B03002 categories.{' '}
              <strong>{WHITE_NH_FULL}</strong> = White alone, not Hispanic or Latino. The charts show each
              group's own figures against all residents and the city, rather than measuring every group
              against one of them. The Black–White gap figures in the text follow the Urban League's{' '}
              <a href="https://ulgswo.org/state-of-black-cincinnati" target="_blank" rel="noopener noreferrer"
                 className="underline" style={{ color: C.river }}>State of Black Cincinnati (2024)</a>.
            </p>
            <p>
              Black, Asian and Hispanic follow the Census definitions (Black alone, Asian alone, Hispanic or
              Latino of any race). Median incomes are recomputed from each group's household income
              distribution in the neighborhood's census tracts, apportioned by 2020 block population. All of
              these are survey estimates with margins of error, which are wide for small groups. "—" means
              fewer than 100 households (income, homeownership) or 250 people (poverty) of that group live
              here, too few for a usable estimate.
            </p>
            {hmdaData && (
              <p>
                Mortgage approval = loans made ÷ (loans made + applications denied), all loan purposes
                (purchase, refinance, home improvement), HMDA {hmdaYear}, from the neighborhood's census tracts.
                HMDA counts race and ethnicity separately, so its "White" includes Hispanic White applicants.
                A rate is shown only with at least 20 applications. HMDA's public data does not include credit
                scores, and these rates are not adjusted for income or debt, so a gap shows a difference in
                outcomes, not its cause.
              </p>
            )}
          </div>
        </div>
      )}
    </DataCard>
  );
}
