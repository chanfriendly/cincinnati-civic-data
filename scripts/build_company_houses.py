#!/usr/bin/env python3
"""
build_company_houses.py — Which houses companies own, for the story at
#story/company-houses.

Output: public/data/company_houses.json
  {
    "meta":  { "asOf", "generatedAt", "casesFrom", "casesThrough", "source", "url", "note" },
    "city":  { "houses", "livesThere", "elsewhere", "company", "companyLivesThere" },
    "neighborhoods": { "<key>": { "name", "houses", "livesThere", "elsewhere", "company" } },
    "typicalValue": { "livesThere", "elsewhere", "company" },
    "byValue": [ { "from", "to", "houses", "company", "housesAway", "companyAway" } ],
    "owners": { "addresses", "houses", "inOhio", "inCincinnati", "overLaw", "sizes": { "<houses>": addresses } },
    "cases": { "litter" | "building": { "all" | "alike": { "livesThere", "elsewhere", "company" } }, "houses", "alikeHouses" }
  }
  Only totals. No name and no address is written.

Sources
  Hamilton County Auditor's records, the same list and the same rules for what
  counts as a house and a company as build_house_owners.py
  cncm-znd6  City of Cincinnati, code enforcement cases

Who lives there: a person whose address on the county's list is the house, or
who gets the county's credit for living in the house they own (RED_25_FLAG).
Neither is enough alone. An address can be spelled in ways that don't match or be
a PO box, and one owner in eight who does get mail at the house has no credit.
Without the credit, "elsewhere" would be about a third larger.

"housesAway" and "companyAway" leave out Corryville and CUF, next to the
University of Cincinnati, to see whether students' houses explain the pattern.

"cases" compares houses that had the same owner for the whole three years. It is
the share with at least one complaint about trash or tall grass, or one building
code case. "alike" compares each company's house with the others in the same
neighborhood, with the same number of homes and within the same $50,000 of value.
A case usually starts with a complaint. It isn't proof of a fault.

The City's file cuts some house numbers short (see
src/tabs/AddressLookup/cutNumbers.ts), so a case goes to the nearest house on its
street that the file would write that way. Where two are about as near, the case
is left out. Many cases are at apartment buildings, lots and businesses, and
match no house.

"owners" puts companies' houses together when the bills go to the same address.
"sizes" says how many addresses have 1 house, 2 houses and so on. "overLaw" is how
many have at least 350 with one or two homes, the size at which a federal law
(42 U.S.C. 19521) stops an investor from buying most others.

Run, after build_house_owners.py:
    python3 scripts/build_company_houses.py
"""

from __future__ import annotations

import math
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from statistics import median

from build_house_owners import FIELDS, KINDS as HOMES, LAYER, ORDINALS, PAGE, by_address, fetch, is_company, place
from sna_common import DATA_DIR, find_sna, http_get_json, load_snas, log, neighborhood_table, today, write_json

OUT_FILE = DATA_DIR / 'company_houses.json'
CASES = 'https://data.cincinnati-oh.gov/resource/cncm-znd6.json'
KINDS = {'litter': 'Trash/Litter/Tall Grass Complaint', 'building': 'Code Enforcement - Buildings with Residences'}
YEARS = 3
BANDS = [0, 50_000, 100_000, 150_000, 200_000, 300_000, 500_000, None]
CAMPUS = {'corryville', 'cuf'}
REACH_M = 100  # From a case to the middle of its house's lot.
LAW_AT = 350
WHO = ('livesThere', 'elsewhere', 'company')

SHORT = {'AVENUE': 'AVE', 'AV': 'AVE', 'STREET': 'ST', 'ROAD': 'RD', 'DRIVE': 'DR', 'BOULEVARD': 'BLVD', 'BV': 'BLVD', 'PARKWAY': 'PKWY',
         'PW': 'PKWY', 'LANE': 'LN', 'COURT': 'CT', 'PLACE': 'PL', 'TERRACE': 'TER', 'TE': 'TER', 'CIRCLE': 'CIR', 'CR': 'CIR', 'WY': 'WAY',
         'TL': 'TRL', 'PIKE': 'PK', 'EAST': 'E', 'WEST': 'W', 'NORTH': 'N', 'SOUTH': 'S'}


def street(text: str) -> str:
    return ' '.join(SHORT.get(w, w) for w in re.sub(r"[.,']", '', text.upper()).split())


def cut(house: str) -> str:
    """A house number the way the City's file writes it: 2408 is 28."""
    return re.sub(r'[1-9]0', '', house, count=1).lstrip('0')


def lives_there(r: dict) -> bool:
    if (r['RED_25_FLAG'] or '').strip() == 'Y':
        return True
    where = place(r)
    words = [w for w in (r['ADDRST'] or '').upper().split() if w not in ('N', 'S', 'E', 'W')]
    if not where or where[0].startswith('BOX') or not words:
        return False
    parts = where[0].split()
    return len(parts) > 2 and parts[0] in re.findall(r'[1-9]\d*', r['ADDRNO'] or '') and parts[-2][:4] == ORDINALS.get(words[0], words[0])[:4]


def cases(since: date, through: date) -> list[dict]:
    def ask(kind: str) -> list[dict]:
        rows = http_get_json(CASES, {
            '$select': 'number_key, full_address, latitude, longitude', '$limit': 50_000,
            '$where': f"comp_type_desc='{KINDS[kind]}' AND entered_date >= '{since}' AND entered_date < '{through + timedelta(1)}' "
                      'AND latitude IS NOT NULL'}, timeout=120)
        if not 1_000 < len(rows) < 50_000:
            raise RuntimeError(f'City cases: {len(rows):,} rows for {kind}')
        return [{**r, 'kind': kind} for r in {r['number_key']: r for r in rows}.values()]

    with ThreadPoolExecutor(2) as pool:
        return [r for part in pool.map(ask, KINDS) for r in part]


def give_cases(houses: list[dict], found: list[dict]) -> Counter:
    """Put each case with its house."""
    on = defaultdict(list)
    for h in houses:
        number = re.match(r'0*(\d+)', h['ADDRNO'] or '')
        if number and h['at']:
            on[street(f"{h['ADDRST']} {h['ADDRSF']}")].append((number[1], h))
    tally = Counter()
    for c in found:
        number, name = re.match(r'(\d*)\s*(.*)$', street(c.get('full_address') or '')).groups()
        lat, lng = float(c['latitude']), float(c['longitude'])
        per_lng = 111_320 * math.cos(math.radians(lat))
        near = sorted((math.hypot((h['at']['x'] - lng) * per_lng, (h['at']['y'] - lat) * 111_320), i)
                      for i, (n, h) in enumerate(on.get(name, [])) if number in (n, cut(n)))
        if not near or near[0][0] > REACH_M:
            tally['not at a house'] += 1
        elif len(near) > 1 and near[1][0] < 2 * near[0][0] + 10:
            tally['unclear which house'] += 1
        else:
            on[name][near[0][1]][1]['cases'].add(c['kind'])
            tally['at a house'] += 1
    return tally


def compare(houses: list[dict], kind: str) -> dict:
    def share(rows: list[dict]) -> float:
        return 100 * sum(kind in h['cases'] for h in rows) / len(rows)

    alike = defaultdict(lambda: defaultdict(list))
    for h in houses:
        alike[h['key'], int(h['CLASS']) // 10, min(5, int((h['MKT_TOTAL_VAL'] or 0) // 50_000))][h['who']].append(h)
    enough = [g for g in alike.values() if g['company'] and len(g['livesThere']) >= 5 and len(g['elsewhere']) >= 3]
    total = sum(len(g['company']) for g in enough)
    return {
        'all': {w: round(share([h for h in houses if h['who'] == w]), 1) for w in WHO},
        'alike': {w: round(sum(share(g[w]) * len(g['company']) for g in enough) / total, 1) for w in WHO},
    }, total


def main() -> None:
    log('→ Asking the county for the city’s houses…')
    edited = (http_get_json(LAYER, {'f': 'json'}).get('editingInfo') or {}).get('dataLastEditDate')
    as_of = datetime.fromtimestamp(edited / 1000, timezone.utc).date() if edited else date.today()
    since = as_of.replace(year=as_of.year - YEARS, day=min(as_of.day, 28))
    houses = fetch(f'{FIELDS},ADDRNO,ADDRST,ADDRSF,MKT_TOTAL_VAL,SALDAT,RED_25_FLAG')
    snas = load_snas()
    names = neighborhood_table()

    at_home = 0
    for h in houses:
        sna = find_sna(snas, h['at']['x'], h['at']['y']) if h['at'] else None
        h['key'] = sna.key if sna else None
        h['cases'] = set()
        h['who'] = 'company' if is_company(h['OWNNM1']) else 'livesThere' if lives_there(h) else 'elsewhere'
        at_home += h['who'] == 'company' and lives_there(h)
    whose = Counter(h['who'] for h in houses)
    here = {k: Counter(h['who'] for h in houses if h['key'] == k) for k in names}

    by_value = []
    for low, high in zip(BANDS, BANDS[1:]):
        band = [h for h in houses if (h['MKT_TOTAL_VAL'] or 0) > 0 and low <= h['MKT_TOTAL_VAL'] < (high or math.inf)]
        away = [h for h in band if h['key'] not in CAMPUS]
        by_value.append({
            'from': low, 'to': high, 'houses': len(band), 'company': sum(h['who'] == 'company' for h in band),
            'housesAway': len(away), 'companyAway': sum(h['who'] == 'company' for h in away)})

    companies = [h for h in houses if h['who'] == 'company']
    groups = by_address(companies)
    sizes = Counter(len(g) for g in groups.values())

    log('→ Asking the City for code enforcement cases…')
    placed = give_cases(houses, cases(since, as_of))
    bought = datetime(since.year, since.month, since.day, tzinfo=timezone.utc).timestamp() * 1000
    same_owner = [h for h in houses if h['SALDAT'] and h['SALDAT'] < bought]
    litter, alike = compare(same_owner, 'litter')
    building, _ = compare(same_owner, 'building')

    write_json(OUT_FILE, {
        'meta': {
            'asOf': as_of.isoformat(), 'generatedAt': today(), 'casesFrom': since.isoformat(), 'casesThrough': as_of.isoformat(),
            'source': 'Hamilton County Auditor, published by CAGIS, and City of Cincinnati code enforcement cases', 'url': PAGE,
            'note': 'Buildings with one, two or three homes. Only totals: no name and no address is in this file.',
        },
        'city': {'houses': len(houses), **{w: whose[w] for w in WHO}, 'companyLivesThere': at_home},
        'neighborhoods': {k: {'name': names[k]['name'], 'houses': sum(here[k].values()), **{w: here[k][w] for w in WHO}} for k in names},
        'typicalValue': {w: round(median(h['MKT_TOTAL_VAL'] for h in houses if h['who'] == w and (h['MKT_TOTAL_VAL'] or 0) > 0)) for w in WHO},
        'byValue': by_value,
        'owners': {
            'addresses': len(groups), 'houses': sum(map(len, groups.values())),
            'inOhio': sum((h['OWNADSTATE'] or '').strip() == 'OH' for h in companies),
            'inCincinnati': sum((h['OWNADCITY'] or '').strip().upper().startswith('CINCINNATI') for h in companies),
            'overLaw': sum(sum(int(h['CLASS']) not in HOMES['three'] for h in g) >= LAW_AT for g in groups.values()),
            'sizes': {str(n): c for n, c in sorted(sizes.items())},
        },
        'cases': {'litter': litter, 'building': building, 'houses': Counter(h['who'] for h in same_owner), 'alikeHouses': alike},
    })
    log(f"  {len(houses):,} houses: {', '.join(f'{w} {100 * whose[w] / len(houses):.1f}%' for w in WHO)}")
    log(f'  City cases: {dict(placed)}')
    log(f'✓ {OUT_FILE.name}')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001 — one clear line in the workflow log
        log(f'✗ build_company_houses: {e}')
        sys.exit(1)
