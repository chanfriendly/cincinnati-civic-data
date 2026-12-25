#!/usr/bin/env python3
"""
sna_common.py — shared geography and Census helpers for the build scripts.

Why this module exists
----------------------
Almost every neighborhood statistic on the site starts as a Census tract value
and has to be re-expressed for Cincinnati's 50 Statistical Neighborhood
Approximations (SNAs). The original scripts assigned each tract to the
*nearest* hand-typed neighborhood centroid. That had two serious problems:

  1. All 226 Hamilton County tracts were assigned somewhere, so suburban
     tracts (Blue Ash, Norwood, Cheviot, ...) were counted as Cincinnati
     neighborhoods — e.g. "Hartwell" reported ~108,000 residents.
  2. A tract that straddles a boundary went 100% to one neighborhood.

This module replaces that with a population-weighted crosswalk built from
census blocks (see build_crosswalk.py): every block's internal point is tested
against the official SNA polygons, and a tract's weight in a neighborhood is
the share of its residents who live there. Blocks outside the city get no
neighborhood, so suburban population is dropped instead of misattributed.

Analogy: the old method was like assigning every student in a county to the
nearest school building, even students who live in another district. The new
method checks each household's address against the actual district map.

Aggregation rules used by the build scripts
-------------------------------------------
  * Counts (people, households, units): apportioned by population share.
        value_sna = sum_t value_t * pop(t in sna) / pop(t)
  * Rates that only exist at tract level (CDC PLACES prevalence, life
    expectancy, modeled air-toxics risk): population-weighted average over the
    neighborhood's residents.
        value_sna = sum_t value_t * pop(t in sna) / sum_t pop(t in sna)
  * Percentages we *can* rebuild from counts (rent burden, poverty, ...):
    aggregate numerator and denominator separately, then divide.
  * Medians: recomputed from aggregated distribution bins (linear
    interpolation inside the bin that contains the 50th percentile), the same
    approach the Census Bureau uses for combined geographies.
"""

from __future__ import annotations

import json
import math
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path
from typing import Iterable

SCRIPT_DIR = Path(__file__).resolve().parent
ROOT_DIR = SCRIPT_DIR.parent
DATA_DIR = ROOT_DIR / 'public' / 'data'
CROSSWALK_PATH = DATA_DIR / 'tract_sna_crosswalk.json'
SNA_BOUNDARIES_PATH = DATA_DIR / 'sna_boundaries.geojson'
NEIGHBORHOODS_PATH = ROOT_DIR / 'src' / 'data' / 'neighborhoods.json'

STATE_FIPS = '39'
COUNTY_FIPS = '061'

USER_AGENT = 'cincinnati-civic-data-build/1.0'


# Display names for SNAs whose official label is a combination or abbreviation.
# Keys (sna_key of the official SNA_NAME) never change; only labels do.
# Must stay in sync with `name` in src/data/neighborhoods.json.
DISPLAY_NAMES = {
    'Columbia Tusculum': 'Columbia-Tusculum',
    'English Woods_North Fairmount': 'English Woods',
    'Lower Price Hill_Queensgate': 'Lower Price Hill & Queensgate',
    'Riverside_Sedamsville': 'Sedamsville',
}


def display_name(sna_name: str) -> str:
    return DISPLAY_NAMES.get(sna_name, sna_name)


# ── Small utilities ───────────────────────────────────────────────────────────

def sna_key(name: str) -> str:
    """Canonical lookup key for a neighborhood: lowercase alphanumerics only.

    Must stay identical to `neighborhoodKey()` in src/data/neighborhoods.ts.
    """
    return re.sub(r'[^a-z0-9]', '', (name or '').lower())


_LABEL_INDEX: dict[str, list[str]] | None = None
_TABLE: dict[str, dict] | None = None


def neighborhood_table() -> dict[str, dict]:
    """key -> row of src/data/neighborhoods.json (name, sna, labels, note…)."""
    global _TABLE
    if _TABLE is None:
        with open(NEIGHBORHOODS_PATH, encoding='utf-8') as f:
            rows = json.load(f)['neighborhoods']
        _TABLE = {r['key']: r for r in rows}
    return _TABLE


def resolve_label(label: str) -> list[str]:
    """Neighborhood keys a City dataset label refers to.

    [] when the label is not a Cincinnati neighborhood (N/A, suburbs…);
    two keys for combined labels such as 'NORTH AVONDALE - PADDOCK HILLS'.
    """
    global _LABEL_INDEX
    if _LABEL_INDEX is None:
        idx: dict[str, list[str]] = {}
        for key, r in neighborhood_table().items():
            for l in [key, r['name'], r['sna'], *r.get('labels', [])]:
                keys = idx.setdefault(sna_key(l), [])
                if key not in keys:
                    keys.append(key)
        _LABEL_INDEX = idx
    return list(_LABEL_INDEX.get(sna_key(label), []))


def today() -> str:
    return date.today().isoformat()


def log(msg: str) -> None:
    print(msg, file=sys.stderr, flush=True)


def http_get(url: str, params: dict | None = None, timeout: int = 90,
             retries: int = 4) -> bytes:
    """GET with retries and exponential backoff. Raises the last error."""
    if params:
        url = f"{url}{'&' if '?' in url else '?'}{urllib.parse.urlencode(params)}"
    last: Exception | None = None
    for attempt in range(retries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            last = e
            # 4xx other than 429 will not get better on retry
            if isinstance(e, urllib.error.HTTPError) and e.code < 500 and e.code != 429:
                break
            time.sleep(2 ** attempt)
    assert last is not None
    raise last


def http_get_json(url: str, params: dict | None = None, timeout: int = 90):
    raw = http_get(url, params, timeout)
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        snippet = raw[:200].decode('utf-8', 'replace')
        raise RuntimeError(f'Non-JSON response from {url[:120]}…: {snippet!r}') from e


def write_json(path: Path, data, indent: int | None = 2) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=indent, ensure_ascii=False, sort_keys=False)
        f.write('\n')


# ── SNA polygons and point-in-polygon ─────────────────────────────────────────

class SNA:
    __slots__ = ('sna_name', 'name', 'key', 'number', 'acres', 'polygons', 'bbox')

    def __init__(self, name: str, number, acres, polygons):
        self.sna_name = name               # official SNA_NAME
        self.name = display_name(name)     # label shown on the site
        self.key = sna_key(name)
        self.number = number
        self.acres = acres
        # polygons: list of polygons; each polygon = list of rings [(lon, lat), ...]
        self.polygons = polygons
        xs = [p[0] for poly in polygons for p in poly[0]]
        ys = [p[1] for poly in polygons for p in poly[0]]
        self.bbox = (min(xs), min(ys), max(xs), max(ys))

    def contains(self, lon: float, lat: float) -> bool:
        x0, y0, x1, y1 = self.bbox
        if not (x0 <= lon <= x1 and y0 <= lat <= y1):
            return False
        for poly in self.polygons:
            if _ring_contains(poly[0], lon, lat) and not any(
                _ring_contains(hole, lon, lat) for hole in poly[1:]
            ):
                return True
        return False


def _ring_contains(ring, x: float, y: float) -> bool:
    """Ray-casting point-in-ring test."""
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y):
            x_cross = (xj - xi) * (y - yi) / (yj - yi) + xi
            if x < x_cross:
                inside = not inside
        j = i
    return inside


def _geometry_polygons(geom: dict):
    if geom['type'] == 'Polygon':
        polys = [geom['coordinates']]
    elif geom['type'] == 'MultiPolygon':
        polys = geom['coordinates']
    else:
        raise ValueError(f"Unsupported geometry type {geom['type']}")
    return [[[(pt[0], pt[1]) for pt in ring] for ring in poly] for poly in polys]


def snas_from_geojson(gj: dict) -> list[SNA]:
    out = []
    for f in gj['features']:
        p = f.get('properties') or {}
        name = p.get('SNA_NAME') or p.get('name')
        if not name:
            continue
        out.append(SNA(name, p.get('SNA_NUMBER'), p.get('ACRES'),
                       _geometry_polygons(f['geometry'])))
    out.sort(key=lambda s: s.key)
    return out


def load_snas() -> list[SNA]:
    """Load the 50 SNA polygons from the vendored boundary file."""
    if not SNA_BOUNDARIES_PATH.exists():
        raise SystemExit(
            f'{SNA_BOUNDARIES_PATH} is missing — run scripts/build_crosswalk.py first.'
        )
    with open(SNA_BOUNDARIES_PATH, encoding='utf-8') as f:
        return snas_from_geojson(json.load(f))


def find_sna(snas: list[SNA], lon: float, lat: float) -> SNA | None:
    for s in snas:
        if s.contains(lon, lat):
            return s
    return None


# ── Crosswalk ─────────────────────────────────────────────────────────────────

class Crosswalk:
    """Tract → SNA population weights for one decennial vintage."""

    def __init__(self, vintage: str):
        if not CROSSWALK_PATH.exists():
            raise SystemExit(
                f'{CROSSWALK_PATH} is missing — run scripts/build_crosswalk.py first.'
            )
        with open(CROSSWALK_PATH, encoding='utf-8') as f:
            doc = json.load(f)
        if vintage not in doc['tracts']:
            raise SystemExit(f'Crosswalk has no {vintage} vintage')
        self.vintage = vintage
        self.neighborhoods: dict[str, dict] = doc['neighborhoods']
        self.tracts: dict[str, dict] = doc['tracts'][vintage]

    def tract_geoids(self) -> list[str]:
        return list(self.tracts.keys())

    def city_tracts(self) -> list[str]:
        """Tracts with at least some residents or housing inside the city."""
        return [g for g, t in self.tracts.items() if t['parts'] or t['huParts']]

    def parts(self, geoid: str) -> dict[str, float]:
        t = self.tracts.get(geoid)
        return t['parts'] if t else {}

    def share(self, geoid: str, basis: str = 'pop') -> dict[str, float]:
        """Share of a tract in each neighborhood.

        basis='pop' (default) weights by residents; basis='hu' by housing
        units (use for household/housing-unit variables). Falls back to the
        other basis when a tract has none of the requested one. Shares can sum
        to < 1 when part of the tract lies outside the city — that remainder
        is intentionally dropped.
        """
        t = self.tracts.get(geoid)
        if not t:
            return {}
        order = ('pop', 'hu') if basis == 'pop' else ('hu', 'pop')
        for b in order:
            total = t['pop'] if b == 'pop' else t['hu']
            parts = t['parts'] if b == 'pop' else t['huParts']
            if total > 0:
                return {k: v / total for k, v in parts.items()}
        return {}

    def tract_share(self) -> dict[str, dict]:
        """How well tract-level figures describe each neighborhood.

        share: of the residents of the tracts a neighborhood's census figures
        come from (each tract weighted by how many of the neighborhood's own
        residents live in it), the percentage who live in the neighborhood.
        A neighborhood made of whole tracts scores 100. California scores 13
        on 2020 tracts: its one tract has 2,924 residents, 389 of them in
        California and the rest outside the city, so the tract's median income
        describes suburban households, not California's.

        mostly: where most of the tracts' other residents live (another
        neighborhood's key, or 'outside' the city); None when share is 100.
        tracts: tracts holding at least 1% of the neighborhood's residents.
        """
        acc: dict[str, dict] = {}
        for t in self.tracts.values():
            pop = t['pop']
            if pop <= 0:
                continue
            parts = {k: v for k, v in t['parts'].items() if v > 0}
            outside = max(0.0, pop - sum(parts.values()))
            for key, p in parts.items():
                a = acc.setdefault(key, {'own': 0.0, 'n': 0.0, 'others': {}, 'parts': []})
                a['own'] += p * p / pop
                a['n'] += p
                a['parts'].append(p)
                others = [(k2, p2) for k2, p2 in parts.items() if k2 != key]
                if outside > 0:
                    others.append(('outside', outside))
                for k2, p2 in others:
                    a['others'][k2] = a['others'].get(k2, 0.0) + p * p2 / pop
        out: dict[str, dict] = {}
        for key, a in acc.items():
            share = round(100 * a['own'] / a['n'])
            mostly = None
            if share < 100 and a['others']:
                mostly = max(a['others'].items(), key=lambda kv: kv[1])[0]
            out[key] = {
                'share': share,
                'mostly': mostly,
                'tracts': sum(1 for p in a['parts'] if p >= 0.01 * a['n']),
            }
        return out

    def apportion_counts(self, tract_values: dict[str, dict[str, float | None]],
                         basis: str = 'pop') -> dict[str, dict[str, float]]:
        """Distribute tract counts to neighborhoods by population share.

        tract_values: geoid -> {variable: count or None}
        Returns: sna_key -> {variable: apportioned sum}; also '_tracts' -> number
        of tracts contributing at least 1% of their population.
        """
        out: dict[str, dict[str, float]] = {}
        for geoid, values in tract_values.items():
            for key, w in self.share(geoid, basis).items():
                if w <= 0:
                    continue
                dest = out.setdefault(key, {'_tracts': 0.0})
                if w >= 0.01:
                    dest['_tracts'] += 1
                for var, v in values.items():
                    if v is None:
                        continue
                    dest[var] = dest.get(var, 0.0) + float(v) * w
        return out

    def population_weighted_mean(self, tract_values: dict[str, float | None]
                                 ) -> dict[str, dict[str, float]]:
        """Average a tract-level rate over each neighborhood's residents.

        Returns sna_key -> {'value', 'coverage', 'tracts', 'suppressedTracts'}.
        coverage = share of the neighborhood's residents living in tracts that
        have a value (suppressed / missing tracts are excluded, not zero-filled).
        """
        acc: dict[str, dict[str, float]] = {}
        for geoid, t in self.tracts.items():
            for key, pop in t['parts'].items():
                if pop <= 0:
                    continue
                a = acc.setdefault(key, {'num': 0.0, 'den': 0.0, 'pop': 0.0,
                                         'tracts': 0, 'suppressed': 0})
                a['pop'] += pop
                v = tract_values.get(geoid)
                share_of_nbhd = pop  # used for coverage
                if v is None or (isinstance(v, float) and math.isnan(v)):
                    if pop >= 50:
                        a['suppressed'] += 1
                    continue
                a['num'] += float(v) * share_of_nbhd
                a['den'] += share_of_nbhd
                if pop >= 50:
                    a['tracts'] += 1
        out = {}
        for key, a in acc.items():
            if a['den'] <= 0:
                continue
            out[key] = {
                'value': a['num'] / a['den'],
                'coverage': a['den'] / a['pop'] if a['pop'] else 0.0,
                'tracts': int(a['tracts']),
                'suppressedTracts': int(a['suppressed']),
            }
        return out

    def neighborhood_name(self, key: str) -> str:
        return self.neighborhoods.get(key, {}).get('name', key)

    def neighborhood_population(self, key: str) -> float:
        return self.neighborhoods.get(key, {}).get(f'population{self.vintage}', 0.0)


def derived_table_fields() -> dict[str, dict]:
    """Fields of src/data/neighborhoods.json that come from the crosswalk.

    key -> {'population2020', 'tractShare': {'2020': {...}, '2010': {...}}}.
    build_crosswalk.py writes them; validate_data.py checks they still match.
    """
    xw = {v: Crosswalk(v) for v in ('2020', '2010')}
    shares = {v: xw[v].tract_share() for v in xw}
    out = {}
    for key, n in xw['2020'].neighborhoods.items():
        out[key] = {
            'population2020': n['population2020'],
            'tractShare': {v: shares[v].get(key, {'share': 0, 'mostly': None, 'tracts': 0})
                           for v in ('2020', '2010')},
        }
    return out


def sync_neighborhood_table() -> int:
    """Rewrite the crosswalk-derived fields of src/data/neighborhoods.json.

    Returns the number of neighborhoods whose fields changed.
    """
    with open(NEIGHBORHOODS_PATH, encoding='utf-8') as f:
        doc = json.load(f)
    derived = derived_table_fields()
    changed = 0
    for row in doc['neighborhoods']:
        d = derived.get(row['key'])
        if d is None:
            raise SystemExit(f"{row['key']} is in neighborhoods.json but not in the crosswalk")
        before = (row.get('population2020'), row.get('tractShare'))
        row['population2020'] = d['population2020']
        row['tractShare'] = d['tractShare']
        if before != (row['population2020'], row['tractShare']):
            changed += 1
    NEIGHBORHOODS_PATH.write_text(json.dumps(doc, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    global _TABLE, _LABEL_INDEX
    _TABLE = None
    _LABEL_INDEX = None
    return changed


def median_from_bins(counts: list[float], edges: list[tuple[float, float | None]]
                     ) -> float | None:
    """Median of a binned distribution by linear interpolation.

    counts[i] is the number of units in bin i, edges[i] = (lower, upper) with
    upper=None for the open-ended top bin. If the median falls in the open
    top bin, the bin's lower bound is returned (a conservative floor, as the
    Census Bureau does with "250,000+").
    """
    total = sum(c for c in counts if c)
    if total <= 0:
        return None
    half = total / 2.0
    cum = 0.0
    for c, (lo, hi) in zip(counts, edges):
        c = c or 0.0
        if cum + c >= half:
            if hi is None or c == 0:
                return float(lo)
            return float(lo) + (half - cum) / c * (float(hi) - float(lo))
        cum += c
    return float(edges[-1][0])


def quantile_from_bins(counts: list[float], edges: list[tuple[float, float | None]],
                       q: float) -> float | None:
    """The value below which share q of a binned distribution falls (q=0.5 is the
    median). Same interpolation and open-top rule as median_from_bins()."""
    total = sum(c for c in counts if c)
    if total <= 0:
        return None
    target = total * min(max(q, 0.0), 1.0)
    cum = 0.0
    for c, (lo, hi) in zip(counts, edges):
        c = c or 0.0
        if c and cum + c >= target:
            if hi is None:
                return float(lo)
            return float(lo) + (target - cum) / c * (float(hi) - float(lo))
        cum += c
    return float(edges[-1][0])


# ── Margins of error ──────────────────────────────────────────────────────────
#
# The Census Bureau publishes a 90% margin of error beside every tract estimate.
# These follow its published rules for combining them ("Worked Examples for
# Approximating Margins of Error", U.S. Census Bureau): a sum's margin is the
# root of the summed squares; a share's comes from its two parts. They are
# approximations: tract estimates are not fully independent, and splitting a
# tract between neighborhoods adds an error nobody has measured.

def moe_of_sum(cells: Iterable[tuple[float, float]]) -> float:
    """Margin of a sum of (estimate, margin) pairs. Cells estimated at zero all
    carry the same generic margin, so only the largest of those is counted, as
    the Bureau advises; otherwise a table full of zeros looks far too uncertain."""
    squares, zero = 0.0, 0.0
    for est, moe in cells:
        if est:
            squares += moe * moe
        else:
            zero = max(zero, moe)
    return math.sqrt(squares + zero * zero)


def moe_of_share(num: float, moe_num: float, den: float, moe_den: float) -> float | None:
    """Margin of num/den as a fraction (0–1), where num is part of den."""
    if not den:
        return None
    p = num / den
    inside = moe_num ** 2 - (p * moe_den) ** 2
    if inside < 0:
        inside = moe_num ** 2 + (p * moe_den) ** 2
    return math.sqrt(inside) / den


# ── Census API ────────────────────────────────────────────────────────────────

CENSUS_API = 'https://api.census.gov/data'


def census_key() -> str:
    key = os.environ.get('CENSUS_API_KEY', '').strip()
    if key:
        return key
    for name in ('.env.local', '.env'):
        p = ROOT_DIR / name
        if p.exists():
            for line in p.read_text(encoding='utf-8').splitlines():
                if line.startswith('CENSUS_API_KEY='):
                    return line.split('=', 1)[1].strip().strip('"\'')
    return ''


def _census_request(url: str, params: dict) -> list[list[str]]:
    key = census_key()
    if key:
        params = {**params, 'key': key}
    raw = http_get(url, params)
    text = raw.decode('utf-8', 'replace')
    if text.lstrip().startswith('<'):
        raise RuntimeError(
            'Census API returned HTML instead of JSON. Since 2025 the API '
            'requires a key: set CENSUS_API_KEY (free at '
            'https://api.census.gov/data/key_signup.html).'
        )
    return json.loads(text)


def acs_latest_year(dataset: str = 'acs/acs5', start: int | None = None,
                    floor: int = 2019) -> int:
    """Newest ACS vintage the API serves, probing from last year downward.

    Override with the ACS_YEAR environment variable to pin a vintage.
    This is what lets the monthly refresh roll forward automatically each
    December when the Census Bureau publishes a new 5-year release.
    """
    pinned = os.environ.get('ACS_YEAR', '').strip()
    if pinned:
        return int(pinned)
    year = start or (date.today().year - 1)
    while year >= floor:
        try:
            rows = _census_request(
                f'{CENSUS_API}/{year}/{dataset}',
                {'get': 'NAME', 'for': f'county:{COUNTY_FIPS}', 'in': f'state:{STATE_FIPS}'},
            )
            if rows and len(rows) > 1:
                return year
        except urllib.error.HTTPError as e:
            if e.code not in (400, 404):  # 404 = vintage not published yet
                raise
        year -= 1
    raise RuntimeError('Could not find any ACS vintage on the Census API')


def fetch_acs_tracts(variables: Iterable[str], year: int,
                     dataset: str = 'acs/acs5') -> dict[str, dict[str, float | None]]:
    """Fetch ACS variables for every Hamilton County tract.

    Returns geoid -> {variable: value}. Census sentinel values (negative
    numbers such as -666666666 for "not available") become None.
    """
    variables = list(dict.fromkeys(variables))
    out: dict[str, dict[str, float | None]] = {}
    for i in range(0, len(variables), 45):
        batch = variables[i:i + 45]
        rows = _census_request(
            f'{CENSUS_API}/{year}/{dataset}',
            {'get': ','.join(batch), 'for': 'tract:*',
             'in': f'state:{STATE_FIPS} county:{COUNTY_FIPS}'},
        )
        header = rows[0]
        for row in rows[1:]:
            rec = dict(zip(header, row))
            geoid = rec['state'] + rec['county'] + rec['tract']
            dest = out.setdefault(geoid, {})
            for v in batch:
                raw = rec.get(v)
                try:
                    num = float(raw) if raw not in (None, '') else None
                except ValueError:
                    num = None
                if num is not None and num < 0:
                    num = None
                dest[v] = num
    return out


def acs_vintage_label(year: int) -> str:
    return f'ACS 5-year {year - 4}–{year}'


def round_or_none(v, ndigits: int = 1):
    if v is None:
        return None
    try:
        if math.isnan(v):
            return None
    except TypeError:
        return None
    if ndigits <= 0:
        return int(round(v, ndigits))
    return round(v, ndigits)


def pct(num, den, ndigits: int = 1):
    if num is None or not den:
        return None
    return round(100.0 * num / den, ndigits)
