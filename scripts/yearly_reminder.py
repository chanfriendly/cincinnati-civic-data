#!/usr/bin/env python3
"""
yearly_reminder.py — Print one sitting of YEARLY_UPDATES.md as a checklist.

.github/workflows/yearly-reminder.yml opens an issue with it. October also
gets the sources that rarely publish. Exits 1 if the month has no list, so a
renamed heading fails loudly instead of opening an empty issue.

    python3 scripts/yearly_reminder.py January
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

LIST = Path(__file__).resolve().parent.parent / 'YEARLY_UPDATES.md'
RARE = 'Sources that rarely publish'


def checklist(sections: dict[str, str], heading: str) -> list[str]:
    items = []
    for line in sections.get(heading, '').splitlines():
        cells = [c.strip() for c in line.strip().strip('|').split(' | ')]
        if len(cells) == 3 and cells[0].startswith('**'):
            what, now, how = cells
            items.append(f'- [ ] {what}. On the site now: {now}. {how}.')
    if not items:
        raise SystemExit(f'YEARLY_UPDATES.md has no table under "## {heading}"')
    return items


def main() -> int:
    if len(sys.argv) != 2:
        print(__doc__)
        return 2
    month = sys.argv[1]
    parts = re.split(r'^## (.+)$', LIST.read_text(encoding='utf-8'), flags=re.M)
    sections = dict(zip(parts[1::2], parts[2::2]))
    after = parts[0][parts[0].index('After each sitting:'):].strip()

    lines = [f'These figures are updated by hand each {month}. No script keeps them current.', '',
             *checklist(sections, month), '']
    if month == 'October':
        lines += [f'### {RARE}', '', 'Most years there is nothing new.', '', *checklist(sections, RARE), '']
    lines += [after, '', 'In `YEARLY_UPDATES.md`, change the "On the site now" column as you go. '
              'Close this issue when you are done.']
    print('\n'.join(lines))
    return 0


if __name__ == '__main__':
    sys.exit(main())
