/**
 * Who to talk to: the community council, City Council, and groups already at
 * work. Which committee and which groups depends on the question that is open.
 */

import councilFile from '../../../public/data/cincinnati_council.json';
import orgFile from '../../../public/data/cincinnati_orgs.json';
import { Out } from '../../components/v2/Evidence';
import type { Neighborhood } from '../../data/neighborhoods';
import { decider, type DeciderId } from '../../facts/deciders';
import type { QuestionId } from '../../facts/types';
import { useCouncils } from './councils';

interface Org { id: string; name: string; website: string; phone: string | null; categories: string[]; neighborhoods?: string[] }
const ORGS = orgFile.organizations as Org[];
const GROUPS_SHOWN = 5;

/** The committee and the kinds of groups that fit each question. */
const FOR_QUESTION: Record<QuestionId | 'any', { committees: DeciderId[]; groups: string[] }> = {
  any: { committees: ['councilHousing'], groups: ['civic-engagement', 'housing-eviction'] },
  who: { committees: ['councilHousing'], groups: ['civic-engagement'] },
  health: { committees: ['councilHealth'], groups: ['environmental-health'] },
  home: { committees: ['councilHousing'], groups: ['housing-eviction'] },
  calls: { committees: ['councilServices', 'councilSafety'], groups: ['civic-engagement', 'police-accountability'] },
  reach: { committees: ['councilServices'], groups: ['transit-equity', 'food-access'] },
};

export function CommunityCouncils({ nb }: { nb: Neighborhood }) {
  const { councils, names, failed } = useCouncils([nb.key]);
  return (
    <div>
      <h3>Your community council</h3>
      <p>
        Volunteers who speak for the neighborhood at City Hall. The City asks them about development, budgets and
        services. If you live, work or own property here, you can usually join.
      </p>
      {names.map((name) => {
        const c = councils?.find((x) => x.name === name);
        return (
          <div key={name} className="talk-item">
            <p className="talk-name">{name}</p>
            {c?.inactive && <p>The City lists it as inactive.</p>}
            {c?.meets && (
              <p>
                The City’s directory says it meets: {c.meets}.{c.note && ` It adds: “${c.note}.”`} Check before you go.
              </p>
            )}
            {councils && !c && <p>It isn’t in the City’s directory right now.</p>}
            {c?.site && <p><Out href={c.site}>Website</Out></p>}
            {c?.email && <p><a className="link" href={`mailto:${c.email}`}>{c.email}</a></p>}
          </div>
        );
      })}
      {names.length === 0 && <p>The City’s directory doesn’t list one for {nb.name}.</p>}
      {failed && <p>The City’s directory isn’t answering, so meeting times are missing.</p>}
    </div>
  );
}

export default function WhoToTalkTo({ nb, open }: { nb: Neighborhood; open: QuestionId | null }) {
  const fit = FOR_QUESTION[open ?? 'any'];
  // A group that works only in this part of the city comes first; one that works only elsewhere is left out.
  const groups = ORGS
    .filter((o) => o.categories.some((c) => fit.groups.includes(c)) && (!o.neighborhoods || o.neighborhoods.includes(nb.key)))
    .sort((a, b) => Number(!!b.neighborhoods) - Number(!!a.neighborhoods))
    .slice(0, GROUPS_SHOWN);
  const { clerk_phone: phone, clerk_email: email } = councilFile._meta;

  return (
    <section className="wrap nb-section" aria-labelledby="talk">
      <h2 id="talk" className="heading">Who to talk to</h2>
      <div className="talk">
        <CommunityCouncils nb={nb} />
        <div>
          <h3>City Council</h3>
          <p>All nine members represent you. There are no districts, so you can write to any of them.</p>
          {fit.committees.map((id) => {
            const d = decider(id);
            return (
              <div key={id} className="talk-item">
                <p className="talk-name">{d.name.replace('City Council, ', '')}</p>
                <p>{d.role}</p>
                <p>{d.when} <Out href={d.url}>Check the calendar</Out>.</p>
              </div>
            );
          })}
          <details className="talk-item">
            <summary className="link">All nine members</summary>
            <ul className="talk-members">
              {councilFile.members.map((m) => (
                <li key={m.name}><a className="link" href={`mailto:${m.email}`}>{m.name}</a>{m.title !== 'Councilmember' && `, ${m.title}`}</li>
              ))}
            </ul>
          </details>
          <p className="talk-item">
            To speak at a meeting, call the Clerk of Council at <a className="link" href={`tel:${phone}`}>{phone}</a> or
            write to <a className="link" href={`mailto:${email}`}>{email}</a>.
          </p>
        </div>
        <div>
          <h3>Groups already at work</h3>
          <p>Local organizations that help with this, or push for change.</p>
          {groups.map((g) => (
            <div key={g.id} className="talk-item">
              <p className="talk-name"><Out href={g.website}>{g.name}</Out></p>
              {g.phone && <p><a className="link" href={`tel:${g.phone}`}>{g.phone}</a></p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
