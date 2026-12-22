/** Metro bus service and PFAS in drinking water. */

import { C, Chip, Span } from '../../components/ui/DesignAtoms';
import trends from '../../../public/data/citywide_trends.json';
import manual from '../../../public/data/citywide_manual.json';
import Topic, { ExtLink } from './Topic';
import { Bars, LineTrend } from './charts';

const millions = (v: number) => `${(v / 1e6).toFixed(1)}M`;
const thousands = (v: number) => `${Math.round(v / 1000)}K`;

export function Buses() {
  const { years } = trends.bus;
  const first = years[0];
  const latest = years[years.length - 1];
  const before = years.find(y => y.year === 2019) ?? first;
  const mark = [String(first.year), '2019', String(latest.year)];
  return (
    <Topic
      id="buses" name="Metro buses" area="Metro bus system"
      headline={<>Metro runs more bus service than in {first.year}, for <Span color={C.brick}>half as many trips</Span>.</>}
      chart={
        <div className="space-y-6">
          <LineTrend title="Bus trips a year" unit="Trips" color={C.brick} height={150} mark={mark} fmt={millions}
            rows={years.map(y => ({ label: String(y.year), value: y.trips }))} />
          <LineTrend title="Hours of bus service a year" unit="Hours" height={120} mark={mark} fmt={thousands}
            rows={years.map(y => ({ label: String(y.year), value: y.serviceHours }))} />
        </div>
      }
      action={
        <>
          Metro&rsquo;s board holds <ExtLink href="https://www.go-metro.com/about/sorta-board/meetings/">public meetings</ExtLink>.
          Each neighborhood&rsquo;s access to stops is on the Neighborhoods tab.
        </>
      }
      limits={
        <>
          Why riders have not come back, or how many people ride. Each boarding counts as one trip, so a ride with a
          transfer counts twice.
        </>
      }
      source={
        <>
          Federal Transit Administration, <ExtLink href="https://data.transportation.gov/d/8bui-9xvu">National Transit Database</ExtLink>{' '}
          (buses only). Issue 7: <ExtLink href="https://www.go-metro.com/reinventing-metro">Metro</ExtLink>.
        </>
      }
    >
      <p>
        People took <Chip>{millions(first.trips).replace('M', ' million')} bus trips in {first.year}</Chip> and{' '}
        <Chip tone="warn">{millions(latest.trips).replace('M', ' million')} in {latest.year}</Chip>. Most of that drop came
        before the pandemic. Ridership is now back to about its 2019 level.
      </p>
      <p>
        Service is another story. Buses ran {Math.round((latest.serviceHours / before.serviceHours - 1) * 100)}% more hours
        in {latest.year} than in 2019, the most since these records begin in {first.year}. County voters approved new money
        for Metro, Issue 7, in 2020.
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
      id="water" name="Drinking water" area="Greater Cincinnati Water Works customers"
      headline={
        <>
          One of our two water plants removes &ldquo;forever chemicals.&rdquo;{' '}
          <Span color={C.brick}>The other does not yet.</Span>
        </>
      }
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
      action={
        <>
          Ask Water Works which plant serves your address: <ExtLink href="https://www.cincinnati-oh.gov/water/contact-us/">contact page</ExtLink>.
          Council also approved bill discounts for seniors, disabled veterans and lower-income customers.
        </>
      }
      limits={
        <>
          What is in the water at your tap, or any one person&rsquo;s health risk. Water Works does not list
          which neighborhoods get Bolton water.
        </>
      }
      source={
        <>
          Greater Cincinnati Water Works, <ExtLink href="https://www.cincinnati-oh.gov/water/water-quality-and-treatment/water-your-health/pfas/pfas-table/">PFAS test results</ExtLink>{' '}
          and <ExtLink href="https://www.cincinnati-oh.gov/water/water-quality-and-treatment/water-sources-resource-protection/">water sources</ExtLink>;{' '}
          <ExtLink href="https://www.epa.gov/sdwa/and-polyfluoroalkyl-substances-pfas">EPA</ExtLink> (limits);{' '}
          <ExtLink href="https://www.wvxu.org/politics/2026-12-07/cincinnati-council-approves-water-rate-increase-expands-payment-assistance">WVXU</ExtLink>{' '}
          and <ExtLink href="https://www.fox19.com/2026/12/02/cincinnati-water-rates-could-rise-next-5-years-under-gcww-proposal/">Fox19</ExtLink>{' '}
          (rates and cost).
        </>
      }
    >
      <p>
        The Miller plant cleans Ohio River water with carbon filters. It supplies {miller.shareOfWaterPct}% of the
        system&rsquo;s water, including most of the city, and its treated water had <Chip tone="good">no PFOA or PFOS</Chip>{' '}
        in 12 monthly tests.
      </p>
      <p>
        The Bolton plant supplies the other {bolton.shareOfWaterPct}%, mainly to northwestern Hamilton County and parts of
        Butler and Warren counties. Its treated water averaged <Chip tone="warn">{show(bolton.pfoa.after)} for PFOA</Chip>{' '}
        and <Chip tone="warn">{show(bolton.pfos.after)} for PFOS</Chip>. The federal limit for each is {limit}.
      </p>
      <p>
        That is not a violation today: utilities have until 2029 to meet the limit, and EPA has proposed allowing until
        2031. New treatment at Bolton could cost up to $120 million. In December 2026, City Council approved raising water
        rates 9.5% a year for five years, partly to pay for it.
      </p>
    </Topic>
  );
}
