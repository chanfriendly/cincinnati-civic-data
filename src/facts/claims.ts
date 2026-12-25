/** What stands out in each neighborhood, as short claims, for the front-door map. */

import { NEIGHBORHOODS } from '../data/neighborhoods';
import { standOuts } from './facts';

/** Up to three per place, good news and bad together, never just the worst thing. */
export const claimsByPlace = (): Record<string, string[]> =>
  Object.fromEntries(NEIGHBORHOODS.map((nb) => [nb.key, standOuts(nb).map((s) => s.fact.claim)]));
