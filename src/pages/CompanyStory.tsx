/**
 * The third story: who owns the city's houses. How a story is told is in
 * story/Telling.tsx, and what the figures count is at the top of
 * scripts/build_company_houses.py, which runs every month. The figures from
 * outside (the Cleveland Fed, the Port, the City's rental inspections, the
 * federal law) are typed here and in story/companyHouses.ts.
 *
 * Three things here are easy to get wrong. An address that gets the bills isn't
 * the same as an owner. A City case doesn't prove a fault: it can start with a
 * complaint, or with an inspector who looks at every building in an area. And the
 * county's list keeps only each house's latest sale, so it can't say whether
 * companies own more now than before.
 */

import React, { useState } from 'react';
import { Out } from '../components/v2/Evidence';
import { TopicEvidence } from '../components/v2/TopicOpening';
import { correctionLink } from '../config/correction';
import { CITIES, CITIES_READ, NATION } from '../data/housesElsewhere';
import { TOPICS } from '../data/topics';
import { count, list, pct } from '../facts/words';
import type { Route } from '../utils/route';
import CompanyPicture, { ADDRESSES, type Scene } from './story/CompanyPicture';
import Telling, { type Step } from './story/Telling';
import {
  AS_OF, BANDS, BY_SIZE, CAMPUS, CASES, CHEAPEST, FIFTY_OR_MORE, INSPECTED, IN_CINCINNATI, IN_OHIO, LARGEST, LAW_AT,
  MAY_LIVE_THERE, OF_100, OVER_LAW, PLACES, PURCHASES, RANKED, TYPICAL_VALUE, shareIn,
} from './story/companyHouses';

const TOPIC = TOPICS.find((t) => t.id === 'company-houses')!;
const COUNTY_LIST = 'https://www.arcgis.com/home/item.html?id=b9c115e7b74a44fd95b951905101cdb2';
const CITY_CASES = 'https://data.cincinnati-oh.gov/d/cncm-znd6';
const INSPECTIONS = 'https://www.cincinnati-oh.gov/buildings/property-maintenance-code-enforcement/residential-rental-inspection/';
const FED_BUYING = 'https://www.clevelandfed.org/publications/cd-reports/2025/20250904-investor-owned-home-trends-from-select-counties-in-oh-and-pa';
const FED_OWNERS = 'https://www.clevelandfed.org/publications/cd-reports/2026/20261015-tracking-property-investor-patterns';
const FEDERAL_LAW = 'https://uscode.house.gov/us/usc/119-124/t42/s19521/';
const WVXU_PORT = 'https://www.wvxu.org/local-news/2026-04-14/port-homes-investor-raineth-housing';

const thousands = (v: number) => `$${(Math.round(v / 1000) * 1000).toLocaleString('en-US')}`;
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const dearest = BANDS[BANDS.length - 1];
const { litter, building } = CASES;
const place = (key: string) => PLACES[key].name;
/** The highest after the two by the university, of those with at least 1,000 houses. */
const larger = RANKED.filter((k) => !CAMPUS.includes(k) && PLACES[k].houses >= 1000).slice(0, 2);
const lowest = RANKED.slice(-2);
const byNumber = [...RANKED].sort((a, b) => PLACES[b].company - PLACES[a].company).slice(0, 3);
const here = CITIES.findIndex((c) => c.id === 'cincinnati');
const named = (c: (typeof CITIES)[number]) => <React.Fragment key={c.id}>{c.name}, at {pct(c.share)}</React.Fragment>;
const words = ['no', 'one', 'two', 'three', 'four', 'five'];

const STEPS: Step<Scene>[] = [
  {
    scene: 'value', heading: 'Mostly the cheaper houses',
    says: (
      <>
        <p>Companies and organizations own {pct(BANDS[0].share)} of the houses the county values at less than $50,000. The share falls with every step up in price. A typical house of theirs is worth {thousands(TYPICAL_VALUE.company)}. A typical one with its owner living in it is worth {thousands(TYPICAL_VALUE.livesThere)}.</p>
        <p>The number of homes matters too. They own {pct(BY_SIZE[0])} of one-family houses, {pct(BY_SIZE[1])} of two-family houses and {pct(BY_SIZE[2])} of three-family houses.</p>
        <p>The list shows who owns a house. It doesn’t show who lives there, what they pay, or whether it’s empty.</p>
      </>
    ),
  },
  {
    scene: 'cities', heading: 'Is that a lot?',
    says: (
      <>
        <p>It’s more than in the country as a whole. Two data companies, <Out href={NATION.counts[0].url}>{NATION.counts[0].name}</Out> and <Out href={NATION.counts[1].url}>{NATION.counts[1].name}</Out>, each put the national share of one-family houses at about {NATION.share}%. Here it’s {pct(CITIES[here].share)}.</p>
        <p>Next to other large cities, Cincinnati is toward the high end. We counted one-family houses in eight others the same way. It comes after {CITIES.slice(0, here).map(named).reduce((a, b) => <>{a}, and {b}</>)}. It’s above {list(CITIES.slice(here + 1).map((c) => c.name))}, which is the lowest at {pct(CITIES[CITIES.length - 1].share)}.</p>
        <p>One of the national counts leaves out owners we include, such as churches and public agencies. That doesn’t explain the gap. Counting only names with a word such as LLC or INC, Cincinnati’s share is still {pct(CITIES[here].business)}.</p>
      </>
    ),
  },
  {
    scene: 'map', heading: 'Where they are',
    says: (
      <>
        <p>The two highest are next to the University of Cincinnati: {place(RANKED[0])}, at {pct(shareIn(RANKED[0])!)}, and {place(RANKED[1])}, at {pct(shareIn(RANKED[1])!)}. Of the other neighborhoods with at least 1,000 houses, {place(larger[0])} is highest, at {pct(shareIn(larger[0])!)}, and {place(larger[1])} next, at {pct(shareIn(larger[1])!)}.</p>
        <p>By number, {place(byNumber[0])} has the most, {count(PLACES[byNumber[0]].company)}. {place(byNumber[1])} has {count(PLACES[byNumber[1]].company)} and {place(byNumber[2])} {count(PLACES[byNumber[2]].company)}.</p>
        <p>In {list(lowest.map(place))} it’s about {pct(shareIn(lowest[0])!)}.</p>
      </>
    ),
  },
  {
    scene: 'owners', heading: 'How large the owners are',
    says: (
      <>
        <p>Each circle is an address that gets the tax bills for companies’ houses. The larger the circle, the more of the city’s houses it has. There are {count(ADDRESSES.all)} addresses, and {count(ADDRESSES.one)} of them have just one house.</p>
        <p>At the other end, {ADDRESSES.large} addresses have 50 or more. Together that’s {pct(FIFTY_OR_MORE.share)} of companies’ houses. The largest has {LARGEST}.</p>
        <p>For {pct(IN_CINCINNATI)} of all companies’ houses the bills go to a Cincinnati address, which many suburbs have too. For {pct(IN_OHIO)} they stay in Ohio.</p>
        <p>One owner can use several addresses, and some own many more houses outside the city. The Federal Reserve Bank of Cleveland <Out href={FED_OWNERS}>counted across seven large counties</Out>. It found that owners of 100 or more had 22% of the investors’ single-family houses in Hamilton County.</p>
      </>
    ),
  },
  {
    scene: 'cases', heading: 'What the City gets called about',
    says: (
      <>
        <p>In three years, the City had a complaint about trash or tall grass at {pct(litter.all.company)} of the houses a company owned all that time. Where the owner lives in the house it was {pct(litter.all.livesThere)}. For building code cases it was {pct(building.all.company)} and {pct(building.all.livesThere)}.</p>
        <p>Part of that comes from which houses they are. Beside houses of about the same value and size in the same neighborhood, the gap is smaller: {pct(litter.alike.company)} against {pct(litter.alike.livesThere)} for trash and tall grass, and {pct(building.alike.company)} against {pct(building.alike.livesThere)} for the building code.</p>
        <p>Houses that belong to a person with another address are in between. A case can start with a complaint, or with an inspector looking at every building in an area. It doesn’t prove that an owner did anything wrong.</p>
      </>
    ),
  },
  {
    scene: 'market', heading: 'Are companies buying more?',
    says: (
      <>
        <p>Yes. <Out href={FED_BUYING}>The Cleveland Fed found</Out> that investors made {PURCHASES[0].share}% of house purchases in {PURCHASES[0].year} and {PURCHASES[2].share}% in {PURCHASES[2].year}, across seven counties that include Hamilton. The share of houses that investors own has grown much more slowly, partly because many of those sales are from one investor to another. In Hamilton County <Out href={FED_OWNERS}>it rose</Out> about 0.2 percentage points a year from 2018 to 2025.</p>
        <p>From January 7, 2027, <Out href={FEDERAL_LAW}>a federal law</Out> keeps investors with {LAW_AT} or more one- and two-family homes from buying others, with wide exceptions. They can still buy new houses, houses that need major repairs, houses from each other and, until January 2029, houses from smaller investors. They can keep what they have. On the county’s list, {words[OVER_LAW] ?? OVER_LAW} address{OVER_LAW === 1 ? ' has' : 'es have'} that many in the city. The law counts houses anywhere, so it can cover others too.</p>
        <p>Some houses are going the other way. In 2022 the Port, a public development agency, bought 194 rentals from an out-of-town owner, to sell to people who would live in them. By April 2026 <Out href={WVXU_PORT}>it had sold 79</Out>.</p>
      </>
    ),
  },
  {
    scene: 'check', heading: 'How sure are we?',
    says: (
      <>
        <p>A company here is a name with a word such as LLC, INC or CHURCH in it. When a name is unclear we count a person, so these shares are a little low if anything. In about {pct(MAY_LIVE_THERE)} of companies’ houses the owner may live there after all: the bills come to the house, or the county gives the credit for living in it.</p>
        <p>The pattern isn’t only houses for students. Without {place(CAMPUS[0])} and {place(CAMPUS[1])}, the share still falls from {pct(BANDS[0].away)} of the cheapest houses to {pct(dearest.away)} of the most expensive.</p>
        <p>The value is the county’s estimate. A house in poor shape gets a lower one, so a low value can come after a company buys as well as before.</p>
      </>
    ),
  },
];

export default function CompanyStory({ route }: { route?: Route }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Telling<Scene>
        question={TOPIC.question}
        opening={(
          <>
            <p className="lead">Of every 100 houses in Cincinnati, {OF_100.livesThere} belong to someone who lives there and {OF_100.company} to a company or an organization. Where the house is worth less than $100,000, companies own {Math.round(CHEAPEST)} of every 100. Where it’s worth $500,000 or more, they own {Math.round(dearest.share)}.</p>
            <p className="fine">A house here is a building with one, two or three homes. These are the county’s records from {day(AS_OF)}.</p>
          </>
        )}
        steps={STEPS} first="hundred" last="yours"
        picture={(scene, nb) => <CompanyPicture scene={scene} yours={nb} />}
        asked={route?.parts[1]}
        measure="companyHouses"
        also={(key) => (INSPECTED.includes(key)
          ? <p className="fact-more">This is one of seven neighborhoods in the City’s <Out href={INSPECTIONS}>rental inspection program</Out>. An owner here with unresolved violations or unpaid property taxes has to get a certificate and let an inspector in.</p>
          : null)}
        next={(
          <>
            <li>
              <p><strong>Look up a building.</strong> See who the county lists as its owner, and what else that company owns.</p>
              <p><a className="link" href="#displacement/owners">Who owns a building</a></p>
            </li>
            <li>
              <p><strong>Report a problem.</strong> Call 311 or <a className="link whitespace-nowrap" href="tel:513-765-1212">513-765-1212</a>, and an inspector looks into it. In {list(INSPECTED.map(place))}, rentals whose owners have unresolved violations also need a certificate. City Council decides which neighborhoods. It added the last four in December 2023.</p>
              <p><Out href={INSPECTIONS}>The City’s rental inspections</Out></p>
            </li>
            <li>
              <p><strong>Tell us what we missed.</strong> The form takes about two minutes, and you don’t need an account.</p>
              <p><Out href={correctionLink({ about: 'The story of who owns the city’s houses', says: TOPIC.answer, source: COUNTY_LIST })}>Tell us if we’re wrong</Out></p>
            </li>
          </>
        )}
        sources={(
          <>
            Sources: <Out href={COUNTY_LIST}>Hamilton County Auditor’s records</Out>, published by CAGIS. City of Cincinnati for <Out href={CITY_CASES}>code enforcement cases</Out>.{' '}
            Each city’s own property list, read {day(CITIES_READ)}: {CITIES.filter((c) => c.id !== 'cincinnati').map((c, i) => <React.Fragment key={c.id}>{i > 0 && ', '}<Out href={c.url}>{c.name}</Out></React.Fragment>)}.{' '}
            Federal Reserve Bank of Cleveland for <Out href={FED_BUYING}>purchases</Out> and <Out href={FED_OWNERS}>the size of owners</Out>.{' '}
            <Out href={FEDERAL_LAW}>42 U.S.C. 19521</Out> for the federal law. WVXU for <Out href={WVXU_PORT}>the Port</Out>.{' '}
            <button type="button" className="link no-print" onClick={() => setOpen(true)}>How we worked this out</button>
          </>
        )}
      />
      {open && <TopicEvidence topic={TOPIC} onClose={() => setOpen(false)} />}
    </>
  );
}
