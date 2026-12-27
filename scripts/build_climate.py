#!/usr/bin/env python3
"""
build_climate.py — The county-wide numbers in the story at #story/climate-haven.

Output: public/data/climate.json
  { "risk":    { "version", "least", "tornadoes", "fields", "counties": [[name, state, ...dollars a person a year]] },
    "years":   [ { "year", "temp", "rain" } ]        yearly average temperature (°F), rain and snow (inches)
    "summer":  { "low", "high" }                    average summer low and high (June to August)
    "ahead":   [ { "place", "days95", "nights70" } ],
    "people":  [ { "year", "population", "births", "abroad", "elsewhere" } ] }   change in the year to July 1:
                births minus deaths, net moves from other countries, net moves from the rest of the U.S.

Sources
  FEMA National Risk Index, counties: how much a hazard can be expected to cost
    in an average year, in buildings, crops and lives. FEMA puts a dollar value
    on a death. We divide by residents, and keep the counties with 500,000 or
    more, because a dollar figure says little next to a county of 5,000.
  NOAA Climate at a Glance, Hamilton County since 1895. This is a county record
    pieced together from many stations. Don't use one station instead: nights at
    the airport in Kentucky look twice as warm as they used to, and nights at
    Lunken look cooler, because instruments and their surroundings changed.
  Fifth National Climate Assessment, Interactive Atlas: the change from 1991-2020
    once the world is 2 °C (3.6 °F) warmer than in the late 1800s.
  Census Bureau population estimates, new each March, which also revise the years before.

    python3 scripts/build_climate.py
"""

from __future__ import annotations

import csv
import io
import sys
import urllib.error
from concurrent.futures import ThreadPoolExecutor

from sna_common import DATA_DIR, http_get, http_get_json, log, today, write_json

OUT_FILE = DATA_DIR / 'climate.json'
FEMA = 'https://services.arcgis.com/XG15cJAlne2vxtgt/arcgis/rest/services/National_Risk_Index_Counties/FeatureServer/0/query'
NOAA = 'https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/county/time-series/OH-061/{}/{}/{}/1895-{}/data.json'
ATLAS = 'https://services3.arcgis.com/0Fs3HcaFfvzXvm7w/arcgis/rest/services/NCA_Atlas_GWL_2C/FeatureServer/0/query'
CENSUS = 'https://www2.census.gov/programs-surveys/popest/datasets/2020-{0}/counties/totals/co-est{0}-alldata.csv'

LEAST = 500_000
HERE = '39061'
OKLAHOMA_CITY = '40109'
# Everything FEMA counts except what the ground does: this is about weather.
NOT_WEATHER = ['ERQK_EALT', 'VLCN_EALT', 'TSUN_EALT']
HAZARDS = {'tornado': 'TRND_EALT', 'heat': 'HWAV_EALT', 'flood': 'IFLD_EALT', 'wildfire': 'WFIR_EALT', 'hurricane': 'HRCN_EALT'}
# The Great Lakes cities usually named as climate havens, and some places people might leave.
AHEAD = {'27137': 'Duluth', '36029': 'Buffalo', '39035': 'Cleveland', '42003': 'Pittsburgh', HERE: 'Cincinnati',
         '37119': 'Charlotte', '47037': 'Nashville', '48201': 'Houston'}


def risk() -> dict:
    fields = ['STCOFIPS', 'COUNTY', 'COUNTYTYPE', 'STATEABBRV', 'POPULATION', 'NRI_VER', 'TRND_EVNTS', 'EAL_VALT', *NOT_WEATHER, *HAZARDS.values()]
    d = http_get_json(FEMA, {'where': f'POPULATION >= {LEAST}', 'outFields': ','.join(fields), 'returnGeometry': 'false', 'f': 'json'})
    rows = [f['attributes'] for f in d.get('features', [])]
    if len(rows) < 120 or d.get('exceededTransferLimit') or not any(r['STCOFIPS'] == HERE for r in rows):
        raise RuntimeError(f'FEMA returned {len(rows)} large counties')
    here, plains = (next(r for r in rows if r['STCOFIPS'] == f) for f in (HERE, OKLAHOMA_CITY))
    for r in rows:
        r['weather'] = r['EAL_VALT'] - sum(r[f] or 0 for f in NOT_WEATHER)

    def named(r: dict) -> str:
        """"Harris County", but "Baltimore city" and "District of Columbia"."""
        kind = r['COUNTYTYPE'] or ''
        return r['COUNTY'] if kind in r['COUNTY'] or kind == 'District' else f"{r['COUNTY']} {'city' if kind == 'City' else kind}"

    return {
        'version': here['NRI_VER'], 'least': LEAST,
        # Tornadoes recorded in the county itself: strong ones since 1950, weaker ones since 1986. Not
        # TRND_AFREQ, which reads like tornadoes a year but spreads each one over everything within 50 miles.
        'tornadoes': {'here': here['TRND_EVNTS'], 'oklahomaCity': plains['TRND_EVNTS']},
        'fields': ['county', 'state', 'weather', *HAZARDS],
        'counties': [[named(r), r['STATEABBRV'], *(round((r[f] or 0) / r['POPULATION'], 2) for f in ('weather', *HAZARDS.values()))]
                     for r in sorted(rows, key=lambda r: r['weather'] / r['POPULATION'])],
    }


def series(what: tuple[str, int, int]) -> dict[int, float]:
    d = http_get_json(NOAA.format(*what, today()[:4]))
    out = {int(k[:4]): float(v['value']) for k, v in d['data'].items()}
    return {y: v for y, v in out.items() if v > -90}


def average(of: dict[int, float], a: int, b: int) -> float:
    return round(sum(of[y] for y in range(a, b + 1)) / (b - a + 1), 1)


def ahead() -> list[dict]:
    fields = 'FIPS,tmax_days_ge_95f_GWL2,tmin_days_ge_70f_GWL2'
    where = 'FIPS IN ({})'.format(','.join(f"'{f}'" for f in AHEAD))
    rows = {f['attributes']['FIPS']: f['attributes'] for f in
            http_get_json(ATLAS, {'where': where, 'outFields': fields, 'returnGeometry': 'false', 'f': 'json'})['features']}
    if set(rows) != set(AHEAD):
        raise RuntimeError(f'the Atlas left out {set(AHEAD) - set(rows)}')
    return [{'place': name, 'days95': round(rows[f]['tmax_days_ge_95f_GWL2'], 1), 'nights70': round(rows[f]['tmin_days_ge_70f_GWL2'], 1)}
            for f, name in AHEAD.items()]


def people() -> list[dict]:
    """Full years only: the first estimate, for 2020, covers three months."""
    newest = int(today()[:4])
    for last in range(newest, newest - 3, -1):
        try:
            raw = http_get(CENSUS.format(last))
            break
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise
    else:
        raise RuntimeError('no population estimates found')
    r = next(r for r in csv.DictReader(io.StringIO(raw.decode('latin-1'))) if r['STATE'] + r['COUNTY'] == HERE)
    return [{'year': y, 'population': int(r[f'POPESTIMATE{y}']), 'births': int(r[f'NATURALCHG{y}']),
             'abroad': int(r[f'INTERNATIONALMIG{y}']), 'elsewhere': int(r[f'DOMESTICMIG{y}'])} for y in range(2021, last + 1)]


def main() -> int:
    with ThreadPoolExecutor(7) as pool:
        r, a, p = pool.submit(risk), pool.submit(ahead), pool.submit(people)
        temp, rain, low, high = pool.map(series, [('tavg', 12, 12), ('pcp', 12, 12), ('tmin', 3, 8), ('tmax', 3, 8)])
        risks, coming, moved = r.result(), a.result(), p.result()
    years = sorted(set(temp) & set(rain))
    last = years[-1]
    if years != list(range(1895, last + 1)):
        raise RuntimeError('NOAA left out a year')
    write_json(OUT_FILE, {
        'generatedAt': today(), 'risk': risks,
        'years': [{'year': y, 'temp': temp[y], 'rain': rain[y]} for y in years],
        'summer': {'low': {'before': average(low, 1971, 2000), 'lately': average(low, last - 8, last), 'thirties': average(low, 1931, 1960)},
                   'high': {'before': average(high, 1971, 2000), 'lately': average(high, last - 8, last), 'thirties': average(high, 1931, 1960)}},
        'ahead': coming, 'people': moved,
    }, indent=None)
    log(f'✓ {OUT_FILE.name}: {len(risks["counties"])} counties, {years[0]}–{last}, {len(coming)} projections')
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as e:
        log(f'✗ build_climate: {e}')
        sys.exit(1)
