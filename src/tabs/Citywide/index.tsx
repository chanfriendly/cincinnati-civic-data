/**
 * Citywide tab: facts that exist only for the whole city, county or region.
 *
 * A topic belongs here when it (1) has one clear finding, (2) has a source that
 * will keep publishing, (3) cannot be split fairly between neighborhoods, and
 * (4) has no better home on another tab. Keep it to eight: to add one, take one
 * out. Stroke is the one exception to (2); its study publishes every few years.
 *
 * Data: public/data/citywide_trends.json (scripts/build_citywide.py),
 * citywide_manual.json and regional_young_stroke.json (copied by hand). The
 * headlines are written for the current values, so re-read them after an update.
 */

import React from 'react';
import { C, Section } from '../../components/ui/DesignAtoms';
import { fmtDay } from '../../utils/soql';
import trends from '../../../public/data/citywide_trends.json';
import { topicElementId } from './Topic';
import { InfantDeaths, Overdoses } from './HealthTopics';
import StrokeTopic from './StrokeTopic';
import { Homelessness, Jail, MurdersClosed } from './SafetyTopics';
import { Buses, Water } from './SystemsTopics';

const GROUPS: Array<{ title: string; topics: Array<{ id: string; name: string; Topic: React.FC }> }> = [
  {
    title: 'Life and health',
    topics: [
      { id: 'overdoses', name: 'Overdose deaths', Topic: Overdoses },
      { id: 'stroke', name: 'Stroke in younger adults', Topic: StrokeTopic },
      { id: 'infants', name: 'Infant deaths', Topic: InfantDeaths },
    ],
  },
  {
    title: 'Safety and shelter',
    topics: [
      { id: 'jail', name: 'The jail', Topic: Jail },
      { id: 'murders', name: 'Murder cases closed', Topic: MurdersClosed },
      { id: 'homelessness', name: 'Homelessness', Topic: Homelessness },
    ],
  },
  {
    title: 'Buses and water',
    topics: [
      { id: 'buses', name: 'Metro buses', Topic: Buses },
      { id: 'water', name: 'Drinking water', Topic: Water },
    ],
  },
];

// Buttons, not #links: the address bar's hash names the tab (utils/route.ts).
const goTo = (id: string) => document.getElementById(topicElementId(id))?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const Citywide: React.FC = () => (
  <div className="px-4 sm:px-8 py-2">
    <header className="page-paper rounded-md px-5 sm:px-8 pt-8 pb-7 mb-10">
      <span className="smallcaps" style={{ color: C.muted }}>Citywide</span>
      <h1
        className="serif font-medium leading-none mt-2 mb-4"
        style={{ fontSize: 'clamp(36px, 5vw, 64px)', letterSpacing: '-0.02em', color: C.ink }}
      >
        What all of Cincinnati shares.
      </h1>
      <p className="serif leading-relaxed" style={{ fontSize: 17, color: C.ink, maxWidth: 700 }}>
        Some facts can&rsquo;t be split between 50 neighborhoods. There is one county jail and one bus system. Other
        numbers, like overdose deaths, are too small in any one neighborhood to compare fairly. Many of these figures cover
        all of Hamilton County, so each topic says which area it describes.
      </p>
      <nav aria-label="Topics on this page" className="mt-6 pt-5 grid gap-6 sm:grid-cols-3" style={{ borderTop: `1px solid ${C.rule}` }}>
        {GROUPS.map(g => (
          <div key={g.title}>
            <p className="smallcaps mb-2" style={{ color: C.muted }}>{g.title}</p>
            <ul className="space-y-1.5">
              {g.topics.map(t => (
                <li key={t.id}>
                  <button type="button" onClick={() => goTo(t.id)} className="text-left text-[14px] underline underline-offset-2" style={{ color: C.riverDeep }}>
                    {t.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </header>

    <div className="space-y-14 max-w-[1200px]">
      {GROUPS.map((g, i) => (
        <Section key={g.title} num={i + 1} eyebrow={g.title}>
          {g.topics.map(({ id, Topic }) => <Topic key={id} />)}
        </Section>
      ))}
    </div>

    <p className="serif italic text-[12px] pt-6 mt-8" style={{ color: C.muted }}>
      Sources are listed under each topic. Figures were last updated {fmtDay(trends.asOf)}. These numbers show patterns; they
      do not show what caused them.
    </p>
  </div>
);

export default Citywide;
