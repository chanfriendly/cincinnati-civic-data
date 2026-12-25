/**
 * Every number we have for one neighborhood (#neighborhoods/avondale/all): the
 * reference behind the short page, for people who need the detail.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import orgs from '../../../public/data/cincinnati_orgs.json';
import { CivicOrgsPanel } from '../../components/ui';
import { NEIGHBORHOODS, tractShareNote, type Neighborhood } from '../../data/neighborhoods';
import { LIVE_GROUPS, loadLive, type LiveGroup } from '../../facts/live';
import { go } from '../../utils/route';
import { useLoad } from '../../utils/useLoad';
import BusesAndIncome from './BusesAndIncome';
import CityRecords from './CityRecords';
import LoweredRents from './LoweredRents';
import MainNumbers, { type LiveTrouble } from './MainNumbers';
import Places from './Places';
import RaceAndLoans from './RaceAndLoans';
import { recordRows } from './rows';
import { saveSpreadsheet } from './spreadsheet';

const FILE_NAME: Record<LiveGroup, string> = {
  requests: 'The City’s 311 requests', lots: 'City lot clean-ups', fire: 'Fire Department calls', crime: 'Reported crime',
};

const ORGS_CHECKED = new Date(`${orgs._meta.last_updated}T12:00:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

const PARTS = [
  { id: 'main', title: 'The main numbers', says: 'Everything on the short page, and the measures we left off it.' },
  { id: 'race', title: 'Race, income and home loans', says: 'The same measures for each group, here and across the city.' },
  { id: 'rents', title: 'Apartments with lowered rents', says: 'Homes where the federal housing department, HUD, helps with the rent, and the help is tied to the building.' },
  { id: 'buses', title: 'Buses and income', says: 'Whether frequent buses run near the people who are least likely to own a car.' },
  { id: 'records', title: 'The City’s own records', says: 'Read from the City’s open data as you look. Change the dates to see another period.' },
  { id: 'places', title: 'Places and people nearby', says: 'Where to go, and who to ask.' },
] as const;
type PartId = (typeof PARTS)[number]['id'];

function jump(id: PartId) {
  const heading = document.getElementById(`record-${id}`);
  heading?.scrollIntoView({ block: 'start' });
  heading?.focus({ preventScroll: true });
}

function Part({ id, children }: { id: PartId; children: React.ReactNode }) {
  const p = PARTS.find((x) => x.id === id)!;
  return (
    <section className="wrap record-section" aria-labelledby={`record-${id}`}>
      <h2 id={`record-${id}`} tabIndex={-1} className="heading">{p.title}</h2>
      <p className="nb-intro">{p.says}</p>
      {children}
    </section>
  );
}

export default function RecordPage({ nb }: { nb: Neighborhood }) {
  // One request per file, in the same order every time, so these are safe as hooks in a loop.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const files = LIVE_GROUPS.map((group) => ({ group, ...useLoad(group, () => loadLive(group)) }));
  const loaded = files.map((f) => f.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => recordRows(nb, loaded.flatMap((d) => d ?? [])), [nb, ...loaded]);
  const waiting = files.some((f) => !f.data && !f.error);
  const trouble: LiveTrouble[] = files.flatMap((f) => (f.error ? [{ what: FILE_NAME[f.group], error: f.error, retry: f.retry }] : []));

  // The spreadsheet waits for the City's figures, so it never comes out short without saying so.
  const [wanted, setWanted] = useState(false);
  const save = useRef(() => {});
  save.current = () => saveSpreadsheet(nb, rows);
  useEffect(() => {
    if (wanted && !waiting) { save.current(); setWanted(false); }
  }, [wanted, waiting]);

  const note = tractShareNote(nb, '2020') ?? tractShareNote(nb, '2010');
  return (
    <article className="record">
      <header className="wrap topic-top">
        <p className="nb-back no-print"><a className="link" href={`#neighborhoods/${nb.key}`}>Back to the short page</a></p>
        <h1 className="title">Every number we have for {nb.name}</h1>
        <p className="topic-answer">
          Each figure has the city beside it, how sure we are, and where it came from.
        </p>
        {nb.note && <p className="topic-know">{nb.note}</p>}
        {note && <p className="topic-know">{note}</p>}
        <div className="record-tools no-print">
          <p>
            <label htmlFor="record-nb">Neighborhood</label>
            <select id="record-nb" className="select" value={nb.key} onChange={(e) => go(`neighborhoods/${e.target.value}/all`, { stay: true })}>
              {NEIGHBORHOODS.map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}
            </select>
          </p>
          <button type="button" className="btn" onClick={() => setWanted(true)} disabled={wanted}>
            {wanted ? 'Getting the last figures…' : 'Download as a spreadsheet'}
          </button>
          <button type="button" className="btn" onClick={() => window.print()}>Print this page</button>
        </div>
        <nav className="parts-nav no-print" aria-label="On this page">
          {PARTS.map((p) => <button key={p.id} type="button" onClick={() => jump(p.id)}>{p.title}</button>)}
        </nav>
      </header>

      <Part id="main"><MainNumbers name={nb.name} rows={rows} waiting={waiting} trouble={trouble} /></Part>
      <Part id="race"><RaceAndLoans nb={nb} /></Part>
      <Part id="rents"><LoweredRents nb={nb} /></Part>
      <Part id="buses"><BusesAndIncome nb={nb} /></Part>
      <Part id="records"><CityRecords nb={nb} /></Part>
      <Part id="places">
        <Places nb={nb} />
        <div className="record-groups">
          <h3 className="record-title">Groups that can help, or push for change</h3>
          <p className="nb-intro">Most work across the whole city. We last checked these details in {ORGS_CHECKED}.</p>
          <CivicOrgsPanel neighborhood={nb.key} />
        </div>
      </Part>
    </article>
  );
}
