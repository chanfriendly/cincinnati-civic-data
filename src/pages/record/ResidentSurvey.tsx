/**
 * The City's 2025 survey of residents. It can't be split by neighborhood, so
 * it sits closed at the end of the City's records and says so. Ratings run
 * from 1 to 5; 9 is "don't know" and is left out. The tallies are ours and
 * unweighted.
 */

import { Out } from '../../components/v2/Evidence';
import { num } from '../../utils/soql';
import { pct } from '../../facts/words';
import { Ready } from './CityRecords';
import { useCityFile } from './useCityFile';

const SURVEY = 'gdf4-fqik';
const ASKED = [
  ['overall_quality_of_services', 'City services overall'],
  ['fire_and_ambulance_services', 'Fire and ambulance'],
  ['police_services', 'Police'],
  ['city_water_utilities', 'Water'],
  ['trash_recycling_bulky_items', 'Trash, recycling, leaves and brush'],
  ['city_parks_and_recreation', 'Parks and recreation'],
  ['the_maintenance_of_city', 'Upkeep of streets and sidewalks'],
  ['code_enforcement_enforcing', 'Making owners keep up their property'],
  ['the_city_s_customer_service', 'The 311 call center'],
] as const;

const SELECT = ASKED.flatMap(([key]) => [
  `sum(case(${key} in('4','5'),1,true,0)) as ${key}_yes`,
  `sum(case(${key} in('1','2'),1,true,0)) as ${key}_no`,
  `sum(case(${key} in('1','2','3','4','5'),1,true,0)) as ${key}_all`,
]).join(', ');

export default function ResidentSurvey() {
  const file = useCityFile<Record<string, string>>(SURVEY, { $select: SELECT });
  return (
    <>
      <p>
        The City asked 1,234 residents in 2025. The answers can’t be split by neighborhood, so they are the same on every
        neighborhood’s page.
      </p>
      <Ready files={[file]}>
        {() => {
          const r = file.data![0] ?? {};
          const rows = ASKED.map(([key, label]) => {
            const all = num(r[`${key}_all`]);
            return { label, yes: (num(r[`${key}_yes`]) / all) * 100, no: (num(r[`${key}_no`]) / all) * 100, all };
          }).filter((x) => x.all > 0).sort((a, b) => b.yes - a.yes);
          return (
            <table className="source-table record-table record-plain">
              <thead><tr><th scope="col">Service</th><th scope="col">Satisfied</th><th scope="col">Dissatisfied</th></tr></thead>
              <tbody>
                {rows.map((x) => (
                  <tr key={x.label}>
                    <th scope="row">{x.label}</th>
                    <td>{pct(x.yes)}</td>
                    <td>{pct(x.no)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          );
        }}
      </Ready>
      <p className="fine">
        Satisfied is a 4 or 5 out of 5, and dissatisfied is a 1 or 2. People who said they didn’t know are left out. We
        counted the raw answers ourselves, so these can differ a little from the City’s own report.{' '}
        <Out href={`https://data.cincinnati-oh.gov/d/${SURVEY}`}>Community Perceptions Survey 2025</Out>.
      </p>
    </>
  );
}
