/**
 * House numbers in the City's code enforcement file (cncm-znd6).
 *
 * That file drops a digit and the zero after it, wherever the two first come in
 * an address. 2408 HIGHLAND AV is written "28 HIGHLAND AV", 1003 KREIS LN is
 * "3 KREIS LN", and 2000 RADCLIFF DR has no number at all. It happens to about
 * three addresses in ten, in every year of the file (found December 2026). The
 * City's other files are fine. The spot on the map is right, so the county's
 * list of addresses tells which building was meant.
 *
 * If the City repairs the file, nothing here has to change.
 */

import type { AddressKey } from '../../utils/address';
import { num, uniqueBy } from '../../utils/soql';
import { addressesNear, numbered, sameName } from '../OwnerActivity/county';

/** How far from a case's spot its building can be, in meters. Most are within 10. */
const REACH_M = 45;

const PAIR = /[1-9]0/;
const cut = (house: string) => house.replace(PAIR, '').replace(/^0+/, '');
/** Whether the file would write this building's address this way. The pair can also be in the street: 119 W 70TH ST is "119 W TH ST". */
const written = (house: number, street: string, asHouse: string, asStreet: string) =>
  (PAIR.test(String(house))
    ? cut(String(house)) === asHouse && sameName(street, asStreet)
    : String(house) === asHouse && (sameName(street, asStreet) || sameName(numbered(street).replace(PAIR, ''), asStreet)));

/** The same address the way that file writes it. */
export const cutKey = (key: AddressKey): AddressKey =>
  (PAIR.test(key.num) ? { ...key, num: cut(key.num) } : { ...key, word: key.word.replace(PAIR, '') });

interface CaseAt { full_address?: string; latitude?: string; longitude?: string }

/**
 * Each case's house number, from the building on the county's list nearest to
 * it that the file would write that way. Null where there is none, or when the
 * county doesn't answer: the number the City gives may then be cut short.
 */
export async function houseNumbers<T extends CaseAt>(cases: T[]): Promise<Map<T, { house: number | null; street: string }>> {
  const read = cases.map((c) => {
    const [, house, street] = (c.full_address ?? '').toUpperCase().replace(/\s+/g, ' ').match(/^ ?(\d*) ?(.*?) ?$/)!;
    return { c, house, street, lat: num(c.latitude), lng: num(c.longitude) };
  });
  const spots = uniqueBy(read.filter((r) => r.lat && r.lng), (r) => `${r.lat},${r.lng}`);
  const listed = await addressesNear(spots, REACH_M).catch(() => []);
  return new Map(read.map(({ c, house, street, lat, lng }) => {
    const perLng = 111_320 * Math.cos((lat * Math.PI) / 180);
    let nearest: { house: number; m: number } | null = null;
    for (const { numbers, street: theirs, at } of listed) {
      // Measured to the middle of the property, so a large one can be farther than the reach.
      const m = Math.hypot((at.lat - lat) * 111_320, (at.lng - lng) * perLng);
      if (m > REACH_M * 2 || (nearest && m >= nearest.m)) continue;
      const mine = numbers.find((n) => written(n, theirs, house, street));
      if (mine !== undefined) nearest = { house: mine, m };
    }
    return [c, { house: nearest?.house ?? null, street }];
  }));
}
