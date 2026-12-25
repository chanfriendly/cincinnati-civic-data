#!/usr/bin/env python3
"""
build_tax_breaks.py — Who gets the City's tax break for building a house or
fixing one up, by neighborhood. For the story at #story/tax-breaks.

Output: public/data/tax_breaks.json
  {
    "meta":  { "generatedAt", "appliedFrom", "appliedThrough", "permitYears",
               "recentThrough", "source", "url", "note" },
    "city":  { "homes", "breaks", "value", "newHouses", "remodeled",
               "remodeledWithBreak", "built", "newHousesValue", "greenNewHouses",
               "filledIn", "noValue", "savedPerYear" },
    "groups": { "east" | "biggest" | "rest": { "keys", "typical", "newHousesValue",
               "greenNewHouses", "filledIn", "smallJobs", "largeJobs" } },
    "typical": { "city" | "elsewhere": { "newHouse", "fixedUp" } },
    "years": [ { "year", "value", "east", "biggest" } ],
    "lift":  [ { "year", "fixedUp": [in Lift neighborhoods, all], "newHouse": [same] } ],
    "terms": { "Lift" | "Expand" | "Sustain": { "fixedUp", "newHouse" } },
    "neighborhoods": { "<key>": { "name", "tier", "homes", "breaks", "buildings", "value",
               "newHouses", "remodeled", "remodeledWithBreak", "built" } },
    "recent": { "olderRules" | "newRules": { "fixedUp" | "newHouse": { "Lift", "Expand", "Sustain" } } },
    "tierDisagrees": [ "<key>" ]
  }
  Money is in whole dollars. No address and no person's name is written.

Sources
  6ck4-ukva  City of Cincinnati, tax breaks applied for from 2012 to October 2023
  tkp7-yf64  City of Cincinnati, tax breaks approved since November 2023
  uhjb-xac9  City of Cincinnati, building permits
  Hamilton County Auditor, through CAGIS: condominiums here, and the houses
  build_house_owners.py counts, so run that one first

What counts as a break: a row with a number of years in it, the rule the
address page uses. The word QUALIFIED was hardly used before mid-2014. A
building with 30 condos has 30 breaks.

What a break is worth: the value the county leaves untaxed. That is NOT always
what the work added, because the City sets a limit. 877 of these stop at exactly
$275,000, $400,000 or $562,000. A green building certificate, LEED Silver or
better, raised the limit under every set of rules before 2023 (WVXU, 21 February
2023, has the last one). "greenNewHouses" counts new houses that had one.

Some breaks have no value yet, half of 2023's among them, so "years" stops at
2022. "filledIn" is what the value would come to if those had the middle value
for their kind of work, to see how much they could matter.

Where a break is: its point on the map, except that failed address lookups were
all put on one point downtown (NO_MATCH). Those, and rows with no point, go by
the neighborhood written on them. The point and the name disagree on about one
break in eleven, mostly between neighbors. Going by the name first would give
EAST 37% of the value instead of 38%. By the points alone Downtown gets 235 breaks
instead of 92.

Homes are houses (one to three homes) and condominiums, not apartments. The
break is for buildings with up to four homes, and the county doesn't say how
many a bigger building has.

"savedPerYear" is what the City figures an owner saves each year on $100,000
left untaxed. Its file has a savings column that is that rate times the value
times the years, so it is an estimate and not what anyone's tax bill said.

"lift" is there because the share of breaks for fixing up that went to the 34
Lift neighborhoods was rising before the rules changed: 26% in 2017 to 2019 and
38% in 2020 to 2023. One average for "before" would credit the 2023 rules with it.

"recent" comes from a file that runs months late. On 25 December 2026 it had 508
approvals under the older rules and the City's dashboard had 655, and 266 against
377 under the 2023 rules. The shares by tier were within four points.

"remodeled" is buildings with a City permit to alter or add to a home from 2017
to 2021, leaving out those that also had a permit for a new house. They are
matched to breaks by street address, so the match is close and not exact.
Nothing in the files says who applied and was turned down.

Two groups of neighborhoods lead the story: EAST, four that touch each other,
and BIGGEST, the four with the most homes outside EAST. "rest" is the other 42.
It is there because the two alone mislead: 32% of remodeled homes in EAST got a
break and 14% in BIGGEST, which makes EAST look favored until you see that it
was 29% in the other 42.

Run:
    python3 scripts/build_tax_breaks.py
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from statistics import median

from build_house_owners import BATCH, LAYER
from sna_common import (
    DATA_DIR, find_sna, http_get_json, load_snas, log, neighborhood_table, resolve_label, today, write_json,
)

OUT_FILE = DATA_DIR / 'tax_breaks.json'
PORTAL = 'https://data.cincinnati-oh.gov'
OLDER, NEWER, PERMITS = '6ck4-ukva', 'tkp7-yf64', 'uhjb-xac9'
FIRST_YEAR, LAST_FULL_YEAR = 2012, 2022
PERMIT_YEARS = (2017, 2021)
LARGE_JOB = 25_000
HIGHER_LIMIT = {'SILVER', 'GOLD', 'PLATINUM'}  # LEED levels. The lowest, "Certified", lengthened a break without raising its limit
NO_MATCH = (39.10145, -84.51246)
CONDO = "TAXDST_DIS LIKE 'CINTI CORP%' AND CLASS = 550 AND MKTIMP > 0"

EAST = ('hydepark', 'oakley', 'mtlookout', 'columbiatusculum')
BIGGEST = ('westwood', 'westpricehill', 'collegehill', 'eastpricehill')

# How many years a break lasts has depended on the neighborhood since September 2023 (Ordinance 106-2023).
# The City was to sort them again by September 2026 and hadn't by October. "tierDisagrees" says when its file has moved on.
TIERS = {
    'Sustain': {'columbiatusculum', 'hydepark', 'linwood', 'mtadams', 'mtlookout', 'oakley'},
    'Expand': {'california', 'clifton', 'downtown', 'eastend', 'eastwalnuthills', 'madisonville', 'northside', 'overtherhine',
               'pendleton', 'pleasantridge'},
}  # and the other 34 are Lift
TIER_NAMES = ('Lift', 'Expand', 'Sustain')
REFORM = '106-2023'


def tier_of(key: str) -> str:
    return next((t for t, keys in TIERS.items() if key in keys), 'Lift')


def number(row: dict, field: str) -> float:
    try:
        return float(row.get(field) or 0)
    except ValueError:
        return 0.0


def rows_of(dataset: str, fields: str, where: str | None = None) -> list[dict]:
    limit = 50_000
    rows = http_get_json(f'{PORTAL}/resource/{dataset}.json', {'$select': fields, '$limit': limit, **({'$where': where} if where else {})})
    if not rows or len(rows) == limit:
        raise RuntimeError(f'{dataset}: got {len(rows):,} rows')
    return rows


def condos() -> list[dict]:
    """Where the city's condominiums are. Some are drawn in several pieces, with a row for each."""
    total = http_get_json(f'{LAYER}/query', {'where': CONDO, 'returnCountOnly': 'true', 'f': 'json'})['count']
    rows = []
    for offset in range(0, total, BATCH):
        got = http_get_json(f'{LAYER}/query', {
            'where': CONDO, 'outFields': 'AUDPTYID', 'returnGeometry': 'false', 'returnCentroid': 'true', 'outSR': 4326,
            'orderByFields': 'OBJECTID', 'resultOffset': offset, 'resultRecordCount': BATCH, 'f': 'json'}, timeout=120)
        rows += [{**f['attributes'], 'at': f.get('centroid')} for f in got['features']]
    if len(rows) < total * 0.99:
        raise RuntimeError(f'County condominiums: got {len(rows):,} of {total:,}')
    return list({r['AUDPTYID']: r for r in rows}.values())


SNAS = load_snas()


def labelled(label: str | None) -> str | None:
    label = (label or '').strip('" ')
    keys = ['downtown'] if label.upper() == 'DOWNTOWN CINCINNATI' else resolve_label(label) if label else []
    return keys[0] if len(keys) == 1 else None


def place(row: dict) -> str | None:
    """The neighborhood a break or a permit is in: by its point, else by the name written on it."""
    lat, lon = number(row, 'latitude'), number(row, 'longitude')
    if lat and lon and (round(lat, 5), round(lon, 5)) != NO_MATCH:
        sna = find_sna(SNAS, lon, lat)
        if sna:
            return sna.key
    return next(filter(None, (labelled(row.get(f)) for f in ('neighborhood', 'community_council_neighborhood', 'ccd_neigh'))), None)


def building(address: str | None) -> str:
    """A street address with its unit left off and its endings spelled one way, so that two files agree."""
    s = re.sub(r'\s+(UNIT|APT|STE|SUITE|#).*$', '', (address or '').upper().split(',')[0])
    s = re.sub(r'\s+', ' ', s).strip()
    return re.sub(r'\bPKWY\b', 'PW', re.sub(r'\bAVE\b', 'AV', s))


def typical(breaks: list[dict]) -> dict[str, int]:
    """The middle value of a new house's break and a fixed-up one's, of those that have a value."""
    return {name: round(median(b['value'] for b in breaks if b['new'] is new and b['value'] > 0))
            for name, new in (('newHouse', True), ('fixedUp', False))}


def filled_in(breaks: list[dict]) -> int:
    middle = typical(breaks)
    return round(sum(b['value'] or middle['newHouse' if b['new'] else 'fixedUp'] for b in breaks))


def new_houses(breaks: list[dict]) -> dict[str, int]:
    new = [b for b in breaks if b['new']]
    return {'newHousesValue': round(sum(b['value'] for b in new)), 'greenNewHouses': sum(b['green'] for b in new)}


def recent_tiers(rows: list[dict]) -> tuple[dict, dict, list[str]]:
    """Approvals since November 2023 by rules, kind of work and tier; how long a break lasts under the 2023 rules;
    and neighborhoods the City now puts in another tier."""
    years: dict[tuple[str, str], Counter] = defaultdict(Counter)
    out = {rules: {kind: dict.fromkeys(TIER_NAMES, 0) for kind in ('fixedUp', 'newHouse')} for rules in ('olderRules', 'newRules')}
    said: dict[str, list[str]] = defaultdict(list)
    for r in sorted(rows, key=lambda r: r['city_approval_date']):
        if not r.get('ordinance_number'):
            continue
        key = place(r)
        written = {t.strip().title() for t in (r.get('neighborhood_tier') or '').split(',')} & set(TIER_NAMES)
        tier = written.pop() if len(written) == 1 else tier_of(key) if key else None
        if not tier:
            continue
        reform = r['ordinance_number'] == REFORM
        kind = 'newHouse' if r.get('yn_new_construction') == 'Yes' else 'fixedUp'
        out['newRules' if reform else 'olderRules'][kind][tier] += 1
        if reform:
            years[tier, kind][int(number(r, 'abatement_term_length'))] += 1
            if key and r.get('neighborhood_tier'):
                said[key].append(tier)
    moved = [key for key, tiers in said.items() if len(tiers) > 2 and sum(t != tier_of(key) for t in tiers[-5:]) > min(5, len(tiers)) / 2]
    terms = {t: {kind: years[t, kind].most_common(1)[0][0] for kind in ('fixedUp', 'newHouse')} for t in TIER_NAMES}
    return out, terms, sorted(moved)


def main() -> None:
    log('→ Asking the City for tax breaks and permits, and the county for condominiums…')
    with ThreadPoolExecutor(4) as pool:
        older = pool.submit(rows_of, OLDER, 'application_date,abatement_qualifying_term,construction_type,hca_abated_value,'
                            'incentive_amount,leed_class,latitude,longitude,neighborhood,community_council_neighborhood,address')
        newer = pool.submit(rows_of, NEWER, 'city_approval_date,ordinance_number,neighborhood_tier,abatement_term_length,'
                            'yn_new_construction,latitude,longitude,ccd_neigh,address')
        permits = pool.submit(rows_of, PERMITS, 'workclass,latitude,longitude,neighborhood,estprojectcostdec,originaladdress1',
                              "permittype='CBPCBCP' AND workclass in('RALT','RADD','RNEW') AND "
                              f"issueddate >= '{PERMIT_YEARS[0]}-01-01' AND issueddate < '{PERMIT_YEARS[1] + 1}-01-01'")
        flats = pool.submit(condos)
        older, newer, permits, flats = older.result(), newer.result(), permits.result(), flats.result()

    owners = json.loads((DATA_DIR / 'house_owners.json').read_text(encoding='utf-8'))
    tally = {key: {'name': r['name'], 'tier': tier_of(key), 'homes': owners['neighborhoods'][key]['houses'], 'breaks': 0, 'buildings': 0,
                   'value': 0, 'newHouses': 0, 'remodeled': 0, 'remodeledWithBreak': 0, 'built': 0} for key, r in neighborhood_table().items()}
    for r in flats:
        sna = find_sna(SNAS, r['at']['x'], r['at']['y']) if r['at'] else None
        if sna:
            tally[sna.key]['homes'] += 1

    # ── The breaks ──
    breaks, nowhere, saved = [], 0, []
    for r in older:
        year = int((r.get('application_date') or '0')[:4])
        if number(r, 'abatement_qualifying_term') <= 0 or year < FIRST_YEAR:
            continue
        b = {'key': place(r), 'year': year, 'day': r['application_date'][:10], 'new': r.get('construction_type') == 'NEW',
             'green': r.get('leed_class') in HIGHER_LIMIT, 'value': number(r, 'hca_abated_value'), 'building': building(r.get('address'))}
        breaks.append(b)
        if b['value'] and number(r, 'incentive_amount'):
            saved.append(number(r, 'incentive_amount') / b['value'] / number(r, 'abatement_qualifying_term'))
        if not b['key']:
            nowhere += 1
            continue
        t = tally[b['key']]
        t['breaks'] += 1
        t['value'] += b['value']
        t['newHouses'] += b['new']
    for key, t in tally.items():
        t['buildings'] = len({b['building'] for b in breaks if b['key'] == key})

    # ── Buildings with a permit, and whether a break followed ──
    helped = {b['building'] for b in breaks if b['year'] >= PERMIT_YEARS[0]} | {building(r.get('address')) for r in newer}
    jobs: dict[str, dict] = {}
    for r in permits:
        job = jobs.setdefault(building(r.get('originaladdress1')), {'key': place(r), 'new': False, 'cost': 0.0})
        job['new'] |= r['workclass'] == 'RNEW'
        job['cost'] = max(job['cost'], number(r, 'estprojectcostdec'))
    jobs.pop('', None)
    sizes: dict[str, Counter] = defaultdict(Counter)
    for address, job in jobs.items():
        if not job['key']:
            continue
        t = tally[job['key']]
        if job['new']:
            t['built'] += 1
            continue
        got = address in helped
        t['remodeled'] += 1
        t['remodeledWithBreak'] += got
        size = sizes[job['key']]
        kind = 'large' if job['cost'] >= LARGE_JOB else 'small'
        size[kind] += 1
        size[f'{kind}Helped'] += got

    def group(keys: tuple[str, ...]) -> dict:
        n = sum((sizes[k] for k in keys), Counter())
        mine = [b for b in breaks if b['key'] in keys]
        return {'keys': list(keys), 'typical': typical(mine), **new_houses(mine), 'filledIn': filled_in(mine),
                'smallJobs': [n['small'], n['smallHelped']], 'largeJobs': [n['large'], n['largeHelped']]}

    def value_in(year: int, keys: tuple[str, ...] | None = None) -> int:
        return round(sum(b['value'] for b in breaks if b['year'] == year and (keys is None or b['key'] in keys)))

    def lift_in(year: int, new: bool) -> list[int]:
        tiers = [tier_of(b['key']) for b in breaks if b['year'] == year and b['new'] is new and b['key']]
        return [tiers.count('Lift'), len(tiers)]

    rest = tuple(k for k in tally if k not in EAST + BIGGEST)
    recent, terms, moved = recent_tiers(newer)
    for t in tally.values():
        t['value'] = round(t['value'])
    fields = ('homes', 'breaks', 'value', 'newHouses', 'remodeled', 'remodeledWithBreak', 'built')
    city = {f: sum(t[f] for t in tally.values()) for f in fields}
    city |= new_houses(breaks)
    city['filledIn'] = sum(filled_in([b for b in breaks if (b['key'] in EAST) is east]) for east in (True, False))
    city['noValue'] = sum(b['value'] <= 0 for b in breaks)
    city['savedPerYear'] = round(100_000 * median(saved))

    write_json(OUT_FILE, {
        'meta': {
            'generatedAt': today(), 'appliedFrom': min(b['day'] for b in breaks), 'appliedThrough': max(b['day'] for b in breaks),
            'permitYears': list(PERMIT_YEARS),
            'recentThrough': re.sub(r'^(\d{4})(\d\d)(\d\d).*$', r'\1-\2-\3', max(r['city_approval_date'] for r in newer)),
            'source': 'City of Cincinnati, Residential Tax Abatements and Building Permits; Hamilton County Auditor, through CAGIS',
            'url': f'{PORTAL}/d/{OLDER}', 'note': 'No address and no person’s name is in this file.',
        },
        'city': city,
        'groups': {'east': group(EAST), 'biggest': group(BIGGEST), 'rest': group(rest)},
        'typical': {'city': typical(breaks), 'elsewhere': typical([b for b in breaks if b['key'] not in EAST])},
        'years': [{'year': y, 'value': value_in(y), 'east': value_in(y, EAST), 'biggest': value_in(y, BIGGEST)}
                  for y in range(FIRST_YEAR, LAST_FULL_YEAR + 1)],
        'lift': [{'year': y, 'fixedUp': lift_in(y, False), 'newHouse': lift_in(y, True)}
                 for y in range(FIRST_YEAR, max(b['year'] for b in breaks) + 1)],
        'terms': terms,
        'neighborhoods': tally,
        'recent': recent,
        'tierDisagrees': moved,
    })
    share = lambda f: 100 * sum(tally[k][f] for k in EAST) / city[f]  # noqa: E731
    log(f"  {city['breaks']:,} breaks on ${city['value'] / 1e6:,.0f} million; {nowhere} in no neighborhood. "
        f"The four on the east side: {share('homes'):.1f}% of homes, {share('value'):.1f}% of the value")
    log(f"  {city['remodeled']:,} remodeled buildings, {city['remodeledWithBreak']:,} with a break; "
        f"{sum(not j['key'] for j in jobs.values())} buildings with a permit are in no neighborhood")
    if moved:
        log(f"  ! The City's file now has another tier for: {', '.join(moved)}")
    log(f'✓ {OUT_FILE.name}')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001 — one clear line in the workflow log
        log(f'✗ build_tax_breaks: {e}')
        sys.exit(1)
