#!/usr/bin/env python3
"""
validate_data.py — Sanity checks on public/data before it can reach the site.

Run after the build scripts (CI does this before opening the refresh pull
request). Exits 1 and lists every problem if any check fails.

The checks are deliberately simple — they catch the failures that have
actually happened in this project: a file keyed by the wrong neighborhood
names, percentages above 100, a build that wrote an empty file, a
neighborhood silently missing, population totals that don't add up.

    python3 scripts/validate_data.py
"""

from __future__ import annotations

import json
import sys

from sna_common import DATA_DIR, derived_table_fields, neighborhood_table

TABLE = neighborhood_table()
KEYS = set(TABLE)
problems: list[str] = []


def load(name: str):
    path = DATA_DIR / name
    if not path.exists():
        problems.append(f'{name}: missing')
        return None
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except json.JSONDecodeError as e:
        problems.append(f'{name}: not valid JSON ({e})')
        return None


def check_keys(name: str, data: dict, minimum: int, allow: set[str] = frozenset()) -> None:
    keys = set(data) - set(allow)
    unknown = sorted(keys - KEYS)
    if unknown:
        problems.append(f'{name}: keys that are not Cincinnati neighborhoods: {unknown[:8]}')
    if len(keys & KEYS) < minimum:
        problems.append(f'{name}: only {len(keys & KEYS)} neighborhoods (expected at least {minimum})')


def check_range(name: str, data: dict, fields: list[str], lo: float, hi: float) -> None:
    for key, rec in data.items():
        if not isinstance(rec, dict):
            continue
        for field in fields:
            value = rec.get(field)
            if value is None:
                continue
            if not isinstance(value, (int, float)) or not lo <= value <= hi:
                problems.append(f'{name}: {key}.{field} = {value!r} outside [{lo}, {hi}]')


def main() -> int:
    # ── Canonical neighborhood table vs. the crosswalk ──────────────────────
    # population2020 and tractShare in src/data/neighborhoods.json are copied
    # from the crosswalk by build_crosswalk.py; the app bundles that table.
    try:
        derived = derived_table_fields()
    except SystemExit as e:
        problems.append(f'neighborhoods.json: {e}')
        derived = {}
    for key, d in derived.items():
        row = TABLE.get(key)
        if row is None:
            problems.append(f'neighborhoods.json: {key} is in the crosswalk but not the table')
        elif row.get('population2020') != d['population2020'] or row.get('tractShare') != d['tractShare']:
            problems.append(f'neighborhoods.json: {key} population or tract share is out of date '
                            '(run scripts/build_crosswalk.py)')

    # ── ACS core file ────────────────────────────────────────────────────────
    acs = load('neighborhood_acs.json')
    if acs is not None:
        if not isinstance(acs, dict) or 'neighborhoods' not in acs:
            problems.append('neighborhood_acs.json: old format — run build_acs.py')
        else:
            nb = acs['neighborhoods']
            check_keys('neighborhood_acs.json', nb, 50)
            check_range('neighborhood_acs.json', nb,
                        ['renterShare', 'rentBurdenRate', 'severeRentBurdenRate',
                         'povertyRate', 'vacancyRate'], 0, 100)
            check_range('neighborhood_acs.json', nb, ['medianHouseholdIncome'], 5_000, 400_000)
            check_range('neighborhood_acs.json', nb, ['medianGrossRent'], 100, 5_000)
            city = acs.get('city') or {}
            total = sum((r.get('population') or 0) for r in nb.values())
            city_pop = city.get('population') or 0
            if not city_pop or abs(total - city_pop) / city_pop > 0.05:
                problems.append(f'neighborhood_acs.json: neighborhoods add up to {total:,} '
                                f'but the city total is {city_pop:,} (more than 5% apart)')
            groups = [city.get(f'pop{g}') or 0 for g in ('Black', 'WhiteNH', 'Asian', 'Hispanic')]
            if not all(groups) or sum(groups) > (city.get('raceTotal') or 0):
                problems.append('neighborhood_acs.json: city population by race is missing or adds up to '
                                'more than the total (the police rates divide by it)')
            check_range('neighborhood_acs.json (city)', {'city': city},
                        ['povertyRate', 'renterShare', 'rentBurdenRate'], 0, 100)

    demo = load('neighborhood_demographics.json')
    if demo is not None:
        check_keys('neighborhood_demographics.json', demo, 50)
        check_range('neighborhood_demographics.json', demo,
                    ['under18Pct', 'over65Pct', 'nonEnglishHomePct', 'foreignBornPct',
                     'hsCompletionPct', 'bachelorsPlusPct', 'livingAlonePct',
                     'broadbandPct', 'noInternetPct'], 0, 100)
        check_range('neighborhood_demographics.json', demo, ['medianAge'], 15, 80)

    dis = load('neighborhood_disability.json')
    if dis is not None:
        check_keys('neighborhood_disability.json', dis, 50)
        for key, rec in dis.items():
            if rec.get('anyDisability', 0) > rec.get('pop', 0):
                problems.append(f'neighborhood_disability.json: {key} has more people with '
                                'a disability than people')
            if rec.get('disabilityPoverty', 0) > rec.get('disabilityTotal', 0):
                problems.append(f'neighborhood_disability.json: {key} disabilityPoverty > disabilityTotal')

    race = load('neighborhood_racial_equity.json')
    if race is not None:
        check_keys('neighborhood_racial_equity.json', race, 50)
        groups = ['Black', 'WhiteNH', 'Asian', 'Hispanic']
        check_range('neighborhood_racial_equity.json', race,
                    [f'{m}{g}' for m in ('povertyRate', 'homeownerRate') for g in groups], 0, 100)
        check_range('neighborhood_racial_equity.json', race,
                    [f'medIncome{g}' for g in groups], 2_500, 400_000)

    # ── Other neighborhood files ─────────────────────────────────────────────
    health = load('neighborhood_health_outcomes.json')
    if health is not None:
        check_keys('neighborhood_health_outcomes.json', health, 45)
        fields = sorted({f for r in health.values() for f, v in r.items()
                         if isinstance(v, (int, float)) and f not in ('tractCount',)})
        check_range('neighborhood_health_outcomes.json', health, fields, 0, 100)

    life = load('neighborhood_life_expectancy.json')
    if life is not None:
        check_keys('neighborhood_life_expectancy.json', life, 40)
        check_range('neighborhood_life_expectancy.json', life,
                    ['lifeExpectancy', 'cityLifeExpectancy'], 55, 95)

    hmda = load('neighborhood_hmda.json')
    if hmda is not None:
        check_keys('neighborhood_hmda.json', hmda, 50, allow={'_county'})
        with_loans = [k for k, r in hmda.items() if k != '_county'
                      and ((r.get('white') or {}).get('total') or 0) > 0]
        if len(with_loans) < 30:
            problems.append(f'neighborhood_hmda.json: only {len(with_loans)} neighborhoods have any '
                            'applications — the tract download probably failed')
        for key, rec in hmda.items():
            for group in ('white', 'black', 'asian', 'hispanic'):
                g = rec.get(group) or {}
                rate = g.get('approvalRate')
                if rate is not None and not 0 <= rate <= 100:
                    problems.append(f'neighborhood_hmda.json: {key}.{group}.approvalRate = {rate}')

    ej = load('neighborhood_ejscreen.json')
    if ej is not None:
        check_keys('neighborhood_ejscreen.json', ej, 50)
        check_range('neighborhood_ejscreen.json', ej, ['ejIndex'], 1, 1_000)

    parks = load('cagis_neighborhood_parks.json')
    if parks is not None:
        check_keys('cagis_neighborhood_parks.json', parks, 50)
        check_range('cagis_neighborhood_parks.json', parks, ['acres'], 0, 5_000)
        total = sum(r.get('acres', 0) for r in parks.values())
        if not 3_000 <= total <= 12_000:
            problems.append(f'cagis_neighborhood_parks.json: {total:,.0f} acres of parks in total '
                            '(expected 3,000–12,000)')

    food = load('neighborhood_food_access.json')
    if food is not None:
        nb = food.get('neighborhoods') if isinstance(food, dict) else None
        if not isinstance(nb, dict):
            problems.append('neighborhood_food_access.json: missing "neighborhoods" — run build_food_access.py')
        else:
            check_keys('neighborhood_food_access.json', nb, 50)
            check_range('neighborhood_food_access.json', nb,
                        ['pctLowAccess', 'pctLowAccessHalfMile', 'pctLowVehicleAccess'], 0, 100)

    prox = load('neighborhood_proximity.json')
    if prox is not None:
        nb = prox.get('neighborhoods') if isinstance(prox, dict) else None
        if not isinstance(nb, dict):
            problems.append('neighborhood_proximity.json: missing "neighborhoods" — run build_proximity.py')
        else:
            check_keys('neighborhood_proximity.json', nb, 50)
            check_range('neighborhood_proximity.json', nb, ['pctNearPark', 'pctInFloodplain'], 0, 100)
            check_range('neighborhood_proximity.json', nb, ['parkAcresNearby'], 0, 2_000)
            for key, rec in nb.items():
                expected = TABLE.get(key, {}).get('population2020')
                if expected and abs(rec.get('population', 0) - expected) > 50:
                    problems.append(f'neighborhood_proximity.json: {key} population {rec.get("population")} '
                                    f'does not match the 2020 census ({expected})')

    hud = load('hud_affordable_housing.json')
    if hud is not None:
        check_keys('hud_affordable_housing.json', hud, 20)

    lead = load('lead_service_lines.json')
    if lead is not None:
        check_keys('lead_service_lines.json', lead, 40)
        for key, rec in lead.items():
            parts = sum(rec.get(b, 0) for b in
                        ('replaced', 'inProgress', 'leadRemaining', 'notLead', 'unknown'))
            if parts != rec.get('total'):
                problems.append(f'lead_service_lines.json: {key} categories add up to {parts}, '
                                f'total says {rec.get("total")}')

    transit = load('neighborhood_transit_equity.json')
    if transit is not None:
        if not isinstance(transit, list) or len(transit) != 50:
            problems.append('neighborhood_transit_equity.json: expected a list of 50 neighborhoods')
        else:
            check_keys('neighborhood_transit_equity.json', {r['key']: r for r in transit}, 50)
            check_range('neighborhood_transit_equity.json', {r['key']: r for r in transit},
                        ['pctNearStop', 'pctNearFrequent'], 0, 100)

    fac = load('healthcare_facilities.json')
    if fac is not None:
        if not isinstance(fac, list) or len(fac) < 100:
            problems.append('healthcare_facilities.json: fewer than 100 facilities')
        else:
            types = {f.get('type') for f in fac}
            for needed in ('hospital', 'fqhc', 'pharmacy'):
                if needed not in types:
                    problems.append(f'healthcare_facilities.json: no {needed} entries')

    rec = load('recreation_centers.json')
    if rec is not None:
        if not isinstance(rec, list) or len(rec) < 15:
            problems.append('recreation_centers.json: fewer than 15 centers')
        elif any(r.get('lat') is None or r.get('lon') is None or not r.get('url') for r in rec):
            problems.append('recreation_centers.json: a center is missing coordinates or its CRC page')

    stops = load('sorta_stops.json')
    if stops is not None and (not isinstance(stops, list) or len(stops) < 1_000):
        problems.append('sorta_stops.json: fewer than 1,000 stops')

    # ── Citywide tab and evictions ───────────────────────────────────────────
    trends = load('citywide_trends.json')
    if trends is not None:
        # section: (field, lowest and highest plausible value for any year, fewest years)
        limits = {'jail': ('people', 500, 4_000, 20), 'bus': ('trips', 3_000_000, 40_000_000, 20),
                  'overdose': ('deaths', 50, 1_000, 6), 'murders': ('murders', 20, 200, 15)}
        for section, (field, lo, hi, fewest) in limits.items():
            rows = (trends.get(section) or {}).get('years') or []
            if len(rows) < fewest:
                problems.append(f'citywide_trends.json: {section} has {len(rows)} years (expected {fewest} or more)')
            check_range(f'citywide_trends.json ({section})', {str(r.get('year')): r for r in rows}, [field], lo, hi)

    evict = load('neighborhood_evictions.json')
    if evict is not None:
        nb = evict.get('neighborhoods') or {}
        check_keys('neighborhood_evictions.json', nb, 50)
        check_range('neighborhood_evictions.json', nb, ['ratePer100Renters'], 0, 100)

    if problems:
        print(f'✗ {len(problems)} problem(s):')
        for p in problems:
            print(f'  - {p}')
        return 1
    print('✓ All data checks passed')
    return 0


if __name__ == '__main__':
    sys.exit(main())
