/**
 * Use-of-force totals copied by hand from the City's CincyInsights dashboard.
 *
 * The downloadable file (7mnm-yh6m) has been unusable since 8 December 2026 and
 * never included race. The dashboard still shows both, but only as pictures of
 * tables, so no script can read them. Copy new totals each January
 * (YEARLY_UPDATES.md): each year's race counts must add up to `people`.
 */
export const FORCE_DASHBOARD_URL = 'https://insights.cincinnati-oh.gov/stories/s/Use-Of-Force/rvb3-v7gq/';

/** The day the totals were copied. The last year below is complete only up to here. */
export const FORCE_DASHBOARD_COPIED = '2026-12-22';

export interface ForceYear {
  year: number;
  /** Incidents: one police report each */
  incidents: number;
  /** People force was used on; an incident can involve more than one */
  people: number;
  black: number;
  white: number;
  hispanic: number;
  /** "Other, Unknown Or Not Listed" on the dashboard */
  other: number;
}

export const FORCE_DASHBOARD: ForceYear[] = [
  { year: 2020, incidents: 350, people: 357, black: 237, white: 69, hispanic: 4, other: 47 },
  { year: 2021, incidents: 319, people: 327, black: 232, white: 65, hispanic: 4, other: 26 },
  { year: 2022, incidents: 340, people: 352, black: 255, white: 77, hispanic: 3, other: 17 },
  { year: 2023, incidents: 469, people: 495, black: 364, white: 96, hispanic: 9, other: 26 },
  { year: 2024, incidents: 439, people: 466, black: 359, white: 72, hispanic: 8, other: 27 },
  { year: 2025, incidents: 482, people: 526, black: 418, white: 76, hispanic: 10, other: 22 },
  { year: 2026, incidents: 564, people: 631, black: 468, white: 105, hispanic: 8, other: 50 },
];
