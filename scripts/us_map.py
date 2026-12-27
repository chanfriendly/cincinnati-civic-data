#!/usr/bin/env python3
"""
us_map.py — The outline of the country behind the first pictures in the story at
#story/climate-haven, and where a place goes on it.

Generates: src/data/usMap.json
  { "viewBox": [w, h], "land": svg path of the states }

The lower 48 states in the projection the Census Bureau uses for its own maps
(Albers, equal area), with Hawaii moved to the lower left. Alaska is left out: no
county there has half a million people. build_climate.py places its counties
with on_map(), so the two always agree.

Source: U.S. Census Bureau, cartographic boundaries of the states, 1:20 million.

Run by hand. State lines don't change:
    python3 scripts/us_map.py
"""

from __future__ import annotations

import io
import math
import struct
import sys
import zipfile

from sna_common import ROOT_DIR, http_get, log, write_json

OUT_FILE = ROOT_DIR / 'src' / 'data' / 'usMap.json'
STATES = 'https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_us_state_20m.zip'
LEFT_OUT = {'AK', 'PR'}
SIZE = (600.0, 392.0)
SCALE = 600 / 0.7265          # drawing units for each radian, so the lower 48 are 600 wide
MIDDLE, TOP = 306.6, 210.0    # where 96° W, 37.5° N goes
HAWAII = (-157.0, 20.5, 118.0, 345.0)   # its middle, and where that goes
TOLERANCE, SMALLEST = 0.45, 1.2

RAD = math.radians
_n = (math.sin(RAD(29.5)) + math.sin(RAD(45.5))) / 2
_c = math.cos(RAD(29.5)) ** 2 + 2 * _n * math.sin(RAD(29.5))
_rho = lambda lat: math.sqrt(_c - 2 * _n * math.sin(RAD(lat))) / _n


def on_map(lon: float, lat: float) -> tuple[float, float]:
    """Where a place goes, in the drawing's units."""
    if lon < -150:
        lon0, lat0, x, y = HAWAII
        return x + RAD(lon - lon0) * math.cos(RAD(lat0)) * SCALE, y - RAD(lat - lat0) * SCALE
    turn = _n * RAD(lon + 96)
    return MIDDLE + _rho(lat) * math.sin(turn) * SCALE, TOP - (_rho(37.5) - _rho(lat) * math.cos(turn)) * SCALE


def states() -> list[tuple[str, list[list[tuple[float, float]]]]]:
    """Each state's letters and its outlines, read from the shapefile."""
    z = zipfile.ZipFile(io.BytesIO(http_get(STATES)))
    shp, dbf = (z.read(next(n for n in z.namelist() if n.endswith(e))) for e in ('.shp', '.dbf'))
    head, size = struct.unpack('<HH', dbf[8:12])
    at, i = 1, 32
    while dbf[i] != 13 and dbf[i:i + 11].split(b'\0')[0] != b'STUSPS':
        at += dbf[i + 16]
        i += 32
    out, o, row = [], 100, 0
    while o < len(shp):
        length = struct.unpack('>i', shp[o + 4:o + 8])[0] * 2
        b = shp[o + 8:o + 8 + length]
        parts, points = struct.unpack('<2i', b[36:44])
        starts = [*struct.unpack(f'<{parts}i', b[44:44 + 4 * parts]), points]
        xy = struct.unpack(f'<{2 * points}d', b[44 + 4 * parts:44 + 4 * parts + 16 * points])
        place = list(zip(xy[::2], xy[1::2]))
        r = head + row * size + at
        out.append((dbf[r:r + 2].decode(), [place[a:c] for a, c in zip(starts, starts[1:])]))
        o += 8 + length
        row += 1
    return out


def main() -> int:
    from build_city_map import area, simplify
    paths = []
    for name, rings in states():
        if name in LEFT_OUT:
            continue
        for ring in rings:
            p = [on_map(*q) for q in ring]
            if abs(area(p)) < SMALLEST:
                continue
            p = simplify(p, TOLERANCE)
            paths.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in p[:-1]) + 'Z')
    write_json(OUT_FILE, {'note': 'Drawn by scripts/us_map.py. A picture, not a map to measure on.', 'viewBox': list(SIZE), 'land': ''.join(paths)}, indent=None)
    log(f'✓ {OUT_FILE.name}: {len(paths)} outlines, {OUT_FILE.stat().st_size // 1024} KB')
    return 0


if __name__ == '__main__':
    sys.exit(main())
