#!/usr/bin/env python3
"""
build_transit.py — Bus stops and neighborhood transit access from Metro (SORTA) GTFS.

Replaces convert_gtfs.py, whose download URL stopped working.

Outputs
-------
  public/data/sorta_stops.json
      [{stop_id, stop_name, stop_lat, stop_lon, routes, weekdayTrips, wheelchair}]
  public/data/neighborhood_transit_equity.json
      [{key, name, lat, lon, population, stopCount, routeCount, weekdayTrips,
        pctNearStop, pctNearFrequent, pctInAccessArea, stopsWheelchair,
        medianIncome}]

Measures
--------
* weekdayTrips: scheduled departures at a stop on a typical weekday.
* pctNearStop: share of a neighborhood's residents (2020 census blocks) who
  live within a quarter mile (~5-minute walk) of any bus stop.
* pctNearFrequent: share within a quarter mile of a stop with frequent service
  — at least 48 departures between 7 a.m. and 7 p.m. on a weekday, i.e. a bus
  about every 15 minutes on average.
* pctInAccessArea: share within three quarters of a mile of a stop on a regular
  (not express) route. Metro's Access rides for people with disabilities cover
  that distance from every regular route. A route also passes between its
  stops, so the true share is this or slightly higher.
* stopsWheelchair: stops the feed marks as usable by a rider in a wheelchair
  (GTFS wheelchair_boarding = 1; 2 means it is not, 0 means nobody has said).
Counting residents near service is a better measure of access than counting
stops, because stop density says little about how often a bus comes.

The GTFS link is read from Metro's developer-data page (GTFS_URL overrides).

Run:
    python3 scripts/build_transit.py
"""

from __future__ import annotations

import csv
import io
import json
import math
import os
import re
import sys
import zipfile
from collections import defaultdict
from datetime import date, datetime, timedelta

from sna_common import (
    DATA_DIR, http_get, http_get_json, load_snas, log, today, write_json,
)

DEV_PAGE = 'https://www.go-metro.com/about-metro/developer-data/'
FALLBACK_GTFS = 'https://www.go-metro.com/wp-content/uploads/2024/12/google_transit-1.zip'
BLOCKS_2020 = 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/2'
WALK_MILES = 0.25
ACCESS_MILES = 0.75
FREQUENT_TRIPS_7_TO_19 = 48


def gtfs_url() -> str:
    if os.environ.get('GTFS_URL'):
        return os.environ['GTFS_URL']
    try:
        html = http_get(DEV_PAGE).decode('utf-8', 'replace')
        links = re.findall(r'href="(https://www\.go-metro\.com/wp-content/uploads/[^"]*google_transit[^"]*\.zip)"', html)
        links = [u for u in links if 'info' not in u.lower()]
        if links:
            return links[-1]
    except Exception as e:  # noqa: BLE001
        log(f'  (could not read developer page: {e})')
    return FALLBACK_GTFS


def read_csv(z: zipfile.ZipFile, name: str):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, 'utf-8-sig'))


def representative_weekday(z: zipfile.ZipFile) -> tuple[str, set[str]]:
    """A Wednesday inside the feed's service period, and the service_ids active on it."""
    cal = list(read_csv(z, 'calendar.txt'))
    start = min(datetime.strptime(r['start_date'], '%Y%m%d').date() for r in cal)
    end = max(datetime.strptime(r['end_date'], '%Y%m%d').date() for r in cal)
    d = max(start, date.today())
    while d.weekday() != 2:
        d += timedelta(days=1)
    if d > end:
        d = start
        while d.weekday() != 2:
            d += timedelta(days=1)
    ymd = d.strftime('%Y%m%d')
    active = {r['service_id'] for r in cal
              if r['wednesday'] == '1' and r['start_date'] <= ymd <= r['end_date']}
    if 'calendar_dates.txt' in z.namelist():
        for r in read_csv(z, 'calendar_dates.txt'):
            if r['date'] == ymd:
                (active.add if r['exception_type'] == '1' else active.discard)(r['service_id'])
    return ymd, active


def seconds(hms: str) -> int:
    h, m, s = (int(x) for x in hms.split(':'))
    return h * 3600 + m * 60 + s


def haversine_mi(lat1, lon1, lat2, lon2) -> float:
    r = 3958.8
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def fetch_blocks() -> list[tuple[float, float, float]]:
    blocks, offset = [], 0
    while True:
        data = http_get_json(f'{BLOCKS_2020}/query', {
            'where': "STATE='39' AND COUNTY='061' AND POP100>0",
            'outFields': 'POP100,INTPTLAT,INTPTLON', 'returnGeometry': 'false',
            'orderByFields': 'GEOID', 'resultOffset': offset,
            'resultRecordCount': 2000, 'f': 'json',
        }, timeout=120)
        feats = data.get('features', [])
        blocks += [(float(f['attributes']['INTPTLAT']), float(f['attributes']['INTPTLON']),
                    float(f['attributes']['POP100'])) for f in feats]
        if len(feats) < 2000:
            return blocks
        offset += len(feats)


def main() -> None:
    url = gtfs_url()
    log(f'→ Downloading GTFS: {url}')
    z = zipfile.ZipFile(io.BytesIO(http_get(url, timeout=180)))
    feed = next(read_csv(z, 'feed_info.txt'), {}) if 'feed_info.txt' in z.namelist() else {}
    ymd, services = representative_weekday(z)
    log(f'  feed {feed.get("feed_start_date")}–{feed.get("feed_end_date")}; weekday sample {ymd}; '
        f'{len(services)} service ids')

    routes = {r['route_id']: (r.get('route_short_name') or r.get('route_long_name') or r['route_id']).strip()
              for r in read_csv(z, 'routes.txt')}
    trips = {r['trip_id']: r['route_id'] for r in read_csv(z, 'trips.txt')
             if r['service_id'] in services}

    stop_routes: dict[str, set[str]] = defaultdict(set)
    stop_trips: dict[str, int] = defaultdict(int)
    stop_daytime: dict[str, int] = defaultdict(int)
    for r in read_csv(z, 'stop_times.txt'):
        route_id = trips.get(r['trip_id'])
        if route_id is None:
            continue
        sid = r['stop_id']
        stop_routes[sid].add(routes.get(route_id, route_id))
        stop_trips[sid] += 1
        t = r.get('departure_time') or r.get('arrival_time')
        if t and 7 * 3600 <= seconds(t) < 19 * 3600:
            stop_daytime[sid] += 1

    stops = []
    for r in read_csv(z, 'stops.txt'):
        if r.get('location_type') not in (None, '', '0'):
            continue
        sid = r['stop_id']
        if stop_trips.get(sid, 0) == 0:
            continue  # not served on weekdays in this feed
        stops.append({
            'stop_id': sid,
            'stop_name': r['stop_name'].strip(),
            'stop_lat': round(float(r['stop_lat']), 6),
            'stop_lon': round(float(r['stop_lon']), 6),
            'routes': sorted(stop_routes[sid], key=lambda x: (len(x), x)),
            'weekdayTrips': stop_trips[sid],
            'frequent': stop_daytime[sid] >= FREQUENT_TRIPS_7_TO_19,
            'wheelchair': int(r.get('wheelchair_boarding') or 0),
        })
    write_json(DATA_DIR / 'sorta_stops.json', stops, indent=None)
    log(f'✓ {len(stops)} served stops → sorta_stops.json')

    # ── Neighborhood access ──────────────────────────────────────────────────
    snas = load_snas()
    per = {s.key: {'stops': 0, 'routes': set(), 'trips': 0, 'pop': 0.0,
                   'near': 0.0, 'nearFreq': 0.0, 'access': 0.0, 'wheelchair': 0} for s in snas}
    for st in stops:
        sna = next((s for s in snas if s.contains(st['stop_lon'], st['stop_lat'])), None)
        if sna:
            p = per[sna.key]
            p['stops'] += 1
            p['routes'].update(st['routes'])
            p['trips'] += st['weekdayTrips']
            p['wheelchair'] += st['wheelchair'] == 1

    # Spatial hash of stops (~0.25 mi cells) for the walk-distance test
    cell = 0.004
    grid: dict[tuple[int, int], list[dict]] = defaultdict(list)
    for st in stops:
        grid[(int(st['stop_lat'] / cell), int(st['stop_lon'] / cell))].append(st)

    # The same for the wider area Access covers. Metro's express routes end in X and don't count.
    wide = 0.012
    regular: dict[tuple[int, int], list[tuple[float, float]]] = defaultdict(list)
    for st in stops:
        if any(not r.endswith('X') for r in st['routes']):
            regular[(int(st['stop_lat'] / wide), int(st['stop_lon'] / wide))].append((st['stop_lat'], st['stop_lon']))

    def in_access_area(lat: float, lon: float) -> bool:
        ci, cj = int(lat / wide), int(lon / wide)
        return any(haversine_mi(lat, lon, a, b) <= ACCESS_MILES
                   for di in (0, -1, 1) for dj in (0, -1, 1, -2, 2)
                   for a, b in regular.get((ci + di, cj + dj), ()))

    log('→ Measuring residents within a quarter mile of service…')
    for lat, lon, pop in fetch_blocks():
        sna = next((s for s in snas if s.contains(lon, lat)), None)
        if sna is None:
            continue
        p = per[sna.key]
        p['pop'] += pop
        ci, cj = int(lat / cell), int(lon / cell)
        near = near_freq = False
        for di in (-2, -1, 0, 1, 2):
            for dj in (-2, -1, 0, 1, 2):
                for st in grid.get((ci + di, cj + dj), ()):
                    if haversine_mi(lat, lon, st['stop_lat'], st['stop_lon']) <= WALK_MILES:
                        near = True
                        if st['frequent']:
                            near_freq = True
                if near_freq:
                    break
            if near_freq:
                break
        if near:
            p['near'] += pop
        if near_freq:
            p['nearFreq'] += pop
        if in_access_area(lat, lon):
            p['access'] += pop

    acs_path = DATA_DIR / 'neighborhood_acs.json'
    incomes = {}
    if acs_path.exists():
        acs = json.load(open(acs_path, encoding='utf-8'))
        if isinstance(acs, dict):  # build_acs.py format; older tract lists are ignored
            for k, rec in (acs.get('neighborhoods') or {}).items():
                incomes[k] = rec.get('medianHouseholdIncome')
        else:
            log('  (neighborhood_acs.json is in the old format — run build_acs.py first '
                'to attach median incomes)')

    out = []
    for s in snas:
        p = per[s.key]
        ring = s.polygons[0][0]
        out.append({
            'key': s.key,
            'name': s.name,
            'lat': round(sum(pt[1] for pt in ring) / len(ring), 5),
            'lon': round(sum(pt[0] for pt in ring) / len(ring), 5),
            'population': int(p['pop']),
            'stopCount': p['stops'],
            'routeCount': len(p['routes']),
            'weekdayTrips': p['trips'],
            'pctNearStop': round(100 * p['near'] / p['pop'], 1) if p['pop'] else None,
            'pctNearFrequent': round(100 * p['nearFreq'] / p['pop'], 1) if p['pop'] else None,
            'pctInAccessArea': round(100 * p['access'] / p['pop'], 1) if p['pop'] else None,
            'stopsWheelchair': p['wheelchair'],
            'medianIncome': incomes.get(s.key),
            'feedPeriod': f"{feed.get('feed_start_date', '')}-{feed.get('feed_end_date', '')}",
            'asOf': today(),
        })
    write_json(DATA_DIR / 'neighborhood_transit_equity.json', out)
    city_pop = sum(r['population'] for r in out)
    near = sum(per[r['key']]['near'] for r in out)
    freq = sum(per[r['key']]['nearFreq'] for r in out)
    log(f'✓ neighborhood_transit_equity.json — city: {100 * near / city_pop:.1f}% of residents '
        f'within ¼ mi of a stop, {100 * freq / city_pop:.1f}% within ¼ mi of frequent service')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
