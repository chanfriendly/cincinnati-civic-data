#!/usr/bin/env python3
"""
build_crosswalk.py — Census tract → Cincinnati neighborhood (SNA) crosswalk.

Every neighborhood figure on the site that comes from tract-level data (ACS,
CDC PLACES, life expectancy, HMDA, EPA air toxics) is apportioned with the
weights this script produces. See scripts/sna_common.py for the rationale and
the aggregation rules.

Method
------
1. Download the City's official 2020 Statistical Neighborhood Approximation
   (SNA) polygons (50 neighborhoods).
2. Download every 2020 and 2010 census block in Hamilton County from the
   Census Bureau's TIGERweb service, with its population (POP100), housing
   units (HU100) and internal point.
3. Test each block's internal point against the SNA polygons. Blocks outside
   every polygon are outside the city and are dropped.
4. For each tract, sum block population by neighborhood. A tract's weight in a
   neighborhood is (residents of the tract living in that neighborhood) /
   (all residents of the tract).

Two vintages are built because sources use different tract boundaries:
2020 tracts (ACS 2020+, CDC PLACES, HMDA 2022+) and 2010 tracts (CDC USALEEP
life expectancy, USDA Food Access Research Atlas 2019, EPA AirToxScreen 2019).

Outputs
-------
  public/data/sna_boundaries.geojson    simplified SNA polygons for the web app
  public/data/tract_sna_crosswalk.json  weights for both tract vintages

Run:
    python3 scripts/build_crosswalk.py
"""

from __future__ import annotations

import math
import sys
from collections import defaultdict

from sna_common import (
    CROSSWALK_PATH, SNA_BOUNDARIES_PATH, STATE_FIPS, COUNTY_FIPS,
    http_get_json, log, snas_from_geojson, sync_neighborhood_table, today, write_json,
)

SNA_SOURCE_URL = (
    'https://opendata.arcgis.com/datasets/572561553c9e4d618d2d7939c5261d46_0.geojson'
)
SNA_SOURCE_PAGE = 'https://data-cagisportal.opendata.arcgis.com/datasets/572561553c9e4d618d2d7939c5261d46_0'

BLOCK_LAYERS = {
    '2020': 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/2',
    '2010': 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_Census2010/MapServer/18',
}

# Douglas–Peucker tolerance for the web copy of the polygons, in degrees.
# 0.00003° ≈ 3 m: invisible at neighborhood zoom, shrinks the file ~5x.
SIMPLIFY_TOLERANCE = 0.00003
COORD_DECIMALS = 5  # ≈ 1 m


# ── Geometry simplification (for the web copy only) ───────────────────────────

def _perp_dist(p, a, b) -> float:
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return math.hypot(x - x1, y - y1)
    t = max(0.0, min(1.0, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
    return math.hypot(x - (x1 + t * dx), y - (y1 + t * dy))


def _douglas_peucker(points, tol):
    if len(points) < 3:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        s, e = stack.pop()
        best, idx = 0.0, -1
        for i in range(s + 1, e):
            d = _perp_dist(points[i], points[s], points[e])
            if d > best:
                best, idx = d, i
        if idx != -1 and best > tol:
            keep[idx] = True
            stack.append((s, idx))
            stack.append((idx, e))
    return [p for p, k in zip(points, keep) if k]


def _simplify_ring(ring):
    pts = [(round(p[0], COORD_DECIMALS), round(p[1], COORD_DECIMALS)) for p in ring]
    simplified = _douglas_peucker(pts, SIMPLIFY_TOLERANCE)
    if len(simplified) < 4:  # keep tiny rings valid
        simplified = pts
    if simplified[0] != simplified[-1]:
        simplified.append(simplified[0])
    return [list(p) for p in simplified]


def simplify_feature_collection(gj: dict) -> dict:
    out = []
    for f in gj['features']:
        p = f['properties']
        g = f['geometry']
        if g['type'] == 'Polygon':
            coords = [_simplify_ring(r) for r in g['coordinates']]
        else:
            coords = [[_simplify_ring(r) for r in poly] for poly in g['coordinates']]
        out.append({
            'type': 'Feature',
            'properties': {
                'SNA_NAME': p['SNA_NAME'],
                'SNA_NUMBER': p.get('SNA_NUMBER'),
                'ACRES': round(float(p.get('ACRES') or 0), 1),
            },
            'geometry': {'type': g['type'], 'coordinates': coords},
        })
    out.sort(key=lambda f: f['properties']['SNA_NAME'])
    return {
        'type': 'FeatureCollection',
        'name': 'Cincinnati Statistical Neighborhood Approximations (SNA) 2020',
        'source': SNA_SOURCE_PAGE,
        'note': f'Simplified for web display (Douglas-Peucker, {SIMPLIFY_TOLERANCE}°). '
                'Built by scripts/build_crosswalk.py.',
        'asOf': today(),
        'features': out,
    }


# ── Census blocks ─────────────────────────────────────────────────────────────

def fetch_blocks(layer_url: str) -> list[dict]:
    where = f"STATE='{STATE_FIPS}' AND COUNTY='{COUNTY_FIPS}'"
    blocks: list[dict] = []
    offset = 0
    page = 2000
    while True:
        data = http_get_json(f'{layer_url}/query', {
            'where': where,
            'outFields': 'GEOID,TRACT,POP100,HU100,INTPTLAT,INTPTLON',
            'returnGeometry': 'false',
            'orderByFields': 'GEOID',
            'resultOffset': offset,
            'resultRecordCount': page,
            'f': 'json',
        }, timeout=120)
        if 'error' in data:
            raise RuntimeError(f"TIGERweb error: {data['error']}")
        feats = data.get('features', [])
        blocks.extend(f['attributes'] for f in feats)
        if len(feats) < page and not data.get('exceededTransferLimit'):
            break
        offset += len(feats)
        if not feats:
            break
    return blocks


def build_vintage(vintage: str, snas) -> tuple[dict, dict]:
    log(f'→ Fetching {vintage} census blocks for Hamilton County…')
    blocks = fetch_blocks(BLOCK_LAYERS[vintage])
    log(f'  {len(blocks):,} blocks')

    tracts: dict[str, dict] = {}
    nbhd_pop: dict[str, float] = defaultdict(float)
    nbhd_hu: dict[str, float] = defaultdict(float)
    county_pop = city_pop = 0.0

    for b in blocks:
        geoid_block = str(b['GEOID'])
        tract_geoid = geoid_block[:11]
        pop = float(b.get('POP100') or 0)
        hu = float(b.get('HU100') or 0)
        lat = float(b['INTPTLAT'])
        lon = float(b['INTPTLON'])
        county_pop += pop
        t = tracts.setdefault(tract_geoid, {
            'pop': 0.0, 'hu': 0.0, 'parts': defaultdict(float),
            'huParts': defaultdict(float),
        })
        t['pop'] += pop
        t['hu'] += hu
        sna = None
        for s in snas:
            if s.contains(lon, lat):
                sna = s
                break
        if sna is None:
            continue
        city_pop += pop
        t['parts'][sna.key] += pop
        t['huParts'][sna.key] += hu
        nbhd_pop[sna.key] += pop
        nbhd_hu[sna.key] += hu

    out_tracts = {}
    for geoid in sorted(tracts):
        t = tracts[geoid]
        parts = {k: int(round(v)) for k, v in sorted(t['parts'].items()) if v > 0}
        hu_parts = {k: int(round(v)) for k, v in sorted(t['huParts'].items()) if v > 0}
        out_tracts[geoid] = {
            'pop': int(round(t['pop'])),
            'hu': int(round(t['hu'])),
            'parts': parts,        # residents of this tract in each neighborhood
            'huParts': hu_parts,   # housing units of this tract in each neighborhood
        }

    log(f'  County population {county_pop:,.0f}; inside SNA polygons {city_pop:,.0f}')
    in_city = sum(1 for t in out_tracts.values() if t['parts'] or t['huParts'])
    split = sum(1 for t in out_tracts.values() if len(t['parts']) > 1)
    log(f'  {in_city} tracts touch the city; {split} are split across neighborhoods')
    summary = {
        'countyPopulation': int(county_pop),
        'cityPopulation': int(city_pop),
        'tractsInCity': in_city,
        'tractsSplit': split,
        'blocks': len(blocks),
    }
    return out_tracts, {'pop': dict(nbhd_pop), 'hu': dict(nbhd_hu), 'summary': summary}


def main() -> None:
    log('→ Fetching official SNA polygons…')
    gj = http_get_json(SNA_SOURCE_URL, timeout=180)
    snas = snas_from_geojson(gj)
    if len(snas) != 50:
        log(f'WARNING: expected 50 SNAs, got {len(snas)}')
    log(f'  {len(snas)} neighborhoods')

    simplified = simplify_feature_collection(gj)
    write_json(SNA_BOUNDARIES_PATH, simplified, indent=None)
    log(f'✓ Wrote {SNA_BOUNDARIES_PATH.relative_to(SNA_BOUNDARIES_PATH.parents[2])}')

    tracts_by_vintage = {}
    stats = {}
    for vintage in ('2020', '2010'):
        tracts, st = build_vintage(vintage, snas)
        tracts_by_vintage[vintage] = tracts
        stats[vintage] = st

    neighborhoods = {}
    for s in snas:
        neighborhoods[s.key] = {
            'name': s.name,
            'sna': s.sna_name,
            'snaNumber': s.number,
            'acres': round(float(s.acres or 0), 1),
            'population2020': int(round(stats['2020']['pop'].get(s.key, 0))),
            'housingUnits2020': int(round(stats['2020']['hu'].get(s.key, 0))),
            'population2010': int(round(stats['2010']['pop'].get(s.key, 0))),
        }
        if neighborhoods[s.key]['population2020'] == 0:
            log(f'WARNING: {s.name} has no 2020 population assigned')

    doc = {
        'meta': {
            'description': (
                'Population-weighted crosswalk from Hamilton County census tracts '
                'to Cincinnati Statistical Neighborhood Approximations (SNAs). '
                'parts[sna] = residents of the tract whose census block lies in that '
                'neighborhood (2020 or 2010 decennial census, POP100). Tract residents '
                'outside every SNA live outside the city and are excluded.'
            ),
            'method': 'Census block internal point in SNA polygon (ray casting)',
            'sources': {
                'neighborhoods': SNA_SOURCE_PAGE,
                'blocks2020': BLOCK_LAYERS['2020'],
                'blocks2010': BLOCK_LAYERS['2010'],
            },
            'summary': {v: stats[v]['summary'] for v in stats},
            'asOf': today(),
        },
        'neighborhoods': neighborhoods,
        'tracts': tracts_by_vintage,
    }
    write_json(CROSSWALK_PATH, doc, indent=None)
    log(f'✓ Wrote {CROSSWALK_PATH.name}')
    for v in ('2020', '2010'):
        log(f"  {v}: city population {stats[v]['summary']['cityPopulation']:,}")

    changed = sync_neighborhood_table()
    log(f'✓ Updated population and tract shares in src/data/neighborhoods.json ({changed} changed)')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001 — surface any failure to CI
        log(f'ERROR: {e}')
        sys.exit(1)
