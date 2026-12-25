/**
 * "Where this comes from": one panel, opened from any number on the 2.0 pages.
 *
 * It answers, in this order: how sure are we, where is it from, how was it
 * worked out, what can't it tell you, who decides, and what are all fifty.
 */

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { correctionLink } from '../../config/correction';
import { decider } from '../../facts/deciders';
import { certaintyLabel } from '../../facts/facts';
import type { StaticMeasure } from '../../facts/measures';
import { SOURCES } from '../../facts/sources';
import type { Fact } from '../../facts/types';
import { CertaintyMark } from './Certainty';
import Panel from './Panel';
import { placeInLine, pointsOf } from './Strip';

const Open = createContext<(fact: Fact) => void>(() => {});
export const useEvidence = () => useContext(Open);

const day = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

export function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return <a href={href} target="_blank" rel="noopener noreferrer" className="link">{children}</a>;
}

function Body({ fact }: { fact: Fact }) {
  const m = fact.measure as StaticMeasure;
  const source = SOURCES[m.source];
  const points = useMemo(() => pointsOf(m), [m]);
  const place = fact.ranked && m.city !== null ? placeInLine(points, fact.nb.key) : null;
  return (
    <div className="panel-body">
      <p className="lead" style={{ marginTop: 14 }}>{fact.sentence}</p>
      {fact.caveat && <p className="fine" style={{ marginTop: 6 }}>{fact.caveat}</p>}

      <h3>How sure are we?</h3>
      <p className="sure" style={{ fontWeight: 600 }}><CertaintyMark level={fact.certainty} /> {certaintyLabel(fact)}</p>
      <p style={{ marginTop: 4 }}>
        {fact.certaintyNote}
        {fact.range && ' If the survey were repeated many times, nine ranges out of ten would hold the true figure.'}
      </p>

      <h3>Where is it from?</h3>
      <p><Out href={source.url}>{source.name}</Out></p>
      <p>
        {m.years ?? source.years}.{' '}
        {source.copied === 'live' ? 'We read it from the City’s open data as you look.' : `We last copied it on ${day(source.copied)}.`}
      </p>

      <h3>How is it worked out?</h3>
      <p>{m.method}</p>

      <h3>What can’t it tell you?</h3>
      <ul>{m.limits.map((l) => <li key={l}>{l}</li>)}</ul>

      {m.deciders.length > 0 && (
        <>
          <h3>Who decides?</h3>
          <ul>
            {m.deciders.map((id) => {
              const d = decider(id);
              return (
                <li key={id}>
                  <strong>{d.name}.</strong> {d.role} {d.when}{' '}
                  <Out href={d.url}>{d.urlLabel}</Out>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {points.length > 5 && m.city !== null && (
        <details style={{ marginTop: 22 }}>
          <summary className="link" style={{ fontWeight: 600, fontSize: 15 }}>
            Every neighborhood{place ? `: ${fact.nb.name} is ${place}` : ''}
          </summary>
          <table className="panel-table" style={{ marginTop: 10 }}>
            <caption className="sr-only">{m.label}, every neighborhood, highest first</caption>
            <tbody>
              {(() => {
                const rows = [...points].reverse();
                const cityAt = rows.findIndex((p) => p.value < (m.city as number));
                const city = <tr key="city" className="is-city"><th scope="row">The city</th><td className="tnum">{m.format(m.city as number)}</td></tr>;
                const out = rows.map((p) => (
                  <tr key={p.key} className={p.key === fact.nb.key ? 'is-here' : undefined}>
                    <th scope="row"><a href={`#neighborhoods/${p.key}/${m.question}`}>{p.name}</a></th>
                    <td className="tnum">{m.format(p.value)}</td>
                  </tr>
                ));
                out.splice(cityAt < 0 ? out.length : cityAt, 0, city);
                return out;
              })()}
            </tbody>
          </table>
          {points.length < 50 && (
            <p className="fine" style={{ marginTop: 10 }}>
              {50 - points.length} neighborhoods are left out: no figure is published, or it mostly describes people who live somewhere else.
            </p>
          )}
        </details>
      )}

      <h3>Does this match what you see?</h3>
      <p>
        <Out href={correctionLink({ about: `${fact.nb.name}, ${m.label}`, says: fact.sentence, source: source.url })}>Tell us if we’re wrong</Out>.
        The form opens with this finding already filled in.
      </p>
    </div>
  );
}

export function EvidenceProvider({ children }: { children: React.ReactNode }) {
  const [fact, setFact] = useState<Fact | null>(null);
  const open = useCallback((f: Fact) => setFact(f), []);
  return (
    <Open.Provider value={open}>
      {children}
      {fact && (
        <Panel title={`${fact.measure.label}, ${fact.nb.name}`} onClose={() => setFact(null)}>
          <Body fact={fact} />
        </Panel>
      )}
    </Open.Provider>
  );
}
