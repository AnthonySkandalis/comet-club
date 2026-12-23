import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cleanLevel } from '../web/js/engine.js';
import { holeFor, parseCode, randomCode, DIFFICULTIES } from '../web/js/generate.js';
import { ace } from './helpers.mjs';

const digest = (x) => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);

test('the generator avoids maths that differs between browsers', () => {
  const src = readFileSync(new URL('../web/js/generate.js', import.meta.url), 'utf8').replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, '');
  const used = new Set([...src.matchAll(/Math\.(\w+)/g)].map((m) => m[1]));
  assert.deepEqual([...used].filter((f) => !['sqrt', 'floor', 'round', 'trunc', 'abs', 'min', 'max', 'imul'].includes(f)), []);
  assert.ok(!src.includes('**') && !/\.sort\(|Date\b/.test(src));
});

test('codes people have shared still give the same holes', () => {
  // If this fails, the change breaks every code already sent to a friend. Undo it.
  const got = Object.fromEntries(['EASY-COMET', 'MEDIUM-7KQ2MX', 'HARD-ANTHONY', 'HARD-ΚΑΛΗΜΕΡΑ'].map((c) => [c, digest(holeFor(c))]));
  assert.deepEqual(got, JSON.parse(readFileSync(new URL('./golden-codes.json', import.meta.url), 'utf8')));
});

test('the daily courses have not been touched', () => {
  assert.equal(digest(readFileSync(new URL('../web/levels.json', import.meta.url), 'utf8')), 'ff7945bb732b2a24');
});

test('typing a code is forgiving', () => {
  for (const t of ['HARD-ANTHONY', 'hard anthony', '  Hard - anthony! ', 'hard_Anthóny', 'HARD--ANTHONY']) assert.equal(parseCode(t, 0).code, 'HARD-ANTHONY', t);
  assert.equal(parseCode('anthony', 0).code, 'EASY-ANTHONY');
  assert.equal(parseCode('hardly', 1).code, 'MEDIUM-HARDLY');
  assert.equal(parseCode('hard', 1).code, 'MEDIUM-HARD');
  assert.equal(parseCode('καλημέρα', 2).code, 'HARD-ΚΑΛΗΜΕΡΑ');
  for (const t of ['', '  ', '!!!', '🙂', null, undefined]) assert.equal(parseCode(t), null);
  for (const t of ['x'.repeat(500), 'easy hard medium', 'hard-hard-x', '한국어']) { const c = parseCode(t).code; assert.equal(parseCode(c, 0).code, c, 'a full code means itself'); }
  for (let i = 0; i < 50; i++) { const c = randomCode(i % 3); assert.equal(parseCode(c).code, c); }
});

test('generated holes are valid, different and can be holed', () => {
  const seen = new Set();
  DIFFICULTIES.forEach((d, tier) => {
    for (let i = 0; i < 12; i++) {
      const { name, par, ...level } = holeFor(`${d}-S${i}`);
      assert.deepEqual(cleanLevel(level), level);
      assert.ok(name && par >= [2, 2, 3][tier] && par <= [2, 3, 4][tier]);
      ace(level);
      seen.add(JSON.stringify(level));
    }
  });
  assert.equal(seen.size, 36);
});
