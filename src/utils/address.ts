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

/**
 * SoQL condition: `field` holds this house number and street word. The
 * direction can be spelled out ("4548 NORTH EDGEWOOD AV"), so only its first
 * letter is asked for here; matchesAddress() checks the rest.
 */
export function soqlAddress(field: string, key: AddressKey): string {
  const word = key.word.replace(/'/g, "''");
  return `upper(${field}) LIKE '${key.num} ${key.dir ?? ''}%${word}%'`;
}

/**
 * Whether a record's address text is this address. The SoQL LIKE above is a
 * substring match ("139 E %4TH%" also finds "139 E 14TH ST"), so results are
 * checked word by word: same house number, same direction if one was given,
 * and the street word as a whole word.
 */
export function matchesAddress(text: string | undefined, key: AddressKey): boolean {
  const words = (text ?? '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  // A key without a number is for a list that lost it (AddressLookup/cutNumbers.ts).
  if (key.num ? words[0] !== key.num : /^\d+$/.test(words[0] ?? '')) return false;
  let rest = key.num ? words.slice(1) : words;
  if (key.dir) {
    if (DIRECTION[rest[0]] !== key.dir) return false;
    rest = rest.slice(1);
  }
  return rest.includes(key.word);
}

/** The kinds of street, each with the ways the City, the county and the address finder write it. */
const KINDS = [
  'AVENUE AVE AV', 'STREET ST', 'ROAD RD', 'DRIVE DR', 'LANE LN', 'COURT CT', 'PLACE PL', 'BOULEVARD BLVD BV', 'PARKWAY PKWY PW',
  'TERRACE TER TE', 'CIRCLE CIR CR', 'WAY WY', 'PIKE PK', 'ALLEY AL', 'HIGHWAY HWY HW',
].map((k) => k.split(' '));

/** The last word of a street's name and its kind, without a unit: "400 PIKE ST 811" gives PIKE and STREET. */
function streetEnd(address: string): { last?: string; kind?: string } {
  const words = address.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean).slice(1);
  const kindOf = (w: string) => KINDS.find((k) => k.includes(w))?.[0];
  let i = words.length - 1;
  while (i > 0 && !kindOf(words[i])) i--;
  return i > 0 ? { last: words[i - 1], kind: kindOf(words[i]) } : { last: words[words.length - 1] };
}

/**
 * Whether two addresses that matchesAddress() pairs are on the same street. It
 * looks at one word of the name, which is enough inside a small box. Without
 * one, "3500 MADISON PARK DR" would pass for 3500 Madison Road.
 */
export function sameStreet(a: string, b: string): boolean {
  const x = streetEnd(a), y = streetEnd(b);
  return x.last === y.last && (!x.kind || !y.kind || x.kind === y.kind);
}

/**
 * A street's name alone, run together: "Oak Park Pl" is OAKPARK. `whole` keeps
 * a direction in front, which can be part of the name: "North Bend Rd".
 */
export function streetName(street: string): { dir: string | null; name: string; whole: string } {
  const words = street.toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const run = (w: string[]) => (w.some((x) => !SKIP.has(x)) ? w.filter((x) => !SKIP.has(x)) : w).join('');
  const dir = words.length > 1 ? DIRECTION[words[0]] ?? null : null;
  return { dir, name: run(dir ? words.slice(1) : words), whole: run(words) };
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

const SMALL = new Set(['of', 'the', 'and', 'on', 'at', 'in', 'for', 'near', 'past', 'to']);
const INITIALS = new Set(['UC', 'MLK', 'HS', 'VA', 'US', 'SR', 'YMCA', 'VFW', 'II', 'III', 'EOL', 'RTC', 'CTC', 'CBT', 'SBH', 'SBHC']);

/** A name written in capitals, in ordinary letters: "MCMICKEN AVE & 9TH ST" is "McMicken Ave and 9th St". */
export function plainCase(name: string): string {
  return name.trim().split(/\s+/).map((word, i) => {
    if (word === '&') return 'and';
    if (word !== word.toUpperCase() || INITIALS.has(word.replace(/[^A-Z]/g, ''))) return word;
    const w = word.toLowerCase();
    if (i > 0 && SMALL.has(w)) return w;
    return w.replace(/(^|[.\-/(])([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase())
      .replace(/^Mc([a-z])(?=[a-z]{2})/, (_, letter: string) => `Mc${letter.toUpperCase()}`);
  }).join(' ');
}

/** How the county and the City shorten street words, in the usual short forms. */
const STREET_WORDS: Record<string, string> = {
  AV: 'Ave', BV: 'Blvd', CR: 'Cir', EXWY: 'Expy', HW: 'Hwy', PK: 'Pike', PLZ: 'Plaza', PW: 'Pkwy', TE: 'Ter', TL: 'Trl', WY: 'Way',
};

/** A street address in ordinary letters: "2546 TALBOTT AV" is "2546 Talbott Ave". */
export function plainStreet(street: string): string {
  const words = plainCase(street).split(' ');
  return words.map((w, i) => ((i >= 2 || (i === 1 && words.length === 2)) && STREET_WORDS[w.toUpperCase()]) || w).join(' ');
}

/** The police hide the end of an address: "8XX POPLAR ST" is somewhere from 800 to 899 Poplar St. */
export function maskedAddress(text: string | undefined): string | null {
  const m = (text ?? '').match(/^(\d*)(X+)\s+(.+)$/i);
  if (!m) return null;
  const from = Number(m[1] + m[2].replace(/x/gi, '0')) || 1;
  return `${from} to ${Number(m[1] + m[2].replace(/x/gi, '9'))} ${plainStreet(m[3])}`;
}

/** Escape text for use inside Leaflet popup HTML. */
export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}
