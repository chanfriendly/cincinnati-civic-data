#!/usr/bin/env python3
"""
build_evictions.py — Eviction filings by neighborhood.

Reads the Eviction Lab's monthly census-tract file for Cincinnati and writes
public/data/neighborhood_evictions.json.

The download page blocks automated requests, so this script is run by hand and
is not part of refresh_all.py. Download "Cincinnati, OH: monthly, census tract"
from https://evictionlab.org/eviction-tracking/get-the-data/ and run:

    python3 scripts/build_evictions.py ~/Downloads/cincinnati_monthly.csv

Do not commit the downloaded file. Filings are split between neighborhoods with
the same housing-unit weights as the renter-household counts (build_acs.py), so a
rate's top and bottom describe the same homes. 2020 is left out: about 40% of
that year's filings have no usable address.
"""

from __future__ import annotations

import csv
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

from sna_common import DATA_DIR, Crosswalk, log, today, write_json

FIRST_YEAR = 2021
RATE_YEARS = 3


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    crosswalk = Crosswalk('2020')
    known = set(crosswalk.tract_geoids())
    tracts: dict[str, Counter] = defaultdict(Counter)
    county: Counter = Counter()
    unplaced: Counter = Counter()
    updated = ''
    with open(Path(sys.argv[1]).expanduser(), encoding='utf-8-sig', newline='') as f:
        for r in csv.DictReader(f):
            month, year = r['month'].split('/')
            updated = max(updated, r['last_updated'] or '')
            if int(year) < FIRST_YEAR:
                continue
            n = float(r['filings_2020'] or 0)
            county[year] += n
            if r['GEOID'] in known:
                tracts[r['GEOID']][year] += n
            else:
                unplaced[year] += n
    if not updated or not tracts:
        raise SystemExit('No dated tract rows found: is this the monthly Cincinnati file?')

    # The file's newest year is still under way unless it was updated after December.
    full = [y for y in sorted(county) if y < updated[:4]]
    rate_years = full[-RATE_YEARS:]
    # Housing-unit weights, the same basis build_acs.py uses for renterHouseholds.
    # Mixing bases put East Westwood's rate at 15.0 instead of 17.2.
    placed = crosswalk.apportion_counts({g: dict(c) for g, c in tracts.items()}, 'hu')
    acs = json.loads((DATA_DIR / 'neighborhood_acs.json').read_text(encoding='utf-8'))
    renters = {k: v['renterHouseholds'] for k, v in acs['neighborhoods'].items()}

    def city(year: str) -> int:
        return round(sum(v.get(year, 0) for v in placed.values()))

    neighborhoods = {}
    for key in sorted(placed):
        per_year = sum(placed[key].get(y, 0) for y in rate_years) / len(rate_years)
        neighborhoods[key] = {
            'filingsPerYear': round(per_year),
            'renterHouseholds': renters[key],
            'ratePer100Renters': round(100 * per_year / renters[key], 1) if renters[key] else None,
        }
    city_per_year = sum(city(y) for y in rate_years) / len(rate_years)
    write_json(DATA_DIR / 'neighborhood_evictions.json', {
        'meta': {
            'source': 'Eviction Lab, Princeton University, Eviction Tracking System',
            'sourceUpdated': updated,
            'renterSource': acs['meta']['vintageLabel'],
            'rateYears': [int(y) for y in rate_years],
            'asOf': today(),
        },
        'city': {
            'years': [{'year': int(y), 'filings': city(y)} for y in full],
            'yearToDate': {'year': int(updated[:4]), 'filings': city(updated[:4])},
            'filingsPerYear': round(city_per_year),
            'renterHouseholds': sum(renters.values()),
            'ratePer100Renters': round(100 * city_per_year / sum(renters.values()), 1),
        },
        'county': {'years': [{'year': int(y), 'filings': round(county[y]),
                              'noUsableAddress': round(unplaced[y])} for y in full]},
        'neighborhoods': neighborhoods,
    })
    log(f'{len(neighborhoods)} neighborhoods, {rate_years[0]}–{rate_years[-1]}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
