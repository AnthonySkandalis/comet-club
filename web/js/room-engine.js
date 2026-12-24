// Elbow Room: seat one comet in every row, column and colour, with no two touching.
// Shared by the game, the Worker and the puzzle generator. Like generate.js, changing how
// puzzles are drawn changes every code people have shared.
import { rng, hashCode, parseCode } from './generate.js';

export const SIZES = [7, 8, 9]; // easy, medium, hard
export const ROOM_EPOCH = '2026-12-24';
export const HINT_MS = 20000; // each hint adds this to your time
/** 83000 -> "1:23" */
export const clock = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/** A puzzle is { n, map }: map has one letter per square, row by row, naming its colour. */
export const regionsOf = ({ map }) => Array.from(map, (c) => c.charCodeAt(0) - 97);

const touching = (a, b, n) => Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1 && Math.abs((a % n) - (b % n)) <= 1;

/** Squares (0..n*n-1) whose comets break a rule. */
export function clashes(puzzle, comets) {
  const { n } = puzzle;
  const reg = regionsOf(puzzle);
  const bad = new Set();
  comets.forEach((a, i) => comets.slice(i + 1).forEach((b) => {
    if (Math.floor(a / n) === Math.floor(b / n) || a % n === b % n || reg[a] === reg[b] || touching(a, b, n)) { bad.add(a); bad.add(b); }
  }));
  return bad;
}
export const isSolved = (puzzle, comets) => Array.isArray(comets) && comets.length === puzzle.n
  && comets.every((c) => Number.isInteger(c) && c >= 0 && c < puzzle.n * puzzle.n) && clashes(puzzle, comets).size === 0;

/** Seats the comets first, then grows a colour around each one. */
function draw(rand, n) {
  const seats = [];
  for (;;) {
    for (let i = 0; i < n; i++) seats[i] = i;
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); const t = seats[i]; seats[i] = seats[j]; seats[j] = t; }
    let ok = true;
    for (let i = 1; i < n && ok; i++) ok = Math.abs(seats[i] - seats[i - 1]) > 1;
    if (ok) break;
  }
  const reg = new Array(n * n).fill(-1);
  const pull = seats.map(() => 0.15 + rand()); // some colours are greedier than others
  seats.forEach((c, r) => { reg[r * n + c] = r; });
  for (let left = n * n - n; left > 0; left--) {
    // Every empty square next to a colour gets a ticket weighted by that colour's pull.
    let total = 0;
    const tickets = [];
    for (let i = 0; i < n * n; i++) {
      if (reg[i] >= 0) continue;
      const c = i % n;
      for (const j of [i - n, i + n, c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1]) {
        if (j >= 0 && j < n * n && reg[j] >= 0) { total += pull[reg[j]]; tickets.push([i, reg[j], total]); }
      }
    }
    const x = rand() * total;
    const [i, k] = tickets.find((t) => x < t[2]) || tickets[tickets.length - 1];
    reg[i] = k;
  }
  return { reg, seats: seats.map((c, r) => r * n + c) };
}

/** Letters the colours in reading order, so the map gives nothing away. */
function toMap(reg) {
  const names = new Map();
  return reg.map((k) => { if (!names.has(k)) names.set(k, String.fromCharCode(97 + names.size)); return names.get(k); }).join('');
}

/** Hands one square on a border to the colour next door, keeping every colour in one piece. Returns an undo, or null. */
function nudge(reg, seats, n, rand, min) {
  const i = Math.floor(rand() * n * n);
  const side = Math.floor(rand() * 4);
  const j = [i - n, i + n, i % n > 0 ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1][side];
  if (j < 0 || j >= n * n || reg[i] === reg[j] || seats.includes(i)) return null;
  const from = reg[i];
  let size = 0;
  for (const k of reg) if (k === from) size++;
  if (size <= min) return null;
  reg[i] = reg[j];
  // Still in one piece? Walk it from its comet.
  const stack = [seats[from]];
  const seen = new Uint8Array(n * n);
  seen[seats[from]] = 1;
  let count = 0;
  while (stack.length) {
    const c = stack.pop();
    count++;
    for (const m of [c - n, c + n, c % n > 0 ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1]) if (m >= 0 && m < n * n && !seen[m] && reg[m] === from) { seen[m] = 1; stack.push(m); }
  }
  if (count !== size - 1) { reg[i] = from; return null; }
  return () => { reg[i] = from; };
}

/**
 * Solves a puzzle the way a person would, never guessing. Returns { done, left, seats, order, steps }.
 * If logic alone gets stuck, done is false and left is how many squares were still undecided.
 * steps counts the deductions beyond "only one square left", so more steps means a harder puzzle.
 */
export function solve(puzzle, known = []) {
  return reason(regionsOf(puzzle), puzzle.n, known);
}
function reason(reg, n, known = []) {
  const open = new Uint8Array(n * n).fill(1);
  const order = [];
  let steps = 0;
  const units = [];
  for (let u = 0; u < n; u++) {
    units.push(Array.from({ length: n }, (_, i) => u * n + i), Array.from({ length: n }, (_, i) => i * n + u), []);
  }
  reg.forEach((k, i) => units[k * 3 + 2].push(i));
  const sees = (a, b) => a !== b && (Math.floor(a / n) === Math.floor(b / n) || a % n === b % n || reg[a] === reg[b] || touching(a, b, n));
  const seat = (c) => { order.push(c); open[c] = 2; for (let i = 0; i < n * n; i++) if (open[i] === 1 && sees(i, c)) open[i] = 0; };
  known.forEach((c) => { if (open[c] === 1) seat(c); });
  const line = [(i) => Math.floor(i / n), (i) => i % n];

  for (;;) {
    if (order.length === n) return { done: true, left: 0, seats: [...order].sort((a, b) => a - b), order, steps };
    const stuck = () => ({ done: false, left: open.reduce((k, v) => k + (v === 1), 0), order, steps });
    let moved = false;
    const live = units.filter((u) => !u.some((i) => open[i] === 2)).map((u) => u.filter((i) => open[i] === 1));
    if (live.some((u) => !u.length)) return stuck();
    const single = live.find((u) => u.length === 1);
    if (single) { seat(single[0]); continue; }
    for (const u of live) {
      if (u.length > 6) continue;
      for (let i = 0; i < n * n; i++) if (open[i] === 1 && !u.includes(i) && u.every((c) => sees(c, i))) { open[i] = 0; moved = true; }
    }
    if (moved) { steps++; continue; }
    // k colours that only fit in k lines own those lines, and the other way round.
    for (let k = 1; k <= 3 && !moved; k++) {
      for (const of of line) {
        const masks = new Array(n).fill(0); // colour -> lines it can still use
        for (let i = 0; i < n * n; i++) if (open[i] === 1) masks[reg[i]] |= 1 << of(i);
        for (let set = 1; set < 1 << n && !moved; set++) {
          let bits = 0;
          for (let x = set; x; x &= x - 1) bits++;
          if (bits !== k) continue;
          let inside = 0; let count = 0;
          let touched = 0; let hits = 0;
          for (let c = 0; c < n; c++) {
            if (!masks[c]) continue;
            if ((masks[c] & ~set) === 0) { inside |= 1 << c; count++; }
            if (masks[c] & set) { touched |= 1 << c; hits++; }
          }
          let usable = 0; // lines in the set that still need a comet
          for (let l = 0; l < n; l++) if (set & (1 << l) && masks.some((m) => m & (1 << l))) usable++;
          if (usable !== k) continue;
          if (count > k || hits < k) return stuck();
          for (let i = 0; i < n * n; i++) {
            if (open[i] !== 1) continue;
            const inSet = (set & (1 << of(i))) !== 0;
            const mine = 1 << reg[i];
            if ((count === k && inSet && !(inside & mine)) || (hits === k && !inSet && touched & mine)) { open[i] = 0; moved = true; }
          }
          if (moved) steps += k;
        }
        if (moved) break;
      }
    }
    if (!moved) return stuck();
  }
}

// Per difficulty: how much reshaping to try, how many deductions it should take, and how many
// one-square colours to allow (those simply give a comet away).
const RULES = [
  { tries: 800, steps: [1, 5], gifts: 1 },
  { tries: 1500, steps: [3, 9], gifts: 0 },
  { tries: 3000, steps: [5, 99], gifts: 0 },
];

/** Draws a puzzle, then reshapes its colours until it can be reasoned out and suits the difficulty. */
export function drawRoom(rand, tier) {
  const n = SIZES[tier];
  const { tries, steps, gifts } = RULES[tier];
  for (;;) {
    const { reg, seats } = draw(rand, n);
    let now = reason(reg, n);
    for (let i = 0; i < tries && !now.done; i++) {
      const undo = nudge(reg, seats, n, rand, 2);
      if (!undo) continue;
      const next = reason(reg, n);
      // Now and then accept a small step back, to climb out of dead ends.
      if (next.left <= now.left + (rand() < 0.05 ? 4 : 0)) now = next; else undo();
    }
    const sizes = new Array(n).fill(0);
    for (const k of reg) sizes[k]++;
    if (now.done && now.steps >= steps[0] && now.steps <= steps[1] && sizes.filter((x) => x < 2).length <= gifts) return { n, map: toMap(reg) };
  }
}

export const roomCode = (text, tier) => parseCode(text, tier, false);
export function roomFor(text) {
  const { code, tier } = roomCode(text);
  return drawRoom(rng(hashCode(`ROOM:${code}`)), tier);
}

/** Gentler at the start of the week, like a newspaper. */
export const tierOfDay = (key) => [2, 0, 0, 1, 1, 1, 2][new Date(key + 'T00:00:00Z').getUTCDay()];
export const roomNumber = (key) => Math.round((Date.parse(key) - Date.parse(ROOM_EPOCH)) / 86400000) + 1;
export function roomOfDay(rooms, key) {
  const i = (((roomNumber(key) - 1) % rooms.length) + rooms.length) % rooms.length;
  const map = rooms[i];
  return { n: Math.sqrt(map.length), map };
}
