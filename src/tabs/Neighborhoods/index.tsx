/**
 * Neighborhoods tab — Cincinnati Civic Data Platform
 *
 * Combines Neighborhood Profiles and the Neighborhood Map (Explorer) into a
 * single tab with an internal sub-nav, following the same pattern used by the
 * Housing Justice and Police Accountability tabs.
 *
 * Sub-tabs:
 *   Profiles   — deep per-neighborhood data profile (the former Tab 2)
 *   Map & Compare — choropleth map + scoring across all 50 neighborhoods (the former Explorer)
 */

import React, { useState, Suspense, useCallback } from 'react'
import LoadingSkeleton from '../../components/ui/LoadingSkeleton'
import { C } from '../../components/ui/DesignAtoms'
import { writeRoute } from '../../utils/route'

const NeighborhoodProfiles = React.lazy(() => import('../NeighborhoodProfiles'))
const NeighborhoodExplorer = React.lazy(() => import('../NeighborhoodExplorer'))

type NeighborhoodsView = 'profiles' | 'map'

const VIEWS: Array<{ id: NeighborhoodsView; label: string }> = [
  { id: 'profiles', label: 'Profiles'      },
  { id: 'map',      label: 'Map & Compare' },
]

const SubTabFallback: React.FC = () => (
  <div className="mt-6">
    <LoadingSkeleton lines={5} height="h-8" />
  </div>
)

const Neighborhoods: React.FC = () => {
  const [activeView, setActiveView] = useState<NeighborhoodsView>('profiles')

  // From the map: show that neighborhood's profile (Profiles reads the
  // neighborhood from the address bar when it mounts).
  const openProfile = useCallback((key: string) => {
    writeRoute('neighborhoods', key, true)
    setActiveView('profiles')
    window.scrollTo({ top: 0 })
  }, [])

  return (
    <div>
      <div className="page-paper" style={{ borderBottom: `1px solid ${C.rule}` }}>
        <div className="max-w-editorial mx-auto px-8 flex flex-wrap">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              onClick={() => setActiveView(v.id)}
              aria-pressed={activeView === v.id}
              className="px-5 py-3 text-[13px] font-medium transition-colors"
              style={{
                borderBottom: activeView === v.id ? `2px solid ${C.river}` : '2px solid transparent',
                color: activeView === v.id ? C.riverDeep : C.muted,
                background: 'transparent',
                fontFamily: '"Public Sans", sans-serif',
                marginBottom: -1,
              }}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>

      {activeView === 'profiles' && (
        <Suspense fallback={<SubTabFallback />}>
          <NeighborhoodProfiles onViewMap={() => setActiveView('map')} />
        </Suspense>
      )}
      {activeView === 'map' && (
        <Suspense fallback={<SubTabFallback />}>
          <NeighborhoodExplorer onOpenProfile={openProfile} />
        </Suspense>
      )}
    </div>
  )
}

export default Neighborhoods
