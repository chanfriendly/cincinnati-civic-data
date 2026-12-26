/**
 * Where the City's money comes from and where it goes, from
 * public/data/city_money.json (scripts/build_city_money.py sorts it, by the
 * City's own account codes). Finished fiscal years only.
 *
 * The general fund comes first, as $100 cut into its parts: it is the part City
 * Council has the most say over. Where it comes from, and the rest of the
 * City's money, are each a fold. Amounts are dollars spent, not dollars
 * budgeted. Police and fire often spend more than Council first approved, so
 * never call these figures "the budget".
 */

import { useState } from 'react';
import money from '../../../public/data/city_money.json';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import TallyBars, { type TallyRow } from '../../components/v2/TallyBars';
import Hundred from './Hundred';
import Kind from './Kind';

type Amounts = Record<string, number | undefined>;
type Words = Record<string, { label: string; more?: string }>;

const OUT: Words = {
  police: { label: 'Police' },
  fire: { label: 'Fire and ambulances' },
  cityHall: { label: 'City Hall offices' },
  parksRecreation: { label: 'Parks and recreation' },
  manager: { label: 'City manager’s office' },
  publicServices: { label: 'Trash, streets and City buildings' },
  callCenter: { label: '911 center' },
  inspections: { label: 'Building inspections' },
  development: { label: 'Housing and business development' },
  health: { label: 'Health department' },
  other: { label: 'Everything else' },
};
const IN: Words = {
  waterBills: { label: 'Water, sewer and stormwater bills' },
  incomeTax: { label: 'City income tax' },
  propertyTax: { label: 'Property tax' },
  insteadOfPropertyTax: { label: 'Payments in place of property tax', more: 'From property owners in special tax districts, to pay for work nearby' },
  otherTaxes: { label: 'Taxes on tickets and hotel stays' },
  governments: { label: 'Shared state taxes and grants' },
  fees: { label: 'Fees and rents', more: 'Such as ambulance rides, clinics and parking' },
  permitsFines: { label: 'Permits, licenses and fines' },
  interest: { label: 'Interest on savings' },
  railway: { label: 'Railway trust', more: 'From the sale of the Cincinnati Southern Railway' },
  other: { label: 'Everything else' },
};
const ALL_OUT: Words = {
  generalFund: { label: 'General fund', more: 'Everything in the picture above' },
  sewers: { label: 'Sewers' },
  water: { label: 'Water' },
  stormwater: { label: 'Stormwater' },
  streetsBuildings: { label: 'Streets, buildings and equipment' },
  development: { label: 'Development and housing programs' },
  debt: { label: 'Paying off debt' },
  health: { label: 'Health clinics and programs' },
  pandemicAid: { label: 'Federal pandemic aid' },
  other: { label: 'Everything else', more: 'Such as parking, golf, the convention center and the streetcar' },
};

const millions = (v: number) => Math.round(v / 1e6).toLocaleString('en-US');
const billions = (v: number) => `$${(v / 1e9).toFixed(2)} billion`;

/** Largest first, with "Everything else" always at the end. */
function rowsOf(amounts: Amounts, words: Words, show: (v: number) => Partial<TallyRow>): TallyRow[] {
  return Object.entries(amounts)
    .filter((e): e is [string, number] => (e[1] ?? 0) >= 500_000)
    .sort(([a, x], [b, y]) => Number(a === 'other') - Number(b === 'other') || y - x)
    .map(([id, value]) => ({ ...(words[id] ?? { label: id }), value, ...show(value) }));
}

const years = money.years.map((y) => y.year).reverse();

export default function CityMoney() {
  const [year, setYear] = useState(years[0]);
  const row = money.years.find((y) => y.year === year)!;
  const fund = row.generalFund, all = row.all;
  const spent: Amounts = fund.out, received: Amounts = fund.in;
  const of100 = (total: number) => (v: number) => ({ display: v / total < 0.01 ? 'under $1' : `$${Math.round((100 * v) / total)}`, note: `$${millions(v)} million` });
  const dollars = (part: number, total: number) => `$${Math.round((100 * part) / total)}`;
  const inMillions = (v: number) => ({ display: millions(v) });
  // These two notes show only in the years when they are true.
  const grants = fund.managerGrants > (spent.manager ?? 0) / 2;
  const sewerMisc = all.sewerMisc > ((all.in as Amounts).other ?? 0) / 2;
  const allInWords: Words = { ...IN, other: { ...IN.other, more: sewerMisc ? `Includes $${millions(all.sewerMisc)} million the sewer district lists only as miscellaneous` : undefined } };
  const allTop = Math.max(...Object.values(all.out as Amounts).map(Number), ...Object.values(all.in as Amounts).map(Number));

  const parts = rowsOf(spent, OUT, of100(fund.spent)).map((r) => ({ id: r.label, label: r.label, display: r.display!, note: r.note!, value: r.value, dark: r.label === OUT.police.label || r.label === OUT.fire.label }));

  return (
    <section className="topic-part">
      <h2 className="heading">Where does the City’s money go?</h2>
      <Kind is="Measured">from the City’s books</Kind>
      <div className="topic-words" style={{ marginTop: 18 }}>
        <p>
          Most of its general fund goes to police and fire: {dollars((spent.police ?? 0) + (spent.fire ?? 0), fund.spent)} of every $100 spent in fiscal
          year {year}. The general fund pays for everyday services, and it’s the money City Council has the most say over.
        </p>
        <p>
          The city income tax put in {dollars(received.incomeTax ?? 0, fund.received)} of every $100 that came in. Pay and benefits for City
          workers took {dollars(fund.pay, fund.spent)} of every $100 that went out.
        </p>
      </div>
      <div className="year-picker">
        <label htmlFor="money-year" className="picker-place">Show the fiscal year that ended in June</label>
        <select id="money-year" className="select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>
      <Hundred caption={`What each $100 from the general fund was spent on, fiscal year ${year}`} parts={parts} />
      <div className="topic-words" style={{ marginTop: 14 }}>
        <p className="fine">
          Fiscal year {year} ran from July {year - 1} through June {year}. These are dollars spent, which can differ from the budget Council approved.
          City Hall offices are Council, the mayor, law, finance, personnel, planning and technology.
          {grants && ' Most of what the city manager’s office spent was grants to outside groups.'}
          {fund.policeDetails > 5e6 && ` Police spending includes $${millions(fund.policeDetails)} million in overtime for officers hired for off-duty work. The groups that hire them pay the City back.`}
          {(year === 2022 || year === 2023) && ' That year the City used federal pandemic aid for costs the general fund usually pays, so these shares aren’t typical.'}
        </p>
      </div>
      <div style={{ marginTop: 26 }}>
        <Point title="Where does the general fund’s money come from?">
          <TallyBars titled caption={`Of every $100 that came in, fiscal year ${year}`} max={Math.max(...Object.values(received).map(Number))} rows={rowsOf(received, IN, of100(fund.received))} />
        </Point>
        <Point title="What about the rest of the City’s money?">
          <p>
            The City spent {billions(all.spent)} in all in fiscal year {year}. The general fund was {dollars(fund.spent, all.spent)} of every $100 of that.
            Most of the rest has a set purpose. Water and sewer bills, for example, run the water and sewer systems.
          </p>
          <p>Hamilton County’s commissioners approve the sewer budget, not City Council.</p>
          <div style={{ marginTop: 18 }}>
            <TallyBars titled caption={`What it was spent on, in millions of dollars, fiscal year ${year}`} max={allTop} rows={rowsOf(all.out, ALL_OUT, inMillions)} />
          </div>
          <div style={{ marginTop: 26 }}>
            <TallyBars titled caption={`Where it came from, in millions of dollars, fiscal year ${year}`} max={allTop} rows={rowsOf(all.in, allInWords, inMillions)} />
          </div>
          <p>
            Left out of these lists: ${millions(all.moved)} million moved between City funds, ${millions(all.borrowed)} million borrowed,
            and ${millions(all.betweenDepartments)} million spent by funds that City departments pay into for things like staff health insurance,
            because it’s already counted as spending by those departments.
          </p>
        </Point>
      </div>
      <p className="fine" style={{ marginTop: 16, maxWidth: '42rem' }}>
        The groups are ours, made from the City’s account codes. See every line in the City’s files
        of <Out href={money.meta.urls.spending}>spending</Out> and <Out href={money.meta.urls.revenue}>revenue</Out>.
      </p>
    </section>
  );
}
