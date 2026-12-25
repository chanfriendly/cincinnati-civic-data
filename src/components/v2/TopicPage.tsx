/** A topic page: the shared opening, the page's own material, and more questions at the end. */

import TopicOpening, { MoreQuestions, type OpeningProps } from './TopicOpening';

interface Props extends OpeningProps {
  children: React.ReactNode;
}

export default function TopicPage({ topic, back, own, children }: Props) {
  return (
    <article className="topic">
      <TopicOpening topic={topic} back={back} own={own} />
      <div className="wrap topic-body">{children}</div>
      <MoreQuestions topic={topic} />
    </article>
  );
}
