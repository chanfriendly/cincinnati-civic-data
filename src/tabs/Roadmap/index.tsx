/**
 * "Ideas for later" (#about/future): what is NOT built, grouped by what stands
 * in the way. Nobody is building these, and the page says so. When an idea
 * ships or is dropped, take it out: this is not a progress tracker.
 *
 * Every figure here names its source. Add one only with a source.
 */

import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { CORRECTION_FORM } from '../../config/correction';

const GITHUB = 'https://github.com/chanfriendly/cincinnati-civic-data';

type Status = 'idea' | 'needs-data' | 'needs-partner' | 'open-question';

interface Idea {
  /** The whole idea in one sentence. */
  title: string;
  /** Why it matters, and what stands in the way. */
  body: React.ReactNode;
  data?: React.ReactNode;
  /** Organizations that work on this. */
  groups?: string;
}

const GROUPS: Array<{ status: Status; heading: string; says: string; ideas: Idea[] }> = [
  {
    status: 'idea',
    heading: 'Ready for someone to build',
    says: 'The data for these is public today.',
    ideas: [
      {
        title: 'Show where people walking and biking get hit, next to the City’s street-safety work.',
        body: (
          <p>
            The City publishes every crash police have reported since 2012, with the block, how badly people were hurt and whether they were
            walking or on a bike. Next to its list of street-safety projects, that could show whether the work reaches the streets where people
            get hurt.
          </p>
        ),
        data: <><Out href="https://data.cincinnati-oh.gov/d/7iz8-ecuw">Reported traffic crashes</Out>, the City’s Vision Zero projects and the county’s map of bike lanes.</>,
      },
      {
        title: 'Put each school’s results next to the neighborhoods it serves.',
        body: (
          <p>
            Ohio publishes results for every school. The hard part is the match: magnet and charter schools draw students from all over the city,
            so a school’s results don’t describe the blocks around it. What each school spends per student belongs here too.
          </p>
        ),
        data: <><Out href="https://reportcard.education.ohio.gov/">Ohio School Report Cards</Out>.</>,
        groups: 'Cincinnati Public Schools, StrivePartnership and United Way of Greater Cincinnati',
      },
      {
        title: 'List real meeting dates and agendas for the topic you’re reading about.',
        body: (
          <p>
            This site gives the usual day and time of public meetings and links to the calendars. People often hear about a hearing after it
            happens. Someone reading about lead lines on their block should be one click from the next meeting where they can bring it up.
          </p>
        ),
        data: <><Out href="https://cincinnatioh.legistar.com/Calendar.aspx">City Council’s calendar</Out>, and notices from the City Planning Commission, zoning hearings and the sewer district.</>,
      },
      {
        title: 'Find the rentals that aren’t registered.',
        body: (
          <p>
            Ohio law has landlords in its largest counties register their rental homes with the county auditor, and Hamilton County posts the
            list. Next to the county’s property records, it could show which rentals are missing. The list names people, so it needs care.
          </p>
        ),
        data: <><Out href="https://hcauditor.org/tax_rentalregistration.asp">Hamilton County Auditor, rental registration</Out>.</>,
      },
      {
        title: 'Find the street corners without a curb ramp.',
        body: (
          <p>
            The county has mapped about 33,000 curb ramps from aerial photos. Matched to street corners, the map could show where there’s no
            ramp at all. It can’t show whether a ramp is in good shape.
          </p>
        ),
        data: 'Hamilton County’s map service (CAGIS).',
      },
      {
        title: 'Put pollution, heat, flooding and lead side by side for each neighborhood.',
        body: (
          <p>
            California does this with <Out href="https://oehha.ca.gov/calenviroscreen">CalEnviroScreen</Out>. The EPA’s own version, EJScreen,
            went offline in February 2025. This site has air toxics, <a className="link" href="#climate/heat">heat</a>, flood zones and lead lines,
            but on separate pages, and nothing on factories or old industrial sites.
          </p>
        ),
        data: <>The EPA’s <Out href="https://www.epa.gov/toxics-release-inventory-tri-program">Toxics Release Inventory</Out> and <Out href="https://www.epa.gov/cleanups/cleanups-my-community">map of cleanups</Out>, and FEMA’s flood maps.</>,
        groups: 'Groundwork Ohio River Valley',
      },
      {
        title: 'Show what shape the flood defenses are in.',
        body: (
          <p>
            FEMA’s maps show where water could reach. They don’t show the condition of the walls, gates and pumps that hold it back, and people
            behind them have no easy way to find out.
          </p>
        ),
        data: <>The City’s <Out href="https://www.cincinnati-oh.gov/stormwater/flood-management/">flood management page</Out> and the Army Corps of Engineers’ National Levee Database.</>,
      },
      {
        title: 'Follow the bus rapid transit projects from construction to service.',
        body: (
          <p>
            People along the routes live with construction first and get new service later. One place to see both would help them plan.
          </p>
        ),
        data: <>Metro’s <Out href="https://www.go-metro.com/reinventing-metro">project updates</Out> and its public schedule files.</>,
      },
    ],
  },
  {
    status: 'needs-data',
    heading: 'Waiting on data',
    says: 'The records aren’t public, or they’re in a form a website can’t use.',
    ideas: [
      {
        title: 'Show how each member of City Council voted.',
        body: (
          <p>
            The City’s legislation website has the votes, one item at a time. The feed that would let another site read them needs a key the City
            hasn’t made public.
          </p>
        ),
        data: <><Out href="https://cincinnatioh.legistar.com/Legislation.aspx">City Council legislation</Out>.</>,
      },
      {
        title: 'Show what the City spends in each neighborhood.',
        body: (
          <p>
            The City publishes its budget and <a className="link" href="#tax">what it spends</a>, but not where. Spending by place could show
            whether a neighborhood gets less, or gets as much and still struggles.
          </p>
        ),
        data: <><Out href="https://www.cincinnati-oh.gov/budget/">City budget documents</Out>.</>,
      },
      {
        title: 'Give neighbors early notice when someone asks to change or get around the zoning rules.',
        body: (
          <p>
            These requests often come before a big development, and neighbors may not hear about one until the hearing. The agendas are
            only published as PDFs.
          </p>
        ),
        groups: 'Cincinnati Preservation Association',
      },
      {
        title: 'Follow the cleanup of contaminated land.',
        body: (
          <p>
            Cleanups are announced one grant at a time. We found no public list with every site and how far along it is.
          </p>
        ),
        data: 'EPA brownfields records cover some sites. The City’s and the Port’s project records aren’t published as data.',
        groups: 'Groundwork Ohio River Valley and Ohio EPA',
      },
    ],
  },
  {
    status: 'needs-partner',
    heading: 'Needs a partner',
    says: 'These take an organization’s records, money or oversight.',
    ideas: [
      {
        title: 'Show which buildings and landlords have the most eviction filings.',
        body: (
          <p>
            This site shows <a className="link" href="#displacement/evictions">filings by neighborhood</a>, and{' '}
            <a className="link" href="#story/evictions">how many come from a few addresses</a>. The Eviction Lab{' '}
            <Out href="https://evictionlab.org/eviction-tracking/cincinnati-oh/">lists only the 100 buildings</Out> in the county with the
            most. Knowing the rest could help legal aid reach tenants before a hearing. The county court has no bulk download, and its records
            name tenants. A partner would have to make sure a map only ever shows buildings and landlords.
          </p>
        ),
        groups: 'Legal Aid Society of Greater Cincinnati and the Cincinnati Bar Association’s Pro Bono Program',
      },
      {
        title: 'Find who is behind the companies that own homes.',
        body: (
          <p>
            Our <a className="link" href="#displacement/owners">owner search</a> links companies that get their tax mail at the same address. The
            state’s business filings could link more. Someone would have to check the matches, so that people who share a name aren’t tied
            together.
          </p>
        ),
        data: <><Out href="https://businesssearch.ohiosos.gov/">Ohio Secretary of State business search</Out>.</>,
        groups: 'Housing Opportunities Made Equal and the Coalition on Homelessness and Housing in Ohio',
      },
      {
        title: 'Add what community organizations know.',
        body: (
          <p>
            How eviction cases end, fair-housing complaints, shelter use and food pantry demand rarely reach public data. The people in those
            records would have to be protected first.
          </p>
        ),
        groups: 'Legal Aid Society of Greater Cincinnati, Housing Opportunities Made Equal and the Coalition on Homelessness and Housing in Ohio',
      },
      {
        title: 'Bring back summaries written by AI.',
        body: (
          <p>
            Earlier versions of the site had them. We took them out in July 2026, because there was no money for the AI service and nobody to check
            what it wrote. Bringing them back would take steady funding, a named person who reviews the writing, and a clear label on all of it.
          </p>
        ),
      },
    ],
  },
  {
    status: 'open-question',
    heading: 'Questions for people who live here',
    says: 'No dataset can answer these.',
    ideas: [
      {
        title: 'What does the data miss?',
        body: (
          <p>
            People who live and organize in a neighborhood see things no public record does. Which places show warning signs that nothing on this
            site picks up? Does a number here mean what it seems to?
          </p>
        ),
        groups: 'Over-the-Rhine Community Housing and Price Hill Will',
      },
      {
        title: 'Do after-school programs reach the places where children live?',
        body: (
          <p>
            Recreation centers and library branches are easy to map. What each one offers, and how many children sign up, isn’t published in one
            place.
          </p>
        ),
        groups: 'Cincinnati Recreation Commission and Boys & Girls Clubs of Greater Cincinnati',
      },
      {
        title: 'Which languages should this site be in?',
        body: (
          <p>
            Software translated part of an earlier version into Spanish. Nobody fluent had reviewed it, so it was never switched on. Any language
            needs fluent reviewers, and someone to keep up as the pages change.
          </p>
        ),
      },
    ],
  },
];

const LIMITS: Array<[title: string, body: React.ReactNode]> = [
  ['No crime heat maps or live crime feeds.', 'Single incidents without context spread fear and explain little. Crime appears here as counts and rates, with what they leave out, and on a small map around an address you look up.'],
  ['No predictions of crime.', 'The site doesn’t score people, addresses or neighborhoods for how likely crime is. Tools that do have a history of repeating racial bias.'],
  ['No surveillance.', 'No traffic cameras, license-plate readers or facial recognition, whoever runs them.'],
  ['No profiles of private people.', <>We use government records. We don’t scrape social media or buy records about people. The <a className="link" href="#displacement/owners">owner search</a> names companies and organizations, never private people.</>],
];

const NAV: Array<[id: string, heading: string]> = [...GROUPS.map((g): [string, string] => [g.status, g.heading]), ['limits', 'What this site won’t do']];

/** The app keeps the page in the address after "#", so these links scroll instead of changing it. */
const jump = (id: string) => {
  const heading = document.getElementById(`ideas-${id}`);
  heading?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  heading?.focus({ preventScroll: true });
};

export default function Roadmap() {
  return (
    <div className="about">
      <nav className="about-nav no-print" aria-label="On this page">
        <ul>
          {NAV.map(([id, heading]) => (
            <li key={id}><button type="button" className="link" onClick={() => jump(id)}>{heading}</button></li>
          ))}
        </ul>
      </nav>

      <div className="about-text">
        {GROUPS.map((g) => (
          <section key={g.status} className="about-part">
            <h2 id={`ideas-${g.status}`} tabIndex={-1} className="heading">{g.heading}</h2>
            <p>{g.says}</p>
            <div className="about-points">
              {g.ideas.map((idea) => (
                <Point key={idea.title} title={idea.title}>
                  {idea.body}
                  {(idea.data || idea.groups) && (
                    <dl className="about-idea">
                      {idea.data && <div><dt>Data</dt><dd>{idea.data}</dd></div>}
                      {idea.groups && <div><dt>Who works on this</dt><dd>{idea.groups}</dd></div>}
                    </dl>
                  )}
                </Point>
              ))}
            </div>
          </section>
        ))}

        <section className="about-part">
          <h2 id="ideas-limits" tabIndex={-1} className="heading">What this site won’t do</h2>
          <p>These limits are on purpose. Anyone who builds on this site should keep them.</p>
          <ul className="about-limits">
            {LIMITS.map(([title, body]) => <li key={title}><b>{title}</b> {body}</li>)}
          </ul>
        </section>

        <p className="about-part">
          To take one of these on, or to suggest another, <Out href={`${GITHUB}/issues`}>open an issue on GitHub</Out> or{' '}
          <Out href={CORRECTION_FORM}>use the site’s form</Out>. The code is public and free to reuse.
        </p>
      </div>
    </div>
  );
}
