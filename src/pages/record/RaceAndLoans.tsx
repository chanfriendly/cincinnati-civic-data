/**
 * Income, poverty, homeownership and home loans for each group, as the Census
 * and lenders report them. Every group's own figure is shown beside the city's
 * for the same group. No group is the yardstick for the others, and no color
 * says which is better.
 */

import acsFile from '../../../public/data/neighborhood_acs.json';
import loansFile from '../../../public/data/neighborhood_hmda.json';
import raceFile from '../../../public/data/neighborhood_racial_equity.json';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import type { Neighborhood } from '../../data/neighborhoods';
import { count, incomeMoney, pct, roughly } from '../../facts/words';

const GROUPS = [
  { id: 'Black', loans: 'black', name: 'Black' },
  { id: 'WhiteNH', loans: 'white', name: 'White, not Hispanic' },
  { id: 'Hispanic', loans: 'hispanic', name: 'Hispanic or Latino' },
  { id: 'Asian', loans: 'asian', name: 'Asian' },
] as const;
type Group = (typeof GROUPS)[number]['id'];

const MEASURES = [
  { file: 'medIncome', city: 'medianHouseholdIncome', name: 'Typical household income', words: incomeMoney },
  { file: 'povertyRate', city: 'povertyRate', name: 'Below the poverty line', words: pct },
  { file: 'homeownerRate', city: 'homeownerRate', name: 'Own their home', words: pct },
] as const;

type RaceRow = Record<`${(typeof MEASURES)[number]['file']}${Group}` | `pop${Group}`, number | null> & { dataYear: string };
interface Loans { approved: number; denied: number; total: number; approvalRate: number | null }
type LoanRow = Record<(typeof GROUPS)[number]['loans'], Loans> & {
  year: number; countyWhiteApprovalRate: number; countyBlackApprovalRate: number;
};

const race = raceFile as unknown as Record<string, RaceRow | undefined>;
const loans = loansFile as unknown as Record<string, LoanRow | undefined>;
const byRace = acsFile.city.byRace;
const YEARS = acsFile.meta.vintageLabel.replace(/^ACS 5-year /, '');

const TOO_FEW = 'Too few to say';

export default function RaceAndLoans({ nb }: { nb: Neighborhood }) {
  const r = race[nb.key];
  const everyone = (acsFile.neighborhoods as unknown as Record<string, { medianHouseholdIncome: number | null; povertyRate: number | null; renterShare: number | null; population: number }>)[nb.key];
  const l = loans[nb.key];
  if (!r || !everyone) return <p>The Census Bureau publishes no figures by race for {nb.name}.</p>;

  const all = {
    medIncome: [everyone.medianHouseholdIncome, acsFile.city.medianHouseholdIncome],
    povertyRate: [everyone.povertyRate, acsFile.city.povertyRate],
    homeownerRate: [everyone.renterShare === null ? null : 100 - everyone.renterShare, 100 - acsFile.city.renterShare],
  } as const;
  const both = r.medIncomeBlack !== null && r.medIncomeWhiteNH !== null;

  return (
    <>
      {both && (
        <p className="fact-say record-finding">
          The typical Black household here has an income of about {incomeMoney(r.medIncomeBlack!)} a year, and the typical
          white household about {incomeMoney(r.medIncomeWhiteNH!)}. In the city it is
          about {incomeMoney(byRace.Black.medianHouseholdIncome)} and {incomeMoney(byRace.WhiteNH.medianHouseholdIncome)}.
        </p>
      )}
      <table className="source-table record-table record-race">
        <caption className="record-caption">Income, poverty and homes, {YEARS}</caption>
        <thead>
          <tr><th scope="col">Group</th><th scope="col">People here</th>{MEASURES.map((m) => <th key={m.file} scope="col">{m.name}</th>)}</tr>
        </thead>
        <tbody>
          {GROUPS.map((g) => (
            <tr key={g.id}>
              <th scope="row">{g.name}</th>
              <td data-label="People here">About {roughly(r[`pop${g.id}`] ?? 0)}</td>
              {MEASURES.map((m) => {
                const v = r[`${m.file}${g.id}`];
                return (
                  <td key={m.file} data-label={m.name}>
                    <span className={v === null ? 'record-few' : 'record-here'}>{v === null ? TOO_FEW : m.words(v)}</span>
                    <span className="record-city"> City {m.words(byRace[g.id][m.city])}</span>
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <th scope="row">Everyone</th>
            <td data-label="People here">About {roughly(everyone.population)}</td>
            {MEASURES.map((m) => (
              <td key={m.file} data-label={m.name}>
                <span className="record-here">{all[m.file][0] === null ? TOO_FEW : m.words(all[m.file][0]!)}</span>
                <span className="record-city"> City {m.words(all[m.file][1])}</span>
              </td>
            ))}
          </tr>
        </tbody>
      </table>

      {l && (
        <table className="source-table record-table record-plain record-loans">
          <caption className="record-caption">Home loans, {l.year}: to buy, refinance or improve a home</caption>
          <thead>
            <tr><th scope="col">Applicants</th><th scope="col">Decided here</th><th scope="col">Approved here</th><th scope="col">Approved across the county</th></tr>
          </thead>
          <tbody>
            {GROUPS.map((g) => {
              const x = l[g.loans];
              const county = g.id === 'Black' ? l.countyBlackApprovalRate : g.id === 'WhiteNH' ? l.countyWhiteApprovalRate : null;
              return (
                <tr key={g.id}>
                  <th scope="row">{g.id === 'WhiteNH' ? 'White' : g.name}</th>
                  <td>{count(x.total)}</td>
                  <td>
                    <span className={x.approvalRate === null ? 'record-few' : 'record-here'}>{x.approvalRate === null ? TOO_FEW : pct(x.approvalRate)}</span>
                  </td>
                  <td>{county === null ? '' : pct(county)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <Point title="Why some say “too few to say”">
        <p>
          We show income and homeownership only where at least 100 households of a group live here, and poverty only where
          at least 250 people do. We also leave out a figure when the Census Bureau is too unsure how many of that group
          live here. A loan figure needs at least 20 applications.
        </p>
      </Point>
      <Point title="What the loan figures can’t tell you">
        <p>
          They don’t say why an application was turned down. Lenders report income and debt, but the public file leaves out
          credit scores, and we haven’t adjusted for any of it. An approval rate is loans made, out of loans made plus
          applications denied. Applications that were withdrawn or left unfinished aren’t counted.
        </p>
      </Point>
      <Point title="Who is in each group">
        <p>
          People describe themselves on the Census. Black and Asian mean that race alone, Hispanic people can be of any
          race, and “White, not Hispanic” is white alone. Lenders record race and ethnicity separately, so their “White”
          includes Hispanic applicants who are white.
        </p>
      </Point>
      <p className="source-line">
        Sources: <Out href="https://data.census.gov/">U.S. Census Bureau</Out>, American Community Survey, {YEARS}.{' '}
        <Out href="https://ffiec.cfpb.gov/data-browser/">Home Mortgage Disclosure Act records</Out>{l && `, ${l.year}`}. Survey
        figures for a small group can be well off; read them as a guide.
      </p>
    </>
  );
}
