import test from 'node:test';
import assert from 'node:assert/strict';
import { GUNS, PARTS, SPECIALISTS, DUOS, LEADERS, BOSSES, SCENES, ZOMBIES, HIDEOUT, TOP } from '../web/js/horde/data.js';
import { Dice } from '../web/js/horde/rules.js';
import { begin } from '../web/js/horde/run.js';
import { Fight, POWER } from '../web/js/horde/fight.js';
import { spawn } from '../web/js/horde/foes.js';
import { plan, PACE, FAR } from '../web/js/horde/road.js';
import { Bot, playRoad } from '../scripts/horde-bot.mjs';

const ids = Object.keys;
const FULL = Object.fromEntries(ids(HIDEOUT).map((h) => [h, HIDEOUT[h].top]));
/** A crew in the middle of a run. */
const crew = (o = {}) => ({ ...begin({ seed: 1, leader: 'sarge' }).b, crew: 40, sp: [{ id: 'bouncer', lv: 3, evo: 0 }], ...o });
const spec = (o = {}) => ({ seed: 7, depth: 6, world: 0, kind: 'fight', scene: 'plain', boss: '', first: 0, ...o });
/** The fair is where the Docks would have been. */
const FAIR = { world: 1, place: 3 }, at = (place) => (place > 2 ? FAIR : { world: place });
/** What has to be true at every moment of a fight. */
function sound(f) {
  const { b } = f;
  assert.ok(Number.isInteger(b.crew) && b.crew >= 0, `a crew of ${b.crew}`);
  assert.ok(b.crew <= f.s.cap + 20, 'more people than there is room for');
  assert.ok(f.z.length < 360, `${f.z.length} zombies are too many for a phone`);
  assert.ok(Math.abs(f.x) < 5 && Number.isFinite(f.charge) && Number.isFinite(b.cash) && b.cash >= 0);
  for (const q of f.z) assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.hp) && q.r > 0, `a ${q.k} got lost: ${JSON.stringify(q)}`);
}

test('the same road goes the same way twice, whether or not anybody is watching', () => {
  for (const o of [{}, { scene: 'jam', depth: 9, world: 1 }, { kind: 'boss', boss: 'zero', depth: 20, world: 2 }]) {
    const go = (watch) => playRoad(spec(o), crew({ crew: 70, sp: ids(SPECIALISTS).slice(4, 9).map((id) => ({ id, lv: 5, evo: 1 })) }), { most: 60 * 40, watch });
    const a = go(), b = go(() => {});
    assert.equal(a.freeze(), b.freeze());
    assert.deepEqual(a.b, b.b);
  }
});

test('a fight can be put away at any moment, and goes on where it was', () => {
  for (const [i, o] of [{}, { kind: 'elite', depth: 5 }, { kind: 'boss', boss: 'commuter', depth: 13, world: 1 }, { kind: 'boss', boss: 'hand', depth: 20, world: 2 }].entries()) {
    const f = playRoad(spec(o), crew({ gun: 'assault', crew: 75, relics: ['gnome', 'goldwatch'], sp: ids(SPECIALISTS).slice(i * 4, i * 4 + 5).map((id) => ({ id, lv: 5, evo: 1 })) }), { most: 60 * 16 + i * 7, setup(f) { const { lose } = f; f.lose = (...a) => f.b.crew > 30 && lose.apply(f, a); } }); // somebody has to be left, however hard it is
    assert.equal(f.over, '');
    const kept = f.freeze(), again = () => new Fight(spec(o), structuredClone(f.b), kept);
    assert.ok(kept.length < 200000, 'small enough to keep');
    assert.equal(again().freeze(), kept, 'nothing is lost on the way');
    const [a, b] = [again(), again()];
    for (const g of [a, b]) { const bot = new Bot(g, 0.8, 3); for (let t = 0; t < 900 && !g.over; t++) { g.ups = 0; bot.drive(); g.step(); sound(g); } }
    assert.equal(a.freeze(), b.freeze());
    assert.ok(a.t > f.t);
  }
});

/** A road with nothing on it and a crew that keeps still, for looking at one thing at a time. */
function lab(o = {}, s = {}) {
  const f = new Fight(spec(s), crew(o));
  f.road.items = [];
  f.shoot = () => {};
  f.lose = () => {};
  return f;
}
const tick = (f, secs, fn) => { for (let t = 0; t < secs * 60; t++) { f.ups = 0; f.tail = 0; fn?.(t); f.step(); } };
const HOW = { walking() {}, frozen(f, q) { q.ice = 1; }, stunned(f, q) { q.stun = 1; }, 'in front of a red light': (f) => f.last('stop', 1) };

test('the two at the end of the last world leave you a moment in which every shot counts for more, and so do those at the fair', () => {
  for (const boss of ['tank', 'zero', 'ringmaster', 'bigwheel']) {
    let all = 0, open = 0, more = 0;
    playRoad(spec({ kind: 'boss', boss, depth: 20, ...at(BOSSES[boss].world) }), crew({ crew: 90 }), { most: 60 * 50, setup(f) {
      const step = f.step.bind(f), shot = (q, guard) => { const { hp, guard: was } = q; q.guard = guard; f.hurt(q, 10); const d = hp - q.hp; Object.assign(q, { hp, guard: was }); return d; };
      f.lose = () => {};
      f.step = () => { step(); const q = f.z.find((z) => z.boss); if (!q || q.y > 25) return; all++; if (q.guard < 0) { open++; more = shot(q, q.guard) / shot(q, 0); } };
    } });
    assert.ok(open > 300 && open < all / 2, `${boss}: ${open} of ${all}`);
    assert.ok(more > 1.5, `${boss}: ${more}`);
  }
});

test('a boss who is only there for a minute leaves on time, and what you did to it adds up', () => {
  for (const boss of ids(BOSSES)) {
    const o = { boss, kind: 'boss', depth: 8, ...at(BOSSES[boss].world), secs: 25, left: 30 }, sp = ids(SPECIALISTS).slice(0, 5).map((id) => ({ id, lv: 4, evo: 0 }));
    const f = playRoad(spec(o), crew({ crew: 78, sp, lives: 3, up: FULL }), { skill: 1, watch: sound });
    assert.equal(f.over, 'won');
    assert.ok(f.tail >= 25 * 60 && f.tail < 25 * 60 + 140, `${boss} stayed for ${f.tail / 60} seconds`);
    assert.ok(!f.z.some((q) => q.boss && q.y < 40), `${boss} is still there`);
    const q = f.z.find((b) => b.boss && !b.of), done = f.count.dealt / q.one;
    assert.ok(done > 0.05 && done < 15, `${boss}: ${done}`);
    assert.ok(Math.abs(f.left - (1 - done / 30)) < 0.002, `${boss}: ${f.left} and ${1 - done / 30}`);
    // And if there is next to nothing left of it, it can still go down on your watch.
    const g = playRoad(spec({ ...o, left: 0.1 }), crew({ crew: 78, sp, lives: 3, up: FULL }), { skill: 1 });
    assert.ok(g.over === 'won' && !g.left && !g.z.some((b) => b.boss), `${boss} got away`);
    assert.ok(g.tail < 25 * 60 + 140);
  }
});
test('a fight from before a release finds its place again, also if the road was laid differently since', () => {
  const o = spec({ kind: 'boss', boss: 'tank', depth: 6 }), f = playRoad(o, crew(), { most: 60 * 12 }), kept = JSON.parse(f.freeze());
  assert.ok(kept.next > 0 && kept.next < f.road.items.length);
  for (const next of [0, kept.next - 1, kept.next + 1, 99]) assert.equal(new Fight(o, structuredClone(f.b), JSON.stringify({ ...kept, next })).next, kept.next);
});

test('whatever gets thrown lands on somebody, whether they walk or not', () => {
  for (const [id, lv, evo, look] of [['pitcher', 1, 0, 'grenade'], ['roadworker', 1, 0, 'tar'], ['gamer', TOP, 1, 'bomb']]) for (const how in HOW) {
    let hit = 0;
    for (let seed = 0; seed < 14; seed++) {
      const f = lab({ sp: [{ id, lv, evo }] }, { seed }), q = spawn(f, 'shambler', -3 + (seed % 7), 22, { hp: 1e9 });
      f.bullet = () => ({});
      f.w[id].cd = 0;
      let it;
      for (let t = 0; t < 240 && !(it && it.t >= it.T); t++) { HOW[how](f, q); tick(f, 1 / 60); it ||= f.air.find((a) => a.look === look); }
      if (it && Math.hypot(it.x1 - q.x, it.y1 - q.y) < it.r + q.r * 0.6) hit++;
    }
    assert.ok(hit >= 13, `${look}s at somebody ${how}: ${hit} of 14`);
  }
});

test('the road brings them all, and only a red light stops the road', () => {
  const came = (how) => { const f = lab({ sp: [] }), q = spawn(f, 'shambler', 0, 40, { hp: 1e9 }); tick(f, 2, () => HOW[how](f, q)); return 40 - q.y; };
  const all = Object.fromEntries(Object.keys(HOW).map((k) => [k, came(k)]));
  assert.ok(all.walking > all.frozen + 1, 'whoever walks is here sooner');
  assert.ok(all.frozen > 8 && all.stunned > 8, `the frozen ones come along: ${JSON.stringify(all)}`);
  assert.ok(Math.abs(all['in front of a red light']) < 0.7);
});

test('STOP means everybody, also whoever was in the air', () => {
  const f = lab({ leader: 'lolly', sp: [] }), q = spawn(f, 'leaper', 0, 12, { hp: 1e9 });
  let leapt = 0;
  tick(f, 6, () => { if (q.air > 20 && !leapt) { leapt = q.y; f.charge = 1; assert.ok(f.trick()); assert.equal(q.air, 0); } });
  assert.ok(leapt > 0, 'it never leapt');
});

test('a trick knows who is still there, also right after a lot of them went', () => {
  for (const leader of ['baron', 'crook']) {
    const f = lab({ leader, sp: [] });
    for (let i = 0; i < 60; i++) spawn(f, 'shambler', (i % 9) - 4, 14 + (i % 5) * 0.3, { hp: 0.01 });
    spawn(f, 'bloater', 0, 14, { hp: 0.01 });
    for (let i = 0; i < 20; i++) spawn(f, 'shambler', (i % 9) - 4, 14.5, { hp: 9 });
    const was = f.sort;
    f.sort = function () { was.call(this); f.sort = was; for (const q of f.z.slice(0, 60)) f.kill(q, 'crowd'); }; // while a tick is going on
    f.step();
    assert.ok(f.z.length < 30 && f.z.some((q) => q.k === 'bloater'), `${f.z.length} left`);
    Object.assign(f, { charge: 1, ups: 0 });
    assert.ok(f.trick());
    assert.ok(!f.z.some((q) => q.k === 'bloater' && !q.dead), 'the Bloater bursts');
  }
});

test('there is always somewhere to go, however many of you there are', () => {
  for (const boss of ids(BOSSES)) for (const people of [20, 45, 80, 150]) {
    const f = lab({ crew: people, sp: [], up: { bunks: 9 } }, { kind: 'boss', boss, depth: at(BOSSES[boss].world).world * 7 + 6, ...at(BOSSES[boss].world) });
    f.harm = (k) => k; // no dice, and without what a world adds
    const was = f.warn, came = [];
    f.warn = (o) => { const z = was.call(f, o); came.push([z, f.x, f.rad]); return z; };
    f.road.items = [{ at: 0, k: 'boss', id: boss }];
    tick(f, 75, (t) => { f.tx = [0, 0.4, -0.4, 3][Math.floor(t / 240) % 4]; for (const q of f.z) { if (!q.boss) q.dead = 1; else if (t === 1500 || t === 3000) q.hp = q.max * (t === 1500 ? 0.5 : 0.25); } });
    assert.ok(came.length > 12, `${boss} did next to nothing`);
    for (const [z, x] of came) {
      f.x = x; f.tune();
      const here = f.toll(z);
      let best = 99;
      for (let to = -f.room; to <= f.room; to += 0.1) { f.x = to; best = Math.min(best, f.toll(z)); }
      assert.ok(best <= Math.max(z.bite * 0.3, people * 0.015), `${boss} (${z.look}) takes ${best.toFixed(1)} of ${people} wherever they go, and ${here.toFixed(1)} if they stay`);
    }
  }
});

test('a new card waits for whatever is about to land', () => {
  const f = lab({ sp: [] });
  spawn(f, 'shambler', 4, 50, { hp: 1e9 });
  f.warn({ shape: 'disc', x: 0, y: 0, r: 1.5, T: 1.2, bite: 3, look: 'rock' });
  f.ups = 1;
  assert.ok(f.card, 'there is time for a card when it has only just begun');
  f.ups = 0;
  for (let t = 0; t < 30; t++) f.step();
  f.ups = 1;
  let waited = 0;
  while (!f.card && waited < 200) { f.step(); waited++; }
  assert.ok(waited > 30 && waited < 60 && !f.zones.length, `${waited} ticks`);
  const was = f.t;
  f.step();
  assert.equal(f.t, was, 'and then everything waits');
});

test('joggers don\u2019t run into the wave before them', () => {
  let close = 0, all = 0;
  for (let i = 0; i < 400; i++) {
    const { items } = plan(spec({ seed: 7919 * i + 5, depth: i % 20, world: Math.floor((i % 20) / 7) }));
    const at = items.filter((o) => o.k === 'wave').map((o) => o.at / PACE + FAR / (PACE + o.who.reduce((n, [k]) => n + ZOMBIES[k].v, 0) / o.who.length)).sort((a, b) => a - b);
    for (let j = 1; j < at.length; j++) { all++; if (at[j] - at[j - 1] < 1.5) close++; }
    assert.ok(items.filter((o) => o.k === 'wave').at(-1).last, 'the last one is called the last one');
  }
  assert.ok(close / all < 0.02, `${close} of ${all}`);
});

test('a gate goes up when it is shot at, and a red one gets less bad', () => {
  for (const [v, better] of [[3, 1], [-12, 1]]) {
    const f = lab({ sp: [] }), g = { g: 'people', v, u: 1 };
    const o = { k: 'gate', y: 20, mid: 0, a: g, b: { g: 'cash', v: 5, u: 1 } };
    f.things.push(o);
    for (let n = 0; n < 60; n++) f.raise(o, g, f.might);
    assert.ok((g.v - v) * better > 0, `${v} became ${g.v}`);
  }
});

test('nobody is safe behind a gate', () => {
  const shot = (gate) => {
    const f = lab({ sp: [], crew: 20 }), g = { g: 'people', v: 3, u: 1e9 }, o = { k: 'gate', y: 12, mid: 0, a: g, b: { ...g } };
    const q = spawn(f, 'shambler', 0, 15, { hp: 1e4 }), full = q.hp, was = f.raise;
    let hits = 0, fired = 0;
    delete f.shoot;
    f.raise = function (...a) { hits++; return was.apply(this, a); };
    const { bullet } = f;
    f.bullet = function (...a) { fired++; return bullet.apply(this, a); };
    if (gate) f.things.push(o);
    tick(f, 1.5, () => { o.y = 12; q.y = 15; q.x = 0; });
    return { hurt: Math.round(full - q.hp), hits, fired };
  };
  const without = shot(false), behind = shot(true);
  assert.ok(without.hurt > 0 && behind.hurt >= without.hurt * 0.95, `${without.hurt} damage without a gate, ${behind.hurt} behind one`);
  assert.ok(behind.hits > 0 && behind.hits <= behind.fired, 'and the gate counts every shot once');
});

test('a shot meets everybody once, however close together they stand', () => {
  const f = new Fight(spec(), crew({ gun: 'crossbow', crew: 1, sp: [] })), met = new Map(), { strike } = f;
  f.road.items = [];
  f.lose = () => {};
  f.strike = function (q, s) { met.set(s, [...(met.get(s) || []), q.i]); return strike.call(this, q, s); };
  for (let i = 0; i < 12; i++) spawn(f, 'shambler', (i % 2) * 0.5 - 0.25, 9 + i * 0.35, { hp: 1e9 });
  tick(f, 4);
  const bolts = [...met.values()];
  assert.ok(bolts.every((l) => new Set(l).size === l.length), 'somebody was hit twice by the same bolt');
  assert.equal(Math.max(...bolts.map((l) => l.length)), GUNS.crossbow.pierce + 1, 'one bolt, up to five zombies');
});

test('a shield stops everything but a potato', () => {
  for (const [gun, hurts] of [['assault', false], ['potato', true]]) {
    const f = lab({ gun, sp: [] }), q = spawn(f, 'riot', 0, 12, { hp: 1e6 });
    tick(f, 0.1);
    const full = q.hp;
    f.strike(q, f.bullet('crowd', q.x, q.y - 1, 0, 50));
    assert.equal(q.hp < full, hurts, gun);
  }
});

test('at the fair, everybody does what it says', () => {
  const on = (k, x, y, o = {}) => { const f = lab({ sp: [], crew: 30, ...o }, FAIR); return [f, spawn(f, k, x, y, { hp: 1e6 })]; };
  // Hit him, and he's somewhere else.
  const [a, clown] = on('clown', 0, 20);
  tick(a, 0.5);
  const was = clown.x;
  tick(a, 0.5);
  assert.ok(Math.abs(clown.x - was) < 0.5, 'a clown walks like anybody else');
  a.hurt(clown, 1, 'crowd');
  tick(a, 0.3);
  assert.ok(Math.abs(clown.x - was) > 1.5, `a clown hops ${clown.x - was}`);
  // There is a wall in front of him. Three of them, one after the other, and then he has to make do without.
  const [b, mime] = on('mime', 0, 24), shoot = (d) => { b.bullet('crowd', mime.x, mime.y - 4, 0, d); tick(b, 0.15); };
  let walls = 0;
  for (let i = 0; i < 40 && walls < 3; i++) {
    mime.y = 24; // the road doesn't wait for him
    tick(b, 0.3);
    const wall = b.things.find((o) => o.k === 'glass' && !o.gone), { hp } = mime, stood = mime.y + b.far;
    if (!wall) continue;
    shoot(1);
    assert.ok(mime.hp === hp && wall.hp < wall.max && Math.abs(mime.y + b.far - stood) < 0.01, `behind his wall he stands still, and nothing gets to him: ${[mime.hp - hp, wall.hp - wall.max, mime.y + b.far - stood]}`);
    shoot(1e9);
    assert.ok(wall.gone && mime.hp === hp);
    walls++;
  }
  tick(b, 4, () => { mime.y = 24; });
  assert.ok(walls === 3 && !b.things.some((o) => o.k === 'glass' && !o.gone));
  const { hp } = mime;
  shoot(1);
  assert.ok(mime.hp < hp, 'and then you can just shoot him');
  // Bumps into you, backs off, and does it again.
  const [c, dodgem] = on('dodgem', 2, 8, { crew: 90 }), bumps = [];
  c.lose = () => bumps.push(c.t);
  let back = 0, wide = 0;
  tick(c, 25, () => { if (bumps.length === 1) back = Math.max(back, dodgem.y); wide = Math.max(wide, Math.abs(dodgem.x)); });
  assert.ok(bumps.length === 3 && bumps[1] - bumps[0] > 60 && back > 3 && wide > 3.5 && dodgem.dead, JSON.stringify([bumps, back, wide]));
  // Whoever is close to him only feels half of it, and he himself feels all of it.
  const felt = (y, k = 'shambler') => { const [f, m] = on('mascot', 0, 20), q = k ? spawn(f, k, 1, y, { hp: 1e6 }) : m; tick(f, 0.1); const { hp: full } = q; f.hurt(q, 100, 'farmer'); return full - q.hp; };
  assert.deepEqual([felt(20), felt(27), felt(0, '')].map(Math.round), [50, 100, 100]);
  // Steps over fire and tar. If he falls close by, he falls on you.
  const fall = (y) => { const [f, q] = on('stilts', 0, y); f.pools.push({ k: 'blaze', x: 0, y, r: 3, t: 9, d: 50, who: 'chef' }); tick(f, 0.2); const whole = q.hp === q.max; f.hurt(q, 1e15, 'crowd'); return [whole, f.zones.filter((z) => z.look === 'stilts').length]; };
  assert.deepEqual([fall(8), fall(22)], [[true, 1], [true, 0]]);
});

test('a cannonball comes back, what the cards say comes true, and a rabbit doesn\u2019t bite', () => {
  const on = (id, lv, evo, n, hp, more = {}) => { const f = lab({ crew: 20, sp: [{ id, lv, evo }, ...(more.sp || [])], duos: more.duos || [] }, { depth: 9, ...FAIR }); for (let i = 0; i < n; i++) spawn(f, 'shambler', (i % 3) * 0.7 - 0.7, 22 + Math.floor(i / 3) * 0.7, { hp }); return f; };
  const a = on('cannonball', 1, 0, 9, 1e6), log = [], stay = (f) => { for (const q of f.z) if (q.y < 14) q.y += 8; };
  tick(a, 5, () => { stay(a); const k = a.air.find((o) => o.k === 'man' || o.k === 'back')?.k || 'in'; if (log.at(-1) !== k) log.push(k); });
  assert.deepEqual(log.slice(0, 5), ['in', 'man', 'back', 'in', 'man'], 'there is only one of him');
  assert.ok(a.tally.cannonball > 0);
  const hops = on('cannonball', 5, 1, 9, 1e6);
  let booms = 0, back = 0;
  const { boom } = hops;
  hops.boom = function (...o) { if (!back) booms++; return boom.apply(this, o); };
  tick(hops, 4, () => { stay(hops); back ||= hops.air.some((o) => o.k === 'back') ? 1 : 0; });
  assert.equal(booms, 3, 'once, and then twice more');
  // Two of them are told. Nothing happens, and then it does.
  const b = on('fortune', 1, 0, 6, 0.01);
  let told = 0, before = 0;
  tick(b, 1.2, () => { told = Math.max(told, b.z.filter((q) => q.doom > b.t).length); before = b.count.kills; });
  assert.deepEqual([told, before], [2, 0]);
  tick(b, 1);
  assert.equal(b.count.kills, 2);
  // Whoever it is the end of passes it on.
  const c = on('fortune', 5, 1, 30, 0.01);
  c.kits.fortune.n = 1; c.kits.fortune.r = 0; c.kits.fortune.cd = 99;
  tick(c, 9, () => stay(c));
  assert.equal(c.count.kills, 1 + 2 + 4 + 8, 'three times over');
  // It doesn't matter how tough they are, as long as they aren't huge.
  const d = on('magician', 5, 1, 9, 1e9), big = spawn(d, 'big', 0, 12, { hp: 1e9 });
  d.kits.magician.every = 99;
  tick(d, 2);
  assert.deepEqual([d.count.kills, d.air.filter((o) => o.k === 'rabbit').length, big.dead], [2, 2, undefined]);
  assert.ok(Number.isFinite(d.tally.magician) && !d.graves.length, 'and nobody gets up again as a rabbit');
  const e = on('magician', 1, 0, 9, 1e9, { sp: [{ id: 'fortune', lv: 1, evo: 0 }], duos: ['cat'] });
  e.kits.fortune.cd = 99; e.w.fortune = { cd: 99 };
  tick(e, 1.2);
  assert.ok(e.z.some((q) => q.doom > e.t), 'a black cat crossed their path');
});

test('nobody gets bitten by somebody who is frozen solid', () => {
  const lost = (ice) => {
    const f = lab({ sp: [], crew: 20 }), q = spawn(f, 'shambler', 0, 9);
    let n = 0;
    f.lose = (k) => { n += k; };
    tick(f, 3, () => { if (ice && !q.dead) q.ice = 1; });
    assert.ok(q.dead);
    return [n, f.count.kills];
  };
  assert.deepEqual([lost(false), lost(true)], [[1, 0], [0, 1]]);
  const f = lab({ gun: 'nailgun', sp: [] }), q = spawn(f, 'shambler', 0, 30, { hp: 1e6 });
  let nails = 0;
  while (!(q.ice > 0)) { f.strike(q, f.bullet('crowd', q.x, q.y - 1, 0, 1)); nails++; }
  assert.equal(nails, 10, 'as many as it says on the card');
});

test('what the card says about a gun is what it does, and a later one is never a step back', () => {
  const me = (gun) => crew({ gun, crew: 50, sp: [] }), all = ids(GUNS);
  // How many get through on two roads, a tough one and a tougher one.
  const through = (gun) => [[12, 21], [45, 22]].reduce((n, [tough, seed]) => {
    let came = 0;
    const f = playRoad(spec({ seed, depth: 9, world: 1 }), me(gun), { skill: 0.9, seed, most: 60 * 26, setup(f) { f.tough = tough; f.road.items = f.road.items.filter((i) => i.k === 'wave'); f.lose = () => { came++; }; f.trick = () => false; } });
    return n + came / (came + f.count.kills);
  }, 0);
  const felt = (gun) => ['harbour', 'commuter'].reduce((n, boss) => {
    let hurt = 0;
    playRoad(spec({ seed: 5, depth: 13, world: 1, kind: 'boss', boss }), me(gun), { skill: 0.9, seed: 5, most: 60 * 32, setup(f) { f.lose = () => {}; const was = f.hurt.bind(f); f.hurt = (q, d, ...o) => { if (q.boss) { hurt += d; q.hp = q.max; } return was(q, d, ...o); }; } });
    return n * hurt;
  }, 1);
  for (const [what, get] of [['hordes', (g) => -through(g)], ['bosses', felt]]) {
    const did = Object.fromEntries(all.map((g) => [g, get(g)]));
    for (const a of all) for (const b of all) if (GUNS[a][what] >= GUNS[b][what] + 3) assert.ok(did[a] > did[b], `${what}: ${a} says ${GUNS[a][what]} and ${b} ${GUNS[b][what]}, but in a fight it is ${did[a].toFixed(2)} against ${did[b].toFixed(2)}`);
    for (const a of all) for (const b of all) if (GUNS[a].tier > GUNS[b].tier) assert.ok(GUNS[a][what] >= GUNS[b][what], `${a} after ${b} is a step back for ${what}`);
  }
});

test('no card for the crowd is a dud, and neither is what\u2019s in a crate', () => {
  const through = (gun, tough, perks, power) => [21, 22].reduce((n, seed) => {
    let came = 0;
    const f = playRoad(spec({ seed, depth: 9, world: 1 }), crew({ gun, crew: 50, sp: [], perks }), { skill: 0.9, seed, most: 60 * 26, setup(f) { f.tough = tough; f.road.items = f.road.items.filter((i) => i.k === 'wave'); f.lose = () => { came++; }; f.trick = () => false; if (power) f.power = { k: power, until: 1e9 }; } });
    return n + came / (came + f.count.kills);
  }, 0);
  for (const [gun, tough] of [['pistol', 9], ['smg', 20], ['crossbow', 90]]) {
    const none = through(gun, tough, {});
    for (const k of ['rate', 'dmg', 'crit', 'pierce', 'bounce', 'fire', 'cold', 'shock', 'push', 'range']) if (!GUNS[gun].no?.includes(k)) assert.ok(through(gun, tough, { [k]: 4 }) < none * 0.93, `four times ${k} does nothing for a ${gun}`);
    for (const k of ids(POWER)) assert.ok(through(gun, tough, {}, k) < none * 0.5, `${k} is hardly better than a ${gun}`);
  }
});

test('no part is a dud, and none of them is the only one worth having', () => {
  const through = (gun, tough, o) => [21, 22, 23].reduce((n, seed) => {
    let came = 0;
    const f = playRoad(spec({ seed, depth: 9, world: 1 }), crew({ gun, crew: 50, sp: [], ...o }), { skill: 0.9, seed, most: 60 * 26, setup(f) { f.tough = tough; f.road.items = f.road.items.filter((i) => i.k === 'wave'); f.lose = () => { came++; }; f.trick = () => false; } });
    return n + came / (came + f.count.kills);
  }, 0);
  const guns = [['pistol', 9], ['smg', 20], ['nailgun', 20], ['assault', 60]], none = guns.map(([g, t]) => through(g, t, {}));
  for (const p of ids(PARTS)) {
    const left = guns.reduce((n, [g, t], i) => n + through(g, t, { parts: [p] }) / none[i], 0) / guns.length;
    if (p !== 'bell') assert.ok(left < 0.93 && left > 0.4, `with ${p}, ${Math.round(100 * left)}% of them still get through`);
  }
  // That one talks to gates.
  const up = (parts) => { const f = lab({ gun: 'smg', sp: [], parts }), g = { g: 'people', v: 1, u: 1 }; f.raise({}, g, 3000); return g.v; };
  assert.ok(up(['bell']) > up([]));
});

test('a bullet with a satnav gets there, and a grated one goes on in pieces', () => {
  const f = lab({ gun: 'smg', sp: [], parts: ['satnav'] }), q = spawn(f, 'shambler', 2.5, 14, { hp: 1e6 });
  f.shoot = () => {};
  tick(f, 1);
  q.v = 0;
  f.bullet('crowd', 0, 2, 0, 10, { range: 30 });
  let hit = 0;
  const was = f.strike.bind(f);
  f.strike = (z, s) => { hit++; return was(z, s); };
  tick(f, 40);
  assert.equal(hit, 1, 'two and a half metres to the side, and still');
  const g = lab({ gun: 'smg', sp: [], parts: ['grater'] }), z = spawn(g, 'shambler', 0, 10, { hp: 0.001 });
  g.strike(z, g.bullet('crowd', 0, 9, 0, 10));
  const bits = g.shots.filter((s) => s.bit && s.l === z.i && s.g);
  assert.equal(bits.length, 4);
  g.strike(spawn(g, 'shambler', 0, 12, { hp: 0.001 }), bits[0]);
  assert.equal(g.shots.filter((s) => s.bit && s.g).length, 4, 'and the pieces don\u2019t break up any further');
});

test('a potato that goes through somebody explodes for each of them', () => {
  const bangs = (pierce) => {
    const f = new Fight(spec(), crew({ gun: 'potato', crew: 1, sp: [], perks: pierce ? { pierce: 5 } : {} })), was = f.boom;
    f.road.items = [];
    let n = 0;
    f.lose = () => {};
    f.boom = function (...a) { n++; return was.apply(this, a); };
    for (let y = 8; y < 20; y += 1.5) spawn(f, 'shambler', 0, y, { hp: 1e9 });
    tick(f, 5);
    return n;
  };
  assert.ok(bangs(true) > bangs(false) * 1.2, `${bangs(true)} against ${bangs(false)}`);
});

test('endless ends: the further, the worse, whoever you have with you', () => {
  const at = (world) => {
    const f = new Fight(spec({ world, depth: world * 7 + 3 }), crew()), q = spawn(f, 'shambler', 0, 20);
    return { v: q.v, bite: q.b, worn: f.worn, harm: f.harm(4) };
  };
  const [a, b, c] = [2, 9, 30].map(at);
  for (const k of ['v', 'bite', 'harm']) assert.ok(a[k] < b[k] && b[k] < c[k], `${k} stops at ${c[k]}`);
  assert.ok(a.worn === 1 && b.worn < 1 && c.worn < b.worn, 'what grows with them has to wear off');
  const bitten = (world) => { const f = new Fight(spec({ world, depth: world * 7 + 3 }), crew({ sp: [] })); f.road.items = []; f.shoot = () => {}; spawn(f, 'shambler', f.x, 4); tick(f, 3); return f.count.lost; };
  assert.deepEqual([0, 2, 9].map(bitten), [1, 1, 3], 'an ordinary zombie takes one person, for as long as the road is an ordinary road');
  // The best there is, a long way out.
  const best = (sp, leader) => crew({ leader, rank: 10, up: FULL, crew: 150, level: 140, gun: 'crossbow', sp: sp.map((id) => ({ id, lv: 5, evo: 1 })), perks: { dmg: 5, rate: 5, crit: 5, armour: 5, skill: 5 }, relics: ['gnome'] });
  for (const [leader, ...sp] of [['baron', 'plumber', 'farmer', 'chef', 'icecream', 'bouncer', 'dj', 'electrician'], ['keith', 'nurse', 'beekeeper', 'plumber', 'gamer', 'pitcher', 'dogwalker', 'coach']]) {
    const f = playRoad(spec({ world: 30, depth: 213 }), best(sp, leader), { most: 60 * 180, skill: 1 });
    assert.equal(f.over, 'lost', `${leader} would never get home`);
  }
});

test('every road ends, and nobody gets lost on it', () => {
  const roads = [...ids(SCENES).map((scene, i) => ({ scene, ...at(SCENES[scene].in ?? Math.max(SCENES[scene].from, i % 3)) })), ...ids(BOSSES).map((boss) => ({ kind: 'boss', boss, ...at(BOSSES[boss].world) })), { kind: 'elite', world: 0 }, { kind: 'elite', world: 2 }];
  for (const [i, o] of roads.entries()) {
    const depth = o.world * 7 + 4, five = new Dice(i + 1).some(ids(SPECIALISTS), 5);
    const f = playRoad(spec({ ...o, depth, seed: i }), crew({ crew: 80, gun: ['smg', 'assault', 'potato'][o.world], threat: i % 2 ? 15 : 0, up: FULL, sp: five.map((id) => ({ id, lv: 5, evo: 1 })), perks: { dmg: 5, rate: 5, armour: 3 } }), { seed: i, watch: (g) => g.t % 5 || sound(g) });
    assert.ok(f.over, `${JSON.stringify(o)} was still going after five minutes`);
    assert.ok(f.t > 60 * 15, `${JSON.stringify(o)} was over after ${f.t / 60} seconds`);
  }
});

test('a crew that hits like a feather doesn\u2019t have to play for ever either', () => {
  // Miracle after miracle, and no damage to speak of: this is what used to fill the road with two thousand zombies.
  for (const o of [{ scene: 'nursery', world: 2 }, { kind: 'boss', boss: 'tank', world: 2 }]) {
    const f = playRoad(spec({ ...o, depth: 30 }), crew({ crew: 80, up: FULL, sp: [{ id: 'nurse', lv: 5, evo: 1 }], perks: { armour: 5 } }), { most: 60 * 60 * 8, setup: (g) => { g.lose = () => {}; }, watch: (g) => g.t % 20 || sound(g) });
    assert.equal(f.over, 'won', `still going after ${f.t / 3600} minutes`);
  }
});

test('everybody earns their keep', () => {
  for (const id in SPECIALISTS) for (const [lv, evo] of [[1, 0], [TOP, 0], [TOP, 1]]) {
    const f = playRoad(spec({ depth: 9, world: 1 }), crew({ crew: 30, sp: [{ id, lv, evo }] }), { most: 60 * 30, seed: 4, setup: (g) => { g.lose = () => {}; } });
    assert.ok(f.tally[id] > 0, `${id} at level ${lv} never hits anything`);
  }
  for (const d in DUOS) {
    const f = playRoad(spec({ depth: 8, world: 1, seed: 3 }), crew({ crew: 100, gun: 'smg', perks: { dmg: 5, rate: 5 }, duos: [d], sp: DUOS[d].of.map((id) => ({ id, lv: 5, evo: 1 })) }), { most: 60 * 25, watch: (g) => g.t % 10 || sound(g) });
    assert.ok(f.count.kills > 20, d);
  }
  for (const what in POWER) { const f = playRoad(spec({ depth: 8 }), crew(), { most: 60 * 14, setup: (g) => { g.power = { k: what, t: 1e9 }; } }); assert.ok(f.tally.crowd > 0, what); }
});

test('every leader has a trick up their sleeve', () => {
  for (const leader in LEADERS) for (const rank of [1, 10]) {
    const f = new Fight(spec({ depth: 10, world: 1 }), crew({ leader, rank, crew: 50 }));
    const bot = new Bot(f, 0.8, 2);
    let used = 0;
    f.trick = ((was) => function () { const ok = was.call(this); used += ok ? 1 : 0; return ok; })(f.trick);
    for (let t = 0; t < 60 * 30 && !f.over; t++) { f.charge = Math.max(f.charge, t % 400 === 399 ? 1 : 0); f.ups = 0; bot.drive(); if (f.charge >= 1 && t > 300) f.trick(); f.step(); sound(f); }
    assert.ok(used >= 2, `${leader} never does it`);
  }
});
