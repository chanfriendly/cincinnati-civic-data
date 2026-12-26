/** Cincinnati's own income tax: the rate, what it comes to on your pay and at each step of the city's incomes, and what it brings in. */

import acs from '../../../public/data/neighborhood_acs.json';
import incomes from '../../../public/data/cincinnati_income_percentiles.json';
import rates from '../../../public/data/cincinnati_tax_rate_history.json';
import money from '../../../public/data/city_money.json';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { pct } from '../../facts/words';
import { fmtDay } from '../../utils/soql';
import { Columns } from '../Citywide/charts';
import Kind from './Kind';
import YourPay from './YourPay';

const [now, before] = rates.history;
const RATE = now.rate_pct;
/** The Census Bureau publishes no household income above this; it writes 250001 for "$250,000 or more". */
const CAP = 250_000;

type Step = 'p20' | 'p40' | 'p60' | 'p80' | 'p95';
const first = incomes.years[0];
const last = incomes.years[incomes.years.length - 1];
const years = (end: number) => `${end - 4} to ${end}`;
const usd = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`;
const capped = (v: number) => v > CAP;
const tax = (income: number) => (capped(income) ? `${usd(CAP * RATE / 100)} or more` : usd(income * RATE / 100));

/** The middle household is from another Census table, so it may only join the list when it covers the same years. */
const middle = acs.meta.year === last.year ? acs.city.medianHouseholdIncome : null;
const ladder = [
  { who: 'One in five makes less than', income: last.p20 },
  { who: 'Two in five make less than', income: last.p40 },
  ...(middle ? [{ who: 'Half make less than', income: middle }] : []),
  { who: 'Three in five make less than', income: last.p60 },
  { who: 'Four in five make less than', income: last.p80 },
  { who: capped(last.p95) ? 'At least one in 20 makes more than' : 'One in 20 makes more than', income: last.p95 },
];

const prices = incomes.prices as Record<string, number>;
const inflation = prices[last.year] / prices[first.year];
const steps = ([
  ['Lowest fifth, top of', 'p20'], ['Second fifth, top of', 'p40'], ['Middle fifth, top of', 'p60'],
  ['Fourth fifth, top of', 'p80'], ['Top 5%, start of', 'p95'],
] as Array<[string, Step]>).map(([label, key]) => {
  const then = first[key] * inflation;
  return { label, then, now: last[key], change: (Math.min(last[key], CAP) / then - 1) * 100 };
});
const allUp = steps.every((s) => s.change > 0);

const collected = money.years.map((y) => ({ label: String(y.year), value: y.incomeTax / 1e6 }));
const newest = money.years[money.years.length - 1];

function IncomesAndPrices() {
  if (!Number.isFinite(inflation)) return null;
  return (
    <Point title="Have incomes here kept up with prices?">
      <p>
        {allUp ? 'Yes, at every step we can measure.' : 'Not at every step.'} Prices rose {pct((inflation - 1) * 100)} between {first.year} and {last.year}.
        The first column shows the older incomes in {last.year} dollars, so the two can be compared.
      </p>
      <div className="table-scroll" style={{ marginTop: 10 }}>
        <table className="source-table record-plain count-table">
          <caption className="sr-only">Household incomes in Cincinnati then and now, in {last.year} dollars</caption>
          <thead><tr><th scope="col">Households</th><th scope="col" className="num">{first.year - 4} to {first.year}</th><th scope="col" className="num">{last.year - 4} to {last.year}</th><th scope="col" className="num">Change</th></tr></thead>
          <tbody>
            {steps.map((s) => (
              <tr key={s.label}>
                <th scope="row">{s.label}</th>
                <td className="num tnum">{usd(s.then)}</td>
                <td className="num tnum">{capped(s.now) ? `over ${usd(CAP)}` : usd(s.now)}</td>
                <td className="num tnum">{capped(s.now) && 'at least '}{s.change >= 0 ? 'up' : 'down'} {pct(Math.abs(s.change))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        A rise can mean raises, or a change in who lives here. The survey can’t say which. Prices are the national Consumer Price Index
        from the <Out href="https://www.bls.gov/cpi/">Bureau of Labor Statistics</Out>.
      </p>
    </Point>
  );
}

export default function CityIncomeTax() {
  const start = Math.round((middle ?? last.p60) / 1000) * 1000;
  return (
    <section className="topic-part">
      <h2 className="heading">What does Cincinnati’s own income tax cost you?</h2>
      <Kind is="Measured">from the City’s tax rules and its books</Kind>
      <div className="topic-split" style={{ marginTop: 18 }}>
        <div className="topic-words">
          <p>
            {RATE}% of what you earn from work, whether you make $20,000 or $2{'\u00a0'}million. Everyone 18 or older who lives or works in the city
            owes it, and there’s no break for low pay.
          </p>
          <p>
            Ohio law keeps it off Social Security, pensions, unemployment pay, interest and dividends. If you also pay income tax to another
            city where you work, Cincinnati gives you credit for it, up to {RATE}%.
          </p>
          <p>City Council can’t raise the rate alone. Ohio law sends any city income tax increase above 1% to the voters.</p>
          <p className="fine">
            From the City’s <Out href="https://www.cincinnati-oh.gov/finance/frequently-asked-questions/">income tax questions and answers</Out> and
            Ohio law on <Out href="https://codes.ohio.gov/ohio-revised-code/section-718.01">what cities can tax</Out> and <Out href="https://codes.ohio.gov/ohio-revised-code/section-718.04">how
            high they can go</Out>.
          </p>
        </div>
        <div>
          <YourPay rate={RATE} start={start} />
          {middle && <p className="fine" style={{ marginTop: 12 }}>We started with about what the middle household in Cincinnati makes. What you type stays in your browser.</p>}
        </div>
      </div>
      <div style={{ marginTop: 26 }}>
        <Point title="What does it come to at other incomes in Cincinnati?">
          <div className="table-scroll">
            <table className="source-table record-plain count-table">
              <caption className="sr-only">Cincinnati households by yearly income, and what {RATE}% comes to if all of it is from work</caption>
              <thead><tr><th scope="col">Households</th><th scope="col" className="num">Income</th><th scope="col" className="num">City tax</th></tr></thead>
              <tbody>
                {ladder.map((r) => (
                  <tr key={r.who}>
                    <th scope="row">{r.who}</th>
                    <td className="num tnum">{usd(Math.min(r.income, CAP))}</td>
                    <td className="num tnum">{tax(r.income)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            The tax is {RATE}% of income, if all of it is from work. Incomes are Census Bureau survey estimates
            for {years(last.year)}.{capped(last.p95) && ` The Bureau doesn’t publish household incomes above ${usd(CAP)}.`}
          </p>
        </Point>
        <Point title="How much does the tax bring in?">
          <p>
            {usd(newest.incomeTax / 1e6)} million in fiscal year {newest.year}, which ran from July {newest.year - 1} through June {newest.year}. The
            rate fell from {before.rate_pct}% to {RATE}% on {fmtDay(now.effective_from!)}, partway through fiscal year 2021. These are dollars of
            each year. Prices rose too.
          </p>
          <div style={{ marginTop: 16, maxWidth: '36rem' }}>
            <Columns title="City income tax collected each fiscal year, in millions of dollars" unit="Millions of dollars" rows={collected}
              fmt={(v) => Math.round(v).toLocaleString('en-US')} />
          </div>
        </Point>
        <Point title={`Why was the rate ${before.rate_pct}% before October 2020?`}>
          <p>
            The other {(before.rate_pct - RATE).toFixed(1)}% paid for Metro buses. In November 2019, city voters agreed to end it if Hamilton County
            passed a <Out href={now.context_sources![1].url}>sales tax for buses, roads and bridges</Out>. In May
            2020 <Out href={now.context_sources![2].url}>county voters did</Out>, and the city rate fell that October. WCPO
            explained <Out href={now.context_sources![0].url}>the city vote</Out>.
          </p>
          <p>
            We don’t say when {before.rate_pct}% began, because <Out href={rates.source.url}>the City’s page</Out> lists only the current rate and the one before it.
          </p>
        </Point>
        <IncomesAndPrices />
      </div>
    </section>
  );
}
