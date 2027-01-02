// What is waiting on a road, decided before the first step: waves, gates, crates and whatever else lies about. The same
// seed always gives the same road, whoever walks it.
import { ZOMBIES, FAUNA, SCENES, ELITES, TRAITS } from './data.js';
import { dice, crowdOf, asOf } from './rules.js';

export const DT = 1 / 60; // a tick, in seconds
export const R = 5; // half the width of the road
export const PACE = 5.2; // how fast it goes by
export const FAR = 62; // how far away things come into view
const SECONDS = [56, 64, 72]; // of walking, by world

/** The first stop somebody can turn up at, so that there is never more than one new thing to learn on a road. */
const SINCE = { shambler: 0, runner: 0, bucket: 1, dog: 2, big: 3, spitter: 4, leaper: 5 };
/** How many of them there can be in one wave. */
const MOST = { big: 3, spitter: 3, screamer: 1, doctor: 1, nest: 1, charger: 2, riot: 5, bloater: 4, soldier: 5, doll: 4, mime: 2, dodgem: 4, mascot: 1, stilts: 5 };
const EXTRAS = { shambler: 10, runner: 4, crawler: 3 };

/** Where the members of a wave stand, as [across, up]. */
const SHAPES = {
  blob: (d, n) => { const a = d.range(-2.7, 2.7), w = 0.5 + 0.34 * Math.sqrt(n); return () => { const r = w * Math.sqrt(d.next()), t = d.next() * 6.283; return [a + r * Math.cos(t), r * Math.sin(t) * 1.2]; }; },
  rows: (d, n) => { const k = Math.min(9, Math.max(4, Math.ceil(n / 3))); return (i) => [((i % k) - (k - 1) / 2) * (8.6 / k) + d.range(-0.2, 0.2), Math.floor(i / k) * 1.3 + d.range(-0.2, 0.2)]; },
  file: (d) => { const a = d.range(-3.6, 3.6); return (i) => [a + ((i % 3) - 1) * 0.75, Math.floor(i / 3) * 0.95 + d.range(-0.1, 0.1)]; },
  flanks: (d) => (i) => [(i % 2 ? 1 : -1) * d.range(2.7, 4.4), Math.floor(i / 2) * 0.7 + d.range(-0.3, 0.3)],
  wedge: (d) => { const a = d.range(-1.5, 1.5); return (i) => { const k = Math.ceil(i / 2); return [a + (i % 2 ? 1 : -1) * k * 0.48 % 4, k * 0.62]; }; },
  loose: (d, n) => () => [d.range(-4.4, 4.4), d.range(0, 4 + n * 0.35)],
};
const SHAPE = { blob: 5, rows: 2, file: 2, flanks: 2, wedge: 1.4, loose: 4 };

/** fauna is who can lead a wave, and rest who walks behind them. */
function wave(d, fauna, budget, depth, rest) {
  const open = {};
  for (const k in fauna) if ((SINCE[k] ?? 0) <= depth && ZOMBIES[k].cost <= budget * 1.4 + 0.6) open[k] = fauna[k];
  const lead = d.weigh(open);
  const all = [];
  const put = (k, share) => {
    let n = Math.max(1, Math.round((budget * share) / ZOMBIES[k].cost));
    n = Math.min(n, MOST[k] || 99);
    for (let i = 0; i < n; i++) all.push(k);
    return n * ZOMBIES[k].cost;
  };
  let left = budget - put(lead, ZOMBIES[lead].cost < 1.5 ? 1 : 0.55);
  // Whatever is left over goes to the ones there are always more of.
  const cheap = {};
  for (const k in rest || EXTRAS) if ((rest || fauna[k]) && (SINCE[k] ?? 0) <= depth) cheap[k] = (rest || EXTRAS)[k];
  if (!Object.keys(cheap).length) cheap.shambler = 1;
  while (left > 0.4) {
    let k = d.weigh(cheap);
    if (ZOMBIES[k].cost > left + 1) k = Object.keys(cheap).sort((a, b) => ZOMBIES[a].cost - ZOMBIES[b].cost)[0];
    all.push(k);
    left -= ZOMBIES[k].cost;
  }
  const at = SHAPES[d.weigh(SHAPE)](d, all.length);
  // The big ones come last, behind the rest.
  return all.sort((a, b) => ZOMBIES[a].cost - ZOMBIES[b].cost).map((k, i) => { const [x, y] = at(i); return [k, Math.max(-4.5, Math.min(4.5, x)), Math.max(0, y)]; });
}

const PAIRS = { 'people people': 5, 'people rate': 3, 'people dmg': 3, 'people cash': 1.6, 'red red': 1.6, 'red people': 1.6, 'xp people': 1.6, 'mystery people': 1.6, 'times red': 1.1, 'rate dmg': 1.4, 'mystery mystery': 0.7 };
function side(d, g, depth) {
  const late = Math.min(depth, 24);
  if (g === 'people') { const v = d.int(1, 3) + Math.floor(late * 0.1); return { g, v, u: v > 2 ? 1.7 : 1.15 }; } // low ones are easier to talk up
  if (g === 'red') return { g: 'people', v: -d.int(3, 7) - Math.floor(late * 0.35), u: 0.55, red: 1 };
  if (g === 'rate' || g === 'dmg') return { g, v: d.int(4, 8), u: 0.55 };
  if (g === 'cash') return { g, v: d.int(7, 11) + Math.floor(late * 0.35), u: 0.8 };
  if (g === 'xp') return { g, v: 10 + d.int(0, 5) + Math.floor(late * 1.5), u: 0.4 };
  if (g === 'times') return { g, v: 1.2, u: 1 };
  return { g: 'mystery', v: 0, u: 1 };
}
function gates(d, depth, first) {
  // The very first gate anybody sees is the one from the ad.
  let names = first ? ['people', 'red'] : d.weigh(PAIRS).split(' ');
  let [a, b] = names.map((g) => side(d, g, depth));
  if (first) { a.v = 5; b.v = -10; }
  if (names[0] === names[1] && a.v === b.v && a.g === 'people') { a.v += 2; a.u = 1.4; }
  if (d.chance(0.5)) [a, b] = [b, a];
  return { a, b, mid: depth > 7 && d.chance(0.3) ? d.pick([-1.4, 1.4]) : 0 };
}

const LOOT = { cage: 4, cash: 2.2, power: 2.6, xp: 1.6, level: 0.45 };
export const POWERS = ['mini', 'rocket', 'giant', 'flame', 'snow'];
function crate(d, depth) {
  const what = d.weigh(depth ? LOOT : { cage: 2, power: 1 });
  const late = Math.min(depth, 24);
  const n = { cage: d.int(3, 4) + Math.floor(late * 0.12), cash: d.int(8, 13) + Math.floor(late * 0.5), power: d.pick(POWERS), xp: Math.round(14 + late * 2), level: 1 }[what];
  return { what, n, x: d.pick([-3.3, -1.7, 0, 1.7, 3.3]) + d.range(-0.3, 0.3), hp: { cage: 1.5, cash: 1.3, power: 1.5, xp: 1.4, level: 4.5 }[what] };
}

/** { length, items: [{ at, k, ... }] } with `at` in steps up the road, sorted. */
export function plan(spec, s = { more: 0 }) {
  const { seed, depth, world, kind, place = world % 3 } = spec;
  const scene = SCENES[spec.scene] || SCENES.plain;
  const items = [];
  const add = (at, k, o) => items.push({ at, k, ...o });
  const stream = (what) => dice(seed, what, depth);
  const secs = (SECONDS[world] || 72) * (kind === 'elite' ? 1.08 : 1);
  const length = secs * PACE;
  const herd = spec.only || scene.only || (place > 2 ? { ...(world > 2 ? FAUNA[2] : {}), ...FAUNA[place] } : FAUNA[Math.min(world, 2)]), fauna = Object.fromEntries(asOf(ZOMBIES, spec.id, Object.keys(herd)).map((k) => [k, herd[k]]));

  // Zombies: a wave every few seconds, each a little bigger than the one before, and one last big one.
  const w = stream('waves');
  const budget = crowdOf(depth) * (scene.foes || 1) * (spec.foes || 1) * (1 + s.more);
  // `at` is for somebody who walks. Joggers set off later, so that they don't arrive with the wave before them.
  const horde = (at, much, more) => {
    const who = wave(w, fauna, much, depth, spec.only ? spec.rest : scene.rest), v = who.reduce((n, [k]) => n + ZOMBIES[k].v, 0) / who.length;
    add(at + PACE * (FAR / (PACE + ZOMBIES.shambler.v) - FAR / (PACE + v)), 'wave', { who, ...more });
  };
  if (kind === 'boss') {
    // A short run-up, and then the boss, with a few friends dropping in for two minutes and a half.
    const per = budget / 15;
    for (let i = 0; i < 3; i++) horde(8 + i * 17, per * (0.8 + i * 0.25));
    add(62, 'boss', { id: spec.boss });
    for (let i = 0; i < 30; i++) horde(118 + i * 27, per * (0.62 + i * 0.03), { rest: 1 });
  } else {
    const n = Math.round(secs / 3.9);
    const share = Array.from({ length: n }, (_, i) => 0.55 + 0.9 * (i / n) + (i % 4 === 3 ? 0.55 : 0) + (i === n - 1 ? 1.5 : 0));
    const sum = share.reduce((a, b) => a + b);
    for (let i = 0; i < n; i++) horde(6 + (i / n) * length + w.range(-2, 2), (budget * share[i]) / sum);
    if (kind === 'elite') {
      const e = stream('elite');
      add(length * 0.5, 'elite', { name: e.pick(ELITES), traits: e.some(asOf(TRAITS, spec.id), 1 + (s.traits || 0) + (world > 2 ? 1 : 0)), look: e.pick(['big', 'riot', 'bucket', 'spitter', 'soldier', 'charger', 'doctor']) });
    }
  }

  const over = kind === 'boss' ? 62 + 46 * 27 : length * 0.88;
  const g = stream('gates');
  const every = (kind === 'boss' ? 96 : 88) / ((scene.gates || 1) * (spec.gates || 1));
  for (let at = spec.first ? 26 : 30 + g.range(0, 14), i = 0; at < over; at += every * g.range(0.85, 1.15), i++) add(at, 'gate', gates(g, depth, spec.first && !i));

  const c = stream('crates');
  const apart = (kind === 'boss' ? 78 : 70) / (scene.crates || 1);
  for (let at = 52 + c.range(0, 20); at < over; at += apart * c.range(0.75, 1.25)) add(at, 'crate', crate(c, depth));

  const o = stream('odds');
  const strew = (n, k, make) => { for (let i = 0; i < n; i++) add(30 + ((i + o.next()) / n) * (over - 45), k, make()); };
  if (kind !== 'boss') {
    strew((scene.barrels || 0) + (depth ? 2 : 1), 'barrel', () => ({ x: o.range(-3.8, 3.8) }));
    strew((scene.wrecks || 0) + (depth > 2 && o.chance(0.3) ? 1 : 0), 'wreck', () => ({ x: o.pick([-3.4, 0, 3.4]) + o.range(-0.5, 0.5), look: o.int(0, 3) }));
    strew((scene.mines || 0) * (length / 300), 'mine', () => ({ x: o.range(-4.3, 4.3) }));
  }
  // Two solid things in the same place would hide one another.
  const solid = items.filter((i) => i.k === 'crate' || i.k === 'wreck' || i.k === 'barrel' || i.k === 'gate').sort((p, q) => p.at - q.at);
  for (let i = 1; i < solid.length; i++) if (solid[i].at - solid[i - 1].at < 5) solid[i].at = solid[i - 1].at + 5;
  items.sort((p, q) => p.at - q.at);
  if (kind !== 'boss') items.findLast((i) => i.k === 'wave').last = 1;
  return { length, items, fog: scene.fog || 0 };
}
