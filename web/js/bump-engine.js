// Bump in the Dark: what gets drawn, how a comet bounces about in the dark and what it lights up. Shared by the
// browser and the Worker. Like engine.js it sticks to + - * / and Math.sqrt, so a replay is the same everywhere.
import { rng, hashCode } from './generate.js';
import { FAMILIES } from './bump-words.js';

export const BUMP_EPOCH = '2026-12-24';
export const PAPER_W = 300;
export const PAPER_H = 360;
export const THROWS = 5; // comets per drawing
export const INK = 2200; // how much line fits in the pen
export const POINTS_MAX = 220;
export const STROKES_MAX = 24;
const BOUNCES = 6;
const GLOW = 21; // how much line lights up either side of a touch

export const bumpNumber = (key) => Math.round((Date.parse(key) - Date.parse(BUMP_EPOCH)) / 86400000) + 1;
const gap = (ax, ay, bx, by) => Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay));
const shuffled = (list, rand) => {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

const PER_DAY = 4;
/** The four families a day's words come from. Every family comes round once before any comes back. */
function familiesOf(key) {
  const n = Math.max(1, bumpNumber(key)) - 1;
  const days = Math.floor(FAMILIES.length / PER_DAY);
  const order = shuffled(FAMILIES, rng(hashCode(`bump ${Math.floor(n / days)}`)));
  return order.slice((n % days) * PER_DAY, (n % days) * PER_DAY + PER_DAY);
}
/** The twelve things drawn on a day, which are also the twelve answers to choose from the day after. */
export const wordsDrawnOn = (key) => familiesOf(key).flat().sort();
/** The three a player gets to pick from: never two that look alike. */
export function dealt(key, playerId) {
  const rand = rng(hashCode(`deal ${key} ${playerId}`));
  return shuffled(familiesOf(key), rand).slice(0, 3).map((f) => f[Math.floor(rand() * f.length)]);
}
/** Twelve answers that include `word`, for a drawing that is not from the club. */
export function wordsAround(word, seed) {
  const own = FAMILIES.find((f) => f.includes(word));
  const rest = shuffled(FAMILIES.filter((f) => f !== own), rng(hashCode(`around ${word} ${seed}`)));
  return [own, ...rest.slice(0, PER_DAY - 1)].flat().sort();
}

/**
 * A drawing is a list of strokes, each a flat list of whole numbers: [x, y, x, y, ...].
 * Returns it untouched if it is one we would have made ourselves, otherwise null.
 */
export function cleanLines(lines) {
  if (!Array.isArray(lines) || !lines.length || lines.length > STROKES_MAX) return null;
  let points = 0;
  let long = 0;
  for (const l of lines) {
    if (!Array.isArray(l) || l.length < 4 || l.length % 2) return null;
    for (let i = 0; i < l.length; i += 2) {
      if (!Number.isInteger(l[i]) || !Number.isInteger(l[i + 1]) || l[i] < 0 || l[i] > PAPER_W || l[i + 1] < 0 || l[i + 1] > PAPER_H) return null;
      if (i) long += gap(l[i - 2], l[i - 1], l[i], l[i + 1]);
    }
    points += l.length / 2;
  }
  return points <= POINTS_MAX && long >= 120 ? lines : null;
}

const lengthOf = (l) => { let n = 0; for (let i = 2; i < l.length; i += 2) n += gap(l[i - 2], l[i - 1], l[i], l[i + 1]); return n; };
export const inkIn = (lines) => lines.reduce((n, l) => n + lengthOf(l), 0);

/** Drops the points that don't change the shape by more than `slack`. */
function thin(p, slack) {
  if (p.length < 3) return p;
  const [ax, ay] = p[0];
  const [bx, by] = p.at(-1);
  const dx = bx - ax;
  const dy = by - ay;
  const len = Math.sqrt(dx * dx + dy * dy);
  let far = 0;
  let at = 0;
  for (let i = 1; i < p.length - 1; i++) {
    const [x, y] = p[i];
    const d = len ? Math.abs(dx * (y - ay) - dy * (x - ax)) / len : gap(ax, ay, x, y);
    if (d > far) { far = d; at = i; }
  }
  return far <= slack ? [p[0], p.at(-1)] : [...thin(p.slice(0, at + 1), slack).slice(0, -1), ...thin(p.slice(at), slack)];
}

/** Turns finger strokes ([[x, y], ...] each) into a drawing: centred, stretched to fill the paper, and light enough to send. */
export function tidy(strokes, margin = 22) {
  const all = strokes.flat();
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const z = Math.min((PAPER_W - margin * 2) / Math.max(1, x1 - x0), (PAPER_H - margin * 2) / Math.max(1, y1 - y0), 4);
  const placed = strokes.map((s) => {
    // A dot is still something to bump into.
    const p = s.length === 1 || lengthOf(s.flat()) < 3 ? [[s[0][0] - 2, s[0][1]], [s[0][0] + 2, s[0][1]]] : s;
    return p.map(([x, y]) => [PAPER_W / 2 + (x - (x0 + x1) / 2) * z, PAPER_H / 2 + (y - (y0 + y1) / 2) * z]);
  });
  for (let slack = 0.7; ; slack *= 1.35) {
    const out = placed.map((s) => thin(s, slack).flatMap(([x, y]) => [Math.round(x), Math.round(y)]));
    if (out.reduce((n, l) => n + l.length / 2, 0) <= POINTS_MAX || slack > 30) return out;
  }
}

/** A throw is a swipe: two different points on the paper, as [x, y, x, y]. */
export const canThrow = (t) => Array.isArray(t) && t.length === 4 && t.every(Number.isInteger)
  && Math.max(t[0], t[2]) <= PAPER_W && Math.max(t[1], t[3]) <= PAPER_H && Math.min(...t) >= 0 && gap(...t) >= 8;

/** Where a swipe comes in from: back along its line to the edge of the paper. Returns [x, y, dx, dy] with a direction of length one. */
export function entry([x1, y1, x2, y2]) {
  let dx = x2 - x1;
  let dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  dx /= len;
  dy /= len;
  const back = Math.min(dx > 0 ? x1 / dx : dx < 0 ? (x1 - PAPER_W) / dx : Infinity, dy > 0 ? y1 / dy : dy < 0 ? (y1 - PAPER_H) / dy : Infinity);
  return [x1 - dx * back, y1 - dy * back, dx, dy];
}

/**
 * One comet in the dark. It slips through the first line it meets and bounces off everything after that.
 * Returns { path: [[x, y], ...], hits: [{ line, at, leg }] }, where `at` is how far along the line it
 * touched and `leg` is the piece of the path that ended there.
 */
export function throwComet(lines, swipe) {
  const walls = [[0, 0, PAPER_W, 0], [PAPER_W, 0, PAPER_W, PAPER_H], [PAPER_W, PAPER_H, 0, PAPER_H], [0, PAPER_H, 0, 0]];
  let [x, y, dx, dy] = entry(swipe);
  x += dx * 0.05;
  y += dy * 0.05;
  const path = [[x, y]];
  const hits = [];
  let slip = true;
  for (let left = BOUNCES; left > 0;) {
    let best = Infinity;
    let nx = 0;
    let ny = 0;
    let line = -1;
    let at = 0;
    const meet = (ax, ay, bx, by, l, along) => {
      const ex = bx - ax;
      const ey = by - ay;
      const det = ex * dy - ey * dx;
      if (det < 1e-9 && det > -1e-9) return;
      const t = (ex * (ay - y) - ey * (ax - x)) / det;
      if (t <= 0.01 || t >= best) return;
      const u = (dx * (ay - y) - dy * (ax - x)) / det;
      if (u < 0 || u > 1) return;
      const e = Math.sqrt(ex * ex + ey * ey);
      best = t; nx = -ey / e; ny = ex / e; line = l; at = along + u * e;
    };
    for (const w of walls) meet(...w, -1, 0);
    for (let l = 0; l < lines.length; l++) {
      const p = lines[l];
      let along = 0;
      for (let i = 2; i < p.length; i += 2) {
        meet(p[i - 2], p[i - 1], p[i], p[i + 1], l, along);
        along += gap(p[i - 2], p[i - 1], p[i], p[i + 1]);
      }
    }
    if (best === Infinity) break; // squeezed out through a corner
    x += dx * best;
    y += dy * best;
    path.push([x, y]);
    if (line >= 0) {
      hits.push({ line, at, leg: path.length - 2 });
      if (slip) { slip = false; x += dx * 0.05; y += dy * 0.05; continue; }
    }
    const d = dx * nx + dy * ny;
    dx -= 2 * d * nx;
    dy -= 2 * d * ny;
    x += dx * 0.02;
    y += dy * 0.02;
    left--;
  }
  return { path, hits };
}

/** The stretch of line a touch lights up, as [[x, y], ...]. */
export function glow(lines, { line, at }, reach = GLOW) {
  const p = lines[line];
  const out = [];
  let along = 0;
  for (let i = 0; i + 1 < p.length; i += 2) {
    const next = i + 3 < p.length ? gap(p[i], p[i + 1], p[i + 2], p[i + 3]) : 0;
    if (along >= at - reach && along <= at + reach) out.push([p[i], p[i + 1]]);
    for (const end of [at - reach, at + reach]) {
      if (next && end > along && end < along + next) { const k = (end - along) / next; out.push([p[i] + (p[i + 2] - p[i]) * k, p[i + 1] + (p[i + 3] - p[i + 1]) * k]); }
    }
    along += next;
  }
  return out;
}

/** Nothing for a wrong answer; the fewer comets, the better the right one pays. */
export const worth = (throws) => THROWS + 1 - throws;
