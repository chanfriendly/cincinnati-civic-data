/**
 * Early deaths in Avondale and Hyde Park, for the end of the life expectancy story.
 *
 * Copied by hand from the Cincinnati Health Department's dashboard, "Premature
 * Death in Cincinnati Neighborhoods": choose a neighborhood, and read the count
 * beside each cause. The department calls a death premature when it comes before
 * the city's own life expectancy, in the mid-70s. The last three years aren't
 * final. YEARLY_UPDATES.md (May) says how to copy the next year.
 *
 * Easy to get wrong here:
 * - Don't use the dashboard's "excess years of life lost". It adds up only the
 *   neighborhoods and years that did worse than the city, so chance alone gives a
 *   small neighborhood some. It can't say what share of a gap has which cause.
 * - A count under 10 is hidden. Write "fewer than 10" and draw nothing.
 * - The list isn't every cause. Kidney disease took 62 people in Avondale, and we
 *   couldn't find Hyde Park's count.
 */

export const DASHBOARD = 'https://www.cincinnati-oh.gov/health/public-health-hot-topics/life-expectancy/';
export const FROM = 2010, TO = 2025, COPIED = 'December 2026';

export const EARLY = { avondale: 1439, hydepark: 348 };
/** Residents under 75, from the 2016 through 2020 American Community Survey (table B01001) and our split of tracts into neighborhoods. */
export const UNDER_75 = { avondale: 12290, hydepark: 12925 };
/** Early deaths there would have been for every one in Hyde Park if only the residents' ages differed, at the country's death rates by age. */
export const BY_AGE_ALONE = 1.14;

/** The causes that took the most people in Avondale, among those we have for both. `null` is fewer than 10. */
export const CAUSES: Array<{ name: string; avondale: number; hydepark: number | null }> = [
  { name: 'Cancer', avondale: 319, hydepark: 124 },
  { name: 'Heart disease', avondale: 293, hydepark: 57 },
  { name: 'Drug overdose', avondale: 128, hydepark: 25 },
  { name: 'Stroke', avondale: 124, hydepark: 13 },
  { name: 'Homicide', avondale: 73, hydepark: null },
  { name: 'Lung disease', avondale: 67, hydepark: 16 },
  { name: 'Diabetes', avondale: 65, hydepark: null },
];

const apart = (names: string[]) => CAUSES.filter((c) => names.includes(c.name)).reduce((n, c) => n + c.avondale - (c.hydepark ?? 0), 0);
/** How much of the difference between the two is cancer, heart disease and stroke, in percent. */
export const ILLNESS_SHARE = (apart(['Cancer', 'Heart disease', 'Stroke']) / (EARLY.avondale - EARLY.hydepark)) * 100;
export const HOMICIDE = CAUSES.find((c) => c.name === 'Homicide')!.avondale;
