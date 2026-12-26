#!/usr/bin/env python3
"""
build_citywide.py — Trends that exist only for the whole city or county.

Writes public/data/citywide_trends.json, used by the Citywide tab:

  jail       people held in the Hamilton County jail, by year and race
             (Vera Institute, Incarceration Trends)
  bus        Metro bus trips and hours of bus service by calendar year, and
             streetcar trips since its first whole year
             (Federal Transit Administration, National Transit Database)
  overdose   overdose deaths of Hamilton County residents (CDC): final years, and
             CDC's early counts for what the final file doesn't have yet
  murders    murders reported and cleared by Cincinnati police (FBI)

Runs monthly from refresh_all.py. The tab's headlines are written for the
current values, so compare_data.py holds the refresh for review when a new
year appears here. Only whole years are kept: these sources add new years once
a year, and a part-year would read as a sudden drop.

The tab's hand-copied figures are in public/data/citywide_manual.json
(YEARLY_UPDATES.md).

Run:
    python3 scripts/build_citywide.py
Optional: FBI_API_KEY (free, api.data.gov). The shared DEMO_KEY is used
otherwise; it allows only a few requests an hour, so when it is refused the
murder figures already saved are kept (see murders_or_saved).
"""

from __future__ import annotations

import csv
import io
import json
import os
import urllib.error
from collections import defaultdict

from sna_common import DATA_DIR, http_get, http_get_json, log, today, write_json

COUNTY = '39061'
METRO_NTD_ID = '50012'
CITY_NTD_ID = '55311'
VERA_CSV = ('https://raw.githubusercontent.com/vera-institute/incarceration-trends/'
            'main/incarceration_trends_county.csv')
NTD = 'https://data.transportation.gov/resource/8bui-9xvu.json'
CDC = 'https://data.cdc.gov/resource/psx4-wq38.json'
CDC_EARLY = 'https://data.cdc.gov/resource/gb4e-yj24.json'
FBI = 'https://api.usa.gov/crime/fbi/cde/summarized/agency/OHCIP0000/HOM'
FIRST_JAIL_YEAR = 2000
FIRST_MURDER_YEAR = 2010


def number(text: str | None) -> float | None:
    return float(text) if text not in (None, '') else None


def build_jail() -> dict:
    raw = http_get(VERA_CSV, timeout=180)
    text = raw.decode('utf-8-sig') if isinstance(raw, bytes) else raw
    by_year: dict[int, dict] = {}
    for r in csv.DictReader(io.StringIO(text)):
        fips = (r.get('county_fips') or r.get('fips') or '').split('.')[0]
        if fips != COUNTY or int(r['year']) < FIRST_JAIL_YEAR:
            continue
        total = number(r['total_jail_pop'])
        if total is None:
            continue
        black, white = number(r['black_jail_pop_rate']), number(r['white_jail_pop_rate'])
        capacity = number(r['jail_rated_capacity'])
        by_year[int(r['year'])] = {
            'year': int(r['year']),
            'people': round(total),
            'blackRate': None if black is None else round(black),
            'whiteRate': None if white is None else round(white),
            'capacity': None if capacity is None else round(capacity),
        }
    return {'rateBasis': 'per 100,000 residents ages 15 to 64',
            'years': [by_year[y] for y in sorted(by_year)]}


def ntd_years(where: str) -> list[dict]:
    """Trips and hours of service for each whole year. A year needs all 12 months."""
    trips: dict[int, float] = defaultdict(float)
    hours: dict[int, float] = defaultdict(float)
    months: dict[int, set[str]] = defaultdict(set)
    for r in http_get_json(NTD, {'$where': where, '$limit': 50000}):
        year = int(r['date'][:4])
        trips[year] += float(r.get('upt') or 0)
        hours[year] += float(r.get('vrh') or 0)
        months[year].add(r['date'][5:7])
    return [{'year': y, 'trips': round(trips[y]), 'serviceHours': round(hours[y])}
            for y in sorted(trips) if len(months[y]) == 12]


def build_bus() -> dict:
    # MB = bus, SR = streetcar. Demand-response (Access paratransit) is left out.
    # Metro reported the streetcar until the City took it over in 2020.
    streetcar = ntd_years(f"ntd_id in ('{METRO_NTD_ID}', '{CITY_NTD_ID}') AND mode='SR'")
    return {
        'years': ntd_years(f"ntd_id='{METRO_NTD_ID}' AND mode='MB'"),
        'streetcar': [{'year': r['year'], 'trips': r['trips']} for r in streetcar],
    }


def build_overdose() -> dict:
    rows = http_get_json(CDC, {'$where': f"geoid='{COUNTY}' AND intent='Drug_OD'", '$limit': 100})
    years = [{'year': int(r['period']), 'deaths': int(r['count_sup'])} for r in rows if r['period'].isdigit()]
    years.sort(key=lambda r: r['year'])
    return {'years': years, 'early': early_overdoses(years[-1]['year'])}


def early_overdoses(last_final: int) -> dict:
    """
    CDC's early counts, for the time after the last final year. Each row is the
    total for the 12 months ending in that month, so a December row is a calendar
    year. Same death certificates, also by where the person lived. For 2020
    through 2024 they ended up 1% to 4% above the final figures.
    """
    rows = http_get_json(CDC_EARLY, {'$where': f"fips='{COUNTY}'", '$limit': 1000})
    totals = {r['monthendingdate'][:7]: int(r['provisional_drug_overdose'])
              for r in rows if r.get('provisional_drug_overdose')}
    newest = max(totals)
    return {
        'years': [{'year': y, 'deaths': totals[f'{y}-12']}
                  for y in range(last_final + 1, int(newest[:4]) + 1) if f'{y}-12' in totals],
        'last12Months': {'through': newest, 'deaths': totals[newest]},
    }


def last_full_fbi_year() -> int:
    # The FBI shows 0, not a blank, for months nobody has reported yet, so the
    # data cannot say whether a year is finished. It publishes a full year
    # around August of the next one; wait until September.
    year, month = int(today()[:4]), int(today()[5:7])
    return year - 1 if month >= 9 else year - 2


def build_murders() -> dict:
    last = last_full_fbi_year()
    doc = http_get_json(FBI, {'from': f'01-{FIRST_MURDER_YEAR}', 'to': f'12-{last}',
                              'API_KEY': os.environ.get('FBI_API_KEY') or 'DEMO_KEY'})
    counts, rates = doc['offenses']['actuals'], doc['offenses']['rates']

    def yearly(series: dict) -> dict[int, float]:
        out: dict[int, float] = defaultdict(float)
        for month, n in series.items():
            out[int(month[-4:])] += n or 0
        return out

    city = 'Cincinnati Police Department'
    murders, cleared = yearly(counts[f'{city} Offenses']), yearly(counts[f'{city} Clearances'])
    us_murders, us_cleared = yearly(rates['United States Offenses']), yearly(rates['United States Clearances'])
    years = sorted(murders)

    def share(top: dict, bottom: dict, span: range) -> int:
        return round(100 * sum(top[y] for y in span) / sum(bottom[y] for y in span))

    decade, recent = range(2010, 2020), range(2021, last + 1)
    return {
        'years': [{'year': y, 'murders': round(murders[y]), 'cleared': round(cleared[y])} for y in years],
        'periods': [
            {'label': f'{span.start} to {span.stop - 1}', 'city': share(cleared, murders, span),
             'unitedStates': share(us_cleared, us_murders, span)}
            for span in (decade, recent)
        ],
    }


def murders_or_saved() -> dict:
    """Keep the saved figures if the FBI refuses, unless a newer full year should be out."""
    try:
        return build_murders()
    except (urllib.error.URLError, TimeoutError, RuntimeError) as e:
        path = DATA_DIR / 'citywide_trends.json'
        saved = json.loads(path.read_text(encoding='utf-8'))['murders'] if path.exists() else None
        if not saved or saved['years'][-1]['year'] < last_full_fbi_year():
            raise
        print(f'::warning::FBI figures not refreshed ({e}); kept the saved ones, '
              f"through {saved['years'][-1]['year']}", flush=True)
        return saved


def main() -> None:
    doc = {'asOf': today()}
    for name, build in (('jail', build_jail), ('bus', build_bus),
                        ('overdose', build_overdose), ('murders', murders_or_saved)):
        log(f'Building {name}…')
        doc[name] = build()
    write_json(DATA_DIR / 'citywide_trends.json', doc)


if __name__ == '__main__':
    main()
