/** Everything under #neighborhoods: choosing one, its page, its full record, and comparing all 50. */

import React from 'react';
import { EvidenceProvider } from '../components/v2/Evidence';
import { getNeighborhood } from '../data/neighborhoods';
import { isQuestion } from '../facts/questions';
import type { Route } from '../utils/route';
import Chooser from './neighborhood/Chooser';
import NeighborhoodPage from './neighborhood/NeighborhoodPage';

const RecordPage = React.lazy(() => import('./record/RecordPage'));
const Compare = React.lazy(() => import('./compare/Compare'));

export default function Neighborhoods({ route }: { route: Route }) {
  const [first, second] = route.parts;
  const nb = route.neighborhood ? getNeighborhood(route.neighborhood) : undefined;
  const question = isQuestion(second) ? second : null;

  if (nb && second === 'all') return <RecordPage nb={nb} />;
  if (nb) {
    return (
      <EvidenceProvider>
        <NeighborhoodPage key={nb.key} nb={nb} open={question} />
      </EvidenceProvider>
    );
  }
  if (first === 'compare') return <Compare parts={route.parts.slice(1)} />;
  return <Chooser question={question} unknown={first && first !== 'any' ? first : null} />;
}
