import React from 'react'
import { C } from '../../components/ui/DesignAtoms'

/*
 * Ideas for future work (About → Future Work).
 *
 * The site launched as a finished project, so this page lists only what is NOT
 * built, with an honest status, and says plainly that nobody is building it.
 * What IS built is described on its own tab and on Methodology & Limits;
 * copies of those descriptions here went stale, so they were taken out.
 *
 * Every figure on this page names its source. Add a figure only with one.
 */

// ─── Status badge ─────────────────────────────────────────────────────────────

type Status = 'idea' | 'needs-data' | 'needs-partner' | 'open-question'

interface StatusCfg { label: string; meaning: string; bg: string; text: string; dot: string }

const STATUS_CONFIG: Record<Status, StatusCfg> = {
  'idea':          { label: 'Idea',            meaning: 'The data is public; nobody is building it.',                  bg: C.riverLight, text: C.riverDeep, dot: C.river },
  'needs-data':    { label: 'Needs data',      meaning: 'The data is not public, or not in a form a site can use.',    bg: C.brickLight, text: C.brick,     dot: C.brick },
  'needs-partner': { label: 'Needs a partner', meaning: 'It needs an organization’s data, funding or oversight.',       bg: C.limestone,  text: C.ink,       dot: C.muted },
  'open-question': { label: 'Open question',   meaning: 'A question for residents and organizations.',                 bg: C.limestone,  text: C.muted,     dot: C.rule  },
}

const StatusBadge: React.FC<{ status: Status }> = ({ status }) => {
  const cfg = STATUS_CONFIG[status]
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0"
      style={{ background: cfg.bg, color: cfg.text }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: cfg.dot }} />
      {cfg.label}
    </span>
  )
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface RoadmapItem {
  title: string
  status: Status
  description: string
  why: string
  dataSource?: string
  dataSourceUrl?: string
  relatedOrgs?: string[]
  /** The tab this would add to, by its name in the menu. */
  tab?: string
}

interface RoadmapSection {
  id: string
  heading: string
  subheading: string
  Icon: React.FC<{ className?: string }>
  iconStyle: { background: string; color: string }
  items: RoadmapItem[]
}

// ─── Icons ────────────────────────────────────────────────────────────────────

const HouseIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
  </svg>
)

const SchoolIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0112 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
  </svg>
)

const BusIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M8 7h8m-8 4h8m-4 4h.01M3 5a2 2 0 012-2h14a2 2 0 012 2v11a2 2 0 01-2 2H5a2 2 0 01-2-2V5z" />
  </svg>
)

const ScaleIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M3 6l9-3 9 3M3 6v12l9 3 9-3V6M12 3v18" />
  </svg>
)

const LeafIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M5 3s5.5 0 9 3.5S17 14 17 14M5 3c0 0 0 10 7 14M5 3L3 21" />
  </svg>
)

const GlobeIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064" />
  </svg>
)

// ─── Section data ─────────────────────────────────────────────────────────────

const SECTIONS: RoadmapSection[] = [
  {
    id: 'housing',
    heading: 'Housing & Displacement',
    subheading: 'Ideas for tenants, organizers and housing advocates.',
    Icon: HouseIcon,
    iconStyle: { background: C.brickLight, color: C.brick },
    items: [
      {
        title: 'Eviction filings by building and landlord',
        status: 'needs-partner',
        description: 'Show where eviction cases are filed in Hamilton County, by building and by the landlord who filed, and how often.',
        why: 'Landlords filed 13,601 eviction cases in Hamilton County in 2024, about one for every ten renter households (Eviction Lab figures, reported by WVXU in January 2025). Knowing which buildings see repeated filings could help legal aid reach tenants before a hearing. Court records name tenants, so this needs a partner who can make sure a map shows buildings and landlords, never tenants.',
        dataSource: 'Hamilton County Municipal Court (no public bulk download); county totals from the Eviction Lab',
        dataSourceUrl: 'https://www.wvxu.org/local-news/2025-01-13/hamilton-county-evictions-higher-pre-pandemic-national-average',
        tab: 'Housing Justice',
        relatedOrgs: ['Legal Aid Society of Greater Cincinnati', 'Cincinnati Bar Association Pro Bono Program'],
      },
      {
        title: 'Every property behind an owner’s LLCs',
        status: 'needs-partner',
        description: 'Match parcel owners in County records to Ohio Secretary of State business filings, so one owner’s properties show up together even when each sits in a different LLC. The Owner / Developer Search covers only permits and tax abatements.',
        why: 'Many rental buildings are each held in a separate company. Seeing a whole portfolio, including buildings with no recent permits, means matching parcel and business records, with care not to tie together different people who share a name.',
        dataSource: 'Hamilton County parcel owners (CAGIS) + Ohio Secretary of State business search',
        dataSourceUrl: 'https://businesssearch.ohiosos.gov/',
        tab: 'Housing Justice',
        relatedOrgs: ['Housing Opportunities Made Equal (HOME Cincy)', 'COHHIO'],
      },
    ],
  },
  {
    id: 'schools',
    heading: 'Schools',
    subheading: 'School data belongs next to neighborhood data, but matching the two takes work.',
    Icon: SchoolIcon,
    iconStyle: { background: C.riverLight, color: C.riverDeep },
    items: [
      {
        title: 'School report cards by neighborhood',
        status: 'needs-data',
        description: 'Results from Ohio’s school report cards, shown with the neighborhoods each school serves.',
        why: 'Schools weigh heavily in where families choose to live, and they are tied to housing costs. The state’s files need cleaning and careful matching before they can sit beside neighborhood figures.',
        dataSource: 'Ohio Department of Education and Workforce, school report cards',
        dataSourceUrl: 'https://reportcard.education.ohio.gov/',
        tab: 'Neighborhoods',
        relatedOrgs: ['Cincinnati Public Schools', 'StrivePartnership', 'United Way of Greater Cincinnati'],
      },
      {
        title: 'Spending per student, school by school',
        status: 'needs-data',
        description: 'Spending per student at each Cincinnati public school, beside each school’s poverty rate and results.',
        why: 'Changes to Ohio’s school funding formula reach each school differently. The figures sit in state finance files and district budgets rather than one dataset.',
        dataSource: 'Ohio Department of Education and Workforce + Cincinnati Public Schools budget documents',
        dataSourceUrl: 'https://reportcard.education.ohio.gov/',
        relatedOrgs: ['Cincinnati Public Schools', 'StrivePartnership'],
      },
      {
        title: 'After-school programs near where children live',
        status: 'open-question',
        description: 'Compare where recreation centers, library branches and after-school programs are with where school-age children live.',
        why: 'Recreation center locations are already on this site. Program schedules and enrollment are not published in one place, and that is the hard part.',
        dataSource: 'Cincinnati Recreation Commission, Cincinnati & Hamilton County Public Library, Census ages',
        relatedOrgs: ['Cincinnati Recreation Commission', 'Boys & Girls Clubs of Greater Cincinnati'],
      },
    ],
  },
  {
    id: 'transit',
    heading: 'Transportation',
    subheading: 'Getting around shapes access to work, school and care, most of all for people without a car.',
    Icon: BusIcon,
    iconStyle: { background: C.hillLight, color: C.hill },
    items: [
      {
        title: 'Bus rapid transit construction',
        status: 'idea',
        description: 'Follow Metro’s bus rapid transit projects: construction stages, new stations, and how service changes along each route.',
        why: 'Neighborhoods along the routes live with construction first and new service later. A clear view of both would help residents and businesses plan.',
        dataSource: 'Metro (SORTA) project updates + Metro’s GTFS schedule feed',
        dataSourceUrl: 'https://www.go-metro.com/reinventing-metro',
        tab: 'Address Lookup',
      },
      {
        title: 'Street safety and crashes',
        status: 'open-question',
        description: 'Map bike lanes, crossings and traffic-calming work beside crashes that injured people walking or cycling.',
        why: 'Crash records by street would show where people on foot and on bikes are hurt, and whether safety work reaches those streets.',
        dataSource: 'CAGIS bike facilities + ODOT crash data',
      },
    ],
  },
  {
    id: 'civic',
    heading: 'Civic Decisions',
    subheading: 'Connecting what the data shows to the decisions behind it and the meetings where residents can speak.',
    Icon: ScaleIcon,
    iconStyle: { background: C.limestone, color: C.muted },
    items: [
      {
        title: 'More public meetings, matched to the issue',
        status: 'idea',
        description: 'Address Lookup lists upcoming City Council meetings. This would add Planning Commission and zoning hearings, budget hearings and utility notices, matched to the neighborhood and topic you are looking at.',
        why: 'People often hear about a hearing after it happens. Someone looking at lead lines on their block should be one click from the next meeting where they can raise it.',
        dataSource: 'City Council calendar (Legistar), City Planning Commission and zoning hearing notices, MSD public notices',
        dataSourceUrl: 'https://cincinnatioh.legistar.com/Calendar.aspx',
        tab: 'Address Lookup',
      },
      {
        title: 'Variances and rezonings',
        status: 'needs-data',
        description: 'Track requests for zoning variances, rezonings and conditional uses: where, who asked, and what was decided.',
        why: 'Zoning requests often come before major development, and neighbors rarely hear about one until the hearing or after. Earlier notice gives people time to comment.',
        dataSource: 'Zoning hearing and City Planning Commission agendas (PDF documents, not data)',
        relatedOrgs: ['Cincinnati Preservation Association'],
      },
      {
        title: 'Council votes',
        status: 'needs-data',
        description: 'Show how each member of City Council voted on housing, policing, infrastructure and environmental legislation, next to the data this site shows on those topics.',
        why: 'Residents can see a trend in their neighborhood but not the votes behind it. Votes are on the City’s Legislative Information website, but its data feed needs a key the City has not made public.',
        dataSource: 'Cincinnati Legislative Information (Legistar)',
        dataSourceUrl: 'https://cincinnatioh.legistar.com/Calendar.aspx',
      },
      {
        title: 'City spending by neighborhood',
        status: 'idea',
        description: 'Tax & Revenue shows citywide spending by fund. This would show what the City spends in each neighborhood on services such as code enforcement, parks, street repair and recreation.',
        why: 'The budget and capital plan are published, but not by neighborhood. Spending by place would show whether a neighborhood’s conditions reflect less investment, or investment that is not working.',
        dataSource: 'City of Cincinnati budget and capital plan documents',
        dataSourceUrl: 'https://www.cincinnati-oh.gov/finance/budget-financial-reporting/',
        tab: 'Tax & Revenue',
      },
      {
        title: 'Plain-language summaries written by AI',
        status: 'needs-partner',
        description: 'Earlier versions of the site had AI-written summaries in Address Lookup, an AI question box on the Police tab and AI blurbs in the Explorer. All were removed in July 2026: there was no funding for the AI service and no one to check what it wrote. The code is kept in the project’s history.',
        why: 'A plain-language summary of a property record can help people that charts do not. But an AI feature nobody checks is worse than none. Bringing it back would take steady funding, a named person who reviews what it writes, and a clear label on everything it produces.',
      },
    ],
  },
  {
    id: 'environment',
    heading: 'Environmental Health',
    subheading: 'Burdens from industry, flooding and old infrastructure are hard to see in public data.',
    Icon: LeafIcon,
    iconStyle: { background: C.hillLight, color: C.hill },
    items: [
      {
        title: 'Environmental burdens, side by side',
        status: 'idea',
        description: 'One neighborhood view of air toxics, nearby industrial and cleanup sites, flood risk and lead, along the lines of California’s CalEnviroScreen. Map & Compare already includes EPA’s modeled cancer risk from air toxics; the other layers are not built.',
        why: 'EPA took its EJScreen mapping tool offline in February 2025. A local view would put these burdens side by side again.',
        dataSource: 'EPA AirToxScreen (on the site now), EPA Toxics Release Inventory, EPA brownfields, FEMA flood maps',
        dataSourceUrl: 'https://www.epa.gov/AirToxScreen',
        tab: 'Neighborhoods',
        relatedOrgs: ['Groundwork Ohio River Valley'],
      },
      {
        title: 'Cleanup of contaminated sites',
        status: 'needs-data',
        description: 'Track the cleanup of contaminated former industrial sites: assessments done, cleanup under way, and sites ready for reuse.',
        why: 'Assessments and cleanup grants are announced one at a time. No public list shows every site and its stage, so neighbors cannot follow progress.',
        dataSource: 'EPA brownfields records (partial); City and Port project records (not published as data)',
        relatedOrgs: ['Groundwork Ohio River Valley', 'Ohio EPA'],
      },
      {
        title: 'Condition of flood defenses',
        status: 'idea',
        description: 'Show the state of Cincinnati’s flood defenses, the Ohio River floodwall and the Mill Creek Barrier Dam, next to the FEMA flood zones that Address Lookup already shows.',
        why: 'FEMA’s maps show where floodwater could reach, not the condition of the walls, gates and pumps that hold it back. People behind them have no easy way to see that.',
        dataSource: 'City Stormwater Management Utility; U.S. Army Corps of Engineers National Levee Database; FEMA flood maps',
        dataSourceUrl: 'https://www.cincinnati-oh.gov/stormwater/flood-management/',
        tab: 'Address Lookup',
      },
    ],
  },
  {
    id: 'questions',
    heading: 'Open Questions',
    subheading: 'What residents and organizations know that open data does not.',
    Icon: GlobeIcon,
    iconStyle: { background: C.riverLight, color: C.riverDeep },
    items: [
      {
        title: 'What does the data miss?',
        status: 'open-question',
        description: 'People who live and organize in a neighborhood see things public data does not. Which places show warning signs that nothing on this site picks up?',
        why: 'Lived experience is evidence too. It is also the best check on whether a measure here means what it seems to.',
        relatedOrgs: ['Over-the-Rhine Community Housing', 'Price Hill Will'],
      },
      {
        title: 'Data held by community organizations',
        status: 'needs-partner',
        description: 'Eviction filings, fair-housing complaints, shelter use and food pantry demand rarely reach open-data portals.',
        why: 'Organizations that hold these records could change what a site like this can show. Any partnership would have to protect the people in those records first.',
        relatedOrgs: ['Legal Aid Society of Greater Cincinnati', 'Housing Opportunities Made Equal (HOME Cincy)', 'COHHIO'],
      },
      {
        title: 'Other languages',
        status: 'open-question',
        description: 'A Spanish version was started but does not yet cover the site, so it is switched off. Spanish, and the languages of Cincinnati’s immigrant and refugee communities, would widen who can use the site.',
        why: 'Translation needs fluent reviewers, not only software, and someone to keep it current as the pages change.',
      },
    ],
  },
]

// ─── Item card ────────────────────────────────────────────────────────────────

const ItemCard: React.FC<{ item: RoadmapItem }> = ({ item }) => (
  <div className="page-paper rounded-md border p-5" style={{ borderColor: C.rule }}>
    <div className="flex items-start justify-between gap-3 mb-3">
      <h3 className="font-semibold text-sm leading-snug" style={{ color: C.ink }}>{item.title}</h3>
      <StatusBadge status={item.status} />
    </div>

    <p className="text-sm mb-3 leading-relaxed" style={{ color: C.muted }}>{item.description}</p>

    <div className="px-3 py-2 mb-3 rounded-r border-l-4" style={{ background: C.riverLight, borderColor: C.river }}>
      <p className="text-xs font-semibold uppercase tracking-wide mb-0.5" style={{ color: C.riverDeep }}>Why it matters</p>
      <p className="text-xs leading-relaxed" style={{ color: C.riverDeep }}>{item.why}</p>
    </div>

    <div className="flex flex-wrap gap-3 text-xs" style={{ color: C.muted }}>
      {item.dataSource && (
        <div className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
          </svg>
          {item.dataSourceUrl
            ? <a href={item.dataSourceUrl} target="_blank" rel="noopener noreferrer"
                className="underline" style={{ color: C.river }}>{item.dataSource}</a>
            : <span>{item.dataSource}</span>
          }
        </div>
      )}
      {item.tab && (
        <div className="flex items-center gap-1">
          <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          <span>Would add to: {item.tab}</span>
        </div>
      )}
    </div>

    {item.relatedOrgs && item.relatedOrgs.length > 0 && (
      <div className="mt-3">
        <p className="text-xs mb-1" style={{ color: C.muted }}>Organizations working in this area:</p>
        <div className="flex flex-wrap gap-1">
          {item.relatedOrgs.map(org => (
            <span key={org} className="inline-block text-xs px-2 py-0.5 rounded-full" style={{ background: C.limestone, color: C.muted }}>
              {org}
            </span>
          ))}
        </div>
      </div>
    )}
  </div>
)

// ─── Status key ───────────────────────────────────────────────────────────────

const StatusKey: React.FC = () => (
  <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
    {(Object.entries(STATUS_CONFIG) as Array<[Status, StatusCfg]>).map(([key, cfg]) => (
      <div key={key} className="flex items-start gap-2">
        <dt><StatusBadge status={key} /></dt>
        <dd className="text-xs leading-relaxed pt-0.5" style={{ color: C.muted }}>{cfg.meaning}</dd>
      </div>
    ))}
  </dl>
)

// ─── Figures with sources ─────────────────────────────────────────────────────

const FIGURES: Array<{ stat: string; label: string; source: string; url: string }> = [
  {
    stat: '13,601',
    label: 'eviction cases filed in Hamilton County in 2024, about one for every ten renter households',
    source: 'Eviction Lab, via WVXU (Jan. 2025)',
    url: 'https://www.wvxu.org/local-news/2025-01-13/hamilton-county-evictions-higher-pre-pandemic-national-average',
  },
  {
    stat: '33,449',
    label: 'lead or unknown water service lines still in use in Cincinnati as of August 2025',
    source: 'Cincinnati Health Department, 2024 Lead Annual Report',
    url: 'https://www.cincinnati-oh.gov/sites/health/assets/2024-LEAD-ANNUAL-REPORT.pdf',
  },
  {
    stat: '$31,520',
    label: 'median income of Black households in Cincinnati, against $70,909 for white households',
    source: 'Urban League, State of Black Cincinnati (2024)',
    url: 'https://www.ulgso.org/blackcincinnati',
  },
]

// ─── Main component ───────────────────────────────────────────────────────────

const Roadmap: React.FC = () => (
  <div className="max-w-5xl mx-auto">

    {/* Page header */}
    <div className="mb-6">
      <h1 className="text-2xl font-bold mb-2" style={{ color: C.ink }}>Ideas for future work</h1>
      <p className="max-w-3xl leading-relaxed" style={{ color: C.muted }}>
        This site is finished as it stands, and nothing on this page is being built. These are data gaps
        and ideas that came up while making it, for anyone who wants to take one on: a newsroom, a class,
        a civic-tech group or a City office. The site&rsquo;s code is public on GitHub.
      </p>
    </div>

    {/* What we won't build */}
    <div className="mb-8 page-paper rounded-md border p-5" style={{ borderColor: C.rule }}>
      <h2 className="text-sm font-bold uppercase tracking-wide mb-1" style={{ color: C.ink }}>What this site doesn&rsquo;t do</h2>
      <p className="text-xs mb-4" style={{ color: C.muted }}>
        These limits are deliberate, and anyone who builds on this site should keep them.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[
          {
            title: 'No crime heat maps or live crime feeds',
            body: 'Maps of individual incidents without context spread fear and explain little. The site shows counts of reported crime alongside what those counts leave out, including how reporting and policing differ from place to place.',
          },
          {
            title: 'No predictive policing',
            body: 'The site publishes no scores that predict crime for people, addresses or neighborhoods; such systems have a documented history of encoding racial bias. Map & Compare lets you rank neighborhoods by measures you choose, and it explains what reported crime does and does not measure.',
          },
          {
            title: 'No surveillance feeds',
            body: 'No traffic cameras, license-plate readers or facial recognition, whoever operates them.',
          },
          {
            title: 'No profiles of private people',
            body: 'The site uses public government records and does not scrape social media or buy data-broker records. The Owner / Developer Search looks up names in City permit and tax-abatement records. It is meant for companies and organizations, but people who filed their own permits appear in those records too.',
          },
        ].map(({ title, body }) => (
          <div key={title} className="flex gap-3 rounded-md p-3" style={{ background: C.limestone }}>
            <div className="flex-shrink-0 mt-0.5">
              <svg className="w-4 h-4" style={{ color: C.muted }} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
              </svg>
            </div>
            <div>
              <p className="text-xs font-semibold" style={{ color: C.ink }}>{title}</p>
              <p className="text-xs leading-relaxed mt-0.5" style={{ color: C.muted }}>{body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* Why this exists */}
    <div className="mb-8 rounded-md p-6" style={{ background: C.riverDeep, color: C.paper }}>
      <h2 className="text-base font-bold mb-3">Why this site exists</h2>
      <p className="text-sm leading-relaxed mb-4" style={{ color: C.riverLight }}>
        Cincinnati&apos;s public data is largely open, but it is scattered across dozens of portals in formats
        that take technical skill to use. So the people with the most at stake in civic decisions (tenants,
        parents, community organizers) are the least likely to see it. This site tries to close that gap.
      </p>
      <p className="text-sm leading-relaxed mb-5" style={{ color: C.riverLight }}>
        Many of the questions here involve tradeoffs: new housing and who can afford to stay, transit
        investment and who benefits, flood protection and riverfront development. The site tries to make
        those tradeoffs visible, not to settle them.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {FIGURES.map(({ stat, label, source, url }) => (
          <div key={stat} className="rounded-md p-3" style={{ background: 'rgba(255,255,255,0.1)' }}>
            <div className="serif font-medium tnum" style={{ fontSize: 20 }}>{stat}</div>
            <div className="text-xs leading-tight mt-1" style={{ color: C.riverLight }}>{label}</div>
            <a href={url} target="_blank" rel="noopener noreferrer"
              className="block text-[11px] mt-2 underline" style={{ color: C.riverLight }}>
              {source}
            </a>
          </div>
        ))}
      </div>
    </div>

    {/* Status key */}
    <div className="mb-8">
      <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: C.muted }}>What the labels mean</p>
      <StatusKey />
    </div>

    {/* Sections */}
    {SECTIONS.map(section => (
      <section key={section.id} className="mb-12">
        <div className="flex items-center gap-3 mb-2">
          <span className="p-2 rounded-md" style={section.iconStyle}>
            <section.Icon />
          </span>
          <h2 className="text-lg font-bold" style={{ color: C.ink }}>{section.heading}</h2>
        </div>
        <p className="text-sm mb-5 ml-11" style={{ color: C.muted }}>{section.subheading}</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {section.items.map(item => (
            <ItemCard key={item.title} item={item} />
          ))}
        </div>
      </section>
    ))}

    {/* Footer pointer */}
    <div className="pt-6 mb-8" style={{ borderTop: `1px solid ${C.rule}` }}>
      <p className="text-sm" style={{ color: C.muted }}>
        Have data to share, a correction or an idea? See &ldquo;Report an issue or contribute&rdquo; under{' '}
        <span className="font-medium" style={{ color: C.riverDeep }}>Methodology &amp; Limits</span>.
      </p>
    </div>
  </div>
)

export default Roadmap
