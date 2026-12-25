/**
 * Telling a company's name from a person's in the county's list of owners.
 *
 * The site prints the names of companies and organizations only. When in doubt
 * a name counts as a person's and is left out, so a few companies with unusual
 * names are missed. scripts/build_house_owners.py follows the same rule with
 * the same words (src/data/companyWords.json): change both together.
 */

import words from '../data/companyWords.json';

const SURE = new Set(words.sure);
const AFTER = new Set(words.afterTheFirstWord);
const ANOTHER = new Set(words.onlyWithAnother);
const OPENINGS = new Set(words.openings);
const TRUST = new Set(words.trust);
const ACCOUNT = new Set(words.personsAccount);
const GIVEN = new Set(words.givenNames);

/** The name without what follows "care of", which is often a person. */
export const ownerName = (raw: string | null | undefined): string =>
  (raw ?? '').toUpperCase().split(/\bC\/O\b|%|\bATTN\b/)[0].replace(/\s+/g, ' ').trim();

export function isCompany(name: string | null | undefined): boolean {
  const w = ownerName(name).replace(/[.']/g, '').split(/[^A-Z0-9&]+/).filter(Boolean);
  if (!w.length || w.some((x) => ACCOUNT.has(x))) return false;
  const and = w.indexOf('&');
  if (and > 1) {
    // "JONES MARY & ABC LLC": a person and a company.
    const before = w.slice(0, and);
    if (before.some((x) => GIVEN.has(x)) && !before.some((x) => SURE.has(x))) return false;
  }
  if (w.some((x) => SURE.has(x)) || /\bL L [CP]\b/.test(w.join(' '))) return true;
  if (w.slice(1).some((x) => AFTER.has(x))) return true;
  const trust = w.some((x) => TRUST.has(x));
  if (/^\d/.test(w[0]) && !trust) return true;
  return w.some((x, i) => {
    if (!ANOTHER.has(x)) return false;
    // "SMITH JOHN CO TR" is a co-trustee, not a company.
    if (x === 'CO') return i > 0 && !trust && (w.slice(0, i).includes('&') || w[0] === 'THE' || w[w.length - 1] === 'THE');
    return w[i + 1] === 'OF' || (i > 0 && (OPENINGS.has(w[0]) || w.some((y) => ANOTHER.has(y) && y !== x)));
  });
}

const SMALL = new Set(['OF', 'THE', 'AND', 'FOR', 'AT', 'IN', 'ON', 'TO', 'BY']);
/** Initials that would otherwise read as words. */
const INITIALS = new Set(['OPH', 'ACM', 'REI', 'AMH', 'ACG', 'CAC', 'DSI', 'LRE', 'UTR', 'ADT', 'AMC', 'BGO', 'VOA', 'EWH', 'FBA', 'GYC', 'HPA', 'IWG', 'JSI', 'MSE', 'OMW', 'DBA', 'AIC', 'WEC', 'AKA', 'NREA', 'UC', 'USA', 'OTR', 'REIT', 'YMCA', 'YWCA', 'CMHA', 'LISC', 'IHR', 'OLI', 'REO', 'SMA', 'ASL', 'UCXU', 'PUD', 'HOA', 'NAACP', 'AME', 'CPA', 'ABC', 'POAH', 'SAR']);
/** Two-letter words and names; any other two letters are initials, such as OL or AJ. */
const TWO = new Set(['OF', 'AT', 'ON', 'IN', 'NO', 'BY', 'IT', 'MY', 'TO', 'LE', 'AL', 'EL', 'WE', 'AS', 'UP', 'GO', 'LA', 'JO', 'BE', 'AN', 'BI', 'DO', 'ME', 'IS', 'SO', 'AM', 'DA', 'ED', 'EN', 'TY', 'HE', 'HI', 'LI', 'DE', 'LU', 'CO', 'OX', 'OR']);
/** Shortened words with no vowels that are not initials. */
const SHORT = new Set(['LTD', 'ST', 'MT', 'DR', 'JR', 'SR', 'FT', 'BLVD', 'PKWY', 'RD', 'LN', 'CT', 'HWY', 'TR', 'TRS']);

/** The county writes some names back to front: "CINCINNATI CITY OF", "CHRIST HOSPITAL THE". */
function frontFirst(name: string): string {
  const plain = name.replace(/\s+(&|AND)$/, '');
  const the = / THE$/.test(plain);
  const turned = plain.replace(/ THE$/, '').replace(/^(.+) (CITY|VILLAGE) OF$/, '$2 OF $1').replace(/^(.+ COMM\w*) BOARD OF$/, 'BOARD OF $1');
  return the && !/^(THE|CITY|VILLAGE|BOARD) /.test(turned) ? `THE ${turned}` : turned;
}

/** A company's name in ordinary letters: "NREA VB IV LLC", "City of Cincinnati", "Port of Greater Cincinnati Development Authority". */
export function companyCase(name: string): string {
  return frontFirst(ownerName(name)).split(' ').map((word, i) => {
    const letters = word.replace(/[^A-Z]/g, '');
    if (!letters) return word === '&' ? 'and' : word;
    if (i > 0 && SMALL.has(letters)) return word.toLowerCase();
    if (/\d/.test(word) && !/^\d+(ST|ND|RD|TH)$/.test(word)) return word;
    if (/^\d/.test(word)) return word.toLowerCase();
    if (!SHORT.has(letters) && (INITIALS.has(letters) || (letters.length === 2 && !TWO.has(letters)) || !/[AEIOUY]/.test(letters) || /^(X{0,3})(IX|IV|V?I{0,3})$/.test(letters))) return word;
    if (letters.length === 1) return word;
    return word.toLowerCase().replace(/(^|[-/(.])([a-z])/g, (_, before: string, l: string) => before + l.toUpperCase())
      .replace(/^(Mc|O')([a-z])(?=[a-z]{2})/, (_, start: string, l: string) => start + l.toUpperCase());
  }).join(' ');
}
