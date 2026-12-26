/** The county jail. */

import trends from '../../../public/data/citywide_trends.json';
import Topic, { ExtLink } from './Topic';
import { LineTrend } from './charts';

export function Jail() {
  const { years } = trends.jail;
  const peak = years.reduce((a, b) => (b.people > a.people ? b : a));
  const latest = years[years.length - 1];
  const withRace = years.filter(y => y.blackRate !== null && y.whiteRate !== null);
  const race = withRace[withRace.length - 1];
  const gap = (y: { blackRate: number | null; whiteRate: number | null }) => ((y.blackRate ?? 0) / (y.whiteRate ?? 1)).toFixed(1);
  return (
    <Topic
      id="jail"
      chart={
        <LineTrend title="People held in the county jail" unit="People held"
          mark={['2000', String(peak.year), '2019', String(latest.year)]}
          rows={years.map(y => ({ label: String(y.year), value: y.people }))} />
      }
      action={
        <>
          The Sheriff runs the jail and the County Commissioners fund it. Their{' '}
          <ExtLink href="https://www.hamiltoncountyohio.gov/government/county_commissioners/commissioners_meetings.php">meetings</ExtLink>{' '}
          are open to the public.
        </>
      }
      source={
        <>
          Vera Institute of Justice, <ExtLink href="https://github.com/vera-institute/incarceration-trends">Incarceration Trends</ExtLink>.
          Queensgate: <ExtLink href="https://www.wcpo.com/news/local-news/hamilton-county/cincinnati/advocacy-groups-reopening-queensgate-is-not-the-solution-to-overcrowding-at-hamilton-co-jail">WCPO</ExtLink>.
        </>
      }
    >
      <p>
        The county held <b>{peak.people.toLocaleString()} people in {peak.year}</b> and{' '}
        <b>{latest.people.toLocaleString()} in {latest.year}</b>. The count fell after the Queensgate jail, which held
        more than 800 people, closed in 2008. It fell again in 2020, the first year of the pandemic, and has stayed low.
      </p>
      <p>
        In {race.year}, Black residents were jailed at <b>{gap(race)} times</b> the rate of white
        residents. In {peak.year} it was {gap(peak)} times.
      </p>
    </Topic>
  );
}
