/**
 * The City's file of Commercial Economic Incentives (m76i-p5p9), each deal once:
 * the file repeats a deal, value and all, on every parcel it covers.
 */

import { neighborhoodsForJointLabel } from '../../data/neighborhoods';
import { count } from '../../facts/words';
import { fetchSODA } from '../../utils/api';
import { num } from '../../utils/soql';

interface Row {
  project_no?: string;
  organization_legal_name?: string;
  project_name?: string;
  neighborhood?: string;
  community_council_neighborhood?: string;
  est_program_total_value?: string;
  program_type?: string;
  approved_by_city_council?: string;
}

/** One City incentive, once. */
export interface Incentive {
  id: string;
  org: string;
  project: string;
  kind: string;
  value: number;
  /** YYYY-MM-DD, or null when the City records no real date (1900). */
  approved: string | null;
  places: string[];
}

/** The City's program names, sorted into kinds a reader can use. */
export const KINDS: Array<{ label: string; programs: RegExp; means: string }> = [
  { label: 'Tax breaks on property', programs: /^(LEED )?CRA\b/, means: 'The owner pays less property tax for several years on the value that a project adds. The City calls this a Community Reinvestment Area abatement, or CRA. A LEED one asks for a certified green building.' },
  { label: 'Future taxes set aside for a project', programs: /TIF/, means: 'Tax increment financing, or TIF. As a site’s value grows, the extra property tax pays for public improvements there. It doesn’t go into the general budget.' },
  { label: 'Grants', programs: /GRANT|^HOME$|^CDBG/, means: 'Money that isn’t paid back. HOME and CDBG are federal programs that the City runs, and their money has to help people with lower incomes.' },
  { label: 'Credits for creating jobs', programs: /^JCTC\b/, means: 'A credit against City income tax for a company that creates a set number of jobs. The City calls it a Job Creation Tax Credit, or JCTC.' },
  { label: 'Loans', programs: /LOAN/, means: 'Paid back over time. We count them at their full amount.' },
  { label: 'City land sold or leased', programs: /SALE|LEASE/, means: 'Some of it for less than its appraised value. What the buyer owes in return depends on the deal.' },
];
export const OTHER = 'Another kind, several kinds or not given';

function kindOf(program: string): string {
  const p = program.toUpperCase();
  // A loan paid with federal HOME money is still a loan.
  if (/LOAN/.test(p)) return 'Loans';
  return KINDS.find((k) => k.programs.test(p))?.label ?? OTHER;
}

const isLabel = (s?: string): s is string => !!s && s.trim() !== '' && s.trim().toUpperCase() !== 'N/A';

export async function loadIncentives(): Promise<Incentive[]> {
  const { data } = await fetchSODA<Row>('m76i-p5p9', {
    $select: 'project_no, organization_legal_name, project_name, neighborhood, community_council_neighborhood, est_program_total_value, program_type, approved_by_city_council',
    $limit: 10000,
  });
  if (!data.length) throw new Error('The City’s file of incentives came back empty.');
  const byId = new Map<string, Incentive>();
  data.forEach((r, i) => {
    const id = r.project_no?.trim() || `row-${i}`;
    let inc = byId.get(id);
    if (!inc) {
      const approved = r.approved_by_city_council?.slice(0, 10) ?? null;
      inc = {
        id,
        org: (r.organization_legal_name ?? '').trim(),
        project: (r.project_name ?? '').trim(),
        kind: kindOf((r.program_type ?? '').trim()),
        value: num(r.est_program_total_value),
        approved: approved && Number(approved.slice(0, 4)) > 1900 ? approved : null,
        places: [],
      };
      byId.set(id, inc);
    }
    const label = isLabel(r.neighborhood) ? r.neighborhood : r.community_council_neighborhood;
    for (const nb of isLabel(label) ? neighborhoodsForJointLabel(label) : []) {
      if (!inc.places.includes(nb.key)) inc.places.push(nb.key);
    }
  });
  return [...byId.values()];
}

/** Spellings that differ only in case or punctuation, or add initials in parentheses, are one organization. */
export function orgKey(name: string): string {
  const initials = name.match(/\(([A-Za-z0-9]+)\)\s*$/);
  if (initials) return initials[1].toUpperCase();
  // Any other trailing note in parentheses ("OTR Holdings Inc. (3CDC affiliate)") is not part of the name.
  return name.replace(/\([^)]*\)\s*$/, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

const KEEP = /^(LLC|LLC\.|LP|LTD|LTD\.|INC|II|III|IV|OTR|USA|CDC|3CDC|\(3CDC\)|WHT|TMG|UC|DBA|LPA|PLL|HQ|LISC|CDF|VOA|WHRF|NEST|CMHA|TBD|KDI|UPS|PNC|GE|TQL|LCA|CBT|CWH|NHC|ODW|WCPO|CET|AIC|YWCA|YMCA|HGC|MLK|ERS|BRG)$/i;
/** Capital letters from the City's forms, made easier to read. Mixed case is left as written. */
export const calm = (s: string) => (s !== s.toUpperCase() ? s
  : s.split(' ').map((w) => (KEEP.test(w) || /\d/.test(w) ? w : w.toLowerCase().replace(/(^|[/(-])([a-z])/g, (_, before: string, l: string) => before + l.toUpperCase()))).join(' '));

/** "$61.6 million", "$250,000" */
export const money = (v: number) => (v >= 999_500 ? `$${(v / 1e6).toFixed(1)} million` : `$${count(Math.round(v / 1000) * 1000)}`);
