#!/usr/bin/env python3
"""
build_lead.py — GCWW lead service line replacement program, by neighborhood.

Output: public/data/lead_service_lines.json
  { "<neighborhood key>": {
        "name", "total", "replaced", "inProgress", "leadRemaining", "notLead",
        "unknown", "replacedByYear": {"2018": n, …}, "replacedUndated", "asOf" } }

Source: Cincinnati Open Data b4xq-u3su
  "GCWW Private-Side One-off Lead Service Line Replacement"
  https://data.cincinnati-oh.gov/dataset/GCWW-Private-Side-One-off-Lead-Service-Line-Replac/b4xq-u3su

What the dataset is
-------------------
One row per property GCWW has handled in its private-side lead line
replacement program (about 7,600 rows; GCWW also serves suburbs). It is a
record of program work, NOT the full inventory of lead lines in the city.

How rows are classified (by `status`, then pipe material)
--------------------------------------------------------
  replaced       status 'Complete' — the replacement job was finished. These
                 rows carry a replacement date and a cost, and their material
                 fields show the NEW pipe (copper). An earlier version of this
                 script counted them as "confirmed copper" and reported only
                 the few completed rows still coded PB as "replaced", which
                 understated completed replacements roughly 80-fold.
  inProgress     'Notice To Proceed Sent', 'Owner Accepted', 'Pending Quote',
                 'Pending Owner Acceptance'
  leadRemaining  'Do Not Replace' and the private side is recorded as lead
                 (PB, or LDNR = lead, do not replace). The dataset does not
                 say why these were not replaced.
  notLead        'Do Not Replace' and the private side is recorded as a
                 non-lead material (copper, brass, iron…): nothing to replace.
  unknown        anything else (missing status or material)

Neighborhoods: `adminarea` spellings are mapped to the City's 50 statistical
neighborhoods with the label table in src/data/neighborhoods.json. Suburban
rows (CHEVIOT, NORWOOD, GREEN TOWNSHIP…) are left out and counted in the log.

Run:
    python3 scripts/build_lead.py
"""

from __future__ import annotations

import sys
from collections import defaultdict

from sna_common import (
    DATA_DIR, http_get_json, log, neighborhood_table, resolve_label, today,
    write_json,
)

OUTPUT_PATH = DATA_DIR / 'lead_service_lines.json'
SODA_URL = 'https://data.cincinnati-oh.gov/resource/b4xq-u3su.json'
FIELDS = ('adminarea,status,privatematerialtype,replacement_date,'
          'privatereplacedate,publicreplacedate')

LEAD_CODES = {'PB', 'LDNR'}
IN_PROGRESS = {'notice to proceed sent', 'owner accepted', 'pending quote',
               'pending owner acceptance'}


def fetch_all() -> list[dict]:
    rows: list[dict] = []
    offset = 0
    page = 50000
    while True:
        batch = http_get_json(SODA_URL, {
            '$select': FIELDS, '$limit': page, '$offset': offset, '$order': ':id',
        }, timeout=120)
        rows.extend(batch)
        if len(batch) < page:
            return rows
        offset += page


def classify(row: dict) -> str:
    status = (row.get('status') or '').strip().lower()
    material = (row.get('privatematerialtype') or '').strip().upper()
    if status == 'complete':
        return 'replaced'
    if status in IN_PROGRESS:
        return 'inProgress'
    if status == 'do not replace':
        if material in LEAD_CODES:
            return 'leadRemaining'
        if material and material not in ('NULL', 'DNE'):
            return 'notLead'
    return 'unknown'


FIRST_PROGRAM_YEAR = 2018  # GCWW's first replacement was in February 2018


def replacement_year(row: dict) -> str | None:
    """Year the private-side replacement was done, if the record has a usable date.

    publicreplacedate is not used: it often records city-side work done decades
    earlier. Dates before the program began (some rows say 1800) are typos.
    """
    this_year = int(today()[:4])
    for field in ('replacement_date', 'privatereplacedate'):
        value = (row.get(field) or '')[:4]
        if value.isdigit() and FIRST_PROGRAM_YEAR <= int(value) <= this_year:
            return value
    return None


def main() -> None:
    log('→ Fetching GCWW lead line replacement records (b4xq-u3su)…')
    rows = fetch_all()
    log(f'  {len(rows):,} records')
    if not rows:
        raise RuntimeError('no records returned — leaving the existing file untouched')

    table = neighborhood_table()
    out: dict[str, dict] = {}
    outside: dict[str, int] = defaultdict(int)
    buckets: dict[str, int] = defaultdict(int)

    for row in rows:
        area = (row.get('adminarea') or '').strip()
        keys = resolve_label(area)
        if len(keys) != 1:
            outside[area or '(blank)'] += 1
            continue
        key = keys[0]
        rec = out.setdefault(key, {
            'name': table[key]['name'], 'total': 0, 'replaced': 0, 'inProgress': 0,
            'leadRemaining': 0, 'notLead': 0, 'unknown': 0, 'replacedByYear': {},
            'replacedUndated': 0,
        })
        bucket = classify(row)
        rec['total'] += 1
        rec[bucket] += 1
        buckets[bucket] += 1
        if bucket == 'replaced':
            year = replacement_year(row)
            if year:
                rec['replacedByYear'][year] = rec['replacedByYear'].get(year, 0) + 1
            else:
                rec['replacedUndated'] += 1

    stamp = today()
    for rec in out.values():
        rec['replacedByYear'] = dict(sorted(rec['replacedByYear'].items()))
        rec['asOf'] = stamp

    ordered = {k: out[k] for k in sorted(out)}
    write_json(OUTPUT_PATH, ordered)

    log(f'✓ {len(ordered)} neighborhoods → {OUTPUT_PATH.name}')
    log('  City totals: ' + ', '.join(f'{b} {n:,}' for b, n in sorted(buckets.items())))
    if outside:
        log(f'  Left out {sum(outside.values()):,} rows outside the city: '
            + ', '.join(f'{a} ({n})' for a, n in sorted(outside.items(), key=lambda x: -x[1])[:12]))


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
