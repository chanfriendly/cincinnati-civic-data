/**
 * Says whether a section's figures were measured or come out of a model. This
 * page mixes the two, so every section with figures carries one, right under
 * its heading. Anything modeled also keeps its limits next to the chart.
 */

import { CertaintyMark } from '../../components/v2/Certainty';
import type { Certainty } from '../../facts/types';

const LEVEL: Record<string, Certainty> = { Modeled: 'estimated', Measured: 'counted' };

export default function Kind({ is, children }: { is: 'Modeled' | 'Measured'; children: React.ReactNode }) {
  return (
    <p className="sure kind-tag">
      <CertaintyMark level={LEVEL[is]} />
      <span><b>{is}</b> {children}</span>
    </p>
  );
}
