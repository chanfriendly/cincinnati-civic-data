import { addressKey, soqlAddress, matchesAddress } from './address';
import type { SODAQueryParams, OHGOIncident, OHGOConstruction, NeighborhoodLeadStats } from '../types';

// ─── Constants ────────────────────────────────────────────────────────────────

const SODA_BASE = 'https://data.cincinnati-oh.gov/resource';
// App token is VITE_ so it's in the client bundle (low sensitivity — just prevents rate-limiting)
const SOCRATA_TOKEN = import.meta.env.VITE_SOCRATA_APP_TOKEN ?? '';

// ─── SODA API ─────────────────────────────────────────────────────────────────

/**
 * Build a SODA API query string from a SODAQueryParams object.
 *
 * IMPORTANT: Socrata's query processor requires LITERAL parameter names like
 * $where, $limit, $order — it does NOT decode percent-encoded parameter names.
 * We encode only the VALUES (to handle spaces, quotes, etc.), not the keys.
 */
function buildSODAQuery(params: SODAQueryParams): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      // Key must be literal (e.g. "$where", not "%24where")
      // Value is encoded so spaces/special chars are safe
      parts.push(`${key}=${encodeURIComponent(String(value))}`);
    }
  }
  return parts.length > 0 ? '?' + parts.join('&') : '';
}

export interface SODAResponse<T> {
  data: T[];
  lastUpdated: string | null;
}

/**
 * Fetch records from a Socrata dataset using the SODA 2.1 API.
 * Returns { data, lastUpdated } — lastUpdated comes from the X-SODA-Updated header.
 *
 * Auth note: We pass the app token as the $$app_token QUERY PARAMETER, not as
 * the X-App-Token header. The header approach triggers a CORS preflight OPTIONS
 * request that Cincinnati's Socrata portal rejects with 403. The query param is
 * a "simple request" — no preflight, no 403.
 */
export async function fetchSODA<T>(
  uid: string,
  params: SODAQueryParams = {}
): Promise<SODAResponse<T>> {
  // Merge app token into query params so it never goes in a header
  const allParams: SODAQueryParams = SOCRATA_TOKEN
    ? { '$$app_token': SOCRATA_TOKEN, ...params }
    : { ...params };

  const url = `${SODA_BASE}/${uid}.json${buildSODAQuery(allParams)}`;

  let response: Response;
  try {
    response = await fetch(url); // no custom headers → no CORS preflight
  } catch {
    // Browsers each word this differently ("Failed to fetch", "Load failed"), none of it useful to a reader.
    throw new Error('The City’s data portal didn’t answer. It may be down, or your connection may have dropped.');
  }

  if (!response.ok) {
    // Try to surface the error message Socrata returns (often includes helpful detail)
    const body = await response.text().catch(() => '');
    // How the portal answers for a dataset the City has retired or made private.
    // (A bad app token is also a 403, so check the wording, not just the status.)
    if (/must be logged in|authentication.?required/i.test(body)) {
      console.warn(`Dataset ${uid} is no longer public (HTTP ${response.status})`);
      throw new Error('The City no longer gives the public access to this data.');
    }
    console.warn(`Dataset ${uid}: HTTP ${response.status}. ${body.slice(0, 300)}`);
    throw new Error(`The City’s data portal answered with an error (${response.status}).`);
  }

  const data: T[] = await response.json();
  // Socrata sometimes returns the last-modified date in this header
  const lastUpdated = response.headers.get('X-SODA-Updated') ?? null;

  return { data, lastUpdated };
}

// ─── Geo utilities ────────────────────────────────────────────────────────────

/**
 * Haversine distance between two lat/lng points — returns miles.
 */
export function distanceMiles(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 3959;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─── Formatters ───────────────────────────────────────────────────────────────

export function formatDate(dateString: string | Date | undefined | null): string {
  if (dateString === undefined || dateString === null) return 'Unknown';
  const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// ─── CAGIS / ArcGIS spatial queries ──────────────────────────────────────────

export interface CAGISFeature {
  attributes: Record<string, unknown>;
}

/**
 * Query an ArcGIS MapServer or FeatureServer layer with a single point
 * (point-in-polygon). Returns an array of matching features' attributes.
 *
 * The federal and County map servers occasionally drop a request, so a
 * failed request is tried once more before giving up.
 *
 * @param serviceUrl  Full URL to the layer, e.g.
 *   https://cagisonline.hamilton-co.org/arcgis/rest/services/Countywide_Layers/IdentifyLayers/MapServer/13
 * @param lat / lng   WGS-84 coordinates of the point to test
 */
export async function queryCAGISPoint(
  serviceUrl: string,
  lat: number,
  lng: number
): Promise<Record<string, unknown>[]> {
  const params = new URLSearchParams({
    geometry: `${lng},${lat}`,
    geometryType: 'esriGeometryPoint',
    spatialRel: 'esriSpatialRelIntersects',
    inSR: '4326',
    outFields: '*',
    returnGeometry: 'false',
    f: 'json',
  });
  const url = `${serviceUrl}/query?${params.toString()}`;
  for (let attempt = 1; ; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const resp = await fetch(url, { signal: controller.signal });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (data.error) throw new Error(data.error.message ?? 'ArcGIS error');
      return (data.features ?? []).map((f: CAGISFeature) => f.attributes ?? {});
    } catch {
      if (attempt >= 2) throw new Error(`Map service query failed: ${serviceUrl}`);
      await new Promise((r) => setTimeout(r, 700));
    } finally {
      clearTimeout(timeout);
    }
  }
}

// ─── Known CAGIS layer endpoints ─────────────────────────────────────────────
// Hamilton County CAGIS publishes layers both on ArcGIS Online (org
// JyZag7oO4NteHGiq) and on its own server, cagisonline.hamilton-co.org. Both
// send CORS headers (checked Dec 2026), so browsers can query them directly.

const CAGIS = 'https://cagisonline.hamilton-co.org/arcgis/rest/services';

/**
 * Cincinnati zoning district at a point, e.g. "SF-4" or "CN-P".
 * Source: CAGIS "Cincinnati Zoning", IdentifyLayers MapServer layer 13.
 * Fields: ZONING (district code), ZONE_ORD / ORD_NUMBER (ordinance), DIS_NAME
 * (the area named in the ordinance, not a description of the district).
 *
 * The dissolved layer used before (cincizone_dissolved_labeled) gave only a
 * broad category such as "Single Family", not the district.
 */
export async function fetchZoning(lat: number, lng: number) {
  return queryCAGISPoint(`${CAGIS}/Countywide_Layers/IdentifyLayers/MapServer/13`, lat, lng);
}

/**
 * FEMA flood zone at a point.
 * Source: FEMA National Flood Hazard Layer (NFHL), MapServer layer 28.
 * Key attributes: FLD_ZONE (e.g. "AE", "X", "AO"), ZONE_SUBTY, SFHA_TF.
 * A/AE/AH/AO (and V zones) = Special Flood Hazard Area (1% annual chance);
 * X shaded ("0.2 PCT ANNUAL CHANCE") = moderate; X = minimal.
 *
 * FEMA's service drops a share of requests. When it fails, the same flood
 * map is read from CAGIS's copy of FEMA's Hamilton County flood zones
 * (DFIRM 39061C), and each row is marked with VIA_CAGIS = true.
 */
export async function fetchFloodZone(lat: number, lng: number) {
  try {
    return await queryCAGISPoint('https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/28', lat, lng);
  } catch {
    const rows = await queryCAGISPoint(`${CAGIS}/Countywide_Layers/QueryLayers/MapServer/7`, lat, lng);
    return rows.map((r) => ({ ...r, VIA_CAGIS: true }));
  }
}

/**
 * Cincinnati historic district membership for a given point.
 * Source: Hamilton County CAGIS "Cincinnati Historic Districts" MapServer layer 3.
 * Key attributes: HD_NAME, TYPE, HD_ORD, ACRES
 *
 * NOTE: The previous CAGIS FeatureServer source (OpenData/FeatureServer/50) was removed
 * and now returns 400. This MapServer endpoint is the current authoritative source.
 */
export async function fetchHistoricDistrict(lat: number, lng: number) {
  return queryCAGISPoint(`${CAGIS}/Cincinnati/Cincinnati_Other_Districts/MapServer/3`, lat, lng);
}

export interface VotingPrecinct {
  /** e.g. "CINCINNATI 4-F" */
  name: string;
  /** Board of Elections precinct code, e.g. "0406" */
  code: string;
  /** Polling place name, address and entrance */
  location: string;
  address: string;
  city: string;
  zip: string;
  entrance: string;
}

/**
 * Hamilton County voting precinct and its polling place at a point.
 * Source: CAGIS "Hamilton County Voter Precincts", Other_Districts MapServer
 * layer 12. The ArcGIS Online layer used before (Open_Data FeatureServer 44)
 * no longer exists, so every address showed "no precinct found".
 */
export async function fetchVotingPrecinct(lat: number, lng: number): Promise<VotingPrecinct | null> {
  const rows = await queryCAGISPoint(`${CAGIS}/Countywide_Layers/Other_Districts/MapServer/12`, lat, lng);
  const a = rows[0];
  if (!a) return null;
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v));
  return {
    name: str(a.PRC_NAME),
    code: str(a.PRECINCT),
    location: str(a.LOCATION),
    address: str(a.ADDRESS),
    city: str(a.CITY),
    zip: str(a.ZIP),
    entrance: str(a.ENTRANCE),
  };
}

/**
 * Cincinnati parks within a given radius (miles) of a point.
 * Source: CAGIS "Parks_and_Green_Spaces" FeatureServer layer 0.
 *   https://services.arcgis.com/JyZag7oO4NteHGiq/arcgis/rest/services/Parks_and_Green_Spaces/FeatureServer/0
 * Fields: SHORT_NAME, PARKTYPE, Shape__Area (square feet — Ohio State Plane South)
 *
 * NOTE: OpenData/FeatureServer/46 (previous source) became inaccessible in 2026.
 * Public-access filter: exclude Schools, Cemeteries, and private facilities.
 * Results are normalized to the field names the UI expects (PARK_NAME, PARK_DESIGNATION, PARK_SIZE_ACRES).
 */
export async function fetchNearbyParks(lat: number, lng: number, radiusMiles = 0.5, maxResults = 25) {
  // A degree of longitude is shorter than a degree of latitude (about 54 vs
  // 69 miles here); using 69 for both made the box too narrow east–west.
  const dLat = radiusMiles / 69;
  const dLng = radiusMiles / (69 * Math.cos((lat * Math.PI) / 180));
  const envelope = `${lng - dLng},${lat - dLat},${lng + dLng},${lat + dLat}`;
  const params = new URLSearchParams({
    geometry: envelope,
    geometryType: 'esriGeometryEnvelope',
    spatialRel: 'esriSpatialRelIntersects',
    inSR: '4326',
    outFields: 'SHORT_NAME,PARKTYPE,Shape__Area',
    returnGeometry: 'false',
    resultRecordCount: String(maxResults),
    where: "PARKTYPE NOT IN ('Schools-Private', 'Schools-Public', 'Cemetery', 'Other Private', 'Clubs-Members Only')",
    f: 'json',
  });
  // Errors are thrown, not swallowed: an empty list would read as "no parks nearby".
  {
    const qResp = await fetch(
      `https://services.arcgis.com/JyZag7oO4NteHGiq/arcgis/rest/services/Parks_and_Green_Spaces/FeatureServer/0/query?${params.toString()}`
    );
    if (!qResp.ok) throw new Error(`Parks HTTP ${qResp.status}`);
    const data = await qResp.json();
    if (data.error) throw new Error(data.error.message ?? 'Parks error');
    // Normalize to field names the UI already expects.
    // Shape__Area is in SQUARE FEET: the layer is stored in Ohio State Plane
    // South (feet). It used to be divided by square meters per acre, which made
    // every park look 10.8x larger (Ault Park: 2,432 acres instead of ~226).
    return ((data.features ?? []) as CAGISFeature[]).map(f => {
      const a = f.attributes ?? {};
      const sqFeet = typeof a.Shape__Area === 'number' ? a.Shape__Area : 0;
      return {
        ...a,
        PARK_NAME: a.SHORT_NAME,
        PARK_DESIGNATION: a.PARKTYPE,
        PARK_SIZE_ACRES: sqFeet > 0 ? (sqFeet / 43560).toFixed(1) : null,
      } as Record<string, unknown>;
    });
  }
}

// ─── OHGO Ohio Traffic API ────────────────────────────────────────────────────
// Developer docs: https://publicapi.ohgo.com/docs/v1/resources
// Auth: api-key query param or Authorization: APIKEY {key} header.
// Register free at ohgo.com to get a key. Store as VITE_OHGO_API_KEY in .env.local.
// Geographic filter: radius={lat},{lng},{miles} OR region=cincinnati.

const OHGO_BASE = 'https://publicapi.ohgo.com/api/v1';
const OHGO_KEY = (import.meta as any).env?.VITE_OHGO_API_KEY as string | undefined;

/**
 * Internal helper — fetches any OHGO endpoint with the API key and a
 * geographic radius filter. Returns empty array if no key is configured
 * or if the request fails (network, CORS, etc.).
 */
async function fetchOHGOResource<T>(
  endpoint: string,
  params: Record<string, string> = {}
): Promise<T[]> {
  if (!OHGO_KEY) return []; // no key → graceful empty
  const qp = new URLSearchParams({ 'api-key': OHGO_KEY, ...params });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch(`${OHGO_BASE}/${endpoint}?${qp.toString()}`, {
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!resp.ok) throw new Error(`OHGO ${endpoint}: HTTP ${resp.status}`);
    const json = await resp.json();
    // OHGO returns { data: [...] } or a plain array depending on endpoint version
    return (Array.isArray(json) ? json : (json.data ?? [])) as T[];
  } catch {
    clearTimeout(timeout);
    return [];
  }
}

/** Active traffic incidents (accidents, flooding, road closures) within radius. */
export async function fetchOHGOIncidents(lat: number, lng: number, radiusMiles = 1): Promise<OHGOIncident[]> {
  const raw = await fetchOHGOResource<any>('incidents', {
    radius: `${lat},${lng},${radiusMiles}`,
  });
  return raw.map((r: any) => ({
    id: String(r.Id ?? r.id ?? ''),
    lat: parseFloat(String(r.Latitude ?? r.latitude ?? lat)),
    lng: parseFloat(String(r.Longitude ?? r.longitude ?? lng)),
    location: String(r.Location ?? r.location ?? ''),
    description: String(r.Description ?? r.description ?? ''),
    category: String(r.Category ?? r.category ?? ''),
    routeName: String(r.RouteName ?? r.route_name ?? ''),
    roadStatus: String(r.RoadStatus ?? r.road_status ?? ''),
  }));
}

/** Active construction and work zones within radius. */
export async function fetchOHGOConstruction(lat: number, lng: number, radiusMiles = 1): Promise<OHGOConstruction[]> {
  const raw = await fetchOHGOResource<any>('construction', {
    radius: `${lat},${lng},${radiusMiles}`,
  });
  return raw.map((r: any) => ({
    id: String(r.Id ?? r.id ?? ''),
    lat: parseFloat(String(r.Latitude ?? r.latitude ?? lat)),
    lng: parseFloat(String(r.Longitude ?? r.longitude ?? lng)),
    location: String(r.Location ?? r.location ?? ''),
    description: String(r.Description ?? r.description ?? ''),
    routeName: String(r.RouteName ?? r.route_name ?? ''),
  }));
}

/** True if VITE_OHGO_API_KEY is configured. Used to show setup instructions. */
export const ohgoEnabled = !!OHGO_KEY;

// ─── Neighborhood Lead Service Line Stats ─────────────────────────────────────

let _leadCachePromise: Promise<Map<string, NeighborhoodLeadStats>> | null = null;

/**
 * GCWW lead line replacement program records summarized by neighborhood
 * (scripts/build_lead.py → /data/lead_service_lines.json). Keyed by
 * neighborhood key. Suburban records are excluded by the build.
 */
export async function fetchNeighborhoodLeadStats(): Promise<Map<string, NeighborhoodLeadStats>> {
  if (_leadCachePromise) return _leadCachePromise;

  _leadCachePromise = (async () => {
    const resp = await fetch('/data/lead_service_lines.json');
    if (!resp.ok) throw new Error(`Lead data file not found: HTTP ${resp.status}`);
    const raw: Record<string, NeighborhoodLeadStats> = await resp.json();
    return new Map(Object.entries(raw));
  })();

  return _leadCachePromise;
}

/**
 * One record from Cincinnati Open Data `b4xq-u3su`, "GCWW Private-Side
 * One-off Lead Service Line Replacement".
 *
 * Material fields describe the pipe as it is NOW: once a replacement is
 * finished (status "Complete") they read copper, not lead.
 */
export interface LeadReplacementRecord {
  address?: string;
  /** Neighborhood or suburb name as GCWW spells it */
  adminarea?: string;
  municipality?: string;
  /** PB lead, LDNR lead (do not replace), CU copper, BR brass, GS galvanized… */
  privatematerialtype?: string;
  publicmaterialtype?: string;
  /** Complete, Do Not Replace, Notice To Proceed Sent, Owner Accepted, Pending Quote, Pending Owner Acceptance */
  status?: string;
  /** Private, Full (both sides) or Public Only */
  replacement?: string;
  replacement_date?: string;
  privatereplacedate?: string;
  publicreplacedate?: string;
}

/**
 * Search GCWW lead program records by street address. Returns up to 10
 * records.
 *
 * GCWW writes the same street several ways ("2355  AUBURN AVENUE",
 * "2687 SHAFFER AV"), so an address with a house number is matched on the
 * number, direction and main street word ("1600 Vine Street" finds
 * "1600 VINE ST"). Anything else is a plain substring match.
 * `cincinnatiOnly` drops records from the suburbs GCWW also serves.
 * Throws if the City's portal cannot be reached, so callers can tell a failed
 * search from an address with no records.
 */
export async function searchLeadByAddress(
  query: string,
  { cincinnatiOnly = false }: { cincinnatiOnly?: boolean } = {},
): Promise<LeadReplacementRecord[]> {
  const key = addressKey(query);
  // Escape quotes for SoQL and LIKE wildcards so "%" in the input is literal.
  const term = query.trim().toUpperCase().replace(/'/g, "''").replace(/[%_]/g, '');
  if (!key && term.length < 3) return [];
  const where = [
    key ? soqlAddress('address', key) : `upper(address) LIKE '%${term}%'`,
    cincinnatiOnly ? "municipality = 'Cincinnati'" : null,
  ].filter(Boolean).join(' AND ');
  const resp = await fetchSODA<LeadReplacementRecord>('b4xq-u3su', {
    $where: where,
    $select: 'address,adminarea,privatematerialtype,publicmaterialtype,status,replacement,replacement_date,privatereplacedate,publicreplacedate',
    $limit: key ? 50 : 10,
    $order: 'address ASC',
  });
  // LIKE is a substring match ("1600 %VINE%" also finds "1600 VINEYARD"): keep exact matches.
  const rows = key ? resp.data.filter((r) => matchesAddress(r.address, key)) : resp.data;
  return rows.slice(0, 10);
}
