// Makes grids for Nine Lives. A few hundred simulated players try each one, and it is only kept if they lose as many
// cats as that day should cost, and if there is a way to save every cat without ever having to guess.
// The same code must give the same grids on every phone, so this file is frozen like the engine: only + - * / and rounding.
import { rng, hashCode } from './generate.js';
import { Grid, shape, related, routeOf, unpack, pack, solvable, runCode, runSeed, PLANS, RUNS } from './nine-engine.js';

const mix = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** A finished sudoku, filled in at random where there is a choice. */
function fill(s, r) {
  const { row, col, box, n, all } = s;
  const at = new Array(n * n).fill(0);
  const used = [new Array(n).fill(0), new Array(n).fill(0), new Array(n).fill(0)];
  const flip = (c, m) => { used[0][row[c]] ^= m; used[1][col[c]] ^= m; used[2][box[c]] ^= m; };
  const go = () => {
    let best = -1;
    let open = 0;
    let least = 99;
    for (let c = 0; c < at.length && least > 1; c++) {
      if (at[c]) continue;
      const m = all & ~(used[0][row[c]] | used[1][col[c]] | used[2][box[c]]);
      let k = 0;
      for (let x = m; x; x &= x - 1) k++;
      if (k < least) { least = k; best = c; open = m; }
    }
    if (best < 0) return true;
    const can = [];
    for (let d = 1; d <= n; d++) if (open & (1 << (d - 1))) can.push(d);
    for (const d of mix(can, r)) {
      at[best] = d; flip(best, 1 << (d - 1));
      if (go()) return true;
      at[best] = 0; flip(best, 1 << (d - 1));
    }
    return false;
  };
  go();
  return at;
}

const bare = { cats: Array(10).fill(9), tricks: {}, most: 99 }; // enough cats to play on, so that every lost square counts
/** Takes numbers out again, as long as every square can still be worked out. */
export function dig(n, blanks, r) {
  for (;;) {
    const sol = fill(shape(n), r);
    const printed = sol.map(() => true);
    let left = blanks;
    for (const c of mix(sol.map((_, i) => i), r)) {
      if (!left) return { n, sol, printed };
      printed[c] = false;
      if (solvable(n, sol, printed)) left--; else printed[c] = true;
    }
  }
}

/** A way in for every vacuum, and a way out for those that turn. No row or column is used twice. */
export function lines(n, plan, r) {
  const used = new Set();
  const pick = (from, many) => { for (;;) { const k = from + Math.floor(r() * many); const id = `${k < 2 * n}${k % n}`; if (!used.has(id)) return [k, id]; } };
  return plan.map(([from, turns, speed]) => {
    for (;;) {
      const [way, a] = pick(0, 4 * n);
      if (!turns) { used.add(a); return [way, -1, from, speed]; }
      const [out, b] = pick(way < 2 * n ? 2 * n : 0, 2 * n);
      const { length } = routeOf(n, [way, out]);
      if (length >= n - 1 && length <= n + 5) { used.add(a).add(b); return [way, out, from, speed]; }
    }
  });
}

/**
 * A simulated player. eye: how often it notices a square that can be worked out, and half as often if that means
 * looking along a row. plan: how often it looks for a number that opens up the square in danger.
 */
export function pretend(puzzle, run, { eye, plan, slip = 0 }, r) {
  const g = new Grid(puzzle, run);
  for (let k = 0; !g.over && k < 150; k++) {
    const m = g.fits();
    const can = g.ready(m);
    g.seen.forEach((x, c) => { if (x && !can.includes(c)) can.push(c); });
    const due = g.dues();
    let see = can.filter((c) => g.seen[c] || r() < (m[c] & (m[c] - 1) ? eye * 0.6 : eye));
    if (!see.length) { if (g.hint()) continue; see = [can[Math.floor(r() * can.length)]]; }
    const soon = (a, b) => (a < 0 || (due[b] || 99) < (due[a] || 99) ? b : a);
    let c = see.filter((x) => due[x]).reduce(soon, -1);
    const worry = g.urgent((x) => due[x] > 1 && !see.includes(x), due);
    if (worry >= 0 && (c < 0 || due[c] > due[worry]) && r() < plan) {
      const near = see.filter((x) => related(g.s, x, worry));
      const opens = near.filter((x) => { g.at[x] = g.sol[x]; const yes = g.ready().includes(worry); g.at[x] = 0; return yes; });
      if (opens.length) c = opens.reduce(soon, -1); else if (c < 0 && near.length) c = near[Math.floor(r() * near.length)];
    }
    if (c < 0) c = see[Math.floor(r() * see.length)];
    let d = g.sol[c];
    if (slip && !g.seen[c] && r() < slip) for (let x = 1; x <= g.n; x++) if (x !== g.sol[c] && m[c] & (1 << (x - 1))) d = x;
    g.write(c, d);
  }
  return g;
}
/** Somebody's very first grid: they only see squares where a single number fits, and take the most urgent one. */
function beginner(puzzle, r) {
  const g = new Grid(puzzle, bare);
  while (!g.over) {
    const due = g.dues();
    const see = g.fits().flatMap((m, c) => (m && !(m & (m - 1)) ? [c] : []));
    if (!see.length) return false;
    const c = see.filter((x) => due[x]).reduce((a, b) => (a < 0 || due[b] < due[a] ? b : a), -1);
    const next = c < 0 ? see[Math.floor(r() * see.length)] : c;
    g.write(next, g.sol[next]);
  }
  return !g.lost;
}
const AVERAGE = { eye: 0.75, plan: 0.6 };
const CAREFUL = { eye: 0.95, plan: 0.9 };

/** A grid that costs an average player about as much as the plan says, and nobody anything who gets it right. */
export function makeGrid({ n, blanks, cost, plain, v }, r, sure = 12) {
  for (;;) {
    const { sol, printed } = dig(n, blanks, r);
    for (let k = 0; k < 6; k++) {
      const grid = pack(n, sol, printed, lines(n, v, r));
      const puzzle = unpack(grid);
      if (plain && !beginner(puzzle, r)) continue;
      let lost = 0;
      let i = 0;
      for (; i < 3; i++) lost += pretend(puzzle, bare, AVERAGE, r).lost;
      if (lost < (cost - 0.9) * 3 || lost > (cost + 0.9) * 3) continue;
      for (; i < sure; i++) lost += pretend(puzzle, bare, AVERAGE, r).lost;
      if (lost < (cost - 0.3) * sure || lost > (cost + 0.3) * sure) continue;
      let least = 9;
      for (i = 0; i < 60 && (i < 8 || least < 3) && (i < 24 || least < 2); i++) {
        least = Math.min(least, pretend(puzzle, bare, CAREFUL, r).lost);
        if (!least) return grid;
      }
    }
  }
}
/** Is it more than luck? A careful player should save every cat at least once in a hundred tries, without any tricks. */
export function fair(grid) {
  const r = rng(hashCode(grid.g));
  let clean = 0;
  for (let i = 0; i < 500; i++) if (!pretend(unpack(grid), bare, CAREFUL, r).lost) clean++;
  return clean >= 5;
}
/** The weekly grids are made ahead of time, so there is time to be picky. */
export function gridForDay(i, r) { for (;;) { const grid = makeGrid(PLANS[i], r, 24); if (fair(grid)) return grid; } }

/** "EASY-MANGO/2" is the third grid of that run of free play. */
export function nineFor(text) {
  const [name, i] = text.split('/');
  const { code, tier } = runCode(name);
  const plan = PLANS[RUNS[tier].days[Number(i)]];
  return makeGrid({ ...plan, cost: plan.quick ?? plan.cost }, rng(hashCode(`${runSeed(code)}/${Number(i)}`)));
}
