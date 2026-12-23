// Comet Club physics. This exact file runs in the browser, in the Cloudflare
// Worker (to verify scores) and in the level generator, so results must be
// bit-identical everywhere. Only + - * / and Math.sqrt are used in the
// simulation: IEEE 754 pins those down exactly, unlike Math.sin/cos/pow.

export const W = 360;
export const H = 600;
export const BALL = 5;
export const CUP_R = 11;
export const STAR_R = 11;
export const AIM_MAX = 200; // aim vectors are integers with length <= AIM_MAX
export const TICKS_PER_SECOND = 120;
export const MAX_FLIGHT = 12 * TICKS_PER_SECOND;
export const MAX_STROKES = 10;
export const MARGIN = 90; // how far off the chart a comet may stray

const DT = 1 / TICKS_PER_SECOND;
const V_MAX = 330;
const CUP_G = 260;

export const isAttractor = (k) => k === 'planet' || k === 'sun';

/**
 * Level: {
 *   bodies: [{ k:'planet'|'sun'|'bumper', x, y, r, g?, orbit?: [cx, cy, w] }
 *            | { k:'worm', x, y, x2, y2, r }],
 *   tee: [nx, ny]  - where on bodies[0] the comet starts (any length)
 *   cup: [x, y], star: [x, y] | null, par, name
 * }
 * Time only moves while a comet is in flight, so moving moons need no clock.
 */
export class Sim {
  constructor(level) {
    this.level = level;
    this.bodies = level.bodies.map((b) => {
      const c = { k: b.k, x: b.x, y: b.y, r: b.r, gm: (b.g || 0) * b.r * b.r };
      if (b.k === 'worm') { c.x2 = b.x2; c.y2 = b.y2; }
      if (b.orbit) {
        // Rotation by the tangent half-angle formula: exact arithmetic, no trig.
        const t = b.orbit[2] / 100000;
        c.ox = b.orbit[0]; c.oy = b.orbit[1];
        c.cos = (1 - t * t) / (1 + t * t);
        c.sin = (2 * t) / (1 + t * t);
        c.moving = true;
      }
      return c;
    });
    const [tx, ty] = level.tee;
    const tl = Math.sqrt(tx * tx + ty * ty) || 1;
    this.lie = { body: 0, nx: tx / tl, ny: ty / tl };
    this.strokes = 0;
    this.ticks = 0; // total flight time over all strokes
    this.flightTicks = 0;
    this.flying = false;
    this.done = false;
    this.holed = false;
    this.star = false;
    this.vx = 0;
    this.vy = 0;
    this.inWorm = false;
    this.rest();
  }

  rest() {
    const b = this.bodies[this.lie.body];
    this.x = b.x + this.lie.nx * (b.r + BALL + 0.01);
    this.y = b.y + this.lie.ny * (b.r + BALL + 0.01);
    this.vx = 0;
    this.vy = 0;
  }

  /** A shot must point away from the ground the comet is sitting on. */
  canLaunch(dx, dy) {
    if (this.flying || this.done) return false;
    if (!Number.isInteger(dx) || !Number.isInteger(dy)) return false;
    const len2 = dx * dx + dy * dy;
    if (len2 < 100 || len2 > AIM_MAX * AIM_MAX) return false;
    return dx * this.lie.nx + dy * this.lie.ny > 0;
  }

  launch(dx, dy) {
    if (!this.canLaunch(dx, dy)) return false;
    this.strokes++;
    this.flightTicks = 0;
    this.vx = (dx / AIM_MAX) * V_MAX;
    this.vy = (dy / AIM_MAX) * V_MAX;
    this.flying = true;
    this.inWorm = false;
    return true;
  }

  /** Move the clockwork (moons) without a comet in flight. Used by replays. */
  advanceBodies() {
    for (const b of this.bodies) {
      if (!b.moving) continue;
      const rx = b.x - b.ox;
      const ry = b.y - b.oy;
      b.x = b.ox + rx * b.cos - ry * b.sin;
      b.y = b.oy + rx * b.sin + ry * b.cos;
    }
  }

  /** One 1/120 s tick. Returns null, or an event name. */
  step() {
    if (!this.flying) return null;
    this.ticks++;
    this.flightTicks++;
    this.advanceBodies();

    let ax = 0;
    let ay = 0;
    const bodies = this.bodies;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      if (b.gm === 0) continue;
      const dx = b.x - this.x;
      const dy = b.y - this.y;
      const d2 = dx * dx + dy * dy + 1;
      const f = b.gm / (d2 * Math.sqrt(d2));
      ax += dx * f;
      ay += dy * f;
    }
    const [cx, cy] = this.level.cup;
    const hx = cx - this.x;
    const hy = cy - this.y;
    const h2 = hx * hx + hy * hy;
    const hd2 = h2 + 60;
    const hf = (CUP_G * CUP_R * CUP_R) / (hd2 * Math.sqrt(hd2));
    ax += hx * hf;
    ay += hy * hf;

    this.vx += ax * DT;
    this.vy += ay * DT;
    this.x += this.vx * DT;
    this.y += this.vy * DT;

    let event = null;
    const star = this.level.star;
    if (star && !this.star) {
      const sx = star[0] - this.x;
      const sy = star[1] - this.y;
      if (sx * sx + sy * sy < (STAR_R + BALL) * (STAR_R + BALL)) {
        this.star = true;
        event = 'star';
      }
    }

    const px = cx - this.x;
    const py = cy - this.y;
    if (px * px + py * py < CUP_R * CUP_R) {
      this.flying = false;
      this.done = true;
      this.holed = true;
      return 'cup';
    }

    let nearWorm = false;
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const dx = this.x - b.x;
      const dy = this.y - b.y;
      const d2 = dx * dx + dy * dy;
      if (b.k === 'worm') {
        const ex = this.x - b.x2;
        const ey = this.y - b.y2;
        const e2 = ex * ex + ey * ey;
        const r2 = b.r * b.r;
        if (d2 < r2 || e2 < r2) {
          nearWorm = true;
          if (!this.inWorm) {
            const first = d2 < r2;
            this.x = (first ? b.x2 : b.x) + (first ? dx : ex);
            this.y = (first ? b.y2 : b.y) + (first ? dy : ey);
            this.inWorm = true;
            return 'warp';
          }
        }
        continue;
      }
      const reach = b.r + BALL;
      if (d2 >= reach * reach) continue;
      if (i === this.lie.body && this.flightTicks < 6) continue;
      const d = Math.sqrt(d2) || 1;
      const nx = dx / d;
      const ny = dy / d;
      if (b.k === 'bumper') {
        const vn = this.vx * nx + this.vy * ny;
        this.x = b.x + nx * reach;
        this.y = b.y + ny * reach;
        if (vn < 0) {
          this.vx -= 2 * vn * nx;
          this.vy -= 2 * vn * ny;
          event = 'bounce';
        }
        continue;
      }
      if (b.k === 'sun') return this.fail('burn');
      this.flying = false;
      this.lie = { body: i, nx, ny };
      this.rest();
      this.checkLimit();
      return 'land';
    }
    if (!nearWorm) this.inWorm = false;

    if (this.x < -MARGIN || this.x > W + MARGIN || this.y < -MARGIN || this.y > H + MARGIN) {
      return this.fail('lost');
    }
    if (this.flightTicks >= MAX_FLIGHT) return this.fail('fizzle');
    return event;
  }

  /** The comet is gone: back to the last lie, stroke spent. */
  fail(kind) {
    this.flying = false;
    this.rest();
    this.checkLimit();
    return kind;
  }

  checkLimit() {
    if (this.strokes >= MAX_STROKES) this.done = true;
  }

  /** Hole score: strokes, minus one for the star if you actually holed out. */
  get score() {
    if (!this.holed) return MAX_STROKES + 1;
    return this.strokes - (this.star ? 1 : 0);
  }
}

/** Replay a list of [dx, dy] shots. Returns null if the shots are not a legal, complete hole. */
export function playHole(level, shots) {
  if (!Array.isArray(shots) || shots.length < 1 || shots.length > MAX_STROKES) return null;
  const sim = new Sim(level);
  for (const s of shots) {
    if (!Array.isArray(s) || s.length !== 2) return null;
    if (!sim.launch(s[0], s[1])) return null;
    while (sim.flying) sim.step();
  }
  if (!sim.done) return null;
  return { score: sim.score, strokes: sim.strokes, ticks: sim.ticks, star: sim.star && sim.holed, holed: sim.holed };
}

const LIMITS = { planet: [10, 60], sun: [12, 45], bumper: [8, 40], worm: [12, 16] };

/** Check and normalise a hole made in the builder. Returns a clean level or throws. */
export function cleanLevel(raw) {
  const bad = (m) => { throw new Error(m); };
  const int = (v, lo, hi, what) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) bad(`${what} is not a number`);
    const n = Math.round(v);
    if (n < lo || n > hi) bad(`${what} is out of range`);
    return n;
  };
  if (!raw || !Array.isArray(raw.bodies) || raw.bodies.length < 1) bad('A hole needs a tee planet');
  if (raw.bodies.length > 12) bad('Too many things on the chart (12 max)');
  const bodies = raw.bodies.map((b) => {
    const lim = b && Object.hasOwn(LIMITS, b.k) ? LIMITS[b.k] : bad('Unknown kind of thing');
    const c = { k: b.k, x: int(b.x, 0, W, 'x'), y: int(b.y, 0, H, 'y'), r: int(b.r, lim[0], lim[1], 'Size') };
    if (isAttractor(b.k)) c.g = int(b.g, 0, 400, 'Gravity');
    if (b.k === 'worm') { c.x2 = int(b.x2, 0, W, 'x'); c.y2 = int(b.y2, 0, H, 'y'); }
    if (b.orbit && b.k !== 'worm') {
      if (!Array.isArray(b.orbit)) bad('Bad orbit');
      c.orbit = [int(b.orbit[0], 0, W, 'Orbit'), int(b.orbit[1], 0, H, 'Orbit'), int(b.orbit[2], -900, 900, 'Orbit speed')];
    }
    return c;
  });
  if (bodies[0].k !== 'planet') bad('The tee must be a planet');
  const pt = (p, what) => (Array.isArray(p) ? [int(p[0], 0, W, what), int(p[1], 0, H, what)] : bad(`${what} is missing`));
  if (!Array.isArray(raw.tee)) bad('Tee is missing');
  const tee = [int(raw.tee[0], -100, 100, 'Tee'), int(raw.tee[1], -100, 100, 'Tee')];
  if (!tee[0] && !tee[1]) bad('Tee is missing');
  return { bodies, tee, cup: pt(raw.cup, 'Cup'), star: raw.star ? pt(raw.star, 'Star') : null };
}

// ---- Calendar -------------------------------------------------------------

export const EPOCH = Date.UTC(2026, 11, 1);
const DAY = 86400000;

export function isDateKey(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + 'T00:00:00Z'))
    && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
}
export const dayNumber = (key) => Math.floor((Date.parse(key + 'T00:00:00Z') - EPOCH) / DAY) + 1;
export const addDays = (key, n) => new Date(Date.parse(key + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);

/** The three holes for a date. Wraps round when the bank runs out. */
export function courseFor(bank, key) {
  const n = Math.floor(bank.length / 3);
  const i = (((dayNumber(key) - 1) % n) + n) % n;
  return bank.slice(i * 3, i * 3 + 3);
}
