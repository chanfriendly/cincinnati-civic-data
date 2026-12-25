#!/usr/bin/env python3
"""
build_census2020.py — Who lived in each neighborhood on Census Day, April 1, 2020.

Generates: public/data/neighborhood_census2020.json

Source: U.S. Census Bureau, 2020 Census Demographic and Housing Characteristics
        File (DHC), block level. https://www.census.gov/data/tables/2023/dec/2020-census-dhc.html

Why this exists next to the ACS files
-------------------------------------
The American Community Survey is newer, but it is a sample, and it comes in
census tracts whose lines do not follow neighborhood lines. The 2020 Census is
a count, and it comes in blocks, which do. So "who lives here" (age, race,
renters, living alone) uses this file: no sampling error, and it describes the
right people even in the small neighborhoods whose tract figures mostly
describe someone else.

What it can't do: it is one day in April 2020, during the first weeks of the
pandemic, when many students had gone home. The Census Bureau also adds small
random changes to block counts to protect privacy. Added up over a neighborhood
they mostly cancel out, but not entirely in the smallest ones.

Method
------
Each block belongs to the neighborhood that contains its internal point, the
same rule as scripts/build_crosswalk.py. City figures are the Bureau's own for
Cincinnati (place 39-15000).

This file changes once a decade, so refresh_all.py does not run it.

Run:
    CENSUS_API_KEY=... python3 scripts/build_census2020.py
"""

from __future__ import annotations

import sys

from build_crosswalk import BLOCK_LAYERS, fetch_blocks
from sna_common import (
    CENSUS_API, COUNTY_FIPS, DATA_DIR, STATE_FIPS, _census_request, find_sna,
    load_snas, log, neighborhood_table, pct, today, write_json,
)

CITY_PLACE_FIPS = '15000'
DHC = f'{CENSUS_API}/2020/dec/dhc'
OUT_FILE = DATA_DIR / 'neighborhood_census2020.json'


def cells(table: str, *numbers: int) -> list[str]:
    return [f'{table}_{i:03d}N' for i in numbers]


GROUPS: dict[str, list[str]] = {
    'population': cells('P1', 1),
    'under18': cells('P12', 3, 4, 5, 6, 27, 28, 29, 30),
    'age18to24': cells('P12', 7, 8, 9, 10, 31, 32, 33, 34),
    'over65': cells('P12', 20, 21, 22, 23, 24, 25, 44, 45, 46, 47, 48, 49),
    # Hispanic residents of any race; the others are non-Hispanic residents of one race
    'hispanic': cells('P9', 2),
    'white': cells('P9', 5),
    'black': cells('P9', 6),
    'asian': cells('P9', 8),
    'twoOrMore': cells('P9', 11),
    'households': cells('H4', 1),
    'renters': cells('H4', 4),
    'livingAlone': cells('P16', 8),
    # Dorms, nursing homes, jails, shelters
    'groupQuarters': cells('P18', 1),
}
VARS = sorted({c for group in GROUPS.values() for c in group})


def summarize(rec: dict[str, float]) -> dict:
    n = {k: sum(rec.get(c, 0.0) for c in cols) for k, cols in GROUPS.items()}
    pop, homes = n['population'], n['households']
    other = pop - n['hispanic'] - n['white'] - n['black'] - n['asian'] - n['twoOrMore']
    return {
        'population': int(pop),
        'groupQuarters': int(n['groupQuarters']),
        'under18Pct': pct(n['under18'], pop),
        'age18to24Pct': pct(n['age18to24'], pop),
        'over65Pct': pct(n['over65'], pop),
        'race': {
            'black': pct(n['black'], pop),
            'white': pct(n['white'], pop),
            'hispanic': pct(n['hispanic'], pop),
            'asian': pct(n['asian'], pop),
            'twoOrMore': pct(n['twoOrMore'], pop),
            'other': pct(max(0.0, other), pop),
        },
        'households': int(homes),
        'renterShare': pct(n['renters'], homes),
        'livingAlonePct': pct(n['livingAlone'], homes),
    }


def fetch_block_counts() -> dict[str, dict[str, float]]:
    """Every block in the county, in one request (a request per tract took minutes)."""
    rows = _census_request(DHC, {
        'get': ','.join(VARS), 'for': 'block:*',
        'in': f'state:{STATE_FIPS} county:{COUNTY_FIPS} tract:*',
    })
    head = rows[0]
    out = {}
    for row in rows[1:]:
        r = dict(zip(head, row))
        out[r['state'] + r['county'] + r['tract'] + r['block']] = {v: float(r[v] or 0) for v in VARS}
    return out


def main() -> None:
    snas = load_snas()
    log('→ Placing 2020 census blocks in neighborhoods…')
    where: dict[str, str] = {}
    for b in fetch_blocks(BLOCK_LAYERS['2020']):
        sna = find_sna(snas, float(b['INTPTLON']), float(b['INTPTLAT']))
        if sna:
            where[str(b['GEOID'])] = sna.key
    log(f'  {len(where):,} blocks')

    log(f'→ Fetching {len(VARS)} counts per block…')
    totals: dict[str, dict[str, float]] = {}
    matched = 0
    for geoid, rec in fetch_block_counts().items():
        key = where.get(geoid)
        if key is None:
            continue
        matched += 1
        dest = totals.setdefault(key, {})
        for v, x in rec.items():
            dest[v] = dest.get(v, 0.0) + x
    if matched != len(where):
        raise RuntimeError(f'{matched:,} of {len(where):,} blocks had counts')

    rows = _census_request(DHC, {'get': ','.join(VARS), 'for': f'place:{CITY_PLACE_FIPS}',
                                 'in': f'state:{STATE_FIPS}'})
    city = summarize({k: float(x or 0) for k, x in zip(rows[0], rows[1]) if k in VARS})

    table = neighborhood_table()
    out = {}
    for key in sorted(totals):
        out[key] = {'name': table[key]['name'], **summarize(totals[key])}
        if out[key]['population'] != table[key]['population2020']:
            raise RuntimeError(f"{key}: {out[key]['population']} people here, "
                               f"{table[key]['population2020']} in neighborhoods.json")
    if len(out) != 50:
        raise RuntimeError(f'expected 50 neighborhoods, got {len(out)}')

    write_json(OUT_FILE, {
        'meta': {
            'source': 'U.S. Census Bureau, 2020 Census (Demographic and Housing Characteristics File)',
            'sourceUrl': 'https://www.census.gov/data/tables/2023/dec/2020-census-dhc.html',
            'dataYear': '2020',
            'method': 'Block counts added up to the neighborhood that contains each block. '
                      'Race groups are non-Hispanic residents of one race; Hispanic residents can be of any race.',
            'asOf': today(),
        },
        'city': city,
        'neighborhoods': out,
    })
    total = sum(r['population'] for r in out.values())
    log(f"✓ Wrote {len(out)} neighborhoods, {total:,} people (city {city['population']:,})")


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
