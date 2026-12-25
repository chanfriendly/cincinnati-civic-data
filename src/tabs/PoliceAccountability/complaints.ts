/**
 * Complaints about police officers that the Citizen Complaint Authority (CCA)
 * investigated and closed (Cincinnati Open Data ii65-eyg6).
 *
 * One row is one allegation against one officer from one complainant, so a case
 * can have many rows; cases are distinct unique_case_number values. The whole
 * file is small (about 31 KB sent), so it is read once and counted here.
 *
 * Dates are plain days written as midnight UTC. Read them as written: turning
 * them into Cincinnati time moves every one a day earlier.
 *
 * The file holds only what CCA took on itself and finished: in 2024 it kept 95
 * of the 252 complaints it received (data/complaintIntake.ts).
 */

import { fetchSODA } from '../../utils/api';

const UID = 'ii65-eyg6';
export const FIRST_YEAR = 2017;

export type Finding = 'SUSTAINED' | 'NOT SUSTAINED' | 'EXONERATED' | 'UNFOUNDED' | 'NONE';

/** What each finding means: CCA's 2023 annual report, page 21, and 2024 patterns report, in plainer words. Don't add "lawful" or "proved": they use neither. */
export const FINDINGS: Array<{ key: Finding; label: string; more: string }> = [
  { key: 'SUSTAINED', label: 'Upheld', more: 'Enough evidence that it happened and that the officer’s actions were improper. The Authority’s word is “sustained”.' },
  { key: 'NOT SUSTAINED', label: 'Not sustained', more: 'Not enough facts to decide.' },
  { key: 'EXONERATED', label: 'Exonerated', more: 'It happened, but didn’t break police policy, procedure or training.' },
  { key: 'UNFOUNDED', label: 'Unfounded', more: 'No facts showed that it happened.' },
  { key: 'NONE', label: 'No finding', more: 'Blank in the file, or marked “not applicable”.' },
];

export interface Allegation {
  case: string;
  kind: string;
  finding: Finding;
  /** Whether the City Manager agreed with the finding, if the file says. */
  manager: 'AGREE' | 'AGREE IN PART' | 'DISAGREE' | null;
  serious: string | null;
  /** The day CCA got the complaint, and the day its investigator's report was done. */
  got: string;
  done: string | null;
}

/** CCA words the same allegation in about a hundred ways. These are the groups a resident would know. Order matters. */
function kindOf(description: string | undefined): string {
  const d = (description ?? '').toUpperCase();
  if (/^(IMP(ROPER)? )?PROC|PROCEDU/.test(d)) return 'Procedure';
  if (/DEATH IN CUSTODY/.test(d)) return 'Death in custody';
  if (/FORCE|FIREARM|DISCHARGE|CANINE BITE/.test(d)) return 'Use of force';
  if (/SEARCH|ENTRY|FRISK/.test(d)) return 'Search or entry';
  if (/STOP|SEIZURE|DETENTION|ARREST/.test(d)) return 'Stop, detention or arrest';
  if (/DISCOURTESY|VERBAL/.test(d)) return 'Discourtesy';
  if (/DISCRIMINATION/.test(d)) return 'Discrimination';
  if (/HARASSMENT/.test(d)) return 'Harassment';
  if (/LACK OF SERVICE/.test(d)) return 'Lack of service';
  return 'Other misconduct';
}

export const KIND_MORE: Record<string, string> = {
  'Procedure': 'Such as a body camera switched on late, or no contact card',
  'Use of force': 'Including pointing or firing a gun',
};

/** CCA's most serious cases, in plain words. */
export const SERIOUS: Record<string, string> = {
  'SHOTS FIRED': 'An officer fired shots',
  'SHOTS FIRED - DEATH': 'An officer fired shots and a person died',
  'DEATH IN CUSTODY': 'A death in custody',
  'SHOTS FIRED - DOG': 'An officer fired at a dog',
  'K9 - BITE': 'A police dog bit someone',
};

interface Raw {
  unique_case_number: string; allegation_description?: string; allegation_finding?: string;
  city_manager_disposition?: string; case_severity_category?: string; cca_recieved_date?: string; case_completion_date?: string;
}

export async function loadComplaints(): Promise<Allegation[]> {
  const { data } = await fetchSODA<Raw>(UID, {
    $select: 'unique_case_number, allegation_description, allegation_finding, city_manager_disposition, case_severity_category, cca_recieved_date, case_completion_date',
    $limit: 50000,
  });
  return data.flatMap((r): Allegation[] => {
    const got = r.cca_recieved_date?.slice(0, 10);
    if (!got || !r.unique_case_number) return [];
    const finding = FINDINGS.find((f) => f.key === r.allegation_finding?.toUpperCase())?.key ?? 'NONE';
    const manager = r.city_manager_disposition as Allegation['manager'] | undefined;
    const serious = r.case_severity_category && r.case_severity_category !== 'REGULAR' ? r.case_severity_category : null;
    return [{ case: r.unique_case_number, kind: kindOf(r.allegation_description), finding, manager: manager ?? null, serious, got, done: r.case_completion_date?.slice(0, 10) ?? null }];
  });
}

export const casesIn = (rows: Allegation[]) => new Set(rows.map((r) => r.case)).size;

export interface Pace { cases: number; medianDays: number; /** Percent finished within CCA's own goal. */ onTime: number }

/** The Authority's goal for finishing an investigation (2023 annual report, page 20). */
export const GOAL_DAYS = 90;

/** How long the investigations took, from getting the complaint to the investigator's last report. */
export function paceOf(rows: Allegation[]): Pace | null {
  const cases = new Map<string, { got: string; done: string }>();
  for (const r of rows) {
    if (!r.done) continue;
    const c = cases.get(r.case);
    if (!c || r.done > c.done) cases.set(r.case, { got: r.got, done: r.done });
  }
  const days = [...cases.values()].map((c) => (Date.parse(c.done) - Date.parse(c.got)) / 86_400_000).filter((d) => d >= 0).sort((a, b) => a - b);
  if (days.length === 0) return null;
  const mid = days.length / 2;
  return {
    cases: days.length,
    medianDays: days.length % 2 ? days[Math.floor(mid)] : (days[mid - 1] + days[mid]) / 2,
    onTime: (100 * days.filter((d) => d <= GOAL_DAYS).length) / days.length,
  };
}
