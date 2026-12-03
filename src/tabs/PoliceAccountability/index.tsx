/**
 * Police tab — what the City publishes about police actions: who officers
 * stop and what happens next, when they use force, and what the Citizen
 * Complaint Authority found when residents complained.
 *
 * Rebuilt in December 2026. Every dataset the previous version read — traffic
 * stops (ktgf-4sjh), use of force (748b-sht4), force subjects (4gu6-tz3f),
 * firearm discharges (n625-s9aa) and the legacy officer-involved shootings
 * file (r6q4-muts) — now returns "authentication required": the City replaced
 * them in mid-2026 with Contact Cards (unm9-wj3w) and Use of Force Incidents
 * (7mnm-yh6m). The new releases have no separate police-shootings dataset and
 * no demographics for people force was used on; the sections say so.
 *
 * Reported crime is deliberately not on this tab. It is on each neighborhood
 * profile, as rates per resident with the caveats crime data needs.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { C } from '../../components/ui/DesignAtoms';
import StopsSection from './StopsSection';
import ForceSection from './ForceSection';
import ComplaintsSection from './ComplaintsSection';

type Section = 'stops' | 'force' | 'complaints';

export default function PoliceAccountability() {
  const { t } = useTranslation();
  const [section, setSection] = useState<Section>('stops');

  const sections: { id: Section; label: string }[] = [
    { id: 'stops', label: t('police.stops', 'Stops') },
    { id: 'force', label: t('police.useOfForce', 'Use of force') },
    { id: 'complaints', label: t('police.complaints', 'Complaints') },
  ];

  return (
    <div className="px-8 py-2">
      <div className="rounded-md p-4 my-5" style={{ background: C.limestone, borderLeft: `3px solid ${C.river}` }}>
        <p className="text-[13px] font-semibold mb-1" style={{ color: C.riverDeep }}>
          {t('police.contextTitle', 'Police records — read with context')}
        </p>
        <p className="text-[13px] leading-relaxed" style={{ color: C.ink }}>
          {t('police.contextBody', 'This page shows what the City of Cincinnati publishes about police actions: who officers stop and what happens next, when they use force, and what happens to complaints about officers. Officers and investigators create these records. They show what was written down, not everything that happened, and a pattern in them does not on its own show why it happened.')}
        </p>
        <p className="text-[12px] mt-1.5 leading-relaxed" style={{ color: C.muted }}>
          {t('police.crimeElsewhere', 'Reported crime is on each neighborhood’s page under Neighborhoods, shown per resident.')}
        </p>
      </div>

      <div className="flex flex-wrap mb-5" style={{ borderBottom: `1px solid ${C.rule}` }}>
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={section === s.id}
            onClick={() => setSection(s.id)}
            className="px-5 py-3 text-[13px] font-medium"
            style={{
              borderBottom: section === s.id ? `2px solid ${C.river}` : '2px solid transparent',
              color: section === s.id ? C.riverDeep : C.muted,
              background: 'transparent',
              marginBottom: -1,
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      {section === 'stops' && <StopsSection />}
      {section === 'force' && <ForceSection />}
      {section === 'complaints' && <ComplaintsSection />}

      <section className="rounded-md p-5 mt-8" style={{ background: C.paper, border: `1px solid ${C.rule}` }}>
        <h2 className="smallcaps mb-2" style={{ color: C.muted }}>Why Cincinnati publishes this data</h2>
        <p className="text-[13px] leading-relaxed" style={{ color: C.ink }}>
          In April 2001 a Cincinnati police officer shot and killed Timothy Thomas, a 19-year-old unarmed Black
          man, in Over-the-Rhine, and days of unrest followed. Civil rights groups had already sued the City
          over racial profiling. In 2002 the City, the police union, the ACLU of Ohio and the Cincinnati Black
          United Front settled that suit with the Collaborative Agreement, and the City signed a separate
          agreement with the U.S. Department of Justice on police use of force. The Collaborative Agreement
          created the Citizen Complaint Authority and required officers to record the race of the people they
          stop, which is where the stop data on this page comes from.
        </p>
      </section>

      <p className="serif italic text-[12px] pt-6 mt-6" style={{ color: C.muted, borderTop: `1px solid ${C.rule}` }}>
        Sources: City of Cincinnati Open Data — CPD Contact Cards (unm9-wj3w), CPD Use of Force Incidents
        (7mnm-yh6m), Citizen Complaint Authority Closed Complaints (ii65-eyg6). Population by race: U.S. Census
        Bureau, American Community Survey 5-year estimates (table B03002).
      </p>
    </div>
  );
}
