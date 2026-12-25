/**
 * What is close enough to walk to: bus stops and parks within half a mile,
 * schools within a mile, and the nearest health care of each kind.
 *
 * Sources: Metro's stops (GTFS, scripts/build_transit.py), Hamilton County's
 * parks (live) and schools, HRSA health centers and OpenStreetMap.
 */

import { useState } from 'react';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { list } from '../../facts/words';
import { plainCase } from '../../utils/address';
import { distanceMiles, fetchNearbyParks } from '../../utils/api';
import { useLoad } from '../../utils/useLoad';
import type { Place } from './geocode';
import Question from './Question';

const HALF_MILE = 0.5;
const MILE = 1;

interface Item { name: string; note?: string; miles?: number; site?: string | null; phone?: string | null }
interface Nearby {
  /** Null for any list that didn't load. */
  stops: Item[] | null;
  parks: Item[] | null;
  schools: Item[] | null;
  care: Item[] | null;
}

interface StopRow { stop_name: string; stop_lat: number; stop_lon: number; routes: string[] }
interface SchoolRow { name: string; type: string; grade: string; fund: string; lat: number; lon: number }
interface CareRow { name: string; type: string; address: string | null; phone: string | null; website: string | null; lat: number; lon: number }

async function saved<T>(file: string): Promise<T[]> {
  const res = await fetch(`/data/${file}.json`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return res.json();
}

/** 5.03 is "5", 2.14 is "2.1", 114.2 is "114". */
const tidy = (n: number) => (n >= 10 ? String(Math.round(n)) : n.toFixed(1).replace(/\.0$/, ''));

/** "+1-859-781-3110" as people write it here. */
const plainPhone = (p: string) => p.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3');

const GRADES = ['P', 'K', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
/** "K-6,P" is "preschool to grade 6". */
function gradesInWords(raw: string): string | null {
  const found = raw.split(',').flatMap((part) => part.trim().split('-')).map((g) => GRADES.indexOf(g)).filter((i) => i >= 0);
  if (!found.length) return null;
  const low = Math.min(...found);
  const high = Math.max(...found);
  const name = (i: number) => (i === 0 ? 'preschool' : i === 1 ? 'kindergarten' : `grade ${GRADES[i]}`);
  if (low === high) return name(low);
  return low > 1 ? `grades ${GRADES[low]} to ${GRADES[high]}` : `${name(low)} to ${name(high)}`;
}

/** Ohio calls a public charter school a "community school". */
function runBy(fund: string): string | null {
  if (/^public/i.test(fund)) return 'Public';
  if (/^community/i.test(fund)) return 'Charter (public)';
  if (/^vocational/i.test(fund)) return 'Career and technical';
  return fund ? 'Private' : null;
}

const CARE: Array<[type: string, kind: string]> = [
  ['fqhc', 'Community health center. Sees everyone, and charges less when income is low'],
  ['urgent_care', 'Urgent care'],
  ['hospital', 'Hospital'],
  ['clinic', 'Clinic or doctor’s office'],
  ['mental_health', 'Mental health care'],
  ['dentist', 'Dentist'],
  ['pharmacy', 'Pharmacy'],
  ['school_health', 'Health center in a school, mainly for students'],
];

async function loadNearby({ lat, lng }: Place): Promise<Nearby> {
  const far = (la: number, lo: number) => distanceMiles(lat, lng, la, lo);
  const close = <T extends { miles?: number }>(rows: T[], limit: number) =>
    rows.filter((r) => r.miles! <= limit).sort((a, b) => a.miles! - b.miles!);

  const stops = async () => {
    const seen = new Set<string>();
    // Each route once, at the stop where it comes closest.
    return close((await saved<StopRow>('sorta_stops')).map((s) => ({ ...s, miles: far(s.stop_lat, s.stop_lon) })), HALF_MILE)
      .flatMap((s) => {
        const fresh = s.routes.filter((r) => !seen.has(r));
        fresh.forEach((r) => seen.add(r));
        return fresh.length ? [{ name: plainCase(s.stop_name), note: `${fresh.length === 1 ? 'Route' : 'Routes'} ${list(fresh)}`, miles: s.miles }] : [];
      });
  };
  const parks = async () => {
    // A park drawn in several pieces is one park.
    const acres = new Map<string, number>();
    for (const p of await fetchNearbyParks(lat, lng, HALF_MILE, 60)) {
      const name = String(p.PARK_NAME ?? '').trim();
      if (name) acres.set(name, (acres.get(name) ?? 0) + Number(p.PARK_SIZE_ACRES ?? 0));
    }
    return [...acres].sort((a, b) => b[1] - a[1])
      .map(([name, a]) => ({ name, note: a < 1 ? 'Less than an acre' : a < 1.05 ? '1 acre' : `${tidy(a)} acres` }));
  };
  const schools = async () =>
    close((await saved<SchoolRow>('schools')).map((s) => ({
      name: s.name, note: [runBy(s.fund), gradesInWords(s.grade)].filter(Boolean).join(', '), miles: far(s.lat, s.lon),
    })), MILE);
  const care = async () => {
    const all = (await saved<CareRow>('healthcare_facilities')).map((c) => ({ ...c, miles: far(c.lat, c.lon) }));
    return CARE.flatMap(([type, kind]) => {
      const near = all.filter((c) => c.type === type).sort((a, b) => a.miles - b.miles)[0];
      return near ? [{
        name: near.name === near.name.toUpperCase() ? plainCase(near.name) : near.name, note: kind, miles: near.miles,
        phone: near.phone && plainPhone(near.phone),
        site: near.website && (/^https?:/.test(near.website) ? near.website : `https://${near.website}`),
      }] : [];
    });
  };

  const [a, b, c, d] = await Promise.allSettled([stops(), parks(), schools(), care()]);
  if ([a, b, c, d].every((r) => r.status === 'rejected')) throw new Error('Nothing answered');
  const got = (r: PromiseSettledResult<Item[]>) => (r.status === 'fulfilled' ? r.value : null);
  return { stops: got(a), parks: got(b), schools: got(c), care: got(d) };
}

/** Feet up to about 1,000, a three- or four-minute walk; miles after that. */
function howFar(miles: number): string {
  if (miles < 0.195) return `${Math.max(50, Math.round((miles * 5280) / 50) * 50).toLocaleString('en-US')} feet`;
  return tidy(miles) === '1' ? '1 mile' : `${tidy(miles)} miles`;
}

const some = (n: number, one: string, many: string) => (n === 1 ? `one ${one}` : `${n || 'no'} ${many}`);

function answer({ stops, parks, schools }: Nearby): string {
  const said: string[] = [];
  if (stops) {
    said.push(stops.length
      ? `The nearest bus stop is ${howFar(stops[0].miles!)} away, at ${stops[0].name}.`
      : 'There’s no Metro bus stop within half a mile.');
  }
  const places = [
    parks && `${some(parks.length, 'park or green space', 'parks and green spaces')} within half a mile`,
    schools && `${some(schools.length, 'school', 'schools')} within a mile`,
  ].filter((x): x is string => !!x);
  if (places.length) said.push(`There ${(parks ?? schools)!.length === 1 ? 'is' : 'are'} ${list(places)}.`);
  return said.join(' ');
}

/** A list with the distance on the right, folded after the first few. */
function Listing({ title, items, none, note, first = 5 }: { title: string; items: Item[] | null; none: string; note?: string; first?: number }) {
  const [all, setAll] = useState(false);
  return (
    <div>
      <h4 className="topic-sub">{title}</h4>
      {note && <p className="fine">{note}</p>}
      {items === null ? <p className="fine">This list didn’t load.</p> : !items.length ? <p className="fine">{none}</p> : (
        <ul className="near">
          {(all ? items : items.slice(0, first)).map((it) => (
            <li key={`${it.name}${it.note}`}>
              <span className="near-name">{it.site ? <Out href={it.site}>{it.name}</Out> : it.name}</span>
              {it.miles !== undefined && <span className="near-far">{howFar(it.miles)}</span>}
              {(it.note || it.phone) && (
                <span className="near-note">
                  {it.note}{it.phone && <>. <a className="link whitespace-nowrap" href={`tel:${it.phone}`}>{it.phone}</a></>}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {items && items.length > first && !all && (
        <button type="button" className="link near-all" onClick={() => setAll(true)}>Show all {items.length}</button>
      )}
    </div>
  );
}

function Details({ stops, parks, schools, care }: Nearby) {
  return (
    <>
      <div className="topic-help">
        <Listing title="Buses within half a mile" items={stops} none="No Metro stop within half a mile."
          note="Each route once, at the stop where it comes closest." />
        <Listing title="Parks within half a mile, largest first" items={parks} none="None within about half a mile." />
        <Listing title="Schools within a mile" items={schools} none="None within a mile." />
        <Listing title="The nearest health care of each kind" items={care} none="None found." first={8} />
      </div>
      <div className="addr-part">
        <Point title="These are straight lines, so the walk is longer">
          <p>We measure on the map, not along the sidewalk. A hill, a highway or a missing sidewalk can make a short distance a hard walk.</p>
        </Point>
        <Point title="The list of clinics, dentists and pharmacies has gaps">
          <p>
            Most of it comes from OpenStreetMap, a map that volunteers keep. A place may have closed or never been added, so
            call before you go. The community health centers come from the federal government’s list.
          </p>
        </Point>
      </div>
      <p className="source-line">
        Sources: bus stops from <Out href="https://www.go-metro.com/">Metro</Out>; parks and schools from{' '}
        <Out href="https://cagis.hamilton-co.org/">Hamilton County’s map service</Out>; health care from the{' '}
        <Out href="https://findahealthcenter.hrsa.gov/">U.S. Health Resources and Services Administration</Out> and{' '}
        <Out href="https://www.openstreetmap.org/copyright">OpenStreetMap</Out>.
      </p>
    </>
  );
}

export default function NearbyQuestion({ place }: { place: Place }) {
  const from = useLoad(`nearby:${place.lat},${place.lng}`, () => loadNearby(place));
  return (
    <Question
      text="What can you walk to?" from={from} asking="Measuring what’s nearby…" missing="What’s nearby"
      answer={(d) => <p>{answer(d)}</p>} more={() => 'See the lists'}
    >
      {(d) => <Details {...d} />}
    </Question>
  );
}
