/**
 * Tax breaks on homes approved under the 2023 rules, copied by hand from the
 * City's dashboard. The file it offers for download (tkp7-yf64) runs months
 * behind: on December 25, 2026 it had 266 of these 377.
 *
 * To update, each January: open the dashboard, scroll to "Residential Tax
 * Abatements Measures" and its first part, "Ord. 106-2023", and set the first
 * date to 1/1/2023. Copy the number of abatements. Then click Lift, Expand and
 * Sustain in turn and copy "Remodel" and "New" from "By Construction Type".
 *
 * A few approvals are both kinds of work, so the kinds add up to a little more
 * than the total. "Addition" is left out because those are all remodels too.
 */

export const BREAK_DASHBOARD_URL = 'https://insights.cincinnati-oh.gov/stories/s/Residential-Tax-Abatements/cuv8-2swb/';

export const BREAK_DASHBOARD = {
  /** The newest approval on it when it was copied. */
  through: '2026-12-16',
  approved: 377,
  fixedUp: { Lift: 141, Expand: 106, Sustain: 47 },
  newHouse: { Lift: 60, Expand: 19, Sustain: 6 },
  /** The most new houses approved in one neighborhood in one month, because a single project can move these shares. */
  burst: { houses: 18, place: 'Walnut Hills', month: 'December 2026' },
};
