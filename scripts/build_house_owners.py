#!/usr/bin/env python3
"""
build_house_owners.py — How many of each neighborhood's houses are listed under
a company or an organization instead of a person.

Output: public/data/house_owners.json
  {
    "meta":  { "asOf", "generatedAt", "source", "url", "note" },
    "city":  { "houses", "company", "byKind": { "one" | "two" | "three": {...} } },
    "neighborhoods": { "<key>": { "name", "houses", "company" } },
    "largest": [ { "id", "street", "town", "houses", "names": [ { "name", "houses" } ] } ]
  }

Source: Hamilton County Auditor's records, published by CAGIS as "Hamilton
County Parcels - Open Data" and updated every quarter
  https://services.arcgis.com/JyZag7oO4NteHGiq/arcgis/rest/services/Parcel_Polygons/FeatureServer/0

What counts as a house: the Auditor's land use codes 510 to 535, buildings with
one, two or three homes. Condominiums and apartment buildings are not in it.
Neither are the housing authority's houses, which the Auditor gives a code of
their own. About 100 houses that belong to other public bodies are in it, most of
them the Port's, and count as an organization's.

What counts as a company: the owner's name holds a word such as LLC, INC,
CHURCH or AUTHORITY. The words and the rule are in src/data/companyWords.json,
and src/utils/companies.ts follows the same rule. When in doubt a name counts
as a person's, so the shares here are slightly low. A house in the name of a
family trust, or of somebody's retirement account, counts as a person's.

"largest" puts companies together when their tax bills go to the same address.
That can mean one owner, one manager, or only an accountant or law office, and
one owner can use several addresses. No person's name is written to the file.
"street" is left empty unless the address is a PO box, has a suite, or is one the
county lists as a business: a small company's address can be somebody's home.

Never request these fields of the layer: HMSD_FLAG (an exemption for age or
disability), DELQ_TAXES and FORECL_FLAG.

Run:
    python3 scripts/build_house_owners.py
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

from sna_common import (
    DATA_DIR, ROOT_DIR, find_sna, http_get_json, load_snas, log, neighborhood_table, today, write_json,
)

LAYER = 'https://services.arcgis.com/JyZag7oO4NteHGiq/arcgis/rest/services/Parcel_Polygons/FeatureServer/0'
PAGE = 'https://data-cagisportal.opendata.arcgis.com/'
OUT_FILE = DATA_DIR / 'house_owners.json'
KINDS = {'one': range(510, 518), 'two': range(520, 526), 'three': range(530, 536)}
# Rows without a tax district are leftovers: they have no address, and the Auditor's site no longer knows them.
IN_CITY = "TAXDST_DIS LIKE 'CINTI CORP%' AND CLASS >= 510 AND CLASS <= 535"
FIELDS = 'AUDPTYID,CLASS,OWNNM1,OWNAD1,OWNAD1A,OWNADCITY,OWNADSTATE,OWNADZIP'
BATCH = 2000
LARGEST = 10

WORDS = json.loads((ROOT_DIR / 'src' / 'data' / 'companyWords.json').read_text(encoding='utf-8'))
SURE, AFTER, ANOTHER, OPENINGS, TRUST, ACCOUNT, GIVEN = (
    set(WORDS[k]) for k in ('sure', 'afterTheFirstWord', 'onlyWithAnother', 'openings', 'trust', 'personsAccount', 'givenNames'))


def owner_name(raw: str | None) -> str:
    """The name without what follows "care of", which is often a person."""
    return re.sub(r'\s+', ' ', re.split(r'\bC/O\b|%|\bATTN\b', (raw or '').upper())[0]).strip()


def is_company(name: str | None) -> bool:
    """The same rule as isCompany() in src/utils/companies.ts."""
    w = [x for x in re.split(r'[^A-Z0-9&]+', re.sub(r"[.']", '', owner_name(name))) if x]
    if not w or any(x in ACCOUNT for x in w):
        return False
    if '&' in w:
        before = w[:w.index('&')]
        if len(before) > 1 and any(x in GIVEN for x in before) and not any(x in SURE for x in before):
            return False  # "JONES MARY & ABC LLC": a person and a company
    if any(x in SURE for x in w) or re.search(r'\bL L [CP]\b', ' '.join(w)):
        return True
    if any(x in AFTER for x in w[1:]):
        return True
    trust = any(x in TRUST for x in w)
    if w[0][0].isdigit() and not trust:
        return True
    for i, x in enumerate(w):
        if x not in ANOTHER:
            continue
        if x == 'CO':
            # "SMITH JOHN CO TR" is a co-trustee, not a company.
            if i > 0 and not trust and ('&' in w[:i] or 'THE' in (w[0], w[-1])):
                return True
        elif w[i + 1:i + 2] == ['OF'] or (i > 0 and (w[0] in OPENINGS or any(y in ANOTHER and y != x for y in w))):
            return True
    return False


# The county spells these out in its own street names.
NUMBERED = {'2ND': 'SECOND', '3RD': 'THIRD', '4TH': 'FOURTH', '5TH': 'FIFTH', '6TH': 'SIXTH', '7TH': 'SEVENTH', '8TH': 'EIGHTH', '9TH': 'NINTH'}
SUFFIX = {'AVENUE': 'AVE', 'AV': 'AVE', 'STREET': 'ST', 'ROAD': 'RD', 'DRIVE': 'DR', 'BOULEVARD': 'BLVD', 'PARKWAY': 'PKWY',
          'LANE': 'LN', 'COURT': 'CT', 'PLACE': 'PL', 'EAST': 'E', 'WEST': 'W', 'NORTH': 'N', 'SOUTH': 'S', 'SUITE': 'STE', 'UNIT': 'STE'}


def tidy(line: str | None) -> str:
    s = re.sub(r'\s+', ' ', re.sub(r'[.,]', ' ', (line or '').upper().replace('#', ' STE '))).strip()
    s = re.sub(r'^P\s*O\s+BOX', 'PO BOX', s)
    return ' '.join(SUFFIX.get(x, x) for x in s.split())


def mail(row: dict) -> tuple[str, str, str]:
    """Where the owner's tax bills go, for reading: street, second line and ZIP code, with spellings evened out."""
    a, b = tidy(row['OWNAD1']), tidy(row['OWNAD1A'])
    if b and (not a or a.startswith(('%', 'C/O', 'ATTN'))):
        a, b = b, a
    m = re.match(r'^(.*\S)\s+(STE\s+\S+)$', a)
    if m and not b:
        a, b = m.groups()
    return a, b, (row['OWNADZIP'] or '').strip()[:5]


ORDINALS = {w: f"{n}{'TH' if 11 <= n <= 13 else {1: 'ST', 2: 'ND', 3: 'RD'}.get(n % 10, 'TH')}" for n, w in enumerate(
    ('FIRST SECOND THIRD FOURTH FIFTH SIXTH SEVENTH EIGHTH NINTH TENTH ELEVENTH TWELFTH THIRTEENTH FOURTEENTH FIFTEENTH '
     'SIXTEENTH SEVENTEENTH EIGHTEENTH NINETEENTH').split(), 1)}


def place(row: dict) -> tuple[str, str] | None:
    """
    What identifies a mailing address however it was spelled: its number, street and ZIP code or its PO box, and
    its suite. The same steps as mailOf() in src/tabs/OwnerActivity/county.ts: change both together.
    """
    zip5 = (row['OWNADZIP'] or '').strip()[:5]
    lines = [re.sub(r'\s+', ' ', re.sub(r'[.,]', ' ', (row[k] or '').upper().replace('#', ' STE '))).strip() for k in ('OWNAD1', 'OWNAD1A')]
    if not zip5 or not any(lines):
        return None
    box = re.search(r'\bP ?O ?BOX ([A-Z0-9-]+)', ' | '.join(lines))
    if box:
        return f'BOX {box[1]} {zip5}', ''
    i = next((i for i, x in enumerate(lines) if re.match(r'\d+[A-Z]? [A-Z0-9]', x) and not re.match(r'\d+ FL', x)), None)
    if i is None:
        return f'{lines[0] or lines[1]} {zip5}', ''
    num, way, word, rest = re.match(r'(\d+)[A-Z]? (?:(N|S|E|W|NORTH|SOUTH|EAST|WEST) )?(\S+)(.*)$', lines[i]).groups()
    other = lines[1 - i]
    m = (re.search(r'\b(?:STE|SUITE|UNIT|APT|RM|ROOM|FL|FLOOR) (?:STE )?([A-Z0-9-]+)', f'{rest} {other}')
         or re.search(r'\b(\d+)(?:ST|ND|RD|TH) FL', f'{rest} {other}') or re.match(r'([A-Z]?\d+[A-Z]?)$', other))
    return f"{num} {(way or '')[:1]} {ORDINALS.get(word, word)} {zip5}", m[1] if m else ''


def fetch(fields: str = FIELDS) -> list[dict]:
    total = http_get_json(f'{LAYER}/query', {'where': IN_CITY, 'returnCountOnly': 'true', 'f': 'json'})['count']
    log(f'  {total:,} rows')

    def page(offset: int) -> list[dict]:
        got = http_get_json(f'{LAYER}/query', {
            'where': IN_CITY, 'outFields': fields, 'returnGeometry': 'false', 'returnCentroid': 'true', 'outSR': 4326,
            'orderByFields': 'OBJECTID', 'resultOffset': offset, 'resultRecordCount': BATCH, 'f': 'json'}, timeout=120)
        if 'features' not in got:
            raise RuntimeError(f"County parcels: {got.get('error')}")
        return [{**f['attributes'], 'at': f.get('centroid')} for f in got['features']]

    with ThreadPoolExecutor(4) as pool:
        rows = [r for part in pool.map(page, range(0, total, BATCH)) for r in part]
    if len(rows) < total * 0.99:
        raise RuntimeError(f'County parcels: got {len(rows):,} of {total:,} rows')
    # A property drawn in several pieces has a row for each.
    return list({r['AUDPTYID']: r for r in rows}.values())


def is_office(street: str, second: str) -> bool:
    """Whether an address is plainly a place of business, and so can be written down."""
    if street.startswith('PO BOX') or re.search(r'\b(STE|FL|FLOOR)\b', f'{street} {second}'):
        return True
    m = re.match(r"^(\d+)\s+(?:[NSEW]\s+)?([A-Z0-9']+)", street)
    if not m:
        return False
    word = NUMBERED.get(m[2], m[2]).replace("'", "''")
    got = http_get_json(f'{LAYER}/query', {
        'where': f"TAXDST_DIS IS NOT NULL AND ADDRNO='{m[1]}' AND ADDRST LIKE '%{word}%'",
        'outFields': 'CLASS', 'returnGeometry': 'false', 'f': 'json'})
    codes = [int(f['attributes']['CLASS'] or 0) for f in got.get('features', [])]
    return bool(codes) and all(300 <= c < 500 or 600 <= c < 700 for c in codes)


def by_address(companies: list[dict]) -> dict[tuple[str, str], list[dict]]:
    """Companies' houses, put together where the tax bills go to the same address."""
    groups: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for r in companies:
        where = place(r)
        if where:
            groups[where].append(r)
    # Some bills leave out the suite. Put them with it where only one suite could be meant.
    for key in [k for k in groups if not k[1]]:
        others = [k for k in groups if k[0] == key[0] and k[1]]
        if len(others) == 1:
            groups[others[0]] += groups.pop(key)
    return groups


def largest(companies: list[dict]) -> list[dict]:
    groups = by_address(companies)
    out = []
    for (_, unit), rows in sorted(groups.items(), key=lambda g: (-len(g[1]), g[0]))[:LARGEST]:
        street, second, _ = Counter(m for m in map(mail, rows) if m[1] or not unit).most_common(1)[0][0]
        street = re.sub(r'^(PO BOX \S+).*$', r'\1', street)
        if not re.fullmatch(r'(STE|FL|FLOOR|RM|ROOM) \S+|\d+(ST|ND|RD|TH) FL(OOR)?', second):
            second = ''  # Anything else on the second line can be a name.
        town = Counter((r['OWNADCITY'] or '').strip() for r in rows).most_common(1)[0][0]
        state = Counter((r['OWNADSTATE'] or '').strip() for r in rows).most_common(1)[0][0]
        names = Counter(owner_name(r['OWNNM1']) for r in rows)
        out.append({
            'id': str(len(out) + 1),
            'street': ', '.join(x for x in (street, second) if x) if is_office(street, second) else None,
            'town': f'{town}, {state}', 'houses': len(rows),
            'names': [{'name': n, 'houses': c} for n, c in sorted(names.items(), key=lambda x: (-x[1], x[0]))],
        })
    return out


def main() -> None:
    log('→ Asking the county for the owners of the city’s houses…')
    info = http_get_json(LAYER, {'f': 'json'})
    edited = (info.get('editingInfo') or {}).get('dataLastEditDate') or (info.get('editingInfo') or {}).get('lastEditDate')
    as_of = datetime.fromtimestamp(edited / 1000, timezone.utc).date().isoformat() if edited else None
    rows = fetch()
    snas = load_snas()

    tally = {key: {'name': r['name'], 'houses': 0, 'company': 0} for key, r in neighborhood_table().items()}
    kinds = {k: {'houses': 0, 'company': 0} for k in KINDS}
    city = {'houses': 0, 'company': 0}
    companies, nowhere = [], 0
    for r in rows:
        company = is_company(r['OWNNM1'])
        if company:
            companies.append(r)
        kind = next(k for k, codes in KINDS.items() if int(r['CLASS']) in codes)
        sna = find_sna(snas, r['at']['x'], r['at']['y']) if r['at'] else None
        nowhere += sna is None
        for t in (city, kinds[kind], *([tally[sna.key]] if sna else [])):
            t['houses'] += 1
            t['company'] += company

    write_json(OUT_FILE, {
        'meta': {
            'asOf': as_of, 'generatedAt': today(), 'source': 'Hamilton County Auditor, published by CAGIS as “Hamilton County Parcels - Open Data”',
            'url': PAGE, 'note': 'Buildings with one, two or three homes. No person’s name is in this file.',
        },
        'city': {**city, 'byKind': kinds},
        'neighborhoods': tally,
        'largest': largest(companies),
    })
    log(f"  {city['houses']:,} houses, {city['company']:,} under a company or organization "
        f"({100 * city['company'] / city['houses']:.1f}%); {nowhere} outside every neighborhood’s outline")
    log(f'✓ {OUT_FILE.name}')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001 — one clear line in the workflow log
        log(f'✗ build_house_owners: {e}')
        sys.exit(1)
