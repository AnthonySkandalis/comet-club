// What the specialists do with their hands, everything that flies, runs or rolls because of them, and the leaders' tricks.
import { clamp } from './rules.js';
import { DT, R } from './road.js';

const each = (f) => (f.s.twice && f.dice.chance(f.s.twice) ? 2 : 1); // the wing mirror
/** How fast somebody is coming closer, in steps a second. Some keep their distance, and the frozen ones come with the road. */
const coming = (f, q) => (q.boss || f.on('stop') ? 0 : q.near ?? f.pace + q.v);
/** Which way to shoot to hit somebody who is walking towards you, as an angle from straight ahead. */
const aim = (f, q, x, y, v = 46) => Math.atan2(q.x - x, Math.max(0.3, q.y - (Math.hypot(q.x - x, q.y - y) / v) * coming(f, q) - y));
const turnTo = (a, b, most) => a + clamp(b - a, -most, most);

/** Throws something that comes down in `secs`, at where somebody will be by then, or `short` of that. */
function lob(f, look, who, x, y, to, secs, o, short = 0) {
  const y1 = to.y - coming(f, to) * secs - short;
  f.air.push({ k: 'lob', look, who, x, y, x0: x, y0: y, x1: clamp(to.x, -4.8, 4.8), y1: Math.max(1.5, y1), t: 0, T: Math.round(secs * 60), ...o });
}

const WORK = {
  bouncer(f, k, w, x, y) {
    if (w.off > 0) { w.off -= DT * f.rate; w.hot = 0; return; }
    const q = f.nearest(x, y, k.range * f.reach);
    w.hot = q ? 1 : 0;
    if (!q) return;
    w.on = (w.on || 0) + DT;
    w.a = turnTo(w.a || 0, clamp(aim(f, q, x, y), -0.6, 0.6), 0.05);
    for (w.cd = Math.min(w.cd, 1) - DT * f.rate * k.rate * (1 + f.s.twice); w.cd <= 0; w.cd++) f.bullet('bouncer', x, y + 0.4, w.a + f.dice.range(-0.035, 0.035), k.dmg * f.skillD, { range: k.range * f.reach });
    if (k.off > 0 && w.on >= k.on) { w.on = 0; w.off = k.off; }
  },
  farmer(f, k, w, x, y) {
    if ((w.cd -= DT * f.rate) > 0) return;
    const q = f.nearest(x, y, k.range * f.reach);
    if (!q) return;
    w.cd = k.cd;
    const a = aim(f, q, x, y, 38);
    for (let m = each(f); m > 0; m--) for (let i = 0; i < k.n; i++) f.bullet('farmer', x, y + 0.3, a + (i / (k.n - 1) - 0.5) * 2 * k.fan + f.dice.range(-0.04, 0.04), k.dmg * f.skillD, { v: 38 + f.dice.range(0, 5), range: k.range * f.reach, pierce: k.pierce, push: k.push * 0.34 });
    f.say('shot', { who: 'farmer', x, y, a });
  },
  birdwatcher(f, k, w, x, y) {
    if ((w.cd -= DT * f.rate) > 0) return;
    const been = [];
    for (let i = k.n * each(f); i > 0; i--) {
      const q = f.toughest(46, (o) => been.includes(o.i)) || f.ids.get(been[0]);
      if (!q) return;
      been.push(q.i);
      // Straight through everybody on the way, and on to the end of the road.
      const len = Math.hypot(q.x - x, q.y - y) || 1, dx = (q.x - x) / len, dy = (q.y - y) / len;
      for (const o of f.z) {
        const t = (o.x - x) * dx + (o.y - y) * dy;
        if (o.dead || t < 0 || t > len + 14 || Math.abs((o.x - x) * dy - (o.y - y) * dx) > o.r + 0.18) continue;
        const c = f.crit(k.crit, k.critX), d = k.dmg * f.skillD * c * (o === q ? 1 : 0.3); // the others are only in the way
        if (f.struck) { if (o === q) f.say('crit', { x: o.x, y: o.y, d: Math.round(d), who: 'birdwatcher' }); if (f.duo.has('silver')) f.push(o, 1.5); }
        f.hurt(o, d, 'birdwatcher', 1);
        if (f.duo.has('omen') && !o.dead && !(o.doom > f.t)) tell(f, o);
      }
      f.say('beam', { x, y, x2: x + dx * (len + 14), y2: y + dy * (len + 14), who: 'birdwatcher' });
    }
    w.cd = k.cd;
  },
  pitcher(f, k, w, x, y) {
    if ((w.cd -= DT * f.rate) > 0) return;
    const r = k.r * (1 + f.s.area), q = f.busiest(r, 27 * f.reach);
    if (!q) return;
    w.cd = k.cd;
    w.n = (w.n || 0) + 1;
    const n = k.n * each(f) * (f.duo.has('innings') ? 2 : 1);
    for (let i = 0; i < n; i++) lob(f, 'grenade', 'pitcher', x, y, (i && f.busiest(r, 27 * f.reach)) || q, 0.66 + i * 0.09, { r: k.r, d: k.dmg * f.skillD * f.crit(), bits: k.bits });
  },
  chef(f, k, w, x, y) {
    spray(f, k, w, x, y, (q, m) => { f.hurt(q, k.dmg * f.skillD * m, 'chef', 1); f.burn(q, k.burn * f.skillD * m, 'chef'); });
    if (k.trail && w.hot && (w.tr = (w.tr || 0) - DT) <= 0) {
      w.tr = 0.55;
      const l = f.dice.range(0.4, 0.95) * k.len * f.reach;
      f.pools.push({ k: 'fire', x: clamp(x + Math.sin(w.a) * l, -4.5, 4.5), y: y + Math.cos(w.a) * l, r: 1.15, t: 200, T: 200, d: k.burn * f.skillD, who: 'chef' });
    }
  },
  icecream(f, k, w, x, y) {
    spray(f, k, w, x, y, (q, m) => { f.hurt(q, k.dmg * f.skillD * m, 'icecream', 1); f.chill(q, k.chill * (1 + f.s.coldX) * m, 'icecream'); });
    if (k.wave && (w.wave = (w.wave ?? k.wave) - DT * f.rate) <= 0 && f.close < 40) {
      w.wave = k.wave;
      f.say('frost', {});
      for (const q of f.z) if (!q.dead && q.y > 0 && q.y < 46) { f.hurt(q, k.dmg * 5 * f.skillD, 'icecream', 1); if (!q.dead) f.freezeOne(q, 1.5 * (1 + f.s.coldX), 'icecream'); }
    }
  },
  nurse(f, k, w, x, y) {
    if ((w.heal = (w.heal ?? k.every) - DT) <= 0 && f.bitten > 0) {
      w.heal = k.every;
      const n = Math.min(k.n, f.bitten);
      f.bitten -= n;
      f.join(n, x, y);
      f.say('cured', { n });
    }
    if ((w.cd -= DT * f.rate) > 0) return;
    const q = f.nearest(x, y, 26 * f.reach);
    if (!q) return;
    w.cd = k.cd;
    for (let m = each(f); m > 0; m--) f.bullet('nurse', x, y + 0.3, aim(f, q, x, y) + (m - 1) * 0.06, k.dmg * f.skillD, { range: 28 * f.reach });
  },
  electrician(f, k, w, x, y) {
    if ((w.cd -= DT * f.rate) > 0) return;
    const q = f.nearest(x, y, 24 * f.reach);
    if (!q) return;
    w.cd = k.cd;
    for (let m = each(f); m > 0; m--) f.spark(q.dead ? f.nearest(x, y, 24) || q : q, k.dmg * f.skillD * f.crit(), k.jumps, 'electrician', k.reach, k.strike, [x, y]);
  },
  gamer(f, k) { flock(f, 'drone', k.n); },
  dogwalker(f, k) { flock(f, 'dog', k.n); },
  beekeeper(f, k) { flock(f, 'bee', k.n + (f.duo.has('beagles') ? 2 * f.kits.dogwalker.n : 0)); },
  carpenter(f, k, w, x, y) {
    if ((w.cd -= DT * f.rate) > 0 || f.close > 30) return;
    w.cd = k.cd;
    const n = k.n * each(f);
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * 0.42 + f.dice.range(-0.28, 0.28);
      f.air.push({ k: 'saw', who: 'carpenter', x, y: y + 0.5, vx: Math.sin(a) * 15, vy: Math.cos(a) * 15, r: k.r * (1 + f.s.area), d: k.dmg * f.skillD, back: k.back, t: 0 });
    }
  },
  coach(f, k, w, x, y) {
    if ((w.cd -= DT * f.rate * (f.duo.has('fetch') ? 1.4 : 1)) > 0) return;
    const q = f.nearest(x, y, 24 * f.reach);
    if (!q) return;
    w.cd = k.cd;
    w.n = (w.n || 0) + 1;
    const n = k.n * each(f) * (f.duo.has('innings') ? 2 : 1);
    for (let i = 0; i < n; i++) f.air.push({ k: 'ball', who: 'coach', x: x + (i - (n - 1) / 2) * 0.4, y: y + 0.3, q: q.i, hops: k.hops, d: k.dmg * f.skillD, grow: k.grow, split: k.split, been: [], t: 0 });
  },
  dj(f, k, w) {
    if ((w.cd -= DT * f.rate) > 0 || f.close > k.r * f.reach + 1) return;
    w.cd = k.cd;
    w.n = (w.n || 0) + 1;
    const r = k.r * f.reach * (1 + f.s.area * 0.5), d = k.dmg * f.skillD;
    for (let m = each(f); m > 0; m--) f.pulse(r, d, k.push, 'dj');
    if (k.echo) f.soon(0.32, 'pulse', r * 1.12, d * 0.55, k.push * 0.4, 'dj');
    if (k.drop && w.n % k.drop === 0) f.soon(0.16, 'pulse', 48, d * 1.5, 1.2, 'dj', 1.1);
    if (f.duo.has('clubnight')) f.last('club', 1);
    if (f.duo.has('firstaid') && f.bitten > 0) { f.bitten--; f.join(1); }
    if (f.duo.has('lan')) for (const p of f.pets) if (p.k === 'drone') p.volley = 3;
  },
  fireworks(f, k, w, x, y) {
    if ((w.cd -= DT * f.rate) > 0 || !f.nearest(x, y, 34 * f.reach)) return;
    w.cd = k.cd;
    const n = k.n * each(f), open = f.z.filter((q) => !q.dead && !q.ghost && q.y > 1 && q.y < 34 * f.reach);
    for (let i = 0; i < n; i++) {
      const a = (n > 1 ? i / (n - 1) - 0.5 : 0) * 1.9 + f.dice.range(-0.15, 0.15);
      f.air.push({ k: 'rocket', who: 'fireworks', x, y, vx: Math.sin(a) * 13, vy: Math.cos(a) * 13, q: f.dice.pick(open)?.i || 0, r: k.r, d: k.dmg * f.skillD, stars: k.stars, t: 0 });
    }
    f.say('shot', { who: 'fireworks', x, y, a: 0 });
  },
  plumber(f, k, w, x, y) {
    if ((w.cd -= DT * f.rate) > 0) return;
    const q = f.busiest(2, 32, 6);
    if (!q) return;
    w.cd = k.cd;
    const n = k.n * each(f);
    for (let i = 0; i < n; i++) {
      const p = (i && f.busiest(2, 32, 6)) || q; // and they land just in front of somebody's feet
      lob(f, 'pipe', 'plumber', x, y, { ...p, x: p.x + f.dice.range(-0.6, 0.6) }, 0.56 + i * 0.06, { r: k.r, d: k.dmg * f.skillD, geyser: k.geyser }, f.dice.range(0.6, 1.8));
    }
  },
  lecturer(f, k, w, x, y) {
    const { n } = k, far = k.range * f.reach;
    w.q = (w.q || []).slice(0, n);
    w.at = w.at || [];
    for (let i = 0; i < n; i++) {
      let q = f.ids.get(w.q[i]);
      if (!q || q.dead || q.ghost || q.y > far || q.y < 0) {
        q = f.toughest(far, (o) => w.q.includes(o.i)) || f.toughest(far);
        w.q[i] = q ? q.i : 0;
        w.at[i] = 0;
        if (!q) continue;
      }
      w.at[i] += DT * f.rate;
      if (f.duo.has('point')) q.marked = f.t;
      const d = k.dmg * f.skillD * f.rate * (1 + f.s.twice) * Math.min(k.top, 1 + k.ramp * w.at[i]) * DT;
      if (k.through) {
        const len = Math.hypot(q.x - x, q.y - y) || 1, dx = (q.x - x) / len, dy = (q.y - y) / len;
        for (const o of f.z) { const t = (o.x - x) * dx + (o.y - y) * dy; if (o !== q && !o.dead && t > 0 && t < len && Math.abs((o.x - x) * dy - (o.y - y) * dx) < o.r + 0.1) f.hurt(o, d * 0.6, 'lecturer', 1); }
      }
      f.hurt(q, d, 'lecturer', 1);
    }
  },
  roadworker(f, k, w, x, y) {
    if (k.roller && (w.roll = (w.roll ?? 2) - DT * f.rate) <= 0 && f.close < 32) {
      w.roll = k.roller;
      f.air.push({ k: 'roller', who: 'roadworker', x: clamp(f.x, -3.4, 3.4), y: 1, d: k.dmg * 4 * f.skillD, t: 0, i: ++f.id });
      f.say('roller', {});
    }
    if ((w.cd -= DT * f.rate) > 0) return;
    const q = f.busiest(k.r, 26, 4);
    if (!q) return;
    w.cd = k.cd;
    for (let i = 0, n = k.n * each(f); i < n; i++) lob(f, 'tar', 'roadworker', x, y, (i && f.busiest(k.r, 26, 4)) || q, 0.7 + i * 0.1, { r: k.r * (1 + f.s.area), d: k.dmg * f.skillD, slow: k.slow, life: k.life });
  },
  cannonball(f, k, w, x, y) {
    if (w.out) return; // he has to be back before he can go again
    if ((w.cd -= DT * f.rate) > 0) return;
    const q = f.busiest(k.r, 30 * f.reach, 4);
    if (!q) return;
    w.cd = k.cd;
    w.out = 1;
    launch(f, { k: 'man', who: 'cannonball', r: k.r, d: k.dmg * f.skillD * (1 + f.s.twice), low: k.low, hops: k.hops }, x, y, q, 0.72);
    f.say('cannon', { x, y });
  },
  fortune(f, k, w, x, y) {
    if ((w.cd -= DT * f.rate) > 0) return;
    const been = [], far = 30 * f.reach, not = (o) => been.includes(o.i) || o.doom > f.t;
    for (let i = 0, n = k.n * each(f); i < n; i++) {
      // The toughest one first, and then whoever is closest. Whoever is big enough can have it more than once.
      const q = (i ? f.nearest(x, y + 3, far, not) : f.toughest(far, not)) || f.toughest(far, (o) => !o.h);
      if (!q) break;
      been.push(q.i);
      tell(f, q);
    }
    if (been.length) { w.cd = k.cd; f.say('cards', { x, y }); }
  },
  magician(f, k, w, x, y) {
    if ((w.hat = (w.hat ?? 1) - DT) <= 0) {
      const q = f.nearest(x, y, 26, (o) => o.h);
      if (q) { w.hat = k.every; rabbit(f, q, k.more); }
    }
    if ((w.cd -= DT * f.rate) > 0) return;
    const q = f.nearest(x, y, 24 * f.reach);
    if (!q) return;
    w.cd = k.cd;
    const n = k.n * each(f), a = aim(f, q, x, y, 30);
    for (let i = 0; i < n; i++) f.bullet('magician', x, y + 0.3, a + (i - (n - 1) / 2) * 0.13, k.dmg * f.skillD, { v: 30, range: 26 * f.reach, pierce: 2 });
  },
};

/** Somebody is told how it ends. `left` is how often it can be passed on from there. */
function tell(f, q, left) {
  const k = f.kits.fortune;
  if (!k) return;
  q.doom = f.t + Math.round(k.wait * 60);
  f.soon(k.wait, 'doom', q.i, left ?? k.pass);
}
/** And then it does. If they didn't live to see it, somebody else does. */
export function doom(f, i, left) {
  const k = f.kits.fortune, was = f.ids.get(i), q = was && !was.dead && !was.ghost ? was : f.nearest(f.x, 7, 30);
  if (!k || !q) return;
  const { x, y } = q, d = k.dmg * f.skillD * f.crit();
  f.say('doom', { x, y, r: q.r });
  const over = f.hurt(q, d, 'fortune', 1);
  if (k.r) f.around(x, y, k.r * (1 + f.s.area), (o) => { if (o !== q) f.hurt(o, d * 0.45, 'fortune', 1); });
  if (over && left > 0) for (let n = 0; n < 2; n++) { const o = f.nearest(x, y, 6, (o) => o.doom > f.t); if (o) tell(f, o, left - 1); }
}
/** It doesn't matter how tough they were. `more` of the others go along, each of them next to the one before. */
function rabbit(f, q, more) {
  const gone = (o) => { o.poof = 1; if (!f.hurt(o, (o.hp + 1) * 1e6, 'magician', 1)) { o.poof = 0; return; } f.air.push({ k: 'rabbit', x: o.x, y: o.y, to: o.x < 0 ? -1 : 1, t: 0 }); f.say('poof', { x: o.x, y: o.y }); };
  const { x, y } = q;
  gone(q);
  if (f.duo.has('cat')) f.around(x, y, 1.5, (o) => { if (!(o.doom > f.t)) tell(f, o); });
  if (f.duo.has('vanishing')) for (const o of f.z.filter((o) => o.ice > 0 && !o.h && !o.dead && o.y > 0 && o.y < 40).slice(0, 2)) gone(o);
  for (let at = q; more > 0 && at; more--) { at = f.nearest(at.x, at.y, 2, (o) => o.h); if (at) gone(at); }
}
/** Off he goes. */
function launch(f, a, x, y, to, secs) {
  f.air.push({ ...a, i: ++f.id, x, y, x0: x, y0: y, x1: clamp(to.x, -4.6, 4.6), y1: Math.max(2, to.y - coming(f, to) * secs), t: 0, T: Math.round(secs * 60) });
}

/** A flamethrower and an ice cream machine are the same thing, really. */
function spray(f, k, w, x, y, fn) {
  const len = k.len * f.reach;
  if (w.off > 0) { w.off -= DT * f.rate; w.hot = 0; return; }
  const q = f.nearest(x, y, len + 1.5);
  w.hot = q ? 1 : 0;
  if (!q) return;
  w.a = turnTo(w.a || 0, clamp(aim(f, q, x, y, 60), -1.25, 1.25), 0.09);
  w.on = (w.on || 0) + DT;
  if (k.off > 0 && w.on >= k.on) { w.on = 0; w.off = k.off; }
  if ((w.cd -= DT * f.rate) > 0) return;
  w.cd = 0.1;
  const m = 1 + f.s.twice;
  for (const o of f.z) {
    const dx = o.x - x, dy = o.y - y, far = Math.hypot(dx, dy);
    if (o.dead || o.ghost || far > len + o.r || (far > 0.8 && Math.abs(Math.atan2(dx, dy) - w.a) > k.fan + o.r / far)) continue;
    fn(o, m);
  }
}

// ---- Drones, dogs and bees

/** Makes sure there are as many as there should be. Visitors (with a `left`) don't count. */
function flock(f, k, n) {
  let have = 0;
  for (let i = f.pets.length - 1; i >= 0; i--) if (f.pets[i].k === k && !f.pets[i].left) { if (have >= n) f.pets.splice(i, 1); else f.pets[i].n = have++; }
  for (; have < n; have++) f.pets.push({ k, x: f.x + f.dice.range(-1, 1), y: 0.5, q: 0, cd: f.dice.next(), n: have, t: 0 });
}
export function bee(f, x, y, secs) {
  let n = 0;
  for (const p of f.pets) if (p.left) n++;
  if (n < 14) f.pets.push({ k: 'bee', x, y, q: 0, cd: 0, n: 0, t: 0, left: Math.round(secs * 60) });
}
const PET = {
  drone(f, p) {
    const k = f.kits.gamer;
    if (!k || f.w.gamer.down) return false;
    const to = clamp(f.x * 0.55 + (p.n - (k.n - 1) / 2) * Math.min(1.7, 8.6 / k.n), -4.6, 4.6);
    p.x += (to - p.x) * 0.06;
    p.y += (6.4 + (p.n % 2) * 1.7 + Math.sin(f.t * 0.05 + p.n * 1.3) * 0.3 - p.y) * 0.06;
    const q = f.nearest(p.x, p.y, 17 * f.reach);
    const d = k.dmg * f.skillD * (1 + f.s.pets);
    if (k.bombs && (p.b = (p.b ?? 1 + p.n * 0.3) - DT * f.rate) <= 0 && q) { p.b = 3; lob(f, 'bomb', 'gamer', p.x, p.y, q, 0.45, { r: 1.25, d: d * 4.5 }); }
    if (p.volley > 0 && q) { f.bullet('gamer', p.x, p.y, aim(f, q, p.x, p.y) + (p.volley - 2) * 0.12, d, { range: 20 * f.reach }); p.volley--; }
    if ((p.cd -= DT * f.rate * k.rate * (1 + f.s.twice)) > 0) return true;
    p.cd = 0;
    if (!q) return true;
    p.cd = 1;
    p.t++;
    if (f.duo.has('overclock') && p.t % 4 === 0) f.spark(q, d * 1.2, 3, 'gamer', 3.4, 0, [p.x, p.y]);
    else f.bullet('gamer', p.x, p.y, aim(f, q, p.x, p.y), d, { range: 20 * f.reach });
    return true;
  },
  dog(f, p) {
    const k = f.kits.dogwalker, w = f.w.dogwalker;
    if (!k || w.down) return false;
    let q = f.ids.get(p.q);
    if (!q || q.dead || q.ghost || q.y > 40 || q.y < -1) {
      p.on = 0;
      const taken = f.pets.filter((o) => o.k === 'dog' && o !== p).map((o) => o.q);
      q = f.nearest(p.x, Math.max(p.y, 3), 30, (o) => taken.includes(o.i) || (o.h && !k.big)) || f.nearest(p.x, p.y, 30, (o) => o.h && !k.big);
      p.q = q ? q.i : 0;
    }
    const mad = k.frenzy ? Math.min(1.5, 1 + (w.caught || 0) * 0.01) : 1;
    const tx = q ? q.x : f.x + (p.n % 2 ? 1 : -1) * (f.rad + 0.5 + p.n * 0.2), ty = q ? q.y - 0.2 : 1 + p.n * 0.4;
    const dx = tx - p.x, dy = ty - p.y, far = Math.hypot(dx, dy), go = Math.min(1, (k.v * mad * DT) / (far || 1));
    p.x += dx * go;
    p.y += dy * go;
    p.a = Math.atan2(dx, dy);
    if (!q || far > q.r + 0.55) return true;
    if (!p.on) {
      p.on = 1;
      p.cd = 0;
      w.caught = (w.caught || 0) + 1;
      if (f.duo.has('vet') && !q.h && ++f.count.vet >= 15) { f.count.vet = 0; q.dead = 1; f.say('vet', { x: q.x, y: q.y }); f.join(1, q.x, q.y); return true; }
    }
    if (!q.h) f.stun(q, 0.1);
    if ((p.cd -= DT * f.rate * k.rate * mad * (1 + f.s.twice)) > 0) return true;
    p.cd = 1;
    f.hurt(q, k.dmg * f.skillD * (1 + f.s.pets) * (1 + k.big) * (f.duo.has('beagles') ? 1.25 : 1) * f.crit(), 'dogwalker', 1);
    return true;
  },
  bee(f, p) {
    const k = f.kits.beekeeper || { dmg: 17, rate: 1.7 };
    if (!p.left && (!f.kits.beekeeper || f.w.beekeeper.down)) return false;
    if (p.left && --p.left <= 0) return false;
    let q = f.ids.get(p.q);
    if (!q || q.dead || q.ghost || q.y > 34 || q.y < 0) {
      const open = f.z.filter((o) => !o.dead && !o.ghost && o.y > 1 && o.y < 26);
      q = open.length ? f.dice.pick(open) : null;
      p.q = q ? q.i : 0;
    }
    p.t++;
    const tx = q ? q.x : f.x + Math.sin(f.t * 0.05 + p.n * 1.7) * 2, ty = q ? q.y : 2.5 + Math.cos(f.t * 0.06 + p.n) * 1.5;
    const dx = tx - p.x + Math.sin(p.t * 0.3 + p.n) * 0.7, dy = ty - p.y + Math.cos(p.t * 0.27 + p.n * 2) * 0.7, far = Math.hypot(dx, dy) || 1, go = Math.min(far, 15 * DT);
    p.x += (dx / far) * go;
    p.y += (dy / far) * go;
    p.a = Math.atan2(dx, dy);
    p.cd -= DT * f.rate * k.rate * (1 + f.s.twice);
    if (!q || p.cd > 0 || Math.hypot(q.x - p.x, q.y - p.y) > q.r + 0.75) return true;
    p.cd = 1;
    const over = f.hurt(q, k.dmg * f.skillD * (1 + f.s.pets) * (f.duo.has('beagles') ? 1.25 : 1) * f.crit(), 'beekeeper', 1);
    if (over && k.hatch) bee(f, q.x, q.y, 9);
    if (f.duo.has('honey') && f.kits.chef && !q.dead) f.burn(q, f.kits.chef.burn * f.skillD, 'chef');
    if (f.dice.chance(0.4)) p.q = 0;
    return true;
  },
};

// ---- Everything in the air, or rolling along

const FLY = {
  lob(f, a) {
    const k = ++a.t / a.T;
    a.x = a.x0 + (a.x1 - a.x0) * k;
    a.y = a.y0 + (a.y1 - a.y0) * k;
    if (k < 1) return true;
    if (a.look === 'tar') { f.pools.push({ k: 'tar', x: a.x, y: a.y, r: a.r, t: Math.round(a.life * 60), T: Math.round(a.life * 60), d: a.d, slow: a.slow, who: a.who }); return false; }
    if (a.look === 'pipe') { Object.assign(a, { k: 'bomb', t: 0 }); return true; }
    f.boom(a.x, a.y, a.r, a.d, a.who);
    if (a.bits) for (let i = 0; i < a.bits; i++) { const t = (i / a.bits) * 6.283 + 0.6; f.air.push({ k: 'lob', look: 'bit', who: a.who, x: a.x, y: a.y, x0: a.x, y0: a.y, x1: clamp(a.x + Math.cos(t) * 2.1, -4.8, 4.8), y1: a.y + Math.sin(t) * 2.1 - 1.4, t: 0, T: 17, r: a.r * 0.72, d: a.d * 0.42 }); }
    return false;
  },
  bomb(f, a) {
    a.y -= f.pace * DT;
    a.t++;
    let near = a.y < 2 || a.t > 420;
    if (!near && a.t > 8) f.around(a.x, a.y, 0.75, () => { near = true; });
    if (!near) return true;
    const tar = f.duo.has('roadworks') && f.pools.some((o) => o.k === 'tar' && Math.hypot(o.x - a.x, o.y - a.y) < o.r + 0.3);
    f.boom(a.x, a.y, a.r, a.d * f.crit() * (tar ? 2 : 1), a.who);
    const k = f.duo.has('roadworks') && f.kits.roadworker;
    if (k) f.pools.push({ k: 'tar', x: a.x, y: a.y, r: k.r * 0.6, t: 150, T: 150, d: k.dmg * f.skillD * 0.5, slow: k.slow, who: 'roadworker' });
    if (a.geyser) { f.say('geyser', { x: a.x, y: a.y }); f.around(a.x, a.y, a.r * 1.3, (q) => { f.push(q, 4); f.stun(q, 0.7); }); }
    if (f.duo.has('wetfloor')) { f.around(a.x, a.y, a.r * 1.7, (q) => f.stun(q, 1)); const q = f.nearest(a.x, a.y, 4); if (q) f.spark(q, a.d, 9, 'plumber', 3.4, 0, [a.x, a.y]); }
    return false;
  },
  rocket(f, a) {
    a.t++;
    let q = f.ids.get(a.q);
    if (!q || q.dead || q.ghost || q.y < 0) { q = f.nearest(a.x, a.y, 24); a.q = q ? q.i : 0; }
    const v = Math.min(27, 13 + a.t * 0.4);
    if (q) {
      const dx = q.x - a.x, dy = q.y - a.y, far = Math.hypot(dx, dy), k = Math.min(1, 0.04 + a.t * 0.004);
      a.vx += ((dx / (far || 1)) * v - a.vx) * k;
      a.vy += ((dy / (far || 1)) * v - a.vy) * k;
      if (far < q.r + 0.55) a.t = 999;
    }
    a.x += a.vx * DT;
    a.y += a.vy * DT;
    if (a.t < 170) return true;
    f.boom(a.x, a.y, a.r, a.d * f.crit(), a.who);
    if (a.stars) for (let i = 0; i < 6; i++) f.bullet('fireworks', a.x, a.y, (i / 6) * 6.283 + 0.3, a.d * 0.2, { v: 20, range: 4.5, pierce: 1 });
    return false;
  },
  saw(f, a) {
    a.t++;
    a.x += a.vx * DT;
    a.y += a.vy * DT;
    if (Math.abs(a.x) > R - a.r * 0.6) { a.x = Math.sign(a.x) * (R - a.r * 0.6); a.vx *= -1; f.say('clang', { x: a.x, y: a.y }); }
    if (a.back && a.vy > 0 && a.y > 26) a.vy *= -1;
    f.around(a.x, a.y, a.r, (q) => {
      if (q.sawn > f.t) return;
      q.sawn = f.t + 14;
      const cold = f.duo.has('cuts') && a.who === 'carpenter';
      f.hurt(q, a.d * f.crit() * (cold && (q.chill > 0.05 || q.ice > 0) ? 2 : 1) * (q.h && f.duo.has('half') ? 3 : 1), a.who, 1);
      if (cold && !q.dead) f.chill(q, 0.25 * (1 + f.s.coldX), 'icecream');
    });
    for (const o of f.things) if (o.hp > 0 && !((o.sawn || 0) > f.t) && Math.hypot(o.x - a.x, o.y - a.y) < a.r + o.w) { o.sawn = f.t + 14; f.dent(o, a.d); }
    return a.y < 36 && a.y > -3;
  },
  ball(f, a) {
    a.t++;
    let q = f.ids.get(a.q);
    if (!q || q.dead || q.ghost) { q = f.nearest(a.x, a.y, 7, (o) => a.been.includes(o.i)) || f.nearest(a.x, a.y, 7); if (!q) return false; a.q = q.i; }
    const dx = q.x - a.x, dy = q.y - a.y, far = Math.hypot(dx, dy), go = Math.min(1, (23 * DT) / (far || 1));
    a.x += dx * go;
    a.y += dy * go;
    if (far > q.r + 0.4) return a.t < 400;
    f.hurt(q, a.d * f.crit(), a.who, 1);
    f.push(q, 0.5);
    f.say('bonk', { x: a.x, y: a.y });
    a.d *= 1 + (a.grow || 0);
    a.been = [...a.been.slice(-5), q.i];
    if (--a.hops <= 0) return false;
    const next = f.nearest(a.x, a.y, 6.5, (o) => a.been.includes(o.i)) || f.nearest(a.x, a.y, 6.5, (o) => o === q);
    if (a.split) { a.split = 0; const twin = f.nearest(a.x, a.y, 6.5, (o) => a.been.includes(o.i) || o === next); f.air.push({ ...a, been: [...a.been], q: (twin || next)?.i || 0 }); }
    if (!next) { a.q = q.dead ? 0 : q.i; return a.q > 0; }
    a.q = next.i;
    return true;
  },
  man(f, a) {
    const k = ++a.t / a.T;
    a.x = a.x0 + (a.x1 - a.x0) * k;
    a.y = a.y0 + (a.y1 - a.y0) * k;
    if (a.low) f.around(a.x, a.y, 0.9, (q) => { if (q.flown !== a.i) { q.flown = a.i; f.hurt(q, a.d * 0.4, a.who, 1); } });
    if (k < 1) return true;
    f.boom(a.x, a.y, a.r, a.d * f.crit(), a.who);
    if (f.duo.has('opening') && f.kits.fireworks) { const { r, dmg } = f.kits.fireworks; for (let i = 0; i < 3; i++) f.air.push({ k: 'rocket', who: 'fireworks', x: a.x, y: a.y, vx: (i - 1) * 9, vy: 9, q: 0, r, d: dmg * f.skillD, stars: 0, t: 0 }); }
    if (f.duo.has('net') && f.bitten > 0) { const n = Math.min(2, f.bitten); f.bitten -= n; f.join(n); f.say('cured', { n }); }
    const to = a.hops > 0 && f.busiest(a.r, 32, 4);
    if (to) { const { k: _, x, y, ...rest } = a; launch(f, { ...rest, k: 'man', hops: a.hops - 1 }, x, y, to, 0.5); return false; }
    Object.assign(a, { k: 'back', t: 0 });
    return true;
  },
  /** And home on foot. */
  back(f, a) {
    const dx = f.x - a.x, dy = -a.y, far = Math.hypot(dx, dy) || 1, go = 15 * f.rate * DT;
    a.x += (dx / far) * go;
    a.y += (dy / far) * go;
    if (++a.t < 240 && far > 1) return true;
    if (f.w.cannonball) f.w.cannonball.out = 0;
    return false;
  },
  rabbit(f, a) { a.t++; a.x += a.to * 5 * DT; a.y += (Math.sin(a.t * 0.2) - 2) * DT; return Math.abs(a.x) < 7 && a.t < 150; },
  roller(f, a) {
    a.y += 9 * DT;
    for (const q of f.z) if (!q.dead && q.rolled !== a.i && Math.abs(q.x - a.x) < 1.5 + q.r * 0.5 && Math.abs(q.y - a.y) < 1.1 + q.r) { q.rolled = a.i; f.hurt(q, a.d, a.who, 1); if (!q.dead) f.push(q, 3); }
    return a.y < 44;
  },
  bike(f, a) {
    a.t++;
    const s = a.t / 60, up = s < 1.7, k = up ? s / 1.7 : 2 - s / 1.7;
    a.x = Math.sin(s * 3.3 + a.ph) * 3.7;
    a.y = k * 44;
    a.back = up ? 0 : 1;
    f.around(a.x, a.y, 1.7, (q) => { if (q.rode === a.i * 2 + a.back) return; q.rode = a.i * 2 + a.back; f.hurt(q, a.d, 'trick', 1); f.push(q, 2); });
    if (a.more && a.t % 8 === 0) f.pools.push({ k: 'fire', x: a.x, y: a.y, r: 1.2, t: 260, T: 260, d: a.d * 0.12, who: 'trick' });
    return s < 3.4;
  },
};

/** The ones on our side walk up the road and hold on to whoever they meet. */
function mate(f, m) {
  m.t++;
  if (m.t % 12 === 1 || !m.q) m.q = f.nearest(m.x, m.y, 9)?.i || 0;
  const q = f.ids.get(m.q);
  if (!q || q.dead) { m.q = 0; m.y += 2.6 * DT; return m.y < 46 && m.t < 1500 && m.hp > 0; }
  const dx = q.x - m.x, dy = q.y - m.y, far = Math.hypot(dx, dy);
  if (far > q.r + 0.5) { m.x += (dx / far) * 4.4 * DT; m.y += (dy / far) * 4.4 * DT; return m.t < 1500; }
  f.hurt(q, m.d * DT, 'mates', 1);
  if (!q.h) f.stun(q, 0.08);
  m.hp -= (q.h ? 90 : 26) * f.tough * DT;
  return m.hp > 0;
}

export function skills(f) {
  if (f.end) return;
  const { sp } = f.b;
  for (let i = 0; i < sp.length; i++) {
    const id = sp[i].id, w = f.w[id];
    if (w.down) continue;
    f.slot(i + 1);
    WORK[id](f, f.kits[id], w, f.sx, f.sy);
  }
}
export function travel(f) {
  let n = 0;
  for (let i = 0; i < f.air.length; i++) { const a = f.air[i]; if (FLY[a.k](f, a)) f.air[n++] = a; }
  f.air.length = n;
  n = 0;
  for (let i = 0; i < f.pets.length; i++) { const p = f.pets[i]; if (PET[p.k](f, p)) f.pets[n++] = p; }
  f.pets.length = n;
  n = 0;
  for (let i = 0; i < f.mates.length; i++) { const m = f.mates[i]; if (mate(f, m)) f.mates[n++] = m; }
  f.mates.length = n;
}

// ---- The tricks

const TRICKS = {
  sarge(f, more, D) {
    f.say('plane', {});
    const n = more ? 30 : 15;
    for (let i = 0; i < n; i++) f.soon(0.35 + (i / n) * 1.5, 'boom', f.dice.range(-4.2, 4.2), 4 + (i / n) * 40, 2.6, D * 0.62, 'trick', 1);
  },
  nana(f, more) { f.last('tea', more ? 8 : 5); f.join(more ? 10 : 5); },
  kiki(f, more) { if (more) f.last('live', 9); else f.until.live = f.t + 1; f.join(more ? 20 : 12); },
  tim(f, more) { f.last('coffee', more ? 9 : 6); },
  lolly(f, more) {
    const s = more ? 6 : 4;
    f.last('stop', s);
    if (more) f.last('stunned', s);
    f.zones = [];
    for (const q of f.z) if (q.air > 0) q.air = q.up = 0; // whoever was in the air comes down where they are
  },
  rocco(f, more, D) { f.air.push({ k: 'bike', x: f.x, y: 0, ph: f.dice.next() * 6, t: 0, i: ++f.id, d: D * 1.15, more: more ? 1 : 0 }); },
  baron(f, more, D) {
    f.last('evict', 0.2);
    f.count.rent = 0;
    for (const q of f.z) if (!q.dead && q.y > 0 && q.y < 50) f.hurt(q, D * (more ? 1.5 : 0.75), 'trick', 1);
  },
  crook(f, more) {
    for (let i = more ? 20 : 10; i > 0; i--) {
      const q = f.nearest(f.x, 6, 40, (o) => o.h);
      if (!q) break;
      f.kill(q, 'trick');
      f.turn(q.x, q.y, q.k);
    }
  },
  keith(f, more) { for (let i = more ? 24 : 12; i > 0; i--) f.turn(f.dice.range(-4.3, 4.3), f.dice.range(3, 9), 'shambler'); },
};
export function trick(f, leader, more) {
  const id = leader === 'oops' ? f.dice.pick(Object.keys(TRICKS)) : leader;
  f.say('trick', { id, by: leader, more });
  TRICKS[id](f, more, f.might * (0.6 + 0.4 * f.dmg));
}
