/** "Which neighborhoods are hottest?" (#climate/heat): one hot day in 2020, measured from cars, beside the trees. */

import { useMemo, useState } from 'react';
import CityMap, { CITY_CROP } from '../../components/v2/CityMap';
import { Out } from '../../components/v2/Evidence';
import TopicPage from '../../components/v2/TopicPage';
import { NEIGHBORHOODS, getNeighborhood } from '../../data/neighborhoods';
import { topicAt } from '../../data/topics';
import { count, pct } from '../../facts/words';
import { HEAT, HEAT_CITY, HOTTER, READINGS, TIMES, gap, hotStep, inOrder, thirds, treesAgainst, type Time } from '../../pages/story/climate';
import { SHADES } from '../../pages/story/drawing';
import Kind from '../TaxRevenue/Kind';
import { PickPlace, Switch } from './shared';

export const HEAT_REPORT = 'https://www.cincinnati-oh.gov/sites/oes/assets/File/Summary_Report_Heat_Watch_Cincinnati.pdf';
export const HEAT_FILES = 'https://osf.io/xvmbg/';
export const TREE_REPORT = 'https://www.cincinnati-oh.gov/oes/climate/green-infrastructure/tree-canopy-assessment-2011-2020/';
export const RELEAF = 'https://www.cincinnati-oh.gov/cincyparks/news/releaf-2025/';
export const COOLING = 'https://www.cincinnati-oh.gov/cityofcincinnati/news/city-of-cincinnati-resources-to-beat-the-heat/';
const DEATHS = 'https://www.wvxu.org/local-news/2026-09-03/are-greater-cincinnati-heat-related-deaths-undercounted';
const VISITS = 'https://www.wvxu.org/local-news/2026-07-08/last-weeks-heat-caused-an-increase-in-hospital-visits-heres-how-to-stay-safe';

const deg = (v: number) => `${v.toFixed(1)}°`;
const TREES = ['under 20%', '20% to 40%', '40% to 60%', '60% or more'];

const Shades = ({ names }: { names: string[] }) => (
  <p className="map-shades">{names.map((n, i) => <span key={n}><i style={{ background: SHADES[i] }} />{n}</span>)}</p>
);

function Maps({ chosen, onPick }: { chosen: string; onPick: (key: string) => void }) {
  const [time, setTime] = useState<Time>('dawn');
  const [pointed, setPointed] = useState<string | null>(null);
  const hot = useMemo(() => Object.fromEntries(NEIGHBORHOODS.map(({ key }) => [key, SHADES[hotStep(key, time)]])), [time]);
  const shade = useMemo(() => Object.fromEntries(NEIGHBORHOODS.map(({ key }) => [key, SHADES[Math.min(3, Math.floor(HEAT[key].trees / 20))]])), []);
  const at = TIMES.find((t) => t.id === time)!, order = inOrder(time), told = pointed ?? (chosen || null);
  const outlined = chosen ? [chosen] : undefined;
  return (
    <>
      <Switch name="heat-time" legend="Time of day" options={TIMES} value={time} onChange={setTime} />
      <div className="map-pair">
        <figure>
          <h3>How much hotter than the coolest neighborhood</h3>
          <Kind is="Modeled">from {count(Math.round(READINGS / 1000) * 1000)} readings and satellite pictures, August 10, 2020</Kind>
          <CityMap label={`Map of temperatures ${at.says}. Hottest: ${order.slice(0, 4).map((p) => `${p.name}, ${deg(p[time])}`).join('; ')}. Coolest: ${order.slice(-3).map((p) => p.name).join(', ')}.`}
            crop={CITY_CROP} fills={hot} pointed={pointed} outlined={outlined} onPoint={setPointed} onPick={onPick} />
          <Shades names={HOTTER} />
        </figure>
        <figure>
          <h3>How much of the land is under trees</h3>
          <Kind is="Measured">from the air, 2020</Kind>
          <CityMap label={`Map of tree cover. Most: ${inOrder('trees').slice(0, 3).map((p) => `${p.name}, ${pct(p.trees)}`).join('; ')}. Least: ${inOrder('trees').slice(-4).reverse().map((p) => `${p.name}, ${pct(p.trees)}`).join('; ')}.`}
            crop={CITY_CROP} fills={shade} pointed={pointed} outlined={outlined} onPoint={setPointed} onPick={onPick} />
          <Shades names={TREES} />
        </figure>
      </div>
      <p className="map-told no-print">
        {told
          ? <><strong>{getNeighborhood(told)!.name}:</strong> {deg(HEAT[told][time])} {at.says}, with {pct(HEAT[told].trees)} of its land under trees.</>
          : 'Point at or tap a neighborhood on either map.'}
      </p>
    </>
  );
}

function Yours({ nb }: { nb: string }) {
  const p = HEAT[nb], { name } = getNeighborhood(nb)!, pair = p.treesWith && getNeighborhood(p.treesWith)!.name;
  const more = p.dawn - HEAT_CITY.dawn, same = Math.abs(more) < 0.25;
  return (
    <div className="topic-words" style={{ marginTop: 20 }}>
      <p>
        At 6 in the morning {name} was {deg(p.dawn)}, {same ? 'about the same as the city as a whole' : `${Math.abs(more).toFixed(1)} degrees ${more > 0 ? 'warmer' : 'cooler'} than the city as a whole`}.
        By 3 in the afternoon it was {deg(p.afternoon)}.
      </p>
      <p>
        Trees cover {pct(p.trees)} of {pair ? `${name} and ${pair}, which the Park Board counts together` : 'its land'}. In 2011 it was {pct(p.trees2011)}.
        {p.trees < 40 && ` The Park Board wants every residential neighborhood to reach 40%.`}
      </p>
      <p className="fine">Temperatures are an average for the whole neighborhood, from the map. One block can be much hotter than the next.</p>
    </div>
  );
}

const GROUPS = [[0, 20], [20, 40], [40, 60], [60, 100]].map(([from, to], i) => {
  const list = NEIGHBORHOODS.map((n) => HEAT[n.key]).filter((p) => p.trees >= from && p.trees < to);
  const mean = (t: Time) => list.reduce((n, p) => n + p[t], 0) / list.length;
  return { name: TREES[i], n: list.length, dawn: mean('dawn'), afternoon: mean('afternoon') };
});
const DAWN = treesAgainst('dawn'), under40 = NEIGHBORHOODS.filter((n) => HEAT[n.key].trees < 40).length;

export default function Heat({ asked }: { asked?: string }) {
  const [key, setKey] = useState(getNeighborhood(asked ?? '')?.key ?? '');
  return (
    <TopicPage topic={topicAt('climate', 'heat')!}>
      <div className="topic-words">
        <p>
          On August 10, 2020, volunteers drove thermometers around the city at 6 in the morning, 3 in the afternoon and 7 in the evening.
          At 3 the hottest neighborhood was about {Math.round(gap('afternoon'))} degrees warmer than the coolest. At 6 in the morning the gap was almost {Math.round(gap('dawn'))}.
          Pavement and brick soak up heat all day and give it back all night.
        </p>
      </div>

      <section className="topic-part">
        <h2 className="heading">Heat and trees are nearly opposites</h2>
        <Maps chosen={key} onPick={setKey} />
      </section>

      <section className="topic-part">
        <h2 className="heading">Is it really the trees?</h2>
        <div className="topic-split">
          <div className="topic-words">
            <p>
              Partly. Trees shade the ground, but the neighborhoods with the fewest also have the most pavement and the biggest buildings.
              And the heat map was itself worked out partly from pictures of trees, so some of the match is built in.
            </p>
            <p>
              The thermometers in the cars agree with it. Around sunrise they read {DAWN.driven.toFixed(1)} degrees warmer in the neighborhoods with the
              fewest trees than in the ones with the most.
            </p>
            <p>
              We checked income too. Poorer neighborhoods were no hotter than richer ones. Westwood has about twice as much tree cover as Oakley,
              where incomes are twice as high. But the third of neighborhoods with the most renters was {thirds('renterShare').toFixed(1)} degrees warmer at 6 AM than the third
              with the fewest, and most renters can’t plant a tree without asking.
            </p>
          </div>
          <div className="table-scroll">
            <table className="source-table record-plain count-table">
              <thead><tr><th scope="col">Land under trees</th><th scope="col" className="num">Neighborhoods</th><th scope="col" className="num">6 AM</th><th scope="col" className="num">3 PM</th></tr></thead>
              <tbody>
                {GROUPS.map((g) => (
                  <tr key={g.name}><th scope="row">{g.name[0].toUpperCase() + g.name.slice(1)}</th><td className="num tnum">{g.n}</td><td className="num tnum">{deg(g.dawn)}</td><td className="num tnum">{deg(g.afternoon)}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="fine" style={{ marginTop: 10 }}>Average temperature (°F) on the heat map, August 10, 2020.</p>
          </div>
        </div>
      </section>

      <section className="topic-part picks-one">
        <h2 className="heading">What about your neighborhood?</h2>
        <PickPlace id="heat-neighborhood" value={key} onChange={setKey} />
        <div aria-live="polite">{key && <Yours nb={key} />}</div>
      </section>

      <section className="topic-part">
        <h2 className="heading">What does the heat do to people?</h2>
        <div className="topic-words" style={{ marginTop: 14 }}>
          <p>
            Hamilton County reports <Out href={DEATHS}>3.6 heat deaths a year</Out> on average. A model by NPR and Boston University puts it at six or seven,
            because heat is often left off a death certificate.
          </p>
          <p>
            In the week around July 4, 2026, <Out href={VISITS}>171 people</Out> in Southwest Ohio went to an emergency room with a heat illness. The week before, it was 13.
          </p>
        </div>
      </section>

      <section className="topic-do">
        <h2>What you can do</h2>
        <ul className="labels">
          <li>
            <p className="labels-name">Get a free tree</p>
            <p>
              Cincinnati Parks gives trees away each fall and helped raise the city’s cover from {pct(HEAT_CITY.trees2011)} to {pct(HEAT_CITY.trees)} in nine years.
              In 2025 sign-up opened in September, a week early for neighborhoods under 40%. <Out href={RELEAF}>The ReLeaf program</Out>, or call{' '}
              <a className="link whitespace-nowrap" href="tel:+15138619070">513-861-9070</a>.
            </p>
          </li>
          <li>
            <p className="labels-name">Find somewhere cool</p>
            <p>Every City recreation center is open to anyone on a hot day, for free, during its usual hours. You don’t have to be a member. <Out href={COOLING}>The City’s list</Out>.</p>
          </li>
          <li>
            <p className="labels-name">Ask about your street</p>
            <p>{under40} of the 50 neighborhoods are under the Park Board’s goal of 40%. Its meetings are open to the public. <Out href="https://www.cincinnati-oh.gov/cincyparks/about/public-meetings/">Park Board meetings</Out>.</p>
          </li>
        </ul>
      </section>

      <section className="topic-aside">
        <h2 className="heading">What nobody publishes</h2>
        <p><strong>Heat illness by neighborhood.</strong> The Health Department counts it for the whole region, so we can’t say whether the hottest places have the most sick people.</p>
        <p><strong>A second hot day.</strong> The city has been measured this closely once, in 2020.</p>
        <details className="nb-how">
          <summary className="link">Every neighborhood in a table</summary>
          <div className="table-scroll">
            <table className="source-table record-plain count-table" style={{ marginTop: 12, maxWidth: 760 }}>
              <thead>
                <tr><th scope="col">Neighborhood</th>{TIMES.map((t) => <th key={t.id} scope="col" className="num">{t.name}</th>)}<th scope="col" className="num">Trees, 2011</th><th scope="col" className="num">Trees, 2020</th></tr>
              </thead>
              <tbody>
                {inOrder('dawn').map((p) => (
                  <tr key={p.key} className={p.key === key ? 'is-here' : undefined}>
                    <th scope="row">{p.name}</th>{TIMES.map((t) => <td key={t.id} className="num tnum">{deg(p[t.id])}</td>)}
                    <td className="num tnum">{pct(p.trees2011)}</td><td className="num tnum">{pct(p.trees)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="fine">Hottest at 6 AM first. The Park Board counts North Avondale and Paddock Hills together, so they show the same trees.</p>
        </details>
      </section>

      <p className="sources topic-sources">
        Sources: <Out href={HEAT_REPORT}>Heat Watch Cincinnati</Out>, 2020, by CAPA Strategies for NOAA, the City and Groundwork Ohio River Valley (<Out href={HEAT_FILES}>its files</Out>).{' '}
        <Out href={TREE_REPORT}>Cincinnati Park Board tree survey</Out>, 2011 and 2020. Heat deaths and emergency visits as reported by WVXU.{' '}
        <a className="link" href="#story/climate-haven">Is Cincinnati a climate haven?</a>
      </p>
    </TopicPage>
  );
}
