#!/usr/bin/env python3
"""
build_company_cities.py — The share of one-family houses that belong to a company
or an organization in Cincinnati and eight other cities, counted the same way,
for the story at #story/company-houses.

Output: public/data/company_cities.json
  {
    "meta":   { "readOn", "note" },
    "cities": [ { "id", "name", "url", "houses", "company", "business" } ]     highest share first
  }
  "business" counts only names with a word such as LLC or INC, for setting beside national
  counts that leave out churches and public agencies.
  Only totals. Names are read, counted and thrown away.

The cities are large ones in the Midwest, and older ones east of it, whose public
property list has the owner's name and says which buildings hold one family.
They were picked before we saw the answers. Left out: Pittsburgh and Toledo (no
names in the list), Baltimore (it doesn't say which buildings are houses), and
Akron (an old copy). We found no list for St. Louis, Louisville or Dayton that can
be asked questions.

What is counted
  - One-family houses, without condos. Cities differ in how they list two- and
    three-family houses, so those are left out, and the share for Cincinnati is
    lower than the one the story opens with.
  - An owner whose name is a company's or an organization's, by the rule in
    build_house_owners.py. That includes public ones, such as Detroit's land bank.

How far to trust it
  - Some lists cut long names short: Milwaukee's at 28 letters, Buffalo's at 30,
    Detroit's at 35, Philadelphia's at 40. A lost "LLC" makes a company look like
    a person. Cutting Cincinnati's names at 28 lowered its share by a quarter of a point.
  - Detroit lists the taxpayer, which is nearly always the owner.

Run by hand, once a year (YEARLY_UPDATES.md), in about a minute and a half. Cities
rename their files without telling us, so this is not part of the monthly refresh:
    python3 scripts/build_company_cities.py             every city, and save
    python3 scripts/build_company_cities.py cleveland   one, without saving
"""

from __future__ import annotations

import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from typing import Callable

from build_house_owners import IN_CITY, LAYER, PAGE, is_company
from sna_common import DATA_DIR, http_get_json, log, today, write_json

OUT_FILE = DATA_DIR / 'company_cities.json'

# Public owners whose names have none of the words the rule looks for
PUBLIC = re.compile(r'^(?:THE )?(?:CITY|STATE|COUNTY|COMMONWEALTH) OF\b', re.I)
BUSINESS = re.compile(r'\b(?:LLC|L L C|LLP|LLLP|LP|LTD|LIMITED|INC|INCORPORATED|CORP|CORPORATION|CO|COMPANY|REIT)\b', re.I)


def layer(url: str, where: str, field: str, step: int = 2000) -> list[str]:
    """The owner on every row of a map layer that fits `where`. Asks for a range of row
    numbers at a time, which these servers answer many times faster than page after page."""
    info = http_get_json(url, {'f': 'json'})
    key = info.get('objectIdField') or next(f['name'] for f in info['fields'] if f['type'] == 'esriFieldTypeOID')

    def ask(**more: str | int) -> dict:
        got = http_get_json(f'{url}/query', {'returnGeometry': 'false', 'f': 'json', **more}, timeout=90)
        if 'error' in got or got.get('exceededTransferLimit'):
            raise RuntimeError(f"{url}: {got.get('error', 'more rows than it will send at once')}")
        return got

    def end(which: str) -> int:
        stat = json.dumps([{'statisticType': which, 'onStatisticField': key, 'outStatisticFieldName': 'v'}])
        return int(next(iter(ask(where='1=1', outStatistics=stat)['features'][0]['attributes'].values())))

    def rows(first: int) -> list[str]:
        got = ask(where=f'({where}) AND {key} >= {first} AND {key} < {first + step}', outFields=field)
        return [(f['attributes'][field] or '').strip() for f in got['features']]

    total = ask(where=where, returnCountOnly='true')['count']
    with ThreadPoolExecutor(8) as pool:
        names = [n for part in pool.map(rows, range(end('min'), end('max') + 1, step)) for n in part]
    if len(names) != total:
        raise RuntimeError(f'{url}: got {len(names):,} of {total:,} rows')
    return names


def buffalo() -> list[str]:
    rows = http_get_json('https://data.buffalony.gov/resource/4t8s-9yih.json', {
        '$select': 'owner1', '$where': "property_class_code='210'", '$limit': 100_000}, timeout=90)
    return [r.get('owner1', '') for r in rows]


def philadelphia() -> list[str]:
    rows = http_get_json('https://phl.carto.com/api/v2/sql', {
        'q': "select owner_1 as o, count(*) as n from opa_properties_public where category_code_description = 'SINGLE FAMILY' "
             "and coalesce(building_code_description, '') not ilike '%CONDO%' group by 1"}, timeout=90)['rows']
    return [r['o'] or '' for r in rows for _ in range(r['n'])]


CITIES: dict[str, tuple[str, str, Callable[[], list[str]]]] = {
    'cincinnati': ('Cincinnati', PAGE, lambda: layer(LAYER, f'{IN_CITY} AND CLASS <= 517', 'OWNNM1')),
    'cleveland': ('Cleveland', 'https://data.clevelandohio.gov/', lambda: layer(
        'https://services3.arcgis.com/dty2kHktVXHrqO8i/arcgis/rest/services/Parcel_Analytics_(PUBLIC_DRAFT_)/FeatureServer/0',
        "tax_luc LIKE '51%' AND parcel_city = 'CLEVELAND'", 'parcel_owner')),
    'columbus': ('Columbus', 'https://www.franklincountyauditor.com/', lambda: layer(
        'https://gis.franklincountyohio.gov/hosting/rest/services/ParcelFeatures/Parcel_Features/MapServer/0',
        "(CVTTXDSCRP = 'CITY OF COLUMBUS' OR CVTTXDSCRP LIKE 'COLUMBUS-%') AND CLASSCD >= '510' AND CLASSCD <= '517'", 'OWNERNME1')),
    'indianapolis': ('Indianapolis', 'https://data.indy.gov/', lambda: layer(
        'https://gis.indy.gov/server/rest/services/MapIndy/MapIndyProperty/MapServer/10',
        "CITY = 'INDIANAPOLIS' AND PROPERTY_SUB_CLASS >= 510 AND PROPERTY_SUB_CLASS <= 517", 'FULLOWNERNAME', 1000)),
    'milwaukee': ('Milwaukee', 'https://data.milwaukee.gov/dataset/mprop', lambda: layer(
        'https://milwaukeemaps.milwaukee.gov/arcgis/rest/services/property/parcels_mprop/MapServer/2',
        'LAND_USE = 8810', 'OWNER_NAME_1')),
    'detroit': ('Detroit', 'https://data.detroitmi.gov/', lambda: layer(
        'https://services2.arcgis.com/qvkbeam7Wirps6zC/arcgis/rest/services/parcel_file_current/FeatureServer/0',
        "property_class = '401' AND use_code = '41110'", 'taxpayer_1', 1000)),
    'minneapolis': ('Minneapolis', 'https://opendata.minneapolismn.gov/', lambda: layer(
        'https://services.arcgis.com/afSMGVsC7QlRK1kZ/arcgis/rest/services/Assessing_Department_Parcel_Data_2026/FeatureServer/0',
        "PROPERTYTYPE IN ('RESIDENTIAL 1 UNIT', 'RESIDENTIAL 1 UNIT - TOWNHOUSE', 'RESIDENTIAL 1 UNIT - ZERO LOT LINE')", 'OWNERNAME', 1000)),
    'buffalo': ('Buffalo', 'https://data.buffalony.gov/d/4t8s-9yih', buffalo),
    'philadelphia': ('Philadelphia', 'https://opendataphilly.org/datasets/philadelphia-properties-and-assessment-history/', philadelphia),
}


def count(city: str) -> dict:
    name, url, read = CITIES[city]
    owners = read()
    company = sum(1 for n in owners if is_company(n) or PUBLIC.search(n))
    business = sum(1 for n in owners if BUSINESS.search(re.sub(r'[.,]', '', n)))
    log(f'  {name}: {company:,} of {len(owners):,} houses, or {100 * company / len(owners):.1f}%')
    return {'id': city, 'name': name, 'url': url, 'houses': len(owners), 'company': company, 'business': business}


def main() -> None:
    only = sys.argv[1:]
    with ThreadPoolExecutor(len(CITIES)) as pool:
        found = list(pool.map(count, only or CITIES))
    if only:
        return
    write_json(OUT_FILE, {
        'meta': {'readOn': today(), 'note': 'One-family houses, from each city’s or county’s own property list. Only totals: no name is in this file.'},
        'cities': sorted(found, key=lambda c: -c['company'] / c['houses']),
    })


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
