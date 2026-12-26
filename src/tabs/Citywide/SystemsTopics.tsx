/** Metro bus service and PFAS in drinking water. */

import { C } from '../../components/ui/DesignAtoms';
import trends from '../../../public/data/citywide_trends.json';
import manual from '../../../public/data/citywide_manual.json';
import Topic, { ExtLink } from './Topic';
import { Bars, LineTrend } from './charts';
import WaterMap from './WaterMap';

const millions = (v: number) => `${(v / 1e6).toFixed(1)}M`;
const thousands = (v: number) => `${Math.round(v / 1000)}K`;

export function Buses() {
  const { years, streetcar } = trends.bus;
  const first = years[0];
  const latest = years[years.length - 1];
  const before = years.find(y => y.year === 2019) ?? first;
  const opened = years.find(y => y.year === 2015) ?? first;
  const rides = streetcar[streetcar.length - 1];
  const mark = [String(first.year), '2019', String(latest.year)];
  return (
    <Topic
      id="buses"
      chart={
        <div className="space-y-6">
          <LineTrend title="Trips a year" unit="Bus trips" color={C.brick} height={210} mark={mark} fmt={millions}
            rows={years.map(y => ({ label: String(y.year), value: y.trips }))}
            also={{ name: 'Buses', label: 'Streetcar', unit: 'Streetcar trips', color: C.river, rows: streetcar.map(y => ({ label: String(y.year), value: y.trips })) }} />
          <LineTrend title="Hours of bus service a year" unit="Hours" height={120} mark={mark} fmt={thousands}
            rows={years.map(y => ({ label: String(y.year), value: y.serviceHours }))} />
        </div>
      }
      action={
        <>
          Metro&rsquo;s board holds <ExtLink href="https://www.go-metro.com/about/sorta-board/meetings/">public meetings</ExtLink>.
          To see which stops people in one neighborhood can walk to, open <a className="link" href="#neighborhoods/any/reach">its page</a>.
        </>
      }
      source={
        <>
          Federal Transit Administration, <ExtLink href="https://data.transportation.gov/d/8bui-9xvu">National Transit Database</ExtLink>{' '}
          (Metro buses and the streetcar). Issue 7: <ExtLink href="https://www.go-metro.com/reinventing-metro">Metro</ExtLink>.
        </>
      }
    >
      <p>
        People took <b>{millions(first.trips).replace('M', ' million')} bus trips in {first.year}</b> and{' '}
        <b>{millions(latest.trips).replace('M', ' million')} in {latest.year}</b>. Most of that drop came
        before the pandemic. Ridership is now back to about its 2019 level.
      </p>
      <p>
        Buses ran {Math.round((latest.serviceHours / before.serviceHours - 1) * 100)}% more hours in {latest.year} than in 2019,
        the most since these records begin in {first.year}. County voters approved new money
        for Metro, Issue 7, in 2020.
      </p>
      <p>
        The streetcar explains little of the drop. By 2015, the year before it opened, bus trips were already down
        to {Math.round(opened.trips / 1e6)} million. The streetcar carried {millions(rides.trips).replace('M', ' million')} trips
        in {rides.year}. Even if all of those had been bus trips, that&rsquo;s
        less than a tenth of what buses have lost. We couldn&rsquo;t find a count of how many of its riders used to
        take the bus.
      </p>
    </Topic>
  );
}

const average = (tests: number[]) => tests.reduce((s, t) => s + t, 0) / tests.length;

export function Water() {
  const { miller, bolton, limit } = manual.water;
  const show = (tests: number[]) => (average(tests) === 0 ? 'none found' : average(tests).toFixed(1));
  return (
    <Topic
      id="water"
      chart={
        <Bars title="PFOA, parts per trillion, average of 12 monthly tests" max={8} line={{ value: limit, label: `the federal limit, ${limit}` }}
          rows={[
            { label: 'Miller plant: Ohio River water', value: average(miller.pfoa.before), display: show(miller.pfoa.before), color: C.muted },
            { label: 'Miller plant: treated water', value: average(miller.pfoa.after), display: show(miller.pfoa.after) },
            { label: 'Bolton plant: well water', value: average(bolton.pfoa.before), display: show(bolton.pfoa.before), color: C.muted },
            { label: 'Bolton plant: treated water', value: average(bolton.pfoa.after), display: show(bolton.pfoa.after), color: C.brick },
          ]} />
      }
      chartNote="Tests from December 2025 to November 2026. PFOA is one of the most studied forever chemicals. “None found” means below what the lab can detect."
      more={
        <section className="topic-part">
          <h2 className="heading">Who gets Bolton’s water?</h2>
          <p className="topic-lead">
            Mostly the northwest suburbs. In the city, College Hill, Mt. Airy and Westwood can get water from either plant.
          </p>
          <WaterMap />
          <p className="fine" style={{ marginTop: 18, maxWidth: '46rem' }}>
            Traced from the Water Works&rsquo; 2005 report, the newest we found that maps the two plants, so an edge can be
            half a mile off. The pipes connect, and water from either plant can go miles past the line. Bolton&rsquo;s share
            of the water, {bolton.shareOfWaterPct}%, was the same in 2005.
          </p>
        </section>
      }
      action={
        <>
          Ask Water Works which plant serves your address: <ExtLink href="https://www.cincinnati-oh.gov/water/contact-us/">contact page</ExtLink>.
          Council also approved bill discounts for seniors, disabled veterans and lower-income customers.
        </>
      }
      source={
        <>
          Greater Cincinnati Water Works, <ExtLink href="https://www.cincinnati-oh.gov/water/water-quality-and-treatment/water-your-health/pfas/pfas-table/">PFAS test results</ExtLink>,{' '}
          <ExtLink href="https://www.cincinnati-oh.gov/water/water-quality-and-treatment/water-sources-resource-protection/">water sources</ExtLink>{' '}
          and <ExtLink href="https://cincyweb.cincinnati-oh.gov/water/water-quality-and-treatment/water-quality-reports/2005-water-quality-report/">2005 report</ExtLink>{' '}
          (map);{' '}
          <ExtLink href="https://www.epa.gov/sdwa/and-polyfluoroalkyl-substances-pfas">EPA</ExtLink> (limits);{' '}
          <ExtLink href="https://www.wvxu.org/politics/2026-12-07/cincinnati-council-approves-water-rate-increase-expands-payment-assistance">WVXU</ExtLink>{' '}
          and <ExtLink href="https://www.fox19.com/2026/12/02/cincinnati-water-rates-could-rise-next-5-years-under-gcww-proposal/">Fox19</ExtLink>{' '}
          (rates and cost).
        </>
      }
    >
      <p>
        The Miller plant cleans Ohio River water with carbon filters. It supplies {miller.shareOfWaterPct}% of the
        system&rsquo;s water, including most of the city, and its treated water had <b>no PFOA or PFOS</b>{' '}
        in 12 monthly tests.
      </p>
      <p>
        The Bolton plant supplies the other {bolton.shareOfWaterPct}%, from wells beside the Great Miami River. Its treated water averaged <b>{show(bolton.pfoa.after)} for PFOA</b>{' '}
        and <b>{show(bolton.pfos.after)} for PFOS</b>. The federal limit for each is {limit}.
      </p>
      <p>
        That is not a violation today: utilities have until 2029 to meet the limit, and EPA has proposed allowing until
        2031. New treatment at Bolton could cost up to $120 million. In December 2026, City Council approved raising water
        rates 9.5% a year for five years, partly to pay for it.
      </p>
    </Topic>
  );
}
