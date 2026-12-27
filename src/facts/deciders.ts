/**
 * Who decides. Every entry was checked against the body's own page (or the
 * law) on December 24, 2026. There is no data feed for this, so it is on the
 * yearly list in YEARLY_UPDATES.md: council committees change every two years,
 * boards move their meetings, and a wrong room number sends someone to an
 * empty building.
 *
 * Meeting times are "usually", never a computed date. Every one links to the
 * official schedule.
 */

export interface Decider {
  name: string;
  /** What they decide, as it bears on the figures here. */
  role: string;
  /** Usual meeting time and place, if the public can attend. */
  when?: string;
  url: string;
  urlLabel: string;
}

const COUNCIL_CALENDAR = 'https://cincinnatioh.legistar.com/Calendar.aspx';
const ROOM = 'City Hall, 801 Plum Street, Room 300';

export const DECIDERS = {
  health: {
    name: 'Cincinnati Board of Health',
    role: 'Nine members, appointed by the Mayor and approved by Council. They set public health policy and oversee the City Health Department.',
    when: 'Usually the fourth Tuesday of the month, 6:00 PM, online only.',
    url: 'https://www.cincinnati-oh.gov/health/cincinnati-board-of-health/',
    urlLabel: 'Board of Health schedule',
  },
  councilHealth: {
    name: 'City Council, Youth & Human Services Committee',
    role: 'Health, aging, disability, homelessness and tenants’ rights.',
    when: `Usually every other Tuesday, 12:30 PM, ${ROOM}.`,
    url: COUNCIL_CALENDAR,
    urlLabel: 'Council calendar',
  },
  councilHousing: {
    name: 'City Council, Housing & Growth Committee',
    role: 'Zoning, housing and business incentives, development deals, and community councils.',
    when: `Usually every other Tuesday, 1:00 PM, ${ROOM}.`,
    url: COUNCIL_CALENDAR,
    urlLabel: 'Council calendar',
  },
  councilServices: {
    name: 'City Council, Climate, City Service & Infrastructure Committee',
    role: 'Streets, sidewalks, trash, litter and dumping, buses, parks and recreation.',
    when: `Usually every other Tuesday, 10:00 AM, ${ROOM}.`,
    url: COUNCIL_CALENDAR,
    urlLabel: 'Council calendar',
  },
  councilSafety: {
    name: 'City Council, Public Safety & Quality of Life Committee',
    role: 'Police and fire policy, violence reduction, and the Citizen Complaint Authority.',
    when: `Usually every other Tuesday, 9:30 AM, ${ROOM}.`,
    url: COUNCIL_CALENDAR,
    urlLabel: 'Council calendar',
  },
  councilBudget: {
    name: 'City Council, Budget, Finance & Governance Committee',
    role: 'The City budget, taxes, the Water Works and stormwater.',
    when: `Usually Mondays, 1:00 PM, ${ROOM}.`,
    url: COUNCIL_CALENDAR,
    urlLabel: 'Council calendar',
  },
  councilJobs: {
    name: 'City Council, Economic and Cultural Opportunity Committee',
    role: 'Jobs, workforce training and small business.',
    when: `Usually every other Monday, 10:00 AM, ${ROOM}.`,
    url: COUNCIL_CALENDAR,
    urlLabel: 'Council calendar',
  },
  cca: {
    name: 'Citizen Complaint Authority',
    role: 'Investigates serious complaints about police officers. Its board reviews the findings, and the City Manager decides whether to accept them. To file a complaint, call 513-352-1600.',
    when: `Its board usually meets on the first Monday of the month, 5:00 PM, ${ROOM}.`,
    url: 'https://www.cincinnati-oh.gov/ccia/citizen-complaint-board-meetings/',
    urlLabel: 'Board meetings',
  },
  county: {
    name: 'Hamilton County Commissioners',
    role: 'Three elected members who set the county’s budget, including the money for the jail. The elected Sheriff runs it.',
    when: 'Public comment is usually on Thursdays, 10:00 AM.',
    url: 'https://www.hamiltoncountyohio.gov/government/county_commissioners/commissioners_meetings.php',
    urlLabel: 'Commissioners’ meetings',
  },
  stateTax: {
    name: 'Ohio General Assembly',
    role: 'Sets the state’s income tax and sales tax, and the rules cities follow for their own income taxes.',
    url: 'https://www.legislature.ohio.gov/',
    urlLabel: 'Ohio Legislature',
  },
  water: {
    name: 'Greater Cincinnati Water Works',
    role: 'Replaces lead lines on private property and pays the full cost for owners who take part.',
    url: 'https://la.mygcww.org/',
    urlLabel: 'Lead program and map',
  },
  storm: {
    name: 'Stormwater Management Utility',
    role: 'Storm drains and flood protection. Part of the Water Works. Report a blocked drain at 513-591-5050.',
    url: 'https://www.cincinnati-oh.gov/stormwater/',
    urlLabel: 'Stormwater Management',
  },
  sewers: {
    name: 'Hamilton County Commissioners, for the sewer district',
    role: 'Three elected members who approve the sewer district’s budget and set sewer rates. The people who run it work for the City. To report a backup, call 513-352-4900.',
    when: 'Public comment is usually on Thursdays, 10:00 AM.',
    url: 'https://www.hamiltoncountyohio.gov/government/county_commissioners/commissioners_meetings.php',
    urlLabel: 'Commissioners’ meetings',
  },
  stateRent: {
    name: 'Ohio General Assembly',
    role: 'State law bars Ohio cities from capping rents, so City Council can’t set a limit. It can shape what gets built and which buildings get help.',
    url: 'https://codes.ohio.gov/ohio-revised-code/section-5321.20',
    urlLabel: 'The law, section 5321.20',
  },
  court: {
    name: 'Hamilton County Municipal Court',
    role: 'Hears eviction cases. Its judges are elected to six-year terms.',
    url: 'https://hamiltoncountycourts.org/',
    urlLabel: 'Hamilton County Courts',
  },
  hud: {
    name: 'U.S. Department of Housing and Urban Development',
    role: 'Holds the contract with each building’s owner that keeps rents within reach. When it ends, an owner can choose not to renew.',
    url: 'https://www.hud.gov/hud-partners/multifamily',
    urlLabel: 'HUD Multifamily Housing',
  },
  metro: {
    name: 'Metro (SORTA) Board of Trustees',
    role: 'Governs Metro, which runs the buses. The County appoints 11 of the 16 trustees and the City appoints five.',
    when: 'Usually the fourth Tuesday of the month, at 9:00 AM or 6:00 PM, 525 Vine Street.',
    url: 'https://www.go-metro.com/about/sorta-board/meetings/',
    urlLabel: 'Metro board meetings',
  },
  parks: {
    name: 'Cincinnati Board of Park Commissioners',
    role: 'Five members with six-year terms. They manage the City’s parks.',
    when: 'Usually the third Thursday of the month, in the morning, 950 Eden Park Drive.',
    url: 'https://www.cincinnati-oh.gov/cincyparks/about/public-meetings/',
    urlLabel: 'Park Board meetings',
  },
  recreation: {
    name: 'Cincinnati Recreation Commission',
    role: 'Runs the City’s recreation centers, pools and ball fields.',
    url: 'https://www.cincinnati-oh.gov/crc/about/public-meetings/',
    urlLabel: 'Recreation Commission meetings',
  },
} satisfies Record<string, Decider>;

export type DeciderId = keyof typeof DECIDERS;

export function decider(id: DeciderId): Decider {
  return DECIDERS[id];
}
