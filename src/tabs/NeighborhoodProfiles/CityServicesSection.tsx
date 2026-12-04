/**
 * CityServicesSection — 311 service requests for one neighborhood, and how
 * residents city-wide rate City services.
 *
 * Sources:
 *   - 311 requests: Cincinnati Open Data gcej-gmiw. Totals, open requests and
 *     days to close are computed on the City's server over every request in
 *     the selected dates (an earlier version averaged a 500-row sample).
 *   - Survey: Community Perceptions Survey 2025 (gdf4-fqik), 1,234 residents,
 *     run for the City by ETC Institute. It is city-wide; it cannot be broken
 *     down by neighborhood. Ratings are 1–5 (5 = very satisfied); 9 = "don't
 *     know" and is left out. These are our unweighted tallies of the raw
 *     responses, so they can differ slightly from the City's published report.
 */

import { useMemo } from 'react';
import { useSODA } from '../../hooks/useSODA';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { soqlIn, type Neighborhood } from '../../data/neighborhoods';
import { soqlDateRange, num, fmtDay } from '../../utils/soql';

interface Props {
  nb: Neighborhood;
  startDate: string;
  endDate: string;
}

const SURVEY_QUESTIONS: { key: string; label: string }[] = [
  { key: 'overall_quality_of_services', label: 'Overall quality of City services' },
  { key: 'fire_and_ambulance_services', label: 'Fire and ambulance' },
  { key: 'police_services', label: 'Police' },
  { key: 'city_water_utilities', label: 'Water utilities' },
  { key: 'trash_recycling_bulky_items', label: 'Trash, recycling, bulky items, leaf and brush' },
  { key: 'city_parks_and_recreation', label: 'Parks and recreation' },
  { key: 'the_maintenance_of_city', label: 'Maintenance of streets, sidewalks and infrastructure' },
  { key: 'code_enforcement_enforcing', label: 'Code enforcement (property condition standards)' },
  { key: 'the_city_s_customer_service', label: '311 Customer Service Call Center' },
];

const SURVEY_SELECT = SURVEY_QUESTIONS.flatMap(({ key }) => [
  `sum(case(${key} in('4','5'),1,true,0)) as ${key}_pos`,
  `sum(case(${key} in('1','2'),1,true,0)) as ${key}_neg`,
  `sum(case(${key} in('1','2','3','4','5'),1,true,0)) as ${key}_n`,
]).join(', ');

const SUMMARY_SELECT = [
  'count(*) as total',
  "sum(case(sr_status_flag='OPEN',1,true,0)) as open",
  'median(date_diff_d(date_closed, date_created)) as med_days',
].join(', ');

interface SummaryRow { total?: string; open?: string; med_days?: string }
interface TypeRow { sr_type_desc?: string; n?: string; med_days?: string }

function days(v: unknown): string {
  if (v == null || v === '') return '—';
  const n = num(v);
  return n < 1 ? 'same day' : `${Math.round(n)} day${Math.round(n) === 1 ? '' : 's'}`;
}

function titleCase(s: string): string {
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\b(And|Or|Of|On|In|The|A|To)\b/g, (m) => m.toLowerCase());
}

export default function CityServicesSection({ nb, startDate, endDate }: Props) {
  const range = soqlDateRange('date_created', startDate, endDate);
  const nbWhere = `${soqlIn('neighborhood', nb)} AND ${range}`;

  const summary = useSODA<SummaryRow>('gcej-gmiw', { $select: SUMMARY_SELECT, $where: nbWhere });
  const citySummary = useSODA<SummaryRow>('gcej-gmiw', {
    $select: SUMMARY_SELECT,
    $where: `neighborhood IS NOT NULL AND upper(neighborhood) != 'N/A' AND ${range}`,
  });
  const types = useSODA<TypeRow>('gcej-gmiw', {
    $select: 'sr_type_desc, count(*) as n, median(date_diff_d(date_closed, date_created)) as med_days',
    $where: nbWhere,
    $group: 'sr_type_desc',
    $order: 'n DESC',
    $limit: 8,
  });
  const survey = useSODA<Record<string, string>>('gdf4-fqik', { $select: SURVEY_SELECT });

  const s = summary.data[0] ?? {};
  const cs = citySummary.data[0] ?? {};
  const total = num(s.total);
  const open = num(s.open);

  const surveyRows = useMemo(() => {
    const row = survey.data[0];
    if (!row) return [];
    return SURVEY_QUESTIONS.map(({ key, label }) => {
      const n = num(row[`${key}_n`]);
      return {
        label,
        n,
        pos: n ? (num(row[`${key}_pos`]) / n) * 100 : 0,
        neg: n ? (num(row[`${key}_neg`]) / n) * 100 : 0,
      };
    })
      .filter((r) => r.n > 0)
      .sort((a, b) => b.pos - a.pos);
  }, [survey.data]);

  const maxType = Math.max(1, ...types.data.map((t) => num(t.n)));
  const loading = summary.loading || citySummary.loading || types.loading;
  const error = summary.error || citySummary.error || types.error;

  return (
    <div className="space-y-6">
      <DataCard title="311 service requests" loading={loading} error={error}>
        <div className="space-y-5">
          <p className="text-[12px]" style={{ color: C.muted }}>
            {fmtDay(startDate)} – {fmtDay(endDate)}
            {nb.sharedDeptLabel && ' · City records list North Avondale and Paddock Hills together, so these figures cover both.'}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-md p-3" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
              <div className="smallcaps mb-1" style={{ color: C.muted }}>Requests</div>
              <div className="serif tnum font-medium" style={{ fontSize: 24, color: C.ink }}>{total.toLocaleString()}</div>
            </div>
            <div className="rounded-md p-3" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
              <div className="smallcaps mb-1" style={{ color: C.muted }}>Typical time to close</div>
              <div className="serif tnum font-medium" style={{ fontSize: 24, color: C.ink }}>{days(s.med_days)}</div>
              <div className="text-[11px] tnum" style={{ color: C.muted }}>City: {days(cs.med_days)} (median)</div>
            </div>
            <div className="rounded-md p-3" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
              <div className="smallcaps mb-1" style={{ color: C.muted }}>Still open</div>
              <div className="serif tnum font-medium" style={{ fontSize: 24, color: C.ink }}>{open.toLocaleString()}</div>
              <div className="text-[11px] tnum" style={{ color: C.muted }}>
                {total ? `${Math.round((open / total) * 100)}% of requests` : ''}
                {num(cs.total) ? ` · city ${Math.round((num(cs.open) / num(cs.total)) * 100)}%` : ''}
              </div>
            </div>
          </div>

          {types.data.length > 0 && (
            <div>
              <div className="flex justify-between smallcaps mb-2" style={{ color: C.muted }}>
                <span>Most common requests</span>
                <span>Median days to close</span>
              </div>
              <div className="space-y-2">
                {types.data.map((t) => (
                  <div key={t.sr_type_desc ?? 'unknown'}>
                    <div className="flex justify-between text-[12px] mb-0.5 gap-3">
                      <span style={{ color: C.ink }}>
                        {titleCase(t.sr_type_desc ?? 'Unknown')}{' '}
                        <span className="tnum" style={{ color: C.muted }}>{num(t.n).toLocaleString()}</span>
                      </span>
                      <span className="tnum shrink-0" style={{ color: C.muted }}>{days(t.med_days)}</span>
                    </div>
                    <div className="h-1.5 rounded-full" style={{ background: C.limestone }}>
                      <div className="h-1.5 rounded-full" style={{ width: `${(num(t.n) / maxType) * 100}%`, background: C.river }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <ul className="text-[11px] space-y-1.5 list-disc pl-4" style={{ color: C.muted }}>
            <li>
              Request counts show how often people report problems as well as how many problems there are.
              Reporting habits differ between neighborhoods, so a lower count does not necessarily mean fewer problems.
            </li>
            <li>
              A request is closed when the work is done, but also when a crew finds nothing to fix or the
              request duplicates another one. Time to close is measured from the day a request was made.
            </li>
          </ul>
          <DataAttribution source="311 Non-Emergency Service Requests" uid="gcej-gmiw" />
        </div>
      </DataCard>

      <DataCard title="How residents rate City services (city-wide)" loading={survey.loading} error={survey.error}>
        <div className="space-y-4">
          <p className="text-[12px]" style={{ color: C.muted }}>
            Community Perceptions Survey 2025: 1,234 residents across Cincinnati. The survey cannot be
            broken down by neighborhood, so these figures are the same on every profile.
          </p>
          <div className="space-y-2.5">
            {surveyRows.map((r) => (
              <div key={r.label}>
                <div className="flex justify-between text-[12px] mb-0.5 gap-3">
                  <span style={{ color: C.ink }}>{r.label}</span>
                  <span className="tnum shrink-0" style={{ color: C.muted }}>
                    {Math.round(r.pos)}% satisfied · {Math.round(r.neg)}% dissatisfied
                  </span>
                </div>
                <div className="flex h-2 rounded-full overflow-hidden" style={{ background: C.limestone }}
                  role="img" aria-label={`${r.label}: ${Math.round(r.pos)}% satisfied, ${Math.round(r.neg)}% dissatisfied`}>
                  <div style={{ width: `${r.pos}%`, background: C.river }} />
                  <div style={{ width: `${100 - r.pos - r.neg}%`, background: C.rule }} />
                  <div style={{ width: `${r.neg}%`, background: C.brick }} />
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px]" style={{ color: C.muted }}>
            Satisfied = rated 4 or 5 on a 1–5 scale; dissatisfied = 1 or 2; the gray middle is 3. People who
            answered "don't know" are left out. These are unweighted tallies of the City's raw responses, so
            they can differ slightly from the City's published survey report.
          </p>
          <DataAttribution source="Community Perceptions Survey 2025" uid="gdf4-fqik" />
        </div>
      </DataCard>
    </div>
  );
}
