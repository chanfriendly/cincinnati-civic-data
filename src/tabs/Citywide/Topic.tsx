/**
 * One citywide topic as a page: what happened in words, its chart, and what
 * you can do. The question, the answer, the caveat and the limits come from
 * data/topics.ts and data/topicNotes.ts, through the shared opening.
 */

import TopicPage from '../../components/v2/TopicPage';
import { TOPICS } from '../../data/topics';

interface TopicProps {
  id: string;
  children: React.ReactNode;
  chart: React.ReactNode;
  chartNote?: React.ReactNode;
  action: React.ReactNode;
  source: React.ReactNode;
  /** Longer material below the summary. */
  more?: React.ReactNode;
}

export function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="link">{children}</a>;
}

export function Phone({ number }: { number: string }) {
  return <a href={`tel:+1${number.replace(/\D/g, '')}`} className="link whitespace-nowrap">{number}</a>;
}

export default function Topic({ id, children, chart, chartNote, action, source, more }: TopicProps) {
  const topic = TOPICS.find((t) => t.id === id)!;
  return (
    <TopicPage topic={topic}>
      <div className="topic-split">
        <div className="topic-words">{children}</div>
        <div>
          {chart}
          {chartNote && <p className="fine" style={{ marginTop: 12 }}>{chartNote}</p>}
        </div>
      </div>
      {more}
      <section className="topic-do">
        <h2>What you can do</h2>
        <p>{action}</p>
      </section>
      <p className="sources topic-sources">Source: {source}</p>
    </TopicPage>
  );
}
