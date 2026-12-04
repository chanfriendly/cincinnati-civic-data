/**
 * Visit Brief sidebar — the "six things to know before a home visit" rail.
 *
 * Sticky left column in Neighborhood Profiles. Reads only static JSON files
 * (bundled at build time) so it renders instantly.
 *
 * Every number here carries its year, because the sources differ a lot in
 * age: life expectancy is a 2010–2015 estimate (the newest published for
 * small areas), health measures are CDC model estimates, lead and transit
 * are refreshed monthly.
 */
import React, { useMemo } from 'react'
import { getNeighborhood, tractShareNote } from '../../data/neighborhoods'
import { StackedBar, BriefItem, C } from '../../components/ui/DesignAtoms'

import lifeExpData from '../../../public/data/neighborhood_life_expectancy.json'
import leadData from '../../../public/data/lead_service_lines.json'
import transitData from '../../../public/data/neighborhood_transit_equity.json'
import healthData from '../../../public/data/neighborhood_health_outcomes.json'
import demographicsData from '../../../public/data/neighborhood_demographics.json'
import facilitiesData from '../../../public/data/healthcare_facilities.json'

type LifeEntry    = { name: string; lifeExpectancy: number; cityLifeExpectancy: number; dataYears: string }
type LeadEntry    = { total: number; replaced: number; inProgress: number; leadRemaining: number; notLead: number }
type TransitEntry = { key: string; lat: number; lon: number; pctNearStop: number; pctNearFrequent: number; feedPeriod: string }
type HealthEntry  = { diabetes?: number; highBloodPressure?: number; dataYear?: string }
type DemoEntry    = { over65Pct: number; over65Count: number; livingAlonePct: number; totalPopulation: number; dataYear: string }
type Facility     = { name: string; type: string; category: string; lat: number; lon: number; fqhc: boolean }

const lifeExp      = lifeExpData as unknown as Record<string, LifeEntry>
const lead         = leadData as unknown as Record<string, LeadEntry>
const transit      = transitData as unknown as TransitEntry[]
const health       = healthData as unknown as Record<string, HealthEntry>
const demographics = demographicsData as unknown as Record<string, DemoEntry>
const facilities   = facilitiesData as unknown as Facility[]

// City-wide share of residents 65+, from the same file the neighborhoods use
const CITY_OVER65_PCT = (() => {
  let older = 0
  let total = 0
  for (const d of Object.values(demographics)) {
    older += d.over65Count ?? 0
    total += d.totalPopulation ?? 0
  }
  return total ? (100 * older) / total : null
})()

const GCWW_MAP_URL = 'https://gcww.maps.arcgis.com/apps/webappviewer/index.html?id=0a170c268c694e46a8a4e394630df0bd'

function distanceMiles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8 // Earth radius in miles
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

interface VisitBriefSidebarProps {
  /** Canonical neighborhood key (src/data/neighborhoods.json) */
  neighborhoodKey: string
  /** Display name */
  neighborhood: string
  topRequests?: Array<{ label: string; count: number }>
  /** False while the 311 query is still running */
  requestsLoaded?: boolean
}

export const VisitBriefSidebar: React.FC<VisitBriefSidebarProps> = ({
  neighborhoodKey: key,
  neighborhood,
  topRequests = [],
  requestsLoaded = false,
}) => {
  const life = lifeExp[key]
  const lifeGap = life ? life.cityLifeExpectancy - life.lifeExpectancy : null

  const leadEntry = lead[key]
  const transitEntry = transit.find((t) => t.key === key)

  // Nearby health care (within 1.5 mi of the neighborhood's center)
  const nearbyFacilities = useMemo(() => {
    if (!transitEntry) return []
    return facilities
      .filter((f) => f.lat && f.lon && f.type !== 'pharmacy' && f.type !== 'school_health')
      .map((f) => ({ ...f, dist: distanceMiles(transitEntry.lat, transitEntry.lon, f.lat, f.lon) }))
      .filter((f) => f.dist <= 1.5)
      .sort((a, b) => a.dist - b.dist)
  }, [transitEntry])
  const nearestFqhc = nearbyFacilities.find((f) => f.fqhc)

  const demo = demographics[key]
  const nbRecord = getNeighborhood(key)
  const censusNote = nbRecord ? (tractShareNote(nbRecord, '2020') ?? tractShareNote(nbRecord, '2010')) : null
  const healthEntry = health[key]

  return (
    <div className="page-paper rounded-md p-6 sticky top-4">
      <div className="flex items-baseline justify-between mb-1">
        <h2 className="serif text-[22px] font-medium leading-none" style={{ color: C.ink }}>
          Visit brief
        </h2>
        <span className="smallcaps" style={{ color: C.muted }}>1-min read</span>
      </div>
      <p className="text-[12px] mb-5 leading-snug" style={{ color: C.muted }}>
        Six things to know before a home visit in {neighborhood}.
      </p>
      {censusNote && (
        <p className="text-[12px] -mt-3 mb-5 leading-snug" style={{ color: C.brick }}>{censusNote}</p>
      )}

      <ol className="space-y-5">

        {/* 01 — Life expectancy and chronic disease */}
        <BriefItem n="01">
          {life ? (
            <>
              <div className="serif tnum font-medium leading-none" style={{ fontSize: 28, color: lifeGap != null && lifeGap >= 2 ? C.brick : C.ink }}>
                {life.lifeExpectancy.toFixed(1)}{' '}
                <span className="text-[14px] font-light" style={{ color: C.muted }}>yrs</span>
              </div>
              <div className="text-[13px] mt-1.5 leading-snug" style={{ color: C.ink }}>
                Life expectancy at birth
                {lifeGap != null && Math.abs(lifeGap) >= 0.1 && (
                  <>
                    {' '}—{' '}
                    <strong className="font-semibold" style={{ color: lifeGap >= 2 ? C.brick : C.muted }}>
                      {Math.abs(lifeGap).toFixed(1)} yrs {lifeGap > 0 ? 'below' : 'above'}
                    </strong>{' '}
                    the city ({life.cityLifeExpectancy.toFixed(1)}).
                  </>
                )}
              </div>
              <div className="mt-1 text-[11px]" style={{ color: C.muted }}>
                Estimate for {life.dataYears} — the newest available for neighborhoods.
              </div>
            </>
          ) : (
            <div className="text-[13px] leading-snug" style={{ color: C.muted }}>
              No life expectancy estimate for {neighborhood} (too few residents for a reliable figure).
            </div>
          )}
          {healthEntry?.diabetes != null && healthEntry?.highBloodPressure != null && (
            <div className="mt-2 text-[11px]" style={{ color: C.muted }}>
              Adults with diabetes <span className="tnum font-medium" style={{ color: C.ink }}>{healthEntry.diabetes.toFixed(0)}%</span>
              {' · '}
              high blood pressure <span className="tnum font-medium" style={{ color: C.ink }}>{healthEntry.highBloodPressure.toFixed(0)}%</span>
              {' '}(CDC model estimates{healthEntry.dataYear ? `, ${healthEntry.dataYear}` : ''})
            </div>
          )}
        </BriefItem>

        {/* 02 — Lead service lines */}
        <BriefItem n="02">
          <div className="serif text-[14px] leading-snug font-medium" style={{ color: C.ink }}>
            Lead service lines
          </div>
          {leadEntry && leadEntry.total > 0 ? (
            <>
              <div className="text-[12px] mt-1.5 leading-snug" style={{ color: C.ink }}>
                GCWW's replacement program here:{' '}
                <span className="tnum font-medium">{leadEntry.replaced.toLocaleString()}</span> replaced,{' '}
                <span className="tnum font-medium">{leadEntry.inProgress.toLocaleString()}</span> in progress,{' '}
                <span className="tnum font-medium" style={{ color: leadEntry.leadRemaining > 0 ? C.brick : C.ink }}>
                  {leadEntry.leadRemaining.toLocaleString()}
                </span>{' '}
                still lead.
              </div>
              <div className="mt-2">
                <StackedBar
                  segments={[
                    { label: 'Replaced', share: (100 * leadEntry.replaced) / leadEntry.total, color: C.hill },
                    { label: 'In progress', share: (100 * leadEntry.inProgress) / leadEntry.total, color: C.river },
                    { label: 'Still lead', share: (100 * leadEntry.leadRemaining) / leadEntry.total, color: C.brick },
                    { label: 'Not lead', share: (100 * leadEntry.notLead) / leadEntry.total, color: C.rule },
                  ]}
                  height={8}
                  showLabels={false}
                />
              </div>
            </>
          ) : (
            <div className="text-[12px] mt-1.5" style={{ color: C.muted }}>
              No program records for {neighborhood}.
            </div>
          )}
          <div className="mt-1.5 text-[11px]" style={{ color: C.muted }}>
            Program records, not every line. Check an address on{' '}
            <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="underline" style={{ color: C.river }}>
              GCWW's map
            </a>.
          </div>
        </BriefItem>

        {/* 03 — Health care nearby */}
        <BriefItem n="03">
          {nearbyFacilities.length > 0 ? (
            <>
              <div className="serif text-[15px] leading-snug font-medium" style={{ color: C.hill }}>
                {nearbyFacilities.length} place{nearbyFacilities.length === 1 ? '' : 's'} to get care within 1.5 mi
              </div>
              {nearestFqhc && (
                <div className="text-[12px] mt-1 leading-snug" style={{ color: C.ink }}>
                  Nearest community health center (sliding fee): <strong className="font-semibold">{nearestFqhc.name}</strong>,{' '}
                  <span className="tnum">{nearestFqhc.dist.toFixed(1)} mi</span>
                </div>
              )}
              <ul className="mt-2 text-[12px] space-y-1">
                {nearbyFacilities.filter((f) => f !== nearestFqhc).slice(0, 3).map((f, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-2">
                    <span className="truncate" style={{ color: C.ink }} title={f.category}>{f.name}</span>
                    <span className="tnum shrink-0" style={{ color: C.muted }}>{f.dist.toFixed(1)} mi</span>
                  </li>
                ))}
              </ul>
              <div className="mt-1.5 text-[11px]" style={{ color: C.muted }}>
                From HRSA and OpenStreetMap — call ahead.
              </div>
            </>
          ) : (
            <div className="text-[13px] leading-snug" style={{ color: C.muted }}>
              No health care locations mapped within 1.5 mi of the neighborhood's center.
            </div>
          )}
        </BriefItem>

        {/* 04 — Transit */}
        {transitEntry && (
          <BriefItem n="04">
            <div className="flex items-baseline gap-2">
              <span className="serif tnum font-medium leading-none" style={{ fontSize: 22, color: C.river }}>
                {Math.round(transitEntry.pctNearStop)}%
              </span>
              <span className="text-[13px]" style={{ color: C.ink }}>of residents live within ¼ mi of a bus stop</span>
            </div>
            <div className="text-[12px] mt-1.5" style={{ color: C.muted }}>
              {Math.round(transitEntry.pctNearFrequent)}% live near a stop with a bus at least every 15
              minutes on average (weekdays 7am–7pm, all routes combined).
            </div>
          </BriefItem>
        )}

        {/* 05 — Who lives here */}
        {demo && (
          <BriefItem n="05">
            <div className="serif text-[14px] leading-snug font-medium" style={{ color: C.ink }}>
              {CITY_OVER65_PCT != null && demo.over65Pct >= CITY_OVER65_PCT + 3
                ? 'More older residents than the city overall'
                : CITY_OVER65_PCT != null && demo.over65Pct <= CITY_OVER65_PCT - 3
                ? 'Fewer older residents than the city overall'
                : 'About the city’s share of older residents'}
            </div>
            <div className="grid grid-cols-2 gap-3 mt-2 text-[12px]">
              <div>
                <div className="tnum serif font-medium leading-none" style={{ fontSize: 20, color: C.ink }}>
                  {demo.over65Pct.toFixed(0)}%
                </div>
                <div style={{ color: C.muted }}>
                  age 65+{CITY_OVER65_PCT != null && <> (city {CITY_OVER65_PCT.toFixed(0)}%)</>}
                </div>
              </div>
              {demo.livingAlonePct != null && (
                <div>
                  <div className="tnum serif font-medium leading-none" style={{ fontSize: 20, color: C.ink }}>
                    {demo.livingAlonePct.toFixed(0)}%
                  </div>
                  <div style={{ color: C.muted }}>of households are one person</div>
                </div>
              )}
            </div>
          </BriefItem>
        )}

        {/* 06 — Top 311 requests */}
        <BriefItem n="06">
          <div className="serif text-[14px] leading-snug font-medium mb-2" style={{ color: C.ink }}>
            Top 311 requests, last 12 months
          </div>
          {topRequests.length > 0 ? (
            <ul className="space-y-1 text-[12px]">
              {topRequests.slice(0, 3).map((r, i) => (
                <li key={i} className="flex items-baseline justify-between gap-2">
                  <span style={{ color: C.ink }}>{r.label}</span>
                  <span className="tnum" style={{ color: C.muted }}>{r.count.toLocaleString()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-[12px]" style={{ color: C.muted }}>
              {requestsLoaded ? 'No 311 requests recorded.' : 'Loading 311 data…'}
            </div>
          )}
        </BriefItem>

      </ol>

      <div className="mt-6 pt-5 text-[11px] leading-relaxed" style={{ borderTop: `1px solid ${C.rule}`, color: C.muted }}>
        Sources: CDC/NCHS USALEEP (life expectancy), CDC PLACES, GCWW via City open data,
        HRSA and OpenStreetMap, Metro GTFS{transitEntry ? ` (${transitEntry.feedPeriod.slice(0, 4)}-${transitEntry.feedPeriod.slice(4, 6)})` : ''},
        Census ACS {demo?.dataYear ? `5-year ending ${demo.dataYear}` : ''}, City 311.
      </div>
    </div>
  )
}

export default VisitBriefSidebar
