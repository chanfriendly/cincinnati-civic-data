#!/usr/bin/env python3
"""
build_tree_marks.py — Where to draw the little trees on the heat map, for
#climate/heat and the story at #story/climate-haven.

Generates: src/data/treeMarks.json
  { "acres": 15, "at": [[x, y], ...] }      in the units of cityMap.json, north to south

Each mark stands for 15 acres under trees. How many a neighborhood gets comes
from the Park Board's survey of 2020 (neighborhood_heat.json), so the map and the
figures always agree. Where they stand inside it comes from the U.S. Forest
Service's map of tree cover for the same year, made from satellite pictures, one
square for each 30 meters. The two agree closely on which neighborhoods have the
most trees (a correlation of 0.97), but the satellites miss trees on streets and in
yards, so don't take a neighborhood's share from them.

A mark isn't one tree, and it can be off by a block or two.

Run by hand after build_heat.py. It needs Pillow and numpy:
    python3 scripts/build_tree_marks.py
"""

from __future__ import annotations

import io
import json
import math
import sys

import numpy as np
from PIL import Image, ImageDraw

from sna_common import DATA_DIR, ROOT_DIR, SNA_BOUNDARIES_PATH, http_get, log, sna_key, write_json

OUT_FILE = ROOT_DIR / 'src' / 'data' / 'treeMarks.json'
COVER = ('https://www.mrlc.gov/geoserver/mrlc_download/wcs?service=WCS&version=2.0.1&request=GetCoverage&format=image/geotiff'
         '&coverageId=mrlc_download__nlcd_tcc_conus_2020_v2021-4&subset=X({:.0f},{:.0f})&subset=Y({:.0f},{:.0f})')
ACRES = 15
FINE = 2             # squares to a drawing unit, which is about 170 feet
APART = 0.95         # how far apart marks start out, as a share of an even spread
SEED = 7


def albers(lon: np.ndarray, lat: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Longitude and latitude to the tree map's grid, in meters (EPSG:5070)."""
    a, f = 6378137.0, 1 / 298.257222101
    e2 = f * (2 - f)
    e = math.sqrt(e2)
    q = lambda p: (1 - e2) * (np.sin(p) / (1 - e2 * np.sin(p) ** 2) - np.log((1 - e * np.sin(p)) / (1 + e * np.sin(p))) / (2 * e))
    m = lambda p: np.cos(p) / np.sqrt(1 - e2 * np.sin(p) ** 2)
    p0, l0, p1, p2 = map(math.radians, (23, -96, 29.5, 45.5))
    n = (m(p1) ** 2 - m(p2) ** 2) / (q(p2) - q(p1))
    c = m(p1) ** 2 + n * q(p1)
    r, turn = a * np.sqrt(c - n * q(np.radians(lat))) / n, n * (np.radians(lon) - l0)
    return r * np.sin(turn), a * math.sqrt(c - n * q(p0)) / n - r * np.cos(turn)


def main() -> int:
    drawn = json.loads((ROOT_DIR / 'src' / 'data' / 'cityMap.json').read_text(encoding='utf-8'))
    share = json.loads((DATA_DIR / 'neighborhood_heat.json').read_text(encoding='utf-8'))['neighborhoods']
    frame, (wide, high) = drawn['frame'], (int(v) for v in drawn['viewBox'])
    x, y = np.meshgrid((np.arange(wide * FINE) + .5) / FINE, (np.arange(high * FINE) + .5) / FINE)
    lon, lat = frame['west'] + x / frame['x'], frame['north'] - y / frame['y']
    east, north = albers(lon, lat)
    im = Image.open(io.BytesIO(http_get(COVER.format(east.min() - 60, east.max() + 60, north.min() - 60, north.max() + 60))))
    cell, _, _, west, _, tall, _, top = im.tag_v2[34264][:8]
    cover = np.array(im, dtype=float)
    cover[cover > 100] = 0
    cover = cover[((top - north) / -tall).astype(int), ((east - west) / cell).astype(int)]

    # A drawing unit in acres
    acre = (111_320 / frame['y']) * (111_320 * math.cos(math.radians(39.136)) / frame['x']) / 4046.86
    rng, taken, marks = np.random.default_rng(SEED), np.zeros(cover.shape, bool), []
    for f in json.loads(SNA_BOUNDARIES_PATH.read_text(encoding='utf-8'))['features']:
        mask, geom = Image.new('1', (wide * FINE, high * FINE)), f['geometry']
        d = ImageDraw.Draw(mask)
        for poly in [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']:
            for hole, ring in enumerate(poly):
                d.polygon([((p[0] - frame['west']) * frame['x'] * FINE, (frame['north'] - p[1]) * frame['y'] * FINE) for p in ring], fill=0 if hole else 1)
        here = np.array(mask) & ~taken   # two of the City's outlines overlap others
        taken |= here
        want = round(here.sum() / FINE ** 2 * acre * share[sna_key(f['properties']['SNA_NAME'])]['trees'] / 100 / ACRES)
        rows, cols = np.nonzero(here)
        # The denser the trees, the likelier a mark. Start well spread, and close up only as far as it takes to fit them.
        order = np.argsort(np.log(rng.random(len(rows))) / ((cover[rows, cols] / 100) ** 1.5 + .004))[::-1]
        spots = [((cols[o] + .5) / FINE, (rows[o] + .5) / FINE) for o in order]
        got: list[tuple[float, float]] = []
        gap = APART * math.sqrt(ACRES / acre)
        while len(got) < want and gap > .6:
            for p in spots:
                if len(got) >= want:
                    break
                if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 >= gap * gap for q in got):
                    got.append(p)
            gap *= .85
        marks += got
    marks.sort(key=lambda p: (p[1], p[0]))
    write_json(OUT_FILE, {'note': 'scripts/build_tree_marks.py', 'acres': ACRES, 'at': [[round(float(v), 1) for v in p] for p in marks]}, indent=None)
    log(f'✓ {OUT_FILE.name}: {len(marks)} marks, {OUT_FILE.stat().st_size // 1024} KB')
    return 0


if __name__ == '__main__':
    sys.exit(main())
