// What there is for a week, from Monday to Sunday: a road with something odd about it, and the boss of a club. The
// clubhouse uses the same rules.
import { BOSSES, LEADERS, RULES, SECOND } from './data.js';
import { asOf } from './rules.js';
import { mondayOf } from '../nine-engine.js';
import { isDateKey } from '../engine.js';

export { mondayOf };
/** The first Monday on which there was something for a whole week. */
export const WEEKS = SECOND;
export const weekNumber = (week) => Math.round((Date.parse(week) - Date.parse(WEEKS)) / 604800000);
const turn = (list, n) => list[((n % list.length) + list.length) % list.length];

/** What's odd about the road of a week. */
export const ruleOf = (week) => turn(asOf(RULES, week), weekNumber(week));
/** What that road is called: everywhere a day's would have its date, and a code's its letters. */
export const weekId = (week) => 'w' + week;
/** And back: the Monday, or nothing if that isn't one. */
export const weekIn = (id) => { const week = /^w\d{4}-\d\d-\d\d$/.test(id) ? id.slice(1) : ''; return isDateKey(week) && mondayOf(week) === week && week >= WEEKS ? week : ''; };
/** Who leads there: everybody in turn, but nobody who'd be no use. */
export const leadsIn = (week) => { const all = asOf(LEADERS, week), { not = [] } = RULES[ruleOf(week)]; let n = weekNumber(week) * 3; while (not.includes(turn(all, n))) n++; return turn(all, n); };

/** Whose turn it is to make life difficult for a club. Never the same one twice in a row. */
export const bossOf = (week) => turn(asOf(BOSSES, week), weekNumber(week) * 4 + 1);
/** What it takes to bring it down: an ordinary boss has a thousand of these, and a good go is worth two to four of those. */
export const clubHealth = (level, people) => Math.round(5500 * Math.max(1, people) * (1 + 0.15 * (level - 1)));
/** What there is for everybody in the club when it falls, and for every go they had at it. */
export const clubTins = (level, goes) => 100 + 20 * Math.min(level, 10) + 50 * goes;
/** What those are called in a save. */
export const clubKey = (week) => 'c' + week.replaceAll('-', '');
