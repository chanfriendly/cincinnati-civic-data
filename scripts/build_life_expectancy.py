#!/usr/bin/env python3
"""
build_life_expectancy.py — Neighborhood life expectancy at birth from CDC
USALEEP (U.S. Small-Area Life Expectancy Estimates Project, 2010–2015).

Generates: public/data/neighborhood_life_expectancy.json

Source: "U.S. Life Expectancy at Birth by State and Census Tract - 2010-2015"
  https://data.cdc.gov/d/5h56-n989  (2010 census tracts)

USALEEP is the most recent tract-level life expectancy series the federal
government has published; CDC has not released a newer edition. Values
describe 2010–2015 and should be labeled that way wherever they appear.

Method
------
Tract estimates are averaged over each neighborhood's residents using the
2010 census-block population crosswalk (scripts/build_crosswalk.py), because
USALEEP uses 2010 tract boundaries. Tracts CDC suppressed (too few deaths for
a stable estimate) are excluded, and the share of residents they represent is
reported as `coverage`. `cityLifeExpectancy` is the same calculation over every
city resident, so neighborhood and city figures are directly comparable.

`range90` is [low, high]: the 90% range implied by CDC's published standard
error for each tract, combined as independent errors. It matters here. The
lowest figure (Corryville) and the highest (Mt. Adams) each rest on one tract
and could be off by five or six years, so the gap between them is one of the
least certain comparisons in the file.

Run:
    python3 scripts/build_life_expectancy.py
"""

from __future__ import annotations

import math
import sys

from sna_common import (
    DATA_DIR, Crosswalk, http_get_json, log, round_or_none, today, write_json,
)

DATASET_URL = 'https://data.cdc.gov/resource/5h56-n989.json'
OUT_FILE = DATA_DIR / 'neighborhood_life_expectancy.json'
Z90 = 1.645


def tract_geoid(full_ct_num: str) -> str | None:
    """'77.01' → '39061007701' (Hamilton County, OH)."""
    try:
        code = int(round(float(full_ct_num) * 100))
    except (TypeError, ValueError):
        return None
    return f'39061{code:06d}'


def main() -> None:
    log('→ Fetching CDC USALEEP tract estimates for Hamilton County…')
    rows = http_get_json(DATASET_URL, {
        'state_name': 'Ohio',
        'county_name': 'Hamilton County, OH',
        '$limit': 1000,
    })
    values: dict[str, float] = {}
    errors: dict[str, float] = {}
    for r in rows:
        geoid = tract_geoid(r.get('full_ct_num'))
        if geoid and r.get('le') not in (None, ''):
            values[geoid] = float(r['le'])
            errors[geoid] = float(r['se_le'])
    log(f'  {len(values)} tracts with estimates')

    xw = Crosswalk('2010')
    agg = xw.population_weighted_mean(values)

    # City-wide figure: weight every in-city tract by its in-city population.
    num = den = 0.0
    for geoid, t in xw.tracts.items():
        in_city = sum(t['parts'].values())
        if in_city > 0 and geoid in values:
            num += values[geoid] * in_city
            den += in_city
    city_le = round(num / den, 1) if den else None

    # Standard error of each neighborhood's weighted average.
    variance: dict[str, float] = {}
    weight: dict[str, float] = {}
    for geoid, t in xw.tracts.items():
        if geoid not in values:
            continue
        for key, pop in t['parts'].items():
            variance[key] = variance.get(key, 0.0) + (pop * errors[geoid]) ** 2
            weight[key] = weight.get(key, 0.0) + pop

    stamp = today()
    out = {}
    for key in sorted(agg):
        a = agg[key]
        out[key] = {
            'name': xw.neighborhood_name(key),
            'lifeExpectancy': round_or_none(a['value'], 1),
            'range90': [round(a['value'] + s * Z90 * math.sqrt(variance[key]) / weight[key], 1)
                        for s in (-1, 1)],
            'tractCount': a['tracts'],
            'tractSuppressed': a['suppressedTracts'],
            'coverage': round(a['coverage'], 3),
            'cityLifeExpectancy': city_le,
            'dataYears': '2010-2015',
            'asOf': stamp,
        }
    write_json(OUT_FILE, out)
    vals = sorted((v['lifeExpectancy'], v['name']) for v in out.values())
    log(f'✓ Wrote {len(out)} neighborhoods; city {city_le}; '
        f'range {vals[0]} … {vals[-1]}')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
