/**
 * Matching a geocoded street address to the City's property records.
 *
 * City datasets write addresses like "139 E 4TH ST", "3764  MT VERNON AV"
 * or "731 W MARTIN LUTHER KING JR DR"; the geocoder returns "139 East 4th
 * Street" or "3764 Mount Vernon Avenue". Records are matched on the house
 * number, the direction (if any) and the first distinctive word of the
 * street name, inside a small box around the point so that the same number
 * on a same-named street elsewhere in the city cannot match.
 */

const DIRECTION: Record<string, string> = {
  NORTH: 'N', SOUTH: 'S', EAST: 'E', WEST: 'W', N: 'N', S: 'S', E: 'E', W: 'W',
};

/** Words that City records abbreviate differently or that every street shares. */
const SKIP = new Set([
  'MOUNT', 'MT', 'SAINT', 'ST', 'FORT', 'FT', 'THE',
  'AVENUE', 'AVE', 'AV', 'STREET', 'ROAD', 'RD', 'DRIVE', 'DR', 'LANE', 'LN', 'COURT', 'CT',
  'PLACE', 'PL', 'BOULEVARD', 'BLVD', 'PARKWAY', 'PKWY', 'TERRACE', 'TER', 'CIRCLE', 'CIR',
  'WAY', 'PIKE', 'ALLEY', 'HIGHWAY', 'HWY',
]);

export interface AddressKey {
  /** House number, e.g. "139" */
  num: string;
  /** One-letter direction, e.g. "E", or null */
  dir: string | null;
  /** First distinctive street-name word in City spelling, e.g. "4TH" */
  word: string;
  /** How the match is described to readers, e.g. "139 E 4th" */
  label: string;
}

/** Parse "139 East 4th Street" into its matching key, or null if there is no house number. */
export function addressKey(street: string | undefined): AddressKey | null {
  const m = (street ?? '').toUpperCase().trim().match(/^(\d+)[A-Z]?\s+(.+)$/);
  if (!m) return null;
  const words = m[2].replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  let dir: string | null = null;
  if (words.length > 1 && DIRECTION[words[0]]) dir = DIRECTION[words.shift()!];
  const word = words.find((w) => !SKIP.has(w)) ?? words[0];
  if (!word) return null;
  const title = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
  return { num: m[1], dir, word, label: [m[1], dir, title(word)].filter(Boolean).join(' ') };
}

/** SoQL condition: `field` holds this house number and street word. */
export function soqlAddress(field: string, key: AddressKey): string {
  const word = key.word.replace(/'/g, "''");
  const start = key.dir ? `${key.num} ${key.dir} ` : `${key.num} `;
  return `upper(${field}) LIKE '${start}%${word}%'`;
}

/**
 * Whether a record's address text is this address. The SoQL LIKE above is a
 * substring match ("139 E %4TH%" also finds "139 E 14TH ST"), so results are
 * checked word by word: same house number, same direction if one was given,
 * and the street word as a whole word.
 */
export function matchesAddress(text: string | undefined, key: AddressKey): boolean {
  const words = (text ?? '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (words[0] !== key.num) return false;
  let rest = words.slice(1);
  if (key.dir) {
    if (DIRECTION[rest[0]] !== key.dir) return false;
    rest = rest.slice(1);
  }
  return rest.includes(key.word);
}

/** SoQL condition: a numeric lat/lon pair inside a square of half-width `radiusM` metres. */
export function soqlBox(latCol: string, lonCol: string, lat: number, lng: number, radiusM: number): string {
  const dLat = radiusM / 111320;
  const dLon = radiusM / (111320 * Math.cos((lat * Math.PI) / 180));
  return (
    `${latCol} >= ${(lat - dLat).toFixed(6)} AND ${latCol} <= ${(lat + dLat).toFixed(6)} AND ` +
    `${lonCol} >= ${(lng - dLon).toFixed(6)} AND ${lonCol} <= ${(lng + dLon).toFixed(6)}`
  );
}

/** Escape text for use inside Leaflet popup HTML. */
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
