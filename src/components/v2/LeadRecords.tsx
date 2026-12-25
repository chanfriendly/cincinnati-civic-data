/** Water Works lead line records as a table, the same on the address page and the lead page. */

import { getNeighborhood } from '../../data/neighborhoods';
import type { LeadReplacementRecord } from '../../utils/api';
import { plainCase, plainStreet } from '../../utils/address';
import { materialLabel, statusLabel } from '../../utils/lead';

export default function LeadRecords({ records, places = false }: {
  records: LeadReplacementRecord[];
  /** Say which neighborhood or suburb each is in, when a search can find several. */
  places?: boolean;
}) {
  return (
    <div className="table-scroll">
      <table className="source-table lead-records">
        <thead>
          <tr><th scope="col">Address on the record</th><th scope="col">Where it stands</th><th scope="col">Owner’s side</th><th scope="col">City’s side</th></tr>
        </thead>
        <tbody>
          {records.map((r, i) => (
            <tr key={i}>
              <th scope="row">
                {r.address ? plainStreet(r.address) : 'Not given'}
                {places && r.adminarea && <small>{getNeighborhood(r.adminarea)?.name ?? plainCase(r.adminarea)}</small>}
              </th>
              <td data-label="Where it stands">{statusLabel(r)}</td>
              <td data-label="Owner’s side">{materialLabel(r.privatematerialtype)}</td>
              <td data-label="City’s side">{materialLabel(r.publicmaterialtype)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
