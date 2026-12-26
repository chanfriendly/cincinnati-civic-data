/**
 * The fifth story: whether Cincinnati's police reform lasted. How a story is told
 * is in story/Telling.tsx, and the figures and where each came from are in
 * story/policeReform.ts. Most were typed from court filings and City reports. The
 * last three charts are the ones to update each January (YEARLY_UPDATES.md).
 *
 * Easy to get wrong here:
 * - Never say why force fell or rose. Arrests fell with it, and stops rose with
 *   it, but the same drop happened in other big cities.
 * - Timothy Thomas is the only person named. Never name the officer, anyone else
 *   who was killed, or anyone who was a suspect.
 * - A stop is not an arrest, and a report of force doesn't say whether it was
 *   justified.
 */

import { useState } from 'react';
import { Out } from '../components/v2/Evidence';
import { TopicEvidence } from '../components/v2/TopicOpening';
import { correctionLink } from '../config/correction';
import { FORCE_DASHBOARD_COPIED, FORCE_DASHBOARD_URL } from '../data/forceDashboard';
import { getNeighborhood } from '../data/neighborhoods';
import { TOPICS } from '../data/topics';
import { decider } from '../facts/deciders';
import { count, list, pct, whole } from '../facts/words';
import { COMPLAINT_FORM, COMPLAINT_PHONE } from '../tabs/PoliceAccountability/ComplainHere';
import { RESIDENTS, share } from '../tabs/PoliceAccountability/shared';
import { loadPlaces } from '../tabs/PoliceAccountability/stops';
import { dayOf } from '../utils/soql';
import type { Route } from '../utils/route';
import { useLoad } from '../utils/useLoad';
import PolicePicture, { type Scene } from './story/PolicePicture';
import {
  BEFORE, CHILDREN_ARRESTED, FORCE, KILLED_THROUGH, NOW, SO_FAR, STOPS, STOPS_THROUGH, STRETCHES, TO_DO, arrestsIn, shareIn, stopsIn, timesIn,
} from './story/policeReform';
import Telling, { type Step } from './story/Telling';

const TOPIC = TOPICS.find((t) => t.id === 'police-reform')!;
const MONITOR = 'https://clearinghouse-umich-production.s3.amazonaws.com/media/doc/11105.pdf';
const RAND = 'https://clearinghouse-umich-production.s3.amazonaws.com/media/doc/11107.pdf';
const REVIEW = 'https://www.cincinnati-oh.gov/police/collaborative-agreement-refresh/documents-and-media-resources/recent-reports-for-the-collaborative-agreement-refresh/bias-free-policing-report-from-cpd/ca-review-evaluation-biasfree-po-acct/';
const ARREST_COUNTS = 'https://www.cincinnati-oh.gov/police/collaborative-agreement-refresh/documents-and-media-resources/recent-reports-for-the-collaborative-agreement-refresh/bias-free-policing-report-from-cpd/appendix-c-arrest-statistics/';
const TWENTY_YEARS = 'https://www.wosu.org/wvxu-stories/2021-04-07/data-show-how-cincinnatis-policing-has-changed-20-years-after-2001s-civil-unrest';
const WVXU_FORCE = 'https://www.wvxu.org/local-news/2021-07-15/cpd-use-of-force-incidents-decline-but-racial-disparities-remain-steady';
const ENQUIRER = 'https://www.cincinnati.com/story/news/2020/08/05/historically-low-cincinnati-police-use-force-2019/5579015002/';
const GREEN = 'https://cincinnati-oh.gov/sites/police/assets/File/Community%20Problem-Oriented%20Policing%20-%20Progress%20Report%20-%20Saul%20Green%20et%20al%201-04-18.pdf';
const RECOMMIT = 'https://www.wvxu.org/politics/2026-07-16/cincinnati-commitment-collaborative-agreement-racial-disparity';
const MODEL = 'https://www.wvxu.org/local-news/2015-05-19/u-s-attorney-general-begins-community-policing-tour-in-cincinnati';
const OUTSIDE = 'https://www.wvxu.org/politics/2026-09-11/cincinnati-hires-outside-firm-to-review-police-stop-data-contact-cards-collaborative-agreement';
const AP = 'https://foxnews.com/story/15-black-males-killed-during-arrests-since-1995.amp';
const MPV = 'https://mappingpoliceviolence.us/';
const FATAL = 'https://fatalencounters.org/';
const STUDY = 'https://jlsp.law.columbia.edu/wp-content/blogs.dir/213/files/2017/03/46-Schatmeier.pdf';
const STOPS_FILE = 'https://data.cincinnati-oh.gov/d/unm9-wj3w';

const [before, reform, middle, lately] = STRETCHES;
const since = STRETCHES.slice(1).reduce((n, s) => ({ people: n.people + s.people, black: n.black + s.black }), { people: 0, black: 0 });
const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const inWords = (n: number) => words[n] ?? String(n);
const years = (s: { from: number; to: number }) => inWords(s.to - s.from + 1);
const rise = (now: number, then: number) => pct((now / then - 1) * 100);
const lastFull = SO_FAR ? NOW - 1 : NOW;
const latest = FORCE[FORCE.length - 1];

const STEPS: Step<Scene>[] = [
  {
    scene: 'before', heading: 'Timothy Thomas was the fifteenth',
    says: (
      <>
        <p>On April 7, 2001, a Cincinnati police officer chased Timothy Thomas through Over-the-Rhine and shot him. Thomas was 19 and unarmed. He was wanted on 14 warrants, mostly for traffic violations.</p>
        <p>He was the {BEFORE}th Black man or boy to die in an arrest by Cincinnati police since 1995. Some of the others had shot at officers or threatened them. Days of unrest followed, and that fall a judge acquitted the officer.</p>
      </>
    ),
  },
  {
    scene: 'deal', heading: 'A deal with a court behind it',
    says: (
      <>
        <p>In April 2002 the City, the police union and the Black United Front settled a lawsuit over racial profiling. About 3,500 people had a say in the result, called the Collaborative Agreement.</p>
        <p>Officers would work with residents on what causes crime. They would write down whom they stop. A new Citizen Complaint Authority would look into complaints. A second deal, with the U.S. Justice Department, rewrote the rules on force.</p>
        <p>A court kept watch until August 2008. Since then nothing in law has bound the City to the agreement.</p>
      </>
    ),
  },
  {
    scene: 'fell', heading: 'Force fell, and kept falling',
    says: (
      <>
        <p>Police used force {count(timesIn(2000))} times in 2000. By 2008, when the court stopped watching, it was {timesIn(2008)}.</p>
        <p>The drop didn’t end there. By 2021 it was {timesIn(2021)}, a quarter of what it had been.</p>
      </>
    ),
  },
  {
    scene: 'why', heading: 'Mostly, police arrested fewer people',
    says: (
      <>
        <p>Police arrested {count(arrestsIn(2000).people)} people in 2000 and {count(arrestsIn(2016).people)} in 2016. That accounts for most of the drop in force up to then. For every 1,000 arrests, police used force {whole(arrestsIn(2000).rate)} times in 2000 and still {whole(arrestsIn(2016).rate)} times in 2016.</p>
        <p>After that, police used force less often in arrests too. By 2019 it was {whole(arrestsIn(2019).rate)} times for every 1,000.</p>
        <p>Arrests of children fell the most, from {count(CHILDREN_ARRESTED.then.people)} in {CHILDREN_ARRESTED.then.year} to {count(CHILDREN_ARRESTED.now.people)} in {CHILDREN_ARRESTED.now.year}.</p>
        <p>The reform can’t take all the credit. Arrests and force fell in most big cities in those years.</p>
      </>
    ),
  },
  {
    scene: 'share', heading: 'The racial gap didn’t close',
    says: (
      <>
        <p>In 2000 at least {pct(shareIn(2000))} of the people police used force on were Black. In 2019 it was {pct(shareIn(2019))}, and in {lastFull} it was {pct(shareIn(lastFull))}. Black people are {pct(share(RESIDENTS.black, RESIDENTS.total))} of the city’s residents.</p>
        <p>Police use force on about half as many Black people as they did in 2000. The number fell for everyone else too, so Black people’s share of it hasn’t come down.</p>
        <p>These records can’t say how much of the gap is bias.</p>
      </>
    ),
  },
  {
    scene: 'kept', heading: 'A national model, on and off',
    says: (
      <>
        <p>In 2015 the U.S. attorney general said Cincinnati could be a model for other cities. Three years later the team that had monitored the agreement for the court read the City’s own report on its work. They said it “strongly signals” that the City had “abandoned the principles” of the agreement.</p>
        <p>When the City sent more records, the team was impressed by some of the work and still saw too little attention from the top.</p>
        <p>That review ended in a list of {TO_DO.all} things to do. In July 2026 the City recommitted to the agreement, and said {TO_DO.underWay} of them were done or under way.</p>
      </>
    ),
  },
  {
    scene: 'rise', heading: 'Now force is rising, and so are stops',
    says: (
      <>
        <p>Police stopped people {count(stopsIn(2021))} times in 2021 and {count(stopsIn(lastFull))} times in {lastFull}, a rise of {rise(stopsIn(lastFull), stopsIn(2021))}. Force rose by {rise(timesIn(lastFull), timesIn(2021))}, from {timesIn(2021)} times to {timesIn(lastFull)}.{SO_FAR && timesIn(NOW) > timesIn(lastFull) && stopsIn(NOW) > stopsIn(lastFull) && ` ${NOW} has already passed both.`}</p>
        <p>We found nothing that explains either rise, and not every use of force starts with a stop. But the two have moved together. For years police arrested fewer people and used force less. Now they’re stopping more people and using it more.</p>
      </>
    ),
  },
  {
    scene: 'killed', heading: 'Did fewer people die?',
    says: (
      <>
        <p>At first, and again lately. Police killed {inWords(reform.people)} people in the {years(reform)} years after the agreement, about one a year. Then it was {middle.people} in {years(middle)} years, as many as we know of from {before.from} to {before.to}. Since {lately.from} it’s been {inWords(lately.people)} in {years(lately)} years.</p>
        <p>Of the {since.people} people killed since 2002, at least {since.black} were Black.</p>
        <p>The City no longer publishes its file on police shootings. We put this list together, through {KILLED_THROUGH}, from two national databases and news reports. Before April 2001 it has only Black men and boys, so there may have been others. It leaves out the driver a University of Cincinnati officer killed in 2015, because that’s a different police force.</p>
      </>
    ),
  },
  {
    scene: 'check', heading: 'What we can’t tell',
    says: (
      <>
        <p>Whether any of this force was justified. The records don’t say.</p>
        <p>Exactly how far force fell. Officers reported less of it than they should have before the agreement, so the true number for 2000 was probably higher and the drop bigger.</p>
        <p>What’s behind the stops. In September 2026 the City hired an outside firm to check its records of them. We haven’t found its report.</p>
      </>
    ),
  },
];

export default function PoliceStory({ route }: { route?: Route }) {
  const [open, setOpen] = useState(false);
  const stops = useLoad('stops-by-place', () => loadPlaces(STOPS[0].year));
  const council = decider('councilSafety');
  const stoppedIn = (key: string | null) => {
    const here = key ? stops.data?.places.get(key) : undefined;
    return here && stops.data?.latest
      ? { name: getNeighborhood(key)!.name, years: here.years, through: stops.data.latest }
      : { name: 'the city', years: STOPS, through: STOPS_THROUGH };
  };
  return (
    <>
      <Telling<Scene>
        question={TOPIC.question}
        opening={(
          <>
            <p className="lead">Partly. In 2000, the year before an officer killed Timothy Thomas, Cincinnati police used force {count(timesIn(2000))} times. In 2021 it was {timesIn(2021)}. {SO_FAR ? `So far in ${NOW} it’s` : `In ${NOW} it was`} {latest.times}, and most of the people they use it on are still Black.</p>
            <p className="fine">Force here is anything an officer has to report: physical force, chemical spray, a Taser, a gunshot, or someone hurt during an arrest.</p>
          </>
        )}
        steps={STEPS} first="all" last="yours"
        picture={(scene, nb) => <PolicePicture scene={scene} stopped={stoppedIn(nb)} />}
        asked={route?.parts[1]}
        also={(key) => {
          const { name } = getNeighborhood(key)!, here = stops.data?.places.get(key);
          if (stops.error) return <p className="story-found">The City’s file on stops didn’t answer. <button type="button" className="link" onClick={stops.retry}>Try again</button></p>;
          if (!stops.data) return <p className="story-found">Counting stops in {name}…</p>;
          if (!here) return <p className="story-found">The City’s file lists no stops in {name}.</p>;
          const at = (year: number) => here.years.find((y) => y.year === year)?.stops ?? 0, now = here.years[here.years.length - 1];
          return (
            <div className="story-found">
              <p className="fact-say">
                Police stopped people {count(at(STOPS[0].year))} times in {name} in {STOPS[0].year}, and {count(at(lastFull))} times in {lastFull}.
                {now.year > lastFull && ` In ${now.year} it’s ${count(now.stops)} through ${dayOf(stops.data.latest!)}.`}
              </p>
              {here.together && <p className="fact-more">The City counts {list(here.together)} together here, so this covers both.</p>}
              <p className="fact-more">Many people are stopped in a neighborhood they don’t live in. We can’t show force here, because the City’s file on it has been nearly empty since December 2026.</p>
            </div>
          );
        }}
        next={(
          <>
            <li>
              <p><strong>Ask the people who decide.</strong> {council.name.replace('City Council, ', 'Council’s ')} oversees police policy. Ask when the outside review of stops will be public, and why the City’s file on force has been nearly empty since December 2026. {council.when}</p>
              <p><Out href={council.url}>{council.urlLabel}</Out></p>
            </li>
            <li>
              <p><strong>Had a bad experience with an officer?</strong> The Citizen Complaint Authority came out of this agreement. Call <a className="link whitespace-nowrap" href={`tel:+1${COMPLAINT_PHONE.replace(/-/g, '')}`}>{COMPLAINT_PHONE}</a> or fill in <Out href={COMPLAINT_FORM}>its form</Out> within a year.</p>
              <p><a className="link" href="#police/complaints">What happens when someone complains</a></p>
            </li>
            <li>
              <p><strong>Look closer.</strong> See <a className="link" href="#police">who police stop</a> and <a className="link" href="#police/force">who they use force on</a>, year by year.</p>
              <p><Out href={correctionLink({ about: 'The story of the police reform', says: TOPIC.answer, source: FORCE_DASHBOARD_URL })}>Tell us if we’re wrong</Out></p>
            </li>
          </>
        )}
        sources={(
          <>
            Sources: for force, <Out href={TWENTY_YEARS}>WVXU</Out> (2000), the <Out href={MONITOR}>court monitor</Out> (2001 and 2002), <Out href={RAND}>RAND</Out> (2004
            and 2005), the <Out href={REVIEW}>City’s review</Out> (2007 to 2016), <Out href={WVXU_FORCE}>WVXU</Out> (2017 and 2019) and
            the <Out href={FORCE_DASHBOARD_URL}>City’s dashboard</Out>, read {dayOf(FORCE_DASHBOARD_COPIED)}. <Out href={ARREST_COUNTS}>Cincinnati police</Out> for arrests.{' '}
            <Out href={STOPS_FILE}>The City’s contact cards</Out> for stops. For deaths, the <Out href={AP}>Associated Press</Out>, <Out href={FATAL}>Fatal Encounters</Out> and{' '}
            <Out href={MPV}>Mapping Police Violence</Out>. The <Out href={GREEN}>2018 review</Out>, and WVXU on <Out href={MODEL}>May 2015</Out>, <Out href={RECOMMIT}>July 2026</Out> and <Out href={OUTSIDE}>September 2026</Out>.{' '}
            <Out href={ENQUIRER}>The Enquirer</Out> and a <Out href={STUDY}>law review study</Out> for background.{' '}
            <button type="button" className="link no-print" onClick={() => setOpen(true)}>How we worked this out</button>
          </>
        )}
      />
      {open && <TopicEvidence topic={TOPIC} onClose={() => setOpen(false)} />}
    </>
  );
}
