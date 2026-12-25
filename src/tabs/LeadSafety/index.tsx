/**
 * "Is my water pipe lead?" (#lead): the city's count of lead service lines, the Greater Cincinnati Water Works
 * (GCWW) replacement program in each neighborhood, an address search, and
 * what residents can do.
 *
 * Data:
 *   - /data/lead_service_lines.json — scripts/build_lead.py, from City open
 *     data b4xq-u3su ("GCWW Private-Side One-off Lead Service Line
 *     Replacement"). Program records, NOT a full inventory of every line.
 *   - b4xq-u3su queried live for the address search.
 *
 * Every city figure is quoted from a cited source (the answer in
 * data/topics.ts uses the same count):
 *   - Cincinnati Health Department, 2025 Lead Annual Report:
 *     52,129 lead/unknown lines inventoried in 2017; 30,995 still active or
 *     unknown as of June 3, 2026; average of 220 children a year with
 *     elevated blood lead (2015–2025); 36.843% of children under six tested;
 *     City Council voted in Dec 2021 to cover all costs of replacing
 *     residential lead service lines; free water test kits from GCWW.
 *   - GCWW announcement, Aug 26, 2026: more than 10,000 lead lines replaced
 *     since the first replacement in February 2018.
 */

import { useState, useEffect, useMemo } from 'react';
import { fetchNeighborhoodLeadStats, searchLeadByAddress } from '../../utils/api';
import type { LeadReplacementRecord } from '../../utils/api';
import type { NeighborhoodLeadStats } from '../../types';
import { DataCard } from '../../components/ui';
import { C, Chip } from '../../components/ui/DesignAtoms';
import TopicPage from '../../components/v2/TopicPage';
import { topicAt } from '../../data/topics';
import type { Route } from '../../utils/route';
import { Columns } from '../Citywide/charts';
import { NEIGHBORHOODS, getNeighborhood } from '../../data/neighborhoods';
import {
  GCWW_MAP_URL, GCWW_CONTACT_URL, GCWW_PHONE, materialLabel, statusLabel, recordTone, scopeLabel,
} from '../../utils/lead';

const CHD_REPORT_URL = 'https://www.cincinnati-oh.gov/sites/health/assets/2025-LEAD-ANNUAL-REPORT-.pdf';
const GCWW_MILESTONE_URL = 'https://www.cincinnati-oh.gov/water/news/gcww-marks-major-milestones-in-lead-replacement/';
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
          <span className="text-[15px]" style={{ color: C.ink }}>{label}</span>
          {note && <p className="text-[13px] mt-0.5" style={{ color: C.muted }}>{note}</p>}
        </div>
        <span className="text-[15px] font-semibold ml-4 shrink-0" style={{ color: C.river }}>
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

/** The city's figures in words. The count itself is in the page's answer, just above. */
function CityFigures() {
  return (
    <div className="topic-split">
      <div className="topic-words">
        <p>
          A service line is the pipe that carries water from the main under the street into a building.
          In 2017 the Water Works counted 52,129 that were lead or that nobody had checked. By June 2026,
          about 40% of those had been replaced or found not to be lead.
        </p>
        <p>
          The Water Works says it has replaced more than <Chip>10,000 lead lines</Chip> since its first
          replacement in February 2018. In December 2021, City Council voted to cover the whole cost of
          replacing lead lines to homes, so owners pay nothing.
        </p>
      </div>
      <div className="topic-words">
        <p>
          Lead harms children most. About <Chip tone="warn">220 children</Chip> a year in Cincinnati were found
          to have a raised level of lead in their blood, on average from 2015 to 2025. Only about 36% of children
          under six are tested in a year, so many cases are missed.
        </p>
        <p className="sources">
          Source: <a href={CHD_REPORT_URL} target="_blank" rel="noopener noreferrer" className="link">Cincinnati Health Department, 2025 Lead Annual Report</a>{' '}
          and <a href={GCWW_MILESTONE_URL} target="_blank" rel="noopener noreferrer" className="link">Greater Cincinnati Water Works, August 26, 2026</a>.
        </p>
      </div>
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
      title={`Replacement program: ${name}`}
      loading={loading}
      error={error}
      attribution={{ datasetName: 'GCWW Private-Side Lead Service Line Replacement (City open data)', lastUpdated: stats?.asOf ?? null, uid: 'b4xq-u3su' }}
    >
      {!stats ? (
        <p className="text-[15px]" style={{ color: C.muted }}>
          GCWW's published program records list no properties in {name}. That does not mean the
          neighborhood has no lead lines. Check an address on{' '}
          <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>GCWW's service line map</a>.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="rounded-md px-3 py-2 text-[13px] mb-3" style={{ background: C.riverLight, borderLeft: `3px solid ${C.river}`, color: C.ink }}>
            <strong>What this counts:</strong> properties GCWW's private-side replacement program has
            handled in {name}, not every service line in the neighborhood. A low number can mean
            few lead lines or little program activity so far.
          </div>
          <StatRow label="Replaced" value={stats.replaced} total={stats.total} barColor={C.hill}
            note="Replacement finished. The record now shows the new copper pipe." />
          <StatRow label="In progress" value={stats.inProgress} total={stats.total} barColor={C.river}
            note="Contractor notified, owner accepted, or waiting on a quote or the owner's answer." />
          <StatRow label="Still lead, not replaced" value={stats.leadRemaining} total={stats.total} barColor={C.brick}
            note={'Marked "Do Not Replace" while the private side is still recorded as lead. The data does not say why.'} />
          <StatRow label="Checked, not lead" value={stats.notLead} total={stats.total} barColor={C.muted}
            note="Private side found to be copper or another non-lead material." />
          {stats.unknown > 0 && (
            <StatRow label="No status recorded" value={stats.unknown} total={stats.total} barColor={C.ochre} />
          )}
          <div className="pt-2 flex justify-between items-center" style={{ borderTop: `1px solid ${C.rule}` }}>
            <span className="text-[13px]" style={{ color: C.muted }}>Program records in {name}</span>
            <span className="text-[15px] font-semibold" style={{ color: C.river }}>{stats.total.toLocaleString()}</span>
          </div>
          {note && <p className="text-[13px] pt-1" style={{ color: C.muted }}>{note}</p>}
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
    () => Object.entries(stats?.replacedByYear ?? {}).map(([label, value]) => ({ label, value })),
    [stats],
  );
  const thisYear = String(new Date().getFullYear());

  return (
    <DataCard
      title={`Replacements by year: ${name}`}
      loading={loading}
      error={null}
      attribution={{ datasetName: 'GCWW Private-Side Lead Service Line Replacement (City open data)', lastUpdated: stats?.asOf ?? null, uid: 'b4xq-u3su' }}
    >
      {!stats || stats.replaced === 0 ? (
        <p className="text-[15px]" style={{ color: C.muted }}>No completed replacements recorded for {name}.</p>
      ) : (
        <div className="space-y-3">
          <p className="fact-say"><Chip>{stats.replaced.toLocaleString()}</Chip> private-side lines replaced since 2018.</p>
          {yearData.length > 0 && <Columns title="Replaced each year" unit="Lines replaced" rows={yearData} />}
          <p className="text-[13px]" style={{ color: C.muted }}>
            {yearData.some((d) => d.label === thisYear) && <>{thisYear} is partial. </>}
            {stats.replacedUndated > 0 && <>{stats.replacedUndated} completed replacement{stats.replacedUndated === 1 ? ' has' : 's have'} no usable date and {stats.replacedUndated === 1 ? 'is' : 'are'} not shown by year. </>}
            "Private side" is the pipe from the property line to the building.
          </p>
        </div>
      )}
    </DataCard>
  );
}

// ── City-wide comparison ──────────────────────────────────────────────────────

/** Every neighborhood's records, folded away: the counts follow where the program has worked, not where the lead is. */
function CityWideComparison({ map, loading, here }: { map: Map<string, NeighborhoodLeadStats> | null; loading: boolean; here: string }) {
  const rows = useMemo(() => {
    if (!map) return [];
    return Array.from(map.values())
      .filter((s) => s.replaced + s.inProgress + s.leadRemaining > 0)
      .sort((a, b) => b.replaced - a.replaced);
  }, [map]);
  if (loading || rows.length === 0) return null;
  const sum = (f: (s: NeighborhoodLeadStats) => number) => rows.reduce((n, s) => n + f(s), 0);

  return (
    <details className="nb-how">
      <summary className="link">Every neighborhood in a table</summary>
      <p>These follow where the program has worked, not where the lead is. A small number can mean few lead lines, or little work so far.</p>
      <div className="table-scroll">
        <table className="panel-table" style={{ marginTop: 12, maxWidth: 760 }}>
          <thead>
            <tr><th scope="col">Neighborhood</th><td>Replaced</td><td>In progress</td><td>Still lead</td></tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.name} className={getNeighborhood(s.name)?.key === here ? 'is-here' : undefined}>
                <th scope="row">{s.name}</th>
                <td>{s.replaced.toLocaleString()}</td><td>{s.inProgress.toLocaleString()}</td><td>{s.leadRemaining.toLocaleString()}</td>
              </tr>
            ))}
            <tr className="is-city">
              <th scope="row">All of these</th>
              <td>{sum((s) => s.replaced).toLocaleString()}</td><td>{sum((s) => s.inProgress).toLocaleString()}</td><td>{sum((s) => s.leadRemaining).toLocaleString()}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="fine">“Still lead” means the City’s record says “Do Not Replace” while the private side is still lead. The file doesn’t say why.</p>
    </details>
  );
}

// ── Address search ────────────────────────────────────────────────────────────

function AddressSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<LeadReplacementRecord[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState('');
  const [failed, setFailed] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (query.trim().length < 3) return;
    setLoading(true);
    setFailed(false);
    try {
      setResults(await searchLeadByAddress(query));
    } catch {
      setResults(null);
      setFailed(true);
    } finally {
      setLoading(false);
      setSearched(query.trim());
    }
  }

  return (
    <div style={{ maxWidth: 720 }}>
      <p className="nb-intro">
        This searches the replacement program’s records. For every address, including ones the program hasn’t
        reached, use the{' '}
        <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="link">Water Works’ map of service lines</a>.
      </p>

      <form onSubmit={handleSearch} className="search-box" style={{ margin: '16px 0 18px' }} role="search">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="1600 Vine St"
          minLength={3}
          aria-label="Street address"
        />
        <button type="submit" className="search-go" disabled={loading}>{loading ? 'Searching' : 'Search'}</button>
      </form>

      {failed && (
        <p className="text-[15px] mb-3" role="alert" style={{ color: C.brick }}>
          The search could not reach the City's open data portal. Please try again in a moment.
        </p>
      )}

      {searched && results !== null && (
        results.length === 0 ? (
          <div className="rounded-md p-4 text-[15px]" style={{ background: C.limestone, border: `1px solid ${C.rule}`, color: C.ink }}>
            <p className="font-semibold mb-1">No program records match "{searched}"</p>
            <p style={{ color: C.muted }}>
              That does <strong>not</strong> mean the address is lead-free, only that the program
              hasn't recorded work there. Check{' '}
              <a href={GCWW_MAP_URL} target="_blank" rel="noopener noreferrer" className="underline" style={link}>GCWW's service line map</a>{' '}
              or call GCWW at <a href={`tel:${GCWW_PHONE}`} className="underline" style={link}>{GCWW_PHONE}</a>.
            </p>
          </div>
        ) : (
          <div className="space-y-3" aria-live="polite">
            <p className="text-[13px]" style={{ color: C.muted }}>
              {results.length} record{results.length !== 1 ? 's' : ''}{results.length === 10 ? ' (first 10; add a house number to narrow)' : ''}
            </p>
            {results.map((r, i) => {
              const tone = recordTone(r);
              return (
                <div key={i} className="rounded-md p-4" style={{ background: tone.bg, border: `1px solid ${C.rule}` }}>
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div>
                      <p className="font-semibold text-[15px]" style={{ color: C.ink }}>{r.address ?? 'Address not listed'}</p>
                      {r.adminarea && (
                        <p className="text-[13px] mt-0.5" style={{ color: C.muted }}>
                          {getNeighborhood(r.adminarea)?.name ?? r.adminarea}
                        </p>
                      )}
                    </div>
                    <span className="text-[13px] font-medium px-2 py-0.5 rounded" style={{ color: tone.fg, border: `1px solid ${tone.fg}` }}>
                      {statusLabel(r)}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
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
                        <span className="font-medium" style={{ color: C.ink }}>{scopeLabel(r.replacement)}</span>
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
            <p className="text-[13px] mt-2" style={{ color: C.muted }}>
              “Private side” runs from the property line to the building; “public side” from the main
              to the property line. Both need to be lead-free.
            </p>
          </div>
        )
      )}
    </div>
  );
}

// ── What residents can do ─────────────────────────────────────────────────────

function WhatYouCanDo() {
  const out = { target: '_blank', rel: 'noopener noreferrer', className: 'link' };
  return (
    <section className="topic-do">
      <h2>What you can do</h2>
      <ul className="labels">
        <li>
          <p className="labels-name">Find out what your line is made of</p>
          <p>
            The <a href={GCWW_MAP_URL} {...out}>Water Works’ map</a> shows what it knows about each address. To ask about
            replacement, call <a href={`tel:${GCWW_PHONE}`} className="link">{GCWW_PHONE}</a>. It covers the service line only.
            Pipes, solder and faucets inside can hold lead too, above all in homes built before 1986.
          </p>
        </li>
        <li>
          <p className="labels-name">Test your water, and your child</p>
          <p>
            Anyone in Cincinnati can get a free water test kit from the <a href={GCWW_CONTACT_URL} {...out}>Water Works</a>.
            Children under six should have a blood lead test at their checkups.
          </p>
        </li>
        <li>
          <p className="labels-name">Drink less lead while you wait</p>
          <p>
            Run the cold tap for a few minutes when water has sat for hours. Use only cold water for drinking, cooking
            and baby formula. Use a filter certified to remove lead (NSF/ANSI Standard 53).
          </p>
        </li>
      </ul>
      <p>
        If you rent a home built before 1978, federal law requires the landlord to tell you about known lead paint
        hazards before you sign a lease. For help with a landlord, contact the{' '}
        <a href="https://lascinti.org/" {...out}>Legal Aid Society of Greater Cincinnati</a>.
      </p>
    </section>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function LeadSafety({ route }: { route: Route }) {
  // #lead/avondale opens the page on Avondale's records.
  const [key, setKey] = useState(getNeighborhood(route.parts[0] ?? '')?.key ?? '');
  const { map, error, loading } = useLeadStats();
  const n = NEIGHBORHOODS.find((x) => x.key === key);
  const stats = (n && map?.get(n.key)) ?? null;

  return (
    <TopicPage topic={topicAt('lead')!}>
      <CityFigures />

      <section className="topic-part">
        <h2 className="heading">What does the City know about one address?</h2>
        <AddressSearch />
      </section>

      <section className="topic-part">
        <h2 className="heading">How far along is one neighborhood?</h2>
        <label htmlFor="lead-neighborhood" className="picker-place" style={{ marginTop: 16 }}>Neighborhood</label>
        <select id="lead-neighborhood" className="select" style={{ maxWidth: 420 }} value={key} onChange={(e) => setKey(e.target.value)}>
          <option value="">Choose one</option>
          {NEIGHBORHOODS.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
        </select>
        {n && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <ProgramCard stats={stats} name={n.name} note={n.note} loading={loading} error={error} />
            <ReplacementsByYearCard stats={stats} name={n.name} loading={loading} />
          </div>
        )}
        <CityWideComparison map={map} loading={loading} here={key} />
      </section>

      <WhatYouCanDo />

      <section className="topic-aside">
        <h2 className="heading">What the City doesn’t publish</h2>
        <p>
          <strong>Which lines in a neighborhood are still lead.</strong> The open file covers about 7,000 properties
          the program has handled, not the 30,995 lines still in use.
        </p>
        <p>
          <strong>Children’s blood lead levels by neighborhood.</strong> The{' '}
          <a href={CHD_REPORT_URL} target="_blank" rel="noopener noreferrer" className="link">Health Department’s 2025 report</a>{' '}
          has maps by census tract, but not the table behind them.
        </p>
      </section>

      <p className="sources topic-sources">
        Sources: City of Cincinnati Open Data:{' '}
        <a href={DATASET_URL} target="_blank" rel="noopener noreferrer" className="link">GCWW Private-Side One-off Lead Service Line Replacement (b4xq-u3su)</a>.
        Records outside the city are left out; the Water Works also serves Cheviot, Norwood and others.
        Cincinnati Health Department. Greater Cincinnati Water Works.
      </p>
    </TopicPage>
  );
}
