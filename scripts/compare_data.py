#!/usr/bin/env python3
"""
compare_data.py — Decide whether a data refresh can go live without a person.

Compares every file in public/data with the same file at a git ref (default:
HEAD, i.e. what is live now) and sorts the refresh into one of three outcomes:

    none     Nothing changed except build dates (asOf). Nothing to publish.
    publish  Routine change: same data year, same number of records, values
             moved modestly. Safe to publish automatically.
    review   Something a person (or the monthly Claude routine) should look
             at first. Each reason is listed.

A refresh is held for review when any file:
  - is new or was deleted;
  - changed its data year (year, dataYear, vintageLabel, source, or the bus
    schedule's feedPeriod), or a series in it gained a year. A new year
    is good news, but the page text quoting the old year must change with it
    (MAINTENANCE.md §4.2);
  - lost more than 5% of its records, or gained more than 25%;
  - lost more than 5% of its filled-in values (more nulls than before);
  - had more than 10% of its numbers move by more than 30%.

validate_data.py catches broken files (wrong keys, impossible values). This
script catches plausible-looking files that changed more than a normal month
should. Neither can prove a number is right.

    python3 scripts/compare_data.py                 # compare with HEAD
    python3 scripts/compare_data.py --base origin/main --report report.md

In GitHub Actions it also writes `decision=<outcome>` to $GITHUB_OUTPUT.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = 'public/data'

# Build stamps: change every run, mean nothing.
IGNORE_KEYS = {'asOf', 'last_updated', 'lastUpdated', 'generated', 'generatedAt', 'builtAt'}
# Data-year markers: a change means a new edition of the source.
YEAR_KEYS = {'year', 'dataYear', 'vintage', 'vintageLabel', 'source', 'sources', 'edition', 'release',
             'feedPeriod'}  # bus schedule dates, quoted on the Methodology page

MAX_RECORD_LOSS = 0.05
MAX_RECORD_GAIN = 0.25
MAX_FILLED_LOSS = 0.05
BIG_MOVE = 0.30
MAX_SHARE_BIG_MOVES = 0.10


def records(doc):
    """The collection a file is 'about': its neighborhoods, features or list items."""
    if isinstance(doc, list):
        return doc
    if isinstance(doc, dict):
        for key in ('neighborhoods', 'features', 'members', 'organizations', 'history', 'years'):
            if isinstance(doc.get(key), (dict, list)):
                return doc[key]
        return {k: v for k, v in doc.items() if k not in ('meta', '_meta')}
    return []


def flatten(doc, path=''):
    """Yield (path, key, value) for every leaf, skipping build stamps."""
    if isinstance(doc, dict):
        for k, v in doc.items():
            if k in IGNORE_KEYS:
                continue
            yield from flatten(v, f'{path}/{k}')
    elif isinstance(doc, list):
        for i, v in enumerate(doc):
            # List items are keyed by a stable id where they have one, so a
            # reordered list does not look like every value changed.
            ident = None
            if isinstance(v, dict):
                for idk in ('key', 'stop_id', 'id', 'name'):
                    if idk in v:
                        ident = f'{idk}={v[idk]}'
                        break
            yield from flatten(v, f'{path}[{ident or i}]')
    else:
        yield path, path.rsplit('/', 1)[-1].split('[')[0], doc


def git_show(ref: str, rel: str):
    try:
        out = subprocess.run(['git', 'show', f'{ref}:{rel}'], cwd=ROOT,
                             capture_output=True, check=True)
    except subprocess.CalledProcessError:
        return None
    return json.loads(out.stdout)


def compare(old, new) -> list[str]:
    reasons: list[str] = []
    old_leaves = {p: (k, v) for p, k, v in flatten(old)}
    new_leaves = {p: (k, v) for p, k, v in flatten(new)}

    years = sorted({f'{k}: {old_leaves[p][1]!r} → {v!r}'
                    for p, (k, v) in new_leaves.items()
                    if k in YEAR_KEYS and p in old_leaves and old_leaves[p][1] != v})
    if years:
        reasons.append('data year changed (' + '; '.join(years[:3]) + ')')

    added = sorted({str(v) for p, (k, v) in new_leaves.items() if k == 'year' and p not in old_leaves})
    if added:
        reasons.append('new year added to a series (' + ', '.join(added) + '): re-read the page text')

    n_old, n_new = len(records(old)), len(records(new))
    if n_old and n_new < n_old * (1 - MAX_RECORD_LOSS):
        reasons.append(f'records fell from {n_old} to {n_new}')
    if n_old and n_new > n_old * (1 + MAX_RECORD_GAIN):
        reasons.append(f'records rose from {n_old} to {n_new}')

    filled_old = sum(v is not None for _, v in old_leaves.values())
    filled_new = sum(v is not None for _, v in new_leaves.values())
    if filled_old and filled_new < filled_old * (1 - MAX_FILLED_LOSS):
        reasons.append(f'filled-in values fell from {filled_old} to {filled_new}')

    both = [(old_leaves[p][1], v) for p, (_, v) in new_leaves.items()
            if p in old_leaves
            and isinstance(v, (int, float)) and not isinstance(v, bool)
            and isinstance(old_leaves[p][1], (int, float)) and not isinstance(old_leaves[p][1], bool)
            and abs(old_leaves[p][1]) >= 1]
    if both:
        big = sum(abs(n - o) / abs(o) > BIG_MOVE for o, n in both)
        if big / len(both) > MAX_SHARE_BIG_MOVES:
            reasons.append(f'{big} of {len(both)} numbers moved more than {BIG_MOVE:.0%}')
    return reasons


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--base', default='HEAD', help='git ref holding the live data (default HEAD)')
    ap.add_argument('--report', help='write a Markdown report to this file')
    args = ap.parse_args()

    listed = subprocess.run(['git', 'ls-tree', '--name-only', f'{args.base}:{DATA}'], cwd=ROOT,
                            capture_output=True, text=True, check=True).stdout.split()
    base_files = {f for f in listed if f.endswith(('.json', '.geojson'))}
    work_files = {p.name for p in (ROOT / DATA).iterdir() if p.suffix in ('.json', '.geojson')}

    held: dict[str, list[str]] = {}
    routine: list[str] = []
    for name in sorted(base_files | work_files):
        rel = f'{DATA}/{name}'
        if name not in work_files:
            held[name] = ['file was deleted']
            continue
        new = json.loads((ROOT / rel).read_text(encoding='utf-8'))
        if name not in base_files:
            held[name] = ['new file']
            continue
        old = git_show(args.base, rel)
        if dict(((p, v) for p, _, v in flatten(old))) == dict(((p, v) for p, _, v in flatten(new))):
            continue  # only build stamps changed, or nothing at all
        reasons = compare(old, new)
        if reasons:
            held[name] = reasons
        else:
            routine.append(name)

    decision = 'review' if held else 'publish' if routine else 'none'
    lines = [f'## Data refresh: **{decision}**', '']
    if decision == 'none':
        lines.append('No source published anything new; only build dates changed. Nothing to publish.')
    if routine:
        lines += ['Routine changes (safe to publish):', ''] + [f'- `{n}`' for n in routine] + ['']
    if held:
        lines += ['Held for review:', ''] + [f'- `{n}`: ' + '; '.join(r) for n, r in held.items()] + [
            '', 'See MAINTENANCE.md §1 ("Reviewing the refresh pull request") and §4.2 for a new data year.']
    report = '\n'.join(lines) + '\n'
    print(report)
    if args.report:
        Path(args.report).write_text(report, encoding='utf-8')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as f:
            f.write(f'decision={decision}\n')
    if os.environ.get('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a', encoding='utf-8') as f:
            f.write(report)
    return 0


if __name__ == '__main__':
    sys.exit(main())
