/**
 * About (#about): how the site works, and ideas for later (#about/future).
 */

import type { Route } from '../../utils/route';
import Limitations from '../Limitations';
import Roadmap from '../Roadmap';

const PARTS = [
  {
    id: 'methods', href: '#about', short: 'How this site works', title: 'How this site works',
    says: 'Public records about Cincinnati, gathered in one place and put in plain words. This page covers how the numbers are made, what they leave out and how to tell us when one is wrong.',
  },
  {
    id: 'future', href: '#about/future', short: 'Ideas for later', title: 'What this site could do next',
    says: 'Nobody is building these. They’re gaps and ideas that came up along the way, for anyone who wants to take one on: a newsroom, a class, a group of volunteers or a City office.',
  },
];

export default function About({ route }: { route: Route }) {
  const part = PARTS.find((p) => p.id === route.parts[0]) ?? PARTS[0];
  return (
    <article className="topic">
      <div className="wrap topic-top">
        <h1 className="title">{part.title}</h1>
        <p className="topic-answer">{part.says}</p>
        <nav className="parts-nav no-print" aria-label="About this site">
          {PARTS.map((p) => <a key={p.id} href={p.href} aria-current={p === part ? 'page' : undefined}>{p.short}</a>)}
        </nav>
      </div>
      <div className="wrap topic-body">{part.id === 'future' ? <Roadmap /> : <Limitations />}</div>
    </article>
  );
}
