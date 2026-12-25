/**
 * Which neighborhood fits what I care about? You choose what matters, and all
 * 50 go in order: the best few by name, the rest on a map and in a table.
 *
 * What is chosen lives in the page's address (choices.ts), so an answer can be
 * shared. How the order works is in rank.ts.
 */

import { useMemo, useState } from 'react';
import CityMap, { CITY_CROP } from '../../components/v2/CityMap';
import TopicPage from '../../components/v2/TopicPage';
import { NEIGHBORHOODS, getNeighborhood } from '../../data/neighborhoods';
import { topicAt } from '../../data/topics';
import { loadLive } from '../../facts/live';
import { MEASURE_BY_ID } from '../../facts/measures';
import { SOURCES } from '../../facts/sources';
import { count, list } from '../../facts/words';
import { go } from '../../utils/route';
import { useLoad } from '../../utils/useLoad';
import { useWide } from '../../utils/useWide';
import Behind from './Behind';
import { CHOICES, CHOICE_BY_ID, isLive, linkTo, readPicks, type ChoiceId, type Picks } from './choices';
import OrderTable from './OrderTable';
import { SHADES, bestFits, ordinal, putInOrder, shadeOf, whyNot, type Order, type Weighed } from './rank';

const TOPIC = topicAt('neighborhoods', 'compare')!;
const isNeighborhood = (key: string) => getNeighborhood(key)?.key === key;
/** With more than this many things chosen, their figures are easier to read in the table. */
const FEW = 3;

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Rent about $870, 80% near a frequent bus" */
const figures = (key: string, weighed: Weighed[]) =>
  upperFirst(weighed.map(({ choice, measure }) => choice.brief(measure.values[key] ?? 0)).join(', '));
const toggle = <T,>(all: T[], one: T) => (all.includes(one) ? all.filter((x) => x !== one) : [...all, one]);

function Choices({ picks, untouched, change }: { picks: Picks; untouched: boolean; change: (next: Partial<Picks>) => void }) {
  const flip = (id: ChoiceId) =>
    change({ chosen: toggle(picks.chosen, id), double: picks.double.filter((d) => d !== id) });
  return (
    <>
      <fieldset className="fit-choices">
        <legend className="heading">What matters to you?</legend>
        <div className="fit-grid">
          {CHOICES.map((c) => (
            <label key={c.id} className="fit-choice">
              <input type="checkbox" className="tick" checked={picks.chosen.includes(c.id)} onChange={() => flip(c.id)} />
              <span>{c.label}<small>{c.hint}</small></span>
            </label>
          ))}
        </div>
      </fieldset>
      {picks.chosen.length > 1 ? (
        <fieldset className="fit-double">
          <legend>Does one matter more?</legend>
          {picks.chosen.map((id) => (
            <label key={id}>
              <input type="checkbox" className="tick" checked={picks.double.includes(id)} onChange={() => change({ double: toggle(picks.double, id) })} />
              Count {CHOICE_BY_ID.get(id)!.phrase} twice
            </label>
          ))}
        </fieldset>
      ) : null}
      {untouched && <p className="fine fit-start">We chose two to start you off. Change them to what you care about.</p>}
    </>
  );
}

/** "Avondale is 10th of 50. 80% near a frequent bus, 31 acres of park." */
function whereItFalls(key: string, order: Order, weighed: Weighed[]): string {
  const name = getNeighborhood(key)!.name;
  if (weighed.length === 0) return name;
  const at = order.placed.find((p) => p.nb.key === key);
  if (!at) return whyNot(order.unplaced.find((u) => u.nb.key === key)!, weighed);
  const tied = order.placed.filter((p) => p.place === at.place).length > 1;
  const sentence = `${name} ${tied ? 'ties for' : 'is'} ${ordinal(at.place)} of ${order.placed.length}.`;
  return weighed.length <= FEW ? `${sentence} ${figures(key, weighed)}.` : sentence;
}

function OrderMap({ order, weighed, kept, change }: { order: Order; weighed: Weighed[]; kept: string[]; change: (next: Partial<Picks>) => void }) {
  const wide = useWide(1100), phone = !useWide(640);
  const [pointed, setPointed] = useState<string | null>(null);
  const fills = useMemo(() => Object.fromEntries(order.placed.map((p) => [p.nb.key, shadeOf(p, order.placed.length)])), [order]);
  const marks = useMemo(() => bestFits(order.placed).map((p) => ({ key: p.nb.key, text: String(p.place) })), [order]);
  const ranked = order.placed.length > 0;
  return (
    <div className="fit-map">
      <CityMap
        label={ranked ? 'Map of the city’s neighborhoods, darker where they fit better. The table below has the same order.' : 'Map of the city’s neighborhoods.'}
        crop={CITY_CROP} fills={fills} names={!ranked && wide && 'big'} marks={marks} markSize={phone ? 15 : 9}
        outlined={kept} pointed={pointed} onPoint={setPointed} onPick={(key) => change({ kept: toggle(kept, key) })}
      />
      {ranked && (
        <p className="fit-key">
          <span>Fits better</span>
          <span className="fit-shades" aria-hidden="true">{SHADES.map((c) => <i key={c} style={{ background: c }} />)}</span>
          <span>Fits less well</span>
          {order.unplaced.length > 0 && <span className="fit-blank"><i aria-hidden="true" /> Not placed</span>}
        </p>
      )}
      <p className="fine fit-pointed" aria-hidden="true">{pointed ? whereItFalls(pointed, order, weighed) : ' '}</p>
      {ranked && <div className="fit-find">
        <label className="picker-place" htmlFor="fit-keep">Where does yours fall?</label>
        <select id="fit-keep" className="select" value="" onChange={(e) => e.target.value && change({ kept: [...kept, e.target.value] })}>
          <option value="">{kept.length ? 'Add another neighborhood' : 'Choose a neighborhood'}</option>
          {NEIGHBORHOODS.filter((n) => !kept.includes(n.key)).map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}
        </select>
        <ul role="status">
          {kept.map((key) => (
            <li key={key}>
              <span>{whereItFalls(key, order, weighed)}</span>{' '}
              <button type="button" className="link" onClick={() => change({ kept: kept.filter((k) => k !== key) })}>
                Remove<span className="sr-only"> {getNeighborhood(key)!.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>}
    </div>
  );
}

function Best({ order, weighed }: { order: Order; weighed: Weighed[] }) {
  const best = bestFits(order.placed);
  const tied = order.placed.filter((p) => p.place === 1).length;
  if (best.length === 0) {
    return (
      <p className="lead">
        {count(tied)} neighborhoods tie for first. {weighed.length === 1 ? 'Choose something else as well' : 'Choose something more'} to tell them apart.
      </p>
    );
  }
  return (
    <>
      <ol className="fit-best">
        {best.map((p) => (
          <li key={p.nb.key} value={p.place}>
            <span aria-hidden="true">{p.place}</span>
            <div>
              <a href={`#neighborhoods/${p.nb.key}`}>{p.nb.name}</a>
              {weighed.length <= FEW && <p>{figures(p.nb.key, weighed)}</p>}
            </div>
          </li>
        ))}
      </ol>
      <p className="fine">Places next to each other on this list often differ by very little.</p>
    </>
  );
}

export default function Compare({ parts }: { parts: string[] }) {
  const address = parts.join('/');
  const picks = useMemo(() => readPicks(address.split('/').filter(Boolean), isNeighborhood), [address]);
  const change = (next: Partial<Picks>) => go(linkTo({ ...picks, ...next }), { replace: true, stay: true });

  const crime = useLoad('crime', () => loadLive('crime'), picks.chosen.some(isLive));
  const asking = picks.chosen.some(isLive) && !crime.data && !crime.error;
  const weighed = useMemo(() => picks.chosen.flatMap((id): Weighed[] => {
    const measure = isLive(id) ? crime.data?.find((m) => m.id === id) : MEASURE_BY_ID.get(id);
    return measure ? [{ choice: CHOICE_BY_ID.get(id)!, measure, double: picks.double.includes(id) }] : [];
  }), [picks, crime.data]);
  const order = useMemo(() => putInOrder(weighed), [weighed]);

  const phrases = weighed.map((w) => w.choice.phrase);
  const heading = weighed.length === 0
    ? (asking ? 'Asking the City for its crime reports' : 'Nothing is chosen yet')
    : `Best fits for ${phrases.length <= FEW ? list(phrases) : `the ${phrases.length} things you chose`}`;
  const cautions = [...new Set(weighed.map((w) => w.choice.caution).filter((c): c is string => !!c))];

  return (
    <TopicPage topic={TOPIC} back={{ href: '#neighborhoods', label: 'All neighborhoods' }}>
      <Choices picks={picks} untouched={parts.length === 0} change={change} />

      <section className="fit-answer" aria-labelledby="fit-best">
        <div className="fit-words">
          <h2 id="fit-best" className="heading" aria-live="polite">{heading}</h2>
          {asking && weighed.length > 0 && <p className="fact-asking" role="status">Asking the City for its crime reports…</p>}
          {crime.error && picks.chosen.some(isLive) && (
            <div className="trouble" role="alert">
              Crime reports can’t be used right now. {crime.error}{' '}
              <button type="button" className="link" onClick={crime.retry}>Try again</button>
            </div>
          )}
          {weighed.length > 0 && <Best order={order} weighed={weighed} />}
          {picks.chosen.length === 0 && <p className="lead">Choose at least one thing above, and the neighborhoods go in order here.</p>}
          {cautions.length > 0 && (
            <div className="fit-cautions">
              <h3 className="topic-sub">Before you go by this</h3>
              <ul>{cautions.map((c) => <li key={c}>{c}</li>)}</ul>
              {picks.chosen.includes('flood') && <p>To check one home, <a className="link" href="#address">look up its address</a>.</p>}
            </div>
          )}
        </div>
        <OrderMap order={order} weighed={weighed} kept={picks.kept} change={change} />
      </section>

      {weighed.length > 0 && <OrderTable order={order} weighed={weighed} kept={picks.kept} />}

      <section className="topic-part">
        <Behind crime={crime.data} />
      </section>
      {weighed.length > 0 && (
        <p className="sources topic-sources">
          Sources: {[...new Set(weighed.map((w) => SOURCES[w.choice.source].short))].join('; ')}.
        </p>
      )}
    </TopicPage>
  );
}
