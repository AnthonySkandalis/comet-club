// Builds web/levels.json: a bank of solved, rated holes, three per day.
// Usage: node scripts/generate-levels.mjs [days] [seed]
// Every hole is played by a simulated golfer with shaky hands to set its par.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { Sim, W, H, AIM_MAX, CUP_R } from '../web/js/engine.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAMES = `The Long Way Round|Dogleg to Nowhere|Grandma's Orbit|Mind the Sun|The Cheeky One|Bank Shot Betty|Two Left Moons|Sunday Drive|The Big Lean|Close Enough|Slingshot Alley|Don't Look Down|The Kettle|Hairpin|The Polite Nudge|Lost Luggage|The Scenic Route|Pocket Change|Teaspoon|Old Faithful|The Squeeze|Rubber Moon|Cold Coffee|The Postman|Left at Saturn|Three Point Turn|The Overthinker|Low Tide|Fishhook|The Handshake|Sticky Landing|The U-Turn|Gentle Giant|Pinball Wizardry|The Wink|Lunch Break|Nearly There|The Apology|Corkscrew|The Shortcut (It Isn't)|Banana Split|Loose Change|Tiny Violin|The Lighthouse|Bad Neighbour|The Humblebrag|Curveball|Paper Plane|Night Bus|The Snooze Button|Soft Serve|The Crowded Lift|Jam Doughnut|Last Orders|The Threadneedle|Wrong Trousers|Side Door|The Waltz|Hot Potato|Second Breakfast|The Tightrope|Full English|Bless This Mess|The Great Escape|Roundabout|Marble Run|The Understudy|High Street|Kiss the Planet|The Lazy Susan|Cat Flap|Trust Fall|The Pickle|Moonwalk|Plan B|Slow Dance|The Doorstop|Any Way You Like|Hold My Comet|The Other Side`.split('|');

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
    if (b.orbit) list.push([b.orbit[0], b.orbit[1], Math.hypot(b.x - b.orbit[0], b.y - b.orbit[1]) + b.r]);
    return list;
  });
  const clear = (x, y, r, gap = 22) =>
    pts().every(([px, py, pr]) => Math.hypot(px - x, py - y) > pr + r + gap) &&
    Math.hypot(cup[0] - x, cup[1] - y) > r + CUP_R + 24;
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
        if (clear(a[0], a[1], 14) && clear(b[0], b[1], 14) && Math.hypot(a[0] - b[0], a[1] - b[1]) > 150) {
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
        if (Math.hypot(cup[0] - h.x, cup[1] - h.y) < R + r + CUP_R + 14) continue;
        if (!others.every(([px, py, pr]) => Math.hypot(px - h.x, py - h.y) > pr + R + r + 12)) continue;
        const a = rand() * Math.PI * 2;
        bodies.push({
          k: 'planet', x: Math.round(h.x + Math.cos(a) * R), y: Math.round(h.y + Math.sin(a) * R), r, g: int(80, 160),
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
const vec = (a, p) => {
  const q = Math.min(p, AIM_MAX - 1);
  return [Math.round(Math.cos(a) * q), Math.round(Math.sin(a) * q)];
};

/** Best shot from a lie for a golfer whose aim wobbles, with its odds of holing out. */
function bestFrom(level, snap, rand, samples) {
  const base = Math.atan2(snap.lie.ny, snap.lie.nx);
  const hits = [];
  const lands = new Map();
  for (let i = 0; i < samples; i++) {
    const a = base + (rand() - 0.5) * Math.PI * 0.98;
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
      const r = shoot(level, snap, ...vec(a + gauss() * 0.03, p + gauss() * 4));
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
        const R = b.orbit ? Math.hypot(b.x - b.orbit[0], b.y - b.orbit[1]) : 0;
        if (b.orbit && Math.abs(Math.hypot(b.orbit[0] - x, b.orbit[1] - y) - R) < b.r + 16) return false;
        if (b.k === 'worm' && Math.hypot(b.x2 - x, b.y2 - y) < b.r + 18) return false;
        return Math.hypot(b.x - x, b.y - y) > b.r + 17;
      });
      if (!room || Math.hypot(level.cup[0] - x, level.cup[1] - y) < 46) continue;
      let gap = Infinity;
      for (const [mx, my] of main) gap = Math.min(gap, Math.hypot(mx - x, my - y));
      if (gap > bestGap) { bestGap = gap; star = [Math.round(x), Math.round(y)]; }
    }
  }
  if (!star || bestGap < 20) return null;
  return { expected, star };
}

if (isMainThread) {
  const days = Number(process.argv[2] || 400);
  const seed = Number(process.argv[3] || 20261201);
  const n = cpus().length;
  const out = new Array(days * 3);
  let done = 0;
  await Promise.all([...Array(n)].map((_, w) => new Promise((ok, no) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { days, seed, w, n } });
    worker.on('message', ({ i, level }) => {
      out[i] = level;
      if (++done % 150 === 0) console.log(`${done}/${out.length}`);
    });
    worker.on('error', no);
    worker.on('exit', ok);
  })));
  out.forEach((l, i) => { l.name = NAMES[(i * 37 + Math.floor(i / NAMES.length)) % NAMES.length]; });
  writeFileSync(new URL('../web/levels.json', import.meta.url), '[\n' + out.map((l) => JSON.stringify(l)).join(',\n') + '\n]\n');
  const pars = {};
  out.forEach((l, i) => { const k = `hole ${(i % 3) + 1} par ${l.par}`; pars[k] = (pars[k] || 0) + 1; });
  console.log(pars);
} else {
  const { days, seed, w, n } = workerData;
  const want = [[2, 2], [2, 3], [3, 4]];
  for (let i = w; i < days * 3; i += n) {
    const rand = rng(seed + i * 7919);
    const tier = i % 3;
    for (;;) {
      const level = build(rand, tier);
      if (level.bodies.length < (tier ? 4 : 3)) continue;
      const r = rate(level, rand);
      if (!r) continue;
      const par = Math.max(2, Math.round(r.expected));
      if (par < want[tier][0] || par > want[tier][1]) continue;
      parentPort.postMessage({ i, level: { ...level, star: r.star, par } });
      break;
    }
  }
}
