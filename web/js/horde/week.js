// What there is for a week, from Monday to Sunday: the boss of a club. The clubhouse uses the same rules.
import { BOSSES, SECOND } from './data.js';
import { asOf } from './rules.js';
import { mondayOf } from '../nine-engine.js';

export { mondayOf };
/** The first Monday on which there was something for a whole week. */
export const WEEKS = SECOND;
export const weekNumber = (week) => Math.round((Date.parse(week) - Date.parse(WEEKS)) / 604800000);
const turn = (list, n) => list[((n % list.length) + list.length) % list.length];

/** Whose turn it is to make life difficult for a club. Never the same one twice in a row. */
export const bossOf = (week) => turn(asOf(BOSSES, week), weekNumber(week) * 4 + 1);
/** What it takes to bring it down: an ordinary boss has a thousand of these, and a good go is worth two to four of those. */
export const clubHealth = (level, people) => Math.round(5500 * Math.max(1, people) * (1 + 0.15 * (level - 1)));
/** What there is for everybody in the club when it falls, and for every go they had at it. */
export const clubTins = (level, goes) => 100 + 20 * Math.min(level, 10) + 50 * goes;
/** What those are called in a save. */
export const clubKey = (week) => 'c' + week.replaceAll('-', '');
