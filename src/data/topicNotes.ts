/**
 * What stands behind each topic's answer: the one thing to know first, how
 * sure we are, where it comes from, how it was worked out, what it can't tell
 * you and who decides. Shown at the top of every topic page and in its
 * "Where this comes from" panel (components/v2/TopicOpening.tsx).
 *
 * One entry per topic in topics.ts. `know` is always visible, so it is only for
 * a caveat someone would be wrong without, in a sentence or two. Everything
 * here is written by hand: re-read it with the topic's answer each January
 * (YEARLY_UPDATES.md).
 */

import { CCA_ANNUAL_URL, CCA_REPORTS_URL, INTAKE } from './complaintIntake';
import evictions from '../../public/data/neighborhood_evictions.json';
import filed from '../../public/data/eviction_addresses.json';
import backups from '../../public/data/sewer_backups.json';
import breaks from '../../public/data/tax_breaks.json';
import climate from '../../public/data/climate.json';
import houses from '../../public/data/company_houses.json';
import trends from '../../public/data/citywide_trends.json';
import manual from '../../public/data/citywide_manual.json';
import acs from '../../public/data/neighborhood_acs.json';
import stroke from '../../public/data/regional_young_stroke.json';
import type { DeciderId } from '../facts/deciders';
import type { Certainty } from '../facts/types';
import { fmtDay, monthOf } from '../utils/soql';
import { CITIES, NATION } from './housesElsewhere';
import { FORCE_DASHBOARD, FORCE_DASHBOARD_COPIED, FORCE_DASHBOARD_URL } from './forceDashboard';
import { BREAK_DASHBOARD, BREAK_DASHBOARD_URL } from './taxBreakDashboard';

export interface TopicNotes {
  know?: string;
  /** Left out for pages that search or rank instead of answering. */
  certainty?: Certainty;
  /** In place of "Counted" or "Estimated", where neither word is quite right. */
  label?: string;
  sure?: string;
  years: string;
  sources: Array<{ name: string; url: string }>;
  how: string;
  limits: string[];
  deciders: DeciderId[];
}

const city = (uid: string) => `https://data.cincinnati-oh.gov/d/${uid}`;
const ACS = 'https://www.census.gov/programs-surveys/acs';
const CONSENT_DECREE = 'https://msdgc.org/sites/default/assets/downloads/programs/Progress/Consent_Decree_Quarterly_Reports/';
const PARCELS = 'https://www.arcgis.com/home/item.html?id=b9c115e7b74a44fd95b951905101cdb2';
const acsYears = `${acs.meta.year - 4} to ${acs.meta.year}`;
const first = <T>(list: T[]) => list[0];
const last = <T>(list: T[]) => list[list.length - 1];
const filingYears = evictions.meta.rateYears;

export const TOPIC_NOTES: Record<string, TopicNotes> = {
  // ── Health ──
  overdoses: {
    certainty: 'counted',
    sure: 'From death certificates, gathered by the CDC. Figures for the last year or two are early counts and can still change.',
    years: `${first(trends.overdose.years).year} to ${last(trends.overdose.years).year}, with early counts through ${monthOf(trends.overdose.early.last12Months.through)}`,
    sources: [
      { name: 'CDC, county injury and overdose deaths', url: 'https://data.cdc.gov/d/psx4-wq38' },
      { name: 'CDC, early overdose counts by county', url: 'https://data.cdc.gov/d/gb4e-yj24' },
      { name: 'Hamilton County Public Health, fatal overdose dashboard', url: 'https://hamiltoncountyhealth.org/monthly-fatal-overdose-report/' },
      { name: 'Coroner’s counts reported by WVXU, March 2026', url: 'https://www.wvxu.org/health/2026-03-25/overdose-deaths-hamilton-county-lowest-point-over-decade' },
      { name: 'County figures reported by Fox19, December 2026', url: 'https://www.fox19.com/2026/12/03/hamilton-county-overdose-deaths-jump-4-after-years-decline/' },
    ],
    how: 'Deaths of people who lived in Hamilton County, by year. The county’s figures for 2026 are deaths that happened in the county, wherever the person lived.',
    limits: [
      'What caused the drop, or why it stopped.',
      'What is happening in one neighborhood. The CDC publishes estimates for small areas, but most of them cross neighborhood or city lines.',
    ],
    deciders: ['county', 'health'],
  },
  stroke: {
    know: `The study could not find a cause, and its figures stop at ${stroke.latestYear}.`,
    certainty: 'estimated',
    sure: 'Researchers found the strokes in hospital records across five counties, in six separate years. Each rate has a margin of error.',
    years: `${stroke.firstYear} to ${stroke.latestYear}`,
    sources: [
      { name: '“Stroke in the Young,” Fisher and colleagues, Neurology, 2026', url: stroke.source.url },
      { name: 'Results by race, Madsen and colleagues, Neurology, 2024', url: 'https://doi.org/10.1212/WNL.0000000000208077' },
      { name: 'CDC survey of Ohio adults on blood pressure', url: stroke.ohioHighBloodPressure.url },
    ],
    how: 'First strokes treated in a hospital, divided by the number of residents that age.',
    limits: [
      'Why it is happening.',
      'What is happening in Cincinnati alone, or in any neighborhood. No public source counts strokes by age there.',
      'Whether it holds for Hispanic, Asian or American Indian residents. The study says its results don’t represent them.',
    ],
    deciders: ['health'],
  },
  infants: {
    certainty: 'counted',
    sure: 'Every birth and every infant death in the county is recorded. The 2025 count isn’t final.',
    years: '2010 to 2025',
    sources: [
      { name: 'Cradle Cincinnati, 2025 annual report', url: 'https://static1.squarespace.com/static/6478c6aa3baafb3fbda9cc9c/t/69fcf6877a9703390a356aae/1778185863210/2025-Cradle-Cincinnati-Annual-Report_Spreads.pdf' },
      { name: 'Cradle Cincinnati, 2025 year in review', url: 'https://www.cradlecincinnati.org/blog/2025-year-in-review-hamilton-county-maternal-amp-infant-health-outcomes' },
      { name: 'Hamilton County’s infant death dashboard', url: 'https://hamiltoncountyhealth.org/hamilton-county-ohio-infant-mortality-infant-death-dashboard/' },
    ],
    how: 'Deaths before a first birthday for every 1,000 babies born.',
    limits: [
      'Why the rate rose.',
      'What is happening in one neighborhood. The county’s dashboard has a neighborhood view, but hides any count below 10.',
    ],
    deciders: ['health', 'county'],
  },
  disability: {
    know: 'These are survey estimates, and they swing more in small neighborhoods.',
    certainty: 'estimated',
    sure: 'The Census Bureau asks a sample of households, so every figure has a margin of error.',
    years: acsYears,
    sources: [{ name: 'U.S. Census Bureau, American Community Survey, tables B18101 to B18107, C18108 and C18130', url: ACS }],
    how: 'The survey asks about six kinds of difficulty: hearing, seeing, thinking, walking, self-care and living on your own. A person can have more than one.',
    limits: [
      'Whether streets and buildings can be used. Curb ramps are on a map, but nobody has recorded their condition. We found no list of accessible parking, or of crossings that make a sound.',
      'Anything about people who live in nursing homes and other institutions. These tables leave them out.',
    ],
    deciders: ['councilHealth', 'metro'],
  },

  // ── Housing and money ──
  evictions: {
    know: 'A filing starts a court case. It does not always end with someone losing their home.',
    certainty: 'counted',
    sure: 'The city total counts every case filed. Neighborhood figures are estimates, because cases are reported by census tract and some tracts cross neighborhood lines.',
    years: `Average of ${first(filingYears)} to ${last(filingYears)}`,
    sources: [
      { name: 'Eviction Lab, Princeton University, Eviction Tracking System', url: 'https://evictionlab.org/eviction-tracking/' },
      { name: 'U.S. Census Bureau, American Community Survey (renter households)', url: ACS },
    ],
    how: 'Cases filed in a year, divided by the number of renter households.',
    limits: [
      'What share of renters were taken to court. One household can face more than one case in a year.',
      'Why a case was filed, or who filed it. A few large apartment complexes can raise a whole neighborhood’s rate.',
      'What happened in 2020. About 40% of that year’s cases had no usable address, so we leave it out.',
    ],
    deciders: ['court', 'councilHealth'],
  },
  'eviction-addresses': {
    know: 'A filing starts a court case. It does not always end with someone losing their home.',
    certainty: 'counted',
    sure: 'The city total and the cases at each address are counts of what landlords filed. Neighborhood figures are estimates, because cases are reported by census tract and some tracts cross neighborhood lines.',
    years: `${monthOf(filed.meta.from)} through ${monthOf(filed.meta.through)} for the addresses. Rates are the average of ${first(filingYears)} to ${last(filingYears)}`,
    sources: [
      { name: 'Peter Hepburn et al., Eviction Tracking System: Version 3.0, Princeton University, 2026', url: 'https://evictionlab.org/eviction-tracking/cincinnati-oh/' },
      { name: 'U.S. Census Bureau, American Community Survey (renter households, poverty)', url: ACS },
      { name: 'WCPO, the Eviction Lab’s list for March 2023 through February 2024', url: 'https://www.wcpo.com/news/local-news/finding-solutions/we-havent-seen-the-worst-cincinnati-eviction-filings-at-107-of-pre-covid-average' },
      { name: 'U.S. Department of Housing and Urban Development, public housing', url: 'https://hudgis-hud.opendata.arcgis.com/datasets/HUD::public-housing-developments/about' },
      { name: 'WVXU on Stout’s evaluation of the City’s eviction help, November 2025', url: 'https://www.wvxu.org/local-news/2025-11-19/cincinnati-eviction-prevention-report' },
    ],
    how: 'The Eviction Lab lists the 100 buildings in Hamilton County with the most cases in a year. We placed each one on the neighborhood map, and compared its cases with every case in that neighborhood in the same months.',
    limits: [
      'Which landlords file more often than others. Large complexes have more cases partly because they have more tenants, and we don’t have the number of homes at each address.',
      'Companies whose cases are spread over many houses. The list counts addresses.',
      'Why a case was filed, or how it ended.',
      'What share of renters were taken to court. One household can face more than one case in a year.',
    ],
    deciders: ['court', 'councilHealth'],
  },
  displacement: {
    know: 'No public record in Cincinnati shows who has had to move out, so this page can only compare neighborhoods.',
    certainty: 'estimated',
    sure: 'It combines Census survey estimates with counts of permits and tax breaks. We rebuilt the scores three other reasonable ways, and each one moved 3 to 8 of the 43 scored neighborhoods into a different group.',
    years: `Census figures for ${acsYears}. Permits and tax breaks from the last three years, stopping months short of today because the City files both late`,
    sources: [
      { name: 'U.S. Census Bureau, American Community Survey', url: ACS },
      { name: 'City of Cincinnati, building permits', url: city('uhjb-xac9') },
      { name: 'City of Cincinnati, residential tax abatements', url: city('tkp7-yf64') },
    ],
    how: 'One score ranks neighborhoods by rent burden and income. The other ranks them by growth in building permits and by new tax abatements. A score of 50 is the middle neighborhood.',
    limits: [
      'Who has already been pushed out. The Census describes the people who live there now, so a place that has changed can look less exposed.',
      'Whether investment is good or bad for the people there. It can do both.',
    ],
    deciders: ['councilHousing', 'councilBudget'],
  },
  zoning: {
    know: 'These counts show what was filed before and after the reform. They can’t show what the reform caused.',
    certainty: 'counted',
    sure: 'Every building permit in the City’s records, counted once.',
    years: 'July 2023 to June 2026',
    sources: [
      { name: 'City of Cincinnati, building permits', url: city('uhjb-xac9') },
      { name: 'WVXU on the reform, June 2024', url: 'https://www.wvxu.org/politics/2024-06-04/city-council-approves-sweeping-zoning-reform' },
    ],
    how: 'Permits by the date people applied, in the year before the reform and the two years after it. The number of homes is as entered on each permit.',
    limits: [
      'What the reform caused. Interest rates, building costs and other City programs changed over the same years.',
      'How many homes were finished. A permit is an application, and some projects are never built.',
    ],
    deciders: ['councilHousing'],
  },
  breaks: {
    know: 'These records show where the breaks went. They can’t show why.',
    certainty: 'counted',
    sure: `Every break in the City’s file, at the value the county leaves untaxed. Two parts are less exact. We matched remodeled buildings to breaks by street address, and about ${Math.round((breaks.city.noValue / breaks.city.breaks) * 100)}% of the breaks have no value on file.`,
    years: `Applications from January 2012 through October 2023, approvals since then through ${fmtDay(BREAK_DASHBOARD.through)}, and permits from 2017 to 2021`,
    sources: [
      { name: 'City of Cincinnati, residential tax abatements, 2012 to October 2023', url: city('6ck4-ukva') },
      { name: 'City of Cincinnati, residential tax abatements since November 2023', url: city('tkp7-yf64') },
      { name: 'City of Cincinnati, residential tax abatement dashboard', url: BREAK_DASHBOARD_URL },
      { name: 'City of Cincinnati, building permits', url: city('uhjb-xac9') },
      { name: 'Hamilton County parcels, from the Auditor’s records', url: PARCELS },
      { name: 'WVXU on the limits, February 2023', url: 'https://www.wvxu.org/politics/2023-02-21/how-cincinnati-residential-tax-abatement-program-works' },
      { name: 'WVXU on what Council changed, March 2023', url: 'https://www.wvxu.org/politics/2023-03-28/big-changes-cincinnatis-residential-tax-abatement-program' },
      { name: 'WVXU on the overdue review, October 2026', url: 'https://www.wvxu.org/politics/2026-10-13/cincinnati-overdue-residential-tax-abatement-reforms' },
    ],
    how: 'Each break goes to the neighborhood its address is in. Its value stops at the limit the City sets, even when the work added more. Homes are houses with one to three units and condos. The break also covers buildings with four units, but the county doesn’t list those separately. The first group is four neighborhoods that touch each other on the east side. The second is the four with the most homes of the rest.',
    limits: [
      'Who owns a house, what they earn, or whether they would have done the work anyway.',
      'Who applied and was turned down, or never heard of the break.',
      'What anyone’s tax bill was. The savings figure is the City’s own formula.',
    ],
    deciders: ['councilHousing'],
  },
  'company-houses': {
    know: 'The county’s list shows who owns a house. It doesn’t show who lives there.',
    certainty: 'counted',
    sure: 'Every building with one, two or three homes on the county’s list. Telling a company from a person goes by the name, and an unclear name counts as a person’s. City cases are less exact: we match each to a house by its address and its spot on the map, and leave out the ones that could be two houses.',
    years: `The county’s list from ${monthOf(houses.meta.asOf)}, and City cases from the three years before it`,
    sources: [
      { name: 'Hamilton County parcels, from the Auditor’s records', url: PARCELS },
      { name: 'City of Cincinnati, code enforcement cases', url: city('cncm-znd6') },
      ...CITIES.filter((c) => c.id !== 'cincinnati').map((c) => ({ name: `${c.name}’s property list`, url: c.url })),
      ...NATION.counts.map((c) => ({ name: `${c.name}, houses that belong to companies in the whole country`, url: c.url })),
      { name: 'Federal Reserve Bank of Cleveland on investors’ purchases, September 2025', url: 'https://www.clevelandfed.org/publications/cd-reports/2025/20250904-investor-owned-home-trends-from-select-counties-in-oh-and-pa' },
      { name: 'Federal Reserve Bank of Cleveland on the size of investors, October 2026', url: 'https://www.clevelandfed.org/publications/cd-reports/2026/20261015-tracking-property-investor-patterns' },
      { name: 'The federal law on large investors, 42 U.S.C. 19521', url: 'https://uscode.house.gov/us/usc/119-124/t42/s19521/' },
      { name: 'WVXU on the Port’s houses, April 2026', url: 'https://www.wvxu.org/local-news/2026-04-14/port-homes-investor-raineth-housing' },
    ],
    how: 'A person lives in the house if their address on the list is the house, or if the county gives them the credit for living in a house they own. We put companies’ houses together when their bills go to the same address. For City cases we use only houses that had the same owner for all three years. The second comparison sets each company’s house beside others in the same neighborhood with the same number of homes and about the same value. For the other cities we counted one-family houses, and told companies from people by the same words. Some of those lists cut long names short, which can hide a company. When we cut Cincinnati’s names the same way, its share fell by a quarter of a point.',
    limits: [
      'Whether a house is rented, what the rent is, or whether it’s empty.',
      'Who is behind a company. One owner can use several names and several addresses.',
      'When companies bought. The list keeps only each house’s latest sale.',
      'Whether an owner did anything wrong. A City case can start with a complaint, or with an inspector looking at every building in an area.',
    ],
    deciders: ['councilHousing'],
  },
  incentives: {
    know: 'These are deals for larger projects. Tax breaks on houses are in a different file.',
    certainty: 'counted',
    sure: 'Every deal in the City’s file, counted once. The dollar amounts are what the City expected when it approved each one, not what was paid.',
    years: 'Deals approved from 2012 to 2023',
    sources: [{ name: 'City of Cincinnati, commercial economic incentives', url: city('m76i-p5p9') }],
    how: 'The City’s file repeats a deal on every parcel it covers. We count each one once, by project number, and add up what each organization got.',
    limits: [
      'What the City got in return, such as jobs or homes with lower rents.',
      'Who is behind a company. Names are as the City wrote them.',
      'Deals approved after 2023. The file doesn’t have them yet.',
    ],
    deciders: ['councilHousing', 'councilBudget'],
  },
  homelessness: {
    know: 'This counts people outreach workers met, so it also rises when more workers go looking.',
    certainty: 'counted',
    sure: 'Shelters and outreach teams record each person they serve in one shared system, so nobody is counted twice in a year. People they never met are missing.',
    years: `${first(manual.homelessness.outside).year} to ${last(manual.homelessness.outside).year}. Everyone, in a shelter or outside, through ${last(manual.homelessness.wholeYear).year}`,
    sources: [
      { name: 'Strategies to End Homelessness, 2023 data report (archived)', url: 'https://web.archive.org/web/20241119190801/https://www.strategiestoendhomelessness.org/wp-content/uploads/DataDeck2023.pdf' },
      { name: 'Strategies to End Homelessness, totals for 2024 and 2025', url: 'https://strategiestoendhomelessness.org/central-access-point-cap-helpline/' },
      { name: 'City of Cincinnati, 2026 Annual Action Plan (people outside in 2024)', url: 'https://www.cincinnati-oh.gov/community-development/hud-entitlement-grant-submissions/annual-action-plan/draft-2026-hud-annual-action-plan/' },
      { name: 'HUD, beds and places in 2025', url: 'https://files.hudexchange.info/reports/published/CoC_HIC_CoC_OH-500-2025_OH_2025.pdf' },
      { name: 'HUD, results by year', url: 'https://files.hudexchange.info/resources/documents/System-Performance-Measures-Data-Since-FY-2015.xlsx' },
    ],
    how: 'Someone who slept outside and in a shelter in the same year is in both counts, and once in the total. The 2024 figure for people outside comes from the City, which got it from the same records.',
    limits: [
      'How many people are staying on someone’s couch.',
      'How much of the rise since 2024 is new, and how much comes from a team that began looking for families that year.',
      'How many people came here from somewhere else.',
      'How often people are hurt or robbed in shelters.',
    ],
    deciders: ['councilHealth', 'county'],
  },
  tax: {
    certainty: 'estimated',
    label: 'Modeled for all of Ohio',
    sure: 'The Institute on Taxation and Economic Policy estimates what households at each income level pay.',
    years: 'Ohio’s 2024 tax law, at 2023 income levels',
    sources: [
      { name: 'Institute on Taxation and Economic Policy, Who Pays?, 7th edition', url: 'https://itep.org/ohio-who-pays-7th-edition/' },
      { name: 'City of Cincinnati, revenue', url: city('a9hy-bv25') },
      { name: 'City of Cincinnati, expenses by object code', url: city('55e3-bbia') },
      { name: 'U.S. Census Bureau, American Community Survey (incomes)', url: ACS },
    ],
    how: 'State and local income, sales and property taxes, added up as a share of income. Part of property tax is assumed to be passed on to renters.',
    limits: [
      'What any one household in Cincinnati pays. The city’s local income tax is higher than in many Ohio cities.',
      'The effect of federal taxes, which take a larger share from high earners, or of benefits such as SNAP.',
      'The effect of Ohio’s flat income tax, which began in 2026. These figures are from before it.',
    ],
    deciders: ['councilBudget', 'stateTax'],
  },

  // ── Police and justice ──
  stops: {
    know: 'Many people who are stopped don’t live in Cincinnati, so residents are an imperfect comparison. The gap is a reason to look closer. On its own it neither proves nor rules out bias.',
    certainty: 'counted',
    sure: 'Every stop that has a contact card in the City’s file. Officers fill in the cards, so they show only what was written down.',
    years: '2009 to the latest record. The page reads the City’s file as you look',
    sources: [
      { name: 'City of Cincinnati, police contact cards', url: city('unm9-wj3w') },
      { name: 'U.S. Census Bureau, American Community Survey, table B03002 (population by race)', url: ACS },
    ],
    how: 'The City’s file repeats many people: in 2025, about 1 in 5 stops listed the driver twice. So we count stops. One with a Black driver and a white passenger counts once for each group. Each group’s stops are divided by the number of residents in that group.',
    limits: [
      'Why the gap exists. Stops happen most where officers are assigned, which follows calls for service and reported crime.',
      'Whether a stop was justified. A warning, citation or arrest is the officer’s decision at the scene, not a conviction.',
      'How people would describe themselves. Race is what the officer wrote on the card.',
      'How much of the drop since 2009 is real. The records changed in 2020, and many older ones are incomplete.',
    ],
    deciders: ['councilSafety', 'cca'],
  },
  'police-reform': {
    know: 'The records count how often police used force. They don’t say whether it was justified, or why the number changed.',
    certainty: 'counted',
    sure: 'Counts from police reports and court filings, put together from seven documents. The counts before 2003 are probably too low, because officers reported force less fully then.',
    years: `2000 to ${fmtDay(FORCE_DASHBOARD_COPIED)} for force, 2000 to 2019 for arrests, 2021 on for stops, and 1995 to September 2026 for deaths`,
    sources: [
      { name: 'WVXU, force in 2000 and 2020, from police records, April 2021', url: 'https://www.wosu.org/wvxu-stories/2021-04-07/data-show-how-cincinnatis-policing-has-changed-20-years-after-2001s-civil-unrest' },
      { name: 'Court monitor’s first report, April 2003, for 2001 and 2002', url: 'https://clearinghouse-umich-production.s3.amazonaws.com/media/doc/11105.pdf' },
      { name: 'RAND, first yearly report, for 2004', url: 'https://clearinghouse-umich-production.s3.amazonaws.com/media/doc/11107.pdf' },
      { name: 'RAND, second yearly report, for 2005', url: 'https://clearinghouse-umich-production.s3.amazonaws.com/media/doc/11143.pdf' },
      { name: 'City of Cincinnati, review of the agreement, table 3, for 2007 to 2016', url: 'https://www.cincinnati-oh.gov/police/collaborative-agreement-refresh/documents-and-media-resources/recent-reports-for-the-collaborative-agreement-refresh/bias-free-policing-report-from-cpd/ca-review-evaluation-biasfree-po-acct/' },
      { name: 'WVXU, July 2021, for 2017 and 2019, and for race from 2017 to 2019', url: 'https://www.wvxu.org/local-news/2021-07-15/cpd-use-of-force-incidents-decline-but-racial-disparities-remain-steady' },
      { name: 'City of Cincinnati, use-of-force dashboard, for 2020 on', url: FORCE_DASHBOARD_URL },
      { name: 'Cincinnati police, arrests from 2000 to 2016', url: 'https://www.cincinnati-oh.gov/police/collaborative-agreement-refresh/documents-and-media-resources/recent-reports-for-the-collaborative-agreement-refresh/bias-free-policing-report-from-cpd/appendix-c-arrest-statistics/' },
      { name: 'City Manager’s summary for 2019, for arrests', url: 'https://cincyweb.cincinnati-oh.gov/sites/manager/assets/File/2019%20CMO%20Collaborative%20Refresh%20Summary.pdf' },
      { name: 'City of Cincinnati, police contact cards', url: city('unm9-wj3w') },
      { name: 'Associated Press, the 15 deaths up to April 2001', url: 'https://foxnews.com/story/15-black-males-killed-during-arrests-since-1995.amp' },
      { name: 'Fatal Encounters, deaths from 2001 to 2012', url: 'https://fatalencounters.org/' },
      { name: 'Mapping Police Violence, deaths from 2013 on', url: 'https://mappingpoliceviolence.us/' },
      { name: 'Enquirer on the September 2026 death, the sixth in five years', url: 'https://www.yahoo.com/news/us/articles/know-fatal-cincinnati-police-shooting-143604658.html' },
      { name: 'Schatmeier, Columbia Journal of Law and Social Problems, 2013, on how force was reported', url: 'https://jlsp.law.columbia.edu/wp-content/blogs.dir/213/files/2017/03/46-Schatmeier.pdf' },
      { name: 'U.S. Census Bureau, American Community Survey, table B03002 (population by race)', url: ACS },
    ],
    how: 'Each count is the number of police reports of force in a year, with people hurt during an arrest included every time. We left 2003 and 2006 blank because the only counts we found leave those out, and 2018 because we found only an average. The Black share leaves out reports with no race, except in 2000, when they can’t be separated. Deaths are people who were shot, or who died after a Taser or a struggle. We left out suicides, overdoses and crashes during chases.',
    limits: [
      'Whether any use of force was justified.',
      'Why force fell or rose. Arrests and force also fell in most other big cities.',
      'Arrests since 2019. We found no complete count.',
      'Everyone police killed before April 2001. The list for those years has only Black men and boys.',
      'How much of this force was against people. A few reports each year are for a shot fired at an animal, or by accident.',
    ],
    deciders: ['councilSafety', 'cca'],
  },
  force: {
    know: 'The City’s records don’t say whether the force was within policy.',
    certainty: 'counted',
    sure: 'Every use-of-force report on the City’s dashboard. Police write the reports.',
    years: `${first(FORCE_DASHBOARD).year} to ${fmtDay(FORCE_DASHBOARD_COPIED)}`,
    sources: [
      { name: 'City of Cincinnati, use-of-force dashboard', url: FORCE_DASHBOARD_URL },
      { name: 'U.S. Census Bureau, American Community Survey, table B03002 (population by race)', url: ACS },
    ],
    how: 'We copied the yearly totals by hand from the City’s dashboard, because the City’s downloadable file lost almost all its records in December 2026. An incident is one police report, and can involve more than one person.',
    limits: [
      'Whether force was justified, or what led to it.',
      'Where it happened. That part of the City’s file is missing for now. The dashboard has its own map.',
      'How many of these were police shootings. The City no longer publishes that file.',
    ],
    deciders: ['councilSafety', 'cca'],
  },
  complaints: {
    know: `These are only the complaints it investigated itself and has closed. In ${INTAKE.year} it kept ${INTAKE.kept} of the ${INTAKE.received} it received.`,
    certainty: 'counted',
    sure: 'Every closed case in the Citizen Complaint Authority’s public file.',
    years: 'Complaints received from 2017 on. The page reads the City’s file as you look',
    sources: [
      { name: 'Citizen Complaint Authority, closed complaints', url: city('ii65-eyg6') },
      { name: 'Citizen Complaint Authority, 2023 annual report: how complaints are handled, and what each finding means', url: CCA_ANNUAL_URL },
      { name: `Citizen Complaint Authority, ${INTAKE.year} patterns report: how many complaints it received and kept`, url: CCA_REPORTS_URL },
    ],
    how: 'One case can name several officers and several allegations. We count a case as upheld if the Authority sustained at least one allegation in it. “Sustained” means it found enough evidence that something happened and that the officer’s actions were improper.',
    limits: [
      'What became of the complaints it sent to the police department. They aren’t in this file.',
      'Whether an officer was disciplined. Findings go to the Authority’s board and then to the City Manager, who decides whether to accept them.',
      'How many people had a complaint and never made one.',
      'What was found every time. About one allegation in five has no finding recorded.',
    ],
    deciders: ['cca', 'councilSafety'],
  },
  jail: {
    know: 'The figures don’t say how many people were waiting for trial and how many were serving a sentence.',
    certainty: 'estimated',
    sure: 'The Vera Institute gathers jail counts from several public sources. Some years are its own estimates.',
    years: `${first(trends.jail.years).year} to ${last(trends.jail.years).year}`,
    sources: [
      { name: 'Vera Institute of Justice, Incarceration Trends', url: 'https://github.com/vera-institute/incarceration-trends' },
      { name: 'WCPO on the Queensgate jail', url: 'https://www.wcpo.com/news/local-news/hamilton-county/cincinnati/advocacy-groups-reopening-queensgate-is-not-the-solution-to-overcrowding-at-hamilton-co-jail' },
    ],
    how: 'The average number of people held on any one day. Rates by race are for every 100,000 residents ages 15 to 64.',
    limits: [
      'What people were charged with, or how long they stayed.',
      'How the racial gap has changed since 2023, the last year with figures by race.',
    ],
    deciders: ['county'],
  },
  murders: {
    know: 'Closing a case usually means an arrest. It doesn’t mean anyone was convicted.',
    certainty: 'counted',
    sure: 'Police report each murder, and each case they close, to the FBI. Arrests and convictions are the State’s records for the whole county.',
    years: `Cases closed, ${first(trends.murders.years).year} to ${last(trends.murders.years).year}. Arrests and convictions, ${manual.murders.county.from} to ${manual.murders.county.through}`,
    sources: [
      { name: 'FBI, Crime Data Explorer', url: 'https://cde.ucr.cjis.gov/' },
      { name: 'Ohio Attorney General, Ohio Crime Statistics Dashboard', url: 'https://ocsd.ohioattorneygeneral.gov/convictions' },
    ],
    how: 'Cases closed for every 100 murders, over several years together, because one year’s figure moves a lot. Arrests and convictions count people, not charges. Murder includes aggravated murder but not attempted murder. Manslaughter includes reckless homicide.',
    limits: [
      'Which murders were solved. A case closed this year can be from an earlier one.',
      'What happened to each person arrested. The State counts arrests and convictions separately, and some of these arrests haven’t reached a verdict.',
      'How many manslaughter convictions began as a murder charge. Some are for deaths that were never called murder, such as overdoses.',
      'How often someone wrongly convicted is still in prison.',
    ],
    deciders: ['councilSafety'],
  },

  // ── Climate ──
  'climate-haven': {
    know: 'What weather will cost is an estimate, worked out mostly from past disasters. It doesn’t count how the weather is changing.',
    certainty: 'estimated',
    label: 'Counted and estimated',
    sure: 'Temperatures, rain, trees, backups and population changes were measured or counted. The cost of disasters, the heat map and the days to come are from models.',
    years: `Weather from ${first(climate.years).year} to ${last(climate.years).year}. Disaster costs as FEMA figured them in ${climate.risk.version}. Heat and trees in 2020. Backups in 2016 and 2026`,
    sources: [
      { name: 'City of Cincinnati on its climate resilience ranking, October 2026', url: 'https://www.cincinnati-oh.gov/oes/news/cincinnati-scores-among-top-cities-for-climate-resilience/' },
      { name: `FEMA, National Risk Index, ${climate.risk.version}`, url: 'https://hazards.fema.gov/nri/' },
      { name: 'Storm Prediction Center, tornadoes since 1950', url: 'https://www.spc.noaa.gov/wcm/' },
      { name: 'Coleman, Thompson and Forbes, on where tornadoes have shifted, 2024', url: 'https://repository.library.noaa.gov/view/noaa/69284' },
      { name: 'NOAA, county temperatures and rain since 1895', url: 'https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/county/time-series/OH-061/tavg/12/12/1895-2025' },
      { name: 'Fifth National Climate Assessment, map data', url: 'https://www.arcgis.com/home/item.html?id=2f7a8715927b4ba083be450c85f7f761' },
      { name: 'Regional Climate Centers, daily high temperatures at Cincinnati’s two airports and Buffalo’s since 1948', url: 'https://scacis.rcc-acis.org/' },
      { name: 'WCPO on Hurricane Ike in Cincinnati, 2008', url: 'https://www.wcpo.com/news/our-community/from-the-vault/from-the-vault-wind-storm-from-hurricane-ike-hit-cincinnati-with-knockout-punch' },
      { name: 'Heat Watch Cincinnati, 2020', url: 'https://osf.io/xvmbg/' },
      { name: 'Cincinnati Park Board, tree survey, 2020', url: 'https://www.cincinnati-oh.gov/oes/climate/green-infrastructure/tree-canopy-assessment-2011-2020/' },
      { name: 'Metropolitan Sewer District, report to the court for July to September 2026', url: `${CONSENT_DECREE}CD_Q3_2026.pdf` },
      { name: 'Metropolitan Sewer District, report to the court for July to September 2016', url: `${CONSENT_DECREE}CD_Q3_2016.pdf` },
      { name: 'U.S. Census Bureau, county population estimates', url: 'https://www.census.gov/programs-surveys/popest.html' },
      { name: 'Green Cincinnati Plan, 2023, on resilience', url: 'https://www.cincinnati-oh.gov/oes/green-cincinnati-plan/individual-gcp-chapters-printable-versions/faresilienceandclimateadaptation/' },
      { name: 'Fifth National Climate Assessment, chapter on the Midwest', url: 'https://toolkit.climate.gov/NCA5_Ch24_Midwest' },
      { name: 'CDC, what works in a heat wave', url: 'https://stacks.cdc.gov/view/cdc/93705' },
      { name: 'American Society of Civil Engineers, report card for Ohio, 2025', url: 'https://infrastructurereportcard.org/state-item/ohio/' },
      { name: 'National Academies, on flooding in cities, 2019', url: 'https://www.nationalacademies.org/news/2019/03/new-report-calls-for-different-approaches-to-predict-and-understand-urban-flooding' },
      { name: 'National Institute of Standards and Technology, recommendations after the Joplin tornado', url: 'https://www.nist.gov/system/files/documents/2017/05/09/Joplin-Recommendations-Table2.pdf' },
      { name: 'State of Ohio hazard plan, 2024, on landslides', url: 'https://dam.assets.ohio.gov/image/upload/ema.ohio.gov/mip/links/2023/ema-sohmp-Section-2.5.pdf' },
    ],
    how: `We compare the ${climate.risk.counties.length} counties with at least ${climate.risk.least.toLocaleString('en-US')} people. For each, FEMA estimates what 18 kinds of disaster can be expected to cost in a year, in buildings, crops and lives. We left out earthquakes, volcanoes and tsunamis, and divided the rest by the number of residents. FEMA’s own ratings go by the total, which is high in any large county. FEMA’s count of tornadoes in a county has strong ones since 1950 and weaker ones since 1986. For tornadoes near a city, we counted every one above the weakest rating whose path came within 50 miles. For temperature and rain, “usual” is the average from 1971 to 2000, and “now” is the last nine years. Days at 95°F or hotter are counted at the main airport, in Kentucky, and at Lunken, inside the city, which gets about one more a year. The calendar uses the main airport. The days to come are an average for Hamilton County. On the calendar we put them on the summer dates that have most often been that hot since 1948. Nobody can say which dates they’ll be. Each recommendation at the end comes from a government agency, the National Academies or a professional society. We checked in December 2026 how far Cincinnati had gotten on each.`,
    limits: [
      'What the next storm will do. FEMA’s estimates come from past losses.',
      'How FEMA counted the damage from what was left of Hurricane Ike in 2008. We couldn’t find out.',
      'Whether tornadoes will become more common here. FEMA gives strong ones the same weight whether they hit in 1950 or 2023, so a recent change would show up only partly.',
      'Whether climate change caused any one storm.',
      'Why anyone moved here. No agency asks.',
      'How much of the damage falls on people who can’t afford it.',
      'Which recommendation would save the most lives or money here. Nobody has worked that out for Cincinnati.',
    ],
    deciders: ['councilServices', 'sewers', 'parks'],
  },
  heat: {
    certainty: 'estimated',
    label: 'Measured and estimated',
    sure: 'Trees were measured from the air. Temperatures were measured from cars, and a model filled in the streets between. The warmer map is a forecast. How homes are cooled comes from a survey.',
    years: 'August 10, 2020, for temperatures. 2011 and 2020 for trees. 2023 for how homes are cooled. 2020 to 2024 for incomes. 2015 to 2026 for heat calls',
    sources: [
      { name: 'Heat Watch Cincinnati, map files and readings', url: 'https://osf.io/xvmbg/' },
      { name: 'Heat Watch Cincinnati, summary report', url: 'https://www.cincinnati-oh.gov/sites/oes/assets/File/Summary_Report_Heat_Watch_Cincinnati.pdf' },
      { name: 'Cincinnati Park Board, tree survey, 2011 and 2020', url: 'https://www.cincinnati-oh.gov/oes/climate/green-infrastructure/tree-canopy-assessment-2011-2020/' },
      { name: 'U.S. Forest Service, tree cover by satellite, 2020, for where to draw the trees', url: 'https://www.mrlc.gov/data/type/tree-canopy' },
      { name: 'Fifth National Climate Assessment, map data', url: 'https://www.arcgis.com/home/item.html?id=2f7a8715927b4ba083be450c85f7f761' },
      { name: 'Census Bureau, American Housing Survey, Cincinnati metro area, 2023', url: 'https://www.census.gov/programs-surveys/ahs.html' },
      { name: 'U.S. Energy Information Administration, Residential Energy Consumption Survey, 2024, preliminary', url: 'https://www.eia.gov/consumption/residential/data/2024/' },
      { name: 'Census Bureau, American Community Survey, household income and poverty', url: 'https://www.census.gov/programs-surveys/acs' },
      { name: 'City of Cincinnati, Fire Incidents, medical calls coded as heat or cold exposure', url: 'https://data.cincinnati-oh.gov/d/vnsz-a3wp' },
      { name: 'WVXU on heat deaths, September 2026', url: 'https://www.wvxu.org/local-news/2026-09-03/are-greater-cincinnati-heat-related-deaths-undercounted' },
      { name: 'WVXU on heat illness, July 2026', url: 'https://www.wvxu.org/local-news/2026-07-08/last-weeks-heat-caused-an-increase-in-hospital-visits-heres-how-to-stay-safe' },
    ],
    how: 'Volunteers drove set routes with thermometers on their cars at three times of day. Researchers used those readings and satellite pictures of the land to estimate the temperature everywhere. We took the average for each neighborhood. We also averaged the cars’ own readings, to check that the link with trees doesn’t come only from the model. On the map, the number of trees drawn in a neighborhood comes from the Park Board’s survey, and where they stand comes from a satellite map of tree cover, so one can be off by a block or two. For the warmer map we added the rise that climate models expect in Hamilton County’s average summer low to every neighborhood. For cooling, we counted homes in the survey’s public file, using its own weights. For heat calls, we counted medical calls coded as heat or cold exposure from May to September, on days that reached 80°F at Lunken Field.',
    limits: [
      'Which neighborhoods will warm fastest. The forecast is one number for the whole county.',
      'Where someone who called an ambulance lives, or whether they were at home. Neighborhoods with one to four calls aren’t given a number.',
      'Whether window units are the reason a home gets too hot. Those homes may differ in other ways.',
      'What it’s like on another day. The city has been measured this way once.',
      'How hot it feels. That depends on humidity, sun and wind too.',
      'How hot it is inside homes in one neighborhood, which matters most at night.',
      'How much cooler a street would be with more trees.',
    ],
    deciders: ['parks', 'councilServices', 'health'],
  },
  basements: {
    know: 'This counts backups people reported. Rain that came in through a window or a wall isn’t in it.',
    certainty: 'counted',
    sure: 'The sewer district looks into each call. These are the addresses where it found that its own sewer was the likely cause.',
    years: 'August 28 to September 30, 2016, and July 17 to August 19, 2026. Calls by year since 2004',
    sources: [
      { name: 'Metropolitan Sewer District, report to the court for July to September 2026', url: `${CONSENT_DECREE}CD_Q3_2026.pdf` },
      { name: 'Metropolitan Sewer District, report to the court for July to September 2016', url: `${CONSENT_DECREE}CD_Q3_2016.pdf` },
      { name: 'Metropolitan Sewer District, backups by year', url: 'https://msdgc.org/sites/default/assets/downloads/programs/Sewer_Backup_Program/SBU_Group_Report.pdf' },
      { name: 'FEMA flood zones, from Hamilton County’s copy', url: 'https://msc.fema.gov/portal/home' },
      { name: 'WVXU on the July 2026 storm', url: 'https://www.wvxu.org/environment/2026-09-03/thousand-year-storm-explained-cincinnati-flooding-climate-change' },
    ],
    how: `A federal court makes the district list every backup. For each storm we took the first ${backups.days} days, counted each address once, and found its neighborhood and whether it sits in one of FEMA’s high-risk flood zones. The total for both storms counts each address once.`,
    limits: [
      'How many basements flooded in all. Many people don’t call.',
      'Which pipes are worst. The two storms rained hardest in different places.',
      'How deep the water was, or what it cost.',
      'What will happen at your address in the next storm.',
    ],
    deciders: ['sewers', 'storm', 'councilServices'],
  },

  // ── Public services ──
  lead: {
    know: 'The count adds lines known to be lead to lines nobody has checked, so not all of them are lead.',
    certainty: 'counted',
    sure: 'The Water Works’ own count, as of June 3, 2026.',
    years: 'June 2026. Program records are copied each month',
    sources: [
      { name: 'Cincinnati Health Department, 2025 Lead Annual Report', url: 'https://www.cincinnati-oh.gov/sites/health/assets/2025-LEAD-ANNUAL-REPORT-.pdf' },
      { name: 'Greater Cincinnati Water Works, August 26, 2026', url: 'https://www.cincinnati-oh.gov/water/news/gcww-marks-major-milestones-in-lead-replacement/' },
      { name: 'City of Cincinnati, lead line replacement program', url: city('b4xq-u3su') },
    ],
    how: 'The Water Works counts the pipe that runs from the street into each building. The neighborhood figures on this page count something else: homes its replacement program has handled.',
    limits: [
      'Whether your home has a lead line. The Water Works’ map shows what it knows about each address.',
      'Whether there is lead inside a building. Old pipes, solder and faucets can add it too.',
      'How many children are affected. Only about a third of children under six are tested in a year.',
    ],
    deciders: ['water', 'health', 'councilBudget'],
  },
  water: {
    know: 'These tests are of water leaving the plants. They can’t tell you what comes out of your tap.',
    certainty: 'counted',
    label: 'Measured in a lab',
    sure: 'The Water Works tests the water at both plants every month. The average of 12 tests evens out a high or low month.',
    years: 'December 2025 to November 2026',
    sources: [
      { name: 'Greater Cincinnati Water Works, PFAS test results', url: 'https://www.cincinnati-oh.gov/water/water-quality-and-treatment/water-your-health/pfas/pfas-table/' },
      { name: 'Greater Cincinnati Water Works, water sources', url: 'https://www.cincinnati-oh.gov/water/water-quality-and-treatment/water-sources-resource-protection/' },
      { name: 'Greater Cincinnati Water Works, 2005 report (map of the two plants)', url: 'https://cincyweb.cincinnati-oh.gov/water/water-quality-and-treatment/water-quality-reports/2005-water-quality-report/' },
      { name: 'EPA, limits on PFAS', url: 'https://www.epa.gov/sdwa/and-polyfluoroalkyl-substances-pfas' },
    ],
    how: 'The average of 12 monthly tests. “None found” means below what the lab can detect.',
    limits: [
      'Which plant your water came from today. The map is traced from a 2005 report, and water can go miles past its line.',
      'What it means for any one person’s health.',
    ],
    deciders: ['councilBudget'],
  },
  buses: {
    know: 'A trip is one boarding, so a ride with a transfer counts twice.',
    certainty: 'counted',
    sure: 'Metro reports its trips and hours of service to the federal government every year.',
    years: `${first(trends.bus.years).year} to ${last(trends.bus.years).year}`,
    sources: [
      { name: 'Federal Transit Administration, National Transit Database', url: 'https://data.transportation.gov/d/8bui-9xvu' },
      { name: 'Metro on Issue 7', url: 'https://www.go-metro.com/reinventing-metro' },
    ],
    how: 'Every Metro bus route, including the ones that leave the city. The streetcar belongs to the City and is counted on its own, from its first whole year, 2017. Access rides for people with disabilities are left out.',
    limits: ['Why riders have not come back.', 'How many different people ride.', 'How many streetcar riders used to take the bus.'],
    deciders: ['metro'],
  },

  // ── Look it up yourself ──
  owners: {
    certainty: 'counted',
    know: 'We show the names of companies and organizations, never of people.',
    sure: 'We count every house on the county’s list, and tell companies from people by the words in their names. When we aren’t sure we count a person, so the true share is probably a little higher.',
    years: 'The county updates its list every quarter. We count the houses again every month',
    sources: [
      { name: 'Hamilton County parcels, from the Auditor’s records', url: PARCELS },
      { name: 'Building permits', url: city('uhjb-xac9') },
      { name: 'Code enforcement cases', url: city('cncm-znd6') },
      { name: 'Economic incentives', url: city('m76i-p5p9') },
      { name: 'Homes added and removed', url: city('xedz-tk7q') },
    ],
    how: 'The page finds the address on a map, then asks the county’s list which property is there. A house is a building with one, two or three homes. It counts as a company’s when the owner’s name has a word such as LLC, Inc., Church or Authority.',
    limits: [
      'Who is behind a company, or how many companies one owner has. A shared mailing address is only a clue.',
      'Who manages a building, or whether an owner is a good landlord.',
      'The newest sales. They can take a few months to show.',
    ],
    deciders: ['councilHousing'],
  },
  compare: {
    know: 'The order only covers what you choose. It can’t say what a place is like to live in.',
    years: 'Different for each figure. The page lists them all',
    sources: [
      { name: 'U.S. Census Bureau, American Community Survey', url: ACS },
      { name: 'City of Cincinnati open data', url: 'https://data.cincinnati-oh.gov' },
      { name: 'Hamilton County’s map service', url: 'https://cagis.hamilton-co.org' },
    ],
    how: 'For each thing you choose, we count how many of the other neighborhoods one does as well as, or better than. The order goes by the average. Small gaps count as no difference, and something that counts twice goes into the average twice.',
    limits: [
      'How big a difference is. Two neighborhoods can be far apart in the order and close in the figures themselves. The table shows the figures.',
      'Where a few places fall on rent and supermarkets. Their census areas mostly hold people who live somewhere else.',
      'Anything about schools, noise or how a block feels. We have no figures on those.',
    ],
    deciders: [],
  },
};
