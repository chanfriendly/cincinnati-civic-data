/** The part of the front door that needs the data: the six stories, each with a picture of what it found. */

import React from 'react';
import { STORY, TOPICS, type Topic } from '../data/topics';
import { count } from '../facts/words';
import { dayOf } from '../utils/soql';
import { EAST } from './story/breaks';
import usMap from '../data/usMap.json';
import { COUNTIES, HERE, circle, farOff } from './story/climate';
import { BANDS, CHEAPEST } from './story/companyHouses';
import { ADDRESSES, LISTED_CASES, OTHER_CASES, PERIOD } from './story/evictionCases';
import { COIN, EDGE, FACE, PILES } from './story/coins';
import { SHADES, SHAPES } from './story/drawing';
import { lifeOf } from './story/lives';
import { NOW, SO_FAR } from './story/policeReform';
import { CROWDS } from './story/crowds';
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

const LAND = Object.entries(SHAPES);

/** A hundred coins on the city map, piled where the tax breaks went. The dark ones are in the four neighborhoods the story starts with. */
function Coins() {
  return (
    <>
      <div className="home-map home-coins">
        <svg viewBox="240 48 584 372" aria-hidden="true">
          {LAND.map(([key, { d }]) => <path key={key} d={d} className={`story-land${EAST.keys.includes(key) ? ' is-ours' : ''}`} />)}
          {PILES.map(({ key, x, y, coins }) => (
            <g key={key} className={EAST.keys.includes(key) ? 'is-ours' : undefined}>
              {[...Array(coins)].map((_, i) => (
                <g key={i} transform={`translate(${x.toFixed(1)} ${(y - i * COIN.thick).toFixed(1)})`}><path d={EDGE} /><path d={FACE} className="is-face" /></g>
              ))}
            </g>
          ))}
        </svg>
      </div>
      <p className="strip-caption">Each coin is 1% of the value. Dark: {EAST.names.join(' ')}. 2012 to October 2023.</p>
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
    <div className="home-cases">
      <div className="home-blocks">
        <svg viewBox={`0 0 ${WIDE} ${TALL}`} aria-hidden="true">
          {BLOCKS.map((b, i) => <rect key={i} x={b.x + 0.6} y={b.y + 0.6} width={b.w - 1.2} height={b.h - 1.2} rx="1" />)}
          <rect x={LISTED_WIDE + GAP} y="0.6" width={WIDE - LISTED_WIDE - GAP} height={TALL - 1.2} rx="2" className="is-rest" />
        </svg>
        <p style={{ left: `${((LISTED_WIDE + GAP) / WIDE) * 100}%` }}><span><strong>{count(OTHER_CASES)}</strong> at all the others</span></p>
      </div>
      <p><strong>{count(LISTED_CASES)}</strong> at {ADDRESSES.length} addresses</p>
    </div>
  );
}

const PAIR = ['avondale', 'hydepark'].map((key) => ({ ...lifeOf(key)!, at: SHAPES[key].mid }));

/** Two neighborhoods on the city map, the miles between them, and how long people live in each. */
function Apart() {
  const [[ax, ay], [hx, hy]] = PAIR.map((p) => p.at);
  return (
    <>
      <div className="home-map home-coins home-apart">
        <svg viewBox="240 48 584 372" aria-hidden="true">
          {Object.entries(SHAPES).map(([key, s]) => <path key={key} d={s.d} className={`story-land${PAIR.some((p) => p.key === key) ? ' is-told' : ''}`} />)}
          <line x1={ax} y1={ay} x2={hx} y2={hy} />
        </svg>
        {PAIR.map((p, i) => (
          <p key={p.key} style={{ left: `${((p.at[0] + (i ? 58 : -36) - 240) / 584) * 100}%`, top: `${((p.at[1] - (i ? 14 : 12) - 48) / 372) * 100}%` }} className={i ? undefined : 'is-left'}><strong>{p.years.toFixed(1)}</strong> {p.name}</p>
        ))}
      </div>
      <p className="strip-caption">The middles of the two are three miles apart. 2010 through 2015.</p>
    </>
  );
}

const SPACE = 5, ACROSS = CROWDS.reduce((n, c) => n + 2 * c.r, SPACE * (CROWDS.length - 1)), TALLEST = 2 * CROWDS[0].r;

/** A dot for each time police used force, in the three years the story starts with. The dark ones were on Black people. */
function Force() {
  return (
    <>
      <div className="home-crowds" style={{ gridTemplateColumns: CROWDS.map((c) => `${(2 * c.r).toFixed(1)}fr`).join(' '), columnGap: `${(SPACE / ACROSS) * 100}%` }}>
        <svg viewBox={`0 0 ${ACROSS.toFixed(1)} ${TALLEST.toFixed(1)}`} aria-hidden="true">
          {CROWDS.map((c, i) => (
            <g key={c.year} className="story-crowd" strokeWidth="0.74" transform={`translate(${(c.r + CROWDS.slice(0, i).reduce((n, b) => n + 2 * b.r + SPACE, 0)).toFixed(1)} ${(TALLEST / 2).toFixed(1)})`}>
              <path d={c.rest} stroke={SHADES[1]} /><path d={c.dark} stroke={SHADES[3]} />
            </g>
          ))}
        </svg>
        {CROWDS.map((c) => <p key={c.year}><strong>{count(c.times)}</strong> {c.year}</p>)}
      </div>
      <p className="strip-caption">Dark: on a Black person.{SO_FAR && ` ${NOW} runs to ${dayOf(SO_FAR)}.`}</p>
    </>
  );
}

const [LAND_WIDE, LAND_HIGH] = usMap.viewBox;
const WHERE = [
  { says: 'Wildfires', left: 14, top: 42 }, { says: 'Tornadoes', left: 41, top: 21 }, { says: 'Hurricanes', left: 57, top: 91 }, { says: 'Cincinnati', left: 71.5, top: 17 },
];

/** The large counties on a map, each sized by the costliest of three disasters. Dark: tornadoes. The ring is ours. */
function Dangers() {
  const each = COUNTIES.map((c) => ({ ...c, most: Math.max(farOff(c), c.cost.tornado) })).sort((a, b) => b.most - a.most);
  const ring = circle(HERE.cost.tornado) + 5;
  return (
    <>
      <div className="home-map">
        <svg viewBox={`0 0 ${LAND_WIDE} ${LAND_HIGH}`} aria-hidden="true">
          <path d={usMap.land} className="story-land" />
          {each.map((c) => <circle key={c.name + c.state} cx={c.x} cy={c.y} r={circle(c.most)} style={{ fill: c.cost.tornado > farOff(c) ? SHADES[3] : SHADES[2] }} />)}
          <circle cx={HERE.x} cy={HERE.y} r={ring} className="home-ring" />
          <line x1={HERE.x} x2={HERE.x} y1={LAND_HIGH * 0.21} y2={HERE.y - ring} />
        </svg>
        {WHERE.map((w) => <span key={w.says} style={{ left: `${w.left}%`, top: `${w.top}%` }}>{w.says}</span>)}
      </div>
      <p className="strip-caption">Each circle is a large county, sized by the cost to each person.</p>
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
        <Teaser story={STORY} title="Life expectancy in two neighborhoods, in years">
          <Apart />
        </Teaser>
        <Teaser story={story('breaks')} title="Where the tax breaks on houses and condos went">
          <Coins />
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
        <Teaser story={story('police-reform')} title="Each dot is a time police used force">
          <Force />
        </Teaser>
        <Teaser story={story('climate-haven')} title="Where hurricanes, wildfires and tornadoes are expected to cost people most">
          <Dangers />
        </Teaser>
      </div>
    </section>
  );
}
