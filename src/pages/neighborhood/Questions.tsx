/**
 * The five questions. Each shows its answer while it is closed, and one is open
 * at a time, so the page stays short enough to hold in your head.
 */

import { useLayoutEffect, useRef } from 'react';
import FactBlock from '../../components/v2/FactBlock';
import TallyBars from '../../components/v2/TallyBars';
import type { Neighborhood } from '../../data/neighborhoods';
import { factsUnder, shortAnswer } from '../../facts/answers';
import { factFor } from '../../facts/facts';
import { LIVE_GROUPS, LIVE_MEASURES, loadLive, topRequests, type LiveGroup, type RequestType } from '../../facts/live';
import { QUESTIONS } from '../../facts/questions';
import type { QuestionId } from '../../facts/types';
import { go } from '../../utils/route';
import { useLoad, type Loaded } from '../../utils/useLoad';

/** The City's six live figures, in the order they are shown: everyday requests first, crime last. */
const LIVE_COUNT = Object.keys(LIVE_MEASURES).length;

function SavedFacts({ question, nb }: { question: QuestionId; nb: Neighborhood }) {
  return (
    <>
      {factsUnder(question, nb).map(({ id, fact, missing }) =>
        fact ? <FactBlock key={id} fact={fact} /> : <p key={id} className="fact fact-missing">{missing}</p>)}
    </>
  );
}

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What people ask 311 for, as a short list with bars. */
function TopRequests({ types }: { types: RequestType[] }) {
  const top = types.slice(0, 6).map((t) => ({ label: upperFirst(t.words), value: t.n }));
  if (!top.length) return null;
  return (
    <article className="fact">
      <div className="fact-words">
        <p className="fact-say">What people asked 311 for most in the last 12 months.</p>
        <p className="fact-note">311 is the City’s line for things that aren’t emergencies. Call 311 or 513-765-1212, or use 311Cincy.com.</p>
      </div>
      <div className="fact-picture"><TallyBars rows={top} caption="The most common 311 requests, with how many of each" /></div>
    </article>
  );
}

const ASKING: Record<LiveGroup, string> = {
  requests: 'Asking the City for its 311 records…',
  lots: 'Asking the City for its lot clean-up records…',
  fire: 'Asking the City for its Fire Department records…',
  crime: 'Asking the City for its crime reports…',
};
const FAILED: Record<LiveGroup, string> = {
  requests: '311 requests', lots: 'Lot clean-ups', fire: 'Fire Department calls', crime: 'Reported crime',
};

function LiveFacts({ group, nb }: { group: LiveGroup; nb: Neighborhood }) {
  const { data, error, retry } = useLoad(group, () => loadLive(group));
  if (error) {
    return (
      <p className="fact fact-missing">
        {FAILED[group]} can’t be shown right now. {error}{' '}
        <button type="button" className="link" onClick={retry}>Try again</button>
      </p>
    );
  }
  if (!data) return <p className="fact fact-missing fact-asking" role="status">{ASKING[group]}</p>;
  return <>{data.map((m) => { const f = factFor(m, nb); return f && <FactBlock key={m.id} fact={f} />; })}</>;
}

export default function Questions({ nb, open }: { nb: Neighborhood; open: QuestionId | null }) {
  const types: Loaded<RequestType[]> = useLoad(`types:${nb.key}`, () => topRequests(nb));
  const requests = useLoad('requests', () => loadLive('requests'));
  const days = requests.data?.find((m) => m.id === 'closing')?.values[nb.key] ?? null;

  // Closing one question can pull the page up under your finger. Keep the
  // question you pressed where it was.
  const pressed = useRef<{ button: HTMLElement; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!pressed.current) return;
    const { button, top } = pressed.current;
    pressed.current = null;
    window.scrollBy({ top: button.getBoundingClientRect().top - top, behavior: 'instant' });
  }, [open]);

  const toggle = (id: QuestionId, button: HTMLElement) => {
    pressed.current = { button, top: button.getBoundingClientRect().top };
    go(`neighborhoods/${nb.key}${open === id ? '' : `/${id}`}`, { replace: true, stay: true });
  };

  return (
    <section className="wrap nb-section" aria-labelledby="questions">
      <h2 id="questions" className="heading">Five questions about {nb.name}</h2>
      <div className="questions">
        {QUESTIONS.map((q) => {
          const isOpen = open === q.id;
          const n = q.id === 'calls' ? LIVE_COUNT + 1 : factsUnder(q.id, nb).length;
          return (
            <section key={q.id} className={`question ${isOpen ? 'is-open' : ''}`}>
              <h3>
                <button type="button" aria-expanded={isOpen} aria-controls={`q-${q.id}`} onClick={(e) => toggle(q.id, e.currentTarget)}>
                  <span className="question-text">{q.text}</span>
                  <span className="question-toggle">{isOpen ? 'Close' : `See all ${n}`}</span>
                </button>
              </h3>
              <p className="question-answer">{shortAnswer(q.id, nb, types.data, days)}</p>
              <div id={`q-${q.id}`} hidden={!isOpen}>
                {isOpen && (q.id === 'calls' ? (
                  <>
                    {types.data && <TopRequests types={types.data} />}
                    {LIVE_GROUPS.map((g) => <LiveFacts key={g} group={g} nb={nb} />)}
                  </>
                ) : <SavedFacts question={q.id} nb={nb} />)}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
