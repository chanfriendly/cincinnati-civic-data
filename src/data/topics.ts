/**
 * The topics: every question the site answers for the whole city, with its
 * answer in one line. Used by the Topics page, the front door and search.
 *
 * Answers built from a saved file update with it. The ones marked "from the
 * page" are copied from a topic page whose figures load live, so re-read them
 * in January with the other yearly updates (YEARLY_UPDATES.md).
 *
 * An answer is a finding, not a description. If there isn't one, say what the
 * page lets you do.
 */

import evictions from '../../public/data/neighborhood_evictions.json';
import filed from '../../public/data/eviction_addresses.json';
import itep from '../../public/data/itep_ohio_incidence.json';
import trends from '../../public/data/citywide_trends.json';
import manual from '../../public/data/citywide_manual.json';
import stroke from '../../public/data/regional_young_stroke.json';
import breaks from '../../public/data/tax_breaks.json';
import houses from '../../public/data/company_houses.json';
import backups from '../../public/data/sewer_backups.json';
import climate from '../../public/data/climate.json';
import { dayOf, monthOf } from '../utils/soql';
import { FORCE_DASHBOARD, FORCE_DASHBOARD_COPIED } from './forceDashboard';

export type TopicGroup = 'Health' | 'Housing and money' | 'Police and justice' | 'Climate' | 'Public services' | 'Look it up yourself';

export interface Topic {
  id: string;
  /** Where it lives: go(topic.to) */
  to: string;
  /** Two or three words, for links beside its sister pages. */
  short: string;
  question: string;
  answer: string;
  /** The place the answer covers. */
  area: string;
  group: TopicGroup;
  /** Other words people might search for. */
  words: string[];
}

const thisYear = FORCE_DASHBOARD[FORCE_DASHBOARD.length - 1];
const lastYear = FORCE_DASHBOARD[FORCE_DASHBOARD.length - 2];

/** Names the day the count stops if the year wasn't over, and compares only once that is fair. */
function forceAnswer(): string {
  const partial = FORCE_DASHBOARD_COPIED < `${thisYear.year}-12-31`;
  const now = `${thisYear.incidents} times in ${thisYear.year}${partial ? ` by ${dayOf(FORCE_DASHBOARD_COPIED)}` : ''}`;
  if (thisYear.incidents > lastYear.incidents) return `${now}, up from ${lastYear.incidents} in ${lastYear.year}.`;
  return partial ? `${now}. In ${lastYear.year} it was ${lastYear.incidents}.` : `${now}, down from ${lastYear.incidents} in ${lastYear.year}.`;
}
const jailPeak = trends.jail.years.reduce((a, b) => (b.people > a.people ? b : a));
const { county: murderCases } = manual.murders;
const outside = manual.homelessness.outside.slice(-1)[0];
const firstBusYear = trends.bus.years[0].year;
const { first, latest } = stroke.incidence.ages20to39;
const strokeRise = Math.round((latest / first - 1) * 100);
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
const taxShare = (id: string) => itep.groups.find((g) => g.id === id)!.effective_tax_rate_pct;
/** What the four neighborhoods in the tax break story have of the city's homes, or of the untaxed value. */
const eastSide = (field: 'homes' | 'value') =>
  Math.round((breaks.groups.east.keys.reduce((n, k) => n + breaks.neighborhoods[k as 'hydepark'][field], 0) / breaks.city[field]) * 100);
/** The share of houses companies own, of those the county values from one amount to another. */
const companyShare = (from: number, to: number) => {
  const bands = houses.byValue.filter((b) => b.from >= from && (b.to ?? Infinity) <= to);
  return Math.round((sum(bands.map((b) => b.company)) / sum(bands.map((b) => b.houses))) * 100);
};
/** Cases at each address in the city on the Eviction Lab's list. */
const listed = Object.values(filed.neighborhoods).flatMap((n): number[] => n.listed);
/** Days at 95°F or hotter to add in a year, once the world is 3.6°F warmer. */
const hotter = Math.round(climate.ahead.find((c) => c.place === 'Cincinnati')!.days95);
/** Different addresses: one hit in both storms counts once. */
const backedUp = sum(backups.storms.map((s) => s.city)) - backups.both, inFloodZone = sum(backups.storms.map((s) => s.inFloodZone));
const nearest = (n: number, step: number) => (Math.round(n / step) * step).toLocaleString('en-US');

export const TOPIC_GROUPS: TopicGroup[] = ['Health', 'Housing and money', 'Police and justice', 'Climate', 'Public services', 'Look it up yourself'];

export const TOPICS: Topic[] = [
  // ── Health ── (infant deaths third, by the owner's choice)
  {
    id: 'overdoses', to: 'citywide/overdoses', short: 'Overdose deaths', group: 'Health', area: 'Hamilton County',
    question: 'Are overdose deaths going down?',
    answer: 'They fell by more than half in four years. In 2026 they stopped falling.',
    words: ['overdose', 'opioid', 'fentanyl', 'drugs', 'heroin', 'deaths', 'narcan'],
  },
  {
    id: 'stroke', to: 'citywide/stroke', short: 'Strokes in young adults', group: 'Health', area: 'Five counties',
    question: 'Are more young adults having strokes?',
    answer: `Yes. In ${stroke.latestYear}, people in their 20s and 30s had them about ${strokeRise}% more often than in the early 1990s.`,
    words: ['stroke', 'young', 'blood pressure', 'hypertension', 'brain'],
  },
  {
    id: 'infants', to: 'citywide/infants', short: 'Infant deaths', group: 'Health', area: 'Hamilton County',
    question: 'How many babies die before their first birthday?',
    answer: 'The death rate for Black babies more than doubled in two years.',
    words: ['infant', 'baby', 'babies', 'mortality', 'pregnancy', 'birth', 'maternal'],
  },
  {
    // From the page: Disability Access, city figures from the 2020–2024 survey.
    id: 'disability', to: 'accessibility', short: 'Disability', group: 'Health', area: 'City, by neighborhood',
    question: 'How are people with disabilities doing?',
    answer: 'About 1 in 7 residents has a disability, and 38% of them live in poverty.',
    words: ['disability', 'disabled', 'wheelchair', 'accessibility', 'access', 'paratransit', 'blind', 'deaf', 'ada'],
  },
  // ── Housing and money ──
  {
    id: 'evictions', to: 'displacement/evictions', short: 'Evictions', group: 'Housing and money', area: 'City, by neighborhood',
    question: 'How often do landlords file to evict?',
    answer: `About ${nearest(evictions.city.filingsPerYear, 100)} times a year. That is about ${Math.round(evictions.city.ratePer100Renters)} cases for every 100 renter households.`,
    words: ['eviction', 'evicted', 'landlord', 'renters', 'court', 'tenants', 'rent'],
  },
  {
    id: 'eviction-addresses', to: 'story/evictions', short: 'Where eviction cases come from', group: 'Housing and money', area: 'City, by neighborhood',
    question: 'Where do eviction cases come from?',
    answer: `From ${monthOf(filed.meta.from)} through ${monthOf(filed.meta.through)}, ${listed.length} addresses had ${sum(listed).toLocaleString('en-US')} of the city’s ${filed.cityCases.toLocaleString('en-US')} eviction cases, or about a quarter.`,
    words: ['eviction', 'evicted', 'landlord', 'apartment complex', 'housing authority', 'public housing', 'cmha', 'court', 'lawyer', 'legal aid'],
  },
  {
    id: 'displacement', to: 'displacement', short: 'Rising costs', group: 'Housing and money', area: 'City, by neighborhood',
    question: 'Where could rising costs push people out?',
    answer: 'Two scores for each neighborhood: how stretched its residents are, and how much money is coming in.',
    words: ['displacement', 'gentrification', 'housing', 'rent', 'investment', 'development', 'abatement', 'incentives', 'affordable'],
  },
  {
    id: 'homelessness', to: 'citywide/homelessness', short: 'Homelessness', group: 'Housing and money', area: 'Hamilton County',
    question: 'Is homelessness growing?',
    answer: `Yes, after years of falling. In ${outside.year}, ${outside.people.toLocaleString('en-US')} people slept outside at some point, more than twice as many as in 2022.`,
    words: ['homeless', 'homelessness', 'shelter', 'unhoused', 'encampment', 'sleeping outside', 'camp', 'nowhere to live'],
  },
  {
    id: 'tax', to: 'tax', short: 'Taxes', group: 'Housing and money', area: 'City and state',
    question: 'Who feels local taxes most?',
    answer: `Ohio’s lowest earners pay about ${Math.round(taxShare('lowest_20'))}% of their income in state and local taxes. The top 1% pay about ${Math.round(taxShare('top_1'))}%.`,
    words: ['tax', 'taxes', 'income tax', 'revenue', 'budget', 'spending', 'money', 'general fund', 'police budget', 'inflation'],
  },
  {
    // From the page: Zoning Reform Tracker, permits by date applied, read 2026-12-24.
    id: 'zoning', to: 'displacement/zoning', short: 'Zoning reform', group: 'Housing and money', area: 'City, by neighborhood',
    question: 'Did the 2024 zoning reform bring more small apartment buildings?',
    answer: 'Not so far. Permits for new buildings with two to four homes went from 16 a year to 11, then 13.',
    words: ['zoning', 'connected communities', 'permits', 'construction', 'apartments', 'duplex', 'density', 'reform'],
  },
  {
    id: 'breaks', to: 'story/tax-breaks', short: 'Tax breaks on houses', group: 'Housing and money', area: 'City, by neighborhood',
    question: 'Who gets a tax break for fixing up a house or building one?',
    answer: `Four neighborhoods on the east side have ${eastSide('homes')}% of the city’s houses and condos. They got ${eastSide('value')}% of the tax breaks, by value.`,
    words: ['tax break', 'tax breaks', 'tax abatement', 'abatement', 'cra', 'property tax', 'remodel', 'renovation', 'fixing up', 'home repair', 'new house', 'homeowner'],
  },
  {
    id: 'company-houses', to: 'story/company-houses', short: 'Who owns the city’s houses', group: 'Housing and money', area: 'City, by neighborhood',
    question: 'Who owns the city’s houses?',
    answer: `Companies and organizations own ${Math.round((houses.city.company / houses.city.houses) * 100)}% of them. Where a house is worth less than $100,000 it’s ${companyShare(0, 100_000)}%, and where it’s worth $500,000 or more it’s ${companyShare(500_000, Infinity)}%.`,
    words: ['investor', 'corporate', 'company owned', 'homeownership', 'homeowner', 'who owns the houses', 'out of town', 'wall street'],
  },
  {
    // From the page: City incentives approved 2012 to 2023, read 2026-12-24.
    id: 'incentives', to: 'displacement/incentives', short: 'Tax breaks and grants', group: 'Housing and money', area: 'City, by neighborhood',
    question: 'Who gets the City’s tax breaks and grants?',
    answer: 'FC Cincinnati got the most, about $62 million of the $444 million in deals the City approved from 2012 to 2023.',
    words: ['incentives', 'tax breaks', 'abatement', 'tif', 'grants', 'developers', 'subsidy', 'stadium', 'development'],
  },
  // ── Police and justice ──
  {
    id: 'police-reform', to: 'story/police-reform', short: 'Police reform', group: 'Police and justice', area: 'City',
    question: 'Did Cincinnati’s police reform last?',
    answer: `Partly. Police used force 1,266 times in 2000 and 319 times in 2021. In ${thisYear.year} it was ${thisYear.incidents}${FORCE_DASHBOARD_COPIED < `${thisYear.year}-12-31` ? ` by ${dayOf(FORCE_DASHBOARD_COPIED)}` : ''}, and most of the people were Black.`,
    words: ['police', 'reform', 'collaborative agreement', 'timothy thomas', 'use of force', '2001', 'riots', 'unrest', 'cops', 'race', 'black united front', 'killed', 'shooting', 'arrests'],
  },
  {
    // From the page: Police, stops in 2025.
    id: 'stops', to: 'police', short: 'Stops', group: 'Police and justice', area: 'City',
    question: 'Who do police stop?',
    answer: 'Measured against their share of residents, Black people were stopped 2.9 times as often as white people in 2025.',
    words: ['police', 'stops', 'traffic stop', 'race', 'profiling', 'contact cards', 'cops', 'collaborative agreement'],
  },
  {
    id: 'force', to: 'police/force', short: 'Use of force', group: 'Police and justice', area: 'City',
    question: 'How often do police use force?',
    answer: forceAnswer(),
    words: ['police', 'force', 'use of force', 'shooting', 'taser', 'violence'],
  },
  {
    // From the page: Police, closed complaints received 2017–2026 (348 of 878 cases), read 2026-12-24.
    id: 'complaints', to: 'police/complaints', short: 'Complaints', group: 'Police and justice', area: 'City',
    question: 'What happens when someone complains about an officer?',
    answer: 'The City’s Citizen Complaint Authority investigates the most serious ones. In 4 of 10 cases it closed, it upheld at least one allegation.',
    words: ['police', 'complaint', 'cca', 'citizen complaint authority', 'misconduct', 'officer'],
  },
  {
    id: 'jail', to: 'citywide/jail', short: 'The jail', group: 'Police and justice', area: 'Hamilton County',
    question: 'Who is in the county jail?',
    answer: `Half as many people as in ${jailPeak.year}. The racial gap has not closed.`,
    words: ['jail', 'prison', 'incarceration', 'arrest', 'bail', 'justice center'],
  },
  {
    id: 'murders', to: 'citywide/murders', short: 'Murders', group: 'Police and justice', area: 'City and county',
    question: 'What happens after a murder?',
    answer: `Police close about six in ten cases. Since ${murderCases.from}, ${murderCases.murder.arrested.toLocaleString('en-US')} people in the county have been arrested for murder, and ${murderCases.murder.convicted} convicted of it.`,
    words: ['murder', 'homicide', 'solved', 'clearance', 'killing', 'gun', 'conviction', 'sentence', 'parole', 'manslaughter', 'domestic violence', 'gang', 'prison'],
  },
  // ── Climate ── (the story leads)
  {
    id: 'climate-haven', to: 'story/climate-haven', short: 'A climate haven?', group: 'Climate', area: 'City and county',
    question: 'Is Cincinnati a climate haven?',
    answer: `Partly. It’s far from the hurricanes and wildfires. But tornadoes are expected to cost more here than in most large counties, and as the world warms we can expect about ${hotter} more days a year at 95°F or hotter.`,
    words: ['story', 'climate', 'climate change', 'haven', 'resilience', 'tornado', 'hurricane', 'wildfire', 'heat', 'flood', 'disaster', 'weather', 'warming', 'rain', 'migration', 'moving'],
  },
  {
    id: 'heat', to: 'climate/heat', short: 'Heat and trees', group: 'Climate', area: 'City, by neighborhood',
    question: 'Which neighborhoods are hottest?',
    answer: 'The ones with the fewest trees. Around sunrise on a hot day in 2020, Over-the-Rhine was almost 5 degrees warmer than East Westwood.',
    words: ['heat', 'hot', 'temperature', 'trees', 'tree canopy', 'shade', 'heat island', 'cooling center', 'summer', 'releaf', 'air conditioning', 'ac', 'window unit', 'heat stroke', 'heat illness', 'ambulance'],
  },
  {
    id: 'basements', to: 'climate/basements', short: 'Flooded basements', group: 'Climate', area: 'City, by neighborhood',
    question: 'Whose basement floods?',
    answer: `Rarely the ones in a flood zone. After two big storms, sewers backed up at about ${nearest(backedUp, 100)} addresses in the city. ${inFloodZone === 6 ? 'Six' : inFloodZone} of them were in a flood zone.`,
    words: ['basement', 'flood', 'flooding', 'sewer', 'sewer backup', 'sewage', 'MSD', 'metropolitan sewer district', 'storm', 'rain', 'flood insurance', 'SBU'],
  },

  // ── Public services ──
  {
    id: 'lead', to: 'lead', short: 'Lead pipes', group: 'Public services', area: 'City, by neighborhood',
    question: 'Are there still lead pipes in the ground?',
    answer: 'Yes. In June 2026 about 31,000 water lines were lead or of unknown material. Replacing one is free for the owner.',
    words: ['lead', 'pipes', 'water', 'service line', 'poisoning', 'children', 'water works', 'gcww'],
  },
  {
    id: 'water', to: 'citywide/water', short: 'Drinking water', group: 'Public services', area: 'Water Works customers',
    question: 'Are there “forever chemicals” in the tap water?',
    answer: 'Not from the plant that serves most of the city. A smaller plant, mostly for the northwest suburbs, doesn’t remove them yet.',
    words: ['water', 'pfas', 'drinking', 'tap', 'chemicals', 'bolton', 'miller'],
  },
  {
    id: 'buses', to: 'citywide/buses', short: 'Metro buses', group: 'Public services', area: 'Metro’s whole system',
    question: 'Are more people riding the bus?',
    answer: `No. Metro runs more service than in ${firstBusYear}, for half as many trips.`,
    words: ['bus', 'buses', 'streetcar', 'metro', 'transit', 'sorta', 'ridership', 'routes'],
  },
  // ── Look it up yourself ──
  {
    id: 'owners', to: 'displacement/owners', short: 'Who owns a building', group: 'Look it up yourself', area: 'Hamilton County',
    question: 'Who owns this building?',
    answer: 'Look up any address to see who the county lists. About one in six houses in the city is under a company or an organization.',
    words: ['owner', 'landlord', 'llc', 'company', 'investor', 'corporate', 'developer', 'property', 'permits', 'who owns', 'auditor', 'code enforcement', 'violations'],
  },
  {
    id: 'compare', to: 'neighborhoods/compare', short: 'Compare neighborhoods', group: 'Look it up yourself', area: 'All 50 neighborhoods',
    question: 'Which neighborhood fits what I care about?',
    answer: 'Choose what matters to you, and rank all 50 on it.',
    words: ['compare', 'map', 'rank', 'ranking', 'moving', 'explorer', 'best'],
  },
];

export const STORY: Topic = {
  id: 'story', to: 'story', short: 'How long people live', group: 'Health', area: 'City, by neighborhood',
  question: 'How much longer do people live in some neighborhoods than others?',
  answer: 'Life expectancy in Hyde Park is about 13 years longer than in Avondale.',
  words: ['life expectancy', 'death', 'age', 'years', 'story', 'gap', 'inequality'],
};

/** The other questions answered on the same page: the three about police, the five about housing. */
export function sisters(topic: Topic): Topic[] {
  const page = topic.to.split('/')[0];
  return page === 'citywide' ? [] : TOPICS.filter((t) => t.to.split('/')[0] === page);
}

/** The topic an address opens: 'police' and 'force' give use of force. */
export function topicAt(page: string, part?: string): Topic | undefined {
  return TOPICS.find((t) => t.to === (part ? `${page}/${part}` : page));
}
