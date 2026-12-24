import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { addDays } from '../web/js/engine.js';
import { FAMILIES } from '../web/js/bump-words.js';
import { BUMP_EPOCH, INK, PAPER_H, PAPER_W, POINTS_MAX, STROKES_MAX, THROWS, bumpNumber, canThrow, cleanLines, dealt, entry, glow, inkIn, throwComet, tidy, wordsAround, wordsDrawnOn, worth } from '../web/js/bump-engine.js';
import { rng } from './helpers.mjs';

const doodles = JSON.parse(readFileSync(new URL('../worker/src/doodles.json', import.meta.url)));
const digest = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const DAYS = Array.from({ length: 400 }, (_, i) => addDays(BUMP_EPOCH, i));
const family = (w) => FAMILIES.findIndex((f) => f.includes(w));
const swipe = (rand) => { for (;;) { const t = [Math.floor(rand() * 301), Math.floor(rand() * 361), Math.floor(rand() * 301), Math.floor(rand() * 361)]; if (canThrow(t)) return t; } };

test('the words are well formed', () => {
  const all = FAMILIES.flat();
  assert.equal(new Set(all).size, all.length, 'no word twice');
  for (const f of FAMILIES) assert.equal(f.length, 3, String(f));
  for (const w of all) assert(/^(UFO|[a-z]+([- ][a-z]+)*)$/.test(w) && w.length <= 14, w);
});

test('every day has twelve words, and three of them are yours', () => {
  assert.equal(bumpNumber(BUMP_EPOCH), 1);
  const cycle = Math.floor(FAMILIES.length / 4);
  DAYS.forEach((day, i) => {
    const words = wordsDrawnOn(day);
    assert.equal(new Set(words).size, 12, day);
    assert.deepEqual(words, [...words].sort());
    for (const id of [1, 2, 77]) {
      const mine = dealt(day, id);
      assert.deepEqual(mine, dealt(day, id));
      assert(mine.length === 3 && mine.every((w) => words.includes(w)), day);
      assert.equal(new Set(mine.map(family)).size, 3, 'never two that look alike');
    }
    if (i % cycle === 0) assert.equal(new Set(DAYS.slice(i, i + cycle).flatMap(wordsDrawnOn)).size, Math.min(cycle, DAYS.length - i) * 12, 'nothing comes back before everything has been');
  });
});

test("Halley's doodles are drawings anybody could have made", () => {
  assert.equal(new Set(doodles.map((d) => d.word)).size, doodles.length);
  for (const { word, lines } of doodles) {
    assert(family(word) >= 0, word);
    assert.equal(cleanLines(lines), lines, word);
    assert(inkIn(lines) <= INK * 1.6, `${word} uses ${Math.round(inkIn(lines))} ink`);
    const around = wordsAround(word, '2027-01-01');
    assert(around.length === 12 && new Set(around).size === 12 && around.includes(word), word);
  }
});

test('drawings are checked, whatever is sent', () => {
  const ok = [[10, 10, 200, 200]];
  assert.equal(cleanLines(ok), ok);
  const long = Array.from({ length: POINTS_MAX + 1 }, (_, i) => [i % 300, (i * 7) % 360]).flat();
  for (const bad of [null, 'x', {}, [], [[]], [[1, 2]], [[1, 2, 3]], [[0, 0, 301, 10]], [[0, 0, 10, 361]], [[-1, 0, 200, 200]], [[0.5, 0, 200, 200]], [[0, 0, 10, 10]], [['0', 0, 200, 200]], [[0, 0, null, 200]], [long], Array(STROKES_MAX + 1).fill([0, 0, 200, 200])]) assert.equal(cleanLines(bad), null, JSON.stringify(bad)?.slice(0, 60));
  for (const bad of [null, 'abcd', [], [1, 2, 3], [0, 0, 5, 5], [0, 0, 301, 0], [0, 0, 100, 361], [-1, 0, 100, 0], [0.5, 0, 100, 0], [0, 0, NaN, 100], ['0', 0, 100, 0]]) assert(!canThrow(bad), String(bad));
  assert(canThrow([0, 0, 300, 360]) && canThrow([150, 150, 150, 158]));
});

test('whatever a finger does becomes a drawing that can be sent', () => {
  const rand = rng(3);
  for (let n = 0; n < 60; n++) {
    let x = 200 * rand(); let y = 200 * rand();
    const strokes = Array.from({ length: 1 + Math.floor(rand() * 8) }, () => Array.from({ length: 1 + Math.floor(rand() * 120) }, () => [x += rand() * 16 - 8, y += rand() * 16 - 8]));
    strokes.push([[0, 0], [60, 80]]);
    const lines = tidy(strokes);
    assert(cleanLines(lines), JSON.stringify(lines).slice(0, 200));
    assert.equal(lines.length, strokes.length, 'every stroke survives, dots too');
  }
});

test('comets in the dark: in from the edge, through the first line, off the rest', () => {
  const rand = rng(4);
  for (let n = 0; n < 1500; n++) {
    const { lines, word } = doodles[n % doodles.length];
    const t = swipe(rand);
    const [x, y] = entry(t);
    assert(Math.min(Math.abs(x), Math.abs(y), Math.abs(x - PAPER_W), Math.abs(y - PAPER_H)) < 1e-6, 'starts on the edge');
    const { path, hits } = throwComet(lines, t);
    assert(path.length <= 8 && path.length > 1, word);
    for (const [a, b] of path) assert(a > -0.1 && a < PAPER_W + 0.1 && b > -0.1 && b < PAPER_H + 0.1, `${word} ${t}: left the paper`);
    for (const h of hits) { assert(h.leg < path.length - 1); assert(glow(lines, h).length >= 2, 'every touch lights something up'); }
  }
  const line = [[100, 0, 100, 360], [200, 0, 200, 360]];
  assert.deepEqual(throwComet(line, [10, 100, 60, 100]).hits.slice(0, 3).map((h) => h.line), [0, 1, 0], 'through the first, off the second');
  assert.deepEqual([1, 2, 3, 4, 5].map(worth), [5, 4, 3, 2, 1]);
  assert.equal(THROWS, 5);
});

test('nights that have been played stay the way they were', () => {
  const rand = rng(2);
  assert.equal(digest(FAMILIES), '170b4e65ffd8d73b', 'read the note at the top of bump-words.js');
  assert.equal(digest(DAYS.map((d) => [wordsDrawnOn(d), dealt(d, 5), dealt(d, 12345)])), 'cc1d726a7e096342');
  assert.equal(digest(doodles.slice(0, 69)), '55a56946384b3718', "friends have guessed at these: only ever add to Halley's doodles");
  assert.equal(digest(Array.from({ length: 2000 }, (_, n) => { const { lines } = doodles[n % 69]; const r = throwComet(lines, swipe(rand)); return [r, r.hits.map((h) => glow(lines, h))]; })), 'f122c89d00669c64');
});

test('the comet sticks to arithmetic every browser agrees on', () => {
  const src = readFileSync(new URL('../web/js/bump-engine.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert(!/Math\.(sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|hypot|cbrt|random)|\*\*/.test(src));
});
