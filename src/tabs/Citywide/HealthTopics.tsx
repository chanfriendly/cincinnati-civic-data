/** Infant deaths and overdose deaths, Hamilton County. Stroke is in StrokeTopic.tsx. */

import { C, Chip, Span } from '../../components/ui/DesignAtoms';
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
      id="infants" name="Infant deaths" area="Hamilton County"
      headline={<>The death rate for Black babies <Span color={C.brick}>more than doubled in two years</Span>.</>}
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
      limits={
        <>
          Why the rate rose. The 2025 figures are also provisional and may change. The county&rsquo;s{' '}
          <ExtLink href="https://hamiltoncountyhealth.org/hamilton-county-ohio-infant-mortality-infant-death-dashboard/">dashboard</ExtLink>{' '}
          has a neighborhood view, but hides any count below 10.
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
        In 2023 the county recorded its lowest rate for Black babies: <Chip>{rate(rate2023.black)} deaths</Chip> before
        a first birthday for every 1,000 births. In 2025 it was <Chip tone="warn">{rate(latest.black)} deaths</Chip>, the
        highest since at least 2011. The rate for all babies went from {rate(rate2023.all)} to {rate(latest.all)}.
      </p>
      <p>
        Being born too early is the leading cause. Those deaths rose from {pretermDeaths['2023']} in 2023
        to {pretermDeaths['2025']} in 2025. Deaths linked to unsafe sleep also rose.
      </p>
    </Topic>
  );
}

export function Overdoses() {
  const { years } = trends.overdose;
  const peak = years.reduce((a, b) => (b.deaths > a.deaths ? b : a));
  const latest = years[years.length - 1];
  const county = manual.overdoseCounty;
  return (
    <Topic
      id="overdoses" name="Overdose deaths" area="Hamilton County"
      headline={<>Overdose deaths <Span color={C.hill}>fell by half</Span> in three years. In 2026 they stopped falling.</>}
      chart={
        <Columns title="Overdose deaths of county residents" unit="Deaths"
          rows={years.map(y => ({ label: String(y.year), value: y.deaths }))} />
      }
      chartNote="CDC figures. The county's own counts differ, partly because the two agencies count by different rules."
      action={
        <>
          Hamilton County Public Health{' '}
          <ExtLink href="https://hamiltoncountyhealth.org/services/overdose-prevention/community-outreach-and-education/">mails free naloxone</ExtLink>,
          which can reverse an opioid overdose. In a crisis, call or text{' '}
          <a href="tel:988" className="underline underline-offset-2">988</a>.
        </>
      }
      limits={
        <>
          What caused the drop. CDC also publishes estimates for small areas, but most of them cross neighborhood or
          city lines, so they are not shown here.
        </>
      }
      source={
        <>
          CDC, <ExtLink href="https://data.cdc.gov/d/psx4-wq38">county injury and overdose deaths</ExtLink>. County
          records reported by <ExtLink href="https://www.wvxu.org/health/2026-03-25/overdose-deaths-hamilton-county-lowest-point-over-decade">WVXU</ExtLink>{' '}
          and <ExtLink href="https://www.fox19.com/2026/12/03/hamilton-county-overdose-deaths-jump-4-after-years-decline/">Fox19</ExtLink>.
        </>
      }
    >
      <p>
        CDC counted <Chip>{peak.deaths} deaths in {peak.year}</Chip> and{' '}
        <Chip tone="good">{latest.deaths} in {latest.year}</Chip>. The county&rsquo;s own records go back further: a peak
        of {county.deaths2017} in 2017 and {county.deaths2025} in 2025, the fewest since 2012.
      </p>
      <p>
        From January through September 2026, deaths were {county.changeJanToSep2026Pct}% higher than in the same months of
        2025. The county says the main drivers are fentanyl and other
        synthetic opioids, along with cocaine.
      </p>
    </Topic>
  );
}
