/**
 * Which of the City's 50 neighborhoods a point falls in, from the canonical
 * boundaries in /data/sna_boundaries.geojson (City SNA geography, 2020).
 *
 * Address Lookup used the geocoder's own neighborhood names, which do not
 * match the City's neighborhoods and also name places outside the city
 * (Norwood, St. Bernard, Elmwood Place sit inside Cincinnati's outline but
 * are separate cities that City records do not cover).
 */

import { getNeighborhood, type Neighborhood } from '../data/neighborhoods';

type Position = [number, number]; // [lng, lat]

interface SnaFeature {
  properties: { SNA_NAME: string };
  geometry:
    | { type: 'Polygon'; coordinates: Position[][] }
    | { type: 'MultiPolygon'; coordinates: Position[][][] };
}

let boundaries: Promise<SnaFeature[]> | null = null;

function loadBoundaries(): Promise<SnaFeature[]> {
  if (!boundaries) {
    boundaries = fetch('/data/sna_boundaries.geojson')
      .then((r) => {
        if (!r.ok) throw new Error(`Neighborhood boundaries: HTTP ${r.status}`);
        return r.json();
      })
      .then((g: { features: SnaFeature[] }) => g.features)
      .catch((e) => {
        boundaries = null; // allow a retry on the next lookup
        throw e;
      });
  }
  return boundaries;
}

/** Ray casting: is (x, y) inside the ring? */
function inRing(x: number, y: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function inPolygon(x: number, y: number, rings: Position[][]): boolean {
  if (!rings.length || !inRing(x, y, rings[0])) return false;
  return !rings.slice(1).some((hole) => inRing(x, y, hole));
}

const polygonsOf = ({ geometry: g }: SnaFeature): Position[][][] => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

/**
 * The neighborhood containing the point, or null when the point is outside
 * every City neighborhood (outside city limits, or in an enclave such as
 * Norwood). Throws if the boundary file cannot be loaded.
 */
export async function neighborhoodAt(lat: number, lng: number): Promise<Neighborhood | null> {
  const features = await loadBoundaries();
  for (const f of features) {
    if (polygonsOf(f).some((rings) => inPolygon(lng, lat, rings))) {
      return getNeighborhood(f.properties.SNA_NAME) ?? null;
    }
  }
  return null;
}

/** Meters from a point to a neighborhood: 0 inside it, or else to the nearest corner of its outline. */
export async function metersTo(n: Neighborhood, lat: number, lng: number): Promise<number> {
  const outline = (await loadBoundaries()).filter((f) => getNeighborhood(f.properties.SNA_NAME)?.key === n.key).flatMap(polygonsOf);
  if (outline.some((rings) => inPolygon(lng, lat, rings))) return 0;
  const perLat = 111_320, perLng = perLat * Math.cos((lat * Math.PI) / 180);
  return Math.min(...outline.flat(2).map(([x, y]) => Math.hypot((x - lng) * perLng, (y - lat) * perLat)));
}
