/**
 * When the City's main public meetings on building and zoning usually happen.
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
import { LEGISTAR_REQUEST_MAILTO } from '../../config/site'
import { Out } from '../v2/Evidence'

const MEETINGS = [
  {
    body: 'City Planning Commission',
    when: 'Usually the first and third Fridays, 9:00 AM',
    where: 'City Hall, 801 Plum Street, Room 300, and by Zoom.',
    detail: 'Reviews zoning changes, large projects and land use plans before they go to Council. To speak by Zoom, sign up 48 hours ahead at planning@cincinnati-oh.gov.',
    links: [{ label: 'Dates and agendas', url: 'https://www.cincinnati-oh.gov/planning/cpc/' }],
  },
  {
    body: 'City Council',
    when: 'Most Wednesdays, 2:00 PM',
    where: 'City Hall, 801 Plum Street, Room 300.',
    detail: 'Votes on zoning changes. You can speak at the citizens’ forum, which starts at 1:30 PM. To take part from home, sign up by 2:00 PM the day before.',
    links: [
      { label: 'Dates and agendas', url: 'https://cincinnatioh.legistar.com/Calendar.aspx' },
      { label: 'Sign up to speak', url: 'https://www.cincinnati-oh.gov/council/public-speakers-registration/' },
      { label: 'Watch on CitiCable', url: 'https://www.cincinnati-oh.gov/citicable/' },
    ],
  },
  {
    body: 'Zoning Board of Appeals',
    when: 'Usually the third Thursday of the month',
    where: '805 Central Avenue, Suite 500.',
    detail: 'Hears appeals of zoning decisions. Anyone may read a case’s documents and attend. Call 513-352-1559 for the date and time.',
    links: [{ label: 'About the board', url: 'https://www.cincinnati-oh.gov/buildings/hearings-appeals/zoning-board-of-appeals/' }],
  },
]

const CivicCalendar: React.FC = () => (
  <>
    <div className="talk">
      {MEETINGS.map((m) => (
        <div key={m.body}>
          <h4 className="topic-sub">{m.body}</h4>
          <p className="talk-name">{m.when}</p>
          <p>{m.where}</p>
          <p className="talk-item">{m.detail}</p>
          <ul className="talk-members">
            {m.links.map((l) => <li key={l.url}><Out href={l.url}>{l.label}</Out></li>)}
          </ul>
        </div>
      ))}
    </div>
    <p className="source-line">
      These are the usual times. Meetings move around holidays, so check the official date before you go. Council’s agendas
      aren’t published as data that a site like this one can read;{' '}
      <a href={LEGISTAR_REQUEST_MAILTO} className="link">ask the Clerk of Council to change that</a>.
    </p>
  </>
)

export default CivicCalendar
