/**
 * Finding the point on the map for a typed address, using Mapbox.
 *
 * Only addresses in Hamilton County are offered: the county's maps, its polling
 * places and Metro's stops end at the county line, so an address in Kentucky
 * would wrongly show no parks and no buses.
 */

import { addressKey, matchesAddress, streetName } from '../../utils/address';

const KEY = import.meta.env.VITE_GEOCODING_API_KEY as string | undefined;

/** Without a key the address search is switched off. */
export const canLookUp = !!KEY;

export interface Place {
  /** "801 Plum Street" */
  street: string;
  /** "Cincinnati, Ohio 45202" */
  town: string;
  lat: number;
  lng: number;
  /** The spot was worked out from the numbers at each end of the block, so it can be some doors off. */
  estimated: boolean;
}

export interface Found {
  places: Place[];
  /** A street that fits better than any numbered address does: "Baltimore Avenue", which has no 19. */
  street: string | null;
}

interface Feature {
  /** The house number; missing when only the street was found. */
  address?: string;
  text: string;
  place_name: string;
  center: [number, number];
  properties: { accuracy?: string };
  /** What it is part of; the county is a "district". */
  context?: Array<{ id: string; text: string }>;
}

/** Of the streets offered, the one with the name that was typed: "Vine St" is Vine Street before it is Short Vine Street. */
function streetMeant(streets: string[], typed: string): string {
  const { whole } = streetName(typed.split(',')[0].replace(/^\s*\d+[a-z]?\s+/i, ''));
  return streets.find((s) => streetName(s).whole === whole) ?? streets[0];
}

/** Hamilton County and its edges. */
const BOX = '-84.82,39.03,-84.26,39.35';
/** Near the middle of Cincinnati, so that a street several towns share comes up here first. */
const NEAR = '-84.505,39.14';

export async function findAddress(text: string, signal?: AbortSignal): Promise<Found> {
  const res = await fetch(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(text)}.json`
    + `?country=US&types=address&limit=8&bbox=${BOX}&proximity=${NEAR}&access_token=${KEY}`,
    { signal },
  );
  if (!res.ok) throw new Error(`Address finder: HTTP ${res.status}`);
  const features = (((await res.json()).features ?? []) as Feature[])
    .filter((f) => f.context?.some((c) => c.id.startsWith('district') && c.text === 'Hamilton County'));
  return {
    places: features.filter((f) => f.address).map((f) => {
      const [street, ...rest] = f.place_name.split(',').map((s) => s.trim());
      return {
        street, town: rest.slice(0, 2).join(', '), lat: f.center[1], lng: f.center[0],
        estimated: f.properties.accuracy === 'interpolated',
      };
    }),
    // Best match first, so a street at the top means the number wasn't found on it.
    street: features[0] && !features[0].address ? streetMeant(features.filter((f) => !f.address).map((f) => f.text), text) : null,
  };
}

/**
 * The one address that was plainly meant, or null when there is a choice to
 * make: "3400 Reading Rd" is in Cincinnati and in Reading, and the first match
 * for "100 Main St" is on Joe Nuxhall Way.
 */
export function plainlyMeant(places: Place[], typed: string): Place | null {
  const key = addressKey(typed);
  const same = key ? places.filter((p) => matchesAddress(p.street, key)) : [];
  return same.length === 1 ? same[0] : null;
}
