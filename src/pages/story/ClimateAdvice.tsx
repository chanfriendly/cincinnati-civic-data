/**
 * The end of the climate story: what experts recommend for a place like this,
 * and how far Cincinnati has gotten.
 *
 * Easy to get wrong here:
 * - Every recommendation has to come from a body whose job it is, and link to
 *   where it says so. Ours are the CDC, the national climate assessment, federal
 *   engineers, the National Academies, Ohio's civil engineers and the City's own
 *   climate plan. Don't add one because it sounds sensible.
 * - The second half of each row goes out of date. YEARLY_UPDATES.md (October)
 *   says what to check. When you do, change CHECKED.
 * - "We found no rule" means that we looked and found none. Don't turn it into
 *   "there is no rule".
 */

import type { ReactNode } from 'react';
import { Out } from '../../components/v2/Evidence';
import { NEIGHBORHOODS } from '../../data/neighborhoods';
import { TREE_REPORT } from '../../tabs/Climate/Heat';
import { HEAT } from './climate';

const CHECKED = 'December 2026';

export const PLAN = 'https://www.cincinnati-oh.gov/oes/green-cincinnati-plan/individual-gcp-chapters-printable-versions/faresilienceandclimateadaptation/';
const PROGRESS = 'https://www.cincinnati-oh.gov/oes/green-cincinnati-plan/green-cincinnati-plan-2025-progress-report/';
const ON_TRACK = 'https://www.wvxu.org/environment/2026-02-17/ollie-kroner-progress-cincinnati-climate-plan';
export const ASSESSMENT = 'https://toolkit.climate.gov/NCA5_Ch24_Midwest';
export const CDC = 'https://stacks.cdc.gov/view/cdc/93705';
const TREE_GOAL = 'https://www.cincinnati-oh.gov/oes/resilience-and-climate-adaptation/urban-heat/';
const MONTGOMERY = 'https://mgaleg.maryland.gov/pubs/LegisLegal/County-Legislation/2021-Montgomery-County-24-19.pdf';
const BILLIONS = 'https://www.wcpo.com/news/local-news/hamilton-county/cincinnati/this-will-happen-again-cincinnati-leaders-seek-more-specific-plans-to-mitigate-future-flood-risks';
const PAVEMENT = 'https://www.wvxu.org/local-news/2026-04-07/msd-impervious-surface-fee-pilot-2027';
export const ENGINEERS = 'https://infrastructurereportcard.org/state-item/ohio/';
const RAINFALL = 'https://www.weather.gov/media/owp/oh/hdsc/docs/Atlas14_Volume2.pdf';
const RAINFALL_NEXT = 'https://www.weather.gov/media/owp/hdsc_documents/NOAA_Atlas_15_Flyer.pdf';
const OCTOBER = 'https://www.fox19.com/2026/10/13/we-need-lot-more-answers-officials-present-plan-address-cincinnati-flooding/';
const AGENCY = 'https://www.wvxu.org/politics/2026-09-30/cincinnati-stormwater-management-utility';
export const ACADEMIES = 'https://www.nationalacademies.org/news/2019/03/new-report-calls-for-different-approaches-to-predict-and-understand-urban-flooding';
const AUGUST = 'https://local12.com/news/local/city-leaders-face-council-questions-flood-response-costly-infrastructure-fixes-floods-flash-flooding-extreme-rain-rainfall-weather-storms-cincinnati-oakley-mount-lookout-hyde-park-businesses-residents-issues-fixes-costs-money';
export const STATE_PLAN = 'https://dam.assets.ohio.gov/image/upload/ema.ohio.gov/mip/links/2023/ema-sohmp-Section-2.5.pdf';
const HILLSIDES = 'https://www.cincinnati-oh.gov/planning/projects/active/cincinnati-hillside-initiative/';
export const JOPLIN = 'https://www.nist.gov/system/files/documents/2017/05/09/Joplin-Recommendations-Table2.pdf';
const SCHOOLS = 'https://lsc.ohio.gov/assets/organizations/legislative-service-commission/monthly-agency-reports/agency-reports/files/mar-126-school-storm-shelter-report-submitted-by-ofcc-december-2019.pdf';
const CODE = 'https://codes.ohio.gov/ohio-administrative-code/rule-4101:1-4-01';
const COUNCIL = 'https://cincinnatioh.legistar.com/Calendar.aspx';

const GOAL = 40, short = NEIGHBORHOODS.filter((n) => HEAT[n.key].trees < GOAL).length;

/** `so` is where Cincinnati is, in two words. */
const ADVICE: Array<{ do: string; why: ReactNode; so: string; here: ReactNode; decides: ReactNode }> = [
  {
    do: 'Make sure every renter can cool one room',
    why: <>Most people who die in extreme heat die indoors. The <Out href={CDC}>CDC</Out> calls air conditioning the best protection for the people most at risk. The City’s <Out href={PLAN}>2023 climate plan</Out> says every rental should have at least one room with it.</>,
    so: 'No rule found.',
    here: <>We looked for a City rule that makes landlords provide it. <Out href={MONTGOMERY}>Montgomery County, Maryland</Out>, has had one for most rentals since 2020.</>,
    decides: <Out href={COUNCIL}>City Council</Out>,
  },
  {
    do: 'Plant trees where there are the fewest',
    why: <>The <Out href={ASSESSMENT}>national climate assessment</Out> lists more trees among the steps that protect people’s health in the Midwest. The <Out href={TREE_GOAL}>City’s goal</Out> is for trees to cover {GOAL}% of every residential neighborhood.</>,
    so: 'Started.',
    here: <>In 2020 trees covered less than that in <Out href={TREE_REPORT}>{short} of the {NEIGHBORHOODS.length} neighborhoods</Out>. The City says that Parks and its partners planted or gave away <Out href={PROGRESS}>more than 6,000</Out> in 2025.</>,
    decides: <Out href="https://www.cincinnati-oh.gov/cincyparks/about/public-meetings/">Park Board</Out>,
  },
  {
    do: 'Soak up rain before it reaches a pipe',
    why: <>The climate assessment says that planted ditches, ponds and open green space can hold storm water and cool the area around them. Giving rain and sewage their own pipes across the whole city would cost “<Out href={BILLIONS}>billions and billions of dollars</Out>,” a sewer district official told Council in October.</>,
    so: 'Started.',
    here: <>The City’s goal is 25 of these projects by 2028, in the places that overheat and flood most. Its <Out href={PROGRESS}>2025 progress report</Out> doesn’t say how many are done. The sewer district wants to <Out href={PAVEMENT}>charge about 500 large properties</Out> for the rain that runs off their pavement, as early as 2027.</>,
    decides: <><Out href="https://www.hamiltoncountyohio.gov/government/county_commissioners/commissioners_meetings.php">County Commissioners</Out>, for the sewer district</>,
  },
  {
    do: 'Build drains for the storms to come',
    why: <><Out href={ENGINEERS}>Ohio’s civil engineers</Out> give the state’s storm drains a D+. They want the rules for building them rewritten for future weather. The <Out href={RAINFALL}>federal rainfall figures</Out> for Ohio came out in 2004 and assume that the climate won’t change. <Out href={RAINFALL_NEXT}>New ones</Out> that look ahead are due in 2027.</>,
    so: 'Not yet.',
    here: <>In October the City told Council that it would write a master plan for stormwater, but <Out href={OCTOBER}>gave no date or budget</Out>. Council has voted to make the stormwater office <Out href={AGENCY}>its own agency</Out>, starting in 2027.</>,
    decides: <Out href={COUNCIL}>City Council</Out>,
  },
  {
    do: 'Map where rain floods, not only rivers',
    why: <>In 2019 the <Out href={ACADEMIES}>National Academies</Out> called for a new kind of flood map for cities, one that counts how much water the drains can carry. Ohio’s civil engineers also want sensors and alerts in the places that flood.</>,
    so: 'Not yet.',
    here: <>FEMA’s zones here follow rivers and creeks. In August a Council committee asked for <Out href={AUGUST}>a report on flooding within 120 days</Out>, with fixes and what they’d cost. We couldn’t find it in late December.</>,
    decides: <><Out href={COUNCIL}>City Council</Out>, and FEMA for its own maps</>,
  },
  {
    do: 'Be stricter about building on hillsides',
    why: <>Heavy rain sets off landslides. <Out href={STATE_PLAN}>Ohio’s disaster plan</Out> says that they cost more per person here than in almost any other U.S. city, and that there’s no long-term plan to fix that.</>,
    so: 'Started.',
    here: <>The City and the Hillside Trust, a local nonprofit, began <Out href={HILLSIDES}>rewriting the hillside rules</Out> in 2025, with tougher engineering standards as a goal. The first changes were expected that fall. We haven’t found any up for a vote.</>,
    decides: <><Out href="https://www.cincinnati-oh.gov/planning/cpc/">Planning Commission</Out>, then City Council</>,
  },
  {
    do: 'Put storm shelters in new schools and apartments',
    why: <>After the 2011 tornado in Joplin, Missouri, <Out href={JOPLIN}>federal engineers</Out> recommended shelters in schools, apartment buildings and stores wherever tornadoes are a danger.</>,
    so: 'Dropped.',
    here: <>Ohio began to require them in new schools in 2017. Lawmakers paused that in 2018, and <Out href={CODE}>the state’s building code</Out> no longer asks for them. A <Out href={SCHOOLS}>state study</Out> had found that one adds about 4% to the cost of a school.</>,
    decides: 'Ohio Board of Building Standards',
  },
];

export default function ClimateAdvice() {
  return (
    <section className="band" aria-labelledby="story-advice">
      <div className="wrap">
        <h2 id="story-advice" className="heading">What to do about it?</h2>
        <p className="todo-lead">
          Here is what climate scientists, engineers and health officials recommend for places like ours, and how far Cincinnati had gotten by {CHECKED}.
        </p>
        <table className="source-table todo">
          <thead><tr><th scope="col">What they recommend</th><th scope="col">Why</th><th scope="col">Where Cincinnati is</th></tr></thead>
          <tbody>
            {ADVICE.map((a) => (
              <tr key={a.do}>
                <th scope="row">{a.do}</th>
                <td>{a.why}</td>
                <td data-label="In Cincinnati"><strong>{a.so}</strong> {a.here}<span className="todo-who">Who decides: {a.decides}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="todo-lead">
          All of this is about living with a warmer climate. How warm it gets depends on pollution from coal, oil and gas. The City’s goal is to cut its
          carbon emissions in half by 2030. In February it said it was <Out href={ON_TRACK}>on track for nearly 40%</Out>.
        </p>
      </div>
    </section>
  );
}
