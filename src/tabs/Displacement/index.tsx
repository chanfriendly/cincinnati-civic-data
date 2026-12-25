/**
 * "Where could rising costs push people out?" (#displacement, or
 * #displacement/avondale to open on one neighborhood).
 *
 * The scores are worked out in costs.ts and scoring.ts. They compare
 * neighborhoods with each other; they do not measure displacement itself.
 * The City's tax breaks and grants used to be at the end of this page. They
 * have their own page now (Incentives.tsx), because they answer a different
 * question.
 */

import { useRef, useState } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import LoadingSkeleton from '../../components/ui/LoadingSkeleton';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { NEIGHBORHOODS, getNeighborhood, tractFiguresFit } from '../../data/neighborhoods';
import { count, incomeMoney, list, pct } from '../../facts/words';
import type { Route } from '../../utils/route';
import { fmtDay } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import PlaceCosts from './PlaceCosts';
import ScoreChart from './ScoreChart';
import { MIN_PRIOR_PERMITS, PERMIT_LAG_MONTHS, SURVEY_YEARS, loadCosts, type CityCosts, type Costs, type Group } from './costs';

const GROUP_WORDS: Record<Group, string> = {
  both: 'Stretched, and money coming in',
  stretched: 'Stretched, less money coming in',
  money: 'Money coming in, less stretched',
  neither: 'Below the middle on both',
  unscored: 'Not scored',
};

const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'];
const notScored = NEIGHBORHOODS.filter((n) => !tractFiguresFit(n, '2020')).map((n) => n.name);

function HowItWorks({ scored, city }: { scored: number; city: CityCosts }) {
  return (
    <Point title="How the two scores work">
      <p>
        <strong>How stretched residents are</strong> combines two Census survey figures ({SURVEY_YEARS.replace('ACS 5-year ', '')}): the share of
        renter households paying 30% or more of their income in rent, and the typical household’s income.
      </p>
      <p>
        <strong>How much money is coming in</strong> combines two City records: how much building permits have grown, and how
        many tax breaks were approved for homes, for every 1,000 residents. For permits we compare three
        years with the three before. Both end {PERMIT_LAG_MONTHS} months ago, because the City fills in a permit’s
        neighborhood late. Plumbing, heating and other trade permits don’t count. Where the earlier three years had fewer
        than {MIN_PRIOR_PERMITS} permits, the score uses tax breaks alone.
      </p>
      <p>
        The City adds tax breaks to its list months late too. We count from {fmtDay(city.breaksFrom)} to {fmtDay(city.breaksTo)},
        the date of the newest application on it.
      </p>
      <p>
        Each figure is turned into a place among the neighborhoods that have it, from 0 to 100. The two places are
        averaged and ranked again, so 50 is the middle neighborhood and 80 is higher than 80% of the others.
      </p>
      <p>
        <strong>Read the four corners as rough.</strong> In December 2026 we rebuilt the scores three other reasonable
        ways. Each one moved 3 to 8 of the {scored} scored neighborhoods into a different corner. Places near 50 move most
        easily, and so do small ones.
      </p>
      <p>
        We can’t score {list(notScored)}. Most people in their census tracts live somewhere else.
      </p>
      <p>
        The idea comes from the <Out href="https://antievictionmap.com/">Anti-Eviction Mapping Project</Out> and New
        York’s <Out href="https://portal.displacementalert.org/">Displacement Alert Project</Out>. This version is simpler
        than either. Fuller ones also use race, education, language and the share of people who rent.
      </p>
    </Point>
  );
}

function EveryPlace({ places, onChoose }: { places: Costs[]; onChoose: (key: string) => void }) {
  return (
    <Point title="Every neighborhood as a table">
      <div className="table-scroll">
        <table className="source-table record-plain count-table">
          <thead>
            <tr>
              <th scope="col">Neighborhood</th><th scope="col">Where it sits</th>
              <th scope="col" className="num">Stretched</th><th scope="col" className="num">Money coming in</th>
              <th scope="col" className="num">Renters paying 30% or more</th><th scope="col" className="num">Typical income</th>
              <th scope="col" className="num">Change in permits</th><th scope="col" className="num">Tax breaks per 1,000</th>
            </tr>
          </thead>
          <tbody>
            {places.map((p) => (
              <tr key={p.nb.key}>
                <th scope="row"><button type="button" className="link" style={{ textAlign: 'left' }} onClick={() => onChoose(p.nb.key)}>{p.nb.name}</button></th>
                <td>{GROUP_WORDS[p.group]}</td>
                <td className="num tnum">{p.stretched ?? 'None'}</td>
                <td className="num tnum">{p.money ?? 'None'}</td>
                <td className="num tnum">{p.rentBurden === null ? 'Not known' : pct(p.rentBurden)}</td>
                <td className="num tnum">{p.income === null ? 'Not known' : incomeMoney(p.income)}</td>
                <td className="num tnum">{p.permitChange === null ? 'Too few' : `${p.permitChange > 0 ? '+' : ''}${Math.round(p.permitChange)}%`}</td>
                <td className="num tnum">{p.abatementRate === null ? 'Not known' : p.abatementRate.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>For a neighborhood we don’t score, the renter and income figures mostly describe people nearby.</p>
    </Point>
  );
}

export default function RisingCosts({ route }: { route: Route }) {
  const { data, error, retry } = useLoad('costs', loadCosts);
  const [key, setKey] = useState(getNeighborhood(route.parts[0] ?? '')?.key ?? '');
  const detail = useRef<HTMLElement>(null);

  const show = (k: string) => {
    setKey(k);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => detail.current?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }));
  };

  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (!data) return <LoadingSkeleton lines={8} />;

  const { places, city } = data;
  const scored = places.filter((p) => p.group !== 'unscored').length;
  const both = places.filter((p) => p.group === 'both').sort((a, b) => b.stretched! + b.money! - a.stretched! - a.money!);
  const here = places.find((p) => p.nb.key === key);

  return (
    <>
      <section>
        <h2 className="heading">{NUMBER[both.length] ?? both.length} neighborhoods are above the middle on both</h2>
        <div className="costs-split">
          <ScoreChart places={places} chosen={key} onChoose={setKey} />
          <div className="topic-words">
            <p>
              Residents there have less to spare than in most neighborhoods, and more money is coming in. That
              can’t predict who will have to move.
            </p>
            <table className="source-table record-plain count-table">
              <thead><tr><th scope="col">Highest first, out of 100</th><th scope="col" className="num">Stretched</th><th scope="col" className="num">Money</th></tr></thead>
              <tbody>
                {both.map((p) => (
                  <tr key={p.nb.key}>
                    <th scope="row"><button type="button" className="link" style={{ textAlign: 'left' }} onClick={() => show(p.nb.key)}>{p.nb.name}</button></th>
                    <td className="num tnum">{p.stretched}</td>
                    <td className="num tnum">{p.money}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section ref={detail} className="topic-part picks-one" style={{ scrollMarginTop: 'calc(var(--stuck) + 16px)' }}>
        <h2 className="heading">{here ? here.nb.name : 'How about your neighborhood?'}</h2>
        <label htmlFor="costs-neighborhood" className="picker-place" style={{ marginTop: 14 }}>Neighborhood</label>
        <select id="costs-neighborhood" className="select" style={{ maxWidth: 420 }} value={key} onChange={(e) => setKey(e.target.value)}>
          <option value="">Choose one</option>
          {NEIGHBORHOODS.map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}
        </select>
        {here && <PlaceCosts key={here.nb.key} here={here} city={city} />}
      </section>

      <section className="topic-part">
        <EveryPlace places={places} onChoose={show} />
        <HowItWorks scored={scored} city={city} />
      </section>

      <p className="sources topic-sources">
        Sources: U.S. Census Bureau, American Community Survey, {SURVEY_YEARS.replace('ACS 5-year ', '')}. City of
        Cincinnati, <Out href="https://data.cincinnati-oh.gov/d/uhjb-xac9">building permits</Out> and{' '}
        <Out href="https://data.cincinnati-oh.gov/d/tkp7-yf64">residential tax abatements</Out>, read as you opened this
        page. {count(scored)} of 50 neighborhoods are scored.
      </p>
    </>
  );
}
