#!/usr/bin/env python3
"""
build_ejscreen.py — Neighborhood air-toxics indicators from EPA AirToxScreen.

Output: public/data/neighborhood_ejscreen.json
(File name kept for compatibility; EPA's EJScreen tool itself went offline in
February 2025. These values come from AirToxScreen, which EJScreen used.)

Source: EPA AirToxScreen 2019, served from EPA's ArcGIS Online organization:
  https://services.arcgis.com/cJ9YHowT8TU7DUyn/arcgis/rest/services/
    Cancer_risk_per_million_due_to_cumulative_air_toxics/FeatureServer/0
  Fields: GEOID10 (2010 tract), TOTAL_RISK (lifetime cancer risk per million
  from all modeled air toxics), AC_DIESEL_PM (µg/m³), RESPIRATORY_HI.

AirToxScreen values are modeled estimates of outdoor air concentrations and
the associated risk, not measurements.

Newer data exists. EPA has published AirToxScreen 2020 (checked December 2026:
the same ArcGIS organization serves Cancer_Risk_2020/FeatureServer/0, at
census-block level, with total cancer risk and per-pollutant risk but no diesel
PM concentration or respiratory hazard index). Moving to it is a method change,
not a URL change: blocks instead of 2010 tracts, and the diesel and respiratory
figures would need their own 2020 source so all three describe the same year.

Method: tract values averaged over each neighborhood's residents with the 2010
census-block population crosswalk (scripts/build_crosswalk.py).

Usage:
  python3 scripts/build_ejscreen.py
"""

from __future__ import annotations

import sys

from sna_common import (
    DATA_DIR, Crosswalk, http_get_json, log, round_or_none, today, write_json,
)

OUTPUT_PATH = DATA_DIR / 'neighborhood_ejscreen.json'
AIRTOX_URL = (
    'https://services.arcgis.com/cJ9YHowT8TU7DUyn/arcgis/rest/services'
    '/Cancer_risk_per_million_due_to_cumulative_air_toxics/FeatureServer/0/query'
)


def main() -> None:
    log('→ Fetching EPA AirToxScreen 2019 tracts for Hamilton County…')
    data = http_get_json(AIRTOX_URL, {
        'where': "FIPS='39061'",
        'outFields': 'GEOID10,TOTAL_RISK,AC_DIESEL_PM,RESPIRATORY_HI',
        'returnGeometry': 'false',
        'resultRecordCount': 2000,
        'f': 'json',
    })
    if 'error' in data:
        raise RuntimeError(f"ArcGIS error: {data['error']}")
    tracts = [f['attributes'] for f in data.get('features', [])]
    log(f'  {len(tracts)} tracts')

    fields = {'ejIndex': 'TOTAL_RISK', 'dieselPm': 'AC_DIESEL_PM',
              'respiratoryHI': 'RESPIRATORY_HI'}
    xw = Crosswalk('2010')
    out: dict[str, dict] = {}
    for out_field, src in fields.items():
        values = {str(t['GEOID10']): t[src] for t in tracts if t.get(src) is not None}
        for key, agg in xw.population_weighted_mean(values).items():
            rec = out.setdefault(key, {'name': xw.neighborhood_name(key)})
            rec[out_field] = round_or_none(agg['value'], 4)
            rec['tractCount'] = max(rec.get('tractCount', 0), agg['tracts'])

    stamp = today()
    for key, rec in out.items():
        rec['pop'] = int(xw.neighborhood_population(key))
        rec['source'] = 'airtoxscreen_2019'
        rec['dataYear'] = '2019'
        rec['asOf'] = stamp

    ordered = {k: out[k] for k in sorted(out)}
    write_json(OUTPUT_PATH, ordered)
    ranked = sorted(ordered.values(), key=lambda r: r.get('ejIndex') or 0)
    log(f"✓ Wrote {len(ordered)} neighborhoods; risk range "
        f"{ranked[0]['ejIndex']} ({ranked[0]['name']}) … "
        f"{ranked[-1]['ejIndex']} ({ranked[-1]['name']}) per million")


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
