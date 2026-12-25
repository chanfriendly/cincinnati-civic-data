#!/usr/bin/env python3
"""
check_live_sources.py — Is every City dataset the site reads live still there?

The site queries data.cincinnati-oh.gov from each visitor's browser, so when
the City retires or renames a dataset nothing fails until a visitor opens the
tab. That happened in June 2026 to every police dataset and went unnoticed for
months. This check asks each dataset for one row and for its last-update date.

A dataset is a PROBLEM when it no longer answers (the City returns 403 or 404
for a retired dataset) or when it has gone longer without an update than its
limit below. Datasets in KNOWN_STALE are reported but not raised again.

Exits 1 if there is any problem, and writes a Markdown report.

    python3 scripts/check_live_sources.py --report live-report.md
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORTAL = 'https://data.cincinnati-oh.gov'

# id: (name, maximum days without an update, or None for no limit)
DATASETS = {
    't9kw-3jfx': ('Reported Crime', 30),
    'unm9-wj3w': ('Police Contact Cards', 60),
    '7mnm-yh6m': ('Police Use of Force', None),   # see KNOWN_STALE
    'ii65-eyg6': ('CCA Closed Complaints', 120),
    'uhjb-xac9': ('Building Permits', 30),
    'tkp7-yf64': ('Residential Tax Abatements, since November 2023', None),
    '6ck4-ukva': ('Residential Tax Abatements, before then', None),
    'pk9w-99n6': ('Private Lot Abatement Program', 60),
    'cncm-znd6': ('Code Enforcement', 30),
    'ivda-umw7': ('Inspections & Certificates', 30),
    'xedz-tk7q': ('Housing Unit Activity', None),
    'm76i-p5p9': ('Commercial Economic Incentives', None),
    'gcej-gmiw': ('311 Service Requests', 14),
    'gdf4-fqik': ('Community Perceptions Survey 2025', None),
    'h68y-9f7w': ('Community Council Information', None),
    'vnsz-a3wp': ('Fire Incidents', 30),
    'rg6p-b3h3': ('Food Safety Program', 60),
    'b4xq-u3su': ('GCWW Lead Service Line Replacement', 60),
    'a9hy-bv25': ('City revenue', None),
    '55e3-bbia': ('City spending', None),
}

# Known and already explained on the site; reported, not raised again.
KNOWN_STALE = {
    '7mnm-yh6m': 'cut to 7 undated records on 8 December 2026; the police page copies the City’s dashboard instead',
}

# The portal's ids never use 0, 1, l or o. Asking for a digit and a letter keeps
# style names such as 'addr-help' out. It also misses an id made of letters only,
# like the one for 311, so list those above by hand.
ID_RE = re.compile(r"""['"]((?=[a-z-]*\d)(?=[\d-]*[a-z])[2-9a-kmnp-z]{4}-[2-9a-kmnp-z]{4})['"]""")


def get_json(url: str):
    req = urllib.request.Request(url, headers={'User-Agent': 'cincinnati-civic-data-healthcheck'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def ids_in_code() -> set[str]:
    found: set[str] = set()
    for path in (ROOT / 'src').rglob('*.ts*'):
        found |= set(ID_RE.findall(path.read_text(encoding='utf-8')))
    return found


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--report', help='write a Markdown report to this file')
    args = ap.parse_args()

    today = dt.datetime.now(dt.timezone.utc).date()
    rows, problems = [], []
    for uid, (name, limit) in DATASETS.items():
        status, updated = 'ok', None
        try:
            sample = get_json(f'{PORTAL}/resource/{uid}.json?$limit=1')
            if not isinstance(sample, list) or not sample:
                status = 'answers but returned no rows'
            meta = get_json(f'{PORTAL}/api/views/{uid}.json')
            ts = meta.get('rowsUpdatedAt')
            if ts:
                updated = dt.datetime.fromtimestamp(ts, dt.timezone.utc).date()
        except urllib.error.HTTPError as e:
            status = f'no longer answers (HTTP {e.code}); the City may have retired or renamed it'
        except Exception as e:  # network trouble: report, but say what it was
            status = f'could not be reached ({type(e).__name__})'
        age = (today - updated).days if updated else None
        if status == 'ok' and limit is not None and age is not None and age > limit:
            status = f'not updated for {age} days (limit {limit})'
        retired = status.startswith('no longer')
        if uid in KNOWN_STALE and not retired:
            note = f'known: {KNOWN_STALE[uid]}'
        elif status != 'ok':
            note = 'PROBLEM'
            problems.append(f'`{uid}` {name}: {status}')
        else:
            note = ''
        rows.append(f'| `{uid}` | {name} | {updated or "?"} | {status} | {note} |')

    unlisted = sorted(ids_in_code() - set(DATASETS))
    lines = ['## Live City datasets', '',
             f'Checked {today}. {len(problems)} problem(s).', '',
             '| ID | Dataset | Last updated | Status | Note |', '|---|---|---|---|---|', *rows, '']
    if problems:
        lines += ['### Problems', '', *[f'- {p}' for p in problems], '',
                  'What to do: MAINTENANCE.md §4.3 ("When the City retires a dataset").', '']
    if unlisted:
        lines += ['### Dataset IDs in the code that this check does not cover', '',
                  *[f'- `{u}`' for u in unlisted], '',
                  'Add them to DATASETS in scripts/check_live_sources.py.', '']
    report = '\n'.join(lines)
    print(report)
    if args.report:
        Path(args.report).write_text(report, encoding='utf-8')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
