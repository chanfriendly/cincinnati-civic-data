/**
 * Which taxes fall hardest on low earners: ITEP's model of Ohio's state and
 * local taxes, saved in public/data/itep_ohio_incidence.json.
 *
 * This is modeled, for the whole state. Keep the limits visible under the
 * chart; they are not a footnote (CLAUDE.md, "Measured vs modeled").
 */

import itep from '../../../public/data/itep_ohio_incidence.json';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import TallyBars from '../../components/v2/TallyBars';
import Kind from './Kind';

const groups = itep.groups;
const lowest = groups[0];
const top = groups[groups.length - 1];
const one = (v: number) => `${v.toFixed(1)}%`;

export default function WhoPays() {
  return (
    <section>
      <h2 className="heading">Why do the lowest earners pay a bigger share?</h2>
      <Kind is="Modeled">for all of Ohio, not counted in Cincinnati</Kind>
      <div className="topic-split split-limits" style={{ marginTop: 18 }}>
        <div className="topic-words">
          <p>
            Mostly because of sales tax. It takes {one(lowest.sales_pct)} of income from the lowest-earning fifth of Ohio households
            and {one(top.sales_pct)} from the top 1%. Sales tax falls on what people spend, and people with less money spend more of it.
          </p>
          <p>
            Property tax leans the same way: {one(lowest.property_pct)} and {one(top.property_pct)}. Income tax leans the
            other way: {one(lowest.income_pct)} and {one(top.income_pct)}.
          </p>
        </div>
        <TallyBars titled caption="Share of income paid in state and local taxes in Ohio, by yearly household income"
          rows={groups.map((g) => ({
            label: g.income_range, value: g.effective_tax_rate_pct, display: one(g.effective_tax_rate_pct),
            note: g.label.charAt(0).toLowerCase() + g.label.slice(1),
          }))} />
        <div className="topic-words">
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
            Economists disagree on how much they do.
          </p>
        </div>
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
  );
}
