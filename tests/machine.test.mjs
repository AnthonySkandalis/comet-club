import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { addDays } from '../web/js/engine.js';
import { BENCH_H, BENCH_W, HOME_R, PARTS_MAX, RATE, TURNS, Ride, assemble, benchOfDay, isSunday, put, rideOut, solid, trouble } from '../web/js/machine-engine.js';
import { rng } from './helpers.mjs';

const doodles = JSON.parse(readFileSync(new URL('../worker/src/doodles.json', import.meta.url)));
const digest = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const shapes = doodles.slice(0, 69).map((d) => solid(d.lines));
const DAYS = Array.from({ length: 400 }, (_, i) => addDays('2026-12-24', i));
/** A machine out of `n` parts, one after the other wherever there is room. */
function build(bench, set, n, rand) {
  const m = [];
  const places = [];
  for (const i of set.map((_, k) => k).sort(() => rand() - 0.5)) {
    for (let tries = 0; tries < 12 && m.length < n; tries++) {
      const part = [i, 40 + Math.floor(rand() * 280), 90 + Math.floor(rand() * 400), Math.floor(rand() * TURNS), rand() < 0.5 ? 1 : 0];
      places[m.length] = put(set[i], part);
      if (!trouble(bench, places).size) { m.push(part); break; }
      places.length = m.length;
    }
    if (m.length === n) break;
  }
  return m;
}

test('every bench has a way down and somewhere to go', () => {
  assert.deepEqual(['2026-12-26', '2026-12-27', '2026-12-28'].map(isSunday), [false, true, false]);
  assert(new Set(DAYS.map((d) => benchOfDay(d).drop[0] < 180)).size === 2, 'sometimes left, sometimes right');
  for (const day of DAYS) {
    const { drop: [x, y], home: [a, b] } = benchOfDay(day);
    assert(x > 40 && x < BENCH_W - 40 && y > 20 && a > HOME_R + 11 && a < BENCH_W - HOME_R - 11 && b < BENCH_H - HOME_R, day);
    assert(Math.abs(x - a) > HOME_R + 40, `${day}: it must not fall straight in`);
    assert.equal(rideOut(benchOfDay(day), []).over, 'lost', day);
  }
});

test('drawings become solid without losing their shape', () => {
  shapes.forEach((s, i) => {
    const xs = s.flat().map((p) => p[0]);
    const ys = s.flat().map((p) => p[1]);
    const [w, h] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
    assert(Math.abs(Math.max(w, h) - 130) < 1e-9 && Math.abs(Math.max(...xs) + Math.min(...xs)) < 1e-9, doodles[i].word);
    assert.deepEqual(s.map((l) => l.length * 2), doodles[i].lines.map((l) => l.length));
  });
  const [[p]] = [shapes[0]];
  const [[x, y]] = p;
  const [[a, b]] = put(shapes[0], [0, 100, 200, 6, 0])[0];
  assert(Math.abs(a - (100 - y)) < 1e-9 && Math.abs(b - (200 + x)) < 1e-9, 'a quarter turn to the right');
  const [[c, d]] = put(shapes[0], [0, 100, 200, 0, 1])[0];
  assert(Math.abs(c - (100 - x)) < 1e-9 && Math.abs(d - (200 + y)) < 1e-9, 'flipped over');
});

test('machines are checked, whatever is sent', () => {
  const bench = { drop: [80, 34], home: [280, 450] };
  const ok = [[0, 180, 150, 0, 0], [1, 100, 330, 3, 1]];
  assert.equal(assemble(bench, shapes, ok).length, 2);
  const bad = {
    nothing: [], 'not a list': 'abc', null: null, 'a part that is not there': [[99, 180, 200, 0, 0]], 'the same part twice': [[0, 180, 150, 0, 0], [0, 100, 350, 0, 0]],
    'half a turn step': [[0, 180, 200, 0.5, 0]], 'too many turns': [[0, 180, 200, TURNS, 0]], 'flipped twice': [[0, 180, 200, 0, 2]], 'missing numbers': [[0, 180, 200]], 'text': [['0', 180, 200, 0, 0]],
    'over the edge': [[0, 10, 200, 0, 0]], 'on the hatch': [[0, 80, 60, 0, 0]], 'in the hole': [[0, 280, 450, 0, 0]], 'on top of each other': [[0, 180, 200, 0, 0], [1, 190, 210, 0, 0]],
    'too many': Array.from({ length: PARTS_MAX + 1 }, (_, i) => [i, 180, 200, 0, 0]), 'far away': [[0, 1e9, 200, 0, 0]], 'nowhere': [[0, NaN, 200, 0, 0]], 'prototype': [['constructor', 180, 200, 0, 0]],
  };
  for (const [why, m] of Object.entries(bad)) assert.equal(assemble(bench, shapes, m), null, why);
  assert.deepEqual([...trouble(bench, [put(shapes[0], [0, 180, 200, 0, 0]), put(shapes[1], [1, 190, 210, 0, 0]), put(shapes[2], [2, 100, 400, 0, 0])])].sort(), [0, 1], 'only the ones in each other\'s way');
});

test('a comet always ends up somewhere, inside the bench on the way', () => {
  const rand = rng(6);
  const ends = {};
  for (let n = 0; n < 250; n++) {
    const bench = benchOfDay(DAYS[n]);
    const places = assemble(bench, shapes, build(bench, shapes, 1 + (n % 5), rand));
    const r = new Ride(bench, places);
    while (!r.over) { r.step(); assert(r.x > 0 && r.x < BENCH_W && r.y > 0, 'left through a wall'); }
    assert(r.tick <= 20 * RATE);
    ends[r.over] = (ends[r.over] || 0) + 1;
    const out = rideOut(bench, places);
    assert.deepEqual(out, { over: r.over, score: r.over === 'home' ? r.touched.length : 0, ticks: r.tick, touched: r.touched });
    assert(new Set(r.touched).size === r.touched.length && r.touched.every((p) => p >= 0 && p < places.length));
  }
  assert(ends.home && ends.lost, JSON.stringify(ends));
});

test('every Sunday can be won with whatever is lying about', () => {
  const rand = rng(7);
  for (const day of DAYS.filter(isSunday).slice(0, 12)) {
    const bench = benchOfDay(day);
    const set = shapes.slice().sort(() => rand() - 0.5).slice(0, 5);
    let best = 0;
    for (let i = 0; i < 3000 && best < 2; i++) best = Math.max(best, rideOut(bench, assemble(bench, set, build(bench, set, 2, rand))).score);
    assert(best >= 2, `${day}: two drawings and home`);
  }
});

test('Sundays that have been played stay the way they were', () => {
  const rand = rng(9);
  assert.equal(digest(DAYS.map(benchOfDay)), '6afba5fe0ba11f1b');
  assert.equal(digest(Array.from({ length: 200 }, (_, n) => { const bench = benchOfDay(DAYS[n]); const m = build(bench, shapes, 1 + (n % 5), rand); const r = new Ride(bench, assemble(bench, shapes, m)); while (!r.over) r.step(); return [m, r.over, r.tick, r.touched, r.x, r.y, r.vx, r.vy]; })), '33e663b3935da237');
});

test('the bench sticks to arithmetic every browser agrees on', () => {
  const src = readFileSync(new URL('../web/js/machine-engine.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert(!/Math\.(sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|hypot|cbrt|random)|\*\*/.test(src));
});
