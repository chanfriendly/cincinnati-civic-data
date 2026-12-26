#!/usr/bin/env python3
"""
build_water_map.py — The map on the drinking water page: which treatment plant
serves which part of Hamilton County.

Generates: src/data/waterMap.json
  { "viewBox": [w, h], "county": svg path, "city": svg path, "roads": svg path,
    "miller": svg path, "bolton": svg path,      where each plant's water usually goes
    "either": [ {"name", "d", "city"} ],         places the report says can get both plants' water
    "names": { name: [x, y] } }                  where to write a place's name

Sources: scripts/water_areas_2005.json (traced by hand from the Water Works'
2005 water quality report, the last one we found that maps the plants), the U.S.
Census Bureau's places and roads (TIGERweb), and public/data/sna_boundaries.geojson.

Run by hand, and only if the Water Works publishes a newer map:
    python3 scripts/build_water_map.py
"""

from __future__ import annotations

import json
import math

from build_city_map import area, middle, roomy_spot, simplify
from sna_common import ROOT_DIR, SNA_BOUNDARIES_PATH, http_get_json, log, sna_key

AREAS = ROOT_DIR / 'scripts' / 'water_areas_2005.json'
OUT_FILE = ROOT_DIR / 'src' / 'data' / 'waterMap.json'
TIGER = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb'

LON0, LON1, LAT0, LAT1 = -84.83, -84.245, 39.01, 39.322
WIDTH = 1000.0
K = math.cos(math.radians((LAT0 + LAT1) / 2))
SCALE = WIDTH / ((LON1 - LON0) * K)
HEIGHT = (LAT1 - LAT0) * SCALE
TOLERANCE = 1.2
SMALLEST = 40.0   # drops specks, in square drawing units

# The report stars these: "These communities may get water from both the Miller and Bolton
# Plants." Western Hills and Mack are left to Westwood and Green Township, which cover them,
# as Green Township covers Dent, Monfort Heights and White Oak. Mason is in Warren County.
EITHER_TOWNS = ['Green township', 'Forest Park city', 'Mount Healthy city', 'Cheviot city', 'Greenhills village',
                'Springdale city', 'Sharonville city', 'Blue Ash city', 'Sycamore township']
EITHER_UNINCORPORATED = ['Finneytown CDP', 'Miami Heights CDP']
EITHER_NEIGHBORHOODS = ['collegehill', 'mtairy', 'westwood']
NAMED = ['Colerain township', 'Springfield township', 'Crosby township', 'Whitewater township', 'Green township',
         'Delhi township', 'Anderson township', 'Forest Park city', 'Blue Ash city', 'Harrison township']

Point = tuple[float, float]


def project(p: list[float]) -> Point:
    return (p[0] - LON0) * K * SCALE, (LAT1 - p[1]) * SCALE


def rings(geom: dict) -> list[list[Point]]:
    polys = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
    return [[project(p) for p in ring] for poly in polys for ring in poly]


def svg(shapes: list[list[Point]], tolerance: float = TOLERANCE, close: bool = True) -> str:
    out = []
    for ring in shapes:
        if close and abs(area(ring)) < SMALLEST:
            continue
        pts = [f'{x:.0f} {y:.0f}' for x, y in simplify(ring, tolerance)]
        out.append('M' + 'L'.join(pts) + ('Z' if close else ''))
    return ''.join(out)


def name_spot(shapes: list[list[Point]]) -> list[float]:
    """Well inside a shape. Worked out on a small copy, which is hundreds of times faster."""
    small = [[(x / 8, y / 8) for x, y in simplify(r, 4)] for r in shapes]
    return [v * 8 for v in roomy_spot(small, middle(small))]


def tiger(layer: str, where: str, **more: object) -> dict[str, dict]:
    found = http_get_json(f'{TIGER}/{layer}/query', {
        'where': where, 'outFields': 'NAME', 'f': 'geojson', 'outSR': 4326, 'geometryPrecision': 5, **more}, timeout=90)
    return {f['properties']['NAME']: f['geometry'] for f in found['features']}


def interstates() -> str:
    """One side of each interstate, enough to find your way by."""
    found = http_get_json(f'{TIGER}/Transportation/MapServer/2/query', {
        'where': "NAME IN ('I- 74', 'I- 75', 'I- 71', 'I- 275')", 'outFields': 'NAME', 'f': 'geojson', 'geometryPrecision': 5,
        'geometry': f'{LON0},{LAT0},{LON1},{LAT1}', 'geometryType': 'esriGeometryEnvelope',
        'inSR': 4326, 'outSR': 4326, 'spatialRel': 'esriSpatialRelIntersects'}, timeout=90)
    lines = [[project(p) for p in f['geometry']['coordinates']] for f in found['features'] if f['geometry']['type'] == 'LineString']
    return svg([r for r in lines if len(r) > 1], close=False)


def main() -> None:
    traced = json.loads(AREAS.read_text())['areas']
    towns = tiger('Places_CouSub_ConCity_SubMCD/MapServer/1', "STATE='39' AND COUNTY='061'")
    loose = tiger('Places_CouSub_ConCity_SubMCD/MapServer/5', "STATE='39' AND NAME IN ({})".format(
        ', '.join(f"'{n}'" for n in EITHER_UNINCORPORATED)))
    county = tiger('State_County/MapServer/1', "STATE='39' AND COUNTY='061'")
    hoods = {sna_key(f['properties']['SNA_NAME']): f['geometry'] for f in json.loads(SNA_BOUNDARIES_PATH.read_text())['features']}

    def short(name: str) -> str:
        return name.replace(' township', ' Township').removesuffix(' city').removesuffix(' village').removesuffix(' CDP').replace('Mount ', 'Mt. ')

    either = [{'name': short(n), 'd': svg(rings(towns[n])), 'city': False} for n in EITHER_TOWNS]
    either += [{'name': short(n), 'd': svg(rings(loose[n])), 'city': False} for n in EITHER_UNINCORPORATED]
    names = {}
    for key, label in zip(EITHER_NEIGHBORHOODS, ['College Hill', 'Mt. Airy', 'Westwood']):
        either.append({'name': label, 'd': svg(rings(hoods[key])), 'city': True})
        names[label] = name_spot(rings(hoods[key]))
    for n in NAMED:
        biggest = [max(rings(towns[n]), key=lambda r: abs(area(r)))]
        names[short(n)] = name_spot(biggest)

    def plant(name: str) -> str:
        return svg([[project(p) for p in ring] for poly in traced[name] for ring in poly])

    out = {
        'note': 'Drawn by scripts/build_water_map.py. Traced from a 2005 map, so an edge can be half a mile off.',
        'viewBox': [round(WIDTH), round(HEIGHT)],
        'county': svg(rings(next(iter(county.values())))),
        'city': svg(rings(towns['Cincinnati city'])),
        'roads': interstates(),
        'miller': plant('miller'), 'bolton': plant('bolton'),
        'either': either,
        'names': {k: [round(v[0]), round(v[1])] for k, v in names.items()},
    }
    OUT_FILE.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
    log(f'{OUT_FILE.name}: {OUT_FILE.stat().st_size / 1000:.0f} KB, {len(either)} places that can get both')


if __name__ == '__main__':
    main()
