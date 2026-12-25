/** Choosing what goes on the sheet: a neighborhood, then a few findings from its five questions. */

import { useState } from 'react';
import { NEIGHBORHOODS, getNeighborhood, type Neighborhood } from '../../data/neighborhoods';
import { factsUnder } from '../../facts/answers';
import { factFor, standOuts } from '../../facts/facts';
import { LIVE_GROUPS, loadLive } from '../../facts/live';
import { QUESTIONS } from '../../facts/questions';
import type { Compare, Fact, QuestionId } from '../../facts/types';
import { SHEET_MAX, onSheet, replaceItems, toggleOnSheet, useSheet } from '../../sheet/store';
import { useLoad } from '../../utils/useLoad';

/** Beside each choice: how it compares, which is what makes a finding worth bringing. */
const BESIDE: Record<Compare, string> = {
  higher: 'above the city', lower: 'below the city', same: 'close to the city', unclear: 'too close to say', none: '',
};

const listed = (id: QuestionId, nb: Neighborhood): Fact[] => factsUnder(id, nb).flatMap(({ fact }) => fact ?? []);

function Choice({ fact }: { fact: Fact }) {
  const sheet = useSheet();
  const item = { nb: fact.nb.key, id: fact.measure.id };
  const on = onSheet(sheet, item);
  return (
    <label className="pick">
      <input
        type="checkbox" checked={on} disabled={!on && sheet.items.length >= SHEET_MAX}
        onChange={() => toggleOnSheet(item)}
      />
      <span className="pick-name">{fact.measure.label}</span>
      <span className="pick-value">{BESIDE[fact.compare]}</span>
    </label>
  );
}

function LiveChoices({ nb }: { nb: Neighborhood }) {
  const { data, error, retry } = useLoad('live', async () => (await Promise.all(LIVE_GROUPS.map(loadLive))).flat());
  if (error) return <p className="fine">The City’s records aren’t answering. <button type="button" className="link" onClick={retry}>Try again</button></p>;
  if (!data) return <p className="fine fact-asking" role="status">Asking the City for its records…</p>;
  return <>{data.map((m) => { const f = factFor(m, nb); return f && <Choice key={m.id} fact={f} />; })}</>;
}

export default function Picker() {
  const sheet = useSheet();
  const [chosen, setChosen] = useState<string | null>(null);
  const [open, setOpen] = useState<QuestionId | null>('home');
  const nb = getNeighborhood(chosen ?? sheet.items[0]?.nb ?? '');

  return (
    <div className="picker">
      <label className="picker-place" htmlFor="sheet-place">Neighborhood</label>
      <select id="sheet-place" className="select" value={nb?.key ?? ''} onChange={(e) => setChosen(e.target.value)}>
        <option value="" disabled>Choose one</option>
        {NEIGHBORHOODS.map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}
      </select>
      {nb && sheet.items.length === 0 && (
        <button
          type="button" className="btn" style={{ marginTop: 14, width: '100%' }}
          onClick={() => replaceItems(standOuts(nb).map((s) => ({ nb: nb.key, id: s.fact.measure.id })))}
        >
          Start with what stands out in {nb.name}
        </button>
      )}
      {nb && (
        <div className="picker-questions">
          {QUESTIONS.map((q) => (
            <section key={q.id}>
              <h3>
                <button type="button" aria-expanded={open === q.id} onClick={() => setOpen(open === q.id ? null : q.id)}>
                  <span>{q.text}</span>
                  <span className="question-toggle">{open === q.id ? 'Close' : 'Open'}</span>
                </button>
              </h3>
              {open === q.id && (q.id === 'calls' ? <LiveChoices nb={nb} /> : listed(q.id, nb).map((f) => <Choice key={f.measure.id} fact={f} />))}
            </section>
          ))}
        </div>
      )}
      {sheet.items.length >= SHEET_MAX && (
        <p className="fine" style={{ marginTop: 12 }}>That’s {SHEET_MAX}, as many as fit on one page. Take one off to add another.</p>
      )}
    </div>
  );
}
