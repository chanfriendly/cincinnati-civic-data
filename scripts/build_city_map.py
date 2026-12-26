#!/usr/bin/env python3
"""
build_city_map.py — The line-art map of the city used on the front door, the
neighborhood pages and the life expectancy story.

Generates: src/data/cityMap.json
  { "viewBox": [w, h],
    "frame": { "west", "north", "x", "y" },      to place a point: x units for each degree east of west, y for each south of north
    "neighborhoods": { key: { "d": svg path, "box": [x0, y0, x1, y1],
                              "label": {"x", "y", "lines": [...]} | null,
                              "big": the same at the larger size | null,
                              "mid": [x, y] of its center (outside it, for one that bends),
                              "spot": [x, y] well inside it, where a number can go,
                              "next": [keys of the neighborhoods it borders] } },
    "river": svg path,
    "i75": svg path,                             for the story
    "places": [ {"lines", "x", "y"} ],           separate cities inside the outline
    "hospitals": [ {"name", "x", "y"} ] }        for the story

Sources: public/data/sna_boundaries.geojson (the City's boundaries, written by
build_crosswalk.py), the U.S. Census Bureau's water areas and roads (TIGERweb),
and public/data/healthcare_facilities.json (OpenStreetMap) for the hospitals.

This is a drawing, not a map to measure on: coordinates are flattened, rounded to
a tenth of a unit, and the river's banks are smoothed. The interactive maps still use
the real boundaries.

Labels are placed only where a name fits inside its own neighborhood. The rest
are reached by pointing at the map, by the search box, or in the list under it.

Run after build_crosswalk.py changes the boundaries (about once a decade):
    python3 scripts/build_city_map.py
"""

from __future__ import annotations

import json
import math
import sys
from collections import defaultdict
from itertools import accumulate

from sna_common import DATA_DIR, ROOT_DIR, SNA_BOUNDARIES_PATH, http_get_json, log, neighborhood_table, resolve_label

OUT_FILE = ROOT_DIR / 'src' / 'data' / 'cityMap.json'
WATER = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Hydro/MapServer/1/query'
WATER_BOX = (-84.98, 38.93, -84.15, 39.32)
ROADS = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Transportation/MapServer/2/query'

# Drawing area: the city, with room on the west for the front door's question
LON0, LON1, LAT0, LAT1 = -84.86, -84.26, 38.985, 39.245
K = math.cos(math.radians(39.136))
WIDTH = 1000.0
SCALE = WIDTH / ((LON1 - LON0) * K)
HEIGHT = (LAT1 - LAT0) * SCALE

RIVER_CELL = 0.5         # the river is painted on a grid this fine (drawing units), then outlined again
RIVER_SOFTEN = 4         # grid cells: rounds off anything narrower than about twice this
RIVER_TOLERANCE = 0.12   # drawing units; the neighborhoods are not simplified further
RIVER_MIN_AREA = 60.0    # drops leftover ponds

# A backwater wide enough to survive the softening (longitude, latitude, radius)
BACKWATER = (-84.8186, 39.1133, 7.5)

# Neighborhoods whose outline has a slit in it too narrow to draw (drawing units)
SLITS = {'california': 2.6}

# How far apart the two sides of the interstate must be to draw both (drawing units; one is about 170 feet)
SPLIT = 4.0

# Label sizes in drawing units, so that a name never gets smaller than about 11 px:
# the first for the front door, where the map is drawn 1,680 px wide; the second
# for the page of all 50, where it is about two thirds of that.
FONT = 6.9
BIG_FONT = 10.0
CHAR = 0.54   # width of an average letter, and height of a line, for each unit of size
LINE = 1.08
SHORT_NAMES = {'lowerpricehillqueensgate': 'Lower Price Hill', 'riversidesedamsville': 'Sedamsville',
               'overtherhine': 'Over-the-Rhine'}

PLACES = [(['Norwood'], -84.4555, 39.1595), (['St.', 'Bernard'], -84.4958, 39.1702)]

# The large hospitals within a mile of Avondale: the name to show, and the name in the file. (Two specialty
# hospitals that close, Ridgeway Pavilion and TriHealth Rehabilitation, are left out, and the page says so.)
HOSPITALS = [('Cincinnati Children’s', 'Cincinnati Children’s Hospital Medical Center'),
             ('UC Medical Center', 'University of Cincinnati Medical Center'),
             ('VA', 'Cincinnati VA Medical Center'),
             ('Good Samaritan', 'Good Samaritan Hospital'),
             ('Christ Hospital', 'The Christ Hospital')]

Point = tuple[float, float]


def project(lon: float, lat: float) -> Point:
    return (lon - LON0) * K * SCALE, (LAT1 - lat) * SCALE


def rings_of(geom: dict) -> list[list[Point]]:
    polys = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
    return [[project(p[0], p[1]) for p in ring] for poly in polys for ring in poly]


def outer_rings(geom: dict) -> list[list[Point]]:
    polys = [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']
    return [[project(p[0], p[1]) for p in poly[0]] for poly in polys]


def area(ring: list[Point]) -> float:
    return sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1])) / 2


def middle(rings: list[list[Point]]) -> list[float]:
    """The center of a shape, counting every separate piece of it."""
    x = y = 0.0
    for ring in rings:
        for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]):
            cross = x0 * y1 - x1 * y0
            x += (x0 + x1) * cross
            y += (y0 + y1) * cross
    six_areas = 6 * sum(area(r) for r in rings)
    return [round(x / six_areas, 1), round(y / six_areas, 1)]


def roomy_spot(rings: list[list[Point]], mid: list[float]) -> list[float]:
    """A point well inside a shape and near its middle: where to put a number."""
    edges = [(a, b) for r in rings for a, b in zip(r, r[1:] + r[:1])]

    def depth(px: float, py: float) -> float:
        inside, nearest = False, math.inf
        for (x0, y0), (x1, y1) in edges:
            if (y0 > py) != (y1 > py) and px < (x1 - x0) * (py - y0) / (y1 - y0) + x0:
                inside = not inside
            dx, dy = x1 - x0, y1 - y0
            t = max(0.0, min(1.0, ((px - x0) * dx + (py - y0) * dy) / ((dx * dx + dy * dy) or 1)))
            nearest = min(nearest, math.hypot(px - x0 - t * dx, py - y0 - t * dy))
        return nearest if inside else -nearest

    xs, ys = [p[0] for r in rings for p in r], [p[1] for r in rings for p in r]
    grid = [(x, y) for x in range(int(min(xs)), int(max(xs)) + 2) for y in range(int(min(ys)), int(max(ys)) + 2)]
    x, y = max([tuple(mid), *grid], key=lambda p: depth(*p) - 0.2 * math.dist(p, mid))
    return [round(x, 1), round(y, 1)]


def simplify(pts: list[Point], tol: float) -> list[Point]:
    """Douglas-Peucker on a closed ring, split at the point farthest from its start."""
    def keep(a: int, b: int, out: list[int]) -> None:
        stack = [(a, b)]
        while stack:
            i, j = stack.pop()
            (ax, ay), (bx, by) = pts[i], pts[j]
            dx, dy = bx - ax, by - ay
            length = math.hypot(dx, dy)
            best, at = 0.0, None
            for m in range(i + 1, j):
                px, py = pts[m]
                d = abs(dy * (px - ax) - dx * (py - ay)) / length if length > 1e-6 else math.hypot(px - ax, py - ay)
                if d > best:
                    best, at = d, m
            if at is not None and best > tol:
                out.append(at)
                stack += [(i, at), (at, j)]

    if len(pts) < 4:
        return pts
    far = max(range(len(pts)), key=lambda i: math.hypot(pts[i][0] - pts[0][0], pts[i][1] - pts[0][1]))
    idx = [0, far, len(pts) - 1]
    keep(0, far, idx)
    keep(far, len(pts) - 1, idx)
    return [pts[i] for i in sorted(set(idx))]


def close_slits(ring: list[Point], mouth: float, longest: float = 30.0) -> list[Point]:
    """Wherever the outline wanders away and comes back to within `mouth` of
    where it left, go straight across instead."""
    pts = ring[:-1] if ring[0] == ring[-1] else ring[:]
    out, i = [], 0
    while i < len(pts):
        out.append(pts[i])
        walked, jump = 0.0, i + 1
        for j in range(i + 1, len(pts)):
            walked += math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1])
            if walked > longest:
                break
            gap = math.hypot(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1])
            if gap < mouth and walked > 3 * gap and walked > 6:
                jump = j
        i = jump
    return out


# ── The river ────────────────────────────────────────────────────────────────
# The Census Bureau draws each state's half of the river separately, with every
# creek mouth. Painting the pieces on one grid, softening it and tracing the edge
# again gives one river with smooth banks.

def soften(rows: list[list[float]], reach: int) -> list[list[float]]:
    """Three moving averages in each direction, which together act like a blur."""
    def average(line: list[float]) -> list[float]:
        total = [0.0, *accumulate([line[0]] * reach + line + [line[-1]] * reach)]
        width = 2 * reach + 1
        return [(b - a) / width for a, b in zip(total, total[width:])]

    for _ in range(3):
        rows = [average(r) if any(r) else r for r in rows]
        rows = [list(c) for c in zip(*(average(list(c)) for c in zip(*rows)))]
    return rows


def trace(rows: list[list[float]], x0: float, y0: float, level: float = 0.5) -> list[list[Point]]:
    """Outlines of the area above `level` (marching squares, joined end to end)."""
    links: dict[tuple[int, int, int], tuple[int, int, int]] = {}
    at: dict[tuple[int, int, int], Point] = {}

    def cross(i: int, j: int, down: int) -> tuple[int, int, int]:
        """Where the level crosses the grid edge that starts at row i, column j."""
        a, b = rows[i][j], rows[i + down][j + 1 - down]
        t = (level - a) / (b - a)
        at[i, j, down] = (x0 + (j + (0 if down else t)) * RIVER_CELL, y0 + (i + (t if down else 0)) * RIVER_CELL)
        return i, j, down

    for i in range(len(rows) - 1):
        top, low = rows[i], rows[i + 1]
        if not any(top) and not any(low):
            continue
        for j in range(len(top) - 1):
            corners = (top[j] > level, top[j + 1] > level, low[j + 1] > level, low[j] > level)
            if corners[0] == corners[1] == corners[2] == corners[3]:
                continue
            # Walk the square clockwise; the outline enters where it leaves the river and exits where it returns.
            edges = [cross(i, j, 0) if corners[0] != corners[1] else None,
                     cross(i, j + 1, 1) if corners[1] != corners[2] else None,
                     cross(i + 1, j, 0) if corners[2] != corners[3] else None,
                     cross(i, j, 1) if corners[3] != corners[0] else None]
            out = [e for k, e in enumerate(edges) if e and corners[k]]
            back = [e for k, e in enumerate(edges) if e and not corners[k]]
            if len(out) == 2 and edges.index(out[0]) > edges.index(back[0]):
                back = back[1:] + back[:1]
            links.update(zip(out, back))
    rings = []
    while links:
        first, nxt = links.popitem()
        ring = [first]
        while nxt != first and nxt in links:
            ring.append(nxt)
            nxt = links.pop(nxt)
        rings.append([at[e] for e in ring])
    return rings


def draw_river(pieces: list[list[Point]]) -> list[list[Point]]:
    x0 = min(p[0] for r in pieces for p in r) - 8
    x1 = max(p[0] for r in pieces for p in r) + 8
    y0 = min(p[1] for r in pieces for p in r) - 8
    y1 = max(p[1] for r in pieces for p in r) + 8
    across = int((x1 - x0) / RIVER_CELL) + 1
    rows = []
    for i in range(int((y1 - y0) / RIVER_CELL) + 1):
        row = [0.0] * across
        for r in pieces:
            for a, b in inside_spans([r], y0 + i * RIVER_CELL + 1e-6):
                for j in range(math.ceil((a - x0) / RIVER_CELL), math.floor((b - x0) / RIVER_CELL) + 1):
                    row[j] = 1.0
        rows.append(row)
    return [simplify([*r, r[0]], RIVER_TOLERANCE) for r in trace(soften(rows, RIVER_SOFTEN), x0, y0)
            if abs(area(r)) >= RIVER_MIN_AREA]


def svg(ring: list[Point]) -> str:
    out: list[str] = []
    last = None
    for x, y in ring:
        p = f'{round(x, 1):g} {round(y, 1):g}'
        if p != last:
            out.append(p)
            last = p
    if len(out) > 1 and out[0] == out[-1]:
        out.pop()
    return 'M' + 'L'.join(out) + 'Z' if len(out) > 2 else ''


def interstate_75() -> str:
    """The stretch in Ohio, from the Brent Spence Bridge north. The Census Bureau
    draws the interstate in pieces; the longest one that starts at the bridge is it.
    North of Hartwell the two directions part around Lockland, up to half a mile
    from each other, so the other side is drawn there too."""
    roads = http_get_json(ROADS, {
        'where': "NAME = 'I- 75'", 'outFields': 'NAME', 'f': 'geojson', 'geometryPrecision': 5,
        'geometry': f'{LON0},{LAT0},{LON1},{LAT1}', 'geometryType': 'esriGeometryEnvelope',
        'inSR': 4326, 'outSR': 4326, 'spatialRel': 'esriSpatialRelIntersects',
    }, timeout=90)
    lines = [[project(*p[:2]) for p in f['geometry']['coordinates']] for f in roads['features']]
    line = max((r for r in lines if min(p[1] for p in r) < 0), key=len)
    if len(line) < 200:
        raise RuntimeError(f'I-75 looks wrong: {len(line)} points')

    def off(p: Point) -> float:
        """How far a point is from the line."""
        def to(a: Point, b: Point) -> float:
            dx, dy = b[0] - a[0], b[1] - a[1]
            t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / ((dx * dx + dy * dy) or 1)))
            return math.dist(p, (a[0] + t * dx, a[1] + t * dy))
        return min(to(a, b) for a, b in zip(line, line[1:]))

    apart = []
    for other in lines:
        if other is line or min(p[1] for p in other) >= 0:
            continue
        run: list[Point] = []
        for p in [*(q for q in other if q[1] > 0), line[0]]:
            run.append(p)
            if off(p) < 0.6:  # back beside the line
                if max(map(off, run)) > SPLIT:
                    apart.append(run)
                run = [p]
    drawn = [simplify(r, 0.4) for r in [[p for p in line if p[1] > 0], *apart]]
    log(f'  I-75: {len(line)} points, and {len(apart)} stretch where the two directions part')
    return ''.join('M' + 'L'.join(f'{round(x, 1):g} {round(y, 1):g}' for x, y in r) for r in drawn)


# ── Labels ───────────────────────────────────────────────────────────────────

def inside_spans(rings: list[list[Point]], y: float) -> list[tuple[float, float]]:
    """The stretches of a horizontal line at height y that fall inside the shape."""
    xs = sorted(x0 + (y - y0) * (x1 - x0) / (y1 - y0)
                for ring in rings
                for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1])
                if (y0 > y) != (y1 > y))
    return list(zip(xs[::2], xs[1::2]))


def overlap(a: list[tuple[float, float]], b: list[tuple[float, float]]) -> list[tuple[float, float]]:
    return [(max(p, r), min(q, s)) for p, q in a for r, s in b if min(q, s) > max(p, r)]


def split_name(name: str) -> list[list[str]]:
    """The name on one line, then every way to break it at a space or after a hyphen."""
    parts = name.replace('-', '- ').split(' ')

    def join(words: list[str]) -> str:
        return ' '.join(words).replace('- ', '-')

    options = [[join(parts)]]
    options += [[join(parts[:i]), join(parts[i:])] for i in range(1, len(parts))]
    if len(parts) > 2:
        options.append([join([w]) for w in parts])
    return options


def place_label(name: str, rings: list[list[Point]], font: float) -> dict | None:
    ys = [p[1] for r in rings for p in r]
    big = max(rings, key=lambda r: abs(area(r)))
    mid_y = sum(p[1] for p in big) / len(big)
    top, bottom = min(ys), max(ys)
    best = None
    for lines in split_name(name):
        need = max(len(s) for s in lines) * CHAR * font + 2.0
        half_h = len(lines) * LINE * font / 2 + 0.6
        for step in range(1, 90):
            y = top + (bottom - top) * step / 90
            spans = inside_spans(rings, y)
            for r in range(-5, 6):
                spans = overlap(spans, inside_spans(rings, y + half_h * r / 5))
            for x0, x1 in spans:
                if x1 - x0 < need:
                    continue
                # Fewer lines first, then room to spare, then the middle of the shape
                score = min((x1 - x0) / need, 1.8) - 0.5 * len(lines) - 1.2 * abs(y - mid_y) / (bottom - top)
                if best is None or score > best[0]:
                    best = (score, {'x': round((x0 + x1) / 2, 1), 'y': round(y, 1), 'lines': lines})
    return best[1] if best else None


# ── Who borders whom ─────────────────────────────────────────────────────────

def neighbors(shapes: dict[str, list[list[Point]]], reach: float = 0.7, least: float = 4.0) -> dict[str, list[str]]:
    """Neighborhoods whose edges run within `reach` of each other for at least
    `least` drawing units (about 200 m), longest shared edge first."""
    step = 0.5
    cells: dict[tuple[int, int], list[tuple[str, float, float]]] = defaultdict(list)
    samples: dict[str, list[Point]] = {}
    for key, rings in shapes.items():
        pts: list[Point] = []
        for ring in rings:
            for (ax, ay), (bx, by) in zip(ring, ring[1:] + ring[:1]):
                n = max(1, int(math.hypot(bx - ax, by - ay) / step))
                pts += [(ax + (bx - ax) * i / n, ay + (by - ay) * i / n) for i in range(n)]
        samples[key] = pts
        for x, y in pts:
            cells[int(x // 1), int(y // 1)].append((key, x, y))
    shared: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    for key, pts in samples.items():
        for x, y in pts:
            seen = {k for i in (-1, 0, 1) for j in (-1, 0, 1)
                    for k, px, py in cells.get((int(x // 1) + i, int(y // 1) + j), ())
                    if k != key and math.hypot(px - x, py - y) <= reach}
            for k in seen:
                shared[key][k] += step
    return {a: [b for b, _ in sorted(shared[a].items(), key=lambda kv: -kv[1])
                if (shared[a][b] + shared[b][a]) / 2 >= least] for a in shapes}


def main() -> None:
    table = neighborhood_table()
    gj = json.loads(SNA_BOUNDARIES_PATH.read_text(encoding='utf-8'))
    shapes: dict[str, list[list[Point]]] = {}
    out: dict[str, dict] = {}
    for f in gj['features']:
        key = resolve_label(f['properties']['SNA_NAME'])[0]
        shapes[key] = outer_rings(f['geometry'])
        rings = rings_of(f['geometry'])
        if key in SLITS:
            rings = [close_slits(r, SLITS[key]) for r in rings]
        xs = [p[0] for r in rings for p in r]
        ys = [p[1] for r in rings for p in r]
        out[key] = {
            'd': ''.join(svg(r) for r in rings),
            'mid': middle(shapes[key]),
            'spot': roomy_spot(shapes[key], middle(shapes[key])),
            'box': [round(min(xs), 1), round(min(ys), 1), round(max(xs), 1), round(max(ys), 1)],
            'label': place_label(SHORT_NAMES.get(key, table[key]['name']), rings, FONT),
            'big': place_label(SHORT_NAMES.get(key, table[key]['name']), rings, BIG_FONT),
        }
    if len(out) != 50:
        raise RuntimeError(f'expected 50 neighborhoods, got {len(out)}')
    log('→ Working out which neighborhoods border each other…')
    for key, near in neighbors(shapes).items():
        out[key]['next'] = near

    log('→ Fetching the Ohio River…')
    water = http_get_json(WATER, {
        'where': "NAME LIKE 'Ohio Riv%'", 'outFields': 'NAME', 'f': 'geojson', 'geometryPrecision': 5,
        'geometry': ','.join(map(str, WATER_BOX)), 'geometryType': 'esriGeometryEnvelope',
        'inSR': 4326, 'outSR': 4326, 'spatialRel': 'esriSpatialRelIntersects',
    }, timeout=90)
    pieces = [r for f in water['features'] for r in outer_rings(f['geometry'])]
    # Far to the southwest the river doubles back into the corner of the drawing
    bx, by = project(*BACKWATER[:2])
    pieces = [[p for p in r if not (p[0] < 300 and p[1] > 430)
               and math.hypot(p[0] - bx, p[1] - by) > BACKWATER[2]] for r in pieces]
    log('→ Drawing it…')
    outline = draw_river([r for r in pieces if len(r) > 3])
    river = ''.join(svg(r) for r in outline)

    log('→ Fetching Interstate 75…')
    road = interstate_75()

    listed = json.loads((DATA_DIR / 'healthcare_facilities.json').read_text(encoding='utf-8'))
    hospitals = []
    for name, listed_as in HOSPITALS:
        h = next(h for h in listed if h['name'] == listed_as)
        x, y = project(h['lon'], h['lat'])
        hospitals.append({'name': name, 'x': round(x, 1), 'y': round(y, 1)})

    data = {
        'note': 'Drawn by scripts/build_city_map.py. A picture, not a map to measure on.',
        'viewBox': [int(WIDTH), round(HEIGHT)],
        'frame': {'west': LON0, 'north': LAT1, 'x': round(K * SCALE, 2), 'y': round(SCALE, 2)},
        'fontSize': FONT,
        'bigFontSize': BIG_FONT,
        'neighborhoods': {k: out[k] for k in sorted(out)},
        'river': river,
        'i75': road,
        'hospitals': hospitals,
        'places': [{'lines': n, 'x': round(project(lon, lat)[0], 1), 'y': round(project(lon, lat)[1], 1)}
                   for n, lon, lat in PLACES],
    }
    OUT_FILE.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    labeled = sum(1 for v in out.values() if v['label'])
    big = sum(1 for v in out.values() if v['big'])
    log(f'✓ {OUT_FILE.name}: 50 neighborhoods ({labeled} with labels, {big} at the larger size), river in {len(outline)} piece{"s"[: len(outline) != 1]}, '
        f'{OUT_FILE.stat().st_size / 1024:.0f} KB')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
