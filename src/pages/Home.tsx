/**
 * The front door. One question, one box to answer it in, and three ways on for
 * people who would rather choose than type: an address, a neighborhood, the city.
 *
 * It asks instead of guessing. The old site opened on Avondale's page for
 * everyone, which said nothing to people from the other 49 neighborhoods.
 */

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import CityMap, { CITY_CROP } from '../components/v2/CityMap';
import LoadGuard from '../components/ui/LoadGuard';
import SearchBox from '../components/v2/SearchBox';
import { NEIGHBORHOODS, getNeighborhood } from '../data/neighborhoods';
import { TOPICS } from '../data/topics';
import { go } from '../utils/route';
import { useWide } from '../utils/useWide';

const HomeFacts = React.lazy(() => import('./HomeFacts'));

const DOORS = [
  { to: '#address', name: 'My address', about: 'Zoning, flood risk, lead pipes, reported crime and who to call about one property.' },
  { to: '#neighborhoods', name: 'My neighborhood', about: 'What stands out in any of the City’s 50 neighborhoods, and how sure we are.' },
  { to: '#topics', name: 'The whole city', about: 'Questions about policing, evictions, taxes, overdoses and buses, each with an answer.' },
];

/** On the front page: some from each group, the ones people ask about most. Nothing the stories above already answer. */
const FRONT = ['homelessness', 'overdoses', 'stops', 'lead', 'tax', 'buses'];
const frontTopics = FRONT.map((id) => TOPICS.find((t) => t.id === id)!);

/** The neighborhood being pointed at: its name, its size and what stands out there. */
function Caption({ name, people, claims, link }: { name: string; people: string; claims: string[]; link?: string }) {
  return (
    <div className="hero-caption">
      <p className="hero-caption-name">{name}</p>
      <p className="fine">{people} people{claims.length > 0 && '. Next to the whole city:'}</p>
      {claims.length > 0 && <ul>{claims.map((c) => <li key={c}>{c}</li>)}</ul>}
      {link && <a className="btn" href={link}>Open {name}</a>}
    </div>
  );
}

export default function Home() {
  const wide = useWide(900);
  const [pointed, setPointed] = useState<string | null>(null);
  const [claims, setClaims] = useState<Record<string, string[]>>({});
  const touch = useRef(false);

  // What stands out in each place, for the caption. Not needed to use the page, so it waits.
  useEffect(() => {
    let gone = false;
    const load = () => import('../facts/claims').then((m) => { if (!gone) setClaims(m.claimsByPlace()); }).catch(() => {});
    const t = window.setTimeout(load, 600);
    return () => { gone = true; window.clearTimeout(t); };
  }, []);

  // A mouse goes straight there; a finger first sees what it touched.
  const onPick = useCallback((key: string) => {
    if (touch.current) setPointed(key);
    else go(`neighborhoods/${key}`);
  }, []);

  const nb = pointed ? getNeighborhood(pointed) : undefined;

  return (
    <>
      <section className="hero" aria-labelledby="ask" onPointerDownCapture={(e) => { touch.current = e.pointerType !== 'mouse'; }}>
        <div className="hero-ask">
          <h1 id="ask" className="hero-title">What do you want to know about Cincinnati?</h1>
          <SearchBox />
        </div>
        <div className="hero-map">
          <CityMap
            label="A map of Cincinnati’s 50 neighborhoods on a bend of the Ohio River. The same neighborhoods are listed by name further down."
            names={wide} crop={wide ? undefined : CITY_CROP}
            pointed={pointed} onPoint={setPointed} onPick={onPick}
          />
        </div>
        <div className="hero-side" aria-live="off">
          {nb ? (
            <Caption
              name={nb.name} people={nb.population2020.toLocaleString('en-US')} claims={claims[nb.key] ?? []}
              link={touch.current ? `#neighborhoods/${nb.key}` : undefined}
            />
          ) : (
            <p className="fine hero-hint">{wide ? 'Point at a neighborhood to see what stands out there.' : 'Tap a neighborhood to see what stands out there.'}</p>
          )}
        </div>
        <nav className="hero-doors" aria-label="Where to start">
          {DOORS.map((d) => (
            <div key={d.to}>
              <a className="door" href={d.to}>{d.name}</a>
              <p>{d.about}</p>
            </div>
          ))}
        </nav>
      </section>

      <LoadGuard what="The stories">
        <Suspense fallback={<div className="home-wait" />}>
          <HomeFacts />
        </Suspense>
      </LoadGuard>

      <section className="band" aria-labelledby="home-topics">
        <div className="wrap">
          <h2 id="home-topics" className="heading">Questions about the whole city</h2>
          <ul className="asks">
            {frontTopics.map((t) => (
              <li key={t.id}>
                <a href={`#${t.to}`}>{t.question}</a>
                <p>{t.answer}</p>
              </li>
            ))}
          </ul>
          <p style={{ marginTop: 26 }}><a className="btn" href="#topics">See all {TOPICS.length + 1} questions</a></p>
        </div>
      </section>

      <section className="band" aria-labelledby="home-names">
        <div className="wrap">
          <h2 id="home-names" className="heading">All 50 neighborhoods</h2>
          <ul className="names">
            {NEIGHBORHOODS.map((n) => <li key={n.key}><a className="link" href={`#neighborhoods/${n.key}`}>{n.name}</a></li>)}
          </ul>
        </div>
      </section>
    </>
  );
}
