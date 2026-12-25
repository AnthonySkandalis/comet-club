// The rules of Nine Lives: a sudoku in which every number is a cat, and robot vacuums take one step for every number
// you write. Phones and the clubhouse play back the same moves with this file, so once a grid is out in the world
// nothing here may change how it plays. Whole numbers only.
import { rng, hashCode, parseCode } from './generate.js';

export const NINE_EPOCH = '2026-12-21'; // the first Monday
export const DAYS = 7;
/**
 * What the grids are like from Monday to Sunday: size, empty squares, how many cats an average player without tricks
 * loses, and for every vacuum [the step on which it reaches its first square, 1 if it turns a corner, squares per step].
 * plain: it can be done by only ever looking at squares where a single number fits.
 * quick: what it costs in free play, where a phone has to make it in the time it takes to play the grid before.
 */
export const PLANS = [
  { n: 6, blanks: 20, cost: 0.45, plain: true, v: [[3, 0, 1], [9, 0, 1], [15, 0, 1]] },
  { n: 6, blanks: 21, cost: 0.8, v: [[3, 0, 1], [7, 1, 1], [13, 0, 1]] },
  { n: 6, blanks: 22, cost: 1.2, v: [[3, 0, 1], [6, 1, 1], [10, 0, 1], [15, 0, 1]] },
  { n: 9, blanks: 44, cost: 1.5, v: [[4, 0, 1], [12, 0, 1], [20, 0, 1]] },
  { n: 9, blanks: 46, cost: 2.4, v: [[4, 0, 1], [10, 1, 1], [18, 0, 1], [25, 0, 1]] },
  { n: 9, blanks: 47, cost: 3.1, quick: 2.6, v: [[4, 0, 1], [9, 1, 1], [16, 0, 2], [20, 0, 1], [27, 0, 1]] },
  { n: 9, blanks: 48, cost: 3.7, quick: 2.9, v: [[4, 0, 1], [8, 1, 1], [14, 0, 2], [18, 1, 1], [24, 0, 2], [27, 0, 1]] },
];
export const WEEK = PLANS.map((_, i) => i);
/** Free play: five of those in one sitting, for easy, medium and hard. */
export const RUNS = [{ cats: 6, days: [0, 1, 1, 2, 2] }, { cats: 9, days: [1, 2, 3, 3, 4] }, { cats: 9, days: [2, 4, 5, 5, 6] }];
const HOLD = 4; // how long a loaf keeps a vacuum busy
const NAP = 2; // how much later vacuums start after a catnap
const EARLY = 1; // how many squares an early bird has filled in before you start
const MOST = 2; // cats that can run off before the others hide and the grid is over
const FEW = 3; // every grid starts with at least this many cats that play in it
export const MISSED = 2; // what a grid costs that wasn't played by Sunday night: never less than playing it badly
export const ROOM = 9; // with this many cats at home there is no room for somebody else's

export const mondayOf = (key) => { const d = new Date(key + 'T00:00:00Z'); return new Date(d - ((d.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10); };
/** 1 for the first week. Below 1 the game wasn't there yet. */
export const nineNumber = (key) => Math.floor((Date.parse(key) - Date.parse(NINE_EPOCH)) / 604800000) + 1;
/** 0 for Monday. */
export const dayOfWeek = (key) => (new Date(key + 'T00:00:00Z').getUTCDay() + 6) % 7;

// ---- Grids -------------------------------------------------------------------

const shapes = {};
/** Everything about a size that never changes. 6: boxes two rows high and three wide. 9: the usual. */
export function shape(n) {
  if (shapes[n]) return shapes[n];
  const bh = n === 9 ? 3 : 2;
  const bw = n / bh;
  const row = [];
  const col = [];
  const box = [];
  for (let c = 0; c < n * n; c++) {
    row.push(Math.floor(c / n));
    col.push(c % n);
    box.push(Math.floor(row[c] / bh) * (n / bw) + Math.floor(col[c] / bw));
  }
  const units = [row, col, box].flatMap((of) => Array.from({ length: n }, (_, i) => of.flatMap((x, c) => (x === i ? [c] : []))));
  return (shapes[n] = { n, bw, bh, row, col, box, units, all: (1 << n) - 1 });
}
/** Do these two squares share a row, column or box? */
export const related = (s, a, b) => s.row[a] === s.row[b] || s.col[a] === s.col[b] || s.box[a] === s.box[b];

/**
 * A line is a number: 0 to n-1 are the rows from the left, then rows from the right, columns from the top and columns
 * from the bottom. A route goes in along one and, if it turns, out along another, back to where that one starts.
 */
export function routeOf(n, [way, out]) {
  const line = (k) => { const side = Math.floor(k / n); const i = k % n; return Array.from({ length: n }, (_, j) => { const x = side % 2 ? n - 1 - j : j; return side < 2 ? i * n + x : x * n + i; }); };
  const a = line(way);
  if (out < 0) return a;
  const b = line(out);
  const turn = a.findIndex((c) => b.includes(c));
  return [...a.slice(0, turn + 1), ...b.slice(0, b.indexOf(a[turn])).reverse()];
}
/**
 * How a grid is written down: g has a digit for a printed number and a letter for an empty square (a is 1),
 * v has [way in, way out or -1, the step on which it reaches its first square, squares per step] for every vacuum.
 */
export function unpack({ g, v }) {
  const n = g.length === 81 ? 9 : 6;
  const sol = [...g].map((x) => (x > '9' ? x.charCodeAt(0) - 96 : Number(x)));
  return { n, sol, printed: [...g].map((x) => x <= '9'), vacs: v.map(([way, out, from, speed]) => ({ path: routeOf(n, [way, out]), from, speed })) };
}
export const pack = (n, sol, printed, v) => ({ g: sol.map((d, c) => (printed[c] ? String(d) : String.fromCharCode(96 + d))).join(''), v });

/** The first Monday uses the first seven grids, and so on. */
export const gridOf = (bank, monday, i) => { const w = nineNumber(monday) - 1; const weeks = Math.floor(bank.length / DAYS); return bank[(((w % weeks) + weeks) % weeks) * DAYS + i]; };

// ---- Tricks --------------------------------------------------------------------

export const TRICKS = ['zoomies', 'loaf', 'nosy', 'copycat', 'fearless', 'mum', 'early', 'box', 'purr', 'pounce', 'catnap'];

// ---- Playing one grid ------------------------------------------------------------

/**
 * One grid being played. cats[d] is how many cats with number d are at home, tricks[d] what they know.
 * write() and hint() take a turn and return what happened, in order; `moves` is all that has to be kept.
 */
export class Grid {
  constructor(puzzle, { cats, tricks, done, most = MOST }) {
    this.n = puzzle.n;
    this.s = shape(puzzle.n);
    this.sol = puzzle.sol;
    this.at = puzzle.sol.map((d, c) => (puzzle.printed[c] ? d : 0));
    this.printed = puzzle.printed;
    this.sat = puzzle.sol.map(() => false); // a cat is sitting here, as long as it is still at home
    this.seen = puzzle.sol.map(() => false); // you know who lives here, but haven't written it yet
    this.cats = [...cats];
    this.tricks = tricks;
    this.used = {}; // tricks that are gone after one go
    this.gone = []; // who ran off in this grid and hasn't come back, in order
    this.most = most;
    this.owed = 0; // steps the vacuums still get for hints, after your next number
    this.practice = done === 0; // the first cat that runs away in the first grid comes back
    this.moves = [];
    this.over = false;
    const nap = this.whoKnow('catnap').length * NAP;
    this.vacs = puzzle.vacs.map((v) => ({ path: v.path, speed: v.speed, wait: v.from + nap - 1, at: 0, hold: 0, off: false }));
    this.early = [];
    for (const d of this.whoKnow('early')) for (let i = 0; i < EARLY; i++) { const c = this.urgent((x) => this.sol[x] === d); if (c >= 0) { this.sit(c); this.early.push(c); } }
    this.check();
  }

  knows(d, trick) { return this.cats[d] > 0 && Boolean(this.tricks[d]?.includes(trick)) && !(this.used[trick]?.includes(d)); }
  whoKnow(trick) { const out = []; for (let d = 1; d <= this.n; d++) if (this.knows(d, trick)) out.push(d); return out; }
  /** Is there a cat in this square that knows the trick? */
  cat(c, trick) { return this.sat[c] && this.knows(this.at[c], trick); }
  sit(c) { this.at[c] = this.sol[c]; this.sat[c] = true; this.seen[c] = false; }

  /** Where a vacuum will be: [square, after how many more numbers] for everything still ahead of it. */
  ahead(v) {
    const out = [];
    let { at, wait, hold } = v;
    for (let k = 1; !v.off && at < v.path.length; k++) {
      if (hold) { hold--; continue; }
      if (wait) { wait--; continue; }
      for (let i = 0; i < v.speed && at < v.path.length; i++) {
        const c = v.path[at++];
        out.push([c, Math.max(1, k - this.owed)]);
        if (this.at[c] && this.knows(this.at[c], 'loaf')) { hold = HOLD; break; }
      }
    }
    return out;
  }
  /**
   * For every square: after how many more numbers the first vacuum gets to it, going by what you can see. 0 if none
   * will, or if it's filled in.
   */
  dues() {
    const due = this.at.map(() => 0);
    for (const v of this.vacs) for (const [c, k] of this.ahead(v)) if (!this.at[c] && (!due[c] || k < due[c])) due[c] = k;
    return due;
  }
  /** The empty square a vacuum gets to first, out of the ones that fit. */
  urgent(fits, due = this.dues()) {
    let best = -1;
    for (let c = 0; c < this.at.length; c++) if (!this.at[c] && fits(c) && (best < 0 || (due[c] || 999) < (due[best] || 999))) best = c;
    return best;
  }
  /** Who can live in each empty square, going by the numbers you can see: bit 0 is a 1. */
  fits() {
    const { row, col, box, all, n } = this.s;
    const r = new Array(n).fill(0);
    const k = new Array(n).fill(0);
    const b = new Array(n).fill(0);
    this.at.forEach((d, c) => { if (d) { const m = 1 << (d - 1); r[row[c]] |= m; k[col[c]] |= m; b[box[c]] |= m; } });
    return this.at.map((d, c) => (d ? 0 : all & ~(r[row[c]] | k[col[c]] | b[box[c]])));
  }
  /** Squares that can be worked out right now, the way everybody does it: only one number fits, or it fits nowhere else in a row, column or box. */
  ready(m = this.fits()) {
    const { units, row, col, box, n } = this.s;
    const once = units.map((u) => { let one = 0; let two = 0; for (const c of u) { two |= one & m[c]; one |= m[c]; } return one & ~two; });
    const out = [];
    for (let c = 0; c < m.length; c++) if (m[c] && (!(m[c] & (m[c] - 1)) || (m[c] & (once[row[c]] | once[n + col[c]] | once[2 * n + box[c]])))) out.push(c);
    return out;
  }
  /** A square that already shows this number and shares a row, column or box with c. -1 if there is none. */
  clash(c, d) { return this.at.findIndex((x, i) => x === d && i !== c && related(this.s, i, c)); }

  get lost() { return this.gone.length; }

  /** Nothing left for the vacuums to reach, or too many cats gone: everybody else finds their own place. */
  check() {
    if (this.lost < this.most && this.vacs.some((v) => !v.off && v.path.slice(v.at).some((c) => !this.at[c]))) return false;
    this.rest = this.at.flatMap((d, c) => (d ? [] : [c]));
    this.rest.forEach((c) => this.sit(c));
    return (this.over = true);
  }

  /**
   * Somebody runs off, because of a vacuum or a wrong number: the cat that belongs in c. If that one is gone already, a
   * vacuum does no harm, but a wrong number scares the cat you sent there. The square is filled in either way.
   */
  scare(c, say, wrong = 0) {
    const lives = this.sol[c];
    const d = wrong && !this.cats[lives] ? wrong : lives;
    this.at[c] = lives;
    this.seen[c] = false;
    if (!this.cats[d]) { say.push({ t: 'nobody', c, d }); return; }
    const calm = this.knows(d, 'fearless') ? c : wrong ? -1 : this.s.units[2 * this.n + this.s.box[c]].find((x) => this.cat(x, 'purr')) ?? -1;
    if (calm >= 0) { this.sat[c] = d === lives; say.push({ t: 'calm', c, d, by: calm }); return; }
    if (this.practice) { this.practice = false; this.sat[c] = true; say.push({ t: 'practice', c, d }); return; }
    this.cats[d]--;
    const mum = this.whoKnow('mum').find((x) => x !== d);
    if (mum) {
      (this.used.mum ??= []).push(mum);
      this.cats[d]++;
      this.sat[c] = d === lives;
      say.push({ t: 'mum', c, d, by: mum });
      return;
    }
    this.gone.push(d);
    say.push({ t: 'lost', c, d, left: this.cats[d] });
  }

  /** Every vacuum takes its step. */
  step(say) {
    this.vacs.forEach((v, i) => {
      if (v.off || v.at >= v.path.length) return;
      if (v.hold) { v.hold--; say.push({ t: 'held', v: i }); return; }
      if (v.wait) { v.wait--; return; }
      for (let k = 0; k < v.speed && v.at < v.path.length && this.lost < this.most; k++) {
        const c = v.path[v.at++];
        say.push({ t: 'drive', v: i, c });
        if (!this.at[c]) {
          this.scare(c, say);
          if (this.knows(this.at[c], 'fearless')) { v.off = true; say.push({ t: 'broke', v: i, c }); break; }
        } else if (this.knows(this.at[c], 'loaf')) { v.hold = HOLD; say.push({ t: 'loaf', v: i, c }); break; }
      }
    });
  }

  /** Writes d in square c. Null if that isn't a move: it costs nothing and nothing changes. */
  write(c, d) {
    if (this.over || this.at[c] !== 0 || !Number.isInteger(d) || d < 1 || d > this.n || this.clash(c, d) >= 0 || (this.seen[c] && d !== this.sol[c])) return null;
    const say = [];
    const right = d === this.sol[c];
    this.moves.push(c * 10 + d);
    if (!right) {
      say.push({ t: 'wrong', c, d });
      this.scare(c, say, d);
    } else {
      const next = this.vacs.filter((v) => this.knows(d, 'pounce') && !v.off && v.path.indexOf(c) >= v.at);
      this.sit(c);
      say.push({ t: 'write', c, d });
      for (const v of next) { v.off = true; say.push({ t: 'pounce', v: this.vacs.indexOf(v), c }); }
      const wrote = [c];
      if (this.knows(d, 'copycat')) {
        const x = this.urgent((y) => this.sol[y] === d);
        if (x >= 0) { this.sit(x); wrote.push(x); say.push({ t: 'copy', c: x, by: c }); }
      }
      if (this.whoKnow('box').length && this.gone.length && wrote.some((y) => this.s.units[2 * this.n + this.s.box[y]].every((x) => this.at[x]))) {
        const back = this.gone.pop();
        this.cats[back]++;
        say.push({ t: 'back', d: back, by: c });
      }
    }
    // A wrong number costs a cat or a step, never both: one slip shouldn't cost two cats, and it shouldn't pay either.
    const paid = say.some((e) => e.t === 'lost' || e.t === 'mum' || e.t === 'practice');
    const zoom = right && this.knows(d, 'zoomies');
    if (zoom) say.push({ t: 'zoom', c });
    for (let k = this.owed + (paid || zoom ? 0 : 1); k > 0; k--) this.step(say);
    this.owed = 0;
    if (this.check()) say.push({ t: 'over' });
    else if (right && this.knows(d, 'nosy')) {
      // After the vacuums have moved, or it would only see who has just been scared off.
      const x = this.urgent((y) => !this.seen[y]);
      if (x >= 0) { this.seen[x] = true; say.push({ t: 'peek', c: x, by: c }); }
    }
    return say;
  }

  /**
   * Shows who lives in the most urgent square that can be worked out, or in one that can't, if it is about to be too
   * late for that. The vacuums get an extra step for it after your next number.
   */
  hint() {
    const c = this.hintAt();
    if (c < 0) return null;
    this.moves.push(0);
    this.seen[c] = true;
    this.owed++;
    return [{ t: 'hint', c }];
  }
  hintAt() {
    if (this.over) return -1;
    const due = this.dues();
    const worry = this.urgent((c) => due[c], due);
    if (worry >= 0 && due[worry] <= 2 && !this.seen[worry]) return worry;
    const rank = (c) => (due[c] || (worry >= 0 && related(this.s, c, worry) ? 400 : 999));
    return this.ready().filter((c) => !this.seen[c]).reduce((a, c) => (a < 0 || rank(c) < rank(a) ? c : a), -1);
  }

  /** Plays one stored move: a number is square times ten plus the number written, 0 asks for a hint. */
  play(move) { return move ? this.write(Math.floor(move / 10), move % 10) : this.hint(); }
}

/** Plays a finished grid back. Null if the moves don't add up or stop too early. */
export function replay(puzzle, state, moves) {
  if (!Array.isArray(moves) || moves.length > 120) return null;
  const g = new Grid(puzzle, state);
  for (const m of moves) if (!Number.isInteger(m) || m < 0 || !g.play(m)) return null;
  return g.over ? g : null;
}

// ---- A run: a week, or one sitting of free play ------------------------------------

/**
 * What you take from one grid to the next. turn counts every change, lost has the cats that ran off in each grid (null: not
 * played yet, they can be played in any order), pick means that you still have to choose a trick.
 */
export const newRun = (cats = 9, count = DAYS) => ({ turn: 0, done: 0, cats: Array.from({ length: 10 }, (_, d) => (d >= 1 && d <= cats ? 1 : 0)), tricks: {}, pick: false, lost: Array(count).fill(null) });
export const home = (run) => run.cats.reduce((a, b) => a + b, 0);
/** What a week is worth if it ended now. Grids before `first` cost nothing: that's for somebody's very first week. */
export const score = (run, first = 0) => Math.max(0, home(run) - MISSED * run.lost.slice(first).filter((x) => x === null).length);
const learn = (tricks, d, trick) => ({ ...tricks, [d]: [...(tricks[d] || []), trick] });
/** The size of the smallest grid still to come, 0 if there is none. days says which plan each grid follows. */
const ahead = (run, days) => days.reduce((n, p, i) => (run.lost[i] !== null || (n && n < PLANS[p].n) ? n : PLANS[p].n), 0);

/** The run after grid i. When a house gets too quiet, new cats move in: enough of those that play in the next grid. */
export function afterGrid(run, i, grid, seed, days = WEEK) {
  const next = { ...run, turn: run.turn + 1, done: run.done + 1, cats: [...grid.cats], tricks: {}, lost: run.lost.map((x, k) => (k === i ? grid.lost : x)) };
  const n = ahead(next, days);
  next.pick = n > 0;
  for (let d = 1; d <= 9; d++) {
    const left = (run.tricks[d] || []).filter((t) => !grid.used[t]?.includes(d));
    if (grid.cats[d] && left.length) next.tricks[d] = left;
  }
  const there = (d) => next.cats[d] > 0;
  const some = mix([1, 2, 3, 4, 5, 6, 7, 8, 9].slice(0, n), rng(hashCode(`${seed}/new/${next.done}`)));
  for (const d of some.filter((x) => !there(x))) if (some.filter(there).length < FEW) next.cats[d] = 1;
  return next;
}

const mix = (list, r) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Which of your cats would learn something: one that plays in the next grid, and rather one that knows nothing yet. */
function pupils(run, seed, n) {
  const all = mix([1, 2, 3, 4, 5, 6, 7, 8, 9], rng(hashCode(seed))).filter((d) => run.cats[d]);
  const rank = (d) => (d > n ? 100 : 0) + (run.tricks[d]?.length || 0);
  return all.sort((a, b) => rank(a) - rank(b));
}
/**
 * The three cards after your so-manieth grid: the same tricks for everybody, for whichever of your cats are home. A
 * card that nobody would learn anything from makes way for the next one in the pile.
 */
export function offers(run, seed, days = WEEK) {
  const deck = [0, 1].flatMap((k) => mix(TRICKS, rng(hashCode(`${seed}/deck/${k}`))));
  const who = pupils(run, `${seed}/${run.done}`, ahead(run, days));
  const three = [];
  for (let i = 0; three.length < 3 && who.length; i++) {
    const trick = deck[((run.done - 1) * 3 + i) % deck.length];
    if (three.some((x) => x.trick === trick)) continue;
    const k = who.findIndex((d) => i >= deck.length || !run.tricks[d]?.includes(trick));
    if (k >= 0) three.push({ trick, cat: who.splice(k, 1)[0] });
  }
  return three;
}
export function afterPick(run, seed, choice, days = WEEK) {
  const card = run.pick && offers(run, seed, days)[choice];
  return card ? { ...run, turn: run.turn + 1, tricks: learn(run.tricks, card.cat, card.trick), pick: false } : null;
}

// Runaways. A stray is { id, cat, trick }: it always knows something, even if it only picked it up on the road.
export const seedOf = (monday) => `nine/${monday}`;
export const strayTrick = (stray, seed) => stray.trick || mix(TRICKS, rng(hashCode(`${seed}/stray/${stray.id}`)))[0];
const add = (run, stray) => ({ ...run, turn: run.turn + 1, cats: run.cats.map((k, d) => (d === stray.cat ? k + 1 : k)) });
/** It moves in with you. Null if your house is full. */
export const keepStray = (run, stray) => (home(run) < ROOM ? add(run, stray) : null);
/** You send it home, and it teaches one of your cats what it knows first. cat: which one, 0 if they all know it already. */
export function thanked(run, stray, seed) {
  const trick = strayTrick(stray, seed);
  const cat = pupils(run, `${seed}/thanks/${stray.id}`, ahead(run, WEEK) || 9).find((d) => !run.tricks[d]?.includes(trick)) ?? 0;
  return { cat, run: { ...run, turn: run.turn + 1, tricks: cat ? learn(run.tricks, cat, trick) : run.tricks } };
}
/** Your own cat is back from somebody's door, and still knows what it knew. */
export function letIn(run, stray, seed) {
  const trick = strayTrick(stray, seed);
  const next = add(run, stray);
  return next.tricks[stray.cat]?.includes(trick) ? next : { ...next, tricks: learn(next.tricks, stray.cat, trick) };
}

// ---- Free play -----------------------------------------------------------------------

export const runCode = (text, tier) => parseCode(text, tier, false);
export const runSeed = (code) => `nine/${code}`;
/** Can it be filled in from here without ever guessing? */
export function solvable(n, sol, printed) {
  const g = new Grid({ n, sol, printed, vacs: [{ path: [0], from: 9, speed: 1 }] }, { cats: [], tricks: {} });
  g.at = sol.map((d, c) => (printed[c] ? d : 0));
  for (;;) {
    const can = g.ready();
    if (!can.length) return g.at.every(Boolean);
    for (const c of can) g.at[c] = sol[c];
  }
}
/** Free play grids are made on the phone, which takes too long to repeat in the clubhouse. This is what they have to look like. */
function proper(grid, plan) {
  const { n } = plan;
  if (typeof grid?.g !== 'string' || grid.g.length !== n * n || !/^[1-9a-i]+$/.test(grid.g) || !Array.isArray(grid.v) || grid.v.length !== plan.v.length) return false;
  const lines = grid.v.every((v, i) => {
    const [from, turns, speed] = plan.v[i];
    return Array.isArray(v) && v.length === 4 && v.every(Number.isInteger) && v[0] >= 0 && v[0] < 4 * n && v[2] === from && v[3] === speed
      && (turns ? v[1] >= 0 && v[1] < 4 * n && (v[0] < 2 * n) !== (v[1] < 2 * n) : v[1] === -1);
  });
  if (!lines) return false;
  const { sol, printed } = unpack(grid);
  return printed.filter((x) => !x).length === plan.blanks && shape(n).units.every((u) => u.reduce((m, c) => m | (1 << (sol[c] - 1)), 0) === shape(n).all);
}
/** Plays a whole run of free play back: log has { moves, pick } for every grid. Null if it doesn't add up. */
export function playRun(code, grids, log) {
  const { tier } = runCode(code);
  const { cats, days } = RUNS[tier];
  const seed = runSeed(code);
  if (!Array.isArray(grids) || !Array.isArray(log) || grids.length !== days.length || log.length !== days.length) return null;
  let run = newRun(cats, days.length);
  for (let i = 0; i < days.length; i++) {
    const grid = proper(grids[i], PLANS[days[i]]) && replay(unpack(grids[i]), run, log[i]?.moves);
    if (!grid) return null;
    run = afterGrid(run, i, grid, seed, days);
    if (run.pick) run = afterPick(run, seed, log[i].pick, days);
    if (!run) return null;
  }
  return { run, home: home(run), lost: run.lost.reduce((a, b) => a + b, 0) };
}
