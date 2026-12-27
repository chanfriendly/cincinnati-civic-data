#!/usr/bin/env python3
"""
build_heat.py — How hot each neighborhood got on August 10, 2020, and how much of
it is under trees, for #climate/heat and the story at #story/climate-haven.

Output: public/data/neighborhood_heat.json
  { "readings": 75167,
    "neighborhoods": { key: { "dawn", "afternoon", "evening",     °F, the map's average over the neighborhood
                              "trees", "trees2011",               % of the land under trees, 2020 and 2011
                              "treesWith": other key or null,     the Park Board counts these two together
                              "driven": { "dawn": [°F, readings], … } } },
    "city": { the same } }

Sources
  Heat Watch Cincinnati, 2020 (CAPA Strategies, for NOAA and Groundwork Ohio
    River Valley), https://osf.io/xvmbg/. Volunteers drove thermometers around
    the city for an hour three times that day. CAPA then filled in the places
    between the roads from satellite pictures of trees, pavement and buildings.
    So the maps are modeled, and trees are one of the things they are modeled
    FROM. `driven` holds only the thermometers' own readings, to check it with.
  Cincinnati Park Board, tree canopy from aerial surveys in 2011 and 2020.

Run by hand. Neither source changes until someone repeats the work. It needs
Pillow and numpy, and the 76 MB file "All Data_Heat Watch Cincinnati" from OSF:
    python3 scripts/build_heat.py path/to/all-data.zip
"""

from __future__ import annotations

import io
import math
import struct
import sys
import zipfile
from collections import defaultdict

import json

import numpy as np
from PIL import Image, ImageDraw

from sna_common import DATA_DIR, SNA_BOUNDARIES_PATH, http_get_json, log, sna_key, today, write_json

OUT_FILE = DATA_DIR / 'neighborhood_heat.json'
PARKS = ('https://services.arcgis.com/JyZag7oO4NteHGiq/arcgis/rest/services/'
         'CPB_Tree_Canopy__Population__and_Resilience_Statistics_WFL1/FeatureServer/6/query')
TIMES = {'dawn': 'am', 'afternoon': 'af', 'evening': 'pm'}
ENOUGH = 100   # readings on a neighborhood's streets before their average is worth keeping
# The maps' grid: UTM zone 16N, 10 meters to a cell, from this corner.
WEST, NORTH, CELL = 695_280.0, 4_351_130.0, 10.0
# The Park Board's own spellings, and the neighborhoods it counts together.
SPELLINGS = {'Evaston': ['evanston'], 'Lindwood': ['linwood'], 'North Fairmt': ['northfairmount'], 'South Fairmt': ['southfairmount'],
             'Villages at Roll Hill': ['rollhill'], 'English Woods': ['englishwoodsnorthfairmount'], 'Sedamsville': ['riversidesedamsville'],
             'Lower Price Hill': ['lowerpricehillqueensgate'], 'Queensgate': ['lowerpricehillqueensgate'],
             # Another table of theirs gives this same land as "N. Avondale & Paddock Hills".
             'North Avondale': ['northavondale', 'paddockhills']}


def utm(lon: float, lat: float) -> tuple[float, float]:
    a, f = 6378137.0, 1 / 298.257223563
    e2 = f * (2 - f)
    ep, k0, p, l = e2 / (1 - e2), .9996, math.radians(lat), math.radians(lon + 87)
    n = a / math.sqrt(1 - e2 * math.sin(p) ** 2)
    t, c, A = math.tan(p) ** 2, ep * math.cos(p) ** 2, l * math.cos(p)
    m = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * p)
             + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * p) - (35 * e2 ** 3 / 3072) * math.sin(6 * p))
    return (k0 * n * (A + (1 - t + c) * A ** 3 / 6) + 500_000,
            k0 * (m + n * math.tan(p) * (A * A / 2 + (5 - t + 9 * c + 4 * c * c) * A ** 4 / 24)))


def inner(z: zipfile.ZipFile, part: str) -> zipfile.ZipFile:
    return zipfile.ZipFile(io.BytesIO(z.read(next(n for n in z.namelist() if part in n))))


def grid(maps: zipfile.ZipFile, t: str) -> np.ndarray:
    v = np.array(Image.open(io.BytesIO(maps.read(f'{t}_t_f_ranger.tif'))), dtype=float)
    v[(v < 50) | (v > 120)] = np.nan
    return v


def drives(traverses: zipfile.ZipFile, t: str) -> list[tuple[float, float, float]]:
    """Every reading as (longitude, latitude, °F), from the shapefile's own table."""
    z = inner(traverses, f'{t}_trav_temp')
    b = z.read(next(n for n in z.namelist() if n.endswith('.dbf')))
    rows, head, size = struct.unpack('<I', b[4:8])[0], *struct.unpack('<HH', b[8:12])
    at, i, where = 1, 32, {}
    while b[i] != 13:
        where[b[i:i + 11].split(b'\0')[0].decode()] = (at, b[i + 16])
        at += b[i + 16]
        i += 32
    def read(r: int, field: str) -> float:
        o, n = where[field]
        return float(b[head + r * size + o:head + r * size + o + n])
    return [(read(r, 'lon'), read(r, 'lat'), read(r, 't_f')) for r in range(rows)]


def trees() -> tuple[dict[str, dict], dict]:
    d = http_get_json(PARKS, {'where': '1=1', 'returnGeometry': 'false', 'f': 'json',
                              'outFields': 'SNA_NAME,TC_Land_A,TreeCanopy_2011_Area,TreeCanopy_2020_Area'})
    rows = [f['attributes'] for f in d['features']]
    sums: dict[str, list[float]] = defaultdict(lambda: [0.0, 0.0, 0.0])
    together: dict[str, str] = {}
    for r in rows:
        name = ' '.join(r['SNA_NAME'].split())
        keys = SPELLINGS.get(name, [sna_key(name)])
        for k in keys:
            for i, f in enumerate(('TC_Land_A', 'TreeCanopy_2011_Area', 'TreeCanopy_2020_Area')):
                sums[k][i] += r[f]
        if len(keys) == 2:
            together[keys[0]], together[keys[1]] = keys[1], keys[0]
    share = lambda s: {'trees': round(100 * s[2] / s[0], 1), 'trees2011': round(100 * s[1] / s[0], 1)}
    land = [sum(r[f] for r in rows) for f in ('TC_Land_A', 'TreeCanopy_2011_Area', 'TreeCanopy_2020_Area')]
    return {k: {**share(s), 'treesWith': together.get(k)} for k, s in sums.items()}, share(land)


def main(path: str) -> int:
    z = zipfile.ZipFile(path)
    maps, traverses = inner(z, 'rasters'), inner(z, 'traverses')
    grids = {name: grid(maps, t) for name, t in TIMES.items()}
    high, wide = grids['dawn'].shape

    masks: dict[str, np.ndarray] = {}
    for f in json.loads(SNA_BOUNDARIES_PATH.read_text())['features']:
        im, geom = Image.new('1', (wide, high), 0), f['geometry']
        d = ImageDraw.Draw(im)
        for poly in [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']:
            for hole, ring in enumerate(poly):
                d.polygon([((x - WEST) / CELL, (NORTH - y) / CELL) for x, y in (utm(*p[:2]) for p in ring)], fill=0 if hole else 1)
        masks[sna_key(f['properties']['SNA_NAME'])] = np.array(im)

    # Two of the City's polygons overlap others (English Woods and Sedamsville are drawn as combinations).
    # A neighborhood keeps all of its own area; the city counts each spot once.
    city = np.any(np.stack(list(masks.values())), axis=0)
    out: dict[str, dict] = {k: {} for k in masks}
    whole: dict = {}
    count, driven = 0, {k: {} for k in masks}
    for name, t in TIMES.items():
        g = grids[name]
        for k, m in masks.items():
            out[k][name] = round(float(np.nanmean(g[m])), 1)
        whole[name] = round(float(np.nanmean(g[city])), 1)
        near: dict[str, list[float]] = defaultdict(list)
        for lon, lat, temp in drives(traverses, t):
            count += 1
            x, y = utm(lon, lat)
            i, j = int((NORTH - y) / CELL), int((x - WEST) / CELL)
            if 0 <= i < high and 0 <= j < wide:
                for k, m in masks.items():
                    if m[i, j]:
                        near[k].append(temp)
        for k, temps in near.items():
            if len(temps) >= ENOUGH:
                driven[k][name] = [round(sum(temps) / len(temps), 1), len(temps)]

    canopy, whole_canopy = trees()
    missing = set(masks) ^ set(canopy)
    if missing:
        raise RuntimeError(f'trees and temperatures disagree on {sorted(missing)}')
    write_json(OUT_FILE, {
        'generatedAt': today(), 'day': '2020-08-10', 'readings': count,
        'neighborhoods': {k: {**out[k], **canopy[k], 'driven': driven[k]} for k in sorted(out)},
        'city': {**whole, **whole_canopy},
    }, indent=1)
    log(f'✓ {OUT_FILE.name}: {len(out)} neighborhoods, {count:,} readings, trees {whole_canopy}')
    return 0


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
