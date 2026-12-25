/** Every figure about a neighborhood as a row: the page's main table, and the spreadsheet. */

import type { Neighborhood } from '../../data/neighborhoods';
import { factFor } from '../../facts/facts';
import { MEASURES, type StaticMeasure } from '../../facts/measures';
import { SOURCES, type SourceId } from '../../facts/sources';
import type { Certainty, QuestionId, Range } from '../../facts/types';
import { pct } from '../../facts/words';
import { EXTRA_MEASURES, UNDER } from './extraMeasures';

export interface RecordRow {
  id: string;
  question: QuestionId;
  label: string;
  value: number | null;
  city: number | null;
  range: Range | null;
  certainty: Certainty | null;
  /** As shown in the table: "25%", "$868 a month" */
  here: string;
  whole: string;
  likely: string;
  source: SourceId;
  years: string;
}

/** The label already says who a share is of, so the table shows only the figure. */
const bare = (s: string) => s.replace(/^((?:under |over )?\d+%) of .+$/, '$1').replace(/^(\S+) people$/, '$1');

/** The short page covers these with its age chart, which is three rows here. */
const IN_AGE_ROWS = new Set(['children', 'youngadults', 'older']);

function partLabel(id: string, part: string): string {
  if (id === 'age') return `Residents ${part.toLowerCase()}`;
  if (part === 'Two or more races') return 'Residents of two or more races';
  if (part === 'Another race') return 'Residents of another race';
  return `${part} residents`;
}

function rowsFor(m: StaticMeasure, nb: Neighborhood): RecordRow[] {
  const common = { question: m.question, source: m.source, years: m.years ?? SOURCES[m.source].years };
  const f = factFor(m, nb);
  if (!f) {
    // A gap is worth a row: leaving it out would look like we forgot.
    return [{ ...common, id: m.id, label: m.label, value: null, city: m.city, range: null, certainty: null,
      here: 'Not published', whole: m.city === null ? '' : bare(m.format(m.city)), likely: '' }];
  }
  if (f.parts) {
    return f.parts.map((p) => ({
      ...common, id: `${m.id}-${p.label}`, label: partLabel(m.id, p.label), value: p.value, city: p.city, range: null,
      certainty: f.certainty, here: pct(p.value), whole: pct(p.city), likely: '',
    }));
  }
  const near = m.tick ?? m.short;
  return [{
    ...common, id: m.id, label: m.label, value: f.value, city: m.city, range: f.range, certainty: f.certainty,
    here: bare(m.format(f.value)), whole: m.city === null ? '' : bare(m.format(m.city)),
    likely: f.range ? `${near(f.range[0])} to ${near(f.range[1])}` : '',
  }];
}

/** The short page's measures in their order, each followed by the extra ones that belong with it. */
const SAVED: StaticMeasure[] = [
  ...MEASURES.filter((m) => !IN_AGE_ROWS.has(m.id)).flatMap((m) => [m, ...EXTRA_MEASURES.filter((x) => UNDER.get(x.id) === m.id)]),
  ...EXTRA_MEASURES.filter((x) => !UNDER.has(x.id)),
];

export const recordRows = (nb: Neighborhood, live: StaticMeasure[]): RecordRow[] =>
  [...SAVED, ...live].flatMap((m) => rowsFor(m, nb));
