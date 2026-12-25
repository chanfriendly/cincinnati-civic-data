/** A topic page: the shared opening, the page's own material, and more questions at the end. */

import type { Topic } from '../../data/topics';
import TopicOpening, { MoreQuestions } from './TopicOpening';

interface Props {
  topic: Topic;
  back?: { href: string; label: string };
  children: React.ReactNode;
}

export default function TopicPage({ topic, back, children }: Props) {
  return (
    <article className="topic">
      <TopicOpening topic={topic} back={back} />
      <div className="wrap topic-body">{children}</div>
      <MoreQuestions topic={topic} />
    </article>
  );
}
