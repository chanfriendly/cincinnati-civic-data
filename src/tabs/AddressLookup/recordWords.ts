/**
 * The City's record types and case statuses in plain words. The files use the
 * inspectors' own labels ("CFD Annual Inspections and SRs", "COMPLNCE"). The
 * ones listed here cover nearly every record in the city (counted December
 * 2026); anything else is shown as the City wrote it.
 */

const KINDS: Record<string, string> = {
  // Code Enforcement (cncm-znd6)
  'Trash/Litter/Tall Grass Complaint': 'Complaint about trash, litter or tall grass',
  'Trash/Litter/Tall Grass Cleaning': 'Clean-up of trash, litter or tall grass',
  'Weed and Litter Complnt': 'Complaint about weeds or litter',
  'Code Enforcement - Buildings with Residences': 'Building code case, homes',
  'Code Enforcement - Commercial Buildings': 'Building code case, commercial building',
  'Code Enforcement - Building Construction': 'Building code case, construction',
  'Building Code Enforcemnt': 'Building code case',
  'Legacy Code Enforcement': 'Building code case',
  'Legacy Code Enforcement - Building Construction': 'Building code case, construction',
  'Neighborhood Code Enforcement Program': 'Neighborhood code enforcement program',
  'Neighborhood Code Enforcement Program (Legacy)': 'Neighborhood code enforcement program',
  'Code Enforcement Response Team': 'Code enforcement response team',
  'Abandoned Vehicle Code Enforcement': 'Abandoned vehicle',
  'Zoning Code Enforcement': 'Zoning case',
  'Zoning Code Enforcement - Residential Uses': 'Zoning case, homes',
  'Zoning Code Enforcement - Commercial Uses': 'Zoning case, business',
  'Code Enforcement - Barricading Buildings': 'Boarding up a building',
  'Code Enforcement - Demolitions': 'Demolition',
  'Code Enforcement - Lead Paint': 'Lead paint',
  'Code Enforcement - Graffiti': 'Graffiti',
  'FEMA Damage Assessments': 'FEMA damage assessment',
  'Water Quality Nuisance Complaint': 'Complaint about water quality',
  'Litter Amnesty Program': 'Litter amnesty program',
  // Inspections and Certificates (ivda-umw7)
  'CFD Annual Inspections and SRs': 'Fire Department inspection',
  'Dept. of Community Dev.- Survey Inspection': 'Community Development survey',
  'Earthwork Pmt Inspection': 'Earthwork permit inspection',
  'Earthwork Investigation': 'Earthwork investigation',
  'Swimming Pool SPA INSP': 'Swimming pool or spa inspection',
  'Swimming Pools and Spas - Complaints': 'Complaint about a pool or spa',
  'Household Sewage Disposal - Routine Inspection': 'Household sewage system, routine inspection',
  'Elevator Certificate': 'Elevator certificate',
  'Elevator Safety Test': 'Elevator safety test',
  'Elevator Inspection': 'Elevator inspection',
  'Building Facade and Fire Escape Inspections': 'Facade and fire escape inspection',
  'Certificate of Inspection': 'Certificate of inspection',
  'Certificate of Inspection - Daycare': 'Certificate of inspection, day care',
  'Relocation Assistance (DSS) Survey Inspection': 'Relocation assistance survey',
  'Residential Rental Program - Unit Inspections': 'Rental inspection program, one home',
  'Residential Rental Program - Inspections': 'Rental inspection program',
  'Rooming House Annual Inspection': 'Rooming house, yearly inspection',
  'Vacant Bldg Maint License - Annual Inspection': 'Vacant building license, yearly inspection',
  'Electrical Survey (IBI)': 'Electrical survey',
  'Nursing Home Inspection': 'Nursing home inspection',
};

export const kindOfRecord = (city: string | undefined, otherwise: string): string =>
  (city ? KINDS[city.trim()] ?? city.trim() : otherwise);

const STATUSES: Record<string, string> = {
  'closed - no violation': 'Closed, no violation found',
  'closed - no violations found': 'Closed, no violation found',
  'close-no': 'Closed, no violation found',
  'abated by the owner': 'Fixed by the owner',
  abated: 'Fixed by the owner',
  'abated by owner prior to referral for cleaning': 'Fixed by the owner before the City sent a crew',
  'abated by owner after referral for cleaning': 'Fixed by the owner after the City called in a crew',
  'cleaned by dept of public services': 'Cleaned by the City',
  'cleaning costs received from crew': 'Cleaned by the City',
  'owner billed': 'Cleaned, and the owner billed',
  'property owner billed for cleaning': 'Cleaned, and the owner billed',
  'costs have been assessed on tax bill': 'City’s costs added to the tax bill',
  'preparing ordinance to assess costs on tax bill': 'City’s costs being added to the tax bill',
  'demolition cost tax assessed': 'Demolition cost added to the tax bill',
  'costs cannot be collected': 'City’s costs can’t be collected',
  'duplicate case': 'Closed, a repeat of another case',
  'closed - duplicate complaint': 'Closed, a repeat of another case',
  dupcomp: 'Closed, a repeat of another case',
  complnce: 'Closed, now meets the code',
  'closed - in compliance': 'Closed, now meets the code',
  reissue: 'Closed, orders reissued',
  'closed - orders reissued': 'Closed, orders reissued',
  'closed - re-issue': 'Closed, orders reissued',
  'case reissued': 'Closed, orders reissued',
  'closed - transferred to another agency': 'Closed, passed to another agency',
  'closed - end of year or growing season': 'Closed at the end of the season',
  'closed - already in abandoned property program': 'Closed, already in the City’s abandoned property program',
  'refer to abandoned property program': 'Sent to the City’s abandoned property program',
  'refer to sanitation': 'Sent to the City’s trash crews',
  tow: 'Referred for towing',
  'referred for towing to impound lot': 'Referred for towing',
  notice: 'Notice sent',
  'final notice': 'Final notice sent',
  'orders issued': 'Orders sent to the owner',
  'intake - new case': 'New case',
  'case voided': 'Canceled',
};

/** Where a case stands. Codes nobody outside the department could read fall back to open or closed. */
export function caseStatus(city: string | undefined, statusClass: string | undefined): string {
  const said = (city ?? '').trim();
  const plain = STATUSES[said.toLowerCase()];
  if (plain) return plain;
  if (said && !/^[A-Z][A-Z -]+$/.test(said)) return said.replace(/ - /g, ', ');
  return statusClass === 'OPEN' ? 'Open' : statusClass === 'CLOS' ? 'Closed' : 'Not stated';
}
