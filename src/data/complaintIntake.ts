/**
 * How many complaints the Citizen Complaint Authority received in a year, and
 * how many it kept to investigate itself. Copied by hand from its 2024
 * Patterns Report (pages 2 and 3, read December 2026), because its data file
 * holds only the cases it investigated and closed.
 *
 * Look for a newer report each January (YEARLY_UPDATES.md): `kept`,
 * `sentToPolice` and `outside` must add up to `received`.
 *
 * Link to the page that lists the reports, never to that report itself: it
 * prints the names of people who complained.
 */
export const INTAKE = { year: 2024, received: 252, kept: 95, sentToPolice: 146, outside: 11 };

export const CCA_REPORTS_URL = 'https://www.cincinnati-oh.gov/ccia/special-reports/';
export const CCA_ANNUAL_URL = 'https://www.cincinnati-oh.gov/ccia/citizen-complaint-annual-reports/2023-annual-report/';
