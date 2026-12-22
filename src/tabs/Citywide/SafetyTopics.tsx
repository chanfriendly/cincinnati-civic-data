/** The county jail, murder cases closed by police, and homelessness. */

import { C, Chip, Span } from '../../components/ui/DesignAtoms';
import trends from '../../../public/data/citywide_trends.json';
import manual from '../../../public/data/citywide_manual.json';
import Topic, { ExtLink, Phone } from './Topic';
import { Bars, Columns, LineTrend } from './charts';

export function Jail() {
  const { years } = trends.jail;
  const peak = years.reduce((a, b) => (b.people > a.people ? b : a));
  const latest = years[years.length - 1];
  const withRace = years.filter(y => y.blackRate !== null && y.whiteRate !== null);
  const race = withRace[withRace.length - 1];
  const gap = (y: { blackRate: number | null; whiteRate: number | null }) => ((y.blackRate ?? 0) / (y.whiteRate ?? 1)).toFixed(1);
  return (
    <Topic
      id="jail" name="The jail" area="Hamilton County"
      headline={<>The jail holds half as many people as in {peak.year}. <Span color={C.brick}>The racial gap has not closed.</Span></>}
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
      limits={
        <>
          How many people were waiting for trial and how many were serving a sentence, or what they were charged with.
          Some years are Vera&rsquo;s estimates, and figures by race stop at {race.year}.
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
        The county held <Chip>{peak.people.toLocaleString()} people in {peak.year}</Chip> and{' '}
        <Chip>{latest.people.toLocaleString()} in {latest.year}</Chip>. The count fell after the Queensgate jail, which held
        more than 800 people, closed in 2008. It fell again in 2020, the first year of the pandemic, and has stayed low.
      </p>
      <p>
        In {race.year}, Black residents were jailed at <Chip tone="warn">{gap(race)} times</Chip> the rate of white
        residents. In {peak.year} it was {gap(peak)} times.
      </p>
    </Topic>
  );
}

export function MurdersClosed() {
  const { years, periods } = trends.murders;
  const [decade, recent] = periods;
  const recentYears = years.filter(y => y.year >= 2021);
  const sum = (key: 'murders' | 'cleared') => recentYears.reduce((s, y) => s + y[key], 0);
  const peak = years.reduce((a, b) => (b.murders > a.murders ? b : a));
  const latest = years[years.length - 1];
  return (
    <Topic
      id="murders" name="Murder cases closed" area="City of Cincinnati"
      headline={<>Police now close <Span color={C.river}>about six in ten murder cases</Span>, up from five in ten in the 2010s.</>}
      chart={
        <Bars title="Cases closed for every 100 murders" max={100} rows={[
          { label: `Cincinnati, ${recent.label}`, value: recent.city, display: String(recent.city) },
          { label: `Cincinnati, ${decade.label}`, value: decade.city, display: String(decade.city) },
          { label: `United States, ${recent.label}`, value: recent.unitedStates, display: String(recent.unitedStates), color: C.muted },
          { label: `United States, ${decade.label}`, value: decade.unitedStates, display: String(decade.unitedStates), color: C.muted },
        ]} />
      }
      chartNote="Several years are combined because one year's figure moves a lot. 2020 falls between the two periods."
      action={
        <>
          If you know something about an open case, Crime Stoppers takes anonymous tips: <Phone number="513-352-3040" />.
        </>
      }
      limits={
        <>
          Whether anyone was convicted. A case is usually closed by an arrest, but also when, for example, the suspect
          has died. Cases closed in one year can be from an earlier year.
        </>
      }
      source={
        <>
          FBI, <ExtLink href="https://cde.ucr.cjis.gov/">Crime Data Explorer</ExtLink>, reported by the Cincinnati Police
          Department. Percentages are this site&rsquo;s calculation.
        </>
      }
    >
      <p>
        From {recentYears[0].year} to {latest.year}, Cincinnati police reported <Chip>{sum('murders')} murders</Chip> and
        closed <Chip>{sum('cleared')} cases</Chip>. In the 2010s the city closed a smaller share than the country as a
        whole. It now closes a larger one.
      </p>
      <p>
        Murders peaked at {peak.murders} in {peak.year}. There were {latest.murders} in {latest.year}, about the same as in
        2019.
      </p>
    </Topic>
  );
}

export function Homelessness() {
  const { oneNight, wholeYear2025: year } = manual.homelessness;
  const latest = oneNight[oneNight.length - 1];
  return (
    <Topic
      id="homelessness" name="Homelessness" area="Hamilton County"
      headline={<>About 1,000 people on one winter night. <Span color={C.brick}>Nearly 7,000 over a year.</Span></>}
      chart={
        <Columns title="People counted on one night in January" unit="People" shortLabels
          rows={oneNight.map(y => ({ label: String(y.year), value: y.people }))} />
      }
      chartNote="We found no 2016 report."
      action={
        <>
          If you have nowhere to stay, or are about to lose your home, call the Central Access Point helpline:{' '}
          <Phone number="513-381-7233" />.
        </>
      }
      limits={
        <>
          Whether family homelessness is rising. A program that looks for families outside began in 2024, so more are now
          being found. People staying with friends or relatives are generally not in the one-night count.
        </>
      }
      source={
        <>
          HUD, <ExtLink href="https://files.hudexchange.info/reports/published/CoC_PopSub_CoC_OH-500-2025_OH_2025.pdf">one-night counts</ExtLink>;{' '}
          <ExtLink href="https://strategiestoendhomelessness.org/central-access-point-cap-helpline/">Strategies to End Homelessness</ExtLink>{' '}
          (whole year).
        </>
      }
    >
      <p>
        The one-night count has barely moved in ten years: <Chip>{latest.people?.toLocaleString()} people in {latest.year}</Chip>.
        But across all of 2025, <Chip tone="warn">{year.people.toLocaleString()} people</Chip> were homeless at some point,
        and {year.pctChildren}% of them were children.
      </p>
      <p>
        That year&rsquo;s one-night count found no families sleeping outside. Over the full year, outreach workers
        found {year.familiesFoundUnsheltered}. About half of the {year.householdsCalled.toLocaleString()} households that
        called the helpline were placed in a shelter or housing program.
      </p>
    </Topic>
  );
}
