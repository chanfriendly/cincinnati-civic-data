/**
 * Housing Justice tab: the Displacement Index, the Owner / Developer Search
 * and the Zoning Reform Tracker.
 *
 * The Displacement Index places each of the City's 50 neighborhoods on two
 * axes, scored as percentiles (see ./scoring.ts):
 *   - vulnerability: rent burden and median household income (Census ACS,
 *     public/data/neighborhood_acs.json, apportioned to neighborhoods);
 *   - pressure: the change in building permits (uhjb-xac9, three years
 *     against the three before, both ending PERMIT_LAG_MONTHS ago because the
 *     City assigns neighborhoods to new permits a few months late) and
 *     residential tax abatements approved in the last three years per 1,000
 *     residents (tkp7-yf64).
 * City records are matched to neighborhoods through src/data/neighborhoods.ts,
 * which knows every spelling the City's datasets use.
 */
import React, { useState, useEffect, useMemo, useRef } from 'react'
import { fetchSODA, fetchNeighborhoodAcs, type NeighborhoodAcsData } from '../../utils/api'
import { localDay, num, fmtDay, uniqueBy } from '../../utils/soql'
import {
  NEIGHBORHOODS,
  SMALL_POPULATION,
  getNeighborhood,
  neighborhoodsForLabel,
  neighborhoodsForJointLabel,
  soqlIn,
  tractFiguresFit,
  tractShareNote,
  type Neighborhood,
} from '../../data/neighborhoods'
import { percentileRanks, axisScores, permitChange, MIN_PRIOR_PERMITS } from './scoring'
import OwnerActivity from '../OwnerActivity'
import ConnectedCommunitiesSection from './ConnectedCommunitiesSection'
import CivicOrgsPanel from '../../components/ui/CivicOrgsPanel'
import { C } from '../../components/ui/DesignAtoms'
import type { CivicOrgCategory, TabChange } from '../../types'

// ─── Groups ──────────────────────────────────────────────────────────────────
// Internal keys are kept from the first version; the labels people see
// describe where a neighborhood sits on the two axes and claim nothing more.

type DisplacementPhase = 'active' | 'vulnerable' | 'gentrifying' | 'stable' | 'insufficient'
type FilterPhase = 'all' | DisplacementPhase

interface PhaseSynthesis {
  headline: string
  interpretation: string
  action: string
  orgCategories: CivicOrgCategory[]
  bgColor: string
  borderColor: string
  textColor: string
}

const PHASE_SYNTHESIS: Record<DisplacementPhase, PhaseSynthesis> = {
  active: {
    headline: 'Vulnerable and under pressure: above the city median on both',
    interpretation:
      'Residents here are more economically exposed than in most Cincinnati neighborhoods (higher rent burden, lower incomes), and investment activity is above the city median. That combination is where rising costs are most likely to push longtime residents out. It is a comparison with other neighborhoods, not a finding that displacement is happening.',
    action:
      'If you rent here, learn your rights before a problem comes up: keep copies of your lease, rent receipts and repair requests, and contact legal aid as soon as you receive a notice. Neighborhood housing groups can tell you what is planned nearby.',
    orgCategories: ['housing-eviction'],
    bgColor: C.brickLight, borderColor: C.brick, textColor: C.brick,
  },
  vulnerable: {
    headline: 'Vulnerable, with less investment pressure',
    interpretation:
      'Residents face higher rent burden or lower incomes than in most neighborhoods, but the investment measured here (building permits and tax abatements) is at or below the city median. That can change, especially next to neighborhoods where investment is rising.',
    action:
      'Protections work best when they are in place before pressure arrives: tenant associations, community land trusts and involvement in zoning decisions.',
    orgCategories: ['housing-eviction', 'economic-development'],
    bgColor: 'rgba(200,134,26,0.09)', borderColor: C.ochre, textColor: C.ochre,
  },
  gentrifying: {
    headline: 'Investment pressure, with residents less economically exposed',
    interpretation:
      'Building permits and tax abatements are above the city median here, while rent burden and incomes are at or better than the city median. New investment can still raise rents and property taxes for longtime residents, especially renters and people on fixed incomes.',
    action:
      'Take part in the public process: Planning Commission hearings, zoning changes and community council meetings are where new projects are shaped. The Zoning Reform Tracker, a tab at the top of this page, counts building permits before and after the Connected Communities zoning changes.',
    orgCategories: ['housing-eviction'],
    bgColor: C.hillLight, borderColor: C.hill, textColor: C.hill,
  },
  stable: {
    headline: 'Below the city median on both',
    interpretation:
      'Neither score is above the city median right now. This is a comparison with other neighborhoods: residents here can still face high rents or rising costs.',
    action:
      'Stay in touch with your community council and the Planning Commission, so you hear about large projects early.',
    orgCategories: ['housing-eviction'],
    bgColor: C.riverLight, borderColor: C.river, textColor: C.river,
  },
  insufficient: {
    headline: 'Not scored',
    interpretation:
      'One of the two scores cannot be computed reliably for this neighborhood, so it is not placed on the chart. The figures that are available are shown below.',
    action:
      'Your community council may know things the City\'s data does not capture. The Neighborhood Profiles tab shows the data available for this neighborhood.',
    orgCategories: ['housing-eviction'],
    bgColor: C.limestone, borderColor: C.rule, textColor: C.muted,
  },
}

const PHASE_CONFIG: Record<DisplacementPhase, { label: string; textColor: string; bgColor: string; borderColor: string; dotColor: string }> = {
  active:       { label: 'Vulnerable and under pressure',  textColor: C.brick, bgColor: C.brickLight,             borderColor: C.brick, dotColor: C.brick },
  vulnerable:   { label: 'Vulnerable, less pressure',      textColor: C.ochre, bgColor: 'rgba(200,134,26,0.09)', borderColor: C.ochre, dotColor: C.ochre },
  gentrifying:  { label: 'Pressure, less vulnerable',      textColor: C.hill,  bgColor: C.hillLight,              borderColor: C.hill,  dotColor: C.hill },
  stable:       { label: 'Less vulnerable, less pressure', textColor: C.river, bgColor: C.riverLight,             borderColor: C.river, dotColor: C.river },
  insufficient: { label: 'Not scored',                     textColor: C.muted, bgColor: C.limestone,              borderColor: C.rule,  dotColor: C.muted },
}

/** Above 50 means above the median neighborhood (scores are percentiles). */
function getPhase(vulnerability: number | null, pressure: number | null): DisplacementPhase {
  if (vulnerability === null || pressure === null) return 'insufficient'
  const highVuln = vulnerability > 50
  const highPressure = pressure > 50
  if (highVuln && highPressure) return 'active'
  if (highVuln) return 'vulnerable'
  if (highPressure) return 'gentrifying'
  return 'stable'
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface DisplacementRecord {
  key: string
  name: string
  population: number
  vulnerability: number | null
  pressure: number | null
  phase: DisplacementPhase
  rentBurdenRate: number | null
  medianIncome: number | null
  /** Why census figures should be read with care here (tract share), if they should. */
  censusNote: string | null
  permitsRecent: number
  permitsPrior: number
  permitChange: number | null
  abatements: number
  abatementRate: number | null
  unitsRemoved: number
}

interface CountRow { neighborhood?: string; n?: string }
interface AbatementCountRow { ccd_neigh?: string; n?: string }

interface UnitRemovalRow {
  neighborhood?: string
  address?: string
  units_removed?: string
  permit_description?: string
  issued_date?: string
}

interface IncentiveRow {
  project_no?: string
  organization_legal_name?: string
  project_name?: string
  neighborhood?: string
  community_council_neighborhood?: string
  est_program_total_value?: string
  program_type?: string
  project_type?: string
  approved_by_city_council?: string
}

interface DemolitionRow {
  number_key?: string
  full_address?: string
  data_status_display?: string
  entered_date?: string
}

/** One City incentive (the City's file repeats it on every parcel it covers). */
interface Incentive {
  id: string
  org: string
  project: string
  programType: string
  projectType: string
  value: number
  /** YYYY-MM-DD, or null when the City records no real date (1900). */
  approved: string | null
  neighborhoods: string[]
}

type IncentiveUse = 'Residential' | 'Mixed Use' | 'Commercial' | 'Other'

interface LeaderboardEntry {
  name: string
  total: number
  loans: number
  projectCount: number
  neighborhoods: string
  useType: IncentiveUse
  firstYear: number | null
  hasLowIncomeFunds: boolean
}

// ─── City incentives ──────────────────────────────────────────────────────────

/** Federal programs whose money must benefit low- and moderate-income households. */
const LOW_INCOME_PROGRAM_TYPES = new Set(['HOME', 'CDBG GRANT', 'CDBG', 'HOME GRANT', 'HOME LOAN'])

function isLoan(programType: string): boolean {
  return /\bLOAN\b/i.test(programType)
}

function normalizeUseType(types: Set<string>): IncentiveUse {
  const all = [...types].map(s => s.toUpperCase().trim())
  const hasResidential = all.some(t => t.includes('RESIDENTIAL') || t === 'HOUSING')
  const hasCommercial = all.some(t =>
    t.includes('OFFICE') || t.includes('RETAIL') || t.includes('INDUSTRIAL') ||
    t.includes('HOTEL') || t.includes('COMMERCIAL')
  )
  const hasMixed = all.some(t => t.includes('MIXED'))
  if (hasMixed || (hasResidential && hasCommercial)) return 'Mixed Use'
  if (hasResidential) return 'Residential'
  if (hasCommercial) return 'Commercial'
  return 'Other'
}

const PROGRAM_TYPE_GLOSSARY: Record<string, string> = {
  'CRA':                'Community Reinvestment Area: a state-designated zone where the City grants multi-year property tax abatements to encourage investment.',
  'LEED CRA':           'A CRA abatement for buildings certified under the LEED green-building standard. Same tax benefit; requires the certification.',
  'OTHER CITY LOAN':    'A loan from the City, typically for development or building rehabilitation. Loans are repaid; the table counts them at their full amount.',
  'JCTC':               'Job Creation Tax Credit: a credit against City income tax for a company that creates a set number of new jobs. Always commercial.',
  'HOME':               'HOME Investment Partnerships: federal HUD money passed through the City. By law it must house low- and moderate-income households.',
  'BELOW MARKET RATE SALE': 'The City sells land it owns for less than its appraised value. Affordability requirements depend on the agreement.',
  'PROJECT TIF':        'Tax Increment Financing: future growth in the site\'s property taxes pays for public improvements instead of going to the general fund.',
  'CDBG GRANT':         'Community Development Block Grant: federal HUD money for housing repair, economic development or public facilities in lower-income areas.',
}

function isRealLabel(label: string | null | undefined): label is string {
  return !!label && label.trim() !== '' && label.trim().toUpperCase() !== 'N/A'
}

/** Neighborhoods of one incentive record: the City's `neighborhood`, else the community council. */
function incentiveNeighborhoods(r: IncentiveRow): Neighborhood[] {
  const label = isRealLabel(r.neighborhood) ? r.neighborhood : r.community_council_neighborhood
  return isRealLabel(label) ? neighborhoodsForJointLabel(label) : []
}

/** Count each incentive once: the City's file repeats it, value and all, on every parcel. */
function dedupeIncentives(rows: IncentiveRow[]): Incentive[] {
  const byId = new Map<string, Incentive>()
  rows.forEach((r, i) => {
    const id = r.project_no?.trim() || `row-${i}`
    let inc = byId.get(id)
    if (!inc) {
      const approved = r.approved_by_city_council?.slice(0, 10) ?? null
      inc = {
        id,
        org: (r.organization_legal_name ?? '').trim(),
        project: (r.project_name ?? '').trim(),
        programType: (r.program_type ?? '').trim(),
        projectType: (r.project_type ?? '').trim(),
        value: num(r.est_program_total_value),
        approved: approved && Number(approved.slice(0, 4)) > 1900 ? approved : null,
        neighborhoods: [],
      }
      byId.set(id, inc)
    }
    for (const nb of incentiveNeighborhoods(r)) {
      if (!inc.neighborhoods.includes(nb.key)) inc.neighborhoods.push(nb.key)
    }
  })
  return [...byId.values()]
}

/** Spellings that differ only in case or punctuation, or add initials in parentheses, are one organization. */
function orgKey(name: string): string {
  const initials = name.match(/\(([A-Za-z0-9]+)\)\s*$/)
  if (initials) return initials[1].toUpperCase()
  // Any other trailing note in parentheses ("OTR Holdings Inc. (3CDC affiliate)") is not part of the name.
  return name.replace(/\([^)]*\)\s*$/, '').toUpperCase().replace(/[^A-Z0-9]/g, '')
}

function buildLeaderboard(incentives: Incentive[]): LeaderboardEntry[] {
  const groups = new Map<string, Incentive[]>()
  for (const inc of incentives) {
    if (!inc.org || inc.value <= 0) continue
    const k = orgKey(inc.org)
    groups.set(k, [...(groups.get(k) ?? []), inc])
  }
  return [...groups.values()]
    .map((list) => {
      const spellings = new Map<string, number>()
      for (const inc of list) spellings.set(inc.org, (spellings.get(inc.org) ?? 0) + 1)
      const name = [...spellings.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0]
      const years = list.map(i => i.approved).filter((d): d is string => !!d).map(d => Number(d.slice(0, 4)))
      const nbKeys = new Set(list.flatMap(i => i.neighborhoods))
      return {
        name,
        total: list.reduce((s, i) => s + i.value, 0),
        loans: list.filter(i => isLoan(i.programType)).reduce((s, i) => s + i.value, 0),
        projectCount: new Set(list.map(i => i.project.toUpperCase())).size,
        neighborhoods: [...nbKeys].map(k => getNeighborhood(k)?.name ?? k).sort().join(', '),
        useType: normalizeUseType(new Set(list.map(i => i.projectType).filter(Boolean))),
        firstYear: years.length ? Math.min(...years) : null,
        hasLowIncomeFunds: list.some(i => LOW_INCOME_PROGRAM_TYPES.has(i.programType.toUpperCase())),
      }
    })
    .sort((a, b) => b.total - a.total)
    .slice(0, 25)
}

function money(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `$${Math.round(v / 1_000)}K`
  return `$${Math.round(v)}`
}

// ─── Small helpers ────────────────────────────────────────────────────────────

/** "20260528000000" or "20260528" → "May 28, 2026". */
function fmtCompactDate(s: string | null | undefined): string {
  if (!s || !/^\d{8}/.test(s)) return '—'
  return fmtDay(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`)
}

function compactDay(day: string): string {
  return day.replace(/-/g, '')
}

/** The Census top income bracket is "$200,000 or more", so a median there is a floor. */
function fmtIncome(v: number, short = false): string {
  if (v >= 200_000) return short ? '$200,000+' : '$200,000 or more'
  return `$${v.toLocaleString()}`
}

function fmtSigned(pct: number): string {
  return `${pct > 0 ? '+' : ''}${pct.toFixed(0)}%`
}

/** Statuses of City demolition cases that have not yet ended (cncm-znd6). */
const OPEN_DEMOLITION_STATUSES = ['INHAZARD', 'NUISANCE', 'CONTINUD', 'ADMNSTAY', 'OUTTOBID', 'CONTRACT']

// ─── Sub-components ───────────────────────────────────────────────────────────

const PhaseBadge: React.FC<{ phase: DisplacementPhase }> = ({ phase }) => {
  const cfg = PHASE_CONFIG[phase]
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium"
      style={{ background: cfg.bgColor, color: cfg.textColor, border: `1px solid ${cfg.borderColor}` }}
    >
      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: cfg.dotColor }} />
      {cfg.label}
    </span>
  )
}

// ─── Quadrant Plot (one neighborhood) ─────────────────────────────────────────
// x = pressure, y = vulnerability, as in the city-wide chart.

const QuadrantPlot: React.FC<{ record: DisplacementRecord }> = ({ record }) => {
  const W = 300
  const H = 250
  const PAD = { top: 20, right: 20, bottom: 40, left: 45 }
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom

  const toX = (v: number) => PAD.left + (v / 100) * plotW
  const toY = (v: number) => PAD.top + ((100 - v) / 100) * plotH

  const dotX = record.pressure !== null ? toX(record.pressure) : null
  const dotY = record.vulnerability !== null ? toY(record.vulnerability) : null

  const midX = PAD.left + plotW / 2
  const midY = PAD.top + plotH / 2

  return (
    <svg
      width={W}
      height={H}
      className="overflow-visible flex-shrink-0"
      role="img"
      aria-label={
        record.vulnerability !== null && record.pressure !== null
          ? `${record.name}: vulnerability ${record.vulnerability}, pressure ${record.pressure} (50 is the city median)`
          : `${record.name} is not scored`
      }
    >
      {/* Quadrant fills: top-left vulnerable, top-right both, bottom-left neither, bottom-right pressure */}
      <rect x={PAD.left} y={PAD.top} width={plotW / 2} height={plotH / 2} fill={C.ochre} opacity={0.1} />
      <rect x={midX} y={PAD.top} width={plotW / 2} height={plotH / 2} fill={C.brickLight} opacity={0.8} />
      <rect x={PAD.left} y={midY} width={plotW / 2} height={plotH / 2} fill={C.riverLight} opacity={0.6} />
      <rect x={midX} y={midY} width={plotW / 2} height={plotH / 2} fill={C.hillLight} opacity={0.7} />

      <line x1={PAD.left} y1={midY} x2={PAD.left + plotW} y2={midY} stroke={C.rule} strokeWidth={1} strokeDasharray="4 3" />
      <line x1={midX} y1={PAD.top} x2={midX} y2={PAD.top + plotH} stroke={C.rule} strokeWidth={1} strokeDasharray="4 3" />
      <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} fill="none" stroke={C.rule} strokeWidth={1} />

      <text x={PAD.left + 6} y={PAD.top + 14} fontSize={10} fill={C.ochre} fontWeight="600">Vulnerable</text>
      <text x={midX + 6} y={PAD.top + 14} fontSize={10} fill={C.brick} fontWeight="600">Vulnerable +</text>
      <text x={midX + 6} y={PAD.top + 26} fontSize={10} fill={C.brick} fontWeight="600">pressure</text>
      <text x={PAD.left + 6} y={PAD.top + plotH - 8} fontSize={10} fill={C.river} fontWeight="600">Less of both</text>
      <text x={midX + 6} y={PAD.top + plotH - 8} fontSize={10} fill={C.hill} fontWeight="600">Pressure</text>

      <line x1={PAD.left} y1={PAD.top + plotH} x2={PAD.left + plotW} y2={PAD.top + plotH} stroke={C.muted} strokeWidth={1.5} />
      <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={PAD.top + plotH} stroke={C.muted} strokeWidth={1.5} />

      <text x={PAD.left + plotW / 2} y={H - 4} fontSize={10} fill={C.ink} textAnchor="middle">Pressure →</text>
      <text
        x={12}
        y={PAD.top + plotH / 2}
        fontSize={10}
        fill={C.ink}
        textAnchor="middle"
        transform={`rotate(-90, 12, ${PAD.top + plotH / 2})`}
      >
        Vulnerability →
      </text>

      {[0, 25, 50, 75, 100].map(v => (
        <g key={v}>
          <line x1={toX(v)} y1={PAD.top + plotH} x2={toX(v)} y2={PAD.top + plotH + 4} stroke={C.muted} strokeWidth={1} />
          <text x={toX(v)} y={PAD.top + plotH + 13} fontSize={9} fill={C.muted} textAnchor="middle">{v}</text>
          <line x1={PAD.left - 4} y1={toY(v)} x2={PAD.left} y2={toY(v)} stroke={C.muted} strokeWidth={1} />
          <text x={PAD.left - 6} y={toY(v) + 3} fontSize={9} fill={C.muted} textAnchor="end">{v}</text>
        </g>
      ))}

      {dotX !== null && dotY !== null ? (
        <g>
          <circle cx={dotX} cy={dotY} r={9} fill={PHASE_CONFIG[record.phase].dotColor} opacity={0.2} />
          <circle cx={dotX} cy={dotY} r={5.5} fill={PHASE_CONFIG[record.phase].dotColor} stroke="white" strokeWidth={2} />
        </g>
      ) : (
        <text x={PAD.left + plotW / 2} y={PAD.top + plotH / 2} fontSize={11} fill={C.muted} textAnchor="middle">
          Not scored
        </text>
      )}
    </svg>
  )
}

// ─── City-wide Scatter Chart ──────────────────────────────────────────────────

// A few well-known neighborhoods are labeled for orientation; hovering names any other dot.
const LABEL_KEYS = new Set([
  'overtherhine', 'walnuthills', 'avondale', 'eastpricehill', 'hydepark', 'northside', 'madisonville', 'westwood',
])

const CityScatterChart: React.FC<{
  records: DisplacementRecord[]
  selected: string | null
  onSelect: (key: string | null) => void
  onShow: (key: string) => void
  filter: FilterPhase
  onTabChange?: TabChange
}> = ({ records, selected, onSelect, onShow, filter, onTabChange }) => {
  const [hovered, setHovered] = useState<string | null>(null)
  const plottable = records.filter(r => r.vulnerability !== null && r.pressure !== null)

  const bothList = useMemo(() =>
    records
      .filter(r => r.phase === 'active')
      .sort((a, b) => ((b.vulnerability ?? 0) + (b.pressure ?? 0)) - ((a.vulnerability ?? 0) + (a.pressure ?? 0))),
    [records]
  )

  const W = 720, H = 420
  const PAD = { top: 40, right: 28, bottom: 50, left: 50 }
  const plotW = W - PAD.left - PAD.right
  const plotH = H - PAD.top - PAD.bottom
  const midX = PAD.left + plotW / 2
  const midY = PAD.top + plotH / 2

  // X = pressure (0 left, 100 right); Y = vulnerability (0 bottom, 100 top)
  const toX = (pressure: number) => PAD.left + (pressure / 100) * plotW
  const toY = (vulnerability: number) => PAD.top + ((100 - vulnerability) / 100) * plotH

  const hoveredRecord = plottable.find(r => r.key === hovered) ?? null
  const FONT = '"Public Sans", sans-serif'
  const SERIF = '"Newsreader", "Georgia", serif'

  const qLabelX = { left: PAD.left + plotW * 0.25, right: PAD.left + plotW * 0.75 }
  const qLabelY = { top: PAD.top + plotH * 0.12, bottom: PAD.top + plotH * 0.9 }

  return (
    <div>
      <div className="mb-6">
        <div className="smallcaps mb-2" style={{ color: C.muted }}>01 / Vulnerability &amp; Pressure</div>
        <h2 className="serif font-medium leading-tight mb-3" style={{ fontSize: 30, letterSpacing: '-0.015em', color: C.ink }}>
          Each dot is a neighborhood.{' '}
          <span style={{ color: C.brick }}>Top right:</span> more exposed residents and more investment than most.
        </h2>
        <p className="serif" style={{ fontSize: 16, lineHeight: 1.65, color: C.muted, maxWidth: 680 }}>
          The horizontal axis is investment pressure: the change in building permits and the rate of
          residential tax abatements over the last three years. The vertical axis is vulnerability:
          rent burden and household income from the Census Bureau. Both are percentiles, so the dashed
          lines mark the city median. Select a dot, a name in the list, or a row in the table below to
          see a neighborhood&rsquo;s figures.
        </p>
      </div>

      <div className="page-paper rounded-md overflow-hidden" style={{ border: `1px solid ${C.rule}` }}>
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">

          <div className="p-5 min-w-0 border-b lg:border-b-0 lg:border-r" style={{ borderColor: C.rule }}>
            <svg
              viewBox={`0 0 ${W} ${H}`}
              style={{ width: '100%', display: 'block' }}
              role="img"
              aria-label={`Scatter chart of ${plottable.length} neighborhoods by investment pressure (across) and vulnerability (up). The table below the chart lists the same figures.`}
            >
              <rect x={PAD.left} y={PAD.top} width={plotW / 2} height={plotH / 2} fill={C.ochre} opacity={0.07} />
              <rect x={midX} y={PAD.top} width={plotW / 2} height={plotH / 2} fill={C.brick} opacity={0.07} />
              <rect x={PAD.left} y={midY} width={plotW / 2} height={plotH / 2} fill={C.river} opacity={0.05} />
              <rect x={midX} y={midY} width={plotW / 2} height={plotH / 2} fill={C.hill} opacity={0.05} />

              <line x1={midX} y1={PAD.top} x2={midX} y2={PAD.top + plotH} stroke={C.rule} strokeWidth={1} strokeDasharray="5 4" />
              <line x1={PAD.left} y1={midY} x2={PAD.left + plotW} y2={midY} stroke={C.rule} strokeWidth={1} strokeDasharray="5 4" />
              <rect x={PAD.left} y={PAD.top} width={plotW} height={plotH} fill="none" stroke={C.rule} strokeWidth={1} />

              <text x={qLabelX.left} y={qLabelY.top} fontSize={12} fontWeight="700" fill={C.ochre} textAnchor="middle" style={{ fontFamily: FONT, letterSpacing: '0.08em' }}>VULNERABLE</text>
              <text x={qLabelX.left} y={qLabelY.top + 16} fontSize={11} fill={C.ochre} textAnchor="middle" style={{ fontFamily: SERIF, fontStyle: 'italic' }}>less investment pressure</text>

              <text x={qLabelX.right} y={qLabelY.top} fontSize={12} fontWeight="700" fill={C.brick} textAnchor="middle" style={{ fontFamily: FONT, letterSpacing: '0.08em' }}>VULNERABLE + PRESSURE</text>
              <text x={qLabelX.right} y={qLabelY.top + 16} fontSize={11} fill={C.brick} textAnchor="middle" style={{ fontFamily: SERIF, fontStyle: 'italic' }}>above the median on both</text>

              <text x={qLabelX.left} y={qLabelY.bottom} fontSize={12} fontWeight="700" fill={C.river} textAnchor="middle" style={{ fontFamily: FONT, letterSpacing: '0.08em' }}>LESS OF BOTH</text>

              <text x={qLabelX.right} y={qLabelY.bottom} fontSize={12} fontWeight="700" fill={C.hill} textAnchor="middle" style={{ fontFamily: FONT, letterSpacing: '0.08em' }}>PRESSURE</text>

              <text x={16} y={PAD.top + plotH / 2} fontSize={12} textAnchor="middle" fill={C.muted}
                transform={`rotate(-90, 16, ${PAD.top + plotH / 2})`} style={{ fontFamily: FONT }}>
                Vulnerability →
              </text>
              <text x={PAD.left + plotW / 2} y={H - 8} fontSize={12} textAnchor="middle" fill={C.muted} style={{ fontFamily: FONT }}>
                Investment pressure →
              </text>

              {plottable.map(rec => {
                const x = toX(rec.pressure!)
                const y = toY(rec.vulnerability!)
                const isSelected = rec.key === selected
                const isHovered = rec.key === hovered
                const isDimmed = filter !== 'all' && rec.phase !== filter
                const color = PHASE_CONFIG[rec.phase].dotColor
                const r = isSelected ? 8 : isHovered ? 7 : 5.5
                const shouldLabel = LABEL_KEYS.has(rec.key) && !isDimmed

                const onRight = rec.pressure! > 50
                const onTop = rec.vulnerability! > 50
                const lx = x + (onRight ? -9 : 9)
                const ly = y + (onTop ? -9 : 15)
                const anchor: React.SVGProps<SVGTextElement>['textAnchor'] = onRight ? 'end' : 'start'

                return (
                  <g key={rec.key} style={{ cursor: 'pointer' }}
                    onClick={() => onSelect(rec.key === selected ? null : rec.key)}
                    onMouseEnter={() => setHovered(rec.key)}
                    onMouseLeave={() => setHovered(null)}>
                    <title>{`${rec.name}: vulnerability ${rec.vulnerability}, pressure ${rec.pressure}`}</title>
                    {/* Larger invisible target, easier to hit than the dot */}
                    <circle cx={x} cy={y} r={11} fill="transparent" />
                    {isSelected && <circle cx={x} cy={y} r={r + 5} fill={color} opacity={0.18} />}
                    <circle cx={x} cy={y} r={r} fill={color}
                      opacity={isDimmed ? 0.15 : 0.85}
                      stroke={isSelected ? '#fff' : 'none'}
                      strokeWidth={isSelected ? 2 : 0} />
                    {shouldLabel && (
                      <text x={lx} y={ly} fontSize={11} textAnchor={anchor}
                        fill={C.ink} fontWeight="500"
                        style={{ fontFamily: FONT, pointerEvents: 'none' }}>
                        {rec.name}
                      </text>
                    )}
                  </g>
                )
              })}

              {hoveredRecord && !LABEL_KEYS.has(hoveredRecord.key) &&
                hoveredRecord.pressure !== null && hoveredRecord.vulnerability !== null && (
                <text
                  x={toX(hoveredRecord.pressure) + (hoveredRecord.pressure > 50 ? -9 : 9)}
                  y={toY(hoveredRecord.vulnerability) - 9}
                  fontSize={11}
                  textAnchor={hoveredRecord.pressure > 50 ? 'end' : 'start'}
                  fill={C.ink}
                  fontWeight="500"
                  style={{ fontFamily: FONT, pointerEvents: 'none' }}>
                  {hoveredRecord.name}
                </text>
              )}
            </svg>
          </div>

          <div className="p-5 flex flex-col">
            <div className="smallcaps mb-1" style={{ color: C.muted }}>Vulnerable and under pressure</div>
            <p className="text-xs mb-4" style={{ color: C.muted }}>
              Above the city median on both scores ({bothList.length} of {plottable.length} scored neighborhoods),
              highest combined scores first.
            </p>
            <ol className="flex flex-col gap-3 flex-1">
              {bothList.map((rec, i) => (
                <li key={rec.key} className="flex items-start gap-3">
                  <span className="serif font-medium flex-shrink-0"
                    style={{ color: C.brick, fontSize: 14, minWidth: 22, lineHeight: 1.3 }}>
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      className="font-semibold text-sm leading-tight hover:underline text-left"
                      style={{ color: C.ink }}
                      onClick={() => onShow(rec.key)}
                    >
                      {rec.name}
                    </button>
                    <div className="text-xs mt-0.5" style={{ color: C.muted }}>
                      Vulnerability {rec.vulnerability} · pressure {rec.pressure}
                    </div>
                  </div>
                  {onTabChange && (
                    <button
                      type="button"
                      className="text-xs flex-shrink-0 hover:underline"
                      style={{ color: C.river, lineHeight: 1.3 }}
                      onClick={() => onTabChange('neighborhoods', { neighborhood: rec.key })}
                      aria-label={`Open the ${rec.name} profile`}
                    >
                      profile →
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </div>

        </div>
      </div>
    </div>
  )
}

// ─── Table of every neighborhood (the chart's accessible equivalent) ─────────

const NeighborhoodTable: React.FC<{
  records: DisplacementRecord[]
  selected: string | null
  onShow: (key: string) => void
}> = ({ records, selected, onShow }) => (
  <details className="page-paper rounded-md" style={{ border: `1px solid ${C.rule}` }}>
    <summary className="px-5 py-3 cursor-pointer text-sm font-semibold" style={{ color: C.ink }}>
      All {records.length} neighborhoods as a table
    </summary>
    <div className="overflow-x-auto px-5 pb-5">
      <table className="w-full text-xs border-collapse min-w-[720px]">
        <thead>
          <tr style={{ background: C.limestone, borderBottom: `1px solid ${C.rule}` }}>
            <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Neighborhood</th>
            <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Group</th>
            <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.muted }}>Vulnerability</th>
            <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.muted }}>Pressure</th>
            <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.muted }}>Rent burden</th>
            <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.muted }}>Median income</th>
            <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.muted }}>Building permits, change</th>
            <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.muted }}>Abatements per 1,000</th>
          </tr>
        </thead>
        <tbody>
          {records.map((r, i) => (
            <tr key={r.key} style={{
              borderBottom: `1px solid ${C.rule}`,
              background: r.key === selected ? C.riverLight : i % 2 === 0 ? C.paper : C.limestone,
            }}>
              <th scope="row" className="text-left py-1.5 px-2 font-medium">
                <button type="button" className="hover:underline text-left" style={{ color: C.river }} onClick={() => onShow(r.key)}>
                  {r.name}
                </button>
              </th>
              <td className="py-1.5 px-2" style={{ color: PHASE_CONFIG[r.phase].textColor }}>{PHASE_CONFIG[r.phase].label}</td>
              <td className="py-1.5 px-2 text-right tnum" style={{ color: C.ink }}>{r.vulnerability ?? '—'}</td>
              <td className="py-1.5 px-2 text-right tnum" style={{ color: C.ink }}>{r.pressure ?? '—'}</td>
              <td className="py-1.5 px-2 text-right tnum" style={{ color: C.ink }}>{r.rentBurdenRate !== null ? `${r.rentBurdenRate.toFixed(0)}%` : '—'}</td>
              <td className="py-1.5 px-2 text-right tnum" style={{ color: C.ink }}>{r.medianIncome !== null ? fmtIncome(r.medianIncome, true) : '—'}</td>
              <td className="py-1.5 px-2 text-right tnum" style={{ color: C.ink }}>{r.permitChange !== null ? fmtSigned(r.permitChange) : '—'}</td>
              <td className="py-1.5 px-2 text-right tnum" style={{ color: C.ink }}>{r.abatementRate !== null ? r.abatementRate.toFixed(1) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[11px] mt-2" style={{ color: C.muted }}>
        Scores are percentiles (50 = the median neighborhood). A dash means the figure is not available
        or not reliable enough to use; the methodology note explains each case. Census figures for a
        neighborhood marked &ldquo;Not scored&rdquo; mostly describe people in neighboring areas.
      </p>
    </div>
  </details>
)

// ─── Methodology info panel ────────────────────────────────────────────────────

const MethodologyNote: React.FC<{
  acsVintage: string | null
  unitsRemovedCitywide: number | null
  notScored: string[]
}> = ({ acsVintage, unitsRemovedCitywide, notScored }) => {
  const [open, setOpen] = React.useState(false)
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
        style={{
          border: `1px solid ${C.ochre}`,
          color: open ? C.paper : C.ochre,
          background: open ? C.ochre : 'transparent',
        }}
      >
        <span className="font-bold" aria-hidden="true">i</span>
        How the index works
      </button>

      {open && (
        <div className="mt-3 rounded-md p-4 max-w-3xl" style={{ background: 'rgba(200, 134, 26, 0.08)', border: `1px solid ${C.ochre}` }}>
          <div className="space-y-4 text-xs leading-relaxed" style={{ color: C.ink }}>
            <p className="text-sm leading-relaxed">
              Inspired by the{' '}
              <a href="https://antievictionmap.com/" target="_blank" rel="noopener noreferrer"
                className="underline" style={{ color: C.ochre }}>Anti-Eviction Mapping Project</a>{' '}
              and the{' '}
              <a href="https://www.displacementalert.org/" target="_blank" rel="noopener noreferrer"
                className="underline" style={{ color: C.ochre }}>NYC Displacement Alert Project</a>,
              adapted to the data Cincinnati publishes. It is simpler than either: two measures of who is
              economically exposed, two of where investment is rising, compared across neighborhoods.
              It does not measure displacement itself (people moving out), which no public Cincinnati
              dataset records. Fuller models also use the share of households that rent, race,
              education and language; this one does not.
            </p>
            <div>
              <p className="font-semibold mb-1">Vulnerability: who is economically exposed</p>
              <ul className="list-disc list-inside space-y-0.5 ml-1">
                <li><strong>Rent burden</strong>: share of renter households paying more than 30% of income on rent. Higher means more exposed.</li>
                <li><strong>Median household income</strong>. Lower means more exposed.</li>
              </ul>
              <p className="mt-1">
                Both come from the Census Bureau&rsquo;s American Community Survey{acsVintage ? ` (${acsVintage})` : ''},
                apportioned from census tracts to the City&rsquo;s 50 neighborhoods by where people live.
                {notScored.length > 0 && <> {notScored.join(', ')} {notScored.length === 1 ? 'is' : 'are'} not
                scored: most residents of {notScored.length === 1 ? 'its' : 'their'} census tracts live in
                other neighborhoods or outside the city, so the figures describe the wider area.</>}
              </p>
            </div>
            <div>
              <p className="font-semibold mb-1">Pressure: where investment is rising</p>
              <ul className="list-disc list-inside space-y-0.5 ml-1">
                <li><strong>Change in building permits</strong>: building permits applied for in three years compared with the three years before, both ending {PERMIT_LAG_MONTHS} months ago because the City adds the neighborhood to new permits a few months late. Plumbing, HVAC and other trade permits are left out. A neighborhood with fewer than {MIN_PRIOR_PERMITS} building permits in the earlier period gets no change figure, and its pressure score uses abatements alone.</li>
                <li><strong>Residential tax abatements</strong> the City approved in the last three years, per 1,000 residents. Abatements reduce property taxes on new or renovated homes for 8 to 15 years.</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold mb-1">Scores and groups</p>
              <p>
                Each measure becomes a percentile among the neighborhoods that have it (0 = lowest,
                100 = highest, 50 = the middle neighborhood). Each score averages its two percentiles and
                ranks the result again, so 50 is the city median: a vulnerability score of 80 means more
                exposed than 80% of scored neighborhoods. Above 50 on both: <em>vulnerable and under
                pressure</em>; vulnerability only: <em>vulnerable, less pressure</em>; pressure only:{' '}
                <em>pressure, less vulnerable</em>; neither: <em>less vulnerable, less pressure</em>.
              </p>
            </div>
            <div>
              <p className="font-semibold mb-1">Shown for each neighborhood, not scored</p>
              <p>
                Housing units removed by permits (a two-family house converted to one, for example)
                {unitsRemovedCitywide !== null ? `: the City recorded ${unitsRemovedCitywide} such units citywide in the last three years, too few to rank fairly` : ''}.
                The City&rsquo;s Housing Unit Activity file also lists far fewer permits after mid-2025 than before,
                so recent removals are likely missing.
                Pending City demolitions: most are vacant buildings condemned as unsafe, which reflects
                disinvestment more than market pressure. City economic-development incentives.
              </p>
            </div>
            <p className="italic" style={{ color: C.muted }}>
              The scores compare neighborhoods with each other, not with a fixed standard: a neighborhood
              below the median can still have high rent burden. A neighborhood where many lower-income
              residents have already been pushed out can score as less vulnerable, because the census
              describes the people who live there now, not the people who left. Survey figures for neighborhoods with
              fewer than {SMALL_POPULATION.toLocaleString()} residents have wide margins of error. Permits
              and abatements measure investment, which can benefit residents as well as push them out.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Main component ────────────────────────────────────────────────────────────

interface DisplacementTabProps {
  onTabChange?: TabChange
}

type Load<T> = { data: T | null; error: string | null }

function useLoad<T>(load: () => Promise<T>): Load<T> & { loading: boolean } {
  const [state, setState] = useState<Load<T> & { loading: boolean }>({ data: null, error: null, loading: true })
  useEffect(() => {
    let live = true
    load()
      .then(data => { if (live) setState({ data, error: null, loading: false }) })
      .catch(e => { if (live) setState({ data: null, error: String(e), loading: false }) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return state
}

/** Months the permit comparison stops short of today, while the City assigns neighborhoods to new permits. */
const PERMIT_LAG_MONTHS = 3

const DisplacementTab: React.FC<DisplacementTabProps> = ({ onTabChange }) => {
  const [activeSection, setActiveSection] = useState<'displacement' | 'owner' | 'zoning'>('displacement')

  // Three-year windows ending today. The permit windows end PERMIT_LAG_MONTHS earlier: the City's permit
  // records get their neighborhood a few months late (in December 2026, none of October's had one), so
  // counting up to today would understate recent permits in every neighborhood.
  const windows = useMemo(() => {
    const now = new Date()
    const back = (years: number, months = 0) =>
      localDay(new Date(now.getFullYear() - years, now.getMonth() - months, now.getDate()))
    return {
      start3: back(3),
      permitEnd: back(0, PERMIT_LAG_MONTHS),
      permitStart3: back(3, PERMIT_LAG_MONTHS),
      permitStart6: back(6, PERMIT_LAG_MONTHS),
    }
  }, [])

  // ── Data ────────────────────────────────────────────────────────────────────
  const acs = useLoad<NeighborhoodAcsData>(fetchNeighborhoodAcs)

  const permits = useLoad(async () => {
    const q = (where: string) => fetchSODA<CountRow>('uhjb-xac9', {
      $select: 'neighborhood, count(*) as n',
      $where: `permittypemapped = 'Building' AND ${where}`,
      $group: 'neighborhood',
      $limit: 500,
    })
    const [recent, prior] = await Promise.all([
      q(`applieddate >= '${windows.permitStart3}T00:00:00' AND applieddate < '${windows.permitEnd}T00:00:00'`),
      q(`applieddate >= '${windows.permitStart6}T00:00:00' AND applieddate < '${windows.permitStart3}T00:00:00'`),
    ])
    return { recent: recent.data, prior: prior.data }
  })

  // City approval dates are stored as text, YYYYMMDD.
  const abatements = useLoad(async () => (await fetchSODA<AbatementCountRow>('tkp7-yf64', {
    $select: 'ccd_neigh, count(*) as n',
    $where: `city_approval_date >= '${compactDay(windows.start3)}'`,
    $group: 'ccd_neigh',
    $limit: 500,
  })).data)

  // Issued dates are stored as text, YYYYMMDDhhmmss.
  const unitRemovals = useLoad(async () => (await fetchSODA<UnitRemovalRow>('xedz-tk7q', {
    $select: 'neighborhood, address, units_removed, permit_description, issued_date',
    $where: `units_removed IS NOT NULL AND units_removed != '0' AND issued_date >= '${compactDay(windows.start3)}'`,
    $order: 'issued_date DESC',
    $limit: 2000,
  })).data)

  const incentiveRows = useLoad(async () => (await fetchSODA<IncentiveRow>('m76i-p5p9', {
    $select: 'project_no, organization_legal_name, project_name, neighborhood, community_council_neighborhood, est_program_total_value, program_type, project_type, approved_by_city_council',
    $limit: 10000,
  })).data)

  // ── UI state ────────────────────────────────────────────────────────────────
  const [selected, setSelected] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterPhase>('all')
  const [glossaryOpen, setGlossaryOpen] = useState(false)
  const detailRef = useRef<HTMLDivElement>(null)
  const [scrollToDetail, setScrollToDetail] = useState(0)

  /** Select a neighborhood from the list or the table and bring its details into view. */
  const showNeighborhood = (key: string) => {
    setSelected(key)
    setScrollToDetail(n => n + 1)
  }
  useEffect(() => {
    if (scrollToDetail > 0) detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [scrollToDetail])

  // ── Pending demolitions for the selected neighborhood ───────────────────────
  const [demolitions, setDemolitions] = useState<{ key: string; rows: DemolitionRow[] | null; error: boolean } | null>(null)
  useEffect(() => {
    const nb = selected ? getNeighborhood(selected) : undefined
    if (!nb) return
    let live = true
    setDemolitions({ key: nb.key, rows: null, error: false })
    fetchSODA<DemolitionRow>('cncm-znd6', {
      $where: `comp_type_desc = 'Code Enforcement - Demolitions' AND data_status IN (${OPEN_DEMOLITION_STATUSES.map(s => `'${s}'`).join(',')}) AND ${soqlIn('neighborhood', nb)}`,
      $select: 'number_key, full_address, data_status_display, entered_date',
      $order: 'entered_date DESC',
      $limit: 100,
    })
      // The City's file repeats some cases word for word.
      .then(r => { if (live) setDemolitions({ key: nb.key, rows: uniqueBy(r.data, d => d.number_key), error: false }) })
      .catch(() => { if (live) setDemolitions({ key: nb.key, rows: [], error: true }) })
    return () => { live = false }
  }, [selected])

  // ── Counts by neighborhood ──────────────────────────────────────────────────
  const permitMaps = useMemo(() => {
    if (!permits.data) return null
    const tally = (rows: CountRow[]) => {
      const m = new Map<string, number>()
      for (const r of rows) {
        for (const nb of neighborhoodsForLabel(r.neighborhood)) m.set(nb.key, (m.get(nb.key) ?? 0) + num(r.n))
      }
      return m
    }
    return { recent: tally(permits.data.recent), prior: tally(permits.data.prior) }
  }, [permits.data])

  const abatementMap = useMemo(() => {
    if (!abatements.data) return null
    const m = new Map<string, number>()
    for (const r of abatements.data) {
      // "Hyde Park - Oakley" counts for both (a parcel on the community-council boundary)
      for (const nb of neighborhoodsForJointLabel(r.ccd_neigh)) m.set(nb.key, (m.get(nb.key) ?? 0) + num(r.n))
    }
    return m
  }, [abatements.data])

  const unitRowsByKey = useMemo(() => {
    const m = new Map<string, UnitRemovalRow[]>()
    for (const r of unitRemovals.data ?? []) {
      for (const nb of neighborhoodsForLabel(r.neighborhood)) m.set(nb.key, [...(m.get(nb.key) ?? []), r])
    }
    return m
  }, [unitRemovals.data])

  const unitsRemovedCitywide = useMemo(
    () => unitRemovals.data ? unitRemovals.data.reduce((s, r) => s + num(r.units_removed), 0) : null,
    [unitRemovals.data]
  )

  const incentives = useMemo(() => incentiveRows.data ? dedupeIncentives(incentiveRows.data) : null, [incentiveRows.data])
  const leaderboard = useMemo(() => incentives ? buildLeaderboard(incentives) : [], [incentives])
  const incentiveYears = useMemo(() => {
    const years = (incentives ?? []).map(i => i.approved).filter((d): d is string => !!d).map(d => Number(d.slice(0, 4)))
    return years.length ? { first: Math.min(...years), last: Math.max(...years) } : null
  }, [incentives])

  // ── Records and scores ──────────────────────────────────────────────────────
  const scoredRecords: DisplacementRecord[] = useMemo(() => {
    if (!acs.data || !permitMaps || !abatementMap) return []
    const census = acs.data.neighborhoods
    const keys = NEIGHBORHOODS.map(n => n.key)

    const base = NEIGHBORHOODS.map(nb => {
      const c = census.get(nb.key)
      const recent = permitMaps.recent.get(nb.key) ?? 0
      const prior = permitMaps.prior.get(nb.key) ?? 0
      const ab = abatementMap.get(nb.key) ?? 0
      return {
        nb,
        fits: tractFiguresFit(nb, '2020'),
        rentBurdenRate: c?.rentBurdenRate ?? null,
        medianIncome: c?.medianHouseholdIncome ?? null,
        permitsRecent: recent,
        permitsPrior: prior,
        permitChange: permitChange(recent, prior),
        abatements: ab,
        abatementRate: nb.population2020 > 0 ? (ab / nb.population2020) * 1000 : null,
      }
    })

    // Vulnerability: only where census-tract figures describe the neighborhood itself
    const burden = new Map<string, number>()
    const lowIncome = new Map<string, number>()
    for (const b of base) {
      if (!b.fits) continue
      if (b.rentBurdenRate !== null) burden.set(b.nb.key, b.rentBurdenRate)
      if (b.medianIncome !== null) lowIncome.set(b.nb.key, -b.medianIncome)
    }
    const vulnerability = axisScores([percentileRanks(burden), percentileRanks(lowIncome)], keys, 2)

    // Pressure: City records, every neighborhood
    const change = new Map<string, number>()
    const abRate = new Map<string, number>()
    for (const b of base) {
      if (b.permitChange !== null) change.set(b.nb.key, b.permitChange)
      if (b.abatementRate !== null) abRate.set(b.nb.key, b.abatementRate)
    }
    const pressure = axisScores([percentileRanks(change), percentileRanks(abRate)], keys, 1)

    return base.map(b => {
      const v = vulnerability.get(b.nb.key) ?? null
      const p = pressure.get(b.nb.key) ?? null
      return {
        key: b.nb.key,
        name: b.nb.name,
        population: b.nb.population2020,
        vulnerability: v,
        pressure: p,
        phase: getPhase(v, p),
        rentBurdenRate: b.rentBurdenRate,
        medianIncome: b.medianIncome,
        censusNote: tractShareNote(b.nb, '2020'),
        permitsRecent: b.permitsRecent,
        permitsPrior: b.permitsPrior,
        permitChange: b.permitChange,
        abatements: b.abatements,
        abatementRate: b.abatementRate,
        unitsRemoved: (unitRowsByKey.get(b.nb.key) ?? []).reduce((s, r) => s + num(r.units_removed), 0),
      }
    })
  }, [acs.data, permitMaps, abatementMap, unitRowsByKey])

  const notScored = useMemo(
    () => NEIGHBORHOODS.filter(nb => !tractFiguresFit(nb, '2020')).map(nb => nb.name),
    []
  )

  const phaseCounts = useMemo(() => {
    const counts: Record<FilterPhase, number> = { all: scoredRecords.length, active: 0, vulnerable: 0, gentrifying: 0, stable: 0, insufficient: 0 }
    for (const r of scoredRecords) counts[r.phase]++
    return counts
  }, [scoredRecords])

  const selectedRecord = scoredRecords.find(r => r.key === selected) ?? null
  const selectedNb = selected ? getNeighborhood(selected) : undefined

  const unitRowsForSelected = selected ? (unitRowsByKey.get(selected) ?? []) : []
  const incentivesForSelected = useMemo(() => {
    if (!incentives || !selected) return []
    return incentives
      .filter(i => i.neighborhoods.includes(selected))
      .sort((a, b) => (b.approved ?? '').localeCompare(a.approved ?? ''))
  }, [incentives, selected])

  const isLoading = acs.loading || permits.loading || abatements.loading || unitRemovals.loading || incentiveRows.loading
  const coreError = acs.error || permits.error || abatements.error
  const city = acs.data?.city ?? null
  const acsVintage = acs.data?.meta?.vintageLabel ?? null

  function rentBurdenStyle(val: number | null): React.CSSProperties {
    if (val === null) return { color: C.muted }
    if (val >= 50) return { color: C.brick, fontWeight: 600 }
    return { color: C.ink, fontWeight: 500 }
  }

  function incomeStyle(val: number | null): React.CSSProperties {
    if (val === null) return { color: C.muted }
    if (val < 30000) return { color: C.brick, fontWeight: 600 }
    return { color: C.ink, fontWeight: 500 }
  }

  const sharedPermitNote = (nb: Neighborhood | undefined): string | null => {
    if (!nb?.sharedDeptLabel) return null
    const others = NEIGHBORHOODS.filter(m => m.sharedDeptLabel === nb.sharedDeptLabel && m.key !== nb.key).map(m => m.name)
    return others.length ? `City permit records combine ${nb.name} with ${others.join(' and ')}; the change is for both together.` : null
  }

  // ─── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="px-4 sm:px-8 py-2 space-y-0">

      {/* Section sub-tabs */}
      <div className="page-paper rounded-md mb-5" style={{ borderBottom: `1px solid ${C.rule}` }}>
        <div className="flex flex-wrap" role="tablist" aria-label="Housing Justice sections">
          {([
            { id: 'displacement', label: 'Displacement Index' },
            { id: 'owner',        label: 'Owner / Developer Search' },
            { id: 'zoning',       label: 'Zoning Reform Tracker' },
          ] as const).map(sec => (
            <button
              key={sec.id}
              type="button"
              role="tab"
              aria-selected={activeSection === sec.id}
              onClick={() => setActiveSection(sec.id)}
              className="flex-1 px-4 py-3 text-sm font-medium transition"
              style={
                activeSection === sec.id
                  ? { borderBottom: `2px solid ${C.brick}`, color: C.ink }
                  : { borderBottom: '2px solid transparent', color: C.muted }
              }
            >
              {sec.label}
            </button>
          ))}
        </div>
      </div>

      {activeSection === 'owner' && <OwnerActivity />}

      {activeSection === 'zoning' && (
        <div className="mt-4">
          <ConnectedCommunitiesSection />
        </div>
      )}

      {activeSection === 'displacement' && <>

      {/* Header */}
      <div className="mb-8">
        <div className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: C.muted }}>Housing Justice</div>
        <h1 className="serif mb-2" style={{ fontSize: 32, fontWeight: 500, color: C.ink, lineHeight: 1.1 }}>
          Where are residents most exposed<br className="hidden sm:block" /> to rising housing costs?
        </h1>
        <p className="text-[14px] leading-relaxed mb-5" style={{ color: C.muted, maxWidth: 680 }}>
          Two scores for each neighborhood: how economically exposed its residents are (rent burden and
          income) and how much investment pressure it is under (building permits and tax abatements).
          Neighborhoods above the city median on both are where this index sees the highest risk of
          displacement. It compares neighborhoods; it does not measure people moving out.
        </p>

        {!isLoading && scoredRecords.length > 0 && (
          <div className="flex flex-wrap gap-3 mb-5">
            {(['active', 'vulnerable', 'gentrifying', 'stable', 'insufficient'] as const).map(phase => {
              const cfg = PHASE_CONFIG[phase]
              return (
                <button
                  key={phase}
                  type="button"
                  aria-pressed={filter === phase}
                  className="page-paper rounded-md px-4 py-3 text-left transition-colors"
                  style={{
                    borderLeft: `3px solid ${cfg.dotColor}`,
                    minWidth: 130,
                    background: filter === phase ? C.limestone : C.paper,
                  }}
                  onClick={() => setFilter(filter === phase ? 'all' : phase)}
                >
                  <div className="serif font-medium leading-none" style={{ fontSize: 32, color: cfg.textColor }}>{phaseCounts[phase]}</div>
                  <div className="text-[11px] mt-1" style={{ color: C.muted }}>{cfg.label}</div>
                </button>
              )
            })}
          </div>
        )}

        <MethodologyNote acsVintage={acsVintage} unitsRemovedCitywide={unitsRemovedCitywide} notScored={notScored} />
      </div>

      {/* Error notices */}
      {(coreError || unitRemovals.error || incentiveRows.error) && (
        <div className="mb-4 flex flex-wrap gap-2" role="status">
          {acs.error && <span className="text-xs px-2 py-1 rounded" style={{ background: C.brickLight, color: C.brick, border: `1px solid ${C.brick}` }}>Census figures could not be loaded</span>}
          {permits.error && <span className="text-xs px-2 py-1 rounded" style={{ background: C.brickLight, color: C.brick, border: `1px solid ${C.brick}` }}>Building permits could not be loaded</span>}
          {abatements.error && <span className="text-xs px-2 py-1 rounded" style={{ background: C.brickLight, color: C.brick, border: `1px solid ${C.brick}` }}>Tax abatements could not be loaded</span>}
          {unitRemovals.error && <span className="text-xs px-2 py-1 rounded" style={{ background: C.hillLight, color: C.hill, border: `1px solid ${C.hill}` }}>Housing unit activity could not be loaded</span>}
          {incentiveRows.error && <span className="text-xs px-2 py-1 rounded" style={{ background: C.hillLight, color: C.hill, border: `1px solid ${C.hill}` }}>City incentives could not be loaded</span>}
        </div>
      )}

      {isLoading && (
        <div className="flex flex-col gap-3 mb-6" aria-busy="true">
          <div className="h-8 rounded animate-pulse w-48" style={{ background: C.limestone }} />
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-20 rounded animate-pulse" style={{ background: C.limestone }} />
          ))}
        </div>
      )}

      {!isLoading && scoredRecords.length > 0 && (
        <div className="flex flex-col gap-6">
          <CityScatterChart
            records={scoredRecords}
            selected={selected}
            onSelect={setSelected}
            onShow={showNeighborhood}
            filter={filter}
            onTabChange={onTabChange}
          />

          <div ref={detailRef} style={{ scrollMarginTop: 67 }}>
          {!selectedRecord && (
            <div
              className="flex items-center justify-center h-28 rounded-md px-4 text-center"
              style={{ border: `1px dashed ${C.rule}` }}
            >
              <p className="text-sm" style={{ color: C.muted }}>
                Select a neighborhood in the chart, the list or the table to see its figures
              </p>
            </div>
          )}

          {selectedRecord && (
            <div className="page-paper rounded-md overflow-hidden" style={{ border: `1px solid ${C.rule}` }}>
              <div
                className="px-5 py-4"
                style={{
                  background: PHASE_CONFIG[selectedRecord.phase].bgColor,
                  borderBottom: `1px solid ${PHASE_CONFIG[selectedRecord.phase].borderColor}`,
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold serif" style={{ color: C.ink }}>{selectedRecord.name}</h2>
                    <div className="mt-1">
                      <PhaseBadge phase={selectedRecord.phase} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="p-1 rounded"
                    style={{ color: C.muted }}
                    aria-label="Close details"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="p-5 flex flex-col gap-6">

                {(() => {
                  const syn = PHASE_SYNTHESIS[selectedRecord.phase]
                  return (
                    <div
                      className="rounded-md px-4 py-3 space-y-2"
                      style={{ background: syn.bgColor, border: `1px solid ${syn.borderColor}` }}
                    >
                      <p className="text-sm font-semibold" style={{ color: syn.textColor }}>{syn.headline}</p>
                      <p className="text-xs leading-relaxed" style={{ color: C.ink }}>{syn.interpretation}</p>
                      <div className="pt-2 mt-1" style={{ borderTop: `1px solid ${syn.borderColor}` }}>
                        <p className="text-[11px] font-bold uppercase tracking-widest mb-1.5" style={{ color: syn.textColor }}>What you can do</p>
                        <p className="text-[13px] leading-relaxed font-medium" style={{ color: C.ink }}>{syn.action}</p>
                      </div>
                      <div className="pt-2 mt-1" style={{ borderTop: `1px solid ${C.rule}` }}>
                        <CivicOrgsPanel categories={syn.orgCategories} neighborhood={selectedRecord.key} intro="Organizations working on this:" />
                      </div>
                    </div>
                  )
                })()}

                {/* Two-axis profile */}
                <div>
                  <div className="smallcaps mb-3" style={{ color: C.muted }}>Two-axis profile</div>
                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <QuadrantPlot record={selectedRecord} />
                    <div className="flex flex-col gap-3 flex-1 min-w-0 w-full">
                      {([
                        { label: 'Vulnerability score', value: selectedRecord.vulnerability, color: C.brick },
                        { label: 'Pressure score', value: selectedRecord.pressure, color: C.river },
                      ]).map(({ label, value, color }) => (
                        <div key={label}>
                          <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: C.muted }}>{label}</p>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-3 rounded-full overflow-hidden relative" style={{ background: C.limestone }}>
                              <div className="h-full rounded-full" style={{ width: `${value ?? 0}%`, background: color }} />
                              <div className="absolute top-0 bottom-0" style={{ left: '50%', width: 1, background: C.muted, opacity: 0.6 }} aria-hidden="true" />
                            </div>
                            <span className="text-sm font-bold w-20 text-right" style={{ color: C.ink }}>
                              {value !== null ? value : 'Not scored'}
                            </span>
                          </div>
                        </div>
                      ))}
                      <p className="text-[11px]" style={{ color: C.muted }}>
                        Percentiles among Cincinnati neighborhoods; the line marks the median (50).
                      </p>
                    </div>
                  </div>
                </div>

                <hr style={{ borderColor: C.rule }} />

                {/* Vulnerability factors */}
                <div>
                  <div className="smallcaps mb-3" style={{ color: C.muted }}>Vulnerability</div>
                  {selectedRecord.censusNote && (
                    <p className="text-xs mb-3 rounded px-3 py-2" style={{ color: C.brick, background: C.brickLight }}>
                      {selectedRecord.censusNote} For that reason it has no vulnerability score.
                    </p>
                  )}
                  {selectedRecord.population < SMALL_POPULATION && !selectedRecord.censusNote && (
                    <p className="text-xs mb-3" style={{ color: C.muted }}>
                      {selectedRecord.name} has fewer than {SMALL_POPULATION.toLocaleString()} residents, so these
                      survey figures have wide margins of error.
                    </p>
                  )}
                  <div className="flex flex-col gap-3">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <p className="text-sm" style={{ color: C.ink }}>Rent burden</p>
                        <p className="text-xs" style={{ color: C.muted }}>
                          Renter households paying more than 30% of income on rent
                          {city?.rentBurdenRate != null ? ` · city ${city.rentBurdenRate.toFixed(0)}%` : ''}
                        </p>
                      </div>
                      <span className="text-sm" style={rentBurdenStyle(selectedRecord.rentBurdenRate)}>
                        {selectedRecord.rentBurdenRate !== null ? `${selectedRecord.rentBurdenRate.toFixed(1)}%` : 'Not available'}
                      </span>
                    </div>
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <p className="text-sm" style={{ color: C.ink }}>Median household income</p>
                        <p className="text-xs" style={{ color: C.muted }}>
                          {city?.medianHouseholdIncome != null ? `City median $${Math.round(city.medianHouseholdIncome).toLocaleString()}` : 'Census estimate'}
                          {acsVintage ? ` · ${acsVintage}` : ''}
                        </p>
                      </div>
                      <span className="text-sm" style={incomeStyle(selectedRecord.medianIncome)}>
                        {selectedRecord.medianIncome !== null ? fmtIncome(selectedRecord.medianIncome) : 'Not available'}
                      </span>
                    </div>
                  </div>
                  {onTabChange && (
                    <button
                      type="button"
                      onClick={() => onTabChange('neighborhoods', { neighborhood: selectedRecord.key })}
                      className="mt-3 text-xs font-medium hover:underline"
                      style={{ color: C.river }}
                    >
                      Full profile of {selectedRecord.name} →
                    </button>
                  )}
                </div>

                <hr style={{ borderColor: C.rule }} />

                {/* Pressure factors */}
                <div>
                  <div className="smallcaps mb-3" style={{ color: C.muted }}>Pressure</div>
                  <div className="flex flex-col gap-3">
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <p className="text-sm" style={{ color: C.ink }}>Change in building permits</p>
                        <p className="text-xs" style={{ color: C.muted }}>
                          {selectedRecord.permitsRecent.toLocaleString()} in the 3 years to {fmtDay(windows.permitEnd)}, {selectedRecord.permitsPrior.toLocaleString()} in the 3 years before
                          {selectedRecord.permitChange === null ? ` (too few before to compare; fewer than ${MIN_PRIOR_PERMITS})` : ''}
                        </p>
                        {sharedPermitNote(selectedNb) && (
                          <p className="text-xs" style={{ color: C.muted }}>{sharedPermitNote(selectedNb)}</p>
                        )}
                      </div>
                      <span className="text-sm font-medium" style={{ color: C.ink }}>
                        {selectedRecord.permitChange !== null ? fmtSigned(selectedRecord.permitChange) : 'Not computed'}
                      </span>
                    </div>
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <p className="text-sm" style={{ color: C.ink }}>Residential tax abatements</p>
                        <p className="text-xs" style={{ color: C.muted }}>
                          {selectedRecord.abatements} approved in the last 3 years
                        </p>
                      </div>
                      <span className="text-sm font-medium" style={{ color: C.ink }}>
                        {selectedRecord.abatementRate !== null ? `${selectedRecord.abatementRate.toFixed(1)} per 1,000 residents` : 'Not available'}
                      </span>
                    </div>
                    <div className="flex justify-between items-start gap-4">
                      <div>
                        <p className="text-sm" style={{ color: C.ink }}>Housing units removed <span style={{ color: C.muted }}>(not scored)</span></p>
                        <p className="text-xs" style={{ color: C.muted }}>
                          Units removed by permits in the last 3 years, such as a two-family house converted to one
                        </p>
                      </div>
                      <span className="text-sm font-medium" style={{ color: C.ink }}>
                        {unitRemovals.error ? 'Not available' : selectedRecord.unitsRemoved}
                      </span>
                    </div>
                  </div>
                </div>

                {unitRowsForSelected.length > 0 && (
                  <>
                    <hr style={{ borderColor: C.rule }} />
                    <div>
                      <h3 className="text-sm font-semibold mb-1" style={{ color: C.ink }}>Permits that removed housing units</h3>
                      <p className="text-xs mb-3" style={{ color: C.muted }}>
                        Last three years. Source: City of Cincinnati, Housing Unit Activity, which lists far fewer
                        permits after mid-2025 than before, so recent ones may be missing.
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr style={{ background: C.limestone, borderBottom: `1px solid ${C.rule}` }}>
                              <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Address</th>
                              <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Work described</th>
                              <th scope="col" className="text-center py-2 px-2 font-semibold" style={{ color: C.muted }}>Units</th>
                              <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Issued</th>
                            </tr>
                          </thead>
                          <tbody>
                            {unitRowsForSelected.map((r, i) => (
                              <tr key={i} style={{ borderBottom: `1px solid ${C.rule}`, background: i % 2 === 0 ? C.paper : C.limestone }}>
                                <td className="py-1.5 px-2 whitespace-nowrap" style={{ color: C.ink }}>{r.address || '—'}</td>
                                <td className="py-1.5 px-2 max-w-[280px] truncate" style={{ color: C.muted }} title={r.permit_description ?? ''}>{r.permit_description || '—'}</td>
                                <td className="py-1.5 px-2 text-center font-medium" style={{ color: C.ink }}>−{num(r.units_removed)}</td>
                                <td className="py-1.5 px-2 whitespace-nowrap" style={{ color: C.muted }}>{fmtCompactDate(r.issued_date)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}

                <hr style={{ borderColor: C.rule }} />

                {/* City incentives in this neighborhood */}
                <div>
                  <h3 className="text-sm font-semibold mb-1" style={{ color: C.ink }}>City economic-development incentives here</h3>
                  <p className="text-xs mb-3" style={{ color: C.muted }}>
                    Tax abatements, TIF, grants, loans, job-creation credits and below-market land sales recorded by
                    the City{incentiveYears ? ` (approvals ${incentiveYears.first}–${incentiveYears.last})` : ''}.
                    Values are the City&rsquo;s estimates at approval. Source: Commercial Economic Incentives.
                  </p>
                  {incentiveRows.error ? (
                    <p className="text-sm italic" style={{ color: C.muted }}>The City&rsquo;s incentive records could not be loaded.</p>
                  ) : incentivesForSelected.length === 0 ? (
                    <p className="text-sm italic" style={{ color: C.muted }}>The City&rsquo;s records list no incentives in {selectedRecord.name}.</p>
                  ) : (
                    <>
                      {(() => {
                        const total = incentivesForSelected.reduce((s, i) => s + i.value, 0)
                        const loans = incentivesForSelected.filter(i => isLoan(i.programType)).reduce((s, i) => s + i.value, 0)
                        return (
                          <div className="rounded-md px-3 py-2 mb-3 text-sm font-semibold inline-flex flex-wrap gap-x-2 items-center"
                            style={{ background: C.riverLight, color: C.riverDeep, border: `1px solid ${C.river}` }}>
                            <span>{money(total)} estimated across {incentivesForSelected.length} incentive{incentivesForSelected.length === 1 ? '' : 's'}</span>
                            {loans > 0 && <span className="font-normal text-xs">(includes {money(loans)} in loans, which are repaid)</span>}
                          </div>
                        )
                      })()}
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr style={{ background: C.limestone, borderBottom: `1px solid ${C.rule}` }}>
                              <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Organization</th>
                              <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Project</th>
                              <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Type</th>
                              <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.muted }}>Estimated value</th>
                              <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Approved</th>
                            </tr>
                          </thead>
                          <tbody>
                            {incentivesForSelected.slice(0, 25).map((inc, i) => (
                              <tr key={inc.id} style={{ borderBottom: `1px solid ${C.rule}`, background: i % 2 === 0 ? C.paper : C.limestone }}>
                                <td className="py-1.5 px-2 font-medium max-w-[160px] truncate" style={{ color: C.ink }} title={inc.org}>{inc.org || '—'}</td>
                                <td className="py-1.5 px-2 max-w-[160px] truncate" style={{ color: C.muted }} title={inc.project}>{inc.project || '—'}</td>
                                <td className="py-1.5 px-2" style={{ color: C.muted }}>{inc.programType || '—'}</td>
                                <td className="py-1.5 px-2 text-right font-medium" style={{ color: C.ink }}>
                                  {inc.value > 0 ? `$${Math.round(inc.value).toLocaleString()}` : '—'}
                                </td>
                                <td className="py-1.5 px-2 whitespace-nowrap" style={{ color: C.muted }}>{inc.approved ? fmtDay(inc.approved) : '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {incentivesForSelected.length > 25 && (
                          <p className="text-xs mt-1" style={{ color: C.muted }}>
                            Showing the 25 most recent of {incentivesForSelected.length}. The Owner / Developer Search lists every incentive for an organization.
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <hr style={{ borderColor: C.rule }} />

                {/* Pending demolitions */}
                <div>
                  <h3 className="text-sm font-semibold mb-1" style={{ color: C.ink }}>Pending City demolitions</h3>
                  <p className="text-xs mb-3" style={{ color: C.muted }}>
                    Buildings the City&rsquo;s hazard-abatement program has condemned and is preparing to demolish,
                    newest cases first. &ldquo;Ready for Bid&rdquo; means a hearing declared the building a public
                    nuisance and the demolition can be put out to bid to contractors. Most are vacant. Source: City
                    of Cincinnati, Code Enforcement.
                  </p>
                  {!demolitions || demolitions.key !== selectedRecord.key || demolitions.rows === null ? (
                    <div className="h-12 rounded animate-pulse" style={{ background: C.limestone }} />
                  ) : demolitions.error ? (
                    <p className="text-sm italic" style={{ color: C.muted }}>Demolition records could not be loaded.</p>
                  ) : demolitions.rows.length === 0 ? (
                    <p className="text-sm italic" style={{ color: C.muted }}>No pending City demolitions are recorded in {selectedRecord.name}.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr style={{ background: C.limestone, borderBottom: `1px solid ${C.rule}` }}>
                            <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Address</th>
                            <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Status</th>
                            <th scope="col" className="text-left py-2 px-2 font-semibold" style={{ color: C.muted }}>Case opened</th>
                          </tr>
                        </thead>
                        <tbody>
                          {demolitions.rows.map((d, i) => (
                            <tr key={i} style={{ borderBottom: `1px solid ${C.rule}`, background: i % 2 === 0 ? C.paper : C.limestone }}>
                              <td className="py-1.5 px-2 whitespace-nowrap" style={{ color: C.ink }}>{d.full_address || '—'}</td>
                              <td className="py-1.5 px-2" style={{ color: C.muted }}>{d.data_status_display || '—'}</td>
                              <td className="py-1.5 px-2 whitespace-nowrap" style={{ color: C.muted }}>{d.entered_date ? fmtDay(d.entered_date.slice(0, 10)) : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}
          </div>

          <NeighborhoodTable records={scoredRecords} selected={selected} onShow={showNeighborhood} />
        </div>
      )}

      {!isLoading && scoredRecords.length === 0 && (
        <div className="text-center py-16" style={{ color: C.muted }}>
          <p className="text-sm">
            {coreError
              ? 'The index could not be computed because a data source did not load. Please try refreshing the page.'
              : 'No neighborhood data could be loaded. Please try refreshing the page.'}
          </p>
        </div>
      )}

      {/* City incentive leaderboard */}
      {!isLoading && leaderboard.length > 0 && (
        <div className="mt-12 pt-8" style={{ borderTop: `1px solid ${C.rule}` }}>
          <div className="flex items-baseline gap-3 mb-2">
            <span className="serif font-medium" style={{ fontSize: 28, color: C.ochre, lineHeight: 1 }}>02</span>
            <span className="smallcaps" style={{ color: C.muted, fontSize: 11, letterSpacing: '0.1em' }}>City incentives</span>
          </div>
          <h2 className="serif font-medium leading-tight mb-3" style={{ fontSize: 30, letterSpacing: '-0.015em', color: C.ink, maxWidth: 700 }}>
            Who receives the City&rsquo;s largest economic-development incentives
          </h2>
          <p className="serif mb-4" style={{ fontSize: 16, lineHeight: 1.65, color: C.muted, maxWidth: 680 }}>
            Organizations ranked by the estimated value of the City incentives recorded for their projects:
            tax abatements, tax-increment financing, grants, loans, job-creation tax credits and sales of City
            land below market price. Developers, employers, nonprofits and public authorities all appear, and
            they use these programs for different purposes.
            {incentiveYears && <> The City&rsquo;s records cover approvals from {incentiveYears.first} to {incentiveYears.last}.</>}
          </p>

          <div className="mb-5">
            <button
              type="button"
              onClick={() => setGlossaryOpen(o => !o)}
              aria-expanded={glossaryOpen}
              className="text-[11px] flex items-center gap-1.5 rounded-sm px-2.5 py-1 transition"
              style={{
                border: `1px solid ${C.ochre}`,
                color: glossaryOpen ? C.paper : C.ochre,
                background: glossaryOpen ? C.ochre : 'transparent',
              }}
            >
              <span style={{ fontSize: 10 }} aria-hidden="true">ⓘ</span> What do these incentive types mean?
            </button>
            {glossaryOpen && (
              <div className="mt-2 rounded-md p-4" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
                <div className="grid gap-x-6 gap-y-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(300px, 100%), 1fr))' }}>
                  {Object.entries(PROGRAM_TYPE_GLOSSARY).map(([term, def]) => (
                    <div key={term}>
                      <span className="text-[11px] font-bold" style={{ color: C.ink }}>{term}</span>
                      <p className="text-[11px] mt-0.5 leading-snug" style={{ color: C.muted }}>{def}</p>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] mt-3 italic" style={{ color: C.muted }}>
                  <strong>Below-market land sales:</strong> City-owned land is often sold through the Port of Greater
                  Cincinnati Development Authority. Community land trusts and nonprofits can submit proposals.{' '}
                  <a href="https://www.cincinnatiport.org/" target="_blank" rel="noopener noreferrer" style={{ color: C.river }}>cincinnatiport.org →</a>
                </p>
              </div>
            )}
          </div>

          <div className="page-paper rounded-md overflow-hidden" style={{ border: `1px solid ${C.rule}` }}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" style={{ borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${C.rule}` }}>
                    {[
                      { label: 'Organization', cls: 'text-left px-5' },
                      { label: 'Use', cls: 'text-left px-4' },
                      { label: 'Neighborhoods', cls: 'text-left px-4 hidden md:table-cell' },
                      { label: 'First approved', cls: 'text-right px-4 hidden sm:table-cell' },
                      { label: 'Projects', cls: 'text-right px-4' },
                      { label: 'Estimated value', cls: 'text-right px-5' },
                    ].map(h => (
                      <th key={h.label} scope="col" className={`py-3 ${h.cls}`}
                        style={{ color: C.muted, fontSize: 11, letterSpacing: '0.08em', fontWeight: 600, textTransform: 'uppercase' }}>
                        {h.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry) => {
                    const useStyle: React.CSSProperties =
                      entry.useType === 'Residential' ? { background: C.hillLight, color: '#3d5527', border: `1px solid ${C.hill}` } :
                      entry.useType === 'Mixed Use'   ? { background: C.riverLight, color: C.riverDeep, border: `1px solid ${C.rule}` } :
                                                        { background: C.limestone, color: C.muted, border: `1px solid ${C.rule}` }
                    return (
                      <tr key={entry.name} style={{ borderBottom: `1px solid ${C.rule}` }}>
                        <td className="py-3 px-5">
                          <span className="font-semibold block leading-tight" style={{ color: C.ink }}>{entry.name}</span>
                          {entry.loans > 0 && (
                            <span className="block mt-0.5 text-[11px]" style={{ color: C.muted }}>
                              includes {money(entry.loans)} in City loans, which are repaid
                            </span>
                          )}
                          {entry.hasLowIncomeFunds && (
                            <span className="block mt-0.5 text-[11px] font-medium" style={{ color: C.hill }}>
                              includes HOME or CDBG funds (federal low-income programs)
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium" style={useStyle}>
                            {entry.useType}
                          </span>
                        </td>
                        <td className="py-3 px-4 hidden md:table-cell text-xs max-w-xs truncate" style={{ color: C.muted }} title={entry.neighborhoods}>
                          {entry.neighborhoods || '—'}
                        </td>
                        <td className="py-3 px-4 text-right hidden sm:table-cell text-xs" style={{ color: C.muted }}>
                          {entry.firstYear ?? '—'}
                        </td>
                        <td className="py-3 px-4 text-right" style={{ color: C.muted }}>{entry.projectCount}</td>
                        <td className="py-3 px-5 text-right font-bold" style={{ color: C.ink }}>
                          {money(entry.total)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3" style={{ borderTop: `1px solid ${C.rule}` }}>
              <p className="text-xs" style={{ color: C.muted }}>
                Source: City of Cincinnati Open Data, Commercial Economic Incentives (m76i-p5p9). Values are the
                City&rsquo;s estimated program values at approval; loans are counted at their full amount although
                they are repaid. The City&rsquo;s file repeats an incentive&rsquo;s full value on every parcel it
                covers, so this table counts each incentive once, by project number. Names that differ only in
                capitalization or punctuation, or that add the organization&rsquo;s initials in parentheses, are
                combined; other spellings of the same organization, and affiliated companies, appear separately.
                Showing the top 25.
              </p>
            </div>
          </div>
        </div>
      )}

      <p className="serif italic text-[12px] pt-6 mt-4" style={{ color: C.muted, borderTop: `1px solid ${C.rule}` }}>
        Sources: City of Cincinnati Open Data: Building Permits (uhjb-xac9), Residential Tax Abatements
        (tkp7-yf64), Housing Unit Activity (xedz-tk7q), Code Enforcement (cncm-znd6), Commercial Economic
        Incentives (m76i-p5p9). U.S. Census Bureau, American Community Survey 5-year estimates
        {acsVintage ? ` (${acsVintage})` : ''}, apportioned to the City&rsquo;s 50 Statistical Neighborhood
        Approximations.
      </p>

      </>}

    </div>
  )
}

export default DisplacementTab
