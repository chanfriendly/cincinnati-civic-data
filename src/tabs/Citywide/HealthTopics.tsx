/** Infant deaths and overdose deaths, Hamilton County. Stroke is in StrokeTopic.tsx. */

import { C } from '../../components/ui/DesignAtoms';
import trends from '../../../public/data/citywide_trends.json';
import manual from '../../../public/data/citywide_manual.json';
import Topic, { ExtLink, Phone } from './Topic';
import { Columns } from './charts';

const rate = (v: number) => v.toFixed(1);

export function InfantDeaths() {
  const { periods, rate2023, pretermDeaths } = manual.infantDeaths;
  const latest = periods[periods.length - 1];
  // Both charts use the same scale, so their columns can be compared.
  const blackMax = Math.max(...periods.map(p => p.black));
  const allMax = Math.max(...periods.map(p => p.all));
  const plot = 106;
  return (
    <Topic
      id="infants"
      chart={
        <div className="space-y-6">
          <Columns title="Black babies, deaths per 1,000 births" unit="Deaths per 1,000 births" color={C.brick} height={plot + 44}
            max={blackMax} fmt={rate} rows={periods.map(p => ({ label: p.label, value: p.black }))} />
          <Columns title="All babies, deaths per 1,000 births" unit="Deaths per 1,000 births"
            height={plot * (allMax / blackMax) + 44} max={allMax} fmt={rate} rows={periods.map(p => ({ label: p.label, value: p.all }))} />
        </div>
      }
      chartNote="The first three columns are five-year averages. 2025 is one year, and single years swing more."
      action={
        <>
          The City&rsquo;s Pregnancy Pathway Program pairs expectant mothers with a community health worker:{' '}
          <Phone number="513-352-3081" />. Cribs for Kids gives eligible families a portable crib:{' '}
          <Phone number="513-564-2229" />, option 2.
        </>
      }
      source={
        <>
          Cradle Cincinnati,{' '}
          <ExtLink href="https://static1.squarespace.com/static/6478c6aa3baafb3fbda9cc9c/t/69fcf6877a9703390a356aae/1778185863210/2025-Cradle-Cincinnati-Annual-Report_Spreads.pdf">2025 annual report</ExtLink>{' '}
          and <ExtLink href="https://www.cradlecincinnati.org/blog/2025-year-in-review-hamilton-county-maternal-amp-infant-health-outcomes">year in review</ExtLink>.
        </>
      }
    >
      <p>
        In 2023 the county recorded its lowest rate for Black babies: <b>{rate(rate2023.black)} deaths</b> before
        a first birthday for every 1,000 births. In 2025 it was <b>{rate(latest.black)} deaths</b>, the
        highest since at least 2011. The rate for all babies went from {rate(rate2023.all)} to {rate(latest.all)}.
      </p>
      <p>
        Being born too early is the leading cause. Those deaths rose from {pretermDeaths['2023']} in 2023
        to {pretermDeaths['2025']} in 2025. Deaths linked to unsafe sleep also rose.
      </p>
    </Topic>
  );
}

/** CDC's early counts, for the time after its last final year (scripts/build_citywide.py). */
const EARLY: { years: Array<{ year: number; deaths: number }>; last12Months: { through: string; deaths: number } } = trends.overdose.early;
const LATEST = 'Latest';
/** The coroner, in 2017: the counts are of people who died in the county, and not all of them lived there. */
const CORONER_ON_COUNTS = 'https://www.turnto23.com/conquering-addiction/ohio-region-sees-huge-jump-in-opioid-overdose-deaths';
/** "2026-03" as "March 2026", or some months before it. */
const month = (ym: string, back = 0) =>
  new Date(Number(ym.slice(0, 4)), Number(ym.slice(5)) - 1 - back, 15).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

export function Overdoses() {
  const { years } = trends.overdose;
  const peak = years.reduce((a, b) => (b.deaths > a.deaths ? b : a));
  const latest = years[years.length - 1];
  const early = EARLY.years[EARLY.years.length - 1];
  const { through, deaths } = EARLY.last12Months;
  const { januaryToSeptember: county, coroner } = manual.overdoseCounty;
  // Twelve months that end in December are a calendar year, which has its own column.
  const rolling = through.endsWith('-12') ? [] : [{ label: LATEST, value: deaths }];
  return (
    <Topic
      id="overdoses"
      chart={
        <Columns title="Overdose deaths of county residents" unit="Deaths"
          rows={[...years, ...EARLY.years].map(y => ({ label: String(y.year), value: y.deaths })).concat(rolling)}
          unfinished={{ ...Object.fromEntries(EARLY.years.map(y => [y.year, ''])), [LATEST]: '12 months' }} />
      }
      chartNote={
        <>
          CDC figures. The paler columns are early counts, which can still change.
          {rolling.length > 0 && ` The last one is the 12 months from ${month(through, 11)} through ${month(through)}.`}
        </>
      }
      action={
        <>
          Hamilton County Public Health{' '}
          <ExtLink href="https://hamiltoncountyhealth.org/services/overdose-prevention/community-outreach-and-education/">mails free naloxone</ExtLink>{' '}
          (Narcan), which can reverse an opioid overdose. In a crisis, call or text{' '}
          <a href="tel:988" className="underline underline-offset-2">988</a>.
        </>
      }
      source={
        <>
          CDC, <ExtLink href="https://data.cdc.gov/d/psx4-wq38">county injury and overdose deaths</ExtLink>{' '}
          and <ExtLink href="https://data.cdc.gov/d/gb4e-yj24">early overdose counts by county</ExtLink>. Hamilton County Public
          Health, <ExtLink href="https://hamiltoncountyhealth.org/monthly-fatal-overdose-report/">fatal overdose dashboard</ExtLink>.
          The coroner&rsquo;s counts are from <ExtLink href="https://www.wvxu.org/health/2026-03-25/overdose-deaths-hamilton-county-lowest-point-over-decade">WVXU</ExtLink>,
          and the drugs involved from <ExtLink href="https://www.fox19.com/2026/12/03/hamilton-county-overdose-deaths-jump-4-after-years-decline/">Fox19</ExtLink>.
        </>
      }
    >
      <p>
        CDC counted <b>{peak.deaths} deaths in {peak.year}</b> and <b>{latest.deaths} in {latest.year}</b>.
        {early && <> Its early count for {early.year} is <b>{early.deaths}</b>.</>}
      </p>
      <p>
        In {county.year} the drop stopped. The county recorded {county.deaths} deaths from January through September,
        and {county.yearBefore} in the same months of {county.year - 1}. It says the main drivers are fentanyl and other
        synthetic opioids, along with cocaine.
      </p>
      <p className="fine">
        The county coroner&rsquo;s counts are higher, partly because they
        include <ExtLink href={CORONER_ON_COUNTS}>people who lived elsewhere</ExtLink> and died here: {coroner['2017']} at the peak in 2017, {coroner['2024']} in 2024 and {coroner['2025']} in 2025.
      </p>
    </Topic>
  );
}
