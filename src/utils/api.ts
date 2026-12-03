import { resolveNeighborhoodKey } from '../data/neighborhoods';
import { addressKey, soqlAddress, matchesAddress } from './address';
import type { SODAQueryParams, OHGOIncident, OHGOCamera, OHGOConstruction, NeighborhoodDisabilityStats, NeighborhoodLeadStats, NeighborhoodEJStats, NeighborhoodRacialEquityStats, NeighborhoodHMDAStats, NeighborhoodHUDStats } from '../types';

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

  const response = await fetch(url); // no custom headers → no CORS preflight

  if (!response.ok) {
    // Try to surface the error message Socrata returns (often includes helpful detail)
    const body = await response.text().catch(() => '');
    throw new Error(
      `SODA API error for dataset ${uid}: HTTP ${response.status}${body ? ` — ${body.slice(0, 200)}` : ''}`
    );
  }

  const data: T[] = await response.json();
  // Socrata sometimes returns the last-modified date in this header
  const lastUpdated = response.headers.get('X-SODA-Updated') ?? null;

  return { data, lastUpdated };
}

// ─── AI (removed) ─────────────────────────────────────────────────────────────
// The OpenRouter-backed callAI/callClaude helpers were removed in Jul 2026 —
// no maintainer or funding for the AI features. If a future contributor wants to
// restore them, the helpers, prompts, and UI live in git history (see CHANGELOG
// Session 36) and the serverless proxy needs its /api/openrouter/ branch back.

// ─── Census ───────────────────────────────────────────────────────────────────

/**
 * Fetch ACS 5-Year data via the local proxy.
 * Key is injected server-side by the Vite dev proxy / Cloudflare Worker.
 */
export async function fetchCensus(
  year: number,
  variables: string,
  geoQuery: string
): Promise<string[][]> {
  const url = `/api/census/${year}/acs/acs5?get=${variables}&${geoQuery}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Census API error: HTTP ${response.status}`);
  }
  return response.json();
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

/**
 * Calculate the centroid of a GeoJSON polygon ring (first ring of first poly).
 * Returns [lat, lng].
 */
export function calculateCentroid(coordinates: number[][][]): [number, number] {
  let sumLat = 0, sumLon = 0, count = 0;
  for (const ring of coordinates) {
    for (const [lon, lat] of ring) {
      sumLat += lat;
      sumLon += lon;
      count++;
    }
  }
  return [sumLat / count, sumLon / count];
}

/**
 * Normalize a neighborhood name to title case for cross-dataset comparison.
 */
export function normalizeNeighborhoodName(name: string): string {
  return name
    .toLowerCase()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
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

export function formatCurrency(
  value: number | string | undefined,
  opts: { decimals?: number; prefix?: string } = {}
): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (num === undefined || num === null || isNaN(num as number)) return 'N/A';
  const { decimals = 0, prefix = '$' } = opts;
  return (
    prefix +
    (num as number).toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

export function formatPercent(value: number | string | undefined, decimals = 1): string {
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (num === undefined || num === null || isNaN(num as number)) return 'N/A';
  return (num as number).toFixed(decimals) + '%';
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

/** Plain-language family for a Cincinnati zoning district code (Zoning Code, Title XIV). */
export function zoningFamily(code: string): string | null {
  const c = code.toUpperCase();
  const families: [RegExp, string][] = [
    [/^SF/, 'Single-family residential'],
    [/^RM/, 'Multi-family residential'],
    [/^(CN|CC|CG)/, 'Commercial'],
    [/^DD/, 'Downtown development'],
    [/^O[LG]/, 'Office'],
    [/^M[LGE]/, 'Manufacturing'],
    [/^RF/, 'Riverfront'],
    [/^IR/, 'Institutional–residential'],
    [/^PR/, 'Parks and recreation'],
    [/^PD/, 'Planned development'],
    [/^UM/, 'Urban mix'],
  ];
  return families.find(([re]) => re.test(c))?.[1] ?? null;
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

// ─── USDA Food Access Research Atlas (FARA 2019) ──────────────────────────────

/**
 * FARA record for a single Hamilton County census tract.
 * Source: USDA ERS FARA_2019 MapServer Layer 1
 * (Low Income and Low Access at 1 and 10 miles — urban definition).
 */
export interface FARARecord {
  geoid: string;
  lat: number | null;        // tract polygon centroid lat (from ArcGIS returnCentroid)
  lon: number | null;        // tract polygon centroid lng
  lila: number;              // 1 = food desert: low income AND low access (1mi/10mi)
  lilaHalf: number;          // 1 = food desert at stricter 0.5mi threshold
  lilaVehicle: number;       // 1 = low income + low vehicle access
  lowIncome: number;         // 1 = low income tract
  povertyRate: number;       // tract poverty rate (%)
  medianFamilyIncome: number | null;
  pop: number;               // POP2010
  noVehicle: number;         // 1 = HUNVFlag (low vehicle access)
}

/**
 * Fetch food access data for all Hamilton County census tracts from the USDA
 * Food Access Research Atlas 2019 ArcGIS REST service.
 *
 * The service is a public ERS GIS endpoint with CORS enabled.
 * Hamilton County, OH = FIPS 39061 — all tract GEOIDs start with "39061".
 * Layer 1 = the feature layer (layer 0 is a group layer with no geometry/fields).
 */
export async function fetchFARAHamilton(): Promise<FARARecord[]> {
  const params = new URLSearchParams({
    where: "GEOID10 LIKE '39061%'",
    outFields: 'GEOID10,LILATracts_1And10,LILATracts_halfAnd10,LILATracts_Vehicle,LowIncomeTracts,PovertyRate,MedianFamilyIncome,POP2010,HUNVFlag',
    f: 'json',
    // Request geometry so we can compute each tract's centroid locally.
    // This avoids the 2010-vs-2020 GEOID mismatch when joining with ACS 2022.
    // returnCentroid=true is NOT supported on ArcGIS Server 12.0 (USDA ERS).
    returnGeometry: 'true',
    outSR: '4326',
    resultRecordCount: '1000',
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const resp = await fetch(
      `https://gisportal.ers.usda.gov/server/rest/services/FARA/FARA_2019/MapServer/1/query?${params.toString()}`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);
    if (!resp.ok) throw new Error(`FARA HTTP ${resp.status}`);
    const data = await resp.json();
    if (data.error) throw new Error(data.error.message ?? 'FARA error');
    return ((data.features ?? []) as any[]).map((f: any) => {
    // Compute centroid from the first ring of the polygon geometry (esriGeometryPolygon).
    // ArcGIS returns rings as [[lon, lat], ...] pairs in outSR=4326.
    let lat: number | null = null;
    let lon: number | null = null;
    const rings: number[][] | undefined = f.geometry?.rings?.[0];
    if (rings && rings.length > 0) {
      let sumLat = 0, sumLon = 0;
      for (const [x, y] of rings) { sumLon += x; sumLat += y; }
      lat = sumLat / rings.length;
      lon = sumLon / rings.length;
    }
    return ({
      geoid: String(f.attributes.GEOID10),
      lat,
      lon,
      lila: f.attributes.LILATracts_1And10 ?? 0,
      lilaHalf: f.attributes.LILATracts_halfAnd10 ?? 0,
      lilaVehicle: f.attributes.LILATracts_Vehicle ?? 0,
      lowIncome: f.attributes.LowIncomeTracts ?? 0,
      povertyRate: f.attributes.PovertyRate ?? 0,
      medianFamilyIncome: f.attributes.MedianFamilyIncome ?? null,
      pop: f.attributes.POP2010 ?? 0,
      noVehicle: f.attributes.HUNVFlag ?? 0,
    });
  });
  } catch {
    clearTimeout(timeout);
    throw new Error('FARA food access data unavailable');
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

/** ODOT traffic cameras within radius — includes snapshot thumbnail URLs. */
export async function fetchOHGOCameras(lat: number, lng: number, radiusMiles = 1): Promise<OHGOCamera[]> {
  const raw = await fetchOHGOResource<any>('cameras', {
    radius: `${lat},${lng},${radiusMiles}`,
  });
  return raw.map((r: any) => ({
    id: String(r.Id ?? r.id ?? ''),
    lat: parseFloat(String(r.Latitude ?? r.latitude ?? lat)),
    lng: parseFloat(String(r.Longitude ?? r.longitude ?? lng)),
    location: String(r.Location ?? r.location ?? ''),
    description: String(r.Description ?? r.description ?? ''),
    views: (r.CameraViews ?? r.camera_views ?? []).map((v: any) => ({
      direction: String(v.Direction ?? v.direction ?? ''),
      smallUrl: String(v.SmallUrl ?? v.small_url ?? ''),
      largeUrl: String(v.LargeUrl ?? v.large_url ?? ''),
      mainRoute: String(v.MainRoute ?? v.main_route ?? ''),
    })),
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

// ─── Neighborhood Census (ACS) Stats ──────────────────────────────────────────

/**
 * One neighborhood's American Community Survey figures, built by
 * scripts/build_acs.py: tract estimates apportioned to the City's 50
 * neighborhoods with census-block population weights; medians recomputed
 * from the apportioned distributions.
 */
export interface NeighborhoodCensusStats {
  name: string;
  population: number;
  households: number | null;
  medianHouseholdIncome: number | null;
  medianGrossRent: number | null;
  renterHouseholds: number | null;
  /** % of occupied homes that are rented */
  renterShare: number | null;
  /** % of renter households paying 30% or more of income on rent */
  rentBurdenRate: number | null;
  /** % of renter households paying 50% or more */
  severeRentBurdenRate: number | null;
  povertyRate: number | null;
  vacancyRate: number | null;
  tractCount: number;
}

/** The same figures for Cincinnati as a whole, straight from the Census "place" geography. */
export interface CityCensusStats {
  population: number;
  medianHouseholdIncome: number | null;
  medianGrossRent: number | null;
  medianAge: number | null;
  povertyRate: number | null;
  renterShare: number | null;
  rentBurdenRate: number | null;
  severeRentBurdenRate: number | null;
}

export interface AcsMeta {
  source: string;
  year: number;
  /** e.g. "ACS 5-year 2020–2024" */
  vintageLabel: string;
  method: string;
  asOf: string;
}

export interface NeighborhoodAcsData {
  meta: AcsMeta | null;
  city: CityCensusStats | null;
  /** Keyed by neighborhood key (src/data/neighborhoods.ts) */
  neighborhoods: Map<string, NeighborhoodCensusStats>;
}

/**
 * Key for any spelling of a Cincinnati neighborhood ("Mt. Adams",
 * "MOUNT ADAMS", "Lower Price Hill", "OTR"…) — the key every file in
 * public/data uses. Falls back to lowercase letters/digits for anything that
 * is not one of the 50 neighborhoods.
 */
export function stripNeighborhoodName(name: string): string {
  return resolveNeighborhoodKey(name);
}

let _acsPromise: Promise<NeighborhoodAcsData> | null = null;

/** Load /data/neighborhood_acs.json once per page load. */
export function fetchNeighborhoodAcs(): Promise<NeighborhoodAcsData> {
  if (_acsPromise) return _acsPromise;
  _acsPromise = (async () => {
    const resp = await fetch('/data/neighborhood_acs.json');
    if (!resp.ok) throw new Error(`ACS data file: HTTP ${resp.status}`);
    const raw = await resp.json();
    if (!raw || Array.isArray(raw) || !raw.neighborhoods) {
      // Pre-2026 tract-level format: no neighborhood figures until build_acs.py runs.
      return { meta: null, city: null, neighborhoods: new Map() };
    }
    return {
      meta: raw.meta ?? null,
      city: raw.city ?? null,
      neighborhoods: new Map(Object.entries(raw.neighborhoods as Record<string, NeighborhoodCensusStats>)),
    };
  })();
  return _acsPromise;
}

/** Neighborhood ACS figures keyed by neighborhood key. */
export async function fetchNeighborhoodCensusStats(): Promise<Map<string, NeighborhoodCensusStats>> {
  return (await fetchNeighborhoodAcs()).neighborhoods;
}

// ─── Neighborhood Disability Stats ────────────────────────────────────────────

let _disabilityCachePromise: Promise<Map<string, NeighborhoodDisabilityStats>> | null = null;

/**
 * Load pre-computed ACS disability statistics for every Cincinnati neighborhood.
 * Returns a Map keyed by stripNeighborhoodName() output (lowercase alphanumeric).
 *
 * Data source: /data/neighborhood_disability.json
 * Generated by: scripts/build_disability.py (run locally — Census API is blocked
 * from the Cowork sandbox due to network restrictions).
 *
 * If the file is empty ({}) — i.e., the build script has not been run yet —
 * the returned Map will be empty. The Accessibility tab handles this gracefully
 * by showing a "data not yet loaded" notice with build instructions.
 */
export async function fetchNeighborhoodDisabilityStats(): Promise<Map<string, NeighborhoodDisabilityStats>> {
  if (_disabilityCachePromise) return _disabilityCachePromise;

  _disabilityCachePromise = (async () => {
    const resp = await fetch('/data/neighborhood_disability.json');
    if (!resp.ok) throw new Error(`Disability data file not found: HTTP ${resp.status}`);
    const raw: Record<string, NeighborhoodDisabilityStats> = await resp.json();
    const result = new Map<string, NeighborhoodDisabilityStats>();
    for (const [key, value] of Object.entries(raw)) {
      result.set(key, value);
    }
    return result;
  })();

  return _disabilityCachePromise;
}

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

// ─── EPA EJScreen ─────────────────────────────────────────────────────────────

/**
 * Pre-computed EPA EJScreen 2023 environmental justice indicators per neighborhood.
 * Built by `scripts/build_ejscreen.py` from the EJScreen 2023 tract-level CSV
 * (preserved by PEDP after EPA took down the REST API in February 2025).
 *
 * Returns {} if the build script hasn't been run yet — the Explorer degrades
 * gracefully (EJ dimension shows as unavailable).
 */
let _ejCachePromise: Promise<Map<string, NeighborhoodEJStats>> | null = null;

export async function fetchNeighborhoodEJStats(): Promise<Map<string, NeighborhoodEJStats>> {
  if (_ejCachePromise) return _ejCachePromise;

  _ejCachePromise = (async () => {
    const resp = await fetch('/data/neighborhood_ejscreen.json');
    if (!resp.ok) throw new Error(`EJScreen data file not found: HTTP ${resp.status}`);
    const raw: Record<string, NeighborhoodEJStats> = await resp.json();
    const result = new Map<string, NeighborhoodEJStats>();
    for (const [key, value] of Object.entries(raw)) {
      result.set(key, value);
    }
    return result;
  })();

  return _ejCachePromise;
}

// ─── Racial Equity ────────────────────────────────────────────────────────────

/**
 * Pre-computed ACS race-disaggregated equity statistics per neighborhood.
 * Built by `scripts/build_racial_equity.py` from ACS 5-Year 2022.
 *
 * Returns an empty Map if the build script hasn't been run yet.
 * The RacialEquitySection handles this gracefully with a build notice.
 */
let _racialEquityCachePromise: Promise<Map<string, NeighborhoodRacialEquityStats>> | null = null;

export async function fetchNeighborhoodRacialEquityStats(): Promise<Map<string, NeighborhoodRacialEquityStats>> {
  if (_racialEquityCachePromise) return _racialEquityCachePromise;

  _racialEquityCachePromise = (async () => {
    const resp = await fetch('/data/neighborhood_racial_equity.json');
    if (!resp.ok) throw new Error(`Racial equity data not found: HTTP ${resp.status}`);
    const raw: Record<string, NeighborhoodRacialEquityStats> = await resp.json();
    const map = new Map<string, NeighborhoodRacialEquityStats>();
    for (const [key, val] of Object.entries(raw)) {
      map.set(key, val);
    }
    return map;
  })();

  return _racialEquityCachePromise;
}

// ─── HMDA Mortgage Lending ────────────────────────────────────────────────────

/**
 * Pre-computed CFPB HMDA mortgage lending outcomes per neighborhood.
 * Built by `scripts/build_hmda.py` from the HMDA Data Browser API (no auth).
 *
 * Includes a special '_county' key with Hamilton County totals — used for the
 * county-level benchmark display at the top of the mortgage section.
 *
 * Returns an empty Map if the build script hasn't been run yet.
 */
let _hmdaCachePromise: Promise<Map<string, NeighborhoodHMDAStats>> | null = null;

export async function fetchNeighborhoodHMDAStats(): Promise<Map<string, NeighborhoodHMDAStats>> {
  if (_hmdaCachePromise) return _hmdaCachePromise;

  _hmdaCachePromise = (async () => {
    const resp = await fetch('/data/neighborhood_hmda.json');
    if (!resp.ok) throw new Error(`HMDA data not found: HTTP ${resp.status}`);
    const raw: Record<string, NeighborhoodHMDAStats> = await resp.json();
    const map = new Map<string, NeighborhoodHMDAStats>();
    for (const [key, val] of Object.entries(raw)) {
      map.set(key, val);
    }
    return map;
  })();

  return _hmdaCachePromise;
}

// ─── HUD Affordable Housing ───────────────────────────────────────────────────

let _hudCachePromise: Promise<Map<string, NeighborhoodHUDStats>> | null = null;

export async function fetchNeighborhoodHUDStats(): Promise<Map<string, NeighborhoodHUDStats>> {
  if (_hudCachePromise) return _hudCachePromise;

  _hudCachePromise = (async () => {
    const resp = await fetch('/data/hud_affordable_housing.json');
    if (!resp.ok) throw new Error(`HUD data not found: HTTP ${resp.status}`);
    const raw: Record<string, NeighborhoodHUDStats> = await resp.json();
    const map = new Map<string, NeighborhoodHUDStats>();
    for (const [key, val] of Object.entries(raw)) {
      map.set(key, val);
    }
    return map;
  })();

  return _hudCachePromise;
}

// ─── City Revenue (Socrata a9hy-bv25) ─────────────────────────────────────────

/**
 * One row of aggregated Cincinnati revenue data — per fiscal year, per resource category.
 * Raw dataset a9hy-bv25 is accounting-line-level; we aggregate server-side via SODA.
 */
export interface CityRevenueRow {
  fiscal_year: string;      // e.g. "2024"
  resource_name: string;    // e.g. "CITY INCOME TAX"
  total: number;            // sum of positive amounts in that fiscal_year + resource_name
}

/**
 * Broad-category buckets we roll the ~hundreds of raw resource_name values into
 * for display. Pure string matching; no AI involved. The classifier is a
 * deterministic function so two viewers see the same numbers.
 */
export type RevenueCategory =
  | 'Income Tax'
  | 'Property Tax'
  | 'Utility Charges'
  | 'Charges for Services'
  | 'Licenses, Fines & Permits'
  | 'Intergovernmental'
  | 'Investment Income'
  | 'Internal Transfers'
  | 'Other';

/**
 * Classify a raw Cincinnati revenue resource_name into one of our display buckets.
 *
 * This is an editable classifier, not an authoritative CAFR mapping. If a line
 * is miscategorized, fix it here — deterministic behavior beats cleverness.
 */
export function classifyRevenue(resourceName: string): RevenueCategory {
  const n = resourceName.toUpperCase();
  if (n.includes('INCOME TAX') || n.includes('EARNINGS TAX')) return 'Income Tax';
  if (n.includes('REAL ESTATE TAX') || n.includes('PROPERTY TAX')) return 'Property Tax';
  if (n.includes('WATER') || n.includes('SEWER') || n.includes('STORMWATER')) return 'Utility Charges';
  if (n.includes('TRANSFER OF FUNDS') || n.includes('INTERDEPARTMENTAL')) return 'Internal Transfers';
  if (n.includes('INTEREST') || n.includes('INVESTMENT')) return 'Investment Income';
  if (n.includes('STATE SHARE') || n.includes('FEDERAL') || n.includes('HAMILTON COUNTY') ||
      n.includes('GRANT') || n.includes('INTERGOVERNMENTAL')) return 'Intergovernmental';
  if (n.includes('LICENSE') || n.includes('PERMIT') || n.includes('FINE') ||
      n.includes('FORFEIT') || n.includes('TICKET')) return 'Licenses, Fines & Permits';
  if (n.includes('PARKING') || n.includes('ADMISSION') || n.includes('CHARGE') ||
      n.includes('FEE') || n.includes('SALE') || n.includes('RENTAL')) return 'Charges for Services';
  return 'Other';
}

/**
 * Fetch Cincinnati city revenue, server-aggregated by fiscal_year × resource_name.
 *
 * Returns positive-amount sums only (filters refunds / corrections). Orders by
 * fiscal_year desc, then total desc, so the largest recent categories are first.
 *
 * Dataset: https://data.cincinnati-oh.gov/Fiscal-Sustainability/City-of-Cincinnati-Revenue/a9hy-bv25
 * Coverage: FY 2014 to present, updated daily.
 */
export async function fetchCityRevenue(): Promise<CityRevenueRow[]> {
  type Row = { fiscal_year?: string; resource_name?: string; total?: string };
  const { data } = await fetchSODA<Row>('a9hy-bv25', {
    $select: 'fiscal_year, resource_name, sum(amount) as total',
    $where: 'amount > 0',
    $group: 'fiscal_year, resource_name',
    $order: 'fiscal_year DESC, total DESC',
    $limit: 50000,
  });

  const out: CityRevenueRow[] = [];
  for (const r of data) {
    const fy = (r.fiscal_year ?? '').trim();
    const name = (r.resource_name ?? '').trim();
    const total = Number(r.total ?? 0);
    if (!fy || !name || !Number.isFinite(total) || total <= 0) continue;
    out.push({ fiscal_year: fy, resource_name: name, total });
  }
  return out;
}

// ─── City Spending / Expenditures (Socrata qmwc-pyt8) ─────────────────────────

/**
 * One row of aggregated Cincinnati vendor-payment data — per fiscal year, per fund.
 * Dataset qmwc-pyt8 is transaction-level vendor payments from the Cincinnati
 * Financial System (CFS). Personnel/payroll costs are NOT in this dataset.
 */
export interface CitySpendingRow {
  fiscal_year: string;   // e.g. "2024"
  fund_desc: string;     // e.g. "General"
  total: number;         // sum of positive payment amounts
}

export type SpendingCategory =
  | 'Water & Sewer'
  | 'Capital Projects'
  | 'Risk & Insurance'
  | 'General Government'
  | 'Community Development'
  | 'Transit & Streets'
  | 'Public Health'
  | 'Recreation & Culture'
  | 'Internal Services'
  | 'Other';

/**
 * Classify a fund_desc string into a display spending category.
 * Deterministic string match — no AI involved.
 */
export function classifySpending(fundDesc: string): SpendingCategory {
  const f = fundDesc.toUpperCase();
  if (f.includes('SEWER') || f.includes('MSD') || f.includes('WATER WORKS') ||
      f.includes('STORMWATER')) return 'Water & Sewer';
  if (f.includes('CAPITAL') || f.includes('INCOME TAX INFRA') ||
      f.includes('INCOME TAX PIF') || f.includes('MUNICIPAL PUBLIC IMPROVT')) return 'Capital Projects';
  if (f.includes('RISK MANAGEMENT') || f.includes('WORKERS') ||
      f.includes('EMPLOYEE WORKERS') || f.includes('EMPLOYEE SAFETY')) return 'Risk & Insurance';
  if (f === 'GENERAL') return 'General Government';
  if (f.includes('COMMUNITY DEV') || f.includes('URBAN REDEV') ||
      f.includes('HOME INVESTMENT') || f.includes('FISCAL RECOVERY') ||
      f.includes('ARP') || f.includes('EQUIVALENT') || f.includes('EQUIV') ||
      f.includes('HOUSING OPP') || f.includes('EMERGENCY SHELTER')) return 'Community Development';
  if (f.includes('STREETCAR') || f.includes('STREET CONST') ||
      f.includes('PARKING')) return 'Transit & Streets';
  if (f.includes('HEALTH') || f.includes('CLEAR') ||
      f.includes('COMMUNITY HEALTH')) return 'Public Health';
  if (f.includes('GOLF') || f.includes('RECREATION') ||
      f.includes('CENTENNIAL') || f.includes('PARKS') ||
      f.includes('FORESTRY')) return 'Recreation & Culture';
  if (f.includes('FLEET') || f.includes('ENTERPRISE TECHNOLOGY') ||
      f.includes('FUEL SYSTEM') || f.includes('GEOGRAPHIC INFO') ||
      f.includes('CAGIS')) return 'Internal Services';
  return 'Other';
}

/**
 * Fetch Cincinnati city vendor payments, server-aggregated by fiscal_year × fund_desc.
 *
 * Important: this dataset (qmwc-pyt8) contains vendor/procurement payments from
 * the Cincinnati Financial System. Personnel and payroll costs are NOT included.
 *
 * Dataset: https://data.cincinnati-oh.gov/Growing-Economic-Opportunities/Non-negative-amount-data/qmwc-pyt8
 * Coverage: FY 2014 to present, updated weekly.
 */
export async function fetchCitySpending(): Promise<CitySpendingRow[]> {
  type Row = { fiscal_year?: string; fund_desc?: string; total?: string };
  const { data } = await fetchSODA<Row>('qmwc-pyt8', {
    $select: 'fiscal_year, fund_desc, sum(amount) as total',
    $where: 'amount > 0',
    $group: 'fiscal_year, fund_desc',
    $order: 'fiscal_year DESC, total DESC',
    $limit: 10000,
  });

  const out: CitySpendingRow[] = [];
  for (const r of data) {
    const fy = (r.fiscal_year ?? '').trim();
    const fund = (r.fund_desc ?? '').trim();
    const total = Number(r.total ?? 0);
    if (!fy || !fund || !Number.isFinite(total) || total <= 0) continue;
    out.push({ fiscal_year: fy, fund_desc: fund, total });
  }
  return out;
}
