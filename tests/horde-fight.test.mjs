import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIALISTS, DUOS, LEADERS, BOSSES, SCENES, HIDEOUT, TOP } from '../web/js/horde/data.js';
import { Dice } from '../web/js/horde/rules.js';
import { begin } from '../web/js/horde/run.js';
import { Fight, POWER } from '../web/js/horde/fight.js';
import { Bot, playRoad } from '../scripts/horde-bot.mjs';

const ids = Object.keys;
const FULL = Object.fromEntries(ids(HIDEOUT).map((h) => [h, HIDEOUT[h].top]));
/** A crew in the middle of a run. */
const crew = (o = {}) => ({ ...begin({ seed: 1, leader: 'sarge' }).b, crew: 40, sp: [{ id: 'bouncer', lv: 3, evo: 0 }], ...o });
const spec = (o = {}) => ({ seed: 7, depth: 6, world: 0, kind: 'fight', scene: 'plain', boss: '', first: 0, ...o });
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
    const f = playRoad(spec(o), crew({ crew: 75, relics: ['gnome', 'goldwatch'], sp: ids(SPECIALISTS).slice(i * 4, i * 4 + 5).map((id) => ({ id, lv: 5, evo: 1 })) }), { most: 60 * 16 + i * 7 });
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

test('every road ends, and nobody gets lost on it', () => {
  const roads = [...ids(SCENES).map((scene, i) => ({ scene, world: Math.max(SCENES[scene].from, i % 3) })), ...ids(BOSSES).map((boss) => ({ kind: 'boss', boss, world: BOSSES[boss].world })), { kind: 'elite', world: 0 }, { kind: 'elite', world: 2 }];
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
