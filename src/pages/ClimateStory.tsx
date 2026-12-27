/**
 * The sixth story, which leads the Climate topics: whether Cincinnati is the
 * climate haven the City says it is. How a story is told is in story/Telling.tsx.
 * The figures come from story/climate.ts, whose notes say what each can't show.
 *
 * Easy to get wrong here:
 * - The City said "tornadoes" and "wildfires". It's right about one of them.
 *   Quote it as it was written, and give FEMA's cost for each person, because
 *   FEMA's own ratings go by the total and look bad for any large county.
 * - Never say that climate change caused a storm, or that anyone moved here
 *   because of the climate. Nobody has counted that.
 * - Don't map where people from other countries live.
 */

import { useState } from 'react';
import { Out } from '../components/v2/Evidence';
import { TopicEvidence } from '../components/v2/TopicOpening';
import { correctionLink } from '../config/correction';
import { getNeighborhood } from '../data/neighborhoods';
import { TOPICS } from '../data/topics';
import { decider } from '../facts/deciders';
import { count, inWords, pct } from '../facts/words';
import { REPORT_2016, REPORT_2026, SEWER_HELP } from '../tabs/Climate/Basements';
import { HEAT_FILES, RELEAF, TREE_REPORT } from '../tabs/Climate/Heat';
import type { Route } from '../utils/route';
import ClimateAdvice from './story/ClimateAdvice';
import ClimatePicture, { type Scene } from './story/ClimatePicture';
import {
  ABOVE_SINCE, COUNTIES, HEAT, HEAT_CITY, HERE, HOT, IN_ZONE, LATELY, MOVED, NEARBY, RISK, STORM_2016, STORM_2026, SUMMER, THEN, WARMEST, YEARS, ahead, backupsIn, gap, over, treesAgainst, worse, type Hazard,
} from './story/climate';
import Telling, { type Step } from './story/Telling';

const TOPIC = TOPICS.find((t) => t.id === 'climate-haven')!;
const CLAIM = 'https://www.cincinnati-oh.gov/oes/news/cincinnati-scores-among-top-cities-for-climate-resilience/';
const IKE = 'https://www.wcpo.com/news/our-community/from-the-vault/from-the-vault-wind-storm-from-hurricane-ike-hit-cincinnati-with-knockout-punch';
const FEMA = 'https://hazards.fema.gov/nri/';
const SHIFT = 'https://repository.library.noaa.gov/view/noaa/69284';
const TORNADOES = 'https://www.spc.noaa.gov/wcm/';
const NOAA = 'https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/county/time-series/OH-061/tavg/12/12/1895-2025';
const ATLAS = 'https://www.arcgis.com/home/item.html?id=2f7a8715927b4ba083be450c85f7f761';
const RAIN = 'https://www.wvxu.org/environment/2026-09-03/thousand-year-storm-explained-cincinnati-flooding-climate-change';
const HAVENS = 'https://www.pbs.org/newshour/science/why-these-climate-haven-cities-arent-yet-ready-for-more-extreme-weather-events';
const OUTLOOK = 'https://www.wlwt.com/article/climate-migration-cincinnati-population-change-report/71099962';
const CENSUS = 'https://www.census.gov/programs-surveys/popest.html';
const ALERTS = 'https://www.hamiltoncountyohio.gov/government/departments/emergency_management/alert_hc.php';

const cost = (county: string, state: string, hazard: Hazard) => `$${Math.round(COUNTIES.find((c) => c.name === county && c.state === state)!.cost[hazard])}`;
const cents = (hazard: Hazard) => `${Math.round(HERE.cost[hazard] * 100)} cents`;
const wetter = over('rain', LATELY) - over('rain', THEN);
const lows = SUMMER.low.lately - SUMMER.low.before, highs = SUMMER.high.lately - SUMMER.high.before;
const dawn = treesAgainst('dawn'), afternoon = gap('afternoon');
/** Hot days a year at the two airports: "four or five". */
const atEither = (when: 'usual' | 'lately') => [...new Set([HOT.Cincinnati, HOT.Lunken].map((a) => inWords(a[when])))].join(' or ');
const grown = MOVED.births + MOVED.abroad + MOVED.elsewhere;
const plains = COUNTIES.find((c) => c.name === 'Oklahoma County')!.cost.tornado;
const zone = IN_ZONE === 6 ? 'Six' : String(IN_ZONE);

const STEPS: Step<Scene>[] = [
  {
    scene: 'claim', heading: 'Far from the hurricanes and the fires',
    says: (
      <>
        <p>In October 2026 the City <Out href={CLAIM}>announced</Out> that it ranks in the top 20% of large U.S. cities for climate resilience. One reason it gave was “comparatively low risk to disasters like wildfires or tornadoes.”</p>
        <p>It’s right about wildfires. FEMA estimates what bad weather will cost every county in a year, in damage and in lives. In San Diego’s county, wildfires come to {cost('San Diego County', 'CA', 'wildfire')} a person. Here it’s {cents('wildfire')}.</p>
        <p>Hurricanes come to {cents('hurricane')}. One did reach us: in 2008 what was left of Ike <Out href={IKE}>cut power to almost nine in ten</Out> Duke Energy customers here.</p>
        <p>All bad weather together comes to ${Math.round(HERE.cost.weather)} a person here, about half of it from floods. Of the {COUNTIES.length} counties with at least half a million people, {worse('weather')} can expect worse, among them Houston’s at {cost('Harris County', 'TX', 'weather')}.</p>
      </>
    ),
  },
  {
    scene: 'tornado', heading: 'But not from the tornadoes',
    says: (
      <>
        <p>Tornadoes are expected to cost ${Math.round(HERE.cost.tornado)} a person each year in Hamilton County, more than in {COUNTIES.length - 1 - worse('tornado')} of the {COUNTIES.length} large counties. Heat waves cost more here than in most of them too.</p>
        <p>Hamilton County itself hasn’t had many tornadoes. FEMA’s records list {RISK.tornadoes.here}, against {RISK.tornadoes.oklahomaCity} in Oklahoma City’s county, where the cost is about the same: ${Math.round(plains)} a person. That’s because FEMA also counts the ones that hit nearby, and past tornadoes in this area did more harm each.</p>
        <p>Tornadoes have <Out href={SHIFT}>shifted from the Plains</Out> toward the Midwest and South since the 1950s. That hasn’t clearly reached Cincinnati. From {NEARBY.before.from} to {NEARBY.before.to}, {NEARBY.cincinnati[0]} tornadoes above the weakest rating came within {NEARBY.miles} miles of the city. From {NEARBY.since.from} to {NEARBY.since.to} it was {NEARBY.cincinnati[1]}. Around Louisville it went from {NEARBY.louisville[0]} to {NEARBY.louisville[1]}.</p>
      </>
    ),
  },
  {
    scene: 'warmer', heading: 'It’s already two degrees warmer',
    says: (
      <>
        <p>From {THEN.from} to {THEN.to} the average temperature in Hamilton County was {over('temp', THEN).toFixed(1)}°F, counting every day and night, winter and summer. Over the last nine years it was {over('temp', LATELY).toFixed(1)}°F.</p>
        <p>Every year since {ABOVE_SINCE} has been warmer than that old average. The warmest in {YEARS.length} years of records was {WARMEST.year}.</p>
        <p>Summer nights have warmed more than summer days: {lows.toFixed(1)}°F against {highs.toFixed(1)}°F. A summer day is no hotter now than it was from 1931 to 1960. A summer night is {(SUMMER.low.lately - SUMMER.low.thirties).toFixed(1)}°F warmer.</p>
      </>
    ),
  },
  {
    scene: 'wetter', heading: 'And wetter',
    says: (
      <>
        <p>About {Math.round(wetter)} more inches of rain and snow fall each year than from {THEN.from} to {THEN.to}. It comes down harder, too. <Out href={RAIN}>One analysis</Out> found that the average hour of rain here got 10% heavier from 1970 to 2025.</p>
        <p>On July 17, 2026, five inches fell on part of the east side in three hours. Based on past weather, that much has less than a one in a thousand chance of falling in any year.</p>
      </>
    ),
  },
  {
    scene: 'ahead', heading: 'Two more weeks of 95-degree days',
    says: (
      <>
        <p>From 1991 to 2020 we averaged {atEither('usual')} days a year at 95°F or hotter, depending on the airport. Once the world is 3.6°F warmer than in the late 1800s, climate models expect about {Math.round(ahead('Cincinnati'))} more. An ordinary summer would be close to the one in {HOT.Cincinnati.most.year}, which had {HOT.Cincinnati.most.days}.</p>
        <p>Buffalo and Duluth, <Out href={HAVENS}>often called climate havens</Out>, can expect about {inWords(ahead('Buffalo'))} more. Cincinnati’s number is closer to Charlotte’s than to Cleveland’s.</p>
        <p>It hasn’t started. Over the last nine years we averaged {atEither('lately')}. How soon it does depends on how much coal, oil and gas the world burns.</p>
      </>
    ),
  },
  {
    scene: 'hot', heading: 'The heat isn’t spread evenly',
    says: (
      <>
        <p>On August 10, 2020, volunteers drove around the city with thermometers on their cars. At 6 in the morning, as the sun came up, Over-the-Rhine was still {Math.round(HEAT.overtherhine.dawn)}°F. East Westwood was {Math.round(HEAT.eastwestwood.dawn)}°F.</p>
        <p>The gap was wider then than in the afternoon, when it was {afternoon.toFixed(1)}°F. Brick and pavement hold the day’s heat all night.</p>
      </>
    ),
  },
  {
    scene: 'trees', heading: 'Fewer trees, hotter nights',
    says: (
      <>
        <p>The {inWords(dawn.few)} neighborhoods with the fewest trees were {dawn.map.toFixed(1)}°F warmer around sunrise than the {dawn.many} where trees cover half the land or more.</p>
        <p>Some of that is built in, because the heat map was modeled partly from pictures of trees. But the thermometers on the cars show the same gap, {dawn.driven.toFixed(1)}°F. Places with few trees also have more pavement and bigger buildings, so trees alone don’t explain it. Mt. Auburn, beside downtown, has as much tree cover as Pleasant Ridge and was {(HEAT.mtauburn.dawn - HEAT.pleasantridge.dawn).toFixed(1)}°F warmer.</p>
        <p>This is something a city can change. Cincinnati’s tree cover grew from {pct(HEAT_CITY.trees2011)} of its land in 2011 to {pct(HEAT_CITY.trees)} in 2020, and it grew in every neighborhood.</p>
        <p><a className="link" href="#climate/heat">Which neighborhoods are hottest?</a></p>
      </>
    ),
  },
  {
    scene: 'basements', heading: 'The water comes up through the drain',
    says: (
      <>
        <p>Some of the city’s sewers carry rain and sewage in one pipe. When a storm fills it, it can come up through basement drains. After the July storm the sewer district found that its pipes had probably backed up at {count(STORM_2026.city)} addresses in the city. After one in August 2016 it was {count(STORM_2016.city)}.</p>
        <p>{zone} of them, in the two storms together, were in one of FEMA’s flood zones. Those zones show where a river or creek can flood. No public map shows whose basement will.</p>
        <p><a className="link" href="#climate/basements">Whose basement floods?</a></p>
      </>
    ),
  },
  {
    scene: 'people', heading: 'Is anyone moving here for the climate?',
    says: (
      <>
        <p>Nobody has counted. A <Out href={OUTLOOK}>report from the regional chamber</Out> gives three futures for Greater Cincinnati. In one the population falls by 2050. In another it grows by more than 500,000.</p>
        <p>So far you can’t see it in the county’s numbers. From {MOVED.from} to {MOVED.to}, {count(MOVED.elsewhere * -1)} more people left Hamilton County for the rest of the country than came from it. About as many arrived from other countries. The county grew by about {count(Math.round(grown / 1000) * 1000)}, because more people were born here than died.</p>
      </>
    ),
  },
  {
    scene: 'check', heading: 'What we can’t tell',
    says: (
      <>
        <p>What the next storm will do. FEMA’s estimates come from past losses, and the weather is changing.</p>
        <p>Whether climate change caused any one storm.</p>
        <p>How the City was scored. The ranking it cites weighs other things besides disasters, such as how well a place can recover, so a high score and a high tornado risk can both be true.</p>
      </>
    ),
  },
];

export default function ClimateStory({ route }: { route?: Route }) {
  const [open, setOpen] = useState(false);
  const council = decider('councilServices');
  return (
    <>
      <Telling<Scene>
        question={TOPIC.question}
        opening={(
          <p className="lead">
            Partly. We’re far from the hurricanes and wildfires. But tornadoes are expected to cost people more here than in most large counties, the
            nights are getting hotter, and when sewers back up into basements, it’s almost never in a flood zone.
          </p>
        )}
        steps={STEPS} first="all" last="yours"
        picture={(scene, nb) => <ClimatePicture scene={scene} yours={nb} />}
        asked={route?.parts[1]}
        also={(key) => {
          const { name } = getNeighborhood(key)!, here = HEAT[key], [then, now] = backupsIn(key), more = here.dawn - HEAT_CITY.dawn;
          return (
            <div className="story-found">
              <p className="fact-say">
                Trees cover {pct(here.trees)} of {here.treesWith ? `${name} and ${getNeighborhood(here.treesWith)!.name} together` : name}. In the city it’s {pct(HEAT_CITY.trees)}.
              </p>
              <p className="fact-more">
                At 6 AM on August 10, 2020, it was {here.dawn.toFixed(1)}°F, {Math.abs(more) < 0.25 ? 'about the same as the city as a whole' : `${Math.abs(more).toFixed(1)}° ${more > 0 ? 'warmer' : 'cooler'} than the city as a whole`}.
              </p>
              <p className="fact-more">
                {then + now === 0
                  ? 'The sewer district lists no backups from its own pipes here after either storm.'
                  : `Sewers backed up at ${now === 0 ? 'no addresses' : now === 1 ? 'one address' : `${count(now)} addresses`} after the storm of July 2026, and ${then === 0 ? 'none' : count(then)} after the one of August 2016.`}
              </p>
              <p className="fact-more"><a className="link" href={`#climate/heat/${key}`}>More on the heat</a> or <a className="link" href={`#climate/basements/${key}`}>on basements</a></p>
            </div>
          );
        }}
        after={<ClimateAdvice />}
        nextHeading="What you can do yourself"
        next={(
          <>
            <li>
              <p><strong>Be ready for a tornado.</strong> Sign up for Alert HC, and the county will call or text you when there’s a tornado warning.</p>
              <p><Out href={ALERTS}>Alert Hamilton County</Out></p>
            </li>
            <li>
              <p><strong>If your drain backs up, call within 48 hours.</strong> The sewer district is at <a className="link whitespace-nowrap" href="tel:+15133524900">513-352-4900</a>, day or night. If its pipe caused it, it cleans up for free and may pay for what you lost.</p>
              <p><Out href={SEWER_HELP}>What the sewer district does next</Out></p>
            </li>
            <li>
              <p><strong>Ask for shade.</strong> Cincinnati Parks <Out href={RELEAF}>gives away trees</Out> each fall. {council.name.replace('City Council, ', 'Council’s ')} oversees the City’s climate plans. {council.when}</p>
              <p><Out href={council.url}>{council.urlLabel}</Out></p>
              <p><Out href={correctionLink({ about: 'The climate haven story', says: TOPIC.answer, source: FEMA })}>Tell us if we’re wrong</Out></p>
            </li>
          </>
        )}
        sources={(
          <>
            Sources: <Out href={FEMA}>FEMA’s National Risk Index</Out>, {RISK.version}. <Out href={TORNADOES}>Storm Prediction Center</Out> for tornadoes near each city. <Out href={NOAA}>NOAA</Out> for temperature and rain. <Out href={ATLAS}>Fifth National
            Climate Assessment</Out> for hot days to come. <Out href={HEAT_FILES}>Heat Watch Cincinnati</Out>, 2020, and the <Out href={TREE_REPORT}>Park Board’s tree survey</Out>. Metropolitan
            Sewer District reports for <Out href={REPORT_2016}>2016</Out> and <Out href={REPORT_2026}>2026</Out>. <Out href={CENSUS}>Census Bureau estimates</Out> for who came and left.{' '}
            <button type="button" className="link no-print" onClick={() => setOpen(true)}>How we worked this out</button>
          </>
        )}
      />
      {open && <TopicEvidence topic={TOPIC} onClose={() => setOpen(false)} />}
    </>
  );
}
