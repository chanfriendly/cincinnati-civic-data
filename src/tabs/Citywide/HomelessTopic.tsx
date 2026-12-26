/** Homelessness: who is outside, how many in all, whether help has kept up, and what the records leave out. */

import { C } from '../../components/ui/DesignAtoms';
import manual from '../../../public/data/citywide_manual.json';
import Topic, { ExtLink, Phone } from './Topic';
import { ChartTitle, Columns, LineTrend } from './charts';

const { wholeYear, outside, familiesOutside, whereTheyStayed2024: stayed, oneNight, places, results, wholeYear2025 } = manual.homelessness;
const inYear = <T extends { year: number }>(rows: T[], year: number) => rows.find((r) => r.year === year)!;

/** Everyone who was homeless in 2024, split by where they slept that year. */
function WhereTheyStayed() {
  const parts = [
    { label: 'Only in shelters', pct: stayed.pctShelterOnly, color: C.river },
    { label: 'Both', pct: stayed.pctBoth, color: '#9fb7b9' },
    { label: 'Only outside', pct: stayed.pctOutsideOnly, color: C.brick },
  ];
  return (
    <figure>
      <ChartTitle>Where people without a home slept in 2024</ChartTitle>
      <div className="stayed" role="img" aria-label={parts.map((p) => `${p.label}: ${p.pct}%`).join('; ')}>
        {parts.map((p) => (
          <div key={p.label} style={{ flex: `${p.pct} 1 0` }}>
            <b className="serif tnum">{p.pct}%</b>
            <i style={{ background: p.color }} />
            <span>{p.label}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

export default function Homelessness() {
  const low = outside.reduce((a, b) => (b.people < a.people ? b : a));
  const now = outside[outside.length - 1];
  const all = wholeYear[wholeYear.length - 1], before = inYear(wholeYear, 2022);
  const most = places.years.reduce((a, b) => ((b.housing ?? 0) > (a.housing ?? 0) ? b : a));
  const latest = places.years[places.years.length - 1];
  const { first, latest: last } = results;
  return (
    <Topic
      id="homelessness"
      chart={
        <Columns title="People found sleeping outside at some point in the year" unit="People" height={230}
          rows={outside.map((y) => ({ label: String(y.year), value: y.people }))} />
      }
      chartNote="People met by outreach workers in Hamilton County. We found no 2025 figure."
      more={
        <>
          <section className="topic-part">
            <h2 className="heading">How many people are homeless in all?</h2>
            <div className="topic-split">
              <div className="topic-words">
                <p>
                  <b>{all.people.toLocaleString()} people</b> were in a shelter or outside at some point in {all.year}, up{' '}
                  {Math.round((all.people / before.people - 1) * 100)}% from {before.year}. It&rsquo;s still fewer than in 2019.
                  Children were {wholeYear2025.pctChildren}% of them.
                </p>
                <p>
                  Strategies to End Homelessness, the nonprofit that runs the local system, gives two reasons for the rise. Rents went
                  up faster here than in most of the country, and the rent help that came with the pandemic ran out.
                </p>
                <p>
                  Families staying with relatives or friends aren&rsquo;t in these numbers. Cincinnati Public Schools does count their
                  children: 4,326 students had no stable home in the 2024&ndash;25 school year, up 77% in ten years.
                </p>
              </div>
              <LineTrend title="People in a shelter or outside at some point in the year" unit="People"
                mark={['2013', '2017', String(before.year), String(all.year)]}
                rows={wholeYear.map((y) => ({ label: String(y.year), value: y.people }))} />
            </div>
          </section>
          <section className="topic-part">
            <h2 className="heading">Has help grown too?</h2>
            <div className="topic-split">
              <div className="topic-words">
                <p>
                  <b>The money has. The number of places hasn&rsquo;t.</b> The main federal grant went from ${first.grantMillions} million
                  in {first.year} to ${last.grantMillions} million in {last.year}, about a third more after inflation. Shelters
                  and short-term housing still have about 900 beds. Programs that pay for housing have {latest.housing!.toLocaleString()} places, down
                  from {most.housing!.toLocaleString()} in {most.year}.
                </p>
                <p>
                  In 2025, {wholeYear2025.householdsCalled.toLocaleString()} households called the helpline for a place to
                  stay. About half got one.
                </p>
                <p>
                  Of the people leaving shelters and housing programs in {last.year}, {last.pctLastingHome}% went to a lasting home, down
                  from {first.pctLastingHome}% in {first.year}. Those who get one are keeping it more often: {last.pctReturned}% were
                  homeless again within two years, down from {first.pctReturned}%.
                </p>
              </div>
              <LineTrend title="Places for people without a home" unit="Housing programs" height={210}
                mark={['2015', String(most.year), String(latest.year)]}
                rows={places.years.map((y) => ({ label: String(y.year), value: y.housing }))}
                also={{
                  name: 'Housing programs', unit: 'Shelter beds', label: 'Shelter beds', color: C.muted,
                  rows: places.years.flatMap((y) => (y.shelter === null ? [] : [{ label: String(y.year), value: y.shelter }])),
                }} />
            </div>
          </section>
          <section className="topic-part">
            <h2 className="heading">Why don&rsquo;t some people use shelters?</h2>
            <div className="topic-split">
              <div className="topic-words">
                <p>
                  <b>Most people do.</b> In 2024, {stayed.pctOutsideOnly}% never stayed in one. Room is one reason, since half the
                  households who call don&rsquo;t get a place. The head of Strategies to End Homelessness said in 2018 that others had
                  been barred after an incident, or couldn&rsquo;t manage a shared room because of mental illness or addiction. Most
                  shelters also take only men or only women, which splits up couples.
                </p>
                <p>
                  Nobody here has measured fear. In 2024 a man camping by Columbia Parkway told WCPO that people get robbed in
                  shelters while they sleep. We looked for a local survey, or a count of assaults in shelters, and found neither.
                  In New York, where 200 people sleeping outside were asked in 2018, safety was the most common reason for not
                  going back to a shelter. 38% named it.
                </p>
              </div>
              <WhereTheyStayed />
            </div>
          </section>
          <section className="topic-part">
            <h2 className="heading">Do people come here from other places?</h2>
            <div className="topic-words" style={{ marginTop: 10 }}>
              <p>
                <b>Some do. Nobody has published how many.</b> In 2024 the Supreme Court let cities ban sleeping outside, and
                Kentucky banned it. That fall, Strategies to End Homelessness said more people were camping in Hamilton County
                to avoid a ticket somewhere else. Our Daily Bread, a soup kitchen in Over-the-Rhine, said many were coming from
                Kentucky.
              </p>
            </div>
          </section>
        </>
      }
      action={
        <>
          If you have nowhere to stay, or are about to lose your home, call the Central Access Point helpline:{' '}
          <Phone number="513-381-7233" />. The main federal grant can&rsquo;t be spent on keeping people in their homes, so that
          help depends on the City, the County and donors. City Council sets its budget each June.
        </>
      }
      source={
        <>
          Strategies to End Homelessness: <ExtLink href="https://web.archive.org/web/20241119190801/https://www.strategiestoendhomelessness.org/wp-content/uploads/DataDeck2023.pdf">2013 to 2023</ExtLink>{' '}
          and <ExtLink href="https://strategiestoendhomelessness.org/central-access-point-cap-helpline/">2024 and 2025</ExtLink>. People outside in
          2024: <ExtLink href="https://www.cincinnati-oh.gov/community-development/hud-entitlement-grant-submissions/annual-action-plan/draft-2026-hud-annual-action-plan/">the City&rsquo;s 2026 plan</ExtLink>, page 45.
          HUD: <ExtLink href="https://files.hudexchange.info/reports/published/CoC_PopSub_CoC_OH-500-2025_OH_2025.pdf">one-night count</ExtLink>,{' '}
          <ExtLink href="https://files.hudexchange.info/reports/published/CoC_HIC_CoC_OH-500-2025_OH_2025.pdf">beds</ExtLink>{' '}
          and <ExtLink href="https://files.hudexchange.info/resources/documents/System-Performance-Measures-Data-Since-FY-2015.xlsx">results</ExtLink>.
          WVXU, <ExtLink href="https://www.wvxu.org/local-news/2024-10-22/cincinnati-homelessness-trending-upward-covid">October 2024</ExtLink>,{' '}
          <ExtLink href="https://www.wvxu.org/local-news/2025-03-11/more-people-without-housing-hamilton-county-families-shelters">March 2025</ExtLink>{' '}
          and <ExtLink href="https://www.wvxu.org/show/cincinnati-edition/2026-07-14/more-families-found-sleeping-in-cars-as-homelessness-increases-locally">July 2026</ExtLink>;
          WCPO, <ExtLink href="https://www.wcpo.com/news/local-news/hamilton-county/cincinnati/why-don-t-cincinnati-homeless-go-to-shelters-">2018</ExtLink>{' '}
          and 2024 (<ExtLink href="https://www.wcpo.com/news/local-news/finding-solutions/as-hamilton-county-deals-with-record-breaking-homelessness-advocates-break-down-reasons-and-solutions">reasons</ExtLink>,{' '}
          <ExtLink href="https://www.wcpo.com/news/local-news/finding-solutions/they-need-to-get-better-shelters-the-challenges-unhoused-people-face-after-bridge-fire-re-sparked-debates">shelters</ExtLink>).
          Students: <ExtLink href="https://www.the74million.org/article/cincinnati-public-schools-serve-families-with-first-in-the-nation-sleep-lot/">The 74</ExtLink>.
          New York: <ExtLink href="https://www.coalitionforthehomeless.org/wp-content/uploads/2021/04/View-from-the-Street-April-21.pdf">Coalition for the Homeless</ExtLink>.
        </>
      }
    >
      <p>
        Outreach workers found <b>{low.people} people sleeping outside in {low.year}</b> and{' '}
        <b>{now.people.toLocaleString()} in {now.year}</b>, the most since these records begin in {outside[0].year}. In July 2026
        the nonprofit that keeps the count said it was still climbing.
      </p>
      <p>
        Part of the rise comes from looking harder. A team that searches for families, often in cars, started in 2024. Workers found{' '}
        {familiesOutside['2023']} families outside in 2023 and {familiesOutside['2025']} in 2025. But the count had already
        jumped {Math.round((inYear(outside, 2023).people / low.people - 1) * 100)}% in 2023, before that team started.
      </p>
      <p>
        The number you usually hear misses this. It counts people on one night in January, and it has barely moved:{' '}
        {oneNight.first.people.toLocaleString()} in {oneNight.first.year}, {oneNight.latest.people.toLocaleString()} in{' '}
        {oneNight.latest.year}.
      </p>
    </Topic>
  );
}
