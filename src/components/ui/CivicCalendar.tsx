/**
 * CivicCalendar — when the City's main public meetings usually happen.
 *
 * It gives each body's usual day and time and links to its official schedule.
 * It deliberately does not compute dates: an earlier version did, and listed
 * meetings on holidays and Council sessions at the wrong hour. The City
 * publishes no meeting feed a browser can read.
 *
 * Checked 22 December 2026 against the City's Council List, the Legistar
 * calendar, the City Planning Commission's 2027 schedule and the Zoning Board
 * of Appeals page. Re-check each January (YEARLY_UPDATES.md).
 */

import React from 'react'
import { C } from './DesignAtoms'
import { LEGISTAR_REQUEST_MAILTO } from '../../config/site'

const PLANNING_URL = 'https://www.cincinnati-oh.gov/planning/cpc/'

const MEETINGS = [
  {
    body: 'City Council',
    when: 'Most Wednesdays, 2:00 PM',
    where: 'Council Chambers, Room 300, City Hall, 801 Plum Street',
    detail: 'A citizens’ forum for public comment starts at 1:30 PM. To take part remotely, register by 2:00 PM the day before.',
    links: [
      { label: 'Dates and agendas', url: 'https://cincinnatioh.legistar.com/Calendar.aspx' },
      { label: 'Register to speak', url: 'https://www.cincinnati-oh.gov/council/public-speakers-registration/' },
      { label: 'Watch on CitiCable', url: 'https://www.cincinnati-oh.gov/citicable/' },
    ],
  },
  {
    body: 'City Planning Commission',
    when: 'Usually the first and third Fridays, 9:00 AM',
    where: 'Council Chambers, Room 300, City Hall, and by Zoom',
    detail: 'Reviews zoning changes, large projects and land use plans. To speak by Zoom, register 48 hours ahead at planning@cincinnati-oh.gov.',
    links: [{ label: 'Dates and agendas', url: PLANNING_URL }],
  },
  {
    body: 'Zoning Board of Appeals',
    when: 'Usually the third Thursday of the month',
    where: '805 Central Avenue, Suite 500',
    detail: 'Hears appeals of zoning decisions. Anyone may review a case’s documents and attend. Call 513-352-1559 for the date and time.',
    links: [{ label: 'About the board', url: 'https://www.cincinnati-oh.gov/buildings/hearings-appeals/zoning-board-of-appeals/' }],
  },
]

const CivicCalendar: React.FC = () => (
  <div>
    <ul className="space-y-4">
      {MEETINGS.map((m) => (
        <li key={m.body} className="pb-4" style={{ borderBottom: `1px solid ${C.rule}` }}>
          <p className="text-[15px] font-semibold" style={{ color: C.ink }}>{m.body}</p>
          <p className="text-[15px]" style={{ color: C.ink }}>{m.when}</p>
          <p className="text-[13px] mt-0.5" style={{ color: C.muted }}>{m.where}</p>
          <p className="text-[13px] mt-1.5 leading-relaxed" style={{ color: C.muted }}>{m.detail}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5">
            {m.links.map((l) => (
              <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer"
                className="text-[13px] font-medium underline" style={{ color: C.river }}>
                {l.label}
              </a>
            ))}
          </div>
        </li>
      ))}
    </ul>
    <p className="text-[13px] mt-3 leading-relaxed" style={{ color: C.muted }}>
      These are usual times. Meetings move or are cancelled around holidays, so check the official date before you
      go. Council&rsquo;s agendas are not available as a data feed;{' '}
      <a href={LEGISTAR_REQUEST_MAILTO} className="underline" style={{ color: C.river }}>
        ask the Clerk of Council to open one
      </a>.
    </p>
  </div>
)

export default CivicCalendar
