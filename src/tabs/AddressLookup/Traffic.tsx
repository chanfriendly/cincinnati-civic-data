/** Crashes and work zones on state roads near the point, from the Ohio Department of Transportation (OHGO). */

import { Out } from '../../components/v2/Evidence';
import type { OHGOConstruction, OHGOIncident } from '../../types';
import { fetchOHGOConstruction, fetchOHGOIncidents } from '../../utils/api';
import { useLoad } from '../../utils/useLoad';
import type { Place } from './geocode';
import Question from './Question';

interface Traffic { incidents: OHGOIncident[]; work: OHGOConstruction[] }

const load = async ({ lat, lng }: Place): Promise<Traffic> => {
  const [incidents, work] = await Promise.all([fetchOHGOIncidents(lat, lng, 1), fetchOHGOConstruction(lat, lng, 2)]);
  return { incidents, work };
};

const some = (n: number, one: string, many: string) => (n === 1 ? `one ${one}` : `${n || 'no'} ${many}`);
const answer = ({ incidents, work }: Traffic) =>
  `Right now there ${incidents.length === 1 ? 'is' : 'are'} ${some(incidents.length, 'incident', 'incidents')} within a mile and ${some(work.length, 'work zone', 'work zones')} within two miles, on state roads.`;

function Listing({ title, rows }: { title: string; rows: Array<{ id: string; what: string; where: string; more: string }> }) {
  return (
    <div>
      <h4 className="topic-sub">{title}</h4>
      {rows.length ? (
        <ul className="near">
          {rows.slice(0, 6).map((r) => (
            <li key={r.id}>
              <span className="near-name">{r.what}</span>
              <span className="near-note">{r.where}{r.more && r.more !== r.where ? `. ${r.more}` : ''}</span>
            </li>
          ))}
        </ul>
      ) : <p className="fine">None right now.</p>}
    </div>
  );
}

export default function TrafficQuestion({ place }: { place: Place }) {
  const from = useLoad(`traffic:${place.lat},${place.lng}`, () => load(place));
  return (
    <Question
      text="Is anything blocking the highways?" from={from} asking="Asking the state about its roads…" missing="Traffic"
      answer={(d) => <p>{answer(d)}</p>}
    >
      {({ incidents, work }) => (
        <>
          <div className="topic-help">
            <Listing title="Incidents within a mile" rows={incidents.map((i) => ({
              id: i.id, what: [i.category || 'Incident', i.routeName].filter(Boolean).join(', '), where: i.location, more: i.description,
            }))} />
            <Listing title="Work zones within two miles" rows={work.map((w) => ({
              id: w.id, what: w.routeName || 'Work zone', where: w.location, more: w.description,
            }))} />
          </div>
          <p className="source-line">
            Interstates and state routes only, not City streets. Source: <Out href="https://www.ohgo.com/">OHGO</Out>, from the
            Ohio Department of Transportation.
          </p>
        </>
      )}
    </Question>
  );
}
