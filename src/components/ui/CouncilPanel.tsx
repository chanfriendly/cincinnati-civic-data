/**
 * The nine members of City Council and how to reach them, from
 * public/data/cincinnati_council.json (kept by hand; YEARLY_UPDATES.md).
 *
 * Cincinnati has no council districts, so the list is the same for everyone.
 */

import React from 'react'
import councilData from '../../../public/data/cincinnati_council.json'
import type { CincinnatiCouncil } from '../../types'
import { Out } from '../v2/Evidence'

const { _meta, members } = councilData as CincinnatiCouncil

const CouncilPanel: React.FC = () => {
  return (
    <div>
      <ul className="council">
        {members.map((m) => (
          <li key={m.id}>
            <p className="org-name"><Out href={m.website}>{m.name}</Out></p>
            {m.title !== 'Councilmember' && <p>{m.title}</p>}
            {m.phone && <p><a className="link" href={`tel:${m.phone}`}>{m.phone}</a></p>}
            <p><a className="link" href={`mailto:${m.email}`}>{m.email}</a></p>
          </li>
        ))}
      </ul>
      {_meta.change_note && <p className="fine">{_meta.change_note}</p>}
      <p>
        To reach the whole Council, or to speak at a meeting, call the Clerk of Council at{' '}
        <a className="link whitespace-nowrap" href={`tel:${_meta.clerk_phone}`}>{_meta.clerk_phone}</a> or write to{' '}
        <a className="link" href={`mailto:${_meta.clerk_email}`}>{_meta.clerk_email}</a>. The City posts Council’s{' '}
        <Out href="https://cincinnatioh.legistar.com/Legislation.aspx">laws and proposals</Out>, its{' '}
        <Out href="https://cincinnatioh.legistar.com/Calendar.aspx">calendar and agendas</Out> and{' '}
        <Out href="https://www.cincinnati-oh.gov/council/council-meeting-videos/">videos of meetings</Out>. This site doesn’t list
        votes. To see how each member voted, open a proposal’s page there and choose “Action details”.
      </p>
    </div>
  )
}

export default CouncilPanel
