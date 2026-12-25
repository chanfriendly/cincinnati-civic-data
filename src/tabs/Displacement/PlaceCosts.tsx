/** What the two scores are made of in one neighborhood, what to do about it, and the buildings affected. */

import CivicOrgsPanel from '../../components/ui/CivicOrgsPanel';
import ErrorState from '../../components/ui/ErrorState';
import LoadingSkeleton from '../../components/ui/LoadingSkeleton';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { NEIGHBORHOODS, SMALL_POPULATION, tractShareNote } from '../../data/neighborhoods';
import { count, incomeMoney, list, pct } from '../../facts/words';
import type { CivicOrgCategory } from '../../types';
import { fmtDay, num } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import { loadBuildings, type CityCosts, type Costs, type Group, CITY, MIN_PRIOR_PERMITS } from './costs';

const legalAid = <a className="link whitespace-nowrap" href="tel:+15132419400">513-241-9400</a>;

const WORDS: Record<Group, { title: string; means: string; todo: React.ReactNode; groups: CivicOrgCategory[] }> = {
  both: {
    title: 'Residents are stretched, and money is coming in',
    means: 'Rent takes more of people’s income here, or incomes are lower, than in most neighborhoods. More money is coming in than in most. That doesn’t show that anyone is being pushed out.',
    todo: <>If you rent, keep copies of your lease, your rent receipts and any repair requests. If you get a notice, call Legal Aid right away at {legalAid}. Neighborhood housing groups often know what is planned nearby.</>,
    groups: ['housing-eviction'],
  },
  stretched: {
    title: 'Residents are stretched, but less money is coming in',
    means: 'Rent takes more of people’s income here, or incomes are lower, than in most neighborhoods. Less money is coming in than in most, so far. That can change, especially next to a neighborhood where it already has.',
    todo: 'Tenant associations and community land trusts take time to set up, so it helps to start before prices rise.',
    groups: ['housing-eviction', 'economic-development'],
  },
  money: {
    title: 'Money is coming in, and residents are less stretched than most',
    means: 'More building permits and tax breaks than in most neighborhoods. Residents have more to spare than in most. New investment can still raise rents and property taxes for people who have lived here a long time.',
    todo: <>New projects are shaped at Planning Commission hearings and community council meetings, and both are open to you. <a className="link" href="#displacement/zoning">The zoning page</a> counts permits before and after the 2024 reform.</>,
    groups: ['housing-eviction'],
  },
  neither: {
    title: 'Below the middle on both',
    means: 'Residents are less stretched than in most neighborhoods, and less money is coming in. Some people here can still face high rent or rising costs.',
    todo: 'Stay in touch with your community council, so you hear about large projects early.',
    groups: ['housing-eviction'],
  },
  unscored: {
    title: 'We can’t score this one',
    means: '',
    todo: 'Your community council may know things these records don’t show.',
    groups: ['housing-eviction'],
  },
};

/** "Up 12%" */
const moved = (v: number) => (Math.round(v) === 0 ? 'No change' : `${v > 0 ? 'Up' : 'Down'} ${Math.abs(Math.round(v))}%`);
/** "20260528000000" as "May 28, 2026" */
const compactDay = (s?: string) => (s && /^\d{8}/.test(s) ? fmtDay(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`) : 'No date');

/** The City's own capital letters, made easier to read. */
const calm = (s?: string) => (s ? s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()) : 'No address');

function Buildings({ here }: { here: Costs }) {
  const { data, error, retry } = useLoad(`buildings-${here.nb.key}`, () => loadBuildings(here.nb));
  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (!data) return <LoadingSkeleton lines={2} />;
  const homes = data.removed.reduce((s, r) => s + num(r.units_removed), 0);
  return (
    <>
      <Point title={homes ? `${count(homes)} ${homes === 1 ? 'home' : 'homes'} removed by building permits in three years` : 'No homes removed by building permits in three years'}>
        {data.removed.length > 0 && (
          <div className="table-scroll">
            <table className="source-table record-plain">
              <thead><tr><th scope="col">Address</th><th scope="col">Work described</th><th scope="col">Homes</th><th scope="col">Issued</th></tr></thead>
              <tbody>
                {data.removed.map((r, i) => (
                  <tr key={i}><th scope="row">{calm(r.address)}</th><td>{r.permit_description || 'Not described'}</td><td className="tnum">{num(r.units_removed)}</td><td className="whitespace-nowrap">{compactDay(r.issued_date)}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          Turning a two-family house into one is an example. The City’s file lists far fewer permits after mid-2025 than
          before, so recent ones may be missing.
        </p>
      </Point>
      <Point title={data.demolitions.length ? `${count(data.demolitions.length)} ${data.demolitions.length === 1 ? 'building' : 'buildings'} the City is preparing to tear down` : 'No buildings the City is preparing to tear down'}>
        {data.demolitions.length > 0 && (
          <div className="table-scroll">
            <table className="source-table record-plain">
              <thead><tr><th scope="col">Address</th><th scope="col">Where the case stands</th><th scope="col">Opened</th></tr></thead>
              <tbody>
                {data.demolitions.map((d, i) => (
                  <tr key={i}><th scope="row">{d.house ? calm(`${d.house} ${d.street}`) : `${calm(d.street)}, number unclear`}</th><td>{d.data_status_display || 'Not given'}</td><td className="whitespace-nowrap">{d.entered_date ? fmtDay(d.entered_date.slice(0, 10)) : 'No date'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p>
          These are buildings the City has condemned as unsafe. Most are empty. “Ready for Bid” means a hearing has
          declared the building a public nuisance, so the City can ask contractors for prices. They show neglect more
          than rising costs, so they aren’t part of the scores.
          {data.demolitions.length > 0 && ' The City’s list cuts some house numbers short. We fill those in from the county’s list of addresses.'}
        </p>
      </Point>
      <Point title={`Tax breaks, grants and loans in ${here.nb.name}`}>
        <p><a className="link" href={`#displacement/incentives/${here.nb.key}`}>See what the City has given to projects here</a>, from 2012 on.</p>
      </Point>
    </>
  );
}

export default function PlaceCosts({ here, city }: { here: Costs; city: CityCosts }) {
  const { nb } = here;
  const w = WORDS[here.group];
  const misfit = tractShareNote(nb, '2020');
  const shared = nb.sharedDeptLabel
    ? list(NEIGHBORHOODS.filter((m) => m.sharedDeptLabel === nb.sharedDeptLabel).map((m) => m.name)) : null;
  return (
    <>
      <div className="topic-split" style={{ marginTop: 24 }}>
        <div className="topic-words">
          <h3 className="topic-sub">{w.title}</h3>
          <p>{here.group === 'unscored' ? misfit ?? 'One of the figures the scores need is missing here.' : w.means}</p>
          {here.group !== 'unscored' && (
            <p>
              Out of 100, {nb.name} scores {here.stretched} for how stretched residents are, and {here.money} for money
              coming in. The middle neighborhood is 50.
            </p>
          )}
          <h3 className="topic-sub" style={{ marginTop: 10 }}>What you can do</h3>
          <p>{w.todo}</p>
          <p className="fine"><a className="link" href={`#neighborhoods/${nb.key}`}>Everything else about {nb.name}</a></p>
        </div>
        <div>
          <table className="source-table record-plain count-table">
            <thead><tr><th scope="col">What the scores are made of</th><th scope="col" className="num">{nb.name}</th><th scope="col" className="num">Whole city</th></tr></thead>
            <tbody>
              <tr className="count-group"><th scope="rowgroup" colSpan={3}>How stretched residents are</th></tr>
              <tr>
                <th scope="row">Renters paying 30% or more of income</th>
                <td className="num tnum">{here.rentBurden === null ? 'Not known' : pct(here.rentBurden)}</td>
                <td className="num tnum">{pct(CITY.rentBurdenRate)}</td>
              </tr>
              <tr>
                <th scope="row">Typical household income</th>
                <td className="num tnum">{here.income === null ? 'Not known' : incomeMoney(here.income)}</td>
                <td className="num tnum">{incomeMoney(CITY.medianHouseholdIncome)}</td>
              </tr>
              <tr className="count-group"><th scope="rowgroup" colSpan={3}>How much money is coming in</th></tr>
              <tr>
                <th scope="row">
                  Building permits, three years against the three before
                  <small>{count(here.permits)} up to {fmtDay(city.permitsTo)}, and {count(here.permitsBefore)} before that</small>
                </th>
                <td className="num">{here.permitChange === null ? 'Too few to say' : moved(here.permitChange)}</td>
                <td className="num">{city.permitChange === null ? 'Not known' : moved(city.permitChange)}</td>
              </tr>
              <tr>
                <th scope="row">
                  Tax breaks approved for homes, for every 1,000 residents
                  <small>{count(here.abatements)} from {fmtDay(city.breaksFrom)} to {fmtDay(city.breaksTo)}</small>
                </th>
                <td className="num tnum">{here.abatementRate === null ? 'Not known' : here.abatementRate.toFixed(1)}</td>
                <td className="num tnum">{city.abatementRate.toFixed(1)}</td>
              </tr>
            </tbody>
          </table>
          <div className="fine" style={{ display: 'grid', gap: 6 }}>
            {here.permitChange === null && <p>We compare permits only where the earlier three years had at least {MIN_PRIOR_PERMITS}.</p>}
            {shared && <p>The City’s permit records count {shared} together, so the permit figures cover both.</p>}
            {here.group === 'unscored' && misfit && <p>The renter and income figures here describe a wider area than {nb.name}.</p>}
            {nb.population2020 < SMALL_POPULATION && <p>Fewer than {count(SMALL_POPULATION)} people live here, so the survey figures can be well off.</p>}
          </div>
        </div>
      </div>
      <div style={{ marginTop: 26 }}>
        <Buildings here={here} />
      </div>
      <div className="topic-do">
        <h2>Who works on this</h2>
        <CivicOrgsPanel categories={w.groups} neighborhood={nb.key} />
      </div>
      <p className="fine" style={{ marginTop: 16 }}>
        Sources for the buildings: City of Cincinnati, <Out href="https://data.cincinnati-oh.gov/d/xedz-tk7q">Housing Unit Activity</Out> and{' '}
        <Out href="https://data.cincinnati-oh.gov/d/cncm-znd6">Code Enforcement</Out>.
      </p>
    </>
  );
}
