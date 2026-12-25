/**
 * The county's list of who owns what: the Hamilton County Auditor's records as
 * CAGIS publishes them, updated every quarter ("Hamilton County Parcels - Open
 * Data"). Asked live, so nothing about owners is stored on this site.
 *
 * People's names never leave this file: a name that doesn't read as a company's
 * or an organization's (utils/companies.ts) comes back as null. Three of the
 * layer's fields must never be asked for: HMSD_FLAG (an exemption for age or
 * disability), DELQ_TAXES and FORECL_FLAG.
 *
 * What to know about the layer:
 *  - Rows with no tax district have no address either, and the Auditor's own
 *    site no longer knows them. Every question leaves them out.
 *  - AUDPTYID is the Auditor's number for a property. A property drawn in
 *    several pieces has several rows, so count numbers, not rows.
 *  - Numbered streets are mostly spelled out ("SIXTY-SIXTH"), and one listing
 *    can cover several house numbers ("2617-2619").
 *  - SALDAT holds a few impossible dates, some of them in the future.
 */

import { addressKey, matchesAddress, plainCase, plainStreet, streetName } from '../../utils/address';
import { isCompany, ownerName } from '../../utils/companies';

const LAYER = 'https://services.arcgis.com/JyZag7oO4NteHGiq/arcgis/rest/services/Parcel_Polygons/FeatureServer/0/query';
export const COUNTY_LIST = 'https://www.arcgis.com/home/item.html?id=b9c115e7b74a44fd95b951905101cdb2';
/** Without a year, the Auditor's site opens the newest one. */
export const auditorPage = (id: string) => `https://wedge.hcauditor.org/view/re/${id}`;

const REAL = 'TAXDST_DIS IS NOT NULL';
const ROWS = 2000;
const TIMEOUT_MS = 15_000;
/** Half the width of the box around the point in which a listing's address is looked for, in meters. */
const NEAR_M = 150;

interface Row {
  AUDPTYID: string; PARCELID: string | null;
  ADDRNO: string | null; ADDRST: string | null; ADDRSF: string | null;
  CLASS: number | null; TAXDST_DIS: string; SALDAT: number | null;
  OWNNM1: string | null; OWNAD1: string | null; OWNAD1A: string | null;
  OWNADCITY: string | null; OWNADSTATE: string | null; OWNADZIP: string | null;
}
interface Feature<T> { attributes: T; centroid?: { x: number; y: number } }
interface Answer<T> { features?: Feature<T>[]; exceededTransferLimit?: boolean; error?: { message?: string } }

/** Ask the county's map service. A form post, because a list of parcels can be too long for a link. */
async function ask<T>(params: Record<string, string>): Promise<Answer<T>> {
  const body = new URLSearchParams({ f: 'json', returnGeometry: 'false', ...params });
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(LAYER, { method: 'POST', body, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const got = (await res.json()) as Answer<T>;
      if (got.error) throw new Error(got.error.message ?? 'refused');
      return got;
    } catch (e) {
      if (attempt >= 1) {
        console.error('County parcels:', e);
        throw new Error('The county’s list didn’t answer.');
      }
    }
  }
}

/** Every row. Few owners fill a second page; for the City, which has five, the rest are asked for together. */
async function askAll<T>(params: Record<string, string>): Promise<Feature<T>[]> {
  const page = (n: number) => ask<T>({ orderByFields: 'OBJECTID', ...params, resultOffset: String(n * ROWS), resultRecordCount: String(ROWS) });
  const first = await page(0);
  const rows = [...(first.features ?? [])];
  if (!first.exceededTransferLimit) return rows;
  for (let n = 1; ; n += 4) {
    const pages = await Promise.all([n, n + 1, n + 2, n + 3].map(page));
    for (const p of pages) rows.push(...(p.features ?? []));
    if (pages.some((p) => !p.exceededTransferLimit)) return rows;
  }
}

const quoted = (s: string) => `'${s.replace(/'/g, "''")}'`;

// ── What kind of property it is ─────────────────────────────────────────────

export type Group = 'Houses' | 'Apartment buildings' | 'Condos' | 'Empty lots' | 'Businesses' | 'Something else';

/** The Auditor's land use codes, in plain words. */
export function kindOf(code: number | null): { group: Group; words: string } {
  const c = Number(code);
  if (c >= 510 && c <= 517) return { group: 'Houses', words: 'One-family house' };
  if (c >= 520 && c <= 525) return { group: 'Houses', words: 'Two-family house' };
  if (c >= 530 && c <= 535) return { group: 'Houses', words: 'Three-family house' };
  if (c === 540) return { group: 'Apartment buildings', words: 'Four-family building' };
  if (c === 401) return { group: 'Apartment buildings', words: 'Apartments, 4 to 19 homes' };
  if (c === 402) return { group: 'Apartment buildings', words: 'Apartments, 20 to 39 homes' };
  if (c === 403) return { group: 'Apartment buildings', words: 'Apartments, 40 homes or more' };
  if (c === 404 || c === 431) return { group: 'Apartment buildings', words: c === 404 ? 'Apartments over a shop' : 'Apartments over an office' };
  if (c === 413) return { group: 'Apartment buildings', words: 'Senior housing' };
  if (c === 419) return { group: 'Apartment buildings', words: 'Other rental housing' };
  if (c === 469 || c === 569) return { group: 'Apartment buildings', words: 'Homes built with housing tax credits' };
  if (c === 550 || c === 555) return { group: 'Condos', words: 'Condo' };
  if (c === 552 || c === 557 || c === 558) return { group: 'Something else', words: 'Condo garage, parking or storage' };
  if ([553, 554, 556].includes(c)) return { group: 'Something else', words: 'Land shared by homeowners' };
  if (c >= 500 && c <= 505) return { group: 'Empty lots', words: 'Empty lot, for homes' };
  if (c === 400) return { group: 'Empty lots', words: 'Empty lot, for business' };
  if (c === 300) return { group: 'Empty lots', words: 'Empty lot, for industry' };
  if (c === 508 || c === 588) return { group: 'Something else', words: 'Street or right of way' };
  if (c === 412) return { group: 'Businesses', words: 'Nursing home or private hospital' };
  if (c === 418) return { group: 'Businesses', words: 'Daycare or private school' };
  if (c === 455 || c === 456) return { group: 'Businesses', words: 'Garage or parking lot' };
  if (c >= 420 && c <= 429) return { group: 'Businesses', words: 'Shop' };
  if ((c >= 430 && c <= 439) && c !== 432 && c !== 433) return { group: 'Businesses', words: 'Restaurant or bar' };
  if ((c >= 442 && c <= 450) || c === 432 || c === 433 || c === 470) return { group: 'Businesses', words: 'Office' };
  if (c >= 300 && c < 400) return { group: 'Businesses', words: 'Industry or warehouse' };
  if (c === 480) return { group: 'Businesses', words: 'Warehouse' };
  if (c >= 400 && c < 500) return { group: 'Businesses', words: 'Other business' };
  if (c >= 100 && c < 200) return { group: 'Something else', words: 'Farm or woods' };
  if (c === 685) return { group: 'Something else', words: 'Place of worship' };
  if (c === 645) return { group: 'Something else', words: 'Public housing' };
  if (c === 650) return { group: 'Something else', words: 'Public school property' };
  if (c === 660) return { group: 'Something else', words: 'Park' };
  if (c >= 600 && c < 700) return { group: 'Something else', words: 'Public or tax-exempt' };
  return { group: 'Something else', words: 'Another kind' };
}

// ── One property ────────────────────────────────────────────────────────────

export interface Property {
  /** The Auditor's number, for a link to its page. */
  id: string;
  /** The county's parcel number, which the City's permits also carry. */
  parcel: string | null;
  address: string;
  kind: string;
  group: Group;
  inCity: boolean;
  /** YYYY-MM-DD, or null. */
  transferred: string | null;
  at: [lat: number, lng: number] | null;
}

function day(ms: number | null): string | null {
  if (ms === null || ms > Date.now()) return null;
  const d = new Date(ms).toISOString().slice(0, 10);
  return Number(d.slice(0, 4)) > 1900 ? d : null;
}

const streetOf = (r: Pick<Row, 'ADDRNO' | 'ADDRST' | 'ADDRSF'>) =>
  plainStreet([r.ADDRNO, r.ADDRST, r.ADDRSF].map((s) => (s ?? '').trim()).filter(Boolean).join(' ')) || 'No street address';

const PROPERTY = 'AUDPTYID,PARCELID,ADDRNO,ADDRST,ADDRSF,CLASS,TAXDST_DIS,SALDAT';

function property({ attributes: r, centroid }: Feature<Row>): Property {
  const { group, words } = kindOf(r.CLASS);
  return {
    id: r.AUDPTYID, parcel: r.PARCELID, address: streetOf(r), kind: words, group,
    inCity: r.TAXDST_DIS.startsWith('CINTI CORP'), transferred: day(r.SALDAT),
    at: centroid ? [centroid.y, centroid.x] : null,
  };
}

/** One entry for each of the Auditor's numbers. */
function once<T extends { attributes: { AUDPTYID: string } }>(rows: T[]): T[] {
  return [...new Map(rows.map((r) => [r.attributes.AUDPTYID, r])).values()];
}

// ── Where an owner's tax bills go ───────────────────────────────────────────

export interface Mail {
  /** The number, street and ZIP code or the PO box, however they were spelled: "3500  PARK 45414". */
  base: string;
  /** The suite or floor; empty when the bill leaves it out. */
  unit: string;
  zip: string;
  town: string;
}

const UNITS = ['', 'FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH', 'SEVENTH', 'EIGHTH', 'NINTH', 'TENTH', 'ELEVENTH', 'TWELFTH',
  'THIRTEENTH', 'FOURTEENTH', 'FIFTEENTH', 'SIXTEENTH', 'SEVENTEENTH', 'EIGHTEENTH', 'NINETEENTH'];
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'TH' : ['TH', 'ST', 'ND', 'RD'][n % 10] ?? 'TH'}`;

/** The same steps as place() in scripts/build_house_owners.py: change both together. */
export function mailOf(r: Pick<Row, 'OWNAD1' | 'OWNAD1A' | 'OWNADZIP' | 'OWNADCITY' | 'OWNADSTATE'>): Mail | null {
  const zip = (r.OWNADZIP ?? '').trim().slice(0, 5);
  const lines = [r.OWNAD1, r.OWNAD1A].map((l) => (l ?? '').toUpperCase().replace(/#/g, ' STE ').replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim());
  if (!zip || !lines.some(Boolean)) return null;
  const town = [plainCase((r.OWNADCITY ?? '').trim()), (r.OWNADSTATE ?? '').trim()].filter(Boolean).join(', ');
  const box = lines.join(' | ').match(/\bP ?O ?BOX ([A-Z0-9-]+)/);
  if (box) return { base: `BOX ${box[1]} ${zip}`, unit: '', zip, town };
  const i = lines.findIndex((l) => /^\d+[A-Z]? [A-Z0-9]/.test(l) && !/^\d+ FL/.test(l));
  if (i < 0) return { base: `${lines[0] || lines[1]} ${zip}`, unit: '', zip, town };
  const [, num, dir = '', word, rest] = lines[i].match(/^(\d+)[A-Z]? (?:(N|S|E|W|NORTH|SOUTH|EAST|WEST) )?(\S+)(.*)$/)!;
  const other = lines[1 - i];
  const unit = `${rest} ${other}`.match(/\b(?:STE|SUITE|UNIT|APT|RM|ROOM|FL|FLOOR) (?:STE )?([A-Z0-9-]+)/)?.[1]
    ?? `${rest} ${other}`.match(/\b(\d+)(?:ST|ND|RD|TH) FL/)?.[1] ?? (/^[A-Z]?\d+[A-Z]?$/.test(other) ? other : '');
  const street = UNITS.indexOf(word) > 0 ? nth(UNITS.indexOf(word)) : word;
  return { base: `${num} ${dir.slice(0, 1)} ${street} ${zip}`, unit, zip, town };
}

// ── Who owns the building at an address ─────────────────────────────────────

export interface Owner {
  /** As the county writes it, or null when it reads as a person's name. */
  name: string | null;
  mail: Mail | null;
  properties: Property[];
}
export interface Listing {
  /** False when the county has no such address and this is the parcel under the point. */
  exact: boolean;
  /** The address as the county has it. */
  address: string;
  owners: Owner[];
  properties: Property[];
}

const TENS: Record<string, number> = { TWENTY: 20, THIRTY: 30, FORTY: 40, FIFTY: 50, SIXTY: 60, SEVENTY: 70, EIGHTY: 80, NINETY: 90 };

/** "SIXTY-SIXTH" and "FOURTH" as "66TH" and "4TH". */
export function numbered(street: string): string {
  return street.toUpperCase()
    .replace(/\b(TWENTY|THIRTY|FORTY|FIFTY|SIXTY|SEVENTY|EIGHTY|NINETY)[- ]([A-Z]+)\b/g, (all, ten: string, one: string) => {
      const n = UNITS.indexOf(one);
      return n > 0 && n < 10 ? nth(TENS[ten] + n) : all;
    })
    .replace(/\b(TWENT|THIRT|FORT|FIFT|SIXT|SEVENT|EIGHT|NINET)IETH\b/g, (_, t: string) => nth(TENS[`${t}Y`]))
    .replace(/\b[A-Z]+\b/g, (w) => (UNITS.indexOf(w) > 0 ? nth(UNITS.indexOf(w)) : w));
}

/** The house numbers a listing gives: one, or the first and last of several ("2617-2619", "620 622", "3920 1/2", "2324 #1809"). */
function numbersIn(listed: string): number[] {
  const n = (listed.split('#')[0].replace(/\b1\/2\b/, '').match(/\d+/g) ?? []).map(Number);
  // "2617-19" means 2617 to 2619.
  if (n.length === 2 && n[1] < n[0]) n[1] = Number(String(n[0]).slice(0, -String(n[1]).length) + n[1]);
  return n;
}

/** Whether a listing's house number covers this one. */
export function coversNumber(listed: string, wanted: number): boolean {
  const n = numbersIn(listed);
  if (n.includes(wanted)) return true;
  return n.length === 2 && wanted > n[0] && wanted < n[1] && (wanted - n[0]) % 2 === 0;
}

/** Whether two ways of writing a street are the same one: "Oak Park Pl" is OAKPARK, and "W North Bend Rd" is only NORTH BEND. */
export function sameName(a: string, b: string): boolean {
  const x = streetName(numbered(a)), y = streetName(numbered(b));
  return (x.name === y.name && (!x.dir || !y.dir || x.dir === y.dir)) || x.whole === y.name || x.name === y.whole;
}

interface Spot { street: string; lat: number; lng: number; estimated: boolean }
type Where = Pick<Row, 'AUDPTYID' | 'ADDRNO' | 'ADDRST' | 'ADDRSF'>;

/** The county's listings at an address, without their owners: neighbors' names are never asked for. */
export async function listingsAt(place: Spot): Promise<{ exact: boolean; ids: string[] }> {
  const key = addressKey(numbered(place.street));
  if (key) {
    const dLat = NEAR_M / 111_320, dLng = NEAR_M / (111_320 * Math.cos((place.lat * Math.PI) / 180));
    const near = await askAll<Where>({
      where: `${REAL} AND ADDRNO IS NOT NULL`, outFields: 'AUDPTYID,ADDRNO,ADDRST,ADDRSF',
      geometry: [place.lng - dLng, place.lat - dLat, place.lng + dLng, place.lat + dLat].join(','),
      geometryType: 'esriGeometryEnvelope', inSR: '4326', spatialRel: 'esriSpatialRelIntersects',
    });
    const sameNumber = near.filter(({ attributes: r }) => coversNumber(r.ADDRNO ?? '', Number(key.num)));
    const listed = (r: Where) => numbered([r.ADDRST, r.ADDRSF].filter(Boolean).join(' '));
    let onStreet = sameNumber.filter(({ attributes: r }) => matchesAddress(`${key.num} ${listed(r)}`, key));
    if (!onStreet.length) {
      const typed = numbered(place.street).replace(/^\S+\s+/, '');
      onStreet = sameNumber.filter(({ attributes: r }) => sameName(listed(r), typed));
    }
    // The house itself, if it has a listing apart from "3920 1/2".
    const whole = onStreet.filter(({ attributes: r }) => !/1\/2/.test(r.ADDRNO ?? ''));
    const found = whole.length ? whole : onStreet;
    if (found.length) return { exact: true, ids: once(found).map((f) => f.attributes.AUDPTYID) };
  }
  // A point worked out from the ends of the block can be some doors off: better no answer than the neighbor's.
  if (place.estimated) return { exact: false, ids: [] };
  const under = await ask<Where>({
    where: REAL, outFields: 'AUDPTYID', geometry: `${place.lng},${place.lat}`, geometryType: 'esriGeometryPoint', inSR: '4326',
    spatialRel: 'esriSpatialRelIntersects',
  });
  return { exact: false, ids: once(under.features ?? []).map((f) => f.attributes.AUDPTYID) };
}

export interface Address { numbers: number[]; street: string; at: { lat: number; lng: number } }

/** The addresses the county has within some meters of any of these points, without their owners. */
export async function addressesNear(points: Array<{ lat: number; lng: number }>, meters: number): Promise<Address[]> {
  if (!points.length) return [];
  const near = await askAll<Where>({
    where: `${REAL} AND ADDRNO IS NOT NULL`, outFields: 'AUDPTYID,ADDRNO,ADDRST,ADDRSF', returnCentroid: 'true', outSR: '4326',
    geometry: JSON.stringify({ points: points.map((p) => [p.lng, p.lat]), spatialReference: { wkid: 4326 } }),
    geometryType: 'esriGeometryMultipoint', inSR: '4326', spatialRel: 'esriSpatialRelIntersects', distance: String(meters), units: 'esriSRUnit_Meter',
  });
  return near.flatMap(({ attributes: r, centroid }) => (centroid ? [{
    numbers: numbersIn(r.ADDRNO ?? ''), street: [r.ADDRST, r.ADDRSF].filter(Boolean).join(' ').trim(), at: { lat: centroid.y, lng: centroid.x },
  }] : []));
}

/** Who the county lists as the owner of the building at an address; null when it has no listing there. */
export async function ownerAt(place: Spot): Promise<Listing | null> {
  const { exact, ids } = await listingsAt(place);
  if (!ids.length) return null;
  const rows = once(await askAll<Row>({
    where: `${REAL} AND AUDPTYID IN (${ids.map(quoted).join(',')})`,
    outFields: `${PROPERTY},OWNNM1,OWNAD1,OWNAD1A,OWNADCITY,OWNADSTATE,OWNADZIP`,
  }));
  if (!rows.length) return null;
  const owners = new Map<string, Owner>();
  for (const f of rows) {
    const { OWNNM1 } = f.attributes;
    const name = isCompany(OWNNM1) ? ownerName(OWNNM1) : null;
    // People are told apart here, so that two of them don't count as one owner, and then forgotten.
    const who = name ?? `person ${(OWNNM1 ?? '').trim()}`;
    const owner = owners.get(who) ?? { name, mail: name ? mailOf(f.attributes) : null, properties: [] };
    owner.properties.push(property(f));
    owners.set(who, owner);
  }
  const properties = rows.map(property);
  return {
    exact, address: properties[0].address, properties,
    owners: [...owners.values()].sort((a, b) => b.properties.length - a.properties.length),
  };
}

// ── What a company owns ─────────────────────────────────────────────────────

export interface Holdings { name: string; mail: Mail | null; properties: Property[] }

/** Everything the county lists under exactly this name; null when there is nothing. */
export async function holdings(typed: string): Promise<Holdings | null> {
  const name = ownerName(typed);
  if (!isCompany(name)) return null;
  const rows = once(await askAll<Row>({
    where: `${REAL} AND OWNNM1 LIKE ${quoted(`${name}%`)}`,
    outFields: `${PROPERTY},OWNNM1,OWNAD1,OWNAD1A,OWNADCITY,OWNADSTATE,OWNADZIP`,
    returnCentroid: 'true', outSR: '4326',
  })).filter((f) => ownerName(f.attributes.OWNNM1) === name)
    // By street, then number; land without a street comes last. Sorting here is several times faster than asking the county to.
    .sort(({ attributes: a }, { attributes: b }) => Number(!a.ADDRST?.trim()) - Number(!b.ADDRST?.trim())
      || (a.ADDRST ?? '').localeCompare(b.ADDRST ?? '') || parseInt(a.ADDRNO ?? '0', 10) - parseInt(b.ADDRNO ?? '0', 10));
  if (!rows.length) return null;
  // The address most of its bills go to.
  const mails = new Map<string, { mail: Mail; n: number }>();
  for (const { attributes } of rows) {
    const mail = mailOf(attributes);
    if (!mail) continue;
    const id = `${mail.base}|${mail.unit}`;
    mails.set(id, { mail, n: (mails.get(id)?.n ?? 0) + 1 });
  }
  const mail = [...mails.values()].sort((a, b) => b.n - a.n)[0]?.mail ?? null;
  return { name, mail, properties: rows.map(property) };
}

/** How many properties the county lists under a name; the quick answer, without where they are. */
export async function reach(typed: string): Promise<{ properties: number; inCity: number }> {
  const name = ownerName(typed);
  const rows = once(await askAll<Pick<Row, 'AUDPTYID' | 'OWNNM1' | 'TAXDST_DIS'>>({
    where: `${REAL} AND OWNNM1 LIKE ${quoted(`${name}%`)}`, outFields: 'AUDPTYID,OWNNM1,TAXDST_DIS',
  })).filter((f) => ownerName(f.attributes.OWNNM1) === name);
  return { properties: rows.length, inCity: rows.filter((f) => f.attributes.TAXDST_DIS.startsWith('CINTI CORP')).length };
}

export interface Neighbor { name: string; /** Properties whose tax bills go to the address. */ properties: number; inCity: number }
export interface Shared { own: Neighbor; others: Neighbor[]; /** Owners whose names read as people's. */ people: number }

/** Who gets tax bills at an address: this owner, the other companies, and how many people. */
export async function sharing(mail: Mail, name: string): Promise<Shared> {
  const [first, second] = mail.base.split(' ');
  // Asked loosely, because spellings differ, then compared one by one.
  const start = first === 'BOX' ? `P%O%BOX ${second}%` : /^\d/.test(first) ? `${first} %` : `${mail.base.slice(0, -mail.zip.length).trim()}%`;
  const rows = await askAll<Pick<Row, 'OWNNM1' | 'OWNAD1' | 'OWNAD1A' | 'OWNADZIP' | 'OWNADCITY' | 'OWNADSTATE'> & { n: number; c: number }>({
    where: `${REAL} AND OWNADZIP LIKE ${quoted(`${mail.zip}%`)} AND (OWNAD1 LIKE ${quoted(start)} OR OWNAD1A LIKE ${quoted(start)})`,
    groupByFieldsForStatistics: 'OWNNM1,OWNAD1,OWNAD1A,OWNADZIP,OWNADCITY,OWNADSTATE',
    outStatistics: JSON.stringify([
      { statisticType: 'count', onStatisticField: 'AUDPTYID', outStatisticFieldName: 'n' },
      { statisticType: 'sum', onStatisticField: "CASE WHEN TAXDST_DIS LIKE 'CINTI CORP%' THEN 1 ELSE 0 END", outStatisticFieldName: 'c' },
    ]),
    orderByFields: 'OWNNM1',
  });
  const there = rows.map(({ attributes: r }) => ({ r, unit: mailOf(r)?.base === mail.base ? mailOf(r)!.unit : null })).filter((x) => x.unit !== null);
  // Some bills leave out the suite. They count only where the building has no other suite they could mean.
  const oneSuite = new Set(there.map((x) => x.unit).filter(Boolean)).size <= 1;
  const companies = new Map<string, Neighbor>([[name, { name, properties: 0, inCity: 0 }]]);
  const people = new Set<string>();
  for (const { r, unit } of there) {
    if (unit !== mail.unit && !(oneSuite && (!unit || !mail.unit))) continue;
    const theirs = ownerName(r.OWNNM1);
    if (!isCompany(theirs)) { people.add(theirs); continue; }
    const was = companies.get(theirs) ?? { name: theirs, properties: 0, inCity: 0 };
    companies.set(theirs, { name: theirs, properties: was.properties + r.n, inCity: was.inCity + (r.c ?? 0) });
  }
  const own = companies.get(name)!;
  companies.delete(name);
  return { own, others: [...companies.values()].sort((a, b) => b.properties - a.properties || a.name.localeCompare(b.name)), people: people.size };
}

export interface Named { name: string; properties: number }

/** Words that don't help tell one company from another. */
const COMMON = new Set(['LLC', 'INC', 'LTD', 'LP', 'LLP', 'CORP', 'CO', 'THE', 'OF', 'AND', '&']);

/** Companies and organizations with these words in their names, the largest owners first. */
export async function companiesNamed(typed: string): Promise<Named[]> {
  const words = ownerName(typed).replace(/[^A-Z0-9&' -]/g, ' ').split(/\s+/).filter((w) => w && !COMMON.has(w));
  if (words.join('').length < 2) return [];
  const got = await ask<{ OWNNM1: string; n: number }>({
    where: [REAL, ...words.slice(0, 5).map((w) => `OWNNM1 LIKE ${quoted(`%${w}%`)}`)].join(' AND '),
    groupByFieldsForStatistics: 'OWNNM1',
    outStatistics: JSON.stringify([{ statisticType: 'count', onStatisticField: 'AUDPTYID', outStatisticFieldName: 'n' }]),
    orderByFields: 'n DESC', resultRecordCount: String(ROWS),
  });
  const found = new Map<string, number>();
  for (const { attributes: r } of got.features ?? []) {
    if (isCompany(r.OWNNM1)) found.set(ownerName(r.OWNNM1), (found.get(ownerName(r.OWNNM1)) ?? 0) + r.n);
  }
  // Names that start with what was typed come first.
  const first = (n: string) => (n.startsWith(words[0]) ? 0 : 1);
  return [...found].map(([name, properties]) => ({ name, properties }))
    .sort((a, b) => first(a.name) - first(b.name) || b.properties - a.properties || a.name.localeCompare(b.name));
}
