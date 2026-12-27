/** The part of the front door that needs the data: the six stories, each with a picture of what it found. */

import React from 'react';
import Strip from '../components/v2/Strip';
import { STORY, TOPICS, type Topic } from '../data/topics';
import { fact } from '../facts/facts';
import { count, pct } from '../facts/words';
import { dayOf } from '../utils/soql';
import { BY_HOMES, BY_VALUE, EXTENT, type Circle } from './story/breakCircles';
import { EAST } from './story/breaks';
import { COUNTIES, HERE, worse, type Hazard } from './story/climate';
import { BANDS, CHEAPEST } from './story/companyHouses';
import { ADDRESSES, LISTED_CASES, OTHER_CASES, PERIOD } from './story/evictionCases';
import { FIRST, FORCE, LOWEST, NOW, SO_FAR, timesIn } from './story/policeReform';
import { blocksIn, houses } from './story/shapes';

const story = (id: string) => TOPICS.find((t) => t.id === id)!;

function Teaser({ story: { id, question, answer, to }, title, children }: { story: Topic; title: string; children: React.ReactNode }) {
  return (
    <section className="home-story" aria-labelledby={`home-${id}`}>
      <h3 id={`home-${id}`} className="heading">{question}</h3>
      <p className="lead">{answer}</p>
      <div>
        <p className="home-story-title">{title}</p>
        {children}
      </div>
      <p><a className="btn btn-main" href={`#${to}`} aria-label={`Read the story: ${question}`}>Read the story</a></p>
    </section>
  );
}

/** Every neighborhood as a circle, sized by its homes and then by its tax breaks. The dark ones are the four the story starts with. */
function Circles({ rows, note }: { rows: Array<[circles: Circle[], share: number, of: string]>; note: string }) {
  return (
    <>
      <ul className="home-pair">
        {rows.map(([circles, share, of]) => (
          <li key={of}>
            <svg viewBox={EXTENT.join(' ')} aria-hidden="true">
              {circles.map((c) => <circle key={c.key} cx={c.x} cy={c.y} r={c.r} className={EAST.keys.includes(c.key) ? undefined : 'is-rest'} />)}
            </svg>
            <strong>{pct(share)}</strong> {of}
          </li>
        ))}
      </ul>
      <p className="strip-caption">{note}</p>
    </>
  );
}

/** A hundred houses for each kind, as many of them dark as belong to a company. */
function Hundreds({ rows, note }: { rows: Array<[share: number, of: string]>; note: string }) {
  return (
    <>
      <ul className="home-pair">
        {rows.map(([share, of]) => {
          const dark = Math.round(share);
          return (
            <li key={of}>
              <svg viewBox="0 0 158.1 38" aria-hidden="true"><path d={houses(0, dark, 8, 20)} /><path d={houses(dark, 100, 8, 20)} className="is-rest" /></svg>
              <strong>{dark} of 100</strong> {of}
            </li>
          );
        })}
      </ul>
      <p className="strip-caption">{note}</p>
    </>
  );
}

const WIDE = 480, TALL = 80, GAP = 3, LISTED_WIDE = ((WIDE - GAP) * LISTED_CASES) / (LISTED_CASES + OTHER_CASES);
const BLOCKS = blocksIn(ADDRESSES.map((a) => a.cases), 0, 0, LISTED_WIDE, TALL);

/** Every eviction case in a year: a dark block for each listed address, and one pale one for everywhere else. */
function Cases() {
  return (
    <>
      <div className="home-cases" style={{ gridTemplateColumns: `minmax(${(LISTED_WIDE / WIDE) * 100}%, max-content) 1fr` }}>
        <svg viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true">
          {BLOCKS.map((b, i) => <rect key={i} x={b.x + 0.6} y={b.y + 0.6} width={b.w - 1.2} height={b.h - 1.2} rx="1" />)}
          <rect x={LISTED_WIDE + GAP} y="0.6" width={WIDE - LISTED_WIDE - GAP} height={TALL - 1.2} rx="2" className="is-rest" />
        </svg>
        <p><strong>{count(LISTED_CASES)}</strong> at {ADDRESSES.length} addresses</p>
        <p><strong>{count(OTHER_CASES)}</strong> at all the others</p>
      </div>
      <p className="strip-caption">Each dark block is an address, sized by its cases.</p>
    </>
  );
}

/** A column for each year police used force. The dark ones are the years the story starts with. */
function Force() {
  const slot = WIDE / FORCE.length, high = 130;
  return (
    <>
      <div className="home-cases">
        <svg viewBox={`0 0 ${WIDE} ${high}`} aria-hidden="true">
          {FORCE.map(({ year, times }, i) => times !== null && (
            <rect key={year} x={i * slot + slot * 0.13} y={high - (times / timesIn(FIRST)) * high} width={slot * 0.74} height={(times / timesIn(FIRST)) * high}
              className={[FIRST, LOWEST.year, NOW].includes(year) ? undefined : 'is-rest'} />
          ))}
        </svg>
        <p><strong>{count(timesIn(FIRST))}</strong> in {FIRST}, <strong>{LOWEST.times}</strong> in {LOWEST.year}, <strong>{timesIn(NOW)}</strong> {SO_FAR ? `in ${NOW} by ${dayOf(SO_FAR)}` : `in ${NOW}`}</p>
      </div>
      <p className="strip-caption">A blank year has no count made the same way.</p>
    </>
  );
}

/** The large counties in order, twice: by what bad weather is expected to cost, then tornadoes alone. The dark one is ours. */
function Counties() {
  const slot = 2, high = 150;
  const inOrder = (hazard: Hazard) => [...COUNTIES].sort((a, b) => a.cost[hazard] - b.cost[hazard]);
  return (
    <>
      <ul className="home-pair">
        {([['weather', 'in all'], ['tornado', 'from tornadoes']] as const).map(([hazard, from]) => {
          const list = inOrder(hazard), most = list[list.length - 1].cost[hazard];
          return (
            <li key={hazard}>
              <svg viewBox={`0 0 ${COUNTIES.length * slot} ${high}`} aria-hidden="true">
                {list.map((c, i) => {
                  const tall = (c.cost[hazard] / most) * high;
                  return <rect key={c.name + c.state} x={i * slot} y={high - tall} width={c.here ? 3 : 1.4} height={tall} className={c.here ? undefined : 'is-rest'} />;
                })}
              </svg>
              <strong>${Math.round(HERE.cost[hazard])}</strong> {from}. {worse(hazard)} of the {COUNTIES.length} are higher.
            </li>
          );
        })}
      </ul>
      <p className="strip-caption">Dark: Hamilton County. Each group has its own scale.</p>
    </>
  );
}

export default function HomeFacts() {
  return (
    <section className="band band-paper" aria-labelledby="home-stories">
      <div className="wrap home-start">
        <h2 id="home-stories" className="heading">Not sure where to start?</h2>
        <p className="lead">Here are six stories from the records to get you going.</p>
      </div>
      <div className="wrap home-stories">
        <Teaser story={STORY} title="Life expectancy. Each mark is a neighborhood.">
          <Strip fact={fact('life', 'avondale')!} also={fact('life', 'hydepark')!} />
        </Teaser>
        <Teaser story={story('breaks')} title="Houses and their tax breaks, by neighborhood">
          <Circles
            rows={[[BY_HOMES, EAST.homes, 'of the city’s houses and condos'], [BY_VALUE, EAST.value, 'of the value of its tax breaks']]}
            note={`Dark: ${EAST.names.join(' ')}. 2012 to October 2023.`}
          />
        </Teaser>
        <Teaser story={story('company-houses')} title="Houses that belong to a company or an organization">
          <Hundreds
            rows={[[CHEAPEST, 'worth less than $100,000'], [BANDS[BANDS.length - 1].share, 'worth $500,000 or more']]}
            note="Each group is 100 houses. The value is the county’s."
          />
        </Teaser>
        <Teaser story={story('eviction-addresses')} title={`Eviction cases in the city, ${PERIOD.from} to ${PERIOD.to}`}>
          <Cases />
        </Teaser>
        <Teaser story={story('police-reform')} title={`Times police used force each year, ${FIRST} to ${NOW}`}>
          <Force />
        </Teaser>
        <Teaser story={story('climate-haven')} title="What a year of bad weather is expected to cost each person, in large counties">
          <Counties />
        </Teaser>
      </div>
    </section>
  );
}
