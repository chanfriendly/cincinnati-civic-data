#!/usr/bin/env python3
"""
build_hud.py — Pre-compute HUD subsidized housing inventory by Cincinnati neighborhood.

Generates: public/data/hud_affordable_housing.json
Format:    { "<stripped_neighborhood_key>": { NeighborhoodHUDStats }, ... }

Run locally before deploying:
    python3 scripts/build_hud.py

── Data Source ───────────────────────────────────────────────────────────────

HUD Multifamily Properties - Assisted (ArcGIS FeatureServer)
  URL: https://services.arcgis.com/VTyQ9soqVukalItT/arcgis/rest/services/
            Multifamily_Properties_Assisted/FeatureServer/0/query
  Auth: None (fully public ArcGIS REST API)
  Fields: see FIELDS below. EXPIRATION_DATE1 is the contract's end date, written
  like 31-JUL-27. (Until December 2026 this script could not read that format and
  silently reported that no contract anywhere was ending.)

`expiringProperties` lists contracts ending within five years where the owner
could leave the program (see ROUTINE_RENEWAL for the ones left out).

── Neighborhood matching ─────────────────────────────────────────────────────

Properties are matched to Cincinnati neighborhoods by point-in-polygon against
the official SNA boundaries (public/data/sna_boundaries.geojson, built by
build_crosswalk.py). Properties outside every neighborhood are outside the city
and are dropped. (This replaced a nearest-centroid shortcut that could assign
suburban properties to city neighborhoods.)

── Output format ─────────────────────────────────────────────────────────────

{
  "overtherine": {
    "name": "Over-the-Rhine",
    "totalAssistedUnits": 312,
    "propertyCount": 8,
    "byProgram": { "Section 8 New Construction": 180, "Public Housing": 132 },
    "expiringProperties": [
      { "name": "OTR Towers", "address": "...", "units": 48, "program": "LMSA", "contractEnd": "2027-06-30" }
    ],
    "asOf": "2026-04-03"
  },
  ...
}
"""

import json
import math
import re
import sys
import urllib.request
import urllib.parse
from datetime import date, datetime
from pathlib import Path
from typing import Optional

# ── Paths ─────────────────────────────────────────────────────────────────────

SCRIPT_DIR = Path(__file__).parent
ROOT_DIR   = SCRIPT_DIR.parent
OUT_FILE   = ROOT_DIR / 'public' / 'data' / 'hud_affordable_housing.json'

# ── Cincinnati bounding box (WGS84) ──────────────────────────────────────────

# Broad box covering all of Hamilton County / greater Cincinnati area
# so we catch suburban neighborhoods that are still SNA-mapped
BBOX = {
    'xmin': -84.82,
    'ymin': 38.98,
    'xmax': -84.25,
    'ymax': 39.35,
}

# ── HUD ArcGIS endpoint ───────────────────────────────────────────────────────

HUD_FS_URL = (
    'https://services.arcgis.com/VTyQ9soqVukalItT/arcgis/rest/services'
    '/Multifamily_Properties_Assisted/FeatureServer/0/query'
)

# Fields to fetch — some may be null depending on property type
FIELDS = ','.join([
    'PROPERTY_NAME_TEXT',
    'ADDRESS_LINE1_TEXT',
    'STD_CITY',
    'STD_ST',
    'STD_ZIP5',
    'TOTAL_ASSISTED_UNIT_COUNT',
    'TOTAL_UNIT_COUNT',
    'PROGRAM_TYPE1',
    'PROGRAM_TYPE2',
    'EXPIRATION_DATE1',
    'EXPIRATION_DATE2',
    'MGMT_AGENT_ORG_NAME',
    'LAT',
    'LON',
])

# ── SNA neighborhood centroids ────────────────────────────────────────────────
# Same list used by build_parks.py and build_racial_equity.py

from sna_common import find_sna, load_snas  # noqa: E402

SNAS = load_snas()


# Buildings run by HUD contract types whose end date is routine. Section 202/811
# contracts (PRAC) are all renewed on five-year cycles (HUD Notice H 2022-05), so
# every one of them "ends within five years"; RAD contracts must be renewed. With
# the other Section 8 contracts the owner can leave when the contract ends.
ROUTINE_RENEWAL = ('PRAC', '811', 'RAD')


def get_field(attrs: dict, *keys: str, default=None):
    """Return first non-null value from a list of candidate field names."""
    for k in keys:
        v = attrs.get(k)
        if v is not None and v != '' and v != 'null':
            return v
    return default


def parse_expiry(val) -> Optional[str]:
    """Normalize various date formats to YYYY-MM-DD, or None."""
    if not val:
        return None
    s = str(val).strip()
    # Epoch milliseconds (ArcGIS returns these for date fields)
    if s.isdigit() and len(s) > 8:
        try:
            dt = datetime.utcfromtimestamp(int(s) / 1000)
            return dt.strftime('%Y-%m-%d')
        except Exception:
            return None
    # HUD's own format is 31-JUL-27; the others are here in case it changes again.
    for text, fmt in ((s, '%d-%b-%y'), (s[:10], '%Y-%m-%d'), (s[:10], '%m/%d/%Y'), (s[:10], '%Y/%m/%d')):
        try:
            return datetime.strptime(text, fmt).strftime('%Y-%m-%d')
        except ValueError:
            continue
    raise ValueError(f'HUD contract date in a format this script does not know: {s!r}')


def fetch_hud_properties() -> list[dict]:
    """Query HUD FeatureServer for all properties within the Cincinnati bounding box."""
    params = urllib.parse.urlencode({
        'where': "STD_ST='OH'",
        'geometry': f"{BBOX['xmin']},{BBOX['ymin']},{BBOX['xmax']},{BBOX['ymax']}",
        'geometryType': 'esriGeometryEnvelope',
        'spatialRel': 'esriSpatialRelIntersects',
        'inSR': '4326',
        'outFields': FIELDS,
        'returnGeometry': 'true',
        'outSR': '4326',
        'f': 'json',
        'resultRecordCount': 1000,
    })
    url = f'{HUD_FS_URL}?{params}'
    print(f'Fetching HUD data...\n  {url[:120]}...')

    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.loads(resp.read())

    if 'error' in data:
        raise RuntimeError(f"ArcGIS error: {data['error']}")

    features = data.get('features', [])
    print(f'  → {len(features)} features returned')
    return features


# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    today = date.today().isoformat()
    five_years = date.today().replace(year=date.today().year + 5).isoformat()

    try:
        features = fetch_hud_properties()
    except Exception as e:
        print(f'ERROR fetching HUD data: {e}', file=sys.stderr)
        sys.exit(1)

    # Accumulate per-neighborhood
    # Structure: { stripped_key: { name, units, programs, expiring } }
    nbh_map: dict[str, dict] = {}

    skipped = 0
    outside = 0
    for feat in features:
        attrs = feat.get('attributes', {})
        geom  = feat.get('geometry', {})

        # Extract lat/lon — prefer attribute fields, fall back to geometry
        lat = get_field(attrs, 'LAT') or (geom.get('y') if geom else None)
        lon = get_field(attrs, 'LON') or (geom.get('x') if geom else None)
        if lat is None or lon is None:
            skipped += 1
            continue
        lat, lon = float(lat), float(lon)

        # Point-in-polygon against the official SNA boundaries. Properties
        # outside every neighborhood are outside the city and are skipped.
        sna = find_sna(SNAS, lon, lat)
        if sna is None:
            outside += 1
            continue
        nbh_name = sna.name
        key = sna.key

        # Extract fields
        assisted_units = int(get_field(attrs, 'TOTAL_ASSISTED_UNIT_COUNT', default=0) or 0)
        total_units    = int(get_field(attrs, 'TOTAL_UNIT_COUNT', default=0) or 0)
        prop_name      = get_field(attrs, 'PROPERTY_NAME_TEXT', default='Unknown Property')
        address        = get_field(attrs, 'ADDRESS_LINE1_TEXT', default='')
        program        = get_field(attrs, 'PROGRAM_TYPE1', 'PROGRAM_TYPE2', default='HUD Assisted')
        expiry_raw     = get_field(attrs, 'EXPIRATION_DATE1', 'EXPIRATION_DATE2')
        expiry         = parse_expiry(expiry_raw)

        if key not in nbh_map:
            nbh_map[key] = {
                'name': nbh_name,
                'totalAssistedUnits': 0,
                'propertyCount': 0,
                'byProgram': {},
                'expiringProperties': [],
                'asOf': today,
            }

        entry = nbh_map[key]
        entry['totalAssistedUnits'] += assisted_units
        entry['propertyCount'] += 1

        # Program type aggregation
        prog_label = str(program).strip() or 'HUD Assisted'
        entry['byProgram'][prog_label] = entry['byProgram'].get(prog_label, 0) + assisted_units

        # Contracts ending within 5 years, where the owner could leave the program
        if (expiry and today <= expiry <= five_years and assisted_units > 0
                and not prog_label.startswith(ROUTINE_RENEWAL)):
            entry['expiringProperties'].append({
                'name': str(prop_name),
                'address': str(address),
                'units': assisted_units,
                'program': prog_label,
                'contractEnd': expiry,
            })

    if skipped:
        print(f'  ({skipped} features skipped — no geometry)')
    print(f'  ({outside} properties outside Cincinnati skipped)')

    # Sort expiring properties by date ascending
    for entry in nbh_map.values():
        entry['expiringProperties'].sort(key=lambda x: x['contractEnd'])

    print(f'\nResults: {len(nbh_map)} neighborhoods with HUD-assisted housing')
    for key, entry in sorted(nbh_map.items(), key=lambda x: -x[1]['totalAssistedUnits'])[:10]:
        print(f'  {entry["name"]}: {entry["totalAssistedUnits"]} units across {entry["propertyCount"]} properties')

    # Write output
    OUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT_FILE, 'w') as f:
        json.dump(nbh_map, f, indent=2)
    print(f'\nWrote {OUT_FILE}')


if __name__ == '__main__':
    main()
