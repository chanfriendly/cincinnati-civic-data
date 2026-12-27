/** The three years the police reform story starts with, a dot for each time police used force. Its picture and the front page both draw them. */

import { FIRST, LOWEST, NOW, shareIn, timesIn } from './policeReform';
import { crowd } from './shapes';

export const CROWDS = [FIRST, LOWEST.year, NOW].map((year) => ({ year, times: timesIn(year), ...crowd(timesIn(year), Math.round((timesIn(year) * shareIn(year)) / 100), true) }));
