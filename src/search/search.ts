/**
 * One search box for neighborhoods, topics and addresses.
 *
 * Everything here runs in the browser. Nothing typed is sent anywhere until
 * someone chooses "Look up" on an address, which goes to Mapbox to find it.
 */

import { NEIGHBORHOODS, type Neighborhood } from '../data/neighborhoods';
import { STORY, TOPICS } from '../data/topics';
import { QUESTIONS, type Question } from '../facts/questions';
import type { QuestionId } from '../facts/types';

export type ResultKind = 'address' | 'neighborhood' | 'topic';

export interface Result {
  id: string;
  kind: ResultKind;
  title: string;
  /** A second line that says what you'll get. */
  note: string;
  /** Where it goes (utils/route.ts). */
  to: string;
  /** The address to look up, for an address result. */
  address?: string;
}

const norm = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ')
    .replace(/\bmount\b/g, 'mt').replace(/\bsaint\b/g, 'st').trim();

/** What people type for a question on a neighborhood's page. */
const QUESTION_WORDS: Record<QuestionId, string[]> = {
  who: ['people', 'population', 'race', 'age', 'demographics', 'renters', 'residents', 'census', 'language', 'internet'],
  health: ['health', 'life expectancy', 'diabetes', 'insurance', 'lead', 'pipes', 'flood', 'flooding'],
  home: ['rent', 'housing', 'homes', 'eviction', 'income', 'afford', 'affordable', 'apartments', 'landlord', 'cost'],
  calls: ['311', 'crime', 'safe', 'safety', 'police', 'trash', 'potholes', 'fire', 'litter', 'complaints'],
  reach: ['bus', 'transit', 'park', 'parks', 'grocery', 'groceries', 'food', 'recreation', 'car', 'walk'],
};

/** Names people use that the City's list doesn't. */
const NICKNAMES: Record<string, string[]> = {
  overtherhine: ['otr', 'over the rhine'],
  cuf: ['clifton heights', 'university heights', 'fairview', 'uc', 'university of cincinnati'],
  lowerpricehillqueensgate: ['queensgate', 'lower price hill'],
  downtown: ['cbd', 'the banks', 'riverfront'],
  englishwoodsnorthfairmount: ['english woods'],
  evanston: ['xavier'],
  rollhill: ['fay apartments', 'villages at roll hill'],
  mtadams: ['mount adams'],
};

interface Entry { nb: Neighborhood; names: string[] }
const PLACES: Entry[] = NEIGHBORHOODS.map((nb) => ({
  nb,
  // Labels like "N. Avondale - Paddock Hills" name two places, so they aren't names for either.
  names: Array.from(new Set([nb.name, ...nb.labels.filter((l) => !/ - |\//.test(l)), ...(NICKNAMES[nb.key] ?? [])].map(norm))),
}));

/** What was typed, and the same without a plural ending: "evictions" is listed as "eviction". */
const forms = (q: string) => Array.from(new Set([q, q.replace(/ies$/, 'y').replace(/([a-z]{3})s$/, '$1')]));

/** 3: the whole text; 2: starts it; 1: starts a word in it; 0: no match. */
function closeness(text: string, q: string): number {
  if (text === q) return 3;
  if (text.startsWith(q)) return 2;
  return ` ${text}`.includes(` ${q}`) ? 1 : 0;
}

const placeScore = (e: Entry, q: string) => Math.max(...e.names.map((n) => closeness(n, q)));

/** Only the closest matches: "rent" means rent, not renters. */
function closest<T>(items: T[], score: (item: T) => number): T[] {
  const best = Math.max(0, ...items.map(score));
  return best === 0 ? [] : items.filter((i) => score(i) === best);
}

const questionsAbout = (words: string) =>
  closest(QUESTIONS, (q) => Math.max(...QUESTION_WORDS[q.id].flatMap((w) => forms(words).map((f) => closeness(w, f)))));

const placeResult = (nb: Neighborhood): Result => ({
  id: `n-${nb.key}`, kind: 'neighborhood', title: nb.name, note: 'Neighborhood', to: `neighborhoods/${nb.key}`,
});

const FILLER = new Set(['in', 'the', 'for', 'of', 'near', 'around', 'and', 'about', 'on']);

/** "avondale rent" and "rent in avondale" both open Avondale's housing question. */
function placeAndQuestion(q: string): Result[] {
  const words = q.split(' ');
  for (let cut = words.length - 1; cut >= 1; cut--) {
    for (const [first, second] of [[words.slice(0, cut), words.slice(cut)], [words.slice(cut), words.slice(0, cut)]]) {
      const name = first.filter((w) => !FILLER.has(w)).join(' ');
      const rest = second.filter((w) => !FILLER.has(w)).join(' ');
      if (name.length < 3 || !rest) continue;
      const places = closest(PLACES, (e) => placeScore(e, name)).slice(0, 4);
      const out = places.flatMap(({ nb }) => questionsAbout(rest).map((x): Result => ({
        id: `n-${nb.key}-${x.id}`, kind: 'neighborhood', title: `${nb.name}: ${x.text}`, note: 'Neighborhood', to: `neighborhoods/${nb.key}/${x.id}`,
      })));
      if (out.length) return out;
    }
  }
  return [];
}

/** "crime" on its own: the site answers that one neighborhood at a time, so ask which. */
const questionResult = (x: Question): Result => ({
  id: `q-${x.id}`, kind: 'topic', title: x.text, note: 'Choose a neighborhood', to: `neighborhoods/any/${x.id}`,
});

const PAGES: Array<{ words: string[]; result: Result }> = [
  {
    words: ['about', 'methodology', 'methods', 'sources', 'limits', 'accuracy', 'how sure', 'data'],
    result: { id: 'p-about', kind: 'topic', title: 'How the numbers are made, and what they miss', note: 'About this site', to: 'about' },
  },
  {
    words: ['meeting', 'sheet', 'council', 'print'],
    result: { id: 'p-sheet', kind: 'topic', title: 'Your meeting sheet', note: 'One printed page to take with you', to: 'sheet' },
  },
];

const TOPIC_INDEX = [STORY, ...TOPICS].map((t) => ({
  t, text: norm(t.question), words: t.words.map(norm),
}));

function topicScore(entry: (typeof TOPIC_INDEX)[number], q: string): number {
  const word = Math.max(0, ...entry.words.map((w) => closeness(w, q)));
  if (word) return TOPIC_RANK[word];
  const tokens = q.split(' ').filter((t) => !FILLER.has(t));
  const all = tokens.length > 0 && tokens.every((t) => t.length > 2 && (closeness(entry.text, t) || entry.words.some((w) => closeness(w, t))));
  return all ? 3 : 0;
}

const STREET = /\b(st|street|ave|avenue|rd|road|dr|drive|blvd|boulevard|ln|lane|ct|court|pl|place|way|pike|ter|terrace|cir|circle|pkwy|parkway|sq|square)$/;

/** Starts with a house number and has a street after it ("3400 Reading"), or ends like a street ("Reading Rd"). */
const looksLikeAddress = (raw: string) => /^\s*\d{1,5}\s+[a-z0-9]/i.test(raw) || (norm(raw).includes(' ') && STREET.test(norm(raw)));

const addressResult = (raw: string): Result => ({
  id: 'address', kind: 'address', title: `Look up “${raw.trim()}”`,
  note: 'Zoning, flood zone, lead pipe, crime nearby', to: 'address', address: raw.trim(),
});

const MOST = 8;

/** How a match ranks against the other kinds, by how close it is (see closeness). */
const PLACE_RANK = [0, 3, 8, 10];
const TOPIC_RANK = [0, 4, 5, 7];
const QUESTION_RANK = 4;
const PAGE_RANK = 2;

export function search(raw: string): Result[] {
  const q = norm(raw).replace(/^the /, '');
  if (!q) return [];

  const places = PLACES.map((e) => ({ r: placeResult(e.nb), s: placeScore(e, q) })).filter((x) => x.s > (q.length < 2 ? 1 : 0))
    .map(({ r, s }) => ({ r, s: PLACE_RANK[s] }));
  // "Pleasant Ridge" isn't a street: a place by that name wins.
  if (looksLikeAddress(raw) && !places.length) return [addressResult(raw)];

  const found = [...places];
  if (q.length > 1) {
    for (const entry of TOPIC_INDEX) {
      const s = Math.max(...forms(q).map((f) => topicScore(entry, f)));
      if (s) found.push({ r: { id: `t-${entry.t.id}`, kind: 'topic', title: entry.t.question, note: entry.t.area, to: entry.t.to }, s });
    }
    for (const p of PAGES) if (p.words.some((w) => closeness(w, q))) found.push({ r: p.result, s: PAGE_RANK });
  }
  if (q.length > 2) for (const x of questionsAbout(q)) found.push({ r: questionResult(x), s: QUESTION_RANK });

  // "Hyde Park" is a neighborhood, not Hyde and its parks.
  const named = places.some((x) => x.s === PLACE_RANK[3]);
  // Array.sort keeps ties in the order they were added: places by name, topics in their page's order.
  return [...(named ? [] : placeAndQuestion(q)), ...found.sort((x, y) => y.s - x.s).map((x) => x.r)].slice(0, MOST);
}

// ── Handing an address to the Address page ───────────────────────────────────
// Kept in memory, never in the page's address, so it isn't left in the browser's
// history or in a link someone shares.

let waiting: string | null = null;

export function handOverAddress(text: string): void {
  waiting = text;
  window.dispatchEvent(new Event('civic:address'));
}

/** The address typed elsewhere, once. */
export function takeAddress(): string | null {
  const a = waiting;
  waiting = null;
  return a;
}
