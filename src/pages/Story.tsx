/**
 * The one scrolling story: how far apart life expectancy is across the city,
 * what goes with it, and how sure we are.
 *
 * The answer comes first, so nobody has to scroll to get it. Each step makes
 * sense read alone, without the picture. The widest gap in the data (23 years)
 * is told in the step about certainty, where the reasons not to lead with it are.
 */

import { useEffect, useRef, useState } from 'react';
import CertaintyLabel from '../components/v2/Certainty';
import { EvidenceProvider, Out, useEvidence } from '../components/v2/Evidence';
import { SheetButton } from '../components/v2/FactBlock';
import { correctionLink } from '../config/correction';
import { NEIGHBORHOODS, getNeighborhood } from '../data/neighborhoods';
import { STORY } from '../data/topics';
import { decider } from '../facts/deciders';
import { fact } from '../facts/facts';
import { SOURCES } from '../facts/sources';
import Picture, { type Scene } from './story/Picture';
import { CITY, HIGH_INCOME_YEARS, LIVES, LOW_INCOME_YEARS, THIRD, lifeOf } from './story/lives';
import type { Route } from '../utils/route';

const avondale = lifeOf('avondale')!, hydePark = lifeOf('hydepark')!;
const lowest = LIVES[0], highest = LIVES[LIVES.length - 1];
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

interface Step { scene: Scene; heading: string; says: React.ReactNode }

const STEPS: Step[] = [
  {
    scene: 'city', heading: 'What the number means',
    says: (
      <>
        <p>Life expectancy turns the death rates in one place into one number: how long a baby born there would live, on average, if those rates never changed. For Cincinnati it was {CITY} years.</p>
        <p>It describes a place in those years. It can’t say how long any one person will live, and it doesn’t follow people who move away.</p>
      </>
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
    scene: 'care', heading: 'Is it how far people live from a hospital?',
    says: (
      <>
        <p>Cincinnati Children’s, UC Medical Center, the VA, Good Samaritan and Christ Hospital are all within a mile of Avondale. Distance can’t explain a figure about four years below the city’s.</p>
        <p>Whether people can afford to go, or get seen when they do, is a different question. These figures can’t answer it.</p>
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
    scene: 'sure', heading: 'How sure are we?',
    says: (
      <>
        <p>Even at the closest ends of their ranges, Avondale and Hyde Park are nine years apart. That is far too much to be chance.</p>
        <p>The widest gap here is {Math.round(highest.years - lowest.years)} years, from {lowest.name} to {highest.name}. We don’t lead with it. Each of those figures rests on a single census tract, and Corryville’s leaves out about half its residents.</p>
      </>
    ),
  },
];

/** Which step the reader is on: the last one whose top has passed a line partway down the window. */
function useStep(count: number) {
  const refs = useRef<(HTMLElement | null)[]>([]);
  const [step, setStep] = useState(-1);
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const line = window.innerHeight * (window.innerWidth < 900 ? 0.8 : 0.62);
      let at = -1;
      refs.current.slice(0, count).forEach((el, i) => { if (el && el.getBoundingClientRect().top < line) at = i; });
      // At the very top the reader is still on the opening, even if the first step is already in view.
      setStep(window.scrollY < 40 ? -1 : at);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(look); };
    look();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [count]);
  return [step, refs] as const;
}

/** The last step: the reader's own neighborhood, with everything a finding has anywhere else. */
function Yours({ nb, onChange }: { nb: string | null; onChange: (key: string | null) => void }) {
  const showEvidence = useEvidence();
  const found = nb ? fact('life', nb) : null;
  const name = nb ? getNeighborhood(nb)?.name : '';
  return (
    <>
      <label htmlFor="story-nb">Neighborhood</label>
      <select id="story-nb" className="select" value={nb ?? ''} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Choose one</option>
        {NEIGHBORHOODS.map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}
      </select>
      <div aria-live="polite">
        {found && (
          <div className="story-found">
            <p className="fact-say">{found.sentence}</p>
            {found.certainty === 'rough' && <p className="fact-note">{found.certaintyNote}</p>}
            <div className="fact-foot">
              <CertaintyLabel fact={found} />
              <button type="button" className="link" onClick={() => showEvidence(found)}>Where this comes from</button>
              <SheetButton fact={found} />
            </div>
          </div>
        )}
        {nb && !found && <p className="story-found">CDC has no life expectancy for {name}. Too few people lived there to make a reliable one.</p>}
        {nb && <p style={{ marginTop: 18 }}><a className="btn" href={`#neighborhoods/${nb}`}>See what stands out in {name}</a></p>}
      </div>
    </>
  );
}

export default function Story({ route }: { route?: Route }) {
  const asked = route?.parts[0];
  const [nb, setNb] = useState<string | null>(asked && getNeighborhood(asked) ? asked : null);
  const [step, refs] = useStep(STEPS.length + 1);
  const scene: Scene = step < 0 ? 'two' : step < STEPS.length ? STEPS[step].scene : 'yours';
  const last = STEPS.length;
  const board = decider('health');
  const life = SOURCES.life;

  const skip = () => {
    const el = refs.current[last];
    el?.scrollIntoView({ block: 'start' }); // v2.css leaves room for what stays put above it
    el?.querySelector('select')?.focus({ preventScroll: true });
  };

  return (
    <EvidenceProvider>
      <article className="story">
        <header className="story-cover">
          <h1 className="title">{STORY.question}</h1>
          <p className="lead">About {Math.round(hydePark.years - avondale.years)} years longer in Hyde Park than in Avondale. The middles of the two neighborhoods are three miles apart.</p>
          <p className="fine">These are CDC’s estimates for 2010 through 2015, the newest it has published for areas this small.</p>
          <p><button type="button" className="btn" onClick={skip}>Skip to your neighborhood</button></p>
        </header>
        <Picture scene={scene} yours={nb} />
        <div className="story-steps">
          {STEPS.map((s, i) => (
            <section key={s.scene} className="story-step" ref={(el) => { refs.current[i] = el; }}>
              <h2 className="story-heading">{s.heading}</h2>
              {s.says}
            </section>
          ))}
          <section className="story-step picks-one" ref={(el) => { refs.current[last] = el; }}>
            <h2 className="story-heading">Where is your neighborhood?</h2>
            <Yours nb={nb} onChange={setNb} />
          </section>
        </div>
      </article>

      <section className="band band-paper" aria-labelledby="story-next">
        <div className="wrap">
          <h2 id="story-next" className="heading">What you can do with this</h2>
          <ul className="story-next">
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
          </ul>
          <p className="sources" style={{ marginTop: 34 }}>
            Sources: <Out href={life.url}>{life.name}</Out>, 2010 through 2015; the city’s figure is the average over every resident.{' '}
            <Out href="https://data.census.gov/table/ACSDT5Y2015.B19001?g=050XX00US39061$1400000">U.S. Census Bureau, American Community Survey</Out>, 2011 through 2015, for income.{' '}
            <Out href={SOURCES.census2020.url}>2020 Census</Out> for race. City of Cincinnati for neighborhood lines. OpenStreetMap for hospitals.
          </p>
        </div>
      </section>
    </EvidenceProvider>
  );
}
