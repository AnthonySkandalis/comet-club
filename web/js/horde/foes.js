// The other side: how each kind of zombie walks, what it does when it gets close, and what happens when it falls.
import { ZOMBIES } from './data.js';
import { clamp } from './rules.js';
import { DT, R, FAR } from './road.js';
import { bee } from './skills.js';
import { boss, fallen } from './bosses.js';

const HOLD = { hold: 1 }; // keeps its distance: walks back as fast as the crew walks on
const MOST = 320; // a phone can only draw so many
/** How close you have to be to a mascot to feel better. */
export const HUG = 3.2;
const ELITE = { hp: 0, v: 3.4, r: 1.05, cost: 14, heavy: 1, bite: 4 };

export function spawn(f, k, x, y, o = {}) {
  const def = ZOMBIES[k] || ELITE;
  const hp = (def.hp ? def.hp * f.tough : f.might * 11) * (o.hp || 1) * f.foe;
  // Whoever there is no room for lends one of the others a hand.
  for (let i = 0; i < 5 && f.z.length >= MOST && !def.heavy; i++) {
    const q = f.dice.pick(f.z);
    if (!q.h && !q.boss && !q.dead) { q.hp += hp; q.max += hp; q.c += o.c ?? def.cost; return q; }
  }
  const q = {
    i: ++f.id, k, x: clamp(x, -4.6, 4.6), y, r: def.r * (o.size || 1), hp, max: hp, c: o.c ?? def.cost, ph: f.dice.next() * 6.28, t: 0,
    v: def.v * (o.v || 1) * f.dice.range(0.88, 1.12) * (1 + 0.05 * f.world), b: (def.bite || 1) + (def.heavy ? f.s.bite : 0) + Math.floor(Math.max(0, f.world - 2) / 3), // the further, the hungrier: nobody walks for ever
  };
  if (def.heavy) q.h = 1;
  if (def.armour) q.a = def.armour * f.tough;
  if (def.shield) q.sh = q.shm = def.shield * f.tough;
  if (o.inner) q.inner = o.inner;
  if (o.size) q.size = o.size;
  if (k === 'elite') {
    Object.assign(q, { elite: 1, look: o.look, traits: o.traits, name: o.name, calm: 0, cd: 1.4, n: 0 });
    if (o.traits.includes('swift')) q.v *= 2;
    if (o.traits.includes('tough')) q.a = 9 * f.tough;
    if (o.traits.includes('shielded')) q.sh = q.shm = hp * 0.24;
    f.count.elite++;
  }
  // The banana skins are out on the road already.
  if (f.s.slip && !q.h && f.dice.chance(f.s.slip)) q.slip = f.dice.range(12, 40);
  f.z.push(q);
  f.ids.set(q.i, q);
  if (!f.met[k] && ZOMBIES[k]) { f.met[k] = 1; f.say('new', { z: k }); }
  return q;
}

const inCrew = (f, x, y, r) => Math.hypot(x - f.x, y) < f.rad * 0.92 + r;

/** What is on their minds. Nothing means: walk on. HOLD means: stay over there. A { vx, vy } is how to go instead. */
const MIND = {
  dog: (f, q) => (q.y > 4 ? { vx: Math.cos(q.t * 0.11 + q.ph) * 5.2 + clamp(f.x - q.x, -1, 1) * 1.4, vy: -q.v } : null),
  spitter(f, q) {
    if (q.y > 17.5 || q.n >= 4) return null;
    if ((q.cd = (q.cd ?? 0.7) - DT) <= 0) {
      q.cd = 3.5;
      q.n = (q.n || 0) + 1;
      const z = f.warn({ shape: 'disc', x: f.beside(f.x + f.dice.range(-0.5, 0.5), 1.15), y: 0, r: 1.15, T: 1.35, bite: 2, look: 'spit' });
      f.say('throw', { look: 'spit', x: q.x, y: q.y, x2: z.x, y2: 0, T: z.T });
    }
    return HOLD;
  },
  leaper(f, q) {
    if (q.air > 0) {
      const k = 1 - --q.air / q.T;
      q.up = k > 0.35 ? 4 * ((k - 0.35) / 0.65) * (1 - (k - 0.35) / 0.65) * 3 : 0;
      const g = clamp((k - 0.35) / 0.65, 0, 1);
      q.x = q.x0 + (q.x1 - q.x0) * g;
      q.y = q.y0 * (1 - g);
      if (q.air > 0) return { vx: 0, vy: f.pace };
      q.up = 0;
      if (f.caught({ shape: 'disc', x: q.x, y: 0, r: 0.95 })) { f.lose(f.harm(2), q.x, 0, 'leaper'); gone(f, q); }
      return { vx: 0, vy: -q.v };
    }
    if (q.did || q.y > 14 || q.y < 6) return null;
    q.did = 1;
    const z = f.warn({ shape: 'disc', x: f.beside(f.x, 0.95), y: 0, r: 0.95, T: 1.05, bite: 0, look: 'leap', by: q.i });
    Object.assign(q, { air: z.T, T: z.T, x0: q.x, y0: q.y, x1: z.x });
    return { vx: 0, vy: f.pace };
  },
  soldier(f, q) {
    if (q.y > 22 || q.n >= 5) return null;
    if ((q.cd = (q.cd ?? 0.8) - DT) <= 0) {
      q.cd = 3.6;
      q.n = (q.n || 0) + 1;
      aimAt(f, q, { r: 0.42, T: 1.15, bite: 2, look: 'gun' });
    }
    return HOLD;
  },
  charger(f, q) {
    if (q.run) {
      q.go--;
      if (q.go > q.run) return HOLD;
      const k = 1 / Math.max(1, q.run);
      return { vx: q.go > 0 ? ((q.x1 - q.x0) * k) / DT : 0, vy: -(q.y0 * k) / DT + f.pace };
    }
    if (q.y > 24) return null;
    const z = aimAt(f, q, { r: 1, T: 2, bite: 5 + f.s.bite, look: 'rush' });
    Object.assign(q, { run: 48, go: z.T, x0: q.x, y0: q.y, x1: z.x2, b: 0 });
    return HOLD;
  },
  doctor(f, q) {
    if (q.y > 25) return null;
    if ((q.cd = (q.cd ?? 1.5) - DT) <= 0) {
      q.cd = 2.6;
      const open = f.graves.filter((g) => f.t - g[0] < 540 && Math.hypot(g[2] - q.x, g[3] - f.far - q.y) < 14 && g[3] - f.far > 8);
      if (open.length) {
        const g = f.dice.pick(open);
        f.graves.splice(f.graves.indexOf(g), 1);
        spawn(f, g[1], g[2], g[3] - f.far, { hp: 0.6, c: 0 });
        f.say('back', { x: g[2], y: g[3] - f.far, x2: q.x, y2: q.y });
      }
    }
    return q.t > 1500 ? null : HOLD;
  },
  phantom(f, q) { q.ghost = (q.t + q.ph * 20) % 130 > 74 && q.y > 1.5 ? 1 : 0; return null; },
  clown(f, q) {
    if (q.hop > 0) { q.hop--; return { vx: q.to, vy: -q.v }; }
    if (q.hit > 0 && q.y > 2 && !(q.still > q.t)) { q.hop = 15; q.still = q.t + 75; q.to = (q.x > 2 ? -1 : q.x < -2 ? 1 : f.dice.pick([-1, 1])) * f.dice.range(7, 11); f.say('honk', { x: q.x, y: q.y }); }
    return null;
  },
  /** Stays behind his wall for as long as there is one, and then he thinks of another. */
  mime(f, q) {
    if (q.y > 33 || q.y < 6) return null;
    if (f.things.some((o) => o.by === q.i && !o.gone)) return { vx: 0, vy: 0 };
    if ((q.cd = (q.cd ?? 0.1) - DT) <= 0 && !(q.n >= 3)) {
      q.cd = 2.6;
      q.n = (q.n || 0) + 1;
      const hp = Math.round(230 * f.tough);
      f.things.push({ k: 'glass', by: q.i, x: clamp(q.x, -3.2, 3.2), y: q.y - 1.4, w: 1.7, hp, max: hp });
      f.say('mime', { x: q.x, y: q.y - 1.4 });
    }
    return null;
  },
  dodgem(f, q) {
    if (Math.abs(q.x) > 4.1) q.to = -Math.sign(q.x);
    return { vx: (q.to ||= q.ph > 3.14 ? 1 : -1) * 4.2, vy: -q.v };
  },
  nest(f, q) {
    if (q.y < 46 && (q.cd = (q.cd ?? 0.6) - DT) <= 0) { q.cd = 1; spawn(f, 'crawler', q.x + f.dice.range(-1, 1), q.y - 0.8, { c: 0.2 }); }
    return { vx: 0, vy: 0 };
  },
  elite(f, q) {
    const has = (t) => q.traits.includes(t);
    q.calm++;
    if (has('healing') && q.hp < q.max) q.hp = Math.min(q.max, q.hp + q.max * 0.014 * DT);
    if (has('shielded') && q.sh <= 0 && q.calm > 170) { q.sh = q.shm; f.say('shieldup', { x: q.x, y: q.y }); }
    if (has('popular') && q.y < 30 && (q.pal = (q.pal ?? 2) - DT) <= 0) { q.pal = 4.6; for (let i = 0; i < 4; i++) spawn(f, 'runner', q.x + (i - 1.5) * 1.1, q.y + 1.5, { c: 0.5 }); f.say('call', { x: q.x, y: q.y }); }
    if (q.y > 14.5) return null;
    if (q.t > 60 * 21) { q.v = 1.5; return null; } // enough talking
    if ((q.cd -= DT * (has('swift') ? 2 : 1)) <= 0) {
      q.cd = 2.7;
      q.n++;
      const two = q.n % 3 === 0;
      const z = f.warn({ shape: 'disc', x: two ? clamp(f.x, -4, 4) : f.beside(f.x, 1.75), y: 0, r: two ? 1.25 : 1.75, T: 1.4, bite: two ? 2 : 4, look: has('blazing') ? 'fire' : 'rock', ...(has('blazing') ? { pool: 'blaze', stay: 3 } : null) });
      f.say('throw', { look: has('blazing') ? 'fire' : 'rock', x: q.x, y: q.y, x2: z.x, y2: 0, T: z.T });
      if (two) for (const d of [-2.7, 2.7]) if (Math.abs(z.x + d) < 4.8) f.warn({ shape: 'disc', x: z.x + d, y: 0, r: 1.25, T: 1.75, bite: 2, look: has('blazing') ? 'fire' : 'rock' });
    }
    return { vx: Math.sin(q.t * 0.02) * (has('swift') ? 3.2 : 1.6), vy: f.pace };
  },
  clone(f, q) {
    if (q.y > 16) return null;
    if ((q.cd = (q.cd ?? 1 + q.ph * 0.2) - DT) <= 0) {
      q.cd = 3.2;
      const z = f.warn({ shape: 'disc', x: f.beside(f.x + f.dice.range(-1, 1), 1.2), y: 0, r: 1.2, T: 1.35, bite: 2, look: 'spit' });
      f.say('throw', { look: 'spit', x: q.x, y: q.y, x2: z.x, y2: 0, T: z.T });
    }
    return { vx: Math.sin(q.t * 0.025 + q.ph) * 1.4, vy: f.pace };
  },
};
/** Marks a line from somebody to where the crew is standing now. */
export function aimAt(f, q, o) { return f.warn({ shape: 'line', x: q.x, y: q.y, x2: f.beside(f.x, o.r), y2: -1.5, by: q.i, ...o }); }

/** Gone, without anybody getting the credit. */
function gone(f, q) {
  q.dead = 1;
  f.say('dead', { i: q.i, x: q.x, y: q.y, z: q.k, r: q.r, h: q.h, who: 'crew' });
}

function touch(f, q) {
  if (q.k === 'nest') { f.lose(f.harm(q.b), q.x, q.y, 'nest'); gone(f, q); return; }
  if (q.h) {
    // The big ones don't stop at one.
    if (!q.b) return;
    q.y = Math.max(q.y, Math.sqrt(Math.max(0, (f.rad * 0.92 + q.r * 0.6) ** 2 - (q.x - f.x) ** 2)) - 0.02);
    if (f.on('tea') || q.ice > 0 || q.stun > 0) return;
    if ((q.chew = (q.chew ?? 0.12) - DT) <= 0) { q.chew = 0.62; f.lose(q.b, q.x, q.y - q.r, q.k); f.say('chew', { x: q.x, y: q.y }); }
    return;
  }
  if (q.ice > 0) { q.ghost = 0; f.hurt(q, 1e9, q.iced || 'crowd', 1); return; } // frozen solid: they break when somebody walks into them
  if (q.k === 'dodgem') {
    if (q.py > 5) return; // already on his way back
    f.lose(q.b, q.x, q.y, q.k);
    q.n = (q.n || 0) + 1;
    if (q.n > 2) { gone(f, q); return; }
    Object.assign(q, { py: 25, to: q.x < f.x ? -1 : 1 });
    f.say('bump', { x: q.x, y: q.y });
    return;
  }
  f.lose(q.b, q.x, q.y, q.k);
  gone(f, q);
}

export function walk(f) {
  const { s } = f;
  const stop = f.on('stop');
  const at = (k) => f.z.filter((q) => q.k === k && !q.dead && !(q.ice > 0) && !(q.stun > 0) && q.y < 48);
  const loud = at('screamer'), safe = at('mascot');
  const pools = f.pools.filter((o) => o.k === 'tar' || o.k === 'fire');
  for (let i = 0; i < f.z.length; i++) {
    const q = f.z[i];
    if (q.dead) continue;
    if (q.hit > 0) q.hit--;
    if (q.fire > 0) { q.fire -= DT; if (f.hurt(q, q.fd * DT, q.fw, 1)) continue; }
    let go = stop ? 0 : 1, slow = 1 - s.slow; // how much of their own walking they do, and how fast all of it goes
    if (q.ice > 0) { q.ice -= DT; go = 0; }
    else if (q.chill > 0) { go *= 1 - 0.6 * q.chill; q.chill = Math.max(0, q.chill - DT * 0.2); }
    if (q.stun > 0) { q.stun -= DT; go = 0; }
    for (const o of pools) {
      if (q.up > 0 || q.k === 'stilts' || (o.x - q.x) ** 2 + (o.y - q.y) ** 2 > (o.r + q.r * 0.5) ** 2) continue;
      if (o.k === 'tar') { if (!q.boss) go *= 1 - o.slow * (q.h ? 0.5 : 1); if (f.duo.has('hottar') && f.kits.chef) f.burn(q, f.kits.chef.burn * f.skillD * 3, 'chef', 2); }
      if (o.k === 'fire') f.burn(q, o.d, o.who, 1.2);
      else if (f.hurt(q, o.d * DT, o.who, 1)) break;
    }
    if (q.dead) continue;
    if (q.boss) { if (!stop) { q.t++; boss(f, q); } continue; }
    if (q.slip && q.y < q.slip) { q.slip = 0; f.stun(q, 1.1); f.say('slip', { x: q.x, y: q.y }); }
    for (const l of loud) if (l !== q && (l.x - q.x) ** 2 + (l.y - q.y) ** 2 < 42) { go *= 1.75; break; }
    for (const m of safe) if (m !== q && (m.x - q.x) ** 2 + (m.y - q.y) ** 2 < HUG * HUG) { q.safe = f.t; break; }
    let vx = 0, vy = -q.v, still = go === 0;
    if (!still) {
      q.t++;
      const want = MIND[q.k]?.(f, q);
      if (q.dead) continue;
      if (want === HOLD) { vx = Math.sin(q.t * 0.03 + q.ph) * 0.7; vy = f.pace; go = 1; }
      else if (want) { vx = want.vx; vy = want.vy; if (vy > 0 || q.run) go = slow = 1; }
      else {
        // They notice you when they get close, and everybody walks a little crooked.
        const near = clamp(1 - q.y / 27, 0, 1);
        vx = clamp(f.x - q.x, -1, 1) * (0.12 + near * (1 + 0.35 * q.v)) + Math.sin(q.t * 0.05 + q.ph) * 0.3;
      }
    }
    q.near = (f.pace - vy * go) * slow;
    q.dx = vx * go * slow * DT;
    q.dy = -q.near * DT;
    if (q.py > 0) { q.dy += q.py * DT; q.py = Math.max(0, q.py - 26 * DT); }
    if (q.air > 0) { q.dx = 0; q.dy = 0; continue; }
    q.x = clamp(q.x + q.dx, -R + q.r * 0.6, R - q.r * 0.6);
    q.y = Math.min(FAR + 22, q.y + q.dy);
    if (q.y < f.rad + q.r && q.y > -f.rad && inCrew(f, q.x, q.y, q.r * 0.5)) touch(f, q);
  }
  apart(f);
}

/** Nobody stands inside anybody else, or inside a crate. */
function apart(f) {
  const { head, link, z } = f;
  for (let i = f.t & 1; i < z.length; i += 2) {
    const q = z[i];
    if (q.dead || q.air > 0 || q.y > FAR) continue;
    const cx = clamp(Math.floor(q.x + 6), 0, 11), cy = clamp(Math.floor(q.y + 9), 0, 73);
    for (let k = 0; k < 4; k++) {
      const ax = cx + (k & 1), ay = cy + (k >> 1);
      if (ax > 11 || ay > 73) continue;
      for (let j = head[ay * 12 + ax]; j >= 0; j = link[j]) {
        const o = z[j];
        if (o === q || o.dead || o.air > 0) continue;
        const dx = o.x - q.x, dy = o.y - q.y, rr = (q.r + o.r) * 0.86;
        if (dx * dx + dy * dy > rr * rr) continue;
        const p = (dx > 0 || (dx === 0 && o.i > q.i) ? 1 : -1) * 0.035;
        if (!q.h) q.x -= p;
        if (!o.h) o.x += p;
        if (dy > 0) o.y += 0.02; else if (!q.h) q.y += 0.02;
      }
    }
  }
  for (const o of f.things) {
    if (o.k === 'gate' || o.k === 'mine' || o.k === 'ad' || o.gone) continue;
    const tall = o.k === 'wreck' ? 2 : 0.8;
    f.around(o.x, o.y, o.w + tall, (q) => {
      if (q.h || q.air > 0 || Math.abs(q.y - o.y) > tall + q.r || Math.abs(q.x - o.x) > o.w + q.r) return;
      const side = q.x === o.x ? (q.i & 1 ? 1 : -1) : Math.sign(q.x - o.x);
      q.x = clamp(q.x + side * (Math.abs(o.x + side * (o.w + q.r)) > R ? -0.2 : 0.09), -R + 0.3, R - 0.3);
    });
  }
}

/** What happens when somebody goes down. */
export function fell(f, q, who) {
  if (q.boss) { fallen(f, q); return; }
  if (q.poof) return; // a rabbit doesn't burst, or fall over
  if (q.k === 'stilts' && q.y > 0 && q.y < 13 && Math.abs(q.x - f.x) < f.rad + 2 && f.zones.filter((o) => o.look === 'stilts').length < 2) {
    const z = f.warn({ shape: 'disc', x: f.beside(q.x, 1.1), y: 0, r: 1.1, T: 1.15, bite: 2, look: 'stilts' });
    f.say('throw', { look: 'stilts', x: q.x, y: q.y, x2: z.x, y2: 0, T: z.T });
  }
  if (q.k === 'bloater') {
    f.boom(q.x, q.y, 2.1, 75 * f.tough, 'other', 1);
    if (inCrew(f, q.x, q.y, 1.9)) f.lose(f.harm(3), q.x, q.y, 'bloater');
  }
  if (q.k === 'doll' && (q.inner || 0) < 2) { const n = (q.inner || 0) + 1; spawn(f, 'doll', q.x, q.y + 0.2, { inner: n, size: n === 1 ? 0.74 : 0.52, hp: n === 1 ? 0.5 : 0.22, v: n === 1 ? 1.7 : 2.6, c: 0.5 }); }
  if (q.elite) {
    if (q.traits.includes('splitting')) for (let i = 0; i < 4; i++) spawn(f, 'big', q.x + (i - 1.5) * 1.2, q.y + (i % 2), { size: 0.75, hp: 0.4, v: 1.5, c: 1 });
    f.earn(18 + f.spec.depth * 1.5, q.x, q.y);
    f.say('elitedown', { x: q.x, y: q.y, name: q.name });
    // Whoever he brought along loses interest.
    for (const o of f.zones) if (o.look === 'rock' || o.look === 'fire') o.t = 0;
  }
  if (f.duo.has('honey') && q.fire > 0 && !q.h) bee(f, q.x, q.y, 10);
}
