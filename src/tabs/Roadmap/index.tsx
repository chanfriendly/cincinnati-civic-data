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
        title: 'Show how each member of City Council voted.',
        body: (
          <p>
            The City’s legislation feed has every member’s vote on each item, and reading it takes no key. A page on another site can’t ask for
            it directly, so a script would have to collect the votes on a schedule. It turned one of our tests away, so check with the City first. Most of
            the votes we looked at were unanimous. The useful part is finding the ones that weren’t, and saying in plain words what each was
            about.
          </p>
        ),
        data: <><Out href="https://cincinnatioh.legistar.com/Legislation.aspx">City Council legislation</Out>, and <Out href="https://webapi.legistar.com/Help">how its feed works</Out>. Cincinnati’s name in the feed is “cincinnatioh”.</>,
      },
      {
        title: 'List real meeting dates and agendas for the topic you’re reading about.',
        body: (
          <p>
            This site gives the usual day and time of public meetings and links to the calendars. People often hear about a hearing after it
            happens. Someone reading about lead lines on their block should be one click from the next meeting where they can bring it up. The
            same feed lists meetings of City Council and its committees. The other boards post theirs separately.
          </p>
        ),
        data: <><Out href="https://cincinnatioh.legistar.com/Calendar.aspx">City Council’s calendar</Out>, and notices from the City Planning Commission, zoning hearings and the sewer district.</>,
      },
      {
        title: 'Show how long help takes to arrive after a medical 911 call.',
        body: (
          <p>
            The City’s record of fire and ambulance calls gives the time each call came in and the time the first crew arrived. That could show
            which neighborhoods wait longest. The first crew may come on a fire engine, so it isn’t always the wait for an ambulance. A few
            neighborhoods have too few calls to compare.
          </p>
        ),
        data: <><Out href="https://data.cincinnati-oh.gov/d/vnsz-a3wp">Fire incidents, including medical calls</Out>.</>,
      },
      {
        title: 'Show where people walking and biking get hit, next to the City’s street-safety work.',
        body: (
          <p>
            The City publishes the crashes police have reported since late 2012, with the block, how badly people were hurt and whether they were
            walking or on a bike. It also maps the streets with the most deaths and serious injuries. Showing whether the work reaches those
            streets has to wait: the City’s list of projects has no requests after 2023, and it says to check back for a new map in early 2027.
          </p>
        ),
        data: <><Out href="https://data.cincinnati-oh.gov/d/7iz8-ecuw">Reported traffic crashes</Out>, the City’s <Out href="https://www.cincinnati-oh.gov/visionzero/high-injury-network-crash-map/">map of the most dangerous streets</Out>, its <Out href="https://www.cincinnati-oh.gov/visionzero/vision-zero-project-map">project map</Out> and the county’s map of bike lanes.</>,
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
            went offline in February 2025. This site has air toxics, <a className="link" href="#climate/heat">heat</a>,{' '}
            <a className="link" href="#climate/basements">sewer backups</a>, flood zones and lead lines, but on separate pages, and nothing on
            factories or old industrial sites.
          </p>
        ),
        data: <>The EPA’s <Out href="https://www.epa.gov/toxics-release-inventory-tri-program">Toxics Release Inventory</Out> and <Out href="https://www.epa.gov/cleanups/cleanups-my-community">map of cleanups</Out>, and FEMA’s flood maps.</>,
        groups: 'Groundwork Ohio River Valley',
      },
      {
        title: 'Follow the cleanup of contaminated land.',
        body: (
          <p>
            The City now maps land that won cleanup money or asked for it, with who paid and how much. It isn’t a list of every contaminated
            site, and most entries don’t say how far along the work is. Someone would have to fill that in from other records.
          </p>
        ),
        data: <>The City’s <Out href="https://www.cincinnati-oh.gov/oes/resilience-and-climate-adaptation/resilient-results/cincinnati-brownfields-published-map-and-project-tracker/">brownfields map and project tracker</Out>, and the EPA’s <Out href="https://www.epa.gov/cleanups/cleanups-my-community">map of cleanups</Out>.</>,
        groups: 'Groundwork Ohio River Valley and Ohio EPA',
      },
      {
        title: 'Show what shape the flood defenses are in.',
        body: (
          <p>
            FEMA’s maps show where water could reach. They don’t show the condition of the walls, gates and pumps that hold it back, and people
            behind them have no easy way to find out. In July 2026 a floodgate on Duck Creek{' '}
            <Out href="https://www.fox19.com/2026/07/23/duck-creek-floodgate-did-not-close-due-mechanical-malfunction-city-says/">didn’t close</Out>.
            The City said the cause was mechanical.
          </p>
        ),
        data: <>The Army Corps of Engineers’ <Out href="https://levees.sec.usace.army.mil/">National Levee Database</Out>, which says which levees FEMA accredits, and the City’s <Out href="https://www.cincinnati-oh.gov/stormwater/flood-management/">flood management page</Out>.</>,
      },
      {
        title: 'Follow the bus rapid transit projects from construction to service.',
        body: (
          <p>
            Work on the first route, along Reading Road, is{' '}
            <Out href="https://www.wvxu.org/local-news/2026-10-27/cincinnati-metro-update-first-bus-rapid-transit-route-design-brt">expected to start in spring 2027</Out>.
            People along the way will live with construction first and get new service later. One place to see both would help them plan.
          </p>
        ),
        data: <>Metro’s <Out href="https://www.go-metro.com/reinventing-metro">project updates</Out> and its public schedule files.</>,
      },
    ],
  },
  {
    status: 'needs-data',
    heading: 'Waiting on data',
    says: 'The records don’t exist yet, aren’t public, or are in a form a website can’t use.',
    ideas: [
      {
        title: 'Show what the City spends in each neighborhood.',
        body: (
          <p>
            The City publishes its budget and <a className="link" href="#tax">what it spends</a>, but not where. Spending by place could show
            whether a neighborhood gets less, or gets as much and still struggles. A list of City projects came out in June 2026, but it gives
            no places or amounts.
          </p>
        ),
        data: <><Out href="https://www.cincinnati-oh.gov/budget/">City budget documents</Out> and the <Out href="https://data.cincinnati-oh.gov/d/yqpp-j9yf">project list, Cincy On Track</Out>.</>,
      },
      {
        title: 'Map the streets that flood in a hard rain.',
        body: (
          <p>
            When a sewer backs up into a basement, the sewer district keeps a record, and{' '}
            <a className="link" href="#climate/basements">this site maps two storms</a>. Water standing in the street mostly goes unrecorded. Few
            people report it to 311. City Council asked for a report on flooding in August 2026, and we couldn’t find one in December.
          </p>
        ),
        data: <><Out href="https://data.cincinnati-oh.gov/d/gcej-gmiw">Requests to 311</Out>, and <Out href="https://cincinnatioh.legistar.com/Legislation.aspx">Council’s records</Out> once the report is out.</>,
      },
      {
        title: 'Map the hillsides that are slipping.',
        body: (
          <p>
            The Kentucky Geological Survey is making{' '}
            <Out href="https://kygs.uky.edu/labs/projects/landslide-inventory-and-susceptibility-mapping-for-cincinnati-and-northern-kentucky">a full list of landslides</Out>{' '}
            in Cincinnati and Northern Kentucky. It isn’t out yet. Next to the walls the City looks after, it could show where homes and streets
            are most at risk.
          </p>
        ),
        data: <>The survey’s map when it’s done, and the City’s <Out href="https://www.cincinnati-oh.gov/sites/dote/assets/Retaining%20Walls/2025-Retaining-Wall-and-Landslide-Report.pdf">2025 report on retaining walls and landslides</Out>.</>,
        groups: 'Kentucky Geological Survey and the Hillside Trust',
      },
      {
        title: 'Find out whether the hottest places are getting cooler.',
        body: (
          <p>
            <a className="link" href="#climate/heat">Our heat map</a> comes from one day in August 2020, and the City’s trees were last measured
            closely that same year. Trees have been planted since, but we found no list of where. Measuring another hot day would show whether
            it’s working.
          </p>
        ),
        groups: 'Groundwork Ohio River Valley and Cincinnati Parks',
      },
      {
        title: 'Show where homes have no way to stay cool.',
        body: (
          <p>
            A federal survey counts air conditioning across the metro area, but it’s too small to describe one neighborhood. The county’s
            property records don’t say which homes have it.
          </p>
        ),
        data: <><Out href="https://www.census.gov/programs-surveys/ahs.html">American Housing Survey</Out>.</>,
      },
      {
        title: 'Show how long each neighborhood waits for a snow plow.',
        body: (
          <p>
            During a storm, the City’s tracker shows when each street was last treated. We found no saved record, so there’s nothing to compare
            once the snow melts. Someone could try saving it as a storm goes on.
          </p>
        ),
        data: <>The City’s <Out href="https://insights.cincinnati-oh.gov/stories/s/usdr-2hia">snow plow tracker</Out>.</>,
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
