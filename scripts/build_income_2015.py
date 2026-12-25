#!/usr/bin/env python3
"""
build_income_2015.py — Median household income in each neighborhood, 2011–2015.

Generates: public/data/neighborhood_income_2015.json
  { "meta": {...}, "neighborhoods": { key: dollars } }

Source: U.S. Census Bureau, American Community Survey 5-year estimates,
2011–2015, table B19001 (households by income), Hamilton County tracts.

Why this exists next to neighborhood_acs.json
---------------------------------------------
The life expectancy story sets income beside CDC's life expectancy figures,
which describe 2010 through 2015. Today's incomes would describe different
people: Over-the-Rhine's median went from about $21,000 then to about $90,000
now. This file has the incomes of the same years, on the same 2010 tracts.

Method: the same as build_acs.py. Households in each income band are split
between neighborhoods by where homes are, and the median is read off the
combined bands. Medians are never averaged.

The years it covers are over, so refresh_all.py does not run it.

Run:
    CENSUS_API_KEY=... python3 scripts/build_income_2015.py
"""

from __future__ import annotations

import sys

from build_acs import INCOME_BINS, INCOME_EDGES
from sna_common import DATA_DIR, Crosswalk, fetch_acs_tracts, log, median_from_bins, round_or_none, today, write_json

OUT_FILE = DATA_DIR / 'neighborhood_income_2015.json'
YEAR = 2015


def main() -> None:
    log('→ Fetching 2011–2015 household incomes…')
    xw = Crosswalk('2010')
    city = xw.city_tracts()
    tracts = {g: r for g, r in fetch_acs_tracts(INCOME_BINS, YEAR).items() if g in city}
    homes = xw.apportion_counts(tracts, basis='hu')
    out = {key: round_or_none(median_from_bins([homes[key].get(b, 0.0) for b in INCOME_BINS], INCOME_EDGES), -2)
           for key in sorted(homes)}
    if len(out) != 50 or not all(out.values()):
        raise RuntimeError(f'expected 50 medians, got {sum(1 for v in out.values() if v)}')
    write_json(OUT_FILE, {
        'meta': {
            'source': 'U.S. Census Bureau, American Community Survey 5-year estimates, table B19001',
            'dataYears': '2011-2015',
            'method': 'Tract counts of households by income, split between neighborhoods by where homes are '
                      '(2010 census blocks); the median is read off the combined bands.',
            'asOf': today(),
        },
        'neighborhoods': out,
    })
    low, high = min(out, key=out.get), max(out, key=out.get)
    log(f'✓ Wrote {len(out)} neighborhoods; {low} ${out[low]:,.0f} … {high} ${out[high]:,.0f}')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
