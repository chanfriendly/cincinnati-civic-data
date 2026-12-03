/**
 * ComplaintsSection — complaints about police officers that the Citizen
 * Complaint Authority (CCA) investigated and closed, and what CCA found.
 *
 * Source: CCA Closed Complaints (Cincinnati Open Data ii65-eyg6). One row is
 * one allegation against one officer from one complainant, so a single case
 * can have many rows; cases are distinct unique_case_number values. Only
 * closed cases are published, so recent years are incomplete until open
 * investigations close. Dates are fixed timestamps, so years are taken after
 * converting to local time (to_floating_timestamp).
 *
 * CCA labels the same kind of allegation in several ways ("EXCESSIVE FORCE",
 * "USE OF FORCE (TASER)", "EXCESSIVE FORCE (PHYSICAL)"); allegationGroup()
 * folds the 100-odd labels into the groups residents would recognise.
 */

import { useMemo, useState } from 'react';
import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { num } from '../../utils/soql';
import {
  CURRENT_YEAR, yearsSince, pct, fmtPct, fmtTimestamp,
  YearSelect, Tile, YearColumns, Notes,
} from './shared';

const UID = 'ii65-eyg6';
const FIRST_YEAR = 2017;
const RECEIVED = "to_floating_timestamp(cca_recieved_date, 'America/New_York')";

const FINDINGS = [
  { key: 'SUSTAINED', label: 'Sustained', color: C.brick, def: 'the evidence showed the officer broke policy' },
  { key: 'NOT SUSTAINED', label: 'Not sustained', color: C.ochre, def: 'not enough evidence to prove or disprove it' },
  { key: 'EXONERATED', label: 'Exonerated', color: C.river, def: 'it happened, but was lawful and within policy' },
  { key: 'UNFOUNDED', label: 'Unfounded', color: '#9fb7b9', def: 'the evidence showed it did not happen' },
  { key: 'NONE', label: 'No finding', color: C.rule, def: 'blank or marked "not applicable" in the data' },
] as const;
type FindingKey = typeof FINDINGS[number]['key'];

function findingKey(f: string | undefined): FindingKey {
  const k = (f ?? '').toUpperCase();
  return (FINDINGS.find((x) => x.key === k)?.key ?? 'NONE') as FindingKey;
}

/** One of a dozen plain groups for CCA's allegation labels. Order matters. */
function allegationGroup(desc: string | undefined): string {
  const d = (desc ?? '').toUpperCase();
  if (/^(IMP(ROPER)? )?PROC|PROCEDU/.test(d)) return 'Procedure (incl. body cameras, contact cards)';
  if (/DEATH IN CUSTODY/.test(d)) return 'Death in custody';
  if (/FORCE|FIREARM|DISCHARGE|CANINE BITE/.test(d)) return 'Use of force (incl. pointing or firing a gun)';
  if (/SEARCH|ENTRY|FRISK/.test(d)) return 'Search or entry';
  if (/STOP|SEIZURE|DETENTION|ARREST/.test(d)) return 'Stop, detention or arrest';
  if (/DISCOURTESY|VERBAL/.test(d)) return 'Discourtesy';
  if (/DISCRIMINATION/.test(d)) return 'Discrimination';
  if (/HARASSMENT/.test(d)) return 'Harassment';
  if (/LACK OF SERVICE/.test(d)) return 'Lack of service';
  return 'Other misconduct';
}

/** Plain labels for CCA's case severity categories. */
const SERIOUS: Record<string, string> = {
  'SHOTS FIRED': 'officer fired shots',
  'SHOTS FIRED - DEATH': 'officer fired shots and a person died',
  'DEATH IN CUSTODY': 'death in custody',
  'SHOTS FIRED - DOG': 'officer fired at a dog',
  'K9 - BITE': 'police dog bite',
};

interface YearRow { y?: string; cases?: string; allegations?: string; sus?: string }
interface DetailRow { a?: string; f?: string; n?: string }
interface SevRow { c?: string; n?: string }

export default function ComplaintsSection() {
  const [year, setYear] = useState(0); // 0 = all years
  const periodWhere = year
    ? `cca_recieved_date >= '${year}-01-01T00:00:00' AND cca_recieved_date < '${year + 1}-01-01T00:00:00'`
    : undefined;

  const trend = useSODA<YearRow>(UID, {
    $select: `date_extract_y(${RECEIVED}) as y, count(distinct unique_case_number) as cases, count(*) as allegations, sum(case(allegation_finding='SUSTAINED',1,true,0)) as sus`,
    $group: 'y',
    $order: 'y',
    $limit: 50,
  });
  const latest = useSODA<{ mx?: string }>(UID, { $select: 'max(cca_recieved_date) as mx' });
  const detail = useSODA<DetailRow>(UID, {
    $select: 'allegation_description as a, allegation_finding as f, count(*) as n',
    ...(periodWhere ? { $where: periodWhere } : {}),
    $group: 'a, f',
    $limit: 5000,
  });
  const serious = useSODA<SevRow>(UID, {
    $select: 'case_severity_category as c, count(distinct unique_case_number) as n',
    $where: `case_severity_category != 'REGULAR'${periodWhere ? ` AND ${periodWhere}` : ''}`,
    $group: 'c',
    $order: 'n DESC',
    $limit: 20,
  });

  const years = useMemo(
    () => trend.data.map((r) => ({ year: num(r.y), value: num(r.cases) })).filter((r) => r.year >= FIRST_YEAR),
    [trend.data],
  );
  const cases = year
    ? num(trend.data.find((r) => num(r.y) === year)?.cases)
    : trend.data.reduce((s, r) => s + num(r.cases), 0);

  const { findings, groups, allegations } = useMemo(() => {
    const f = new Map<FindingKey, number>();
    const g = new Map<string, { n: number; sus: number }>();
    let total = 0;
    for (const r of detail.data) {
      const n = num(r.n);
      total += n;
      const k = findingKey(r.f);
      f.set(k, (f.get(k) ?? 0) + n);
      const name = allegationGroup(r.a);
      const cur = g.get(name) ?? { n: 0, sus: 0 };
      cur.n += n;
      if (k === 'SUSTAINED') cur.sus += n;
      g.set(name, cur);
    }
    return {
      allegations: total,
      findings: FINDINGS.map((x) => ({ ...x, n: f.get(x.key) ?? 0 })),
      groups: [...g.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.n - a.n),
    };
  }, [detail.data]);

  const sustained = findings.find((x) => x.key === 'SUSTAINED')?.n ?? 0;
  const seriousItems = serious.data.filter((r) => r.c && num(r.n) > 0);
  const latestDay = fmtTimestamp(latest.data[0]?.mx);
  const period = year ? `received in ${year}` : `received ${FIRST_YEAR}–${CURRENT_YEAR}`;

  return (
    <div className="space-y-5">
      <YearSelect id="cca-year" label="Complaints received" years={yearsSince(FIRST_YEAR)} value={year}
        onChange={setYear} allLabel={`All years (${FIRST_YEAR}–${CURRENT_YEAR})`} />

      <DataCard title="Complaints investigated by the Citizen Complaint Authority"
        loading={detail.loading || trend.loading} error={detail.error || trend.error}>
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Tile label="Closed cases" value={cases.toLocaleString()} note={period} />
            <Tile label="Allegations" value={allegations.toLocaleString()} note="against individual officers" />
            <Tile label="Sustained" value={fmtPct(pct(sustained, allegations))}
              note={`${sustained.toLocaleString()} allegations`} />
          </div>

          <div>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>What CCA found</div>
            <div className="flex h-3 rounded-sm overflow-hidden" role="img"
              aria-label={findings.map((x) => `${x.label} ${fmtPct(pct(x.n, allegations))}`).join(', ')}>
              {findings.map((x) => (
                <div key={x.key} style={{ width: `${pct(x.n, allegations)}%`, background: x.color }} />
              ))}
            </div>
            <ul className="mt-3 space-y-1 text-[12px]">
              {findings.map((x) => (
                <li key={x.key} className="flex items-baseline gap-2">
                  <span className="inline-block w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: x.color }} />
                  <span style={{ color: C.ink }}>
                    <strong>{x.label}</strong> {fmtPct(pct(x.n, allegations))}
                    <span style={{ color: C.muted }}> · {x.def}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <caption className="sr-only">Allegations by type and share sustained, {period}</caption>
              <thead>
                <tr style={{ borderBottom: `2px solid ${C.rule}` }}>
                  <th scope="col" className="text-left py-2 pr-3 font-semibold" style={{ color: C.ink }}>Allegation</th>
                  <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.ink }}>Allegations</th>
                  <th scope="col" className="text-right py-2 pl-2 font-semibold" style={{ color: C.ink }}>Sustained</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.name} style={{ borderBottom: `1px solid ${C.rule}` }}>
                    <th scope="row" className="text-left py-2 pr-3 font-medium" style={{ color: C.ink }}>{g.name}</th>
                    <td className="text-right py-2 px-2 tnum" style={{ color: C.ink }}>{g.n.toLocaleString()}</td>
                    <td className="text-right py-2 pl-2 tnum" style={{ color: C.ink }}>
                      {g.n >= 10 ? fmtPct(pct(g.sus, g.n)) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {seriousItems.length > 0 && (
            <p className="text-[12px] leading-relaxed" style={{ color: C.ink }}>
              CCA also investigates every police shooting and death in custody. Closed cases {period}:{' '}
              {seriousItems.map((r) => `${SERIOUS[r.c!] ?? r.c!.toLowerCase()}, ${num(r.n)}`).join('; ')}.
            </p>
          )}

          <Notes>
            <li>
              Only complaints CCA investigated and closed are published. Cases still under investigation are
              not included, so the most recent years will rise as cases close.
            </li>
            <li>
              One case can name several officers and several allegations; findings are counted per
              allegation. "Sustained" percentages are not shown for groups with fewer than 10 allegations.
            </li>
            <li>
              CCA's findings go to its board and then to the City Manager, who decides whether to accept
              them. A sustained finding is not itself a record of discipline.
            </li>
          </Notes>
        </div>
      </DataCard>

      <DataCard title="Closed cases by year received" loading={trend.loading} error={trend.error}>
        <div className="space-y-4">
          <YearColumns rows={years} color={C.river} selected={year || undefined} unit="closed cases" />
          <Notes>
            <li>Recent years are incomplete until open cases close.{latestDay && ` Latest complaint received in the data: ${latestDay}.`}</li>
          </Notes>
          <DataAttribution source="Citizen Complaint Authority Closed Complaints" uid={UID} />
        </div>
      </DataCard>
    </div>
  );
}
