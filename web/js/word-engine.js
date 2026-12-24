// Star Words: a sky of letters that splits exactly into hidden words, each traced through neighbours.
// Shared by the game, the Worker and the puzzle generator. Like generate.js, changing how puzzles are
// drawn changes every code people have shared.
import { rng, hashCode, parseCode } from './generate.js';
import { THEMES } from './word-themes.js';

export const SKIES = [[4, 5], [5, 6], [6, 7]]; // columns and rows for easy, medium, hard
const WORDS = [[4, 5], [5, 7], [7, 9]]; // how many words to hide
export const WORDS_EPOCH = '2026-12-24';

const ABC = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJ';
const pick = (rand, n) => Math.floor(rand() * n);

/** A puzzle is { clue, words, path }: path lists each word's squares in turn, one character per square. */
export function unpack({ clue, words, path }) {
  const cells = Array.from(path, (c) => ABC.indexOf(c));
  const [w, h] = SKIES.find(([a, b]) => a * b === cells.length);
  const letters = [];
  const paths = [];
  let at = 0;
  for (const word of words) {
    const p = cells.slice(at, at + word.length);
    p.forEach((c, i) => { letters[c] = word[i]; });
    paths.push(p);
    at += word.length;
  }
  return { clue, words, paths, letters, w, h };
}

const near = (a, b, w) => a !== b && Math.abs((a % w) - (b % w)) <= 1 && Math.abs(Math.floor(a / w) - Math.floor(b / w)) <= 1;
export { near };

/** How many different sets of squares spell a word, stopping at two. (COFFEE works with its Fs either way round.) */
export function tracings(letters, w, word) {
  let first = '';
  let found = 0;
  const used = new Uint8Array(letters.length);
  const go = (c, i) => {
    used[c] = 1;
    if (i === word.length - 1) {
      const squares = used.join('');
      if (!found) { first = squares; found = 1; } else if (squares !== first) found = 2;
      used[c] = 0;
      return;
    }
    const x = c % w;
    for (let dy = -w; dy <= w; dy += w) {
      for (let dx = -1; dx <= 1; dx++) {
        const j = c + dy + dx;
        if (x + dx < 0 || x + dx >= w || used[j] || letters[j] !== word[i + 1]) continue;
        go(j, i + 1);
        if (found > 1) { used[c] = 0; return; }
      }
    }
    used[c] = 0;
  };
  for (let c = 0; c < letters.length && found < 2; c++) if (letters[c] === word[0]) go(c, 0);
  return found;
}

/** One line through every square that never crosses itself, tangled up from a plain zigzag. */
function tangle(rand, w, h) {
  const size = w * h;
  let line = Array.from({ length: size }, (_, i) => { const r = Math.floor(i / w); return r * w + (r % 2 ? w - 1 - (i % w) : i % w); });
  for (let turn = 0; turn < size * 12; turn++) {
    if (rand() < 0.5) line.reverse();
    const end = line[size - 1];
    const c = end % w;
    const r = Math.floor(end / w);
    const x = c + pick(rand, 3) - 1;
    const y = r + pick(rand, 3) - 1;
    if (x < 0 || y < 0 || x >= w || y >= h || (x === c && y === r)) continue;
    const at = line.indexOf(y * w + x);
    if (at === size - 2) continue;
    if (x !== c && y !== r) { // would it cross the other diagonal?
      const a = line.indexOf(r * w + x);
      const b = line.indexOf(y * w + c);
      if (Math.abs(a - b) === 1) continue;
    }
    line = [...line.slice(0, at + 1), ...line.slice(at + 1).reverse()];
  }
  return line;
}

/** Some of a theme's words that add up to exactly `size` letters, or null. */
function choose(rand, words, size, [least, most]) {
  const pool = [...words];
  for (let i = pool.length - 1; i > 0; i--) { const j = pick(rand, i + 1); const t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
  const go = (from, left, count) => {
    if (left === 0) return count >= least ? [] : null;
    if (count === most) return null;
    for (let i = from; i < pool.length; i++) {
      if (pool[i].length > left) continue;
      const rest = go(i + 1, left - pool[i].length, count + 1);
      if (rest) return [pool[i], ...rest];
    }
    return null;
  };
  return go(0, size, 0);
}

/** Keeps drawing until every word can be traced one way only, and no other word from the theme can be. */
export function drawWords(rand, tier, [clue, words]) {
  const [w, h] = SKIES[tier];
  for (;;) {
    const chosen = choose(rand, words, w * h, WORDS[tier]);
    if (!chosen) continue;
    const line = tangle(rand, w, h);
    let at = 0;
    let path = '';
    for (const word of chosen) {
      const part = line.slice(at, at + word.length);
      if (rand() < 0.5) part.reverse();
      path += part.map((c) => ABC[c]).join('');
      at += word.length;
    }
    const puzzle = { clue, words: chosen, path };
    const { letters } = unpack(puzzle);
    if (words.every((x) => tracings(letters, w, x) === (chosen.includes(x) ? 1 : 0))) return puzzle;
  }
}

export const wordsCode = (text, tier) => parseCode(text, tier, false);
export function wordsFor(text) {
  const { code, tier } = wordsCode(text);
  const rand = rng(hashCode(`WORDS:${code}`));
  return drawWords(rand, tier, THEMES[pick(rand, THEMES.length)]);
}

export const wordsNumber = (key) => Math.round((Date.parse(key) - Date.parse(WORDS_EPOCH)) / 86400000) + 1;
export const wordsOfDay = (bank, key) => bank[(((wordsNumber(key) - 1) % bank.length) + bank.length) % bank.length];

/** Which word a trace spells, forwards or backwards, or -1. */
export function wordAt({ paths, words, letters }, trace) {
  const spelt = trace.map((c) => letters[c]).join('');
  const back = [...spelt].reverse().join('');
  return paths.findIndex((p, i) => p.length === trace.length && (words[i] === spelt || words[i] === back) && p.every((c) => trace.includes(c)));
}

const LISTS = new Map(THEMES);
/** Is this a proper sky of the right size, made from one of the free play themes? Quick enough for the Worker. */
export function isSky(puzzle, tier) {
  const [w, h] = SKIES[tier];
  const { clue, words, path } = puzzle || {};
  const list = LISTS.get(clue);
  if (!list || !Array.isArray(words) || words.length > WORDS[tier][1] || new Set(words).size !== words.length || !words.every((x) => list.includes(x))) return false;
  if (typeof path !== 'string' || path.length !== w * h || words.join('').length !== w * h) return false;
  const cells = new Set(Array.from(path, (c) => ABC.indexOf(c)));
  if (cells.size !== w * h || cells.has(-1) || Math.max(...cells) >= w * h) return false;
  return unpack(puzzle).paths.every((p) => p.every((c, i) => !i || near(p[i - 1], c, w)));
}
