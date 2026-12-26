/**
 * Topics whose figures exist only for the whole city, county or region.
 * Each one is a page: #citywide/overdoses. The bare #citywide lists every
 * question, as Topics does.
 *
 * A topic belongs here when it (1) has one clear finding, (2) has a source that
 * will keep publishing, (3) cannot be split fairly between neighborhoods, and
 * (4) has no better home on another page. Keep it to eight: to add one, take one
 * out. Stroke is the one exception to (2); its study publishes every few years.
 *
 * Data: public/data/citywide_trends.json (scripts/build_citywide.py),
 * citywide_manual.json and regional_young_stroke.json (copied by hand). The
 * words are written for the current values, so re-read them after an update.
 */

import type React from 'react';
import Topics from '../../pages/Topics';
import type { Route } from '../../utils/route';
import { InfantDeaths, Overdoses } from './HealthTopics';
import StrokeTopic from './StrokeTopic';
import Homelessness from './HomelessTopic';
import Murders from './MurderTopic';
import { Jail } from './SafetyTopics';
import { Buses, Water } from './SystemsTopics';

const PAGES: Record<string, React.FC> = {
  overdoses: Overdoses,
  stroke: StrokeTopic,
  infants: InfantDeaths,
  jail: Jail,
  murders: Murders,
  homelessness: Homelessness,
  buses: Buses,
  water: Water,
};

export default function Citywide({ route }: { route: Route }) {
  const Page = PAGES[route.parts[0]] ?? Topics;
  return <Page />;
}
