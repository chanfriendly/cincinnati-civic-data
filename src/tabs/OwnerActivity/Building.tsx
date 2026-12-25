/**
 * One building: who the county lists as its owner, and what the City has on it.
 * People's names never reach this file (see county.ts).
 */

import { useEffect, useRef, useState } from 'react';
import ErrorState from '../../components/ui/ErrorState';
import { Out } from '../../components/v2/Evidence';
import { count } from '../../facts/words';
import { companyCase } from '../../utils/companies';
import { neighborhoodAt } from '../../utils/geo';
import { fmtDay } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import type { Place } from '../AddressLookup/geocode';
import Question from '../AddressLookup/Question';
import Records from '../AddressLookup/Records';
import { permitsAt, workInWords, type Permit } from './cityFiles';
import { auditorPage, ownerAt, reach, sharing, type Listing, type Mail, type Owner } from './county';
import { CompanyName, companyLink, ofThemInCity, properties } from './Parts';

/** Kinds as they read after "It's listed as": "a one-family house", "an office", "public housing". */
const aKind = (kind: string) => {
  const k = kind.charAt(0).toLowerCase() + kind.slice(1);
  if (/^(apartments|homes|industry|public|senior|other|land|another|condo garage)/.test(k)) return k;
  return `${/^[aeiou]/.test(k) && !/^one/.test(k) ? 'an' : 'a'} ${k}`;
};

// ── What the county says ────────────────────────────────────────────────────

/** Who owns it, in a sentence. */
function Says({ listing }: { listing: Listing }) {
  const n = listing.properties.length;
  const companies = listing.owners.filter((o) => o.name);
  const [first] = listing.owners;
  if (n === 1) {
    return first.name
      ? <>The county lists <a href={companyLink(first.name)}>{companyCase(first.name)}</a> as the owner.</>
      : <>The county lists a person as the owner, so we don’t print the name.</>;
  }
  const condos = listing.properties.filter((p) => p.group === 'Condos').length;
  const units = condos === n ? 'condos' : 'properties';
  const mostly = condos < n && condos > n / 2 ? ', most of them condos' : '';
  if (listing.owners.length === 1) {
    return first.name
      ? <>The county lists {count(n)} {units} at this address, all under <a href={companyLink(first.name)}>{companyCase(first.name)}</a>.</>
      : <>The county lists {count(n)} {units} at this address, all under one person’s name, so we don’t print it.</>;
  }
  const theirs = companies.reduce((s, o) => s + o.properties.length, 0);
  return (
    <>
      The county lists {count(n)} {units} at this address{mostly}, with {count(listing.owners.length)} different owners.{' '}
      {theirs === 0 ? 'All of them are people, so we don’t print their names.'
        : theirs === n ? 'All of them are companies or organizations.'
          : `${count(theirs)} of the ${units} ${theirs === 1 ? 'is' : 'are'} under a company or organization.`}
    </>
  );
}

function Facts({ listing }: { listing: Listing }) {
  const [p] = listing.properties;
  const [owner] = listing.owners;
  if (listing.properties.length > 1) return null;
  return (
    <p>
      It’s listed as {aKind(p.kind)}.{p.transferred && ` The last transfer on record was on ${fmtDay(p.transferred)}.`}
      {owner.name && owner.mail && ` The property tax bills go to ${owner.mail.town}.`}
    </p>
  );
}

function AuditorLinks({ listing }: { listing: Listing }) {
  const [p] = listing.properties;
  const person = listing.owners.some((o) => !o.name);
  return (
    <p className="fine">
      <Out href={auditorPage(p.id)}>{listing.properties.length > 1 ? 'See the first of them on the county auditor’s site' : 'See it on the county auditor’s site'}</Out>.
      {person ? ' That page shows the owner’s name, what it last sold for and its taxes.' : ' That page shows what it last sold for, its taxes and the year it was built.'}
    </p>
  );
}

/** What else one company has, and who shares its address. */
function Reach({ owner, here }: { owner: Owner & { name: string }; here: number }) {
  const own = useLoad(`reach:${owner.name}`, () => reach(owner.name));
  const others = useLoad(`mail:${owner.name}`, () => sharing(owner.mail as Mail, owner.name), !!owner.mail);
  const name = companyCase(owner.name);
  if (own.error) return <p>{name} may own more. The county’s list didn’t answer. <button type="button" className="link" onClick={own.retry}>Try again</button></p>;
  if (!own.data) return <p className="fact-asking">Looking for what else {name} owns…</p>;
  const more = own.data.properties - here;
  const moreInCity = own.data.inCity - owner.properties.filter((p) => p.inCity).length;
  const beside = others.data?.others ?? [];
  return (
    <>
      <p>
        {more > 0
          ? `${count(more)} more ${more === 1 ? 'property' : 'properties'} in the county, ${more === 1 ? (moreInCity ? 'inside the city' : 'outside the city') : ofThemInCity(more, moreInCity)}, ${more === 1 ? 'is' : 'are'} under the same name.`
          : 'Nothing else in the county is under the same name.'}
      </p>
      {beside.length > 0 && (
        <p>
          {beside.length === 1 ? 'One other company or organization gets its' : `${count(beside.length)} other companies and organizations get their`} tax
          bills at the same address, for {properties(beside.reduce((s, c) => s + c.properties, 0))}. That can mean one owner, one manager, or
          only the same accountant or law office.
        </p>
      )}
      {(more > 0 || beside.length > 0) && <p><a className="btn btn-main" href={companyLink(owner.name)}>See everything under this name</a></p>}
    </>
  );
}

function SeveralOwners({ listing }: { listing: Listing }) {
  const [all, setAll] = useState(false);
  const companies = listing.owners.filter((o): o is Owner & { name: string } => !!o.name);
  if (!companies.length) return null;
  const shown = all ? companies : companies.slice(0, 8);
  return (
    <>
      <h3 className="topic-sub">Companies and organizations here, and how many each has</h3>
      <ul className="owner-list">
        {shown.map((o) => <li key={o.name}><CompanyName name={o.name} /> <span className="tnum">{count(o.properties.length)}</span></li>)}
      </ul>
      {companies.length > shown.length && <p><button type="button" className="link" onClick={() => setAll(true)}>Show all {count(companies.length)}</button></p>}
    </>
  );
}

// ── Work permits ────────────────────────────────────────────────────────────

const FIRST = 8;

function Work({ listing, place }: { listing: Listing | null; place: Place }) {
  const parcels = [...new Set((listing?.properties ?? []).map((p) => p.parcel).filter((p): p is string => !!p))];
  const from = useLoad(`permits:${parcels.join()}:${place.street}`, () => permitsAt(parcels, place));
  const [all, setAll] = useState(false);
  const newest = (permits: Permit[]) => {
    const [p] = permits;
    return `The newest is for ${workInWords(p.what)}, applied for on ${p.applied ? fmtDay(p.applied) : 'an unknown date'}.`;
  };
  return (
    <Question
      text="What work has been done here?" from={from} missing="The City’s building permits" asking="Asking the City for its building permits…"
      answer={(permits) => (permits.length ? `${count(permits.length)} ${permits.length === 1 ? 'permit' : 'permits'} since 2010. ${newest(permits)}` : 'The City has no permits for this address since 2010.')}
      more={(permits) => (permits.length ? 'See the permits' : 'What we checked')}
    >
      {(permits) => (
        <>
          {permits.length > 0 && (
            <div className="table-scroll">
              <table className="source-table record-plain count-table addr-records">
                <thead><tr><th scope="col">Work</th><th scope="col">Applied for</th><th scope="col">Where it stands</th></tr></thead>
                <tbody>
                  {(all ? permits : permits.slice(0, FIRST)).map((p) => (
                    <tr key={p.id}>
                      <th scope="row">{p.url ? <Out href={p.url}>{p.what}</Out> : p.what}{p.detail && <small>{p.detail}</small>}</th>
                      <td className="addr-when">{p.applied ? fmtDay(p.applied) : 'No date'}</td>
                      <td>{p.stands}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {permits.length > FIRST && !all && <p><button type="button" className="link" onClick={() => setAll(true)}>Show all {count(permits.length)}</button></p>}
          <p className="fine" style={{ maxWidth: '46rem', marginTop: 14 }}>
            Work done without a permit isn’t here. Neither is small work that needs none, such as painting. We leave out the name on
            each permit because it’s usually the contractor’s, not the owner’s. The link has the details.
          </p>
          <p className="source-line">Source: City of Cincinnati, <Out href="https://data.cincinnati-oh.gov/d/uhjb-xac9">building permits</Out>, updated daily.</p>
        </>
      )}
    </Question>
  );
}

// ── The page ────────────────────────────────────────────────────────────────

export interface Shares { city: { houses: number; company: number }; neighborhoods: Record<string, { name: string; houses: number; company: number }> }
/** Fewer houses than this, and a share of them says little. */
export const ENOUGH = 100;

export default function Building({ place, shares }: { place: Place; shares: Shares | null }) {
  const from = useLoad(`owner:${place.lat},${place.lng},${place.street}`, async () => {
    const [listing, nb] = await Promise.all([ownerAt(place), neighborhoodAt(place.lat, place.lng).catch(() => null)]);
    return { listing, nb };
  });
  const top = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: 'start' });
  }, []);

  const { listing = null, nb = null } = from.data ?? {};
  const inCity = listing ? listing.properties.some((p) => p.inCity) : nb !== null;
  const sole = listing?.owners.length === 1 && listing.owners[0].name ? (listing.owners[0] as Owner & { name: string }) : null;
  const isHouse = !!listing && listing.properties.every((p) => p.group === 'Houses');
  const share = isHouse && nb ? shares?.neighborhoods[nb.key] : undefined;
  const near = from.data && listing && !listing.exact;

  return (
    <section className="owner-found" aria-labelledby="owner-of">
      <h2 id="owner-of" ref={top} tabIndex={-1} className="heading">{place.street}</h2>
      <p className="addr-town">{place.town}</p>
      {from.error && <ErrorState message={from.error} onRetry={from.retry} />}
      {!from.data && !from.error && <p className="fact-asking" style={{ marginTop: 16 }}>Asking the county who owns it…</p>}

      {from.data && !listing && (
        <div className="topic-words" style={{ marginTop: 16 }}>
          <p>We couldn’t find this address on the county’s list.</p>
          <p className="fine">
            It may be listed under another number, as when several buildings stand on one piece of land. Try the number next door, or{' '}
            <Out href="https://wedge.hcauditor.org/">search the county auditor’s own site</Out> by street.
            {place.estimated && ' The address finder could only estimate where this number is, so we didn’t guess.'}
          </p>
        </div>
      )}

      {listing && (
        <>
          {near && (
            <p className="fine" style={{ marginTop: 14, maxWidth: '46rem' }}>
              The county has no listing under this number. The land at this spot is listed {/^\d/.test(listing.address) ? 'as' : 'without one, on'}{' '}
              {listing.address}, so this is about that listing.
            </p>
          )}
          <p className="owner-says"><Says listing={listing} /></p>
          <div className="topic-split owner-facts">
            <div className="owner-words">
              <Facts listing={listing} />
              {nb && shares && share && share.houses >= ENOUGH && (
                <p>
                  In <a className="link" href={`#neighborhoods/${nb.key}`}>{nb.name}</a>, {Math.round((100 * share.company) / share.houses)}% of the
                  houses are listed under a company or organization. In the whole city it’s {Math.round((100 * shares.city.company) / shares.city.houses)}%.
                </p>
              )}
              <AuditorLinks listing={listing} />
            </div>
            <div className="owner-words">
              {sole ? <><h3 className="topic-sub">What else do they own?</h3><Reach owner={sole} here={listing.properties.length} /></> : <SeveralOwners listing={listing} />}
            </div>
          </div>
        </>
      )}

      {from.data && (inCity ? (
        <div className="questions">
          <Records place={place} />
          <Work listing={listing} place={place} />
        </div>
      ) : (
        <p className="fine" style={{ marginTop: 22 }}>This address is outside the City of Cincinnati, so the City has no records of it.</p>
      ))}
    </section>
  );
}
