/**
 * "Who gets the City's tax breaks and grants?" (#displacement/incentives, or
 * #displacement/incentives/westend to open on one neighborhood).
 *
 * Data: Commercial Economic Incentives (m76i-p5p9). The City's file repeats an
 * incentive, value and all, on every parcel it covers, so each one is counted
 * once by project number. Organizations are listed as the City wrote them;
 * spellings that differ only in case, punctuation or added initials are put
 * together, and nothing else is assumed about who is behind a company.
 */

import { useMemo, useState } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import LoadingSkeleton from '../../components/ui/LoadingSkeleton';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import TallyBars from '../../components/v2/TallyBars';
import { NEIGHBORHOODS, getNeighborhood, type Neighborhood } from '../../data/neighborhoods';
import { count, list } from '../../facts/words';
import type { Route } from '../../utils/route';
import { fmtDay } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import { KINDS, OTHER, calm, loadIncentives, money, orgKey, type Incentive } from './incentiveFile';

interface Org { name: string; total: number; loans: number; projects: number; places: string }

function byOrganization(incentives: Incentive[]): Org[] {
  const groups = new Map<string, Incentive[]>();
  for (const inc of incentives) {
    if (!inc.org || inc.value <= 0) continue;
    const k = orgKey(inc.org);
    groups.set(k, [...(groups.get(k) ?? []), inc]);
  }
  return [...groups.values()].map((l) => {
    const spellings = new Map<string, number>();
    for (const inc of l) spellings.set(inc.org, (spellings.get(inc.org) ?? 0) + 1);
    return {
      name: [...spellings].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0][0],
      total: l.reduce((s, i) => s + i.value, 0),
      loans: l.filter((i) => i.kind === 'Loans').reduce((s, i) => s + i.value, 0),
      projects: new Set(l.map((i) => i.project.toUpperCase())).size,
      places: list([...new Set(l.flatMap((i) => i.places))].map((k) => getNeighborhood(k)?.name ?? k).sort()),
    };
  }).sort((a, b) => b.total - a.total);
}

const SHOWN = 12;

function WholeCity({ all }: { all: Incentive[] }) {
  const [more, setMore] = useState(false);
  const orgs = useMemo(() => byOrganization(all), [all]);
  const total = all.reduce((s, i) => s + i.value, 0);
  const byPlace = useMemo(() => {
    const m = new Map<string, number>();
    // An incentive on a line between two neighborhoods is split evenly, so nothing is counted twice.
    for (const i of all) for (const k of i.places) m.set(k, (m.get(k) ?? 0) + i.value / i.places.length);
    return [...m].sort((a, b) => b[1] - a[1]).slice(0, 6);
  }, [all]);
  const shown = more ? orgs.slice(0, 50) : orgs.slice(0, SHOWN);
  return (
    <>
      <div className="topic-split" style={{ marginTop: 20 }}>
        <div className="topic-words">
          <p>
            Ten organizations got {Math.round((100 * orgs.slice(0, 10).reduce((s, o) => s + o.total, 0)) / total)}% of the total.
          </p>
          <p>
            Projects in {getNeighborhood(byPlace[0][0])?.name} got about {Math.round((100 * byPlace[0][1]) / total)}% of it, more
            than any other neighborhood.
          </p>
          <p className="fine">
            The list includes employers, nonprofits and public agencies as well as developers. The amounts are what the City
            expected each deal to be worth when it was approved.
          </p>
        </div>
        <div>
          <p className="label" style={{ color: 'var(--muted)', marginBottom: 6 }}>Millions of dollars, by neighborhood</p>
          <TallyBars caption="Estimated value of City incentives by neighborhood, in millions of dollars" rows={byPlace.map(([k, v]) => ({ label: getNeighborhood(k)?.name ?? k, value: v / 1e6 }))} />
        </div>
      </div>
      <h3 className="topic-sub" style={{ marginTop: 34 }}>Who got the most</h3>
      <div className="table-scroll" style={{ marginTop: 8 }}>
        <table className="source-table record-plain count-table">
          <thead><tr><th scope="col">Organization, as the City wrote it</th><th scope="col">Where</th><th scope="col" className="num">Projects</th><th scope="col" className="num">Estimated value</th></tr></thead>
          <tbody>
            {shown.map((o) => (
              <tr key={o.name}>
                <th scope="row">{calm(o.name)}</th>
                <td>{o.places || 'Not given'}</td>
                <td className="num tnum">{o.projects}</td>
                <td className="num">{money(o.total)}{o.loans > 0 && <small>{o.loans >= o.total ? 'all of it loans' : `${money(o.loans)} of it loans`}</small>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p><button type="button" className="link" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show the top 50 of ${count(orgs.length)}`}</button></p>
    </>
  );
}

function OnePlace({ all, nb }: { all: Incentive[]; nb: Neighborhood }) {
  const here = all.filter((i) => i.places.includes(nb.key)).sort((a, b) => (b.approved ?? '').localeCompare(a.approved ?? ''));
  if (!here.length) return <p className="topic-words" style={{ marginTop: 20 }}>The City’s file lists none in {nb.name}.</p>;
  const total = here.reduce((s, i) => s + i.value, 0);
  return (
    <>
      <div className="topic-words" style={{ marginTop: 20 }}>
        <p>
          {here.length === 1 ? 'One deal' : `${count(here.length)} deals`} in {nb.name}, worth about {money(total)} when the
          City approved {here.length === 1 ? 'it' : 'them'}.
        </p>
      </div>
      <div className="table-scroll" style={{ marginTop: 14 }}>
        <table className="source-table record-plain count-table" style={{ maxWidth: '72rem' }}>
          <thead><tr><th scope="col">Organization, as the City wrote it</th><th scope="col">Project</th><th scope="col">What it got</th><th scope="col" className="num">Estimated value</th><th scope="col">Approved</th></tr></thead>
          <tbody>
            {here.map((i) => (
              <tr key={i.id}>
                <th scope="row">{i.org ? calm(i.org) : 'Not given'}</th>
                <td>{i.project ? calm(i.project) : 'Not given'}</td>
                <td>{i.kind}</td>
                <td className="num">{i.value > 0 ? money(i.value) : 'Not given'}</td>
                <td className="whitespace-nowrap">{i.approved ? fmtDay(i.approved) : 'No date'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Incentives({ route }: { route: Route }) {
  const { data, error, retry } = useLoad('incentives', loadIncentives);
  const [key, setKey] = useState(getNeighborhood(route.parts[1] ?? '')?.key ?? '');
  const nb = getNeighborhood(key);
  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (!data) return <LoadingSkeleton lines={8} />;

  const byKind = [...KINDS.map((k) => k.label), OTHER].map((label) => ({
    label, value: data.filter((i) => i.kind === label).reduce((s, i) => s + i.value, 0) / 1e6,
  })).sort((a, b) => b.value - a.value);

  return (
    <>
      <section>
        <label htmlFor="inc-neighborhood" className="picker-place">Show deals in</label>
        <select id="inc-neighborhood" className="select" style={{ maxWidth: 420 }} value={key} onChange={(e) => setKey(e.target.value)}>
          <option value="">The whole city</option>
          {NEIGHBORHOODS.map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}
        </select>
        {nb ? <OnePlace all={data} nb={nb} /> : <WholeCity all={data} />}
      </section>

      <section className="topic-part">
        <h2 className="heading">What kinds of help are these?</h2>
        <div className="topic-split">
          <div className="topic-words">
            {KINDS.map((k) => (
              <p key={k.label} className="kind"><strong>{k.label}.</strong> {k.means}</p>
            ))}
          </div>
          <div>
            <p className="label" style={{ color: 'var(--muted)', marginBottom: 6 }}>Millions of dollars across the city</p>
            <TallyBars caption="Estimated value of City incentives by kind, in millions of dollars" rows={byKind} />
          </div>
        </div>
      </section>

      <section className="topic-do">
        <h2>Have a say before a deal is approved</h2>
        <p>
          Council’s Housing &amp; Growth Committee handles development deals and incentives. You can speak at the citizens’
          forum before each full Council meeting, usually Wednesdays at 1:30 PM. <Out href="https://cincinnatioh.legistar.com/Calendar.aspx">Council’s calendar</Out> has the agendas.
        </p>
      </section>

      <div style={{ marginTop: 30 }}>
        <Point title="How we count them">
          <ul>
            <li>The City’s file repeats a deal on every parcel it covers. We count each one once, by project number.</li>
            <li>We put two spellings together only when they differ in capital letters, punctuation or added initials. One organization can still appear more than once, or behind several companies.</li>
            <li>A deal on the line between two neighborhoods is split evenly in the chart, and shown in full in each one’s list.</li>
            <li>The newest approval in the file is from {Math.max(...data.map((i) => Number(i.approved?.slice(0, 4) ?? 0)))}. Later deals aren’t in it.</li>
          </ul>
        </Point>
      </div>

      <p className="sources topic-sources">
        Source: City of Cincinnati, <Out href="https://data.cincinnati-oh.gov/d/m76i-p5p9">Commercial Economic Incentives</Out>,
        read as you opened this page.
      </p>
    </>
  );
}
