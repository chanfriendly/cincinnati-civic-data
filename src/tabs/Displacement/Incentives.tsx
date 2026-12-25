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
import { NEIGHBORHOODS, getNeighborhood, neighborhoodsForJointLabel, type Neighborhood } from '../../data/neighborhoods';
import { count, list } from '../../facts/words';
import { fetchSODA } from '../../utils/api';
import type { Route } from '../../utils/route';
import { fmtDay, num } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';

interface Row {
  project_no?: string;
  organization_legal_name?: string;
  project_name?: string;
  neighborhood?: string;
  community_council_neighborhood?: string;
  est_program_total_value?: string;
  program_type?: string;
  approved_by_city_council?: string;
}

/** One City incentive, once. */
interface Incentive {
  id: string;
  org: string;
  project: string;
  kind: string;
  value: number;
  /** YYYY-MM-DD, or null when the City records no real date (1900). */
  approved: string | null;
  places: string[];
}

/** The City's program names, sorted into kinds a reader can use. */
const KINDS: Array<{ label: string; programs: RegExp; means: string }> = [
  { label: 'Tax breaks on property', programs: /^(LEED )?CRA\b/, means: 'The owner pays less property tax for several years on the value that a project adds. The City calls this a Community Reinvestment Area abatement, or CRA. A LEED one asks for a certified green building.' },
  { label: 'Future taxes set aside for a project', programs: /TIF/, means: 'Tax increment financing, or TIF. As a site’s value grows, the extra property tax pays for public improvements there. It doesn’t go into the general budget.' },
  { label: 'Grants', programs: /GRANT|^HOME$|^CDBG/, means: 'Money that isn’t paid back. HOME and CDBG are federal programs that the City runs, and their money has to help people with lower incomes.' },
  { label: 'Credits for creating jobs', programs: /^JCTC\b/, means: 'A credit against City income tax for a company that creates a set number of jobs. The City calls it a Job Creation Tax Credit, or JCTC.' },
  { label: 'Loans', programs: /LOAN/, means: 'Paid back over time. We count them at their full amount.' },
  { label: 'City land sold or leased', programs: /SALE|LEASE/, means: 'Some of it for less than its appraised value. What the buyer owes in return depends on the deal.' },
];
const OTHER = 'Another kind, several kinds or not given';

function kindOf(program: string): string {
  const p = program.toUpperCase();
  // A loan paid with federal HOME money is still a loan.
  if (/LOAN/.test(p)) return 'Loans';
  return KINDS.find((k) => k.programs.test(p))?.label ?? OTHER;
}

const isLabel = (s?: string): s is string => !!s && s.trim() !== '' && s.trim().toUpperCase() !== 'N/A';

async function loadIncentives(): Promise<Incentive[]> {
  const { data } = await fetchSODA<Row>('m76i-p5p9', {
    $select: 'project_no, organization_legal_name, project_name, neighborhood, community_council_neighborhood, est_program_total_value, program_type, approved_by_city_council',
    $limit: 10000,
  });
  if (!data.length) throw new Error('The City’s file of incentives came back empty.');
  const byId = new Map<string, Incentive>();
  data.forEach((r, i) => {
    const id = r.project_no?.trim() || `row-${i}`;
    let inc = byId.get(id);
    if (!inc) {
      const approved = r.approved_by_city_council?.slice(0, 10) ?? null;
      inc = {
        id,
        org: (r.organization_legal_name ?? '').trim(),
        project: (r.project_name ?? '').trim(),
        kind: kindOf((r.program_type ?? '').trim()),
        value: num(r.est_program_total_value),
        approved: approved && Number(approved.slice(0, 4)) > 1900 ? approved : null,
        places: [],
      };
      byId.set(id, inc);
    }
    const label = isLabel(r.neighborhood) ? r.neighborhood : r.community_council_neighborhood;
    for (const nb of isLabel(label) ? neighborhoodsForJointLabel(label) : []) {
      if (!inc.places.includes(nb.key)) inc.places.push(nb.key);
    }
  });
  return [...byId.values()];
}

/** Spellings that differ only in case or punctuation, or add initials in parentheses, are one organization. */
function orgKey(name: string): string {
  const initials = name.match(/\(([A-Za-z0-9]+)\)\s*$/);
  if (initials) return initials[1].toUpperCase();
  // Any other trailing note in parentheses ("OTR Holdings Inc. (3CDC affiliate)") is not part of the name.
  return name.replace(/\([^)]*\)\s*$/, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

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

const KEEP = /^(LLC|LLC\.|LP|LTD|LTD\.|INC|II|III|IV|OTR|USA|CDC|3CDC|\(3CDC\)|WHT|TMG|UC|DBA|LPA|PLL|HQ|LISC|CDF|VOA|WHRF|NEST|CMHA|TBD|KDI|UPS|PNC|GE|TQL|LCA|CBT|CWH|NHC|ODW|WCPO|CET|AIC|YWCA|YMCA|HGC|MLK|ERS|BRG)$/i;
/** Capital letters from the City's forms, made easier to read. Mixed case is left as written. */
const calm = (s: string) => (s !== s.toUpperCase() ? s
  : s.split(' ').map((w) => (KEEP.test(w) || /\d/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase())).join(' '));

/** "$61.6 million", "$250,000" */
const money = (v: number) => (v >= 999_500 ? `$${(v / 1e6).toFixed(1)} million` : `$${count(Math.round(v / 1000) * 1000)}`);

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
            {calm(orgs[0].name)} got the most, about {money(orgs[0].total)} in {orgs[0].places || 'the city'}. The ten
            largest got {Math.round((100 * orgs.slice(0, 10).reduce((s, o) => s + o.total, 0)) / total)}% of the money
            between them.
          </p>
          <p>
            Projects in {getNeighborhood(byPlace[0][0])?.name} got about {Math.round((100 * byPlace[0][1]) / total)}% of it,
            more than any other neighborhood.
          </p>
          <p className="fine">
            They include employers, nonprofits and public agencies as well as developers. The amounts are what the City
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
