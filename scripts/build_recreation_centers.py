#!/usr/bin/env python3
"""
build_recreation_centers.py — Cincinnati Recreation Commission (CRC)
recreation centers, from the City's own website.

Output: public/data/recreation_centers.json — a list of
  { name, address, phone, url, lat, lon, neighborhood (key), neighborhoodName }

Why not the open dataset
------------------------
The City's open dataset of CRC facilities (vset-45gc) was last updated in
March 2015. The earlier version of this file came from it, listed centers
that are no longer on CRC's site, and had hand-typed neighborhoods that were
wrong for five centers (e.g. Lincoln Recreation Center, on Linn Street in the
West End, was labelled Lower Price Hill).

How it works
------------
1. Reads the list of centers from CRC's "Find a facility → Recreation
   center" page and each center's address and phone from its own page.
2. Finds coordinates for each address in the City's building-permit records
   (uhjb-xac9), which carry the City's own geocoded latitude/longitude, with
   311 requests (gcej-gmiw) as a fallback. (This avoids depending on an
   outside geocoding service.)
3. Places each center in a statistical neighborhood by point-in-polygon.

Fails without writing if fewer than 15 centers are found.

    python3 scripts/build_recreation_centers.py
"""

from __future__ import annotations

import html
import re
import sys

from sna_common import DATA_DIR, http_get, http_get_json, load_snas, find_sna, log, today, write_json

OUT_FILE = DATA_DIR / 'recreation_centers.json'
BASE = 'https://www.cincinnati-oh.gov'
LIST_URL = f'{BASE}/crc/find-a-facility/recreation-center/'
SODA = 'https://data.cincinnati-oh.gov/resource'


def page(url: str) -> str:
    return html.unescape(html.unescape(http_get(url, timeout=60).decode('utf-8', 'replace')))


def field(text: str, label: str) -> str | None:
    m = re.search(label + r':?</strong>:?\s*(?:&nbsp;|\xa0|\s)*([^<]+?)(?:<br|</p)', text)
    return re.sub(r'\s+', ' ', m.group(1).replace('\xa0', ' ')).strip() if m else None


def coordinates(address: str) -> tuple[float, float] | None:
    """Latitude/longitude for a street address from City permit or 311 records."""
    m = re.match(r'(\d+)\s+(\w+)', address)
    if not m:
        return None
    prefix = f"{m.group(1)} {m.group(2).upper()}".replace("'", "''")
    for uid, col in (('uhjb-xac9', 'originaladdress1'), ('gcej-gmiw', 'address')):
        rows = http_get_json(f'{SODA}/{uid}.json', {
            '$select': 'latitude,longitude',
            '$where': f"upper({col}) like '{prefix}%' AND latitude IS NOT NULL",
            '$limit': 1,
        })
        if rows:
            return float(rows[0]['latitude']), float(rows[0]['longitude'])
    return None


def main() -> int:
    listing = page(LIST_URL)
    slugs = sorted(set(re.findall(r'href="/crc/find-a-facility/recreation-center/([a-z0-9-]+)/"', listing)))
    log(f'→ {len(slugs)} recreation centers listed on CRC\'s site')
    snas = load_snas()
    out: list[dict] = []
    for slug in slugs:
        url = f'{LIST_URL}{slug}/'
        text = page(url)
        title = re.search(r'<title>([^<]+?)\s*-\s*CRC</title>', text)
        name = (title.group(1).strip() if title else slug.replace('-', ' ').title())
        address = field(text, 'Address')
        phone = field(text, 'Phone')
        if not address:
            log(f'  ! {name}: no address on its page — skipped')
            continue
        street = re.sub(r'\s*Cincinnati,?\s*(OH|Ohio)?\s*\d{5}\s*$', '', address).strip().rstrip(',')
        ll = coordinates(street)
        if not ll:
            log(f'  ! {name}: no coordinates found for {street!r} — skipped')
            continue
        sna = find_sna(snas, ll[1], ll[0])
        out.append({
            'name': f'{name} Recreation Center',
            'address': street,
            'phone': phone,
            'url': url,
            'lat': round(ll[0], 6),
            'lon': round(ll[1], 6),
            'neighborhood': sna.key if sna else None,
            'neighborhoodName': sna.name if sna else None,
            'asOf': today(),
        })
    if len(out) < 15:
        log(f'ERROR: only {len(out)} centers parsed — leaving the existing file untouched')
        return 1
    write_json(OUT_FILE, out)
    log(f'✓ {len(out)} centers → {OUT_FILE.name}')
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
