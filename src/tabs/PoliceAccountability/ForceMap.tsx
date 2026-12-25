/** Where police used force, as dots at the approximate places the City gives. Loaded only when there is something to map. */

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { C } from '../../components/ui/DesignAtoms';
import { addBasemap } from '../../config/basemap';
import type { Spot } from './ForceDetail';

const CITY: L.LatLngBoundsLiteral = [[39.052, -84.712], [39.221, -84.369]];

export default function ForceMap({ spots, year }: { spots: Spot[]; year: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // One finger scrolls the page on a phone; two move the map.
    const map = L.map(box.current!, { scrollWheelZoom: false, dragging: !L.Browser.mobile }).fitBounds(CITY);
    addBasemap(map);
    for (const s of spots) {
      L.circleMarker([s.lat, s.lng], { radius: 4, fillColor: C.river, fillOpacity: 0.55, color: '#fff', weight: 0.5, interactive: false }).addTo(map);
    }
    return () => { map.remove(); };
  }, [spots]);
  return <div ref={box} role="region" className="street-map" aria-label={`Map of approximate places where police used force in ${year}. The list has the same information by neighborhood.`} />;
}
