#!/usr/bin/env python3
"""
build_cooling.py — How homes in the Cincinnati area are cooled, and how many got
too hot inside, for #climate/heat.

Output: public/data/home_cooling.json
  { "year", "homes": how many answered,
    "kinds":   { "central", "room", "none" },          % of homes
    "central": { "renters", "owners" },                % of each with central air
    "hot":     { "all" | "renters" | "under50k" | "over50k": { "central", "room" } },
    "incomes": [ { "from", "to": household income in $, "central" } ] }
  Each figure is { "share": %, "give": half the 90% range, "asked": homes it rests on }.
  "hot" is the share that were uncomfortably hot inside for a day or more in the year before they were asked.

Source
  American Housing Survey, metropolitan public file, U.S. Census Bureau. The
  Cincinnati area here is the whole metro area, in three states. The
  survey is far too small to say anything about one neighborhood.
  The ranges come from the file's own replicate weights.
  ACPRIMARY: 1 to 4 is central air, 5 to 11 is one to seven room units, 12 is none.

Run by hand. Cincinnati was in the survey in 2019 and 2023, not in between, so
the next is likely 2027, published a year or more later. The question about
heat was new in 2023. Change YEAR and URL, or download the zip and pass it:
    python3 scripts/build_cooling.py [path/to/metro.zip]
"""

from __future__ import annotations

import csv
import io
import sys
import zipfile

from sna_common import DATA_DIR, http_get, log, today, write_json

YEAR = 2023
URL = f'https://www2.census.gov/programs-surveys/ahs/{YEAR}/AHS%20{YEAR}%20Metropolitan%20PUF%20v1.1%20Flat%20CSV.zip'
OUT_FILE = DATA_DIR / 'home_cooling.json'
CINCINNATI = '17140'
BANDS = [(None, 25_000), (25_000, 50_000), (50_000, 100_000), (100_000, None)]
KINDS = {'central': range(1, 5), 'room': range(5, 12), 'none': range(12, 13)}


def number(v: str) -> float:
    return float(v.strip("'") or 'nan')


def homes(raw: bytes) -> list[dict]:
    """Every occupied home in the Cincinnati area that was surveyed, with its weights."""
    z = zipfile.ZipFile(io.BytesIO(raw))
    with z.open(z.namelist()[0]) as f:
        rows = csv.reader(io.TextIOWrapper(f, 'utf-8'))
        at = {name: i for i, name in enumerate(next(rows))}
        weights = [at['WEIGHT']] + [i for name, i in at.items() if name.startswith('REPWEIGHT') and name != 'REPWEIGHT0']
        keep = ['ACPRIMARY', 'HOT', 'TENURE', 'HINCP']
        return [{**{k: number(r[at[k]]) for k in keep}, 'w': [number(r[i]) for i in weights]} for r in rows
                if r[at['OMB13CBSA']].strip("'") == CINCINNATI and number(r[at['INTSTATUS']]) == 1]


def share(of: list[dict], yes) -> dict:
    n = len(of[0]['w'])
    top, all_ = [0.0] * n, [0.0] * n
    for h in of:
        hit = yes(h)
        for i, w in enumerate(h['w']):
            all_[i] += w
            top[i] += w if hit else 0
    v = [100 * a / b for a, b in zip(top, all_)]
    error = (4 / (n - 1) * sum((x - v[0]) ** 2 for x in v[1:])) ** 0.5
    return {'share': round(v[0], 1), 'give': round(1.645 * error, 1), 'asked': len(of)}


def main() -> None:
    raw = open(sys.argv[1], 'rb').read() if len(sys.argv) > 1 else http_get(URL)
    every = homes(raw)
    if len(every) < 1000 or len(every[0]['w']) != 161:
        raise RuntimeError(f'{len(every)} homes in the Cincinnati area, with {len(every[0]["w"]) if every else 0} weights each')
    kind = lambda k: lambda h: int(h['ACPRIMARY']) in KINDS[k]
    asked = [h for h in every if h['HOT'] in (1, 2)]
    groups = {'all': lambda h: True, 'renters': lambda h: h['TENURE'] == 2, 'under50k': lambda h: h['HINCP'] < 50_000,
              'over50k': lambda h: h['HINCP'] >= 50_000}
    earns = lambda a, b: [h for h in every if (a is None or h['HINCP'] >= a) and (b is None or h['HINCP'] < b)]
    out = {
        'generatedAt': today(), 'year': YEAR, 'homes': len(every),
        'kinds': {k: share(every, kind(k)) for k in KINDS},
        'central': {'renters': share([h for h in every if h['TENURE'] == 2], kind('central')),
                    'owners': share([h for h in every if h['TENURE'] == 1], kind('central'))},
        'hot': {g: {k: share([h for h in asked if within(h) and kind(k)(h)], lambda h: h['HOT'] == 1) for k in ('central', 'room')}
                for g, within in groups.items()},
        'incomes': [{'from': a, 'to': b, 'central': share(earns(a, b), kind('central'))} for a, b in BANDS],
    }
    write_json(OUT_FILE, out)
    log(f'{len(every):,} homes. Too hot for a day or more: {out["hot"]["all"]}')


if __name__ == '__main__':
    main()
