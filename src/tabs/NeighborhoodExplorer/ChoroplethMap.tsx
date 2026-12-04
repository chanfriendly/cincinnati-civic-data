/**
 * Map of the 50 neighborhoods shaded by the user's overall score.
 *
 * Five classes of one hue, light (low) to dark (high), stepped evenly in
 * perceived lightness (OKLab). Neighborhoods without data for every chosen
 * measure are drawn hollow with a dashed outline, so "no data" never looks
 * like a low score. The ranked list below the map carries the same
 * information for keyboard and screen-reader users.
 */

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { NeighborhoodScore } from '../../types';
import { C } from '../../components/ui/DesignAtoms';
import { escapeHtml } from '../../utils/address';
import type { Boundaries } from './data';

export const SCORE_CLASSES = [
  { min: 80, label: '80–100', color: '#1f3f43' },
  { min: 60, label: '60–79', color: '#2d666c' },
  { min: 40, label: '40–59', color: '#3f8e98' },
  { min: 20, label: '20–39', color: '#75b4bd' },
  { min: 0, label: '0–19', color: '#bbd7db' },
];

export function scoreColor(score: number): string {
  return (SCORE_CLASSES.find((c) => score >= c.min) ?? SCORE_CLASSES[SCORE_CLASSES.length - 1]).color;
}

interface Props {
  boundaries: Boundaries | null;
  scores: NeighborhoodScore[];
  selectedKey: string | null;
  onSelect: (key: string) => void;
  anyDimensionEnabled: boolean;
}

export default function ChoroplethMap({ boundaries, scores, selectedKey, onSelect, anyDimensionEnabled }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.GeoJSON | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  useEffect(() => {
    if (!container.current || map.current) return;
    map.current = L.map(container.current, { scrollWheelZoom: false }).setView([39.135, -84.51], 11);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map.current);
    return () => {
      map.current?.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m || !boundaries) return;
    layer.current?.remove();
    const byKey = new Map(scores.map((s) => [s.key, s]));

    layer.current = L.geoJSON(boundaries as unknown as GeoJSON.GeoJsonObject, {
      style: (feature) => {
        const key = feature?.properties?.key as string;
        const s = byKey.get(key);
        const shaded = anyDimensionEnabled && s && !s.hasInsufficientData;
        const selected = key === selectedKey;
        return {
          fillColor: shaded ? scoreColor(s.compositeScore) : C.paper,
          fillOpacity: shaded ? 0.85 : anyDimensionEnabled ? 0.5 : 0.15,
          color: selected ? C.ochre : anyDimensionEnabled && !shaded ? C.muted : '#ffffff',
          weight: selected ? 3 : 1,
          dashArray: anyDimensionEnabled && !shaded ? '4 3' : undefined,
        };
      },
      onEachFeature: (feature, l) => {
        const key = feature.properties?.key as string;
        const s = byKey.get(key);
        const name = s?.name ?? String(feature.properties?.SNA_NAME ?? '');
        const detail = !anyDimensionEnabled
          ? 'Choose measures to see scores'
          : s && !s.hasInsufficientData
            ? `Score ${s.compositeScore} of 100`
            : 'Not enough data for your choices';
        l.bindTooltip(`<strong>${escapeHtml(name)}</strong><br/>${detail}`, { sticky: true });
        l.on('click', () => onSelectRef.current(key));
      },
    }).addTo(m);

    if (selectedKey) {
      layer.current.eachLayer((l) => {
        const f = (l as L.GeoJSON).feature as GeoJSON.Feature | undefined;
        if (f?.properties?.key === selectedKey) (l as L.Path).bringToFront();
      });
    }
  }, [boundaries, scores, selectedKey, anyDimensionEnabled]);

  // Fit the city once the outlines arrive
  useEffect(() => {
    if (map.current && layer.current && boundaries) {
      map.current.fitBounds(layer.current.getBounds(), { padding: [8, 8] });
    }
    // only when the outlines first load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boundaries]);

  return (
    <div className="relative w-full h-full" style={{ minHeight: 460 }}>
      <div
        ref={container}
        className="w-full h-full rounded-md overflow-hidden"
        style={{ minHeight: 460, border: `1px solid ${C.rule}` }}
        role="region"
        aria-label="Map of neighborhoods shaded by score; the same ranking is listed below the map"
      />
      {!boundaries && (
        <div className="absolute inset-0 rounded-md flex items-center justify-center" style={{ background: C.limestone }}>
          <p className="text-sm" style={{ color: C.muted }}>Loading the neighborhood map…</p>
        </div>
      )}
      {anyDimensionEnabled && boundaries && (
        <div
          className="absolute left-2 bottom-2 z-[400] rounded-md px-3 py-2 text-[11px] shadow"
          style={{ background: 'rgba(251,248,243,0.95)', color: C.ink, border: `1px solid ${C.rule}` }}
        >
          <div className="font-semibold mb-1">Score</div>
          <ul className="space-y-0.5">
            {SCORE_CLASSES.map((c) => (
              <li key={c.label} className="flex items-center gap-2">
                <span aria-hidden style={{ width: 14, height: 10, background: c.color, display: 'inline-block', borderRadius: 2 }} />
                {c.label}
              </li>
            ))}
            <li className="flex items-center gap-2">
              <span aria-hidden style={{ width: 14, height: 10, display: 'inline-block', borderRadius: 2, border: `1px dashed ${C.muted}`, background: C.paper }} />
              Not enough data
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}
