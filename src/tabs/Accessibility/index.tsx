/**
 * "How are people with disabilities doing?" (#accessibility, or
 * #accessibility/avondale to open on one neighborhood).
 *
 * Data:
 *   - Census ACS five-year estimates, public/data/neighborhood_disability.json
 *     (scripts/build_acs.py), on the City's 50 neighborhoods
 *   - Metro's schedule, public/data/neighborhood_transit_equity.json
 *     (scripts/build_transit.py): who lives where Access runs, and the stops
 *     Metro marks as usable in a wheelchair
 *
 * Disability rates stay in one neutral color: how many residents have a
 * disability is not good or bad.
 *
 * "What nobody publishes" was checked in December 2026 against the City's open
 * data and the county's map service (scripts in CHANGELOG). Check again before
 * adding to it: an earlier list said there was no map of curb ramps. There is.
 */

import { useState } from 'react';
import disability from '../../../public/data/neighborhood_disability.json';
import transit from '../../../public/data/neighborhood_transit_equity.json';
import { Out } from '../../components/v2/Evidence';
import PartBars from '../../components/v2/PartBars';
import TopicPage from '../../components/v2/TopicPage';
import { NEIGHBORHOODS, SMALL_POPULATION, getNeighborhood, tractShareNote } from '../../data/neighborhoods';
import { topicAt } from '../../data/topics';
import type { NeighborhoodDisabilityStats } from '../../types';
import type { Route } from '../../utils/route';
import { Bars } from '../Citywide/charts';

const records = disability as Record<string, NeighborhoodDisabilityStats>;
type Count = 'ambulatory' | 'cognitive' | 'independentLiving' | 'hearing' | 'vision' | 'selfCare';

/** In the words of the Census Bureau's own questions, shortened. */
const KINDS: Array<{ id: Count; label: string }> = [
  { id: 'ambulatory', label: 'Walking or climbing stairs' },
  { id: 'cognitive', label: 'Remembering or deciding' },
  { id: 'independentLiving', label: 'Doing errands alone' },
  { id: 'hearing', label: 'Hearing' },
  { id: 'vision', label: 'Seeing' },
  { id: 'selfCare', label: 'Bathing or dressing' },
];

/** Below this many people with a disability, a share of them swings too much to print. */
const FEWEST_FOR_SHARE = 300;

const total = (f: (r: NeighborhoodDisabilityStats) => number) => Object.values(records).reduce((n, r) => n + f(r), 0);
const pop = total((r) => r.pop);
const share = (r: NeighborhoodDisabilityStats, id: Count) => (100 * r[id]) / r.pop;
const cityShare = (id: Count) => (100 * total((r) => r[id])) / pop;
const cityAny = (100 * total((r) => r.anyDisability)) / pop;
const cityPoor = (100 * total((r) => r.disabilityPoverty)) / total((r) => r.disabilityTotal);

/** The most common first, in the same order for every place. */
const BY_SIZE = [...KINDS].sort((a, b) => cityShare(b.id) - cityShare(a.id));

const cityStops = transit.reduce((n, t) => n + t.stopCount, 0);
const cityMarked = transit.reduce((n, t) => n + t.stopsWheelchair, 0);
const about = (n: number) => (Math.round(n / 10) * 10).toLocaleString('en-US');

function Difficulties({ nbKey }: { nbKey: string }) {
  const nb = getNeighborhood(nbKey);
  const r = nb && records[nb.key];
  if (!nb || !r) {
    return (
      <div className="topic-split">
        <div className="topic-words">
          <p>About {Math.round(cityAny)}% of Cincinnati’s residents have at least one of these six difficulties.</p>
          <p>Of those residents, about {Math.round(cityPoor)}% live below the federal poverty line.</p>
        </div>
        <Bars
          title="Residents with each kind of difficulty, whole city" max={cityShare(BY_SIZE[0].id)}
          rows={BY_SIZE.map((k) => ({ label: k.label, value: cityShare(k.id), display: `${cityShare(k.id).toFixed(1)}%` }))}
        />
      </div>
    );
  }
  const fit = tractShareNote(nb, '2020');
  return (
    <div className="topic-split">
      <div className="topic-words">
        <p>
          About {about(r.anyDisability)} people in {nb.name} have at least one of these difficulties. That’s{' '}
          {Math.round((100 * r.anyDisability) / r.pop)}% of residents, and {Math.round(cityAny)}% across the city.
        </p>
        {r.disabilityTotal >= FEWEST_FOR_SHARE ? (
          <p>
            Of those residents, about {Math.round((100 * r.disabilityPoverty) / r.disabilityTotal)}% live below the federal
            poverty line. Across the city it’s {Math.round(cityPoor)}%.
          </p>
        ) : <p>Too few people with a disability live here for a reliable poverty figure.</p>}
        {(fit || nb.population2020 < SMALL_POPULATION) && (
          <div className="fine">
            {fit && <span>{fit} </span>}
            {nb.population2020 < SMALL_POPULATION && (
              <span>Fewer than {SMALL_POPULATION.toLocaleString()} people live in {nb.name}, so these estimates can be well off.</span>
            )}
          </div>
        )}
      </div>
      <PartBars name={nb.name} parts={BY_SIZE.map((k) => ({ label: k.label, value: share(r, k.id), city: cityShare(k.id) }))} />
    </div>
  );
}

function GettingAround({ nbKey }: { nbKey: string }) {
  const nb = getNeighborhood(nbKey);
  const t = nb && transit.find((x) => x.key === nb.key);
  return (
    <div className="topic-split">
      <div className="topic-words">
        <h3 className="topic-sub">Door-to-door rides</h3>
        <p>
          Metro’s Access service picks up people whose disability keeps them from riding the bus. It covers everyone within
          three quarters of a mile of a regular bus route, during the hours that buses run.{' '}
          {!t ? 'That’s nearly everyone in the city, except in most of California.'
            : t.pctInAccessArea >= 99 ? `Everyone in ${nb!.name}, or nearly everyone, lives inside that area.`
              : `Only about ${Math.round(t.pctInAccessArea)}% of people in ${nb!.name} live inside that area.`}
        </p>
        <p>
          A ride costs $4.40. You have to apply first, which can take three weeks. Call{' '}
          <a className="link whitespace-nowrap" href="tel:+15136327586">513-632-7586</a> or see{' '}
          <Out href="https://www.go-metro.com/access-paratransit/">Metro’s Access page</Out>.
        </p>
      </div>
      <div className="topic-words">
        <h3 className="topic-sub">Bus stops</h3>
        <p>
          Metro says every city bus has a ramp. Its stops are another matter. Metro’s own schedule file marks{' '}
          {t ? (
            <>{t.stopsWheelchair === 0 ? 'none' : t.stopsWheelchair} of {nb!.name}’s {t.stopCount} stops as usable by someone in a wheelchair, and {cityMarked} of {cityStops.toLocaleString()} across the city.</>
          ) : (
            <>only {cityMarked} of the city’s {cityStops.toLocaleString()} stops as usable by someone in a wheelchair.</>
          )}
        </p>
        <p>
          We don’t know whether Metro has checked the other stops or never filled in the file. It’s a fair question for{' '}
          <Out href="https://www.go-metro.com/about/sorta-board/meetings/">Metro’s board</Out>.
        </p>
      </div>
    </div>
  );
}

const HELP: Array<{ title: string; groups: Array<{ name: string; url: string; does: string }> }> = [
  {
    title: 'Seeing',
    groups: [
      { name: 'Cincinnati Association for the Blind & Visually Impaired', url: 'https://cincyblind.org/', does: 'Vision services, job help and training. Call 513-221-8558.' },
      { name: 'Ohio Library for the Blind and Print Disabled', url: 'https://cpl.org/location/ohio-library-for-the-blind-print-disabled/', does: 'Free talking books, braille and other formats for people who can’t read standard print, by mail anywhere in Ohio. Call 800-362-1262.' },
    ],
  },
  {
    title: 'Hearing',
    groups: [
      { name: 'Hearing Speech + Deaf Center', url: 'https://hearingspeechdeaf.org/', does: 'Hearing care, speech therapy and services for Deaf residents.' },
      { name: 'Ohio School for the Deaf Alumni Association', url: 'https://osdaa.com/', does: 'Community and advocacy for Deaf Ohioans.' },
    ],
  },
  {
    title: 'Mental health and developmental disabilities',
    groups: [
      { name: 'Mental Health and Recovery Services Board', url: 'https://www.hcmhrsb.org/bottom-callouts/get-help-find-answers/', does: 'Where to find help in Hamilton County.' },
      { name: 'Hamilton County Developmental Disabilities Services', url: 'https://www.hamiltonddsohio.gov/', does: 'Support for people of any age, from early childhood on. Call 513-794-3300.' },
    ],
  },
  {
    title: 'When a building or service shuts you out',
    groups: [
      { name: 'The City’s ADA office', url: 'https://www.cincinnati-oh.gov/manager/aging-and-accessibility/ada/', does: 'Takes requests and complaints about City buildings, streets and services. To ask for a curb ramp or an accessible parking space, or to report a broken sidewalk, call 311 or 513-765-1212.' },
      { name: 'Disability Rights Ohio', url: 'https://www.disabilityrightsohio.org/', does: 'Legal advocacy for people whose disability rights were violated, statewide. Call 800-282-9181.' },
    ],
  },
];

export default function Accessibility({ route }: { route: Route }) {
  const [key, setKey] = useState(getNeighborhood(route.parts[0] ?? '')?.key ?? '');
  return (
    <TopicPage topic={topicAt('accessibility')!}>
      <label htmlFor="acc-neighborhood" className="picker-place">Show figures for</label>
      <select id="acc-neighborhood" className="select" style={{ maxWidth: 420 }} value={key} onChange={(e) => setKey(e.target.value)}>
        <option value="">The whole city</option>
        {NEIGHBORHOODS.map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}
      </select>

      <section className="topic-part" style={{ marginTop: 30 }}>
        <h2 className="heading">What do people have difficulty with?</h2>
        <Difficulties nbKey={key} />
      </section>

      <section className="topic-part">
        <h2 className="heading">Can people get where they’re going?</h2>
        <GettingAround nbKey={key} />
      </section>

      <section className="topic-part">
        <h2 className="heading">Who can help?</h2>
        <div className="topic-help">
          {HELP.map((h) => (
            <div key={h.title}>
              <h3>{h.title}</h3>
              <ul>{h.groups.map((g) => <li key={g.url}><Out href={g.url}>{g.name}</Out>. {g.does}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <section className="topic-aside">
        <h2 className="heading">What nobody publishes</h2>
        <p>
          <strong>Whether curb ramps work.</strong> The county has mapped about 33,000 curb ramps from aerial photos. Its map has
          a place to record each one’s condition, and every one is blank. Ask the City’s{' '}
          <Out href="https://www.cincinnati-oh.gov/dote/">Department of Transportation and Engineering</Out>.
        </p>
        <p>
          <strong>Which crossings make a sound.</strong> The City’s map of traffic signals has details down to the type of
          bulb, but not which signals can be heard. The same department keeps it.
        </p>
        <p>
          <strong>Where the accessible parking is.</strong> We found no list of it, on the street or in City lots.
        </p>
      </section>

      <p className="sources topic-sources">
        Sources: U.S. Census Bureau, American Community Survey 5-year estimates, tables B18102 to B18107, C18108 and C18130.
        Metro (SORTA) schedule for {period(transit[0].feedPeriod)}. Hamilton County map service (CAGIS), sidewalk and traffic
        signal layers, checked December 2026. Neighborhood figures split each census tract by where its residents live.
      </p>
    </TopicPage>
  );
}

/** "20261206-20270307" → "December 2026 to March 2027" */
function period(feed: string): string {
  const month = (d: string) => new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-15T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const [from, to] = feed.split('-');
  return `${month(from)} to ${month(to)}`;
}
