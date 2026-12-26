/**
 * The second story: who gets the City's tax break for building a house or
 * fixing one up. How a story is told is in story/Telling.tsx, and what the
 * figures count is at the top of scripts/build_tax_breaks.py.
 *
 * Three things here are easy to get wrong. A break stops at the City's limit,
 * so its value is what goes untaxed and not what the work added. Fixing up a
 * house had already been moving toward the neighborhoods Council favored in
 * 2023, so the step after that compares old and new rules over the same years,
 * never "before" with "after". And nothing in the records says why anyone did
 * or didn't apply.
 */

import { useState } from 'react';
import { Out } from '../components/v2/Evidence';
import { TopicEvidence } from '../components/v2/TopicOpening';
import { correctionLink } from '../config/correction';
import { BREAK_DASHBOARD, BREAK_DASHBOARD_URL } from '../data/taxBreakDashboard';
import { TOPICS } from '../data/topics';
import { decider } from '../facts/deciders';
import { list, pct, roughly } from '../facts/words';
import type { Route } from '../utils/route';
import BreakPicture, { type Scene } from './story/BreakPicture';
import Telling, { type Step } from './story/Telling';
import { homesShare, valueShare } from './story/breakCircles';
import {
  BIGGEST, BIGGEST_HIGH, CITY, CITY_RATE, EAST, EAST_FILLED_IN, EAST_HIGH, EAST_LOW, FEW, GREEN, LARGE_JOBS, LIFT, NONE, NO_VALUE, REST,
  TERMS, TYPICAL, inTier, tierOf, type Tier,
} from './story/breaks';

const TOPIC = TOPICS.find((t) => t.id === 'breaks')!;
const CITY_PAGE = 'https://www.cincinnati-oh.gov/dors/residential-tax-abatement/';
const STATE_LAW = 'https://codes.ohio.gov/ohio-revised-code/section-3735.67';
const WVXU_LIMITS = 'https://www.wvxu.org/politics/2023-02-21/how-cincinnati-residential-tax-abatement-program-works';
const WVXU_CHANGE = 'https://www.wvxu.org/politics/2023-03-28/big-changes-cincinnatis-residential-tax-abatement-program';
const WVXU_REVIEW = 'https://www.wvxu.org/politics/2026-10-13/cincinnati-overdue-residential-tax-abatement-reforms';
const data = (id: string) => `https://data.cincinnati-oh.gov/d/${id}`;

const thousands = (v: number) => `$${(Math.round(v / 1000) * 1000).toLocaleString('en-US')}`;
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const newHouses = Object.values(BREAK_DASHBOARD.newHouse).reduce((a, b) => a + b, 0);
const { burst } = BREAK_DASHBOARD;
const lasts = (tier: Tier) => {
  const { fixedUp, newHouse } = TERMS[tier];
  return fixedUp === newHouse ? `${fixedUp} years` : `${fixedUp} years, or ${newHouse} for a new house`;
};

const STEPS: Step<Scene>[] = [
  {
    scene: 'value', heading: 'The same city, by tax breaks',
    says: (
      <>
        <p>If the breaks had been spread evenly over the city’s homes, a neighborhood’s share of them would match its share of the homes. The four on the east side got more than twice that. Hyde Park by itself has {pct(homesShare('hydepark'))} of the homes and got {pct(valueShare('hydepark'))} of the value.</p>
        <p>Over-the-Rhine got the next most, {pct(valueShare('overtherhine'))}, with {pct(homesShare('overtherhine'))} of the homes. Westwood has more homes than any other neighborhood, {pct(homesShare('westwood'))} of the city’s, and got {pct(valueShare('westwood'))} of the value.</p>
      </>
    ),
  },
  {
    scene: 'typical', heading: 'What the break is',
    says: (
      <>
        <p>When you build a house or fix one up, the county says the property is worth more, and its tax goes up. With this break, nobody pays tax on what the work added, up to a limit. Until 2023 it lasted 10 to 15 years. The City figures it saves about ${roughly(CITY.savedPerYear)} a year for every $100,000 left untaxed.</p>
        <p>In the four on the east side, most of the value went to new houses. A typical one had {thousands(TYPICAL.east.newHouse)} left untaxed, and everywhere else {thousands(TYPICAL.elsewhere.newHouse)}. The limit was higher with a green building certificate, LEED Silver or better. In those four {pct(GREEN.east)} of new houses had one. Everywhere else {pct(GREEN.elsewhere)} did.</p>
        <p>Fixing up a house typically left no more untaxed there than in the rest of the city.</p>
      </>
    ),
  },
  {
    scene: 'rate', heading: 'The whole map',
    says: (
      <>
        <p>The darker the neighborhood, the more breaks it had for its size. The city had about {Math.round(CITY_RATE)} for every 100 houses and condos. Over-the-Rhine and Pendleton had about 50, or one for every two homes. Many of those are condos, and each condo gets its own break.</p>
        <p>In {FEW} neighborhoods there were fewer than 2 for every 100. {list(NONE)} had none.</p>
      </>
    ),
  },
  {
    scene: 'remodeled', heading: 'Is it only where people remodel?',
    says: (
      <>
        <p>For the four on the east side, mostly. People remodeled more there, and {Math.round(EAST.helped)} of every 100 remodeled homes got the break. That’s close to the {Math.round(REST.helped)} in the other {REST.keys.length} neighborhoods. In Walnut Hills, Madisonville and Evanston it was about half.</p>
        <p>For Westwood, College Hill and both Price Hills, no. People remodeled less there, and only {Math.round(BIGGEST.helped)} of every 100 got the break. Smaller jobs explain some of that. But when the work cost $25,000 or more it was still {Math.round(LARGE_JOBS.biggest)}, against {Math.round(LARGE_JOBS.rest)} in the other {REST.keys.length}.</p>
        <p>The City’s file doesn’t say who applied and was turned down, or who never applied.</p>
      </>
    ),
  },
  {
    scene: 'tiers', heading: 'What City Council changed in 2023',
    says: (
      <>
        <p>Until then the rules were the same in every neighborhood. Now how long a break lasts depends on where the house is. In {inTier('Lift').keys.length} neighborhoods, including Westwood, College Hill and both Price Hills, it lasts {lasts('Lift')}. In ten more it lasts {lasts('Expand')}.</p>
        <p>In the other six it lasts {lasts('Sustain')}, and the limit is lower. All four on the east side are in that group.</p>
      </>
    ),
  },
  {
    scene: 'since', heading: 'What has happened since',
    says: (
      <>
        <p>It is early. By {day(BREAK_DASHBOARD.through)} the City had approved {BREAK_DASHBOARD.approved} breaks under the new rules. Work that got its permit before September 2023 still goes by the old ones.</p>
        <p>New houses look very different under the two. Under the new rules, {pct(LIFT.newHouse.newRules)} are in the {inTier('Lift').keys.length} neighborhoods where a break lasts longest. Under the old rules, over the same years, it is {pct(LIFT.newHouse.olderRules)}. Fixing up a house looks about the same under both: {pct(LIFT.fixedUp.newRules)} and {pct(LIFT.fixedUp.olderRules)}. That share was already rising before the change.</p>
        <p>One project can still move these numbers. Of the {newHouses} new houses, {burst.houses} were approved in {burst.place} in {burst.month}.</p>
      </>
    ),
  },
  {
    scene: 'years', heading: 'How sure are we?',
    says: (
      <>
        <p>This isn’t one unusual year. From 2012 to 2022 the four on the east side got {Math.round(EAST_LOW)}% to {Math.round(EAST_HIGH)}% of the value every year. Westwood, College Hill and both Price Hills never got more than {Math.round(BIGGEST_HIGH)}%.</p>
        <p>About {Math.round(NO_VALUE)}% of the breaks have no value on file. Giving those a typical one would change the {Math.round(EAST.value)}% to {Math.round(EAST_FILLED_IN)}%.</p>
        <p>These records show where the breaks went. They don’t show who owns a house, what they earn, or whether they would have done the work anyway.</p>
      </>
    ),
  },
];

export default function TaxBreakStory({ route }: { route?: Route }) {
  const [open, setOpen] = useState(false);
  const council = decider('councilHousing');
  return (
    <>
      <Telling<Scene>
        question={TOPIC.question}
        opening={(
          <>
            <p className="lead">Hyde Park, Oakley, Mt. Lookout and Columbia-Tusculum have {pct(EAST.homes)} of the city’s houses and condos. They got {pct(EAST.value)} of the tax breaks, by value. Westwood, College Hill and both Price Hills have nearly twice as many homes, and got {pct(BIGGEST.value)}.</p>
            <p className="fine">These are breaks people applied for from January 2012 through October 2023. A break’s value is the part of the property’s value that goes untaxed.</p>
          </>
        )}
        steps={STEPS} first="groups" last="yours"
        picture={(scene, nb) => <BreakPicture scene={scene} yours={nb} />}
        asked={route?.parts[1]}
        measure="breaks"
        also={(key) => <p className="fact-more">Under the new rules, a break here lasts {lasts(tierOf(key))}.</p>}
        next={(
          <>
            <li>
              <p><strong>Apply for the break.</strong> It covers buildings with up to four homes. Fixing one up has to cost at least $2,500, or $5,000 if it has three or four homes. You apply after the work is done and its permits are closed. The fee is $250.</p>
              <p><Out href={CITY_PAGE}>How to apply, from the City</Out></p>
            </li>
            <li>
              <p><strong>Ask Council about the review.</strong> The City was due to look at the three groups again by September 1, 2026. In October <Out href={WVXU_REVIEW}>WVXU reported</Out> that it hadn’t. It goes to {council.name.replace('City Council, ', 'Council’s ')}. {council.when}</p>
              <p><Out href={council.url}>{council.urlLabel}</Out></p>
            </li>
            <li>
              <p><strong>Tell us what we missed.</strong> The form takes about two minutes, and you don’t need an account.</p>
              <p><Out href={correctionLink({ about: 'The tax break story', says: TOPIC.answer, source: data('6ck4-ukva') })}>Tell us if we’re wrong</Out></p>
            </li>
          </>
        )}
        sources={(
          <>
            Sources: City of Cincinnati for <Out href={data('6ck4-ukva')}>tax breaks through October 2023</Out>, <Out href={data('tkp7-yf64')}>since then</Out>,{' '}
            <Out href={BREAK_DASHBOARD_URL}>its dashboard</Out> and <Out href={data('uhjb-xac9')}>building permits</Out>. Hamilton County Auditor for houses and condos.{' '}
            WVXU for <Out href={WVXU_LIMITS}>the limits</Out> and <Out href={WVXU_CHANGE}>what Council changed</Out>. <Out href={STATE_LAW}>Ohio law</Out> for the least the work can cost.{' '}
            <button type="button" className="link no-print" onClick={() => setOpen(true)}>How we worked this out</button>
          </>
        )}
      />
      {open && <TopicEvidence topic={TOPIC} onClose={() => setOpen(false)} />}
    </>
  );
}
