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

/**
 * The neighborhood containing the point, or null when the point is outside
 * every City neighborhood (outside city limits, or in an enclave such as
 * Norwood). Throws if the boundary file cannot be loaded.
 */
export async function neighborhoodAt(lat: number, lng: number): Promise<Neighborhood | null> {
  const features = await loadBoundaries();
  for (const f of features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    if (polys.some((rings) => inPolygon(lng, lat, rings))) {
      return getNeighborhood(f.properties.SNA_NAME) ?? null;
    }
  }
  return null;
}

/**
 * Area-weighted center of a neighborhood's boundary as [lat, lng], or null if
 * the neighborhood is not in the boundary file. Holes are ignored, which moves
 * the point very little for these shapes.
 */
export async function neighborhoodCenter(key: string): Promise<[number, number] | null> {
  const features = await loadBoundaries();
  const f = features.find((x) => getNeighborhood(x.properties.SNA_NAME)?.key === key);
  if (!f) return null;
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  let area = 0, cx = 0, cy = 0;
  for (const rings of polys) {
    const ring = rings[0];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x0, y0] = ring[j];
      const [x1, y1] = ring[i];
      const cross = x0 * y1 - x1 * y0;
      area += cross;
      cx += (x0 + x1) * cross;
      cy += (y0 + y1) * cross;
    }
  }
  if (!area) return null;
  return [cy / (3 * area), cx / (3 * area)];
}
