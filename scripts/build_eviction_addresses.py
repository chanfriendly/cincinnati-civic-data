#!/usr/bin/env python3
"""
build_eviction_addresses.py — How many of the city's eviction cases come from
the addresses with the most, for the story at #story/evictions.

Output: public/data/eviction_addresses.json
  {
    "meta": { "source", "url", "from", "through", "monthlyUpdated", "asOf", "note" },
    "cityCases": every case in the city in that year,
    "neighborhoods": { "<key>": { "cases", "listed": [ cases at each listed address, most first ] } },
    "housingAuthority": { "<key>": [ the ones where the housing authority filed ] },
    "wintonHills": { "usual": cases a year from 2012 to 2016, "years": [ { "year", "cases" } ] }
  }
  Only counts. The list has addresses, landlords' names and coordinates. None of
  them is written here, and none should be: a case is a filing, and doesn't show
  that anyone did anything wrong.

The Eviction Lab's site blocks automated requests, so this is run by hand and is
not part of refresh_all.py. The Lab updates its list twice a year. Download two
files in a browser:

  1. The 100 buildings in the county with the most cases. "Get the data" under
     that table at https://evictionlab.org/eviction-tracking/cincinnati-oh/
  2. "Cincinnati, OH: monthly, census tract" from
     https://evictionlab.org/eviction-tracking/get-the-data/
     (the same file as for build_evictions.py)

and run, with the two files in that order:

    python3 scripts/build_eviction_addresses.py ~/Downloads/cincinnati_hotspots_media_report.csv ~/Downloads/cincinnati_monthly.csv

Do not commit either file. Then follow the evictions story's row in
YEARLY_UPDATES.md: some of the story is typed, and npm run check only catches
part of that.
"""

from __future__ import annotations

import csv
import sys
from collections import Counter, defaultdict
from pathlib import Path

from sna_common import DATA_DIR, Crosswalk, find_sna, load_snas, log, neighborhood_table, today, write_json

OUT_FILE = DATA_DIR / 'eviction_addresses.json'
AUTHORITY = 'CMHA'  # The Cincinnati Metropolitan Housing Authority, as the list writes it.
FIRST_YEAR = 2021  # About 40% of the cases in 2020 have no usable address.


def rows(path: str) -> list[dict]:
    with open(Path(path).expanduser(), encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))


def main() -> int:
    if len(sys.argv) != 3:
        print(__doc__)
        return 2
    places, monthly = rows(sys.argv[1]), rows(sys.argv[2])
    if len(places) != 100 or 'end_date' not in places[0] or not monthly or 'filings_2020' not in monthly[0]:
        raise SystemExit('Expected the list of 100 buildings first, and the monthly census tract file second.')
    begin, end = places[0]['time_period'], places[0]['end_date']

    tracts: dict[str, Counter] = defaultdict(Counter)
    for r in monthly:
        month, year = r['month'].split('/')
        filed = float(r['filings_2020'] or 0)
        tracts[r['GEOID']][int(year)] += filed
        if begin[:7] <= f'{year}-{month}' <= end[:7]:
            tracts[r['GEOID']]['period'] += filed
        if int(year) == FIRST_YEAR:  # The baseline is the same in every year of the file.
            tracts[r['GEOID']]['usual'] += float(r['filings_avg_prepandemic_baseline'] or 0)
    # The same split between neighborhoods as build_evictions.py. Tracts outside the city drop out.
    placed = Crosswalk('2020').apportion_counts({g: dict(c) for g, c in tracts.items()}, 'hu')
    updated = max(r['last_updated'] or '' for r in monthly)

    snas = load_snas()
    listed, authority = defaultdict(list), defaultdict(list)
    for r in places:
        sna = find_sna(snas, float(r['lon']), float(r['lat']))
        if sna:
            listed[sna.key].append(round(float(r['filings'])))
            if r['xplaintiff'].strip().upper() == AUTHORITY:
                authority[sna.key].append(round(float(r['filings'])))

    winton = placed['wintonhills']
    write_json(OUT_FILE, {
        'meta': {
            'source': 'Peter Hepburn and others, Eviction Tracking System: Version 3.0, Princeton University, 2026',
            'url': 'https://evictionlab.org/eviction-tracking/cincinnati-oh/',
            'from': begin, 'through': end, 'monthlyUpdated': updated, 'asOf': today(),
            'note': 'Only counts. No address, landlord or tenant is in this file.',
        },
        'cityCases': round(sum(v.get('period', 0) for v in placed.values())),
        'neighborhoods': {k: {'cases': round(placed.get(k, {}).get('period', 0)), 'listed': sorted(listed[k], reverse=True)}
                          for k in neighborhood_table()},
        'housingAuthority': {k: sorted(v, reverse=True) for k, v in authority.items()},
        'wintonHills': {'usual': round(winton['usual']),
                        'years': [{'year': y, 'cases': round(winton[y])} for y in range(FIRST_YEAR, int(updated[:4]) + 1)]},
    })
    inside = sum(map(len, listed.values()))
    log(f'✓ {OUT_FILE.name}: {inside} of the 100 addresses are in the city, {begin} to {end}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
