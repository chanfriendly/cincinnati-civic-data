/**
 * The City's Private Lot Abatement Program (Cincinnati Open Data pk9w-99n6).
 *
 * Each record is a request about a privately owned lot: tall grass and
 * weeds, litter, dumping or trash. When the owner does not deal with it, City
 * crews clean the lot and bill the owner. The records say nothing about
 * landlords, tenants or the condition of buildings, so they are described in
 * those plain terms everywhere on the site, never as "blight" or "problem
 * properties".
 */

export const LOT_CLEANUP_PROGRAM = 'Private Lot Abatement Program';

/** Request types (sr_sub_type / enf_sub_type) in plain language. */
export const LOT_CLEANUP_LABEL: Record<string, string> = {
  'TLGR-PRV': 'Tall grass and weeds',
  'LITR-PRV': 'Litter',
  'DUMP-PVS': 'Illegal dumping',
  'TRASH-I': 'Trash',
  'TRASH-L': 'Trash',
  'SW ENCUM': 'Sidewalk blocked',
};

/** Plain-language name for a request type code; the code itself when unknown. */
export function lotCleanupLabel(code: string | null | undefined): string {
  if (!code) return 'Lot clean-up request';
  return LOT_CLEANUP_LABEL[code] ?? code;
}
