/**
 * Community councils' meeting details, read live from the City's directory.
 * Officers' names and phone numbers are volunteers' personal details, so they
 * are left in the directory and not repeated on this site.
 */

import { COUNCILS_BY_NEIGHBORHOOD } from '../../data/communityCouncils';
import { fetchSODA } from '../../utils/api';
import { useLoad } from '../../utils/useLoad';

interface Row {
  council: string;
  meeting_place?: string;
  meeting_address?: string;
  meeting_date?: string;
  meeting_time?: string;
  /** "Except July/August" and the like. */
  notes?: string;
  website?: string;
  email?: string;
  email_2?: string;
}

export interface CommunityCouncil {
  name: string;
  inactive: boolean;
  /** "2nd Tuesday, 7:30 p.m., at Ebersole Community Center" */
  meets: string | null;
  note: string | null;
  site: string | null;
  email: string | null;
}

/** What the City typed, without its asterisks (they point at the note, which we show). */
const known = (v: string | undefined) => {
  const t = (v ?? '').replace(/\*/g, '').trim();
  return t && !/^(n\/a|inactive|none|tbd)$/i.test(t) ? t : null;
};

function read(row: Row): CommunityCouncil {
  const when = [known(row.meeting_date), known(row.meeting_time)].filter(Boolean).join(', ');
  const where = [known(row.meeting_place), known(row.meeting_address)].filter(Boolean).join(', ');
  const site = known(row.website);
  return {
    name: row.council.replace(/\*$/, ''),
    inactive: /^inactive$/i.test((row.meeting_place ?? '').trim()),
    meets: when ? when + (where && `, at ${where}`) : null,
    note: known(row.notes)?.replace(/\.$/, '') ?? null,
    site: site && (/^https?:\/\//i.test(site) ? site : `https://${site}`),
    email: known(row.email_2) ?? known(row.email),
  };
}

/** The community councils for some neighborhoods, in order; null while asking. */
export function useCouncils(keys: string[]): { councils: CommunityCouncil[] | null; names: string[]; failed: boolean } {
  const names = [...new Set(keys.flatMap((k) => COUNCILS_BY_NEIGHBORHOOD[k] ?? []))];
  const { data, error } = useLoad(`councils:${names.join()}`, async () => {
    const quoted = names.map((n) => `'${n.replace(/'/g, "''")}'`).join(',');
    const { data: rows } = await fetchSODA<Row>('h68y-9f7w', { $where: `council in (${quoted})`, $limit: 60 });
    return names.flatMap((n) => { const row = rows.find((r) => r.council === n); return row ? [read(row)] : []; });
  }, names.length > 0);
  return { councils: data, names: names.map((n) => n.replace(/\*$/, '')), failed: !!error };
}
