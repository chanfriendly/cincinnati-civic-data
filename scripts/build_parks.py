#!/usr/bin/env python3
"""
build_parks.py — Public park land per Cincinnati neighborhood.

Output: public/data/cagis_neighborhood_parks.json
  { "<neighborhood key>": { "name", "parkCount", "acres", "asOf", "source" } }

Source: CAGIS "Parks and Green Spaces" feature layer (Hamilton County)
  https://services.arcgis.com/JyZag7oO4NteHGiq/arcgis/rest/services/Parks_and_Green_Spaces/FeatureServer/0

Method
------
* Keep publicly owned or publicly accessible green space; drop cemeteries,
  churches, schools, members-only clubs and other private land.
* Measure park area *inside each neighborhood* by sampling every park polygon
  on a 20 m grid and testing each sample point against the official SNA
  boundaries. A large park that straddles two neighborhoods is split between
  them, and overlapping park polygons are only counted once.
* Areas are computed in meters on a local equirectangular projection, so they
  do not depend on the layer's own Shape__Area field (which is in square feet
  of the Ohio South State Plane and was previously misread as square meters).
* parkCount = parks whose largest share of area lies in the neighborhood.

Run:
    python3 scripts/build_parks.py
"""

from __future__ import annotations

import math
import sys
from collections import defaultdict

from sna_common import (
    DATA_DIR, http_get_json, load_snas, log, today, write_json, _ring_contains,
)

PARKS_URL = ('https://services.arcgis.com/JyZag7oO4NteHGiq/arcgis/rest/services'
             '/Parks_and_Green_Spaces/FeatureServer/0/query')
OUT_FILE = DATA_DIR / 'cagis_neighborhood_parks.json'

EXCLUDED_TYPES = {
    'Cemetery', 'Church', 'Clubs-Members Only', 'Other Private',
    'Private Commercial', 'Schools-Private', 'Schools-Public',
}
CELL_M = 20.0
SQM_PER_ACRE = 4046.8564224


def fetch_parks() -> list[dict]:
    feats: list[dict] = []
    offset = 0
    while True:
        gj = http_get_json(PARKS_URL, {
            'where': '1=1', 'outFields': 'SHORT_NAME,PARKTYPE', 'outSR': 4326,
            'f': 'geojson', 'resultOffset': offset, 'resultRecordCount': 1000,
        }, timeout=180)
        batch = gj.get('features', [])
        feats.extend(batch)
        if len(batch) < 1000:
            return feats
        offset += len(batch)


def polygons_of(geom: dict):
    if not geom:
        return []
    if geom['type'] == 'Polygon':
        return [geom['coordinates']]
    if geom['type'] == 'MultiPolygon':
        return geom['coordinates']
    return []


def main() -> None:
    snas = load_snas()
    city_bbox = (
        min(s.bbox[0] for s in snas), min(s.bbox[1] for s in snas),
        max(s.bbox[2] for s in snas), max(s.bbox[3] for s in snas),
    )
    lat0 = (city_bbox[1] + city_bbox[3]) / 2
    m_per_deg_lat = 111_320.0
    m_per_deg_lon = 111_320.0 * math.cos(math.radians(lat0))
    dlat = CELL_M / m_per_deg_lat
    dlon = CELL_M / m_per_deg_lon
    cell_acres = (CELL_M * CELL_M) / SQM_PER_ACRE

    log('→ Fetching CAGIS parks and green spaces…')
    feats = fetch_parks()
    log(f'  {len(feats)} features')

    seen_cells: set[tuple[int, int]] = set()
    acres: dict[str, float] = defaultdict(float)
    counts: dict[str, int] = defaultdict(int)
    kept = 0

    for f in feats:
        ptype = ((f.get('properties') or {}).get('PARKTYPE') or '').strip()
        if not ptype or ptype in EXCLUDED_TYPES:
            continue
        polys = polygons_of(f.get('geometry'))
        if not polys:
            continue
        xs = [p[0] for poly in polys for p in poly[0]]
        ys = [p[1] for poly in polys for p in poly[0]]
        bx0, by0, bx1, by1 = min(xs), min(ys), max(xs), max(ys)
        if bx1 < city_bbox[0] or bx0 > city_bbox[2] or by1 < city_bbox[1] or by0 > city_bbox[3]:
            continue
        per_sna: dict[str, float] = defaultdict(float)
        i0 = math.floor((bx0 - city_bbox[0]) / dlon)
        i1 = math.ceil((bx1 - city_bbox[0]) / dlon)
        j0 = math.floor((by0 - city_bbox[1]) / dlat)
        j1 = math.ceil((by1 - city_bbox[1]) / dlat)
        for i in range(i0, i1 + 1):
            x = city_bbox[0] + (i + 0.5) * dlon
            if x < bx0 or x > bx1:
                continue
            for j in range(j0, j1 + 1):
                y = city_bbox[1] + (j + 0.5) * dlat
                if y < by0 or y > by1:
                    continue
                inside = False
                for poly in polys:
                    if _ring_contains(poly[0], x, y) and not any(
                        _ring_contains(h, x, y) for h in poly[1:]
                    ):
                        inside = True
                        break
                if not inside:
                    continue
                sna = next((s for s in snas if s.contains(x, y)), None)
                if sna is None:
                    continue
                if (i, j) not in seen_cells:
                    seen_cells.add((i, j))
                    acres[sna.key] += cell_acres
                per_sna[sna.key] += cell_acres
        if per_sna:
            kept += 1
            counts[max(per_sna, key=per_sna.get)] += 1

    stamp = today()
    out = {}
    for s in sorted(snas, key=lambda s: s.key):
        out[s.key] = {
            'name': s.name,
            'parkCount': counts.get(s.key, 0),
            'acres': round(acres.get(s.key, 0.0), 1),
            'asOf': stamp,
            'source': 'CAGIS Parks and Green Spaces',
        }
    write_json(OUT_FILE, out)
    total = sum(r['acres'] for r in out.values())
    top = sorted(out.values(), key=lambda r: -r['acres'])[:5]
    log(f'✓ {kept} parks inside the city, {total:,.0f} acres of park land')
    log('  Largest: ' + ', '.join(f"{r['name']} {r['acres']:.0f} ac" for r in top))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
