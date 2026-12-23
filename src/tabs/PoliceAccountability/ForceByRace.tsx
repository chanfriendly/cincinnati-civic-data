/**
 * ForceByRace — who police use force on, from the City's dashboard totals
 * (src/data/forceDashboard.ts). Shown whether or not the downloadable
 * use-of-force file works, because that file never says who was involved.
 */

import { useState } from 'react';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { fmtDay } from '../../utils/soql';
import { FORCE_DASHBOARD, FORCE_DASHBOARD_COPIED, FORCE_DASHBOARD_URL } from '../../data/forceDashboard';
import { useCityPopulation, YearSelect, yearPhrase, pct, fmtPct, isPartialYear, Notes } from './shared';

const YEARS = [...FORCE_DASHBOARD].reverse().map((r) => r.year);
const LAST_FULL_YEAR = YEARS.find((y) => !isPartialYear(y, FORCE_DASHBOARD_COPIED)) ?? YEARS[0];

export default function ForceByRace() {
  const [year, setYear] = useState(LAST_FULL_YEAR);
  const pop = useCityPopulation();
  const row = FORCE_DASHBOARD.find((r) => r.year === year) ?? FORCE_DASHBOARD[0];

  const groups = [
    { label: 'Black', n: row.black, residents: pop?.black },
    { label: 'White', n: row.white, residents: pop?.white },
    { label: 'Hispanic or Latino', n: row.hispanic, residents: pop?.hispanic },
    { label: 'Other, unknown or not listed', n: row.other, residents: undefined },
  ].map((g) => ({ ...g, rate: g.residents ? (g.n / g.residents) * 1000 : null }));
  const [black, white] = groups;
  const ratio = black.rate && white.rate ? black.rate / white.rate : null;

  return (
    <DataCard title="Who force was used on">
      <div className="space-y-5">
        <YearSelect id="force-race-year" label="Year" years={YEARS} value={year} onChange={setYear} />
        <p className="serif text-[18px] leading-snug" style={{ color: C.ink }}>
          Police recorded using force on {row.people.toLocaleString()} people in {yearPhrase(year, FORCE_DASHBOARD_COPIED)}.
          {ratio != null && (
            <> Relative to their share of residents, that was{' '}
              <strong style={{ color: C.brick }}>{ratio.toFixed(1)} times</strong> as often for Black people as for white people.</>
          )}
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <caption className="sr-only">People police used force on by race, {year}, compared with the city&rsquo;s population</caption>
            <thead>
              <tr style={{ borderBottom: `2px solid ${C.rule}` }}>
                {['Race or ethnicity (as recorded)', 'People', 'Share of people', 'Share of residents', 'Per 1,000 residents'].map((h, i) => (
                  <th key={h} scope="col" className={`${i ? 'text-right px-2' : 'text-left pr-3'} py-2 font-semibold`} style={{ color: C.ink }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <tr key={g.label} style={{ borderBottom: `1px solid ${C.rule}` }}>
                  <th scope="row" className="text-left py-2 pr-3 font-medium" style={{ color: C.ink }}>{g.label}</th>
                  <td className="text-right py-2 px-2 tnum" style={{ color: C.ink }}>{g.n.toLocaleString()}</td>
                  <td className="text-right py-2 px-2 tnum" style={{ color: C.ink }}>{fmtPct(pct(g.n, row.people))}</td>
                  <td className="text-right py-2 px-2 tnum" style={{ color: C.muted }}>
                    {g.residents && pop ? fmtPct(pct(g.residents, pop.total)) : '—'}
                  </td>
                  <td className="text-right py-2 px-2 tnum font-semibold" style={{ color: C.ink }}>
                    {g.rate != null ? g.rate.toFixed(1) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Notes>
          <li>
            Residents are an imperfect baseline. Some people do not live in Cincinnati, and force happens most
            where officers are sent. The gap is a reason to look closer; on its own it neither proves nor rules out bias.
          </li>
          <li>
            Race is as police recorded it. The City lists Asian and other groups together with people whose race is unknown.
            {pop?.period && ` Population: Census American Community Survey, ${pop.period}.`}
          </li>
          <li>
            These totals were copied from the City&rsquo;s dashboard on {fmtDay(FORCE_DASHBOARD_COPIED)}. The City&rsquo;s
            downloadable file does not include race.
          </li>
        </Notes>
        <DataAttribution source="City of Cincinnati, CincyInsights Use of Force dashboard" url={FORCE_DASHBOARD_URL} />
      </div>
    </DataCard>
  );
}
