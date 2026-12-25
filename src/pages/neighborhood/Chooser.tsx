/** Which neighborhood? A map to point at and the same 50 names to read. */

import { useState } from 'react';
import CityMap, { CITY_CROP } from '../../components/v2/CityMap';
import { NEIGHBORHOODS, getNeighborhood } from '../../data/neighborhoods';
import { QUESTIONS } from '../../facts/questions';
import type { QuestionId } from '../../facts/types';
import { go } from '../../utils/route';
import { useWide } from '../../utils/useWide';

interface Props {
  /** The question to open once a neighborhood is chosen, when search sent us here. */
  question: QuestionId | null;
  /** What the link asked for, if it isn't one of the 50. */
  unknown: string | null;
}

export default function Chooser({ question, unknown }: Props) {
  const wide = useWide(1360);
  const [pointed, setPointed] = useState<string | null>(null);
  const asked = QUESTIONS.find((q) => q.id === question);
  const to = (key: string) => `neighborhoods/${key}${question ? `/${question}` : ''}`;

  return (
    <div className="wrap chooser">
      <div className="chooser-words">
        <h1 className="title">{asked ? asked.text : 'Which neighborhood?'}</h1>
        <p className="lead" style={{ marginTop: 14 }}>
          {unknown
            ? `“${unknown}” isn’t one of the City’s 50 neighborhoods. Choose one here.`
            : asked
              ? 'The answer is different in each neighborhood. Choose one.'
              : 'Choose one of the City’s 50 to see what stands out there.'}
        </p>
        <ul className="names">
          {NEIGHBORHOODS.map((n) => (
            <li key={n.key}>
              <a
                className={`link ${pointed === n.key ? 'is-pointed' : ''}`} href={`#${to(n.key)}`}
                onPointerEnter={() => setPointed(n.key)} onPointerLeave={() => setPointed(null)}
                onFocus={() => setPointed(n.key)} onBlur={() => setPointed(null)}
              >{n.name}</a>
            </li>
          ))}
        </ul>
        <p style={{ marginTop: 28, fontSize: 16, lineHeight: 1.6 }}>
          Not sure which one you’re in? <a className="link" href="#address">Look up your address</a>.<br />
          Can’t decide? <a className="link" href="#neighborhoods/compare">Rank all 50 on what matters to you</a>.
        </p>
      </div>
      <div className="chooser-map" aria-hidden="true">
        <CityMap
          label="Map of the 50 neighborhoods" crop={CITY_CROP} names={wide && 'big'}
          pointed={pointed} onPoint={setPointed} onPick={(key) => go(to(key))}
        />
        <p className="chooser-caption">{(pointed && getNeighborhood(pointed)?.name) ?? ' '}</p>
      </div>
    </div>
  );
}
