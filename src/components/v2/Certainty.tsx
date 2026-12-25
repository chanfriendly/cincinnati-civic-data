/** The label that says how sure we are, with the same mark the charts use. */

import { certaintyLabel } from '../../facts/facts';
import type { Certainty as Level, Fact } from '../../facts/types';

export function CertaintyMark({ level }: { level: Level }) {
  return (
    <svg className="sure-mark" viewBox="0 0 26 12" width="26" height="12" aria-hidden="true">
      {level !== 'counted' && <rect x="1" y="3.5" width="24" height="5" rx="2.5" className="sure-band" />}
      <circle cx="13" cy="6" r="4.2" className={level === 'rough' ? 'sure-hollow' : 'sure-solid'} />
    </svg>
  );
}

export default function CertaintyLabel({ fact }: { fact: Fact }) {
  return (
    <span className="sure">
      <CertaintyMark level={fact.certainty} />
      <span>{certaintyLabel(fact)}</span>
    </span>
  );
}

/** The three labels, explained. Used on the front door and the About page. */
export const CERTAINTY_WORDS: Array<{ level: Level; name: string; means: string }> = [
  { level: 'counted', name: 'Counted', means: 'Every person or record is in the tally. It can still miss things nobody reported.' },
  { level: 'estimated', name: 'Estimated', means: 'From a survey or a model. Where we can, we show the range the true figure most likely falls in.' },
  { level: 'rough', name: 'Rough', means: 'Too uncertain to tell this place from most others. Treat it as a hint.' },
];
