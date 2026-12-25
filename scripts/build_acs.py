#!/usr/bin/env python3
"""
build_acs.py — Every American Community Survey (ACS) neighborhood file, built
from one vintage in one pass.

Replaces build_demographics.py, build_disability.py, build_racial_equity.py
and the old tract-level neighborhood_acs.json (which the browser used to
re-aggregate with a nearest-centroid shortcut).

Outputs (keyed by neighborhood key — see src/data/neighborhoods.ts):
  public/data/neighborhood_acs.json            core housing/income stats + city figures
  public/data/neighborhood_demographics.json   age, language, education, internet
  public/data/neighborhood_disability.json     disability by type, disability + poverty
  public/data/neighborhood_racial_equity.json  income, poverty, homeownership by race

Method
------
* Tract estimates come from the Census API (ACS 5-year, newest vintage the API
  serves unless ACS_YEAR is set). Requires CENSUS_API_KEY.
* Tract counts are apportioned to neighborhoods with the population-weighted
  crosswalk (scripts/build_crosswalk.py). Household and housing-unit counts
  use housing-unit weights.
* Percentages are rebuilt from apportioned numerators and denominators.
* Medians (household income, gross rent, age, income by race) are recomputed
  from apportioned distribution bins by linear interpolation — the same
  approach the Census Bureau uses for combined areas — instead of averaging
  tract medians, which is not a valid way to combine medians.
* Small-sample protection: race-specific figures are withheld (null) when the
  neighborhood has fewer than MIN_HOUSEHOLDS households or MIN_PERSONS people
  of that group, or when the size of the group is itself too uncertain
  (MAX_REL_ERROR). Five-year ACS estimates for small groups in small areas carry
  margins of error large enough to mislead.
* Ranges: `range90` holds [low, high] for the figures the neighborhood pages
  quote, from the Bureau's own 90% margins combined by its published rules
  (sna_common.moe_of_sum / moe_of_share). A median's range is read off the same
  distribution bins. Checked against the Bureau's published margins for single
  tracts, the median ranges come out about 20% wider, so they err toward caution.

Fixes relative to the previous scripts
--------------------------------------
* "Any disability" used C18108_002 (people under 18), not people with a
  disability. Now: C18108 003+004+007+008+011+012.
* "Disability + poverty" used C18130_002/_006 (under-18 totals). Now:
  C18130 with-disability rows (003, 010, 017) and their below-poverty rows
  (004, 011, 018).
* Rent burden counted the 25–29.9% bracket as burdened. Now: 30%+ (B25070
  007–010) over households with a computed ratio (001 minus 011).

Run:
    CENSUS_API_KEY=... python3 scripts/build_acs.py
"""

from __future__ import annotations

import sys

from sna_common import (
    DATA_DIR, COUNTY_FIPS, STATE_FIPS, CENSUS_API, Crosswalk,
    _census_request, acs_latest_year, acs_vintage_label, fetch_acs_tracts,
    log, median_from_bins, moe_of_share, moe_of_sum, pct, quantile_from_bins,
    round_or_none, today, write_json,
)

CITY_PLACE_FIPS = '15000'  # Cincinnati city, Ohio

MIN_HOUSEHOLDS = 100  # race-specific income and homeownership
MIN_PERSONS = 250     # race-specific poverty rate
# Race-specific figures are also withheld when the survey is too unsure how many
# people or households of that group live there: standard error above 30% of the
# estimate. Without this, Camp Washington showed a Black median income of
# $102,000 resting on 138 households, give or take 126.
MAX_REL_ERROR = 0.30
MOE_TO_SE = 1.645     # the Census Bureau publishes 90% margins of error


def v(table: str, start: int, end: int) -> list[str]:
    return [f'{table}_{i:03d}E' for i in range(start, end + 1)]


# ── Distribution bins ─────────────────────────────────────────────────────────

INCOME_EDGES = [
    (0, 10000), (10000, 15000), (15000, 20000), (20000, 25000), (25000, 30000),
    (30000, 35000), (35000, 40000), (40000, 45000), (45000, 50000),
    (50000, 60000), (60000, 75000), (75000, 100000), (100000, 125000),
    (125000, 150000), (150000, 200000), (200000, None),
]
RENT_EDGES = [
    (0, 100), (100, 150), (150, 200), (200, 250), (250, 300), (300, 350),
    (350, 400), (400, 450), (450, 500), (500, 550), (550, 600), (600, 650),
    (650, 700), (700, 750), (750, 800), (800, 900), (900, 1000), (1000, 1250),
    (1250, 1500), (1500, 2000), (2000, 2500), (2500, 3000), (3000, 3500),
    (3500, None),
]
AGE_EDGES = [
    (0, 5), (5, 10), (10, 15), (15, 18), (18, 20), (20, 21), (21, 22), (22, 25),
    (25, 30), (30, 35), (35, 40), (40, 45), (45, 50), (50, 55), (55, 60),
    (60, 62), (62, 65), (65, 67), (67, 70), (70, 75), (75, 80), (80, 85),
    (85, None),
]

INCOME_BINS = v('B19001', 2, 17)
RENT_BINS = v('B25063', 3, 26)
AGE_MALE = v('B01001', 3, 25)
AGE_FEMALE = v('B01001', 27, 49)

RACE_GROUPS = {
    # key: (income/poverty/tenure table suffix, population variable, label)
    'Black':    ('B', 'B03002_004E'),
    'WhiteNH':  ('H', 'B03002_003E'),
    'Asian':    ('D', 'B03002_006E'),
    'Hispanic': ('I', 'B03002_012E'),
}


def disability_cells(table: str, male: list[int], female: list[int]) -> list[str]:
    return [f'{table}_{p:03d}E' for p in male + female]


ALL_AGES = ([4, 7, 10, 13, 16, 19], [23, 26, 29, 32, 35, 38])
AGE5 = ([4, 7, 10, 13, 16], [20, 23, 26, 29, 32])
AGE18 = ([4, 7, 10, 13], [17, 20, 23, 26])
DISABILITY_TYPES = {
    'hearing': disability_cells('B18102', *ALL_AGES),
    'vision': disability_cells('B18103', *ALL_AGES),
    'cognitive': disability_cells('B18104', *AGE5),
    'ambulatory': disability_cells('B18105', *AGE5),
    'selfCare': disability_cells('B18106', *AGE5),
    'independentLiving': disability_cells('B18107', *AGE18),
}
ANY_DISABILITY = ['C18108_003E', 'C18108_004E', 'C18108_007E', 'C18108_008E',
                  'C18108_011E', 'C18108_012E']
DISABILITY_FOR_POVERTY = ['C18130_003E', 'C18130_010E', 'C18130_017E']
DISABILITY_IN_POVERTY = ['C18130_004E', 'C18130_011E', 'C18130_018E']

# Variables apportioned by population vs by housing units
POP_VARS = (
    ['B01003_001E', 'B17001_001E', 'B17001_002E', 'B01001_001E']
    + AGE_MALE + AGE_FEMALE
    + ['C16001_001E', 'C16001_002E', 'B05002_001E', 'B05002_013E']
    + v('B15003', 1, 1) + v('B15003', 17, 25)
    + ['C18108_001E'] + ANY_DISABILITY + DISABILITY_FOR_POVERTY + DISABILITY_IN_POVERTY
    + [c for cells in DISABILITY_TYPES.values() for c in cells]
    + ['B03002_001E'] + [p for _, p in RACE_GROUPS.values()]
    + [f'B17001{s}_001E' for s, _ in RACE_GROUPS.values()]
    + [f'B17001{s}_002E' for s, _ in RACE_GROUPS.values()]
)
HU_VARS = (
    ['B11001_001E', 'B11001_008E', 'B19001_001E'] + INCOME_BINS
    + v('B25003', 1, 3) + v('B25002', 1, 3)
    + ['B25063_002E'] + RENT_BINS
    + v('B25070', 1, 11)
    + ['B28002_001E', 'B28002_004E', 'B28002_013E']
    + [f'B25003{s}_{i:03d}E' for s, _ in RACE_GROUPS.values() for i in (1, 2)]
    + [f'B19001{s}_{i:03d}E' for s, _ in RACE_GROUPS.values() for i in range(1, 18)]
)

# Margins of error for the size of each race group (bases of the race figures)
RACE_BASES = {f'{t}{s}_001': basis for s, _ in RACE_GROUPS.values()
              for t, basis in (('B19001', 'hu'), ('B25003', 'hu'), ('B17001', 'pop'))}

# ── Ranges (90% margins of error) for the figures the site quotes ─────────────
# field: (basis, numerator cells, denominator cells added, denominator cells subtracted)
AGE_65 = AGE_MALE[17:] + AGE_FEMALE[17:]
AGE_U18 = AGE_MALE[:4] + AGE_FEMALE[:4]
AGE_18_24 = AGE_MALE[4:8] + AGE_FEMALE[4:8]
SHARE_RANGES = {
    'acs': {
        'povertyRate': ('pop', ['B17001_002E'], ['B17001_001E'], []),
        'renterShare': ('hu', ['B25003_003E'], ['B25003_001E'], []),
        'rentBurdenRate': ('hu', v('B25070', 7, 10), ['B25070_001E'], ['B25070_011E']),
        'severeRentBurdenRate': ('hu', ['B25070_010E'], ['B25070_001E'], ['B25070_011E']),
        'vacancyRate': ('hu', ['B25002_003E'], ['B25002_001E'], []),
    },
    'demo': {
        'under18Pct': ('pop', AGE_U18, ['B01001_001E'], []),
        'over65Pct': ('pop', AGE_65, ['B01001_001E'], []),
        'age18to24Pct': ('pop', AGE_18_24, ['B01001_001E'], []),
        'noInternetPct': ('hu', ['B28002_013E'], ['B28002_001E'], []),
        'livingAlonePct': ('hu', ['B11001_008E'], ['B11001_001E'], []),
        'foreignBornPct': ('pop', ['B05002_013E'], ['B05002_001E'], []),
        'hsCompletionPct': ('pop', v('B15003', 17, 25), ['B15003_001E'], []),
        'bachelorsPlusPct': ('pop', v('B15003', 22, 25), ['B15003_001E'], []),
        'broadbandPct': ('hu', ['B28002_004E'], ['B28002_001E'], []),
    },
}
# Published as "speaks only English"; the site quotes everyone else. The margin is the same.
ENGLISH_ONLY = ('pop', ['C16001_002E'], ['C16001_001E'], [])
# field: (bins, edges, base cell, rounding)
MEDIAN_RANGES = {
    'medianHouseholdIncome': (INCOME_BINS, INCOME_EDGES, 'B19001_001E', -2),
    'medianGrossRent': (RENT_BINS, RENT_EDGES, 'B25063_002E', 0),
}
RANGE_CELLS = sorted({c for group in SHARE_RANGES.values() for _, a, b, d in group.values()
                      for c in a + b + d}
                     | set(ENGLISH_ONLY[1] + ENGLISH_ONLY[2])
                     | {c for bins, _, base, _ in MEDIAN_RANGES.values() for c in bins + [base]})

# City-wide figures straight from the Census "place" geography, so the site's
# city comparison numbers match what the Census Bureau publishes for Cincinnati.
CITY_VARS = [
    'B01003_001E', 'B19013_001E', 'B25064_001E', 'B01002_001E',
    'B17001_001E', 'B17001_002E', 'B25003_001E', 'B25003_003E',
    'B03002_001E', 'C16001_001E', 'C16001_002E', 'B28002_001E', 'B28002_004E', 'B28002_013E',
    'B25002_001E', 'B25002_003E', 'B05002_001E', 'B05002_013E',
] + v('B15003', 1, 1) + v('B15003', 17, 25) + [p for _, p in RACE_GROUPS.values()] + v('B25070', 1, 11)


def s(rec: dict, cols: list[str]) -> float:
    return sum(rec.get(c) or 0.0 for c in cols)


def fetch_city_by_race(year: int) -> dict:
    """The Census Bureau's own city figures for each group, to set beside a neighborhood's."""
    out = {}
    for group, (sfx, _) in RACE_GROUPS.items():
        cells = [f'B19013{sfx}_001E', f'B17001{sfx}_001E', f'B17001{sfx}_002E', f'B25003{sfx}_001E', f'B25003{sfx}_002E']
        rows = _census_request(
            f'{CENSUS_API}/{year}/acs/acs5',
            {'get': ','.join(cells), 'for': f'place:{CITY_PLACE_FIPS}', 'in': f'state:{STATE_FIPS}'},
        )
        income, people, poor, homes, owned = (float(x) for x in rows[1][:5])
        out[group] = {
            'medianHouseholdIncome': income if income > 0 else None,
            'povertyRate': pct(poor, people),
            'homeownerRate': pct(owned, homes),
        }
    return out


def fetch_city(year: int) -> dict:
    rows = _census_request(
        f'{CENSUS_API}/{year}/acs/acs5',
        {'get': ','.join(CITY_VARS), 'for': f'place:{CITY_PLACE_FIPS}',
         'in': f'state:{STATE_FIPS}'},
    )
    rec = {k: (float(x) if x not in (None, '') and float(x) >= 0 else None)
           for k, x in zip(rows[0], rows[1]) if k in CITY_VARS}
    computed = s(rec, ['B25070_001E']) - s(rec, ['B25070_011E'])
    return {
        'population': int(rec['B01003_001E'] or 0),
        'medianHouseholdIncome': rec['B19013_001E'],
        'medianGrossRent': rec['B25064_001E'],
        'medianAge': rec['B01002_001E'],
        'povertyRate': pct(rec['B17001_002E'], rec['B17001_001E']),
        'renterShare': pct(rec['B25003_003E'], rec['B25003_001E']),
        'rentBurdenRate': pct(s(rec, v('B25070', 7, 10)), computed),
        'severeRentBurdenRate': pct(rec['B25070_010E'], computed),
        'nonEnglishHomePct': pct((rec['C16001_001E'] or 0) - (rec['C16001_002E'] or 0), rec['C16001_001E']),
        'noInternetPct': pct(rec['B28002_013E'], rec['B28002_001E']),
        'broadbandPct': pct(rec['B28002_004E'], rec['B28002_001E']),
        'vacancyRate': pct(rec['B25002_003E'], rec['B25002_001E']),
        'foreignBornPct': pct(rec['B05002_013E'], rec['B05002_001E']),
        'hsCompletionPct': pct(s(rec, v('B15003', 17, 25)), rec['B15003_001E']),
        'bachelorsPlusPct': pct(s(rec, v('B15003', 22, 25)), rec['B15003_001E']),
        # Denominators for the police rates by race
        'raceTotal': int(rec['B03002_001E'] or 0),
        **{f'pop{group}': int(rec[var] or 0) for group, (_, var) in RACE_GROUPS.items()},
        'byRace': fetch_city_by_race(year),
    }


def base_errors(xw: Crosswalk, moe: dict) -> dict[str, dict[str, float]]:
    """Margin of error of each race group's size in each neighborhood: the root
    of the summed squares of the tract margins, each scaled by the tract's share."""
    out: dict[str, dict[str, float]] = {}
    for geoid, rec in moe.items():
        for base, basis in RACE_BASES.items():
            m = rec.get(f'{base}M') or 0.0
            for key, w in xw.share(geoid, basis).items():
                dest = out.setdefault(key, {})
                dest[base] = dest.get(base, 0.0) + (m * w) ** 2
    return {k: {b: x ** 0.5 for b, x in r.items()} for k, r in out.items()}


def margin(cell: str) -> str:
    """The margin-of-error variable that goes with an estimate variable."""
    return cell[:-1] + 'M'


class Ranges:
    """90% ranges for one neighborhood at a time, from the tract cells and margins."""

    def __init__(self, xw: Crosswalk, data: dict, moe: dict):
        self.parts: dict[str, dict[str, list]] = {'pop': {}, 'hu': {}}
        for basis, dest in self.parts.items():
            for geoid, rec in data.items():
                for key, w in xw.share(geoid, basis).items():
                    if w > 0:
                        dest.setdefault(key, []).append((w, rec, moe.get(geoid, {})))

    def total(self, key: str, basis: str, cells: list[str],
              weights: list[float] | None = None) -> tuple[float, float]:
        """(estimate, margin) of a sum of cells over the neighborhood's tracts."""
        pairs = []
        for w, rec, m in self.parts[basis].get(key, []):
            for i, c in enumerate(cells):
                f = w * (weights[i] if weights else 1.0)
                if f:
                    pairs.append(((rec.get(c) or 0.0) * f, (m.get(margin(c)) or 0.0) * f))
        return sum(e for e, _ in pairs), moe_of_sum(pairs)

    def share(self, key: str, spec: tuple) -> list[float] | None:
        basis, num, den_add, den_sub = spec
        a, ma = self.total(key, basis, num)
        b1, m1 = self.total(key, basis, den_add)
        b2, m2 = self.total(key, basis, den_sub) if den_sub else (0.0, 0.0)
        base = b1 - b2
        moe_p = moe_of_share(a, ma, base, (m1 ** 2 + m2 ** 2) ** 0.5) if base > 0 else None
        if moe_p is None:
            return None
        p = a / base
        return [round(100 * max(0.0, p - moe_p), 1), round(100 * min(1.0, p + moe_p), 1)]

    def median(self, key: str, spec: tuple) -> list[float] | None:
        """Range of a median: the margin of "half are below this", read back off
        the same distribution. Uneven on purpose; medians are not symmetric."""
        bins, edges, base_cell, digits = spec
        counts = [self.total(key, 'hu', [c])[0] for c in bins]
        total = sum(counts)
        if total <= 0:
            return None
        below, cum = [], 0.0
        for c in counts:
            f = 1.0 if cum + c < total / 2 else ((total / 2 - cum) / c if c and cum < total / 2 else 0.0)
            below.append(f)
            cum += c
        _, moe_below = self.total(key, 'hu', bins, below)
        _, moe_base = self.total(key, 'hu', [base_cell])
        moe_p = moe_of_share(total / 2, moe_below, total, moe_base) or 0.0
        return [round_or_none(quantile_from_bins(counts, edges, q), digits)
                for q in (0.5 - moe_p, 0.5 + moe_p)]


def reliable(estimate: float, moe: float) -> bool:
    return estimate > 0 and moe / MOE_TO_SE / estimate <= MAX_REL_ERROR


def main() -> None:
    year = acs_latest_year()
    label = acs_vintage_label(year)
    log(f'→ Using {label}')

    xw = Crosswalk('2020')
    tracts = set(xw.city_tracts())

    log(f'→ Fetching {len(POP_VARS) + len(HU_VARS)} variables for Hamilton County tracts…')
    data = fetch_acs_tracts(POP_VARS + HU_VARS, year)
    data = {g: r for g, r in data.items() if g in tracts}
    log(f'  {len(data)} city tracts with data (of {len(tracts)} in the crosswalk)')

    pop_part = xw.apportion_counts({g: {k: r.get(k) for k in POP_VARS} for g, r in data.items()}, 'pop')
    hu_part = xw.apportion_counts({g: {k: r.get(k) for k in HU_VARS} for g, r in data.items()}, 'hu')

    log('→ Fetching margins of error for the race figures…')
    moe = fetch_acs_tracts([f'{b}M' for b in RACE_BASES], year)
    errors = base_errors(xw, {g: r for g, r in moe.items() if g in tracts})

    log(f'→ Fetching {len(RANGE_CELLS)} margins of error for the ranges…')
    range_moe = fetch_acs_tracts([margin(c) for c in RANGE_CELLS], year)
    ranges = Ranges(xw, data, range_moe)

    log('→ Fetching city-wide figures (Census place 39-15000)…')
    city = fetch_city(year)
    stamp = today()

    acs_out: dict = {}
    demo_out: dict = {}
    dis_out: dict = {}
    race_out: dict = {}

    for key in sorted(xw.neighborhoods):
        name = xw.neighborhood_name(key)
        p = pop_part.get(key)
        h = hu_part.get(key)
        if not p or not h:
            log(f'  WARNING: no ACS data apportioned to {name}')
            continue
        tract_count = int(p.get('_tracts', 0))
        population = p.get('B01003_001E', 0.0)

        # ── Core housing & income ─────────────────────────────────────────────
        computed = h.get('B25070_001E', 0.0) - h.get('B25070_011E', 0.0)
        burdened = s(h, v('B25070', 7, 10))
        acs_out[key] = {
            'name': name,
            'population': int(round(population)),
            'households': int(round(h.get('B11001_001E', 0.0))),
            'medianHouseholdIncome': round_or_none(
                median_from_bins([h.get(c, 0.0) for c in INCOME_BINS], INCOME_EDGES), -2),
            'medianGrossRent': round_or_none(
                median_from_bins([h.get(c, 0.0) for c in RENT_BINS], RENT_EDGES), 0),
            'renterHouseholds': int(round(h.get('B25003_003E', 0.0))),
            'renterShare': pct(h.get('B25003_003E'), h.get('B25003_001E')),
            'rentBurdenRate': pct(burdened, computed),
            'severeRentBurdenRate': pct(h.get('B25070_010E'), computed),
            'povertyRate': pct(p.get('B17001_002E'), p.get('B17001_001E')),
            'vacancyRate': pct(h.get('B25002_003E'), h.get('B25002_001E')),
            'tractCount': tract_count,
            'range90': {
                **{f: ranges.share(key, spec) for f, spec in SHARE_RANGES['acs'].items()},
                **{f: ranges.median(key, spec) for f, spec in MEDIAN_RANGES.items()},
            },
        }

        # ── Demographics ──────────────────────────────────────────────────────
        age_counts = [p.get(m, 0.0) + p.get(f, 0.0) for m, f in zip(AGE_MALE, AGE_FEMALE)]
        total_age = p.get('B01001_001E', 0.0)
        under18 = sum(age_counts[0:4])
        over65 = sum(age_counts[17:])
        pop5 = p.get('C16001_001E', 0.0)
        edu = p.get('B15003_001E', 0.0)
        bb = h.get('B28002_001E', 0.0)
        hh = h.get('B11001_001E', 0.0)
        english = ranges.share(key, ENGLISH_ONLY)
        demo_out[key] = {
            'name': name,
            'tractCount': tract_count,
            'totalPopulation': int(round(total_age)),
            'medianAge': round_or_none(median_from_bins(age_counts, AGE_EDGES), 1),
            'under18Pct': pct(under18, total_age),
            'over65Pct': pct(over65, total_age),
            # Student neighborhoods: low incomes on paper, high rent burden (see the rent facts)
            'age18to24Pct': pct(sum(age_counts[4:8]), total_age),
            'over65Count': int(round(over65)),
            'nonEnglishHomePct': pct(pop5 - p.get('C16001_002E', 0.0), pop5),
            'foreignBornPct': pct(p.get('B05002_013E'), p.get('B05002_001E')),
            'hsCompletionPct': pct(s(p, v('B15003', 17, 25)), edu),
            'bachelorsPlusPct': pct(s(p, v('B15003', 22, 25)), edu),
            'livingAlonePct': pct(h.get('B11001_008E'), hh),
            'broadbandPct': pct(h.get('B28002_004E'), bb),
            'noInternetPct': pct(h.get('B28002_013E'), bb),
            'range90': {
                **{f: ranges.share(key, spec) for f, spec in SHARE_RANGES['demo'].items()},
                'nonEnglishHomePct': english and [round(100 - english[1], 1), round(100 - english[0], 1)],
            },
            'dataYear': str(year),
            'asOf': stamp,
        }

        # ── Disability ────────────────────────────────────────────────────────
        rec = {
            'name': name,
            'pop': int(round(p.get('C18108_001E', 0.0))),
            'anyDisability': int(round(s(p, ANY_DISABILITY))),
        }
        for t, cells in DISABILITY_TYPES.items():
            rec[t] = int(round(s(p, cells)))
        rec['disabilityTotal'] = int(round(s(p, DISABILITY_FOR_POVERTY)))
        rec['disabilityPoverty'] = int(round(s(p, DISABILITY_IN_POVERTY)))
        rec['dataYear'] = str(year)
        dis_out[key] = rec

        # ── Racial equity ─────────────────────────────────────────────────────
        race = {
            'name': name,
            'tractCount': tract_count,
            'asOf': stamp,
            'dataYear': str(year),
            'totalPop': int(round(p.get('B03002_001E', 0.0))),
            'popWhiteNH': int(round(p.get('B03002_003E', 0.0))),
            'popBlack': int(round(p.get('B03002_004E', 0.0))),
            'popAsian': int(round(p.get('B03002_006E', 0.0))),
            'popHispanic': int(round(p.get('B03002_012E', 0.0))),
        }
        err = errors.get(key, {})
        for group, (sfx, _) in RACE_GROUPS.items():
            households = h.get(f'B19001{sfx}_001E', 0.0)
            bins = [h.get(f'B19001{sfx}_{i:03d}E', 0.0) for i in range(2, 18)]
            race[f'households{group}'] = int(round(households))
            race[f'medIncome{group}'] = (
                round_or_none(median_from_bins(bins, INCOME_EDGES), -2)
                if households >= MIN_HOUSEHOLDS
                and reliable(households, err.get(f'B19001{sfx}_001', 0.0)) else None)
            pov_den = p.get(f'B17001{sfx}_001E', 0.0)
            race[f'povertyRate{group}'] = (
                pct(p.get(f'B17001{sfx}_002E'), pov_den) if pov_den >= MIN_PERSONS
                and reliable(pov_den, err.get(f'B17001{sfx}_001', 0.0)) else None)
            ten_den = h.get(f'B25003{sfx}_001E', 0.0)
            race[f'homeownerRate{group}'] = (
                pct(h.get(f'B25003{sfx}_002E'), ten_den) if ten_den >= MIN_HOUSEHOLDS
                and reliable(ten_den, err.get(f'B25003{sfx}_001', 0.0)) else None)
        race_out[key] = race

    acs_doc = {
        'meta': {
            'source': f'U.S. Census Bureau, American Community Survey {label}',
            'year': year,
            'vintageLabel': label,
            'method': (
                'Tract estimates apportioned to Statistical Neighborhood Approximations '
                'with 2020 census-block weights (population for people, housing units for '
                'households); medians recomputed from '
                'apportioned distribution bins.'
            ),
            'ranges': (
                "range90: [low, high] from the Census Bureau's 90% margins of error, combined by "
                'its published approximation rules.'
            ),
            'cityGeography': 'Census place 39-15000 (Cincinnati city)',
            'asOf': stamp,
        },
        'city': city,
        'neighborhoods': acs_out,
    }

    write_json(DATA_DIR / 'neighborhood_acs.json', acs_doc)
    write_json(DATA_DIR / 'neighborhood_demographics.json', demo_out)
    write_json(DATA_DIR / 'neighborhood_disability.json', dis_out)
    write_json(DATA_DIR / 'neighborhood_racial_equity.json', race_out)

    total = sum(r['population'] for r in acs_out.values())
    log(f'✓ Wrote 4 files for {len(acs_out)} neighborhoods ({label}); '
        f'apportioned population {total:,} vs city {city["population"]:,}')
    sample = acs_out.get('avondale') or next(iter(acs_out.values()))
    log(f'  Sample: {sample}')


if __name__ == '__main__':
    try:
        main()
    except Exception as e:  # noqa: BLE001
        log(f'ERROR: {e}')
        sys.exit(1)
