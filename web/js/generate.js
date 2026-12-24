// Turns a code into a hole. The same code must give the same hole on every phone, so this
// file follows the engine's rule: only + - * / and Math.sqrt (plus integer rounding), never
// Math.sin/cos/hypot/random. Changing anything here changes every code people have shared:
// tests/generate.test.mjs will fail if that happens.
import { Sim, W, H, AIM_MAX, CUP_R } from './engine.js';
import { EGGS, eggFor } from './eggs.js';

export const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];
export const SEED_MAX = 16;

/**
 * "hard-Anthony!" -> { tier: 2, seed: 'ANTHONY', code: 'HARD-ANTHONY' }.
 * Without a difficulty in front, `tier` is used. A few words are secrets, whatever is in front:
 * those come back as SECRET-WORD with `egg` set (golf only: other games
 * pass secrets = false). Returns null if nothing usable was typed.
 */
export function parseCode(text, tier = 1, secrets = true) {
  let s = String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().trim();
  const m = /^(EASY|MEDIUM|HARD|SECRET)[\s_-]+(?=.*[\p{L}\p{N}])/u.exec(s);
  if (m) { if (m[1] !== 'SECRET') tier = DIFFICULTIES.indexOf(m[1]); s = s.slice(m[0].length); }
  const seed = [...s.replace(/[^\p{L}\p{N}]/gu, '')].slice(0, SEED_MAX).join('');
  const egg = secrets && eggFor(seed);
  if (egg) return { tier, seed: egg, code: `SECRET-${egg}`, egg };
  return seed ? { tier, seed, code: `${DIFFICULTIES[tier]}-${seed}` } : null;
}

/** A fresh code. Skips letters and digits that get mixed up when read aloud. */
export function randomCode(tier) {
  const abc = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return `${DIFFICULTIES[tier]}-${[...crypto.getRandomValues(new Uint8Array(6))].map((b) => abc[b % abc.length]).join('')}`;
}

export function hashCode(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return (h ^ (h >>> 13)) >>> 0;
}

const STEP = 0x6d2b79f5;
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + STEP) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.state = () => a;
  return next;
}

const dist = (x, y) => Math.sqrt(x * x + y * y);
/** A random direction, by throwing darts at a circle instead of using angles. */
function direction(rand) {
  for (;;) {
    const x = rand() * 2 - 1;
    const y = rand() * 2 - 1;
    const d = dist(x, y);
    if (d > 0.1 && d <= 1) return [x / d, y / d];
  }
}

export const NAMES = `The Long Way Round|Dogleg to Nowhere|Grandma's Orbit|Mind the Sun|The Cheeky One|Bank Shot Betty|Two Left Moons|Sunday Drive|The Big Lean|Close Enough|Slingshot Alley|Don't Look Down|The Kettle|Hairpin|The Polite Nudge|Lost Luggage|The Scenic Route|Pocket Change|Teaspoon|Old Faithful|The Squeeze|Rubber Moon|Cold Coffee|The Postman|Left at Saturn|Three Point Turn|The Overthinker|Low Tide|Fishhook|The Handshake|Sticky Landing|The U-Turn|Gentle Giant|Pinball Wizardry|The Wink|Lunch Break|Nearly There|The Apology|Corkscrew|The Shortcut (It Isn't)|Banana Split|Loose Change|Tiny Violin|The Lighthouse|Bad Neighbour|The Humblebrag|Curveball|Paper Plane|Night Bus|The Snooze Button|Soft Serve|The Crowded Lift|Jam Doughnut|Last Orders|The Threadneedle|Wrong Trousers|Side Door|The Waltz|Hot Potato|Second Breakfast|The Tightrope|Full English|Bless This Mess|The Great Escape|Roundabout|Marble Run|The Understudy|High Street|Kiss the Planet|The Lazy Susan|Cat Flap|Trust Fall|The Pickle|Moonwalk|Plan B|Slow Dance|The Doorstop|Any Way You Like|Hold My Comet|The Other Side`.split('|');

function build(rand, tier) {
  const int = (a, b) => Math.floor(a + rand() * (b - a + 1));
  const pick = (a) => a[int(0, a.length - 1)];
  const flip = rand() < 0.5;
  const topDown = tier > 0 && rand() < 0.25;
  const mx = (x) => (flip ? W - x : x);
  const my = (y) => (topDown ? H - y : y);

  const bodies = [{ k: 'planet', x: mx(int(60, 230)), y: my(int(490, 545)), r: int(20, 32), g: int(110, 170) }];
  const cup = [mx(int(130, 315)), my(int(55, tier === 2 ? 210 : 140))];
  const pts = () => bodies.flatMap((b) => {
    const list = [[b.x, b.y, b.r]];
    if (b.k === 'worm') list.push([b.x2, b.y2, b.r]);
    if (b.orbit) list.push([b.orbit[0], b.orbit[1], dist(b.x - b.orbit[0], b.y - b.orbit[1]) + b.r]);
    return list;
  });
  const clear = (x, y, r, gap = 22) =>
    pts().every(([px, py, pr]) => dist(px - x, py - y) > pr + r + gap) &&
    dist(cup[0] - x, cup[1] - y) > r + CUP_R + 24;
  const place = (make, r0, r1) => {
    for (let i = 0; i < 60; i++) {
      const r = int(r0, r1);
      const x = int(r + 6, W - r - 6);
      const y = int(r + 30, H - r - 30);
      if (clear(x, y, r)) { bodies.push(make(x, y, r)); return true; }
    }
    return false;
  };
  const planet = (x, y, r) => ({ k: 'planet', x, y, r, g: int(120, 260) });

  // One big planet sits near the straight line, so "just aim at it" fails.
  const t = 0.35 + rand() * 0.35;
  const bx = Math.round(bodies[0].x + (cup[0] - bodies[0].x) * t + int(-25, 25));
  const by = Math.round(bodies[0].y + (cup[1] - bodies[0].y) * t);
  const br = int(26, 46);
  if (clear(bx, by, br)) bodies.push({ k: 'planet', x: bx, y: by, r: br, g: int(150, 260) });

  const n = tier === 0 ? int(1, 2) : int(1, 3);
  for (let i = 0; i < n; i++) place(planet, 12, 34);

  const features = ['sun', 'moon', 'bumper', 'worm'];
  const count = tier === 0 ? (rand() < 0.35 ? 1 : 0) : tier;
  for (let i = 0; i < count; i++) {
    const f = features.splice(int(0, features.length - 1), 1)[0];
    if (f === 'sun') place((x, y, r) => ({ k: 'sun', x, y, r, g: int(140, 230) }), 16, 28);
    if (f === 'bumper') {
      place((x, y, r) => ({ k: 'bumper', x, y, r }), 12, 24);
      if (rand() < 0.5) place((x, y, r) => ({ k: 'bumper', x, y, r }), 10, 18);
    }
    if (f === 'worm') {
      for (let j = 0; j < 60; j++) {
        const a = [int(30, W - 30), my(int(330, 520))];
        const b = [int(30, W - 30), my(int(90, 330))];
        if (clear(a[0], a[1], 14) && clear(b[0], b[1], 14) && dist(a[0] - b[0], a[1] - b[1]) > 150) {
          bodies.push({ k: 'worm', x: a[0], y: a[1], x2: b[0], y2: b[1], r: 14 });
          break;
        }
      }
    }
    if (f === 'moon') {
      const hosts = bodies.filter((b, j) => j > 0 && b.k === 'planet');
      for (let j = 0; j < 40 && hosts.length; j++) {
        const h = pick(hosts);
        const r = int(9, 13) + 1;
        const R = h.r + r + int(16, 40);
        const others = pts().filter((p) => p[0] !== h.x || p[1] !== h.y);
        if (h.x - R - r < 0 || h.x + R + r > W) continue;
        if (dist(cup[0] - h.x, cup[1] - h.y) < R + r + CUP_R + 14) continue;
        if (!others.every(([px, py, pr]) => dist(px - h.x, py - h.y) > pr + R + r + 12)) continue;
        const [ax, ay] = direction(rand);
        bodies.push({
          k: 'planet', x: Math.round(h.x + ax * R), y: Math.round(h.y + ay * R), r, g: int(80, 160),
          orbit: [h.x, h.y, (rand() < 0.5 ? -1 : 1) * int(280, 620)],
        });
        break;
      }
    }
  }
  return { bodies, tee: [int(-30, 30), topDown ? 100 : -100], cup, star: null };
}

const snapshot = (sim) => ({ bodies: sim.bodies.map((b) => ({ ...b })), lie: { ...sim.lie } });
function resume(level, snap) {
  const sim = new Sim(level);
  sim.bodies = snap.bodies.map((b) => ({ ...b }));
  sim.lie = { ...snap.lie };
  sim.rest();
  return sim;
}
function shoot(level, snap, dx, dy, path) {
  const sim = resume(level, snap);
  if (!sim.launch(dx, dy)) return null;
  let e;
  while (sim.flying) {
    e = sim.step() || e;
    if (path && sim.flying) path.push([sim.x, sim.y]);
  }
  return { sim, how: sim.holed ? 'cup' : e };
}
const vec = ([x, y], p) => {
  const q = Math.min(p, AIM_MAX - 1);
  return [Math.trunc(x * q), Math.trunc(y * q)];
};
/** Turn a direction by a small angle; close enough to a rotation for shaky hands. */
const wobble = ([x, y], t) => {
  const nx = x - y * t;
  const ny = y + x * t;
  const d = dist(nx, ny);
  return [nx / d, ny / d];
};

/** Best shot from a lie for a golfer whose aim wobbles, with its odds of holing out. */
function bestFrom(level, snap, rand, samples) {
  const hits = [];
  const lands = new Map();
  for (let i = 0; i < samples; i++) {
    let a = direction(rand);
    if (a[0] * snap.lie.nx + a[1] * snap.lie.ny < 0) a = [-a[0], -a[1]];
    const p = 50 + rand() * 149;
    const r = shoot(level, snap, ...vec(a, p));
    if (!r) continue;
    if (r.how === 'cup') hits.push([a, p]);
    else if (r.how === 'land' && r.sim.lie.body !== snap.lie.body) {
      const l = lands.get(r.sim.lie.body) || [];
      l.push([a, p, snapshot(r.sim)]);
      lands.set(r.sim.lie.body, l);
    }
  }
  const gauss = () => (rand() + rand() + rand() + rand() - 2) * 1.7;
  const odds = (a, p, ok) => {
    let n = 0;
    for (let i = 0; i < 40; i++) {
      const r = shoot(level, snap, ...vec(wobble(a, gauss() * 0.03), p + gauss() * 4));
      if (r && ok(r)) n++;
    }
    return n / 40;
  };
  let best = { p: 0 };
  for (const [a, p] of hits.slice(0, 24)) {
    const o = odds(a, p, (r) => r.how === 'cup');
    if (o > best.p) best = { p: o, a, pow: p };
  }
  return { best, hits, lands, odds, rate: hits.length / samples };
}

function rate(level, rand) {
  const tee = snapshot(new Sim(level));
  const first = bestFrom(level, tee, rand, 900);
  if (first.rate > 0.06 || first.hits.length === 0) return null; // too easy, or no hole in one
  let expected = first.best.p > 0 ? 1 / first.best.p : 99;
  for (const [body, list] of first.lands) {
    const [a, p, snap] = list[Math.floor(list.length / 2)];
    const reach = first.odds(a, p, (r) => r.how === 'land' && r.sim.lie.body === body);
    if (reach < 0.3) continue;
    const second = bestFrom(level, snap, rand, 260);
    if (second.best.p > 0) expected = Math.min(expected, 1 / reach + 1 / second.best.p);
  }
  // Star: on a winning line that is not the easiest one.
  const routes = first.hits.slice(0, 40);
  if (routes.length < 2) return null;
  const main = [];
  shoot(level, tee, ...vec(first.best.a ?? routes[0][0], first.best.pow ?? routes[0][1]), main);
  let star = null;
  let bestGap = 0;
  for (const [a, p] of routes) {
    const path = [];
    shoot(level, tee, ...vec(a, p), path);
    for (let i = 40; i < path.length - 25; i += 12) {
      const [x, y] = path[i];
      if (x < 22 || x > W - 22 || y < 40 || y > H - 40) continue;
      const room = level.bodies.every((b) => {
        const R = b.orbit ? dist(b.x - b.orbit[0], b.y - b.orbit[1]) : 0;
        if (b.orbit && Math.abs(dist(b.orbit[0] - x, b.orbit[1] - y) - R) < b.r + 16) return false;
        if (b.k === 'worm' && dist(b.x2 - x, b.y2 - y) < b.r + 18) return false;
        return dist(b.x - x, b.y - y) > b.r + 17;
      });
      if (!room || dist(level.cup[0] - x, level.cup[1] - y) < 46) continue;
      let gap = Infinity;
      for (const [mx, my] of main) gap = Math.min(gap, dist(mx - x, my - y));
      if (gap > bestGap) { bestGap = gap; star = [Math.round(x), Math.round(y)]; }
    }
  }
  if (!star || bestGap < 20) return null;
  return { expected, star };
}

const PARS = [[2, 2], [2, 3], [3, 4]];

/**
 * Keeps drawing holes until one is fair and interesting: can be aced, but not by accident.
 * `draw` is where the dice stood when the winning layout was drawn (see rebuild).
 */
export function drawHole(rand, tier) {
  for (;;) {
    const draw = rand.state();
    const level = build(rand, tier);
    if (level.bodies.length < (tier ? 4 : 3)) continue;
    const r = rate(level, rand);
    if (!r) continue;
    const par = Math.max(2, Math.round(r.expected));
    if (par < PARS[tier][0] || par > PARS[tier][1]) continue;
    return { level: { ...level, star: r.star, par }, draw };
  }
}
export const makeHole = (rand, tier) => drawHole(rand, tier).level;

/** The hole for a full code such as HARD-ANTHONY: { level, draw }. */
export function recipeFor(text) {
  const { tier, code, egg } = parseCode(text);
  if (egg) return { level: EGGS[egg], draw: 0 };
  const h = hashCode(code);
  const { level, draw } = drawHole(rng(h), tier);
  return { level: { ...level, name: NAMES[h % NAMES.length] }, draw };
}
export const holeFor = (code) => recipeFor(code).level;

const DRAWS_MAX = 67108864;
/**
 * Working a hole out takes far longer than a free Cloudflare Worker may think, and nearly all of
 * that is rejecting dull layouts. Given where the search ended, the layout itself is instant.
 * Returns null if this code's dice could not plausibly have reached that point. The star comes
 * from the slow part, so the server has to take the first player's word for it.
 */
export function rebuild(text, draw) {
  const { tier, code } = parseCode(text);
  let inverse = 1;
  for (let i = 0; i < 5; i++) inverse = Math.imul(inverse, 2 - Math.imul(STEP, inverse));
  const steps = Math.imul(draw - hashCode(code), inverse) >>> 0;
  return steps < DRAWS_MAX ? build(rng(draw), tier) : null;
}
