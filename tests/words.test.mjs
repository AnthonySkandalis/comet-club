import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { addDays } from '../web/js/engine.js';
import { tierOfDay } from '../web/js/room-engine.js';
import { THEMES, SEASONS } from '../web/js/word-themes.js';
import { SKIES, WORDS_EPOCH, isSky, near, tracings, unpack, wordAt, wordsCode, wordsFor, wordsNumber, wordsOfDay } from '../web/js/word-engine.js';

const bank = JSON.parse(readFileSync(new URL('../web/words.json', import.meta.url)));
const digest = (x) => createHash('sha256').update(x).digest('hex').slice(0, 16);
/** Everything a player relies on: words join up, use every letter once, never cross, and can't be confused. */
function sound(p, list, label) {
  const { letters, paths, words, w, h } = unpack(p);
  assert.deepEqual(paths.flat().sort((a, b) => a - b), Array.from({ length: w * h }, (_, i) => i), `${label} uses every star once`);
  const joins = new Set();
  paths.forEach((path, i) => {
    assert.equal(path.map((c) => letters[c]).join(''), words[i], label);
    path.forEach((c, k) => { if (k) { assert(near(path[k - 1], c, w), label); joins.add(`${path[k - 1]},${c}`).add(`${c},${path[k - 1]}`); } });
  });
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) { const c = y * w + x; assert(!(joins.has(`${c},${c + w + 1}`) && joins.has(`${c + 1},${c + w}`)), `${label}: lines cross`); }
  for (const x of list) assert.equal(tracings(letters, w, x), words.includes(x) ? 1 : 0, `${label}: ${x}`);
}

test('the themes are well formed', () => {
  assert.equal(new Set([...THEMES, ...SEASONS].map(([c]) => c)).size, THEMES.length + SEASONS.length);
  for (const [clue, words] of [...THEMES, ...SEASONS]) {
    assert(words.length >= 14 && new Set(words).size === words.length, clue);
    for (const x of words) { assert(/^[A-Z]{4,10}$/.test(x), `${clue}: ${x}`); assert(!words.some((y) => y !== x && y.includes(x)), `${clue}: ${x} hides inside another word`); }
  }
});

test('every daily sky is fair', () => {
  assert.equal(bank.length, 399);
  const lists = new Map([...THEMES, ...SEASONS]);
  bank.forEach((p, i) => {
    const day = addDays(WORDS_EPOCH, i);
    const { w, h } = unpack(p);
    assert.deepEqual([w, h], SKIES[tierOfDay(day)], day);
    sound(p, lists.get(p.clue), day);
  });
  const at = (day) => wordsOfDay(bank, day).clue;
  assert.deepEqual([at('2026-12-25'), at('2026-12-31'), at('2027-02-14'), at('2027-03-28'), at('2027-10-31')], ['Ho ho ho', 'Five, four, three', 'Be mine', 'Eggs-traordinary', 'Trick or treat']);
  for (let i = 1; i < bank.length; i++) assert(!bank.slice(Math.max(0, i - 60), i).some((p) => p.clue === bank[i].clue), 'no theme twice in two months');
  assert.equal(wordsNumber(WORDS_EPOCH), 1);
});

test('the same code is the same sky, today and forever', () => {
  const golden = JSON.parse(readFileSync(new URL('./golden-words.json', import.meta.url)));
  for (const [code, p] of Object.entries(golden)) assert.deepEqual(wordsFor(code), p, `${code} changed: that breaks every code people have shared`);
  assert.equal(digest(JSON.stringify(bank)), 'b02a04d096b68878', 'words.json is what people are playing: only ever append');
  assert.equal(digest(JSON.stringify(THEMES)), 'df92b46d7b8616c2', 'the free play themes are frozen');
});

test('made-up skies are spotted', () => {
  for (const [code, tier] of [['EASY-A', 0], ['MEDIUM-B', 1], ['HARD-C', 2]]) {
    const p = wordsFor(code);
    sound(p, THEMES.find(([c]) => c === p.clue)[1], code);
    assert.equal(wordsCode(code).tier, tier);
    assert(isSky(p, tier));
    assert(!isSky(p, (tier + 1) % 3), 'wrong size');
    assert(!isSky({ ...p, clue: 'Nope' }, tier));
    assert(!isSky({ ...p, path: [...p.path].sort().join('') }, tier), 'words must join up');
    assert(!isSky({ ...p, path: p.path[1] + p.path.slice(1) }, tier));
    assert(!isSky({ ...p, path: '?' + p.path.slice(1) }, tier));
    assert(!isSky({ ...p, words: [...p.words].fill('HACK') }, tier));
  }
  for (const junk of [null, undefined, 7, 'x', {}, { clue: 'Before noon' }, { clue: 'Before noon', words: 'TOAST', path: [] }]) assert(!isSky(junk, 0));
});

test('words count forwards, backwards and with double letters swapped', () => {
  const sky = { words: ['OFFER'], letters: [...'OFFER'], paths: [[0, 1, 2, 3, 4]] };
  assert.equal(wordAt(sky, [0, 1, 2, 3, 4]), 0);
  assert.equal(wordAt(sky, [4, 3, 2, 1, 0]), 0);
  assert.equal(wordAt(sky, [0, 2, 1, 3, 4]), 0);
  assert.equal(wordAt(sky, [0, 1, 2, 3]), -1);
  assert.equal(wordAt(sky, []), -1);
});

test('sky drawing sticks to arithmetic every browser agrees on', () => {
  const src = readFileSync(new URL('../web/js/word-engine.js', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  assert(!/Math\.(sin|cos|tan|atan2?|asin|acos|pow|exp|log\w*|hypot|cbrt|random)|\*\*/.test(src));
});
