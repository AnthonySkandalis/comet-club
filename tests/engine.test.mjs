import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Sim, playHole, cleanLevel, courseFor, dayNumber, addDays, isDateKey, MAX_STROKES } from '../web/js/engine.js';
import { bank, ace, flop } from './helpers.mjs';

test('the simulation avoids maths that differs between browsers', () => {
  const src = readFileSync(new URL('../web/js/engine.js', import.meta.url), 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
  const used = new Set([...src.matchAll(/Math\.(\w+)/g)].map((m) => m[1]));
  assert.deepEqual([...used].filter((f) => !['sqrt', 'floor', 'round'].includes(f)), []);
  assert.ok(!src.includes('**'));
});

test('replaying the same shots always gives the same result', () => {
  for (const level of bank.slice(0, 30)) {
    const { shots } = ace(level);
    const a = playHole(level, shots);
    assert.equal(a.holed, true);
    assert.deepEqual(playHole(JSON.parse(JSON.stringify(level)), shots), a);
  }
});

test('every hole in the bank is well formed and has a star and a par', () => {
  assert.equal(bank.length % 3, 0);
  for (const l of bank) {
    const { name, par, ...rest } = l;
    assert.deepEqual(cleanLevel(rest), rest);
    assert.ok(name && par >= 2 && par <= 4 && l.star);
  }
});

test('ten strokes without holing out scores eleven', () => {
  const r = playHole(bank[0], flop(bank[0]));
  assert.equal(r.strokes, MAX_STROKES);
  assert.equal(r.score, MAX_STROKES + 1);
  assert.equal(r.holed, false);
});

test('illegal or unfinished shot lists are rejected', () => {
  const l = bank[0];
  const { shots } = ace(l);
  const [x, y] = shots[0];
  assert.equal(playHole(l, []), null);
  assert.equal(playHole(l, [[0.5, -100]]), null, 'fractions');
  assert.equal(playHole(l, [[0, -900]]), null, 'too powerful');
  assert.equal(playHole(l, [[-l.tee[0], -l.tee[1]]]), null, 'into the ground');
  assert.equal(playHole(l, [[NaN, 1]]), null);
  assert.equal(playHole(l, [['1', '2']]), null);
  assert.equal(playHole(l, [...shots, [x, y]]), null, 'shots after holing out');
  assert.equal(playHole(l, flop(l).slice(0, 4)), null, 'unfinished');
});

test('cleanLevel refuses nonsense', () => {
  const ok = { bodies: [{ k: 'planet', x: 100, y: 500, r: 20, g: 100 }], tee: [0, -100], cup: [100, 100], star: null };
  assert.deepEqual(cleanLevel(ok), ok);
  for (const bad of [null, {}, { ...ok, bodies: [] }, { ...ok, cup: null }, { ...ok, tee: [0, 0] }, { ...ok, cup: [1e9, 0] },
    { ...ok, bodies: [{ k: 'constructor', x: 1, y: 1, r: 20 }] }, { ...ok, bodies: [{ k: 'sun', x: 1, y: 1, r: 20, g: 1 }] },
    { ...ok, bodies: [{ ...ok.bodies[0], g: Infinity }] }, { ...ok, bodies: Array(13).fill(ok.bodies[0]) }]) assert.throws(() => cleanLevel(bad));
});

test('wormholes keep your speed, bumpers keep you flying, suns send you back', () => {
  const base = { bodies: [{ k: 'planet', x: 180, y: 560, r: 20, g: 0 }], tee: [0, -100], cup: [20, 20], star: null };
  const run = (b) => { const s = new Sim({ ...base, bodies: [...base.bodies, b] }); s.launch(0, -100); const ev = []; while (s.flying) { const e = s.step(); if (e) ev.push(e); } return { s, ev }; };
  const w = run({ k: 'worm', x: 180, y: 400, x2: 300, y2: 300, r: 14 });
  assert.ok(w.ev.includes('warp'));
  assert.equal(w.ev.filter((e) => e === 'warp').length, 1);
  assert.equal(run({ k: 'bumper', x: 180, y: 400, r: 20 }).ev[0], 'bounce');
  const sun = run({ k: 'sun', x: 180, y: 400, r: 20, g: 0 });
  assert.deepEqual(sun.ev, ['burn']);
  assert.equal(sun.s.lie.body, 0);
});

test('calendar', () => {
  assert.equal(dayNumber('2026-12-01'), 1);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.ok(isDateKey('2028-02-29') && !isDateKey('2027-02-29') && !isDateKey('tomorrow'));
  assert.equal(courseFor(bank, '2026-11-20').length, 3);
  assert.deepEqual(courseFor(bank, '2026-12-01'), courseFor(bank, addDays('2026-12-01', bank.length / 3)));
});
