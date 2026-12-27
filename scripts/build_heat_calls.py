#!/usr/bin/env python3
"""
build_heat_calls.py — Ambulance calls for heat illness, by neighborhood, for #climate/heat.

Output: public/data/heat_calls.json
  { "from", "through": the first and last year counted,
    "hot": 80,                                   only days that reached this many °F
    "total": calls in the city, "unplaced": calls with no neighborhood,
    "neighborhoods": { key: calls, or null for one to four } }

Source
  City of Cincinnati, Fire Incidents (vnsz-a3wp). The 911 center gives each
  medical call a code, and card 20 is heat or cold exposure. The City writes it
  three ways: "20A1H" (heat) or "20A1C" (cold) through early 2017, "20A1" until
  August 2023, and "HEAT/COLD - 20A1" since. Look for all three: a search for
  one makes it seem that the calls start or stop.
  Since 2017 the code doesn't say heat or cold, so we count May to September,
  and only days when Lunken Field reached 80 °F.

Read it with care
  A call is placed where the ambulance went, not where the person lives, and
  the City doesn't say whether that was a home. Most heat illness never gets
  this code. Rows are not events: count each event_number once.
  The yearly counts jumped after the City changed systems in August 2023, so
  don't say that heat calls have gone up.
  Never save an address, a time or a count from one to four for a neighborhood.

    python3 scripts/build_heat_calls.py
"""

from __future__ import annotations

import json
from collections import Counter

from sna_common import DATA_DIR, http_get_json, log, neighborhood_table, resolve_label, today, write_json

CALLS = 'https://data.cincinnati-oh.gov/resource/vnsz-a3wp.json'
WEATHER = 'https://data.rcc-acis.org/StnData'
OUT_FILE = DATA_DIR / 'heat_calls.json'
FIRST, HOT, FEWEST = 2015, 80, 5


def main() -> None:
    now = today()
    through = int(now[:4]) - (now[5:7] < '10')   # a summer counts once it is over
    rows = http_get_json(CALLS, {
        '$select': 'event_number,create_time_incident,incident_type_id,neighborhood', '$limit': 20_000,
        '$where': f"(incident_type_id like '20%' OR upper(incident_type_id) like 'HEAT/COLD%') AND create_time_incident between '{FIRST}-01-01T00:00:00' and '{through}-12-31T23:59:59'"})
    highs = dict(http_get_json(WEATHER, {'params': json.dumps({'sid': 'LUK', 'sdate': f'{FIRST}-01-01', 'edate': f'{through}-12-31', 'elems': [{'name': 'maxt'}]})})['data'])
    calls = {}
    for r in rows:
        day, code = r['create_time_incident'][:10], r['incident_type_id'].upper()
        if '05' <= day[5:7] <= '09' and not (code.startswith('20') and code.endswith('C')) and highs.get(day, 'M') != 'M' and float(highs[day]) >= HOT:
            calls[r['event_number']] = (day, r.get('neighborhood') or '')
    years = Counter(int(day[:4]) for day, _ in calls.values())
    if set(years) != set(range(FIRST, through + 1)) or sum(years.values()) < 500:
        raise RuntimeError(f'a summer has no heat calls, so the City may have changed its codes again: {dict(years)}')
    at, unplaced = Counter(), 0
    for _, label in calls.values():
        keys = resolve_label(label)
        if len(keys) == 1:
            at[keys[0]] += 1
        else:   # no neighborhood, or a label for two of them
            unplaced += 1
    if unplaced > 0.1 * len(calls):
        raise RuntimeError(f'{unplaced} of {len(calls)} calls have no neighborhood')
    write_json(OUT_FILE, {'generatedAt': now, 'from': FIRST, 'through': through, 'hot': HOT, 'total': len(calls), 'unplaced': unplaced,
                          'neighborhoods': {k: at[k] if at[k] == 0 or at[k] >= FEWEST else None for k in neighborhood_table()}})
    log(f'{len(calls)} heat calls, {unplaced} with no neighborhood. By year: {dict(sorted(years.items()))}')


if __name__ == '__main__':
    main()
