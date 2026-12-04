/**
 * Owner Activity Tab
 *
 * Primary question: "Who is responsible for what's happening at this address,
 * and what's their track record across Cincinnati?"
 *
 * Designed for advocates and organizers — not a data dump, but a briefing.
 *
 * Two modes:
 *   1. By Address (primary) — geocode an address, show City records nearby,
 *      surface permit filers, offer a one-click search for their name.
 *   2. By Owner Name — search by LLC / developer name, show city-wide portfolio,
 *      unit removals, and city subsidy receipts.
 *
 * Data sources:
 *   - Private lot clean-up cases   pk9w-99n6  (bounding box; the City's
 *     Private Lot Abatement Program: tall grass, litter, dumping)
 *   - Code enforcement cases       cncm-znd6  (house number and street, like permits)
 *   - Building permits             uhjb-xac9  (address string + name search)
 *   - Housing unit activity        xedz-tk7q  (name search)
 *   - City economic incentives     m76i-p5p9  (name search; the file repeats an
 *     incentive on every parcel it covers, so it is counted once per project)
 *
 * Limitation: Cincinnati Open Data has no "owner of record" field. The
 * companyname in permit records is the permit applicant — often the owner
 * or their LLC, but not always. The UI is explicit about this.
 *
 * A name search matches any record whose name contains the text typed, so it
 * can gather unrelated organizations with similar names. The page therefore
 * draws no conclusions about an owner (an earlier version flagged "subsidies
 * while reducing housing units" from such matches) and suggests no example
 * names of private companies.
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { fetchSODA, formatDate } from '../../utils/api'
import { CivicOrgsPanel, DataAttribution } from '../../components/ui'
import { C } from '../../components/ui/DesignAtoms'
import { fmtDay, uniqueBy } from '../../utils/soql'
import { lotCleanupLabel, LOT_CLEANUP_PROGRAM } from '../../data/lotCleanup'

// ── Types ──────────────────────────────────────────────────────────────────────

interface MapboxFeature {
  place_name: string
  center: [number, number]
}

interface GeocodedAddress {
  lat: number
  lng: number
  formatted: string
  streetNum: string
  streetName: string // first word only — used in LIKE query
}

interface LotCleanupRecord {
  full_address?: string
  sr_sub_type?: string
  enf_sub_type?: string
  sr_recd_date?: string
  enf_recd_date?: string
  sr_status?: string
  enf_status?: string
  latitude?: string
  longitude?: string
}

interface CodeCaseRecord {
  number_key?: string
  full_address?: string
  comp_type_desc?: string
  data_status_display?: string
  status_class?: string
  entered_date?: string
  url?: string
}

interface PermitRecord {
  originaladdress1?: string
  neighborhood?: string
  companyname?: string
  permittypemapped?: string
  applieddate?: string
  statuscurrent?: string
  permitnum?: string
  estprojectcostdec?: string
}

interface UnitActivityRecord {
  address?: string
  neighborhood?: string
  title?: string
  units_added?: string
  units_removed?: string
  permit_description?: string
  issued_date?: string
  number_key?: string
}

interface CRARecord {
  project_no?: string
  organization_legal_name?: string
  project_name?: string
  community_council_neighborhood?: string
  est_program_total_value?: string
  program_type?: string
  approved_by_city_council?: string
  site_street_address?: string
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function clean(s: string | undefined): string {
  return (s ?? '').replace(/^"|"$/g, '').trim()
}

function isReal(n: string | undefined): n is string {
  return !!n && n !== 'N/A' && n.trim() !== ''
}

function bboxWhere(
  lat: number, lng: number, radiusM: number,
  latCol: string, lonCol: string
): string {
  const dLat = radiusM / 111320
  const dLon = radiusM / (111320 * Math.cos(lat * Math.PI / 180))
  return (
    `${latCol} IS NOT NULL AND ${lonCol} IS NOT NULL AND ` +
    `${latCol} >= ${(lat - dLat).toFixed(6)} AND ${latCol} <= ${(lat + dLat).toFixed(6)} AND ` +
    `${lonCol} >= ${(lng - dLon).toFixed(6)} AND ${lonCol} <= ${(lng + dLon).toFixed(6)}`
  )
}

/** Window for the address view's counts: the last three years, as 'YYYY-MM-DD'. */
function threeYearsAgo(): string {
  const d = new Date()
  d.setFullYear(d.getFullYear() - 3)
  return d.toISOString().slice(0, 10)
}

/** CAGIS case links: only the County's own report pages, over https. */
function caseUrl(u: string | undefined): string | null {
  if (!u) return null
  const https = u.replace(/^http:/i, 'https:')
  return /^https:\/\/cagismaps\.hamilton-co\.org\//i.test(https) ? https : null
}

const CODE_CASE_LIMIT = 50

/** "20260528000000" (Housing Unit Activity dates) → "May 28, 2026". */
function fmtCompactDate(v: string | undefined): string {
  if (!v || !/^\d{8}/.test(v)) return '—'
  return fmtDay(`${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`)
}

const GEOCODING_KEY = import.meta.env.VITE_GEOCODING_API_KEY as string | undefined

// Rows fetched per name search. A search that reaches a limit shows "+" and says so.
const UNIT_LIMIT = 500
const CRA_LIMIT = 200
const PERMIT_LIMIT = 300

function money(v: number): string {
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `$${Math.round(v / 1_000)}K`
  return `$${Math.round(v).toLocaleString()}`
}

// ── Sub-components ────────────────────────────────────────────────────────────

const SectionDivider: React.FC<{ label: string }> = ({ label }) => (
  <div className="flex items-center gap-3 mt-2">
    <span className="text-xs font-bold uppercase tracking-widest" style={{ color: C.muted }}>{label}</span>
    <div className="flex-1 h-px" style={{ background: C.rule }} />
  </div>
)

const StatBox: React.FC<{
  value: React.ReactNode
  label: string
  style?: React.CSSProperties
}> = ({ value, label, style }) => (
  <div className="rounded-md p-3 text-center" style={{ background: C.limestone }}>
    <div className="text-2xl font-bold" style={style ?? { color: C.ink }}>{value}</div>
    <div className="text-[10px] mt-0.5 uppercase tracking-wide leading-tight" style={{ color: C.muted }}>{label}</div>
  </div>
)

// ── Main component ────────────────────────────────────────────────────────────

const OwnerActivity: React.FC = () => {
  const [mode, setMode] = useState<'address' | 'owner'>('address')

  // ── ADDRESS MODE state ────────────────────────────────────────────────────
  const [addrInput, setAddrInput] = useState('')
  const [addrSuggestions, setAddrSuggestions] = useState<MapboxFeature[]>([])
  const [selectedAddr, setSelectedAddr] = useState<GeocodedAddress | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [lotCleanups, setLotCleanups] = useState<LotCleanupRecord[] | null>(null)
  const [lotCount, setLotCount] = useState<number | null>(null)
  const [codeCases, setCodeCases] = useState<CodeCaseRecord[] | null>(null)
  const [addrPermits, setAddrPermits] = useState<PermitRecord[] | null>(null)
  const [addrLoading, setAddrLoading] = useState(false)
  const [addrError, setAddrError] = useState<string | null>(null)

  // ── OWNER MODE state ──────────────────────────────────────────────────────
  const [ownerInput, setOwnerInput] = useState('')
  const [submittedOwner, setSubmittedOwner] = useState('')
  const [unitActivity, setUnitActivity] = useState<UnitActivityRecord[] | null>(null)
  const [craResults, setCraResults] = useState<CRARecord[] | null>(null)
  const [ownerPermits, setOwnerPermits] = useState<PermitRecord[] | null>(null)
  const [ownerLoading, setOwnerLoading] = useState(false)
  const [ownerError, setOwnerError] = useState<string | null>(null)

  // ── Address autocomplete ──────────────────────────────────────────────────
  const handleAddrChange = useCallback((value: string) => {
    setAddrInput(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (value.length < 3) { setAddrSuggestions([]); return }
    const apiKey = GEOCODING_KEY
    if (!apiKey) return
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(value)}.json` +
          `?country=US&bbox=-84.82,39.03,-84.26,39.35&types=address&access_token=${apiKey}`
        )
        if (!res.ok) throw new Error(`Geocoding HTTP ${res.status}`)
        const data = await res.json()
        setAddrSuggestions((data.features ?? []).slice(0, 6) as MapboxFeature[])
      } catch { setAddrSuggestions([]) }
    }, 300)
  }, [])

  const handleAddrSelect = useCallback((feature: MapboxFeature) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    const addr = feature.place_name.split(',')[0].trim()
    const parts = addr.split(/\s+/)
    const streetNum = parts[0]
    // First word of street name only — LIKE query catches "MAIN ST" and "MAIN STREET"
    const streetNameFirst = parts[1] ?? ''
    setSelectedAddr({
      lat: feature.center[1],
      lng: feature.center[0],
      formatted: feature.place_name,
      streetNum,
      streetName: streetNameFirst,
    })
    setAddrInput(feature.place_name)
    setAddrSuggestions([])
    setLotCleanups(null)
    setLotCount(null)
    setCodeCases(null)
    setAddrPermits(null)
    setAddrError(null)
  }, [])

  // ── Address data fetch ────────────────────────────────────────────────────
  useEffect(() => {
    if (!selectedAddr) return
    const { lat, lng, streetNum, streetName } = selectedAddr
    setAddrLoading(true)
    setAddrError(null)

    const since = threeYearsAgo()
    const lotsWhere = `${bboxWhere(lat, lng, 300, 'latitude', 'longitude')} AND sr_recd_date >= '${since}T00:00:00'`
    const num = streetNum.replace(/'/g, "''")
    const street = streetName.toUpperCase().replace(/'/g, "''")
    const streetQuery = `upper(originaladdress1) LIKE '${num} ${street}%'`
    // CAGIS addresses sometimes put two spaces after the house number ("2601  BEEKMAN ST").
    const caseQuery = `city_id = 'CINC' AND (upper(full_address) LIKE '${num} ${street}%' OR upper(full_address) LIKE '${num}  ${street}%')`

    Promise.all([
      fetchSODA<LotCleanupRecord>('pk9w-99n6', {
        $where: lotsWhere,
        $limit: 6,
        $order: 'sr_recd_date DESC',
      }),
      fetchSODA<{ n?: string }>('pk9w-99n6', {
        $select: 'count(*) as n',
        $where: lotsWhere,
      }),
      fetchSODA<CodeCaseRecord>('cncm-znd6', {
        $where: caseQuery,
        $select: 'number_key,full_address,comp_type_desc,data_status_display,status_class,entered_date,url',
        $limit: CODE_CASE_LIMIT,
        $order: 'entered_date DESC',
      }),
      fetchSODA<PermitRecord>('uhjb-xac9', {
        $where: streetQuery,
        $select: 'originaladdress1,companyname,permittypemapped,applieddate,statuscurrent,permitnum,estprojectcostdec',
        $limit: 100,
        $order: 'applieddate DESC',
      }),
    ])
      .then(([lots, lotTotal, cases, permits]) => {
        setLotCleanups(lots.data)
        setLotCount(Number(lotTotal.data[0]?.n ?? 0) || 0)
        setCodeCases(uniqueBy(cases.data, c => c.number_key))  // the City's file repeats some cases
        setAddrPermits(permits.data)
      })
      .catch((e) => setAddrError(String(e)))
      .finally(() => setAddrLoading(false))
  }, [selectedAddr])

  // ── Owner name search ─────────────────────────────────────────────────────
  const handleOwnerSearch = useCallback(async (name?: string) => {
    const q = (name ?? ownerInput).trim()
    if (!q || q.length < 3) return
    setSubmittedOwner(q)
    setOwnerLoading(true)
    setOwnerError(null)
    setUnitActivity(null)
    setCraResults(null)
    setOwnerPermits(null)

    const upper = q.toUpperCase().replace(/'/g, "''")
    try {
      const [unitRes, craRes, permitsRes] = await Promise.all([
        fetchSODA<UnitActivityRecord>('xedz-tk7q', {
          $where: `upper(title) LIKE '%${upper}%'`,
          $select: 'address,neighborhood,title,units_added,units_removed,permit_description,issued_date,number_key',
          $limit: UNIT_LIMIT,
          $order: 'issued_date DESC',
        }),
        fetchSODA<CRARecord>('m76i-p5p9', {
          $where: `upper(organization_legal_name) LIKE '%${upper}%'`,
          $select: 'project_no,organization_legal_name,project_name,community_council_neighborhood,est_program_total_value,program_type,approved_by_city_council,site_street_address',
          $limit: CRA_LIMIT,
          $order: 'approved_by_city_council DESC',
        }),
        fetchSODA<PermitRecord>('uhjb-xac9', {
          $where: `upper(companyname) LIKE '%${upper}%'`,
          $select: 'originaladdress1,neighborhood,companyname,permittypemapped,applieddate,statuscurrent,permitnum',
          $limit: PERMIT_LIMIT,
          $order: 'applieddate DESC',
        }),
      ])
      setUnitActivity(unitRes.data)
      setCraResults(craRes.data)
      setOwnerPermits(permitsRes.data)
    } catch (e) {
      setOwnerError(String(e))
    } finally {
      setOwnerLoading(false)
    }
  }, [ownerInput])

  // Pivot: pre-fill owner search from address mode
  const pivotToOwner = useCallback((name: string) => {
    const cleaned = clean(name)
    setMode('owner')
    setOwnerInput(cleaned)
    handleOwnerSearch(cleaned)
  }, [handleOwnerSearch])

  // ── Address mode derived values ───────────────────────────────────────────
  const openCases = useMemo(() =>
    (codeCases ?? []).filter(c => c.status_class === 'OPEN').length,
    [codeCases])

  const recentCases = useMemo(() => {
    const since = threeYearsAgo()
    return (codeCases ?? []).filter(c => (c.entered_date ?? '').slice(0, 10) >= since).length
  }, [codeCases])

  const permitFilers = useMemo(() => {
    const names = new Set<string>()
    for (const p of addrPermits ?? []) {
      const n = clean(p.companyname)
      if (n && n.length > 2) names.add(n)
    }
    return Array.from(names).slice(0, 6)
  }, [addrPermits])

  const addrHasData = lotCleanups !== null && codeCases !== null

  // ── Owner mode derived values ─────────────────────────────────────────────
  const unitRemovals = useMemo(() =>
    (unitActivity ?? []).filter(r => (parseInt(r.units_removed ?? '0', 10) || 0) > 0),
    [unitActivity])

  const totalRemoved = useMemo(() =>
    (unitActivity ?? []).reduce((s, r) => s + (parseInt(r.units_removed ?? '0', 10) || 0), 0),
    [unitActivity])

  const totalAdded = useMemo(() =>
    (unitActivity ?? []).reduce((s, r) => s + (parseInt(r.units_added ?? '0', 10) || 0), 0),
    [unitActivity])

  // The City's file repeats an incentive, full value included, on every parcel it covers.
  const craUnique = useMemo(() => {
    const seen = new Set<string>()
    return (craResults ?? []).filter((r, i) => {
      const id = r.project_no || `row-${i}`
      if (seen.has(id)) return false
      seen.add(id)
      return true
    })
  }, [craResults])

  const totalSubsidy = useMemo(() =>
    craUnique.reduce((s, r) => s + (parseFloat(r.est_program_total_value ?? '0') || 0), 0),
    [craUnique])

  const ownerNeighborhoods = useMemo(() => {
    const seen = new Set<string>()
    for (const r of unitActivity ?? []) if (isReal(r.neighborhood)) seen.add(r.neighborhood!)
    for (const r of ownerPermits ?? []) if (isReal(r.neighborhood)) seen.add(r.neighborhood!)
    for (const r of craResults ?? []) if (isReal(r.community_council_neighborhood)) seen.add(r.community_council_neighborhood!)
    return Array.from(seen).sort()
  }, [unitActivity, ownerPermits, craResults])

  const ownerHasResults = unitActivity !== null || craResults !== null

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 max-w-4xl">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold mb-1" style={{ color: C.ink }}>Owner &amp; Property Activity</h1>
        <p className="text-sm leading-relaxed max-w-2xl" style={{ color: C.muted }}>
          For tenants, advocates, and organizers. Start with an address to see the City&rsquo;s records for it
          and who has filed permits there, then search that name across the City&rsquo;s records.
        </p>
      </div>

      {/* Mode switcher */}
      <div className="flex gap-1 p-1 w-fit rounded-md" style={{ background: C.rule }}>
        {(['address', 'owner'] as const).map(m => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className="px-4 py-2 rounded-md text-sm font-medium transition-colors"
            style={mode === m
              ? { background: C.paper, color: C.river, boxShadow: '0 1px 2px rgba(0,0,0,0.08)' }
              : { color: C.muted }}
          >
            {m === 'address' ? '🏠 By Address' : '🔍 By Owner / LLC'}
          </button>
        ))}
      </div>

      {/* ── ADDRESS MODE ──────────────────────────────────────────────────── */}
      {mode === 'address' && (
        <div className="space-y-5">
          <div className="bg-white rounded-md shadow-sm p-6">
            <label className="block text-sm font-medium mb-2" style={{ color: C.ink }}>
              Enter a Cincinnati address
            </label>
            <div className="relative max-w-xl">
              <input
                type="text"
                value={addrInput}
                onChange={e => handleAddrChange(e.target.value)}
                placeholder="e.g. 1600 Race Street, Cincinnati"
                autoComplete="off"
                disabled={!GEOCODING_KEY}
                className="w-full px-4 py-3 border rounded-md text-base outline-none"
                style={{ borderColor: C.rule, color: C.ink }}
              />
              {addrSuggestions.length > 0 && (
                <ul className="absolute z-10 top-full left-0 right-0 bg-white border shadow-lg mt-1 overflow-hidden rounded-md" style={{ borderColor: C.rule }}>
                  {addrSuggestions.map((f, i) => (
                    <li key={i}>
                      <button
                        onMouseDown={e => { e.preventDefault(); handleAddrSelect(f) }}
                        className="w-full text-left px-4 py-2.5 text-sm border-b last:border-0"
                        style={{ borderColor: C.rule, color: C.ink }}
                      >
                        <span className="font-medium">{f.place_name.split(',')[0]}</span>
                        <span className="ml-1 text-xs" style={{ color: C.muted }}>
                          {f.place_name.split(',').slice(1).join(',').trim()}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="text-xs mt-1.5" style={{ color: C.muted }}>
              {GEOCODING_KEY
                ? 'Shows code enforcement cases and permits at the address, and lot clean-up requests within about 300 m.'
                : 'Address search is not available right now. Searching by owner or LLC name still works.'}
            </p>
          </div>

          {addrLoading && (
            <div className="flex items-center gap-3 py-6 px-6 bg-white rounded-md shadow-sm">
              <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin shrink-0" style={{ borderColor: C.river, borderTopColor: 'transparent' }} />
              <p className="text-sm" style={{ color: C.muted }}>Checking City records…</p>
            </div>
          )}

          {addrError && (
            <div className="rounded-md p-4" style={{ background: C.brickLight, border: `1px solid ${C.brick}` }}>
              <p className="text-sm" style={{ color: C.brick }}>{addrError}</p>
            </div>
          )}

          {!addrLoading && addrHasData && (
            <div className="space-y-5">

              {/* City records at and near the address */}
              <SectionDivider label="City Records" />
              <div className="bg-white rounded-md shadow-sm p-5 space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <StatBox
                    value={(codeCases?.length ?? 0) >= CODE_CASE_LIMIT ? `${recentCases}+` : recentCases}
                    label="Code cases here, last 3 years"
                  />
                  <StatBox
                    value={openCases}
                    label="Code cases here still open"
                  />
                  <StatBox
                    value={lotCount ?? 0}
                    label="Lot clean-up cases within 300 m, last 3 years"
                  />
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: C.muted }}>
                    Code enforcement cases at {selectedAddr?.formatted?.split(',')[0]}
                  </p>
                  {(codeCases?.length ?? 0) === 0 ? (
                    <p className="text-xs" style={{ color: C.muted }}>No code enforcement cases match this address.</p>
                  ) : (
                    <div className="space-y-2">
                      {codeCases!.slice(0, 8).map((c, i) => {
                        const link = caseUrl(c.url)
                        return (
                          <div key={c.number_key ?? i} className="border-b pb-2 last:border-0" style={{ borderColor: C.rule }}>
                            <p className="text-xs font-medium" style={{ color: C.ink }}>
                              {c.comp_type_desc || 'Code enforcement case'}
                            </p>
                            <p className="text-[10px]" style={{ color: C.muted }}>
                              {c.full_address} · {formatDate(c.entered_date)} · {c.data_status_display || c.status_class || '—'}
                              {link && (
                                <>
                                  {' · '}
                                  <a href={link} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: C.river }}>
                                    case record
                                  </a>
                                </>
                              )}
                            </p>
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <p className="text-[10px] mt-2 leading-relaxed" style={{ color: C.muted }}>
                    A case records a complaint or an inspection, not a finding that the owner broke the code; the
                    status shows where it stands. Cases are matched by house number and street, so an address written
                    differently in the City&rsquo;s records can be missed. The County&rsquo;s CAGIS Property Activity
                    Report is the official record.
                  </p>
                  <DataAttribution source="Code Enforcement" uid="cncm-znd6" />
                </div>

                {(lotCleanups?.length ?? 0) > 0 && (
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: C.muted }}>
                      Recent lot clean-up cases within about 300 m
                    </p>
                    <div className="space-y-2">
                      {lotCleanups!.map((r, i) => (
                        <div key={i} className="border-b pb-2 last:border-0" style={{ borderColor: C.rule }}>
                          <p className="text-xs font-medium" style={{ color: C.ink }}>
                            {lotCleanupLabel(r.sr_sub_type || r.enf_sub_type)}
                          </p>
                          <p className="text-[10px]" style={{ color: C.muted }}>
                            {r.full_address} · {formatDate(r.sr_recd_date || r.enf_recd_date)}
                            {r.sr_status ? ` · ${r.sr_status.toLowerCase()}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                    <DataAttribution source={LOT_CLEANUP_PROGRAM} uid="pk9w-99n6" />
                  </div>
                )}
              </div>

              {/* Permit filers / owner signal */}
              <SectionDivider label="Who Has Been Active Here" />
              <div className="bg-white rounded-md shadow-sm p-5 space-y-4">
                {(addrPermits?.length ?? 0) === 0 ? (
                  <p className="text-sm italic" style={{ color: C.muted }}>No permit records found at this address.</p>
                ) : (
                  <>
                    <p className="text-xs leading-relaxed" style={{ color: C.muted }}>
                      These companies filed permits at this address. For residential properties, the permit
                      applicant is often the owner or a related LLC. Search their name to see everything
                      they've filed across Cincinnati.
                    </p>

                    {permitFilers.length > 0 && (
                      <div className="space-y-2">
                        {permitFilers.map((name, i) => {
                          const count = addrPermits!.filter(p => clean(p.companyname) === name).length
                          return (
                            <div key={i} className="flex items-center justify-between gap-3 rounded-md px-4 py-3" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
                              <div>
                                <p className="text-sm font-semibold" style={{ color: C.ink }}>{name}</p>
                                <p className="text-xs mt-0.5" style={{ color: C.muted }}>
                                  {count} permit{count !== 1 ? 's' : ''} at this address
                                </p>
                              </div>
                              <button
                                onClick={() => pivotToOwner(name)}
                                className="shrink-0 text-xs font-semibold px-3 py-1.5 rounded-md transition-colors whitespace-nowrap text-white"
                                style={{ background: C.river }}
                              >
                                Search this name →
                              </button>
                            </div>
                          )
                        })}
                      </div>
                    )}

                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: C.muted }}>
                        Recent Permits ({addrPermits!.length})
                      </p>
                      <div className="space-y-1.5">
                        {addrPermits!.slice(0, 8).map((p, i) => (
                          <div key={i} className="flex items-start gap-2 border-b pb-1.5 last:border-0" style={{ borderColor: C.rule }}>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-medium truncate" style={{ color: C.ink }}>
                                {p.permittypemapped || 'Permit'} · {clean(p.companyname) || '—'}
                              </p>
                              <p className="text-[10px]" style={{ color: C.muted }}>
                                {formatDate(p.applieddate)} · {p.statuscurrent || '—'}
                                {p.estprojectcostdec && parseFloat(p.estprojectcostdec) > 0
                                  ? ` · $${Math.round(parseFloat(p.estprojectcostdec)).toLocaleString()}` : ''}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <DataAttribution source="Building Permits" uid="uhjb-xac9" />
                  </>
                )}
              </div>

              {/* Orgs */}
              <SectionDivider label="Organizations That Can Help" />
              <CivicOrgsPanel
                categories={['housing-eviction']}
                intro="Free legal aid, tenant advocacy, and housing services for Cincinnati residents."
              />
            </div>
          )}
        </div>
      )}

      {/* ── OWNER / LLC MODE ──────────────────────────────────────────────── */}
      {mode === 'owner' && (
        <div className="space-y-5">
          <div className="bg-white rounded-md shadow-sm p-6">
            <label className="block text-sm font-medium mb-2" style={{ color: C.ink }}>
              Owner name, LLC, or developer keyword
            </label>
            <div className="flex gap-2 max-w-xl">
              <input
                type="text"
                value={ownerInput}
                onChange={e => setOwnerInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleOwnerSearch()}
                placeholder="Company, LLC or organization name"
                className="flex-1 rounded-md px-4 py-2.5 text-sm outline-none"
                style={{ border: `1px solid ${C.rule}`, color: C.ink }}
              />
              <button
                onClick={() => handleOwnerSearch()}
                disabled={ownerLoading || ownerInput.trim().length < 3}
                className="px-5 py-2.5 text-white text-sm font-medium rounded-md disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                style={{ background: C.river }}
              >
                {ownerLoading ? 'Searching…' : 'Search'}
              </button>
            </div>
            <p className="text-xs mt-2" style={{ color: C.muted }}>
              LLCs often file under slightly different names, so a short keyword catches more variations,
              and also more unrelated organizations: check each record before drawing conclusions.
            </p>
          </div>

          {ownerLoading && (
            <div className="flex items-center gap-3 py-6 px-6 bg-white rounded-md shadow-sm">
              <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin shrink-0" style={{ borderColor: C.river, borderTopColor: 'transparent' }} />
              <p className="text-sm" style={{ color: C.muted }}>Searching permits, housing unit activity and City incentives…</p>
            </div>
          )}

          {ownerError && (
            <div className="rounded-md p-4" style={{ background: C.brickLight, border: `1px solid ${C.brick}` }}>
              <p className="text-sm" style={{ color: C.brick }}>{ownerError}</p>
            </div>
          )}

          {!ownerLoading && ownerHasResults &&
            (unitActivity?.length ?? 0) + (craResults?.length ?? 0) + (ownerPermits?.length ?? 0) === 0 && (
            <div className="rounded-md p-8 text-center" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
              <p className="font-semibold mb-1" style={{ color: C.ink }}>No records found for "{submittedOwner}"</p>
              <p className="text-sm max-w-md mx-auto" style={{ color: C.muted }}>
                Try a shorter keyword, check LLC spelling variations, or search just the first word of the name.
              </p>
            </div>
          )}

          {!ownerLoading && ownerHasResults &&
            (unitActivity?.length ?? 0) + (craResults?.length ?? 0) + (ownerPermits?.length ?? 0) > 0 && (
            <div className="space-y-5">

              {/* Portfolio briefing */}
              <SectionDivider label="Summary" />
              <div className="bg-white rounded-md shadow-sm p-5">
                <p className="text-xs mb-3" style={{ color: C.muted }}>
                  City records whose name contains &ldquo;{submittedOwner}&rdquo;: permits by applicant, housing unit
                  activity by permit title, and City incentives by organization. Records from unrelated organizations
                  with similar names can appear, and a permit applicant is not always the property owner. The
                  City&rsquo;s Housing Unit Activity file lists far fewer permits after mid-2025 than before, so recent
                  housing unit changes may be missing.
                </p>
                {((unitActivity?.length ?? 0) >= UNIT_LIMIT || (craResults?.length ?? 0) >= CRA_LIMIT || (ownerPermits?.length ?? 0) >= PERMIT_LIMIT) && (
                  <p className="text-xs mb-3" style={{ color: C.ink }}>
                    This search reached the most records the page fetches, so the figures below cover only the most
                    recent records. Try a longer, more specific name.
                  </p>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                  <StatBox
                    value={(ownerPermits?.length ?? 0) >= PERMIT_LIMIT ? `${PERMIT_LIMIT}+` : (ownerPermits?.length ?? 0)}
                    label="Permits filed"
                    style={{ color: C.river }}
                  />
                  <StatBox
                    value={totalRemoved > 0 ? `−${totalRemoved}` : '0'}
                    label="Units removed"
                    style={{ color: totalRemoved > 0 ? C.ink : C.muted }}
                  />
                  <StatBox
                    value={totalSubsidy > 0 ? money(totalSubsidy) : '$0'}
                    label="City incentives (est.)"
                    style={{ color: totalSubsidy > 0 ? C.riverDeep : C.muted }}
                  />
                  <StatBox
                    value={ownerNeighborhoods.length}
                    label="Neighborhoods"
                    style={{ color: C.ink }}
                  />
                </div>
                {ownerNeighborhoods.length > 0 && (
                  <p className="text-xs mb-3" style={{ color: C.muted }}>
                    Active in:{' '}
                    <span className="font-medium" style={{ color: C.ink }}>
                      {ownerNeighborhoods.slice(0, 8).join(', ')}
                      {ownerNeighborhoods.length > 8 ? ` +${ownerNeighborhoods.length - 8} more` : ''}
                    </span>
                  </p>
                )}

                {totalRemoved > 0 && (
                  <p className="text-xs leading-relaxed" style={{ color: C.ink }}>
                    Housing units in the matching unit-activity records: {totalRemoved} removed across{' '}
                    {unitRemovals.length} permit{unitRemovals.length !== 1 ? 's' : ''} and {totalAdded} added
                    (net {totalAdded - totalRemoved >= 0 ? '+' : ''}{totalAdded - totalRemoved}).
                  </p>
                )}
              </div>

              {/* Unit removal detail */}
              {unitRemovals.length > 0 && (
                <>
                  <SectionDivider label="Unit Removal Activity" />
                  <div className="bg-white rounded-md shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b" style={{ background: C.limestone, borderColor: C.rule }}>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Address</th>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Neighborhood</th>
                            <th className="text-center py-2 px-3 font-semibold" style={{ color: C.brick }}>Removed</th>
                            <th className="text-center py-2 px-3 font-semibold" style={{ color: C.hill }}>Added</th>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {unitRemovals.slice(0, 40).map((r, i) => {
                            const removed = parseInt(r.units_removed ?? '0', 10) || 0
                            const added = parseInt(r.units_added ?? '0', 10) || 0
                            return (
                              <tr key={i} className="border-b" style={{ borderColor: C.rule, background: i % 2 === 0 ? '#fff' : C.paper }}>
                                <td className="py-1.5 px-3 font-medium max-w-[140px] truncate" style={{ color: C.ink }} title={r.address}>{r.address || '—'}</td>
                                <td className="py-1.5 px-3 max-w-[110px] truncate" style={{ color: C.muted }}>{isReal(r.neighborhood) ? r.neighborhood : '—'}</td>
                                <td className="py-1.5 px-3 text-center font-bold" style={{ color: C.brick }}>−{removed}</td>
                                <td className="py-1.5 px-3 text-center font-semibold" style={{ color: C.hill }}>{added > 0 ? `+${added}` : '—'}</td>
                                <td className="py-1.5 px-3 whitespace-nowrap" style={{ color: C.muted }}>{fmtCompactDate(r.issued_date)}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                    <DataAttribution source="Housing Unit Activity" uid="xedz-tk7q" />
                  </div>
                </>
              )}

              {/* City subsidies */}
              {craUnique.length > 0 && (
                <>
                  <SectionDivider label="City Incentives" />
                  <div className="bg-white rounded-md shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b" style={{ background: C.limestone, borderColor: C.rule }}>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Project</th>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Neighborhood</th>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Program</th>
                            <th className="text-right py-2 px-3 font-semibold" style={{ color: C.muted }}>Value</th>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Approved</th>
                          </tr>
                        </thead>
                        <tbody>
                          {craUnique.map((r, i) => {
                            const val = parseFloat(r.est_program_total_value ?? '0') || 0
                            return (
                              <tr key={i} className="border-b" style={{ borderColor: C.rule, background: i % 2 === 0 ? '#fff' : C.paper }}>
                                <td className="py-1.5 px-3 font-medium max-w-[130px] truncate" style={{ color: C.ink }} title={r.project_name ?? ''}>{r.project_name || '—'}</td>
                                <td className="py-1.5 px-3 max-w-[110px] truncate" style={{ color: C.muted }}>{isReal(r.community_council_neighborhood) ? r.community_council_neighborhood : '—'}</td>
                                <td className="py-1.5 px-3" style={{ color: C.muted }}>{r.program_type || '—'}</td>
                                <td className="py-1.5 px-3 text-right font-medium whitespace-nowrap">
                                  {val > 0
                                    ? <span style={{ color: val >= 1_000_000 ? C.brick : C.ink }}>
                                        ${val >= 1_000_000
                                          ? `${(val / 1_000_000).toFixed(2)}M`
                                          : val >= 1000
                                          ? `${Math.round(val / 1000)}K`
                                          : Math.round(val).toLocaleString()}
                                      </span>
                                    : '—'}
                                </td>
                                <td className="py-1.5 px-3 whitespace-nowrap" style={{ color: C.muted }}>{r.approved_by_city_council?.slice(0, 10) ?? '—'}</td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                    <DataAttribution source="Commercial Economic Incentives (each incentive counted once; values are the City's estimates, loans at full amount)" uid="m76i-p5p9" />
                  </div>
                </>
              )}

              {/* Permit history */}
              {(ownerPermits?.length ?? 0) > 0 && (
                <>
                  <SectionDivider label="Permit History" />
                  <div className="bg-white rounded-md shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="border-b" style={{ background: C.limestone, borderColor: C.rule }}>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Address</th>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Type</th>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Status</th>
                            <th className="text-left py-2 px-3 font-semibold" style={{ color: C.muted }}>Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {ownerPermits!.slice(0, 50).map((p, i) => (
                            <tr key={i} className="border-b" style={{ borderColor: C.rule, background: i % 2 === 0 ? '#fff' : C.paper }}>
                              <td className="py-1.5 px-3 font-medium max-w-[140px] truncate" style={{ color: C.ink }} title={p.originaladdress1}>{p.originaladdress1 || '—'}</td>
                              <td className="py-1.5 px-3" style={{ color: C.muted }}>{p.permittypemapped || '—'}</td>
                              <td className="py-1.5 px-3" style={{ color: C.muted }}>{clean(p.statuscurrent) || '—'}</td>
                              <td className="py-1.5 px-3 whitespace-nowrap" style={{ color: C.muted }}>{p.applieddate?.slice(0, 10) ?? '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                        {(ownerPermits?.length ?? 0) > 50 && (
                          <tfoot>
                            <tr>
                              <td colSpan={4} className="px-3 py-2 text-xs text-center border-t" style={{ color: C.muted, borderColor: C.rule }}>
                                Showing 50 of {ownerPermits?.length} permits
                              </td>
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                    <DataAttribution source="Building Permits" uid="uhjb-xac9" />
                  </div>
                </>
              )}

              {/* Orgs */}
              <SectionDivider label="Organizations Working on This" />
              <CivicOrgsPanel
                categories={['housing-eviction']}
                intro="These organizations represent tenants, take fair-housing complaints and work on housing policy."
              />
            </div>
          )}
        </div>
      )}

    </div>
  )
}

export default OwnerActivity
