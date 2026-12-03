/**
 * Shared wording for Greater Cincinnati Water Works (GCWW) lead service line
 * records, used by the Lead Safety tab and Address Lookup so a record is
 * described the same way in both places.
 *
 * Records come from Cincinnati Open Data b4xq-u3su, "GCWW Private-Side
 * One-off Lead Service Line Replacement": program records, not an inventory
 * of every service line in the city.
 */

import { C } from '../components/ui/DesignAtoms';
import type { LeadReplacementRecord } from './api';

export const GCWW_MAP_URL = 'https://gcww.maps.arcgis.com/apps/webappviewer/index.html?id=0a170c268c694e46a8a4e394630df0bd';
export const GCWW_CONTACT_URL = 'https://www.cincinnati-oh.gov/water/contact-us/';
export const GCWW_PHONE = '513-591-7700';
export const LEAD_DATASET_UID = 'b4xq-u3su';

/** Plain name for a GCWW material code (PB, CU, GS…). */
export function materialLabel(code: string | undefined): string {
  const c = (code ?? '').toUpperCase();
  if (c === 'PB') return 'Lead';
  if (c === 'LDNR') return 'Lead (marked do not replace)';
  if (c === 'CU') return 'Copper';
  if (c === 'BR') return 'Brass';
  if (c === 'GS' || c === 'GI') return 'Galvanized steel';
  if (c === 'DI') return 'Ductile iron';
  if (c === 'CI') return 'Cast iron';
  if (!c || c === 'NULL' || c === 'UN' || c === 'UNK') return 'Unknown';
  return code ?? 'Unknown';
}

/** Where a record stands, in plain words. */
export function statusLabel(r: LeadReplacementRecord): string {
  const s = (r.status ?? '').toLowerCase();
  const date = (r.replacement_date ?? r.privatereplacedate ?? '').slice(0, 10);
  if (s === 'complete') return date && Number(date.slice(0, 4)) >= 2018 ? `Replaced (${date})` : 'Replaced';
  if (s === 'notice to proceed sent') return 'Scheduled — contractor notified';
  if (s === 'owner accepted') return 'Owner accepted — awaiting work';
  if (s === 'pending quote') return 'Waiting on a contractor quote';
  if (s === 'pending owner acceptance') return "Waiting on the owner's answer";
  if (s === 'do not replace') {
    const m = (r.privatematerialtype ?? '').toUpperCase();
    return m === 'PB' || m === 'LDNR' ? 'Not replaced — still recorded as lead' : 'No replacement needed';
  }
  return r.status ?? 'Unknown';
}

/** Background and text colour for a record card. */
export function recordTone(r: LeadReplacementRecord): { bg: string; fg: string } {
  const s = (r.status ?? '').toLowerCase();
  const m = (r.privatematerialtype ?? '').toUpperCase();
  if (s === 'complete') return { bg: C.hillLight, fg: C.hill };
  if (m === 'PB' || m === 'LDNR') return { bg: C.brickLight, fg: C.brick };
  return { bg: C.limestone, fg: C.muted };
}

/** "Both sides", "Public side only" or "Private side" for the replacement field. */
export function scopeLabel(replacement: string | undefined): string | null {
  if (!replacement) return null;
  if (replacement === 'Full') return 'Both sides';
  if (replacement === 'Public Only') return 'Public side only';
  return 'Private side';
}
