#!/usr/bin/env python3
"""
build_proximity.py — Share of each neighborhood's residents who live near a
public park, and who live in FEMA's 1%-annual-chance floodplain.

Output: public/data/neighborhood_proximity.json
  {
    "meta": {...},
    "neighborhoods": {
      "<key>": { "name", "population", "pctNearPark", "parkAcresNearby",
                 "pctInFloodplain", "residentsInFloodplain" }
    }
  }

Why count residents: the Neighborhood Explorer used to judge each
neighborhood by one point, its geometric center. It tested that point against
FEMA's flood map and counted park acres within 0.75 mile of it. A center
point can land in a rail yard, a hillside or a river; it says little about
where people live. Counting residents does.

Method
------
* Residents: every 2020 census block inside the city's 50 neighborhoods
  (Census Bureau TIGERweb), with its population (POP100). A block's residents
  are placed at the block's internal point. City blocks are small (a street
  block or less), so this is close to where people live.
* Floodplain: FEMA's effective Flood Insurance Rate Map for Hamilton County
  (DFIRM 39061C), as served by Hamilton County CAGIS. A block counts when its
  point lies in a Special Flood Hazard Area (SFHA_TF = 'T': zones A, AE, AH,
  AO), the land with at least a 1% chance of flooding in any year. Areas
  behind levees and the 0.2%-chance ("500-year") zone are not counted.
* Near a park: a block counts when its point lies within ½ mile (805 m), in a
  straight line, of public park land: the same parks as build_parks.py (CAGIS
  Parks and Green Spaces without private, school, church, club and cemetery
  land), including parks just across the city line. ½ mile is the usual
  "10-minute walk" standard. A straight line is shorter than the walk on
  streets, so this overstates access where a highway, rail line, river or
  steep hillside lies between a home and the park.
* Park land nearby: acres of that park land within the same ½ mile of each
  block, averaged over the neighborhood's residents. Nearly every resident
  lives within ½ mile of some park, so the share alone barely tells
  neighborhoods apart; the acreage says how much green space is in reach.

Run:
    python3 scripts/build_proximity.py
"""

from __future__ import annotations

import math
import sys
from collections import defaultdict

from build_crosswalk import BLOCK_LAYERS, fetch_blocks
from build_parks import EXCLUDED_TYPES, fetch_parks, polygons_of
from sna_common import (
    DATA_DIR, _ring_contains, find_sna, http_get_json, load_snas, log, today,
    write_json,
)

OUTPUT_PATH = DATA_DIR / 'neighborhood_proximity.json'
FLOOD_URL = ('https://cagisonline.hamilton-co.org/arcgis/rest/services'
             '/Countywide_Layers/QueryLayers/MapServer/7/query')
WALK_M = 805.0          # ½ mile
PARK_SAMPLE_M = 40.0    # spacing of sample points inside park polygons
# Parks that charge admission are not open park land.
EXCLUDED_NAMES = ('ZOO',)


# ── Local flat projection (meters) ────────────────────────────────────────────

class Projector:
    def __init__(self, lat0: float):
        self.my = 111_320.0
        self.mx = 111_320.0 * math.cos(math.radians(lat0))

    def xy(self, lon: float, lat: float) -> tuple[float, float]:
        return lon * self.mx, lat * self.my


def in_rings(rings, x: float, y: float) -> bool:
    """Even-odd test over all rings of one feature (handles holes and parts)."""
    inside = False
    for ring in rings:
        if _ring_contains(ring, x, y):
            inside = not inside
    return inside


# ── Floodplain polygons ───────────────────────────────────────────────────────

def fetch_flood_polygons(bbox) -> list[tuple[tuple[float, float, float, float], list]]:
    envelope = f'{bbox[0]},{bbox[1]},{bbox[2]},{bbox[3]}'
    common = {
        'where': "SFHA_TF = 'T'",
        'geometry': envelope,
        'geometryType': 'esriGeometryEnvelope',
        'inSR': 4326,
        'spatialRel': 'esriSpatialRelIntersects',
    }
    ids = http_get_json(FLOOD_URL, {**common, 'returnIdsOnly': 'true', 'f': 'json'}, timeout=120)
    if 'error' in ids:
        raise RuntimeError(f"CAGIS flood layer error: {ids['error']}")
    oids = sorted(ids.get('objectIds') or [])
    log(f'  {len(oids)} flood hazard polygons touch the city')
    out = []
    for i in range(0, len(oids), 100):
        chunk = oids[i:i + 100]
        data = http_get_json(FLOOD_URL, {
            'objectIds': ','.join(map(str, chunk)),
            'outFields': 'FLD_ZONE,SFHA_TF',
            'outSR': 4326,
            'returnGeometry': 'true',
            'f': 'json',
        }, timeout=180)
        if 'error' in data:
            raise RuntimeError(f"CAGIS flood layer error: {data['error']}")
        for f in data.get('features', []):
            rings = [[(p[0], p[1]) for p in ring] for ring in (f.get('geometry') or {}).get('rings', [])]
            if not rings:
                continue
            xs = [p[0] for r in rings for p in r]
            ys = [p[1] for r in rings for p in r]
            out.append(((min(xs), min(ys), max(xs), max(ys)), rings))
    if len(out) != len(oids):
        raise RuntimeError(f'Fetched {len(out)} of {len(oids)} flood polygons')
    return out


# ── Park land ─────────────────────────────────────────────────────────────────

SQM_PER_ACRE = 4046.8564224
BIN_M = 100.0  # park area is summed into 100 m bins for the acreage measure


def park_land(bbox, proj: Projector):
    """Public park land as (presence points, area bins), both in meters.

    presence: every outer-ring vertex plus the center of every 40 m grid cell
      inside a park, so small parks are represented by their edges.
    bins: park area summed into 100 m bins -> (x, y, acres), where (x, y) is the
      area-weighted center of the park cells in the bin. Grid cells are aligned
      to one origin and counted once, so overlapping polygons are not doubled.
    """
    feats = fetch_parks()
    presence: list[tuple[float, float]] = []
    cells: set[tuple[int, int]] = set()
    kept = 0
    ox, oy = proj.xy(bbox[0], bbox[1])
    for f in feats:
        props = f.get('properties') or {}
        ptype = (props.get('PARKTYPE') or '').strip()
        name = (props.get('SHORT_NAME') or '').upper()
        if not ptype or ptype in EXCLUDED_TYPES or any(n in name for n in EXCLUDED_NAMES):
            continue
        polys = polygons_of(f.get('geometry'))
        if not polys:
            continue
        xs = [p[0] for poly in polys for p in poly[0]]
        ys = [p[1] for poly in polys for p in poly[0]]
        bx0, by0, bx1, by1 = min(xs), min(ys), max(xs), max(ys)
        if bx1 < bbox[0] or bx0 > bbox[2] or by1 < bbox[1] or by0 > bbox[3]:
            continue
        kept += 1
        for poly in polys:
            presence.extend(proj.xy(p[0], p[1]) for p in poly[0])
        x0m, y0m = proj.xy(bx0, by0)
        x1m, y1m = proj.xy(bx1, by1)
        for i in range(int((x0m - ox) // PARK_SAMPLE_M), int((x1m - ox) // PARK_SAMPLE_M) + 1):
            cxm = ox + (i + 0.5) * PARK_SAMPLE_M
            lon = cxm / proj.mx
            for j in range(int((y0m - oy) // PARK_SAMPLE_M), int((y1m - oy) // PARK_SAMPLE_M) + 1):
                if (i, j) in cells:
                    continue
                cym = oy + (j + 0.5) * PARK_SAMPLE_M
                lat = cym / proj.my
                for poly in polys:
                    if _ring_contains(poly[0], lon, lat) and not any(
                        _ring_contains(h, lon, lat) for h in poly[1:]
                    ):
                        cells.add((i, j))
                        break
    cell_acres = PARK_SAMPLE_M * PARK_SAMPLE_M / SQM_PER_ACRE
    acc: dict[tuple[int, int], list[float]] = defaultdict(lambda: [0.0, 0.0, 0])
    for i, j in cells:
        x, y = ox + (i + 0.5) * PARK_SAMPLE_M, oy + (j + 0.5) * PARK_SAMPLE_M
        presence.append((x, y))
        a = acc[(int(x // BIN_M), int(y // BIN_M))]
        a[0] += x
        a[1] += y
        a[2] += 1
    bins = [(sx / n, sy / n, n * cell_acres) for sx, sy, n in acc.values()]
    return presence, bins, kept, len(cells) * cell_acres


class Grid:
    """Spatial hash of items keyed by position in meters, cell = WALK_M."""

    def __init__(self, items):
        self.cells: dict[tuple[int, int], list[tuple]] = defaultdict(list)
        for item in items:
            self.cells[(int(item[0] // WALK_M), int(item[1] // WALK_M))].append(item)

    def near(self, x: float, y: float, r: float):
        cx, cy = int(x // WALK_M), int(y // WALK_M)
        r2 = r * r
        for i in (cx - 1, cx, cx + 1):
            for j in (cy - 1, cy, cy + 1):
                for item in self.cells.get((i, j), ()):
                    if (item[0] - x) ** 2 + (item[1] - y) ** 2 <= r2:
                        yield item

    def any_within(self, x: float, y: float, r: float) -> bool:
        return next(self.near(x, y, r), None) is not None


def main() -> None:
    snas = load_snas()
    city = (
        min(s.bbox[0] for s in snas), min(s.bbox[1] for s in snas),
        max(s.bbox[2] for s in snas), max(s.bbox[3] for s in snas),
    )
    proj = Projector((city[1] + city[3]) / 2)
    pad_lon, pad_lat = (WALK_M + 100) / proj.mx, (WALK_M + 100) / proj.my
    padded = (city[0] - pad_lon, city[1] - pad_lat, city[2] + pad_lon, city[3] + pad_lat)

    log('→ Fetching 2020 census blocks for Hamilton County…')
    blocks = fetch_blocks(BLOCK_LAYERS['2020'])
    log(f'  {len(blocks):,} blocks')

    log('→ Fetching FEMA flood hazard areas (CAGIS copy of DFIRM 39061C)…')
    flood = fetch_flood_polygons(city)

    log('→ Fetching CAGIS parks and green spaces…')
    presence, bins, kept, total_acres = park_land(padded, proj)
    log(f'  {kept} public parks in or near the city, {total_acres:,.0f} acres')
    grid = Grid(presence)
    bin_grid = Grid(bins)

    pop: dict[str, float] = defaultdict(float)
    near_park: dict[str, float] = defaultdict(float)
    acres_weighted: dict[str, float] = defaultdict(float)
    in_flood: dict[str, float] = defaultdict(float)
    for b in blocks:
        p = float(b.get('POP100') or 0)
        if p <= 0:
            continue
        lon, lat = float(b['INTPTLON']), float(b['INTPTLAT'])
        sna = find_sna(snas, lon, lat)
        if sna is None:
            continue
        pop[sna.key] += p
        x, y = proj.xy(lon, lat)
        if grid.any_within(x, y, WALK_M):
            near_park[sna.key] += p
        acres_weighted[sna.key] += p * sum(b[2] for b in bin_grid.near(x, y, WALK_M))
        for (x0, y0, x1, y1), rings in flood:
            if x0 <= lon <= x1 and y0 <= lat <= y1 and in_rings(rings, lon, lat):
                in_flood[sna.key] += p
                break

    stamp = today()
    out = {
        'meta': {
            'sources': {
                'residents': 'U.S. Census Bureau, 2020 Census blocks (POP100), TIGERweb',
                'floodplain': 'FEMA Flood Insurance Rate Map for Hamilton County (DFIRM 39061C), via Hamilton County CAGIS',
                'parks': 'Hamilton County CAGIS, Parks and Green Spaces',
            },
            'method': ("Each 2020 census block's residents are placed at the block's internal point. "
                       "pctInFloodplain: share of residents whose block point lies in a Special Flood "
                       "Hazard Area (1% annual chance). pctNearPark: share within ½ mile (805 m), "
                       "straight line, of public park land. parkAcresNearby: acres of public park "
                       "land within ½ mile of the average resident."),
            'asOf': stamp,
        },
        'neighborhoods': {},
    }
    for s in sorted(snas, key=lambda s: s.key):
        total = pop.get(s.key, 0.0)
        out['neighborhoods'][s.key] = {
            'name': s.name,
            'population': int(round(total)),
            'pctNearPark': round(100 * near_park.get(s.key, 0.0) / total, 1) if total else None,
            'parkAcresNearby': round(acres_weighted.get(s.key, 0.0) / total, 1) if total else None,
            'pctInFloodplain': round(100 * in_flood.get(s.key, 0.0) / total, 1) if total else None,
            'residentsInFloodplain': int(round(in_flood.get(s.key, 0.0))),
        }
    write_json(OUTPUT_PATH, out)

    rows = list(out['neighborhoods'].values())
    city_pop = sum(r['population'] for r in rows)
    city_flood = sum(r['residentsInFloodplain'] for r in rows)
    city_park = sum(near_park.values())
    log(f"✓ Wrote {OUTPUT_PATH.name}: {len(rows)} neighborhoods, {city_pop:,} residents")
    log(f'  {100 * city_park / city_pop:.1f}% of residents within ½ mile of a park; '
        f'{city_flood:,} ({100 * city_flood / city_pop:.1f}%) in the 1% floodplain')
    top = sorted(rows, key=lambda r: -(r['pctInFloodplain'] or 0))[:6]
    log('  Most residents in the floodplain: ' + ', '.join(
        f"{r['name']} {r['pctInFloodplain']:.0f}%" for r in top))
    low = sorted(rows, key=lambda r: r['pctNearPark'] if r['pctNearPark'] is not None else 999)[:6]
    log('  Fewest residents near a park: ' + ', '.join(
        f"{r['name']} {r['pctNearPark']:.0f}%" for r in low))
    by_acres = sorted(rows, key=lambda r: r['parkAcresNearby'] or 0)
    log('  Least park land nearby: ' + ', '.join(
        f"{r['name']} {r['parkAcresNearby']:.0f} ac" for r in by_acres[:6]))
    log('  Most park land nearby: ' + ', '.join(
        f"{r['name']} {r['parkAcresNearby']:.0f} ac" for r in by_acres[-6:]))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001 — surface any failure to CI
        log(f'ERROR: {e}')
        sys.exit(1)
