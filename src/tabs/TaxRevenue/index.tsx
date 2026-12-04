/**
 * TaxRevenue — Tax & Revenue tab.
 *
 * Five sections:
 *   1. Cincinnati's flat local income tax rate (policy fact)
 *   2. Cincinnati household income percentiles over time (measured, ACS B19080)
 *   3. Modeled state+local effective tax burden by income quintile (ITEP applied)
 *   4. What the city actually collects, by revenue category (live Socrata)
 *   5. Where the city spends, by fund category (live Socrata)
 *
 * Modeling disclosure is load-bearing: section 3 is a MODEL, not a measurement.
 * We show the ITEP Ohio incidence profile applied to Cincinnati's percentile
 * thresholds. Every caveat is flagged in the UI and cross-linked to the
 * Limitations tab.
 *
 * Data sources:
 *   public/data/cincinnati_tax_rate_history.json  (curated)
 *   public/data/itep_ohio_incidence.json          (ITEP 7th ed, 2024)
 *   public/data/cincinnati_income_percentiles.json (ACS B19080, 2012 to the latest release)
 *   public/data/neighborhood_acs.json             (city median household income, ACS B19013)
 *   Socrata a9hy-bv25 (live, via fetchCityRevenue in src/utils/api.ts)
 *   Socrata qmwc-pyt8 (live, via fetchCitySpending in src/utils/api.ts)
 */

import React, { useEffect, useMemo, useState } from 'react'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis,
  Tooltip, ResponsiveContainer, Cell,
} from 'recharts'
import {
  fetchCityRevenue, classifyRevenue, isNonRevenue, type CityRevenueRow, type RevenueCategory,
  fetchCitySpending, classifySpending, type CitySpendingRow, type SpendingCategory,
  fetchNeighborhoodAcs,
} from '../../utils/api'
import { useLanguage } from '../../context/LanguageContext'
import { C, Eyebrow, PaintHeadline, Lede, Tag } from '../../components/ui/DesignAtoms'

// ─── Types for static data ────────────────────────────────────────────────────

interface TaxRateHistory {
  source: { name: string; url: string; fetched_at: string; note: string }
  rate_type: string
  description: string
  history: Array<{
    effective_from: string | null
    effective_to: string | null
    rate_pct: number
    source_note: string
    /** News or official pages that document the context in source_note. */
    context_sources?: Array<{ name: string; url: string }>
    verified: boolean
  }>
}

interface ITEPData {
  source: { name: string; url: string; edition: string; data_year_note: string; fetched_at: string }
  scope: string
  modeling_note: string
  groups: Array<{
    id: string
    label: string
    income_range: string
    income_low: number
    income_high: number | null
    avg_income: number
    effective_tax_rate_pct: number
  }>
  key_finding: string
  caveats: string[]
}

interface PercentileData {
  source: { dataset: string; place: string; api: string; built_at: string; note: string }
  fields: Record<string, string>
  years: Array<{
    year: number
    p20: number | null
    p40: number | null
    p60: number | null
    p80: number | null
    p95: number | null
  }>
}

// ─── Formatters ───────────────────────────────────────────────────────────────

const fmtUSD = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const fmtUSDShort = (n: number) => {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(1)}B`
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`
  return `$${n}`
}

// The Census Bureau publishes household incomes above $250,000 only as
// "$250,000+", which its API returns as 250001: a cap, not a measurement.
const ACS_INCOME_CAP = 250001
const isCapped = (n: number | null | undefined): boolean => n != null && n >= ACS_INCOME_CAP
const fmtIncome = (n: number) => (isCapped(n) ? '$250,000 or more' : fmtUSD(n))
/** An ACS 5-year release is labeled by its last year: 2024 means surveys from 2020–2024. */
const acsYears = (year: number) => `${year - 4}–${year}`
const fmtDate = (iso: string | null) => iso
  ? new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
  : '—'

// ─── Editorial UI helpers ─────────────────────────────────────────────────────

const MeasuredTag: React.FC = () => (
  <Tag tone="good">● Measured</Tag>
)
const ModeledTag: React.FC = () => (
  <Tag tone="neutral">▲ Modeled</Tag>
)

const EditorialCallout: React.FC<{ tone?: 'info' | 'warn'; title: string; children: React.ReactNode }> = ({ tone = 'info', title, children }) => {
  const bg    = tone === 'warn' ? C.brickLight : C.riverLight
  const border = tone === 'warn' ? C.brick : C.rule
  const titleColor = tone === 'warn' ? C.brick : C.riverDeep
  return (
    <div className="rounded-md p-4" style={{ background: bg, border: `1px solid ${border}` }}>
      <p className="text-[13px] font-semibold mb-1" style={{ color: titleColor }}>{title}</p>
      <div className="text-[13px] leading-relaxed" style={{ color: C.ink, opacity: 0.9 }}>{children}</div>
    </div>
  )
}

// ─── Editorial chart axis/grid defaults ──────────────────────────────────────

const axisProps = { stroke: C.muted, fontSize: 11 }

// ─── Section 1: Cincinnati income tax rate history ────────────────────────────

const RateHistorySection: React.FC<{
  data: TaxRateHistory | null
  latestPercentiles: PercentileData['years'][number] | null
}> = ({ data, latestPercentiles }) => {
  if (!data) return null

  const current = data.history.find(h => h.effective_to === null) || data.history[0]
  const prior = data.history.find(h => h !== current)

  return (
    <section className="page-paper rounded-md p-6 mb-6">
      <Eyebrow num={1}>Tax Rate <span style={{ marginLeft: 8 }}><MeasuredTag /></span></Eyebrow>
      <PaintHeadline>
        Cincinnati taxes the earnings of everyone who lives or works here at a flat{' '}
        <span style={{ color: C.river }}>{current.rate_pct}%</span>.
      </PaintHeadline>
      <Lede>
        The rate is the same at every income level, and there is no exemption for low earners. It applies
        to earnings (wages, salaries and business profits), not to Social Security, pensions or investment
        income. Section 3 shows how state and local taxes together fall on different incomes.
      </Lede>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
        {/* Current rate hero */}
        <div className="rounded-md p-5" style={{ background: C.river, color: '#fff' }}>
          <p className="smallcaps mb-1" style={{ color: 'rgba(255,255,255,0.7)' }}>Current rate</p>
          <p className="serif font-medium leading-none" style={{ fontSize: 48 }}>{current.rate_pct}%</p>
          <p className="text-[12px] mt-2" style={{ color: 'rgba(255,255,255,0.7)' }}>
            Effective {fmtDate(current.effective_from)}
          </p>
        </div>

        {/* Prior rate */}
        {prior && (
          <div className="rounded-md p-5" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
            <p className="smallcaps mb-1" style={{ color: C.muted }}>Prior rate</p>
            <p className="serif font-medium leading-none" style={{ fontSize: 48, color: C.muted }}>{prior.rate_pct}%</p>
            <p className="text-[12px] mt-2" style={{ color: C.muted }}>
              Until {fmtDate(prior.effective_to)}
            </p>
          </div>
        )}

        {/* Who decides */}
        <div className="rounded-md p-5" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
          <p className="smallcaps mb-1" style={{ color: C.muted }}>Who decides</p>
          <p className="text-[15px] font-semibold mt-1" style={{ color: C.ink }}>Cincinnati City Council</p>
          <p className="text-[12px] mt-2 leading-relaxed" style={{ color: C.muted }}>
            All 9 at-large members vote on rate changes. Some changes require a ballot measure.
          </p>
        </div>
      </div>

      {prior && (
        <div className="mt-4">
          <EditorialCallout tone="info" title={`Rate change: ${prior.rate_pct}% → ${current.rate_pct}% on ${fmtDate(current.effective_from)}`}>
            <p>{current.source_note}</p>
            {current.context_sources && current.context_sources.length > 0 && (
              <p className="mt-2 text-[12px]" style={{ color: C.muted }}>
                Sources:{' '}
                {current.context_sources.map((src, i) => (
                  <React.Fragment key={src.url}>
                    {i > 0 && '; '}
                    <a href={src.url} target="_blank" rel="noopener noreferrer" style={{ color: C.river }}>{src.name}</a>
                  </React.Fragment>
                ))}
                .
              </p>
            )}
          </EditorialCallout>
        </div>
      )}

      {latestPercentiles && (() => {
        const pctRows: Array<{ label: string; income: number | null }> = [
          { label: '20th percentile (top of the lowest 20%)',   income: latestPercentiles.p20 },
          { label: '40th percentile',                           income: latestPercentiles.p40 },
          { label: '60th percentile',                           income: latestPercentiles.p60 },
          { label: '80th percentile',                           income: latestPercentiles.p80 },
          { label: '95th percentile (where the top 5% begins)', income: latestPercentiles.p95 },
        ].filter(r => r.income != null)
        return (
          <div className="mt-6">
            <p className="smallcaps mb-3" style={{ color: C.muted }}>
              What {current.rate_pct}% costs at each income level, if all of it is earnings ({acsYears(latestPercentiles.year)})
            </p>
            <div className="overflow-x-auto rounded-md" style={{ border: `1px solid ${C.rule}` }}>
              <table className="w-full text-[13px]">
                <thead style={{ background: C.limestone }}>
                  <tr>
                    <th className="text-left px-3 py-2 font-semibold" style={{ color: C.ink }}>Point in the income range</th>
                    <th className="text-left px-3 py-2 font-semibold" style={{ color: C.ink }}>Household income</th>
                    <th className="text-right px-3 py-2 font-semibold" style={{ color: C.ink }}>City tax per year</th>
                    <th className="text-right px-3 py-2 font-semibold" style={{ color: C.ink }}>Per month</th>
                  </tr>
                </thead>
                <tbody>
                  {pctRows.map((r, i) => {
                    // A capped income is "$250,000 or more", so its tax is a minimum.
                    const capped  = isCapped(r.income)
                    const income  = capped ? 250000 : (r.income ?? 0)
                    const annual  = Math.round(income * current.rate_pct / 100)
                    const monthly = Math.round(annual / 12)
                    const plus    = capped ? '+' : ''
                    return (
                      <tr key={r.label} style={{ borderTop: i > 0 ? `1px solid ${C.rule}` : undefined }}>
                        <td className="px-3 py-2" style={{ color: C.muted }}>{r.label}</td>
                        <td className="px-3 py-2 tnum font-medium" style={{ color: C.ink }}>{fmtIncome(r.income ?? 0)}</td>
                        <td className="px-3 py-2 text-right tnum" style={{ color: C.ink }}>{fmtUSD(annual)}{plus}</td>
                        <td className="px-3 py-2 text-right tnum" style={{ color: C.muted }}>{fmtUSD(monthly)}{plus}/mo</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] mt-2 leading-relaxed" style={{ color: C.muted }}>
              City income tax only: state income tax, sales tax and property tax are not included. These
              amounts assume every dollar of the household&rsquo;s income is earnings. The City doesn&rsquo;t
              tax Social Security, pensions or investment income, so households with that kind of income,
              including many retirees, pay less than shown. Residents who work in another city get credit
              for that city&rsquo;s income tax, up to {current.rate_pct}%. Income levels are Census estimates
              for {acsYears(latestPercentiles.year)}. Rules:{' '}
              <a href="https://www.cincinnati-oh.gov/finance/frequently-asked-questions/" target="_blank"
                rel="noopener noreferrer" style={{ color: C.river }}>
                City of Cincinnati income tax FAQ
              </a>.
            </p>
          </div>
        )
      })()}

      <p className="text-[11px] mt-4 leading-relaxed" style={{ color: C.muted }}>
        <strong style={{ color: C.ink }}>On earlier rate history:</strong> {data.source.note}
        {' '}Source:{' '}
        <a href={data.source.url} target="_blank" rel="noopener noreferrer" style={{ color: C.river }}>
          {data.source.name}
        </a>
        {' '}(fetched {data.source.fetched_at}).
      </p>
    </section>
  )
}

// ─── Section 2: Income percentile thresholds over time ────────────────────────

const PERCENTILE_KEYS = ['p20', 'p40', 'p60', 'p80', 'p95'] as const
const PERCENTILE_LABELS: Record<typeof PERCENTILE_KEYS[number], string> = {
  p20: '20th percentile (top of the lowest 20%)',
  p40: '40th percentile',
  p60: '60th percentile',
  p80: '80th percentile',
  p95: '95th percentile (where the top 5% begins)',
}
const PERCENTILE_COLORS: Record<typeof PERCENTILE_KEYS[number], string> = {
  p20: C.brick,
  p40: C.muted,
  p60: C.river,
  p80: C.hill,
  p95: C.riverDeep,
}

const PercentilesSection: React.FC<{
  data: PercentileData | null
  cityMedian: { value: number; year: number } | null
}> = ({ data, cityMedian }) => {
  if (!data || data.years.length === 0) return null

  const chartData = data.years.map(y => ({ ...y }))
  const latest = data.years[data.years.length - 1]
  const earliest = data.years[0]
  const span = latest.year - earliest.year
  const cappedYears = data.years.filter(y => isCapped(y.p95)).map(y => y.year)
  const latestP95Capped = isCapped(latest.p95)
  // The official median (table B19013) is used only when it is from the same release.
  const median = cityMedian && cityMedian.year === latest.year ? cityMedian.value : null

  // Percent change in each year's dollars. A capped value counts as $250,000, so the
  // result is a minimum.
  const pctChange = (from: number | null, to: number | null) =>
    from && to ? (((isCapped(to) ? 250000 : to) - from) / from) * 100 : null
  const p20Change = pctChange(earliest.p20, latest.p20)
  const p95Change = pctChange(earliest.p95, latest.p95)
  const signed = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`

  return (
    <section className="page-paper rounded-md p-6 mb-6">
      <Eyebrow num={2}>Household Income <span style={{ marginLeft: 8 }}><MeasuredTag /></span></Eyebrow>
      <PaintHeadline>
        {median != null ? (
          <>
            In {acsYears(latest.year)}, half of Cincinnati households earned less than{' '}
            <span style={{ color: C.river }}>{fmtUSD(median)}</span> a year.
          </>
        ) : (
          <>
            In {acsYears(latest.year)}, the lowest-earning 20% of Cincinnati households earned{' '}
            <span style={{ color: C.river }}>{fmtUSD(latest.p20 ?? 0)} or less</span>.
          </>
        )}
      </PaintHeadline>
      <Lede>
        Each line marks a point in the range of Cincinnati household incomes, from U.S. Census Bureau
        American Community Survey 5-year estimates. In {acsYears(latest.year)}, the lowest-earning 20% of
        households earned <strong>{fmtUSD(latest.p20 ?? 0)} or less</strong>, and the top 5% began{' '}
        {latestP95Capped
          ? <>somewhere <strong>above $250,000</strong> (the Census Bureau doesn&rsquo;t publish exact figures above that)</>
          : <>at <strong>{fmtUSD(latest.p95 ?? 0)}</strong></>}.
      </Lede>

      {/* Inline series key — Brand Bible §3.5: no Recharts Legend squares */}
      <div className="flex flex-wrap gap-x-5 gap-y-1 mb-3 text-[11px]" style={{ color: C.muted }}>
        {PERCENTILE_KEYS.map(k => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span style={{ display: 'inline-block', width: 20, height: 2, borderRadius: 1, background: PERCENTILE_COLORS[k], flexShrink: 0 }} />
            {PERCENTILE_LABELS[k]}
          </span>
        ))}
      </div>
      <div className="w-full" style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
            <XAxis dataKey="year" {...axisProps} />
            <YAxis {...axisProps} tickFormatter={fmtUSDShort} />
            <Tooltip
              formatter={(v: number, _name, item) => (item?.dataKey === 'p95' && isCapped(v) ? '$250,000 or more' : fmtUSD(v))}
              labelFormatter={(l) => `Census estimates for ${acsYears(Number(l))}`}
              contentStyle={{ fontSize: 12, borderColor: C.rule, borderRadius: 6 }}
            />
            {PERCENTILE_KEYS.map(k => (
              <Line
                key={k}
                type="monotone"
                dataKey={k}
                name={PERCENTILE_LABELS[k]}
                stroke={PERCENTILE_COLORS[k]}
                strokeWidth={2}
                dot={false}
                connectNulls
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {cappedYears.length > 0 && (
        <p className="text-[11px] mt-2 leading-relaxed" style={{ color: C.muted }}>
          The Census Bureau publishes household incomes above $250,000 only as &ldquo;$250,000 or more&rdquo;,
          so for {cappedYears.join(', ')} the 95th-percentile line shows that cap, not the real figure, which
          was higher.
        </p>
      )}

      {p20Change !== null && p95Change !== null && (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="rounded-md p-4" style={{ background: C.brickLight, border: `1px solid #e6c5b2` }}>
            <p className="smallcaps mb-1" style={{ color: C.brick }}>Top of the lowest 20%, before inflation</p>
            <p className="serif font-medium text-[18px]" style={{ color: C.ink }}>
              {fmtUSD(earliest.p20 ?? 0)} → {fmtUSD(latest.p20 ?? 0)}
            </p>
            <p className="text-[12px] mt-1" style={{ color: C.muted }}>
              {signed(p20Change)} over {span} years, in each year&rsquo;s dollars.
            </p>
          </div>
          <div className="rounded-md p-4" style={{ background: C.riverLight, border: `1px solid ${C.rule}` }}>
            <p className="smallcaps mb-1" style={{ color: C.riverDeep }}>Where the top 5% begins, before inflation</p>
            <p className="serif font-medium text-[18px]" style={{ color: C.ink }}>
              {fmtUSD(earliest.p95 ?? 0)} → {fmtIncome(latest.p95 ?? 0)}
            </p>
            <p className="text-[12px] mt-1" style={{ color: C.muted }}>
              {latestP95Capped
                ? <>At least {signed(p95Change)} over {span} years, in each year&rsquo;s dollars. The exact increase can&rsquo;t be measured because of the Census Bureau&rsquo;s $250,000 cap.</>
                : <>{signed(p95Change)} over {span} years, in each year&rsquo;s dollars.</>}
            </p>
          </div>
        </div>
      )}

      <p className="text-[11px] mt-4 leading-relaxed" style={{ color: C.muted }}>
        <strong style={{ color: C.ink }}>About this data:</strong> ACS 5-year estimates pool five years of
        surveys: &ldquo;{latest.year}&rdquo; on the chart means surveys from {acsYears(latest.year)}. Each
        year&rsquo;s figures are in that year&rsquo;s dollars, not adjusted for inflation. Prices also rose over
        this period, so gains after inflation are smaller than the changes shown.
        {median != null && ' The median in the headline is from Census table B19013.'}{' '}
        <a href="https://censusreporter.org/tables/B19080/" target="_blank" rel="noopener noreferrer" style={{ color: C.river }}>
          Source: ACS Table B19080
        </a>.
      </p>
    </section>
  )
}

// ─── Section 3: ITEP state+local tax burden (MODELED) ─────────────────────────

const ITEPSection: React.FC<{ itep: ITEPData | null; latestPercentiles: PercentileData['years'][number] | null }> = ({ itep, latestPercentiles }) => {
  if (!itep) return null

  const chartData = itep.groups.map(g => ({
    name: g.label,
    rate: g.effective_tax_rate_pct,
    range: g.income_range,
    avg: g.avg_income,
  }))

  const highest = Math.max(...itep.groups.map(g => g.effective_tax_rate_pct))
  const lowest  = Math.min(...itep.groups.map(g => g.effective_tax_rate_pct))

  return (
    <section className="page-paper rounded-md p-6 mb-6" style={{ borderLeft: `3px solid ${C.ochre}` }}>
      <Eyebrow num={3}>Effective Tax Burden <span style={{ marginLeft: 8 }}><ModeledTag /></span></Eyebrow>
      <PaintHeadline>
        Ohio's lowest earners pay{' '}
        <span style={{ color: C.brick }}>{(highest / lowest).toFixed(1)}×</span>{' '}
        the effective rate of the highest.
      </PaintHeadline>
      <Lede>
        This is the Institute on Taxation &amp; Economic Policy's <em>Who Pays? 7th Edition</em> (2024)
        analysis of Ohio's state and local tax system — sales, property, and income taxes combined,
        as a share of household income for each income group.
      </Lede>

      <div className="mt-4 rounded-md p-4" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
        <p className="text-[13px] font-semibold mb-1" style={{ color: C.ink }}>Key finding</p>
        <p className="text-[13px] leading-relaxed" style={{ color: C.ink }}>{itep.key_finding}</p>
      </div>

      <div className="w-full mt-6" style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 16, right: 16, left: 0, bottom: 40 }}>
            <XAxis dataKey="name" {...axisProps} angle={-20} textAnchor="end" height={60} interval={0} />
            <YAxis {...axisProps} tickFormatter={(v) => `${v}%`} domain={[0, 15]} ticks={[0, 5, 10, 15]} />
            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload || payload.length === 0) return null
                const row = payload[0].payload as typeof chartData[number]
                return (
                  <div className="rounded-md p-3 text-[12px]" style={{ background: C.paper, border: `1px solid ${C.rule}` }}>
                    <p className="font-semibold mb-1" style={{ color: C.ink }}>{label}</p>
                    <p style={{ color: C.muted }}>Income range: {row.range}</p>
                    <p style={{ color: C.muted }}>Avg income: {fmtUSD(row.avg)}</p>
                    <p className="font-semibold mt-1" style={{ color: C.ink }}>
                      Effective state + local tax: {row.rate.toFixed(1)}%
                    </p>
                  </div>
                )
              }}
            />
            <Bar dataKey="rate" name="Effective state + local tax rate">
              {chartData.map((row, i) => {
                const color = row.rate >= 12 ? C.brick : row.rate >= 10 ? C.ochre : row.rate >= 8 ? C.hill : C.river
                return <Cell key={i} fill={color} />
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {latestPercentiles && (
        <div className="mt-5 rounded-md p-4" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
          <p className="smallcaps mb-2" style={{ color: C.muted }}>
            Rough Cincinnati alignment ({acsYears(latestPercentiles.year)})
          </p>
          <p className="text-[13px] leading-relaxed" style={{ color: C.ink }}>
            Cincinnati&rsquo;s lowest-earning 20% of households earned up to{' '}
            <strong>{fmtUSD(latestPercentiles.p20 ?? 0)}</strong>; ITEP&rsquo;s lowest 20% statewide is under{' '}
            {fmtUSD(itep.groups[0].income_high ?? 22500)}. Cincinnati&rsquo;s top 5% begins{' '}
            {isCapped(latestPercentiles.p95)
              ? <>somewhere <strong>above $250,000</strong></>
              : <>at about <strong>{fmtUSD(latestPercentiles.p95 ?? 0)}</strong></>}.
            {' '}<em style={{ color: C.muted }}>These are Ohio-wide incidence rates applied to Cincinnati incomes — a reasonable estimate, not a Cincinnati-specific measurement.</em>
          </p>
        </div>
      )}

      <div className="mt-5 pt-4" style={{ borderTop: `1px solid ${C.rule}` }}>
        <p className="smallcaps mb-2" style={{ color: C.ochre }}>What "Modeled" means here</p>
        <p className="text-[13px] leading-relaxed mb-3" style={{ color: C.ink }}>{itep.modeling_note}</p>
        <p className="smallcaps mb-2" style={{ color: C.ochre }}>Important caveats</p>
        <ul className="text-[12px] space-y-1.5 leading-relaxed list-disc pl-5" style={{ color: C.muted }}>
          {itep.caveats.map((c, i) => <li key={i}>{c}</li>)}
        </ul>
      </div>

      <p className="text-[11px] mt-4 pt-3 leading-relaxed" style={{ borderTop: `1px solid ${C.rule}`, color: C.muted }}>
        Source:{' '}
        <a href={itep.source.url} target="_blank" rel="noopener noreferrer" style={{ color: C.river }}>
          {itep.source.name}
        </a>
        {' '}— {itep.source.data_year_note.replace(/\.$/, '')}. If you need citable numbers for advocacy, cite ITEP directly, not this site.
      </p>
    </section>
  )
}

// ─── Revenue & Spending color palettes ───────────────────────────────────────

/** Revenue categories shown in the chart; transfers and borrowing are left out (see isNonRevenue). */
type ShownRevenueCategory = Exclude<RevenueCategory, 'Internal Transfers' | 'Borrowing'>

const CATEGORY_ORDER: ShownRevenueCategory[] = [
  'Income Tax', 'Property Tax', 'Utility Charges', 'Charges for Services',
  'Intergovernmental', 'Licenses, Fines & Permits', 'Investment Income', 'Other',
]

const yearTotal = (y: Partial<Record<ShownRevenueCategory, number>>) =>
  CATEGORY_ORDER.reduce((sum, c) => sum + (y[c] ?? 0), 0)

const CATEGORY_COLORS: Record<ShownRevenueCategory, string> = {
  'Income Tax':                C.river,
  'Property Tax':              C.riverDeep,
  'Utility Charges':           C.hill,
  'Charges for Services':      '#5a7a3eb3',   // hill at 70%
  'Intergovernmental':         C.muted,
  'Licenses, Fines & Permits': C.brick,
  'Investment Income':         '#2f5d62b3',   // river at 70%
  'Other':                     C.rule,
}

const SPENDING_CATEGORY_ORDER: SpendingCategory[] = [
  'Water & Sewer', 'Capital Projects', 'General Government', 'Community Development',
  'Risk & Insurance', 'Public Health', 'Transit & Streets', 'Recreation & Culture',
  'Internal Services', 'Other',
]

const SPENDING_CATEGORY_COLORS: Record<SpendingCategory, string> = {
  'Water & Sewer':        C.riverDeep,
  'Capital Projects':     C.river,
  'General Government':   C.hill,
  'Community Development':'#5a7a3eb3',   // hill at 70%
  'Risk & Insurance':     C.muted,
  'Public Health':        C.brick,
  'Transit & Streets':    '#2f5d62b3',   // river at 70%
  'Recreation & Culture': '#6b5f55b3',   // muted at 70%
  'Internal Services':    C.rule,
  'Other':                C.limestone,
}

// ─── Shared breakdown table ───────────────────────────────────────────────────

function BreakdownTable<T extends string>({
  latestFY,
  categories,
  colors,
  label,
}: {
  latestFY: Record<string, number | string | undefined>
  categories: T[]
  colors: Record<T, string>
  label: string
}) {
  const total = categories.reduce((s, c) => s + ((latestFY[c] as number) ?? 0), 0)
  const rows = categories
    .map(cat => ({ cat, amount: (latestFY[cat] as number) ?? 0 }))
    .filter(r => r.amount > 0)
    .sort((a, b) => b.amount - a.amount)

  return (
    <div className="mt-5">
      <p className="smallcaps mb-2" style={{ color: C.muted }}>{label}</p>
      <div className="overflow-x-auto rounded-md" style={{ border: `1px solid ${C.rule}` }}>
        <table className="w-full text-[13px]">
          <thead style={{ background: C.limestone }}>
            <tr>
              <th className="text-left px-3 py-2 font-semibold" style={{ color: C.ink }}>Category</th>
              <th className="text-right px-3 py-2 font-semibold" style={{ color: C.ink }}>Amount</th>
              <th className="text-right px-3 py-2 font-semibold" style={{ color: C.ink }}>Share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.cat} style={{ borderTop: i > 0 ? `1px solid ${C.rule}` : undefined }}>
                <td className="px-3 py-2" style={{ color: C.ink }}>
                  <span className="inline-block w-2.5 h-2.5 rounded-sm mr-2 align-middle" style={{ background: colors[r.cat as T] }} />
                  {r.cat}
                </td>
                <td className="px-3 py-2 text-right tnum" style={{ color: C.ink }}>{fmtUSD(r.amount)}</td>
                <td className="px-3 py-2 text-right tnum" style={{ color: C.muted }}>
                  {total > 0 ? ((r.amount / total) * 100).toFixed(1) : '—'}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── Section 4: What the city actually collects ───────────────────────────────

const RevenueSection: React.FC = () => {
  const [rows, setRows] = useState<CityRevenueRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchCityRevenue()
      .then(r => { if (!cancelled) { setRows(r); setLoading(false) } })
      .catch(e => { if (!cancelled) { setError(e.message ?? 'Unknown error'); setLoading(false) } })
    return () => { cancelled = true }
  }, [])

  // Revenue by year and category. Transfers between City funds and borrowed money
  // are kept apart (leftOut) so they never inflate the totals or the shares.
  const { chartData, leftOut } = useMemo(() => {
    const byYear = new Map<string, Partial<Record<ShownRevenueCategory, number>> & { year: string }>()
    const notRevenue = new Map<string, { transfers: number; borrowing: number }>()
    for (const r of rows ?? []) {
      const cat = classifyRevenue(r.resource_name)
      if (isNonRevenue(cat)) {
        const lo = notRevenue.get(r.fiscal_year) || { transfers: 0, borrowing: 0 }
        if (cat === 'Borrowing') lo.borrowing += r.total
        else lo.transfers += r.total
        notRevenue.set(r.fiscal_year, lo)
        continue
      }
      const entry = byYear.get(r.fiscal_year) || { year: r.fiscal_year }
      entry[cat] = (entry[cat] || 0) + r.total
      byYear.set(r.fiscal_year, entry)
    }
    return {
      chartData: Array.from(byYear.values()).sort((a, b) => a.year.localeCompare(b.year)),
      leftOut: notRevenue,
    }
  }, [rows])

  // The current fiscal year (July–June) is partial; describe the last full one.
  const latestFY = useMemo(() => {
    if (chartData.length === 0) return null
    const last = chartData[chartData.length - 1]
    const prev = chartData[chartData.length - 2]
    return (prev && yearTotal(last) < yearTotal(prev) * 0.6) ? prev : last
  }, [chartData])

  const incomeTaxShare = useMemo(() => {
    if (!latestFY) return null
    const total = yearTotal(latestFY)
    return total > 0 ? (((latestFY['Income Tax'] ?? 0) / total) * 100).toFixed(0) : null
  }, [latestFY])

  const latestLeftOut = latestFY ? leftOut.get(latestFY.year) : undefined
  const firstYear = chartData.length > 0 ? chartData[0].year : null

  return (
    <section className="page-paper rounded-md p-6 mb-6">
      <Eyebrow num={4}>What the City Collects <span style={{ marginLeft: 8 }}><MeasuredTag /></span></Eyebrow>
      <PaintHeadline>
        {incomeTaxShare && latestFY ? (
          <>
            Income tax brought in{' '}
            <span style={{ color: C.river }}>{incomeTaxShare}%</span>{' '}
            of the City&rsquo;s revenue in FY {latestFY.year}.
          </>
        ) : (
          <>Where the City&rsquo;s money comes from.</>
        )}
      </PaintHeadline>
      <Lede>
        Money the City of Cincinnati collected in each fiscal year{firstYear ? ` since FY ${firstYear}` : ''},
        after refunds, grouped into broad categories. Water and sewer bills are included; money moved
        between City funds and borrowed money are not. The City&rsquo;s fiscal year runs July to June, so the
        latest year is partial: don&rsquo;t read a drop at the far right as a real decline.
      </Lede>

      {loading && (
        <div className="py-10 text-center text-[13px]" style={{ color: C.muted }}>
          Loading revenue data from Cincinnati Open Data…
        </div>
      )}
      {error && (
        <div className="rounded-md p-4 mt-4" style={{ background: C.brickLight, border: `1px solid #e6c5b2` }}>
          <p className="text-[13px] font-semibold mb-1" style={{ color: C.brick }}>Couldn't load revenue data.</p>
          <p className="text-[13px]" style={{ color: C.ink, opacity: 0.8 }}>{error}</p>
          <p className="text-[11px] mt-2" style={{ color: C.muted }}>Queries dataset <code>a9hy-bv25</code> live. If the portal is down this section may be empty.</p>
        </div>
      )}

      {!loading && !error && chartData.length > 0 && (
        <>
          {latestFY && latestLeftOut && (
            <div className="mt-4 mb-4">
              <EditorialCallout tone="info" title="Not counted as revenue">
                <p>
                  In FY {latestFY.year} the City&rsquo;s books also show {fmtUSDShort(latestLeftOut.transfers)} moved
                  or charged between City funds and departments, and {fmtUSDShort(latestLeftOut.borrowing)} borrowed
                  through bonds and notes. Moving money the City already has isn&rsquo;t new revenue, and borrowed
                  money has to be paid back, so this page leaves both out.
                </p>
              </EditorialCallout>
            </div>
          )}

          {/* Inline series key — Brand Bible §3.5: no Recharts Legend squares */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3 text-[11px]" style={{ color: C.muted }}>
            {CATEGORY_ORDER.map(cat => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: CATEGORY_COLORS[cat], flexShrink: 0 }} />
                {cat}
              </span>
            ))}
          </div>
          <div className="w-full" style={{ height: 340 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                <XAxis dataKey="year" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={fmtUSDShort} />
                <Tooltip formatter={(v: number) => fmtUSD(v)} labelFormatter={(l) => `FY ${l}`} contentStyle={{ fontSize: 12, borderColor: C.rule, borderRadius: 6 }} />
                {CATEGORY_ORDER.map(cat => (
                  <Bar key={cat} dataKey={cat} stackId="revenue" fill={CATEGORY_COLORS[cat]} name={cat} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {latestFY && (
            <>
              <BreakdownTable
                latestFY={latestFY as Record<string, number | string | undefined>}
                categories={CATEGORY_ORDER}
                colors={CATEGORY_COLORS}
                label={`Revenue mix, FY ${latestFY.year}`}
              />
              <p className="text-[11px] mt-2 leading-relaxed" style={{ color: C.muted }}>
                &ldquo;Other&rdquo; includes many lines the City&rsquo;s books name only by department or as
                miscellaneous, and payments that property owners in tax-increment-financing (TIF) districts make
                in place of property taxes.
              </p>
            </>
          )}
        </>
      )}

      <p className="text-[11px] mt-4 pt-3 leading-relaxed" style={{ borderTop: `1px solid ${C.rule}`, color: C.muted }}>
        Source: City of Cincinnati Revenue dataset{' '}
        <a href="https://data.cincinnati-oh.gov/Fiscal-Sustainability/City-of-Cincinnati-Revenue/a9hy-bv25"
          target="_blank" rel="noopener noreferrer" style={{ color: C.river }}>
          a9hy-bv25
        </a>
        {' '}on the Open Data Portal, updated daily. The dataset records money coming in as negative amounts
        (accounting credits); this page reverses the sign and nets out refunds. Categories group revenue lines
        by words in their names. They are this site&rsquo;s groupings, not the City&rsquo;s official budget
        categories.
      </p>
    </section>
  )
}

// ─── Section 5: What the city spends ─────────────────────────────────────────

const SpendingSection: React.FC = () => {
  const [rows, setRows] = useState<CitySpendingRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchCitySpending()
      .then(r => { if (!cancelled) { setRows(r); setLoading(false) } })
      .catch(e => { if (!cancelled) { setError(e.message ?? 'Unknown error'); setLoading(false) } })
    return () => { cancelled = true }
  }, [])

  const chartData = useMemo(() => {
    if (!rows) return []
    const byYear = new Map<string, Partial<Record<SpendingCategory, number>> & { year: string }>()
    for (const r of rows) {
      const cat = classifySpending(r.fund_desc)
      const entry = byYear.get(r.fiscal_year) || { year: r.fiscal_year }
      entry[cat] = (entry[cat] || 0) + r.total
      byYear.set(r.fiscal_year, entry)
    }
    return Array.from(byYear.values())
      .sort((a, b) => a.year.localeCompare(b.year))
      .filter((_, i, arr) => {
        if (i !== arr.length - 1) return true
        const cur  = SPENDING_CATEGORY_ORDER.reduce((s, c) => s + ((arr[i]    as Record<string, number | string | undefined>)[c] as number ?? 0), 0)
        const prev = arr[i - 1] ? SPENDING_CATEGORY_ORDER.reduce((s, c) => s + ((arr[i - 1] as Record<string, number | string | undefined>)[c] as number ?? 0), 0) : cur
        return cur >= prev * 0.6
      })
  }, [rows])

  const latestFY = useMemo(() => chartData.length ? chartData[chartData.length - 1] : null, [chartData])

  return (
    <section className="page-paper rounded-md p-6 mb-6">
      <Eyebrow num={5}>Where the Money Goes <span style={{ marginLeft: 8 }}><MeasuredTag /></span></Eyebrow>
      <PaintHeadline>
        Water, sewer, and capital projects dominate{' '}
        <span style={{ color: C.river }}>what the city buys from contractors.</span>
      </PaintHeadline>
      <Lede>
        Cincinnati's vendor payments, FY 2014–present, grouped by fund. These are procurement and
        contracting dollars — the "what did the city buy?" side of the ledger.
      </Lede>

      <div className="mt-4">
        <EditorialCallout tone="warn" title="Payroll not included">
          <p>
            This dataset contains vendor and contractor payments only. Personnel costs (salaries,
            wages, benefits) — typically 60–70% of a city's operating budget — are not in this
            dataset.
          </p>
        </EditorialCallout>
      </div>

      {loading && (
        <div className="py-10 text-center text-[13px] mt-4" style={{ color: C.muted }}>
          Loading spending data from Cincinnati Open Data…
        </div>
      )}
      {error && (
        <div className="rounded-md p-4 mt-4" style={{ background: C.brickLight, border: `1px solid #e6c5b2` }}>
          <p className="text-[13px] font-semibold mb-1" style={{ color: C.brick }}>Couldn't load spending data.</p>
          <p className="text-[13px]" style={{ color: C.ink, opacity: 0.8 }}>{error}</p>
          <p className="text-[11px] mt-2" style={{ color: C.muted }}>Queries dataset <code>qmwc-pyt8</code> live.</p>
        </div>
      )}

      {!loading && !error && chartData.length > 0 && (
        <>
          {/* Inline series key — Brand Bible §3.5: no Recharts Legend squares */}
          <div className="flex flex-wrap gap-x-4 gap-y-1 mb-3 text-[11px]" style={{ color: C.muted }}>
            {SPENDING_CATEGORY_ORDER.map(cat => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, background: SPENDING_CATEGORY_COLORS[cat], flexShrink: 0 }} />
                {cat}
              </span>
            ))}
          </div>
          <div className="w-full" style={{ height: 360 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                <XAxis dataKey="year" {...axisProps} />
                <YAxis {...axisProps} tickFormatter={fmtUSDShort} />
                <Tooltip formatter={(v: number) => fmtUSD(v)} contentStyle={{ fontSize: 12, borderColor: C.rule, borderRadius: 6 }} />
                {SPENDING_CATEGORY_ORDER.map(cat => (
                  <Bar key={cat} dataKey={cat} stackId="spending" fill={SPENDING_CATEGORY_COLORS[cat]} name={cat} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {latestFY && (
            <BreakdownTable
              latestFY={latestFY as Record<string, number | string | undefined>}
              categories={SPENDING_CATEGORY_ORDER}
              colors={SPENDING_CATEGORY_COLORS}
              label={`Spending mix, FY ${latestFY.year} (vendor payments only)`}
            />
          )}
        </>
      )}

      <p className="text-[11px] mt-4 pt-3 leading-relaxed" style={{ borderTop: `1px solid ${C.rule}`, color: C.muted }}>
        Source: City of Cincinnati vendor payments dataset{' '}
        <a href="https://data.cincinnati-oh.gov/Growing-Economic-Opportunities/Non-negative-amount-data/qmwc-pyt8"
          target="_blank" rel="noopener noreferrer" style={{ color: C.river }}>
          qmwc-pyt8
        </a>
        {' '}on the Open Data Portal, updated weekly. Fund groupings are deterministic string-match
        categories, not official City of Cincinnati budget classifications.
      </p>
    </section>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

const TaxRevenue: React.FC = () => {
  const { language } = useLanguage()
  const [rateHistory, setRateHistory] = useState<TaxRateHistory | null>(null)
  const [itep, setItep] = useState<ITEPData | null>(null)
  const [percentiles, setPercentiles] = useState<PercentileData | null>(null)
  const [cityMedian, setCityMedian] = useState<{ value: number; year: number } | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      fetch('/data/cincinnati_tax_rate_history.json').then(r => r.ok ? r.json() : Promise.reject(`rate ${r.status}`)),
      fetch('/data/itep_ohio_incidence.json').then(r => r.ok ? r.json() : Promise.reject(`itep ${r.status}`)),
      fetch('/data/cincinnati_income_percentiles.json').then(r => r.ok ? r.json() : Promise.reject(`pct ${r.status}`)),
    ])
      .then(([rate, it, pct]) => { setRateHistory(rate); setItep(it); setPercentiles(pct) })
      .catch(e => setLoadError(String(e)))
    // Optional: without it, the income headline uses the 20th percentile instead.
    fetchNeighborhoodAcs()
      .then(acs => {
        const value = acs.city?.medianHouseholdIncome
        const year = acs.meta?.year
        if (typeof value === 'number' && typeof year === 'number') setCityMedian({ value, year })
      })
      .catch(() => { /* keep the fallback headline */ })
  }, [])

  const latestPercentileRow = percentiles?.years[percentiles.years.length - 1] ?? null

  return (
    <div className="px-8 py-2">

      {/* Spanish AI-translation disclaimer */}
      {language === 'es' && (
        <div className="mb-6 flex items-start gap-3 rounded-md p-4" style={{ background: C.brickLight, border: `1px solid #e6c5b2` }}>
          <span className="text-lg shrink-0 mt-0.5" style={{ color: C.brick }}>⚠</span>
          <div>
            <p className="text-[13px] font-semibold mb-1" style={{ color: C.brick }}>Nota sobre la traducción al español</p>
            <p className="text-[12px] leading-relaxed" style={{ color: C.ink }}>
              Las traducciones al español en este sitio fueron generadas por inteligencia artificial y aún no
              han sido revisadas por un hablante nativo.
            </p>
          </div>
        </div>
      )}

      {/* Page header */}
      <header className="page-paper rounded-md px-8 pt-8 pb-7 mb-8">
        <span className="smallcaps" style={{ color: C.muted }}>Tax &amp; Revenue</span>
        <h1
          className="serif font-medium leading-none mt-2 mb-4"
          style={{ fontSize: 'clamp(36px, 5vw, 64px)', letterSpacing: '-0.02em', color: C.ink }}
        >
          Who pays what — and what the city collects.
        </h1>
        <p className="serif leading-relaxed" style={{ fontSize: 17, color: C.ink, maxWidth: 700 }}>
          Some of these numbers are direct measurements from public data; some are modeled estimates.
          Each section is labeled so you know what you're looking at.
        </p>

        {/* Measured vs Modeled key */}
        <div className="mt-6 pt-5 grid grid-cols-1 md:grid-cols-2 gap-4" style={{ borderTop: `1px solid ${C.rule}` }}>
          <div className="flex items-start gap-3">
            <MeasuredTag />
            <span className="text-[13px] leading-relaxed" style={{ color: C.ink }}>
              Direct values from public data (rate history, city revenue, ACS percentile thresholds).
            </span>
          </div>
          <div className="flex items-start gap-3">
            <ModeledTag />
            <span className="text-[13px] leading-relaxed" style={{ color: C.ink }}>
              Estimates from a statewide model (ITEP) applied to Cincinnati incomes — not a measurement
              of any specific household.
            </span>
          </div>
        </div>
      </header>

      {loadError && (
        <div className="mb-6 rounded-md p-4" style={{ background: C.brickLight, border: `1px solid #e6c5b2` }}>
          <p className="text-[13px] font-semibold mb-1" style={{ color: C.brick }}>Couldn't load static tax data.</p>
          <p className="text-[13px] opacity-80" style={{ color: C.ink }}>{loadError}</p>
        </div>
      )}

      <RateHistorySection data={rateHistory} latestPercentiles={latestPercentileRow} />
      <PercentilesSection data={percentiles} cityMedian={cityMedian} />
      <ITEPSection itep={itep} latestPercentiles={latestPercentileRow} />
      <RevenueSection />
      <SpendingSection />

      {/* What's missing */}
      <section className="rounded-md p-6 mb-8" style={{ background: C.ink, color: C.limestone }}>
        <h2
          className="serif font-medium mb-3"
          style={{ fontSize: 22, color: C.limestone }}
        >
          What this page <em>doesn't</em> show
        </h2>
        <ul className="text-[13px] space-y-2.5 leading-relaxed list-disc pl-5" style={{ color: C.rule }}>
          <li>Federal taxes. Including federal incidence (which is progressive) would change the overall picture significantly.</li>
          <li>Property-tax burden for individual Cincinnati neighborhoods — rates vary by school district and jurisdiction inside city limits.</li>
          <li>The effect of tax abatements on what residential and commercial property owners actually pay. Cincinnati's abatement data is in the Displacement tab but not yet joined to this view.</li>
          <li>The 99th and 99.9th percentiles of Cincinnati income — not resolvable from public ACS data without microdata access.</li>
          <li>Personnel costs — payroll, salaries, and benefits make up the majority of the city's operating budget but are not in the vendor-payments dataset (Section 5).</li>
          <li>Spending by neighborhood — the City's Capital Improvement Plan Public Viewer shows where capital dollars land geographically; connecting that to resident need is a future goal.</li>
        </ul>
      </section>

      <p className="text-[11px] mb-8 leading-relaxed" style={{ color: C.muted }}>
        For the full list of data vintages, modeling assumptions, and known gaps across the site,
        see the <strong style={{ color: C.ink }}>About &amp; Limitations</strong> tab.
      </p>

      <p className="serif italic text-[12px] pt-6" style={{ color: C.muted, borderTop: `1px solid ${C.rule}` }}>
        Sources: U.S. Census Bureau, American Community Survey 5-Year Estimates, Tables B19080 and B19013
        {percentiles && percentiles.years.length > 0 && ` (${percentiles.years[0].year}–${percentiles.years[percentiles.years.length - 1].year} releases)`};
        ITEP <em>Who Pays?</em> 7th edition, Ohio state &amp; local incidence — statewide model applied as Cincinnati proxy, disclosed as modeled;
        City of Cincinnati Finance Dept. — municipal income tax rate; Cincinnati Open Data — City of Cincinnati Revenue, all funds (a9hy-bv25);
        City Vendor Payments (qmwc-pyt8, FY 2014–present, vendor/procurement only).
      </p>
    </div>
  )
}

export default TaxRevenue
