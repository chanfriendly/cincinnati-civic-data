/**
 * "Who owns this building?" (#displacement/owners). Look up an address or a
 * company's name in the county's list of owners, and see how much of the city's
 * housing companies own.
 *
 * One company's page is Company.tsx (#displacement/owners/VB%20ONE%20LLC). An
 * address is never put in the link, but Back returns to it (utils/useKept.ts).
 *
 * Data: the county's parcel layer, live (county.ts); /data/house_owners.json,
 * counted from the same layer every month by scripts/build_house_owners.py.
 */

import { useId, useRef, useState } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import { Out } from '../../components/v2/Evidence';
import RankBars from '../../components/v2/RankBars';
import { count, list } from '../../facts/words';
import { companyCase } from '../../utils/companies';
import { fmtDay } from '../../utils/soql';
import { useKept } from '../../utils/useKept';
import { useLoad } from '../../utils/useLoad';
import AddressSearch from '../AddressLookup/AddressSearch';
import { canLookUp, type Place } from '../AddressLookup/geocode';
import Building, { ENOUGH, type Shares } from './Building';
import { companiesNamed, type Named } from './county';
import { CompanyName, ListLimits, ListSource, NextSteps, companyLink, mailStreet, mailTown, properties } from './Parts';

interface Largest { id: string; /** Empty when the address might be someone's home. */ street: string | null; town: string; houses: number; names: Array<{ name: string; houses: number }> }
interface HouseOwners extends Shares {
  meta: { asOf: string | null };
  city: Shares['city'] & { byKind: Record<'one' | 'two' | 'three', { houses: number; company: number }> };
  largest: Largest[];
}

async function loadOwners(): Promise<HouseOwners> {
  const r = await fetch('/data/house_owners.json');
  if (!r.ok) throw new Error('Our count of the city’s houses didn’t load.');
  return r.json() as Promise<HouseOwners>;
}

const share = (x: { houses: number; company: number }) => (100 * x.company) / x.houses;

// ── Looking up a company's name ─────────────────────────────────────────────

const FEW = 8;

function CompanySearch() {
  const [text, setText] = useKept('company', '');
  const [asked, setAsked] = useKept<{ typed: string; found: Named[] } | null>('companies', null);
  const [state, setState] = useState<'ready' | 'asking' | 'failed'>('ready');
  const [all, setAll] = useState(false);
  const id = useId();
  /** Counts searches, so a slow answer to an earlier one can't replace a newer one. */
  const turn = useRef(0);

  const ask = async () => {
    const typed = text.trim();
    if (typed.length < 2) return;
    const mine = ++turn.current;
    setState('asking');
    setAll(false);
    try {
      const found = await companiesNamed(typed);
      if (mine !== turn.current) return;
      setAsked({ typed, found });
      setState('ready');
    } catch {
      if (mine === turn.current) setState('failed');
    }
  };
  const found = asked?.found ?? [];

  return (
    <form className="search addr-search" role="search" onSubmit={(e) => { e.preventDefault(); void ask(); }}>
      <label htmlFor={id} className="picker-place">Or a company’s name</label>
      <div className="search-box">
        <input id={id} type="text" value={text} placeholder="Any words from the name" minLength={2} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="search-go">Find</button>
      </div>
      <div className="owner-names" aria-live="polite">
        {state === 'asking' && <p className="fact-asking">Asking the county…</p>}
        {state === 'failed' && <p className="trouble">The county’s list didn’t answer. Try again in a minute.</p>}
        {state === 'ready' && asked && (found.length > 0 ? (
          <>
            <p className="fine">{found.length === 1 ? 'One name' : `${count(found.length)} names`} with “{asked.typed}”, and what each has in the county:</p>
            <ul className="owner-list">
              {(all ? found.slice(0, 200) : found.slice(0, FEW)).map((c) => (
                <li key={c.name}><a className="link" href={companyLink(c.name)}>{companyCase(c.name)}</a> <span>{properties(c.properties)}</span></li>
              ))}
            </ul>
            {found.length > FEW && !all && <button type="button" className="link" onClick={() => setAll(true)}>Show {found.length > 200 ? 'the first 200' : `all ${count(found.length)}`}</button>}
          </>
        ) : (
          <p className="fine">
            No company or organization on the county’s list has “{asked.typed}” in its name. Try fewer words, or part of one. If it’s a
            person’s name, we don’t show it.
          </p>
        ))}
      </div>
    </form>
  );
}

// ── The city's houses ───────────────────────────────────────────────────────

const SHOWN = 12;

function Houses({ data }: { data: HouseOwners }) {
  const [all, setAll] = useState(false);
  const places = Object.entries(data.neighborhoods).map(([key, n]) => ({ key, ...n }));
  const ranked = places.filter((n) => n.houses >= ENOUGH).sort((a, b) => share(b) - share(a));
  const few = places.filter((n) => n.houses < ENOUGH).map((n) => n.name).sort();
  const [top, second] = ranked, last = ranked[ranked.length - 1];
  const most = [...places].sort((a, b) => b.company - a.company).slice(0, 3);
  const byUC = [top.key, second.key].sort().join() === 'corryville,cuf';
  const kind = (k: 'one' | 'two' | 'three') => `${Math.round(share(data.city.byKind[k]))}%`;
  return (
    <section className="topic-part">
      <h2 className="heading">Where do companies own the largest share of the houses?</h2>
      <div className="topic-split">
        <div className="topic-words">
          <p>
            In {top.name}, {Math.round(share(top))}% of the houses are listed under a company or an organization. In {last.name} it’s{' '}
            {Math.round(share(last))}%.{byUC && ` The two highest, ${top.name} and ${second.name}, are next to the University of Cincinnati.`}
          </p>
          <p>
            By number, the most are in {most[0].name} ({count(most[0].company)}), {most[1].name} ({count(most[1].company)}) and{' '}
            {most[2].name} ({count(most[2].company)}).
          </p>
          <p>
            The more homes in a house, the more often that’s so: {kind('one')} of one-family houses, {kind('two')} of two-family houses
            and {kind('three')} of three-family houses.
          </p>
          <p className="fine">
            A house here is a building with one, two or three homes. The city has {count(data.city.houses)}. Condos and apartment
            buildings aren’t counted, and neither are the housing authority’s houses, which the county lists separately. Houses
            that belong to the Port, the county’s land bank or the City are in the count. We leave out{' '}
            {list(few)}, which have fewer than {ENOUGH} houses.
          </p>
          <p><a className="btn" href="#story/company-houses">Read the story: who owns the city’s houses</a></p>
        </div>
        <div>
          <RankBars
            title="Houses listed under a company or organization"
            rows={(all ? ranked : ranked.slice(0, SHOWN)).map((n) => ({ key: n.key, name: n.name, value: share(n), display: `${Math.round(share(n))}%`, note: `of ${count(n.houses)}` }))}
            max={share(top)} line={{ value: share(data.city), label: `the whole city, ${Math.round(share(data.city))}%` }}
          />
          <p style={{ marginTop: 14 }}>
            <button type="button" className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${ranked.length} neighborhoods with enough houses`}</button>
          </p>
        </div>
      </div>
    </section>
  );
}

function Names({ names }: { names: Largest['names'] }) {
  const [all, setAll] = useState(false);
  const shown = all || names.length <= 4 ? names : names.slice(0, 3);
  return (
    <>
      {shown.map((n, i) => <span key={n.name}>{i > 0 && ', '}<CompanyName name={n.name} /></span>)}
      {shown.length < names.length && <> and <button type="button" className="link" onClick={() => setAll(true)}>{names.length - shown.length} more</button></>}
    </>
  );
}

function LargestAddresses({ data }: { data: HouseOwners }) {
  const [top] = data.largest;
  return (
    <section className="topic-part">
      <h2 className="heading">Where do the tax bills for the most houses go?</h2>
      <div className="topic-words" style={{ marginTop: 14 }}>
        <p>
          One owner can use many companies. The address that gets their tax bills is a clue: one in {mailTown(top.town).split(',')[0]} gets
          the bills for {count(top.houses)} of the city’s houses, under {count(top.names.length)} names.
        </p>
        <p className="fine">
          A shared address can mean one owner, one manager, or the same accountant or law office, and one owner can use several
          addresses.
        </p>
      </div>
      <div className="table-scroll" style={{ marginTop: 16 }}>
        <table className="source-table record-plain count-table owner-largest">
          <thead><tr><th scope="col">Address on the tax bill</th><th scope="col" className="num">Houses in the city</th><th scope="col">Names on the county’s list</th></tr></thead>
          <tbody>
            {data.largest.map((a) => (
              <tr key={a.id}>
                <th scope="row">{a.street ? mailStreet(a.street) : 'An address'}<small>{mailTown(a.town)}</small></th>
                <td className="num tnum">{count(a.houses)}</td>
                <td><Names names={a.names} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// ── The page ────────────────────────────────────────────────────────────────

export default function Owners() {
  const [place, setPlace] = useKept<Place | null>('building', null);
  const { data, error, retry } = useLoad('house-owners', loadOwners);
  return (
    <>
      <div className="owner-ask">
        <div>
          <AddressSearch label={place ? 'Look up another address' : 'A street address in Hamilton County'} onFound={setPlace} />
          {canLookUp && !place && <p className="fine">Mapbox finds the spot, then the county is asked what it lists there. This site keeps none of it.</p>}
        </div>
        <CompanySearch />
      </div>

      {place && <Building key={`${place.lat},${place.lng},${place.street}`} place={place} shares={data} />}

      {place ? <NextSteps /> : (
        <>
          {error && <ErrorState message={error} onRetry={retry} />}
          {!data && !error && <div className="page-wait" />}
          {data && <Houses data={data} />}
          {data && <LargestAddresses data={data} />}
          <NextSteps />
        </>
      )}
      <ListLimits />
      <p className="sources topic-sources">
        Sources: <ListSource />.{data?.meta.asOf && !place && ` The count of houses uses the list of ${fmtDay(data.meta.asOf)}.`}{' '}
        {place && <>Addresses from <Out href="https://www.mapbox.com/">Mapbox</Out>.</>}
      </p>
    </>
  );
}
