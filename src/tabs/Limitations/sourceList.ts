/**
 * Every source the site uses, for the list on "How this site works".
 * Kept by hand: update a row when its data year, schedule or use changes.
 */

export interface SourceRow {
  source: string;
  /** Pages, by the names in the menu and the topics' short names. */
  usedIn: string;
  years: string;
  updated: string;
  notes?: string;
}

const LIVE = 'As you look';
const MONTHLY = 'Our copy, checked monthly';
const BY_HAND = 'By hand, once a year';

export const SOURCE_ROWS: SourceRow[] = [
  { source: 'Census, American Community Survey', usedIn: 'Neighborhoods, Compare, Rising costs, Disability, Taxes', years: '2020–2024', updated: MONTHLY, notes: 'A survey, so every figure has a margin of error. Census areas are split between neighborhoods by where people live.' },
  { source: 'Census, 2020 count', usedIn: 'Neighborhoods, How long people live', years: 'April 2020', updated: 'Fixed until 2030', notes: 'Population and race.' },
  { source: 'Census survey, income ten years ago', usedIn: 'How long people live', years: '2011–2015', updated: 'Fixed', notes: 'Used so that incomes and life expectancy cover the same years.' },
  { source: 'CDC, life expectancy by census tract', usedIn: 'Neighborhoods, How long people live', years: '2010–2015', updated: 'Fixed', notes: 'The only years the CDC has published. Five neighborhoods have no figure.' },
  { source: 'CDC PLACES', usedIn: 'Neighborhoods', years: 'Survey answers from 2022 and 2023', updated: MONTHLY, notes: 'A model’s estimates from a phone survey, not medical records.' },
  { source: 'CDC, overdose deaths by county', usedIn: 'Overdose deaths', years: '2019–2024', updated: MONTHLY, notes: 'People who lived in Hamilton County. The county’s own counts differ a little.' },
  { source: 'Greater Cincinnati/Northern Kentucky Stroke Study', usedIn: 'Strokes in young adults', years: '1993/94–2020', updated: BY_HAND, notes: 'Five counties. Copied from Fisher et al., Neurology, 2026.' },
  { source: 'CDC health survey, Ohio by age', usedIn: 'Strokes in young adults', years: '2025', updated: BY_HAND, notes: 'High blood pressure, as people report it. Statewide.' },
  { source: 'Cradle Cincinnati annual report', usedIn: 'Infant deaths', years: '2010–2025', updated: BY_HAND, notes: 'Hamilton County. 2025 may still change.' },
  { source: 'Reported crime', usedIn: 'Address, Neighborhoods, Compare', years: '2020 to now', updated: LIVE, notes: 'The City updates it on Mondays. It moves each point within its block to protect privacy.' },
  { source: 'Police contact cards', usedIn: 'Stops', years: '2009 to now', updated: LIVE, notes: 'The file repeats many people, so we count stops. Many records before 2020 have no reason or outcome.' },
  { source: 'Police use of force', usedIn: 'Use of force', years: '2020 to December 2026', updated: BY_HAND, notes: 'From the City’s dashboard. The file you can download has held only 7 records since December 8, 2026.' },
  { source: 'Citizen Complaint Authority', usedIn: 'Complaints', years: '2017 to now', updated: LIVE, notes: 'Only complaints whose investigation is closed.' },
  { source: 'Vera Institute, Incarceration Trends', usedIn: 'The jail', years: '2000–2024; by race to 2023', updated: MONTHLY, notes: 'Hamilton County. Some years are estimates.' },
  { source: 'FBI Crime Data Explorer', usedIn: 'Murders solved', years: '2010–2025', updated: MONTHLY, notes: 'Reported by Cincinnati police. A case closed this year can be from an earlier one.' },
  { source: 'Eviction Lab, Princeton University', usedIn: 'Neighborhoods, Evictions', years: '2021 to December 2026', updated: BY_HAND, notes: 'Cases filed by census tract, split between neighborhoods by where homes are.' },
  { source: 'Mortgage applications (HMDA)', usedIn: 'Every number for a neighborhood', years: '2025', updated: MONTHLY, notes: 'A new year comes out each spring.' },
  { source: 'HUD, subsidized apartments', usedIn: 'Neighborhoods', years: 'HUD’s current list', updated: MONTHLY, notes: 'Doesn’t count housing vouchers or public housing.' },
  { source: 'HUD, one-night homeless counts', usedIn: 'Homelessness', years: '2015–2025', updated: BY_HAND, notes: 'Hamilton County. Whole-year figures come from Strategies to End Homelessness.' },
  { source: 'Building permits', usedIn: 'Neighborhoods, Rising costs, Zoning reform, Search a building or owner', years: '2010 to now', updated: LIVE, notes: 'The City adds the neighborhood to a new permit months late, so our comparisons stop short of today.' },
  { source: 'Code enforcement', usedIn: 'Address, Rising costs, Search a building or owner', years: '1999 to now', updated: LIVE, notes: 'The City’s file repeats some cases word for word. We count each one once.' },
  { source: 'Housing unit activity', usedIn: 'Rising costs, Search a building or owner', years: 'Recent years', updated: LIVE, notes: 'Lists far fewer permits after mid-2025, so recent figures are probably incomplete.' },
  { source: 'City lot clean-ups', usedIn: 'Address, Compare, Search a building or owner', years: '2015 to now', updated: LIVE, notes: 'Tall grass, litter and dumping, not problems with buildings.' },
  { source: '311 service requests', usedIn: 'Neighborhoods', years: 'Recent years', updated: LIVE },
  { source: 'Water Works, lead pipe replacements', usedIn: 'Lead pipes, Address, Neighborhoods', years: '2018 to now', updated: MONTHLY, notes: 'Work done, not a list of every pipe.' },
  { source: 'Water Works, PFAS tests', usedIn: 'Drinking water', years: 'December 2025 to November 2026', updated: BY_HAND, notes: 'Water leaving both treatment plants, not at your tap.' },
  { source: 'EPA AirToxScreen', usedIn: 'Compare', years: '2019', updated: 'Fixed', notes: 'A model, not measurements. The EPA has since published 2020.' },
  { source: 'USDA food access', usedIn: 'Neighborhoods, Compare', years: '2019', updated: 'Fixed', notes: 'Misses stores that opened or closed since.' },
  { source: 'Metro bus schedule', usedIn: 'Address, Neighborhoods, Compare, Disability', years: 'December 2026 to March 2027', updated: MONTHLY },
  { source: 'Federal Transit Administration', usedIn: 'Metro buses', years: '2002–2025', updated: MONTHLY, notes: 'Buses only, not the streetcar or Access rides.' },
  { source: 'County maps (CAGIS)', usedIn: 'Address, Neighborhoods', years: 'Current', updated: LIVE, notes: 'Zoning, parks, schools and voting precincts.' },
  { source: 'FEMA flood maps', usedIn: 'Address, Neighborhoods, Compare', years: 'Current', updated: LIVE },
  { source: 'Ohio traffic (OHGO)', usedIn: 'Address', years: 'Now', updated: LIVE, notes: 'Interstates and state routes only.' },
  { source: 'City revenue and vendor payments', usedIn: 'Taxes', years: 'Revenue since July 2014, payments since July 2013', updated: LIVE, notes: 'Totals. It doesn’t say who paid.' },
  { source: 'ITEP, Who Pays?', usedIn: 'Taxes', years: '2024 edition', updated: 'Every few years', notes: 'A model of Ohio’s taxes, applied to Cincinnati incomes.' },
];
