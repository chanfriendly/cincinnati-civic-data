/**
 * How every topic page starts: the question, its answer, the one thing to know
 * before using it, and a panel with everything behind it. Words come from
 * data/topics.ts and data/topicNotes.ts, so the Topics page, search and the
 * page itself always say the same thing.
 */

import { useState } from 'react';
import { correctionLink } from '../../config/correction';
import { STORY, TOPICS, sisters, type Topic } from '../../data/topics';
import { TOPIC_NOTES } from '../../data/topicNotes';
import { decider } from '../../facts/deciders';
import { CertaintyMark } from './Certainty';
import { Out } from './Evidence';
import Panel from './Panel';

const WORD = { counted: 'Counted', estimated: 'Estimated', rough: 'Rough' };

/** Everything behind a topic's answer. A story opens the same panel. */
export function TopicEvidence({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const n = TOPIC_NOTES[topic.id];
  return (
    <Panel title={topic.question} onClose={onClose}>
      <div className="panel-body">
        {n.certainty && (
          <>
            <h3>How sure are we?</h3>
            <p className="sure" style={{ fontWeight: 600 }}><CertaintyMark level={n.certainty} /> {n.label ?? WORD[n.certainty]}</p>
            <p style={{ marginTop: 4 }}>{n.sure}</p>
          </>
        )}

        <h3>Where is it from?</h3>
        <ul>{n.sources.map((s) => <li key={s.url}><Out href={s.url}>{s.name}</Out></li>)}</ul>
        <p style={{ marginTop: 6 }}>{n.years}.</p>

        <h3>How does it work?</h3>
        <p>{n.how}</p>

        <h3>What can’t it tell you?</h3>
        <ul>{n.limits.map((l) => <li key={l}>{l}</li>)}</ul>

        {n.deciders.length > 0 && (
          <>
            <h3>Who decides?</h3>
            <ul>
              {n.deciders.map((id) => {
                const d = decider(id);
                return (
                  <li key={id}><strong>{d.name}.</strong> {d.role} {d.when} <Out href={d.url}>{d.urlLabel}</Out></li>
                );
              })}
            </ul>
          </>
        )}

        <h3>Does this match what you see?</h3>
        <p>
          <Out href={correctionLink({ about: topic.question, says: topic.answer, source: n.sources[0]?.url })}>Tell us if we’re wrong</Out>.
          The form opens with this page already filled in.
        </p>
      </div>
    </Panel>
  );
}

export interface OpeningProps {
  topic: Topic;
  /** Where "back" goes, if not to the list of questions. */
  back?: { href: string; label: string };
  /** For a page inside a topic, such as one company's: its own heading and words, and no links to the pages next to it. */
  own?: { heading: string; answer: React.ReactNode; know?: React.ReactNode };
}

export default function TopicOpening({ topic, back = { href: '#topics', label: 'All questions' }, own }: OpeningProps) {
  const [open, setOpen] = useState(false);
  const n = TOPIC_NOTES[topic.id];
  const family = own ? [] : sisters(topic);
  const about = own ? `${topic.question} ${own.heading}` : topic.question;
  return (
    <div className="wrap topic-top">
      <p className="nb-back no-print"><a className="link" href={back.href}>{back.label}</a></p>
      <h1 className="title">{own?.heading ?? topic.question}</h1>
      <div className="topic-answer">{own?.answer ?? topic.answer}</div>
      {(own ? own.know : n.know) && <div className="topic-know">{own ? own.know : n.know}</div>}
      <div className="fact-foot">
        {n.certainty && (
          <span className="sure"><CertaintyMark level={n.certainty} /> {n.label ?? WORD[n.certainty]}</span>
        )}
        <span>Covers: {topic.area}</span>
        <button type="button" className="link no-print" onClick={() => setOpen(true)}>Where this comes from</button>
        <span className="no-print">
          <Out href={correctionLink({ about, says: own ? undefined : topic.answer, source: n.sources[0]?.url })}>Tell us if we’re wrong</Out>
        </span>
      </div>
      {family.length > 1 && (
        <nav className="parts-nav no-print" aria-label="On the same subject">
          {family.map((t) => <a key={t.id} href={`#${t.to}`} aria-current={t.id === topic.id ? 'page' : undefined}>{t.short}</a>)}
        </nav>
      )}
      {open && <TopicEvidence topic={topic} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** The end of a topic page: more questions like this one. */
export function MoreQuestions({ topic }: { topic: Topic }) {
  const family = new Set(sisters(topic).map((t) => t.id));
  const like = TOPICS.filter((t) => t.group === topic.group && t.id !== topic.id && !family.has(t.id));
  const more = (topic.group === 'Health' ? [STORY, ...like] : like).slice(0, 4);
  return (
    <section className="band no-print" aria-labelledby="more-questions">
      <div className="wrap">
        <h2 id="more-questions" className="heading">{more.length > 0 ? 'More questions like this one' : 'More questions'}</h2>
        {more.length > 0 && (
          <ul className="asks">
            {more.map((t) => <li key={t.id}><a href={`#${t.to}`}>{t.question}</a><p>{t.answer}</p></li>)}
          </ul>
        )}
        <p style={{ marginTop: 26 }}><a className="btn" href="#topics">See all {TOPICS.length + 1} questions</a></p>
      </div>
    </section>
  );
}
