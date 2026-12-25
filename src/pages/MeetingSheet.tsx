/**
 * "Take this to a meeting": a few findings on one printed page, with how sure
 * we are, where each comes from, and where to take them.
 *
 * #sheet is yours and stays in this browser. #sheet/avondale.life,avondale.rent
 * is one that somebody shared: it carries the findings and nothing they wrote.
 */

import { useState } from 'react';
import Strip from '../components/v2/Strip';
import { CertaintyMark } from '../components/v2/Certainty';
import { SITE_HOST } from '../config/site';
import councilFile from '../../public/data/cincinnati_council.json';
import { getNeighborhood } from '../data/neighborhoods';
import { decider, type Decider, type DeciderId } from '../facts/deciders';
import { certaintyLabel } from '../facts/facts';
import { SOURCES } from '../facts/sources';
import type { Fact } from '../facts/types';
import { list } from '../facts/words';
import {
  SHEET_MAX, clearSheet, decodeItems, encodeItems, moveOnSheet, replaceItems, setAsk, toggleOnSheet, useSheet, type SheetItem,
} from '../sheet/store';
import { go, type Route } from '../utils/route';
import { useCouncils, type CommunityCouncil } from './neighborhood/councils';
import Picker from './sheet/Picker';
import { useSheetFacts, type SheetRow } from './sheet/useSheetFacts';

const ASK_MAX = 300;
const DECIDERS_SHOWN = 4;
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four'];
const SITE = SITE_HOST.replace(/^www\./, '');

const today = () => new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
const isFact = (f: Fact | null): f is Fact => !!f;

/** "Estimated, likely 23% to 27%. It is not a count of diagnoses. Source: CDC PLACES. Survey answers from 2022 and 2023." */
function smallPrint(f: Fact): string {
  const s = SOURCES[f.measure.source];
  return [`${certaintyLabel(f)}.`, f.certainty === 'rough' ? f.certaintyNote : null, f.caveat, `Source: ${s.name}. ${f.measure.years ?? s.years}.`].filter(Boolean).join(' ');
}

/** Who decides about these findings, most direct first, each once. */
function decidersFor(facts: Fact[]): DeciderId[] {
  const first = facts.flatMap((f) => f.measure.deciders.slice(0, 1));
  const second = facts.flatMap((f) => f.measure.deciders.slice(1, 2));
  return [...new Set([...first, ...second])].slice(0, DECIDERS_SHOWN);
}

/** Where and when to go; for a body that holds no public meetings, what it does. */
const decidesLine = (d: Decider) => d.when ?? d.role;

const meetsLine = (c: CommunityCouncil) =>
  c.inactive ? 'The City lists it as inactive.'
    : c.meets ? `Meets ${c.meets}.${c.note ? ` The City’s directory adds: “${c.note}.”` : ''} Check before you go.` : null;

const CLERK = `To speak at City Council, call the Clerk at ${councilFile._meta.clerk_phone}.`;

/** The whole sheet as plain text, for an email or a handout of your own. */
function asText(title: string, facts: Fact[], several: boolean, ask: string, councils: CommunityCouncil[], link: string): string {
  const deciders = decidersFor(facts).map(decider);
  return [
    `${title}: what the public records show`, `From ${SITE}, ${today()}`,
    ...(ask.trim() ? ['', 'What I’m asking for', ask.trim()] : []),
    '', 'What the records show',
    ...facts.map((f) => `- ${several ? `${f.nb.name}: ` : ''}${f.sentence}${f.detail ? ` ${f.detail}` : ''} (${smallPrint(f)})`),
    '', 'Where to take this',
    ...councils.map((c) => `- ${c.name}. ${meetsLine(c) ?? ''}`.trim()),
    ...deciders.map((d) => `- ${d.name}. ${decidesLine(d)} ${d.url}`),
    CLERK, '', `Check these figures: ${link}`,
  ].join('\n');
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers, and pages not served over https.
    const box = document.createElement('textarea');
    box.value = text;
    box.style.position = 'fixed';
    box.style.opacity = '0';
    document.body.append(box);
    box.select();
    const ok = document.execCommand('copy');
    box.remove();
    return ok;
  }
}

function CopyButton({ label, text }: { label: string; text: () => string }) {
  const [said, setSaid] = useState<string | null>(null);
  const press = async () => {
    setSaid((await copy(text())) ? 'Copied' : 'Your browser blocked copying');
    window.setTimeout(() => setSaid(null), 2500);
  };
  return <button type="button" className="btn" onClick={press}><span aria-live="polite">{said ?? label}</span></button>;
}

function Finding({ row, several, mine, index, last }: { row: SheetRow; several: boolean; mine: boolean; index: number; last: boolean }) {
  const { fact: f, item, state } = row;
  const name = f?.measure.label ?? item.id;
  return (
    <li className="paper-fact">
      <div>
        {f ? (
          <>
            <p className="paper-say">{several && <strong>{f.nb.name}. </strong>}{f.sentence}{f.detail && ` ${f.detail}`}</p>
            <p className="paper-small"><CertaintyMark level={f.certainty} /> {smallPrint(f)}</p>
          </>
        ) : (
          <p className="paper-say">
            {state === 'loading' ? 'Asking the City for this one…'
              : state === 'failed' ? 'The City’s records aren’t answering, so this finding is missing.'
                : 'This finding is no longer on the site.'}
          </p>
        )}
        {mine && (
          <p className="paper-tools">
            {index > 0 && <button type="button" className="link" onClick={() => moveOnSheet(index, -1)}>Move up<span className="sr-only">: {name}</span></button>}
            {!last && <button type="button" className="link" onClick={() => moveOnSheet(index, 1)}>Move down<span className="sr-only">: {name}</span></button>}
            <button type="button" className="link" onClick={() => toggleOnSheet(item)}>Remove<span className="sr-only">: {name}</span></button>
          </p>
        )}
      </div>
      {f && !f.parts && !f.tally && <div className="paper-picture"><Strip fact={f} /></div>}
    </li>
  );
}

export default function MeetingSheet({ route }: { route: Route }) {
  const sheet = useSheet();
  const shared = decodeItems(route.parts[0]);
  const mine = shared.length === 0;
  const items: SheetItem[] = mine ? sheet.items : shared;
  const { rows, retry } = useSheetFacts(items);
  const facts = rows.map((r) => r.fact).filter(isFact);

  const places = [...new Set(items.map((i) => i.nb))].flatMap((k) => getNeighborhood(k) ?? []);
  const several = places.length > 1;
  const title = places.length > 2 ? `${NUMBER[places.length]} Cincinnati neighborhoods` : list(places.map((p) => p.name));
  // A sheet about several places is for City Hall, not for any one community council.
  const { councils } = useCouncils(several ? [] : places.map((p) => p.key));
  const nearby = councils ?? [];
  const ask = mine ? sheet.ask : '';
  const link = `${window.location.origin}${window.location.pathname}#sheet/${encodeItems(items)}`;

  return (
    <div className="wrap sheet">
      <header className="sheet-top no-print">
        <h1 className="title">{mine ? 'Your meeting sheet' : 'A sheet someone shared'}</h1>
        <p className="lead" style={{ marginTop: 14, maxWidth: '44rem' }}>
          {mine
            ? `Pick up to ${NUMBER[SHEET_MAX].toLowerCase()} findings and say what you want. You get one page to print, with where each finding comes from and who decides.`
            : 'These are the findings they picked. Print it as it is, or make it your own.'}
        </p>
        {items.length > 0 && (
          <div className="sheet-actions">
            <button type="button" className="btn btn-main" onClick={() => window.print()}>Print it</button>
            <CopyButton label="Copy as text" text={() => asText(title, facts, several, ask, nearby, link)} />
            <CopyButton label="Copy a link" text={() => link} />
            {mine
              ? <button type="button" className="link" onClick={clearSheet}>Start over</button>
              : (
                <button type="button" className="btn" onClick={() => { replaceItems(shared); go('sheet', { stay: true }); }}>
                  {sheet.items.length ? 'Replace mine with this one' : 'Make it mine'}
                </button>
              )}
          </div>
        )}
        {mine && items.length > 0 && (
          <p className="fine" style={{ marginTop: 10 }}>
            It’s saved in this browser and nowhere else. A link carries the findings, not what you wrote.
          </p>
        )}
        {rows.some((r) => r.state === 'failed') && (
          <p style={{ marginTop: 10 }}>Some findings didn’t load. <button type="button" className="link" onClick={retry}>Try again</button></p>
        )}
      </header>

      <div className={mine ? 'sheet-desk' : ''}>
        {mine && <aside className="no-print" aria-label="Choose findings"><Picker /></aside>}
        {items.length === 0 ? (
          <div className="paper paper-empty no-print">
            <p className="heading">Nothing on it yet.</p>
            <p>Choose a neighborhood, then tick the findings you want. You can also add them from any neighborhood’s page.</p>
          </div>
        ) : (
          <article className="paper" aria-label="The page as it prints">
            <header className="paper-top">
              <h2>{title}</h2>
              <p>What the public records show. From {SITE}, {today()}.</p>
            </header>

            <section>
              <h3>What I’m asking for</h3>
              {mine && (
                <textarea
                  className="no-print" rows={3} maxLength={ASK_MAX} value={sheet.ask} onChange={(e) => setAsk(e.target.value)}
                  aria-label="What I’m asking for" placeholder="What should change, and who should do it? One or two sentences."
                />
              )}
              {ask.trim()
                ? <p className="paper-ask print-only">{ask.trim()}</p>
                : <div className={`paper-lines ${mine ? 'print-only' : ''}`} aria-hidden="true"><i /><i /></div>}
            </section>

            <section>
              <h3>What the records show</h3>
              <ul>
                {rows.map((r, i) => (
                  <Finding key={`${r.item.nb}.${r.item.id}`} row={r} several={several} mine={mine} index={i} last={i === rows.length - 1} />
                ))}
              </ul>
            </section>

            <section>
              <h3>Where to take this</h3>
              <ul className="paper-bodies">
                {nearby.map((c) => (
                  <li key={c.name}><strong>{c.name}.</strong> {meetsLine(c)}{c.email && ` ${c.email}`}</li>
                ))}
                {decidersFor(facts).map(decider).map((d) => (
                  <li key={d.name}><strong>{d.name}.</strong> {decidesLine(d)}</li>
                ))}
              </ul>
              <p className="paper-small">
                {CLERK} Meeting times change, so check first: cincinnatioh.legistar.com.
              </p>
            </section>

            <footer>
              Cincinnati Civic Data is independent of the City. Check these figures, or tell us if one is wrong, at {SITE}.
            </footer>
          </article>
        )}
      </div>
    </div>
  );
}
