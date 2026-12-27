#!/usr/bin/env python3
"""
Count the tornadoes that came near Cincinnati and three other cities, in two
stretches of 35 years. Prints the counts and writes nothing.

    python3 scripts/count_tornadoes.py

The climate story (#story/climate-haven) says that tornadoes have shifted from
the Plains toward the Midwest and South, and that Cincinnati hasn't clearly
seen it. Those four numbers are typed in NEARBY, in src/pages/story/climate.ts.
The years are the ones in the 2024 study the story cites, so they don't need
updating.

- Source: the Storm Prediction Center's record, one row for each tornado. The
  file's name has its last year in it, so LATEST may need to change.
- We leave out the weakest rating (F0 or EF0) and tornadoes with no rating.
  Radar and phones find many more weak ones now than people did in 1951.
- "Near" means any part of the straight line from where it touched down to where
  it lifted was within 50 miles of the middle of the city.
"""
from __future__ import annotations

import csv
import io
import math

from sna_common import http_get

LATEST = 2025
RECORD = f'https://www.spc.noaa.gov/wcm/data/1950-{LATEST}_actual_tornadoes.csv'
MILES = 50
STRETCHES = [(1951, 1985), (1986, 2020)]
CITIES = {'Cincinnati': (39.10, -84.51), 'Louisville': (38.25, -85.76), 'Nashville': (36.16, -86.78), 'Oklahoma City': (35.47, -97.52)}


def miles_from(city: tuple[float, float], start: tuple[float, float], end: tuple[float, float]) -> float:
    """From the city to the nearest point on the tornado's path. A flat map is close enough at this distance."""
    east = 69.17 * math.cos(math.radians(city[0]))
    (x1, y1), (x2, y2) = (((lng - city[1]) * east, (lat - city[0]) * 69.05) for lat, lng in (start, end))
    dx, dy = x2 - x1, y2 - y1
    along = 0 if dx == dy == 0 else max(0, min(1, -(x1 * dx + y1 * dy) / (dx * dx + dy * dy)))
    return math.hypot(x1 + along * dx, y1 + along * dy)


def main() -> None:
    paths = []
    for r in csv.DictReader(io.StringIO(http_get(RECORD).decode('utf-8'))):
        start, end = (float(r['slat']), float(r['slon'])), (float(r['elat']), float(r['elon']))
        if int(r['mag']) >= 1 and all(start):
            paths.append((int(r['yr']), start, end if all(end) else start))
    if len(paths) < 25_000:
        raise SystemExit(f'Only {len(paths)} tornadoes read from {RECORD}')
    print(f'Tornadoes above the weakest rating that came within {MILES} miles')
    for name, place in CITIES.items():
        years = [y for y, start, end in paths if miles_from(place, start, end) <= MILES]
        print(f'  {name:14}', ', '.join(f'{a} to {b}: {sum(a <= y <= b for y in years)}' for a, b in STRETCHES))


if __name__ == '__main__':
    main()
