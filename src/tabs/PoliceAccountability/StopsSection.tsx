/**
 * StopsSection — who Cincinnati police stop and what happens next.
 *
 * Source: CPD Contact Cards (Cincinnati Open Data unm9-wj3w), which since mid-2026
 * combines the City's former traffic-stop and pedestrian-stop datasets.
 * Following the City's methodology notes:
 *   - each row is one person in one stop, so "person stops" counts a person
 *     once per stop (someone stopped twice counts twice), while distinct
 *     report numbers count stops;
 *   - a stop's recorded action (warning, citation, arrest) is not a charge,
 *     conviction or court outcome;
 *   - race is as recorded on the contact card.
 *
 * Coverage checks (Dec 2026): before 2020 about a third of records have no
 * action and ~40% no reason, so the detailed view starts in 2020; the
 * year-by-year count goes back to 2009 with that caveat. Hispanic or Latino is
 * recorded as a separate group only in 2009–2010 and from 2024. Officer race
 * is missing for most recent records, so it is not shown.
 *
 * Rates per 1,000 residents use the city's population by race from the ACS
 * 5-year estimates (see useCityPopulation). Residents are an imperfect
 * baseline for stops (drivers include commuters and visitors; stops follow
 * deployment), which the card says plainly.
 */

import { useMemo, useState } from 'react';
import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { num } from '../../utils/soql';
import {
  CURRENT_YEAR, yearsSince, yearWhere, yearNote, yearPhrase, throughToday, pct, fmtPct, fmtTimestamp,
  useCityPopulation, YearSelect, Tile, YearColumns, Notes, DataUnavailable, type CityPopulation,
} from './shared';

const UID = 'unm9-wj3w';
const FIRST_DETAIL_YEAR = 2020;
const MIN_GROUP = 200; // smallest group shown in the outcome and reason tables

interface YearRow { y?: string; stops?: string; people?: string }
interface RaceRow {
  subjectrace?: string;
  n?: string;
  arrest?: string; cite?: string; warn?: string; none?: string;
  r_traffic?: string; r_equip?: string; r_suspect?: string; r_offense?: string; r_other?: string;
}

const RACE_SELECT = [
  'subjectrace',
  'count(*) as n',
  "sum(case(primaryactiontaken like '%ARREST%',1,true,0)) as arrest",
  "sum(case(primaryactiontaken like 'CITATION%' AND primaryactiontaken not like '%ARREST%',1,true,0)) as cite",
  "sum(case(primaryactiontaken='WARNING',1,true,0)) as warn",
  "sum(case(primaryactiontaken='NONE',1,true,0)) as none",
  "sum(case(reasonsforstop like '%Traffic%',1,true,0)) as r_traffic",
  "sum(case(reasonsforstop like '%Equipment%',1,true,0)) as r_equip",
  "sum(case(reasonsforstop like '%Suspect Vehicle%' OR reasonsforstop like '%Stolen Vehicle%',1,true,0)) as r_suspect",
  "sum(case(reasonsforstop like '%Offense%',1,true,0)) as r_offense",
  "sum(case(reasonsforstop IS NULL OR reasonsforstop like '%Other%',1,true,0)) as r_other",
].join(', ');

type PopKey = keyof Pick<CityPopulation, 'black' | 'white' | 'hispanic' | 'asian'>;
const GROUPS: { value: string; label: string; pop: PopKey | null }[] = [
  { value: 'Black', label: 'Black', pop: 'black' },
  { value: 'White', label: 'White', pop: 'white' },
  { value: 'Hispanic', label: 'Hispanic or Latino', pop: 'hispanic' },
  { value: 'Asian', label: 'Asian', pop: 'asian' },
  { value: 'Other', label: 'Other, unknown or not recorded', pop: null },
];

const OUTCOMES = [
  { key: 'none', label: 'No action', color: '#9fb7b9' },
  { key: 'warn', label: 'Warning', color: C.river },
  { key: 'cite', label: 'Citation', color: C.ochre },
  { key: 'arrest', label: 'Arrest', color: C.brick },
  { key: 'other', label: 'Other or not recorded', color: C.rule },
] as const;

const REASONS = [
  { key: 'r_traffic', label: 'Traffic violation' },
  { key: 'r_equip', label: 'Equipment violation' },
  { key: 'r_suspect', label: 'Suspect or stolen vehicle' },
  { key: 'r_offense', label: 'Offense' },
  { key: 'r_other', label: 'Other or not listed' },
] as const;

interface Group {
  label: string;
  n: number;
  pop: number | null;
  rate: number | null;
  row: RaceRow;
}

export default function StopsSection() {
  const [year, setYear] = useState(CURRENT_YEAR - 1);
  const pop = useCityPopulation();

  const trend = useSODA<YearRow>(UID, {
    $select: 'date_extract_y(eventdate) as y, count(distinct reportnumber) as stops, count(*) as people',
    $where: throughToday('eventdate', '2009-01-01'),
    $group: 'y',
    $order: 'y',
    $limit: 60,
  });
  const latest = useSODA<{ mx?: string }>(UID, {
    $select: 'max(eventdate) as mx',
    $where: throughToday('eventdate', '2009-01-01'),
  });
  const byRace = useSODA<RaceRow>(UID, {
    $select: RACE_SELECT,
    $where: yearWhere('eventdate', year),
    $group: 'subjectrace',
    $limit: 20,
  });

  const years = useMemo(
    () => (trend.data ?? [])
      .map((r) => ({ year: num(r.y), value: num(r.stops), people: num(r.people) }))
      .filter((r) => r.year >= 2009),
    [trend.data],
  );
  const thisYear = years.find((r) => r.year === year);

  const groups: Group[] = useMemo(() => {
    const rows = new Map<string, RaceRow>();
    for (const r of byRace.data) {
      const known = GROUPS.find((g) => g.value === r.subjectrace && g.value !== 'Other');
      const key = known ? known.value : 'Other';
      const prev = rows.get(key);
      if (!prev) { rows.set(key, { ...r }); continue; }
      // fold "Other, Unknown, or Not Listed" and blank race together
      const merged: RaceRow = { ...prev };
      for (const k of Object.keys(r) as (keyof RaceRow)[]) {
        if (k === 'subjectrace') continue;
        merged[k] = String(num(prev[k]) + num(r[k]));
      }
      rows.set(key, merged);
    }
    return GROUPS.flatMap((g) => {
      const row = rows.get(g.value);
      if (!row || num(row.n) === 0) return [];
      const p = g.pop && pop ? pop[g.pop] : null;
      return [{ label: g.label, n: num(row.n), pop: p, rate: p ? (num(row.n) / p) * 1000 : null, row }];
    });
  }, [byRace.data, pop]);

  const total = groups.reduce((s, g) => s + g.n, 0);
  const black = groups.find((g) => g.label === 'Black');
  const white = groups.find((g) => g.label === 'White');
  const hispanicRecorded = groups.some((g) => g.label === 'Hispanic or Latino');
  const otherShare = pct(groups.find((g) => g.pop === null && g.label.startsWith('Other'))?.n ?? 0, total);
  const ratio = black?.rate && white?.rate ? black.rate / white.rate : null;
  const tableGroups = groups.filter((g) => g.n >= MIN_GROUP);
  const hiddenGroups = groups.filter((g) => g.n < MIN_GROUP).map((g) => g.label);
  const latestTs = latest.data[0]?.mx;
  const latestDay = fmtTimestamp(latestTs);

  // The file answered but holds no dated stops: say so rather than show zeros.
  if (trend.status === 'success' && years.length === 0) {
    return (
      <DataCard title="Police stops">
        <DataUnavailable title="Stop figures are not available right now">
          <p>
            The City&rsquo;s contact card file has no usable records at the moment. This is a gap in what the
            City publishes. It does not mean police made no stops.
          </p>
        </DataUnavailable>
      </DataCard>
    );
  }
  if (byRace.status === 'success' && trend.status === 'success' && total === 0) {
    return (
      <div className="space-y-5">
        <YearSelect id="stops-year" label="Year" years={yearsSince(FIRST_DETAIL_YEAR)} value={year} onChange={setYear} />
        <DataUnavailable title={`The City's file has no stops for ${year}`}>
          <p>That is a gap in the file. It does not mean police made no stops that year.</p>
        </DataUnavailable>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <YearSelect id="stops-year" label="Year" years={yearsSince(FIRST_DETAIL_YEAR)} value={year} onChange={setYear} />

      <DataCard title="Who police stop" loading={byRace.loading || trend.loading || latest.loading} error={byRace.error || trend.error || latest.error}>
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Tile label="Stops" value={(thisYear?.value ?? 0).toLocaleString()}
              note={yearNote(year, latestTs)} />
            <Tile label="People in those stops" value={total.toLocaleString()}
              note="each person counted once per stop" />
            <Tile label="Stops of Black people, per 1,000 Black residents"
              value={black?.rate != null ? black.rate.toFixed(0) : '—'}
              note={white?.rate != null ? `White: ${white.rate.toFixed(0)} per 1,000 white residents` : undefined} />
          </div>

          {ratio != null && (
            <p className="serif text-[18px] leading-snug" style={{ color: C.ink }}>
              Relative to their share of residents, Black people were stopped{' '}
              <strong style={{ color: C.brick }}>{ratio.toFixed(1)} times</strong> as often as white people in{' '}
              {yearPhrase(year, latestTs)}.
            </p>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <caption className="sr-only">People in police stops by race, {year}, compared with the city's population</caption>
              <thead>
                <tr style={{ borderBottom: `2px solid ${C.rule}` }}>
                  <th scope="col" className="text-left py-2 pr-3 font-semibold" style={{ color: C.ink }}>Race or ethnicity (as recorded)</th>
                  <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.ink }}>People in stops</th>
                  <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.ink }}>Share of people in stops</th>
                  <th scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.ink }}>Share of residents</th>
                  <th scope="col" className="text-right py-2 pl-2 font-semibold" style={{ color: C.ink }}>Per 1,000 residents</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.label} style={{ borderBottom: `1px solid ${C.rule}` }}>
                    <th scope="row" className="text-left py-2 pr-3 font-medium" style={{ color: C.ink }}>{g.label}</th>
                    <td className="text-right py-2 px-2 tnum" style={{ color: C.ink }}>{g.n.toLocaleString()}</td>
                    <td className="text-right py-2 px-2 tnum" style={{ color: C.ink }}>{fmtPct(pct(g.n, total))}</td>
                    <td className="text-right py-2 px-2 tnum" style={{ color: C.muted }}>
                      {g.pop && pop ? fmtPct(pct(g.pop, pop.total)) : '—'}
                    </td>
                    <td className="text-right py-2 pl-2 tnum font-semibold" style={{ color: C.ink }}>
                      {g.rate != null ? g.rate.toFixed(0) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Notes>
            <li>
              Residents are an imperfect baseline. Many people stopped do not live in Cincinnati, and stops
              happen most where officers are assigned, which follows calls for service and reported crime. A
              gap between groups is a reason to look closer; on its own it neither proves nor rules out bias.
            </li>
            <li>
              Race is as recorded on the contact card. {fmtPct(otherShare)} of people in stops are listed as
              other, unknown or not recorded.
              {!hispanicRecorded && ` In ${year} the City's records do not list Hispanic or Latino as a separate group, so Hispanic people are counted under another race, while the population figures count them separately.`}
            </li>
            <li>
              Population: U.S. Census Bureau, American Community Survey 5-year estimates
              {pop?.period ? ` ${pop.period}` : ''}; Black, white and Asian residents who identify with one
              race and are not Hispanic. About 7% of residents identify with another race or more than one.
            </li>
          </Notes>
        </div>
      </DataCard>

      <DataCard title="What happened in the stop" loading={byRace.loading || latest.loading} error={byRace.error || latest.error}>
        <div className="space-y-5">
          <p className="text-[12px]" style={{ color: C.muted }}>
            The action recorded for each person, {yearPhrase(year, latestTs)}. Groups with fewer
            than {MIN_GROUP} people in stops are left out
            {hiddenGroups.length > 0 ? ` (${hiddenGroups.join(', ')})` : ''}.
          </p>
          <div className="space-y-3">
            {tableGroups.map((g) => {
              const parts = OUTCOMES.map((o) => {
                const v = o.key === 'other'
                  ? g.n - num(g.row.arrest) - num(g.row.cite) - num(g.row.warn) - num(g.row.none)
                  : num(g.row[o.key]);
                return { ...o, share: pct(Math.max(0, v), g.n) };
              });
              return (
                <div key={g.label}>
                  <div className="flex justify-between text-[12px] mb-1 gap-3">
                    <span className="font-medium" style={{ color: C.ink }}>{g.label}</span>
                    <span className="tnum text-right" style={{ color: C.muted }}>
                      {parts.filter((p) => p.key !== 'other').map((p) => `${p.label} ${fmtPct(p.share)}`).join(' · ')}
                    </span>
                  </div>
                  <div className="flex h-3 rounded-sm overflow-hidden" role="img"
                    aria-label={`${g.label}: ${parts.map((p) => `${p.label} ${fmtPct(p.share)}`).join(', ')}`}>
                    {parts.map((p) => <div key={p.key} style={{ width: `${p.share}%`, background: p.color }} />)}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]" style={{ color: C.ink }}>
            {OUTCOMES.map((o) => (
              <span key={o.key} className="inline-flex items-center gap-1.5">
                <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: o.color }} />{o.label}
              </span>
            ))}
          </div>

          <div>
            <div className="smallcaps mb-2" style={{ color: C.muted }}>Reason recorded for the stop</div>
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <caption className="sr-only">Share of people in stops by recorded reason and race, {year}</caption>
                <thead>
                  <tr style={{ borderBottom: `2px solid ${C.rule}` }}>
                    <th scope="col" className="text-left py-2 pr-3 font-semibold" style={{ color: C.ink, width: '36%' }}>Reason</th>
                    {tableGroups.map((g) => (
                      <th key={g.label} scope="col" className="text-right py-2 px-2 font-semibold" style={{ color: C.ink }}>{g.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {REASONS.map((r) => (
                    <tr key={r.key} style={{ borderBottom: `1px solid ${C.rule}` }}>
                      <th scope="row" className="text-left py-2 pr-3 font-medium" style={{ color: C.ink }}>{r.label}</th>
                      {tableGroups.map((g) => (
                        <td key={g.label} className="text-right py-2 px-2 tnum" style={{ color: C.ink }}>
                          {fmtPct(pct(num(g.row[r.key]), g.n))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Notes>
            <li>
              A warning, citation or arrest is the officer's decision at the scene. It is not a charge that
              was filed, a conviction or a court outcome. Outcomes also depend on why people were stopped,
              which differs between groups.
            </li>
            <li>
              A stop can list more than one reason, so a column can add up to more than 100%. Research on
              traffic stops (for example Epp, Maynard-Moody and Haider-Markel, <em>Pulled Over</em>, 2014)
              finds racial gaps are largest in stops that give officers the most discretion, such as
              equipment violations, and smallest for clear moving violations.
            </li>
            <li>"Arrest" includes arrests on outstanding warrants.</li>
          </Notes>
        </div>
      </DataCard>

      <DataCard title="Stops per year" loading={trend.loading || latest.loading} error={trend.error || latest.error}>
        <div className="space-y-4">
          <YearColumns rows={years} color={C.river} selected={year} unit="stops" latest={latestTs} />
          <Notes>
            <li>
              Stops fell from {(years.find((r) => r.year === 2009)?.value ?? 0).toLocaleString()} in 2009 to
              {' '}{(years.find((r) => r.year === 2021)?.value ?? 0).toLocaleString()} in 2021. The records change in
              2020: before then, 24–37% of records each year have no recorded outcome and 35–46% no reason.
              The City notes that older and newer records can differ in fields and completeness, so part of
              the drop may come from changes in recording as well as in policing; the data cannot say how much.
            </li>
            <li>
              Counts stops (distinct report numbers), not people.
              {latestDay && ` Latest record: ${latestDay}.`} A faded bar is an incomplete year.
            </li>
          </Notes>
          <DataAttribution source="CPD Contact Cards" uid={UID} />
        </div>
      </DataCard>
    </div>
  );
}
