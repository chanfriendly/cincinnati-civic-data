#!/usr/bin/env node
/**
 * check_facts.mjs: do the sentences on the site still match the data?
 *
 * Most figures on the site are worked out from the files in public/data, so
 * they move when the data does. Some sentences are typed, because a person had
 * to decide what the numbers mean ("They fell by more than half in four years"). This
 * script recalculates the numbers behind those, and checks that every measure
 * has something sensible to say about all 50 neighborhoods, and doesn't say it
 * twice.
 *
 *   node scripts/check_facts.mjs                    the saved files, in seconds
 *   node scripts/check_facts.mjs --live             the City's own files too
 *   node scripts/check_facts.mjs --print avondale   every sentence about a place
 *   node scripts/check_facts.mjs --report facts.md  also writes the result down
 *
 * Exits 1 when a sentence no longer holds. Then read the page and change the
 * sentence, or change the range here if the sentence is still fair. When you
 * type a new figure into a page, add it to TYPED below.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
const data = (name) => JSON.parse(read(`public/data/${name}.json`));

/** The site's own code, so that this script counts the way the pages do. */
async function site(modules) {
  const dir = mkdtempSync(path.join(tmpdir(), 'check-facts-'));
  try {
    const outfile = path.join(dir, 'site.mjs');
    await build({
      stdin: {
        contents: Object.entries(modules).map(([name, file]) => `export * as ${name} from './src/${file}';`).join('\n'),
        resolveDir: ROOT, loader: 'ts',
      },
      bundle: true, format: 'esm', platform: 'node', outfile, logLevel: 'error', jsx: 'automatic',
      define: { 'import.meta.env': '{}' },
    });
    return await import(pathToFileURL(outfile).href);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const { facts, measures, answers, places, questions, lives, live } = await site({
  facts: 'facts/facts.ts', measures: 'facts/measures.ts', answers: 'facts/answers.ts',
  places: 'data/neighborhoods.ts', questions: 'facts/questions.ts', lives: 'pages/story/lives.ts', live: 'facts/live.ts',
});

// ── Every sentence about one neighborhood ────────────────────────────────────

/** The measures worked out from the City's own files, when asked for. A file that doesn't answer is left out, and said so. */
const liveMeasures = [];
const silent = [];
if (args.includes('--live')) {
  await Promise.all(live.LIVE_GROUPS.map((group) => live.loadLive(group).then(
    (list) => liveMeasures.push(...list),
    () => silent.push(group),
  )));
}

/** What one fact says, part by part. The meeting sheet and the "Where this comes from" panel show the parts together. */
const partsOf = (fact, label) => [
  [label, fact.sentence], [`${label}, detail`, fact.detail], [`${label}, caveat`, fact.caveat],
  [`${label}, how sure`, fact.certainty === 'rough' ? fact.certaintyNote : null],
].filter(([, text]) => text);

/** Everything the data makes the site say about a neighborhood. */
function sentences(nb) {
  const said = [];
  for (const s of facts.standOuts(nb)) said.push([`stands out, ${s.fact.measure.id}`, `${s.fact.claim} ${s.fact.sentence}`]);
  for (const q of questions.QUESTIONS) {
    said.push([`${q.id}, closed`, answers.shortAnswer(q.id, nb)]);
    for (const { id, fact, missing } of answers.factsUnder(q.id, nb)) {
      const label = `${q.id}, ${id}`;
      if (!fact) { said.push([label, missing ?? '']); continue; }
      said.push(...partsOf(fact, label));
    }
  }
  for (const m of liveMeasures) {
    const fact = facts.factFor(m, nb);
    if (fact) said.push(...partsOf(fact, `${m.question}, ${m.id}`));
  }
  return said;
}

/** A sentence that two parts of the same fact both say. */
function saidTwice(said) {
  const by = {};
  for (const [where, text] of said) {
    const fact = where.replace(/, (detail|caveat|how sure)$/, '');
    for (const s of text.split(/(?<=[.?!”])\s+/)) {
      if (s.split(' ').length < 4) continue;
      by[fact] ??= new Set();
      if (by[fact].has(s)) return `${fact}: says twice “${s}”`;
      by[fact].add(s);
    }
  }
  return null;
}

const wanted = args.includes('--print') ? args.slice(args.indexOf('--print') + 1).filter((a) => !a.startsWith('--')) : null;
if (wanted) {
  for (const nb of wanted.length ? wanted.map((k) => places.getNeighborhood(k) ?? k) : places.NEIGHBORHOODS) {
    if (typeof nb === 'string') { console.log(`\n"${nb}" isn't a neighborhood. Use its key, such as avondale or overtherhine.`); continue; }
    console.log(`\n${nb.name}`);
    for (const [where, text] of sentences(nb)) console.log(`  [${where}] ${text}`);
  }
  process.exit(0);
}

/** Signs that a sentence was put together from a missing number. */
const BROKEN = /undefined|NaN|\bnull\b|Infinity|\[object| {2}| [.,;:]|\.\.|%%|\$\$|^\s*$/;
const broken = [];
for (const nb of places.NEIGHBORHOODS) {
  try {
    const said = sentences(nb);
    for (const [where, text] of said) if (BROKEN.test(text)) broken.push(`${nb.name}, ${where}: ${text || '(nothing)'}`);
    const twice = saidTwice(said);
    if (twice) broken.push(`${nb.name}, ${twice}`);
  } catch (e) {
    broken.push(`${nb.name}: the page would crash (${e.message})`);
  }
}

// ── Sentences typed by hand ──────────────────────────────────────────────────

const trends = data('citywide_trends');
const manual = data('citywide_manual');
const race = data('neighborhood_census2020').neighborhoods;
const last = (list) => list[list.length - 1];
const between = (n, low, high) => n >= low && n <= high;
const pct = (n) => `${Math.round(n * 100)}%`;
const TOPICS = 'src/data/topics.ts';

/** file, words that must be in it, and a test giving [still true?, what the data says now] */
const TYPED = [
  [TOPICS, 'They fell by more than half in four years. In 2026 they stopped falling.', () => {
    const { years, early } = trends.overdose, all = [...years, ...early.years], now = last(all);
    const before = all.find((y) => y.year === now.year - 4), year = early.last12Months;
    const { year: part, deaths, yearBefore } = manual.overdoseCounty.januaryToSeptember;
    return [now.year === 2025 && part === 2026 && now.deaths < before.deaths / 2 && deaths >= yearBefore * 0.95 && year.deaths >= now.deaths * 0.9,
      `${before.deaths} deaths in ${before.year}, ${now.deaths} in ${now.year}, ${year.deaths} in the 12 months through ${year.through}; ${yearBefore} from January to September ${part - 1}, ${deaths} in ${part}`];
  }],
  [TOPICS, 'The death rate for Black babies more than doubled in two years.', () => {
    const now = last(manual.infantDeaths.periods), then = manual.infantDeaths.rate2023.black;
    return [now.black > 2 * then, `${then} in 2023, ${now.black} in ${now.label}`];
  }],
  [TOPICS, 'About 1 in 7 residents has a disability, and 38% of them live in poverty.', () => {
    const rows = Object.values(data('neighborhood_disability')), sum = (f) => rows.reduce((n, r) => n + r[f], 0);
    const any = sum('anyDisability') / sum('pop'), poor = sum('disabilityPoverty') / sum('disabilityTotal');
    return [between(any, 0.133, 0.153) && Math.round(poor * 100) === 38, `${(any * 100).toFixed(1)}% of residents, ${pct(poor)} of them in poverty`];
  }],
  [TOPICS, 'About 1,000 on one winter night. Nearly 7,000 over a year.', () => {
    const night = last(manual.homelessness.oneNight).people, year = manual.homelessness.wholeYear2025.people;
    return [between(night, 950, 1050) && between(year, 6700, 6999), `${night} on one night, ${year} over a year`];
  }],
  [TOPICS, 'The racial gap has not closed.', () => {
    const known = trends.jail.years.filter((y) => y.blackRate && y.whiteRate), now = last(known), ratio = now.blackRate / now.whiteRate;
    return [ratio > 2, `the rate for Black residents is ${ratio.toFixed(1)} times the rate for white residents in ${now.year}`];
  }],
  [TOPICS, 'Half as many people as in ${jailPeak.year}.', () => {
    const { years } = trends.jail, peak = years.reduce((a, b) => (b.people > a.people ? b : a)), share = last(years).people / peak.people;
    return [between(share, 0.45, 0.55), `${pct(share)} of the ${peak.people} people held in ${peak.year}`];
  }],
  [TOPICS, 'Police now close about six in ten cases, up from five in ten in the 2010s.', () => {
    const [decade, recent] = trends.murders.periods;
    return [between(recent.city, 56, 64) && between(decade.city, 46, 54), `${recent.city}% in ${recent.label}, ${decade.city}% in ${decade.label}`];
  }],
  ['src/tabs/Citywide/SafetyTopics.tsx', 'It now closes a larger one.', () => {
    const [decade, recent] = trends.murders.periods;
    return [decade.city < decade.unitedStates && recent.city > recent.unitedStates, `${recent.city}% here and ${recent.unitedStates}% in the country in ${recent.label}`];
  }],
  [TOPICS, 'for half as many trips.', () => {
    const { years } = trends.bus, now = last(years), share = now.trips / years[0].trips;
    return [between(share, 0.45, 0.55) && now.serviceHours > years[0].serviceHours, `${pct(share)} of ${years[0].year}'s trips, ${pct(now.serviceHours / years[0].serviceHours)} of its hours`];
  }],
  ['src/tabs/Citywide/SystemsTopics.tsx', 'Ridership is now back to about its 2019 level.', () => {
    const { years } = trends.bus, now = last(years), share = now.trips / years.find((y) => y.year === 2019).trips;
    return [between(share, 0.93, 1.07) && now.serviceHours === Math.max(...years.map((y) => y.serviceHours)), `${pct(share)} of 2019's trips in ${now.year}`];
  }],
  [TOPICS, 'Not from the plant that serves most of the city.', () => {
    const mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, { miller, bolton } = manual.water;
    const clean = mean([...miller.pfoa.after, ...miller.pfos.after]), other = mean(bolton.pfoa.after);
    return [clean === 0 && other > 0 && miller.shareOfWaterPct > 50, `${clean} parts per trillion from Miller, ${other.toFixed(1)} from Bolton`];
  }],
  [TOPICS, 'About one in six houses in the city is under a company or an organization.', () => {
    const { houses, company } = data('house_owners').city;
    return [between(company / houses, 0.155, 0.182), `${company} of ${houses} houses, or ${pct(company / houses)}`];
  }],
  [TOPICS, 'Life expectancy in Hyde Park is about 13 years longer than in Avondale.', () => {
    const gap = lives.lifeOf('hydepark').years - lives.lifeOf('avondale').years;
    return [Math.round(gap) === 13, `${gap.toFixed(1)} years`];
  }],
  ['src/pages/Story.tsx', '81% of Avondale’s residents are Black, and 85% of Hyde Park’s are white', () => {
    const a = race.avondale.race.black, h = race.hydepark.race.white;
    return [Math.round(a) === 81 && Math.round(h) === 85, `${a}% and ${h}%`];
  }],
  ['src/pages/compare/Behind.tsx', 'about 30 to 36 in a million', () => {
    const v = Object.values(data('neighborhood_ejscreen')).map((n) => n.ejIndex).filter(Boolean), low = Math.min(...v), high = Math.max(...v);
    return [Math.round(low) === 30 && Math.round(high) === 36, `${low.toFixed(1)} to ${high.toFixed(1)}`];
  }],
];

const SODA = 'https://data.cincinnati-oh.gov/resource';
async function ask(id, query) {
  const url = `${SODA}/${id}.json?${Object.entries(query).map(([k, v]) => `$${k}=${encodeURIComponent(v)}`).join('&')}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** The same, for figures copied from pages that read the City's files as you look. */
const TYPED_LIVE = [
  [TOPICS, 'Black people were stopped 2.9 times as often as white people in 2025.', async () => {
    const { stops } = await site({ stops: 'tabs/PoliceAccountability/stops.ts' });
    const year = await stops.loadYear(2025), of = (id) => year.groups.find((g) => g.id === id);
    const times = stops.timesAsOften(of('black'), of('white'), (g) => g.stops);
    return [times?.toFixed(1) === '2.9', `${times?.toFixed(2)} times, over ${year.stops} stops`];
  }],
  [TOPICS, 'In 4 of 10 cases it closed, it upheld at least one allegation.', async () => {
    const { complaints } = await site({ complaints: 'tabs/PoliceAccountability/complaints.ts' });
    const rows = await complaints.loadComplaints(), all = complaints.casesIn(rows);
    const upheld = complaints.casesIn(rows.filter((r) => r.finding === 'SUSTAINED'));
    return [between(upheld / all, 0.36, 0.44), `${upheld} of ${all} cases`];
  }],
  [TOPICS, 'went from 16 a year to 11, then 13.', async () => {
    const counts = await Promise.all([2023, 2024, 2025].map(async (y) => Number((await ask('uhjb-xac9', {
      select: 'count(distinct permitnum) as n',
      where: `permittypemapped = 'Building' AND workclass = 'RNEW' AND units::number >= 2 AND units::number <= 4 AND applieddate >= '${y}-07-01T00:00:00' AND applieddate < '${y + 1}-07-01T00:00:00'`,
    }))[0].n)));
    return [counts.join() === '16,11,13', counts.join(', then ')];
  }],
  [TOPICS, 'about $62 million of the $444 million in deals the City approved from 2012 to 2023.', async () => {
    const { file } = await site({ file: 'tabs/Displacement/incentiveFile.ts' });
    const deals = await file.loadIncentives(), sum = (l) => l.reduce((n, d) => n + d.value, 0) / 1e6;
    const byOrg = Map.groupBy ? Map.groupBy(deals, (d) => file.orgKey(d.org)) : deals.reduce((m, d) => m.set(file.orgKey(d.org), [...(m.get(file.orgKey(d.org)) ?? []), d]), new Map());
    const top = Math.max(...[...byOrg.values()].map(sum)), years = deals.map((d) => d.approved?.slice(0, 4)).filter(Boolean).sort();
    return [Math.round(top) === 62 && Math.round(sum(deals)) === 444 && years[0] === '2012' && last(years) === '2023',
      `$${top.toFixed(1)} million of $${sum(deals).toFixed(1)} million, ${years[0]} to ${last(years)}`];
  }],
];

// ── The result ───────────────────────────────────────────────────────────────

async function check([file, words, test]) {
  if (!read(file).includes(words)) return { file, words, state: 'reworded', now: 'the page no longer says this, so update scripts/check_facts.mjs' };
  try {
    const [holds, now] = await test();
    return { file, words, state: holds ? 'true' : 'false', now };
  } catch (e) {
    return { file, words, state: 'unanswered', now: e.message };
  }
}

const results = await Promise.all([...TYPED, ...(args.includes('--live') ? TYPED_LIVE : [])].map(check));
const wrong = results.filter((r) => r.state === 'false' || r.state === 'reworded');
const unanswered = results.filter((r) => r.state === 'unanswered');

for (const r of results) {
  console.log(`${{ true: 'holds   ', false: 'NO LONGER', reworded: 'REWORDED', unanswered: 'no answer' }[r.state]}  “${r.words}”\n            ${r.now}`);
}
if (broken.length) console.log(`\n${broken.length} broken sentences:\n  ${broken.slice(0, 20).join('\n  ')}`);
console.log(`\n${results.length - wrong.length - unanswered.length} of ${results.length} typed sentences hold. `
  + `${places.NEIGHBORHOODS.length} neighborhoods read, ${measures.MEASURES.length + liveMeasures.length} measures, ${broken.length} broken sentences.`);

const NOT_READ = `The City's figures on ${silent.map((g) => ({ requests: '311 requests', lots: 'lot clean-ups', fire: 'fire calls', crime: 'crime reports' }[g])).join(', ')} weren't read either.`;
if (silent.length) console.log(NOT_READ);

const report = args.includes('--report') ? args[args.indexOf('--report') + 1] : null;
if (report) {
  const line = (r) => `- “${r.words}” (${r.file})\n  The data now says: ${r.now}`;
  writeFileSync(report, [
    '## Sentences on the site', '',
    wrong.length || broken.length
      ? 'This data would make these sentences wrong. Change them in the same pull request.'
      : `${unanswered.length ? `The ${results.length - unanswered.length} typed sentences we could check` : `All ${results.length} typed sentences`} still match the data.`,
    '', ...wrong.map(line), ...broken.slice(0, 20).map((b) => `- Broken: ${b}`),
    ...(unanswered.length ? ['', 'Not checked, because the source didn’t answer:', ...unanswered.map((r) => `- “${r.words}” (${r.file})`)] : []),
    ...(silent.length ? ['', NOT_READ] : []), '',
  ].join('\n'));
}
process.exit(wrong.length || broken.length ? 1 : 0);
