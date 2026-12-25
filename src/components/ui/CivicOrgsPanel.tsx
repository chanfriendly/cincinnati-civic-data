/**
 * Local organizations, from public/data/cincinnati_orgs.json (kept by hand).
 *
 * With `categories`, the ones that work on that subject. Without, all of them,
 * with a menu to narrow the list by subject.
 */

import React, { useState } from 'react'
import orgsData from '../../../public/data/cincinnati_orgs.json'
import type { CivicOrg, CivicOrgCategory, CincinnatiOrgsData } from '../../types'
import { Out } from '../v2/Evidence'

const ORGS = (orgsData as CincinnatiOrgsData).organizations

const SUBJECT: Record<CivicOrgCategory, string> = {
  'housing-eviction':     'Housing and eviction',
  'environmental-health': 'Environment and health',
  'police-accountability':'Police and civil rights',
  'food-access':          'Food',
  'transit-equity':       'Buses and transportation',
  'economic-development': 'Jobs and business',
  'civic-engagement':     'Taking part in city decisions',
}

/** Groups that help people directly come before groups that push for change. */
const ORDER = { direct_service: 0, both: 1, organizing: 2 }

const tel = (phone: string) => `tel:${phone.replace(/[^0-9+]/g, '')}`

const Organization: React.FC<{ org: CivicOrg }> = ({ org }) => (
  <li>
    <p className="org-name"><Out href={org.website}>{org.name}</Out></p>
    <p>{org.mission}</p>
    {(org.phone || org.email) && (
      <p>
        {org.phone && <>Call <a className="link whitespace-nowrap" href={tel(org.phone)}>{org.phone}</a></>}
        {org.phone && org.email && ' or write to '}
        {!org.phone && org.email && 'Write to '}
        {org.email && <a className="link" href={`mailto:${org.email}`}>{org.email}</a>}.
      </p>
    )}
  </li>
)

interface CivicOrgsPanelProps {
  categories?: CivicOrgCategory[]
  intro?: string
  /** Leaves out groups that serve only other neighborhoods. */
  neighborhood?: string
}

const CivicOrgsPanel: React.FC<CivicOrgsPanelProps> = ({ categories, intro, neighborhood }) => {
  const [subject, setSubject] = useState<CivicOrgCategory | ''>('')
  const wanted = categories ?? (subject ? [subject] : null)
  const shown = ORGS
    .filter((o) => !wanted || o.categories.some((c) => wanted.includes(c)))
    .filter((o) => !neighborhood || !o.neighborhoods || o.neighborhoods.includes(neighborhood))
    .sort((a, b) => ORDER[a.service_type] - ORDER[b.service_type])
  if (categories && shown.length === 0) return null

  return (
    <div>
      {intro && <p className="orgs-intro">{intro}</p>}
      {!categories && (
        <div className="no-print">
          <label htmlFor="org-subject" className="picker-place">Show groups that work on</label>
          <select id="org-subject" className="select" style={{ maxWidth: 360 }} value={subject}
            onChange={(e) => setSubject(e.target.value as CivicOrgCategory | '')}>
            <option value="">Everything</option>
            {(Object.keys(SUBJECT) as CivicOrgCategory[])
              .filter((c) => ORGS.some((o) => o.categories.includes(c)))
              .map((c) => <option key={c} value={c}>{SUBJECT[c]}</option>)}
          </select>
        </div>
      )}
      <ul className="orgs">{shown.map((o) => <Organization key={o.id} org={o} />)}</ul>
    </div>
  )
}

export default CivicOrgsPanel
