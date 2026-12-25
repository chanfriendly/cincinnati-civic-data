/** A street map of one address, with offenses reported nearby when there are any to show. */

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { C } from '../../components/ui/DesignAtoms';
import { addBasemap } from '../../config/basemap';

export interface Dot {
  lat: number;
  lng: number;
  /** Shown when the dot is pressed. Already safe to use as HTML. */
  html: string;
}

interface Props {
  at: { lat: number; lng: number };
  /** Said by a screen reader. */
  label: string;
  /** Draw a circle this many meters around the address, and fit the map to it. */
  radius?: number;
  dots?: Dot[];
}

export default function StreetMap({ at, label, radius, dots }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const { lat, lng } = at;

  useEffect(() => {
    const center = L.latLng(lat, lng);
    // One finger scrolls the page on a phone; two move the map.
    const map = L.map(box.current!, { scrollWheelZoom: false, dragging: !L.Browser.mobile });
    addBasemap(map);
    if (radius) {
      map.fitBounds(center.toBounds(radius * 2.1));
      L.circle(center, { radius, color: C.riverDeep, weight: 1.5, dashArray: '5 5', fill: false, interactive: false }).addTo(map);
    } else {
      map.setView(center, 16);
    }
    for (const d of dots ?? []) {
      L.circleMarker([d.lat, d.lng], { radius: 5, fillColor: C.river, fillOpacity: 0.5, color: '#fff', weight: 1 })
        .bindPopup(d.html).addTo(map);
    }
    // A plain circle, not Leaflet's pin, whose picture the build leaves out.
    L.circleMarker(center, { radius: 9, fillColor: C.ink, fillOpacity: 1, color: '#fff', weight: 3, interactive: false }).addTo(map);
    return () => { map.remove(); };
  }, [lat, lng, radius, dots]);

  return <div ref={box} role="region" aria-label={label} className="street-map" />;
}
