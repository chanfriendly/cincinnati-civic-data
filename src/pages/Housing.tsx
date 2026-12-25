/**
 * The five housing pages: #displacement (rising costs), and its
 * /evictions, /zoning, /incentives and /owners. Each one loads only what it needs.
 */

import React from 'react';
import TopicPage from '../components/v2/TopicPage';
import { topicAt } from '../data/topics';
import type { Route } from '../utils/route';

const DisplacementIndex = React.lazy(() => import('../tabs/Displacement'));
const Evictions = React.lazy(() => import('../tabs/Displacement/EvictionsSection'));
const Zoning = React.lazy(() => import('../tabs/Displacement/ConnectedCommunitiesSection'));
const Incentives = React.lazy(() => import('../tabs/Displacement/Incentives'));
const Owners = React.lazy(() => import('../tabs/OwnerActivity'));

export default function Housing({ route }: { route: Route }) {
  const topic = topicAt('displacement', route.parts[0]) ?? topicAt('displacement')!;
  return (
    <TopicPage topic={topic}>
      <React.Suspense fallback={<div className="page-wait" />}>
        {topic.id === 'evictions' ? <Evictions />
          : topic.id === 'zoning' ? <Zoning />
            : topic.id === 'incentives' ? <Incentives key={route.parts[1]} route={route} />
              : topic.id === 'owners' ? <Owners />
                : <DisplacementIndex key={route.parts[0]} route={route} />}
      </React.Suspense>
    </TopicPage>
  );
}
