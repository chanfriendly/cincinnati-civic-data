/**
 * Heat, trees and flooded basements (#climate/heat, #climate/basements). The
 * story that leads them is pages/ClimateStory.tsx. All three take their figures
 * from pages/story/climate.ts; read the notes at its top before you change a
 * sentence here.
 */

import type { Route } from '../../utils/route';
import Basements from './Basements';
import Heat from './Heat';

export default function Climate({ route }: { route: Route }) {
  const [part, place] = route.parts;
  return part === 'basements' ? <Basements asked={place} /> : <Heat asked={part === 'heat' ? place : part} />;
}
