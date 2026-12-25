/**
 * The police pages (#police, #police/force, #police/complaints): who officers
 * stop and what happens next, when they use force, and what the Citizen
 * Complaint Authority finds when someone complains.
 *
 * Rebuilt in December 2026. Every dataset the previous version read: traffic
 * stops (ktgf-4sjh), use of force (748b-sht4), force subjects (4gu6-tz3f),
 * firearm discharges (n625-s9aa) and the legacy officer-involved shootings
 * file (r6q4-muts), now returns "authentication required": the City replaced
 * them in mid-2026 with Contact Cards (unm9-wj3w) and Use of Force Incidents
 * (7mnm-yh6m). The new releases have no separate police-shootings dataset and
 * no demographics for people force was used on. Race comes from the City's
 * dashboard, copied by hand (src/data/forceDashboard.ts).
 *
 * Reported crime is deliberately not here. It is on each neighborhood's
 * page, as rates per resident with the caveats crime data needs.
 */

import type React from 'react';
import TopicPage from '../../components/v2/TopicPage';
import { topicAt } from '../../data/topics';
import type { Route } from '../../utils/route';
import StopsSection from './StopsSection';
import ForceSection from './ForceSection';
import ComplaintsSection from './ComplaintsSection';

const SECTIONS: Record<string, React.FC> = { stops: StopsSection, force: ForceSection, complaints: ComplaintsSection };

export default function PoliceAccountability({ route }: { route: Route }) {
  const topic = topicAt('police', route.parts[0]) ?? topicAt('police')!;
  const Section = SECTIONS[topic.id];

  return (
    <TopicPage topic={topic}>
      <Section />

      <section className="topic-aside">
        <h2 className="heading">Why Cincinnati publishes this data</h2>
        <p>
          In April 2001 a Cincinnati police officer shot and killed Timothy Thomas, a 19-year-old unarmed Black
          man, in Over-the-Rhine, and days of unrest followed. Civil rights groups had already sued the City
          over racial profiling. In 2002 the City, the police union, the ACLU of Ohio and the Cincinnati Black
          United Front settled that suit with the Collaborative Agreement, and the City signed a separate
          agreement with the U.S. Department of Justice on police use of force. The Collaborative Agreement
          created the Citizen Complaint Authority and required officers to record the race of the people they
          stop, which is where the figures on stops come from.
        </p>
        <p>
          Looking for reported crime? It is on <a className="link" href="#neighborhoods/any/calls">each neighborhood’s page</a>,
          for every 1,000 residents.
        </p>
      </section>

      <p className="sources topic-sources">
        Sources: City of Cincinnati Open Data: CPD Contact Cards (unm9-wj3w), CPD Use of Force Incidents
        (7mnm-yh6m), Citizen Complaint Authority Closed Complaints (ii65-eyg6). Citizen Complaint Authority, 2023 Annual
        Report and 2024 Patterns Report. Residents by race: U.S. Census Bureau, American Community Survey 5-year estimates (table B03002).
      </p>
    </TopicPage>
  );
}
