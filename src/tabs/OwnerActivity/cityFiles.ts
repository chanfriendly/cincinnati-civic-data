/**
 * What the City's own files hold: the work permits at one building, and the
 * records under one company's name.
 *
 *  - Permits (uhjb-xac9) carry the county's parcel number, inside quotation
 *    marks. A permit can have several rows, so count permit numbers. The name
 *    on a permit is whoever applied, mostly a contractor, so it is never taken
 *    for the owner's.
 *  - Homes added and removed (xedz-tk7q) describes building permits in the
 *    inspectors' words and cuts names off after 30 letters.
 */

import words from '../../data/companyWords.json';
import { addressKey, matchesAddress, plainStreet, soqlAddress, soqlBox } from '../../utils/address';
import { fetchSODA } from '../../utils/api';
import { companyCase } from '../../utils/companies';
import { num, uniqueBy } from '../../utils/soql';
import { loadIncentives, type Incentive } from '../Displacement/incentiveFile';

// ── Permits at a building ───────────────────────────────────────────────────

export interface Permit {
  id: string;
  what: string;
  /** What the work is, as the City wrote it; only for some building permits. */
  detail: string | null;
  /** YYYY-MM-DD */
  applied: string | null;
  stands: string;
  url: string | null;
}

interface PermitRow {
  permitnum?: string; description?: string; permittype?: string; applieddate?: string; statuscurrentmapped?: string;
  link?: string; originaladdress1?: string; pin?: string; companyname?: string;
}

const WORK: Record<string, string> = {
  HVAC: 'Heating or cooling', 'Plumbing Permits': 'Plumbing', Alteration: 'Alterations', Repair: 'Repairs', 'New Building': 'New building',
  Addition: 'Addition', 'Fire Protection Systems': 'Sprinklers or fire alarms', 'Excavation/Fill': 'Digging or filling', Wrecking: 'Demolition',
  Signs: 'Sign', 'Elevator Permit': 'Elevator', 'Parking Lots': 'Parking lot', Fences: 'Fence', 'Misc. Structures': 'Another structure',
  'Non-Standard Permit Type': 'Another kind of permit', 'Certificates of Occupancy/Insp': 'Certificate of occupancy',
};
/** The same names inside a sentence, where they need "a" or "an". */
const IN_A_SENTENCE: Record<string, string> = {
  'New building': 'a new building', Addition: 'an addition', Sign: 'a sign', Elevator: 'an elevator', 'Parking lot': 'a parking lot',
  Fence: 'a fence', Wall: 'a wall', 'Swimming pool': 'a swimming pool', 'Certificate of occupancy': 'a certificate of occupancy',
  'Another kind of permit': 'another kind of work',
};
export const workInWords = (what: string) => IN_A_SENTENCE[what] ?? what.toLowerCase();
const BY_TYPE: Record<string, string> = { CBPCWALL: 'Wall', CBPCSWP: 'Swimming pool' };
const STANDS: Record<string, string> = {
  'Permit Finaled': 'Finished', 'Permit Issued': 'Approved, not marked finished', 'In Review': 'Being reviewed', 'Permit Withdrawn': 'Withdrawn',
  'Application Accepted': 'Applied for', EXPIRED: 'Expired', Approved: 'Approved', PAID: 'Approved',
};
const FIELDS = 'permitnum, description, permittype, applieddate, statuscurrentmapped, link, originaladdress1, pin, companyname';
const MOST = 1000;

const permitOf = (r: PermitRow): Permit => ({
  id: r.permitnum ?? '',
  what: BY_TYPE[r.permittype ?? ''] ?? WORK[r.description ?? ''] ?? r.description ?? 'Work',
  detail: null,
  applied: r.applieddate?.slice(0, 10) ?? null,
  stands: STANDS[r.statuscurrentmapped ?? ''] ?? r.statuscurrentmapped ?? 'Not given',
  url: r.link ? r.link.replace(/^http:/, 'https:') : null,
});

const GIVEN = new Set(words.givenNames);

/** The City's description of the work, unless it seems to name a person. */
function inWords(text: string | undefined): string | null {
  const t = (text ?? '').replace(/\s+/g, ' ').trim();
  if (t.length < 4 || t.toUpperCase().split(/[^A-Z]+/).some((w) => GIVEN.has(w))) return null;
  const calm = t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t;
  return calm.length > 140 ? `${calm.slice(0, 139).replace(/\s+\S*$/, '')}…` : calm;
}

/** Permits filed for these parcels or for this address since 2010, newest first. */
export async function permitsAt(parcels: string[], place: { street: string; lat: number; lng: number }): Promise<Permit[]> {
  const key = addressKey(place.street);
  // Enough for any building but a very large condo, whose permits are mostly under its address anyway.
  const pins = parcels.slice(0, 100);
  const where = [
    pins.length ? `pin in (${pins.map((p) => `'"${p}"'`).join(',')})` : '',
    key ? `(${soqlAddress('originaladdress1', key)} AND ${soqlBox('latitude', 'longitude', place.lat, place.lng, 150)})` : '',
  ].filter(Boolean).join(' OR ');
  if (!where) return [];
  const { data } = await fetchSODA<PermitRow>('uhjb-xac9', { $select: FIELDS, $where: where, $order: 'applieddate DESC', $limit: MOST });
  const ours = new Set(pins);
  const permits = uniqueBy(
    data.filter((r) => ours.has((r.pin ?? '').replace(/"/g, '')) || (key && matchesAddress(r.originaladdress1, key))),
    (r) => r.permitnum,
  ).map(permitOf);

  // Only a help: without it the list still says what kind of work each permit is for.
  try {
    const ids = permits.slice(0, 100).map((p) => `'${p.id}'`).join(',');
    if (ids) {
      const said = await fetchSODA<{ number_key?: string; permit_description?: string }>('xedz-tk7q', {
        $select: 'number_key, permit_description', $where: `number_key in (${ids})`, $limit: 200,
      });
      const byId = new Map(said.data.map((r) => [r.number_key, inWords(r.permit_description)]));
      for (const p of permits) p.detail = byId.get(p.id) ?? null;
    }
  } catch (e) {
    console.error('Descriptions of the work:', e);
  }
  return permits;
}

// ── Under a company's name ──────────────────────────────────────────────────

/** Endings that say what kind of company it is, not which one. */
const ENDINGS = new Set(['LLC', 'INC', 'LTD', 'LIMITED', 'LP', 'LLP', 'CORP', 'CORPORATION', 'INCORPORATED', 'CO', 'COMPANY']);

/** The words that tell one company from another: "The Sawyer Place Co." is SAWYER PLACE. */
export function core(name: string): string[] {
  const w = name.toUpperCase().replace(/&/g, ' AND ').replace(/[.'’]/g, '').split(/[^A-Z0-9]+/).filter(Boolean);
  while (w.length > 1 && ENDINGS.has(w[w.length - 1])) w.pop();
  while (w.length > 1 && w[0] === 'THE') w.shift();
  return w;
}

export interface Homes { id: string; address: string; added: number; removed: number; issued: string | null }
export interface UnderName {
  incentives: Incentive[];
  homes: Homes[];
  permits: Permit[];
  /** Files that didn't answer. */
  failed: string[];
}

interface HomesRow { title?: string; address?: string; units_added?: string; units_removed?: string; issued_date?: string; number_key?: string }

/** Records in three City files under exactly this name, whatever its ending and punctuation. */
export async function underName(name: string): Promise<UnderName> {
  // As people would write it on a form: "City of Cincinnati", not "Cincinnati City of".
  const ours = core(companyCase(name));
  const same = (other: string | undefined) => !!other && core(other).join(' ') === ours.join(' ');
  const like = (field: string, text: string[]) => `upper(${field}) LIKE '%${text.map((w) => w.replace(/'/g, "''")).join('%')}%'`;
  /** A name cut off after 30 letters. */
  const cut = (other: string | undefined) => {
    const t = (other ?? '').trim();
    return same(t) || (t.length >= 29 && core(companyCase(name)).join(' ').startsWith(t.toUpperCase().replace(/&/g, 'AND').replace(/[^A-Z0-9 ]/g, '').replace(/^THE /, '').trim()));
  };

  const [incentives, homes, permits] = await Promise.allSettled([
    loadIncentives().then((all) => all.filter((i) => same(i.org))),
    fetchSODA<HomesRow>('xedz-tk7q', {
      $select: 'title, address, units_added, units_removed, issued_date, number_key',
      // Whole words that surely come before the 30th letter.
      $where: `${like('title', ours.filter((_, i) => ours.slice(0, i + 1).join(' ').length <= 24))} AND (units_added::number > 0 OR units_removed::number > 0)`,
      $order: 'issued_date DESC', $limit: MOST,
    }).then(({ data }) => uniqueBy(data.filter((r) => cut(r.title)), (r) => r.number_key).map((r): Homes => ({
      id: r.number_key ?? '', address: r.address ? plainStreet(r.address) : 'No address', added: num(r.units_added), removed: num(r.units_removed),
      issued: r.issued_date?.replace(/^(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3') ?? null,
    }))),
    fetchSODA<PermitRow>('uhjb-xac9', { $select: FIELDS, $where: like('companyname', ours), $order: 'applieddate DESC', $limit: MOST })
      .then(({ data }) => uniqueBy(data.filter((r) => same((r.companyname ?? '').replace(/"/g, ''))), (r) => r.permitnum)
        .map((r) => ({ ...permitOf(r), detail: r.originaladdress1 ? plainStreet(r.originaladdress1) : null }))),
  ]);
  const got = <T,>(r: PromiseSettledResult<T[]>) => (r.status === 'fulfilled' ? r.value : []);
  const failed = [
    incentives.status === 'rejected' && 'incentives', homes.status === 'rejected' && 'homes added and removed', permits.status === 'rejected' && 'building permits',
  ].filter((f): f is string => !!f);
  if (failed.length === 3) throw new Error('The City’s files didn’t answer.');
  return { incentives: got(incentives), homes: got(homes), permits: got(permits), failed };
}
