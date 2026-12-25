/**
 * One neighborhood, on one short page: what stands out, five questions with
 * their answers showing, and who to talk to. Everything longer is a click away
 * in "Every number we have" (pages/record).
 */

import { useState } from 'react';
import CityMap, { cropAround } from '../../components/v2/CityMap';
import FactBlock from '../../components/v2/FactBlock';
import { correctionLink } from '../../config/correction';
import { getNeighborhood, type Neighborhood } from '../../data/neighborhoods';
import { nextDoor } from '../../facts/answers';
import { standOuts } from '../../facts/facts';
import { MEASURES } from '../../facts/measures';
import { SOURCES, type SourceId } from '../../facts/sources';
import type { QuestionId } from '../../facts/types';
import { count } from '../../facts/words';
import { go } from '../../utils/route';
import Questions from './Questions';
import WhoToTalkTo from './WhoToTalkTo';

/** Every source behind this page, the City's live files last. */
const USED: SourceId[] = [...new Set<SourceId>([...MEASURES.filter((m) => m.listed || m.canStandOut).map((m) => m.source), 'requests311', 'lots', 'fire', 'crime'])];

const NUMBER = ['', 'One thing', 'Two things', 'Three things'];

function StandOuts({ nb }: { nb: Neighborhood }) {
  const picks = standOuts(nb);
  return (
    <section className="wrap nb-section" aria-labelledby="stands-out">
      <h2 id="stands-out" className="heading">What stands out here</h2>
      <p className="nb-intro">
        {NUMBER[picks.length]} where {nb.name} is furthest from the city as a whole.
      </p>
      {picks.map((p) => <FactBlock key={p.fact.measure.id} fact={p.fact} heading={p.fact.claim} />)}
      <details className="nb-how">
        <summary className="link">How we pick these</summary>
        <p>
          We compare the neighborhood with the city on every measure below, and keep the gaps that are widest next to
          the usual difference between neighborhoods. We take at most one from each question. When there is both good
          and bad news, we show some of each. Rough figures count for less, and a gap that could be chance doesn’t
          count. Race and crime are never picked.
        </p>
      </details>
    </section>
  );
}

/** Where it is, and a way next door. */
function Locator({ nb }: { nb: Neighborhood }) {
  const [pointed, setPointed] = useState<string | null>(null);
  const other = pointed && pointed !== nb.key ? getNeighborhood(pointed) : undefined;
  return (
    <div className="nb-map" aria-hidden="true">
      <CityMap
        label={`Map showing ${nb.name}`} crop={cropAround(nb.key)} selected={nb.key}
        pointed={pointed} onPoint={setPointed} onPick={(key) => go(`neighborhoods/${key}`)}
      />
      <p className="fine">{other ? other.name : ' '}</p>
    </div>
  );
}

export default function NeighborhoodPage({ nb, open }: { nb: Neighborhood; open: QuestionId | null }) {
  const near = nextDoor(nb);
  return (
    <article>
      <header className="wrap nb-top">
        <div>
          <p className="nb-back no-print"><a className="link" href="#neighborhoods">All 50 neighborhoods</a></p>
          <h1 className="title nb-name">{nb.name}</h1>
          <p className="lead">{count(nb.population2020)} people at the 2020 census.</p>
          {nb.note && <p className="fine" style={{ marginTop: 8, maxWidth: '34rem' }}>{nb.note}</p>}
          <p className="nb-next no-print">
            Next door:{' '}
            {near.map((n, i) => (
              <span key={n.key}>{i > 0 && ', '}<a className="link" href={`#neighborhoods/${n.key}`}>{n.name}</a></span>
            ))}
          </p>
        </div>
        <Locator nb={nb} />
      </header>

      <StandOuts nb={nb} />
      <Questions nb={nb} open={open} />

      <section className="band band-paper nb-check no-print" aria-labelledby="check">
        <div className="wrap nb-check-row">
          <div>
            <h2 id="check" className="heading">Does this match what you see?</h2>
            <p className="nb-intro">
              You know {nb.name} better than a spreadsheet does. If a figure looks wrong, or misses something that
              matters, say so and we’ll check it.
            </p>
          </div>
          <a className="btn btn-main" href={correctionLink({ about: nb.name })} target="_blank" rel="noopener noreferrer">
            Tell us if we’re wrong
          </a>
        </div>
      </section>

      <WhoToTalkTo nb={nb} open={open} />

      <section className="wrap nb-section" aria-labelledby="more">
        <h2 id="more" className="heading no-print">Want more?</h2>
        <ul className="nb-more no-print">
          <li>
            <a className="link" href={`#neighborhoods/${nb.key}/all`}>Every number we have for {nb.name}</a>
            <p>Every figure in one table, City records for any dates you pick, food inspections and a spreadsheet to download.</p>
          </li>
          <li>
            <a className="link" href={`#neighborhoods/compare/bus+park/${nb.key}`}>{nb.name} next to the other 49</a>
            <p>Choose what matters to you and see where {nb.name} ranks.</p>
          </li>
          <li>
            <a className="link" href="#sheet">Your meeting sheet</a>
            <p>The findings you pick, on one printed page with their sources and who decides.</p>
          </li>
        </ul>
        <p className="sources" style={{ marginTop: 40 }}>
          Sources: {USED.map((id) => SOURCES[id].short).join('; ')}.
        </p>
      </section>
    </article>
  );
}
