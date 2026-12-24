import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { addDays } from '../web/js/engine.js';
import { roomFor, roomCode, solve, isSolved, clashes, regionsOf, tierOfDay, roomOfDay, roomNumber, clock, SIZES, ROOM_EPOCH } from '../web/js/room-engine.js';

const rooms = JSON.parse(readFileSync(new URL('../web/rooms.json', import.meta.url)));
/** Counts solutions by brute force, sharing nothing with the solver. Stops at two. */
function solutions({ n, map }) {
  let found = 0;
  const go = (r, cols, colours, prev) => {
    if (r === n) { found++; return; }
    for (let c = 0; c < n && found < 2; c++) {
      const k = 1 << (map.charCodeAt(r * n + c) - 97);
      if (cols & (1 << c) || colours & k || Math.abs(c - prev) < 2) continue;
      go(r + 1, cols | (1 << c), colours | k, c);
    }
  };
  go(0, 0, 0, -9);
  return found;
}
function inOnePiece({ n, map }) {
  for (const k of new Set(map)) {
    const mine = [...map].flatMap((x, i) => (x === k ? [i] : []));
    const seen = new Set([mine[0]]);
    for (const c of seen) for (const m of [c - n, c + n, c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1]) if (map[m] === k) seen.add(m);
    if (seen.size !== mine.length) return false;
  }
  return true;
}

test('every daily puzzle has one answer, reachable by logic', () => {
  assert.equal(rooms.length, 399);
  assert.equal(rooms.length % 7, 0, 'whole weeks, so difficulty stays on the right weekday when the bank repeats');
  assert.equal(new Set(rooms).size, rooms.length);
  rooms.forEach((map, i) => {
    const day = addDays(ROOM_EPOCH, i);
    const p = roomOfDay(rooms, day);
    assert.equal(p.map, map);
    assert.equal(p.n, SIZES[tierOfDay(day)], day);
    assert.equal(new Set(map).size, p.n);
    assert(inOnePiece(p), `${day} has a colour in two pieces`);
    assert.equal(solutions(p), 1, day);
    const s = solve(p);
    assert(s.done && isSolved(p, s.seats), day);
  });
  assert.equal(roomNumber(ROOM_EPOCH), 1);
  assert.equal(roomOfDay(rooms, addDays(ROOM_EPOCH, 399)).map, rooms[0]);
});

test('the same code is the same puzzle, today and forever', () => {
  const golden = JSON.parse(readFileSync(new URL('./golden-rooms.json', import.meta.url)));
  for (const [code, map] of Object.entries(golden)) {
    const p = roomFor(code);
    assert.equal(p.map, map, `${code} changed: that breaks every code people have shared`);
    assert.equal(p.n, SIZES[roomCode(code).tier]);
    assert.equal(solutions(p), 1);
  }
  assert.equal(createHash('sha256').update(rooms.join()).digest('hex').slice(0, 16), '49e77704bfe93b69', 'rooms.json is what people are playing: only ever append');
  assert.equal(roomCode('easy friday!').code, 'EASY-FRIDAY');
  assert.equal(roomCode('xmas').code, 'MEDIUM-XMAS', 'golf secrets are ordinary words here');
});

test('hints always lead to the answer, from any correct start', () => {
  for (const map of rooms.slice(0, 40)) {
    const p = { n: Math.sqrt(map.length), map };
    const { seats, order } = solve(p);
    for (let k = 0; k < p.n; k++) {
      const known = [...order].reverse().slice(0, k);
      const s = solve(p, known);
      assert(s.done);
      assert.deepEqual(s.order.slice(0, k), known);
      assert(seats.includes(s.order[k]) && !known.includes(s.order[k]));
    }
  }
});

test('the rules', () => {
  const p = { n: 5, map: 'aabbcadbccddbccddeecdeeee' };
  assert(isSolved(p, [0, 7, 14, 16, 23]));
  assert(!isSolved(p, [0, 7, 14, 16]));
  assert(!isSolved(p, [0, 7, 14, 16, 16]));
  assert(!isSolved(p, [0, 7, 14, 16, 99]));
  assert(!isSolved(p, 'nope'));
  assert.deepEqual([...clashes(p, [0, 6])].sort(), [0, 6], 'corners touch');
  assert.deepEqual([...clashes(p, [0, 4])].sort(), [0, 4], 'same row');
  assert.equal(clashes(p, [0, 7]).size, 0);
  assert.equal(regionsOf(p)[24], 4);
  assert.equal(clock(83999), '1:23');
});

test('puzzle drawing sticks to arithmetic every browser agrees on', () => {
  const src = readFileSync(new URL('../web/js/room-engine.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert(!/Math\.(sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|hypot|cbrt|random)|\*\*/.test(src));
});
