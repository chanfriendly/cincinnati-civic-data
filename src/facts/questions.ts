/**
 * The five questions on a neighborhood page, in order. Kept apart from the
 * answers (answers.ts) so that search can use them without loading the data.
 */

import type { QuestionId } from './types';

export interface Question {
  id: QuestionId;
  /** Asked the way a neighbor would. */
  text: string;
  /** Two or three words, for the menu inside the page. */
  short: string;
}

export const QUESTIONS: Question[] = [
  { id: 'who', text: 'Who lives here?', short: 'Who lives here' },
  { id: 'health', text: 'How healthy is it to live here?', short: 'Health' },
  { id: 'home', text: 'Can people afford to stay?', short: 'Housing' },
  { id: 'calls', text: 'What do people call the City about?', short: 'Calls to the City' },
  { id: 'reach', text: 'What can you reach without a car?', short: 'Getting around' },
];

export const isQuestion = (s: string | undefined): s is QuestionId => QUESTIONS.some((q) => q.id === s);
