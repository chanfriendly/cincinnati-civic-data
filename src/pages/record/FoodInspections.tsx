/**
 * Health Department inspections of food businesses: the latest one for each.
 * The file has a row per violation, so it is grouped into inspections first.
 */

import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import TallyBars from '../../components/v2/TallyBars';
import { soqlIn, type Neighborhood } from '../../data/neighborhoods';
import { count } from '../../facts/words';
import { fmtDay, soqlDateRange } from '../../utils/soql';
import { Ready, RecordPart, type Dates } from './CityRecords';
import { useCityFile } from './useCityFile';

const FOOD = 'rg6p-b3h3';
interface Row { license_no?: string; business_name?: string; recordnum_insp?: string; action_date?: string; action_status?: string }

/** The City's results, in the order they are shown. */
const RESULTS = [
  { starts: 'approved - no violation', label: 'Passed, nothing found', short: 'Passed' },
  { starts: 'approved - minor', label: 'Passed with minor violations', short: 'Passed, minor violations' },
  { starts: 'approved - violations abated', label: 'Passed on a return visit', short: 'Passed on a return visit' },
  { starts: 'not in compliance', label: 'Not in compliance yet', short: 'Not in compliance yet' },
] as const;

const nameOf = (r: Row) => (r.business_name ?? '').replace(/^"+|"+$/g, '').trim() || 'No name given';
const stamp = (r: Row) => `${r.action_date ?? ''}${r.recordnum_insp ?? ''}`;

export default function FoodInspections({ nb, dates }: { nb: Neighborhood; dates: Dates }) {
  const file = useCityFile<Row>(FOOD, {
    $select: 'license_no, business_name, recordnum_insp, action_date, action_status',
    $where: `${soqlIn('neighborhood', nb)} AND ${soqlDateRange('action_date', dates.start, dates.end)}`,
    $group: 'license_no, business_name, recordnum_insp, action_date, action_status', $limit: 5000,
  });
  return (
    <RecordPart title="Food inspections" says="Restaurants, groceries, school kitchens and other places that serve or sell food, by their latest visit from the Health Department.">
      <Ready files={[file]}>
        {() => {
          const latest = new Map<string, Row & { result: (typeof RESULTS)[number] }>();
          for (const r of file.data!) {
            const result = RESULTS.find((x) => (r.action_status ?? '').toLowerCase().startsWith(x.starts));
            if (!result) continue; // a cancelled visit says nothing
            const id = r.license_no || nameOf(r), last = latest.get(id);
            if (!last || stamp(r) > stamp(last)) latest.set(id, { ...r, result });
          }
          const all = [...latest.values()].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
          if (!all.length) return <p className="record-say">No inspections on file for these dates.</p>;
          return (
            <>
              <TallyBars
                caption={`Latest food inspection of ${count(all.length)} businesses in ${nb.name}, by result`}
                rows={RESULTS.map((x) => ({ label: x.label, value: all.filter((b) => b.result === x).length }))}
              />
              <p className="fine">
                “Not in compliance” means the inspector found problems and will come back. It doesn’t mean the place was
                closed, and it may have passed since.
                {nb.sharedDeptLabel && ' The Health Department counts North Avondale and Paddock Hills together, so this covers both.'}
              </p>
              <Point title={all.length === 1 ? 'The business and its result' : `All ${count(all.length)} businesses and their results`}>
                <table className="source-table record-table record-plain">
                  <thead><tr><th scope="col">Business</th><th scope="col">Latest result</th><th scope="col">Date</th></tr></thead>
                  <tbody>
                    {all.map((b) => (
                      <tr key={b.license_no || nameOf(b)}>
                        <th scope="row">{nameOf(b)}</th>
                        <td>{b.result.short}</td>
                        <td>{fmtDay((b.action_date ?? '').slice(0, 10))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Point>
            </>
          );
        }}
      </Ready>
      <p className="source-line">Source: <Out href={`https://data.cincinnati-oh.gov/d/${FOOD}`}>Cincinnati Health Department, food safety program</Out>.</p>
    </RecordPart>
  );
}
