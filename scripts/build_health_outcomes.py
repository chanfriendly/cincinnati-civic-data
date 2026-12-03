#!/usr/bin/env python3
"""
build_health_outcomes.py — Neighborhood health estimates from CDC PLACES.

Generates: public/data/neighborhood_health_outcomes.json

Source: CDC PLACES: Local Data for Better Health, Census Tract Data
  API: https://data.cdc.gov/resource/{PLACES_DATASET}.json (2025 release, 2020 tracts)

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
OUT_FILE = DATA_DIR / 'neighborhood_health_outcomes.json'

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


def fetch_places() -> list[dict]:
    rows: list[dict] = []
    offset, limit = 0, 50000
    while True:
        batch = http_get_json(PLACES_URL, {
            'countyfips': '39061',
            'datavaluetypeid': 'CrdPrv',
            '$select': 'locationname,measureid,data_value,year',
            '$limit': limit,
            '$offset': offset,
            '$order': 'locationname,measureid',
        })
        rows.extend(batch)
        if len(batch) < limit:
            return rows
        offset += limit


def main() -> None:
    log('→ Fetching CDC PLACES tract estimates for Hamilton County…')
    rows = fetch_places()
    log(f'  {len(rows):,} rows')

    by_measure: dict[str, dict[str, float]] = defaultdict(dict)
    years: dict[str, set[str]] = defaultdict(set)
    for r in rows:
        field = MEASURE_MAP.get(str(r.get('measureid', '')).upper())
        if not field or r.get('data_value') in (None, ''):
            continue
        by_measure[field][str(r['locationname'])] = float(r['data_value'])
        if r.get('year'):
            years[field].add(str(r['year']))

    xw = Crosswalk('2020')
    out: dict[str, dict] = {}
    for field, tract_values in by_measure.items():
        for key, agg in xw.population_weighted_mean(tract_values).items():
            rec = out.setdefault(key, {'name': xw.neighborhood_name(key)})
            rec[field] = round_or_none(agg['value'], 1)
            rec['tractCount'] = max(rec.get('tractCount', 0), agg['tracts'])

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
