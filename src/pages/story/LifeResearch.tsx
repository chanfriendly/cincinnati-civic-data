/**
 * The end of the life expectancy story: what research says may be behind the
 * gap, and what nobody has measured.
 *
 * Easy to get wrong here:
 * - None of these studies measured Avondale against Hyde Park. Say who each one
 *   counted, and never add them up into a share of the gap.
 * - Go no further than the papers do. The children's study counted days in the
 *   hospital, not lives. The JAMA paper found things that go together, not causes.
 * - The stroke study compares Black and white residents of five counties. It
 *   doesn't say why one group has more strokes.
 * - CDC's figures by neighborhood for smoking, blood pressure and doctor visits are
 *   worked out from who lives there. They can't explain a gap between two places.
 */

import type { ReactNode } from 'react';
import { Out } from '../../components/v2/Evidence';

const STROKE = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11097768/';
const PLACES = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4866586/';
const SMOKING = 'https://nkytribune.com/2024/08/the-state-of-tobacco-use-in-greater-cincinnati-recommendations-for-creating-better-health/';
const CHILDREN = 'https://doi.org/10.1377/hlthaff.2018.05496';
const WHERE = 'https://www.managedhealthcareexecutive.com/view/population-health-initiative-reduces-pediatric-hospitalization-rate';
const WHY = 'https://www.wcpo.com/news/local-news/hamilton-county/cincinnati/very-unusual-how-officials-aim-to-close-cincinnatis-life-expectancy-gap';
const PLAN = 'https://www.cincinnati-oh.gov/sites/health/assets/Strategic-Plan-2025-2030-Final-with-cover-5.28.26-(1).pdf';

const FINDINGS: Array<{ says: string; found: ReactNode; means: ReactNode }> = [
  {
    says: 'More strokes, not deadlier ones',
    found: <>In the five counties around Cincinnati, Black adults had 311 strokes for every 100,000 adults in 2015, and white adults had 170. About the same share died within 30 days. The gap hadn’t closed since 1993. <Out href={STROKE}>Greater Cincinnati/Northern Kentucky Stroke Study, 2024</Out></>,
    means: 'The difference starts before anyone reaches a hospital.',
  },
  {
    says: 'Smoking',
    found: <>Across the country, low-income people live longer in some places than others. The places where fewer of them smoke do better. Access to medical care didn’t account for it. <Out href={PLACES}>JAMA, 2016</Out></>,
    means: <>Around Cincinnati, 40% of adults in poverty smoke. Among adults with higher incomes, 14% do. <Out href={SMOKING}>Interact for Health, 2024</Out></>,
  },
  {
    says: 'Care before someone gets very sick',
    found: <>Cincinnati Children’s managed long-term illnesses more closely for children in <Out href={WHERE}>Avondale and Price Hill</Out>, and helped families with problems outside the hospital. By 2018, children there spent 18% fewer days in it. Similar neighborhoods had no such drop. <Out href={CHILDREN}>Health Affairs, 2019</Out></>,
    means: 'Children in Avondale can get sick less often. We didn’t find a study like it for adults here.',
  },
];

export default function LifeResearch() {
  return (
    <section className="band">
      <div className="wrap">
        <h2 className="heading">What may be behind it</h2>
        <p className="todo-lead">
          Nobody has measured how much each cause adds to the gap. The city’s health commissioner has said <Out href={WHY}>there’s no way to pinpoint it</Out>, and named racism, poverty, the environment, and access to food and health care. Here is what research has found.
        </p>
        <table className="source-table todo">
          <thead><tr><th scope="col">What may matter</th><th scope="col">What was found</th><th scope="col">Here</th></tr></thead>
          <tbody>
            {FINDINGS.map((f) => (
              <tr key={f.says}>
                <th scope="row">{f.says}</th>
                <td>{f.found}</td>
                <td>{f.means}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="todo-lead">
          The Health Department wants to cut the years of life lost to early deaths by 20% by 2030. <Out href={PLAN}>Its plan</Out> starts with heart disease.
        </p>
      </div>
    </section>
  );
}
