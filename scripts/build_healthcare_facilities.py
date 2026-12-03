#!/usr/bin/env python3
"""
build_healthcare_facilities.py — Health care locations in and near Cincinnati.

Output: public/data/healthcare_facilities.json — a list of
  { name, type, category, address, phone, website, lat, lon, source, fqhc,
    neighborhood (key of the City neighborhood it sits in, or null) }

Types: hospital, urgent_care, fqhc, school_health, clinic, dentist, pharmacy,
       mental_health

Sources
-------
1. HRSA — Health Center Service Delivery and Look-Alike Sites (official CSV,
   updated by HRSA daily). These are community health centers: they see
   patients regardless of insurance and charge on a sliding fee scale, which
   is why the site marks them separately. Active, non-mobile, non-
   administrative sites only. Sites in a school become `school_health`
   (they mainly serve students); sites inside shelters, jails or other
   programs that serve only their own residents are left out, because
   listing them as "nearest health center" would send people to a door
   they cannot use.
     https://data.hrsa.gov/data/download → "Health Center Service Delivery
     and Look-Alike Sites"
2. OpenStreetMap (Overpass API) — hospitals, clinics, doctors, dentists,
   pharmacies, and counselling / psychotherapy offices. OSM is volunteer-
   mapped: coverage is uneven and listings can be out of date, so the site
   tells people to call ahead.

What an earlier version got wrong
---------------------------------
* It asked OSM for every `amenity=social_facility` and labelled anything it
  could not classify a "Health Clinic", so food pantries, child-care
  centers, youth clubs, shelters, apartment buildings and senior-living
  communities showed up as clinics.
* Its HRSA query pointed at an ArcGIS service that no longer exists and
  failed quietly, so no community health center was ever flagged — not even
  the Health Department's own health centers.
* Its SAMHSA endpoint returned nothing. Treatment locations are left to
  FindTreatment.gov, which the site links to instead.
This version fails (and leaves the old file alone) when either source
returns nothing.

Run (needs network access to data.hrsa.gov and overpass-api.de):
    python3 scripts/build_healthcare_facilities.py
"""

from __future__ import annotations

import csv
import io
import json
import math
import re
import sys
import urllib.parse

from sna_common import DATA_DIR, http_get, load_snas, find_sna, log, write_json

OUT_FILE = DATA_DIR / 'healthcare_facilities.json'

# City of Cincinnati plus about two miles on every side (WGS84)
BBOX = {'south': 39.02, 'west': -84.75, 'north': 39.25, 'east': -84.33}

CATEGORY_LABELS = {
    'hospital':      'Hospital',
    'urgent_care':   'Urgent care',
    'fqhc':          'Community health center (sliding fee)',
    'school_health': 'School-based health center (mainly for students)',
    'clinic':        "Clinic or doctor's office",
    'dentist':       'Dental',
    'pharmacy':      'Pharmacy',
    'mental_health': 'Counseling / mental health',
}

# ── Source 1: HRSA health center sites ────────────────────────────────────────

HRSA_CSV = ('https://data.hrsa.gov/DataDownload/DD_Files/'
            'Health_Center_Service_Delivery_and_LookAlike_Sites.csv')


def _col(header: list[str], *needles: str, avoid: tuple[str, ...] = ()) -> str:
    """The first column whose name contains every needle and none of `avoid` (case-insensitive)."""
    for name in header:
        low = name.lower()
        if all(n in low for n in needles) and not any(a in low for a in avoid):
            return name
    raise RuntimeError(f'HRSA CSV has no column matching {needles}; columns: {header}')


def _text_col(header: list[str], *needles: str) -> str:
    """The text column for a coded field.

    HRSA publishes several fields twice: '… Identification Number' (a code)
    and '… Description' (the words). Reading the code column by mistake
    silently misclassifies every site, so prefer the description and never
    take an identifier.
    """
    try:
        return _col(header, *needles, 'desc')
    except RuntimeError:
        return _col(header, *needles, avoid=('identification', 'number', ' code', ' id'))


# HRSA "location setting" values for sites that see the general public. In
# this file the setting says where a site sits ("Freestanding", "Co-located
# with School", "Unknown"); school sites are classified separately below.
GENERAL_SETTINGS = ('freestanding', 'unknown', 'hospital', 'all other clinic')
# Sites inside a shelter, jail or residential program serve only the people
# who live there, so they are not listed as places anyone can walk in.
RESIDENTS_ONLY_NAME = re.compile(
    r'\b(shelter|shelterhouse|drop inn|jail|detention|justice center|juvenile|'
    r'corrections?|correctional|residential|halfway|bethany house|gloria\'s place|'
    r'first step home|respite|ywca)\b', re.IGNORECASE)
# HRSA also lists programs that are not a clinic someone can visit: mobile
# vans (their listed address is the program's base) and enrollment desks.
NOT_A_CLINIC_NAME = re.compile(r'\b(mobile|enabling serv\w*)\b', re.IGNORECASE)
SCHOOL_NAME = re.compile(
    r'\b(elementary|middle school|high school|school|academy|learning center|'
    r'sbhc|sbh|ece center|paideia|school district)\b', re.IGNORECASE)


def in_bbox(lat: float, lon: float) -> bool:
    return BBOX['south'] <= lat <= BBOX['north'] and BBOX['west'] <= lon <= BBOX['east']


def fetch_hrsa() -> list[dict]:
    log('→ Downloading HRSA health center sites…')
    text = http_get(HRSA_CSV, timeout=180).decode('utf-8-sig', 'replace')
    reader = csv.DictReader(io.StringIO(text))
    header = reader.fieldnames or []
    c_name = _col(header, 'site name')
    c_addr = _col(header, 'site address')
    c_city = _col(header, 'site city')
    c_state = _col(header, 'site state abbreviation')
    c_zip = _col(header, 'site postal code')
    c_phone = _col(header, 'site telephone')
    c_web = _col(header, 'site web')
    c_status = _col(header, 'site status')
    c_setting = _text_col(header, 'location setting')
    c_loc_type = _text_col(header, 'location type')
    log(f'  columns used: setting = {c_setting!r}; location type = {c_loc_type!r}')
    c_x = _col(header, 'x coordinate')
    c_y = _col(header, 'y coordinate')

    out: list[dict] = []
    settings: dict[str, int] = {}
    skipped: dict[str, int] = {}
    for row in reader:
        if row.get(c_state) not in ('OH', 'KY'):
            continue
        if (row.get(c_status) or '').strip().lower() != 'active':
            continue
        setting_raw = (row.get(c_setting) or '').strip()
        setting = setting_raw.lower()
        loc_type = (row.get(c_loc_type) or '').lower()
        if 'mobile' in setting or 'mobile' in loc_type or loc_type.strip() == 'administrative':
            continue
        try:
            lon, lat = float(row[c_x]), float(row[c_y])
        except (TypeError, ValueError, KeyError):
            continue
        if not in_bbox(lat, lon):
            continue
        name = (row.get(c_name) or '').strip()
        settings[setting_raw or '(blank)'] = settings.get(setting_raw or '(blank)', 0) + 1
        if 'school' in setting or SCHOOL_NAME.search(name):
            kind = 'school_health'
        elif RESIDENTS_ONLY_NAME.search(name):
            skipped[f'residents-only site: {name}'] = 1
            continue
        elif NOT_A_CLINIC_NAME.search(name):
            skipped[f'not a clinic: {name}'] = 1
            continue
        elif not setting or any(g in setting for g in GENERAL_SETTINGS):
            kind = 'fqhc'
        else:
            skipped[setting_raw] = skipped.get(setting_raw, 0) + 1
            continue
        out.append({
            'name': name,
            'type': kind,
            'category': CATEGORY_LABELS[kind],
            'address': ', '.join(p for p in (
                (row.get(c_addr) or '').strip(), (row.get(c_city) or '').strip(),
                f"{row.get(c_state) or ''} {(row.get(c_zip) or '')[:5]}".strip(),
            ) if p) or None,
            'phone': (row.get(c_phone) or '').strip() or None,
            'website': (row.get(c_web) or '').strip() or None,
            'lat': round(lat, 6),
            'lon': round(lon, 6),
            'source': 'hrsa',
            'fqhc': kind == 'fqhc',
        })
    log(f'  settings in the area: {settings}')
    coded = [k for k in settings if k != '(blank)']
    if coded and all(k.isdigit() for k in coded):
        raise RuntimeError(f'HRSA column {c_setting!r} holds numeric codes, not setting names; '
                           f'columns with "setting" or "type": '
                           f'{[h for h in header if "setting" in h.lower() or "type" in h.lower()]}')
    log(f'  left out (serve only their own residents): {skipped}')
    for f in sorted(out, key=lambda f: (f['type'], f['name'])):
        log(f"    {f['type']:13s} {f['name']} — {f['address']}")
    log(f'  {len(out)} active health center sites kept '
        f'({sum(1 for f in out if f["fqhc"])} open to the public, '
        f'{sum(1 for f in out if f["type"] == "school_health")} school-based)')
    return out


# ── Source 2: OpenStreetMap ───────────────────────────────────────────────────

OVERPASS_URL = 'https://overpass-api.de/api/interpreter'

AMENITY = {
    'hospital': 'hospital', 'clinic': 'clinic', 'doctors': 'clinic',
    'dentist': 'dentist', 'pharmacy': 'pharmacy',
}
HEALTHCARE = {
    'hospital': 'hospital', 'clinic': 'clinic', 'doctor': 'clinic',
    'centre': 'clinic', 'dentist': 'dentist', 'pharmacy': 'pharmacy',
    'counselling': 'mental_health', 'psychotherapist': 'mental_health',
}

# Names that are not places a resident would go for care, or that OSM
# commonly mis-tags. Checked after classification as a safety net.
EXCLUDED_NAMES = re.compile(
    r'\b(veterinar\w*|vet clinic|pet|animal|optical|eyecare|eye care|vision|lasik|'
    r'dermatolog\w*|cosmetic|plastic surgery|laser|med ?spa|spa|massage|chiropract\w*|'
    r'acupuncture|holistic|hair|nail|beauty|tattoo|physical therapy|physiotherapy|'
    r'athletico|lab|labs|laboratory|testing center|food pantry|food bank|pantry|'
    r'child ?care|daycare|day care|boys ?& ?girls|apartments?|flats|senior living|'
    r'assisted living|memory care|nursing home|retirement|hearing aid|sleep center)\b',
    re.IGNORECASE,
)


def overpass_query() -> str:
    b = f"{BBOX['south']},{BBOX['west']},{BBOX['north']},{BBOX['east']}"
    amen = '|'.join(AMENITY)
    hc = '|'.join(HEALTHCARE)
    return f"""
[out:json][timeout:120];
(
  nwr["amenity"~"^({amen})$"]({b});
  nwr["healthcare"~"^({hc})$"]({b});
);
out center tags;
"""


def classify(tags: dict) -> str | None:
    name = (tags.get('name') or '').lower()
    if tags.get('emergency') == 'yes' and 'urgent' in name:
        return 'urgent_care'
    if 'urgent care' in name:
        return 'urgent_care'
    t = HEALTHCARE.get(tags.get('healthcare', '')) or AMENITY.get(tags.get('amenity', ''))
    if t in ('clinic', 'mental_health') and re.search(
            r'counsel|behavioral|mental health|psychiatr|psycholog|therapy center', name):
        return 'mental_health'
    return t


def fetch_osm() -> list[dict]:
    log('→ Querying OpenStreetMap (Overpass)…')
    raw = http_get(OVERPASS_URL, {'data': overpass_query()}, timeout=180)
    elements = json.loads(raw).get('elements', [])
    log(f'  {len(elements)} elements')
    out: list[dict] = []
    for el in elements:
        tags = el.get('tags', {})
        name = re.sub(r'\s+', ' ', (tags.get('name') or '')).strip()
        if not name or EXCLUDED_NAMES.search(name):
            continue
        t = classify(tags)
        if not t:
            continue
        lat = el.get('lat', el.get('center', {}).get('lat'))
        lon = el.get('lon', el.get('center', {}).get('lon'))
        if lat is None or lon is None or not in_bbox(lat, lon):
            continue
        addr = ' '.join(p for p in (tags.get('addr:housenumber', ''), tags.get('addr:street', ''))
                        if p).strip()
        city = tags.get('addr:city', '')
        out.append({
            'name': name,
            'type': t,
            'category': CATEGORY_LABELS[t],
            'address': ', '.join(p for p in (addr, city) if p) or None,
            'phone': tags.get('phone') or tags.get('contact:phone') or None,
            'website': tags.get('website') or tags.get('contact:website') or None,
            'lat': round(lat, 6),
            'lon': round(lon, 6),
            'source': 'openstreetmap',
            'fqhc': False,
        })
    log(f'  {len(out)} named facilities kept')
    return out


# ── Merge ─────────────────────────────────────────────────────────────────────

def dist_m(a: dict, b: dict) -> float:
    dlat = math.radians(b['lat'] - a['lat'])
    dlon = math.radians(b['lon'] - a['lon'])
    h = (math.sin(dlat / 2) ** 2 + math.cos(math.radians(a['lat'])) *
         math.cos(math.radians(b['lat'])) * math.sin(dlon / 2) ** 2)
    return 6_371_000 * 2 * math.asin(math.sqrt(h))


def merge(hrsa: list[dict], osm: list[dict]) -> list[dict]:
    """HRSA sites win. An OSM clinic or doctor's office within 60 m of an HRSA
    site is the same place; drop it. Other OSM duplicates (same type within
    40 m and the same first word) are merged too."""
    kept: list[dict] = list(hrsa)
    for f in osm:
        dup = False
        for k in kept:
            d = dist_m(f, k)
            if k['source'] == 'hrsa' and f['type'] in ('clinic', 'mental_health') and d < 60:
                dup = True
                break
            if (k['type'] == f['type'] and d < 40
                    and k['name'].split()[0].lower() == f['name'].split()[0].lower()):
                dup = True
                break
        if not dup:
            kept.append(f)
    return kept


def main() -> int:
    hrsa = fetch_hrsa()
    osm = fetch_osm()
    if not hrsa or not osm:
        log('ERROR: a source returned nothing — leaving the existing file untouched')
        return 1

    facilities = merge(hrsa, osm)
    snas = load_snas()
    for f in facilities:
        s = find_sna(snas, f['lon'], f['lat'])
        f['neighborhood'] = s.key if s else None

    facilities.sort(key=lambda f: (f['type'], f['name']))
    write_json(OUT_FILE, facilities)

    counts: dict[str, int] = {}
    for f in facilities:
        counts[f['type']] = counts.get(f['type'], 0) + 1
    log(f'✓ {len(facilities)} facilities → {OUT_FILE.name}: '
        + ', '.join(f'{CATEGORY_LABELS[t]} {n}' for t, n in sorted(counts.items(), key=lambda x: -x[1])))
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
