// All At Once: the physics, the table of the day and the points. The browser and the Worker both run this
// file and must agree to the last bit, so it follows engine.js: only + - * / and Math.sqrt (plus integer
// rounding). Changing anything here changes how slides people have already thrown play out.
import { rng, hashCode } from './generate.js';

export const ONCE_EPOCH = '2026-12-24';
export const RIM = 170; // the edge of the table, measured from the middle
export const RINGS = [[32, 10], [72, 5], [118, 3], [RIM, 1]]; // a stone resting within this far of the middle -> points
export const TICKS = 120; // per second
export const LAST = 10 * TICKS; // everybody lets go within the same ten seconds
export const AIM = 200; // aims are whole numbers, and no longer than this
export const TRIES = 3; // for the stone everyone can see. The secret one gets a single go.
export const SIZE = 14;
// Later players know more, so a stone grows for every person who throws after it. Tuned until it evened out.
const GROW = [0, 3, 4, 5, 6, 7];
export const SPEED = 330 / AIM;
const BOUNCE = 0.92;

// Ten seats round the table, in the order they are handed out.
export const SEATS = [[0, 206], [0, -206], [196, 64], [-196, -64], [-121, 167], [121, -167], [196, -64], [-196, 64], [121, 167], [-121, -167]];
const BETWEEN = [[206, 0], [167, 121], [64, 196], [-64, 196], [-167, 121], [-206, 0], [-167, -121], [-64, -196], [64, -196], [167, -121]];

const ring = (n, r) => { // n is 3, 4, 5 or 6
  const at = { 3: [[0, -1], [0.866, 0.5], [-0.866, 0.5]], 4: [[0.707, 0.707], [-0.707, 0.707], [-0.707, -0.707], [0.707, -0.707]], 5: [[0, 1], [0.951, 0.309], [0.588, -0.809], [-0.588, -0.809], [-0.951, 0.309]], 6: [[1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866]] }[n];
  return at.map(([x, y]) => [Math.round(x * r), Math.round(y * r)]);
};
/** [name, posts, friction]: less friction, longer slides. A longer list would rewrite the past: start a second one. */
const TABLES = [
  ['The Open Table', [], 70],
  ['Three Wise Posts', ring(3, 58), 70],
  ['The Bullseye Post', [[0, 0]], 64],
  ['The Garden Gate', [[-26, 0], [26, 0]], 70],
  ['Black Ice', [], 48],
  ['The Crown', ring(5, 60), 70],
  ['Four Corners', ring(4, 96), 64],
  ['The Slow One', ring(3, 95), 104],
  ['Snowflake', ring(6, 95), 70],
  ['The Triangle', ring(3, 40), 76],
  ['Crossroads', [...ring(4, 52), ...ring(4, 118)], 70],
  ['Skating Rink', ring(4, 140), 50],
  ['The Maze', [...ring(3, 58), ...ring(6, 110)], 70],
];
export const POST = 7;

export const onceNumber = (key) => Math.round((Date.parse(key) - Date.parse(ONCE_EPOCH)) / 86400000) + 1;

/** The table for a day: { n, name, posts, ice, house }. Halley's three stones slide every time and never score. */
export function tableOfDay(key) {
  const n = onceNumber(key);
  const rand = rng(hashCode(`once ${key}`));
  const [name, posts, ice] = TABLES[(((n - 1) % TABLES.length) + TABLES.length) % TABLES.length];
  for (;;) {
    const spots = BETWEEN.slice();
    const house = [[60, 340], [400, 340], [760, 340]].map(([from, span]) => {
      const [x, y] = spots.splice(Math.floor(rand() * spots.length), 1)[0];
      const at = from + Math.floor(rand() * span);
      // Aim somewhere near the middle, hard enough to get there and not much further.
      const tx = Math.round(rand() * 110 - 55) - x;
      const ty = Math.round(rand() * 110 - 55) - y;
      const far = Math.sqrt(tx * tx + ty * ty);
      const pull = Math.min(AIM - 2, Math.sqrt(2 * ice * far * (0.85 + rand() * 0.6)) / SPEED);
      return [x, y, at, Math.trunc((tx / far) * pull), Math.trunc((ty / far) * pull)];
    });
    const table = { n, name, posts, ice, house };
    // Whoever comes first needs something to play against, so at least two have to stay on the table.
    if (new Slide(table, stonesOn(table, [])).finish().stones.filter((s) => s.state === 'on').length > 1) return table;
  }
}

/**
 * A throw is [when, right, down]: whole numbers, inside the ten seconds, as seen by the thrower with their
 * seat at the bottom. So towards the table is always up, and a throw still makes sense from another seat.
 */
export const canThrow = (t) => Array.isArray(t) && t.length === 3 && t.every(Number.isInteger)
  && t[0] >= 0 && t[0] <= LAST && t[2] < 0 && t[1] * t[1] + t[2] * t[2] >= 100 && t[1] * t[1] + t[2] * t[2] <= AIM * AIM;

/** Which way is down for somebody in this seat, as [x, y] of length one. Their right is [y, -x]. */
export function downFrom(seat) {
  const [x, y] = SEATS[seat];
  const d = Math.sqrt(x * x + y * y);
  return [x / d, y / d];
}
/** Your two stones leave from either side of your seat, so they never start on top of each other. */
export function spot(seat, secret) {
  const [dx, dy] = downFrom(seat);
  const side = secret ? 17 : -17;
  return [SEATS[seat][0] + dy * side, SEATS[seat][1] - dx * side];
}
const stone = (kind, x, y, [at, dx, dy], r, by) => ({ kind, by, x, y, vx: dx * SPEED, vy: dy * SPEED, at, r });
function thrown(kind, seat, [at, right, down], r, by) {
  const [dx, dy] = downFrom(seat);
  return stone(kind, ...spot(seat, kind === 'secret'), [at, right * dy + down * dx, down * dy - right * dx], r, by);
}
export const openStone = (seat, t, after, by) => thrown('open', seat, t, SIZE + GROW[Math.min(after, GROW.length - 1)], by);
export const secretStone = (seat, t, by) => thrown('secret', seat, t, SIZE, by);

/**
 * Everything that slides, in the one order everybody uses. players: [{ id, open, secret? }] in the order they
 * threw, which is also their seat. Leave `secret` out to see the table as it looks during the day.
 */
export function stonesOn(table, players) {
  return [
    ...table.house.map(([x, y, ...t]) => stone('house', x, y, t, 16, null)),
    ...players.map((p, i) => openStone(i, p.open, players.length - 1 - i, p.id)),
    ...players.flatMap((p, i) => (p.secret ? [secretStone(i, p.secret, p.id)] : [])),
  ];
}

export const pointsAt = (x, y) => {
  const d = Math.sqrt(x * x + y * y);
  for (const [r, p] of RINGS) if (d <= r) return p;
  return 0;
};

const QUIET = [];

/** One run of the ten seconds. Call step() until `over`. */
export class Slide {
  constructor(table, stones) {
    this.table = table;
    this.tick = 0;
    this.over = false;
    this.stones = [];
    this.near = []; // which of them are on the table or on their way there
    this.next = Infinity; // when the next one is let go
    stones.forEach((s) => this.add(s));
  }

  /** Can also be called while things are moving: that is what letting go does. */
  add(s) {
    this.stones.push({ ...s, m: 1 / (s.r * s.r), state: 'waiting', by2: null, moved: -9 });
    this.next = Math.min(this.next, s.at);
    this.over = false;
    return this.stones.at(-1);
  }

  /** One 1/120 s tick. Returns what happened: [{ e: 'go' | 'hit' | 'post' | 'off', a, b?, v }], with stones by index. */
  step() {
    const { stones, table, tick } = this;
    let news = QUIET;
    const tell = (n) => { if (news === QUIET) news = []; news.push(n); };
    const dt = 1 / TICKS;
    const slow = table.ice * dt;
    if (tick >= this.next) {
      this.next = Infinity;
      stones.forEach((s, i) => {
        if (s.state !== 'waiting') return;
        if (s.at > tick) { this.next = Math.min(this.next, s.at); return; }
        s.state = 'coming';
        this.near.push(i);
        tell({ e: 'go', a: i, v: 0 });
      });
      this.near.sort((a, b) => a - b); // always in the same order, whoever let go first
    }
    let busy = tick < LAST || this.next < Infinity;
    let stirred = false;
    let left = false;
    for (const i of this.near) {
      const s = stones[i];
      const v2 = s.vx * s.vx + s.vy * s.vy;
      if (v2 === 0) {
        if (s.state === 'coming') { s.state = 'off'; left = true; tell({ e: 'off', a: i, v: 0 }); } // never made it to the table
        else if (s.moved >= tick - 1) stirred = true;
        continue;
      }
      busy = true;
      stirred = true;
      s.moved = tick;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const v = Math.sqrt(v2);
      if (v <= slow) { s.vx = 0; s.vy = 0; } else { const k = (v - slow) / v; s.vx *= k; s.vy *= k; }
      const d2 = s.x * s.x + s.y * s.y;
      if (s.state === 'coming') { if (d2 < RIM * RIM) s.state = 'on'; } else if (d2 > RIM * RIM) {
        s.state = 'off';
        left = true;
        tell({ e: 'off', a: i, v });
        continue;
      }
      for (const [px, py] of table.posts) {
        const dx = s.x - px;
        const dy = s.y - py;
        const reach = s.r + POST;
        const q = dx * dx + dy * dy;
        if (q >= reach * reach || q === 0) continue;
        const d = Math.sqrt(q);
        const nx = dx / d;
        const ny = dy / d;
        s.x = px + nx * reach;
        s.y = py + ny * reach;
        const vn = s.vx * nx + s.vy * ny;
        if (vn < 0) { s.vx -= 1.8 * vn * nx; s.vy -= 1.8 * vn * ny; tell({ e: 'post', a: i, v: -vn, x: px + nx * POST, y: py + ny * POST }); }
      }
    }
    if (left) this.near = this.near.filter((i) => stones[i].state !== 'off');
    // Two stones that have both been lying still since the last look can't have run into each other. Leaving those
    // out changes nothing about how it ends, and saves the Worker most of the work.
    const { near } = this;
    for (let p = 0; stirred && p < near.length; p++) {
      const i = near[p];
      const a = stones[i];
      for (let q = p + 1; q < near.length; q++) {
        const j = near[q];
        const b = stones[j];
        if (a.moved < tick - 1 && b.moved < tick - 1) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const reach = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= reach * reach || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const w = a.m + b.m;
        const push = (reach - d) / w;
        a.moved = tick;
        b.moved = tick;
        a.x -= nx * push * a.m; a.y -= ny * push * a.m;
        b.x += nx * push * b.m; b.y += ny * push * b.m;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn >= 0) continue;
        const kick = (-(1 + BOUNCE) * vn) / w;
        a.vx -= kick * a.m * nx; a.vy -= kick * a.m * ny;
        b.vx += kick * b.m * nx; b.vy += kick * b.m * ny;
        a.by2 = j; b.by2 = i; // who touched whom last, to know whom to blame
        busy = true;
        tell({ e: 'hit', a: i, b: j, v: -vn, x: a.x + nx * a.r, y: a.y + ny * a.r });
      }
    }
    this.tick++;
    if (!busy) this.over = true;
    return news;
  }

  finish() {
    while (!this.over) this.step();
    return this;
  }

  points(i) { const s = this.stones[i]; return s.state === 'on' ? pointsAt(s.x, s.y) : 0; }
}

/**
 * How it ends, per player: { id, open, secret, score, dist }. Ties go to whoever's stones ended nearer the
 * middle, so dist is that distance added up, with a stone that fell off counting as far away.
 */
export function outcome(table, players) {
  const slide = new Slide(table, stonesOn(table, players)).finish();
  return players.map((p) => {
    const out = { id: p.id, open: 0, secret: null, score: 0, dist: 0 };
    slide.stones.forEach((s, i) => {
      if (s.by !== p.id || s.kind === 'house') return;
      const pts = slide.points(i);
      out[s.kind] = pts;
      out.score += pts;
      out.dist += s.state === 'on' ? Math.round(Math.sqrt(s.x * s.x + s.y * s.y)) : 250;
    });
    return out;
  });
}
