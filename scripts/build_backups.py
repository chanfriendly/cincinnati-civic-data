#!/usr/bin/env python3
"""
build_backups.py — Sewers that backed up into homes in two big storms, for
#climate/basements and the story at #story/climate-haven.

Output: public/data/sewer_backups.json
  { "storms": [ { "year", "from", "to", "city", "inFloodZone", "county",
                  "neighborhoods": { key: addresses } } ],
    "both": addresses on both lists,
    "years": [ { "year", "calls", "protected" } ] }
and src/data/floodZones.json, FEMA's flood zones drawn to fit the city map.

THE LISTS HOLD PEOPLE'S ADDRESSES. Only totals for a neighborhood are written.
Never write, print or commit an address, and never put a mark at a real spot.

Source: the Metropolitan Sewer District's reports to a federal court, which list
every address where it looked into a backup. We keep the ones it says its own
sewer probably caused (it offered to clean up), count each address once, place
it with the county's address finder, and check it against FEMA's flood zones.

Run by hand when another storm is worth adding. It needs `pdftotext` (poppler):
    python3 scripts/build_backups.py CD_Q3_2016.pdf CD_Q3_2026.pdf
The reports are at https://msdgc.org/sites/default/assets/downloads/programs/Progress/Consent_Decree_Quarterly_Reports/
The two reports are laid out differently, so a new one needs its own reader below.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta

from build_city_map import WIDTH, area, project, simplify, svg
from build_proximity import fetch_flood_polygons, in_rings
from sna_common import DATA_DIR, ROOT_DIR, USER_AGENT, find_sna, load_snas, log, today, write_json

OUT_FILE = DATA_DIR / 'sewer_backups.json'
ZONES_FILE = ROOT_DIR / 'src' / 'data' / 'floodZones.json'
FINDER = 'https://cagisonline.hamilton-co.org/arcgis/rest/services/CAGIS_Address_Locator/GeocodeServer/geocodeAddresses'
DAYS = 34   # from the storm to the end of the 2016 report, so both storms get the same number of days
GOOD_MATCH = 80

# From the district's yearly table, https://msdgc.org/sites/default/assets/downloads/programs/Sewer_Backup_Program/SBU_Group_Report.pdf
# `calls`: backups it looked into. `protected`: buildings where it put in something to stop them.
# In the table read in December 2026 the column for 2025 repeats 2026's calls (4,386). 2,327 is the sum of
# the four quarterly reports for 2025, and that year's `protected` is left out because we can't check it.
YEARS = {
    2004: (3803, 108), 2005: (3081, 236), 2006: (3109, 169), 2007: (3158, 50), 2008: (3776, 33), 2009: (4806, 22), 2010: (5020, 12),
    2011: (6547, 36), 2012: (4250, 53), 2013: (4351, 60), 2014: (3363, 31), 2015: (3419, 15), 2016: (5850, 12), 2017: (5135, 61),
    2018: (3857, 100), 2019: (3610, 102), 2020: (3773, 87), 2021: (3345, 68), 2022: (3160, 79), 2023: (2336, 62), 2024: (2879, 35),
    2025: (2327, None), 2026: (4386, 9),
}
YEARS_THROUGH = '2026-11-30'


def text_of(pdf: str) -> list[str]:
    return subprocess.run(['pdftotext', '-layout', pdf, '-'], check=True, capture_output=True, text=True).stdout.split('\n')


def day(s: str) -> date:
    m, d, y = map(int, s.split('/'))
    return date(y, m, d)


def read_2016(lines: list[str]) -> list[tuple[str, date]]:
    out = []
    row = re.compile(r'^\s*(\d+\s.*?)\s{2,}(\d\d/\d\d/2016)\s+[\d:]+\s*[AP]M\s+(?:\d\d/\d\d/2016)?\s*(?:[\d:]+\s*[AP]M)?\s*(.*)$')
    start = next(i for i, line in enumerate(lines) if 'CLEANING SERVICES OFFERED' in line and 'RESPONSIBILITY' in line)
    for line in lines[start:]:
        if 'CLAIMS PROCESS' in line:
            break
        m = row.match(line)
        if m and re.search(r'MSD\s+YES', m[3]):
            out.append((m[1], day(m[2])))
    return out


def read_2026(lines: list[str]) -> list[tuple[str, date]]:
    row = re.compile(r'^\s*(\d{6})\s+(\d{1,2}/\d{1,2}/\d{4})\s+(\d.*?)\s{2,}(?:\d{1,2}/\d{1,2}/\d{4})?(.*)$')
    found: dict[str, list] = {}
    reading, now = False, None
    for line in lines:
        if re.search(r'(JULY|AUGUST|SEPTEMBER) 2026 SEWER BACKUP INVESTIGATIONS', line):
            reading = True
            continue
        if 'Appendix D-5' in line:
            reading = False
        if not reading:
            continue
        m = row.match(line)
        if m:
            now = found.setdefault(m[1], [m[3], day(m[2]), ''])
            now[2] += m[4]
        elif now and line.strip() and 'Consent Decree' not in line and 'Appendix' not in line:
            now[2] += ' ' + line.strip()
    return [(a, d) for a, d, rest in found.values() if 'YES' in rest]


STORMS = [(date(2016, 8, 28), read_2016), (date(2026, 7, 17), read_2026)]


def same(address: str) -> str:
    return re.sub(r'\s+', ' ', address).strip().upper().replace(' AVE', ' AV')


def place(addresses: list[str]) -> dict[str, tuple[float, float]]:
    def ask(some: list[str]) -> dict[str, tuple[float, float]]:
        data = urllib.parse.urlencode({
            'addresses': json.dumps({'records': [{'attributes': {'OBJECTID': i, 'Address': a}} for i, a in enumerate(some)]}),
            'outSR': 4326, 'f': 'json'}).encode()
        for attempt in range(4):
            try:
                req = urllib.request.Request(FINDER, data, {'User-Agent': USER_AGENT})
                d = json.load(urllib.request.urlopen(req, timeout=60))
                return {some[x['attributes']['ResultID']]: (x['location']['x'], x['location']['y']) for x in d['locations']
                        if x.get('score', 0) >= GOOD_MATCH and x['location'].get('x') not in (None, 'NaN')}
            except (OSError, KeyError, ValueError) as e:
                last = e
        raise RuntimeError(f'the county address finder failed: {last}')
    # The finder fails on more than about a hundred at a time.
    parts = [addresses[i:i + 50] for i in range(0, len(addresses), 50)]
    out: dict[str, tuple[float, float]] = {}
    with ThreadPoolExecutor(3) as pool:
        for found in pool.map(ask, parts):
            out |= found
    return out


def main(pdfs: list[str]) -> int:
    snas = load_snas()
    flood = fetch_flood_polygons(tuple(f(s.bbox[i] for s in snas) for i, f in enumerate((min, min, max, max))))

    def floods(lon: float, lat: float) -> bool:
        return any(x0 <= lon <= x1 and y0 <= lat <= y1 and in_rings(rings, lon, lat) for (x0, y0, x1, y1), rings in flood)

    storms, seen = [], []
    for (start, reader), pdf in zip(STORMS, pdfs):
        end = start + timedelta(days=DAYS - 1)
        rows = {same(a) for a, d in reader(text_of(pdf)) if start <= d <= end}
        spots = place(sorted(rows))
        near, wet = Counter(), 0
        for lon, lat in spots.values():
            sna = find_sna(snas, lon, lat)
            if sna:
                near[sna.key] += 1
                wet += floods(lon, lat)
        if len(spots) < 0.95 * len(rows):
            raise RuntimeError(f'placed only {len(spots)} of {len(rows)} addresses for {start.year}')
        storms.append({'year': start.year, 'from': start.isoformat(), 'to': end.isoformat(), 'county': len(rows), 'unplaced': len(rows) - len(spots),
                       'city': sum(near.values()), 'inFloodZone': wet, 'neighborhoods': dict(near.most_common())})
        seen.append({(round(x, 5), round(y, 5)) for x, y in spots.values() if find_sna(snas, x, y)})
        log(f"  {start.year}: {len(rows)} addresses, {sum(near.values())} in the city, {wet} of them in a flood zone")
    write_json(OUT_FILE, {
        'generatedAt': today(), 'days': DAYS, 'storms': storms, 'both': len(seen[0] & seen[1]),
        'years': [{'year': y, 'calls': c, 'protected': p} for y, (c, p) in YEARS.items()], 'yearsThrough': YEARS_THROUGH,
    }, indent=1)

    rings = [[project(*p[:2]) for p in ring] for _, polygon in flood for ring in polygon]
    paths = [svg(simplify([*r, r[0]] if r[0] != r[-1] else r, 0.35)) for r in rings if abs(area(r)) > 3 and min(p[0] for p in r) < WIDTH]
    write_json(ZONES_FILE, {'note': 'scripts/build_backups.py: FEMA flood zones (1% a year), in the units of cityMap.json', 'd': ''.join(paths)}, indent=None)
    log(f'✓ {OUT_FILE.name} and {ZONES_FILE.name} ({ZONES_FILE.stat().st_size // 1024} KB)')
    return 0


if __name__ == '__main__':
    if len(sys.argv) != 1 + len(STORMS):
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1:]))
