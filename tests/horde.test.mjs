import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import * as D from '../web/js/horde/data.js';
import { Dice, statsOf, kitOf, gunOf, fitting, costOf, leaderOf, canEvolve, seedOf, asOf, placeOf, EDITION, GAINS, gainOf, PERK_SLOTS } from '../web/js/horde/rules.js';
import { chart, begin, spar, swing, SWING, everything, wayOf, legsOf, walked, shapeOf, Run, MODES, FAIR, REWARDS, CHIP, CHIPS } from '../web/js/horde/run.js';
import * as S from '../web/js/horde/save.js';
import { POWER } from '../web/js/horde/fight.js';
import { POWERS, plan } from '../web/js/horde/road.js';
import { has } from '../web/js/horde/icons.js';
import { model, MODELS } from '../web/js/horde/models.js';
import { boardAt } from '../web/js/horde/scene.js';
import { STANDS, YARD } from '../web/js/horde/trinkets.js';
import { playRoad, playRun, pickCard, walkover } from '../scripts/horde-bot.mjs';
import { bossOf, clubHealth, clubTins, clubKey, ruleOf, leadsIn, weekId, weekIn, WEEKS } from '../web/js/horde/week.js';
import { addDays } from '../web/js/engine.js';
import { believable, possible } from '../worker/src/horde.js';

const { SPECIALISTS, DUOS, PERKS, LEADERS, RELICS, ZOMBIES, BOSSES, WORLDS, SCENES, HIDEOUT, THREATS, EVENTS, GUNS, PARTS, RULES, FAUNA, ROWS, TOP } = D;
const ids = Object.keys;
const FULL = Object.fromEntries(ids(HIDEOUT).map((h) => [h, HIDEOUT[h].top]));
/** A crew in the middle of a run. */
const crew = (o = {}) => ({ ...begin({ seed: 1, leader: 'sarge' }).b, crew: 40, sp: [{ id: 'bouncer', lv: 3, evo: 0 }], ...o });
const opts = (mode, seed, o = {}) => ({ seed, mode, leader: ids(LEADERS)[seed % 10], open: everything(), ...(mode === 'free' ? {} : FAIR), ...(mode === 'daily' ? { day: '2027-01-01' } : mode === 'code' ? { code: 'HARD-KEITH' } : {}), ...o });
const resultOf = ({ st }) => ({ score: st.score, stops: st.been.length, kills: st.stats.kills, bosses: st.stats.bosses, most: st.stats.most, level: st.b.level, secs: Math.round(st.stats.ticks / 60), won: st.stats.wins ? 1 : 0, leader: st.b.leader, crew: st.b.sp.map((m) => m.id) });

test('everything in it points at something that exists', () => {
  assert.deepEqual([...new Set(ids(SPECIALISTS).map((s) => SPECIALISTS[s].with))].sort(), ids(PERKS).sort(), 'every perk is the last step for somebody');
  for (const s in SPECIALISTS) {
    const { kit, up, evo, says } = SPECIALISTS[s];
    assert.equal(up.length, TOP - 1);
    assert.equal(says.length, TOP);
    for (const step of [...up, evo.up]) for (const k in step) assert.ok(k in kit, `${s} has no ${k}`);
    for (let lv = 1; lv <= TOP; lv++) for (const v of Object.values(kitOf({ id: s, lv, evo: lv === TOP ? 1 : 0 }))) assert.ok(Number.isFinite(v));
    assert.ok(ids(DUOS).some((d) => DUOS[d].of.includes(s)), `${s} has nobody to work with`);
  }
  assert.equal(new Set(ids(DUOS).map((d) => [...DUOS[d].of].sort().join())).size, ids(DUOS).length, 'no two duos of the same two people');
  for (const d in DUOS) assert.ok(DUOS[d].of.every((s) => SPECIALISTS[s]));
  for (const l in LEADERS) assert.ok(LEADERS[l].start === null || LEADERS[l].start === '?' || SPECIALISTS[LEADERS[l].start], l);
  FAUNA.forEach((f) => ids(f).forEach((z) => assert.ok(ZOMBIES[z], z)));
  for (const z in ZOMBIES) assert.ok(FAUNA.some((f) => f[z]), `nobody ever meets a ${z}`);
  for (const s in SCENES) for (const z in SCENES[s].only || {}) assert.ok(ZOMBIES[z], z);
  WORLDS.forEach((w, i) => w.bosses.forEach((b) => assert.equal(BOSSES[b].world, i)));
  for (const p of POWERS) assert.ok(POWER[p], p);
  for (const g in GUNS) { const { with: perk, no = [], bosses, hordes, says } = GUNS[g]; assert.ok([perk || 'dmg', ...no].every((p) => PERKS[p]), g); for (const n of [bosses, hordes]) assert.ok(Number.isInteger(n) && n > 0 && n <= 10, g); assert.ok(says.length > 30 && says.length < 110, `${g} says too little or too much`); }
  // Every number anywhere adds up with the others.
  const finite = (b, what) => { for (const [k, v] of Object.entries(statsOf(b))) assert.ok(Number.isFinite(v), `${what} breaks ${k}`); };
  for (const p in PERKS) finite(crew({ perks: { [p]: TOP } }), p);
  for (const r in RELICS) finite(crew({ relics: [r] }), r);
  for (const p in PARTS) for (const gun in GUNS) { finite(crew({ gun, parts: [p] }), p); for (const [k, v] of Object.entries(gunOf({ gun, parts: [p] }))) assert.ok(typeof v !== 'number' || Number.isFinite(v), `${p} breaks ${k} of a ${gun}`); assert.ok((PARTS[p].no || []).every((g) => GUNS[g]), p); }
  for (const u in HIDEOUT) finite(crew({ up: { [u]: HIDEOUT[u].top } }), u);
  for (const leader in LEADERS) for (const rank of [1, 5, 10]) finite(crew({ leader, rank }), leader);
  finite(crew({ threat: THREATS.length }), 'the highest threat');
});

test('everything has a picture', () => {
  const names = ['shambler0', ...ids(ZOMBIES).filter((z) => z !== 'shambler'), ...ids(SPECIALISTS), ...ids(LEADERS), ...ids(GUNS).map((g) => 'gun_' + g), ...ids(RELICS).map((r) => 'r_' + r), ...ids(PARTS).map((p) => 'p_' + p),
    ...ids(HIDEOUT).map((u) => 'y_' + u), ...ids(STANDS).map((e) => 'e_' + e), ...ids(BOSSES).map((b) => (b === 'commuter' ? 'b_engine' : 'b_' + b)), 'clone', 'crown', 'shield', 'b_car', 'y_fire'];
  for (const n of names) assert.ok(MODELS.includes(n), `no model called ${n}`);
  for (const u in HIDEOUT) assert.ok(YARD[u] && has(u), u);
  for (const n of MODELS) for (const fine of [1, 0.62]) {
    const { vertices, indices } = model(n, fine), dots = vertices.byteLength / 24, f = new Float32Array(vertices);
    assert.ok(indices.length >= 3 && indices.length % 3 === 0 && indices.length < 26000, `${n} has ${indices.length / 3} triangles`);
    assert.ok(indices.every((i) => i < dots), `${n} points past its end`);
    for (let i = 0; i < dots; i++) for (let j = 0; j < 3; j++) assert.ok(Number.isFinite(f[i * 6 + j]), `${n} has a hole in it`);
  }
  for (const n of [...ids(PERKS), ...ids(REWARDS), 'fight', 'elite', 'boss', 'camp', 'shop', 'event', 'supply', 'level', 'ult', 'tins', 'star', 'lock', 'tick']) assert.ok(has(n), `no icon for ${n}`);
});

test('every map can be walked from any start to the boss, with a camp on the way', () => {
  for (let seed = 0; seed < 400; seed++) for (const rows of [ROWS, MODES.daily.rows]) {
    const world = seed % 5, map = chart(seed, world, rows, seed % 2), last = rows - 1;
    assert.deepEqual(chart(seed, world, rows, seed % 2), map, 'the same for everybody');
    assert.equal(map.length, rows);
    let here = [0, 1, 2].filter((l) => map[0][l]);
    assert.ok(here.length >= 2, 'at least two ways to begin');
    for (let r = 0; r < last; r++) {
      const next = new Set();
      for (const l of here) {
        const n = map[r][l];
        assert.ok(n.to.length > 0, 'no dead ends');
        for (const t of n.to) { assert.ok(map[r + 1][t], 'no roads to nowhere'); assert.ok(r === last - 1 || Math.abs(t - l) <= 1); next.add(t); }
        if (n.k === 'fight') assert.ok(n.gift in REWARDS && SCENES[n.scene].from <= world);
        if (n.k === 'elite') assert.ok(r > 1 || rows < 6);
      }
      assert.deepEqual([...next].sort(), [0, 1, 2].filter((l) => map[r + 1][l]), 'no stops that nobody can get to');
      here = [...next];
    }
    assert.ok(map[last - 1].every((n) => !n || n.k === 'camp'));
    assert.ok(BOSSES[map[last][1].boss]);
    if (rows === ROWS) for (const k of ['shop', 'elite', 'event']) assert.ok(map.some((row) => row.some((n) => n?.k === k)), `no ${k} on ${seed}`);
  }
});

test('after the first world you can turn off to the fair, and then it goes on as ever', () => {
  const past = (run, world) => { Object.assign(run.st, { cards: null, picks: 0, world, row: run.rows - 1, queue: [run.ahead], now: { k: 'spoils' } }); run.st.world = world; run.st.queue = [run.ahead]; run.next(); return run; };
  const after = (...o) => past(new Run(begin(opts(...o))), 0);
  for (const [o, k] of [[['free', 3], 'fork'], [['code', 3], 'fork'], [['daily', 3, { day: '2027-01-03' }], 'map'], [['daily', 3, { day: EDITION }], 'fork']]) assert.equal(after(...o).now.k, k, o[0]);
  const run = after('free', 3), { st } = run;
  assert.deepEqual(st.now.ways, [1, 3]);
  run.turn(2);
  assert.equal(st.now.k, 'fork', 'that is not one of the ways');
  run.turn(3);
  assert.deepEqual([st.now.k, st.world, run.place, st.via], ['map', 1, 3, { 1: 3 }]);
  assert.ok(WORLDS[3].bosses.includes(st.map.at(-1)[1].boss));
  st.been.push([1, 0, 1]);
  assert.match(wayOf(st), /3\d$/);
  assert.equal(past(run, 1).place, 2, 'there is no way round Mount Misery');
  assert.equal(past(run, 2).place, 0);
  assert.equal(past(run, 3).now.k, 'fork', 'and the next time round, you can choose again');
  const stay = after('free', 3);
  stay.turn(1);
  assert.deepEqual([stay.st.now.k, stay.place, stay.st.via], ['map', 1, undefined]);
  // What belongs to the fair is there, and nowhere else.
  const met = { 1: new Set(), 3: new Set() };
  for (let seed = 0; seed < 150; seed++) for (const place of [1, 3]) {
    for (const n of chart(seed, 1, ROWS, 0, '', place).flat()) if (n?.scene) met[place].add(n.scene);
    const r = after('free', seed);
    r.turn(place);
    Object.assign(r.b, { cash: 999, perks: { dmg: 1 }, sp: ['chef', 'nurse', 'gamer'].map((id) => ({ id, lv: 1, evo: 0 })) });
    met[place].add(r.eventFor({ event: seed / 150 }));
  }
  for (const t of [SCENES, EVENTS]) for (const id in t) { const now = (t[id].from ?? 0) < 2; assert.deepEqual([met[1].has(id), met[3].has(id)], [now && t[id].in !== 3, now], id); }
});

/** Clicks through whatever comes up, until there is a map, a road or the end. */
function through(run, d) {
  for (let i = 0; i < 60; i++) {
    const { st, b } = run, { now } = st;
    if (st.cards) { run.take(d.int(0, st.cards.length - 1)); continue; }
    if (['map', 'road', 'end', 'won'].includes(now.k)) return now.k;
    if (now.k === 'relic' || now.k === 'gun') run.pick(d.int(-1, now.offers.length - 1));
    else if (now.k === 'teach') run.teach(d.pick(b.sp.filter((m) => m.lv < TOP)).id);
    else if (now.k === 'drill') run.drill(ids(b.perks).find((p) => b.perks[p] < TOP));
    else if (now.k === 'merge') run.merge(b.sp[0].id, b.sp[1].id);
    else if (now.k === 'camp') run.camp(d.pick(['rest', 'train', 'forage']));
    else if (now.k === 'event') run.choose(d.pick(EVENTS[now.id].choices)[0]);
    else run.leave();
  }
  assert.fail(`stuck at ${run.now.k}`);
}

test('every choice by the side of the road leads somewhere, for rich and poor', () => {
  const crews = {
    fresh: {}, broke: { crew: 0, cash: 0, sp: [{ id: 'chef', lv: 1, evo: 0 }, { id: 'coach', lv: 1, evo: 0 }], perks: { dmg: 1 } }, rich: { crew: 60, cash: 500, sp: ['bouncer', 'nurse', 'farmer'].map((id, i) => ({ id, lv: i + 2, evo: 0 })), perks: { rate: 2, fire: 1 } },
    done: { crew: 80, cash: 90, sp: ['bouncer', 'nurse', 'farmer', 'chef', 'dogwalker'].map((id) => ({ id, lv: TOP, evo: 1 })), perks: { rate: 5, fire: 5, dmg: 5, crit: 5, push: 5, armour: 5 }, relics: ids(RELICS) },
  };
  for (const id in EVENTS) {
    for (const [k] of EVENTS[id].choices) for (const who in crews) for (let seed = 0; seed < 12; seed++) {
      const st = begin({ seed, leader: 'sarge' }), run = new Run(st);
      Object.assign(st.b, structuredClone(crews[who]));
      st.row = 2; st.lane = [0, 1, 2].find((l) => st.map[2][l]); st.now = { k: 'event', id }; st.told = [id];
      if (id === 'merge' && st.b.sp.length < 3) continue; // it doesn't come up
      if (run.cant(k)) { // too poor for this one, so there's something else to do, and it doesn't get done anyway
        assert.match(run.cant(k), /^You have \$\d+\.?$/, `${id}.${k}`);
        assert.ok(EVENTS[id].choices.some(([other]) => !run.cant(other)), `${id} leaves nothing to choose`);
        const before = JSON.stringify(st.b);
        run.choose(k);
        assert.equal(st.now.k, 'event');
        assert.equal(JSON.stringify(st.b), before);
        continue;
      }
      run.choose(k);
      assert.notEqual(st.now.k, 'event', `${id}.${k} does nothing`);
      assert.match(st.now.text, /^[A-Z\u201c0-9].*[.!?\u201d]$/, `${id}.${k}: ${st.now.text}`);
      assert.doesNotMatch(st.now.text, /undefined|NaN|null|-\d|\$-/, `${id}.${k}: ${st.now.text}`);
      assert.ok(['map', 'road'].includes(through(run, new Dice(seed))));
      assert.ok(st.b.crew >= 0 && st.b.cash >= 0 && Number.isInteger(st.b.crew) && Number.isInteger(st.b.cash), `${id}.${k} leaves ${st.b.crew} people and $${st.b.cash}`);
    }
  }
});

test('cards are always something you can use', () => {
  const d = new Dice(5);
  for (let seed = 0; seed < 60; seed++) {
    const st = begin({ seed, leader: ids(LEADERS)[seed % 10], rank: 1 + (seed % 10), up: seed % 2 ? FULL : {} }), run = new Run(st), { b } = st;
    if (seed % 3 === 0) b.relics.push('jackpot', 'candle');
    b.cash = 300;
    run.level(45);
    for (let n = 0; st.cards; n++) {
      assert.ok(st.cards.length >= 2, 'something to choose from');
      assert.equal(new Set(st.cards.map((c) => c.k + c.id)).size, st.cards.length, 'never the same card twice');
      if (!b.sp.length) assert.ok(st.cards.every((c) => c.k === 'sp'));
      for (const c of st.cards) {
        if (['sp', 'perk', 'duo'].includes(c.k)) assert.ok(!b.banned.includes(c.id));
        if (c.k === 'sp') { const m = b.sp.find((x) => x.id === c.id); assert.ok(c.to > (m?.lv || 0) && c.to <= TOP); if (!m) assert.ok(b.sp.length < run.slots); }
        if (c.k === 'perk') { assert.ok(c.to > (b.perks[c.id] || 0) && c.to <= TOP); if (!b.perks[c.id]) assert.ok(ids(b.perks).length < PERK_SLOTS); }
        if (c.k === 'evo') assert.ok(canEvolve(b, b.sp.find((x) => x.id === c.id)) && !b.banned.includes('evo.' + c.id));
        if (c.k === 'duo') assert.ok(!b.duos.includes(c.id));
      }
      const before = JSON.stringify(st.cards), left = st.picks;
      if (n % 5 === 1 && run.reroll()) { assert.equal(st.picks, left); continue; }
      if (n % 7 === 2 && run.ban(0)) { assert.equal(st.picks, left); assert.notEqual(JSON.stringify(st.cards), before); continue; }
      if (n % 11 === 3) run.skip(); else run.take(d.int(0, st.cards.length - 1));
      assert.equal(st.picks, left - 1);
    }
    assert.equal(st.picks, 0);
    assert.equal(st.now.k, 'map');
    assert.ok(b.sp.length <= run.slots && ids(b.perks).length <= PERK_SLOTS);
  }
});

/** A road that is the same for everybody, in short: who leads, the first cards, the maps, and who you meet where. */
const fixed = (id) => {
  const day = /^\d/.test(id) ? id : '', week = weekIn(id), rule = week && ruleOf(week), st = begin({ seed: seedOf('horde', id), mode: day ? 'daily' : week ? 'week' : 'code', day, week, rule, code: day || week ? '' : id, leader: week ? leadsIn(week) : leaderOf(id), rank: FAIR.rank, up: FAIR.up }), run = new Run(st);
  const maps = [0, 1, 2, 3].map((w) => chart(st.seed, w, run.rows, 0, id, w % 3, rule).map((row) => row.map((n) => (n ? `${n.k}${n.scene || n.boss || ''}${n.gift || ''}${n.to}` : '-')).join()).join());
  const roads = [0, 1, 2, 3].map((world) => plan({ seed: st.seed, id, depth: world * 6, world, kind: 'elite', scene: 'plain' }).items.map((i) => (i.who || i.traits || [i.k]).map((x) => (Array.isArray(x) ? x[0] : x)).join()).join());
  st.b.sp = ids(SPECIALISTS).slice(0, 4).map((s) => ({ id: s, lv: 3, evo: 0 }));
  const told = Array.from({ length: 12 }, (_, i) => run.eventFor({ event: i / 12 })), deck = run.deck().map(([, o]) => o.id);
  run.loot();
  return { leader: st.b.leader, cards: st.cards.map((c) => c.id).join(), rest: seedOf(JSON.stringify([maps, st.open, deck, told, st.queue])), roads: seedOf(JSON.stringify(roads)) };
};

test('what is new doesn\u2019t change a road that somebody has already taken', () => {
  const some = ['2027-01-03', '2027-02-14', '2027-05-31', 'HARD-KEITH', 'EASY-NANA', 'w2027-01-04', 'w2027-04-05'], was = some.map(fixed), later = fixed('2027-06-02');
  const tables = { SPECIALISTS, DUOS, PERKS, LEADERS, RELICS, ZOMBIES, BOSSES, SCENES, EVENTS, GUNS, PARTS, TRAITS: D.TRAITS };
  assert.ok(ids(tables).every((t) => asOf(tables[t], 'HARD-KEITH').length === ids(tables[t]).length), 'a road with a name has all there was on ' + EDITION);
  for (const t in tables) { const old = ids(tables[t]).at(-1); tables[t].zz = { ...tables[t][old], odds: 50, since: '2027-06-01' }; }
  for (const f of FAUNA) f.zz = 20;
  for (const w of WORLDS) w.bosses.push('zz');
  try {
    assert.deepEqual(some.map(fixed), was);
    assert.notDeepEqual(fixed('2027-06-02').rest, later.rest, 'from its first day on, it counts');
    assert.notDeepEqual(fixed('2027-06-02').roads, later.roads);
    assert.ok(everything().sp.includes('zz') && everything().relics.includes('zz'), 'and on your own it counts at once');
  } finally {
    for (const t in tables) delete tables[t].zz;
    for (const f of FAUNA) delete f.zz;
    for (const w of WORLDS) w.bosses.pop();
  }
});

test('elites and bosses leave parts for the gun, and they stay on the next one', () => {
  const day = '2027-02-14', run = new Run(begin(opts('daily', 7, { day }))), { st, b } = run;
  const ask = () => { st.queue.push({ k: 'part' }); run.next(); return st.now.k === 'part' ? [...st.now.offers] : null; };
  st.now = { k: 'map' };
  const three = ask();
  assert.equal(three.length, 3);
  run.pick(0);
  assert.deepEqual([b.parts, st.now.k], [[three[0]], 'map']);
  const before = b.cash, two = ask();
  assert.ok(!two.includes(three[0]), 'nobody needs two of them');
  run.pick(-1);
  assert.ok(b.cash > before && b.parts.length === 1, 'or cash instead');
  for (let n = 0; n < 40; n++) { const o = ask(); if (!o) break; assert.ok(o.every((p) => !PARTS[p].no?.includes(b.gun) && !b.parts.includes(p))); run.pick(0); }
  assert.deepEqual([...b.parts].sort(), ids(PARTS).filter((p) => !PARTS[p].no?.includes(b.gun)).sort(), 'until there is nothing left to put on it');
  assert.equal(st.now.k, 'map', 'and then nobody asks any more');
  // Another gun gets everything that does something for it.
  b.gun = 'crossbow';
  assert.ok(!fitting(b).includes('needles') && fitting(b).includes('belt'));
  assert.ok(Math.abs(gunOf(b).rate / (GUNS.crossbow.rate * 1.15 * 0.87) - 1) < 1e-9);
  assert.equal(statsOf(b).pierce, statsOf({ ...b, parts: [] }).pierce, 'a bolt goes through everybody as it is');
  assert.deepEqual(gunOf({ gun: 'smg' }), { n: 1, ...GUNS.smg }, 'and without any it is the gun on the card');
  // Two barrels together do a little more than one did, whatever there was before.
  for (const gun of ['pistol', 'sawnoff']) { const g = gunOf({ gun, parts: ['second'] }), o = GUNS[gun]; assert.ok(Math.abs((g.dmg * g.n) / (o.dmg * (o.n || 1)) - PARTS.second.total) < 1e-9); }
  // Before they came along, there were none, and nobody was any tougher for it.
  const old = new Run(begin(opts('daily', 7, { day: '2027-01-03' })));
  old.st.now = { k: 'map' };
  old.st.queue.push({ k: 'part' });
  old.next();
  old.loot();
  old.meet({ k: 'fight' });
  assert.deepEqual([old.st.road.hard, old.b.parts], [undefined, undefined]);
  run.loot();
  run.meet({ k: 'fight' });
  assert.ok(st.road.hard > 1);
  const save = S.fresh('a');
  st.stats.roads = 3;
  assert.ok(S.settle(save, st).deeds.includes('parts'));
  assert.equal(S.tale(save).seen('p'), b.parts.length);
});

test('every rank of a perk changes the number on its card', () => {
  assert.deepEqual(ids(GAINS).sort(), ids(PERKS).sort());
  const b = crew();
  for (const p of ids(PERKS)) {
    assert.ok(!/\d/.test(PERKS[p].says), `${p}: numbers go next to the words, where they can be worked out`);
    for (let r = 0; r < TOP; r++) assert.notEqual(gainOf(b, p, r), gainOf(b, p, r + 1), `${p}, rank ${r + 1}`);
  }
  assert.deepEqual([gainOf(b, 'crit'), gainOf(b, 'crit', 1), gainOf(b, 'hivis', 2), gainOf({ ...b, perks: { rate: 2 } }, 'rate')], ['4%', '9%', '\u221224%', '+16%']);
});

test('a perk your gun gets nothing out of isn\u2019t on a card, unless somebody needs it', () => {
  const on = (gun, sp, perks = {}) => { const st = begin({ seed: 8, leader: 'sarge' }); Object.assign(st.b, { gun, perks, sp: [{ id: sp, lv: 2, evo: 0 }] }); return new Run(st).deck().filter(([, o]) => o.k === 'perk').map(([, o]) => o.id); };
  assert.ok(D.GUNS.crossbow.no.every((p) => on('smg', 'bouncer').includes(p)));
  assert.ok(D.GUNS.crossbow.no.every((p) => !on('crossbow', 'bouncer').includes(p) && !on('crossbow', 'bouncer', { [p]: 2 }).includes(p)));
  assert.equal(D.SPECIALISTS.carpenter.with, 'bounce');
  assert.ok(on('crossbow', 'carpenter').includes('bounce'), 'the Carpenter needs it for the last step');
});

test('a shop only sells what you can pay for and carry', () => {
  for (let seed = 0; seed < 80; seed++) {
    const st = begin({ seed, leader: 'nana' }), run = new Run(st), { b } = st;
    st.row = 3; st.lane = [0, 1, 2].find((l) => st.map[3][l]);
    b.sp = ['bouncer', 'nurse', 'farmer', 'chef', 'coach'].map((id) => ({ id, lv: 4, evo: 0 }));
    b.cash = 60 + seed * 6;
    run.shop(seed % 4 === 0);
    for (let n = 0; n < st.now.items.length * 2; n++) {
      const i = st.now.items[n % st.now.items.length], cash = b.cash, price = run.price(i), sold = i.sold;
      const ok = run.buy(n % st.now.items.length);
      if (ok) assert.ok(!sold && b.cash >= 0 && cash >= price && (i.k === 'people' || b.cash === cash - price)); else assert.equal(b.cash, cash);
      if (st.now.k === 'teach') { run.teach(b.sp.find((m) => m.lv < TOP).id); assert.equal(st.now.k, 'shop', 'and back to the shelves'); }
    }
    assert.ok(b.sp.length <= run.slots && b.sp.every((m) => m.lv <= TOP) && new Set(b.relics).size === b.relics.length);
    run.leave();
    assert.equal(st.now.k, 'map');
  }
});

test('a shop says why not, and sells a card as it is by now', () => {
  const run = new Run(begin({ seed: 12, leader: 'sarge' })), { st, b } = run;
  st.row = 2;
  run.shop();
  st.now.items = [{ k: 'card', card: { k: 'sp', id: 'bouncer', lv: 1, to: 2, rare: 0 }, price: 30 }, { k: 'people', n: 10, price: 28 }, { k: 'lesson', price: 50 }];
  b.cash = 0;
  for (let n = 0; n < 3; n++) { assert.equal(run.why(st.now.items[n]), 'Not enough cash'); assert.equal(run.buy(n), false); }
  b.cash = 500;
  b.sp[0].lv = 3; // somebody taught him something in the meantime
  assert.deepEqual([run.card(st.now.items[0]).lv, run.card(st.now.items[0]).to], [3, 4]);
  b.sp[0].lv = TOP;
  b.crew = run.s.cap;
  assert.deepEqual(st.now.items.map((i) => run.why(i)), ['Nothing left to learn', 'You have no room for them', 'Nobody has anything left to learn']);
  for (let n = 0; n < 3; n++) assert.equal(run.buy(n), false);
  assert.deepEqual([b.cash, b.crew, b.sp[0].lv], [500, run.s.cap, TOP]);
  b.sp[0].lv = 3;
  assert.ok(run.buy(0));
  const { card } = st.now.items[0];
  assert.deepEqual([card.lv, card.to, b.sp[0].lv], [3, 4, 4], 'what has been sold still says what that was');
});

test('nobody pays for the same cards again, and you can\u2019t strike off ten people', () => {
  const { st } = new Run(begin({ seed: 3, leader: 'sarge' })), run = new Run(st), { b } = st;
  Object.assign(b, { cash: 500, rerolls: 0, bans: 5, sp: ids(SPECIALISTS).slice(0, run.slots).map((id) => ({ id, lv: TOP, evo: 1 })), perks: Object.fromEntries(ids(PERKS).slice(0, PERK_SLOTS).map((p) => [p, TOP])), duos: ids(DUOS) });
  run.level(1);
  assert.deepEqual(st.cards.map((c) => c.k), ['people', 'cash']);
  const before = JSON.stringify(st);
  assert.ok(!run.others && !run.reroll() && !run.ban(0) && !run.ban(1));
  assert.equal(JSON.stringify(st), before);
  b.perks[ids(PERKS)[0]] = 4; // now there is something else
  assert.ok(run.others && run.reroll());
  assert.ok(st.cards.some((c) => c.k === 'perk') && b.cash < 500);
});

test('people there is no room for leave something in the hat, if they were coming anyway', () => {
  const run = new Run(begin({ seed: 4, leader: 'sarge' })), { b, stats } = run.st, had = b.cash;
  b.crew = run.s.cap - 2;
  assert.deepEqual([run.join(6, 1), b.cash - had], [2, 4 * CHIP]);
  assert.deepEqual([run.join(100, 1), b.cash - had], [0, 4 * CHIP + CHIPS]);
  assert.deepEqual([run.join(5), b.cash - had], [0, 4 * CHIP + CHIPS], 'in a camp nobody was on their way to you');
  assert.equal(stats.most, run.s.cap + 1 + b.sp.length, 'whoever leads and whoever can do something are people too');
});

test('whoever might want to come along is announced, and a gate needs somebody to walk through it', () => {
  const at = (id, seed, o = {}) => { const run = new Run(begin({ seed, leader: 'sarge' })); Object.assign(run.st.b, { crew: run.s.cap, cash: 200, perks: { dmg: 2 } }, o); run.st.now = { k: 'event', id }; return run; };
  const brings = new Set();
  for (const id in EVENTS) for (const [what] of EVENTS[id].choices) for (let seed = 1; seed <= 12; seed++) {
    const run = at(id, seed), { join } = run;
    run.join = function (n, ...a) { if (n > 0) brings.add(id); return join.call(this, n, ...a); };
    run.choose(what);
  }
  // The wheel and the dog are full of surprises.
  for (const id in EVENTS) if (id !== 'wheel' && id !== 'dog') assert.equal(Boolean(EVENTS[id].folk), brings.has(id), id);
  assert.ok(ids(SCENES).every((s) => !('folk' in SCENES[s])));
  for (const [crew, says] of [[0, /none left/], [1, /^One more/], [7, /^7 more/]]) { const run = at('gate', 1, { crew }); run.choose('through'); assert.match(run.now.text, says); assert.equal(run.b.crew, crew * 2); }
});

test('the machine: two go in, one comes out, or nobody does', () => {
  const run = new Run(begin({ seed: 5, leader: 'sarge' })), { st, b } = run;
  Object.assign(b, { sp: [{ id: 'dj', lv: 4, evo: 0 }, { id: 'farmer', lv: 3, evo: 1 }, { id: 'bouncer', lv: 3, evo: 0 }], duos: ['control'] });
  st.now = { k: 'merge' };
  run.merge();
  assert.deepEqual([st.now.k, b.sp.length], ['told', 3], 'you may think better of it');
  st.now = { k: 'merge' };
  run.merge('dj', 'dj');
  assert.equal(b.sp.length, 3, 'not with himself');
  run.merge('dj', 'farmer');
  assert.deepEqual(b.sp, [{ id: 'dj', lv: TOP, evo: 1 }, { id: 'bouncer', lv: 3, evo: 0 }], 'what is over five pays for the last step');
  assert.deepEqual(b.duos, []);
  st.over = 'lost';
  const m = S.fresh('a');
  S.settle(m, st);
  for (const k of ['s.dj', 'l.dj', 's.farmer', 'l.farmer', 'd.control']) assert.ok(m.seen[k], `the book forgot ${k}`);
});

test('turning round at the first corner is no job', () => {
  for (const mode of ['free', 'daily']) {
    const { st } = new Run(begin(opts(mode, 9))), m = S.fresh('a');
    new Run(st).giveUp();
    const r = S.settle(m, st);
    assert.deepEqual([r.pay.n, r.points, r.deeds, st.score], [0, 0, [], 0]);
    assert.deepEqual(m, S.fresh('a'), 'as if nothing happened');
    assert.ok(believable(resultOf({ st })), 'but it was your go');
  }
  // Whoever was bitten there did try.
  const { st } = new Run(begin(opts('free', 9)));
  st.over = 'lost';
  assert.deepEqual(S.payOf(st), { lines: [['half', 0, 5]], n: 5 });
  const none = resultOf({ st: begin(opts('daily', 9)) });
  assert.ok(!believable({ ...none, score: 5000 }), 'no points without a road');
  assert.ok(!believable({ ...none, score: 1e6, stops: 3, secs: 90, kills: 200 }));
});

test('whoever leads has taught the first one something, whoever that is', () => {
  for (const leader in LEADERS) for (const [rank, more] of [[1, 0], [3, 1], [9, 2]]) {
    const { b, cards } = begin({ seed: 8, leader, rank });
    if (b.sp.length) assert.equal(b.sp[0].lv, 1 + more, leader); else assert.ok(cards.length && cards.every((c) => c.k === 'sp' && c.to >= 1 + more), leader);
  }
});

test('there is something on every billboard, however deep you are', () => {
  const { from, step, rows } = MODES.daily;
  for (let stop = 0; stop < rows * 6; stop++) for (let n = 0; n < 9; n++) for (const seed of [0, 1, 4294967295, -7]) assert.ok(boardAt(n, { seed, depth: from + step * stop })?.length, `nothing at stop ${stop}`);
});

test('whole runs in every mode: they end, they add up, and the clubhouse believes them', () => {
  const m = S.fresh('test');
  for (const [mode, seed, o, how, roads = 9] of [['free', 11, {}, 0.2], ['free', 12, { rank: 10, up: FULL }, 0.9, 21], ['daily', 13, {}, 0.6], ['daily', 14, {}, 1], ['code', 15, { threat: 5 }, 0.8], ['free', 16, { rank: 10, up: FULL, threat: 15 }, 0.9]]) {
    const { run, trail } = playRun(opts(mode, seed, o), { skill: how, sense: 0.8, worlds: 4, roads });
    if (!run.st.over) run.giveUp();
    const { st } = run, r = resultOf(run), s = st.stats;
    assert.equal(st.now.k, 'end');
    assert.ok(believable(r), JSON.stringify(r));
    assert.equal(s.roads, trail.filter((t) => t.over === 'won').length);
    assert.ok(Number.isInteger(st.score) && st.score > 0 && s.kills > 0 && s.most >= st.b.crew);
    if (mode === 'daily') assert.equal(r.won, 0, 'the road of the day has no end');
    if (roads === 21) assert.equal(r.won, 1, 'with everything there is, this is a walk');
    assert.ok(JSON.stringify(st).length < 40000, 'small enough to keep');
    const back = JSON.parse(JSON.stringify(st));
    assert.deepEqual(back, st, 'nothing in it that a phone can\u2019t write down');
    // Into the books, and nothing in there changes on its way to another device.
    const tins = S.tinsOf(m), { pay, deeds } = S.settle(m, st);
    assert.equal(pay.lines.reduce((n, l) => n + l[2], 0), pay.n, 'the bill adds up');
    assert.equal(S.tinsOf(m), tins + pay.n + deeds.reduce((n, d) => n + (S.DEEDS[d].gives.tins || 0), 0));
    assert.deepEqual(S.tidy(JSON.parse(JSON.stringify(m))), m);
  }
  assert.ok(m.deeds.road && m.by.test.n.daily === 2);
});

test('a run can be put away between any two taps', () => {
  const play = (stop) => {
    let run = new Run(begin(opts('free', 21, { rank: 3 })));
    const d = new Dice(9);
    for (let i = 0; i < 90 && run.now.k !== 'end'; i++) {
      if (stop) run = new Run(JSON.parse(JSON.stringify(run.st)));
      const { st } = run;
      if (st.cards) pickCard(run, d, 0.5);
      else if (st.now.k === 'map') run.go(run.ways[0]);
      else if (st.now.k === 'road') run.after(playRoad(st.road, st.b, { seed: i, most: 60 * 80, cards: (f) => { run.level(f.ups); f.ups = 0; while (st.cards) pickCard(run, d, 0.5); f.refresh(); f.tune(); } }));
      else if (st.now.k === 'shop' || st.now.k === 'spoils' || st.now.k === 'got' || st.now.k === 'told') run.leave();
      else if (st.now.k === 'event') run.choose(EVENTS[st.now.id].choices[0][0]);
      else if (st.now.k === 'camp') run.camp('rest');
      else if (st.now.k === 'relic' || st.now.k === 'gun') run.pick(0);
      else if (st.now.k === 'teach') run.teach(st.b.sp.find((m) => m.lv < TOP).id);
      else if (st.now.k === 'drill') run.drill(ids(st.b.perks).find((p) => st.b.perks[p] < TOP));
      else if (st.now.k === 'merge') run.merge(st.b.sp[0].id, st.b.sp[1].id);
    }
    return JSON.stringify(run.st);
  };
  assert.equal(play(true), play(false));
});

test('practice: any boss, with the kind of crew you would have by then, and that\u2019s all there is to it', () => {
  for (const boss in BOSSES) {
    for (let seed = 0; seed < 12; seed++) {
      const who = { boss, seed, leader: ids(LEADERS)[seed % 10], rank: 1 + (seed % 10), up: seed % 2 ? FULL : {}, threat: seed, open: everything() }, st = spar(who), run = new Run(st), { b } = st;
      assert.equal(st.now.k, 'road');
      assert.deepEqual([st.road.kind, st.road.boss, st.road.place, run.place], ['boss', boss, BOSSES[boss].world, BOSSES[boss].world]);
      assert.ok(!st.cards && !st.picks && !st.queue.length);
      assert.ok(b.sp.length >= 4 && b.sp.length <= run.slots, `${b.sp.length} specialists`);
      assert.ok(b.crew > 30 && b.crew <= run.s.cap, `${b.crew} of ${run.s.cap}`);
      assert.equal(GUNS[b.gun].tier, st.world);
      assert.deepEqual(spar(who), st, 'the same seed is the same crew');
      assert.deepEqual(JSON.parse(JSON.stringify(st)), st);
    }
  }
  const st = spar({ boss: 'bus', seed: 3, leader: 'sarge', rank: 1, up: FULL, threat: 0, open: everything() }), run = new Run(st);
  run.after(playRoad(st.road, st.b, { skill: 1 }));
  assert.deepEqual([st.over, st.now.k, st.stats.left, st.score, st.stats.bosses], ['won', 'end', 0, 0, 0]);
  assert.ok(st.stats.ticks > 600);
});
/** Everything between you and the boss of the club, and then the boss. */
function go(st, seed = 1) {
  const run = new Run(st), d = new Dice(seed);
  while (st.now.k !== 'road') { if (st.cards) pickCard(run, d); else if (st.now.offers) run.pick(d.int(0, st.now.offers.length - 1)); else run.next(); }
  run.after(playRoad(st.road, st.b, { skill: 0.9, seed }));
  return run;
}
test('the boss of the club: the same go for everybody, and what you did to it is all that counts', () => {
  for (const [i, boss] of ids(BOSSES).entries()) {
    const at = { day: addDays(WEEKS, i), boss, left: 9, whole: 11 }, st = swing(at);
    assert.deepEqual(swing(at), st);
    const less = swing({ ...at, left: 2, whole: 30 });
    assert.deepEqual([less.cards, less.b, less.queue], [st.cards, st.b, st.queue], 'however much of it is left');
    assert.notDeepEqual(swing({ ...at, day: addDays(at.day, 1) }).cards, st.cards);
    assert.deepEqual(JSON.parse(JSON.stringify(st)), st);
    const { b, stats } = go(st, i + 1).st;
    assert.ok(st.cards === null && !st.picks && !st.queue.length, 'all of the cards are on the table');
    assert.ok(b.sp.length >= 3 && GUNS[b.gun].tier === 2 && b.relics.length === 1, JSON.stringify([b.sp, b.gun, b.relics]));
    assert.deepEqual([st.road.kind, st.road.boss, st.road.place, st.road.secs, st.now.k, st.score, stats.bosses], ['boss', boss, BOSSES[boss].world, SWING, 'end', 0, 0]);
    assert.ok(stats.points > 100 && stats.points < 9000 && stats.left > 0, `${boss}: ${stats.points}`);
    assert.ok(Math.abs(9 * (1 - stats.left) * 1000 - stats.points) < 30, `${stats.left} left and ${stats.points} off`);
    assert.ok(possible({ dmg: stats.points, secs: Math.round(stats.ticks / 60), leader: b.leader, crew: b.sp.map((m) => m.id) }));
    // Whoever has the last word gets what there was, and not a point more.
    const last = swing({ ...at, left: 0.123 });
    go(last, i + 1);
    assert.deepEqual([last.stats.points, last.stats.left, last.over], [123, 0, 'won'], boss);
  }
});

test('a club gets another boss every week, and a bigger one when it beat the last', () => {
  const weeks = Array.from({ length: 60 }, (_, i) => bossOf(addDays(WEEKS, 7 * i)));
  weeks.forEach((b, i) => assert.ok(BOSSES[b] && b !== weeks[i + 1], `week ${i}: ${b}`));
  assert.equal(new Set(weeks).size, ids(BOSSES).length, 'everybody gets a turn');
  assert.ok(clubHealth(2, 4) > clubHealth(1, 4) && clubHealth(1, 5) > clubHealth(1, 4) && clubHealth(1, 0) === clubHealth(1, 1));
  assert.ok(clubTins(1, 0) > 0 && clubTins(1, 3) > clubTins(1, 2) && clubTins(99, 7) < 5000);
});

/** A go at the road of a week, or of this rule in that week. */
const weekly = (week, rule = ruleOf(week)) => ({ ...FAIR, seed: seedOf('horde', weekId(week)), mode: 'week', week, rule, leader: leadsIn(week) });
const monday = (n) => addDays(WEEKS, 7 * n);

test('every week has a road with other odd rules, and somebody else in front', () => {
  const weeks = Array.from({ length: 60 }, (_, i) => monday(i)), rules = ids(RULES);
  weeks.forEach((w, i) => {
    assert.equal(ruleOf(w), rules[i % rules.length]);
    assert.ok(LEADERS[leadsIn(w)] && !RULES[ruleOf(w)].not?.includes(leadsIn(w)), w);
    assert.equal(weekIn(weekId(w)), w);
  });
  assert.equal(new Set(weeks.map(leadsIn)).size, ids(LEADERS).length, 'everybody gets a turn');
  assert.ok(weeks.filter((w, i) => i && leadsIn(w) === leadsIn(weeks[i - 1])).length === 0);
  for (const bad of ['', 'w', 'w2027-01-05', 'w2026-12-28', 'w2027-02-31', '2027-01-04', 'W2027-01-04', 'w2027-01-04x', 'week']) assert.equal(weekIn(bad), '', bad);
  const used = { s: statsOf(crew()), no: { ...PERKS, ...RELICS, ...PARTS }, not: LEADERS, gifts: REWARDS, shape: MODES.week, road: { only: 1, rest: 1, foes: 1, gates: 1 } };
  for (const r in RULES) {
    const R = RULES[r];
    for (const k of [...ids(R.s || {}), ...ids(R.most || {})]) assert.ok(k in used.s, `${r}: ${k}`);
    for (const k of ['no', 'not']) for (const id of R[k] || []) assert.ok(used[k][id], `${r}: ${id}`);
    for (const k of ['gifts', 'shape', 'road']) for (const id in R[k]) assert.ok(id in used[k], `${r}: ${id}`);
    assert.ok(R.since && R.name && R.says && (!R.gun || GUNS[R.gun]) && Number.isFinite(statsOf(crew({ rule: r })).dmg), r);
  }
});

test('the odd rules of a week hold from the first stop to the last', () => {
  for (const r in RULES) for (const n of [0, 5]) {
    const R = RULES[r], has = { gun: 0, sp: 0, perks: 0, crew: 0, shops: 0, maps: 0, parts: 0 }, seen = new Set();
    const { run, trail } = playRun(weekly(monday(n), r), { sense: 0.8, roads: 40, fight: walkover, each: ({ st, b, rows, s }) => {
      seen.add(st.now.k);
      has.sp = Math.max(has.sp, b.sp.length); has.perks = Math.max(has.perks, ids(b.perks).length); has.crew = Math.max(has.crew, b.crew); has.parts = (b.parts || []).length;
      assert.equal(st.map.length, rows);
      if (R.gun) assert.equal(b.gun, R.gun); else has.gun ||= b.gun !== 'pistol';
      for (const id of R.no || []) assert.ok(!b.perks[id] && !b.relics.includes(id) && !b.parts?.includes(id), `${r}: nobody has any use for ${id}`);
      for (const k in R.most) assert.ok(s[k] <= R.most[k]);
      const nodes = st.map.flat().filter(Boolean);
      if (R.all) assert.ok(!nodes.some((x) => x.k === 'fight') && st.now.id !== 'skip');
      if (st.now.k === 'map' && st.row < 0 && !st.cards) { has.maps++; has.shops += nodes.filter((x) => x.k === 'shop').length; }
    } });
    assert.ok(trail.length === 40 && run.st.stats.bosses > 5 && !run.st.stats.wins && !seen.has('won'), `${r} goes on for as long as you do`);
    assert.ok(R.gun ? !seen.has('gun') && has.parts >= 5 : has.gun, r);
    assert.ok(r === 'nobody' ? has.sp === 0 && has.perks === 10 && !seen.has('teach') : has.sp >= 4 && has.perks <= PERK_SLOTS, r);
    assert.ok(r === 'few' ? has.crew === 20 : has.crew > 30, r);
    if (r === 'sale') assert.ok(has.shops / has.maps > 1.4, 'a shop round nearly every corner');
    if (r === 'bosses') assert.deepEqual(run.st.map.map((row) => [...new Set(row.filter(Boolean).map((x) => x.k))].join()), ['fight', 'camp', 'boss']);
    assert.equal(run.id, weekId(monday(n)));
    assert.deepEqual(legsOf(wayOf(run.st)).flatMap((l, w) => l.lanes.map((lane, row) => [w, row, lane])), run.st.been, 'and there is a flag for it');
  }
  // What the sign says about the zombies and the gates is what there is.
  const lot = (spec) => { const n = { z: 0, gates: 0, who: new Set() }; for (let seed = 1; seed <= 20; seed++) for (const depth of [1.5, 6, 13]) for (const i of plan({ seed, id: weekId(WEEKS), depth, world: Math.floor(depth / 7), kind: 'fight', scene: 'plain', ...spec }).items) { if (i.k === 'gate') n.gates++; for (const [z] of i.who || []) { n.z++; n.who.add(z); } } return n; };
  const usual = lot(), two = lot(RULES.double.road), ad = lot(RULES.gates.road);
  assert.deepEqual([...lot(RULES.buckets.road).who], ['bucket']);
  assert.ok(Math.abs(two.z / usual.z - 2) < 0.15 && two.gates === usual.gates);
  assert.ok(Math.abs(ad.gates / usual.gates - 3) < 0.2 && ad.z === usual.z);
});

test('a go at the road of the week: really played, paid for, and no record of it', () => {
  const m = S.fresh('a');
  ids(RULES).forEach((rule, i) => {
    const { run } = playRun(weekly(monday(i), rule), { skill: 0.9, sense: 0.9, roads: 2 }), { st } = run;
    if (!st.over) run.giveUp();
    assert.ok(st.score > 0 && believable(resultOf(run)), rule);
    assert.ok(JSON.stringify(st).length < 40000);
    assert.ok(S.settle(m, st).pay.n > 0, 'the tins count');
    assert.equal(m.by.a.n.week, i + 1);
  });
  assert.ok(m.best.week > 0 && m.deeds.week1);
  assert.deepEqual([m.best.score, m.best.daily, m.best.stops, m.by.a.n.daily || 0], [undefined, undefined, undefined, 0]);
  assert.deepEqual(S.tidy(JSON.parse(JSON.stringify(m))), m);
  // The same go, twice
  assert.deepEqual(begin(weekly(WEEKS)), begin(weekly(WEEKS)));
  assert.equal(shapeOf({ mode: 'week', b: { rule: 'bosses' } }).rows, 3);
});

test('today\u2019s road is the same for everybody, whatever they have at home', () => {
  const day = '2027-02-03', a = begin(opts('daily', 5, { day, leader: leaderOf(day) })), b = begin(opts('daily', 5, { day, leader: leaderOf(day) }));
  assert.deepEqual(a, b);
  assert.ok(a.cards.length >= 2 && a.b.rank === FAIR.rank);
  assert.deepEqual(a.open, everything());
  assert.ok(new Set(Array.from({ length: 60 }, (_, i) => leaderOf(`2027-03-${i}`))).size === ids(LEADERS).length, 'everybody gets a turn');
});

test('a flag on the map stands where a run was over, whichever way it went', () => {
  for (const [mode, seed, turn] of [['daily', 3], ['code', 4, 3], ['free', 5, 1]]) {
    const { run } = playRun(opts(mode, seed), { skill: 0.9, sense: 0.9, roads: 14, each: (r) => { if (r.now.k === 'fork') r.turn(turn); } }), { st } = run, way = wayOf(st), legs = legsOf(way), back = walked(way);
    assert.deepEqual(back.been, st.been, way);
    for (const [w] of st.been) assert.equal(placeOf(back, w), placeOf(st, w), 'and back again');
    assert.equal(legs[1]?.place, turn || 1, `${mode} ${way}`);
    legs.forEach((l, w) => {
      assert.equal(l.place, placeOf(st, w));
      const map = chart(st.seed, w, run.rows, run.s.hand, run.id, l.place);
      l.lanes.forEach((lane, r) => { assert.ok(map[r][lane]); if (r) assert.ok(map[r - 1][l.lanes[r - 1]].to.includes(lane)); });
    });
  }
  assert.equal(wayOf({ been: [] }), '');
  for (const bad of ['', undefined, null, '0', '03', '0000000000', '001-', '-001', '9012', '<b>', '001--001', '0'.repeat(9000)]) assert.deepEqual(legsOf(bad), [], String(bad));
});

test('deeds: nothing is locked for good, and nothing is given away twice', () => {
  const start = S.openTo(S.fresh('a'));
  assert.deepEqual(start.leaders, S.FIRST.leaders);
  assert.deepEqual([...start.sp].sort(), [...S.FIRST.sp].sort());
  for (const l of S.FIRST.leaders) assert.ok([null, '?', 'dj'].includes(LEADERS[l].start) || S.FIRST.sp.includes(LEADERS[l].start));
  const given = ids(S.DEEDS).flatMap((d) => { const [[k, v]] = Object.entries(S.DEEDS[d].gives); return k === 'tins' ? [] : [`${k} ${v}`]; });
  assert.equal(new Set(given).size, given.length);
  for (const g of given) { const [k, v] = g.split(' '); assert.ok({ sp: SPECIALISTS, leader: LEADERS, relic: RELICS }[k][v], g); }
  const all = S.openTo({ ...S.fresh('a'), deeds: Object.fromEntries(ids(S.DEEDS).map((d) => [d, 1])) });
  assert.deepEqual([all.leaders, all.sp, all.relics], [ids(LEADERS), ids(SPECIALISTS), ids(RELICS)]);
  // Somebody who has done everything there is has every deed.
  const m = S.fresh('a'), n = m.by.a.n;
  for (const k of ['runs', 'wins', 'kills', 'roads', 'elites', 'bosses', 'lost', 'spent', 'perfect', 'evo', 'duo', 'rolls', 'daily', 'week']) n[k] = 1e6;
  n.runs = 2e6;
  for (const l in LEADERS) { m.by.a.lead[l] = 1e6; m.seen['w.' + l] = 1; }
  WORLDS.forEach((_, w) => { m.seen['g.' + w] = 1; });
  for (const [c, o] of [['z', ZOMBIES], ['r', RELICS], ['p', PARTS], ['l', SPECIALISTS], ['d', DUOS], ['b', BOSSES], ['e', EVENTS]]) for (const id in o) m.seen[`${c}.${id}`] = 1;
  for (const k of ['most', 'level', 'held', 'elites', 'evo', 'duo', 'alone', 'pets', 'roads', 'stops', 'threat', 'pistols', 'parts']) m.best[k] = 1e6;
  m.up = { ...FULL };
  for (let w = 0; w < 10; w++) m.got[clubKey(addDays(WEEKS, 7 * w))] = 100;
  S.reward(m);
  assert.deepEqual(ids(S.DEEDS).filter((d) => !m.deeds[d]), []);
  assert.ok(ids(m.seen).length < 240, 'tidy() keeps all of it');
});

test('two devices, one save: nothing is lost, nothing counts twice', () => {
  const a = S.fresh('a'), b = S.fresh('b'), run = (seed, up) => { const { run } = playRun(opts('free', seed, { up }), { skill: 0.5, roads: 3 }); run.giveUp(); return run.st; };
  S.settle(a, run(1)); S.settle(a, run(2)); S.settle(b, run(3));
  const ab = S.merge(a, b), ba = S.merge(b, a), norm = (m) => { const { dev, ...rest } = m; return rest; };
  const same = (x, y) => assert.deepEqual(norm(x), norm(y));
  same(ab, ba);
  same(S.merge(ab, b), ab);
  same(S.merge(ab, a), ab);
  same(S.merge(S.merge(a, b), a), S.merge(a, S.merge(b, a)));
  assert.equal(S.tale(ab).n.runs, 3);
  const both = new Set([...ids(a.deeds), ...ids(b.deeds)]), tins = (m) => Object.values(m.by).reduce((n, d) => n + d.tins, 0);
  assert.equal(S.tinsOf(ab), tins(a) + tins(b) + [...both].reduce((n, d) => n + (S.DEEDS[d].gives.tins || 0), 0));
  // Both spend everything they have before they hear of each other. What was built stays built, and nobody owes anything.
  a.by.a.tins += 500; b.by.b.tins += 500;
  while (ids(HIDEOUT).some((h) => S.build(a, h)));
  while (ids(HIDEOUT).reverse().some((h) => S.build(b, h)));
  const c = S.merge(a, b);
  for (const h in HIDEOUT) assert.equal(c.up[h] || 0, Math.max(a.up[h] || 0, b.up[h] || 0));
  assert.ok(S.tinsOf(c) >= 0);
  assert.ok(!S.build({ ...S.fresh('x'), up: { bunks: HIDEOUT.bunks.top } }, 'bunks'), 'full is full');
  for (const h in HIDEOUT) for (let l = 1; l < HIDEOUT[h].top; l++) assert.ok(costOf(h, l) > costOf(h, l - 1));
});

test('what the clubhouse gives you counts once, on however many devices', () => {
  const a = S.fresh('a'), b = S.fresh('b'), won = { by: {}, got: { [clubKey(WEEKS)]: 170 } };
  assert.ok(clubKey(WEEKS) < clubKey(addDays(WEEKS, 7)));
  let x = S.tidy(S.merge(a, won)), y = S.tidy(S.merge(b, won));
  x = S.merge(S.merge(x, y), S.merge(y, x));
  assert.equal(S.tinsOf(x), 170);
  assert.equal(S.tinsOf(S.merge(x, { by: {}, got: { [clubKey(WEEKS)]: 220 } })), 220, 'one more go, sent in late');
  assert.deepEqual(S.reward(x), ['club1']);
  const { got, ...old } = a; // from before there was such a thing
  assert.equal(S.tinsOf(old), 0);
  assert.equal(S.tinsOf(S.tidy(S.merge(old, won))), 170);
  assert.deepEqual(S.tidy({ ...a, got: { c20270104: 1e12, '<b>': 3, c1: 'x' } }).got, { c20270104: 5000 });
});

test('a save from who knows where can\u2019t break anything', () => {
  for (const junk of [null, undefined, 1, 'x', [], {}, { by: null }, { by: 3 }]) assert.equal(S.tidy(junk), null, JSON.stringify(junk));
  const m = S.tidy({
    v: 9, dev: '<b>', by: { a: { tins: -5, lead: { sarge: 1e99, nana: 'x' }, n: { runs: -3, kills: 2.7 } }, '<script>': { tins: 9 }, b: null, c: { tins: 'many' } }, up: { bunks: 99, moat: 3, constructor: 5, range: -2 },
    deeds: { win: 5, constructor: 1, toString: 1, nonsense: 1 }, seen: { 'z.dog': 7, '../x': 1 }, best: { score: Infinity, stops: 12.9 }, extra: 1,
  });
  assert.deepEqual(m, { v: 1, dev: 'x', by: { a: { tins: 0, lead: { sarge: 1e9 }, n: { kills: 2 } }, b: { tins: 0, lead: {}, n: {} }, c: { tins: 0, lead: {}, n: {} } }, up: { bunks: 10 }, deeds: { win: 1 }, seen: { 'z.dog': 1 }, best: { stops: 12 }, got: {} });
  S.tale(m); S.openTo(m); S.reward(m); S.tinsOf(m);
  for (const r of [{}, { score: 1 }, null]) assert.ok(!believable(r ?? {}));
  const ok = { score: 40000, stops: 9, kills: 900, bosses: 1, most: 60, level: 20, secs: 500, won: 0, leader: 'sarge', crew: ['chef'] };
  assert.ok(believable(ok));
  for (const bad of [{ score: 9e6 }, { kills: 90000 }, { stops: 0 }, { secs: 1 }, { leader: 'constructor' }, { crew: ['toString'] }, { crew: 'chef' }, { level: 1.5 }, { most: '60' }]) assert.ok(!believable({ ...ok, ...bad }), JSON.stringify(bad));
});

test('a run with something in it that nobody knows any more still pays', () => {
  const st = begin({ seed: 5, leader: 'sarge' }), run = new Run(st), m = S.fresh('me');
  st.b.leader = 'gone';
  st.b.relics.push('gone');
  Object.assign(st.b.perks, { gone: 2 });
  st.b.up = { ...st.b.up, gone: 1 };
  st.stats.roads = 3;
  assert.ok(Object.values(statsOf(st.b)).every((n) => Number.isFinite(n)));
  run.giveUp();
  assert.ok(S.settle(m, st).pay.n > 0);
});

test('everything the game is made of is kept for when there is no connection', () => {
  const sw = readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8');
  const kept = [...sw.matchAll(/\['app'[^\]]+\]/g)].flatMap((m) => [...m[0].matchAll(/'([a-z]+)'/g)].map((x) => x[1]));
  assert.deepEqual(kept.sort(), readdirSync(new URL('../web/js/horde', import.meta.url)).map((f) => f.replace('.js', '')).sort());
  assert.ok(sw.includes("'css/horde.css'") && sw.includes("'horde'"));
});
