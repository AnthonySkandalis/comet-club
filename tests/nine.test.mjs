import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import * as E from '../web/js/nine-engine.js';
import { makeGrid, nineFor, pretend } from '../web/js/nine-make.js';
import { rng } from '../web/js/generate.js';

const { Grid, PLANS, RUNS, TRICKS, MISSED, unpack, pack, shape, related, routeOf, newRun, home } = E;
const bank = JSON.parse(readFileSync(new URL('../web/nines.json', import.meta.url)));
const REGULAR = { eye: 0.75, plan: 0.6, slip: 0.03 };
const all = { cats: newRun().cats, tricks: {} };
const many = Array(10).fill(9); // enough cats for every square to count
const knowing = (d, ...tricks) => ({ cats: newRun().cats, tricks: { [d]: tricks } });
const types = (events) => events.map((e) => e.t);
/** The moves of somebody who plays a grid to the end. */
const played = (puzzle, run, r, who = REGULAR) => pretend(puzzle, run, who, r);
const wrongFor = (g, c) => { for (let d = 1; d <= g.n; d++) if (d !== g.sol[c] && g.clash(c, d) < 0) return d; return 0; };
/** A square to write in that no vacuum gets to for a while. */
const calm = (g, ok = () => true) => { const due = g.dues(); return g.at.findIndex((x, c) => !x && !due[c] && ok(c)); };

test('every grid in the bank follows its plan and never needs a guess', () => {
  assert.equal(bank.length % E.DAYS, 0);
  assert.ok(new Set(bank.map((g) => g.g)).size === bank.length, 'no grid twice');
  bank.forEach((grid, k) => {
    const { n, blanks, v } = PLANS[k % 7];
    const p = unpack(grid);
    assert.equal(p.n, n);
    assert.equal(p.printed.filter((x) => !x).length, blanks);
    for (const u of shape(n).units) assert.equal(new Set(u.map((c) => p.sol[c])).size, n);
    assert.ok(E.solvable(n, p.sol, p.printed), `grid ${k} needs a guess`);
    assert.deepEqual(grid.v.map(([, out, from, speed]) => [from, out < 0 ? 0 : 1, speed]), v);
    const lines = grid.v.flatMap(([a, b]) => [a, b]).filter((x) => x >= 0).map((x) => `${x < 2 * n}${x % n}`);
    assert.equal(new Set(lines).size, lines.length, 'no two vacuums on one line');
    assert.deepEqual(pack(n, p.sol, p.printed, grid.v), grid);
  });
});

test('there is always a way to save every cat, for a whole year', () => {
  const r = rng(7);
  bank.forEach((grid, k) => {
    const p = unpack(grid);
    let ok = false;
    for (let i = 0; i < 1500 && !ok; i++) ok = !pretend(p, { cats: many, tricks: {}, most: 99 }, { eye: 0.95, plan: 0.9 }, r).lost;
    assert.ok(ok, `grid ${k} always costs a cat`);
  });
});

test('routes stay on the grid, without jumps', () => {
  for (const n of [6, 9]) for (let a = 0; a < 4 * n; a++) for (const b of [-1, (a < 2 * n ? 2 * n : 0) + (a * 7) % (2 * n)]) {
    const path = routeOf(n, [a, b]);
    const s = shape(n);
    assert.equal(new Set(path).size, path.length);
    path.slice(1).forEach((c, i) => assert.equal(Math.abs(s.row[c] - s.row[path[i]]) + Math.abs(s.col[c] - s.col[path[i]]), 1));
    assert.ok([s.row, s.col].some((x) => x[path[0]] === 0 || x[path[0]] === n - 1));
  }
});

test('"in 3" means three more numbers, whatever the vacuum has to deal with', () => {
  const r = rng(11);
  for (let k = 0; k < 300; k++) {
    const p = unpack(bank[k % bank.length]);
    const tricks = k % 2 ? { [1 + Math.floor(r() * p.n)]: ['loaf'], [1 + Math.floor(r() * p.n)]: ['catnap'] } : {};
    const g = new Grid(p, { cats: many, tricks, most: 99 });
    while (!g.over) {
      const due = g.dues();
      const can = g.ready();
      const c = can[Math.floor(r() * can.length)];
      const d = g.sol[c];
      const now = due.flatMap((x, i) => (x === 1 && i !== c ? [i] : []));
      const events = g.write(c, d);
      // Nothing with a trick of its own is written here, apart from loaves, which can only make it later.
      const hit = events.filter((e) => e.t === 'lost').map((e) => e.c).sort((a, b) => a - b);
      if (!g.knows(d, 'loaf')) assert.deepEqual(hit, now.sort((a, b) => a - b));
      else assert.ok(hit.every((x) => now.includes(x)));
    }
  }
});

test('a wrong number costs one cat, fills itself in and moves nothing', () => {
  const p = unpack(bank[3]);
  const g = new Grid(p, all);
  const before = JSON.stringify(g.vacs);
  const c = g.at.findIndex((x, i) => !x && wrongFor(g, i));
  const d = g.sol[c];
  assert.deepEqual(types(g.write(c, wrongFor(g, c))), ['wrong', 'lost']);
  assert.equal(g.at[c], d);
  assert.equal(g.cats[d], 0);
  assert.equal(home(g), 8);
  assert.equal(JSON.stringify(g.vacs), before);
  assert.deepEqual(g.gone, [d]);
});

test('what is refused costs nothing', () => {
  const p = unpack(bank[3]);
  const g = new Grid(p, all);
  const c = g.at.findIndex((x) => !x);
  const near = g.at.findIndex((x, i) => x && related(g.s, i, c));
  const before = JSON.stringify(g);
  assert.equal(g.write(c, g.at[near]), null, 'that number is already there');
  assert.equal(g.write(near, 1), null, 'filled in already');
  for (const [x, d] of [[-1, 1], [81, 1], [c, 0], [c, 10], [1.5, 2], [c, 1.5], [c, NaN]]) assert.equal(g.write(x, d), null);
  assert.equal(JSON.stringify(g), before);
});

test('a cat that is gone has nothing left to lose, but it is no licence to guess', () => {
  const p = unpack(bank[3]);
  const cats = all.cats.map((k, d) => (d === 4 ? 0 : k));
  // A vacuum in an empty 4 square does no harm, and it doesn't bring the end of the grid any closer.
  const r = rng(8);
  let seen = 0;
  for (let i = 0; i < 80; i++) {
    const g = new Grid(unpack(bank[i % bank.length]), { cats, tricks: {} });
    while (!g.over) {
      const can = g.ready().filter((c) => g.sol[c] !== 4);
      const c = can.length ? can[Math.floor(r() * can.length)] : g.ready()[0];
      const was = [g.lost, home(g)];
      const events = g.write(c, g.sol[c]);
      if (events.some((e) => e.t === 'nobody') && !events.some((e) => e.t === 'lost')) { seen++; assert.deepEqual([g.lost, home(g)], was); }
    }
  }
  assert.ok(seen > 20);
  // Writing something else there scares whoever you wrote.
  const g = new Grid(p, { cats, tricks: {} });
  const c = g.at.findIndex((x, i) => !x && g.sol[i] === 4 && wrongFor(g, i));
  const d = wrongFor(g, c);
  assert.deepEqual(g.write(c, d), [{ t: 'wrong', c, d }, { t: 'lost', c, d, left: 0 }]);
  assert.deepEqual([g.at[c], g.gone, g.cats[d], home(g)], [4, [d], 0, 7]);
});

test('no grid ever costs more than two cats, and it ends right there', () => {
  const r = rng(3);
  let struck = 0;
  for (let k = 0; k < 600; k++) {
    const p = unpack(bank[k % bank.length]);
    const run = { ...newRun(), done: 1 };
    const g = played(p, run, r, { eye: 0.2, plan: 0, slip: 0.1 });
    assert.ok(g.over && g.at.every((d, c) => d === g.sol[c]));
    assert.ok(g.lost <= 2 && home(run) - home(g) <= 2);
    if (g.lost === 2) struck++;
  }
  assert.ok(struck > 100);
});

test('the first cat to run away in your first grid comes back, once', () => {
  const p = unpack(bank[0]);
  const g = new Grid(p, newRun());
  const slip = () => { const c = g.at.findIndex((x, i) => !x && wrongFor(g, i)); return types(g.write(c, wrongFor(g, c))); };
  assert.deepEqual(slip(), ['wrong', 'practice']);
  assert.equal(home(g), 9);
  assert.equal(slip()[1], 'lost');
  assert.equal(home(g), 8);
});

test('a wrong number costs a cat or a step, so it never pays and one slip never costs two', () => {
  const r = rng(12);
  const tricks = { 1: ['fearless'], 2: ['fearless'], 3: ['mum'] };
  const cats = all.cats.map((k, d) => (d === 4 || d === 5 ? 0 : k));
  let [free, paid] = [0, 0];
  for (let k = 0; k < 200; k++) {
    const g = new Grid(unpack(bank[k]), { cats, tricks, done: k % 2 });
    while (!g.over) {
      const slips = g.at.flatMap((x, c) => (!x && !g.seen[c] && wrongFor(g, c) ? [c] : []));
      const slip = slips.length > 0 && r() < 0.3;
      const c = slip ? slips[Math.floor(r() * slips.length)] : g.ready()[0];
      const was = g.vacs.map((v) => v.wait + v.hold - v.at);
      const events = g.write(c, slip ? wrongFor(g, c) : g.sol[c]);
      if (!slip) continue;
      const moved = g.vacs.some((v, i) => v.wait + v.hold - v.at !== was[i]);
      const cost = events.filter((e) => ['lost', 'mum', 'practice'].includes(e.t) && e.c === c).length;
      assert.equal(moved, !cost);
      if (cost) paid++; else free++;
    }
  }
  assert.ok(free > 40 && paid > 40, `${free} ${paid}`);
});

test('a hint shows whoever is about to be too late, even where nobody could work it out', () => {
  const r = rng(13);
  let blind = 0;
  for (let k = 0; k < 120; k++) {
    const g = new Grid(unpack(bank[k]), { cats: many, tricks: {}, most: 99 });
    while (!g.over) {
      const due = g.dues();
      const can = g.ready();
      const red = g.urgent((c) => due[c], due);
      if (due[red] <= 2 && !can.includes(red) && !g.seen[red]) {
        blind++;
        assert.equal(g.hint()[0].c, red);
        g.write(red, g.sol[red]);
        assert.equal(g.gone.length, g.gone.filter((d) => d).length);
        assert.ok(g.sat[red] && g.at[red] === g.sol[red], 'and the next number still saves it');
      } else { const x = can[Math.floor(r() * can.length)]; g.write(x, g.sol[x]); }
    }
  }
  assert.ok(blind > 40, `${blind}`);
});

test('a hint shows a square that can be worked out, and costs a step after the next number', () => {
  const p = unpack(bank[4]);
  const g = new Grid(p, all);
  const due = g.dues();
  const vacs = JSON.stringify(g.vacs);
  const can = g.ready();
  const [{ t, c }] = g.hint();
  assert.equal(t, 'hint');
  assert.ok(can.includes(c));
  assert.equal(JSON.stringify(g.vacs), vacs, 'nothing moves yet');
  assert.deepEqual(g.dues(), due.map((x) => (x ? Math.max(1, x - 1) : 0)), 'but you see that it will');
  const wrong = wrongFor(g, c);
  if (wrong) assert.equal(g.write(c, wrong), null, 'a known square only takes its own number');
  g.write(c, g.sol[c]);
  assert.ok(g.vacs.every((v, i) => v.wait === JSON.parse(vacs)[i].wait - 2 || v.at > 0));
});

test('every trick does what its card says', () => {
  const p = unpack(bank[5]);
  const plain = new Grid(p, all);
  const steps = (g) => g.vacs.map((v) => v.wait);
  { // zoomies
    const g = new Grid(p, knowing(1, 'zoomies'));
    const c = calm(g, (x) => g.sol[x] === 1);
    assert.deepEqual(types(g.write(c, 1)), ['write', 'zoom']);
    assert.deepEqual(steps(g), steps(plain));
  }
  { // catnap: two later, and a second cat makes it four
    assert.deepEqual(steps(new Grid(p, knowing(2, 'catnap'))), steps(plain).map((w) => w + 2));
    assert.deepEqual(steps(new Grid(p, { cats: all.cats, tricks: { 2: ['catnap'], 3: ['catnap'] } })), steps(plain).map((w) => w + 4));
    assert.deepEqual(steps(new Grid(p, { cats: all.cats.map((k, d) => (d === 2 ? 0 : k)), tricks: { 2: ['catnap'] } })), steps(plain), 'not when it is gone');
  }
  { // early bird
    const g = new Grid(p, knowing(4, 'early'));
    assert.equal(g.early.length, 1);
    assert.equal(g.sol[g.early[0]], 4);
    assert.equal(g.at.filter(Boolean).length, plain.at.filter(Boolean).length + 1);
  }
  { // copycat
    const g = new Grid(p, knowing(6, 'copycat'));
    const n = g.at.filter((x) => x === 6).length;
    const events = g.write(calm(g, (x) => g.sol[x] === 6), 6);
    assert.ok(types(events).includes('copy'));
    assert.equal(g.at.filter((x) => x === 6).length, n + 2);
  }
  { // nosy
    const g = new Grid(p, knowing(5, 'nosy'));
    const due = g.dues();
    const c = calm(g, (x) => g.sol[x] === 5);
    const peek = g.write(c, 5).find((e) => e.t === 'peek');
    const first = Math.min(...due.filter(Boolean));
    assert.equal(due[peek.c], first, 'the most urgent square there is');
    assert.ok(g.seen[peek.c]);
    // With the vacuums on top of you it still shows somebody who can be saved.
    const r = rng(6);
    let peeks = 0;
    for (let k = 0; k < 50; k++) {
      const x = new Grid(unpack(bank[k * 7 + 5]), { cats: many, tricks: { 1: ['nosy'], 2: ['nosy'], 3: ['nosy'] }, most: 99 });
      while (!x.over) {
        const can = x.ready();
        const y = can[Math.floor(r() * can.length)];
        for (const e of x.write(y, x.sol[y])) if (e.t === 'peek') { peeks++; assert.ok(!x.at[e.c] && x.seen[e.c]); }
      }
    }
    assert.ok(peeks > 200);
  }
  const slipOn = (g, d) => { const c = g.at.findIndex((x, i) => !x && g.sol[i] === d && wrongFor(g, i)); return g.write(c, wrongFor(g, c)); };
  { // fearless: neither vacuums nor wrong numbers, and a vacuum that finds its square breaks down there
    const tricks = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => [d, ['fearless']]));
    const r = rng(5);
    let broke = 0;
    for (let k = 0; k < 30; k++) {
      const g = new Grid(p, { cats: all.cats, tricks });
      while (!g.over) {
        const can = g.ready();
        const x = can[Math.floor(r() * can.length)];
        for (const e of g.write(x, g.sol[x])) if (e.t === 'broke') { broke++; assert.ok(g.vacs[e.v].off && g.vacs[e.v].path[g.vacs[e.v].at - 1] === e.c); }
      }
      assert.equal(g.lost, 0);
    }
    assert.ok(broke > 30);
    const g = new Grid(p, knowing(7, 'fearless'));
    assert.deepEqual(slipOn(g, 7).map((e) => e.t), ['wrong', 'calm']);
    assert.equal(home(g), 9);
  }
  { // mum
    const g = new Grid(p, knowing(2, 'mum'));
    assert.deepEqual(slipOn(g, 7).map((e) => [e.t, e.by]).at(-1), ['mum', 2]);
    assert.equal(home(g), 9);
    assert.equal(slipOn(g, 8).at(-1).t, 'lost', 'only once');
    const own = new Grid(p, knowing(2, 'mum'));
    assert.equal(slipOn(own, 2).at(-1).t, 'lost', 'she cannot fetch herself');
  }
  { // purr
    const run = { ...knowing(3, 'purr'), most: 99 };
    let calmed = 0;
    const r = rng(9);
    for (let k = 0; k < 200; k++) {
      const q = unpack(bank[(k * 7 + 5) % bank.length]);
      const g = new Grid(q, run);
      while (!g.over) {
        const can = g.ready();
        const c = can[Math.floor(r() * can.length)];
        for (const e of g.write(c, g.sol[c])) if (e.t === 'calm') { calmed++; assert.equal(g.at[e.by], 3); assert.ok(g.s.box[e.c] === g.s.box[e.by] && !g.printed[e.by]); }
      }
    }
    assert.ok(calmed > 10);
  }
  { // pounce, loaf and box, somewhere in the bank
    const seen = new Set();
    const r = rng(21);
    for (let k = 0; k < 400 && seen.size < 3; k++) {
      const trick = ['pounce', 'loaf', 'box'][k % 3];
      const q = unpack(bank[k % bank.length]);
      const g = new Grid(q, { ...knowing(1 + (k % 6), trick), most: 99 });
      while (!g.over) {
        const can = g.ready();
        const c = can[Math.floor(r() * can.length)];
        const ahead = g.vacs.map((v) => !v.off && v.path.indexOf(c) >= v.at);
        const cats = home(g);
        const events = g.write(c, g.sol[c]);
        for (const e of events) {
          if (e.t === 'pounce') { seen.add('pounce'); assert.ok(ahead[e.v] && g.vacs[e.v].off); }
          if (e.t === 'loaf') { seen.add('loaf'); assert.equal(g.vacs[e.v].hold, 4); assert.equal(g.at[e.c], 1 + (k % 6)); }
          if (e.t === 'back') { seen.add('box'); assert.ok(home(g) >= cats - events.filter((x) => x.t === 'lost').length + 1); }
        }
      }
    }
    assert.deepEqual([...seen].sort(), ['box', 'loaf', 'pounce']);
  }
  assert.equal(TRICKS.length, 11);
});

test('a grid that is over has nothing left to lose, and playing it back gives the same', () => {
  const r = rng(13);
  for (let k = 0; k < 300; k++) {
    const p = unpack(bank[k % bank.length]);
    const tricks = {};
    for (let i = 0; i < k % 7; i++) { const d = 1 + Math.floor(r() * 9); (tricks[d] ??= []).push(TRICKS[Math.floor(r() * TRICKS.length)]); }
    const run = { ...newRun(), done: k % 3, tricks };
    const g = played(p, run, r);
    assert.ok(g.moves.length <= 60, String(g.moves.length));
    const again = E.replay(p, run, JSON.parse(JSON.stringify(g.moves)));
    assert.deepEqual([again.cats, again.gone, again.lost, again.used], [g.cats, g.gone, g.lost, g.used]);
    assert.equal(E.replay(p, run, g.moves.slice(0, -1)), null, 'not finished');
    assert.equal(E.replay(p, run, [...g.moves, 11]), null, 'too long');
  }
  const p = unpack(bank[0]);
  for (const bad of [null, 'x', [1.5], [-3], ['12'], [999999], [null], {}]) assert.equal(E.replay(p, newRun(), bad), null);
});

test('a week: any order, three tricks to choose from, and a missed grid costs as much as the worst one', () => {
  const r = rng(17);
  const seed = E.seedOf('2027-01-04');
  let run = newRun();
  assert.equal(E.score(run), 0);
  assert.equal(E.score(run, 4), 9 - 3 * MISSED);
  for (const [k, i] of [4, 0, 6, 1, 2, 5, 3].entries()) {
    const g = played(unpack(E.gridOf(bank, '2027-01-04', i)), run, r);
    const before = run;
    run = E.afterGrid(run, i, g, seed);
    assert.equal(run.turn, before.turn + 1);
    assert.equal(run.lost[i], g.lost);
    assert.equal(run.done, k + 1);
    assert.equal(run.pick, k < 6, 'nothing to learn after the last one');
    if (!run.pick) break;
    const three = E.offers(run, seed);
    assert.equal(new Set(three.map((x) => x.trick)).size, 3);
    assert.ok(three.every((x) => run.cats[x.cat] > 0));
    if (run.lost.slice(0, 3).includes(null)) assert.ok(three.every((x) => x.cat <= 6 || run.cats.slice(1, 7).filter(Boolean).length < 3), 'for the small grids still to come');
    assert.equal(E.afterPick(run, seed, 3), null);
    run = E.afterPick(run, seed, k % 3);
    assert.equal(E.afterPick(run, seed, 0), null, 'one each');
  }
  assert.equal(run.turn, 13);
  assert.equal(E.score(run), home(run));
  assert.deepEqual(E.offers({ ...newRun(), done: 1, lost: [0, null, null, null, null, null, null] }, seed).map((x) => x.trick), E.offers({ ...newRun(), done: 1, cats: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1], lost: [1, null, null, null, null, null, null] }, seed).map((x) => x.trick), 'the same tricks for everybody');
});

test('no card offers a trick that its cat already knows', () => {
  const r = rng(21);
  for (let k = 0; k < 3000; k++) {
    const cats = newRun().cats.map((n, d) => (d ? Number(r() < 0.45) : n));
    for (let d = 1; cats.filter(Boolean).length < 3; d++) cats[d] = 1;
    const tricks = Object.fromEntries(cats.flatMap((n, d) => (n ? [[d, TRICKS.filter(() => r() < 0.4).slice(0, 6)]] : [])));
    const run = { ...newRun(), cats, tricks, done: 1 + Math.floor(r() * 6), pick: true };
    run.lost = run.lost.map((_, i) => (i < run.done ? 0 : null));
    const three = E.offers(run, `x${k}`);
    assert.equal(three.length, 3);
    assert.equal(new Set(three.map((x) => x.trick)).size, 3);
    assert.equal(new Set(three.map((x) => x.cat)).size, 3);
    for (const { cat, trick } of three) assert.ok(cats[cat] && !tricks[cat].includes(trick));
  }
  // Even if everybody knew everything there would be three cards.
  const sage = { ...newRun(), done: 6, pick: true, tricks: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => [d, [...TRICKS]])) };
  assert.equal(E.offers(sage, 'x').length, 3);
});

test('when a house gets too quiet, new cats move in', () => {
  const p = unpack(bank[0]);
  const cats = [0, 1, 1, 0, 0, 0, 0, 0, 1, 1];
  const run = { ...newRun(), done: 3, cats, lost: [null, 0, 0, null, 0, 0, null] };
  const g = new Grid(p, run);
  for (const d of [1, 2]) { const c = g.at.findIndex((x, i) => !x && g.sol[i] === d && wrongFor(g, i)); if (!g.over) g.write(c, wrongFor(g, c)); }
  assert.ok(g.over && home(g) < 4);
  const big = E.afterGrid(run, 0, g, 'x'); // only nine by nines to come
  assert.equal(home(big), Math.max(3, home(g)));
  const small = E.afterGrid({ ...run, lost: [null, null, 0, null, 0, 0, null] }, 0, g, 'x'); // Tuesday is still to come
  assert.equal(small.cats.slice(1, 7).filter(Boolean).length, 3, 'enough of those that play');
  assert.deepEqual(E.afterGrid({ ...run, lost: [null, 0, 0, 0, 0, 0, 0] }, 0, g, 'x').cats, g.cats, 'nobody after the last grid');
});

test('runaways: a full house keeps nobody, and a cat that comes home knows something', () => {
  const stray = { id: 5, cat: 4, trick: null };
  assert.equal(E.keepStray(newRun(), stray), null);
  const run = { ...newRun(), cats: [0, 1, 1, 1, 1, 0, 1, 1, 1, 1] };
  assert.equal(E.keepStray(run, stray).cats[4], 2);
  const trick = E.strayTrick(stray, 's');
  assert.ok(TRICKS.includes(trick));
  assert.equal(E.strayTrick({ ...stray, trick: 'loaf' }, 's'), 'loaf');
  const back = E.letIn(run, stray, 's');
  assert.deepEqual([back.cats[4], back.tricks[4], back.turn], [2, [trick], 1]);
  assert.deepEqual(E.letIn(back, stray, 's').tricks[4], [trick], 'not twice the same');
  const { cat, run: after } = E.thanked(run, stray, 's');
  assert.deepEqual(after.tricks, { [cat]: [trick] });
  assert.ok(run.cats[cat]);
  const next = E.thanked(after, stray, 's');
  assert.ok(next.cat !== cat && run.cats[next.cat], 'whoever knows it already lets somebody else learn');
  const wise = { ...run, tricks: Object.fromEntries(run.cats.flatMap((k, d) => (k ? [[d, [trick]]] : []))) };
  assert.deepEqual(E.thanked(wise, stray, 's'), { cat: 0, run: { ...wise, turn: 1 } }, 'nobody left to teach');
});

test('free play: what a phone makes and plays, the clubhouse can play back', () => {
  for (const code of ['EASY-MANGO', 'MEDIUM-MANGO']) {
    const { tier } = E.runCode(code);
    const { days, cats } = RUNS[tier];
    const r = rng(tier + 40);
    const grids = days.map((_, i) => nineFor(`${code}/${i}`));
    assert.deepEqual(grids[1], nineFor(`${code}/1`), 'always the same');
    let run = newRun(cats, days.length);
    const log = grids.map((grid, i) => {
      const g = played(unpack(grid), run, r);
      run = E.afterGrid(run, i, g, E.runSeed(code), days);
      if (run.pick) run = E.afterPick(run, E.runSeed(code), 1, days);
      return { moves: g.moves, pick: 1 };
    });
    const got = E.playRun(code, JSON.parse(JSON.stringify(grids)), JSON.parse(JSON.stringify(log)));
    assert.deepEqual([got.run, got.home], [run, home(run)]);
    assert.ok(JSON.stringify({ grids, log }).length < 5000);
    const broken = [[grids.slice(1), log], [grids, log.slice(1)], [grids, null], [null, log], [grids.map((x) => ({ ...x, v: [] })), log], [grids.map((x) => ({ ...x, g: x.g.replace(/[a-i]/, '1') })), log], [grids, log.map((x) => ({ ...x, pick: 7 }))]];
    for (const [a, b] of broken) assert.equal(E.playRun(code, a, b), null);
  }
});

test('the maker gives beginners a Monday they can do one square at a time', () => {
  const g = makeGrid(PLANS[0], rng(99));
  const p = unpack(g);
  const at = p.sol.map((d, c) => (p.printed[c] ? d : 0));
  for (let left = PLANS[0].blanks; left; left--) {
    const c = at.findIndex((x, i) => !x && [1, 2, 3, 4, 5, 6].filter((d) => !at.some((y, j) => y === d && related(shape(6), i, j))).length === 1);
    assert.ok(c >= 0);
    at[c] = p.sol[c];
  }
});

const digest = (x) => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);
const golden = JSON.parse(readFileSync(new URL('./golden-nines.json', import.meta.url)));
test('frozen: codes give the grids they always gave', () => {
  for (const [code, grid] of Object.entries(golden.codes)) assert.deepEqual(nineFor(code), grid, `${code} changed: that breaks every code people have shared`);
});
test('frozen: the bank of the first year, and how every grid plays', () => {
  assert.equal(digest(bank.slice(0, golden.grids)), golden.bank, 'only ever append to web/nines.json');
  assert.deepEqual(E.WEEK.map((i) => digest(outcomes(i))), golden.plays, 'the same moves have to end the same way for as long as people play');
});
/** What happens to players of all sorts, with all kinds of tricks, on one day's grids. */
function outcomes(day) {
  const r = rng(1000 + day);
  return Array.from({ length: 60 }, (_, k) => {
    const tricks = {};
    for (let i = 0; i < k % 8; i++) { const d = 1 + Math.floor(r() * 9); (tricks[d] ??= []).push(TRICKS[Math.floor(r() * TRICKS.length)]); }
    const run = { ...newRun(), done: k % 5, tricks, cats: newRun().cats.map((x, d) => (d && k % 3 === 2 && r() < 0.4 ? 0 : d && k % 7 === 3 && r() < 0.2 ? 2 : x)) };
    const g = pretend(unpack(bank[(k % 40) * 7 + day]), run, [REGULAR, { eye: 0.3, plan: 0, slip: 0.1 }, { eye: 1, plan: 1 }][k % 3], r);
    const after = E.afterGrid(run, day, g, `golden/${k}`);
    return [g.moves, g.gone, g.used, g.rest, after, after.pick ? E.offers(after, `golden/${k}`) : null];
  });
}
