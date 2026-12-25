/**
 * Shared wording for Greater Cincinnati Water Works lead service line records,
 * so the lead page and the address page describe a record the same way.
 *
 * Records come from Cincinnati Open Data b4xq-u3su, "GCWW Private-Side
 * One-off Lead Service Line Replacement": a list of the program's work, not an
 * inventory of every service line in the city.
 */

import type { LeadReplacementRecord } from './api';

export const GCWW_MAP_URL = 'https://gcww.maps.arcgis.com/apps/webappviewer/index.html?id=0a170c268c694e46a8a4e394630df0bd';
export const GCWW_CONTACT_URL = 'https://www.cincinnati-oh.gov/water/contact-us/';
/** The Water Works' lead line, 513-651-LEAD (checked December 24, 2026, https://la.mygcww.org/). */
export const LEAD_PHONE = '513-651-5323';
export const LEAD_PHONE_WORDS = '513-651-LEAD (5323)';

const upper = (s: string | undefined) => (s ?? '').toUpperCase();
const isLead = (code: string | undefined) => ['PB', 'LDNR'].includes(upper(code));

/** Plain name for a material code (PB, CU, GS…). */
export function materialLabel(code: string | undefined): string {
  const c = upper(code);
  if (c === 'PB' || c === 'LDNR') return 'Lead';
  if (c === 'CU') return 'Copper';
  if (c === 'BR') return 'Brass';
  if (c === 'GS' || c === 'GI') return 'Galvanized steel';
  if (c === 'DI') return 'Ductile iron';
  if (c === 'CI') return 'Cast iron';
  return 'Not stated';
}

/** The day the work was done. Dates before the program's first replacement, in 2018, are errors. */
function doneOn(r: LeadReplacementRecord): Date | null {
  const day = (r.replacement_date ?? r.privatereplacedate ?? '').slice(0, 10);
  return Number(day.slice(0, 4)) >= 2018 ? new Date(`${day}T12:00:00`) : null;
}
const month = (d: Date) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

/** Where a record stands, in a few words for a table. */
export function statusLabel(r: LeadReplacementRecord): string {
  const s = (r.status ?? '').toLowerCase();
  const done = doneOn(r);
  if (s === 'complete') return done ? `Replaced, ${month(done)}` : 'Replaced';
  if (s === 'notice to proceed sent') return 'Scheduled, contractor told to start';
  if (s === 'owner accepted') return 'Owner said yes, waiting for the work';
  if (s === 'pending quote') return 'Waiting for a contractor’s price';
  if (s === 'pending owner acceptance') return 'Waiting for the owner’s answer';
  if (s === 'do not replace') return isLead(r.privatematerialtype) ? 'Still lead, marked “do not replace”' : 'Nothing to replace';
  return r.status ?? 'Not stated';
}

/** The same thing as a sentence that answers "Is the water pipe lead?" */
export function inWords(r: LeadReplacementRecord): string {
  const s = (r.status ?? '').toLowerCase();
  const lead = isLead(r.privatematerialtype);
  const done = doneOn(r);
  if (s === 'complete') {
    // Some finished records were never updated and still give the old material.
    if (lead) return 'The Water Works’ record says the work here is done, but it still lists the owner’s side as lead. Call them to find out which is right.';
    const side = r.replacement === 'Full' ? 'Both sides of the pipe' : r.replacement === 'Public Only' ? 'The City’s side of the pipe' : 'The owner’s side of the pipe';
    return `${side} ${r.replacement === 'Full' ? 'were' : 'was'} replaced${done ? ` in ${month(done)}` : ''}, according to the Water Works.`;
  }
  if (s === 'do not replace') {
    return lead
      ? 'Yes, according to the Water Works: the owner’s side is recorded as lead and marked “do not replace”. The record doesn’t say why.'
      : `The owner’s side isn’t lead, according to the Water Works${r.privatematerialtype ? `: it’s recorded as ${materialLabel(r.privatematerialtype).toLowerCase()}` : ''}.`;
  }
  const stage: Record<string, string> = {
    'notice to proceed sent': 'The replacement has been scheduled.',
    'owner accepted': 'The owner has agreed to a replacement, and the work hasn’t been done yet.',
    'pending quote': 'The program is waiting for a contractor’s price to replace it.',
    'pending owner acceptance': 'The program has offered to replace it and is waiting for the owner’s answer.',
  };
  if (lead && stage[s]) return `Yes, according to the Water Works: the owner’s side is recorded as lead. ${stage[s]}`;
  if (stage[s]) return `The Water Works has a replacement under way here. ${stage[s]}`;
  return 'The Water Works has a record for this address that doesn’t say whether the pipe is lead.';
}
