/**
 * The first story: how far apart life expectancy is across the city, how sure we
 * are, what goes with it, what people die of early, and what research says about why. How a story is told is in story/Telling.tsx.
 *
 * The widest gap in the data is 23 years, from Corryville to Mt. Adams. The story
 * doesn’t lead with it, because each of those figures rests on one census tract and
 * Corryville’s leaves out about half its residents. The chart in “How sure are we?” marks both.
 */

import { Out } from '../components/v2/Evidence';
import { correctionLink } from '../config/correction';
import { NEIGHBORHOODS } from '../data/neighborhoods';
import { STORY } from '../data/topics';
import { decider } from '../facts/deciders';
import { SOURCES } from '../facts/sources';
import { count } from '../facts/words';
import Picture, { type Scene } from './story/Picture';
import LifeResearch from './story/LifeResearch';
import Telling, { type Step } from './story/Telling';
import { BY_AGE_ALONE, COPIED, DASHBOARD, EARLY, FROM, HOMICIDE, ILLNESS_SHARE, TO } from './story/early';
import { CITY, HIGH_INCOME_YEARS, LIVES, LOW_INCOME_YEARS, THIRD, lifeOf } from './story/lives';
import type { Route } from '../utils/route';

const avondale = lifeOf('avondale')!, hydePark = lifeOf('hydepark')!;
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

const STEPS: Step<Scene>[] = [
  {
    scene: 'city', heading: 'What the number means',
    says: (
      <p>
        Life expectancy turns the death rates in one place into one number: how long a baby born there would live, on average, if those rates never changed. For Cincinnati it was {CITY} years.
      </p>
    ),
  },
  {
    scene: 'all', heading: 'The whole map',
    says: (
      <>
        <p>The darker the neighborhood, the longer the life expectancy. Every neighborhood more than two years above the city is east of I-75. The lowest are on both sides of it.</p>
        <p>{NUMBER[NEIGHBORHOODS.length - LIVES.length]} neighborhoods have no figure. CDC left them blank because too few people lived there to make a reliable one.</p>
      </>
    ),
  },
  {
    scene: 'sure', heading: 'How sure are we?',
    says: (
      <p>
        Even at the closest ends of their ranges, Avondale and Hyde Park are nine years apart. That is far too much to be chance.
      </p>
    ),
  },
  {
    scene: 'care', heading: 'Is it how far people live from a hospital?',
    says: (
      <>
        <p>Cincinnati Children’s, UC Medical Center, the VA, Good Samaritan and Christ Hospital are all within a mile of Avondale. Distance can’t explain a figure about four years below the city’s.</p>
        <p>Whether people can afford to go, or get seen when they do, is a different question.</p>
      </>
    ),
  },
  {
    scene: 'income', heading: 'It goes along with income',
    says: (
      <>
        <p>Farther right means higher incomes. Higher up means longer lives. In the {THIRD} neighborhoods with the lowest incomes, life expectancy averages {LOW_INCOME_YEARS} years. In the {THIRD} with the highest, {HIGH_INCOME_YEARS}.</p>
        <p>That is a pattern, and it doesn’t show a cause. Neighborhoods with different incomes also differ in housing, jobs, health care and race: 81% of Avondale’s residents are Black, and 85% of Hyde Park’s are white.</p>
      </>
    ),
  },
  {
    scene: 'early', heading: 'Who dies early',
    says: (
      <>
        <p>From {FROM} through {TO}, {count(EARLY.avondale)} people in Avondale died before their mid-70s. In Hyde Park, {count(EARLY.hydepark)} did. About the same number of people under 75 live in each.</p>
        <p>Their ages explain little of it. At the country’s death rates, Avondale would have had about {Math.round((BY_AGE_ALONE - 1) * 100)}% more early deaths than Hyde Park. It had four times as many.</p>
      </>
    ),
  },
  {
    scene: 'causes', heading: 'Mostly illness',
    says: (
      <>
        <p>Cancer, heart disease and stroke make up {Math.round(ILLNESS_SHARE) === 50 ? 'half' : `${Math.round(ILLNESS_SHARE)}%`} of the difference. Homicide took {HOMICIDE} people in Avondale, about {Math.round((HOMICIDE / EARLY.avondale) * 100)}% of the early deaths there.</p>
        <p>The younger someone dies, the more it lowers life expectancy. So overdoses and homicides weigh more than their counts suggest, and so do <a className="link" href="#citywide/infants">infant deaths</a>.</p>
      </>
    ),
  },
];

export default function Story({ route }: { route?: Route }) {
  const board = decider('health');
  const life = SOURCES.life;
  return (
    <Telling<Scene>
      question={STORY.question}
      opening={(
        <>
          <p className="lead">About {Math.round(hydePark.years - avondale.years)} years longer in Hyde Park than in Avondale. The middles of the two neighborhoods are three miles apart.</p>
          <p className="fine">These are CDC’s estimates for 2010 through 2015, the newest it has published for areas this small.</p>
        </>
      )}
      steps={STEPS} first="two" last="yours"
      picture={(scene, nb) => <Picture scene={scene} yours={nb} />}
      asked={route?.parts[0]}
      measure="life"
      after={<LifeResearch />}
      missing={(name) => `CDC has no life expectancy for ${name}. Too few people lived there to make a reliable one.`}
      next={(
        <>
          <li>
            <p><strong>Bring it to the {board.name}.</strong> {board.role} {board.when}</p>
            <p><Out href={board.url}>{board.urlLabel}</Out></p>
          </li>
          <li>
            <p><strong>Make a page for a meeting.</strong> Pick up to four findings about a neighborhood and print them with their sources.</p>
            <p><a className="link" href="#sheet">Make a meeting sheet</a></p>
          </li>
          <li>
            <p><strong>Tell us what we missed.</strong> The form takes about two minutes, and you don’t need an account.</p>
            <p><Out href={correctionLink({ about: 'The life expectancy story', says: STORY.answer, source: life.url })}>Tell us if we’re wrong</Out></p>
          </li>
        </>
      )}
      sources={(
        <>
          Sources: <Out href={life.url}>{life.name}</Out>, 2010 through 2015; the city’s figure is the average over every resident.{' '}
          <Out href="https://data.census.gov/table/ACSDT5Y2015.B19001?g=050XX00US39061$1400000">U.S. Census Bureau, American Community Survey</Out>, 2011 through 2015, for income.{' '}
          <Out href={SOURCES.census2020.url}>2020 Census</Out> for race. City of Cincinnati for neighborhood lines. OpenStreetMap for hospitals.{' '}
          <Out href={DASHBOARD}>Cincinnati Health Department</Out> for early deaths, copied in {COPIED}. The last three years aren’t final.
        </>
      )}
    />
  );
}
