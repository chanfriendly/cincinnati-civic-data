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

const { facts, measures, answers, places, questions, lives, breaks, houses, cases, reform, early, dashboard, climate, live } = await site({
  facts: 'facts/facts.ts', measures: 'facts/measures.ts', answers: 'facts/answers.ts', places: 'data/neighborhoods.ts',
  questions: 'facts/questions.ts', lives: 'pages/story/lives.ts', breaks: 'pages/story/breaks.ts', live: 'facts/live.ts',
  houses: 'pages/story/companyHouses.ts', cases: 'pages/story/evictionCases.ts', reform: 'pages/story/policeReform.ts', early: 'pages/story/early.ts', dashboard: 'data/forceDashboard.ts',
  climate: 'pages/story/climate.ts',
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
  // The City's live files, and any measure that only a story shows.
  for (const m of [...measures.MEASURES.filter((m) => !m.listed && !m.canStandOut), ...liveMeasures]) {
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
const MURDERS = 'src/tabs/Citywide/MurderTopic.tsx';
const BREAKS = 'src/pages/TaxBreakStory.tsx';
const HOUSES = 'src/pages/CompanyStory.tsx';
const CASES = 'src/pages/EvictionStory.tsx';
const REFORM = 'src/pages/PoliceStory.tsx';
const HAVEN = 'src/pages/ClimateStory.tsx';
const LIFE = 'src/pages/Story.tsx';
const HEAT = 'src/tabs/Climate/Heat.tsx', HOMES = 'src/tabs/Climate/HeatHomes.tsx';
const BASEMENTS = 'src/tabs/Climate/Basements.tsx';
const RECORDS = 'src/tabs/AddressLookup/Records.tsx';
const { cities } = data('company_cities');
const same = (keys, others) => [...keys].sort().join() === [...others].sort().join();
const points = (...shares) => shares.map((s) => `${s.toFixed(1)}%`).join(' and ');
const falls = (list) => list.every((v, i) => i === 0 || v < list[i - 1]);
const named = (keys, valueOf) => keys.map((k) => `${places.getNeighborhood(k).name} ${valueOf(k).toFixed(1)}`).join(', ');

/** file, words that must be in it, and a test giving [still true?, what the data says now] */
const TYPED = [
  [LIFE, 'About the same number of people under 75 live in each.', () => {
    const { avondale, hydepark } = early.UNDER_75;
    return [Math.abs(avondale / hydepark - 1) < 0.08, `${avondale} and ${hydepark}`];
  }],
  [LIFE, 'It had four times as many.', () => {
    const times = early.EARLY.avondale / early.EARLY.hydepark;
    return [between(times, 3.75, 4.35), `${times.toFixed(2)} times`];
  }],
  [LIFE, "heading: 'Mostly illness'", () => [early.ILLNESS_SHARE >= 48 && early.HOMICIDE / early.EARLY.avondale < 0.1 && falls(early.CAUSES.map((c) => c.avondale)),
    `cancer, heart disease and stroke are ${early.ILLNESS_SHARE.toFixed(1)}% of the difference`]],
  [TOPICS, 'They fell by more than half in four years. In 2026 they stopped falling.', () => {
    const { years, early } = trends.overdose, all = [...years, ...early.years], now = last(all);
    const before = all.find((y) => y.year === now.year - 4), year = early.last12Months;
    const { year: part, deaths, yearBefore } = manual.overdoseCounty.januaryToSeptember;
    return [now.year === 2025 && part === 2026 && now.deaths < before.deaths / 2 && deaths >= yearBefore * 0.95 && year.deaths >= now.deaths * 0.9,
      `${before.deaths} deaths in ${before.year}, ${now.deaths} in ${now.year}, ${year.deaths} in the 12 months through ${year.through}; ${yearBefore} from January to September ${part - 1}, ${deaths} in ${part}`];
  }],
  [HOUSES, 'Next to other large cities, Cincinnati is toward the high end.', () => {
    const rank = cities.findIndex((c) => c.id === 'cincinnati') + 1;
    return [rank >= 2 && rank <= cities.length / 3 && falls(cities.map((c) => c.company / c.houses)), `${rank} of ${cities.length} cities`];
  }],
  [HOUSES, 'That doesn’t explain the gap.', () => {
    const here = cities.find((c) => c.id === 'cincinnati'), share = (100 * here.business) / here.houses;
    return [share > 11, `${share.toFixed(1)}% here by business names alone, against about 6% in the country`];
  }],
  ['src/tabs/TaxRevenue/CityMoney.tsx', 'Most of its general fund goes to police and fire', () => {
    const shares = data('city_money').years.map(({ generalFund: { out, spent } }) => (out.police + out.fire) / spent);
    return [Math.min(...shares) > 0.5, `between ${pct(Math.min(...shares))} and ${pct(Math.max(...shares))} in every year shown`];
  }],
  ['src/tabs/TaxRevenue/WhoPays.tsx', 'The share falls at every step up in income.', () => {
    const { groups } = data('itep_ohio_incidence');
    return [falls(groups.map((g) => g.effective_tax_rate_pct)), points(groups[0].effective_tax_rate_pct, last(groups).effective_tax_rate_pct)];
  }],
  ['src/tabs/TaxRevenue/WhoPays.tsx', 'Income tax leans the other way, but not by enough to make up for the other two.', () => {
    const { groups } = data('itep_ohio_incidence'), low = groups[0], top = last(groups), gap = (k) => low[k] - top[k];
    return [gap('sales_pct') > gap('property_pct') && gap('property_pct') > 0 && gap('income_pct') < 0 && gap('sales_pct') + gap('property_pct') > -gap('income_pct'),
      `${gap('sales_pct').toFixed(1)} points for sales, ${gap('property_pct').toFixed(1)} for property, ${gap('income_pct').toFixed(1)} for income`];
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
  [TOPICS, 'more than twice as many as in 2022.', () => {
    const { outside } = manual.homelessness, now = last(outside), then = outside.find((y) => y.year === 2022);
    return [now.people > 2 * then.people && now.people === Math.max(...outside.map((y) => y.people)), `${then.people} people outside in 2022, ${now.people} in ${now.year}, the most since ${outside[0].year}`];
  }],
  ['src/tabs/Citywide/HomelessTopic.tsx', 'still fewer than in 2019.', () => {
    const { wholeYear } = manual.homelessness, now = last(wholeYear), then = wholeYear.find((y) => y.year === 2019);
    return [now.people < then.people, `${now.people} people in ${now.year}, ${then.people} in 2019`];
  }],
  ['src/tabs/Citywide/HomelessTopic.tsx', 'The money has. The number of places hasn', () => {
    const { places: { years }, results } = manual.homelessness, now = last(years), start = years[0];
    const prices = 1.324; // consumer prices, 2015 to 2024 (Bureau of Labor Statistics, CPI-U yearly averages 237.0 and 313.7)
    const real = results.latest.grantMillions / (results.first.grantMillions * prices) - 1;
    return [results.latest.year === 2024 && between(real, 0.28, 0.4) && now.housing < start.housing && between(now.shelter, 850, 950), `the grant rose ${pct(real)} after inflation; ${now.shelter} beds and ${now.housing} places in ${now.year}`];
  }],
  ['src/tabs/Citywide/HomelessTopic.tsx', 'About half got one.', () => [between(manual.homelessness.wholeYear2025.pctPlaced, 46, 54), `${manual.homelessness.wholeYear2025.pctPlaced}% were placed`]],
  [TOPICS, 'The racial gap has not closed.', () => {
    const known = trends.jail.years.filter((y) => y.blackRate && y.whiteRate), now = last(known), ratio = now.blackRate / now.whiteRate;
    return [ratio > 2, `the rate for Black residents is ${ratio.toFixed(1)} times the rate for white residents in ${now.year}`];
  }],
  [TOPICS, 'Half as many people as in ${jailPeak.year}.', () => {
    const { years } = trends.jail, peak = years.reduce((a, b) => (b.people > a.people ? b : a)), share = last(years).people / peak.people;
    return [between(share, 0.45, 0.55), `${pct(share)} of the ${peak.people} people held in ${peak.year}`];
  }],
  [TOPICS, 'Police close about six in ten cases.', () => {
    const recent = trends.murders.periods[1];
    return [between(recent.city, 56, 64), `${recent.city}% in ${recent.label}`];
  }],
  [MURDERS, 'Most people arrested for murder aren&rsquo;t convicted of murder.', () => {
    const { murder, manslaughter } = manual.murders.county;
    return [murder.convicted < murder.arrested / 2 && manslaughter.convicted > manslaughter.arrested, `${murder.arrested} arrested and ${murder.convicted} convicted, and for manslaughter ${manslaughter.arrested} and ${manslaughter.convicted}`];
  }],
  [MURDERS, 'More than half were in their 20s or 30s.', () => {
    const { victims } = manual.murders, now = last(trends.murders.years);
    const counted = trends.murders.years.filter((y) => y.year >= victims.from).reduce((n, y) => n + y.murders, 0);
    return [victims.ages20to39 > victims.people / 2 && counted === victims.people, `${victims.ages20to39} of ${victims.people} through ${victims.through}; the FBI's count through ${now.year} is ${counted}`];
  }],
  [MURDERS, 'when violence at home was the most common one:', () => {
    const { domestic, argument, murders } = manual.murders.motives2022;
    return [domestic > argument, `${domestic} of ${murders}, and ${argument} arguments`];
  }],
  [MURDERS, 'The city now closes a larger one.', () => {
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
  ['src/tabs/Citywide/SystemsTopics.tsx', 'The streetcar explains little of the drop. By 2015, the year before it opened, bus trips were already down', () => {
    const { years } = trends.bus, now = last(years), at = years.find((y) => y.year === 2015), before = (years[0].trips - at.trips) / (years[0].trips - now.trips);
    return [before > 0.66, `${pct(before)} of the drop came before it opened`];
  }],
  ['src/tabs/Citywide/SystemsTopics.tsx', 'less than a tenth of what buses have lost.', () => {
    const { years, streetcar } = trends.bus, share = last(streetcar).trips / (years[0].trips - last(years).trips);
    return [between(share, 0.05, 0.1), `the streetcar's trips in ${last(streetcar).year} come to ${pct(share)} of what buses have lost`];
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
  // The tax break story. Its numbers are worked out in pages/story/breaks.ts. These are the words around them.
  [BREAKS, 'Hyde Park, Oakley, Mt. Lookout and Columbia-Tusculum have', () => {
    const { EAST } = breaks;
    return [same(EAST.keys, ['hydepark', 'oakley', 'mtlookout', 'columbiatusculum']) && EAST.value > 2 * EAST.homes,
      `${points(EAST.homes, EAST.value)} of the homes and the value`];
  }],
  [BREAKS, 'Westwood, College Hill and both Price Hills have nearly twice as many homes', () => {
    const { EAST, BIGGEST } = breaks, times = BIGGEST.homes / EAST.homes;
    return [same(BIGGEST.keys, ['westwood', 'collegehill', 'westpricehill', 'eastpricehill']) && between(times, 1.75, 2), `${times.toFixed(2)} times as many`];
  }],
  ['src/data/topicNotes.ts', 'The second is the four with the most homes of the rest.', () => {
    const { EAST, BIGGEST, PLACES } = breaks, rest = Object.keys(PLACES).filter((k) => !EAST.keys.includes(k)).sort((a, b) => PLACES[b].homes - PLACES[a].homes);
    return [same(BIGGEST.keys, rest.slice(0, 4)), rest.slice(0, 5).map((k) => `${PLACES[k].name} ${PLACES[k].homes}`).join(', ')];
  }],
  [BREAKS, 'The four on the east side got more than twice that.', () => {
    const { EAST } = breaks;
    return [EAST.value > 2 * EAST.homes, `${points(EAST.homes, EAST.value)} of the homes and the value`];
  }],
  [BREAKS, 'Over-the-Rhine got the next most,', () => {
    const { PLACES } = breaks, by = (field) => Object.keys(PLACES).sort((a, b) => PLACES[b][field] - PLACES[a][field]);
    return [same(by('value').slice(0, 2), ['hydepark', 'overtherhine']) && by('value')[0] === 'hydepark', by('value').slice(0, 3).map((k) => PLACES[k].name).join(', ')];
  }],
  [BREAKS, 'Westwood has more homes than any other neighborhood,', () => {
    const { PLACES } = breaks, by = Object.keys(PLACES).sort((a, b) => PLACES[b].homes - PLACES[a].homes);
    return [by[0] === 'westwood', by.slice(0, 2).map((k) => `${PLACES[k].name} ${PLACES[k].homes}`).join(', ')];
  }],
  [BREAKS, 'most of the value went to new houses.', () => [breaks.NEW_HOUSES > 55, `${breaks.NEW_HOUSES.toFixed(1)}% of it`]],
  [BREAKS, 'Fixing up a house typically left no more untaxed there than in the rest of the city.', () => {
    const { east, elsewhere } = breaks.TYPICAL;
    return [east.fixedUp <= elsewhere.fixedUp * 1.03, `$${east.fixedUp} there, $${elsewhere.fixedUp} elsewhere`];
  }],
  [BREAKS, 'Over-the-Rhine and Pendleton had about 50, or one for every two homes. Many of those are condos', () => {
    const two = ['overtherhine', 'pendleton'], perBuilding = two.map((k) => breaks.PLACES[k].breaks / breaks.PLACES[k].buildings);
    return [two.every((k) => between(breaks.rateOf(k), 45, 55)) && perBuilding.every((n) => n > 1.5),
      `${two.map((k) => breaks.rateOf(k).toFixed(1)).join(' and ')} for every 100, and ${perBuilding.map((n) => n.toFixed(1)).join(' and ')} breaks per building`];
  }],
  ['src/pages/story/BreakPicture.tsx', 'The darkest are downtown, along the river to the east, and in Northside. Most of the west side is the lightest.', () => {
    const dark = ['downtown', 'overtherhine', 'pendleton', 'mtadams', 'walnuthills', 'eastend', 'columbiatusculum', 'northside'].map(breaks.rateOf);
    const light = ['westwood', 'westpricehill', 'eastpricehill', 'riverside', 'riversidesedamsville', 'southfairmount'].map((k) => breaks.rateOf(k) ?? 0);
    return [dark.every((r) => r >= 12) && light.every((r) => r < 2), `the darkest have ${Math.min(...dark).toFixed(1)} or more, and these on the west side ${Math.max(...light).toFixed(1)} or fewer`];
  }],
  [BREAKS, 'For the four on the east side, mostly. People remodeled more there', () => {
    const { EAST, REST } = breaks;
    return [EAST.remodeled > 1.25 * REST.remodeled, `${EAST.remodeled.toFixed(1)} for every 100 homes, ${REST.remodeled.toFixed(1)} in the other ${REST.keys.length}`];
  }],
  [BREAKS, 'That’s close to the', () => {
    const { EAST, REST } = breaks;
    return [Math.abs(EAST.helped - REST.helped) < 5, `${points(EAST.helped, REST.helped)} got the break`];
  }],
  [BREAKS, 'In Walnut Hills, Madisonville and Evanston it was about half.', () => [between(breaks.HALF.helped, 45, 55), `${breaks.HALF.helped.toFixed(1)}%`]],
  [BREAKS, 'For Westwood, College Hill and both Price Hills, no. People remodeled less there, and only', () => {
    const { BIGGEST, REST } = breaks;
    return [BIGGEST.remodeled < 0.75 * REST.remodeled && BIGGEST.helped < 0.65 * REST.helped,
      `${BIGGEST.remodeled.toFixed(1)} for every 100 homes, and ${points(BIGGEST.helped, REST.helped)} got the break`];
  }],
  [BREAKS, 'Smaller jobs explain some of that. But when the work cost $25,000 or more it was still', () => {
    // The gap that would be left if the other 42 had the same mix of small and large jobs as these four.
    const { biggest, rest } = data('tax_breaks').groups, rate = ([jobs, helped]) => helped / jobs, all = (g) => [0, 1].map((i) => g.smallJobs[i] + g.largeJobs[i]);
    const large = biggest.largeJobs[0] / all(biggest)[0], gap = rate(all(rest)) - rate(all(biggest));
    const left = (1 - large) * rate(rest.smallJobs) + large * rate(rest.largeJobs) - rate(all(biggest));
    return [between(left / gap, 0.3, 0.9) && rate(biggest.largeJobs) < 0.7 * rate(rest.largeJobs), `with the same mix of jobs, ${pct(left / gap)} of the gap would be left`];
  }],
  [BREAKS, 'including Westwood, College Hill and both Price Hills, it lasts', () => {
    const tiers = breaks.BIGGEST.keys.map(breaks.tierOf);
    return [tiers.every((t) => t === 'Lift'), tiers.join(', ')];
  }],
  [BREAKS, 'In ten more it lasts', () => {
    const [middle, short] = ['Expand', 'Sustain'].map((t) => breaks.inTier(t).keys.length);
    return [middle === 10 && short === 6, `${middle} in Expand, ${short} in Sustain`];
  }],
  [BREAKS, 'All four on the east side are in that group.', () => {
    const tiers = breaks.EAST.keys.map(breaks.tierOf);
    return [tiers.every((t) => t === 'Sustain'), tiers.join(', ')];
  }],
  [BREAKS, 'WVXU reported</Out> that it hadn’t.', () => {
    const { tierDisagrees } = data('tax_breaks');
    return [tierDisagrees.length === 0, tierDisagrees.length ? `the City's file has another group for ${tierDisagrees.join(', ')}. Update TIERS in scripts/build_tax_breaks.py`
      : 'the City’s file still has the 2023 groups'];
  }],
  ['src/data/taxBreakDashboard.ts', 'approved: 377,', () => {
    const { fixedUp, newHouse } = data('tax_breaks').recent.newRules, inFile = [...Object.values(fixedUp), ...Object.values(newHouse)].reduce((a, b) => a + b, 0);
    return [inFile <= 377, `the City's file has ${inFile} of them. Once it has more, copy the dashboard again`];
  }],
  [BREAKS, 'New houses look very different under the two.', () => {
    const { newRules, olderRules } = breaks.LIFT.newHouse;
    return [newRules - olderRules > 20, `${points(newRules, olderRules)} in the neighborhoods where a break lasts longest`];
  }],
  [BREAKS, 'Fixing up a house looks about the same under both', () => {
    const { newRules, olderRules } = breaks.LIFT.fixedUp;
    return [Math.abs(newRules - olderRules) < 8, points(newRules, olderRules)];
  }],
  [BREAKS, 'That share was already rising before the change.', () => {
    const then = breaks.liftShare('fixedUp', 2017, 2019), later = breaks.liftShare('fixedUp', 2020, 2023);
    return [later > then + 5, `${points(then, later)} in 2017 to 2019 and 2020 to 2023`];
  }],
  [BREAKS, 'This isn’t one unusual year.', () => {
    const { EAST, EAST_LOW, EAST_HIGH, BIGGEST_HIGH, YEARS } = breaks;
    return [EAST_LOW > 1.75 * EAST.homes && BIGGEST_HIGH < 10 && YEARS[0].year === 2012 && last(YEARS).year === 2022,
      `${points(EAST_LOW, EAST_HIGH)} at the lowest and highest, and never over ${BIGGEST_HIGH.toFixed(1)}% in the other four`];
  }],
  // The story of who owns the city's houses. Its numbers are worked out in pages/story/companyHouses.ts.
  [HOUSES, 'Mostly the cheaper houses', () => {
    const all = data('company_houses').byValue, cheap = all.filter((b) => b.to && b.to <= 150_000), sum = (l, f) => l.reduce((n, b) => n + b[f], 0);
    const theirs = 100 * sum(cheap, 'company') / sum(all, 'company'), city = 100 * sum(cheap, 'houses') / sum(all, 'houses');
    return [theirs > 50 && theirs > city + 8, `${points(theirs, city)} of their houses and of all houses are worth less than $150,000`];
  }],
  [HOUSES, 'The share falls with every step up in price.', () => {
    const shares = houses.BANDS.map((b) => b.share);
    return [falls(shares), shares.map((s) => `${s.toFixed(1)}%`).join(', ')];
  }],
  [HOUSES, 'The two highest are next to the University of Cincinnati:', () => [same(houses.RANKED.slice(0, 2), houses.CAMPUS), named(houses.RANKED.slice(0, 3), houses.shareIn)]],
  [HOUSES, 'In {list(lowest.map(place))} it’s about', () => {
    const two = houses.RANKED.slice(-2);
    return [Math.round(houses.shareIn(two[0])) === Math.round(houses.shareIn(two[1])), named(two, houses.shareIn)];
  }],
  [HOUSES, 'the gap is smaller:', () => {
    const gap = (c) => c.company - c.livesThere, { litter, building } = houses.CASES;
    return [[litter, building].every((c) => gap(c.alike) > 2 && gap(c.alike) < gap(c.all)),
      [litter, building].map((c) => `${gap(c.all).toFixed(1)} points, and ${gap(c.alike).toFixed(1)} beside houses like theirs`).join('; ')];
  }],
  [HOUSES, 'Houses that belong to a person with another address are in between.', () => {
    const { litter, building } = houses.CASES, sets = [litter.all, litter.alike, building.all, building.alike];
    return [sets.every((c) => c.livesThere < c.elsewhere && c.elsewhere < c.company), sets.map((c) => `${c.livesThere}, ${c.elsewhere}, ${c.company}`).join('; ')];
  }],
  [HOUSES, 'the share still falls from', () => {
    const shares = houses.BANDS.map((b) => b.away);
    return [falls(shares), `${shares.map((s) => `${s.toFixed(1)}%`).join(', ')} without Corryville and CUF`];
  }],
  // The story of where eviction cases come from. Its numbers are worked out in pages/story/evictionCases.ts, from files updated by hand.
  [CASES, 'About a quarter of them,', () => [between(cases.LISTED_SHARE, 22.5, 27.5), `${cases.LISTED_CASES} of ${cases.CITY_CASES} cases, or ${cases.LISTED_SHARE.toFixed(1)}%`]],
  [TOPICS, 'eviction cases, or about a quarter.', () => [between(cases.LISTED_SHARE, 22.5, 27.5), `${cases.LISTED_SHARE.toFixed(1)}%`]],
  [CASES, 'The poorest neighborhoods aren’t the highest', () => {
    const [, , poor, poorest] = cases.BY_POVERTY;
    return [poorest.rate < poor.rate && cases.POOREST_WITHOUT_CAMPUS < poor.rate,
      `${poor.rate.toFixed(1)} where poverty is ${poor.from}% to ${poor.to}%, ${poorest.rate.toFixed(1)} where it's higher, ${cases.POOREST_WITHOUT_CAMPUS.toFixed(1)} of those without the two by the university`];
  }],
  [CASES, 'Avondale’s poverty rate is twice Mt. Airy’s,', () => {
    const [a, b] = ['avondale', 'mtairy'].map((k) => cases.rateOf(k).poverty);
    return [between(a / b, 1.85, 2.15), `${points(a, b)}, or ${(a / b).toFixed(2)} times`];
  }],
  [CASES, 'Yet Mt. Airy has about twice Avondale’s rate of cases.', () => {
    const [a, b] = ['mtairy', 'avondale'].map((k) => cases.rateOf(k).rate);
    return [between(a / b, 1.75, 2.3), `${a.toFixed(1)} and ${b.toFixed(1)}, or ${(a / b).toFixed(2)} times`];
  }],
  [CASES, 'and its rate is about the same as the city’s.', () => {
    const r = cases.rateOf('rollhill').rate;
    return [between(r / cases.CITY_RATE, 0.85, 1.15), `${r.toFixed(1)} in Roll Hill, ${cases.CITY_RATE} in the city`];
  }],
  [CASES, 'and the one address on the list had', () => [cases.placeOf('avondale').addresses === 1, `${cases.placeOf('avondale').addresses} in Avondale`]],
  [CASES, 'East Price Hill and Over-the-Rhine had more than 200 each, and no address on the list.', () => {
    const two = ['eastpricehill', 'overtherhine'].map(cases.placeOf);
    return [two.every((p) => p.cases > 200 && p.addresses === 0), two.map((p) => `${p.name} ${p.cases} cases, ${p.addresses} addresses`).join('; ')];
  }],
  [CASES, 'so that’s about one case for each.', () => {
    const { one } = cases.MT_AIRY[0];
    return [between(one / cases.MT_AIRY_HOMES, 0.9, 1.1), `${one} cases and ${cases.MT_AIRY_HOMES} apartments`];
  }],
  // The same complex has to be found by hand on each new list, because the site keeps no addresses.
  ['src/pages/story/evictionCases.ts', '{ ...PERIOD, all: BY_PLACE.mtairy.cases, one: 84 },', () => {
    const list = data('eviction_addresses').neighborhoods.mtairy.listed;
    return [list.includes(84), `Mt. Airy's addresses had ${list.join(', ')} cases. Find the complex on the Lab's new list, and change its number here`];
  }],
  [CASES, 'Nearly half the renters in Winton Hills live in two public housing complexes.', () => {
    const { homes, renterHouseholds, authority } = cases.WINTON_HILLS, share = homes / renterHouseholds;
    return [between(share, 0.42, 0.5) && authority.length === 2 && authority.reduce((a, b) => a + b, 0) === cases.placeOf('wintonhills').listed,
      `${homes} of ${renterHouseholds} renter households, or ${pct(share)}, and ${authority.join(' and ')} cases at the authority's addresses`];
  }],
  [CASES, 'We found nothing public that explains the rise in {last.year}.', () => {
    const { years } = cases.WINTON_HILLS, [before, now] = years.slice(-2);
    return [now.cases > 1.5 * before.cases, `${before.cases} in ${before.year}, ${now.cases} in ${now.year}`];
  }],
  [CASES, 'there were more than twice as many cases,', () => {
    const { years } = cases.WINTON_HILLS, usual = years.filter((y) => cases.RATE_YEARS.includes(y.year)).reduce((n, y, _, l) => n + y.cases / l.length, 0);
    return [last(years).cases > 2 * usual, `${usual.toFixed(0)} a year from ${cases.RATE_YEARS[0]} to ${last(cases.RATE_YEARS)}, ${last(years).cases} in ${last(years).year}`];
  }],
  ['src/pages/story/EvictionPicture.tsx', 'It’s most of the bar in Hartwell, Winton Hills and Mt. Airy, and nearly none of it in Avondale and East Price Hill.', () => {
    const share = (k) => cases.placeOf(k).share, most = ['hartwell', 'wintonhills', 'mtairy'], few = ['avondale', 'eastpricehill'];
    return [most.every((k) => share(k) > 50) && few.every((k) => share(k) < 8), `${named(most, share)}; ${named(few, share)}`];
  }],
  ['src/tabs/Limitations/sourceList.ts', 'years: \'October 2025 to September 2026\'', () => [
    cases.PERIOD.from === 'October 2025' && cases.PERIOD.to === 'September 2026', `the list covers ${cases.PERIOD.from} to ${cases.PERIOD.to}`]],
  [TOPICS, 'Police used force 1,266 times in 2000 and 319 times in 2021.', () => [
    reform.timesIn(2000) === 1266 && reform.timesIn(2021) === 319 && reform.LOWEST.year === 2021,
    `${reform.timesIn(2000)} and ${reform.timesIn(2021)}. The lowest full year is ${reform.LOWEST.year}`]],
  [TOPICS, 'and most of the people were Black.', () => [reform.shareIn(reform.NOW) > 55, `${reform.shareIn(reform.NOW).toFixed(0)}% in ${reform.NOW}`]],
  [REFORM, 'a quarter of what it had been.', () => {
    const left = reform.timesIn(2021) / reform.timesIn(2000);
    return [between(left, 0.22, 0.28), pct(left)];
  }],
  [REFORM, 'That accounts for most of the drop in force up to then.', () => {
    const [then, now] = [2000, 2016].map(reform.arrestsIn), part = Math.log(now.people / then.people) / Math.log(reform.timesIn(2016) / reform.timesIn(2000));
    return [part > 0.7, `fewer arrests make up ${pct(part)} of it, and less force per arrest the rest`];
  }],
  [REFORM, 'on about half as many Black people as they did in 2000.', () => {
    const full = dashboard.FORCE_DASHBOARD.filter((y) => !(reform.SO_FAR && y.year === reform.NOW));
    const then = (reform.shareIn(2000) / 100) * reform.timesIn(2000), now = last(full).black;
    return [between(now / then, 0.4, 0.6), `${now} in ${last(full).year} against ${then.toFixed(0)}`];
  }],
  [REFORM, 'so Black people’s share of it hasn’t come down.', () => {
    const later = reform.FORCE.filter((y) => y.year > 2000 && y.share !== null);
    return [later.every((y) => y.share >= reform.shareIn(2000)), `${reform.shareIn(2000).toFixed(0)}% in 2000, then ${later.map((y) => y.share.toFixed(0)).join(', ')}`];
  }],
  [REFORM, 'But the two have moved together.', () => {
    const ups = (list) => list.slice(1).map((v, i) => (v > list[i] ? 'up' : 'down')).join(', ');
    const force = ups(reform.STOPS.map((y) => reform.timesIn(y.year))), stops = ups(reform.STOPS.map((y) => y.stops));
    return [force === stops && last(reform.STOPS).year === reform.NOW, `force went ${force}; stops went ${stops}; stops end in ${last(reform.STOPS).year} and force in ${reform.NOW}`];
  }],
  [REFORM, 'At first, and again lately.', () => {
    const each = reform.STRETCHES.map((s) => s.people / (s.to - s.from + 1)), [first, then, middle, lately] = each;
    return [between(then, 0.8, 1.3) && lately < 1.3 && middle > 2 && reform.STRETCHES[0].people === reform.STRETCHES[2].people && last(reform.STRETCHES).to === reform.NOW,
      `${[first, then, middle, lately].map((n) => n.toFixed(1)).join(', ')} a year, through ${last(reform.STRETCHES).to}`];
  }],
  // The climate story and its two pages. Their numbers are worked out in pages/story/climate.ts.
  [TOPICS, 'It’s far from the hurricanes and wildfires. But tornadoes are expected to cost more here than in most large counties,', () => {
    const { worse, COUNTIES, HERE, farOff } = climate, half = COUNTIES.length / 2;
    return [farOff(HERE) < 1 && worse('hurricane') > half && worse('wildfire') > half && worse('tornado') < half,
      `$${farOff(HERE)} a person; of ${COUNTIES.length} counties, ${worse('hurricane')} can expect worse hurricanes, ${worse('wildfire')} worse fires and ${worse('tornado')} worse tornadoes`];
  }],
  [HAVEN, 'about half of it from floods', () => {
    const share = climate.HERE.cost.flood / climate.HERE.cost.weather;
    return [between(share, 0.44, 0.56) && climate.worse('weather') > climate.COUNTIES.length / 2, `${(share * 100).toFixed(0)}%; ${climate.worse('weather')} counties can expect worse weather`];
  }],
  [HAVEN, 'in Oklahoma City’s county, where the cost is about the same:', () => {
    const { here, oklahomaCity } = climate.RISK.tornadoes, ours = climate.HERE.cost.tornado;
    const theirs = climate.COUNTIES.find((c) => c.name === 'Oklahoma County').cost.tornado;
    return [here < 20 && oklahomaCity > 5 * here && between(ours / theirs, 0.85, 1.15), `${here} here and ${oklahomaCity} there; $${ours} and $${theirs} a person`];
  }],
  [HAVEN, 'That hasn’t clearly reached Cincinnati.', () => {
    const { cincinnati, louisville } = climate.NEARBY, byChance = ([a, b]) => Math.abs(b - a) < 1.96 * Math.sqrt(a + b);
    return [byChance(cincinnati) && !byChance(louisville) && louisville[1] > louisville[0], `near Cincinnati ${cincinnati.join(' to ')}, near Louisville ${louisville.join(' to ')}`];
  }],
  [HAVEN, 'Heat waves cost more here than in most of them too.', () => [
    climate.worse('heat') < climate.COUNTIES.length / 2, `${climate.worse('heat')} of ${climate.COUNTIES.length} can expect worse heat`]],
  [HAVEN, 'It’s already two degrees warmer', () => {
    const more = climate.over('temp', climate.LATELY) - climate.over('temp', climate.THEN);
    return [between(more, 1.75, 2.35), `${more.toFixed(2)} degrees`];
  }],
  [HAVEN, 'has been warmer than that old average.', () => {
    const since = climate.APART.filter((y) => y.year >= climate.ABOVE_SINCE), least = Math.min(...since.map((y) => y.temp));
    return [since.length >= 5 && least > 0, `${since.length} years in a row, the coolest ${least.toFixed(1)} degrees above`];
  }],
  [HAVEN, 'A summer day is no hotter now than it was from 1931 to 1960.', () => {
    const { low, high } = climate.SUMMER;
    return [Math.abs(high.lately - high.thirties) < 0.4 && low.lately - low.thirties > 0.7, `highs of ${high.thirties} then and ${high.lately} now, lows of ${low.thirties} and ${low.lately}`];
  }],
  [HAVEN, 'Two more weeks of 95-degree days', () => {
    const more = climate.ahead('Cincinnati'), { usual, lately, most } = climate.HOT.Cincinnati;
    return [between(more, 12, 16) && lately < usual && climate.HOT.Lunken.lately < climate.HOT.Lunken.usual && Math.abs(usual + more - most.days) < 4, `${more} more on top of ${usual}; ${most.days} in ${most.year}; ${lately} lately`];
  }],
  [HAVEN, 'Cincinnati’s number is closer to Charlotte’s than to Cleveland’s.', () => {
    const [us, south, north, buffalo, duluth] = ['Cincinnati', 'Charlotte', 'Cleveland', 'Buffalo', 'Duluth'].map((p) => climate.AHEAD.find((c) => c.place === p).days95);
    return [south - us < us - north && Math.round(buffalo) === Math.round(duluth), `${us} more days, against ${south} and ${north}; ${buffalo} in Buffalo and ${duluth} in Duluth`];
  }],
  [HAVEN, 'But the thermometers on the cars show the same gap,', () => {
    const { map, driven, drivenIn } = climate.treesAgainst('dawn');
    return [Math.abs(map - driven) < 0.5, `${map.toFixed(1)} on the map, ${driven.toFixed(1)} on the cars, which drove through ${drivenIn.join(' and ')} of them`];
  }],
  [HAVEN, 'and it grew in every neighborhood.', () => {
    const less = climate.inOrder('trees').filter((p) => p.trees <= p.trees2011);
    return [less.length === 0, `${less.length} have fewer than in 2011`];
  }],
  [HAVEN, 'About as many arrived from other countries.', () => {
    const { elsewhere, abroad, births, from, to } = climate.MOVED;
    return [elsewhere < 0 && between(abroad / -elsewhere, 0.85, 1.15) && births > 0.8 * (births + abroad + elsewhere), `${elsewhere} and ${abroad} from ${from} to ${to}, and ${births} more births than deaths`];
  }],
  [TOPICS, 'The ones with the fewest trees. Around sunrise on a hot day in 2020, Over-the-Rhine was almost 5 degrees warmer than East Westwood.', () => {
    const order = climate.inOrder('dawn'), bare = climate.inOrder('trees').filter((p) => p.trees < climate.BARE).map((p) => p.key);
    const apart = climate.HEAT.overtherhine.dawn - climate.HEAT.eastwestwood.dawn;
    return [same(order.slice(0, bare.length).map((p) => p.key), bare) && apart === climate.gap('dawn') && between(apart, 4.6, 5),
      `the ${bare.length} with the fewest trees are the ${bare.length} hottest; ${apart.toFixed(1)} degrees`];
  }],
  [HEAT, 'have as much tree cover as Pleasant Ridge and West Price Hill.', () => {
    const { BESIDE, ALIKE, HEAT: h, besideAgainst } = climate, trees = [...BESIDE, ...ALIKE].map((k) => h[k].trees), night = besideAgainst('dawn');
    return [Math.max(...trees) - Math.min(...trees) < 2 && night.map > 1.2 && night.driven > 1.2, `${trees.join(', ')}% trees; ${night.map.toFixed(2)} degrees apart on the map, ${night.driven.toFixed(2)} on the cars`];
  }],
  [HEAT, 'By 3 in the afternoon most of that gap was gone.', () => {
    const night = climate.besideAgainst('dawn').map, day = climate.besideAgainst('afternoon').map;
    return [day < night / 2, `${night.toFixed(2)} at 6 AM and ${day.toFixed(2)} at 3 PM`];
  }],
  [HOMES, 'poorer neighborhoods were no hotter than richer ones.', () => {
    const more = climate.thirds('medianHouseholdIncome');
    return [between(more, -0.3, 0.8), `the richest third was ${more.toFixed(1)} degrees warmer than the poorest`];
  }],
  [HOMES, 'Westwood has about twice as much tree cover as Oakley, where incomes are twice as high.', () => {
    const { neighborhoods: n } = data('neighborhood_acs'), trees = climate.HEAT.westwood.trees / climate.HEAT.oakley.trees;
    const income = n.oakley.medianHouseholdIncome / n.westwood.medianHouseholdIncome;
    return [between(trees, 1.75, 2.25) && between(income, 1.75, 2.35), `${trees.toFixed(2)} times the trees; incomes in Oakley are ${income.toFixed(2)} times as high`];
  }],
  [HOMES, 'about half of the neighborhoods would be as hot as', () => {
    const { asHot, high, low, like } = climate.LATER;
    return [between(asHot, 22, 28) && like.key === 'mtauburn', `${asHot} would be as hot as ${high.name}; ${low.name} would be as hot as ${like.name}`];
  }],
  [HOMES, 'That is less than the gap between our neighborhoods that morning,', () => [climate.WARMER < climate.gap('dawn') - 0.5, `${climate.WARMER} degrees against ${climate.gap('dawn').toFixed(1)}`]],
  [HOMES, 'that morning they were equally hot.', () => {
    const apart = Math.abs(climate.HEAT.westend.dawn - climate.HEAT.overtherhine.dawn);
    return [apart < 0.25, `${apart.toFixed(1)} degrees apart`];
  }],
  [HOMES, 'hottest neighborhoods</figcaption>', () => {
    const hot = climate.HOT_INCOMES.map((p) => p.key).sort(), order = climate.inOrder('dawn').slice(0, hot.length).map((p) => p.key).sort();
    return [same(hot, order), `the ${hot.length} with the fewest trees are the ${hot.length} hottest`];
  }],
  [HOMES, 'live in poverty, about the same as in the whole city.', () => {
    const otr = climate.povertyIn('overtherhine'), city = data('neighborhood_acs').city.povertyRate;
    return [Math.abs(otr - city) < 3 && climate.povertyIn('westend') > city + 10, `${otr}% in Over-the-Rhine, ${city}% in the city`];
  }],
  [HOMES, 'What money buys is central air', () => {
    const v = climate.COOLING.incomes.map((b) => b.central.share);
    return [v.every((x, i) => !i || x > v[i - 1]) && v[3] - v[0] > 15, v.join('%, ') + '%'];
  }],
  [HOMES, 'Among homes with central air, income made little difference.', () => {
    const { under50k: a, over50k: b } = climate.COOLING.hot, apart = Math.abs(a.central.share - b.central.share);
    return [apart < 3 && Math.abs(a.room.share - b.room.share) < Math.hypot(a.room.give, b.room.give), `${a.central.share}% and ${b.central.share}%; with room units ${a.room.share}% and ${b.room.share}%`];
  }],
  [HEAT, 'Downtown had the most, and it also has the', () => {
    const [[first, most]] = Object.entries(climate.CALLED.neighborhoods).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0));
    return [first === 'downtown' && climate.HOT_CALLS.calls > climate.HOT_CALLS.residents * 1.5, `${first}, ${most}; the others: ${climate.HOT_CALLS.residents.toFixed(1)}% of residents, ${climate.HOT_CALLS.calls.toFixed(1)}% of calls`];
  }],
  [HOMES, 'The gap is still there when you compare renters only', () => {
    const apart = Object.entries(climate.COOLING.hot).filter(([g]) => g !== 'over50k').map(([g, k]) => [g, k.room.share - k.room.give - k.central.share - k.central.give]);
    return [apart.every(([, v]) => v > 0), `smallest gap allowed by the survey: ${apart.map(([g, v]) => `${g} ${v.toFixed(1)}`).join(', ')}`];
  }],
  [TOPICS, 'Rarely the ones in a flood zone.', () => [climate.IN_ZONE / climate.HIT < 0.01, `${climate.IN_ZONE} of ${climate.HIT} addresses`]],
  [BASEMENTS, 'Not steadily. The number of calls follows the big storms.', () => {
    const top = [...climate.CALLS].sort((a, b) => b.calls - a.calls).slice(0, 2).map((y) => y.year);
    return [top.join() === '2011,2016', `the most calls were in ${top.join(' and ')}`];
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
  // The story's copy of the yearly counts. Update STOPS each January.
  ['src/pages/story/policeReform.ts', 'export const STOPS: Array<{ year: number; stops: number }> = [', async () => {
    const rows = await ask('unm9-wj3w', { select: 'date_extract_y(eventdate) as y, count(distinct reportnumber) as n', where: `eventdate >= '${reform.STOPS[0].year}-01-01'`, group: 'y', order: 'y' });
    const now = reform.STOPS.map((y) => Number(rows.find((r) => Number(r.y) === y.year)?.n ?? 0));
    return [reform.STOPS.every((y, i) => (y.year === reform.NOW ? now[i] >= y.stops * 0.99 : Math.abs(now[i] / y.stops - 1) < 0.01)), `${now.join(', ')} from ${reform.STOPS[0].year}`];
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
  [BREAKS, 'up to a limit. Until 2023 it lasted 10 to 15 years.', async () => {
    const rows = await ask('6ck4-ukva', { select: 'abatement_qualifying_term as years, count(*) as n', where: "abatement_qualifying_term > 0 AND application_date >= '2012-01-01'", group: 'years' });
    const all = rows.reduce((n, r) => n + Number(r.n), 0), fits = rows.filter((r) => between(Number(r.years), 10, 15)).reduce((n, r) => n + Number(r.n), 0);
    return [fits / all > 0.99, `${fits} of ${all} breaks`];
  }],
  [BREAKS, 'The limit was higher with a green building certificate, LEED Silver or better.', async () => {
    const rows = await ask('6ck4-ukva', { select: 'leed_class, count(*) as n', where: "construction_type = 'NEW' AND hca_abated_value > 275000", group: 'leed_class' });
    const all = rows.reduce((n, r) => n + Number(r.n), 0), green = rows.filter((r) => ['SILVER', 'GOLD', 'PLATINUM'].includes(r.leed_class)).reduce((n, r) => n + Number(r.n), 0);
    return [green / all > 0.95, `${green} of the ${all} new houses with more than $275,000 left untaxed had one`];
  }],
  [TOPICS, 'about $62 million of the $444 million in deals the City approved from 2012 to 2023.', async () => {
    const { file } = await site({ file: 'tabs/Displacement/incentiveFile.ts' });
    const deals = await file.loadIncentives(), sum = (l) => l.reduce((n, d) => n + d.value, 0) / 1e6;
    const byOrg = Map.groupBy ? Map.groupBy(deals, (d) => file.orgKey(d.org)) : deals.reduce((m, d) => m.set(file.orgKey(d.org), [...(m.get(file.orgKey(d.org)) ?? []), d]), new Map());
    const top = Math.max(...[...byOrg.values()].map(sum)), years = deals.map((d) => d.approved?.slice(0, 4)).filter(Boolean).sort();
    return [Math.round(top) === 62 && Math.round(sum(deals)) === 444 && years[0] === '2012' && last(years) === '2023',
      `$${top.toFixed(1)} million of $${sum(deals).toFixed(1)} million, ${years[0]} to ${last(years)}`];
  }],
  // Stops holding when the City repairs its file. Then take that paragraph out. The code around it can stay.
  [RECORDS, 'leaves two digits out of about three house numbers in ten', async () => {
    const pair = async (id) => {
      const rows = await ask(id, { select: 'full_address', where: 'full_address is not null', order: 'entered_date DESC', limit: 3000 });
      const houses = rows.map((r) => /^\s*(\d+)\s/.exec(r.full_address)?.[1]).filter(Boolean);
      return (100 * houses.filter((h) => /[1-9]0/.test(h)).length) / houses.length;
    };
    const [cases, inspections] = await Promise.all([pair('cncm-znd6'), pair('ivda-umw7')]);
    return [cases < 5 && between(inspections, 25, 40), `${cases.toFixed(1)}% of the newest house numbers hold a digit and then a zero, against ${inspections.toFixed(1)}% in the City's inspections file`];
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
