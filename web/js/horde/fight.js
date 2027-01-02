// A road full of zombies, one sixtieth of a second at a time. Nothing in here knows about screens: the page draws what it
// finds, and a test can play a hundred roads while you wait. Everything that changes is plain numbers and words, so a
// fight can be put away halfway and taken out again.
//
// x runs across the road, from -R to R, and y up it: the crew is at y 0 and trouble comes from y FAR. Everything lies on
// the road, so everything comes closer by itself. Short names, because there are hundreds of each:
//   zombie  { i: id, k: kind, x, y, r: radius, hp, max, v: speed, c: what it is worth, h: 1 if it is a big one, ... }
//   shot    { x, y, vx, vy, d: damage, w: how many bullets it stands for, p: how many it goes through, t: ticks left, s: whose }
import { SPECIALISTS, TOP } from './data.js';
import { Dice, TUNE, seedOf, clamp, might, tough, crowdOf, needOf, shooters, statsOf, kitOf, gunOf, headsOf, RECRUIT, NO_ROOM } from './rules.js';
import { plan, DT, R, PACE, FAR } from './road.js';
import { skills, travel, trick, doom } from './skills.js';
import { spawn, walk, fell } from './foes.js';
import { arrive, healthOf, healthy } from './bosses.js';

const COLS = 12, LANES = 74; // squares of one by one, to find neighbours without asking everybody
const GOLD = Math.PI * (3 - Math.sqrt(5));
const SX = [], SY = [];
for (let i = 0; i < 260; i++) { SX.push(Math.sqrt(i) * Math.cos(i * GOLD)); SY.push(Math.sqrt(i) * Math.sin(i * GOLD)); }
/** How far apart people stand. Past sixty they start to huddle. */
export const gapOf = (n) => (n <= 60 ? 0.34 : 0.34 * (60 / n) ** 0.2);
export const slotX = (i, n) => SX[i] * gapOf(n);
export const slotY = (i, n) => SY[i] * gapOf(n);

/** What the crowd shoots after opening the right crate. */
export const POWER = {
  mini: { name: 'Miniguns!', rate: 4 },
  rocket: { name: 'Rockets!', rate: 0.6, dmg: 1.7, blast: 1.25 },
  giant: { name: 'Giant bullets!', dmg: 2.2, pierce: 3, big: 1 },
  flame: { name: 'Fire bullets!', rate: 1.35, burn: 6 },
  snow: { name: 'Snowballs!', rate: 1.5, chill: 0.34 },
};
const POWER_TIME = 8.5;

// What is kept when a fight is put away. Everything else is worked out again.
const KEEP = ['t', 'id', 'x', 'tx', 'far', 'next', 'pace', 'bitten', 'free', 'charge', 'acc', 'w', 'z', 'things', 'shots', 'air', 'pools', 'zones', 'pets', 'mates', 'later',
  'until', 'power', 'up', 'tally', 'count', 'graves', 'ups', 'over', 'end', 'met', 'fury', 'tail'];

export class Fight {
  /**
   * spec: { seed, depth, world, kind: fight | elite | boss, scene, boss, first }. b is the crew, and it changes on the way.
   * A boss can also be there for no more than `secs` seconds, and have `left` times the health of an ordinary one.
   */
  constructor(spec, b, saved) {
    this.spec = spec;
    this.b = b;
    this.world = spec.world;
    this.place = spec.place ?? spec.world % 3;
    this.might = might(spec.depth);
    this.tough = tough(spec.depth, b.threat);
    this.out = []; // what just happened, for whoever is watching. Nobody empties it but them.
    this.quiet = false;
    this.tired = this.grip = 1;
    this.ids = new Map();
    this.head = new Int16Array(COLS * LANES);
    this.link = new Int16Array(2048);
    this.large = []; // the ones too big for the squares
    this.aimY = new Float32Array(COLS);
    this.aimX = new Float32Array(COLS);
    this.dice = new Dice(seedOf(spec.seed, 'fight', spec.depth));
    if (saved) {
      const { dice, ...rest } = JSON.parse(saved);
      Object.assign(this, rest);
      this.dice.s = dice;
      for (const q of this.z) this.ids.set(q.i, q);
    } else {
      Object.assign(this, {
        t: 0, id: 0, x: 0, tx: 0, far: 0, next: 0, pace: PACE, bitten: 0, free: 0, charge: 0, acc: 0, w: {}, z: [], things: [], shots: [], air: [], pools: [], zones: [],
        pets: [], mates: [], later: [], until: {}, power: null, up: { rate: 0, dmg: 0 }, tally: {}, graves: [], ups: 0, over: '', end: 0, met: {}, fury: 0, tail: 0,
        count: { kills: 0, worth: 0, cash: 0, lost: 0, joined: 0, most: headsOf(b), boss: 0, elite: 0, gone: 0, xp: 0, gnome: 0, cure: 0, vet: 0, word: 0, rent: 0 },
      });
      this.refresh();
      this.free = this.s.free;
      this.charge = clamp(this.s.ready, 0, 1);
    }
    this.refresh();
    this.road = plan(spec, this.s);
    if (saved) this.next = this.road.items.filter((i) => i.at <= this.far).length; // a newer version may lay it a little differently
    this.worth = crowdOf(spec.depth); // what a road's worth of zombies is worth
    this.tune();
    this.sort();
  }

  /** Puts the fight away. */
  freeze() {
    const kept = { dice: this.dice.s };
    for (const k of KEEP) kept[k] = this[k];
    return JSON.stringify(kept, (k, v) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e4) / 1e4 : v));
  }

  say(k, o) { if (!this.quiet) this.out.push({ k, ...o }); }
  on(what) { return (this.until[what] || 0) > this.t; }
  /** Something lasts for this many seconds. */
  last(what, secs) { this.until[what] = Math.max(this.until[what] || 0, this.t + Math.round(secs * 60)); }
  /** Something happens in this many seconds: the name of one of the methods here, and what to give it. */
  soon(secs, name, ...args) { this.later.push([this.t + Math.round(secs * 60), name, args]); }

  // ---- The crew

  /** Everything that depends on who and what the crew has. Call it when that changes. */
  refresh() {
    const { b } = this;
    this.s = statsOf(b);
    this.gun = gunOf(b);
    this.kits = {};
    for (const m of b.sp) { this.kits[m.id] = kitOf(m); this.w[m.id] ||= { cd: 0.3 + 0.2 * b.sp.indexOf(m), down: 0 }; }
    for (const id in this.w) if (!this.kits[id]) delete this.w[id];
    this.duo = new Set(b.duos);
    this.reach = 1 + this.s.range;
    this.foe = (1 + this.s.foe * Math.min(1, 0.6 + this.spec.depth * 0.06)) * (this.spec.hard || 1);
  }
  /** What depends on the moment. */
  tune() {
    const { s, b, until } = this;
    const heads = this.heads();
    let dmg = (1 + s.dmg + (s.rent ? Math.min(s.rent > 0.1 ? 0.6 : 0.3, Math.floor(b.cash / 15) * 0.01) : 0)) * s.grown * (1 + this.up.dmg);
    if (s.photo) dmg *= 1 + 0.01 * Math.floor(heads / 3);
    if (s.lonely && heads < 20) dmg *= 1 + s.lonely;
    let rate = (1 + s.rate) * (1 + s.rateX) * (1 + this.up.rate);
    if (s.watch) rate *= 1 + s.watch * Math.min(1, this.far / this.road.length);
    if (until.coffee > this.t) rate *= 2;
    if (until.live > this.t) rate *= 1.35;
    this.dmg = dmg;
    this.rate = rate;
    this.crowdD = this.gun.dmg * dmg * (1 + s.crowd) * (1 + s.crowdX);
    this.skillD = dmg * (1 + s.skill) * (1 + s.skillX);
    this.n = b.crew + 1 + b.sp.length;
    this.gap = gapOf(this.n);
    this.rad = this.gap * Math.sqrt(this.n); // of the whole crew
  }
  /** Everybody who is still standing. */
  heads() {
    let n = this.b.crew + 1;
    for (const m of this.b.sp) if (!this.w[m.id].down) n++;
    return n;
  }
  get room() { return R - 0.35 - 0.6 * Math.min(this.rad, 4.2); }
  steer() {
    const room = this.room;
    this.tx = clamp(this.tx, -room, room);
    const most = 14 * Math.max(0.4, 1 + this.s.speed) * DT;
    this.x = clamp(this.x + clamp(this.tx - this.x, -most, most), -room, room);
  }
  /** Where number i stands: in sx and sy. */
  slot(i) {
    this.sx = clamp(this.x + SX[i] * this.gap, -R + 0.25, R - 0.25);
    this.sy = SY[i] * this.gap;
  }

  join(n, x = this.x, y = 0) {
    n = Math.round(n);
    if (n <= 0) return;
    const { b } = this, fit = Math.min(n, this.space);
    b.crew += fit;
    this.count.joined += fit;
    this.count.most = Math.max(this.count.most, this.heads());
    if (fit) this.say('join', { n: fit, x, y });
    if (n > fit) { this.earn((n - fit) * NO_ROOM, x, y, 1); this.say('full', { n: n - fit }); } // they leave you something for the road
  }
  /** How many more there is room for. */
  get space() { return Math.max(0, this.s.cap + (this.on('live') ? 20 : 0) - this.b.crew); }
  leave(n) {
    n = Math.min(Math.round(n), this.b.crew);
    this.b.crew -= n;
    if (n) this.say('leave', { n });
  }
  /** Up to k people get bitten. */
  lose(k, x, y, how) {
    const by = (this.count.by ||= {}); // who takes them; a fight from before this was counted doesn't have it yet
    if (this.on('tea') || this.end) return;
    const { b } = this;
    let gone = 0;
    for (; k > 0 && !this.over; k--) {
      if (this.free > 0) { this.free--; this.say('spared', { x, y }); continue; }
      if (this.dice.chance(this.s.armour)) { this.say('spared', { x, y }); continue; }
      gone++;
      this.count.lost++;
      by[how] = (by[how] || 0) + 1;
      if (this.s.swear) this.earn(this.s.swear, x, y);
      if (b.crew > 0) { b.crew--; this.bitten++; continue; }
      const m = b.sp.findLast((m) => !this.w[m.id].down);
      if (m) { this.w[m.id].down = 1; this.say('down', { id: m.id }); continue; }
      if (b.lives > 0) { b.lives--; this.rise(); break; }
      this.over = 'lost';
      this.how = how;
      this.say('lost', { how });
    }
    if (gone) this.say('bite', { n: gone, x, y, how });
  }
  /** The leader gets up again, and everybody takes a step back. */
  rise() {
    this.last('tea', 3);
    this.say('rise', {});
    for (const q of this.z) if (q.y < 26) { if (!q.boss) this.hurt(q, q.elite ? q.max * 0.2 : q.max * 2, 'trick', 1); q.py = 9; }
    this.zones = [];
    this.b.crew = Math.max(this.b.crew, 14);
    for (const id in this.w) this.w[id].down = 0;
  }
  earn(n, x = this.x, y = 0, plain) {
    n *= plain ? 1 : 1 + this.s.cash;
    const all = Math.floor(n) + (this.dice.chance(n % 1) ? 1 : 0);
    if (!all) return;
    this.b.cash += all;
    this.count.cash += all;
    this.say('cash', { n: all, x, y });
  }
  learn(n) {
    const { b } = this;
    n *= 1 + this.s.xp;
    this.count.xp += n;
    b.xp += n;
    for (let need = needOf(b.level); b.xp >= need; need = needOf(b.level)) {
      b.xp -= need;
      b.level++;
      this.ups += this.s.copy && b.level % this.s.copy === 0 ? 2 : 1;
      this.say('level', { level: b.level });
    }
  }
  /** Time for a card, and everything waits. But not while something is coming down on the crew: nobody can do both. */
  get card() { return this.ups > 0 && !this.zones.some((o) => o.t < 55 && this.caught(o)); }
  /** The leader's trick. */
  trick() {
    if (this.charge < 1 || this.over || this.end || this.card) return false;
    this.charge = this.s.keep || 0;
    this.sort(); // this is between two ticks, and some of them have gone since the last one
    trick(this, this.b.leader, this.b.rank >= 7);
    return true;
  }

  // ---- Who is where

  sort() {
    const { head, link, aimY, aimX, z } = this;
    head.fill(-1);
    aimY.fill(1e9);
    this.large.length = 0;
    this.close = 1e9; // the nearest one that is still in front
    for (let i = 0; i < z.length; i++) {
      const q = z[i];
      if (q.dead) continue;
      const col = clamp(Math.floor(q.x + 6), 0, COLS - 1);
      if (q.r > 0.6) this.large.push(q);
      else { const c = clamp(Math.floor(q.y + 9), 0, LANES - 1) * COLS + col; link[i] = head[c]; head[c] = i; }
      if (q.y < 0 || q.ghost) continue;
      if (q.y < this.close) this.close = q.y;
      const wide = Math.floor(q.r + 0.3);
      for (let c = Math.max(0, col - wide); c <= Math.min(COLS - 1, col + wide); c++) if (q.y < aimY[c]) { aimY[c] = q.y; aimX[c] = q.x; }
    }
  }
  /** Calls fn with everybody within r of a place. */
  around(x, y, r, fn) {
    const { head, link, z } = this;
    const x0 = clamp(Math.floor(x - r - 0.6 + 6), 0, COLS - 1), x1 = clamp(Math.floor(x + r + 0.6 + 6), 0, COLS - 1);
    const y0 = clamp(Math.floor(y - r - 0.6 + 9), 0, LANES - 1), y1 = clamp(Math.floor(y + r + 0.6 + 9), 0, LANES - 1);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        for (let i = head[cy * COLS + cx]; i >= 0; i = link[i]) {
          const q = z[i];
          const dx = q.x - x, dy = q.y - y, rr = r + q.r * 0.6;
          if (!q.dead && dx * dx + dy * dy < rr * rr) fn(q);
        }
      }
    }
    for (let i = 0; i < this.large.length; i++) {
      const q = this.large[i];
      const dx = q.x - x, dy = q.y - y, rr = r + q.r;
      if (!q.dead && dx * dx + dy * dy < rr * rr) fn(q);
    }
  }
  /** The closest one to a place, or nobody. */
  nearest(x, y, r, not) {
    let best = null, d = r * r;
    for (const q of this.z) {
      if (q.dead || q.ghost || q.y < 0 || (not && not(q))) continue;
      const dx = q.x - x, dy = q.y - y, m = dx * dx + dy * dy - (q.h ? q.r * q.r : 0);
      if (m < d) { d = m; best = q; }
    }
    return best;
  }
  toughest(r, not) {
    let best = null;
    for (const q of this.z) if (!q.dead && !q.ghost && q.y > 0 && q.y < r && (!best || q.hp > best.hp) && !(not && not(q))) best = q;
    return best;
  }
  /** Somewhere with a lot of them. */
  busiest(r, far, near = 3) {
    const open = this.z.filter((q) => !q.dead && !q.ghost && q.y > near && q.y < far);
    let best = null, most = 0;
    for (let i = Math.min(9, open.length); i > 0; i--) {
      const q = this.dice.pick(open);
      let n = q.h ? 4 : 0;
      this.around(q.x, q.y, r, (o) => { n += o.h ? 3 : 1; });
      if (n > most) { most = n; best = q; }
    }
    return best;
  }

  // ---- Doing damage

  /** Everybody has a chance to hit where it hurts. */
  crit(more = 0, moreX = 0) {
    this.struck = this.dice.chance(this.s.crit + more);
    return this.struck ? (this.s.critX + moreX) * (this.duo.has('silver') ? 1.5 : 1) : 1;
  }
  /** d damage to q, by who. `raw` damage goes past armour. Says whether that was the end of it. */
  hurt(q, d, who, raw) {
    if (q.dead || q.ghost || q.away || q.y > FAR + 2) return false;
    const { s } = this;
    if (q.a && !raw) d = Math.max(d - q.a, d * 0.22);
    if (q.y < 9) { if (this.duo.has('control')) d *= 1.25; d *= 1 + s.near; }
    if (q.h) d *= 1 + s.giant;
    if (s.sick && (q.chill > 0.05 || q.fire > 0)) d *= 1 + s.sick;
    if (q.ice > 0 && this.kits.icecream?.brittle) d *= 1 + this.kits.icecream.brittle;
    if (q.marked >= this.t - 1) d *= 1.4;
    if (q.safe >= this.t - 1) d *= 0.5;
    if (this.until.stunned > this.t) d *= 1.5;
    if (q.guard) d *= 1 - q.guard;
    d *= this.tired;
    if (q.sh > 0 && q.elite) { q.sh -= d; q.calm = 0; if (q.sh <= 0) this.say('shield', { x: q.x, y: q.y }); return false; }
    this.tally[who] = (this.tally[who] || 0) + Math.min(d, q.hp);
    if (q.boss && !this.end) this.count.dealt = (this.count.dealt || 0) + Math.min(d, q.hp);
    q.hp -= d;
    q.calm = 0;
    if (d > (q.one || q.max) * 0.02 || !q.h) q.hit = 5;
    if (q.hp > 0) return false;
    this.kill(q, who);
    return true;
  }
  /** Pushes somebody back up the road by about this far. The more often that happens to them, the less they care. */
  push(q, far) {
    if (q.boss) return;
    far *= ((q.h ? 0.35 : 1) * this.grip) / (1 + 0.05 * (q.shoved || 0));
    q.shoved = (q.shoved || 0) + far;
    q.py = Math.min(15, Math.sqrt((q.py || 0) ** 2 + 52 * far));
  }
  chill(q, much, who = 'crowd') {
    if (q.ice > 0) return;
    q.chill = Math.min(1, (q.chill || 0) + much * (q.h ? 0.35 : 1));
    if (q.chill < 0.999 || q.boss) return;
    this.freezeOne(q, 1.7 * (1 + this.s.coldX), who);
  }
  /** Frozen solid. Whoever did it gets the credit when the crew walks into them and they break. */
  freezeOne(q, secs, who) {
    if (q.boss) { q.chill = 1; return; }
    if (!(q.ice > 0)) this.say('ice', { x: q.x, y: q.y, r: q.r });
    q.ice = Math.max(q.ice || 0, (q.h ? secs * 0.5 : secs) * this.grip);
    q.chill = 0.35;
    q.iced = who;
  }
  /** Sets fire to somebody: d damage a second for a few seconds. The hottest fire wins. */
  burn(q, d, who, secs = 3) {
    d *= 1 + this.s.fireX;
    if (q.ice > 0 && this.duo.has('alaska') && !q.popped) {
      q.popped = 1;
      q.ice = 0;
      this.soon(0.05, 'boom', q.x, q.y, 1.4, d * 1.2 + Math.min(q.max * 0.12, this.might * 0.2), who, 0, 0.1);
    }
    if (!(q.fire > 0) || d >= q.fd) { q.fd = d; q.fw = who; }
    q.fire = Math.max(q.fire || 0, secs);
  }
  stun(q, secs) { if (!q.boss) q.stun = Math.max(q.stun || 0, (q.h ? secs * 0.4 : secs) * this.grip); }
  /** Lightning, from one to the next. */
  spark(q, d, jumps, who, reach = 3.4, strike = 0, from = []) {
    const been = [q.i], path = [...from, q.x, q.y];
    d *= 1 + this.s.shockX;
    for (let i = 0; q; i++) {
      this.hurt(q, d * 0.93 ** i, who, 1);
      if (strike && (q.zap = (q.zap || 0) + 1) >= strike) { q.zap = 0; this.say('bolt', { x: q.x, y: q.y }); this.boom(q.x, q.y, 1.3, d * 1.8, who, 2); }
      if (i >= jumps) break;
      const { x, y } = q;
      let next = null, far = reach * reach;
      this.around(x, y, reach, (o) => {
        const m = (o.x - x) ** 2 + (o.y - y) ** 2;
        if (m < far && !been.includes(o.i) && !o.ghost) { far = m; next = o; }
      });
      q = next;
      if (q) { been.push(q.i); path.push(q.x, q.y); }
    }
    this.say('zap', { path });
  }
  /** An explosion. kind 1 is one that has already had its echo, 2 is quiet. */
  boom(x, y, r, d, who, kind = 0, push = 0.9) {
    const { s } = this;
    r *= 1 + s.area;
    d *= 1 + s.blast;
    if (kind !== 2) this.say('boom', { x, y, r, who });
    this.around(x, y, r, (q) => {
      const far = Math.hypot(q.x - x, q.y - y);
      this.hurt(q, d * (1 - 0.4 * Math.min(1, far / r)), who, 1);
      this.push(q, push);
    });
    for (const o of this.things) if (o.hp > 0 && o.y > 0 && Math.hypot(o.x - x, o.y - y) < r + 0.7) this.dent(o, d * 0.6);
      else if (o.k === 'mine' && Math.hypot(o.x - x, o.y - y) < r) { o.gone = 1; this.soon(0.1, 'boom', o.x, o.y, 1.6, 60 * this.tough, 'other', 1); }
    if (!kind && this.duo.has('safety') && (who === 'pitcher' || who === 'fireworks')) this.soon(0.28, 'boom', x + this.dice.range(-0.8, 0.8), y + this.dice.range(-0.8, 0.8), r * 0.7 / (1 + s.area), (d * 0.5) / (1 + s.blast), who, 1);
  }
  /** Hits everybody around the crew at once, and pushes them back. */
  pulse(r, d, push, who, stun = 0) {
    this.say('pulse', { r, x: this.x, who });
    for (const q of this.z) {
      if (q.dead || q.y < -1 || (q.x - this.x) ** 2 + q.y ** 2 > (r + q.r) ** 2) continue;
      if (this.hurt(q, d * this.crit(), who, 1)) continue;
      this.push(q, push);
      if (stun) this.stun(q, stun);
    }
  }
  /** Damage to something that isn't alive. */
  dent(o, d) {
    if (!(o.hp > 0)) return;
    o.hp -= d;
    o.hit = 4;
    if (o.hp > 0) return;
    o.gone = 1;
    if (o.k === 'barrel') { this.boom(o.x, o.y, 2.7, 95 * this.tough + this.might * 0.12, 'other', 1); return; }
    if (o.k === 'wreck') { this.say('wrecked', { x: o.x, y: o.y, look: o.look }); this.boom(o.x, o.y, 3.4, 120 * this.tough + this.might * 0.15, 'other', 1); return; }
    if (o.k === 'cross') { this.say('open', { x: o.x, y: o.y, what: 'cross', n: 1 }); return; }
    if (o.k === 'glass') { this.say('shatter', { x: o.x, y: o.y }); return; }
    this.say('open', { x: o.x, y: o.y, what: o.what, n: o.n });
    this.give(o.what, o.n, o.x, o.y);
  }
  give(what, n, x, y) {
    if (what === 'cage') this.join(n, x, y);
    if (what === 'cash') this.earn(n, x, y);
    if (what === 'xp') this.learn(n);
    if (what === 'power') { this.power = { k: n, until: this.t + POWER_TIME * 60 }; this.say('power', { p: n }); }
    if (what === 'level') {
      const m = this.b.sp.filter((m) => m.lv < TOP).sort((p, q) => p.lv - q.lv)[0];
      if (m) { m.lv++; this.refresh(); this.say('taught', { id: m.id, lv: m.lv }); } else this.learn(needOf(this.b.level));
    }
  }

  kill(q, who) {
    q.dead = 1;
    const { s, count } = this;
    count.kills++;
    count.worth += q.c;
    this.charge = Math.min(1, this.charge + ((q.c || 0.3) / this.worth) * 0.95 * Math.max(0.2, 1 + s.ult));
    this.learn(q.c * 1.6);
    if (this.dice.chance(0.03)) this.earn(1 + this.spec.depth * 0.04, q.x, q.y);
    if (this.until.evict > this.t && count.rent < 30) { count.rent++; this.earn(1, q.x, q.y); }
    if (q.c && !q.h && !q.poof) { this.graves.push([this.t, q.k, q.x, q.y + this.far]); if (this.graves.length > 30) this.graves.shift(); }
    if (s.gnome && ++count.gnome >= s.gnome) { count.gnome = 0; this.soon(0.06, 'boom', q.x, q.y, 2, 32 * this.tough * this.worn + this.might * 0.12, 'gnome', 1); }
    if (s.recruit && (count.word += q.c * s.recruit) >= RECRUIT) { count.word -= RECRUIT; this.join(1, q.x, q.y); }
    if (this.kits.nurse?.cure && !q.h && ++count.cure >= this.kits.nurse.cure) { count.cure = 0; this.join(1, q.x, q.y); }
    if (s.turn && !q.h && this.dice.chance(s.turn)) this.turn(q.x, q.y, q.k);
    this.say('dead', { i: q.i, x: q.x, y: q.y, z: q.k, r: q.r, h: q.h, who, ice: q.ice > 0, fire: q.fire > 0, poof: q.poof });
    fell(this, q, who);
  }
  /** What hits as hard as the zombies are tough wears off past the third world, or some crews would never get to the end. */
  get worn() { return 1 / (1 + 0.15 * Math.max(0, this.world - 2)); }
  /** One for our side. */
  turn(x, y, k) {
    if (this.mates.length > 30) return;
    this.mates.push({ x, y, z: k, hp: 42 * this.tough, d: 24 * this.tough * this.worn * this.dmg, t: 0, ph: this.dice.next() * 6 });
  }

  // ---- The crowd shoots

  shoot() {
    const { s, gun: g, b } = this;
    const p = this.power && POWER[this.power.k];
    if (p && this.t >= this.power.until) { this.power = null; this.say('spent', {}); }
    const far = g.range * this.reach;
    if (this.close > far + 3 && !this.things.some((o) => o.y > 0 && ((o.k === 'gate' && o.y < 19) || (o.hp > 0 && o.y < far)))) return;
    const people = shooters(b.crew + 1);
    const rate = g.rate * this.rate * (p?.rate || 1) * (1 + (s.twice || 0)) * (this.on('club') ? 1.5 : 1);
    this.acc += people * rate * DT;
    const w = Math.ceil((people * rate * (g.n || 1)) / 165); // one shot stands for a few when there are too many to draw
    for (; this.acc >= w; this.acc -= w) {
      const i = this.dice.int(0, b.crew);
      this.slot(i ? i + b.sp.length : 0);
      const { sx, sy } = this;
      // They aim a little, but only a little: you have to stand in front of what you want to hit.
      let a = 0;
      const c = clamp(Math.floor(sx + 6), 1, COLS - 2);
      let best = c;
      if (this.aimY[c - 1] < this.aimY[best] - 1) best = c - 1;
      if (this.aimY[c + 1] < this.aimY[best] - 1) best = c + 1;
      if (this.aimY[best] < far + 4) a = clamp((this.aimX[best] - sx) / Math.max(1, this.aimY[best] - sy), -0.15, 0.15);
      for (let k = g.n || 1; k > 0; k--) this.bullet('crowd', sx, sy + 0.3, a + this.dice.range(-1, 1) * (g.wild || 0.012), this.crowdD * (p?.dmg || 1), { w, range: far, p });
    }
    this.say('fire', { w });
  }
  /** One shot, at an angle from straight ahead. */
  bullet(who, x, y, a, d, o = {}) {
    const v = o.v || 46;
    const shot = { x, y, vx: Math.sin(a) * v, vy: Math.cos(a) * v, d, w: o.w || 1, p: o.pierce || 0, b: 0, t: Math.ceil(((o.range || 26) / v) * 60), s: who, l: 0 };
    if (o.push) shot.push = o.push;
    if (who === 'crowd') {
      const { s, gun: g, b } = this, { p } = o;
      shot.p = (g.pierce || 0) + (p?.pierce || 0) + Math.floor(s.pierce) + (this.dice.chance(s.pierce % 1) ? 1 : 0);
      shot.b = Math.floor(s.bounce) + (this.dice.chance(s.bounce % 1) ? 1 : 0);
      shot.push = (g.push || 0) + s.push;
      // One of many small bullets starts fewer fires and is less cold than one of a few big ones, so that both are worth about
      // the same with every gun. A fire is as hot as the whole crowd makes it.
      const many = g.rate * (g.n || 1), few = Math.min(1, 2.2 / (many * (1 + (g.pierce || 0) * 0.5)));
      if (g.burn || p?.burn || this.dice.chance(s.fire * few)) shot.burn = this.crowdD * shooters(b.crew + 1) * (g.burn || 0.08 * many) * (p?.burn || 1);
      if (this.dice.chance(s.cold)) shot.cold = 0.34 * few;
      if (g.chill || p?.chill) shot.cold = (shot.cold || 0) + (g.chill || 0) + (p?.chill || 0) * few;
      if (this.dice.chance(s.shock)) shot.shock = 1;
      if (g.blast || p?.blast) shot.blast = Math.max(g.blast || 0, p?.blast || 0);
      if (p?.big) shot.big = 1;
      if (g.home) shot.home = g.home;
      if (g.pop && this.dice.chance(g.pop)) { shot.blast = Math.max(shot.blast || 0, 0.9); shot.pop = 1; }
    }
    this.shots.push(shot);
    return shot;
  }
  fly() {
    const { shots } = this;
    let keep = 0;
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      const x0 = s.x, y0 = s.y;
      if (s.home) this.veer(s);
      s.x += s.vx * DT;
      s.y += s.vy * DT;
      s.t--;
      if (this.wall(s, y0)) continue;
      let on = s.t > 0 && Math.abs(s.x) < R + 1.5;
      for (let k = 0; k < 4; k++) {
        const q = this.touch(x0, y0, s.x, s.y, s.big ? 0.4 : 0.1, s);
        if (!q) break;
        if (!this.strike(q, s)) { on = false; break; }
      }
      if (on) shots[keep++] = s;
    }
    shots.length = keep;
  }
  /** A bullet that knows the way turns off towards whoever is nearest, a little at a time. */
  veer(s) {
    let best = -1, near = 15;
    for (let c = Math.max(0, Math.floor(s.x + 3)); c <= Math.min(COLS - 1, Math.floor(s.x + 9)); c++) {
      const far = this.aimY[c] - s.y, d = far + 3 * Math.abs(this.aimX[c] - s.x);
      if (far > 0.5 && d < near) { near = d; best = c; }
    }
    if (best >= 0) s.vx += clamp(((this.aimX[best] - s.x) / (this.aimY[best] - s.y)) * s.vy - s.vx, -s.home, s.home);
  }
  /** The first one on the way from here to there that this shot hasn't been through yet. */
  touch(x0, y0, x1, y1, fat, s) {
    const { head, link, z } = this;
    const dx = x1 - x0, dy = y1 - y0, len = dx * dx + dy * dy || 1;
    let best = null, first = 2;
    const test = (q) => {
      if (q.dead || q.ghost || q.i === s.l || s.been?.includes(q.i)) return;
      const t = clamp(((q.x - x0) * dx + (q.y - y0) * dy) / len, 0, 1);
      if (t >= first) return;
      const ex = q.x - x0 - dx * t, ey = q.y - y0 - dy * t, rr = q.r + fat;
      if (ex * ex + ey * ey < rr * rr) { first = t; best = q; }
    };
    const a0 = clamp(Math.floor(Math.min(x0, x1) - 0.6 + 6), 0, COLS - 1), a1 = clamp(Math.floor(Math.max(x0, x1) + 0.6 + 6), 0, COLS - 1);
    const b0 = clamp(Math.floor(Math.min(y0, y1) - 0.6 + 9), 0, LANES - 1), b1 = clamp(Math.floor(Math.max(y0, y1) + 0.6 + 9), 0, LANES - 1);
    for (let cy = b0; cy <= b1; cy++) for (let cx = a0; cx <= a1; cx++) for (let i = head[cy * COLS + cx]; i >= 0; i = link[i]) test(z[i]);
    for (let i = 0; i < this.large.length; i++) test(this.large[i]);
    return best;
  }
  /** Crates and wrecks stop bullets. A gate counts them and lets them through, or whoever is behind it would be safe there. */
  wall(s, y0) {
    for (let i = 0; i < this.things.length; i++) {
      const o = this.things[i];
      if (o.gone || o.y < 0 || o.k === 'mine' || (o.k === 'ad' ? s.y < o.y : o.y - 0.7 > s.y || o.y + 0.7 < y0)) continue;
      if (o.k === 'gate') {
        if (s.s === 'crowd' && o.y <= 18.5 && !s.g) { s.g = 1; this.raise(o, s.x < o.mid ? o.a : o.b, s.d * s.w); }
        continue;
      }
      if (o.k === 'ad' ? Math.abs(s.x) > 4.6 : Math.abs(s.x - o.x) > o.w) continue;
      if (o.hp > 0 && o.k !== 'ad') { this.dent(o, s.d * s.w * this.crit()); if (o.gone && s.blast) this.boom(s.x, o.y, s.blast, s.d * s.w, s.s, 2); }
      return true;
    }
    return false;
  }
  /** Shots talk a gate up. */
  raise(o, g, d) {
    o.hit = 4;
    if (g.g === 'mystery') return;
    g.acc = (g.acc || 0) + d;
    // Every step up costs a little more than the one before.
    for (;;) {
      const unit = (TUNE.gate * g.u * this.might * (g.v < 0 ? 1 + this.s.red : 1) * (1 + 0.2 * (g.n || 0))) / (1 + this.s.talk);
      if (g.acc < unit) break;
      g.acc -= unit;
      g.n = (g.n || 0) + 1;
      const was = g.v;
      if (g.g === 'times') g.v = Math.min(2, Math.round((g.v + 0.1) * 10) / 10);
      else { // whoever gives more people gives more for every step, too
        g.part = (g.part || 0) + (g.g === 'people' && g.v > 0 ? 1 + this.s.gate : 1);
        const more = Math.floor(g.part + 1e-6);
        g.part -= more;
        g.v += more;
        if (g.v === 0) g.v = 1;
      }
      if (g.v !== was) this.say('raise', { side: g === o.a ? -1 : 1, y: o.y, v: g.v });
    }
  }
  /** A bullet meets somebody. Says whether it goes on. */
  strike(q, s) {
    s.l = q.i;
    const crowd = s.s === 'crowd';
    if (q.sh > 0 && !q.elite && s.vy > 0 && !s.blast) { // behind a shield, which is no help against explosions
      const all = s.d * s.w;
      q.hit = 3;
      if (q.sh > all) { q.sh -= all; return false; }
      s.w = Math.max(1, Math.floor((all - q.sh) / s.d));
      q.sh = 0;
      this.say('shield', { x: q.x, y: q.y });
    }
    const x = this.crit(s.crit, s.critX);
    const hot = this.struck;
    if (s.push) this.push(q, s.push * (crowd ? 0.5 : 1));
    if (hot && this.duo.has('silver')) this.push(q, 1.2);
    if (s.cold) this.chill(q, s.cold * Math.min(3, s.w) * (1 + this.s.coldX));
    if (s.burn) { this.burn(q, s.burn, s.s); if (crowd && this.gun.lick) this.around(q.x, q.y, this.gun.lick, (o) => { if (o !== q) this.burn(o, s.burn, s.s); }); }
    if (s.shock) { s.shock = 0; this.spark(q, s.d * 1.3 * s.w, 2, 'crowd'); }
    let w = s.w;
    if (s.blast) this.boom(q.x, q.y, s.blast, s.d * w * x, s.s, crowd && this.dice.chance(0.6) ? 2 : 0, 0.3);
    else {
      if (hot && !this.quiet) this.say('crit', { x: q.x, y: q.y, d: Math.round(s.d * w * x), who: s.s });
      // A shot that stands for a few only spends as many as it needs.
      const each = s.d * x;
      if (w > 1 && !q.h) { const need = Math.ceil(q.hp / Math.max(0.01, q.a ? Math.max(each - q.a, each * 0.22) : each)); if (need < w) w = need; }
      if (q.a && w > 1) for (let k = w; k > 0; k--) this.hurt(q, each, s.s); else this.hurt(q, each * w, s.s);
    }
    if (crowd && this.gun.bits && q.dead && !s.bit) this.shatter(s, q);
    if (s.p > 0) { s.p--; (s.been ||= []).push(q.i); return true; }
    s.w -= w;
    if (s.w > 0) return true;
    if (s.b > 0) {
      const next = this.nearest(q.x, q.y, 6, (o) => o === q || s.been?.includes(o.i));
      if (!next) return false;
      const a = Math.atan2(next.x - q.x, next.y - q.y);
      Object.assign(s, { x: q.x, y: q.y, vx: Math.sin(a) * 40, vy: Math.cos(a) * 40, t: 12, b: s.b - 1, w, d: s.d * 0.9 });
      return true;
    }
    return false;
  }

  /** A bullet breaks up on whoever it finished off. Once is enough for anybody. */
  shatter(s, q) {
    s.bit = 1;
    for (let i = 0; i < this.gun.bits; i++) {
      const a = Math.atan2(s.vx, s.vy) + (i - (this.gun.bits - 1) / 2) * 0.34 * this.dice.range(0.7, 1.3);
      this.shots.push({ x: q.x, y: q.y, vx: Math.sin(a) * 40, vy: Math.cos(a) * 40, d: s.d * 2, w: 1, p: 0, b: 0, t: 14, s: 'crowd', l: q.i, bit: 1, g: 1 });
    }
  }

  // ---- The road

  scroll() {
    const clear = !this.z.length && this.next < this.road.items.length && !this.end;
    const want = this.on('stop') ? 0 : clear && !this.things.some((o) => o.y > -1 && o.y < 26) ? PACE * 1.9 : PACE;
    this.pace += clamp(want - this.pace, -0.6, 0.25);
    const go = this.pace * DT;
    this.far += go;
    const { items } = this.road;
    while (this.next < items.length && items[this.next].at <= this.far) this.enter(items[this.next++]);
    for (const o of this.things) {
      if (o.k === 'ad' || o.k === 'cross') continue;
      const was = o.y;
      o.y -= go;
      if (o.hit) o.hit--;
      if (o.k === 'gate') { if (was > 0 && o.y <= 0) this.pass(o); continue; }
      const near = this.rad;
      if (o.y > near + 1 || o.y < -near - 1 || o.gone) continue;
      if (o.k === 'mine') { if (Math.hypot(o.x - this.x, o.y) < near * 0.9 + 0.3) { o.gone = 1; this.say('boom', { x: o.x, y: o.y, r: 1.4, who: 'mine' }); this.lose(this.harm(2), o.x, o.y, 'mine'); } continue; }
      if (Math.abs(o.x - this.x) > near * 0.85 + o.w * 0.8) continue;
      if (o.k === 'barrel') { o.gone = 1; this.say('boom', { x: o.x, y: o.y, r: 2.2, who: 'barrel' }); this.lose(this.harm(3), o.x, o.y, 'barrel'); }
      if (o.k === 'wreck' && this.t % 14 === 0 && !(o.took > 2) && this.caught({ shape: 'disc', x: o.x, y: o.y, r: o.w })) { o.took = (o.took || 0) + 1; this.lose(1, o.x, Math.max(0, o.y), 'wreck'); }
      if (o.k === 'crate' && o.y < near * 0.7) { o.gone = 1; this.say('smash', { x: o.x, y: o.y }); }
      if (o.k === 'glass' && o.y < near * 0.7) { o.gone = 1; this.say('shatter', { x: o.x, y: o.y }); }
    }
    this.things = this.things.filter((o) => !o.gone && o.y > -9);
  }
  /** Something comes into view. */
  enter(i) {
    if (i.k === 'wave') {
      if (i.rest && !this.z.some((q) => q.boss)) return;
      if (i.last) this.say('last', {});
      for (const [k, x, y] of i.who) spawn(this, k, x, FAR + y);
    }
    if (i.k === 'gate') this.things.push({ k: 'gate', y: FAR, mid: i.mid, a: this.dress(i.a), b: this.dress(i.b) });
    if (i.k === 'crate') this.things.push({ k: 'crate', x: i.x, y: FAR, w: 0.85, what: i.what, n: i.n, ...this.box(i.hp * 0.9 * (1 + this.s.crate)) });
    if (i.k === 'barrel') this.things.push({ k: 'barrel', x: i.x, y: FAR, w: 0.5, ...this.box(0.16) });
    if (i.k === 'wreck') this.things.push({ k: 'wreck', x: i.x, y: FAR, w: 1.15, look: i.look, ...this.box(1.9) });
    if (i.k === 'mine') this.things.push({ k: 'mine', x: i.x, y: FAR, w: 0.4 });
    if (i.k === 'elite') {
      const q = spawn(this, 'elite', 0, FAR, { look: i.look, traits: i.traits, name: i.name });
      this.say('elite', { name: i.name, traits: i.traits, i: q.i });
    }
    if (i.k === 'boss') arrive(this, i.id);
  }
  /** So many seconds of what a decent crew does. */
  box(secs) { const hp = Math.round(this.might * secs); return { hp, max: hp }; }
  dress(g) {
    g = { ...g };
    if (g.g === 'people' && g.v > 0) g.v = Math.max(1, Math.round((g.v + this.s.door) * (1 + this.s.gate)));
    if (g.g === 'people' && g.v < 0) g.v = Math.round(g.v * (1 + this.s.red * 0.7));
    return g;
  }
  pass(o) {
    const left = this.x < o.mid, g = left ? o.a : o.b;
    let { g: kind, v } = g;
    if (kind === 'mystery') [kind, v] = this.dice.pick([['people', 14], ['people', 14], ['people', -9], ['dmg', 20], ['rate', 20], ['cash', 30], ['xp', 30], ['power', this.dice.pick(Object.keys(POWER))], ['crowd', 14]]);
    this.say('gate', { left, g: kind, v, was: g.g });
    o.used = left ? -1 : 1;
    if (kind === 'people') { if (v > 0) this.join(v); else this.leave(-v); }
    if (kind === 'times') this.join(Math.round(this.b.crew * (v - 1)));
    if (kind === 'rate' || kind === 'dmg') this.up[kind] += v / 100;
    if (kind === 'cash') this.earn(v);
    if (kind === 'xp') this.learn(v);
    if (kind === 'power') this.give('power', v);
    if (kind === 'crowd') for (let i = 0; i < v; i++) spawn(this, 'runner', this.dice.range(-4, 4), 34 + this.dice.range(0, 5), { c: 0.4 });
  }

  // ---- What comes down on the crew

  /** How many people an attack takes, after raincoats and hard hats. */
  harm(k) {
    k *= Math.max(0.15, 1 + this.s.hazard) * (1 + 0.25 * this.world) * (this.spec.bite || 1);
    return Math.floor(k) + (this.dice.chance(k % 1) ? 1 : 0);
  }
  /** Marks a place where something is about to happen. T is how long there is to get out of it. */
  warn(o) {
    const T = Math.round(o.T * Math.max(0.6, 1 + this.s.warn) * 60);
    const zone = { ...o, i: ++this.id, T, t: T };
    this.zones.push(zone);
    return zone;
  }
  /** Is somebody standing at x, y in it? */
  inside(o, x, y) {
    if (o.shape === 'disc') return (x - o.x) ** 2 + (y - o.y) ** 2 < o.r * o.r;
    if (o.shape === 'gap') return Math.abs(x - o.x) > o.r; // the whole road, but for one place
    const dx = o.x2 - o.x, dy = o.y2 - o.y; // a line
    const t = clamp(((x - o.x) * dx + (y - o.y) * dy) / (dx * dx + dy * dy), 0, 1);
    return (x - o.x - dx * t) ** 2 + (y - o.y - dy * t) ** 2 < o.r * o.r;
  }
  /** How many people would be caught if the crew stood at x. */
  caught(o, x = this.x) {
    let n = 0;
    for (let i = 0; i < this.n; i++) if (this.inside(o, clamp(x + SX[i] * this.gap, -R + 0.25, R - 0.25), SY[i] * this.gap)) n++;
    return n;
  }
  /** How many people it takes: as many as it can where it hits the crowd squarely, and fewer the more of them got out of the way. */
  toll(o) {
    const hit = this.caught(o);
    if (!hit) return 0;
    let square = 0;
    for (let i = 0; i < this.n; i++) if (o.shape === 'gap' || Math.hypot(SX[i], o.shape === 'disc' ? SY[i] : 0) * this.gap < o.r) square++;
    return Math.min(hit, this.harm(o.bite * Math.min(1, hit / square)));
  }
  /** Where something this wide comes down if it's aimed at x: never so near the middle that a crowd of this size can't step aside. */
  beside(x, r) {
    const least = clamp(r + this.rad - this.room, 0, 3.3);
    return clamp(Math.abs(x) >= least ? x : x < 0 ? -least : least, -4.4, 4.4);
  }
  dangers() {
    for (const o of this.zones) {
      if (this.on('stop')) break;
      if (o.by && !this.ids.has(o.by)) { o.t = 0; o.off = 1; continue; } // whoever was about to do it no longer can
      if (o.vx) o.x += o.vx;
      if (--o.t > 0) continue;
      this.say('land', { shape: o.shape, x: o.x, y: o.y, r: o.r, x2: o.x2, y2: o.y2, look: o.look });
      const n = this.toll(o);
      if (n) this.lose(n, o.shape === 'gap' ? this.x : clamp(o.x2 ?? o.x, this.x - this.rad, this.x + this.rad), 0, o.look);
      if (o.pool) this.pools.push({ k: o.pool, x: o.x, y: o.y, r: o.r * 0.9, t: Math.round(o.stay * 60), T: Math.round(o.stay * 60), still: 1 });
    }
    this.zones = this.zones.filter((o) => o.t > 0);
    // Puddles: some of them for zombies, some of them for you.
    let wet = this.t % 24; // however many of them you're standing in, it's one person at a time
    for (const o of this.pools) {
      o.t--;
      if (!o.still) o.y -= this.pace * DT;
      if (wet || (o.k !== 'acid' && o.k !== 'blaze')) continue;
      const n = this.toll({ shape: 'disc', x: o.x, y: o.y, r: o.r, bite: 1 });
      if (n) { wet = 1; this.lose(n, o.x, Math.max(0, o.y), o.k); }
    }
    this.pools = this.pools.filter((o) => o.t > 0 && o.y > -9);
    if (this.later.length) {
      const now = this.later.filter((l) => l[0] <= this.t);
      if (now.length) { this.later = this.later.filter((l) => l[0] > this.t); for (const [, name, args] of now) this[name](...args); }
    }
  }
  call(k, x, y, o) { spawn(this, k, x, y, o); }
  doom(...how) { doom(this, ...how); }

  // ---- One tick

  step() {
    if (this.over || this.card) return;
    this.t++;
    if (!this.end) this.charge = Math.min(1, this.charge + (DT / 75) * Math.max(0.2, 1 + this.s.ult));
    // Nobody should have to wait for the last few: the longer they take, the less they can take.
    const boss = this.spec.kind === 'boss';
    if (boss ? this.count.boss : this.next >= this.road.items.length) this.tail++;
    const late = Math.max(0, this.tail / 60 - (boss ? 135 : 24));
    this.tired = 1 + (late / 18) ** 2;
    this.grip = Math.max(0, 1 - late / 12); // and the harder they are to stop
    this.tune();
    this.steer();
    this.scroll();
    this.sort();
    if (!this.end) this.shoot();
    skills(this);
    this.fly();
    travel(this);
    walk(this);
    this.dangers();
    let keep = 0;
    for (const q of this.z) { if (q.dead || (q.y < -7 && !q.boss)) { if (!q.dead) this.count.gone++; this.ids.delete(q.i); } else this.z[keep++] = q; }
    this.z.length = keep;
    this.finish();
  }
  finish() {
    if (this.over) return;
    if (this.end) { if (this.t >= this.end) { this.over = 'won'; this.wrap(); this.say('won', {}); } return; }
    const boss = this.spec.kind === 'boss', there = boss && this.z.some((q) => q.boss), late = there && this.tail >= this.spec.secs * 60;
    if (!late && (boss ? !this.count.boss || there : this.next < this.road.items.length || this.z.length)) return;
    this.end = this.t + (boss ? 130 : 70);
    this.zones = [];
    for (const q of this.z) { if (q.boss) { q.away = 1; continue; } q.dead = 1; this.say('dead', { i: q.i, x: q.x, y: q.y, z: q.k, r: q.r, h: q.h, who: 'other' }); }
    this.say(late ? 'time' : 'clear', {});
  }
  /** What you've done to the boss. An ordinary one has a thousand of these. */
  get points() { return Math.round(((this.count.dealt || 0) / healthy(this, this.spec.boss)) * 1000); }
  /** How much of the boss is still there, from 1 down to 0. */
  get left() { const q = this.z.find((o) => o.boss && !o.of); return q ? Math.max(0, healthOf(this, q)) : this.count.boss ? 0 : 1; }
  /** Everybody who was knocked over gets up again, and whoever there is no room for goes home. */
  wrap() {
    this.alone = this.heads() === 1;
    for (const id in this.w) this.w[id].down = 0;
    this.b.crew = Math.min(this.b.crew, this.s.cap);
  }
}
