/** On #climate/heat: how much warmer mornings are expected to get, who lives in the hottest places, and what cools their homes. */

import { Out } from '../../components/v2/Evidence';
import { inWords, incomeMoney, pct } from '../../facts/words';
import { CITY_INCOME, COOLING, HOT_INCOMES, LATER, WARMER, gap, povertyIn, stepAbove, thirds } from '../../pages/story/climate';
import { HEATS, SHAPES } from '../../pages/story/drawing';
import { houses } from '../../pages/story/shapes';
import Kind from '../TaxRevenue/Kind';

export const ATLAS = 'https://www.arcgis.com/home/item.html?id=2f7a8715927b4ba083be450c85f7f761';
export const SURVEY = 'https://www.census.gov/programs-surveys/ahs.html';
/**
 * The 10% and 2% in Money() are NOACBROKE by MONEYPY in this survey's 2024 file: 9.6% (give or take 1.1) for codes 1 to 5,
 * and 2.2% (0.4) for 13 to 15. The income codes change with each survey, so read the codebook first.
 */
export const ENERGY = 'https://www.eia.gov/consumption/residential/data/2024/';

/** The same four shades as the map above, then darker ones it never needed. */
const SHADES = [...HEATS, '#8a2f1b', '#5f1c10', '#360d07'];
const STEPS = ['less than 1°F', '1°', '2°', '3°', '4°', '5°', '6°F or more'];

function Morning({ added, name }: { added: number; name: string }) {
  return (
    <figure>
      <figcaption>{name}</figcaption>
      <svg viewBox="240 48 584 372" role="img" aria-label={added
        ? `The same map with ${added}°F added everywhere. The coolest neighborhood, ${LATER.low.name}, is as hot as ${LATER.like.name} was. ${LATER.asHot} of the 50 are at least as hot as ${LATER.high.name} was.`
        : `Map of 6 AM temperatures on August 10, 2020. ${LATER.high.name} was hottest, at ${LATER.high.dawn.toFixed(1)}°F, and ${LATER.low.name} coolest, at ${LATER.low.dawn.toFixed(1)}°F.`}>
        {Object.entries(SHAPES).map(([key, { d }]) => <path key={key} d={d} fill={SHADES[stepAbove(key, added)]} />)}
      </svg>
    </figure>
  );
}

export function Later() {
  return (
    <section className="topic-part">
      <h2 className="heading">The coolest places could get as hot as {LATER.like.name} is now</h2>
      <Kind is="Modeled">the 2020 map, and then the same map with {WARMER}°F added everywhere</Kind>
      <div className="mornings">
        <Morning added={0} name="6 AM, August 10, 2020" />
        <Morning added={WARMER} name={`The same morning, ${WARMER}°F warmer`} />
      </div>
      <p className="map-shades"><span>Hotter than the coolest neighborhood was in 2020 by:</span>{STEPS.map((n, i) => <span key={n}><i style={{ background: SHADES[i] }} />{n}</span>)}</p>
      <div className="topic-words" style={{ marginTop: 18 }}>
        <p>
          Once the world is 3.6°F warmer than in the late 1800s, climate models expect summer nights here to be about {WARMER}°F warmer than they were from 1991 to 2020.
          That is less than the gap between our neighborhoods that morning, which was {gap('dawn').toFixed(1)}°F.
        </p>
        <p>
          Add it to that morning, and about half of the neighborhoods would be as hot as {LATER.high.name} was. The hottest ones would go past anything on today’s map.
        </p>
        <p className="fine">
          The forecast is for the whole county, so nobody can say which neighborhoods will warm fastest. We added the same amount to each. The gap between neighborhoods would be different on another morning.
        </p>
      </div>
    </section>
  );
}

const TOP = 120_000, at = (v: number) => `${Math.min(100, (v / TOP) * 100)}%`;
const income = (key: string) => HOT_INCOMES.find((p) => p.key === key)!.income;

export function Households() {
  return (
    <section className="topic-part">
      <h2 className="heading">The same heat, very different households</h2>
      <div className="topic-split">
        <div className="topic-words">
          <p>
            The West End and Over-the-Rhine are next to each other, and that morning they were equally hot. A typical household makes about {incomeMoney(income('westend'))} a year
            in the West End and {incomeMoney(income('overtherhine'))} in Over-the-Rhine.
          </p>
          <p>
            That typical figure hides people. {pct(povertyIn('overtherhine'))} of Over-the-Rhine’s residents live in poverty, about the same as in the whole city. In the West End it’s {pct(povertyIn('westend'))}.
          </p>
          <p>
            Across the city, poorer neighborhoods were no hotter than richer ones. Westwood has about twice as much tree cover as Oakley, where incomes are twice as high.
            Renting is a different matter. The third of neighborhoods with the most renters was {thirds('renterShare').toFixed(1)}°F warmer at 6 AM than the third with the fewest,
            and most renters can’t plant a tree or put in central air.
          </p>
        </div>
        <figure className="hot-incomes">
          <figcaption>Household income in the {inWords(HOT_INCOMES.length)} hottest neighborhoods</figcaption>
          <ul>
            {HOT_INCOMES.map((p) => (
              <li key={p.key}>
                <span className="hot-name">{p.name} <small>{p.dawn.toFixed(1)}°F</small></span>
                <span className="hot-line" aria-hidden="true">
                  <i className="hot-city" style={{ left: at(CITY_INCOME) }} />
                  <i className="hot-range" style={{ left: at(p.range[0]), right: `calc(100% - ${at(p.range[1])})` }} />
                  <i className="hot-dot" style={{ left: at(p.income) }} />
                </span>
                <span className="hot-income tnum">{incomeMoney(p.income)}</span>
              </li>
            ))}
          </ul>
          <p className="fine">Upright line: the city, {incomeMoney(CITY_INCOME)}. Pale bands show where the true figure likely falls. Temperatures are for 6 AM.</p>
        </figure>
      </div>
    </section>
  );
}

const { all, renters, under50k, over50k } = COOLING.hot, whole = (v: number) => Math.round(v);

export function Homes() {
  const { central, kinds, year } = COOLING;
  return (
    <section className="topic-part">
      <h2 className="heading">Most homes have air conditioning. The kind matters.</h2>
      <Kind is="Measured">by a Census survey of {COOLING.homes.toLocaleString('en-US')} homes in the Cincinnati metro area, {year}</Kind>
      <figure className="hot-homes">
        <figcaption>Homes that got uncomfortably hot inside for a day or more in the past year</figcaption>
        <ul>
          {([[all.room.share, 'cooled by window or other room units'], [all.central.share, 'with central air']] as const).map(([share, of]) => (
            <li key={of}>
              <svg viewBox="0 0 158.1 38" aria-hidden="true"><path d={houses(whole(share), 100, 8, 20)} className="is-rest" /><path d={houses(0, whole(share), 8, 20)} /></svg>
              <strong>{whole(share)} of 100</strong> {of}
            </li>
          ))}
        </ul>
      </figure>
      <div className="topic-words" style={{ marginTop: 18 }}>
        <p>
          Only about {whole(kinds.none.share)}% of homes in the area have no air conditioning at all. But {whole(100 - central.renters.share)}% of renters don’t have central air. Among people who own
          their home it’s {whole(100 - central.owners.share)}%.
        </p>
        <p>
          The gap is still there when you compare renters only. {whole(renters.room.share)}% of their homes with room units got too hot, and {whole(renters.central.share)}% with central air.
        </p>
        <p className="fine">
          The survey asked {all.room.asked} homes with room units, so {whole(all.room.share)} could be anywhere from {whole(all.room.share - all.room.give)} to {whole(all.room.share + all.room.give)}.
          It’s too small to say anything about one neighborhood. It also can’t say that the units are the reason. <Out href={SURVEY}>American Housing Survey</Out>.
        </p>
      </div>
    </section>
  );
}

const money = (v: number) => `$${v.toLocaleString('en-US')}`;
const earns = ({ from, to }: { from: number | null; to: number | null }) => (from === null ? `under ${money(to!)}` : to === null ? `${money(from)} or more` : `${money(from)} to ${money(to)}`);

export function Money() {
  return (
    <section className="topic-part">
      <h2 className="heading">What money buys is central air</h2>
      <Kind is="Measured">by the same survey</Kind>
      <figure className="hot-homes is-incomes">
        <figcaption>Homes without central air, by what the household makes in a year</figcaption>
        <ul>
          {COOLING.incomes.map((band) => {
            const without = whole(100 - band.central.share);
            return (
              <li key={earns(band)}>
                <svg viewBox="0 0 78.1 78" aria-hidden="true"><path d={houses(without, 100, 8)} className="is-rest" /><path d={houses(0, without, 8)} /></svg>
                <strong>{without} of 100</strong> {earns(band)}
              </li>
            );
          })}
        </ul>
      </figure>
      <div className="topic-words" style={{ marginTop: 18 }}>
        <p>
          Among homes with central air, income made little difference. {whole(under50k.central.share)}% got too hot when the household made under $50,000, and{' '}
          {whole(over50k.central.share)}% when it made more. With room units it was {whole(under50k.room.share)}% and {whole(over50k.room.share)}%, too close for a survey this size to tell apart.
        </p>
        <p>
          Money also keeps it running. <Out href={ENERGY}>Across the country in 2024</Out>, about 10% of households that made under $25,000 went without air conditioning at some point because it broke and they
          couldn’t afford to fix it. Among those that made $100,000 or more, it was about 2%.
        </p>
      </div>
    </section>
  );
}
