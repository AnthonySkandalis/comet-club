// What the fight, the run and the pages all need to know: dice that can be saved, and what a crew adds up to.
import { SPECIALISTS, PERKS, RELICS, LEADERS, HIDEOUT, THREATS, RANKS, DUOS, GUNS, PARTS, RULES, ROWS, TOP } from './data.js';

/** Random numbers with a memory of one whole number, so they can be put away in the middle of a road. */
export class Dice {
  constructor(seed) { this.s = seed >>> 0; }
  next() {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a, b) { return a + this.next() * (b - a); }
  int(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p) { return this.next() < p; }
  pick(list) { return list[Math.floor(this.next() * list.length)]; }
  /** { name: weight } -> a name. */
  weigh(table) {
    let n = 0;
    for (const k in table) n += Math.max(0, table[k]);
    n *= this.next();
    for (const k in table) { n -= Math.max(0, table[k]); if (n < 0) return k; }
    return Object.keys(table).find((k) => table[k] > 0);
  }
  /** Some of a list, in a random order. */
  some(list, n = list.length) {
    const a = [...list];
    for (let i = 0; i < Math.min(n, a.length); i++) { const j = this.int(i, a.length - 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, n);
  }
}
/** The same words always give the same number. */
export function seedOf(...parts) {
  const text = parts.join('/');
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}
export const dice = (...parts) => new Dice(seedOf(...parts));
export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
/** The first road of the day there ever was. */
export const HORDE_EPOCH = '2026-12-30';
/**
 * Something new in data.js says from when on: `since: '2027-05-01'`. Until that day it isn't on the road of the day, so a
 * road that somebody has already taken never changes, and a friend who comes later gets the same one. A road with a name
 * keeps what there was on EDITION. On your own there is everything at once.
 */
export const EDITION = '2027-01-04';
/** What there is of a table for the road `id`: its date, its code, or a w and the Monday of its week. `ids` is for when only some of it counts. */
export const asOf = (table, id, ids = Object.keys(table)) => { const day = !id ? '9' : /^w?\d{4}-/.test(id) ? id.slice(-10) : EDITION; return ids.filter((k) => !(table[k].since > day)); };
/** Which of the WORLDS that is, this far up the road. After the first one you choose, and after the third it all starts again. */
export const placeOf = (st, world = st.world) => st.via?.[world] ?? world % 3;
/** Who leads on a road that is the same for everybody. */
export const leaderOf = (id) => dice('horde', id, 'leader').pick(asOf(LEADERS, id));

// ---- How hard it is, by how many stops you are into the run (depth). It never stops growing.

/** The numbers that everything hangs on. Found by letting bots play a few thousand runs: see scripts/horde-bot.mjs. */
export const TUNE = {
  might: 160, mightUp: 1.2, // damage a second by a decent crew: what crates, gates and bosses are measured in
  tough: 3.8, toughUp: 1.315, // how much more health zombies have than on the first road
  crowd: 230, crowdUp: 26, // zombies on a road, in shamblers
  need: 60, needUp: 9, needUp2: 0.08, // experience for the next level
  gate: 1.3, // what it takes to talk a gate up
  huddle: 0.25, // the more people, the more often somebody stands in somebody else's way
  boss: 68, // seconds of might
  late: 1.2, // and past the third world
  harder: 0.22, // more health for every threat level
  parts: 0.12, // and for every boss that left you something for your gun
  dear: 0.08, // what everything costs and pays more with every stop
};
const LATE = ROWS * 3;
const curve = (depth, a, b) => a ** Math.min(depth, LATE) * b ** Math.max(0, depth - LATE);
export const might = (depth) => TUNE.might * curve(depth, TUNE.mightUp, TUNE.late);
export const tough = (depth, threat = 0) => TUNE.tough * curve(depth, TUNE.toughUp, TUNE.late) * Math.min(1, 0.45 + depth * 0.14 + threat * 0.03); // easy does it on the first few, unless you asked for it
export const crowdOf = (depth) => TUNE.crowd + TUNE.crowdUp * Math.min(depth, LATE) + 6 * Math.max(0, depth - LATE);
export const needOf = (level) => Math.floor(TUNE.need + TUNE.needUp * (level - 1) + TUNE.needUp2 * (level - 1) ** 2);
/** How many of the crowd get a clear shot. */
export const shooters = (n) => (n <= 12 ? n : n * (12 / n) ** TUNE.huddle);

// ---- A crew

export const rankOf = (points) => { let r = 0; while (r < RANKS.length && points >= RANKS[r]) r++; return r; };

const op = (now, change) => (typeof change !== 'string' ? change : change[0] === '*' ? now * Number(change.slice(1)) : now + Number(change));
const whole = new Set(['n', 'hops', 'jumps', 'bits']);
/** What somebody does at their level: the numbers from data.js with every step applied. */
export function kitOf({ id, lv, evo }) {
  const def = SPECIALISTS[id];
  const kit = { ...def.kit };
  const steps = def.up.slice(0, lv - 1);
  if (evo) steps.push(def.evo.up);
  for (const step of steps) for (const k in step) kit[k] = op(kit[k] ?? 0, step[k]);
  for (const k of whole) if (kit[k] !== undefined) kit[k] = Math.round(kit[k]);
  return kit;
}

const BASE = {
  dmg: 0, rate: 0, crowd: 0, skill: 0, crowdX: 0, skillX: 0, rateX: 0, crit: 0.04, critX: 2, pierce: 0, bounce: 0, area: 0, blast: 0,
  fire: 0, fireX: 0, cold: 0, coldX: 0, shock: 0, shockX: 0, push: 0, near: 0, armour: 0, range: 0, recruit: 0, xp: 0, cash: 0, ult: 0,
  hazard: 0, warn: 0, speed: 0, luck: 0, gate: 0, door: 0, crate: 0, giant: 0, slow: 0, cap: 80, slots: 5, cards: 0, camp: 0, campX: 0,
  start: 0, after: 0, rent: 0, shop: 0, tins: 0, foe: 0, more: 0, bite: 0, red: 0, bossX: 0, traits: 0, hand: 0, duel: 0, free: 0,
  swear: 0, slip: 0, photo: 0, lonely: 0, twice: 0, gnome: 0, pets: 0, sick: 0, keep: 0, watch: 0, turn: 0, ready: 0, grow: 0, copy: 0,
  nocamp: 0, money: 0, rerolls: 0, bans: 0, lives: 0, talk: 0,
};
/** The parts that do something for a gun. */
export const fitting = (b, gun = b.gun) => (b.parts || []).filter((p) => PARTS[p] && !PARTS[p].no?.includes(gun));
/** The crowd's gun, with everything that has been screwed onto it. */
export function gunOf(b, id = b.gun) {
  const g = { n: 1, ...GUNS[id] };
  for (const p of fitting(b, id)) {
    const { gun, total } = PARTS[p], { n } = g;
    for (const k in gun) g[k] = op(g[k] ?? 0, gun[k]);
    if (total) g.dmg *= (total * n) / g.n;
  }
  return g;
}
/** Everything a crew has, added up. Percentages stay what they are: 0.15 is 15% more. */
export function statsOf(b) {
  const s = { ...BASE };
  const add = (from, times = 1) => { for (const k in from) s[k] += from[k] * times; };
  // What a run from another version has and this one doesn't know is worth nothing, but it's no reason to fall over.
  for (const p in b.perks) add(PERKS[p]?.per, b.perks[p]);
  for (const r of b.relics) add(RELICS[r]?.s);
  for (const p of fitting(b)) add(PARTS[p].s);
  for (const u in b.up) if (b.up[u]) add(HIDEOUT[u]?.s, b.up[u]);
  for (let i = 0; i < Math.min(b.threat, THREATS.length); i++) add(THREATS[i].s);
  s.foe += TUNE.harder * b.threat;
  const leader = LEADERS[b.leader] || LEADERS.sarge;
  add(b.rank >= 5 ? leader.plus.s : leader.s);
  s.dmg += 0.02 * Math.max(0, b.rank - 1);
  s.grown = 1 + s.grow * (b.grown || 0);
  if (b.rank >= 6) s.start += 6;
  if (b.rank >= 8) s.money += 60;
  if (b.rank >= 10) s.ready = 1;
  const rule = RULES[b.rule];
  add(rule?.s);
  for (const k in rule?.most) s[k] = Math.min(s[k], rule.most[k]);
  s.armour = Math.min(0.75, s.armour);
  s.hazard = Math.max(-0.8, s.hazard);
  s.slow = clamp(s.slow, -0.5, 0.6);
  return s;
}
/** More or less than usual, and how many out of a hundred. */
export const more = (n) => `${n > 0 ? '+' : n < 0 ? '\u2212' : ''}${Math.abs(Math.round(n * 100))}%`;
export const part = (n) => `${Math.round(n * 100)}%`;
/** What a perk comes down to: what to call it, and where to read it off. */
export const GAINS = {
  rate: ['Shooting speed', (s) => more((1 + s.rate) * (1 + s.rateX) - 1)], dmg: ['Damage', (s) => more((1 + s.dmg) * s.grown - 1)], crit: ['Critical hits', (s) => part(s.crit)],
  pierce: ['Bullets that go through', (s) => part(s.pierce)], bounce: ['Bullets that bounce', (s) => part(s.bounce)], blast: ['Damage of explosions', (s) => more(s.blast)],
  fire: ['Damage of fires', (s) => more(s.fireX)], cold: ['Bullets that chill', (s) => part(s.cold)], shock: ['Bullets that spark', (s) => part(s.shock)], push: ['Damage up close', (s) => more(s.near)],
  armour: ['Bites that don\u2019t get through', (s) => part(s.armour)], range: ['Range', (s) => more(s.range)], skill: ['Specialists\u2019 damage', (s) => more((1 + s.skill) * (1 + s.skillX) - 1)],
  recruit: ['People per 100 Shamblers', (s) => String(Math.round((s.recruit * 100) / RECRUIT))], xp: ['Experience', (s) => more(s.xp)], cash: ['Cash', (s) => more(s.cash)], ult: ['Charging speed', (s) => more(s.ult)],
  hivis: ['People an attack takes', (s) => more(s.hazard)],
};
/** So many zombies bring one more person, for every rank of Word of Mouth. */
export const RECRUIT = 46;
/** What somebody there is no room for leaves behind, in dollars. */
export const NO_ROOM = 0.5;
/** The number that goes with a perk, for this crew, if the perk had this rank. */
export const gainOf = (b, id, rank = b.perks[id] || 0) => GAINS[id][1](statsOf({ ...b, perks: { ...b.perks, [id]: rank } }));
/** Everybody, the leader and the specialists too: this is the number over your heads. */
export const headsOf = (b) => b.crew + 1 + b.sp.length;
export const PERK_SLOTS = 6;
/** How many perks there is room for. */
export const perkRoom = (b) => PERK_SLOTS + (RULES[b.rule]?.perks || 0);
/** A specialist who has nothing left to learn but the last step. */
export const canEvolve = (b, x) => x.lv >= TOP && !x.evo && (b.perks[SPECIALISTS[x.id].with] || 0) > 0;
export const openDuos = (b, id) => asOf(DUOS, id).filter((d) => !b.duos.includes(d) && DUOS[d].of.every((id) => b.sp.some((x) => x.id === id && x.lv >= 3)));
/** What the next level of something in the hideout costs. */
export const costOf = (id, level) => Math.round((HIDEOUT[id].cost * HIDEOUT[id].more ** level) / 5) * 5;
