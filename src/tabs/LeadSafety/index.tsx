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

import { useMemo, useState } from 'react';
import { ErrorState } from '../../components/ui';
import { Out } from '../../components/v2/Evidence';
import LeadRecords from '../../components/v2/LeadRecords';
import TallyBars from '../../components/v2/TallyBars';
import TopicPage from '../../components/v2/TopicPage';
import { NEIGHBORHOODS, getNeighborhood, type Neighborhood } from '../../data/neighborhoods';
import { topicAt } from '../../data/topics';
import { count } from '../../facts/words';
import type { NeighborhoodLeadStats } from '../../types';
import { fetchNeighborhoodLeadStats, formatDate, searchLeadByAddress, type LeadReplacementRecord } from '../../utils/api';
import { GCWW_CONTACT_URL, GCWW_MAP_URL, LEAD_PHONE, LEAD_PHONE_WORDS, inWords } from '../../utils/lead';
import type { Route } from '../../utils/route';
import { dayOf } from '../../utils/soql';
import { useLoad } from '../../utils/useLoad';
import { Columns } from '../Citywide/charts';

const CHD_REPORT_URL = 'https://www.cincinnati-oh.gov/sites/health/assets/2025-LEAD-ANNUAL-REPORT-.pdf';
const GCWW_MILESTONE_URL = 'https://www.cincinnati-oh.gov/water/news/gcww-marks-major-milestones-in-lead-replacement/';
const DATASET_URL = 'https://data.cincinnati-oh.gov/d/b4xq-u3su';

const Call = () => <a className="link whitespace-nowrap" href={`tel:${LEAD_PHONE}`}>{LEAD_PHONE_WORDS}</a>;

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
          The Water Works says it has replaced more than <b>10,000 lead lines</b> since its first
          replacement in February 2018. In December 2021, City Council voted to cover the whole cost of
          replacing lead lines to homes, so owners pay nothing.
        </p>
      </div>
      <div className="topic-words">
        <p>
          Lead harms children most. About <b>220 children</b> a year in Cincinnati were found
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

// ── One neighborhood ──────────────────────────────────────────────────────────

/** What the program has done in one neighborhood: how its records stand, and lines replaced by year. */
function Program({ stats, nb }: { stats: NeighborhoodLeadStats | null; nb: Neighborhood }) {
  if (!stats) {
    return (
      <p className="nb-intro">
        The program’s records list no properties in {nb.name}. That doesn’t mean it has no lead lines. The{' '}
        <Out href={GCWW_MAP_URL}>Water Works’ map</Out> shows what is known about each address.
      </p>
    );
  }
  const years = Object.entries(stats.replacedByYear ?? {}).map(([label, value]) => ({ label, value }));
  const undated = stats.replacedUndated;
  return (
    <div className="topic-split lead-program">
      <div>
        <h3 className="topic-sub">Where the program’s {count(stats.total)} records in {nb.name} stand</h3>
        <TallyBars
          caption={`Water Works replacement records in ${nb.name}`}
          rows={[
            { label: 'Replaced', value: stats.replaced },
            { label: 'In progress', value: stats.inProgress },
            { label: 'Still lead, marked “do not replace”', value: stats.leadRemaining },
            { label: 'Checked, and not lead', value: stats.notLead },
            ...(stats.unknown > 0 ? [{ label: 'No status given', value: stats.unknown }] : []),
          ]}
        />
        <p className="fine">
          These are the properties the program has handled, not every water line here. A small number can mean few lead
          lines, or little work so far. The file doesn’t say why some are marked “do not replace”.{nb.note && ` ${nb.note}`}
        </p>
      </div>
      <div>
        {years.length > 0
          ? <Columns title="Lead lines replaced each year" unit="Lines replaced" rows={years}
              unfinished={{ [stats.asOf.slice(0, 4)]: `to ${dayOf(stats.asOf)}` }} />
          : <p className="fine">No finished replacements are recorded in {nb.name}.</p>}
        {years.length > 0 && (
          <p className="fine">
            {undated > 0 && `${count(undated)} finished ${undated === 1 ? 'replacement has' : 'replacements have'} no usable date and ${undated === 1 ? 'isn’t' : 'aren’t'} shown. `}
            This counts the owner’s side of the pipe, from the property line to the building.
          </p>
        )}
        <p className="source-line">
          Source: <Out href={DATASET_URL}>Water Works replacement records</Out>, from the City’s open data
          {stats.asOf && `, copied ${formatDate(stats.asOf)}`}.
        </p>
      </div>
    </div>
  );
}

// ── City-wide comparison ──────────────────────────────────────────────────────

/** Every neighborhood's records, folded away: the counts follow where the program has worked, not where the lead is. */
function CityWideComparison({ map, here }: { map: Map<string, NeighborhoodLeadStats> | null; here: string }) {
  const rows = useMemo(() => {
    if (!map) return [];
    return Array.from(map.values())
      .filter((s) => s.replaced + s.inProgress + s.leadRemaining > 0)
      .sort((a, b) => b.replaced - a.replaced);
  }, [map]);
  if (rows.length === 0) return null;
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

      {failed && <p className="trouble" role="alert">The City’s open data didn’t answer. Try again in a minute.</p>}
      <div aria-live="polite">
        {results !== null && (results.length === 0 ? (
          <p className="lead-answer">
            The program has no record that matches “{searched}”. That doesn’t mean the pipe isn’t lead: it means the program
            hasn’t recorded work there. Look for it on the <Out href={GCWW_MAP_URL}>Water Works’ map</Out>, or call <Call />.
          </p>
        ) : (
          <>
            {results.length === 1 && <p className="lead-answer">{inWords(results[0])}</p>}
            {results.length === 10 && <p className="fine">These are the first ten. Add a house number to see fewer.</p>}
            <LeadRecords records={results} places />
            <p className="fine">
              The owner’s side runs from the property line into the building, and the City’s side from the water main to the
              property line. Both need to be free of lead.
            </p>
          </>
        ))}
      </div>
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
            replacement, call <Call />. It covers the service line only.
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
  const { data: map, error, retry } = useLoad('lead', fetchNeighborhoodLeadStats);
  const n = NEIGHBORHOODS.find((x) => x.key === key);
  const stats = (n && map?.get(n.key)) ?? null;

  return (
    <TopicPage topic={topicAt('lead')!}>
      <CityFigures />

      <section className="topic-part">
        <h2 className="heading">What does the City know about one address?</h2>
        <AddressSearch />
      </section>

      <section className="topic-part picks-one">
        <h2 className="heading">How far along is one neighborhood?</h2>
        <label htmlFor="lead-neighborhood" className="picker-place" style={{ marginTop: 16 }}>Neighborhood</label>
        <select id="lead-neighborhood" className="select" style={{ maxWidth: 420 }} value={key} onChange={(e) => setKey(e.target.value)}>
          <option value="">Choose one</option>
          {NEIGHBORHOODS.map((x) => <option key={x.key} value={x.key}>{x.name}</option>)}
        </select>
        {error && <ErrorState message="The Water Works’ records didn’t load." onRetry={retry} />}
        {n && map && <Program stats={stats} nb={n} />}
        <CityWideComparison map={map} here={key} />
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
