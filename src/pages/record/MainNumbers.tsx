/** The main table: every figure, next to the city, with how sure we are and where it is from. */

import { CertaintyMark, CERTAINTY_WORDS } from '../../components/v2/Certainty';
import { Out } from '../../components/v2/Evidence';
import Point from '../../components/v2/Point';
import { QUESTIONS } from '../../facts/questions';
import { SOURCES, type SourceId } from '../../facts/sources';
import type { RecordRow } from './rows';

export interface LiveTrouble { what: string; error: string; retry: () => void }

const NAME = Object.fromEntries(CERTAINTY_WORDS.map((c) => [c.level, c.name]));

export default function MainNumbers({ name, rows, waiting, trouble }: {
  name: string; rows: RecordRow[]; waiting: boolean; trouble: LiveTrouble[];
}) {
  const sources = [...new Set(rows.map((r) => r.source))] as SourceId[];
  return (
    <>
      <table className="source-table record-table record-main">
        <caption className="sr-only">Every figure we have for {name}, next to the whole city</caption>
        <thead>
          <tr>
            <th scope="col">What</th><th scope="col">Here</th><th scope="col">Whole city</th>
            <th scope="col">Likely range</th><th scope="col">How sure</th><th scope="col">Source</th>
          </tr>
        </thead>
        {QUESTIONS.map((q) => (
          <tbody key={q.id}>
            <tr className="record-group"><th scope="rowgroup" colSpan={6}>{q.text}</th></tr>
            {rows.filter((r) => r.question === q.id).map((r) => (
              <tr key={r.id}>
                <th scope="row">{r.label}</th>
                <td data-label="Here" className="record-here">{r.here}</td>
                <td data-label="Whole city">{r.whole}</td>
                <td data-label="Likely range">{r.likely}</td>
                <td data-label="How sure">
                  {r.certainty && <span className="record-sure"><CertaintyMark level={r.certainty} /> {NAME[r.certainty]}</span>}
                </td>
                <td data-label="Source">{SOURCES[r.source].short}</td>
              </tr>
            ))}
            {q.id === 'calls' && waiting && (
              <tr><td colSpan={6} role="status" className="fact-asking">Asking the City for its records of the last 12 months…</td></tr>
            )}
            {q.id === 'calls' && trouble.map((t) => (
              <tr key={t.what}>
                <td colSpan={6}>
                  {t.what} can’t be shown right now. {t.error}{' '}
                  <button type="button" className="link" onClick={t.retry}>Try again</button>
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>

      <Point title="What “counted,” “estimated” and “rough” mean">
        {CERTAINTY_WORDS.map((c) => <p key={c.level}><strong>{c.name}.</strong> {c.means}</p>)}
        <p>
          The likely range is where the true figure most likely falls. If the survey were repeated many times, nine
          ranges out of ten would hold it.
        </p>
      </Point>
      <Point title="Where each figure comes from, and from when">
        <ul>
          {sources.map((id) => (
            <li key={id}><Out href={SOURCES[id].url}>{SOURCES[id].name}</Out>. {SOURCES[id].years}.</li>
          ))}
        </ul>
      </Point>
    </>
  );
}
