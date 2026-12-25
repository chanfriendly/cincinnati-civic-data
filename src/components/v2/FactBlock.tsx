/** One finding: the sentence, its picture, the thing to know first, and what you can do with it. */

import { SHEET_MAX, onSheet, toggleOnSheet, useSheet } from '../../sheet/store';
import type { Fact } from '../../facts/types';
import CertaintyLabel from './Certainty';
import { useEvidence } from './Evidence';
import PartBars from './PartBars';
import Strip from './Strip';
import TallyBars from './TallyBars';

export function SheetButton({ fact }: { fact: Fact }) {
  const sheet = useSheet();
  const item = { nb: fact.nb.key, id: fact.measure.id };
  const on = onSheet(sheet, item);
  const full = !on && sheet.items.length >= SHEET_MAX;
  if (full) return <a className="link" href="#sheet">Your meeting sheet is full</a>;
  return (
    <button type="button" className="link" aria-pressed={on} onClick={() => toggleOnSheet(item)}>
      {on ? 'On your meeting sheet. Remove it' : 'Add to my meeting sheet'}
    </button>
  );
}

interface Props {
  fact: Fact;
  /** A claim above the sentence, under "What stands out here". */
  heading?: string;
}

export default function FactBlock({ fact, heading }: Props) {
  const showEvidence = useEvidence();
  const { parts, tally, nb, measure } = fact;
  return (
    <article className="fact">
      <div className="fact-words">
        {heading && <h3 className="fact-claim">{heading}</h3>}
        <p className="fact-say">{fact.sentence}</p>
        {fact.detail && <p className="fact-more">{fact.detail}</p>}
        {fact.caveat && <p className="fact-note">{fact.caveat}</p>}
        {fact.certainty === 'rough' && <p className="fact-note">{fact.certaintyNote}</p>}
      </div>
      <div className="fact-picture">
        {parts ? <PartBars parts={parts} name={nb.name} />
          : tally ? <TallyBars rows={tally} caption={`${measure.label} in ${nb.name}`} />
            : <Strip fact={fact} />}
      </div>
      <div className="fact-foot">
        <CertaintyLabel fact={fact} />
        <button type="button" className="link" onClick={() => showEvidence(fact)}>
          Where this comes from<span className="sr-only">: {measure.label}</span>
        </button>
        <SheetButton fact={fact} />
      </div>
    </article>
  );
}
