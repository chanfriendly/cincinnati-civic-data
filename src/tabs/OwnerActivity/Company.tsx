/**
 * Everything the county lists under one company's or organization's name
 * (#displacement/owners/VB%20ONE%20LLC), and who else gets tax bills at the same
 * address. A name that reads as a person's opens no page (utils/companies.ts).
 */

import { useMemo, useState } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import CityMap, { CITY_CROP } from '../../components/v2/CityMap';
import { Out } from '../../components/v2/Evidence';
import RankBars from '../../components/v2/RankBars';
import TallyBars from '../../components/v2/TallyBars';
import TopicPage from '../../components/v2/TopicPage';
import { getNeighborhood } from '../../data/neighborhoods';
import type { Topic } from '../../data/topics';
import { count } from '../../facts/words';
import { saveTable } from '../../pages/record/spreadsheet';
import { companyCase, isCompany, ownerName } from '../../utils/companies';
import { neighborhoodAt } from '../../utils/geo';
import { fmtDay } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import { calm, money } from '../Displacement/incentiveFile';
import { underName, type UnderName } from './cityFiles';
import { auditorPage, holdings, reach, sharing, type Group, type Holdings, type Mail, type Property } from './county';
import { CompanyName, ListLimits, ListSource, NextSteps, ofThemInCity, properties } from './Parts';

const BACK = { href: '#displacement/owners', label: 'Look up another building or company' };

interface Placed extends Property { /** The City neighborhood it is in; null outside the city. */ nb: string | null }
interface Loaded extends Omit<Holdings, 'properties'> { properties: Placed[] }

async function load(name: string): Promise<{ found: Loaded | null }> {
  const found = await holdings(name);
  if (!found) return { found: null };
  const placed = await Promise.all(found.properties.map(async (p): Promise<Placed> => ({
    ...p, nb: p.inCity && p.at ? (await neighborhoodAt(...p.at).catch(() => null))?.key ?? null : null,
  })));
  return { found: { ...found, properties: placed } };
}

// ── What and where ──────────────────────────────────────────────────────────

const GROUPS: Group[] = ['Houses', 'Apartment buildings', 'Condos', 'Empty lots', 'Businesses'];

/** The five main groups, then whatever else there is by its own name: parks, churches, rights of way. */
function byKind(list: Placed[]): Array<{ label: string; value: number }> {
  const tally = (names: string[]) => [...names.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<string, number>())]
    .map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  const rest = tally(list.filter((p) => p.group === 'Something else').map((p) => p.kind));
  const few = rest.slice(4).reduce((s, k) => s + k.value, 0);
  return [
    ...tally(list.filter((p) => p.group !== 'Something else').map((p) => p.group)).sort((a, b) => GROUPS.indexOf(a.label as Group) - GROUPS.indexOf(b.label as Group)),
    ...rest.slice(0, 4), ...(few ? [{ label: 'Everything else', value: few }] : []),
  ];
}

const small = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** The largest group and the neighborhoods with the most, in a sentence each. */
function inShort(list: Placed[], kinds: Array<{ label: string; value: number }>, places: Array<{ name: string; value: number }>): string {
  const n = list.length, inCity = list.filter((p) => p.inCity).length;
  const [k] = [...kinds].sort((a, b) => b.value - a.value);
  const what = !GROUPS.includes(k.label as Group) ? ''
    : k.value === n ? `All of them are ${small(k.label)}.`
      : k.value > n / 2 ? `Most are ${small(k.label)}: ${count(k.value)} of ${count(n)}.` : `The largest group is ${small(k.label)}: ${count(k.value)} of ${count(n)}.`;
  const [a, b, c] = places;
  const where = !a ? ''
    : !b ? `${inCity === 1 ? 'The one' : `All ${count(inCity)}`} inside the city ${inCity === 1 ? 'is' : 'are'} in ${a.name}.`
      : a.value === b.value ? `Those inside the city are spread over ${places.length} neighborhoods.`
        : `Inside the city, ${a.name} has the most (${count(a.value)})${b.value === c?.value ? '' : `, then ${b.name} (${count(b.value)})`}.`;
  return [what, where].filter(Boolean).join(' ');
}

function WhatAndWhere({ list }: { list: Placed[] }) {
  const kinds = useMemo(() => byKind(list), [list]);
  const byPlace = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of list) if (p.nb) m.set(p.nb, (m.get(p.nb) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]).map(([key, n]) => ({ key, name: getNeighborhood(key)?.name ?? key, value: n, display: count(n) }));
  }, [list]);
  const dots = useMemo(() => list.filter((p) => p.inCity && p.at).map((p) => p.at!), [list]);
  const [all, setAll] = useState(false);
  const shown = all ? byPlace : byPlace.slice(0, 8);
  return (
    <section>
      <h2 className="heading">What is on the list, and where?</h2>
      <div className="topic-split" style={{ marginTop: 14 }}>
        <div className="owner-what">
          <p className="owner-plain">{inShort(list, kinds, byPlace)}</p>
          <p className="label" style={{ color: 'var(--muted)', margin: '22px 0 6px' }}>Kind of property, in the whole county</p>
          <TallyBars caption="Properties by kind" rows={kinds} />
          {byPlace.length > 0 && (
            <div style={{ marginTop: 28 }}>
              <RankBars title="In the city, by neighborhood" rows={shown} max={byPlace[0].value} />
              {byPlace.length > 8 && <p style={{ marginTop: 10 }}><button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${byPlace.length} neighborhoods`}</button></p>}
            </div>
          )}
        </div>
        {dots.length > 0 && (
          <figure>
            <CityMap label={`A map of the city with a dot for each of the ${count(dots.length)} properties inside it. The table on this page lists them.`} dots={dots} names="big" crop={CITY_CROP} className="owner-map" />
            <figcaption className="fine">Each dot is a property inside the city.{dots.length < list.length && ` ${count(list.length - dots.length)} more ${list.length - dots.length === 1 ? 'is' : 'are'} elsewhere in the county.`}</figcaption>
          </figure>
        )}
      </div>
    </section>
  );
}

// ── The same mailing address ────────────────────────────────────────────────

const FEW = 10;

function SameAddress({ mail, name }: { mail: Mail; name: string }) {
  const { data, error, retry } = useLoad(`mail:${name}`, () => sharing(mail, name));
  const [all, setAll] = useState(false);
  if (error) return <section className="topic-part"><h2 className="heading">Who else gets tax bills at the same address?</h2><ErrorState message={error} onRetry={retry} /></section>;
  if (!data) return null;
  const { own, others: companies, people } = data;
  const n = [own, ...companies].reduce((s, c) => s + c.properties, 0);
  const inCity = [own, ...companies].reduce((s, c) => s + c.inCity, 0);
  const shown = all ? companies : companies.slice(0, FEW);
  const alsoPeople = people > 0 && `${companies.length ? ` ${people === 1 ? 'One more owner' : `${count(people)} more owners`} there ${people === 1 ? 'has' : 'have'}` : `${people === 1 ? 'One other owner on the list does. It has' : `${count(people)} other owners on the list do. They have`}`} a person’s name, which we don’t print.`;
  return (
    <section className="topic-part">
      <h2 className="heading">Who else gets tax bills at the same address?</h2>
      {companies.length === 0 ? (
        <p className="owner-plain" style={{ marginTop: 14 }}>{alsoPeople || 'Nobody else on the county’s list does.'}</p>
      ) : (
        <div className="topic-split">
          <div className="topic-words">
            <p>
              {companies.length === 1 ? 'One other company or organization does' : `${count(companies.length)} other companies and organizations do`}. Counting
              this one, the bills for {properties(n)} go there, {ofThemInCity(n, inCity)}.{alsoPeople}
            </p>
            <p className="fine">
              That can mean one owner with many companies, one manager, or only the same accountant or law office. The county’s list
              doesn’t say which.
            </p>
          </div>
          <div>
            <div className="table-scroll">
              <table className="source-table record-plain count-table">
                <thead><tr><th scope="col">Name on the list</th><th scope="col" className="num">Bills sent there</th><th scope="col" className="num">In the city</th></tr></thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.name}>
                      <th scope="row">
                        <CompanyName name={c.name} />
                        {companyCase(c.name) === companyCase(name) && <small>The same name, spelled another way in the list</small>}
                      </th>
                      <td className="num tnum">{count(c.properties)}</td><td className="num tnum">{count(c.inCity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {companies.length > FEW && <p><button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${count(companies.length)}`}</button></p>}
          </div>
        </div>
      )}
    </section>
  );
}

// ── The list itself ─────────────────────────────────────────────────────────

const MOST = 400;

function Everything({ name, list }: { name: string; list: Placed[] }) {
  const [all, setAll] = useState(false);
  const shown = list.slice(0, all ? MOST : FEW);
  const where = (p: Placed) => (p.nb ? getNeighborhood(p.nb)?.name ?? '' : p.inCity ? 'In the city' : 'Outside the city');
  const save = () => saveTable(`${ownerName(name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}-properties`, [
    ['Address', 'Kind', 'Neighborhood', 'Last transfer', 'Auditor number', 'Auditor page'],
    ...list.map((p) => [p.address, p.kind, where(p), p.transferred, p.id, auditorPage(p.id)]),
  ]);
  return (
    <section className="topic-part">
      <h2 className="heading">{list.length === 1 ? 'The property' : `All ${count(list.length)} properties`}</h2>
      <div className="table-scroll" style={{ marginTop: 14 }}>
        <table className="source-table record-plain count-table owner-table">
          <thead><tr><th scope="col">Address</th><th scope="col">Kind</th><th scope="col">Neighborhood</th><th scope="col">Last transfer</th></tr></thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id}>
                <th scope="row"><Out href={auditorPage(p.id)}>{p.address}</Out><small className="owner-small">{p.kind}, {small(where(p)) === 'outside the city' || small(where(p)) === 'in the city' ? small(where(p)) : where(p)}</small></th>
                <td>{p.kind}</td>
                <td>{p.nb ? <a className="link" href={`#neighborhoods/${p.nb}`}>{where(p)}</a> : where(p)}</td>
                <td className="addr-when">{p.transferred ? fmtDay(p.transferred) : 'No date'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="owner-more">
        {list.length > FEW && <button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : list.length > MOST ? `Show the first ${MOST}` : `Show all ${count(list.length)}`}</button>}
        <button type="button" className="link" onClick={save}>Save {list.length === 1 ? 'it' : `all ${count(list.length)}`} as a spreadsheet</button>
      </p>
      <p className="fine">Each address opens the county auditor’s page for it. A transfer can be a sale, or a move from one of an owner’s companies to another.</p>
    </section>
  );
}

// ── The City's files ────────────────────────────────────────────────────────

function sayFiles({ incentives, homes, permits, failed }: UnderName): string {
  const added = homes.reduce((s, h) => s + h.added, 0), removed = homes.reduce((s, h) => s + h.removed, 0);
  const said = [
    incentives.length > 0 && `The City has approved ${incentives.length === 1 ? 'one tax break, grant or other incentive' : `${count(incentives.length)} tax breaks, grants or other incentives`} under this name, worth about ${money(incentives.reduce((s, i) => s + i.value, 0))} when approved.`,
    homes.length > 0 && `Its building permits list ${[added && `${count(added)} ${added === 1 ? 'home' : 'homes'} added`, removed && `${count(removed)} ${added ? '' : removed === 1 ? 'home ' : 'homes '}removed`].filter(Boolean).join(' and ')}.`,
    permits.length > 0 && `It applied for ${count(permits.length)} ${permits.length === 1 ? 'permit' : 'permits'} itself since 2010.`,
  ].filter(Boolean).join(' ');
  const none = said || 'Nothing: no City incentives, no homes added or removed, and no permits it applied for itself.';
  return failed.length ? `${said || ''} The City’s file of ${failed.join(' and ')} didn’t answer, so this isn’t everything.`.trim() : none;
}

function CityFiles({ name }: { name: string }) {
  const { data, error, retry } = useLoad(`files:${name}`, () => underName(name));
  const [all, setAll] = useState(false);
  return (
    <section className="topic-part">
      <h2 className="heading">What do the City’s own files show under this name?</h2>
      {error && <ErrorState message={error} onRetry={retry} />}
      {!error && !data && <p className="fact-asking" style={{ marginTop: 14 }}>Asking the City…</p>}
      {data && (
        <>
          <div className="topic-words" style={{ marginTop: 14 }}>
            <p>{sayFiles(data)}</p>
            <p className="fine">
              Only records under this exact name. Contractors apply for most permits, and one owner can use several names, so the City
              may have much more on these buildings. Look up an address to see its permits and code enforcement cases.
            </p>
          </div>
          {data.incentives.length > 0 && (
            <div className="table-scroll" style={{ marginTop: 18 }}>
              <table className="source-table record-plain count-table">
                <thead><tr><th scope="col">Project</th><th scope="col">What it got</th><th scope="col" className="num">Estimated value</th><th scope="col">Approved</th></tr></thead>
                <tbody>
                  {data.incentives.map((i) => (
                    <tr key={i.id}>
                      <th scope="row">{i.project ? calm(i.project) : 'Not given'}</th><td>{i.kind}</td>
                      <td className="num">{i.value > 0 ? money(i.value) : 'Not given'}</td><td className="addr-when">{i.approved ? fmtDay(i.approved) : 'No date'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.homes.length > 0 && (
            <div className="table-scroll" style={{ marginTop: 18 }}>
              <table className="source-table record-plain count-table">
                <thead><tr><th scope="col">Address</th><th scope="col" className="num">Homes added</th><th scope="col" className="num">Homes removed</th><th scope="col">Permit issued</th></tr></thead>
                <tbody>
                  {data.homes.map((h) => (
                    <tr key={h.id}><th scope="row">{h.address}</th><td className="num tnum">{h.added}</td><td className="num tnum">{h.removed}</td><td className="addr-when">{h.issued ? fmtDay(h.issued) : 'No date'}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.permits.length > 0 && (
            <div className="table-scroll" style={{ marginTop: 18 }}>
              <table className="source-table record-plain count-table">
                <thead><tr><th scope="col">Work it applied for</th><th scope="col">When</th><th scope="col">Where it stands</th></tr></thead>
                <tbody>
                  {(all ? data.permits.slice(0, MOST) : data.permits.slice(0, 5)).map((p) => (
                    <tr key={p.id}>
                      <th scope="row">{p.url ? <Out href={p.url}>{p.what}</Out> : p.what}{p.detail && <small>{p.detail}</small>}</th>
                      <td className="addr-when">{p.applied ? fmtDay(p.applied) : 'No date'}</td><td>{p.stands}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {data.permits.length > 5 && <p><button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show ${data.permits.length > MOST ? `the latest ${MOST}` : `all ${count(data.permits.length)}`} permits`}</button></p>}
            </div>
          )}
        </>
      )}
    </section>
  );
}

// ── The page ────────────────────────────────────────────────────────────────

const inAll = (n: number, inCity: number) => (n === 1
  ? `The county lists one property under this name, ${inCity ? 'inside' : 'outside'} the city.`
  : `The county lists ${count(n)} properties under this name, ${ofThemInCity(n, inCity)}.`);

export default function Company({ topic, name }: { topic: Topic; name: string }) {
  const ours = ownerName(name);
  const ok = isCompany(ours);
  const { data, error, retry } = useLoad(`company:${ours}`, () => load(ours), ok);
  // The count comes back long before a list of thousands does.
  const quick = useLoad(`reach:${ours}`, () => reach(ours), ok).data;
  const heading = ok ? companyCase(ours) : 'We only show what companies and organizations own';

  if (!ok) {
    return (
      <TopicPage topic={topic} back={BACK} own={{ heading, answer: 'The name in this link reads as a person’s, so there is no page for it.', know: 'The county auditor’s own website shows every owner, one property at a time.' }}>
        <ListLimits />
      </TopicPage>
    );
  }
  const found = data?.found;
  if (error || !data || !found) {
    const answer = error ? 'The county’s list can’t be shown right now.'
      : data ? 'The county lists nothing under this name.'
        : quick?.properties ? inAll(quick.properties, quick.inCity) : 'Asking the county what it lists under this name…';
    const long = !error && !data && (quick?.properties ?? 0) > 1500;
    return (
      <TopicPage topic={topic} back={BACK} own={{ heading, answer, know: data && !found ? 'It may be spelled another way, or the property may have changed hands. Go back and look it up by one or two words of the name.' : undefined }}>
        {error ? <ErrorState message={error} onRetry={retry} /> : data ? <ListLimits /> : (
          <div className="page-wait">{long && <p className="fact-asking">The whole list is on its way. One this long can take the county half a minute.</p>}</div>
        )}
      </TopicPage>
    );
  }

  const list = found.properties;
  const n = list.length, inCity = list.filter((p) => p.inCity).length;
  return (
    <TopicPage
      topic={topic} back={BACK}
      own={{
        heading,
        answer: inAll(n, inCity),
        know: found.mail ? `${n === 1 ? 'Its property tax bill goes' : 'Its property tax bills go'} to ${found.mail.town}.` : undefined,
      }}
    >
      {n > 1 && <WhatAndWhere list={list} />}
      {found.mail && <SameAddress mail={found.mail} name={ours} />}
      <Everything name={ours} list={list} />
      <CityFiles name={ours} />
      <NextSteps />
      <ListLimits />
      <p className="sources topic-sources">
        Sources: <ListSource />. The City of Cincinnati’s files of <Out href="https://data.cincinnati-oh.gov/d/m76i-p5p9">incentives</Out>,{' '}
        <Out href="https://data.cincinnati-oh.gov/d/xedz-tk7q">homes added and removed</Out> and <Out href="https://data.cincinnati-oh.gov/d/uhjb-xac9">building permits</Out>. All of them were read as you opened this page.
      </p>
    </TopicPage>
  );
}
