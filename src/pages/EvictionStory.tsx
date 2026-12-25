/**
 * The fourth story: where eviction cases come from. How a story is told is in
 * story/Telling.tsx. scripts/build_eviction_addresses.py counts the addresses,
 * by hand once or twice a year. The figures on Mt. Airy's complex, lawyers and
 * race are typed in story/evictionCases.ts.
 *
 * It rests on a list the Eviction Lab publishes, whose page says "All rights
 * reserved". If the Lab objects, YEARLY_UPDATES.md says how to take the story down.
 *
 * Three things here are easy to get wrong. A case is a filing, so it doesn't say
 * who was at fault or who lost a home. A large complex has more cases partly
 * because it has more tenants. And no private landlord, address or tenant is ever
 * named: the housing authority is, because it's a public agency.
 */

import { useState } from 'react';
import { Out } from '../components/v2/Evidence';
import { TopicEvidence } from '../components/v2/TopicOpening';
import { correctionLink } from '../config/correction';
import { TOPICS } from '../data/topics';
import { decider } from '../facts/deciders';
import { count, exactRate, pct, whole } from '../facts/words';
import type { Route } from '../utils/route';
import EvictionPicture, { type Scene } from './story/EvictionPicture';
import {
  ADDRESSES, BLACK, BY_POVERTY, CITY_CASES, CITY_RATE, CITY_YEARLY, COURT, LISTED_CASES, MT_AIRY, MT_AIRY_HOMES, PERIOD, POOREST_WITHOUT_CAMPUS,
  RATES, RATE_YEARS, WINTON_HILLS, placeOf, rateOf,
} from './story/evictionCases';
import Telling, { type Step } from './story/Telling';

const TOPIC = TOPICS.find((t) => t.id === 'eviction-addresses')!;
const LAB = 'https://evictionlab.org/eviction-tracking/cincinnati-oh/';
const CENSUS = 'https://www.census.gov/programs-surveys/acs';
const HUD_PUBLIC = 'https://hudgis-hud.opendata.arcgis.com/datasets/HUD::public-housing-developments/about';
const CITY_LAWSUIT = 'https://www.cincinnati-oh.gov/cityofcincinnati/news/city-of-cincinnati-sues-rem-capital-owner-of-five-apartment-complexes-in-the-city/';
const WCPO_LIST = 'https://www.wcpo.com/news/local-news/finding-solutions/we-havent-seen-the-worst-cincinnati-eviction-filings-at-107-of-pre-covid-average';
const WCPO_COMPANY = 'https://wcpo.com/news/local-news/i-team/vinebrook-homes-ranks-first-in-hamilton-county-eviction-filings-heres-how-tenants-are-fighting-back';
const RENT_HELP = 'https://www.wvxu.org/local-news/2022-10-17/new-initiative-will-prevent-non-payment-evictions-in-cici';
const WVXU_COURT = 'https://www.wvxu.org/local-news/2025-11-19/cincinnati-eviction-prevention-report';
const BOARD = 'https://cintimha.com/about/board_of_commissioners/request_to_speak_at_meeting.php';

const hundred = (v: number) => count(Math.round(v / 100) * 100);
const [then, now] = MT_AIRY;
const fell = then.all - now.all, fellThere = then.one - now.one;
const airy = rateOf('mtairy')!, avondale = rateOf('avondale')!, rollHill = rateOf('rollhill')!;
const winton = placeOf('wintonhills'), lowest = [...WINTON_HILLS.years].sort((a, b) => a.cases - b.cases)[0], last = WINTON_HILLS.years[WINTON_HILLS.years.length - 1];
const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const inWords = (n: number) => words[n] ?? String(n);
const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

const STEPS: Step<Scene>[] = [
  {
    scene: 'map', heading: 'Where cases are most common',
    says: (
      <>
        <p>From {RATE_YEARS[0]} to {RATE_YEARS[RATE_YEARS.length - 1]} landlords filed about {hundred(CITY_YEARLY)} cases a year in the city, or {whole(CITY_RATE)} for every 100 renter households. In {RATES[0].name} it was {whole(RATES[0].rate)}. {RATES[1].name} and {RATES[2].name} come next, at {whole(RATES[1].rate)} and {whole(RATES[2].rate)}.</p>
        <p>In Hyde Park it was {exactRate(rateOf('hydepark')!.rate)}, and in Mt. Adams {whole(rateOf('mtadams')!.rate)}.</p>
        <p>One household can face more than one case in a year, so this isn’t the share of renters who were taken to court.</p>
      </>
    ),
  },
  {
    scene: 'poverty', heading: 'The poorest neighborhoods aren’t the highest',
    says: (
      <>
        <p>Where fewer than 10% of people live in poverty, landlords file about {whole(BY_POVERTY[0].rate)} cases a year for every 100 renter households. Where it’s 20% to 40%, they file {whole(BY_POVERTY[2].rate)}. But where it’s more than 40% they file {whole(BY_POVERTY[3].rate)}, or {whole(POOREST_WITHOUT_CAMPUS)} without the two neighborhoods by the university.</p>
        <p>Avondale’s poverty rate is twice Mt. Airy’s, {pct(avondale.poverty)} against {pct(airy.poverty)}. Yet Mt. Airy has about twice Avondale’s rate of cases. In Roll Hill {pct(rollHill.poverty)} of people live in poverty, and its rate is about the same as the city’s.</p>
      </>
    ),
  },
  {
    scene: 'few', heading: 'A few addresses, or many',
    says: (
      <>
        <p>The Eviction Lab at Princeton University <Out href={LAB}>lists the 100 buildings</Out> in Hamilton County with the most cases, and {ADDRESSES.length} of them are in the city. In Hartwell, {inWords(placeOf('hartwell').addresses)} of them had {pct(placeOf('hartwell').share)} of the neighborhood’s cases. In Winton Hills {inWords(winton.addresses)} had {pct(winton.share)}, and in Mt. Airy {inWords(placeOf('mtairy').addresses)} had {pct(placeOf('mtairy').share)}.</p>
        <p>Avondale is different. It had {placeOf('avondale').cases} cases, and the one address on the list had {placeOf('avondale').listed} of them. East Price Hill and Over-the-Rhine had more than 200 each, and no address on the list.</p>
        <p>Where a few addresses have most of the cases, a change by one landlord can move the number. Elsewhere it takes help that reaches tenants of many landlords.</p>
      </>
    ),
  },
  {
    scene: 'complex', heading: 'One complex can move a neighborhood',
    says: (
      <>
        <p>From {then.from} through {then.to}, <Out href={WCPO_LIST}>one complex in Mt. Airy</Out> had {then.one} cases. It has {MT_AIRY_HOMES} apartments, so that’s about one case for each. From {now.from} through {now.to} it had {now.one}.</p>
        <p>All of Mt. Airy went from {then.all} cases to {now.all}. That’s {fell} fewer, and {fellThere} of them were at the one complex.</p>
        <p>In May 2024 <Out href={CITY_LAWSUIT}>the City sued its owner</Out> over living conditions at five complexes. We don’t know whether that’s why the cases fell.</p>
      </>
    ),
  },
  {
    scene: 'public', heading: 'When the landlord is public',
    says: (
      <>
        <p>Nearly half the renters in Winton Hills live in two public housing complexes. Their landlord is the Cincinnati Metropolitan Housing Authority, a public agency. From {PERIOD.from} through {PERIOD.to} those two had {winton.listed} of the neighborhood’s {winton.cases} cases.</p>
        <p>From {WINTON_HILLS.usual.from} to {WINTON_HILLS.usual.to} Winton Hills had about {WINTON_HILLS.usual.cases} cases a year. By {lowest.year} it was down to {lowest.cases}. In {last.year} there were {last.cases} by {WINTON_HILLS.through}.</p>
        <p>In October 2022 the housing authority and United Way <Out href={RENT_HELP}>started a program</Out> that helps its tenants catch up on rent. We found nothing public that explains the rise in {last.year}.</p>
      </>
    ),
  },
  {
    scene: 'court', heading: 'Who has a lawyer',
    says: (
      <>
        <p>In eviction court {COURT.landlordsWithLawyer}% of landlords have a lawyer, and about {100 - COURT.tenantsWithLawyer}% of tenants don’t. That’s from <Out href={WVXU_COURT}>an evaluation of the City’s eviction help</Out>, published in November 2025.</p>
        <p>The City pays for some tenants to get one. Of the cases Legal Aid took on in full, {COURT.avoided}% ended without an eviction or a forced move. Those tenants may have had stronger cases to begin with, so this doesn’t show how much difference the lawyer made.</p>
        <p>The Eviction Lab estimates, from names and addresses, that {BLACK.ofFiledAgainst}% of the people taken to court in Hamilton County are Black. Of the county’s renters it’s {BLACK.ofRenters}%.</p>
      </>
    ),
  },
  {
    scene: 'check', heading: 'How sure are we?',
    says: (
      <>
        <p>The number of cases comes from the court. Where they are is less exact, because we get them by census tract and have to split the tracts that cross a neighborhood’s border.</p>
        <p>The list counts addresses, so a company with houses all over the city isn’t on it. WCPO found one like that with <Out href={WCPO_COMPANY}>1,450 cases in the county</Out> from 2018 through August 2022.</p>
        <p>Large complexes are on the list partly because they have more tenants. We don’t have the number of homes at each address, so we can’t say which landlords file more often than others.</p>
      </>
    ),
  },
];

export default function EvictionStory({ route }: { route?: Route }) {
  const [open, setOpen] = useState(false);
  const council = decider('councilHealth');
  return (
    <>
      <Telling<Scene>
        question={TOPIC.question}
        opening={(
          <>
            <p className="lead">From {PERIOD.from} through {PERIOD.to}, landlords filed about {hundred(CITY_CASES)} eviction cases in Cincinnati. About a quarter of them, {count(LISTED_CASES)}, came from {ADDRESSES.length} addresses.</p>
            <p className="fine">A case starts when a landlord asks the court to remove a tenant. It doesn’t always end with someone losing their home.</p>
          </>
        )}
        steps={STEPS} first="blocks" last="yours"
        picture={(scene, nb) => <EvictionPicture scene={scene} yours={nb} />}
        asked={route?.parts[1]}
        measure="evictions"
        missing={(name) => `Too few people rent in ${name} for a rate.`}
        also={(key) => {
          const p = placeOf(key);
          return (
            <>
              <p className="fact-more">
                {p.addresses === 0
                  ? `None of the ${ADDRESSES.length} addresses on the list is here.`
                  : `${capital(inWords(p.addresses))} of the ${ADDRESSES.length} addresses on the list ${p.addresses === 1 ? 'is' : 'are'} here. From ${PERIOD.from} through ${PERIOD.to} ${p.addresses === 1 ? 'it' : 'they'} had ${pct(p.share)} of the neighborhood’s cases.`}
              </p>
              {key === 'wintonhills' && <p className="fact-more">The rate above is for {RATE_YEARS[0]} to {RATE_YEARS[RATE_YEARS.length - 1]}. In {last.year} there were more than twice as many cases, {last.cases} by {WINTON_HILLS.through}.</p>}
            </>
          );
        }}
        next={(
          <>
            <li>
              <p><strong>Got an eviction notice?</strong> Don’t miss the court date. Call the Legal Aid Society at <a className="link whitespace-nowrap" href="tel:+15132419400">513-241-9400</a>. The court’s Help Center, at <a className="link whitespace-nowrap" href="tel:+15139465650">513-946-5650</a>, can tell you whether a lawyer will be available at your hearing.</p>
              <p><Out href="https://cincyhelpcenter.org/">The Help Center</Out></p>
            </li>
            <li>
              <p><strong>Ask the people who decide.</strong> The housing authority’s board meets on the last Tuesday of most months at 6 p.m., at 1635 Western Avenue. Ask to speak at least 48 hours ahead. For the City’s help with rent and lawyers, it’s {council.name.replace('City Council, ', 'Council’s ')}. {council.when}</p>
              <p><Out href={BOARD}>Speak to the housing authority’s board</Out></p>
              <p><Out href={council.url}>{council.urlLabel}</Out></p>
            </li>
            <li>
              <p><strong>Tell us what we missed.</strong> The form takes about two minutes, and you don’t need an account.</p>
              <p><Out href={correctionLink({ about: 'The story of where eviction cases come from', says: TOPIC.answer, source: LAB })}>Tell us if we’re wrong</Out></p>
            </li>
          </>
        )}
        sources={(
          <>
            Sources: Peter Hepburn et al., <Out href={LAB}>Eviction Tracking System: Version 3.0</Out>, Princeton University, 2026, for cases and addresses.{' '}
            <Out href={CENSUS}>U.S. Census Bureau</Out> for renter households and poverty. WCPO for <Out href={WCPO_LIST}>the list for 2023 and 2024</Out>.{' '}
            <Out href={HUD_PUBLIC}>HUD</Out> for public housing. WVXU for <Out href={WVXU_COURT}>the evaluation of the City’s eviction help</Out>, by Stout.{' '}
            <button type="button" className="link no-print" onClick={() => setOpen(true)}>How we worked this out</button>
          </>
        )}
      />
      {open && <TopicEvidence topic={TOPIC} onClose={() => setOpen(false)} />}
    </>
  );
}
