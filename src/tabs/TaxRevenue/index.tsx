/**
 * "Who feels local taxes most?" (#tax): what a model of Ohio's taxes says about
 * who pays, Cincinnati's own income tax, and what the City does with its money.
 *
 * Every figure comes from a file in public/data, so nothing here waits on a
 * City server. Never add an earlier tax rate without a primary source.
 */

import { Out } from '../../components/v2/Evidence';
import TopicPage from '../../components/v2/TopicPage';
import { topicAt } from '../../data/topics';
import { DECIDERS } from '../../facts/deciders';
import CityIncomeTax from './CityIncomeTax';
import CityMoney from './CityMoney';
import WhoPays from './WhoPays';

export default function TaxRevenue() {
  return (
    <TopicPage topic={topicAt('tax')!}>
      <WhoPays />
      <CityIncomeTax />
      <CityMoney />

      {/* Dates are for a budget that is done, from its calendar and the vote. Never work out the next ones from them. */}
      <section className="topic-part">
        <h2 className="heading">When can you weigh in on the budget?</h2>
        <div className="topic-words" style={{ marginTop: 14 }}>
          <p>
            In spring. The City’s budget year starts every July 1. For the one that began in July 2026, the City held public hearings on March 4,
            11 and 16, April 13 and June 1, and City Council voted on June 17.
          </p>
          <p>
            The City posts new dates on its <Out href="https://www.cincinnati-oh.gov/budget/budget-engagement/">budget engagement page</Out>.
            Council’s hearings are on the <Out href={DECIDERS.councilBudget.url}>Council calendar</Out>.
          </p>
        </div>
      </section>

      <section className="topic-aside">
        <h2 className="heading">Questions we couldn’t answer</h2>
        <p>
          What people pay in property tax, by neighborhood. The rate is the same across nearly all of the city, so bills depend on what a home is
          worth and on any tax breaks.
        </p>
        <p>
          How tax breaks change what property owners pay. <a className="link" href="#displacement/incentives">The tax breaks and grants
          page</a> shows who got them.
        </p>
        <p>What the top 1% make in Cincinnati. Public Census tables don’t go that high.</p>
        <p>City spending by neighborhood. The City’s files don’t say where the money was spent.</p>
      </section>

      <p className="sources" style={{ marginTop: 'clamp(28px, 3vw, 44px)' }}>
        Sources: Institute on Taxation and Economic Policy, Who Pays?, 7th edition; City of Cincinnati, income tax rules, expenses by object
        code and revenue; Ohio Revised Code, chapter 718; U.S. Census Bureau, American Community Survey, tables B19080 and B19013; Bureau of Labor
        Statistics, Consumer Price Index; City of Cincinnati, Recommended FY 2027 Budget Update, for the budget calendar.
      </p>
    </TopicPage>
  );
}
