import React from 'react'
import { useLanguage } from '../../context/LanguageContext'
import CouncilPanel from '../../components/ui/CouncilPanel'
import { C } from '../../components/ui/DesignAtoms'
import { SITE_URL } from '../../config/site'

// ─── Icons ────────────────────────────────────────────────────────────────────

const MapIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
  </svg>
)

const DatabaseIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M4 7v10c0 2 2 3 8 3s8-1 8-3V7M4 7c0-2 2-3 8-3s8 1 8 3M4 7c0 2 2 3 8 3s8-1 8-3m-16 5c0 2 2 3 8 3s8-1 8-3" />
  </svg>
)

const ScaleIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
  </svg>
)

const BotIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
)

const GovIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11m16-11v11M8 14v3m4-3v3m4-3v3" />
  </svg>
)

const GlobeIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
)

// ─── Community contribution form URL ──────────────────────────────────────────
// Replace this placeholder with your real Google Form URL once created.
// Recommended fields — see CLAUDE.md "Limitations tab — community contributions"
//   1. Submission type (multiple choice): Data Error | Primary Source Citation | Dataset Suggestion | Other
//   2. Neighborhood or section affected (short text, optional)
//   3. What's wrong / what you're sharing (paragraph)
//   4. Source URL or document link (short text, optional)
//   5. Your email (short text, optional — for follow-up)
const GOOGLE_FORM_URL = 'https://forms.gle/sMHyvc4Hu8FMwARE8'

// ─── Section wrapper ──────────────────────────────────────────────────────────

interface SectionProps {
  id: string
  Icon: React.FC<{ className?: string }>
  iconStyle: { background: string; color: string }
  heading: string
  subheading?: string
  children: React.ReactNode
}

const Section: React.FC<SectionProps> = ({ id, Icon, iconStyle, heading, subheading, children }) => (
  <section id={id} className="mb-10 scroll-mt-40">
    <div className="flex items-center gap-3 mb-2">
      <span className="p-2 rounded-md" style={iconStyle}><Icon /></span>
      <h2 className="serif" style={{ fontSize: 18, fontWeight: 500, color: C.ink }}>{heading}</h2>
    </div>
    {subheading && <p className="text-sm mb-4 ml-11" style={{ color: C.muted }}>{subheading}</p>}
    <div className="ml-11">{children}</div>
  </section>
)

// ─── Reusable components ──────────────────────────────────────────────────────

const CAVEAT_STYLES = {
  info: { bg: C.riverLight, border: C.rule,    text: C.riverDeep, dot: C.river },
  warn: { bg: C.limestone,  border: C.rule,    text: C.ink,       dot: C.ochre },
  gap:  { bg: C.brickLight, border: '#e6c5b2', text: C.brick,     dot: C.brick },
}

const Caveat: React.FC<{ title: string; body: React.ReactNode; severity?: 'info' | 'warn' | 'gap' }>
  = ({ title, body, severity = 'info' }) => {
    const s = CAVEAT_STYLES[severity]
    return (
      <div className="rounded-md p-4 mb-3" style={{ background: s.bg, border: `1px solid ${s.border}` }}>
        <div className="flex items-start gap-2.5">
          <span className="w-2 h-2 rounded-full mt-1.5 shrink-0" style={{ background: s.dot }} />
          <div className="flex-1">
            <p className="font-semibold text-sm mb-1" style={{ color: s.text }}>{title}</p>
            <div className="text-sm leading-relaxed opacity-90" style={{ color: s.text }}>{body}</div>
          </div>
        </div>
      </div>
    )
  }

// ─── Data vintage table rows ──────────────────────────────────────────────────

interface VintageRow {
  source: string
  usedIn: string
  vintage: string
  refresh: string
  notes?: string
}

const VINTAGE_ROWS: VintageRow[] = [
  { source: 'Reported Crime (Cincinnati Police)',    usedIn: 'Address Lookup, Neighborhood Profiles, Map & Compare', vintage: '2020–present',      refresh: 'Weekly (Mondays)',      notes: 'For privacy the City shortens addresses to the block ("8XX Poplar St") and moves map points within the block' },
  { source: 'Police Contact Cards (stops)',          usedIn: 'Police Accountability',                                vintage: 'Recent years',      refresh: 'Daily',                 notes: '' },
  { source: 'Police Use of Force',                   usedIn: 'Police Accountability',                                vintage: 'Recent years',      refresh: 'Daily, per the City',   notes: 'Last updated September 2026; the tab says when the City’s file falls behind. Dates in the future (one record is dated 2330) are left out' },
  { source: 'Citizen Complaint Authority',           usedIn: 'Police Accountability',                                vintage: 'Closed complaints', refresh: 'Daily',                 notes: 'Only complaints whose investigation is closed' },
  { source: 'Building Permits',                      usedIn: 'Neighborhood Profiles, Housing Justice',               vintage: '2010–present',      refresh: 'Daily',                 notes: 'The City adds the neighborhood to new permits a few months late, so trend figures stop short of today. Trade permits are left out of investment totals' },
  { source: 'Code Enforcement',                      usedIn: 'Address Lookup, Housing Justice',                      vintage: '1999–present',      refresh: 'Daily',                 notes: 'The City’s file repeats some cases word for word; the site counts each case once' },
  { source: 'Housing Unit Activity',                 usedIn: 'Housing Justice',                                      vintage: 'Recent years',      refresh: 'Daily',                 notes: 'Lists far fewer permits after mid-2025 than before, so recent figures are likely incomplete' },
  { source: 'Private Lot Abatement Program',         usedIn: 'Address Lookup, Housing Justice, Map & Compare',       vintage: '2015–present',      refresh: 'Daily',                 notes: 'Lot clean-up cases (tall grass, litter, dumping), not building violations' },
  { source: '311 Service Requests',                  usedIn: 'Neighborhood Profiles',                                vintage: 'Recent years',      refresh: 'Daily',                 notes: '' },
  { source: 'U.S. Census ACS',                       usedIn: 'Profiles, Map & Compare, Housing Justice, Disability Access, Tax & Revenue', vintage: '5-year 2020–2024', refresh: 'Saved copy, checked monthly', notes: 'Tract figures split between neighborhoods by where residents live (2020 census blocks)' },
  { source: 'HMDA mortgage applications',            usedIn: 'Neighborhood Profiles (Racial & Economic Equity)',     vintage: '2025',              refresh: 'Saved copy, checked monthly', notes: 'Tract figures split by housing units (2020 census blocks). A new year is published each spring' },
  { source: 'HUD assisted multifamily properties',   usedIn: 'Neighborhood Profiles (Affordable Housing)',          vintage: 'HUD’s current list', refresh: 'Saved copy, checked monthly', notes: 'Expiring-subsidy flags come from contract end dates' },
  { source: 'EPA AirToxScreen',                      usedIn: 'Map & Compare (Air toxics)',                           vintage: '2019',              refresh: 'Saved copy',            notes: 'Modeled estimates, not measurements. EPA has since published 2020 estimates' },
  { source: 'GCWW lead service line replacements',   usedIn: 'Lead Safety',                                          vintage: '2018–present',      refresh: 'Saved copy, checked monthly', notes: 'Program records, not an inventory of every line' },
  { source: 'CAGIS zoning, parks, schools, precincts', usedIn: 'Address Lookup',                                     vintage: 'Current',           refresh: 'Live',                  notes: '' },
  { source: 'FEMA flood maps (NFHL)',                usedIn: 'Address Lookup, Map & Compare',                        vintage: 'Current',           refresh: 'Live',                  notes: '' },
  { source: 'OHGO traffic (Ohio DOT)',               usedIn: 'Address Lookup',                                       vintage: 'Live',              refresh: 'Live',                  notes: 'State-managed roads only; shown only when the site has an OHGO key' },
  { source: 'Metro (SORTA) bus schedule (GTFS)',     usedIn: 'Address Lookup, Neighborhood Profiles, Map & Compare', vintage: 'Schedule in effect Dec 2026 – Mar 2027', refresh: 'Saved copy, checked monthly', notes: '' },
  { source: 'CDC PLACES',                            usedIn: 'Neighborhood Profiles (Health, Aging & Senior Health)', vintage: '2025 release (2022–2023 survey data)', refresh: 'Saved copy, checked monthly', notes: 'Model-based estimates from the BRFSS survey, not clinical measurements. Tract figures split by where residents live' },
  { source: 'CDC USALEEP life expectancy',           usedIn: 'Neighborhood Profiles (Life Expectancy)',              vintage: '2010–2015',         refresh: 'Saved copy',            notes: 'The project’s only release. Flagged as lower confidence where one tract covers a neighborhood' },
  { source: 'USDA Food Access Research Atlas',       usedIn: 'Map & Compare (Grocery access)',                       vintage: '2019',              refresh: 'Saved copy',            notes: 'Stores that opened or closed since 2019 are not reflected' },
  { source: 'ITEP Who Pays? (Ohio, modeled)',        usedIn: 'Tax & Revenue',                                        vintage: '7th edition (2024)', refresh: 'Every few years',      notes: 'Statewide model applied to Cincinnati incomes as an estimate' },
  { source: 'City revenue and spending',             usedIn: 'Tax & Revenue',                                        vintage: 'FY 2014–present',   refresh: 'Daily',                 notes: 'Totals only; no per-payer breakdown' },
]

// ─── Main component ───────────────────────────────────────────────────────────

const Limitations: React.FC = () => {
  const { language } = useLanguage()

  return (
    <div className="max-w-5xl mx-auto">

      {/* Spanish AI-translation disclaimer */}
      {language === 'es' && (
        <div className="mb-6 flex items-start gap-3 rounded-md p-4" style={{ background: C.brickLight, border: `1px solid #e6c5b2` }}>
          <span className="text-lg shrink-0 mt-0.5" style={{ color: C.brick }}>⚠</span>
          <div>
            <p className="text-sm font-semibold mb-1" style={{ color: C.brick }}>Nota sobre la traducción al español</p>
            <p className="text-xs leading-relaxed" style={{ color: C.muted }}>
              Las traducciones al español en este sitio fueron generadas por inteligencia artificial y aún no
              han sido revisadas por un hablante nativo. Es posible que haya errores de redacción o terminología.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="mb-8">
        <h1 className="serif mb-2" style={{ fontSize: 28, fontWeight: 500, color: C.ink, letterSpacing: '-0.01em' }}>About, Methodology &amp; Known Limitations</h1>
        <p className="max-w-3xl leading-relaxed" style={{ color: C.muted }}>
          Every civic data tool makes choices about which data to trust, how to aggregate it, and how to
          present it. Those choices are never neutral. This page documents what we know, what we don&rsquo;t,
          and where you should push back on our numbers.
        </p>
      </div>

      {/* What this site is / isn't */}
      <div className="mb-10 rounded-md p-6" style={{ background: C.riverDeep, color: C.paper }}>
        <h2 className="serif mb-4" style={{ fontSize: 17, fontWeight: 500 }}>What this is &mdash; and what it isn&rsquo;t</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
          <div>
            <p className="font-semibold mb-2">This site is</p>
            <ul className="space-y-2 leading-relaxed" style={{ color: C.riverLight }}>
              <li>&bull; An independent collection of public civic data. Its code is public on GitHub.</li>
              <li>&bull; A starting point for research, organizing, and accountability.</li>
              <li>&bull; Opinionated about which data matters and how to present it honestly.</li>
              <li>&bull; Community-maintained. Issues and pull requests welcome.</li>
            </ul>
          </div>
          <div>
            <p className="font-semibold mb-2">This site is not</p>
            <ul className="space-y-2 leading-relaxed" style={{ color: C.riverLight }}>
              <li>&bull; An official City of Cincinnati product.</li>
              <li>&bull; A real-time operational system. Data refreshes are documented per dataset.</li>
              <li>&bull; A legal or financial record of anything. Always verify against source portals before acting.</li>
              <li>&bull; Free of mistakes. Please report them.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Jump links */}
      <nav aria-label="Sections on this page" className="mb-10 rounded-md p-4" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
        <p className="smallcaps mb-2" style={{ color: C.muted }}>On this page</p>
        <div className="flex flex-wrap gap-2 text-xs">
          {[
            ['boundaries', 'Neighborhood boundaries'],
            ['vintages',   'Data vintages'],
            ['gaps',       'Known data gaps'],
            ['politics',   'City Council & political structure'],
            ['ai',         'AI on this site'],
            ['tax-model',  'Tax modeling'],
            ['students',   'For students & researchers'],
            ['i18n',       'Language'],
            ['contribute', 'Report issues'],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`}
              className="px-2.5 py-1 rounded-full transition-colors"
              style={{ background: C.paper, border: `1px solid ${C.rule}`, color: C.ink }}
            >
              {label}
            </a>
          ))}
        </div>
      </nav>

      {/* ─── Section 1: Neighborhood boundaries ─────────────────────────────── */}
      <Section
        id="boundaries"
        Icon={MapIcon}
        iconStyle={{ background: C.riverLight, color: C.riverDeep }}
        heading="Neighborhood boundaries &mdash; the most important caveat"
        subheading="Cincinnati has two competing definitions of &lsquo;neighborhood.&rsquo; They don&rsquo;t match."
      >
        <div className="prose prose-sm max-w-none leading-relaxed mb-4" style={{ color: C.muted }}>
          <p>
            &ldquo;Neighborhood&rdquo; in Cincinnati means two different things depending on who&rsquo;s asking:
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
          <div className="rounded-md p-4" style={{ background: C.paper, border: `1px solid ${C.rule}` }}>
            <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.muted }}>What we use (mostly)</p>
            <p className="font-semibold mb-1" style={{ color: C.ink }}>Statistical Neighborhood Approximations (SNA)</p>
            <p className="text-sm leading-relaxed" style={{ color: C.muted }}>
              The City&rsquo;s 50 statistical neighborhoods, drawn for reporting figures such as census counts,
              crime and permits. Most of the data on this site uses them. They stay the same from year to year, so
              figures can be compared over time.
            </p>
          </div>
          <div className="rounded-md p-4" style={{ background: C.paper, border: `1px solid #e6c5b2` }}>
            <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.ochre }}>What the city uses for decisions</p>
            <p className="font-semibold mb-1" style={{ color: C.ink }}>Community Council Boundaries</p>
            <p className="text-sm leading-relaxed" style={{ color: C.muted }}>
              The political and administrative boundary: what the City mostly uses to decide which council speaks
              for a block, who has a say in development decisions, and how neighborhood funding is shared.
              Some areas are claimed by more than one council.
            </p>
          </div>
        </div>

        <Caveat
          title="These two boundaries disagree, sometimes significantly."
          severity="warn"
          body={
            <>
              <p className="mb-2">
                Oakley is a commonly-cited example: the SNA and Community Council boundary shapes are noticeably
                different. For a block sitting near the edge of a neighborhood, those two definitions can produce
                different numbers on this site than the ones a council member or city planner would quote.
              </p>
              <p>
                <strong>Practical consequence:</strong> if you are using this site to argue about funding allocations,
                development approvals, or anything where the city&rsquo;s administrative boundary matters, verify the
                specific block against the Community Council map before citing a figure.
              </p>
            </>
          }
        />

        <Caveat
          title="Census figures are shared between neighborhoods by where people live."
          severity="info"
          body={
            <>
              <p className="mb-2">
                Census tracts do not line up with neighborhood boundaries. Where a tract spans two neighborhoods,
                its figures are split between them in proportion to the tract&rsquo;s residents living in each,
                counted from census blocks (2020 blocks, or 2010 blocks for sources still on 2010 tracts). Tracts
                outside the city are left out. This applies to the Census ACS, CDC health estimates, life
                expectancy, mortgage data, air toxics and grocery access.
              </p>
              <p>
                The split assumes people are alike across a tract, which is not always true. Where most of a
                neighborhood&rsquo;s figures come from tracts that lie mostly in other neighborhoods (California,
                Columbia-Tusculum, East Westwood, English Woods, Linwood, Paddock Hills and South Cumminsville),
                the site says so next to the figure.
              </p>
            </>
          }
        />

        <Caveat
          title="A neighborhood&rsquo;s center is its geographic center."
          severity="info"
          body={
            <p>
              Where the site needs one point for a neighborhood, such as to center a map or to check how close
              it is to Metro&rsquo;s paratransit service area, it uses the middle of the boundary. In some
              neighborhoods that point falls in a park or an industrial area rather than where most people live.
            </p>
          }
        />

        <Caveat
          title="Contested / shared areas need &lsquo;contains&rsquo; logic, not exact match."
          severity="warn"
          body={
            <p>
              Some blocks are claimed by more than one Community Council. Any future lookup that maps
              address &rarr; Community Council correctly will need a spatial <code>contains</code> test, not a
              string equality check. We&rsquo;ve deferred this work; it&rsquo;s documented here so it doesn&rsquo;t get forgotten.
            </p>
          }
        />
      </Section>

      {/* ─── Section 2: Data vintages ──────────────────────────────────────── */}
      <Section
        id="vintages"
        Icon={DatabaseIcon}
        iconStyle={{ background: C.hillLight, color: C.hill }}
        heading="How current is each dataset?"
        subheading="Not every number on this site is live. Here&rsquo;s what&rsquo;s fresh, what&rsquo;s a snapshot, and when each was captured."
      >
        <div className="overflow-x-auto rounded-md" style={{ border: `1px solid ${C.rule}` }}>
          <table className="w-full text-sm">
            <thead style={{ background: C.limestone, color: C.ink }}>
              <tr>
                <th className="text-left px-3 py-2 font-semibold">Source</th>
                <th className="text-left px-3 py-2 font-semibold">Used in</th>
                <th className="text-left px-3 py-2 font-semibold">Vintage</th>
                <th className="text-left px-3 py-2 font-semibold">Refresh</th>
                <th className="text-left px-3 py-2 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody style={{ color: C.muted }}>
              {VINTAGE_ROWS.map((r) => (
                <tr key={r.source} style={{ borderTop: `1px solid ${C.rule}` }}>
                  <td className="px-3 py-2 font-medium align-top" style={{ color: C.ink }}>{r.source}</td>
                  <td className="px-3 py-2 align-top text-xs">{r.usedIn}</td>
                  <td className="px-3 py-2 align-top whitespace-nowrap">{r.vintage}</td>
                  <td className="px-3 py-2 align-top whitespace-nowrap">{r.refresh}</td>
                  <td className="px-3 py-2 align-top text-xs">{r.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs mt-3 leading-relaxed" style={{ color: C.muted }}>
          &ldquo;Live&rdquo;, &ldquo;Daily&rdquo; and &ldquo;Weekly&rdquo; sources are read from the publisher each time you open
          a page, so they are as current as the publisher&rsquo;s file. A &ldquo;saved copy&rdquo; is stored with the site:
          each month it is rebuilt from the source, checked, and published once a maintainer approves the update.
        </p>
      </Section>

      {/* ─── Section 3: Known data gaps ─────────────────────────────────────── */}
      <Section
        id="gaps"
        Icon={DatabaseIcon}
        iconStyle={{ background: C.brickLight, color: C.brick }}
        heading="Known data gaps"
        subheading="Things we can&rsquo;t currently show &mdash; and why."
      >
        <Caveat
          title="Air toxics figures are from 2019, and EPA&rsquo;s EJScreen is offline."
          severity="gap"
          body={
            <p>
              The Air toxics measure in Map &amp; Compare uses EPA&rsquo;s AirToxScreen estimates for 2019, which are
              modeled rather than measured. EPA has since published AirToxScreen estimates for 2020, which this
              site has not switched to yet. EPA took its EJScreen tool, which combined air toxics with other
              environmental burdens, offline in February 2025. Treat the air figures as a picture of 2019, not today.
            </p>
          }
        />

        <Caveat
          title="Community Perceptions Survey is city-wide only."
          severity="gap"
          body={
            <p>
              The city&rsquo;s resident perceptions survey dataset (<code>gdf4-fqik</code>) has no neighborhood field. We
              show the city-wide average with a clear disclaimer. We cannot break it down by neighborhood with the
              current data release.
            </p>
          }
        />

        <Caveat
          title="OHGO traffic only covers Ohio-managed roads."
          severity="gap"
          body={
            <p>
              Live traffic on this site comes from the Ohio Department of Transportation. It covers interstates and
              state routes &mdash; not Cincinnati city streets. If a city-street incident isn&rsquo;t showing up, that&rsquo;s
              coverage, not an error.
            </p>
          }
        />

        <Caveat
          title="No tract-level eviction data."
          severity="gap"
          body={
            <p>
              Hamilton County eviction filings are available via Eviction Lab in aggregate, but tract-level eviction
              data requires a partner (e.g. Legal Aid Society). We have chosen not to build this feature on aggregates
              alone &mdash; it would hide the neighborhoods where displacement is concentrated.
            </p>
          }
        />

        <Caveat
          title="No property-level flood probability."
          severity="gap"
          body={
            <p>
              First Street Foundation&rsquo;s property-level 30-year flood probability is behind a paid API. We show FEMA
              flood zones (regulatory, current) but not individual-property climate-adjusted probability.
            </p>
          }
        />

        <Caveat
          title="Short sleep duration is not the same as a sleep apnea diagnosis."
          severity="info"
          body={
            <p>
              The CDC PLACES <em>Short Sleep</em> measure counts adults who self-report sleeping fewer than 7 hours per
              night — a behavioral indicator from the BRFSS survey. It is a meaningful proxy for sleep health burden,
              but it is not a clinical diagnosis of obstructive sleep apnea (OSA). A neighborhood with high short-sleep
              rates has a population that is sleep-deprived; it does not tell us how many have undiagnosed OSA. The
              two overlap heavily but are not identical.
            </p>
          }
        />

        <Caveat
          title="No neighborhood-level hospital readmission data exists publicly."
          severity="gap"
          body={
            <p>
              The most direct measure of the problem the Aging &amp; Senior Health section describes — repeat
              hospitalizations driven by untreated sleep-disordered breathing — would be hospital discharge and
              readmission data broken down by ZIP code or census tract. That data exists at TriHealth, UC Health,
              and Hamilton County Public Health, but none of it is released publicly at sub-county resolution.
              A formal data-sharing agreement with any of these partners would unlock this entirely.
            </p>
          }
        />

        <Caveat
          title="Sleep apnea diagnosis rates and CPAP prescription data are not public."
          severity="gap"
          body={
            <p>
              Medicare and Medicaid claims data contain sleep apnea diagnosis codes (ICD-10 G47.33) and CPAP
              equipment claims (HCPCS E0601) that could be aggregated by county or ZIP. These files are available
              to researchers under a CMS Data Use Agreement but are not publicly downloadable. Ohio ODJFS holds
              Medicaid equivalents. Without a research partnership or DUA, this remains out of reach at any
              sub-county geography.
            </p>
          }
        />

        <Caveat
          title="Address-level crime is intentionally approximated."
          severity="info"
          body={
            <p>
              For privacy, the City replaces the last two digits of addresses in its public safety data with
              &ldquo;XX&rdquo; and moves each map point to a random spot within the same block. Crime near an address
              is therefore near the block, not at a particular home.
            </p>
          }
        />
      </Section>

      {/* ─── Section 4: Political structure ─────────────────────────────────── */}
      <Section
        id="politics"
        Icon={GovIcon}
        iconStyle={{ background: C.riverLight, color: C.riverDeep }}
        heading="Cincinnati&rsquo;s political structure &amp; City Council"
        subheading="Accountability features have to account for how Cincinnati is actually governed."
      >
        <Caveat
          title="Cincinnati City Council has no geographic districts."
          severity="info"
          body={
            <p>
              All 9 council members are elected citywide (&ldquo;at-large&rdquo;). There is no &ldquo;my council member&rdquo; based
              on address. Every resident has the same 9 representatives. Contact info and direct links to their city
              pages are below.
            </p>
          }
        />

        <div className="mb-6">
          <CouncilPanel />
        </div>
      </Section>

      {/* ─── Section 5: AI-generated content ────────────────────────────────── */}
      <Section
        id="ai"
        Icon={BotIcon}
        iconStyle={{ background: C.riverLight, color: C.riverDeep }}
        heading="AI on this site"
        subheading="The site's AI features were removed in July 2026. Nothing you read here is generated by a language model."
      >
        <Caveat
          title="AI-generated summaries and Q&A were removed in July 2026."
          severity="info"
          body={
            <>
              <p className="mb-2">
                Earlier versions of this site included an AI-generated &ldquo;Plain English Summary&rdquo; in Address
                Lookup, an AI Q&amp;A in the Police tab, and AI-written neighborhood blurbs in the Explorer, powered by
                a language model via OpenRouter. They were removed because the project has no ongoing funding for AI
                API costs and no maintainer to audit output quality &mdash; and an unaudited AI summary is worse than
                no summary.
              </p>
              <p>
                The feature code and prompts are preserved in the project&rsquo;s git history as a starting point for a
                future maintainer who can commit to funding and reviewing it. Every chart and number on the site works
                without it.
              </p>
            </>
          }
        />

        <Caveat
          title="No AI is used for any scoring, ranking, or classification."
          severity="info"
          body={
            <p>
              Map &amp; Compare rankings, the Displacement Index, mortgage approval rates, HUD subsidy counts and lead
              service line figures involve no AI model. They are fixed calculations from the source data, and each
              one&rsquo;s method is written out next to it. A machine-translated Spanish version existed but is
              switched off &mdash; see the Language section below.
            </p>
          }
        />
      </Section>

      {/* ─── Section 6: Tax modeling ────────────────────────────────────────── */}
      <Section
        id="tax-model"
        Icon={ScaleIcon}
        iconStyle={{ background: C.limestone, color: C.muted }}
        heading="Tax burden modeling"
        subheading="The Tax &amp; Revenue tab reports effective tax rates by income percentile. Here&rsquo;s what&rsquo;s measured vs. modeled."
      >
        <Caveat
          title="Cincinnati&rsquo;s local income tax rate is a measured fact."
          severity="info"
          body={
            <p>
              Cincinnati charges a flat municipal income tax. Current rate: 1.8% (effective October 2020).
              Previous rate: 2.1%. Because it is flat, the <em>nominal</em> local income-tax rate is the same
              at every income level. The rate schedule is sourced directly from the city&rsquo;s Finance Department.
            </p>
          }
        />

        <Caveat
          title="City revenue totals are measured."
          severity="info"
          body={
            <p>
              Totals of what Cincinnati collects by revenue type (income tax, property tax, fees, etc.) come from
              the city&rsquo;s open revenue dataset (<code>a9hy-bv25</code>), fiscal year 2015 to the present. The
              dataset records money coming in as negative amounts (accounting credits); the tab reverses the sign,
              nets out refunds, and leaves out money moved between City funds and money borrowed through bonds and
              notes. This shows how much the city takes in, not the distribution across taxpayers. The categories are
              this site&rsquo;s groupings of revenue-line names, not the City&rsquo;s official budget categories.
            </p>
          }
        />

        <Caveat
          title="Income percentile thresholds are measured from ACS."
          severity="info"
          body={
            <p>
              The dollar values that mark the 20th / 40th / 60th / 80th / 95th percentiles of Cincinnati household
              income come from the U.S. Census ACS (table B19080) for Cincinnati as a place. These are survey-based
              estimates with margins of error, but they are direct measurements.
            </p>
          }
        />

        <Caveat
          title="Effective STATE + LOCAL tax rate by income quintile is MODELED."
          severity="warn"
          body={
            <>
              <p className="mb-2">
                We apply the Institute on Taxation &amp; Economic Policy&rsquo;s (ITEP) &ldquo;Who Pays? 7th Edition&rdquo;
                (2024) Ohio state-and-local incidence analysis to Cincinnati&rsquo;s percentile thresholds. ITEP
                models how sales, property, and income taxes fall across income quintiles &mdash; accounting for the
                fact that higher earners spend a smaller share of income on sales-taxable goods, etc.
              </p>
              <p className="mb-2">
                <strong>What this means:</strong> we are taking Ohio&rsquo;s statewide incidence profile and applying it
                to Cincinnati&rsquo;s income distribution. Cincinnati is <em>not</em> identical to Ohio &mdash; city
                taxpayers face different mix of property, sales, and local income taxes &mdash; so the numbers should
                be read as a reasonable estimate, not a measurement of what a specific Cincinnati household pays.
              </p>
              <p>
                We surface these numbers because the alternative is to show only the flat local rate, which would
                make the tax system look less regressive than it actually is. If you need defensible, citation-ready
                numbers, cite the ITEP source directly, not this site.
              </p>
            </>
          }
        />

        <Caveat
          title="The 99th and 99.9th percentiles of Cincinnati income are not publicly resolvable."
          severity="gap"
          body={
            <p>
              ACS summary tables top out at the 95th percentile. IRS Statistics of Income data by ZIP code has
              coarse income bins at the top (&ldquo;$200k+&rdquo;) and suppresses low-count cells for privacy. We show
              up to the top 5% threshold and note that the extreme top tail cannot be pinpointed from public data
              without microdata access.
            </p>
          }
        />
      </Section>

      {/* ─── Section 7: For students & researchers ──────────────────────────── */}
      <Section
        id="students"
        Icon={DatabaseIcon}
        iconStyle={{ background: C.riverLight, color: C.riverDeep }}
        heading="For students &amp; researchers"
        subheading="Guidance for community health assessments, coursework, and anything you plan to cite."
      >
        <Caveat
          title="Some parts of a community assessment cannot come from this site — by design."
          severity="gap"
          body={
            <>
              <p className="mb-2">
                Community health assessment frameworks (including the one used in nursing curricula) ask about a
                neighborhood&rsquo;s <strong>history</strong>, its residents&rsquo; <strong>values and beliefs</strong>, and
                <strong> residents&rsquo; own perceptions</strong> of their community. No public dataset captures these at
                the neighborhood level &mdash; Cincinnati&rsquo;s Community Perceptions Survey is city-wide only, and we
                deliberately do not fabricate proxies for qualitative dimensions.
              </p>
              <p>
                These must come from fieldwork: windshield surveys, key informant interviews, community council
                meetings, and conversations with residents. Use this site to prepare for fieldwork and to check
                quantitative claims &mdash; not to replace it. The Community &amp; Civic section of each Neighborhood
                Profile lists the community council contacts where that fieldwork can start.
              </p>
            </>
          }
        />

        <Caveat
          title="Health outcome figures are model-based estimates, not clinical measurements."
          severity="warn"
          body={
            <p>
              CDC PLACES values are small-area statistical estimates derived from the BRFSS survey &mdash; appropriate
              for screening and comparison, not for clinical or diagnostic claims about a neighborhood&rsquo;s residents.
              Life expectancy (CDC USALEEP) reflects 2010&ndash;2015 &mdash; the only release of that project to date &mdash;
              and single-tract neighborhoods are flagged as lower confidence. Combined measures on this site (Map
              &amp; Compare rankings, the Senior Vulnerability Score, the Displacement Index) <em>rank neighborhoods
              against each other within Cincinnati</em>; each explains its own method. None is a validated clinical
              or policy instrument, and none should be cited as one.
            </p>
          }
        />

        <Caveat
          title="How to cite: prefer the primary source; cite this site as the aggregator."
          severity="info"
          body={
            <>
              <p className="mb-2">
                Every section on this site names its source and vintage. For formal work, cite that primary source
                (e.g. &ldquo;U.S. Census Bureau, ACS 5-Year Estimates, Table B19080&rdquo; or &ldquo;CDC PLACES, 2025
                release&rdquo;), and cite this platform for the aggregation, neighborhood mapping, and any derived
                scores you reference:
              </p>
              <p className="rounded-md p-3 text-xs" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
                Cincinnati Civic Data Platform. <em>[Tab or section name]</em>. {SITE_URL}
                (accessed [date]). Underlying data: [primary source and vintage as shown in the section].
              </p>
              <p className="mt-2">
                Because census figures are split between neighborhoods by where residents live (see the boundaries
                section above), figures here can differ from analyses that use whole tracts or Community Council
                boundaries. Note the method when precision matters.
              </p>
            </>
          }
        />
      </Section>

      {/* ─── Section 8: Language ────────────────────────────────────────────── */}
      <Section
        id="i18n"
        Icon={GlobeIcon}
        iconStyle={{ background: C.riverLight, color: C.river }}
        heading="Language"
      >
        <Caveat
          title="The site is in English only for now."
          severity="warn"
          body={
            <p>
              A Spanish version was started with machine translation, but it covered only the menus and a few labels,
              so Spanish-speaking visitors saw Spanish menus over English pages. It is switched off until a full
              translation, reviewed by fluent speakers, covers the site. Offers to help translate are welcome through
              the form below.
            </p>
          }
        />
      </Section>

      {/* ─── Section 9: Report / contribute ─────────────────────────────────── */}
      <Section
        id="contribute"
        Icon={DatabaseIcon}
        iconStyle={{ background: C.limestone, color: C.muted }}
        heading="Report an issue or contribute"
      >
        {/* Primary CTA — Google Form */}
        <div className="mb-5 page-paper rounded-md p-5" style={{ border: `2px solid ${C.river}` }}>
          <p className="text-sm font-semibold mb-1" style={{ color: C.ink }}>
            Found something wrong? Have a source we&rsquo;re missing?
          </p>
          <p className="text-sm leading-relaxed mb-5" style={{ color: C.muted }}>
            Use the form below — it takes about 2 minutes and goes straight to a spreadsheet we review regularly.
            No account required.
          </p>

          {/* Three contribution types */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-5">
            {[
              {
                icon: (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                ),
                label: 'Data error',
                body: 'A number looks wrong, a link is broken, or a label is misleading. Include the neighborhood or address and what you compared against.',
              },
              {
                icon: (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                ),
                label: 'Primary source citation',
                body: 'You have a document, ordinance, or dataset that backs up (or corrects) something on this site. Pre-1989 tax rate history, SNA boundary disputes, and community council corrections are especially useful.',
              },
              {
                icon: (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
                  </svg>
                ),
                label: 'Dataset suggestion',
                body: 'You know of a public or partner dataset that isn\'t on the site yet. Include a URL and a sentence on what question it would answer.',
              },
            ].map(({ icon, label, body }) => (
              <a
                key={label}
                href={GOOGLE_FORM_URL}
                target="_blank" rel="noopener noreferrer"
                className="flex flex-col gap-2 rounded-md border p-4 transition-colors"
                style={{ background: C.limestone, borderColor: C.rule, color: C.ink }}
              >
                <span style={{ color: C.riverDeep }}>{icon}</span>
                <p className="text-sm font-semibold">{label}</p>
                <p className="text-xs leading-relaxed" style={{ color: C.muted }}>{body}</p>
              </a>
            ))}
          </div>

          <a
            href={GOOGLE_FORM_URL}
            target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md font-medium text-sm transition-colors"
            style={{ background: C.river, color: C.paper }}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            Open submission form
            <svg className="w-3.5 h-3.5 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
          </a>
        </div>

        {/* Secondary options — for developers */}
        <div className="rounded-md p-5" style={{ background: C.ink, color: C.paper }}>
          <p className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: C.muted }}>For developers &amp; researchers</p>
          <div className="flex flex-wrap gap-3 text-sm">
            <a
              href="https://github.com/chanfriendly/cincinnati-civic-data/issues"
              target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-white/10 text-white border border-white/20 px-4 py-2 rounded-md font-medium hover:bg-white/20 transition-colors"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path fillRule="evenodd" clipRule="evenodd"
                  d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.92.359.31.678.921.678 1.856 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
              GitHub issue
            </a>
            <a
              href="mailto:chanfriendly@gmail.com?subject=Cincinnati%20Civic%20Data%20—%20Feedback"
              className="inline-flex items-center gap-2 bg-white/10 text-white border border-white/20 px-4 py-2 rounded-md font-medium hover:bg-white/20 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              Email
            </a>
            <a
              href="https://github.com/chanfriendly/cincinnati-civic-data"
              target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-white/10 text-white border border-white/20 px-4 py-2 rounded-md font-medium hover:bg-white/20 transition-colors"
            >
              View source
            </a>
          </div>
        </div>
      </Section>

      {/* Last updated footer */}
      <p className="text-xs mt-4 mb-8" style={{ color: C.muted }}>
        This page is hand-maintained. Last reviewed: December 2026.
      </p>
    </div>
  )
}

export default Limitations
