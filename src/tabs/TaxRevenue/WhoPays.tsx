/**
 * The page's answer: who gives up the largest share of their income to state
 * and local taxes, and why. From ITEP's model of Ohio's taxes, saved in
 * public/data/itep_ohio_incidence.json.
 *
 * This is modeled, for the whole state. Keep the label and the limits visible
 * beside the pictures; they are not a footnote (CLAUDE.md, "Measured vs modeled").
 */

import itep from '../../../public/data/itep_ohio_incidence.json';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { EachKind, EveryGroup, dollars, lowest, top } from './Coins';
import Kind from './Kind';

const groups = itep.groups;
const one = (v: number) => `${v.toFixed(1)}%`;
/** What the average household in a group pays in a year: our multiplication, from the Institute's average income and share. */
const paid = (g: (typeof groups)[number]) => {
  const v = (g.avg_income * g.effective_tax_rate_pct) / 100, to = v < 10_000 ? 100 : 1000;
  return `$${(Math.round(v / to) * to).toLocaleString('en-US')}`;
};

export default function WhoPays() {
  return (
    <>
      <section aria-labelledby="tax-hundred">
        <h2 id="tax-hundred" className="label coins-title">Out of every $100 a household makes, what goes to state and local taxes</h2>
        <EveryGroup />
        <Kind is="Modeled">for all of Ohio, not counted in Cincinnati. Each coin is $1.</Kind>
        <div className="topic-words" style={{ marginTop: 18 }}>
          <p>
            The share falls at every step up in income. In dollars it goes the other way. The average household in the top 1% pays
            about {paid(top)} a year, and the average one in the lowest fifth about {paid(lowest)}.
          </p>
        </div>
      </section>

      <section className="topic-part">
        <h2 className="heading">Why do the lowest earners pay a bigger share?</h2>
        <Kind is="Modeled">for all of Ohio, out of every $100 of income</Kind>
        <div className="topic-split" style={{ marginTop: 18 }}>
          <div className="topic-words">
            <p>
              Mostly because of sales tax. It takes {dollars(lowest.sales_pct)} of every $100 from the lowest-earning fifth
              and {dollars(top.sales_pct)} from the top 1%. It falls on what people spend, and people with less money spend more of it.
            </p>
            <p>Property tax leans the same way. Income tax leans the other way, but not by enough to make up for the other two.</p>
          </div>
          <EachKind />
        </div>
        <div className="topic-split" style={{ marginTop: 'clamp(26px, 3vw, 40px)' }}>
          <div>
            <h3 className="topic-sub">What this can’t tell you</h3>
            <ul className="limits">
              <li>What any one household in Cincinnati pays. City income taxes and sales taxes differ from place to place in Ohio.</li>
              <li>The effect of federal taxes, which take a larger share from high earners.</li>
              <li>What people get back in benefits, such as food assistance and federal tax credits.</li>
              <li>The effect of Ohio’s flat 2.75% income tax. It began in 2026 and ended the higher rate on income above $100,000. These figures are from before it.</li>
            </ul>
          </div>
          <p className="fine">
            From the Institute on Taxation and Economic Policy’s <Out href={itep.source.url}>Who Pays? report on Ohio</Out>: 2024 tax law, at
            2023 incomes. It leaves out seniors, and it assumes landlords pass part of their property tax on in rent.
          </p>
        </div>
        <div style={{ marginTop: 26 }}>
          <Point title="Each kind of tax, at each income level">
            <div className="table-scroll">
              <table className="source-table record-plain count-table">
                <caption className="sr-only">Share of income paid in each kind of state and local tax in Ohio, by yearly household income</caption>
                <thead><tr><th scope="col">Household income</th><th scope="col" className="num">Sales</th><th scope="col" className="num">Property</th><th scope="col" className="num">Income</th><th scope="col" className="num">All</th></tr></thead>
                <tbody>
                  {groups.map((g) => (
                    <tr key={g.id}>
                      <th scope="row">{g.income_range}</th>
                      <td className="num tnum">{one(g.sales_pct)}</td>
                      <td className="num tnum">{one(g.property_pct)}</td>
                      <td className="num tnum">{one(g.income_pct)}</td>
                      <td className="num tnum"><b>{one(g.effective_tax_rate_pct)}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Sales includes the taxes on gas, tobacco and alcohol. The columns don’t quite add up to the last one, because of rounding and a few small taxes. If you need a
              number to quote, quote the Institute, not this site.
            </p>
          </Point>
        </div>
      </section>
    </>
  );
}
