#!/usr/bin/env python3
"""
build_food_access.py — Share of each neighborhood's residents who live near a
supermarket, and who live in a census tract USDA classifies as low income and
low access to one.

Output: public/data/neighborhood_food_access.json
  {
    "meta": {...},
    "neighborhoods": {
      "<key>": { "name", "pctNearSupermarket", "pctLowAccess",
                 "pctLowAccessHalfMile", "pctLowVehicleAccess", "coverage",
                 "tracts" }
    }
  }

Source: USDA Economic Research Service, Food Access Research Atlas 2019
  https://gisportal.ers.usda.gov/server/rest/services/FARA/FARA_2019/MapServer/1
  One row per 2010 census tract. The fields used here:
    lapophalfshare        percent of residents who live more than ½ mile, in a
                        straight line, from a supermarket, supercenter or large
                        grocery store. Blank where nobody does (the tract is
                        still classed: LATracts_half is 0)
    LILATracts_1And10   low-income tract where at least 500 people or a third
                        of residents live more than 1 mile (urban) or 10 miles
                        (rural) from a supermarket, supercenter or large
                        grocery store
    LILATracts_halfAnd10  the same at ½ mile (urban)
    LILATracts_Vehicle    low-income tract where at least 100 households have no
                        vehicle and live more than ½ mile from a supermarket
  2019 is the newest edition USDA has published. The atlas uses 2010 tract
  boundaries and store locations from 2019, so stores that opened or closed
  since then are not reflected.

Method
------
pctNearSupermarket is 100 minus lapophalfshare, averaged over the
neighborhood's residents. Use it for "is there a store nearby": the flags
can't say, because they only ever mark low-income tracts. In California or
Riverside nobody lives near a supermarket and nothing is flagged.

Each tract flag is 1 or 0 for the whole tract. A neighborhood's figure is the
share of its residents who live in flagged tracts, using the 2010
census-block crosswalk (scripts/build_crosswalk.py): a tract that is half in
one neighborhood contributes half its residents there. This replaces the
Explorer's old method, which assigned each tract to the nearest neighborhood
center within 5 miles and so counted suburban tracts as city neighborhoods.

Run:
    python3 scripts/build_food_access.py
"""

from __future__ import annotations

import sys

from sna_common import (
    COUNTY_FIPS, DATA_DIR, STATE_FIPS, Crosswalk, http_get_json, log,
    round_or_none, today, write_json,
)

OUTPUT_PATH = DATA_DIR / 'neighborhood_food_access.json'
FARA_URL = ('https://gisportal.ers.usda.gov/server/rest/services'
            '/FARA/FARA_2019/MapServer/1/query')
FLAGS = {
    'pctLowAccess': 'LILATracts_1And10',
    'pctLowAccessHalfMile': 'LILATracts_halfAnd10',
    'pctLowVehicleAccess': 'LILATracts_Vehicle',
}


def fetch_tracts() -> dict[str, dict]:
    data = http_get_json(FARA_URL, {
        'where': f"GEOID10 LIKE '{STATE_FIPS}{COUNTY_FIPS}%'",
        'outFields': 'GEOID10,lapophalfshare,LATracts_half,' + ','.join(FLAGS.values()),
        'returnGeometry': 'false',
        'resultRecordCount': 2000,
        'f': 'json',
    }, timeout=120)
    if 'error' in data:
        raise RuntimeError(f"FARA error: {data['error']}")
    rows = {}
    for f in data.get('features', []):
        a = f['attributes']
        rows[str(a['GEOID10'])] = a
    return rows


def near_share(tract: dict) -> float | None:
    """Percent of a tract's residents within half a mile of a supermarket."""
    far = tract.get('lapophalfshare')
    if far is None and tract.get('LATracts_half') == 0:
        far = 0
    return None if far is None else 100.0 - float(far)


def main() -> None:
    log('→ Fetching USDA Food Access Research Atlas 2019 tracts for Hamilton County…')
    tracts = fetch_tracts()
    log(f'  {len(tracts)} tracts')
    if len(tracts) < 200:
        raise RuntimeError(f'Expected about 222 Hamilton County tracts, got {len(tracts)}')

    xw = Crosswalk('2010')
    missing = [g for g in xw.city_tracts() if g not in tracts]
    if missing:
        log(f'  WARNING: {len(missing)} city tracts missing from the atlas: {missing[:5]}')

    results: dict[str, dict] = {}
    near = {geoid: near_share(a) for geoid, a in tracts.items()}
    for key, r in xw.population_weighted_mean(near).items():
        results[key] = {'pctNearSupermarket': round_or_none(r['value'], 1)}
    for field, flag in FLAGS.items():
        values = {}
        for geoid, a in tracts.items():
            v = a.get(flag)
            values[geoid] = None if v is None else 100.0 * (1 if int(v) == 1 else 0)
        for key, r in xw.population_weighted_mean(values).items():
            dest = results.setdefault(key, {})
            dest[field] = round_or_none(r['value'], 1)
            if field == 'pctLowAccess':
                dest['coverage'] = round(r['coverage'], 3)
                dest['tracts'] = r['tracts']

    stamp = today()
    out = {
        'meta': {
            'source': 'USDA Economic Research Service, Food Access Research Atlas 2019',
            'sourceUrl': 'https://www.ers.usda.gov/data-products/food-access-research-atlas/',
            'dataYear': '2019',
            'method': ('Share of residents within half a mile of a supermarket, and share '
                       'living in tracts flagged low income and low access, apportioned '
                       'with 2010 census-block population weights.'),
            'asOf': stamp,
        },
        'neighborhoods': {},
    }
    for key in sorted(results):
        r = results[key]
        out['neighborhoods'][key] = {'name': xw.neighborhood_name(key), **r}

    if len(out['neighborhoods']) != 50:
        log(f"WARNING: {len(out['neighborhoods'])} neighborhoods (expected 50)")
    write_json(OUTPUT_PATH, out)
    flagged = sorted(out['neighborhoods'].values(), key=lambda r: -(r.get('pctLowAccess') or 0))
    log(f"✓ Wrote {OUTPUT_PATH.name}: {len(out['neighborhoods'])} neighborhoods")
    log('  Highest share low access (1 mile): ' + ', '.join(
        f"{r['name']} {r['pctLowAccess']:.0f}%" for r in flagged[:6]))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001 — surface any failure to CI
        log(f'ERROR: {e}')
        sys.exit(1)
