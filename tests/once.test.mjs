import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { addDays } from '../web/js/engine.js';
import { AIM, LAST, ONCE_EPOCH, POST, RIM, SEATS, SIZE, Slide, canThrow, onceNumber, openStone, outcome, pointsAt, secretStone, spot, stonesOn, tableOfDay } from '../web/js/once-engine.js';
import { rng } from './helpers.mjs';

const digest = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const DAYS = Array.from({ length: 400 }, (_, i) => addDays(ONCE_EPOCH, i));
/** Made-up friends who aim roughly at the middle. */
function friends(n, rand) {
  const go = () => [Math.floor(rand() * LAST), Math.round(rand() * 60 - 30), -Math.round(60 + rand() * 90)];
  return Array.from({ length: n }, (_, i) => ({ id: i + 1, open: go(), ...(rand() < 0.7 ? { secret: go() } : {}) }));
}

test('every table can be played on', () => {
  assert.equal(onceNumber(ONCE_EPOCH), 1);
  const names = new Set();
  for (const day of DAYS) {
    const t = tableOfDay(day);
    names.add(t.name);
    assert.equal(t.house.length, 3, day);
    for (const [x, y, at, dx, dy] of t.house) {
      assert([at, dx, dy].every(Number.isInteger) && at >= 0 && at <= LAST && dx * dx + dy * dy <= AIM * AIM, day);
      assert(SEATS.every(([a, b]) => Math.hypot(a - x, b - y) > 40), `${day}: Halley sits in somebody's seat`);
    }
    for (const [x, y] of t.posts) assert(Math.hypot(x, y) + POST < RIM, day);
    const slide = new Slide(t, stonesOn(t, [])).finish();
    assert(slide.stones.filter((s) => s.state === 'on').length > 1, `${day}: Halley leaves something to aim at`);
    assert(slide.tick < 25 * 120, `${day} ends`);
  }
  assert.equal(names.size, 13);
});

test('only throws a hand could make', () => {
  for (const t of [[0, 0, -10], [LAST, 0, -AIM], [600, -120, -160]]) assert(canThrow(t), String(t));
  for (const t of [null, 'abc', [], [1, 2], [0, 0, -10, 0], [-1, 0, -50], [LAST + 1, 0, -50], [0, 0, 50], [0, 50, 0], [0, 0, -9], [0, 1, -AIM], [0, 0.5, -50], [0, NaN, -50], ['0', 0, -50], [0, 0, -Infinity]]) assert(!canThrow(t), String(t));
});

test('seats: nobody starts on anybody else, and up is always towards the table', () => {
  const at = SEATS.flatMap((_, i) => [spot(i, false), spot(i, true)]);
  at.forEach(([x, y], i) => at.slice(0, i).forEach(([a, b]) => assert(Math.hypot(a - x, b - y) > 2 * SIZE, 'stones overlap before they start')));
  SEATS.forEach((_, seat) => {
    const empty = { posts: [], ice: 70, house: [] };
    const s = new Slide(empty, [openStone(seat, [0, 0, -100], 0, 1)]).finish().stones[0];
    assert.equal(s.state, 'on', 'a straight push lands on the table from every seat');
    const [x, y] = SEATS[seat];
    assert(x * s.x + y * s.y < x * x + y * y, 'it went inwards');
  });
});

test('letting go in the middle of the ten seconds is the same as having been there from the start', () => {
  const rand = rng(5);
  for (let n = 0; n < 40; n++) {
    const table = tableOfDay(DAYS[n]);
    const all = friends(3, rand);
    const me = { id: 9, open: [100 + Math.floor(rand() * 900), 5, -120] };
    const whole = new Slide(table, stonesOn(table, [...all.map(({ id, open }) => ({ id, open })), me])).finish();
    const live = new Slide(table, stonesOn(table, [...all.map(({ id, open }) => ({ id, open })), me]).slice(0, -1));
    while (live.tick < me.open[0]) live.step();
    live.add(openStone(3, me.open, 0, 9));
    live.finish();
    assert.deepEqual(live.stones, whole.stones);
  }
});

test('scores add up', () => {
  assert.deepEqual([0, 32, 33, 72, 73, 118, 119, 170, 171].map((d) => pointsAt(d, 0)), [10, 10, 5, 5, 3, 3, 1, 1, 0]);
  const rand = rng(8);
  for (let n = 0; n < 60; n++) {
    const table = tableOfDay(DAYS[n]);
    const players = friends(1 + Math.floor(rand() * 9), rand);
    const slide = new Slide(table, stonesOn(table, players)).finish();
    const res = outcome(table, players);
    res.forEach((r, i) => {
      assert.equal(r.id, players[i].id);
      assert.equal(r.score, r.open + (r.secret || 0));
      assert.equal(r.secret === null, !players[i].secret);
      assert(Number.isInteger(r.dist) && r.dist >= 0 && r.dist <= 500);
    });
    const total = slide.stones.reduce((sum, s, i) => sum + (s.kind === 'house' ? 0 : slide.points(i)), 0);
    assert.equal(res.reduce((sum, r) => sum + r.score, 0), total);
    for (const s of slide.stones) assert(s.state !== 'waiting' && s.state !== 'coming' && s.vx === 0 && s.vy === 0 || s.state === 'off', 'everything has come to rest');
  }
  assert.equal(secretStone(0, [0, 0, -50], 1).r, SIZE);
  assert(openStone(0, [0, 0, -50], 1, 1).r > openStone(0, [0, 0, -50], 0, 1).r, 'whoever threw earlier has the bigger stone');
});

test('days that have been played stay the way they were', () => {
  const rand = rng(1);
  const ends = DAYS.slice(0, 200).map((d) => { const t = tableOfDay(d); const s = new Slide(t, stonesOn(t, friends(1 + Math.floor(rand() * 9), rand))).finish(); return [s.tick, s.stones.map((x) => [x.x, x.y, x.state])]; });
  assert.equal(digest(DAYS.map(tableOfDay)), '78a570b14517d349');
  assert.equal(digest(ends), '8968024053b61508');
});

test('the table sticks to arithmetic every browser agrees on', () => {
  const src = readFileSync(new URL('../web/js/once-engine.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert(!/Math\.(sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|hypot|cbrt|random)|\*\*/.test(src));
});
