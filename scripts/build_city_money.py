#!/usr/bin/env python3
"""
build_city_money.py — Where the City of Cincinnati's money comes from and where
it goes, for every fiscal year that is over.

Output: public/data/city_money.json
  {
    "meta":  { "generatedAt", "source", "note", "urls" },
    "years": [ {
      "year": 2026,                       the fiscal year, named for the year it ends in
      "generalFund": { "out": {...}, "in": {...}, "spent", "received", "pay", "policeDetails" },
      "all":         { "out": {...}, "in": {...}, "spent", "received", "pay",
                       "betweenDepartments", "moved", "borrowed" },
      "incomeTax": 441600000
    } ]
  }
  All amounts are whole dollars.

Sources (City of Cincinnati open data, from the City's accounting system):
  55e3-bbia  Expenses by object code: every dollar spent, payroll included
  a9hy-bv25  Revenue. Money coming in is recorded as a NEGATIVE amount and a
             refund as a positive one, so this script adds everything up and
             turns the sign around. Never keep only amounts above zero: that
             selects the refunds.

How lines are sorted: by the City's own code numbers, not by the words in a
line's name. The names mislead. "COMMUNITY DEV DEPT." (8541) is a grant from
another government, and "INCOME TAX-REAL PROPERTY" (8517) is the State paying
the City back for property tax relief. No AI, no guessing: two people who run
this get the same file.

What is left out of the totals, and saved on its own:
  moved               money moved or charged between City funds and departments
  borrowed            bonds and notes, which have to be paid back
  betweenDepartments  spending by the funds departments pay into for staff
                      health insurance, vehicles, fuel and computers. It is
                      already counted once, as spending by those departments.

A fiscal year runs from July 1 to June 30. It counts as over from September 1,
because late entries for June keep arriving through the summer.

Run:
    python3 scripts/build_city_money.py
"""

from __future__ import annotations

import json
import sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from urllib.parse import quote

from sna_common import DATA_DIR, http_get_json, log, today, write_json

OUT_FILE = DATA_DIR / 'city_money.json'
PORTAL = 'https://data.cincinnati-oh.gov'
EXPENSES, REVENUE = '55e3-bbia', 'a9hy-bv25'
GENERAL = '050'
FIRST_YEAR = 2015  # the first fiscal year in both files

# ── General fund spending, by department number ───────────────────────────────


def department_kind(code: str) -> str:
    try:
        n = int(code)
    except ValueError:
        return 'other'
    if n in (103, 223):
        return 'callCenter'      # 911
    if n == 101:
        return 'manager'         # the city manager's office, which passes on most grants to outside groups
    if 220 <= n <= 229:
        return 'police'
    if 270 <= n <= 279:
        return 'fire'
    if 190 <= n <= 209:
        return 'parksRecreation'
    if 250 <= n <= 259:
        return 'publicServices'  # trash, street upkeep, City buildings
    if 210 <= n <= 219:
        return 'inspections'
    if 160 <= n <= 169:
        return 'development'
    if 260 <= n <= 269:
        return 'health'          # paid from the general fund until fiscal year 2019
    # Council, mayor, clerk; technology and its licenses; budget, purchasing and data offices;
    # law; personnel; finance; planning; economic inclusion.
    if n <= 49 or n in (91, 952, 102, 105, 107, 108, 109, 281, 282) or 110 <= n <= 139 or 170 <= n <= 179:
        return 'cityHall'
    return 'other'


# ── All spending, by the name of the fund that paid ───────────────────────────

# In order: the first match wins. "EQUIV" funds hold what property owners in tax
# increment districts pay in place of property tax.
FUND_WORDS = [
    ('betweenDepartments', ('RISK MANAGEMENT', 'EMPLOYEE SAFETY', 'FLEET SERVICES', 'FUEL SYSTEM',
                            'ENTERPRISE TECHNOLOGY', 'REPRODUCTION AND PRINTING')),
    ('sewers', ('MSD', 'METROPOLITAN SEWER', 'SEWER')),
    ('water', ('WATER WORKS',)),
    ('stormwater', ('STORMWATER',)),
    ('pandemicAid', ('RECOVERY FUND', 'COVID')),
    ('debt', ('BOND RETIREMENT', 'JUDGEMENT BOND', 'DEBT')),
    ('development', ('EQUIV', 'URBAN REDEV', 'COMMUNITY DEV', 'CDBG', 'HOME INVESTMENT', 'HOUSING OPP',
                     'SHELTER')),
    ('streetsBuildings', ('CAPITAL', 'INCOME TAX', 'PUBLIC IMPROV', 'RAILWAY', 'STREET CONST',
                          'STREET IMPROV', 'MOTOR VEHICLE LIC')),
    ('health', ('HEALTH',)),
]


def fund_kind(code: str, name: str | None) -> str:
    if code == GENERAL:
        return 'generalFund'
    upper = (name or '').upper()
    return next((kind for kind, words in FUND_WORDS if any(w in upper for w in words)), 'other')


# ── Revenue, by the City's resource codes ─────────────────────────────────────

MOVED = {8936, 8616, 8617, 8618, 8622, 8722, 8724, 8725, 8726, 8757, 8912, 8918}
BORROWED = {8901, 8914, 8919, 8921, 8922}


def revenue_kind(code: str) -> str:
    try:
        n = int(code)
    except ValueError:
        return 'other'
    if n in MOVED:
        return 'moved'
    if n in BORROWED:
        return 'borrowed'
    if n == 8131:
        return 'incomeTax'
    if 8110 <= n <= 8119:
        return 'propertyTax'
    if 8120 <= n <= 8129 or 8180 <= n <= 8199:
        return 'insteadOfPropertyTax'
    if 8130 <= n <= 8179:
        return 'otherTaxes'      # hotel stays, short-term rentals, tickets to games and shows
    if 8200 <= n <= 8399 or 8410 <= n <= 8419:
        return 'permitsFines'
    if n in (8425, 8426, 8924):
        return 'interest'
    if n == 8427:
        return 'railway'         # the trust that holds the money from selling the Cincinnati Southern Railway
    if 8500 <= n <= 8599:
        return 'governments'     # shared state and county taxes, and grants
    if 8830 <= n <= 8879:
        return 'waterBills'      # water, sewer and stormwater
    if 8420 <= n <= 8899:
        return 'fees'            # ambulance rides, clinics, parking, golf, off-duty police, rents
    return 'other'


def ask(dataset: str, select: str, group: str, where: str = '') -> list[dict]:
    query = {'$select': select, '$group': group, '$limit': '50000', **({'$where': where} if where else {})}
    url = f'{PORTAL}/resource/{dataset}.json?' + '&'.join(f'{k}={quote(v)}' for k, v in query.items())
    rows = http_get_json(url, timeout=150)
    if not rows:
        raise SystemExit(f'{dataset} answered with no rows. Not overwriting {OUT_FILE.name}.')
    return rows


def main() -> int:
    now = date.fromisoformat(today())
    last = now.year if now.month >= 9 else now.year - 1
    years = range(FIRST_YEAR, last + 1)
    pay = "(object_code like '71%' OR object_code like '75%')"
    with ThreadPoolExecutor(3) as pool:
        departments = pool.submit(ask, EXPENSES, 'fiscal_year, department, sum(amount_expended) as total',
                                  'fiscal_year, department', f"fund_code='{GENERAL}'")
        funds = pool.submit(ask, EXPENSES, 'fiscal_year, fund_code, fund_name, sum(amount_expended) as total',
                            'fiscal_year, fund_code, fund_name')
        payroll = pool.submit(ask, EXPENSES, f"fiscal_year, case(fund_code='{GENERAL}', 'general', true, 'rest') as fund, "
                              'sum(amount_expended) as total', 'fiscal_year, fund', pay)
        # 7122 is overtime the City is paid back for: officers hired for off-duty details.
        details = pool.submit(ask, EXPENSES, 'fiscal_year, sum(amount_expended) as total', 'fiscal_year',
                              f"fund_code='{GENERAL}' AND object_code='7122'")
        # Two lines big enough in some years that the page explains them: grants the city manager's
        # office passes on, and sewer building money recorded only as miscellaneous.
        grants = pool.submit(ask, EXPENSES, 'fiscal_year, sum(amount_expended) as total', 'fiscal_year',
                             f"fund_code='{GENERAL}' AND department='101' AND object_code='7449'")
        sewer = pool.submit(ask, REVENUE, 'fiscal_year, sum(amount) as total', 'fiscal_year',
                            "fund_code='704' AND resource_code='8939'")
        revenue = pool.submit(ask, REVENUE, f"fiscal_year, case(fund_code='{GENERAL}', 'general', true, 'rest') as fund, "
                              'resource_code, sum(amount) as total', 'fiscal_year, fund, resource_code')

    gf_out, all_out, gf_in, all_in = (defaultdict(Counter) for _ in range(4))
    paid, gf_paid, overtime = Counter(), Counter(), Counter()
    for r in departments.result():
        gf_out[int(r['fiscal_year'])][department_kind(r.get('department', ''))] += float(r['total'])
    for r in funds.result():
        all_out[int(r['fiscal_year'])][fund_kind(r.get('fund_code', ''), r.get('fund_name'))] += float(r['total'])
    for r in payroll.result():
        paid[int(r['fiscal_year'])] += float(r['total'])
        if r['fund'] == 'general':
            gf_paid[int(r['fiscal_year'])] += float(r['total'])
    for r in details.result():
        overtime[int(r['fiscal_year'])] += float(r['total'])
    given = {int(r['fiscal_year']): float(r['total']) for r in grants.result()}
    sewer_misc = {int(r['fiscal_year']): -float(r['total']) for r in sewer.result()}
    for r in revenue.result():
        if not str(r.get('fiscal_year', '')).strip().isdigit():
            continue
        y, kind, amount = int(r['fiscal_year']), revenue_kind(r.get('resource_code', '')), -float(r['total'])
        all_in[y][kind] += amount
        if r['fund'] == 'general':
            gf_in[y][kind] += amount

    def whole(c: Counter, leave_out: tuple[str, ...] = ()) -> dict[str, int]:
        return {k: round(v) for k, v in c.most_common() if k not in leave_out and round(v) != 0}

    out = []
    for y in years:
        apart = ('moved', 'borrowed')
        row = {
            'year': y,
            'generalFund': {
                'out': whole(gf_out[y]), 'in': whole(gf_in[y], apart),
                'pay': round(gf_paid[y]), 'policeDetails': round(overtime[y]),
                'managerGrants': round(given.get(y, 0)),
            },
            'all': {
                'out': whole(all_out[y], ('betweenDepartments',)), 'in': whole(all_in[y], apart),
                'pay': round(paid[y]), 'betweenDepartments': round(all_out[y]['betweenDepartments']),
                'moved': round(all_in[y]['moved']), 'borrowed': round(all_in[y]['borrowed']),
                'sewerMisc': round(sewer_misc.get(y, 0)),
            },
            'incomeTax': round(all_in[y]['incomeTax']),
        }
        for part in (row['generalFund'], row['all']):
            part['spent'], part['received'] = sum(part['out'].values()), sum(part['in'].values())
        out.append(row)

    # A City file can be emptied and still answer. Don't replace good figures with a hollow year.
    for before, after in zip(out, out[1:]):
        for part in ('generalFund', 'all'):
            for side in ('spent', 'received'):
                if after[part][side] < before[part][side] * 0.6:
                    raise SystemExit(f"Fiscal year {after['year']}: {part} {side} is under 60% of the year before. "
                                     f'Not overwriting {OUT_FILE.name}.')
    if OUT_FILE.exists():
        previous = json.loads(OUT_FILE.read_text(encoding='utf-8'))['years']
        if len(out) < len(previous):
            raise SystemExit(f'Only {len(out)} years (the file has {len(previous)}). Not overwriting {OUT_FILE.name}.')

    write_json(OUT_FILE, {
        'meta': {
            'generatedAt': today(),
            'source': 'City of Cincinnati open data, from the City’s accounting system',
            'urls': {'spending': f'{PORTAL}/d/{EXPENSES}', 'revenue': f'{PORTAL}/d/{REVENUE}'},
            'note': 'Whole dollars, for fiscal years that are over (July 1 to June 30, named for the year they end in). '
                    'Built by scripts/build_city_money.py, which says how lines are sorted and what is left out.',
        },
        'years': out,
    })
    newest = out[-1]
    fund = newest['generalFund']
    log(f"{len(out)} fiscal years, {out[0]['year']} to {newest['year']}. General fund {newest['year']}: "
        f"${fund['spent'] / 1e6:,.1f}M spent, ${fund['received'] / 1e6:,.1f}M received; "
        f"police and fire {100 * (fund['out']['police'] + fund['out']['fire']) / fund['spent']:.1f}%, "
        f"income tax {100 * fund['in']['incomeTax'] / fund['received']:.1f}%")
    return 0


if __name__ == '__main__':
    sys.exit(main())
