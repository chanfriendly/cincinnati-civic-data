#!/usr/bin/env python3
"""
refresh_all.py — Run every data build script, keep going past failures, and
report what happened.

Used by .github/workflows/refresh-data.yml; also handy locally:
    CENSUS_API_KEY=... python3 scripts/refresh_all.py
    python3 scripts/refresh_all.py --only build_lead build_parks

Exit code is 1 if any script failed, so CI shows a red X instead of quietly
succeeding (the old workflow ran everything under `set +e`, which hid seven
months of failures).

Scripts that only change when their source publishes a new edition are still
run: they are cheap, and running them proves the source is still reachable.
build_crosswalk.py is run only with --crosswalk, because neighborhood
boundaries and census blocks change once a decade and the run is slow.
build_evictions.py and build_eviction_addresses.py are not here: their source
blocks automated downloads.
build_heat.py and build_backups.py read files you download, about one day in
2020 and two storms, so there is nothing to refresh.
Everything updated by hand is in YEARLY_UPDATES.md.
"""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
import time
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent

# Order matters: build_transit.py reads the median incomes build_acs.py writes,
# and build_tax_breaks.py the houses build_house_owners.py counts.
# build_company_houses.py asks for the same list of houses, so it runs right
# after build_house_owners.py and the two should agree.
PIPELINE = [
    ('build_acs', 'U.S. Census Bureau ACS 5-year (needs CENSUS_API_KEY)'),
    ('build_income_percentiles', 'U.S. Census Bureau ACS table B19080 (needs CENSUS_API_KEY)'),
    ('build_health_outcomes', 'CDC PLACES'),
    ('build_life_expectancy', 'CDC / NCHS USALEEP 2010–2015'),
    ('build_hmda', 'FFIEC HMDA'),
    ('build_ejscreen', 'EPA AirToxScreen 2019'),
    ('build_hud', 'HUD Multifamily Assisted Properties'),
    ('build_parks', 'CAGIS Parks and Green Spaces'),
    ('build_proximity', 'Census blocks + FEMA flood map (CAGIS) + CAGIS parks'),
    ('build_food_access', 'USDA Food Access Research Atlas 2019'),
    ('build_lead', 'GCWW lead line replacements (City open data)'),
    ('build_transit', 'Metro (SORTA) GTFS'),
    ('build_healthcare_facilities', 'HRSA health center sites + OpenStreetMap'),
    ('build_recreation_centers', 'Cincinnati Recreation Commission website + City permit locations'),
    ('build_house_owners', 'Hamilton County Auditor property records (CAGIS)'),
    ('build_company_houses', 'Hamilton County Auditor property records (CAGIS) + City code enforcement cases'),
    ('build_tax_breaks', 'City of Cincinnati tax breaks and permits + Hamilton County condominiums'),
    ('build_city_money', 'City of Cincinnati expenses and revenue (finished fiscal years)'),
    ('build_climate', 'FEMA risk index, NOAA temperatures and rain, climate projections, Census population estimates'),
    ('build_heat_calls', 'City of Cincinnati ambulance calls + Regional Climate Centers daily highs'),
    ('build_citywide', 'Vera Institute (jail), FTA (buses), CDC (overdoses), FBI (murders)'),
]
TIMEOUT_SECONDS = 20 * 60


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--crosswalk', action='store_true',
                    help='also rebuild neighborhood boundaries and the tract crosswalk')
    ap.add_argument('--only', nargs='*', help='run only these scripts (names without .py)')
    args = ap.parse_args()

    pipeline = list(PIPELINE)
    if args.crosswalk:
        pipeline.insert(0, ('build_crosswalk', 'City SNA boundaries + Census blocks'))
    if args.only:
        pipeline = [p for p in pipeline if p[0] in set(args.only)]

    results = []
    for name, source in pipeline:
        print(f'\n=== {name}.py — {source} ===', flush=True)
        start = time.time()
        try:
            proc = subprocess.run([sys.executable, str(SCRIPTS / f'{name}.py')],
                                  cwd=SCRIPTS.parent, timeout=TIMEOUT_SECONDS)
            ok = proc.returncode == 0
            detail = 'ok' if ok else f'exit {proc.returncode}'
        except subprocess.TimeoutExpired:
            ok, detail = False, f'timed out after {TIMEOUT_SECONDS // 60} min'
        results.append((name, source, ok, detail, time.time() - start))

    lines = ['| Script | Source | Result | Time |', '|---|---|---|---|']
    for name, source, ok, detail, secs in results:
        lines.append(f"| `{name}.py` | {source} | {'✅' if ok else '❌'} {detail} | {secs:.0f}s |")
    summary = '\n'.join(lines)
    print('\n' + summary)
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write('## Data build\n\n' + summary + '\n')
    return 0 if all(ok for _, _, ok, _, _ in results) else 1


if __name__ == '__main__':
    sys.exit(main())
