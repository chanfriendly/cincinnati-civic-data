/**
 * How a story is told. The answer comes first, so nobody has to scroll to get
 * it. Then a picture stays in view while the words go by, and the last step is
 * the reader's own neighborhood. Each step has to make sense read alone,
 * without the picture.
 *
 * Every story uses this page, so what works on a phone or on paper works in each.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import CertaintyLabel from '../../components/v2/Certainty';
import { EvidenceProvider, useEvidence } from '../../components/v2/Evidence';
import { SheetButton } from '../../components/v2/FactBlock';
import { NEIGHBORHOODS, getNeighborhood } from '../../data/neighborhoods';
import { fact } from '../../facts/facts';

export interface Step<S extends string> { scene: S; heading: string; says: ReactNode }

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

interface YoursProps {
  /** The measure (src/facts/measures.ts) the last step gives for the chosen neighborhood. Without one, `also` says it all. */
  measure?: string;
  /** What to say where it has no figure. */
  missing?: (name: string) => string;
  /** Anything else worth knowing about the chosen neighborhood. */
  also?: (key: string) => ReactNode;
}

/** The last step: the reader's own neighborhood, with everything a finding has anywhere else. */
function Yours({ nb, onChange, measure, missing, also }: YoursProps & { nb: string | null; onChange: (key: string | null) => void }) {
  const showEvidence = useEvidence();
  const found = nb && measure ? fact(measure, nb) : null;
  const name = nb ? getNeighborhood(nb)!.name : '';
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
        {nb && !found && missing && <p className="story-found">{missing(name)}</p>}
        {nb && also?.(nb)}
        {nb && <p style={{ marginTop: 18 }}><a className="btn" href={`#neighborhoods/${nb}`}>See what stands out in {name}</a></p>}
      </div>
    </>
  );
}

interface Props<S extends string> extends YoursProps {
  question: string;
  /** The answer, under the question. */
  opening: ReactNode;
  steps: Step<S>[];
  /** The scene before the first step, and the one at the last. */
  first: S;
  last: S;
  picture: (scene: S, yours: string | null) => ReactNode;
  /** A neighborhood named in the link. */
  asked?: string;
  /** A section between the story and what a reader can do. */
  after?: ReactNode;
  /** What a reader can do, as list items, and the heading over them. */
  next: ReactNode;
  nextHeading?: string;
  sources: ReactNode;
}

export default function Telling<S extends string>({
  question, opening, steps, first, last, picture, asked, after, next, nextHeading = 'What you can do with this', sources, ...yours
}: Props<S>) {
  const [nb, setNb] = useState<string | null>(asked && getNeighborhood(asked) ? asked : null);
  const [step, refs] = useStep(steps.length + 1);
  const end = steps.length;

  const skip = () => {
    const el = refs.current[end];
    el?.scrollIntoView({ block: 'start' }); // v2.css leaves room for what stays put above it
    el?.querySelector('select')?.focus({ preventScroll: true });
  };

  return (
    <EvidenceProvider>
      <article className="story">
        <header className="story-cover">
          <h1 className="title">{question}</h1>
          {opening}
          <p><button type="button" className="btn" onClick={skip}>Skip to your neighborhood</button></p>
        </header>
        {picture(step < 0 ? first : step < end ? steps[step].scene : last, nb)}
        <div className="story-steps">
          {steps.map((s, i) => (
            <section key={s.scene} className="story-step" ref={(el) => { refs.current[i] = el; }}>
              <h2 className="story-heading">{s.heading}</h2>
              {s.says}
            </section>
          ))}
          <section className="story-step picks-one" ref={(el) => { refs.current[end] = el; }}>
            <h2 className="story-heading">Where is your neighborhood?</h2>
            <Yours nb={nb} onChange={setNb} {...yours} />
          </section>
        </div>
      </article>

      {after}

      <section className="band band-paper" aria-labelledby="story-next">
        <div className="wrap">
          <h2 id="story-next" className="heading">{nextHeading}</h2>
          <ul className="story-next">{next}</ul>
          <p className="sources" style={{ marginTop: 34 }}>{sources}</p>
        </div>
      </section>
    </EvidenceProvider>
  );
}
