/**
 * One question about the address. The answer shows while the question is
 * closed; opening it shows the records behind it. Several can be open at once.
 */

import { useId, useState } from 'react';
import type { Loaded } from '../../utils/useLoad';

interface Props<T> {
  text: string;
  from: Loaded<T>;
  /** While we wait: "Asking FEMA for its flood map…" */
  asking: string;
  /** What is missing when it fails: "The flood map" */
  missing: string;
  answer: (data: T) => React.ReactNode;
  /** What the button says: "See all 13" */
  more?: (data: T) => string;
  children: (data: T) => React.ReactNode;
}

export default function Question<T>({ text, from: { data, error, retry }, asking, missing, answer, more, children }: Props<T>) {
  const [open, setOpen] = useState(false);
  const id = useId();

  if (data === null) {
    return (
      <section className="question is-waiting">
        <h3><span className="question-text">{text}</span></h3>
        {error ? (
          <p className="question-answer" role="alert">
            {missing} can’t be shown right now. <button type="button" className="link" onClick={retry}>Try again</button>
          </p>
        ) : <p className="question-answer fact-asking">{asking}</p>}
      </section>
    );
  }
  return (
    <section className={`question ${open ? 'is-open' : ''}`}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <span className="question-text">{text}</span>
          <span className="question-toggle">{open ? 'Close' : more?.(data) ?? 'See more'}</span>
        </button>
      </h3>
      <div className="question-answer">{answer(data)}</div>
      <div id={id} hidden={!open}>{open && children(data)}</div>
    </section>
  );
}
