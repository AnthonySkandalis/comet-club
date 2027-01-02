// The nine at the end of the road. Each has a few things it does, in turn, with a moment to breathe in between, and gets
// ruder as it goes on. Every one of them can be dodged, however many of you there are.
import { BOSSES } from './data.js';
import { clamp, TUNE } from './rules.js';
import { DT, FAR } from './road.js';
import { spawn, aimAt } from './foes.js';

const LANES = [-3.3, 0, 3.3];
/** The lane that the crew is in. A wide one is in all three, and gets the side it's on: nobody that wide can step aside from the middle. */
const laneAt = (f, r) => { const to = r + f.rad > f.room ? 0 : 1.65; return LANES[f.x < -to ? 0 : f.x >= to ? 2 : 1]; };
const AWAY = 17; // how far off they stay

const BODY = {
  bus: { r: 1.75 }, butcher: { r: 1.5 }, harbour: { r: 1.7 }, commuter: { r: 1.45 }, tank: { r: 1.8, guard: 0.35 }, zero: { r: 1.35 }, hand: { r: 1.8 },
  ringmaster: { r: 1.35 }, bigwheel: { r: 1.9 },
};
/** What each of them does next, by how far gone it is. */
const HABITS = {
  bus: [['charge', 'doors', 'charge', 'horn'], ['charge', 'charge', 'doors', 'charge', 'horn']],
  butcher: [['cleavers', 'slam', 'dogs'], ['cleavers', 'slam', 'slam', 'dogs', 'cleavers']],
  harbour: [['sweep', 'drop', 'cargo', 'crew'], ['sweep', 'sweep', 'drop', 'cargo', 'crew']],
  commuter: [['doors', 'express', 'tickets'], ['express', 'tickets', 'doors', 'express']],
  tank: [['mortar', 'reload', 'gun', 'mines'], ['mortar', 'reload', 'gun', 'troops', 'gun', 'mines']],
  zero: [['lobs', 'cough', 'rise'], ['beams', 'cough', 'lobs', 'rise'], ['clones', 'beams', 'lobs', 'cough', 'beams', 'rise']],
  hand: [['tap', 'swipe', 'pinch'], ['ad', 'tap', 'swipe', 'pinch', 'swipe']],
  ringmaster: [['hoops', 'clowncar', 'bow', 'knives'], ['hoops', 'cannon', 'bow', 'clowncar', 'knives', 'parade']],
  bigwheel: [['roll', 'riders', 'stuck', 'cabins'], ['waltz', 'roll', 'stuck', 'cabins', 'riders', 'roll']],
};

/** The health of an ordinary one. */
export const healthy = (f, id) => f.might * TUNE.boss * BOSSES[id].hp * (1 + f.s.bossX) * f.foe;
export function arrive(f, id, share = 1) {
  const { left } = f.spec, one = healthy(f, id);
  const hp = Math.round(one * (left || share));
  const body = (o) => {
    const q = { i: ++f.id, k: 'boss', boss: id, x: 0, y: FAR + 1, h: 1, b: 0, v: 0, c: 0, ph: 0, t: 0, ...BODY[id], act: '', a: 0, wait: 150, turn: 0, stage: 0, dx: 0, dy: 0, ...(left && { one }), ...o };
    q.max = q.hp;
    f.z.push(q);
    f.ids.set(q.i, q);
    return q;
  };
  f.count.boss++;
  const q = body({ hp: id === 'commuter' ? hp * 0.4 : hp, home: share < 1 ? 2.6 : 0 });
  if (id === 'commuter') { q.cars = []; for (let n = 1; n <= 4; n++) q.cars.push(body({ hp: hp * 0.15, of: q.i, n, y: FAR + 1 + n * 3 }).i); }
  f.say('boss', { id, i: q.i });
}
/** How much of it is left, carriages and all. */
export function healthOf(f, q) {
  let hp = q.hp, max = q.max;
  if (q.cars) for (const i of q.cars) { hp += Math.max(0, f.ids.get(i)?.hp || 0); max += q.max * 0.375; }
  return hp / max;
}

const go = (q, x, y, k = 0.06) => { q.dx = (x - q.x) * k; q.dy = (y - q.y) * k; q.x += q.dx; q.y += q.dy; };
const lob = (f, q, look, z) => { f.say('throw', { look, x: q.x, y: q.y, x2: z.x, y2: z.y, T: z.T }); return z; };
const drop = (f, q, x, o) => lob(f, q, o.look, f.warn({ shape: 'disc', x: f.beside(x, o.r), y: 0, ...o }));

/** A moment in which it can't do a thing, and every shot counts for more. Without one, whoever is a little behind never gets round to shooting at it. */
const helpless = (sign, guard = 0) => (f, q, a) => {
  if (a === 0) f.say(sign, { x: q.x, y: q.y });
  q.guard = a > 170 ? guard : -0.6;
  return a > 170;
};

/** Each gets the number of ticks since it began, and says when it is done. */
const ACTS = {
  // The bus, and anything else that comes down a lane.
  charge(f, q, a) {
    if (a === 0) { q.lane = laneAt(f, 1.7); f.say('rev', {}); }
    if (a < 34) { go(q, q.lane, AWAY + 2, 0.14); return false; }
    if (a === 34) q.T = f.warn({ shape: 'line', x: q.lane, y: 46, x2: q.lane, y2: -5, r: 1.7, T: 1.65, bite: 7, look: 'bus' }).T;
    const b = a - 34, run = 34;
    if (b < q.T - run) { go(q, q.lane, AWAY + 3, 0.1); return false; }
    if (q.y > -16 && !q.home2) { q.dy = -((AWAY + 3) / run); q.y += q.dy; if (q.y <= -16) { q.home2 = 1; q.y = FAR; q.x = 0; } return false; }
    go(q, 0, AWAY, 0.09);
    if (q.y > AWAY + 2) return false;
    q.home2 = 0;
    return true;
  },
  doors(f, q, a) {
    go(q, Math.sin(q.t * 0.015) * 2, AWAY);
    if (a === 0) f.say('doors', {});
    const n = 7 + q.stage * 3 + f.world * 2;
    if (a % 7 === 0 && a / 7 < n) spawn(f, f.dice.chance(0.4) ? 'runner' : 'shambler', q.x + f.dice.pick([-2, 2]) + f.dice.range(-0.4, 0.4), q.y - 1.5 + f.dice.range(-1.5, 1.5), { c: 0.5 });
    return a > n * 7;
  },
  horn(f, q, a) {
    go(q, q.x, AWAY);
    if (a === 0) { f.say('horn', {}); for (const o of f.z) if (!o.boss && !o.h) o.v = Math.min(6, o.v * 1.5); }
    if (a === 10 || a === 30 || (q.stage && a === 50)) drop(f, q, f.x + (a - 30) * 0.1, { r: 1.2, T: 1.3, bite: 2, look: 'tyre' });
    return a > 60;
  },
  cleavers(f, q, a) {
    go(q, Math.sin(q.t * 0.02) * 2.6, AWAY);
    const n = 4 + q.stage * 2;
    if (a % 24 === 0 && a / 24 < n) drop(f, q, f.x + (a % 48 ? f.dice.range(-1.8, 1.8) : 0), { r: 1.15, T: 1.2, bite: 3, look: 'cleaver' });
    return a > n * 24;
  },
  slam(f, q, a) {
    if (a === 0) { q.to = clamp(f.beside(f.x, 2.55), -3.3, 3.3); q.T = f.warn({ shape: 'disc', x: q.to, y: 0, r: 2.55, T: 1.65, bite: 7, look: 'slam', by: q.i }).T; q.x0 = q.x; q.y0 = q.y; f.say('jump', {}); }
    const k = clamp((a - 24) / (q.T - 24), 0, 1);
    if (a < q.T) { q.x = q.x0 + (q.to - q.x0) * k; q.y = q.y0 + (1.2 - q.y0) * k * k; q.up = 4 * k * (1 - k) * 7; return false; }
    q.up = 0;
    if (a < q.T + 26) return false;
    go(q, q.x * 0.95, AWAY, 0.07);
    return q.y > AWAY - 2;
  },
  dogs(f, q, a) {
    go(q, q.x * 0.98, AWAY);
    if (a === 0) { f.say('whistle', {}); for (let i = 0; i < 5 + q.stage * 3; i++) spawn(f, 'dog', f.dice.range(-4, 4), 30 + i * 1.5, { c: 0.5 }); }
    return a > 50;
  },
  sweep(f, q, a) {
    go(q, Math.sin(q.t * 0.01) * 1.5, AWAY);
    if (a === 0) { const x = f.dice.range(-3, 3); q.T = f.warn({ shape: 'gap', x: Math.abs(x - f.x) < 1.6 ? clamp(-Math.sign(f.x || 1) * 2.4, -3, 3) : x, y: 0, r: 1.35 + f.rad * 0.36, T: 1.9, bite: 8, look: 'anchor' }).T; f.say('swing', { T: q.T }); }
    return a > q.T + 12;
  },
  drop(f, q, a) {
    go(q, f.x * 0.5, AWAY);
    const n = 2 + q.stage;
    if (a % 56 === 0 && a / 56 < n) drop(f, q, f.x, { r: 2.05, T: 1.4, bite: 5, look: 'anchor' });
    return a > n * 56;
  },
  cargo(f, q, a) {
    go(q, 0, AWAY);
    if (a === 0) { const free = f.dice.int(0, 2); LANES.forEach((x, i) => { if (i !== free) f.things.push({ k: 'wreck', x, y: 36 + i * 3, w: 1.3, look: 4, t: f.t, ...f.box(2.4) }); }); f.say('cargo', {}); }
    return a > 40;
  },
  crew(f, q, a) {
    go(q, q.x, AWAY);
    if (a % 6 === 0) spawn(f, a % 36 ? 'crawler' : 'riot', f.dice.range(-4.2, 4.2), 27 + f.dice.range(0, 6), { c: 0.3 });
    return a > 60 + q.stage * 30;
  },
  tickets(f, q, a) {
    const n = 5 + q.stage * 2;
    if (a % 20 === 0 && a / 20 < n) drop(f, q, (a / 20) % 2 ? f.dice.range(-4, 4) : f.x, { r: 1.15, T: 1.25, bite: 2, look: 'ticket' });
    return a > n * 20;
  },
  express(f, q, a) {
    if (a === 0) { q.lane = laneAt(f, 1.55); f.say('rev', { train: 1 }); q.run = 1; }
    if (a === 40) { q.T = f.warn({ shape: 'line', x: q.lane, y: 46, x2: q.lane, y2: -5, r: 1.55, T: 1.7, bite: 5, look: 'train' }).T; f.warn({ shape: 'line', x: q.lane, y: 46, x2: q.lane, y2: -5, r: 1.55, T: 2.15, bite: 5, look: 'train' }); }
    if (a < 40) { go(q, q.x, 74, 0.09); return false; }
    // Reaches the crew just as the warning runs out.
    const b = a - 40;
    q.x = q.lane;
    q.y = (q.T - b) * 0.45 + 1;
    q.dy = -0.45;
    if (q.y > -30) return false;
    q.run = 0;
    q.y = FAR + 6;
    return true;
  },
  mortar(f, q, a) {
    go(q, Math.sin(q.t * 0.012) * 2, AWAY);
    const n = 7 + q.stage * 3;
    if (a % 13 === 0 && a / 13 < n) drop(f, q, (a / 13) % 3 === 0 ? f.x : f.dice.range(-4.3, 4.3), { r: 1.2, T: 1.3, bite: 3, look: 'shell' });
    return a > n * 13;
  },
  reload: helpless('open hatch', 0.35),
  gun(f, q, a) {
    go(q, f.x * 0.7, AWAY, 0.03);
    const n = 3 + q.stage * 2;
    if (a % 52 === 0 && a / 52 < n) aimAt(f, q, { r: 0.75, T: 1.05, bite: 4, look: 'gun' });
    return a > n * 52 + 10;
  },
  mines(f, q, a) {
    go(q, 0, AWAY);
    if (a % 8 === 0) { f.things.push({ k: 'mine', x: f.dice.range(-4.2, 4.2), y: 26 + f.dice.range(0, 8), w: 0.4 }); f.say('throw', { look: 'mine', x: q.x, y: q.y, x2: 0, y2: 26, T: 20 }); }
    return a > 48;
  },
  troops(f, q, a) {
    go(q, 0, AWAY);
    if (a % 14 === 0) spawn(f, 'soldier', [-3.6, 3.6, -2, 2][(a / 14) % 4], 32, { c: 1 });
    return a > 44;
  },
  lobs(f, q, a) {
    go(q, Math.sin(q.t * 0.017) * 2.8, AWAY - 1);
    const n = 3 + q.stage;
    if (a % 34 === 0 && a / 34 < n) drop(f, q, a % 68 ? f.x + f.dice.range(-2.4, 2.4) : f.x, { r: 1.3, T: 1.3, bite: 3, look: 'spit', pool: 'acid', stay: 0.8 });
    return a > n * 34;
  },
  cough: helpless('cough'),
  rise(f, q, a) {
    go(q, 0, AWAY + 1);
    if (a === 0) f.say('rise up', {});
    const n = 9 + q.stage * 3;
    if (a % 4 === 0 && a / 4 < n) { const t = (a / 4 / n) * 6.283; spawn(f, f.dice.pick(['shambler', 'shambler', 'runner', 'crawler', 'phantom']), Math.cos(t) * 4, 20 + Math.sin(t) * 6, { c: 0.4 }); }
    return a > n * 4 + 20;
  },
  beams(f, q, a) {
    go(q, 0, AWAY + 1);
    const n = 1 + q.stage;
    if (a % 105 === 0 && a / 105 < n) {
      // Five lanes. Two of them, next to each other, stay dark.
      let dark = f.dice.int(0, 3);
      if (Math.abs(-3 + dark * 2 - f.x) < 1) dark = (dark + 2) % 4;
      for (let i = 0; i < 5; i++) if (i !== dark && i !== dark + 1) f.warn({ shape: 'line', x: -4 + i * 2, y: 40, x2: -4 + i * 2, y2: -4, r: 0.95, T: 1.75, bite: 3, look: 'beam' });
      f.say('charge up', {});
    }
    return a > n * 105 + 20;
  },
  clones(f, q, a) {
    if (a === 0) { f.say('split', { x: q.x, y: q.y }); for (const x of [-3.4, 3.4]) spawn(f, 'clone', x, q.y + 1, { hp: 0.32, size: 0.95, c: 2 }); }
    go(q, 0, AWAY + 3);
    return a > 30;
  },
  tap(f, q, a) {
    const n = 3 + q.stage * 2;
    go(q, f.x, AWAY - 4 + (a % 34 > 24 ? -5 : 0), 0.12);
    if (a % 34 === 0 && a / 34 < n) f.warn({ shape: 'disc', x: f.beside(f.x, 1.55), y: 0, r: 1.55, T: 1.1, bite: 3, look: 'tap' });
    return a > n * 34 + 30;
  },
  swipe(f, q, a) {
    go(q, a < 60 ? 4.4 : -4.4, AWAY - 3, 0.07);
    if (a === 0) { const x = f.dice.range(-3, 3); q.T = f.warn({ shape: 'gap', x: Math.abs(x - f.x) < 1.6 ? clamp(-Math.sign(f.x || 1) * 2.4, -3, 3) : x, y: 0, r: 1.35 + f.rad * 0.36, T: 1.85, bite: 7, look: 'swipe' }).T; }
    return a > q.T + 16;
  },
  pinch(f, q, a) {
    go(q, 0, AWAY - 2);
    if (a === 0) for (const x of [-4.3, 4.3]) q.T = f.warn({ shape: 'line', x, y: 40, x2: x, y2: -4, r: clamp(4.3 - f.rad * 0.85, 1.2, 2.35), T: 1.8, bite: 4, look: 'pinch' }).T;
    if (a === 100) { const x = f.beside(f.x * 0.01, 1.7); f.warn({ shape: 'line', x, y: 40, x2: x, y2: -4, r: 1.7, T: 1.5, bite: 4, look: 'pinch' }); }
    return a > 215;
  },
  // The hoop comes across the road, and everything outside of it burns when it comes down.
  hoops(f, q, a) {
    go(q, Math.sin(q.t * 0.01) * 1.8, AWAY);
    const n = 1 + q.stage, step = 165;
    if (a % step === 0 && a / step < n) {
      const from = f.dice.pick([-3, 3]), to = -Math.sign(from) * f.dice.range(-0.5, 3);
      const z = f.warn({ shape: 'gap', x: from, y: 0, r: 1.35 + f.rad * 0.36, T: 2.4, bite: 7, look: 'hoop' });
      z.vx = (to - from) / z.T;
      f.say('swing', { T: z.T, hoop: 1 });
    }
    return a > n * step;
  },
  clowncar(f, q, a) {
    go(q, q.x * 0.98, AWAY);
    const n = 8 + q.stage * 3 + f.world * 2;
    if (a === 0) { const x = f.dice.pick([-2.8, 0, 2.8]), hp = Math.round(300 * f.tough); f.things.push({ k: 'wreck', car: 1, x, y: 32, w: 1, look: 5, t: f.t, hp, max: hp }); f.say('clowncar', { x, y: 32 }); }
    // They keep getting out of it for as long as there is a car to get out of.
    const car = f.things.find((o) => o.car && !o.gone && o.y > 4);
    if (car && a > 12 && a % 8 === 0) spawn(f, 'clown', car.x + f.dice.range(-1.2, 1.2), car.y + 1.4, { c: 0.5 });
    return !car || a > 12 + n * 8;
  },
  knives(f, q, a) {
    go(q, Math.sin(q.t * 0.02) * 2.4, AWAY - 1);
    const n = 5 + q.stage * 2;
    if (a % 26 === 0 && a / 26 < n) aimAt(f, q, { r: 0.6, T: 1, bite: 2, look: 'knife' });
    return a > n * 26 + 10;
  },
  cannon(f, q, a) {
    go(q, 0, AWAY + 1);
    if (a === 0) f.say('drums', {});
    if (a === 40 || (a === 120 && q.stage)) drop(f, q, f.x, { r: 2.2, T: 1.6, bite: 6, look: 'daredevil' });
    return a > (q.stage ? 190 : 110);
  },
  parade(f, q, a) {
    go(q, 0, AWAY + 1);
    if (a === 0) { f.say('whistle', {}); for (let i = 0; i < 4; i++) spawn(f, 'stilts', (i - 1.5) * 2, 30 + (i % 2) * 1.5, { c: 1 }); spawn(f, 'mascot', f.dice.range(-2, 2), 33, { c: 2 }); }
    return a > 50;
  },
  bow: helpless('bow'),
  // Down one lane, round the back, and up another one.
  roll(f, q, a) {
    const run = 34;
    if (a === 0) { q.lane = laneAt(f, 1.7); q.leg = 0; f.say('rev', { wheel: 1 }); }
    if (a < 34) { go(q, q.lane, AWAY + 2, 0.14); return false; }
    if (a === 34) { q.from = a; q.T = f.warn({ shape: 'line', x: q.lane, y: 46, x2: q.lane, y2: -5, r: 1.7, T: 1.65, bite: 6, look: 'wheel' }).T; }
    const b = a - q.from;
    if (!q.leg) {
      if (b < q.T - run) { go(q, q.lane, AWAY + 3, 0.1); return false; }
      q.dy = -(AWAY + 3) / run;
      q.y += q.dy;
      if (q.y > -16) return false;
      Object.assign(q, { leg: 1, from: a + 1, lane: laneAt(f, 1.7) });
      q.T = f.warn({ shape: 'line', x: q.lane, y: 46, x2: q.lane, y2: -5, r: 1.7, T: 1.7, bite: 6, look: 'wheel' }).T;
      return false;
    }
    if (b < q.T - run) { q.x = q.lane; q.y = -16; q.dy = 0; return false; }
    if (q.y < AWAY) { q.dy = 16 / run; q.y += q.dy; return false; }
    q.leg = 0;
    return true;
  },
  riders(f, q, a) {
    go(q, Math.sin(q.t * 0.015) * 2, AWAY);
    if (a === 0) f.say('doors', {});
    const n = 8 + q.stage * 3 + f.world * 2;
    if (a % 7 === 0 && a / 7 < n) spawn(f, f.dice.pick(['clown', 'clown', 'shambler', 'runner']), q.x + f.dice.range(-2.4, 2.4), q.y - 1 + f.dice.range(-1.5, 1.5), { c: 0.5 });
    return a > n * 7;
  },
  cabins(f, q, a) {
    go(q, Math.sin(q.t * 0.02) * 2.4, AWAY);
    const n = 4 + q.stage * 2;
    if (a % 30 === 0 && a / 30 < n) drop(f, q, f.x + ((a / 30) % 2 ? f.dice.range(-2, 2) : 0), { r: 1.4, T: 1.3, bite: 3, look: 'cabin' });
    return a > n * 30;
  },
  // Left, right, left, right: one half of the road at a time.
  waltz(f, q, a) {
    go(q, 0, AWAY + 1);
    const n = 3 + q.stage * 2, step = 64;
    if (a === 0) { q.side = f.x < 0 ? -1 : 1; f.say('tune', {}); }
    if (a % step === 0 && a / step < n) {
      const r = clamp(4.3 - f.rad * 0.85, 1.2, 2.35), x = ((a / step) % 2 ? -1 : 1) * q.side * (5 - r);
      f.warn({ shape: 'line', x, y: 40, x2: x, y2: -4, r, T: 1.4, bite: 4, look: 'lights' });
    }
    return a > n * step + 24;
  },
  stuck: helpless('stuck'),
  ad(f, q, a) {
    // Nothing gets past an advertisement, except through the tiny cross in the corner.
    go(q, 0, AWAY);
    if (a === 0) {
      const hp = Math.round(f.might * 1.6);
      f.things.push({ k: 'ad', x: 0, y: 11, w: 4.8 }, { k: 'cross', x: f.dice.pick([-3.7, 3.7]), y: 10.6, w: 0.5, hp, max: hp });
      f.say('ad', {});
      return false;
    }
    const open = f.things.some((o) => o.k === 'cross');
    if (open && a < 420) { if (!q.one) q.hp = Math.min(q.max, q.hp + q.max * 0.012 * DT); return false; } // what a whole club has done stays done
    for (const o of f.things) if (o.k === 'ad' || o.k === 'cross') o.gone = 1;
    f.say('ad over', { skipped: !open });
    return true;
  },
};

/** One tick of a boss, or of one of its carriages. */
export function boss(f, q) {
  if (q.chill > 0) q.chill = Math.max(0, q.chill - DT * 0.2);
  if (q.away) { q.up = q.guard = q.dx = 0; q.dy = 0.7; q.y += q.dy; return; }
  if (q.of) {
    const e = f.ids.get(q.of);
    if (!e) return;
    const x = q.x, y = q.y;
    if (e.run) { q.x += (e.x - q.x) * 0.2; q.y = e.y + q.n * 3.3; } else track(e, q, q.n);
    q.dx = q.x - x; q.dy = q.y - y;
    return;
  }
  // One that stays for a minute gets ruder by the clock.
  const left = q.one ? Math.min(healthOf(f, q) * f.spec.left, 1 - f.tail / 60 / f.spec.secs) : healthOf(f, q);
  const habits = HABITS[q.boss];
  const stage = habits.length === 3 ? (left > 0.66 ? 0 : left > 0.33 ? 1 : 2) : left > 0.5 ? 0 : 1;
  if (stage > q.stage) { q.stage = stage; q.turn = 0; f.say('angry', { id: q.boss, stage }); if (stage === habits.length - 1 && f.s.duel && f.world > 1 && !f.fury && q.boss !== 'bus') { f.fury = 1; arrive(f, 'bus', 0.45); } }
  if (q.boss === 'commuter') { q.guard = q.cars.some((i) => f.ids.has(i)) ? 0.7 : 0; if (!q.run) track(q, q, 0); }
  if (q.act) {
    if (ACTS[q.act](f, q, q.a++)) {
      q.act = '';
      // Slower when cold, faster when hurt, and it does run out of patience.
      q.wait = Math.round((62 - q.stage * 12) * (1 + 0.4 * (q.chill || 0)) * clamp(1.5 - q.t / 7200, 0.35, 1));
    }
    return;
  }
  if (q.boss !== 'commuter') go(q, (q.home || 0) + Math.sin(q.t * 0.015) * 1.5, AWAY, q.t < 150 ? 0.035 : 0.05);
  if (--q.wait > 0) return;
  const list = habits[q.stage];
  q.act = list[q.turn++ % list.length];
  q.a = 0;
}
/** Round and round on rails. */
function track(e, q, n) {
  if (n === 0) e.th = (e.th || 0) + 0.016;
  const t = (e.th || 0) - n * 0.55, k = 0.09;
  const x = 3.3 * Math.cos(t), y = AWAY + 3 + 4.6 * Math.sin(t);
  if (n === 0) { q.dx = (x - q.x) * k; q.dy = (y - q.y) * k; q.x += q.dx; q.y += q.dy; } else { q.x += (x - q.x) * k; q.y += (y - q.y) * k; }
}

export function fallen(f, q) {
  if (q.of) { f.say('car', { x: q.x, y: q.y }); f.boom(q.x, q.y, 2.4, 90 * f.tough, 'other', 1); return; }
  if (q.cars) for (const i of q.cars) { const c = f.ids.get(i); if (c) c.dead = 1; }
  for (const o of f.things) if (o.k === 'ad' || o.k === 'cross') o.gone = 1;
  f.zones = f.zones.filter((o) => o.by && o.by !== q.i && f.ids.has(o.by));
  f.earn(30 + f.spec.depth * 2, q.x, q.y);
  f.say('bossdown', { id: q.boss, x: q.x, y: q.y });
}
