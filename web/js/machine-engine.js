// The Sunday Machine: drawings turned solid, and a comet dropped on top. Shared by the browser and the Worker,
// so like engine.js it uses only + - * / and Math.sqrt (plus integer rounding).
import { rng, hashCode } from './generate.js';

export const BENCH_W = 360;
export const BENCH_H = 540;
export const COMET_R = 11;
export const HOME_R = 26;
export const DROPS = 5;
export const PARTS_MAX = 6;
export const TURNS = 24; // a full circle, in steps of 15 degrees
export const RATE = 480; // ticks per second
const PULL = 520;
const LIMIT = 20 * RATE;
const PART = 130; // the longer side of a drawing once it is on the bench
const CELL = 20;
const GAP = 9; // parts may not come closer than this, so no comet can touch two at once by cheating

const S = 0.25881904510252074; // sine of 15, 30, 45, 60 and 75 degrees, written out so that every phone has the same ones
const QUARTER = [[1, 0], [0.9659258262890683, S], [0.8660254037844386, 0.5], [0.7071067811865476, 0.7071067811865476], [0.5, 0.8660254037844386], [S, 0.9659258262890683]];
const turned = (t) => { let [c, s] = QUARTER[t % 6]; for (let q = Math.floor(t / 6); q > 0; q--) [c, s] = [-s, c]; return [c, s]; };

export const isSunday = (key) => new Date(key + 'T00:00:00Z').getUTCDay() === 0;

/** Where the comet drops from and where it wants to go. Different every day, so practice never gives Sunday away. */
export function benchOfDay(key) {
  const rand = rng(hashCode(`bench ${key}`));
  const flip = rand() < 0.5;
  const side = (x) => (flip ? BENCH_W - x : x);
  return { drop: [side(56 + Math.floor(rand() * 70)), 34], home: [side(236 + Math.floor(rand() * 80)), 390 + Math.floor(rand() * 105)] };
}

/** A drawing shrunk to fit the hand: strokes as [[x, y], ...] round its own middle. */
export function solid(lines) {
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const l of lines) for (let i = 0; i < l.length; i += 2) { x0 = Math.min(x0, l[i]); x1 = Math.max(x1, l[i]); y0 = Math.min(y0, l[i + 1]); y1 = Math.max(y1, l[i + 1]); }
  const k = PART / Math.max(1, x1 - x0, y1 - y0);
  return lines.map((l) => { const out = []; for (let i = 0; i < l.length; i += 2) out.push([(l[i] - (x0 + x1) / 2) * k, (l[i + 1] - (y0 + y1) / 2) * k]); return out; });
}
/** A part where it stands. place: [part, x, y, turn, flip]. */
export function put(shape, [, x, y, turn, flip]) {
  const [c, s] = turned(turn);
  return shape.map((l) => l.map(([a, b]) => { const u = flip ? -a : a; return [x + u * c - b * s, y + u * s + b * c]; }));
}

/** A part as dots no more than 6 apart, [x, y, x, y, ...], and the box they fit in. */
function dotted(placed) {
  const dots = [];
  const box = [Infinity, -Infinity, Infinity, -Infinity];
  for (const l of placed) for (let i = 1; i < l.length; i++) {
    const [ax, ay] = l[i - 1];
    const dx = l[i][0] - ax;
    const dy = l[i][1] - ay;
    const n = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy) / 6));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) {
      const x = ax + (dx * k) / n;
      const y = ay + (dy * k) / n;
      dots.push(x, y);
      if (x < box[0]) box[0] = x;
      if (x > box[1]) box[1] = x;
      if (y < box[2]) box[2] = y;
      if (y > box[3]) box[3] = y;
    }
  }
  return { dots, box };
}
/** Is any dot closer than r to this spot? */
function touches({ dots, box }, x, y, r) {
  if (x < box[0] - r || x > box[1] + r || y < box[2] - r || y > box[3] + r) return false;
  for (let i = 0; i < dots.length; i += 2) if ((dots[i] - x) * (dots[i] - x) + (dots[i + 1] - y) * (dots[i + 1] - y) < r * r) return true;
  return false;
}
function meet(a, b) {
  if (a.box[0] > b.box[1] + GAP || b.box[0] > a.box[1] + GAP || a.box[2] > b.box[3] + GAP || b.box[2] > a.box[3] + GAP) return false;
  for (let i = 0; i < a.dots.length; i += 2) if (touches(b, a.dots[i], a.dots[i + 1], GAP)) return true;
  return false;
}
/** Which parts are somewhere they can't be: off the bench, on the hatch or the hole, or against another part. */
export function trouble(bench, places) {
  const bad = new Set();
  const parts = places.map(dotted);
  parts.forEach((p, i) => {
    const [x0, x1, y0, y1] = p.box;
    if (x0 < 2 || x1 > BENCH_W - 2 || y0 < 2 || y1 > BENCH_H - 2 || touches(p, ...bench.drop, 30) || touches(p, ...bench.home, HOME_R + 8)) bad.add(i);
    for (let j = 0; j < i; j++) if (meet(p, parts[j])) { bad.add(i); bad.add(j); }
  });
  return bad;
}

/** Whole numbers, each part used once, everything where it is allowed to be. Returns the placed parts, or null. */
export function assemble(bench, shapes, machine) {
  if (!Array.isArray(machine) || !machine.length || machine.length > PARTS_MAX) return null;
  const ok = machine.every((m) => Array.isArray(m) && m.length === 5 && m.every(Number.isInteger) && shapes[m[0]] && m[1] >= 0 && m[1] <= BENCH_W && m[2] >= 0 && m[2] <= BENCH_H && m[3] >= 0 && m[3] < TURNS && (m[4] === 0 || m[4] === 1));
  if (!ok || new Set(machine.map((m) => m[0])).size !== machine.length) return null;
  const places = machine.map((m) => put(shapes[m[0]], m));
  return trouble(bench, places).size ? null : places;
}

/** The comet on its way down. Call step() until `over`: 'home', 'lost', 'stuck' or 'late'. */
export class Ride {
  constructor(bench, places) {
    this.bench = bench;
    [this.x, this.y] = bench.drop;
    this.vx = 0;
    this.vy = 0;
    this.tick = 0;
    this.over = null;
    this.touched = []; // parts in the order they were first touched
    this.still = 0;
    this.air = RATE; // ticks since anything was touched
    // Which lines could be touched from each square of the bench.
    this.cols = Math.ceil((BENCH_W + 2 * CELL) / CELL);
    this.cells = new Map();
    places.forEach((strokes, part) => strokes.forEach((l) => {
      for (let i = 1; i < l.length; i++) {
        const [ax, ay] = l[i - 1];
        const [bx, by] = l[i];
        const s = { ax, ay, dx: bx - ax, dy: by - ay, part };
        s.l2 = s.dx * s.dx + s.dy * s.dy;
        if (s.l2 === 0) continue;
        const cell = (v) => Math.floor(v / CELL);
        for (let r = cell(Math.min(ay, by) - COMET_R); r <= cell(Math.max(ay, by) + COMET_R); r++) {
          for (let c = cell(Math.min(ax, bx) - COMET_R); c <= cell(Math.max(ax, bx) + COMET_R); c++) {
            const k = r * 100 + c;
            if (!this.cells.has(k)) this.cells.set(k, []);
            this.cells.get(k).push(s);
          }
        }
      }
    }));
  }

  /** One tick. Returns null, or { part, v } for a bump worth hearing (part -1 is the side of the bench). */
  step() {
    if (this.over) return null;
    const dt = 1 / RATE;
    this.tick++;
    this.vy += PULL * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    let news = null;
    let contact = false;
    const bump = (nx, ny, deep, part, bounce) => {
      this.x += nx * deep;
      this.y += ny * deep;
      const vn = this.vx * nx + this.vy * ny;
      contact = true;
      if (part >= 0 && !this.touched.includes(part)) { this.touched.push(part); news = { part, v: Math.max(0, -vn), first: true }; }
      if (vn >= 0) return;
      this.vx -= bounce * vn * nx;
      this.vy -= bounce * vn * ny;
      if (-vn > 40 && this.air > 12) news ??= { part, v: -vn, first: false };
    };
    if (this.x < COMET_R) bump(1, 0, COMET_R - this.x, -1, 1.5);
    if (this.x > BENCH_W - COMET_R) bump(-1, 0, this.x - BENCH_W + COMET_R, -1, 1.5);
    const near = this.cells.get(Math.floor(this.y / CELL) * 100 + Math.floor(this.x / CELL));
    if (near) for (const s of near) {
      let t = ((this.x - s.ax) * s.dx + (this.y - s.ay) * s.dy) / s.l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const nx = this.x - s.ax - t * s.dx;
      const ny = this.y - s.ay - t * s.dy;
      const q = nx * nx + ny * ny;
      if (q >= COMET_R * COMET_R || q === 0) continue;
      const d = Math.sqrt(q);
      bump(nx / d, ny / d, COMET_R - d, s.part, 1.3);
    }
    this.air = contact ? 0 : this.air + 1;
    const hx = this.bench.home[0] - this.x;
    const hy = this.bench.home[1] - this.y;
    if (hx * hx + hy * hy < HOME_R * HOME_R) this.over = 'home';
    else if (this.y > BENCH_H + 30) this.over = 'lost';
    else if (this.tick >= LIMIT) this.over = 'late';
    else if (this.vx * this.vx + this.vy * this.vy < 9) { if (++this.still > RATE / 2) this.over = 'stuck'; } else this.still = 0;
    return news;
  }
}

/** A whole ride: { over, score, ticks, touched }. One point for every drawing touched, if the comet gets home. */
export function rideOut(bench, places) {
  const r = new Ride(bench, places);
  while (!r.over) r.step();
  return { over: r.over, score: r.over === 'home' ? r.touched.length : 0, ticks: r.tick, touched: r.touched };
}
