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
from datetime import date

from build_house_owners import is_company
from sna_common import DATA_DIR, ROOT_DIR, derived_table_fields, neighborhood_table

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


def check_ranges(name: str, data: dict) -> None:
    """Every figure inside its own 90% range, with the low end first."""
    for key, rec in data.items():
        for field, span in (rec.get('range90') or {}).items() if isinstance(rec.get('range90'), dict) else [('lifeExpectancy', rec.get('range90'))]:
            value = rec.get(field)
            if span and value is not None and not span[0] - 0.11 <= value <= span[1] + 0.11:
                problems.append(f'{name}: {key}.{field} = {value} is outside its own range {span}')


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
            check_ranges('neighborhood_acs.json', nb)
            by_race = city.get('byRace') or {}
            if set(by_race) < {'Black', 'WhiteNH', 'Asian', 'Hispanic'} or not all((r or {}).get('medianHouseholdIncome') for r in by_race.values()):
                problems.append('neighborhood_acs.json: the city’s incomes by race are missing')

    demo = load('neighborhood_demographics.json')
    if demo is not None:
        check_keys('neighborhood_demographics.json', demo, 50)
        check_range('neighborhood_demographics.json', demo,
                    ['under18Pct', 'over65Pct', 'nonEnglishHomePct', 'foreignBornPct',
                     'hsCompletionPct', 'bachelorsPlusPct', 'livingAlonePct',
                     'broadbandPct', 'noInternetPct'], 0, 100)
        check_range('neighborhood_demographics.json', demo, ['medianAge'], 15, 80)
        check_ranges('neighborhood_demographics.json', demo)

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
        check_ranges('neighborhood_health_outcomes.json', health)

    city_health = load('city_health_outcomes.json')
    if city_health is not None:
        values = city_health.get('values') or {}
        check_range('city_health_outcomes.json', {'city': values}, sorted(values), 0, 100)
        check_ranges('city_health_outcomes.json', {'city': {**values, 'range90': city_health.get('range90')}})
        missing = {'diabetes', 'noHealthInsurance'} - set(values)
        if len(values) < 20 or missing:
            problems.append(f'city_health_outcomes.json: only {len(values)} measures (missing {sorted(missing)})')

    census = load('neighborhood_census2020.json')
    if census is not None:
        nb = census.get('neighborhoods') or {}
        check_keys('neighborhood_census2020.json', nb, 50)
        for key, rec in nb.items():
            if key in TABLE and rec.get('population') != TABLE[key].get('population2020'):
                problems.append(f'neighborhood_census2020.json: {key} population is not the one in neighborhoods.json')

    income15 = load('neighborhood_income_2015.json')
    if income15 is not None:
        nb = income15.get('neighborhoods') or {}
        check_keys('neighborhood_income_2015.json', nb, 50)
        check_range('neighborhood_income_2015.json', {'2015': nb}, sorted(nb), 5_000, 400_000)

    # ── Drawn once, by hand-run scripts ──────────────────────────────────────
    drawn = json.loads((ROOT_DIR / 'src' / 'data' / 'cityMap.json').read_text(encoding='utf-8'))
    check_keys('cityMap.json', drawn.get('neighborhoods') or {}, 50)
    if not all(s.get('d') and s.get('spot') and s.get('box') for s in (drawn.get('neighborhoods') or {}).values()) or not drawn.get('frame'):
        problems.append('cityMap.json: a neighborhood has no outline, or the frame is missing — run build_city_map.py')

    country = json.loads((ROOT_DIR / 'src' / 'data' / 'usMap.json').read_text(encoding='utf-8'))
    if country.get('viewBox') != [600, 392] or (country.get('land') or '').count('M') < 49:
        problems.append('usMap.json: states are missing, or its size changed — run us_map.py')
    marks = json.loads((ROOT_DIR / 'src' / 'data' / 'treeMarks.json').read_text(encoding='utf-8'))
    wide, high = drawn.get('viewBox') or [0, 0]
    if not 1_200 <= len(marks.get('at') or []) <= 1_900 or not all(0 <= x <= wide and 0 <= y <= high for x, y in marks['at']):
        problems.append('treeMarks.json: too few or too many marks, or some off the map — run build_tree_marks.py')

    orgs = load('cincinnati_orgs.json')
    if orgs is not None:
        named = {k for o in orgs.get('organizations') or [] for k in o.get('neighborhoods') or []}
        if named - KEYS:
            problems.append(f'cincinnati_orgs.json: not neighborhoods: {sorted(named - KEYS)}')

    life = load('neighborhood_life_expectancy.json')
    if life is not None:
        check_keys('neighborhood_life_expectancy.json', life, 40)
        check_range('neighborhood_life_expectancy.json', life,
                    ['lifeExpectancy', 'cityLifeExpectancy'], 55, 95)
        check_ranges('neighborhood_life_expectancy.json', life)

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
                        ['pctNearSupermarket', 'pctLowAccess', 'pctLowAccessHalfMile', 'pctLowVehicleAccess'], 0, 100)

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
        # These were all missing for months in 2026, after HUD renamed a field.
        dated = [p for r in hud.values() for p in r.get('expiringProperties') or [] if p.get('contractEnd')]
        if len(dated) < 5:
            problems.append(f'hud_affordable_housing.json: only {len(dated)} contracts have an end date')

    owners = load('house_owners.json')
    if owners is not None:
        nb, city = owners.get('neighborhoods') or {}, owners.get('city') or {}
        check_keys('house_owners.json', nb, 50)
        houses, company = city.get('houses') or 0, city.get('company') or 0
        if not 50_000 <= houses <= 80_000:
            problems.append(f'house_owners.json: {houses:,} houses in the city (expected 50,000–80,000)')
        elif not 0.15 <= company / houses <= 0.185:
            problems.append(f'house_owners.json: {100 * company / houses:.1f}% are under a company. If that is right, change '
                            '“about one in six” in src/data/topics.ts and this check')
        elif any(abs(sum(r[f] for r in nb.values()) - city[f]) > 0.01 * city[f] for f in ('houses', 'company')):
            problems.append('house_owners.json: the neighborhoods do not add up to the city')
        if any(r['company'] > r['houses'] for r in nb.values()):
            problems.append('house_owners.json: more company houses than houses')
        names = [n['name'] for a in owners.get('largest') or [] for n in a['names']]
        people = [n for n in names if not is_company(n)]
        if len(owners.get('largest') or []) < 10 or people:
            problems.append(f'house_owners.json: the largest addresses are incomplete, or {len(people)} names read as people’s')

    whose = load('company_houses.json')
    if whose is not None:
        name, kinds = 'company_houses.json', ('livesThere', 'elsewhere', 'company')
        nb, city, bands, by = (whose.get(f) or {} for f in ('neighborhoods', 'city', 'byValue', 'owners'))
        check_keys(name, nb, 50)
        if any(sum(r[k] for k in kinds) != r['houses'] for r in [city, *nb.values()]):
            problems.append(f'{name}: the three kinds of owner do not add up to the houses')
        if owners is not None and abs(city['houses'] - owners['city']['houses']) > 0.01 * city['houses']:
            problems.append(f'{name}: {city["houses"]:,} houses, but house_owners.json has {owners["city"]["houses"]:,}. '
                            'Run build_house_owners.py first, then build_company_houses.py')
        if len(bands) != 7 or any(not 0 < b['company'] <= b['houses'] or b['housesAway'] > b['houses'] for b in bands):
            problems.append(f'{name}: a step in value is missing or has more company houses than houses')
        if sum(int(size) * n for size, n in by['sizes'].items()) != by['houses'] or by['houses'] < 0.95 * city['company']:
            problems.append(f'{name}: the addresses do not add up to the houses companies own')
        shares = {f'{kind} ({group})': whose['cases'][kind][group] for kind in ('litter', 'building') for group in ('all', 'alike')}
        check_range(name, shares, list(kinds), 1, 60)

    elsewhere = load('company_cities.json')
    if elsewhere is not None:
        cities = {c['id']: c for c in elsewhere.get('cities') or []}
        if len(cities) < 6 or 'cincinnati' not in cities:
            problems.append(f'company_cities.json: {len(cities)} cities, or Cincinnati is missing')
        for key, c in cities.items():
            if c['houses'] < 20_000 or not 0.02 <= c['company'] / c['houses'] <= 0.35 or not 0 < c['business'] <= c['houses']:
                problems.append(f'company_cities.json: {key} looks wrong ({c["company"]:,} of {c["houses"]:,} houses)')
        if owners is not None and 'cincinnati' in cities:
            here, ours = cities['cincinnati'], owners['city']['byKind']['one']
            if abs(here['company'] / here['houses'] - ours['company'] / ours['houses']) > 0.015:
                problems.append('company_cities.json: Cincinnati has moved more than 1.5 points from house_owners.json. Run build_company_cities.py')

    breaks = load('tax_breaks.json')
    if breaks is not None:
        nb, city, groups = breaks.get('neighborhoods') or {}, breaks.get('city') or {}, breaks.get('groups') or {}
        check_keys('tax_breaks.json', nb, 50)
        # The City closed this file in October 2023, so its totals should hardly move.
        for field, lo, hi in (('breaks', 4_300, 4_650), ('value', 1_050e6, 1_150e6), ('homes', 70_000, 78_000), ('remodeled', 3_200, 3_800)):
            if not lo <= (city.get(field) or 0) <= hi:
                problems.append(f'tax_breaks.json: {field} is {city.get(field)!r} for the city (expected {lo:,.0f}–{hi:,.0f})')
            elif sum(r[field] for r in nb.values()) != city[field]:
                problems.append(f'tax_breaks.json: {field} in the neighborhoods does not add up to the city')
        for part, whole in (('newHouses', 'breaks'), ('buildings', 'breaks'), ('remodeledWithBreak', 'remodeled')):
            if any(r[part] > r[whole] for r in nb.values()):
                problems.append(f'tax_breaks.json: a neighborhood has more {part} than {whole}')
        # Homes are those houses and the condos. The margin is for a month when only one of the two scripts ran.
        if owners is not None and any(r['homes'] < 0.95 * owners['neighborhoods'][k]['houses'] for k, r in nb.items()):
            problems.append('tax_breaks.json: fewer homes than houses — run build_house_owners.py first, then build_tax_breaks.py')
        years = breaks.get('years') or []
        if [y['year'] for y in years] != list(range(2012, 2023)) or any(not 0 < y['east'] + y['biggest'] < y['value'] for y in years):
            problems.append('tax_breaks.json: a year is missing, or its parts are more than the whole')
        terms = breaks.get('terms') or {}
        for kind in ('fixedUp', 'newHouse'):
            lasts = [(terms.get(t) or {}).get(kind) or 0 for t in ('Lift', 'Expand', 'Sustain')]
            if not 15 >= lasts[0] >= lasts[1] >= lasts[2] >= 1:
                problems.append(f'tax_breaks.json: breaks last {lasts} years in the three groups, which is not the order Council set')
        if any(not g.get('typical') or g['largeJobs'][1] > g['largeJobs'][0] for g in groups.values()):
            problems.append('tax_breaks.json: a group of neighborhoods is incomplete')
        if len(groups) != 3 or sorted(k for g in groups.values() for k in g['keys']) != sorted(nb):
            problems.append('tax_breaks.json: the three groups do not cover each neighborhood once')

    money = load('city_money.json')
    if money is not None:
        years = money.get('years') or []
        due = date.today().year - (0 if date.today().month >= 10 else 1)
        if [y['year'] for y in years] != list(range(2015, due + 1)):
            problems.append(f'city_money.json: expected every fiscal year from 2015 to {due}, found {[y["year"] for y in years]}')
        for y in years:
            fund, whole = y['generalFund'], y['all']
            for part in (fund, whole):
                if sum(part['out'].values()) != part['spent'] or sum(part['in'].values()) != part['received']:
                    problems.append(f"city_money.json: {y['year']} does not add up")
            safety = (fund['out'].get('police', 0) + fund['out'].get('fire', 0)) / fund['spent']
            tax = fund['in'].get('incomeTax', 0) / fund['received']
            if not 0.5 <= safety <= 0.8 or not 0.5 <= tax <= 0.85 or fund['spent'] > whole['spent']:
                problems.append(f"city_money.json: {y['year']} looks wrong (police and fire {safety:.0%}, income tax {tax:.0%} of the general fund)")
            if whole['out'].get('other', 0) > 0.14 * whole['spent'] or whole['in'].get('other', 0) > 0.12 * whole['received']:
                problems.append(f"city_money.json: too much of {y['year']} is unsorted. Look for new fund names or resource codes")

    incomes = load('cincinnati_income_percentiles.json')
    if incomes is not None:
        rows = incomes.get('years') or []
        ends = [str(r['year']) for r in (rows[:1] + rows[-1:])]
        if len(rows) < 10 or any(y not in (incomes.get('prices') or {}) for y in ends):
            problems.append('cincinnati_income_percentiles.json: years or price levels are missing')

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
                        ['pctNearStop', 'pctNearFrequent', 'pctInAccessArea'], 0, 100)
            if any(r.get('stopsWheelchair', 0) > r.get('stopCount', 0) for r in transit):
                problems.append('neighborhood_transit_equity.json: more wheelchair stops than stops')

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
        cars = (trends.get('bus') or {}).get('streetcar') or []
        if len(cars) < 9:
            problems.append(f'citywide_trends.json: the streetcar has {len(cars)} years (expected 9 or more)')
        check_range('citywide_trends.json (streetcar)', {str(r.get('year')): r for r in cars}, ['trips'], 50_000, 5_000_000)
        early = (trends.get('overdose') or {}).get('early') or {}
        check_range('citywide_trends.json (overdose, early counts)',
                    {'last 12 months': early.get('last12Months') or {}, **{str(r.get('year')): r for r in early.get('years') or []}},
                    ['deaths'], 50, 1_000)

    # ── Climate ──────────────────────────────────────────────────────────────
    weather = load('climate.json')
    if weather is not None:
        name, risk, summer = 'climate.json', weather.get('risk') or {}, weather.get('summer') or {}
        rows = [dict(zip(risk.get('fields') or [], c)) for c in risk.get('counties') or []]
        places = {f"{r['county']}, {r['state']}": r for r in rows}
        if not 120 <= len(rows) <= 180 or len(places) != len(rows) or not {'Hamilton County, OH', 'Oklahoma County, OK'} <= set(places):
            problems.append(f'{name}: {len(rows)} counties, two share a name, or one the story needs is missing')
        check_range(f'{name} (counties)', places, ['weather'], 10, 5_000)
        check_range(f'{name} (where a county goes on the map)', places, ['x'], 0, 600)
        check_range(f'{name} (where a county goes on the map)', places, ['y'], 0, 392)
        check_range(f'{name} (tornadoes recorded)', {'count': risk.get('tornadoes') or {}}, ['here', 'oklahomaCity'], 5, 300)
        years = weather.get('years') or []
        if [y['year'] for y in years] != list(range(1895, 1895 + len(years))) or len(years) < 131:
            problems.append(f'{name}: a year of weather is missing')
        by_year = {str(y['year']): y for y in years}
        check_range(f'{name} (temperature)', by_year, ['temp'], 47, 61)
        check_range(f'{name} (rain and snow)', by_year, ['rain'], 20, 75)
        check_range(f'{name} (summer lows)', {'low': summer.get('low') or {}}, ['before', 'lately', 'thirties'], 58, 72)
        check_range(f'{name} (summer highs)', {'high': summer.get('high') or {}}, ['before', 'lately', 'thirties'], 78, 95)
        check_range(f'{name} (days to come)', {c['place']: c for c in weather.get('ahead') or []}, ['days95'], 0, 80)
        check_range(f'{name} (warmer nights to come)', {c['place']: c for c in weather.get('ahead') or []}, ['summerLow'], 1, 7)
        if len(weather.get('ahead') or []) != 8 or len(weather.get('people') or []) < 5:
            problems.append(f'{name}: a city in the projections or a year of population change is missing')
        hot = weather.get('hot') or {}
        check_range(f'{name} (hot days)', hot, ['usual', 'lately'], 0, 25)
        if set(hot) != {'Cincinnati', 'Buffalo', 'Lunken'} or len(hot['Cincinnati'].get('dates') or []) < 25:
            problems.append(f'{name}: a city or its hottest dates are missing from the counts of hot days')

    heat = load('neighborhood_heat.json')
    if heat is not None:
        nb = heat.get('neighborhoods') or {}
        check_keys('neighborhood_heat.json', nb, 50)
        check_range('neighborhood_heat.json (6 AM)', nb, ['dawn'], 65, 76)
        check_range('neighborhood_heat.json (trees)', nb, ['trees', 'trees2011'], 3, 85)

    cooling = load('home_cooling.json')
    if cooling is not None:
        name = 'home_cooling.json'
        check_range(f'{name} (how homes are cooled)', cooling.get('kinds') or {}, ['share'], 0.5, 95)
        check_range(f'{name} (central air)', cooling.get('central') or {}, ['share'], 50, 99)
        for group, kinds in (cooling.get('hot') or {}).items():
            check_range(f'{name} (too hot, {group})', kinds, ['share'], 3, 45)
            check_range(f'{name} (homes asked, {group})', kinds, ['asked'], 70, 5_000)
        if set(cooling.get('hot') or {}) != {'all', 'renters', 'under50k', 'over50k'} or len(cooling.get('incomes') or []) != 4 or abs(sum(k['share'] for k in cooling['kinds'].values()) - 100) > 0.3:
            problems.append(f'{name}: a group is missing, or the kinds of cooling do not add up to 100')

    calls = load('heat_calls.json')
    if calls is not None:
        name, at = 'heat_calls.json', calls.get('neighborhoods') or {}
        check_keys(name, at, 50)
        # Counts only, and never one small enough to point at a person.
        if set(calls) != {'generatedAt', 'from', 'through', 'hot', 'total', 'unplaced', 'neighborhoods'} or any(
                v is not None and (not isinstance(v, int) or 0 < v < 5) for v in at.values()):
            problems.append(f'{name}: something other than a count of five or more is in it')
        elif not 500 <= calls['total'] <= 5_000 or sum(v or 0 for v in at.values()) + calls['unplaced'] > calls['total']:
            problems.append(f'{name}: the neighborhoods do not add up to the city')

    backups = load('sewer_backups.json')
    if backups is not None:
        name, keep = 'sewer_backups.json', {'year', 'from', 'to', 'county', 'unplaced', 'city', 'inFloodZone', 'neighborhoods'}
        storms = backups.get('storms') or []
        # The district's reports print people's addresses. None of that belongs on the site.
        if set(backups) != {'generatedAt', 'days', 'storms', 'both', 'years', 'yearsThrough'} or any(
                set(s) != keep or not all(isinstance(n, int) for n in s['neighborhoods'].values()) for s in storms):
            problems.append(f'{name}: something other than a count is in it. It must not hold an address')
        elif len(storms) != 2 or any(sum(s['neighborhoods'].values()) != s['city'] or s['city'] > s['county'] for s in storms):
            problems.append(f'{name}: the neighborhoods do not add up to the city')
        for s in storms:
            check_keys(name, s['neighborhoods'], 0)

    evict = load('neighborhood_evictions.json')
    if evict is not None:
        nb = evict.get('neighborhoods') or {}
        check_keys('neighborhood_evictions.json', nb, 50)
        check_range('neighborhood_evictions.json', nb, ['ratePer100Renters'], 0, 100)

    filed = load('eviction_addresses.json')
    if filed is not None:
        name, nb = 'eviction_addresses.json', filed.get('neighborhoods') or {}
        check_keys(name, nb, 50)
        # The Lab's list has addresses and landlords. None of that belongs on the site.
        if any(set(r) != {'cases', 'listed'} or not all(isinstance(n, int) for n in (r['cases'], *r['listed'])) for r in nb.values()):
            problems.append(f'{name}: something other than a count is in it. It must not hold an address or a name')
        elif abs(sum(r['cases'] for r in nb.values()) - filed['cityCases']) > 25:  # each neighborhood is rounded
            problems.append(f'{name}: the neighborhoods do not add up to the city')
        elif any(sum(r['listed']) > r['cases'] + 1 for r in nb.values()):
            problems.append(f'{name}: a neighborhood has more cases at the listed addresses than in all')

    if problems:
        print(f'✗ {len(problems)} problem(s):')
        for p in problems:
            print(f'  - {p}')
        return 1
    print('✓ All data checks passed')
    return 0


if __name__ == '__main__':
    sys.exit(main())
