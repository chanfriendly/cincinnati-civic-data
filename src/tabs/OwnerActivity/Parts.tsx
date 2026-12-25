/** What the three owner pages share: links to a company's page, what a reader can do next, and what the list can't show. */

import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { count } from '../../facts/words';
import { plainCase, plainStreet } from '../../utils/address';
import { companyCase } from '../../utils/companies';
import { COUNTY_LIST } from './county';

/** The link that opens everything listed under a company's name. */
export const companyLink = (name: string) => `#displacement/owners/${encodeURIComponent(name)}`;

export const CompanyName = ({ name }: { name: string }) => <a className="link" href={companyLink(name)}>{companyCase(name)}</a>;

/** "1 property", "332 properties" */
export const properties = (n: number) => (n === 1 ? '1 property' : `${count(n)} properties`);

/** "all of them in the city", "117 of them in the city" */
export const ofThemInCity = (n: number, inCity: number) =>
  (inCity === n ? 'all of them in the city' : inCity === 0 ? 'none of them in the city' : `${count(inCity)} of them in the city`);

/** "3500 PARK CENTER DR, STE 100" as "3500 Park Center Dr, Suite 100", and "PO BOX 12788" as "PO Box 12788" */
export const mailStreet = (street: string) => plainStreet(street).replace(/\bSte\b/g, 'Suite').replace(/^Po Box\b/, 'PO Box');
/** "NEWPORT BEACH, CA" as "Newport Beach, CA" */
export const mailTown = (town: string) => town.replace(/^[^,]+/, plainCase);

export function NextSteps() {
  return (
    <section className="topic-do">
      <h2>What can you do with this?</h2>
      <div className="topic-help">
        <div>
          <h3>Something needs fixing</h3>
          <p>
            Tell the City at 311 or <a className="link whitespace-nowrap" href="tel:513-765-1212">513-765-1212</a>. A report
            can start a code enforcement case. If you rent and have a low income, the{' '}
            <Out href="https://lascinti.org/">Legal Aid Society</Out> can help for free:{' '}
            <a className="link whitespace-nowrap" href="tel:513-241-9400">513-241-9400</a>.
          </p>
        </div>
        <div>
          <h3>You want to know who is behind a company</h3>
          <p>
            Ohio’s Secretary of State has a <Out href="https://businesssearch.ohiosos.gov/">free search of businesses</Out>. It shows
            the papers a company filed and its agent, the person or firm that accepts legal papers for it.
          </p>
        </div>
        <div>
          <h3>It’s a rental</h3>
          <p>
            State law says <Out href="https://codes.ohio.gov/ohio-revised-code/section-5323.02">owners of rental homes must register</Out> with
            the county auditor. A company has to name one of its members, managers or officers, with a phone number. The auditor’s
            office <Out href="https://hcauditor.org/tax_rentalregistration.asp">publishes the list of registered rentals</Out> and
            takes questions at <a className="link whitespace-nowrap" href="tel:513-946-4099">513-946-4099</a>.
          </p>
        </div>
        <div>
          <h3>You want the neighborhood’s side of it</h3>
          <p>
            See <a className="link" href="#displacement">where rising costs could push people out</a>, how many{' '}
            <a className="link" href="#displacement/evictions">eviction cases</a> are filed, and{' '}
            <a className="link" href="#displacement/incentives">who gets the City’s tax breaks and grants</a>.
          </p>
        </div>
      </div>
    </section>
  );
}

export function ListLimits() {
  return (
    <div style={{ marginTop: 30 }}>
      <Point title="Why you won’t find people’s names here">
        <p>
          The county’s list is public, and its own website shows every owner’s name. We print only the names of companies and
          organizations, because a page that gathers everything a person owns could be used to find or harass them.
        </p>
      </Point>
      <Point title="How we tell a company from a person">
        <p>
          By words in the name, such as LLC, Inc., Church or Authority. When we aren’t sure, we treat the name as a person’s. So a few
          companies with unusual names are missing, and so are houses that a family trust or a retirement account owns.
        </p>
      </Point>
      <Point title="What the list can’t show">
        <ul>
          <li>Who is behind a company. An owner can use a separate company for every building.</li>
          <li>Who manages a building, or who collects the rent.</li>
          <li>A sale from the last few weeks or months. The county updates its public list every quarter.</li>
          <li>Whether an owner is a good landlord. Owning many buildings, or living far away, doesn’t answer that.</li>
        </ul>
      </Point>
    </div>
  );
}

/** Where the list of owners comes from. */
export const ListSource = () => (
  <>
    Hamilton County Auditor’s records of property, <Out href={COUNTY_LIST}>published by the county’s map office</Out> and updated every quarter
  </>
);
