/**
 * "Tell us if we're wrong": the site's own Google Form, with the first page
 * already filled in. Contact details are never filled in; giving them is up to
 * the person. The entry numbers come from the form's "Get pre-filled link".
 */

const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSeWk5gPmXvYXi2EnqkedQ8sNAxJMw69V5speLeuM2kVsEUUEw/viewform';

/** The short address of the same form, for places with nothing to fill in. */
export const CORRECTION_FORM = 'https://forms.gle/sMHyvc4Hu8FMwARE8';

interface Correction {
  /** The neighborhood or part of the site: "Avondale, typical rent" */
  about: string;
  /** What the site says now. */
  says?: string;
  source?: string;
}

export function correctionLink({ about, says, source }: Correction): string {
  const q = new URLSearchParams({
    usp: 'pp_url',
    'entry.676640213': 'Data Error',
    'entry.215851501': about,
  });
  if (says) q.set('entry.878095103', `The site says: “${says}”\n\nWhat I know: `);
  if (source) q.set('entry.605964329', source);
  return `${FORM}?${q}`;
}
