/**
 * Lead Safety Tab — Cincinnati Civic Data Platform
 *
 * City-wide context on lead service lines, the Greater Cincinnati Water Works
 * (GCWW) replacement program in each neighborhood, an address search, and
 * what residents can do.
 *
 * Data:
 *   - /data/lead_service_lines.json — scripts/build_lead.py, from City open
 *     data b4xq-u3su ("GCWW Private-Side One-off Lead Service Line
 *     Replacement"). Program records, NOT a full inventory of every line.
 *   - b4xq-u3su queried live for the address search.
 *
 * Every figure in the banner is quoted from a cited source:
 *   - Cincinnati Health Department, 2024 Lead Annual Report:
 *     52,129 lead/unknown lines inventoried in 2017; 33,449 still active or
 *     unknown as of Aug 13, 2025; average of 220 children a year with
 *     elevated blood lead (2015–2024); 36.843% of children under six tested;
 *     City Council voted in Dec 2021 to cover all costs of replacing
 *     residential lead service lines; free water test kits from GCWW.
 *   - GCWW announcement, Aug 26, 2026: more than 10,000 lead lines replaced
 *     since the first replacement in February 2018.
 */

import { useState, useEffect, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { fetchNeighborhoodLeadStats, searchLeadByAddress } from '../../utils/api';
import type { LeadReplacementRecord } from '../../utils/api';
import type { NeighborhoodLeadStats } from '../../types';
import { DataCard } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import { NEIGHBORHOODS, getNeighborhood } from '../../data/neighborhoods';

const CHD_REPORT_URL = 'https://www.cincinnati-oh.gov/sites/health/assets/2024-LEAD-ANNUAL-REPORT.pdf';
const GCWW_MILESTONE_URL = 'https://www.cincinnati-oh.gov/water/news/gcww-marks-major-milestones-in-lead-replacement/';
const GCWW_MAP_URL = 'https://gcww.maps.arcgis.com/apps/webappviewer/index.html?id=0a170c268c694e46a8a4e394630df0bd';
const GCWW_CONTACT_URL = 'https://www.cincinnati-oh.gov/water/contact-us/';
const GCWW_PHONE = '513-591-7700';
const DATASET_URL = 'https://data.cincinnati-oh.gov/d/b4xq-u3su';

const link = { color: C.river } as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

function useLeadStats() {
  const [map, setMap] = useState<Map<string, NeighborhoodLeadStats> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetchNeighborhoodLeadStats()
      .then(setMap)
      .catch((e) => setError(String(e)));
  }, []);
  return { map, error, loading: map === null && error === null };
}

/** Stat row used in the program breakdown */
function StatRow({
  label,
  value,
  total,
  barColor,
  note,
}: {
  label: string;
  value: number;
  total: number;
  barColor: string;
  note?: string;
}) {
  const width = total ? (value / total) * 100 : 0;
  return (
    <div className="py-2 last:border-0" style={{ borderBottom: `1px solid ${C.rule}` }}>
      <div className="flex justify-between items-center">
        <div>
          <span className="text-[13px]" style={{ color: C.ink }}>{label}</span>
          {note && <p className="text-[11px] mt-0.5" style={{ color: C.muted }}>{note}</p>}
        </div>
        <span className="text-[13px] font-semibold ml-4 shrink-0" style={{ color: C.river }}>
          {value.toLocaleString()}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full overflow-hidden" style={{ background: C.limestone }}>
        <div className="h-full rounded-full" style={{ width: `${Math.min(width, 100)}%`, background: barColor }} />
      </div>
    </div>
  );
}

// ── City-wide context ─────────────────────────────────────────────────────────

function UrgencyBanner() {
  return (
    <div className="page-paper rounded-md p-6 mb-2" style={{ borderLeft: `4px solid ${C.brick}` }}>
      <div className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: C.brick }}>Lead service lines</div>
      <div className="serif mb-3" style={{ fontSize: 22, fontWeight: 500, color: C.ink, lineHeight: 1.2 }}>
        Tens of thousands of Cincinnati homes may still get water through a lead pipe.
      </div>
      <p className="text-[13px] leading-relaxed mb-5" style={{ color: C.muted, maxWidth: 720 }}>
        A service line is the pipe that carries water from the main under the street into a building.
        In 2017 GCWW counted 52,129 lead or unknown-material lines. By August 2025, 36% had been
        replaced or confirmed not to be lead. GCWW says it has replaced more than 10,000 lead lines
        since its first replacement in February 2018.
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { value: '33,449', label: 'Lead or unknown lines still in use', sub: 'As of Aug 13, 2025' },
          { value: '~220', label: 'Children found with elevated blood lead each year', sub: 'Average, 2015–2024' },
          { value: '37%', label: 'Children under 6 tested each year', sub: 'Average, 2015–2024 — so many cases go unfound' },
          { value: '$0', label: 'Owner cost to replace a residential lead line', sub: 'City Council decision, Dec 2021' },
        ].map(({ value, label, sub }) => (
          <div key={label} className="rounded-md p-3" style={{ background: C.limestone, border: `1px solid ${C.rule}` }}>
            <div className="serif font-medium leading-none" style={{ fontSize: 28, color: C.brick }}>{value}</div>
            <div className="text-[11px] mt-1.5" style={{ color: C.ink }}>{label}</div>
            <div className="text-[10px] mt-0.5" style={{ color: C.muted }}>{sub}</div>
          </div>
        ))}
      </div>
      <p className="text-[11px] mt-4" style={{ color: C.muted }}>
        Sources:{' '}
        <a href={CHD_REPORT_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>
          Cincinnati Health Department, 2024 Lead Annual Report
        </a>
        ;{' '}
        <a href={GCWW_MILESTONE_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>
          GCWW, Aug 26, 2026
        </a>
        .
      </p>
    </div>
  );
}

// ── Neighborhood program card ─────────────────────────────────────────────────

function ProgramCard({ stats, name, note, loading, error }: {
  stats: NeighborhoodLeadStats | null;
  name: string;
  note?: string;
  loading: boolean;
  error: string | null;
}) {
  return (
    <DataCard
      title={`Replacement program — ${name}`}
      loading={loading}
      error={error}
      attribution={{ datasetName: 'GCWW Private-Side Lead Service Line Replacement (City open data)', lastUpdated: stats?.asOf ?? null, uid: 'b4xq-u3su' }}
    >
      {!stats ? (
        <p className="text-[13px]" style={{ color: C.muted }}>
          GCWW's published program records list no properties in {name}. That does not mean the
          neighborhood has no lead lines — check an address on{' '}
          <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>GCWW's service line map</a>.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="rounded-md px-3 py-2 text-[12px] mb-3" style={{ background: C.riverLight, borderLeft: `3px solid ${C.river}`, color: C.ink }}>
            <strong>What this counts:</strong> properties GCWW's private-side replacement program has
            handled in {name} — not every service line in the neighborhood. A low number can mean
            few lead lines or little program activity so far.
          </div>
          <StatRow label="Replaced" value={stats.replaced} total={stats.total} barColor={C.hill}
            note="Replacement finished. The record now shows the new copper pipe." />
          <StatRow label="In progress" value={stats.inProgress} total={stats.total} barColor={C.river}
            note="Contractor notified, owner accepted, or waiting on a quote or the owner's answer." />
          <StatRow label="Still lead, not replaced" value={stats.leadRemaining} total={stats.total} barColor={C.brick}
            note={'Marked "Do Not Replace" while the private side is still recorded as lead. The data does not say why.'} />
          <StatRow label="Checked — not lead" value={stats.notLead} total={stats.total} barColor={C.muted}
            note="Private side found to be copper or another non-lead material." />
          {stats.unknown > 0 && (
            <StatRow label="No status recorded" value={stats.unknown} total={stats.total} barColor={C.ochre} />
          )}
          <div className="pt-2 flex justify-between items-center" style={{ borderTop: `1px solid ${C.rule}` }}>
            <span className="text-[12px]" style={{ color: C.muted }}>Program records in {name}</span>
            <span className="text-[13px] font-bold" style={{ color: C.river }}>{stats.total.toLocaleString()}</span>
          </div>
          {note && <p className="text-[11px] pt-1" style={{ color: C.muted }}>{note}</p>}
        </div>
      )}
    </DataCard>
  );
}

function ReplacementsByYearCard({ stats, name, loading }: {
  stats: NeighborhoodLeadStats | null;
  name: string;
  loading: boolean;
}) {
  const yearData = useMemo(
    () => Object.entries(stats?.replacedByYear ?? {}).map(([year, count]) => ({ year, count })),
    [stats],
  );
  const thisYear = String(new Date().getFullYear());

  return (
    <DataCard
      title={`Replacements by year — ${name}`}
      loading={loading}
      error={null}
      attribution={{ datasetName: 'GCWW Private-Side Lead Service Line Replacement (City open data)', lastUpdated: stats?.asOf ?? null, uid: 'b4xq-u3su' }}
    >
      {!stats || stats.replaced === 0 ? (
        <p className="text-[13px]" style={{ color: C.muted }}>No completed replacements recorded for {name}.</p>
      ) : (
        <div className="space-y-3">
          <div className="rounded-md px-4 py-3" style={{ background: C.riverLight, border: `1px solid ${C.river}` }}>
            <div className="serif font-medium leading-none" style={{ fontSize: 36, color: C.river }}>{stats.replaced.toLocaleString()}</div>
            <div className="text-[13px] mt-1" style={{ color: C.muted }}>private-side replacements completed since 2018</div>
          </div>
          {yearData.length > 0 && (
            <ResponsiveContainer width="100%" height={150}>
              <BarChart data={yearData} margin={{ top: 4, right: 4, bottom: 4, left: 0 }}>
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: C.muted }} />
                <YAxis tick={{ fontSize: 11, fill: C.muted }} width={30} allowDecimals={false} />
                <Tooltip
                  formatter={(v: number) => [v, 'Replacements']}
                  contentStyle={{ fontSize: '12px', borderColor: C.rule, borderRadius: 6 }}
                />
                <Bar dataKey="count" radius={[2, 2, 0, 0]} fill={C.river} />
              </BarChart>
            </ResponsiveContainer>
          )}
          <p className="text-[11px]" style={{ color: C.muted }}>
            {yearData.some((d) => d.year === thisYear) && <>{thisYear} is partial. </>}
            {stats.replacedUndated > 0 && <>{stats.replacedUndated} completed replacement{stats.replacedUndated === 1 ? ' has' : 's have'} no usable date and {stats.replacedUndated === 1 ? 'is' : 'are'} not shown by year. </>}
            "Private side" is the pipe from the property line to the building.
          </p>
        </div>
      )}
    </DataCard>
  );
}

// ── City-wide comparison ──────────────────────────────────────────────────────

function CityWideComparisonCard({ map, loading }: { map: Map<string, NeighborhoodLeadStats> | null; loading: boolean }) {
  const chartData = useMemo(() => {
    if (!map) return [];
    return Array.from(map.values())
      .filter((s) => s.total > 0)
      .sort((a, b) => (b.replaced + b.inProgress + b.leadRemaining) - (a.replaced + a.inProgress + a.leadRemaining))
      .map((s) => ({
        name: s.name,
        Replaced: s.replaced,
        'In progress': s.inProgress,
        'Still lead, not replaced': s.leadRemaining,
      }));
  }, [map]);

  const totals = useMemo(() => {
    const t = { replaced: 0, inProgress: 0, leadRemaining: 0 };
    for (const s of map?.values() ?? []) {
      t.replaced += s.replaced;
      t.inProgress += s.inProgress;
      t.leadRemaining += s.leadRemaining;
    }
    return t;
  }, [map]);

  return (
    <DataCard
      title="Program activity across Cincinnati neighborhoods"
      loading={loading}
      error={null}
      attribution={{ datasetName: 'GCWW Private-Side Lead Service Line Replacement (City open data)', lastUpdated: null, uid: 'b4xq-u3su' }}
    >
      <p className="text-[12px] mb-3" style={{ color: C.muted }}>
        City-wide in these records: <strong style={{ color: C.ink }}>{totals.replaced.toLocaleString()}</strong> replaced,{' '}
        <strong style={{ color: C.ink }}>{totals.inProgress.toLocaleString()}</strong> in progress, and{' '}
        <strong style={{ color: C.ink }}>{totals.leadRemaining.toLocaleString()}</strong> still lead and marked "Do Not Replace".
        Counts reflect where the program has worked, not where lead lines are most common — compare
        neighborhoods with that in mind.
      </p>
      <div style={{ height: Math.max(320, chartData.length * 20) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart layout="vertical" data={chartData} margin={{ top: 0, right: 24, bottom: 0, left: 8 }}>
            <XAxis type="number" tick={{ fontSize: 11, fill: C.muted }} allowDecimals={false} />
            <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: C.muted }} width={150} interval={0} />
            <Tooltip contentStyle={{ fontSize: '12px', borderColor: C.rule, borderRadius: 6 }} />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Replaced" stackId="a" fill={C.hill} />
            <Bar dataKey="In progress" stackId="a" fill={C.river} />
            <Bar dataKey="Still lead, not replaced" stackId="a" fill={C.brick} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </DataCard>
  );
}

// ── Address search ────────────────────────────────────────────────────────────

function materialLabel(code: string | undefined): string {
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

function statusLabel(r: LeadReplacementRecord): string {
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

function recordTone(r: LeadReplacementRecord): { bg: string; fg: string } {
  const s = (r.status ?? '').toLowerCase();
  const m = (r.privatematerialtype ?? '').toUpperCase();
  if (s === 'complete') return { bg: C.hillLight, fg: C.hill };
  if (m === 'PB' || m === 'LDNR') return { bg: C.brickLight, fg: C.brick };
  return { bg: C.limestone, fg: C.muted };
}

function AddressSearchCard() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LeadReplacementRecord[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState('');

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 3) return;
    setLoading(true);
    try {
      setResults(await searchLeadByAddress(query));
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
      setSearched(query.trim());
    }
  }

  return (
    <DataCard title="Look up an address" loading={false} error={null}>
      <p className="text-[13px] mb-4" style={{ color: C.muted }}>
        Search GCWW's published program records. For every address in the city — including ones the
        program hasn't reached — use{' '}
        <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>GCWW's service line map</a>.
      </p>

      <form onSubmit={handleSearch} className="flex gap-2 mb-4" role="search">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Street address, e.g. 1600 Vine St"
          className="flex-1 px-3 py-2 text-[13px] rounded-md"
          style={{ border: `1px solid ${C.rule}`, background: C.paper, color: C.ink, fontFamily: '"Public Sans", sans-serif' }}
          minLength={3}
          aria-label="Street address"
        />
        <button
          type="submit"
          disabled={loading || query.trim().length < 3}
          className="px-4 py-2 text-[13px] font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ background: C.river, color: '#fff' }}
        >
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {searched && results !== null && (
        results.length === 0 ? (
          <div className="rounded-md p-4 text-[13px]" style={{ background: C.limestone, border: `1px solid ${C.rule}`, color: C.ink }}>
            <p className="font-semibold mb-1">No program records match "{searched}"</p>
            <p style={{ color: C.muted }}>
              That does <strong>not</strong> mean the address is lead-free — only that the program
              hasn't recorded work there. Check{' '}
              <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>GCWW's service line map</a>{' '}
              or call GCWW at <a href={`tel:${GCWW_PHONE}`} className="underline" style={link}>{GCWW_PHONE}</a>.
            </p>
          </div>
        ) : (
          <div className="space-y-3" aria-live="polite">
            <p className="text-[11px]" style={{ color: C.muted }}>
              {results.length} record{results.length !== 1 ? 's' : ''}{results.length === 10 ? ' (first 10 — add a house number to narrow)' : ''}
            </p>
            {results.map((r, i) => {
              const tone = recordTone(r);
              return (
                <div key={i} className="rounded-md p-4" style={{ background: tone.bg, border: `1px solid ${C.rule}` }}>
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <p className="font-semibold text-[13px]" style={{ color: C.ink }}>{r.address ?? 'Address not listed'}</p>
                      {r.adminarea && (
                        <p className="text-[11px] mt-0.5" style={{ color: C.muted }}>
                          {getNeighborhood(r.adminarea)?.name ?? r.adminarea}
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded" style={{ color: tone.fg, border: `1px solid ${tone.fg}` }}>
                      {statusLabel(r)}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[12px]">
                    <div>
                      <span style={{ color: C.muted }}>Private side now: </span>
                      <span className="font-medium" style={{ color: C.ink }}>{materialLabel(r.privatematerialtype)}</span>
                    </div>
                    <div>
                      <span style={{ color: C.muted }}>Public side now: </span>
                      <span className="font-medium" style={{ color: C.ink }}>{materialLabel(r.publicmaterialtype)}</span>
                    </div>
                    {r.replacement && (
                      <div>
                        <span style={{ color: C.muted }}>Scope: </span>
                        <span className="font-medium" style={{ color: C.ink }}>
                          {r.replacement === 'Full' ? 'Both sides' : r.replacement === 'Public Only' ? 'Public side only' : 'Private side'}
                        </span>
                      </div>
                    )}
                    {r.publicreplacedate && (
                      <div>
                        <span style={{ color: C.muted }}>Public side replaced: </span>
                        <span className="font-medium" style={{ color: C.ink }}>{r.publicreplacedate.slice(0, 10)}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <p className="text-[11px] mt-2" style={{ color: C.muted }}>
              "Private side" runs from the property line to the building; "public side" from the main
              to the property line. Both need to be lead-free.
            </p>
          </div>
        )
      )}
    </DataCard>
  );
}

// ── What residents can do ─────────────────────────────────────────────────────

function ActionCard() {
  return (
    <DataCard title="What you can do" loading={false} error={null}>
      <div className="space-y-4 text-[13px]" style={{ color: C.ink }}>
        <div>
          <p className="font-semibold">Find out what your line is made of</p>
          <p className="mt-0.5" style={{ color: C.muted }}>
            <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>GCWW's service line map</a>{' '}
            shows what GCWW knows about each address. Call GCWW at{' '}
            <a href={`tel:${GCWW_PHONE}`} className="underline" style={link}>{GCWW_PHONE}</a> to ask about replacement for your property.
          </p>
        </div>
        <div>
          <p className="font-semibold">Replacement costs the owner nothing</p>
          <p className="mt-0.5" style={{ color: C.muted }}>
            In December 2021 City Council voted to cover all costs of replacing residential lead
            service lines. The program covers the service line only: pipes, solder and fixtures
            inside the building can also contain lead, especially in homes built before 1986.
          </p>
        </div>
        <div>
          <p className="font-semibold">Get your water tested — free</p>
          <p className="mt-0.5" style={{ color: C.muted }}>
            All Cincinnati residents can get a free water test kit from GCWW (
            <a href={GCWW_CONTACT_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>contact GCWW</a>).
            Children under six should have a blood lead test at their checkups — only about a third do.
          </p>
        </div>
        <div>
          <p className="font-semibold">Lower exposure while you wait</p>
          <ul className="mt-0.5 list-disc list-inside space-y-0.5" style={{ color: C.muted }}>
            <li>Run the cold tap for a few minutes when water has sat in the pipes for hours</li>
            <li>Use only cold water for drinking, cooking and baby formula</li>
            <li>Use a filter certified to remove lead (NSF/ANSI Standard 53)</li>
          </ul>
        </div>
        <div className="rounded-md p-3 -mx-1" style={{ background: 'rgba(200,134,26,0.08)', borderLeft: `3px solid ${C.ochre}` }}>
          <p className="font-semibold" style={{ color: C.ochre }}>If you rent</p>
          <p className="mt-0.5" style={{ color: C.ink }}>
            For homes built before 1978, federal law requires landlords to tell you about known
            lead-based paint hazards before you sign a lease. For help with a landlord, contact the{' '}
            <a href="https://lascinti.org/" target="_blank" rel="noopener noreferrer" className="underline" style={link}>
              Legal Aid Society of Greater Cincinnati
            </a>
            .
          </p>
        </div>
      </div>
    </DataCard>
  );
}

function DataGapsCard() {
  return (
    <DataCard title="What this data can't tell you" loading={false} error={null}>
      <div className="space-y-3 text-[13px]" style={{ color: C.ink }}>
        <div>
          <p className="font-semibold">Which lines in a neighborhood are still lead</p>
          <p className="mt-0.5" style={{ color: C.muted }}>
            The open data covers properties GCWW's private-side program has handled (about 7,000 in
            the city), not the 33,449 lead or unknown lines still in use. GCWW's map is the place to
            check a specific address.
          </p>
        </div>
        <div>
          <p className="font-semibold">Children's blood lead levels by neighborhood</p>
          <p className="mt-0.5" style={{ color: C.muted }}>
            The{' '}
            <a href={CHD_REPORT_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>Health Department's 2024 report</a>{' '}
            maps testing and elevated blood lead rates by census tract (2015–2024 averages), but
            the table behind the maps isn't published in a downloadable form.
          </p>
        </div>
        <div>
          <p className="font-semibold">Lead inside the home</p>
          <p className="mt-0.5" style={{ color: C.muted }}>
            Interior plumbing, faucets, and lead paint in homes built before 1978 are separate — and
            for children often larger — sources of lead exposure.
          </p>
        </div>
        <p className="text-[11px]" style={{ color: C.muted }}>
          Dataset:{' '}
          <a href={DATASET_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>
            GCWW Private-Side One-off Lead Service Line Replacement (b4xq-u3su)
          </a>
          . Suburban records (GCWW also serves Cheviot, Norwood and others) are left out.
        </p>
      </div>
    </DataCard>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function LeadSafety() {
  const [key, setKey] = useState('overtherhine');
  const { map, error, loading } = useLeadStats();
  const n = NEIGHBORHOODS.find((x) => x.key === key) ?? NEIGHBORHOODS[0];
  const stats = map?.get(n.key) ?? null;

  return (
    <div className="px-8 py-2 space-y-5">
      <UrgencyBanner />

      <div className="page-paper rounded-md p-4 flex flex-wrap items-center gap-4">
        <label htmlFor="lead-neighborhood" className="smallcaps" style={{ color: C.muted }}>Neighborhood</label>
        <select
          id="lead-neighborhood"
          value={n.key}
          onChange={(e) => setKey(e.target.value)}
          className="appearance-none pl-3 pr-8 py-1.5 rounded-md font-medium text-[14px] cursor-pointer"
          style={{ background: C.paper, color: C.ink, border: `1px solid ${C.rule}`, fontFamily: 'Newsreader, serif' }}
        >
          {NEIGHBORHOODS.map((x) => (
            <option key={x.key} value={x.key}>{x.name}</option>
          ))}
        </select>
      </div>

      <AddressSearchCard />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ProgramCard stats={stats} name={n.name} note={n.note} loading={loading} error={error} />
        <ReplacementsByYearCard stats={stats} name={n.name} loading={loading} />
      </div>

      <ActionCard />

      <CityWideComparisonCard map={map} loading={loading} />

      <DataGapsCard />
    </div>
  );
}
