#!/usr/bin/env python3
"""
check_links.py — Do the site's links to other places still work?

Opens every outside address written in src/ and in the hand-kept files in
public/data, and sorts the answers:

    GONE      the page answers "not found", or the site no longer exists
    MOVED     it lands on another site, or on a home page instead of the page
    NO ANSWER it timed out or the connection failed: try again later
    REFUSED   the site turns scripts away, so open the link yourself

Run it each January with the yearly updates (YEARLY_UPDATES.md), and after
adding links. It takes about a minute. Exits 1 if anything is GONE.

    python3 scripts/check_links.py             # everything that needs a look
    python3 scripts/check_links.py --all       # every link and its answer
    python3 scripts/check_links.py cincyblind  # only links containing a word
"""

from __future__ import annotations

import argparse
import concurrent.futures
import http.client
import re
import ssl
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HAND_KEPT = [
    'cincinnati_orgs.json', 'cincinnati_council.json', 'cincinnati_tax_rate_history.json',
    'citywide_manual.json', 'regional_young_stroke.json', 'itep_ohio_incidence.json',
]
URL = re.compile(r'https?://[^\s\'"`<>\\]+')
# Addresses the code asks for data, not links a visitor can press.
NOT_LINKS = re.compile(r'\$\{|/resource\b|/rest/services|FeatureServer|MapServer|/api/|api\.|basemaps|\.tile\.|tile\.|w3\.org|localhost|geocoding|fonts\.g|example\.')
# The first half of an address that the code finishes ("…/d/" and a dataset's id).
UNFINISHED = re.compile(r'(/d/|=)$')
# These always send you somewhere else.
FORWARDERS = {'forms.gle', 'doi.org'}
AGENT = 'Mozilla/5.0 (compatible; link-check)'


def links() -> dict[str, list[str]]:
    """Every outside address, with the files it is written in."""
    files = [p for p in (ROOT / 'src').rglob('*') if p.suffix in ('.ts', '.tsx', '.json') and 'i18n' not in p.parts]
    files += [ROOT / 'public/data' / name for name in HAND_KEPT]
    found: dict[str, list[str]] = {}
    for path in files:
        for line in path.read_text(encoding='utf-8').splitlines():
            if line.lstrip().startswith(('*', '//', '/*')):
                continue
            for raw in URL.findall(line):
                url = raw.rstrip('.,;)}]')
                # An address ending in "(…)" keeps its bracket.
                if url.count('(') > url.count(')') and raw.startswith(url + ')'):
                    url += ')'
                if NOT_LINKS.search(raw) or UNFINISHED.search(url):
                    continue
                name = str(path.relative_to(ROOT))
                if name not in found.setdefault(url, []):
                    found[url].append(name)
    return found


def host(url: str) -> str:
    return urllib.parse.urlsplit(url).netloc.lower().removeprefix('www.')


def sort_landing(url: str, final: str) -> tuple[str, str]:
    path = lambda u: urllib.parse.urlsplit(u).path.strip('/')  # noqa: E731
    if host(url) in FORWARDERS or final.rstrip('/') == url.split('#')[0].rstrip('/'):
        return 'OK', ''
    if host(final) != host(url):
        return 'MOVED', f'to {final}'
    if path(url) and not path(final):
        return 'MOVED', 'to the home page'
    return 'OK', f'to {final}'


def second_try(url: str) -> tuple[str, str] | None:
    """Some sites hang up on Python but answer curl."""
    try:
        done = subprocess.run(['curl', '-sL', '-o', '/dev/null', '--max-time', '15', '-w', '%{http_code} %{url_effective}', url.split('#')[0]],
                              capture_output=True, text=True, timeout=20)
    except (OSError, subprocess.TimeoutExpired):
        return None
    code, _, final = done.stdout.partition(' ')
    return sort_landing(url, final) if code == '200' else None


def look(url: str) -> tuple[str, str]:
    answer = first_try(url)
    return (second_try(url) or answer) if answer[0] == 'NO ANSWER' else answer


def first_try(url: str) -> tuple[str, str]:
    request = urllib.request.Request(url.split('#')[0], headers={'User-Agent': AGENT, 'Accept': '*/*'})
    try:
        with urllib.request.urlopen(request, timeout=12) as answer:
            final = answer.geturl()
            answer.read(2048)
    except urllib.error.HTTPError as e:
        if e.code in (404, 410):
            return 'GONE', f'HTTP {e.code}'
        if e.code in (401, 403, 405, 406, 429, 999):
            return 'REFUSED', f'HTTP {e.code}'
        return 'NO ANSWER', f'HTTP {e.code}'
    except urllib.error.URLError as e:
        reason = str(e.reason)
        if 'nodename nor servname' in reason or 'Name or service not known' in reason or 'No address' in reason:
            return 'GONE', 'no such site'
        return 'NO ANSWER', reason[:90]
    except (TimeoutError, ssl.SSLError, http.client.HTTPException, ConnectionError, OSError) as e:
        return 'NO ANSWER', f'{type(e).__name__}: {e}'[:90]
    return sort_landing(url, final)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[1])
    parser.add_argument('word', nargs='?', help='only links containing this')
    parser.add_argument('--all', action='store_true', help='list the links that work too')
    args = parser.parse_args()

    found = {u: f for u, f in links().items() if not args.word or args.word.lower() in u.lower()}
    with concurrent.futures.ThreadPoolExecutor(24) as pool:
        answers = dict(zip(found, pool.map(look, found)))

    order = ['GONE', 'MOVED', 'NO ANSWER', 'REFUSED'] + (['OK'] if args.all else [])
    for kind in order:
        rows = sorted(u for u, (k, _) in answers.items() if k == kind)
        if not rows:
            continue
        print(f'\n{kind} ({len(rows)})')
        for u in rows:
            detail = answers[u][1]
            print(f'  {u}{f"  [{detail}]" if detail else ""}\n      {", ".join(found[u])}')
    count = lambda k: sum(1 for a, _ in answers.values() if a == k)  # noqa: E731
    print(f'\n{len(found)} links: {count("OK")} work, {count("GONE")} gone, {count("MOVED")} moved, '
          f'{count("NO ANSWER")} no answer, {count("REFUSED")} refused.')
    return 1 if count('GONE') else 0


if __name__ == '__main__':
    sys.exit(main())
