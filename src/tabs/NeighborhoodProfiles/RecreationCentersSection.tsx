/**
 * RecreationCentersSection — Cincinnati Recreation Commission (CRC) centers
 * in and near the selected neighborhood.
 *
 * Source: /data/recreation_centers.json (scripts/build_recreation_centers.py,
 * from CRC's own website; coordinates from City permit records; neighborhood
 * by point-in-polygon). Shows centers inside the neighborhood first, then the
 * nearest others, because many residents use a center just across a
 * neighborhood line.
 */

import { useState, useEffect, useMemo } from 'react';
import { stripNeighborhoodName } from '../../utils/api';
import { DataCard, DataAttribution } from '../../components/ui';
import { C } from '../../components/ui/DesignAtoms';
import transitData from '../../../public/data/neighborhood_transit_equity.json';

interface Props {
  neighborhood: string;
}

interface RecCenter {
  name: string;
  address: string;
  phone: string | null;
  url: string;
  lat: number;
  lon: number;
  neighborhood: string | null;
  neighborhoodName: string | null;
}

// Neighborhood centers (population-weighted ring average) from the transit file
const CENTERS = new Map(
  (transitData as unknown as { key: string; lat: number; lon: number }[]).map((t) => [t.key, t]),
);

function miles(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function RecreationCentersSection({ neighborhood }: Props) {
  const [centers, setCenters] = useState<RecCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/data/recreation_centers.json')
      .then((r) => r.json())
      .then(setCenters)
      .catch(() => setError('Failed to load recreation center data'))
      .finally(() => setLoading(false));
  }, []);

  const key = stripNeighborhoodName(neighborhood);

  const list = useMemo(() => {
    const here = CENTERS.get(key);
    return centers
      .map((c) => ({ ...c, dist: here ? miles(here.lat, here.lon, c.lat, c.lon) : null, inside: c.neighborhood === key }))
      .sort((a, b) => Number(b.inside) - Number(a.inside) || (a.dist ?? 0) - (b.dist ?? 0))
      .filter((c, i) => c.inside || i < 3)
      .slice(0, 4);
  }, [centers, key]);

  return (
    <DataCard title="Recreation centers" loading={loading} error={error} empty={!loading && !error && list.length === 0}>
      <div className="space-y-3">
        {!list.some((c) => c.inside) && list.length > 0 && (
          <p className="text-[12px]" style={{ color: C.muted }}>
            No CRC recreation center in {neighborhood}. Nearest:
          </p>
        )}
        {list.map((c) => (
          <div key={c.url} className="flex items-start justify-between gap-3 pb-2" style={{ borderBottom: `1px solid ${C.rule}` }}>
            <div className="min-w-0">
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-[13px] font-medium hover:underline" style={{ color: C.ink }}>
                {c.name}
              </a>
              <div className="text-[11px]" style={{ color: C.muted }}>
                {c.address}{!c.inside && c.neighborhoodName ? ` · ${c.neighborhoodName}` : ''}
              </div>
              {c.phone && (
                <a href={`tel:${c.phone}`} className="text-[11px] hover:underline" style={{ color: C.river }}>{c.phone}</a>
              )}
            </div>
            {c.dist != null && !c.inside && (
              <span className="text-[11px] tnum shrink-0" style={{ color: C.muted }}>{c.dist.toFixed(1)} mi</span>
            )}
          </div>
        ))}
        <p className="text-[11px]" style={{ color: C.muted }}>
          Hours and programs change by season; check the center's page or call before going.
        </p>
        <DataAttribution source="Cincinnati Recreation Commission" url="https://www.cincinnati-oh.gov/crc/find-a-facility/recreation-center/" />
      </div>
    </DataCard>
  );
}
