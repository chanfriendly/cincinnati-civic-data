/** Tables as files any spreadsheet program can open. */

import type { Neighborhood } from '../../data/neighborhoods';
import { QUESTIONS } from '../../facts/questions';
import { SOURCES } from '../../facts/sources';
import type { RecordRow } from './rows';

/** One cell, quoted. Text a spreadsheet would run as a formula is made harmless. */
function cell(v: string | number | null): string {
  if (v === null) return '""';
  const s = typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

/** Save rows as a file named `${name}.csv`. */
export function saveTable(name: string, rows: Array<Array<string | number | null>>): void {
  const text = rows.map((r) => r.map(cell).join(',')).join('\r\n');
  // The mark at the start tells Excel the file is UTF-8.
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  // Safari starts the download a moment later, and needs the file to still be there.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const tidy = (v: number | null) => (v === null ? null : Number(v.toFixed(2)));
const CERTAINTY = { counted: 'Counted', estimated: 'Estimated', rough: 'Rough' };

const HEADINGS = [
  'Neighborhood', 'Question', 'What', 'Here', 'Whole city', 'Likely low', 'Likely high',
  'Here, in words', 'How sure', 'Period', 'Source', 'Link',
];

export function saveSpreadsheet(nb: Neighborhood, rows: RecordRow[]): void {
  const lines = rows.map((r) => {
    const source = SOURCES[r.source];
    return [
      nb.name, QUESTIONS.find((q) => q.id === r.question)!.text, r.label,
      tidy(r.value), tidy(r.city), tidy(r.range?.[0] ?? null), tidy(r.range?.[1] ?? null),
      r.here, r.certainty && CERTAINTY[r.certainty], r.years, source.name, source.url,
    ];
  });
  saveTable(`${nb.key}-every-number`, [HEADINGS, ...lines]);
}
