#!/usr/bin/env python3
"""
build_health_outcomes.py — Neighborhood health estimates from CDC PLACES.

Generates: public/data/neighborhood_health_outcomes.json
           public/data/city_health_outcomes.json   CDC's own figures for Cincinnati

Source: CDC PLACES: Local Data for Better Health, Census Tract Data and Place Data
  API: https://data.cdc.gov/resource/{PLACES_DATASET}.json (2025 release, 2020 tracts)

When CDC publishes a new release, change PLACES_DATASET and PLACES_CITY_DATASET
together: a city figure from one release next to tract figures from another would
not be a fair comparison.

What PLACES is (and is not)
---------------------------
PLACES values are *model-based estimates*: CDC combines the Behavioral Risk
Factor Surveillance System survey with Census demographics to predict how
common each condition is in every tract. They are not counts of diagnoses in
a neighborhood. The site labels them "modeled estimates" for that reason.

Method
------
Tract estimates (crude prevalence, %) are averaged over each neighborhood's
residents using the 2020 census-block population crosswalk
(scripts/build_crosswalk.py). Tracts outside the city are excluded.

`range90` gives [low, high] for every measure. CDC
publishes 95% limits for each tract; the script averages their half-widths the
same way as the estimates (which assumes the tracts' errors move together, the
cautious choice for one model) and scales them to 90% to match the Census ranges.

Run:
    python3 scripts/build_health_outcomes.py
"""

from __future__ import annotations

import sys
from collections import defaultdict

from sna_common import (
    DATA_DIR, Crosswalk, http_get_json, log, round_or_none, today, write_json,
)

PLACES_DATASET = 'cwsq-ngmh'  # PLACES Census Tract Data, 2025 release
PLACES_URL = f'https://data.cdc.gov/resource/{PLACES_DATASET}.json'
PLACES_CITY_DATASET = 'eav7-hnsx'  # PLACES Place Data, 2025 release
CINCINNATI = '3915000'
OUT_FILE = DATA_DIR / 'neighborhood_health_outcomes.json'
CITY_FILE = DATA_DIR / 'city_health_outcomes.json'

MEASURE_MAP = {
    'DIABETES':   'diabetes',
    'OBESITY':    'obesity',
    'BPHIGH':     'highBloodPressure',
    'DEPRESSION': 'depression',
    'MHLTH':      'mentalHealthDistress',
    'CSMOKING':   'smoking',
    'LPA':        'physicalInactivity',
    'DENTAL':     'dentalVisit',      # share of adults WHO VISITED a dentist (not "no visit")
    'ACCESS2':    'noHealthInsurance',
    'CHECKUP':    'annualCheckup',
    'SLEEP':      'shortSleep',
    'CHD':        'heartDisease',
    'STROKE':     'stroke',
    'COPD':       'copd',
    'COGNITION':  'cognitiveDisability',
    'DISABILITY': 'anyDisability',
    'MOBILITY':   'mobilityDisability',
    'SELFCARE':   'selfCareDisability',
    'INDEPLIVE':  'independentLivingDisability',
    'LONELINESS': 'loneliness',
    'EMOTIONSPT': 'lackSocialSupport',
    'GHLTH':      'poorSelfRatedHealth',
    'ARTHRITIS':  'arthritis',
    'TEETHLOST':  'allTeethLost',
}

Z90_OVER_Z95 = 1.645 / 1.960


def fetch_places() -> list[dict]:
    rows: list[dict] = []
    offset, limit = 0, 50000
    while True:
        batch = http_get_json(PLACES_URL, {
            'countyfips': '39061',
            'datavaluetypeid': 'CrdPrv',
            '$select': 'locationname,measureid,data_value,low_confidence_limit,high_confidence_limit,year',
            '$limit': limit,
            '$offset': offset,
            '$order': 'locationname,measureid',
        })
        rows.extend(batch)
        if len(batch) < limit:
            return rows
        offset += limit


def fetch_city() -> dict:
    rows = http_get_json(f'https://data.cdc.gov/resource/{PLACES_CITY_DATASET}.json', {
        'locationid': CINCINNATI,
        'datavaluetypeid': 'CrdPrv',
        '$select': 'measureid,data_value,low_confidence_limit,high_confidence_limit,year',
        '$limit': 200,
    })
    values, ranges, years = {}, {}, set()
    for r in rows:
        field = MEASURE_MAP.get(str(r.get('measureid', '')).upper())
        if not field or r.get('data_value') in (None, ''):
            continue
        v = float(r['data_value'])
        values[field] = v
        years.add(str(r.get('year', '')))
        if r.get('low_confidence_limit') and r.get('high_confidence_limit'):
            low, high = float(r['low_confidence_limit']), float(r['high_confidence_limit'])
            ranges[field] = [round(v - (v - low) * Z90_OVER_Z95, 1), round(v + (high - v) * Z90_OVER_Z95, 1)]
    missing = sorted(set(MEASURE_MAP.values()) - set(values))
    if missing:
        raise RuntimeError(f'CDC published no Cincinnati figure for: {", ".join(missing)}')
    return {
        'name': 'Cincinnati',
        'values': dict(sorted(values.items())),
        'range90': dict(sorted(ranges.items())),
        'dataYears': sorted(years),
        'estimateType': 'model-based (CDC PLACES, place level)',
        'asOf': today(),
    }


def main() -> None:
    log('→ Fetching CDC PLACES estimates for the city…')
    write_json(CITY_FILE, fetch_city())

    log('→ Fetching CDC PLACES tract estimates for Hamilton County…')
    rows = fetch_places()
    log(f'  {len(rows):,} rows')

    by_measure: dict[str, dict[str, float]] = defaultdict(dict)
    half_width: dict[str, dict[str, float]] = defaultdict(dict)
    years: dict[str, set[str]] = defaultdict(set)
    for r in rows:
        field = MEASURE_MAP.get(str(r.get('measureid', '')).upper())
        if not field or r.get('data_value') in (None, ''):
            continue
        by_measure[field][str(r['locationname'])] = float(r['data_value'])
        if r.get('low_confidence_limit') and r.get('high_confidence_limit'):
            half_width[field][str(r['locationname'])] = (
                (float(r['high_confidence_limit']) - float(r['low_confidence_limit'])) / 2 * Z90_OVER_Z95)
        if r.get('year'):
            years[field].add(str(r['year']))

    xw = Crosswalk('2020')
    out: dict[str, dict] = {}
    for field, tract_values in by_measure.items():
        for key, agg in xw.population_weighted_mean(tract_values).items():
            rec = out.setdefault(key, {'name': xw.neighborhood_name(key)})
            rec[field] = round_or_none(agg['value'], 1)
            rec['tractCount'] = max(rec.get('tractCount', 0), agg['tracts'])
        for key, agg in xw.population_weighted_mean(half_width.get(field, {})).items():
            v = out[key][field]
            out[key].setdefault('range90', {})[field] = [round(v - agg['value'], 1), round(v + agg['value'], 1)]

    data_years = sorted({y for ys in years.values() for y in ys})
    stamp = today()
    for rec in out.values():
        rec['dataYear'] = data_years[-1] if data_years else ''
        rec['dataYears'] = data_years
        rec['estimateType'] = 'model-based (CDC PLACES)'
        rec['asOf'] = stamp

    ordered = {k: out[k] for k in sorted(out)}
    write_json(OUT_FILE, ordered)
    log(f'✓ Wrote {len(ordered)} neighborhoods → {OUT_FILE.name} (data years {data_years})')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
