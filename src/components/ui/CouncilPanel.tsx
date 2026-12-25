/**
 * The nine members of City Council and how to reach them, from
 * public/data/cincinnati_council.json (kept by hand; YEARLY_UPDATES.md).
 *
 * Cincinnati has no council districts, so the list is the same for everyone.
 */

import React, { useState, useEffect } from 'react'
import councilData from '../../../public/data/cincinnati_council.json'
import type { CincinnatiCouncil } from '../../types'
import { LEGISTAR_REQUEST_MAILTO } from '../../config/site'
import { Out } from '../v2/Evidence'

const { _meta, members } = councilData as CincinnatiCouncil

// ── Presses of "Email the Clerk" ──────────────────────────────────────────────
// Counted by the optional worker in worker/. A press opens a draft in the
// visitor's mail app; it does not prove an email was sent, and one person can
// press it more than once, so the wording says "opened", never "sent". With
// VITE_WORKER_URL unset (the default), the count stays null and nothing shows.

const WORKER_URL = import.meta.env.VITE_WORKER_URL as string | undefined
const COUNTER = `${WORKER_URL}/api/counter/legistar-emails`

function useClerkEmailCount() {
  const [count, setCount] = useState<number | null>(null)
  const ask = (method: 'GET' | 'POST') => {
    if (!WORKER_URL) return
    fetch(COUNTER, { method })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { count: number | null } | null) => { if (typeof d?.count === 'number') setCount(d.count) })
      .catch(() => { /* the count stays hidden */ })
  }
  useEffect(() => ask('GET'), [])
  return { count, add: () => ask('POST') }
}

const CouncilPanel: React.FC = () => {
  const { count, add } = useClerkEmailCount()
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
        <Out href="https://www.cincinnati-oh.gov/council/council-meeting-videos/">videos of meetings</Out>.
      </p>
      <p>
        <strong>Why this site doesn’t show votes.</strong> Council’s votes are public, but the City hasn’t opened the data
        feed that would let a site like this one show them. You can{' '}
        <a className="link" href={LEGISTAR_REQUEST_MAILTO} onClick={add}>ask the Clerk to open it</a>. The email is already
        written.
        {count !== null && ` It has been opened ${count.toLocaleString()} ${count === 1 ? 'time' : 'times'} from this site.`}
      </p>
    </div>
  )
}

export default CouncilPanel
