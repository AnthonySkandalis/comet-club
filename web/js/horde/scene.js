// What a fight looks like. It reads the numbers in a Fight and puts people, zombies and explosions where they say. It never
// changes any of them, so a road goes exactly the same way whether or not anybody is looking.
//
// Places are the fight's own: x across, y up the road, and h is how high. On the graphics card the road runs along -z.
import { Stage, rgb, norm } from './gl.js';
import { model, FOLKS, WHEEL } from './models.js';
import { ZOMBIES } from './data.js';
import { slotX, slotY } from './fight.js';
import { DT, R, FAR } from './road.js';
import { HUG } from './foes.js';
import { clamp, NO_ROOM } from './rules.js';

const TAU = Math.PI * 2;
const paint = (list) => new Float32Array(list.flatMap(rgb));
/** Every world has its own light. */
const LOOKS = [
  { sun: norm([-0.45, 0.85, 0.5]), lit: [1.05, 1.02, 0.96], dim: [0.64, 0.63, 0.88], ink: rgb('#1D1430'), mist: rgb('#BFE9F2'), sky: rgb('#6CC4F2'), sunC: rgb('#FFF6C8'), disc: [0.4, 0.72, 0.13], shadow: 0.24,
    ground: paint(['#8F95B4', '#868CAC', '#F7F2DF', '#F1ECE0', '#FF7A66', '#86D472', '#78C964', '#62B85A']) },
  { sun: norm([0.55, 0.72, 0.5]), lit: [1.1, 0.98, 0.86], dim: [0.66, 0.52, 0.78], ink: rgb('#2A1030'), mist: rgb('#FFB48C'), sky: rgb('#E8627A'), sunC: rgb('#FFE9A8'), disc: [-0.3, 0.42, 0.24], shadow: 0.28,
    ground: paint(['#A98E94', '#9F848C', '#FFF0D2', '#FFC93D', '#3F3048', '#CF9763', '#8E5C40', '#3C6EA8']) },
  { sun: norm([-0.35, 0.8, 0.55]), lit: [0.95, 1, 1.13], dim: [0.5, 0.52, 0.86], ink: rgb('#0F0F33'), mist: rgb('#3A3F86'), sky: rgb('#14163F'), sunC: rgb('#F4F2FF'), disc: [0.42, 0.7, 0.12], shadow: 0.3,
    ground: paint(['#717AAE', '#8892C6', '#D8E0FF', '#F4F7FF', '#8FA0DC', '#E2EAFF', '#CBD8FA', '#A9BAEE']) },
  { sun: norm([0.4, 0.78, 0.55]), lit: [1.06, 1.0, 1.0], dim: [0.56, 0.44, 0.8], ink: rgb('#240F33'), mist: rgb('#D9709A'), sky: rgb('#3B1F66'), sunC: rgb('#FFF3C4'), disc: [-0.42, 0.74, 0.12], shadow: 0.28,
    ground: paint(['#9A86A8', '#907B9F', '#FFF0D2', '#FFF6E4', '#E8323C', '#4F8F7E', '#458272', '#3B7270']) },
];
const FOG = ['#D5DCE0', '#D5DCE0', '#6A70B0', '#9C86B8'];
const CLOTHES = ['#7F92BD', '#BD7F92', '#92B77C', '#B9A57A', '#79B5AC', '#9C7FBA', '#CDC6B2', '#6C7BAA', '#C98D62'].map(rgb);
/** At a fair, people dress up. */
const BRIGHTER = ['#F0463C', '#3E8BFF', '#FFB02E', '#2FB57C', '#B05CFF', '#FF6FB5', '#19B8C4'].map(rgb), CABIN = ['#F0312B', '#FFC21F', '#3E8BFF', '#3DBF7A'].map(rgb);
const GOO = rgb('#A6D16B'), WHITE = [1, 1, 1], RED = rgb('#FF3D4F'), BLUE = rgb('#2F7BFF'), GREEN = rgb('#4BE07A'), GOLD = rgb('#FFD33D'), ORANGE = rgb('#FF8A2A'), YELLOW = rgb('#FFE45C'), PINK = rgb('#FF6FB5'), ICE = rgb('#A8EBFF'), TOXIC = rgb('#C4F042'), INKY = rgb('#1D1430'), SMOKE = rgb('#E9E2F2'), VIOLET = rgb('#A66BFF');
const BRIGHT = ['#FF4D6D', '#FFD33D', '#4CC9FF', '#B6F02C', '#FF8FB1', '#9B5CFF'].map(rgb);
/** Whose bullet is whose. */
const TRACER = { crowd: YELLOW, bouncer: rgb('#FF9F2E'), farmer: rgb('#FFD9A0'), nurse: GREEN, gamer: rgb('#5DF08A'), fireworks: PINK };
const AURA = { swift: '#FFF27A', tough: '#B9C2DA', healing: '#5DF08A', splitting: '#C48AF0', blazing: '#FF7A2A', popular: '#FF8FB1', shielded: '#6FD8FF' };
const BOSS = { bus: 1.2, butcher: 2.5, harbour: 2.6, commuter: 1.3, tank: 1.15, zero: 2.5, hand: 2.3, ringmaster: 2.3, bigwheel: 1.08 };
/** Every colour means one thing: blue is people, red is fewer of them, and nothing else looks like either. */
const GATE = { people: BLUE, times: BLUE, rate: rgb('#FF9F1C'), dmg: rgb('#F2D21B'), cash: rgb('#22A861'), xp: rgb('#FF6FB5'), mystery: rgb('#9B5CFF') };
const UNDER = { people: 'PEOPLE', times: 'PEOPLE', rate: 'FASTER', dmg: 'STRONGER', cash: 'CASH', xp: 'EXPERIENCE', mystery: 'WHO KNOWS' };
export const BOARDS = [
  ['99% CAN\u2019T', 'DO THIS'], ['ACTUAL', 'GAMEPLAY'], ['ONLY FOR', 'IQ 140+'], ['WHY CAN\u2019T I', 'GET PAST 12?'], ['MY NANA IS', 'ON LEVEL 99'], ['HE CHOSE', 'WRONG'], ['YOUR AD', 'HERE'], ['DAY 1: 1', 'DAY 2: 100'],
  ['DON\u2019T PLAY', 'BEFORE BED'], ['NO ADS.', 'JUST THIS ONE'], ['LEVEL 1 CROOK', 'LEVEL 35 BOSS'], ['PULL', 'THE PIN'], ['NOT WHAT IT', 'LOOKS LIKE'], ['PLAY FOR', '3 MINUTES'], ['IS THIS', 'A GAME?'], ['NOW HIRING:', 'SURVIVORS'],
];
/** What it says on the nth billboard along a road. How deep a road of the day is isn't a whole number. */
export const boardAt = (n, { seed, depth }) => BOARDS[(n * 7 + (seed >>> 0) + Math.round(depth * 3)) % BOARDS.length];
const roll = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const short = (n) => (n < 1000 ? String(Math.ceil(n)) : n < 1e4 ? (n / 1000).toFixed(1) + 'K' : n < 1e6 ? Math.round(n / 1000) + 'K' : (n / 1e6).toFixed(1) + 'M');
const signed = (n) => (n < 0 ? '\u2212' + -n : '+' + n);

/** Something that sparks, falls or drifts. There are always this many of them, most of them asleep. */
const DUST = 760;
/** What this phone turned out to manage, for as long as the page is open: 0 is everything, 4 is small and with round shadows. */
const phone = { level: 0, first: 0, sure: false };
const SHARP = [1, 0.82, 0.67, 0.55, 0.55];

/** The crowd's gun with all its parts on it, as the name of a model. */
export const gunName = (b, gun = b.gun) => ['gun_' + gun, ...(b.parts || [])].join('+');

export class View {
  /** o: { color, calm: less moving about, gold, close: for a picture that isn't as tall as a phone } */
  constructor(canvas, o = {}) {
    this.stage = new Stage(canvas);
    this.o = { color: '#3E74FF', calm: false, ...o };
    this.dust = Array.from({ length: DUST }, () => ({ T: 0, t: 0 }));
    this.speck = 0;
    this.t = 0;
    this.slow = 0;
    this.frames = 0;
    this.still = false; // the page says when nobody is supposed to move
  }
  destroy() { this.stage.destroy(); }
  fit() {
    const c = this.stage.canvas, w = c.clientWidth || 390, h = c.clientHeight || 844;
    const px = Math.min(window.devicePixelRatio || 1, 2) * SHARP[phone.level];
    this.stage.size(Math.max(2, Math.round(w * px)), Math.max(2, Math.round(h * px)));
    this.wide = w / h;
  }
  /** Gives up a little sharpness when frames take too long. */
  pace(dt) {
    if (dt > 0.25 || phone.sure) return;
    this.slow = this.slow * 0.96 + dt * 0.04;
    if (++this.frames < 90 || this.slow < 0.023) return;
    this.frames = 0;
    phone.first ||= this.slow;
    if (phone.level < 4) phone.level++;
    else {
      // Saving its battery: then it's thirty pictures a second whatever we do, and they might as well be sharp.
      if (this.slow > phone.first * 0.85) phone.level = 0;
      phone.sure = true;
    }
    this.fit();
  }
  get plain() { return phone.level > 3; }

  // ---- A road begins

  begin(f) {
    const world = f.place, look = LOOKS[world];
    this.f = f;
    this.world = world;
    this.look = { ...look, world, fog: f.road.fog ? [19, 21] : [50, 25], low: 2 };
    if (f.road.fog) this.look.mist = rgb(FOG[world]);
    this.was = f.x;
    this.x = f.x;
    this.folk = [];
    this.squad = {};
    this.comers = [];
    this.notes = new WeakMap(); // what a gate had on it last time, so that it can jump when it is hit
    Object.assign(this, { marks: [], words: [], bodies: [], zaps: [], throws: [], goers: [], bits: 0, shaking: 0, flash: 0, frost: 0, hurry: 0, won: 0, fell: 0, plane: 0, sight: f.t < 5 && !this.o.calm ? 1 : 0, coins: 0, slowly: 0, turned: null });
    for (const d of this.dust) d.T = 0;
    this.gang(f, 0, true);
    this.fit();
  }
  /** Call this before every tick, so that everything can move smoothly in between. */
  tick() { this.was = this.f.x; }

  // ---- Bits and pieces

  /** One little thing: shape, place, speed, size, how long, colour, and the rest. */
  puff(k, x, y, h, vx, vy, vh, size, T, c, o) {
    const d = this.dust[(this.speck = (this.speck + 1) % DUST)];
    d.k = k; d.x = x; d.y = y; d.h = h; d.vx = vx; d.vy = vy; d.vh = vh; d.size = size; d.t = 0; d.T = T; d.c = c;
    d.g = o?.g ?? 0; d.grow = o?.grow ?? 0; d.e = o?.e ?? 0; d.turn = o?.turn ?? 0; d.spin = o?.spin ?? 0; d.stay = o?.stay ?? 0; d.tall = o?.tall ?? 1; d.a = o?.a ?? 1; d.drag = o?.drag ?? 0;
    return d;
  }
  chips(n, x, y, h, c, v = 4, size = 0.12) { for (; n > 0; n--) { const a = rnd(TAU), s = rnd(0.4, 1) * v; this.puff(3, x, y, h, Math.cos(a) * s, Math.sin(a) * s, rnd(2, 6), size * rnd(0.6, 1.4), rnd(0.35, 0.7), Array.isArray(c[0]) ? c[Math.floor(rnd(c.length))] : c, { g: 17, turn: rnd(TAU), spin: rnd(-14, 14) }); } }
  smoke(n, x, y, h, c, v = 1.4, size = 0.4, T = 0.5) { for (; n > 0; n--) { const a = rnd(TAU), s = rnd(0.2, 1) * v; this.puff(4, x + Math.cos(a) * 0.2, y + Math.sin(a) * 0.2, h, Math.cos(a) * s, Math.sin(a) * s, rnd(0.4, 2), size * rnd(0.7, 1.2), T * rnd(0.7, 1.3), c, { grow: 0.6, e: rnd(TAU), drag: 2.5 }); } }
  mark(k, x, y, r, T, c, o) { this.marks.push({ k, x, y, r, t: 0, T, c, a: 1, g: 0, e: rnd(10), ...o }); if (this.marks.length > 46) this.marks.shift(); }
  say(s, x, y, h, size, c, T = 0.9, o) { this.words.push({ s, x, y, h, size, c, t: 0, T, ...o }); if (this.words.length > 34) this.words.shift(); }
  shake(k) { if (!this.o.calm) this.shaking = Math.min(1, this.shaking + k); }
  blast(x, y, r, c = ORANGE, quiet) {
    const n = Math.min(7, 3 + Math.round(r * 1.6));
    this.puff(2, x, y, 0.5, 0, 0, 0, r * 1.05, 0.13, YELLOW, { e: 4, turn: rnd(TAU) });
    this.puff(8, x, y, 0.4, 0, 0, 0, r * 1.7, 0.2, c);
    this.mark(5, x, y, r * 1.1, 0.28, WHITE, { ring: 1, a: 0.85 });
    this.mark(4, x, y, r * 0.75, 3.2, INKY, { a: 0.32 });
    for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(0.5, 1) * r; this.puff(4, x, y, 0.35, Math.cos(a) * s * 2.6, Math.sin(a) * s * 2.6, rnd(1, 3.4), 0.3 * r * rnd(0.7, 1.15), rnd(0.32, 0.6), i % 2 ? c : SMOKE, { e: rnd(TAU), grow: 0.4, drag: 3 }); }
    if (!quiet) this.chips(3, x, y, 0.3, c, 4 + r, 0.1);
    const far = clamp(1 - y / 40, 0.15, 1);
    this.shake(0.09 * r * far);
  }

  // ---- What happened

  hear(e) { HEAR[e.k]?.(this, e, this.f); }

  // ---- The crew: the view keeps its own list of who is who, so that everybody can walk to their place

  someone(x, y) { const i = (this.bits = (this.bits || 0) + 1); return { x, y, k: (i * 7 + Math.floor(i / 3)) % FOLKS, ph: rnd(TAU), s: 0.94 + roll(i) * 0.12, c: 0.9 + roll(i + 50) * 0.16 }; }
  gang(f, dt, now) {
    const { folk } = this, first = 1 + f.b.sp.length, want = f.b.crew;
    while (folk.length > want) folk.pop();
    while (folk.length < want) {
      const from = this.comers.length ? this.comers[0] : null, i = first + folk.length;
      if (from) { folk.push(this.someone(from.x - this.x + rnd(-0.8, 0.8), from.y + rnd(-0.8, 0.8))); if (--from.n <= 0) this.comers.shift(); } else folk.push(now ? this.someone(slotX(i, f.n), slotY(i, f.n)) : this.someone(rnd(-1, 1), -5));
    }
    this.comers.length = 0;
    if (now) return;
    const k = 1 - Math.exp(-dt * 8);
    for (let i = 0; i < folk.length; i++) { const p = folk[i]; p.x += (slotX(first + i, f.n) - p.x) * k; p.y += (slotY(first + i, f.n) - p.y) * k; }
  }
  /** Takes away whoever was closest. */
  lose(n, x, y) {
    const { folk } = this;
    for (; n > 0 && folk.length; n--) {
      let best = 0, d = 1e9;
      for (let i = 0; i < folk.length; i++) { const m = (folk[i].x + this.x - x) ** 2 + (folk[i].y - y) ** 2; if (m < d) { d = m; best = i; } }
      const p = folk[best];
      this.bodies.push({ m: 'folk' + p.k, gun: 0, x: p.x + this.x, y: p.y, h: 0, vx: rnd(-1.5, 1.5), vy: rnd(-3, -1), vh: rnd(3, 5), lean: 0, vl: rnd(-7, 7), yaw: rnd(-1, 1), s: p.s, c: this.tint, t: 0, T: 0.6, ours: 1 });
      folk[best] = folk[folk.length - 1];
      folk.pop();
    }
  }

  // ---- One picture

  draw(alpha, dt) {
    const { f, stage } = this;
    dt = Math.min(dt, 0.05);
    this.t += dt;
    stage.time = this.t % 1000;
    this.tint = this.tintOf || (this.tintOf = rgb(this.o.color));
    const still = f.over || f.card || this.still;
    this.alpha = still ? 0 : alpha;
    this.go = still ? 0 : f.pace; // how fast the road goes by
    this.x = this.was + (f.x - this.was) * alpha;
    this.far = f.far + f.pace * DT * this.alpha;
    this.shaking = Math.max(0, this.shaking - dt * 1.9);
    this.sight = Math.max(0, this.sight - dt / 1.5);
    this.camera(dt);
    stage.begin();
    this.scenery();
    this.lying(dt);
    this.stuff();
    for (const q of f.z) if (!q.dead) { if (q.boss) this.boss(q); else this.zombie(q); }
    this.crew(dt);
    this.flying(dt);
    this.falling(dt);
    this.drift(dt);
    this.talk(dt);
    this.look.far = this.far;
    stage.paint(this.look, { shadows: !this.plain });
  }
  camera() {
    const { stage } = this;
    const s = this.shaking ** 2 * 0.55, t = this.t;
    if (this.o.close) { stage.look([this.x * 0.36, 10.5, 12.2], [this.x * 0.36, 10.5 - Math.sin(0.54), 12.2 - Math.cos(0.54)], 38); return; } // for a small picture
    const k = this.sight * this.sight * (3 - 2 * this.sight); // coming in from low behind the crew
    const x = this.x * 0.36 + Math.sin(t * 47) * s, h = 18.4 - 12.6 * k + Math.sin(t * 39 + 1) * s, z = 16.6 - 6.5 * k;
    const pitch = 0.576 - 0.3 * k;
    this.look.low = Math.tan(pitch) / 0.5206 + 0.08; // where the sky starts: most of the time that's above the screen
    stage.look([x, h, z], [x, h - Math.sin(pitch), z - Math.cos(pitch)], 55, { roll: this.o.calm ? 0 : clamp((this.f.x - this.was) * -0.02, -0.01, 0.01) });
  }

  /** Steps on the road for every pixel, where the crew stands. The camera follows a little, so that counts too. */
  get unit() { return 24.9 / Math.max(540, this.stage.canvas.clientHeight || 844) / 0.64; } // a phone on its side is no reason to run twice as fast
  /** Which x on the road is under a place on the screen, at the crew's feet. */
  under(px) { const c = this.stage.canvas.getBoundingClientRect(); return ((px - c.left - c.width / 2) * 24.9) / (c.height || 1) + this.x * 0.36; }
  /** And the other way round: where something is on the screen, in pixels. */
  at(x, y, h = 0) { const c = this.stage.canvas, [a, b] = this.stage.spot(x, h, -y); return [((a + 1) / 2) * c.clientWidth, ((1 - b) / 2) * c.clientHeight]; }

  mesh(name, rough) {
    const key = rough ? name + '~' : name;
    if (!this.stage.has(key)) this.stage.mesh(key, model(name, rough ? 0.62 : 1));
    return key;
  }
  put(name, x, y, h = 0, yaw = 0, s = 1, c = WHITE, ph = 0, swing = 0, lean = 0, flash = 0, squash = 0, ice = 0, fire = 0, fade = 1) {
    this.stage.put(this.mesh(name, y > 15), x, h, -y, yaw, s, ph, swing, lean, c[0], c[1], c[2], flash, squash, ice, fire, fade);
    if (this.plain) this.stage.marks.add(x + 0.1, -y, 0.42 * s, 0.34 * s, 0, 6, 0, 0, 0.1, 0.06, 0.2, 0.3);
  }

  // ---- Along the road

  scenery() {
    const { world, far } = this;
    const extra = clamp(Math.ceil((this.wide - 0.62) * 3), 0, 5);
    const every = (step, fn) => { for (let n = Math.floor((far - 11) / step); n * step - far < 84; n++) fn(n, n * step - far, roll(n * 1.7 + step), roll(n * 3.1 + step * 2)); };
    for (const side of [-1, 1]) {
      const s = side * 1000;
      if (world === 0) {
        every(9.6, (n, y, a) => { a = roll(n + s); if (this.ad(side, y)) return; if (a < 0.7) this.put('house' + Math.floor(a * 4.28), side * (11.6 + a), y, 0, -side * 0.42); else { this.put('tree', side * 10.2, y, 0, a * 6, 1.1 + a * 0.2); this.put('tree', side * 13, y + 2, 0, a * 9, 1.3); } });
        every(3.2, (n, y) => { const a = roll(n * 2.3 + s); if (a > 0.24) this.put('fence', side * 7.3, y, 0, side > 0 ? Math.PI : 0); else if (a > 0.12) this.put('bush', side * 7.7, y, 0, a * 40, 0.9 + a); else this.put('mailbox', side * 7, y, 0, side > 0 ? 0 : Math.PI); });
        every(17, (n, y) => this.put('lamp', side * 6.1, y + (side > 0 ? 8 : 0), 0, side > 0 ? 0 : Math.PI));
        for (let i = 0; i < extra; i++) every(9 + i, (n, y) => { const a = roll(n * 1.9 + s + i * 77), x = side * (18 + i * 7 + a * 3); if (a < 0.4) this.put('house' + Math.floor(a * 7.4), x, y, 0, -side * 0.42); else this.put('tree', x, y, 0, a * 9, 1.1 + a * 0.5); });
      }
      if (world === 1) {
        if (side < 0) {
          every(9.5, (n, y) => { const a = roll(n + s); if (a < 0.75) this.put('stack', -13.4 - a, y, 0, a * 0.3 - 0.1); else this.put('pile', -10, y, 0, a * 9, 1.1); });
          every(70, (n, y) => this.put('crane', -14.5, y + 30, 0, Math.PI));
          for (let i = 0; i < extra; i++) every(12 + i, (n, y) => { const a = roll(n + i * 31 + s); this.put('stack', -21 - i * 8 - a * 2, y, 0, a * 0.5); });
        } else {
          every(5.6, (n, y) => this.put('bollard', 10, y, 0, 0, 1.1));
          every(36, (n, y) => { const a = roll(n + s); this.put('boat', 16.5 + a * 3, y, Math.sin(this.t * 1.1 + n) * 0.18 - 0.1, 0.25 - a * 0.5 + Math.sin(this.t * 0.6 + n) * 0.04, 1.15); });
          for (let i = 0; i < extra; i++) every(41 + i * 5, (n, y) => { const a = roll(n + i * 31 + s); this.put('boat', 25 + i * 8 + a * 4, y, Math.sin(this.t + n) * 0.2 - 0.1, a * 3, 1.2); });
        }
        every(13, (n, y) => { const a = roll(n * 2.9 + s); if (a < 0.45) this.put('pile', side * 8.1, y, 0, a * 12, 0.85); });
        every(19, (n, y) => this.put('lamp', side * 6.2, y + (side > 0 ? 9 : 0), 0, side > 0 ? 0 : Math.PI));
      }
      if (world === 2) {
        every(4.1, (n, y) => { const a = roll(n + s), b = roll(n * 2.7 + s); this.put('pine', side * (8 + b * 5.5), y + a * 2, 0, a * 9, 0.85 + a * 0.7); });
        every(29, (n, y) => this.put('cabin', side * 12, y + (side > 0 ? 13 : 0), 0, -side * 0.5, 1.15));
        every(15, (n, y) => { const a = roll(n * 4.3 + s); if (a < 0.4) this.put('rock', side * (7.4 + a), y, 0, a * 9, 0.7 + a); else if (a < 0.62) this.put('snowman', side * 7.4, y, 0, -side * 0.5); });
        every(19, (n, y) => this.put('lamp', side * 6.1, y + (side > 0 ? 9 : 0), 0, side > 0 ? 0 : Math.PI));
        for (let i = 0; i < extra; i++) every(5 + i, (n, y) => { const a = roll(n + s + i * 91); this.put('pine', side * (16 + i * 6 + a * 5), y, 0, a * 9, 1 + a * 0.8); });
      }
      if (world === 3) {
        every(11.5, (n, y) => {
          if (this.ad(side, y)) return;
          const a = roll(n + s), b = roll(n * 2.7 + s), x = side * (12 + b);
          if (a < 0.34) this.put('tent' + Math.floor(a * 8.8), x + side * 0.6, y, 0, -side * 0.5, 1.08);
          else if (a < 0.52) this.put('carousel', x, y, 0, this.t * 0.35 + n, 1.08);
          else if (a < 0.68) this.put('helter', x, y, 0, a * 30, 1.05);
          else if (a < 0.78) this.put('frame', x + side, y, 0, -side * 0.5, 0.95);
          else for (const [d, e] of [[-1.6, 0], [1.7, 1.9]]) this.put('teacup', x + d, y + e, 0, this.t * (0.9 + b) * (d > 0 ? 1 : -1) + n, 0.95);
        });
        every(6.8, (n, y) => { const a = roll(n * 1.9 + s), x = side * 8.3; if (this.ad(side, y)) return; if (a < 0.5) this.put('stall' + Math.floor(a * 4), x + side * 0.4, y, 0, -side * 0.75); else if (a < 0.62) this.put('popcorn', x, y, 0, -side * 0.6); else if (a < 0.74) this.put('booth', x, y, 0, -side * 0.6); else if (a < 0.86) this.put('balloons', x - side * 0.6, y, 0, a * 20 + Math.sin(this.t + n) * 0.1); });
        every(8, (n, y) => this.put('bulbs', side * 6.1, y));
        for (let i = 0; i < extra; i++) every(13 + i, (n, y) => { const a = roll(n * 1.9 + s + i * 77), x = side * (25 + i * 8 + a * 3); if (a < 0.6) this.put('tent' + Math.floor(a * 5), x, y, 0, -side * 0.5, 1.15); else this.put('helter', x, y, 0, a * 30); });
        if (side > 0 || extra > 1) {
          every(24, (n, y) => this.put('coaster', side * 19, y));
          // They have been on it for a while now
          every(72, (n, y) => { for (let i = 0; i < 3; i++) { const at = y - (this.t * 9) % 72 - i * 1.75, z = ((at + this.far) / 24) * TAU; this.put('cart', side * 19, at, 3.4 - Math.cos(z) * 1.9, Math.PI, 1, CABIN[i], 0, 0, -Math.atan(Math.sin(z) * 0.5)); } });
        }
      }
    }
    every(62, (n, y) => {
      const side = n % 2 ? 1 : -1;
      y += 24;
      if (y < -9 || y > 74 || (world === 1 && side > 0) || n < 0) return;
      const x = side * 9, lines = boardAt(n, this.f.spec);
      this.put('board', x, y, 0, 0, 1);
      const size = Math.min(0.78, 5.6 / Math.max(...lines.map((l) => l.length)));
      lines.forEach((l, i) => this.stage.text(l, x, 3.2 - i * 0.92, -y + 0.32, size, i ? 1 : 0.72, i ? 0.83 : 0.95, i ? 0.24 : 0.2, 1));
    });
    if (world === 2 && !this.o.calm) for (let i = 0; i < 46; i++) { const a = roll(i), b = roll(i + 99), t = this.t * (0.5 + a * 0.4) + b * 9; this.stage.dots.add(((a * 37 + Math.sin(t) * 0.6) % 18) - 9 + this.x * 0.36, 9 - ((t * 2.6) % 10), 9 - ((b * 53 + this.far) % 44), 0, 0.06, 0.06, 10, 0, 1, 1, 1, 1, 0, 0, 0, 0); }
  }

  /** Is there a billboard about here? Then nobody builds a house in front of it. */
  ad(side, y) { const n = Math.round((y + this.far - 24) / 62); return n >= 0 && (n % 2 ? 1 : -1) === side && Math.abs(n * 62 + 24 - this.far - y + 5) < 11; }

  // ---- Lying on the ground: puddles, warnings, burnt patches

  lying(dt) {
    const { f, stage } = this, m = stage.marks;
    for (const o of f.pools) {
      const c = o.k === 'tar' ? [0.17, 0.12, 0.23] : o.k === 'acid' ? TOXIC : ORANGE, y = o.y - (o.still ? 0 : this.go * DT * this.alpha), k = clamp(Math.min((o.T - o.t) / 10, o.t / 30), 0, 1);
      m.add(o.x, -y, o.r * (0.5 + 0.5 * k), o.r * (0.5 + 0.5 * k), 0, 3, 0, (o.x * 7 + o.r * 3) % 9, ...c, o.k === 'tar' ? 0.92 : 0.8);
      if (o.k !== 'tar' && o.k !== 'acid' && rnd() < dt * 26) { const a = rnd(TAU), r = rnd(o.r * 0.8); this.puff(7, o.x + Math.cos(a) * r, y + Math.sin(a) * r, 0.25, 0, 0, 1.2, rnd(0.22, 0.42), rnd(0.3, 0.55), rnd() < 0.5 ? ORANGE : YELLOW, { e: rnd(9), tall: 1.5 }); }
    }
    for (const o of this.marks) {
      o.t += dt;
      if (!o.fix) o.y -= this.go * dt;
      const k = o.t / o.T;
      if (o.ring) { const r = o.r * (0.25 + 0.75 * Math.sqrt(k)); m.add(o.x, -o.y, r, r, 0, 5, 1 - 0.22 * (1 - k) - 0.02, 0, ...o.c, o.a * (1 - k)); } else m.add(o.x, -o.y, o.r, o.r, 0, o.k, o.g, o.e, ...o.c, o.a * clamp((1 - k) * 3, 0, 1));
    }
    this.marks = this.marks.filter((o) => o.t < o.T);
    const beat = 0.8 + 0.2 * Math.sin(this.t * 14);
    for (const o of f.zones) {
      const g = clamp(1 - (o.t - this.alpha) / o.T, 0, 1), a = beat;
      if (o.shape === 'disc') m.add(o.x, -o.y, o.r, o.r, 0, 0, g, 0, ...RED, a);
      if (o.shape === 'line') { const dx = o.x2 - o.x, dz = -(o.y2 - o.y), l = Math.hypot(dx, dz); m.add((o.x + o.x2) / 2, -(o.y + o.y2) / 2, o.r, l / 2, Math.atan2(dx, dz), 1, g, 0, ...RED, a); }
      if (o.shape === 'gap') {
        const x = o.x + (o.vx || 0) * DT * this.alpha;
        m.add(0, 1.2, R, 5.4, 0, 2, g, x, ...RED, o.r);
        if (o.look === 'hoop') { const h = 6.5 * (1 - g) ** 1.4 + 0.15; this.put('a_hoop', x, 0, h, this.t * 0.7, o.r); if (rnd() < dt * 50) { const a = rnd(TAU); this.puff(7, x + Math.cos(a) * o.r, Math.sin(a) * o.r, h, 0, 0, 1.4, rnd(0.25, 0.45), 0.35, rnd() < 0.5 ? ORANGE : YELLOW, { e: rnd(9), tall: 1.5, stay: 1 }); } }
      }
    }
    // Where the leader is
    if (f.over !== 'lost') m.add(this.x, 0, 0.5, 0.42, 0, 5, 0.74, 0, ...(f.charge >= 1 ? GOLD : WHITE), 0.9);
    if (f.on('tea')) m.add(this.x, 0, f.rad + 1, f.rad + 1, 0, 5, 0.9 + 0.03 * Math.sin(this.t * 9), 0, ...GOLD, 0.95);
  }

  // ---- Gates, crates and what else is in the way

  stuff() {
    const { f, stage } = this, { t } = this;
    for (const o of f.things) {
      const y = o.y - (o.k === 'ad' || o.k === 'cross' ? 0 : this.go * DT * this.alpha), hit = clamp((o.hit || 0) / 4, 0, 1);
      if (o.k === 'gate') {
        if (y > FAR + 1) continue;
        const had = this.notes.get(o) || [];
        this.notes.set(o, [o.a.acc, o.b.acc]);
        for (const [g, from, to, side] of [[o.a, -R, o.mid, -1], [o.b, o.mid, R, 1]]) {
          const wide = Math.round((to - from) * 10) / 10, x = (from + to) / 2;
          if (o.used === side) continue;
          // With a full crowd, a gate says what it's really worth.
          const more = g.g === 'times' ? Math.round(f.b.crew * (g.v - 1)) : g.g === 'people' ? g.v : 0, tight = !o.used && more > f.space, none = tight && !f.space;
          const c = none ? GATE.cash : g.g === 'people' && g.v < 0 ? RED : GATE[g.g];
          const lift = o.hit && g.acc !== had[side < 0 ? 0 : 1] ? 0.35 : 0;
          this.put('bar:' + wide, x, y, 0, 0, 1, c, 0, 0, 0, lift);
          this.put('pane:' + wide, x, y, 0, 0, 1, c, 0, 0, 0, lift * 0.5, 0, 0, 0, o.used ? 0.3 : 0.6);
          if (o.used) continue;
          const says = none ? '$' + Math.ceil(more * NO_ROOM) : g.g === 'mystery' ? '?' : g.g === 'times' ? '\u00d7' + g.v.toFixed(1) : g.g === 'cash' ? '$' + g.v : g.g === 'rate' || g.g === 'dmg' ? '+' + g.v + '%' : signed(g.v) + (g.g === 'xp' ? ' XP' : '');
          const under = none ? 'NO ROOM' : tight ? `ROOM FOR ${f.space}` : g.red && g.v > 0 ? 'WON OVER' : UNDER[g.g];
          const pop = 1 + 0.22 * lift, size = Math.min(1.5, (wide * 0.8) / stage.wide(says)) * pop;
          stage.text(says, x, 1.35, -y + 0.45, size, 1, 1, 1, 1);
          stage.text(under, x, 3.16, -y + 0.1, Math.min(0.86, (wide * 0.87) / stage.wide(under)), 1, 1, 1, 1);
        }
        for (const x of [-R - 0.08, o.mid, R + 0.08]) this.put('gate', x, y, 0);
      }
      if (o.k === 'crate') {
        this.put('c_' + o.what, o.x, y, 0, 0, 1.04, WHITE, 0, 0, 0, hit * 0.6, hit * 0.05);
        if (o.what === 'cage') for (let i = 0; i < Math.min(5, o.n); i++) this.put('folk' + ((i * 2 + o.n) % FOLKS), o.x + ((i % 3) - 1) * 0.42, y + (i > 2 ? -0.25 : 0.15), 0.14 + Math.max(0, Math.sin(t * 7 + i * 2)) * 0.12, Math.PI + Math.sin(t * 2 + i) * 0.4, 0.86, this.tint);
        stage.text(short(o.hp), o.x, 2.15, -y, 0.62 * (1 + hit * 0.15), 1, 1, 1);
      }
      if (o.k === 'barrel') this.put('barrel', o.x, y, 0, 0, 1.05, WHITE, 0, 0, 0, hit * 0.7, hit * 0.06);
      if (o.k === 'glass') { // there is nothing there. Really.
        this.put('pane:3.4', o.x, y, -0.1, 0, 1, hit ? WHITE : ICE, 0, 0, 0, hit, 0, 0, 0, hit ? 0.6 : 0.3);
        this.put('shine', o.x + Math.sin(t * 0.8 + o.x) * 0.5, y, 0, 0, 1);
        this.bar(o.x, y, 2.5, 0.8, o.hp / o.max, ICE);
      }
      if (o.k === 'mine') this.put('mine', o.x, y, 0, 0, 1.15, WHITE, 0, 0, 0, Math.sin(t * 9 + o.x) > 0.5 ? 0.35 : 0);
      if (o.k === 'wreck') {
        const drop = o.look === 4 ? Math.max(0, 1 - (f.t - o.t) / 26) : 0;
        if (o.look === 4 && !drop && !this.notes.has(o)) { this.notes.set(o, 1); this.smoke(8, o.x, y, 0.3, SMOKE, 3, 0.7); this.shake(0.35); }
        this.put('wreck' + o.look, o.x, y, drop * drop * 16 + (o.car ? Math.abs(Math.sin(t * 9)) * 0.12 : 0), o.car ? Math.PI + 0.3 : o.look === 4 ? 0 : 0.5 - roll(o.x * 9) * 1.1, 1, WHITE, 0, 0, 0, hit * 0.5, hit * 0.03);
        if (!drop) stage.text(short(o.hp), o.x, o.look === 4 ? 2.75 : 2.45, -y, 0.62 * (1 + hit * 0.15), 1, 1, 1);
        const bad = 1 - o.hp / o.max; // the worse it looks, the better
        if (bad > 0.5 && rnd() < bad * 0.3) this.puff(7, o.x + rnd(-0.6, 0.6), y - 0.3, 1.1, 0, 0, 1.7, 0.45, 0.4, rnd() < 0.5 ? ORANGE : YELLOW, { e: rnd(9), tall: 1.4, stay: 1 });
        if (o.look !== 4 && rnd() < 0.05 + bad * 0.2) this.puff(4, o.x, y + 1.2, 1.2, rnd(-0.2, 0.2), 0, 1.5, 0.3, 1.1, [0.45, 0.42, 0.52], { grow: 1, e: rnd(9) });
      }
      if (o.k === 'ad') { this.put('ad', 0, y, 0.2 + Math.sin(t * 2) * 0.05); stage.text('CAN YOU DO', 0, 3.5, -y + 0.4, 0.85, 1, 1, 1, 1); stage.text('BETTER?', 0, 2.5, -y + 0.4, 1.15, 1, 0.9, 0.3, 1); stage.text('PLAY NOW', 0, 1.25, -y + 0.4, 0.62 + 0.05 * Math.sin(t * 6), 0.72, 0.95, 0.2, 1); }
      if (o.k === 'cross') { this.put('cross', o.x, y, 2.3, 0, 1 + 0.06 * Math.sin(t * 8), WHITE, 0, 0, 0, hit); this.bar(o.x, y, 5, 0.6, o.hp / o.max, RED); }
    }
  }
  /** How much is left of somebody. */
  bar(x, y, h, w, k, c = RED) {
    const l = this.stage.lines, z = -y;
    l.add(x - w - 0.06, h, z, 0.13, x + w + 0.06, h, z, 2, ...INKY, 1);
    if (k > 0) l.add(x - w, h + 0.02, z + 0.04, 0.08, x - w + 2 * w * clamp(k, 0.02, 1), h + 0.02, z + 0.04, 2, ...c, 1);
  }

  // ---- The other side

  zombie(q) {
    const { f, t } = this, a = this.alpha;
    if (q.y > FAR + 12) return;
    const x = q.x + (q.dx || 0) * a, y = q.y + (q.dy || 0) * a, i = q.i;
    const look = q.elite ? q.look : q.k, s = (q.r / (ZOMBIES[look]?.r || 0.5)) * 1.14; // 0.5: Patient Zero's copies
    const name = look === 'shambler' ? 'shambler' + (i % 3) : look, still = q.ice > 0 || q.stun > 0 || f.on('stop');
    const v = q.run && q.go <= q.run ? 12 : q.v;
    let ph = q.ph + (q.t / 60) * (2.2 + v * 2.4), swing = look === 'crawler' ? 0 : clamp(0.32 + v * 0.13, 0.3, 1), lean = 0, h = (q.up || 0) * 1, squash = 0;
    let yaw = Math.PI + clamp((q.dx || 0) / DT / (v + 1), -0.8, 0.8);
    if (look === 'nest') { swing = 0; yaw = 0; squash = Math.sin(t * 3 + i) * 0.04; }
    if (look === 'doll') { swing = 0; lean = Math.sin(ph) * 0.24; }
    if (look === 'phantom') { swing = 0; h += 0.15 + Math.sin(t * 3 + i) * 0.1; }
    if (look === 'crawler') h += Math.abs(Math.sin(ph)) * 0.05;
    if (look === 'dog') ph *= 1.3;
    if (look === 'dodgem') { swing = 0; yaw = Math.atan2(-(q.dx || 0), q.dy || -0.001); lean = Math.sin(t * 23 + i) * 0.025; if (rnd() < 0.05) this.puff(2, x, y, 2.6 * s, 0, 0, 0, 0.3, 0.1, ICE, { e: 3, turn: rnd(TAU), stay: 1 }); }
    if (look === 'clown' && q.hop > 0) { h += Math.sin((q.hop / 15) * Math.PI) * 0.9; lean = -0.2; }
    if (look === 'mascot') { swing *= 0.8; lean += Math.sin(ph * 0.5) * 0.06; }
    if (q.air > 0) { lean = -0.5; squash = q.up > 0 ? 0.12 : -0.18; }
    if (q.py > 1) lean += 0.25;
    if (q.stun > 0 && !(q.ice > 0)) { lean += Math.sin(t * 11 + i) * 0.12; for (let k = 0; k < 2; k++) this.stage.dots.add(x + Math.cos(t * 6 + k * Math.PI) * 0.32 * s, 1.5 * s, -y + Math.sin(t * 6 + k * Math.PI) * 0.2, t * 5, 0.13, 0.13, 2, 2.5, ...YELLOW, 1, 0, 0, 0, 0); }
    if (q.hit > 0) squash += 0.05;
    const ice = q.ice > 0 ? 1 : (q.chill || 0) * 0.6, fire = q.fire > 0 ? 1 : 0;
    this.put(name, x, y, h, yaw, s, FAIR.has(look) ? BRIGHTER[i % BRIGHTER.length] : CLOTHES[i % CLOTHES.length], still ? q.ph : ph, still ? 0.2 : swing, lean, q.hit > 0 ? 0.62 : 0, squash, ice, fire, q.ghost ? 0.45 : 1);
    if (look === 'riot' && (q.elite || q.sh > 0)) this.put('shield', x, y, h, yaw, s, WHITE, 0, 0, 0, q.hit > 0 ? 0.5 : 0);
    if (fire && rnd() < 0.16) this.puff(7, x + rnd(-0.2, 0.2), y - 0.1, 0.7 * s, 0, this.go * 0, 1.6, 0.3 * s, 0.35, rnd() < 0.5 ? ORANGE : YELLOW, { e: rnd(9), tall: 1.4, stay: 1 });
    if (look === 'mascot') { this.stage.marks.add(x, -y, HUG, HUG, 0, 5, 0.94, 0, ...ICE, 0.75); this.stage.marks.add(x, -y, HUG, HUG, 0, 6, 0, 0, ...ICE, 0.16); }
    else if (q.safe >= f.t - 1 && !q.elite) this.stage.marks.add(x, -y, 0.62 * s, 0.5 * s, 0, 5, 0.8, 0, ...ICE, 0.7);
    if (q.doom > f.t) { const k = 1 - (q.doom - f.t) / 96; this.put('a_tarot', x, y, 2.35 * s + Math.sin(t * 4 + i) * 0.08, t * (2 + 9 * clamp(k, 0, 1)), 0.9 + 0.25 * clamp(k, 0, 1)); }
    if (look === 'screamer') this.stage.marks.add(x, -y, 1 + ((t * 2) % 1) * 5, 1 + ((t * 2) % 1) * 5, 0, 5, 0.9, 0, ...PINK, 0.4 * (1 - ((t * 2) % 1)));
    if (q.marked >= f.t - 1) this.stage.marks.add(x, -y, 0.9 * s, 0.9 * s, 0, 5, 0.8, 0, ...RED, 0.8);
    if (q.elite) {
      const c = rgb(AURA[q.traits[0]] || '#FFFFFF');
      this.stage.marks.add(x, -y, 1.5 + 0.12 * Math.sin(t * 5), 1.5 + 0.12 * Math.sin(t * 5), 0, 5, 0.78, 0, ...c, 0.95);
      this.put('crown', x, y, (look === 'big' || look === 'charger' ? 1.86 : 1.38) * s, yaw, s * 0.8);
      if (q.sh > 0) this.stage.dots.add(x, 0.75 * s, -y + 0.4, 0, 1.75, 1.95, 1, 0.94, ...ICE, 1, 0, 0, 0, 0);
      if (q.traits.includes('blazing') && rnd() < 0.3) this.puff(7, x + rnd(-0.8, 0.8), y, rnd(0.2, 1.6), 0, 0, 1.5, 0.4, 0.4, ORANGE, { e: rnd(9), tall: 1.5, stay: 1 });
      return;
    }
    if (q.h && q.hp < q.max) this.bar(x, y, (look === 'nest' ? 1.7 : 2.25) * s, 0.75 * s, q.hp / q.max);
  }
  boss(q) {
    const { t } = this, a = this.alpha, id = q.boss;
    const x = q.x + (q.dx || 0) * a, y = q.y + (q.dy || 0) * a, hit = q.hit > 0 ? 0.42 : 0, cold = (q.chill || 0) * 0.4;
    if (y > FAR + 10 || y < -24) return;
    let yaw = Math.PI, h = q.up || 0, lean = 0, squash = 0, ph = t * 5, swing = 0.35, name = 'b_' + id, s = BOSS[id];
    const moving = Math.hypot(q.dx || 0, q.dy || 0);
    if (id === 'bus' || id === 'tank') { ph = t * 9; h += Math.abs(Math.sin(t * 13)) * 0.05; yaw += clamp((q.dx || 0) * 1.6, -0.5, 0.5); if (q.act === 'charge') h += Math.abs(Math.sin(t * 40)) * 0.06; }
    if (id === 'commuter') { name = q.of ? 'b_car' : 'b_engine'; if (!(q.of ? this.f.ids.get(q.of)?.run : q.run) && moving > 0.005) yaw = Math.atan2(-q.dx, q.dy); h += Math.abs(Math.sin(t * 11 + (q.n || 0))) * 0.05; }
    if (id === 'butcher' || id === 'zero' || id === 'harbour') { swing = 0.4 + moving * 3; if (q.up > 0) { lean = -0.3; squash = 0.1; } }
    if (id === 'harbour' && q.act === 'sweep') yaw += Math.sin(clamp(q.a / (q.T || 100), 0, 1) * TAU) * 1.4;
    if (q.act === 'cough') { // doubled up, on his own two feet for once
      const k = Math.max(0, Math.sin(t * 8.5)) ** 3;
      lean = -0.15 - k * 0.5; squash = k * 0.07; swing = 0.1;
      if (k > 0.6 && rnd() < 0.5) this.puff(4, x + rnd(-0.2, 0.2), y - 1, 2.3, rnd(-0.7, 0.7), -2.4, 0.2, 0.34, 0.6, TOXIC, { grow: 0.9, e: rnd(9), stay: 1 });
    } else if (id === 'zero') h += Math.sin(t * 2.2) * 0.12 + 0.12;
    if (id === 'hand') { h += 1 + Math.sin(t * 2) * 0.25; swing = 0; if (q.act === 'tap') { const k = (q.a % 34) / 34; lean = k > 0.55 ? -1.1 : -0.2; h -= k > 0.7 ? 0.7 : 0; } if (q.act === 'swipe') lean = -0.7; }
    if (id === 'ringmaster') {
      swing = 0.35 + moving * 3;
      if (q.act === 'bow') { const k = clamp(Math.min(q.a / 14, (180 - q.a) / 10), 0, 1); lean = -0.75 * k; swing = 0.1; if (rnd() < 0.12) this.puff(3, x + rnd(-2.5, 2.5), y + rnd(-1, 1), 5, rnd(-0.5, 0.5), 0, -1.4, 0.13, 1.6, BRIGHT[Math.floor(rnd(BRIGHT.length))], { turn: rnd(TAU), spin: rnd(-9, 9), stay: 1 }); }
      if (q.act === 'hoops') lean = -0.12 + Math.sin(t * 6) * 0.06;
      if (q.act === 'cannon') this.put('cannon', x + 2.6, y - 0.6, 0, Math.PI + 0.25, 3.4);
    }
    if (id === 'bigwheel') { this.wheel(q, x, y, h, hit, cold); return; }
    if (id === 'tank' && q.guard < 0) { this.stage.dots.add(x, 2.7, -y + 0.5, 0, 0.9 + 0.1 * Math.sin(t * 10), 0.9 + 0.1 * Math.sin(t * 10), 1, 0.8, ...YELLOW, 1, 0, 0, 0, 0); }
    if (q.guard < 0) this.stage.marks.add(x, -y, 2.1 + 0.15 * Math.sin(t * 10), 2.1 + 0.15 * Math.sin(t * 10), 0, 5, 0.84, 0, ...YELLOW, 0.95); // now!
    if (q.guard > 0.5) this.stage.marks.add(x, -y, 1.9, 1.9, 0, 5, 0.88, 0, ...ICE, 0.8);
    this.put(name, x, y, h, yaw, s, WHITE, ph, swing, lean, hit, squash + (q.hit > 0 ? 0.015 : 0), cold);
    if (q.stage > 0 && rnd() < 0.1 * q.stage) this.puff(4, x + rnd(-1, 1), y, 1.8, rnd(-0.3, 0.3), 0, 2, 0.45, 0.9, [0.4, 0.36, 0.48], { grow: 0.8, e: rnd(9), stay: 1 });
  }

  /** Turns to show its face when it goes sideways, and its edge when it comes down a lane. What hangs on it stays upright, more or less. */
  wheel(q, x, y, h, hit, cold) {
    const { t } = this, s = BOSS.bigwheel, w = (this.turned ||= { x, y, ph: 1, yaw: Math.PI * 1.5 }), stuck = q.act === 'stuck';
    w.yaw += ((q.act === 'roll' && q.a > 6 ? 1 : 1.5) * Math.PI - w.yaw) * 0.14;
    if (Math.abs(y - w.y) < 4) w.ph += ((x - w.x) * -Math.sin(w.yaw) + (y - w.y) * Math.cos(w.yaw)) / (WHEEL.r * s * 1.5);
    w.x = x; w.y = y;
    const ph = w.ph + (stuck ? Math.sin(t * 9) * 0.03 : 0), yaw = w.yaw + (stuck ? Math.sin(t * 5) * 0.05 : 0), dance = q.act === 'waltz';
    h += Math.abs(Math.sin(t * 12)) * (q.act === 'roll' ? 0.07 : 0.02);
    this.put('b_wheel', x, y, h, yaw, s, WHITE, ph, 0, stuck ? Math.sin(t * 5) * 0.03 : 0, Math.max(hit, dance && (t * 3.2) % 1 < 0.5 ? 0.22 : 0), q.hit > 0 ? 0.01 : 0, cold);
    for (let i = 0; i < 8; i++) {
      const a = i * (TAU / 8) - ph * 1.5, z = Math.sin(a) * WHEEL.seat * s;
      this.put('gondola', x + Math.sin(yaw) * z, y - Math.cos(yaw) * z, h + (WHEEL.mid + Math.cos(a) * WHEEL.seat) * s, yaw, s, CABIN[i % 4], 0, 0, Math.sin(t * 3 + i) * 0.08, hit);
    }
    if (q.guard < 0) this.stage.marks.add(x, -y, 2.3 + 0.15 * Math.sin(t * 10), 2.3 + 0.15 * Math.sin(t * 10), 0, 5, 0.84, 0, ...YELLOW, 0.95);
    if (stuck && rnd() < 0.25) this.puff(2, x + rnd(-1, 1), y - 0.9, rnd(1, 3.5), 0, 0, 0, 0.35, 0.1, YELLOW, { e: 3, turn: rnd(TAU), stay: 1 });
    if (q.stage > 0 && rnd() < 0.1 * q.stage) this.puff(4, x + rnd(-1, 1), y, 2.4, rnd(-0.3, 0.3), 0, 2, 0.45, 0.9, [0.4, 0.36, 0.48], { grow: 0.8, e: rnd(9), stay: 1 });
  }

  // ---- Us

  crew(dt) {
    const { f, t, tint } = this;
    this.gang(f, dt);
    const slide = clamp((f.x - this.was) * 2.2, -0.45, 0.45), walking = f.over !== 'lost' && !f.card && !this.still;
    this.step = (this.step || 0) + (walking ? dt * (6 + this.go * 1.35) : 0);
    const { step } = this, win = this.won > 0, swing = walking && !win ? 0.62 : 0.1;
    const hop = (ph) => (win ? Math.max(0, Math.sin(t * 9 + ph)) * 0.45 : 0);
    const gun = gunName(f.b), tea = f.on('tea') ? 0.12 : 0;
    const edge = R - 0.25;
    for (const o of this.folk) {
      const x = clamp(this.x + o.x, -edge, edge), h = hop(o.ph);
      this.stage.put(this.mesh('folk' + o.k, 1), x, h, -o.y, -slide, o.s, step + o.ph, swing, 0, tint[0] * o.c, tint[1] * o.c, tint[2] * o.c, tea, 0, 0, 0, 1);
      this.stage.put(this.mesh(gun, 1), x, h, -o.y, -slide, o.s, step + o.ph, swing, 0, 1, 1, 1, tea, 0, 0, 0, 1);
      if (this.plain) this.stage.marks.add(x + 0.1, -o.y, 0.36, 0.28, 0, 6, 0, 0, 0.1, 0.06, 0.2, 0.3);
    }
    f.b.sp.forEach((m, i) => {
      const w = f.w[m.id], s = (this.squad[m.id] ||= { x: slotX(i + 1, f.n), y: slotY(i + 1, f.n) }), k = 1 - Math.exp(-dt * 8);
      s.x += (slotX(i + 1, f.n) - s.x) * k;
      s.y += (slotY(i + 1, f.n) - s.y) * k;
      if (!w || w.down) return;
      const x = clamp(this.x + s.x, -edge, edge), yaw = w.hot || w.a ? -(w.a || 0) * (w.hot ? 1 : 0.4) : -slide;
      if (w.out) { this.put('cannon', x, s.y, 0, -slide, 1.32, WHITE, 0, 0, 0, tea); if (m.evo) this.stage.marks.add(x, -s.y, 0.46, 0.38, 0, 5, 0.72, 0, ...GOLD, 0.8); return; } // he'll be back
      this.put(m.id, x, s.y, hop(i), yaw, 1.32, WHITE, step + i, swing, 0, tea);
      if (m.evo) this.stage.marks.add(x, -s.y, 0.46, 0.38, 0, 5, 0.72, 0, ...GOLD, 0.8);
      this.hands(m.id, w, x, s.y, dt);
    });
    if (f.over !== 'lost') this.put(f.b.leader, this.x, 0, hop(0), -slide, 1.45, WHITE, step, swing, 0, tea, 0, f.b.rank >= 10 ? -0.75 : 0);
    // How many there are, the way the ads do it
    const n = f.heads(), top = 2.1 + Math.min(0.6, f.rad * 0.14);
    if (n !== this.count) { this.bump = 1; this.count = n; }
    this.bump = Math.max(0, (this.bump || 0) - dt * 5);
    const full = !f.space;
    if (f.over !== 'lost') this.stage.text(n, this.x, top + 0.45, 0, 0.8 * (1 + 0.25 * this.bump), ...(full ? GOLD : WHITE));
    if (f.over !== 'lost' && full) this.stage.text('FULL', this.x, top + 1, 0, 0.4, ...GOLD);
    // Whoever left
    this.goers = this.goers.filter((o) => { o.x += o.v * dt; o.y -= this.go * dt * 0.4; this.stage.put(this.mesh('folk' + o.k, 1), o.x, 0, -o.y, -Math.sign(o.v) * 1.4, o.s, t * 14 + o.ph, 0.8, 0, ...tint, 0, 0, 0, 0, 1); return Math.abs(o.x) < 12; });
  }
  /** What you see of somebody doing their job. */
  hands(id, w, x, y, dt) {
    const { f, stage } = this;
    if ((id === 'chef' || id === 'icecream') && w.hot) {
      const kit = f.kits[id], len = kit.len * f.reach, chef = id === 'chef';
      for (let n = dt * 95; n > rnd(); n--) {
        const a = w.a + rnd(-1, 1) * kit.fan * 0.8, v = len / 0.34 * rnd(0.75, 1);
        this.puff(chef ? 7 : 0, x + Math.sin(a) * 0.8, y + Math.cos(a) * 0.8, 0.75, Math.sin(a) * v, Math.cos(a) * v, rnd(-0.6, 0.6), chef ? 0.26 : 0.13, 0.34, chef ? (rnd() < 0.45 ? YELLOW : ORANGE) : rnd() < 0.5 ? WHITE : rgb('#FFC4DC'), { grow: chef ? 2.4 : 1.6, e: rnd(9), stay: 1, tall: 1.1 });
      }
    }
    if (id === 'lecturer' && w.q) for (const i of w.q) {
      const q = f.ids.get(i);
      if (!q || q.dead) continue;
      const fat = 0.055 + 0.05 * Math.min(1, (w.at[w.q.indexOf(i)] || 0) / 4);
      stage.beams.add(x + 0.18, 0.86, -y - 0.6, fat * 2.6, q.x, 0.8, -q.y, 1, 1, 0.16, 0.3, 1);
      if (rnd() < 0.4) this.puff(2, q.x + rnd(-0.2, 0.2), q.y - 0.2, 0.9, 0, 0, 0, 0.24, 0.1, RED, { e: 3, turn: rnd(TAU), stay: 1 });
    }
    if (id === 'bouncer' && w.hot && rnd() < 0.6) this.puff(2, x + Math.sin(w.a) * 0.95, y + Math.cos(w.a) * 0.95, 0.82, 0, 0, 0, 0.3, 0.06, YELLOW, { e: 2.5, turn: rnd(TAU), stay: 1 });
  }

  // ---- Bullets, balls, bees

  flying(dt) {
    const { f, stage, t } = this, a = this.alpha * DT, l = stage.lines;
    const p = f.power?.k, gun = f.b.gun;
    for (const s of f.shots) {
      const x = s.x + s.vx * a, y = s.y + s.vy * a, crowd = s.s === 'crowd';
      if (y > FAR) continue;
      if (crowd && (p === 'rocket' || (gun === 'potato' && !p))) { if (p) this.put('a_rocket', x, y, 0.8, -Math.atan2(s.vx, s.vy), 1.2); else stage.dots.add(x, 0.8, -y, 0, 0.17, 0.15, 0, 0, 0.82, 0.6, 0.32, 1, 0, 0, 0, 0); continue; }
      if (crowd && (p === 'snow' || p === 'giant')) { const r = p === 'giant' ? 0.32 : 0.17; stage.dots.add(x, 0.8, -y, 0, r, r, 0, 0, ...(p === 'giant' ? GOLD : WHITE), 1, 0, 0, 0, 0); continue; }
      if (s.s === 'magician') { this.put('a_ace', x, y, 0.8, t * 22 + s.x, 1); continue; }
      const c = s.pop ? PINK : s.burn ? ORANGE : s.cold ? ICE : TRACER[s.s] || YELLOW, long = crowd && gun === 'crossbow' ? 0.028 : 0.018, w = (crowd ? 0.05 : 0.06) * (1 + 0.16 * Math.min(6, s.w - 1));
      l.add(x - s.vx * long, 0.8, -(y - s.vy * long), w, x, 0.8, -y, 0, c[0], c[1], c[2], 1);
    }
    for (const o of f.air) {
      if (o.k === 'lob') {
        const k = (o.t + this.alpha) / o.T, x = o.x0 + (o.x1 - o.x0) * k, y = o.y0 + (o.y1 - o.y0) * k, h = (o.who === 'gamer' ? 2.6 * (1 - k) : 0.8 * (1 - k)) + 4 * k * (1 - k) * (o.look === 'bit' ? 1 : o.who === 'gamer' ? 0 : 2.9);
        this.put('a_' + o.look, x, y, h + 0.15, t * 9, o.look === 'grenade' || o.look === 'tar' ? 1.35 : 1.15, WHITE, t * 9, 0, t * 11);
      }
      if (o.k === 'bomb') this.put('a_pipe', o.x, o.y - this.go * a, 0, o.x * 9, 1.35, WHITE, 0, 0, 0, Math.sin(t * 16) > 0.4 ? 0.5 : 0);
      if (o.k === 'rocket') { const x = o.x + o.vx * a, y = o.y + o.vy * a, h = 0.9 + Math.sin(Math.min(1, o.t / 26) * Math.PI) * 1.6; this.put('a_rocket', x, y, h, -Math.atan2(o.vx, o.vy), 1.5); if (rnd() < dt * 50) this.puff(4, x, y, h, 0, 0, 0.3, 0.14, 0.3, SMOKE, { grow: 1, e: rnd(9) }); }
      if (o.k === 'man') {
        const k = Math.min(1, (o.t + this.alpha) / o.T), x = o.x0 + (o.x1 - o.x0) * k, y = o.y0 + (o.y1 - o.y0) * k, h = 0.6 + 4 * k * (1 - k) * (o.low ? 1.1 : 3.4);
        this.put('a_man', x, y, h, -Math.atan2(o.x1 - o.x0, o.y1 - o.y0), 1.35, WHITE, t * 9, 0, -1.57 + (0.5 - k) * (o.low ? 0.5 : 1.4));
        if (rnd() < dt * 40) this.puff(4, x, y, h, 0, 0, 0.3, 0.16, 0.35, SMOKE, { grow: 1, e: rnd(9) });
      }
      if (o.k === 'back') this.put('a_man', o.x, o.y, 0, -Math.atan2(f.x - o.x, -o.y), 1.32, WHITE, t * 22, 0.9);
      if (o.k === 'rabbit') this.put('rabbit', o.x + o.to * 5 * a, o.y, Math.abs(Math.sin(t * 11 + o.y)) * 0.45, -Math.atan2(o.to * 5, -2), 1.15);
      if (o.k === 'saw') this.put('a_saw', o.x + o.vx * a, o.y + o.vy * a, o.r * 0.9, -Math.atan2(o.vx, o.vy), o.r * 1.1, WHITE, t * -16);
      if (o.k === 'ball') { this.put('a_ball', o.x, o.y, 0.75 + Math.abs(Math.sin(o.t * 0.22)) * 0.5, t * 5, 1.15, WHITE, 0, 0, t * 9); if (rnd() < 0.4) this.puff(10, o.x, o.y, 0.9, 0, 0, 0, 0.1, 0.2, ORANGE); }
      if (o.k === 'roller') { this.put('a_roller', o.x, o.y + 9 * a, 0, 0, 1.15, WHITE, t * 9); if (rnd() < 0.3) this.smoke(1, o.x + rnd(-1, 1), o.y - 1.4, 0.2, SMOKE, 1, 0.4); }
      if (o.k === 'bike') { const s = o.t / 60, yaw = -Math.atan2(Math.cos(s * 3.3 + o.ph) * 12, o.back ? -26 : 26); this.put('a_bike', o.x, o.y, 0, yaw, 1.45, WHITE); this.put('rocco', o.x, o.y, 0.42, yaw, 1.2, WHITE); if (rnd() < 0.7) this.puff(7, o.x, o.y - (o.back ? -1 : 1), 0.4, 0, 0, 0.6, 0.45, 0.4, ORANGE, { e: rnd(9), tall: 1.4 }); }
    }
    for (const o of f.pets) {
      if (o.k === 'drone') this.put('drone', o.x, o.y, 2.6 + Math.sin(t * 3 + o.n * 1.7) * 0.12, Math.sin(t * 1.3 + o.n) * 0.2, 1.25);
      if (o.k === 'dog') this.put('pup', o.x, o.y, o.on ? 0.12 : Math.abs(Math.sin(t * 12 + o.n)) * 0.16, -(o.a || 0), 1.05, WHITE, t * 19 + o.n, 0.9);
      if (o.k === 'bee') stage.put(this.mesh('bee', 1), o.x, 0.95 + Math.sin(t * 9 + o.n * 2) * 0.2, -o.y, -(o.a || 0), 1.35, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 1);
    }
    for (const o of f.mates) { this.put(o.z === 'shambler' || !ZOMBIES[o.z] ? 'shambler' + (Math.floor(o.ph * 5) % 3) : o.z, o.x, o.y, 0, o.q ? 0.2 : 0, 1.12, GREEN, o.ph + o.t * 0.16, 0.7); stage.marks.add(o.x, -o.y, 0.55, 0.46, 0, 5, 0.72, 0, ...GREEN, 0.9); }
    // What the other side throws. It lands when the circle is full.
    this.throws = this.throws.filter((o) => {
      const k = (f.t + this.alpha - o.t) / o.T;
      if (k >= 1 || k < 0) return false;
      const x = o.x + (o.x2 - o.x) * k, y = o.y + (o.y2 - o.y) * k, h = 1.6 * (1 - k) + 4 * k * (1 - k) * (o.look === 'shell' ? 9 : 4.5);
      if (o.look === 'stilts') { this.put('a_stilts', x, o.y + (o.y2 + 2.3 - o.y) * k, 0, Math.PI, 1.14, BRIGHTER[Math.floor(Math.abs(o.x) * 9) % BRIGHTER.length], t * 14, 0.5, -1.45 * k * k); return true; } // all the way down
      if (o.look === 'daredevil') { this.put('a_daredevil', x, y, h + 0.5, Math.PI - Math.atan2(o.x2 - o.x, o.y - o.y2), 1.9, WHITE, t * 9, 0, -1.57 + (0.5 - k) * 1.5); if (rnd() < 0.7) this.puff(4, x, y, h + 0.5, 0, 0, 0.4, 0.3, 0.4, SMOKE, { grow: 1, e: rnd(9), stay: 1 }); return true; }
      if (o.look === 'knife') { this.put('a_knife', x, y, 0.9, 0, 1.5, WHITE, 0, 0, 1.57); return true; }
      this.put('a_' + o.look, x, y, h + 0.2, o.look === 'cleaver' || o.look === 'ticket' ? 0 : t * 4, { spit: 1.5, rock: 1.9, anchor: 1.7, tyre: 1.5, cleaver: 1.8, ticket: 2, shell: 1.6, fire: 1.3, cabin: 1.9 }[o.look] || 1.3, WHITE, t * 12, 0, o.look === 'shell' ? -k * 2.6 : o.look === 'anchor' ? 0 : o.look === 'cabin' ? Math.sin(t * 7) * 0.5 : t * 6);
      if (o.look === 'fire' && rnd() < 0.6) this.puff(7, x, y, h + 0.3, 0, 0, 0.5, 0.4, 0.3, ORANGE, { e: rnd(9), stay: 1 });
      return true;
    });
    if (this.plane > 0) { // a shadow is all you ever see of it
      this.plane -= dt;
      const y = (1 - this.plane / 2) * 90 - 14;
      stage.marks.add(this.x * 0.4, -y, 5.4, 0.8, 0, 6, 0, 0, ...INKY, 0.4);
      stage.marks.add(this.x * 0.4, -y, 0.8, 3.8, 0, 6, 0, 0, ...INKY, 0.4);
      stage.marks.add(this.x * 0.4, -y + 3.2, 2, 0.6, 0, 6, 0, 0, ...INKY, 0.4);
    }
    this.zaps = this.zaps.filter((z) => {
      z.t += dt;
      for (let i = 2; i < z.p.length; i += 2) {
        const [x0, y0, x1, y1] = [z.p[i - 2], z.p[i - 1], z.p[i], z.p[i + 1]], n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.9));
        let px = x0, py = y0, ph = z.h0 ?? 0.8;
        for (let k = 1; k <= n; k++) { const u = k / n, e = k < n ? z.wild ?? 0.28 : 0, x = x0 + (x1 - x0) * u + rnd(-e, e), y = y0 + (y1 - y0) * u + rnd(-e, e), h = (z.h0 ?? 0.8) + ((z.h1 ?? 0.8) - (z.h0 ?? 0.8)) * u + rnd(-e, e); stage.beams.add(px, ph, -py, z.w ?? 0.17, x, h, -y, 1, ...(z.c || ICE), 1 - z.t / z.T); px = x; py = y; ph = h; }
      }
      return z.t < z.T;
    });
  }

  // ---- Whoever just fell

  falling(dt) {
    this.bodies = this.bodies.filter((b) => {
      b.t += dt;
      b.vh -= 22 * dt;
      b.x += b.vx * dt;
      b.y += (b.vy - this.go) * dt;
      b.h = Math.max(0, b.h + b.vh * dt);
      if (b.h === 0 && b.vh < 0) { b.vh *= -0.3; b.vx *= 0.5; b.vy *= 0.5; b.vl *= 0.4; }
      b.lean += b.vl * dt;
      const k = b.t / b.T;
      if (k >= 1) { if (b.big) this.smoke(5, b.x, b.y, 0.4, SMOKE, 2.4, 0.6); else this.puff(4, b.x, b.y, 0.25, 0, 0, 0.8, 0.34, 0.32, b.ours ? WHITE : SMOKE, { grow: 0.7, e: rnd(9) }); return false; }
      if (b.m) this.put(b.m, b.x, b.y, b.h + 0.1, b.yaw, b.s * (k > 0.7 ? 1 - (k - 0.7) * 2.2 : 1), b.c, b.t * 20, 0.5, b.lean, Math.max(0, 0.7 - b.t * 6), 0, b.ice || 0, b.fire || 0);
      return true;
    });
  }
  drift(dt) {
    const { stage, go } = this;
    for (const d of this.dust) {
      if (!(d.T > 0)) continue;
      d.t += dt;
      if (d.t >= d.T) { d.T = 0; continue; }
      if (d.drag) { const k = Math.exp(-d.drag * dt); d.vx *= k; d.vy *= k; d.vh *= k; }
      d.vh -= d.g * dt;
      d.x += d.vx * dt;
      d.y += (d.vy - (d.stay ? 0 : go)) * dt;
      d.h += d.vh * dt;
      if (d.h < 0.05) { d.h = 0.05; if (d.g) { d.vh *= -0.35; d.vx *= 0.6; d.vy *= 0.6; } }
      d.turn += d.spin * dt;
      const k = d.t / d.T, s = d.size * (1 + d.grow * k) * (d.k === 8 ? 1 : k > 0.6 ? (1 - k) / 0.4 : k < 0.12 && d.k === 4 ? 0.5 + k * 4 : 1);
      (d.k === 8 ? stage.glows : stage.dots).add(d.x, d.h + (d.k === 7 ? s * 0.6 : 0), -d.y, d.turn, s, s * d.tall, d.k, d.e, d.c[0], d.c[1], d.c[2], d.k === 8 ? (1 - k) * 0.7 * d.a : d.a, 0, 0, 0, 0);
    }
  }
  talk(dt) {
    this.words = this.words.filter((w) => {
      w.t += dt;
      const k = w.t / w.T, pop = w.t < 0.12 ? 0.4 + 5 * w.t : 1;
      if (!w.fix) w.y -= this.go * dt * 0.5;
      this.stage.text(w.s, w.x, w.h + k * (w.up ?? 1.1), -w.y, w.size * pop * (k > 0.8 ? (1 - k) * 5 : 1), ...w.c);
      return k < 1;
    });
  }
}

/** Whoever has bright clothes on. */
const FAIR = new Set(['clown', 'dodgem', 'stilts']);

// ---- What every event looks like

const HEAR = {
  join(v, e) { v.comers.push({ n: e.n, x: e.x, y: e.y }); v.say('+' + e.n, e.x, Math.max(e.y, 0.5), 2.2, e.n > 9 ? 1.25 : 0.95, rgb('#8FD0FF')); },
  leave(v, e) {
    v.say('\u2212' + e.n, v.x, 0.5, 2.6, 1.3, RED);
    for (let i = 0; i < Math.min(e.n, 40) && v.folk.length; i++) { const p = v.folk.splice(Math.floor(rnd(v.folk.length)), 1)[0]; v.goers.push({ ...p, x: p.x + v.x, v: (p.x > 0 ? 1 : -1) * rnd(5, 9) }); }
  },
  spared(v, e) { v.puff(1, clamp(e.x, -5, 5), Math.max(e.y, 0), 0.9, 0, 0, 0, 0.5, 0.25, GOLD, { grow: 1, e: 0.75, stay: 1 }); },
  down(v, e) { const s = v.squad[e.id]; if (s) { v.bodies.push({ m: e.id, x: s.x + v.x, y: s.y, h: 0, vx: rnd(-1, 1), vy: -1, vh: 4, lean: 0, vl: 3, yaw: 0, s: 1.32, c: WHITE, t: 0, T: 0.9, ours: 1 }); v.smoke(4, s.x + v.x, s.y, 0.5, SMOKE); } v.shake(0.3); },
  bite(v, e) { v.lose(e.n, e.x, e.y); if (v.t - (v.bitAt || 0) > 0.1) { v.bitAt = v.t; v.say('\u2212' + e.n, clamp(e.x, -4.5, 4.5) + rnd(-0.3, 0.3), Math.max(0, e.y), 1.6, 0.8, RED, 0.7, { fix: 1 }); } v.shake(0.1 + 0.05 * e.n); },
  lost(v) { v.bodies.push({ m: v.f.b.leader, x: v.x, y: 0, h: 0, vx: 0, vy: -0.4, vh: 5, lean: 0, vl: 2.6, yaw: 0, s: 1.45, c: WHITE, t: 0, T: 6, ours: 1 }); v.smoke(9, v.x, 0, 0.5, SMOKE, 3); v.shake(0.8); },
  rise(v) { v.mark(5, v.x, 0, 15, 0.7, GOLD, { ring: 1, fix: 1 }); v.puff(8, v.x, 0, 1, 0, 0, 0, 8, 0.6, GOLD, { stay: 1 }); v.shake(0.6); },
  cash(v, e) { for (let i = Math.min(4, 1 + Math.floor(e.n / 4)); i > 0; i--) v.puff(6, e.x + rnd(-0.3, 0.3), Math.max(0, e.y), 0.6, rnd(-1.4, 1.4), rnd(-1, 1), rnd(3, 5.5), 0.2, 0.7, GOLD, { g: 12 }); if (e.n > 4) v.say('+$' + e.n, clamp(e.x, -4, 4), Math.max(0, e.y), 1.9, 0.75, GOLD); },
  shield(v, e) { v.chips(7, e.x, e.y, 0.8, [BLUE, ICE], 5, 0.16); },
  shieldup(v, e) { v.puff(1, e.x, e.y, 1, 0, 0, 0, 2.4, 0.35, ICE, { grow: -0.4, e: 0.86 }); },
  ice(v, e) { v.chips(3, e.x, e.y, 0.8, ICE, 2.5, 0.1); v.puff(1, e.x, e.y, 0.6, 0, 0, 0, 0.5 * (1 + e.r), 0.25, ICE, { grow: 0.6, e: 0.8 }); },
  bolt(v, e) { v.zaps.push({ p: [e.x + 0.8, e.y + 0.3, e.x, e.y], h0: 12, h1: 0.2, w: 0.34, wild: 0.35, t: 0, T: 0.18, c: YELLOW }); v.puff(8, e.x, e.y, 0.4, 0, 0, 0, 1.8, 0.2, YELLOW); v.mark(4, e.x, e.y, 0.6, 2, INKY, { a: 0.35 }); },
  zap(v, e) { v.zaps.push({ p: e.path, t: 0, T: 0.13 }); for (let i = 2; i < e.path.length; i += 2) if (rnd() < 0.5) v.puff(2, e.path[i], e.path[i + 1], 0.8, 0, 0, 0, 0.32, 0.1, ICE, { e: 3, turn: rnd(TAU) }); },
  boom(v, e) { v.blast(e.x, e.y, e.r, e.who === 'plumber' ? rgb('#5FC8F5') : e.who === 'fireworks' ? BRIGHT[Math.floor(rnd(BRIGHT.length))] : e.who === 'gnome' ? GREEN : ORANGE, e.r < 1.2); if (e.who === 'fireworks') v.chips(5, e.x, e.y, 0.8, BRIGHT, 5, 0.1); },
  pulse(v, e) { v.mark(5, e.x, 0, Math.min(e.r, 46), e.r > 20 ? 0.6 : 0.42, e.who === 'dj' ? PINK : WHITE, { ring: 1, fix: 1, a: 0.95 }); v.shake(e.r > 20 ? 0.35 : 0.06); },
  open(v, e) {
    if (e.what === 'cross') { v.chips(14, e.x, e.y, 3.6, [WHITE, RED], 6, 0.18); return; }
    v.chips(14, e.x, e.y, 0.7, e.what === 'cash' ? [GREEN, GOLD] : [rgb('#D08A4A'), rgb('#A8623A')], 6, 0.18);
    v.smoke(5, e.x, e.y, 0.5, SMOKE, 2.2, 0.55);
    v.shake(0.12);
    if (e.what === 'xp') v.say('+' + e.n + ' XP', e.x, e.y, 1.8, 0.8, ICE);
  },
  wrecked(v, e) { v.chips(16, e.x, e.y, 0.9, [rgb(['#3E9BD9', '#E8B53D', '#D94B7A', '#EDEAF2', '#E8702B', '#FF6FB5'][e.look] || '#E8702B'), rgb('#2A3A5E'), WHITE], 8, 0.24); v.smoke(6, e.x, e.y, 0.7, SMOKE, 2.6, 0.8); v.shake(0.4); },
  smash(v, e) { v.chips(12, e.x, e.y, 0.6, [rgb('#D08A4A'), rgb('#A8623A')], 5, 0.18); v.smoke(4, e.x, e.y, 0.4, SMOKE); },
  power(v) { v.puff(8, v.x, 0, 1, 0, 0, 0, 5, 0.5, YELLOW, { stay: 1 }); v.mark(5, v.x, 0, 5, 0.5, YELLOW, { ring: 1, fix: 1 }); },
  dead(v, e) {
    if (e.y > 66) return;
    const tint = CLOTHES[e.i % CLOTHES.length], look = e.z === 'elite' ? null : e.z, big = e.h || e.r > 0.6;
    if (e.poof) return; // there is a rabbit instead
    if (e.ice) { v.chips(6, e.x, e.y, 0.7, [ICE, WHITE], 4.5, 0.17); return; }
    if (e.who === 'crew') { v.chips(4, e.x, e.y, 0.7, GOO, 4); v.puff(4, e.x, e.y, 0.5, 0, 0, 1, 0.45, 0.35, GOO, { grow: 0.6, e: rnd(9) }); return; }
    v.chips(big ? 9 : 2, e.x, e.y, 0.7, [GOO, tint], big ? 6 : 3.6, big ? 0.2 : 0.12);
    if (look === 'bloater') { v.smoke(6, e.x, e.y, 0.6, TOXIC, 3, 0.6); return; }
    if (!look || look === 'boss' || look === 'nest') { v.smoke(7, e.x, e.y, 0.8, SMOKE, 3, 0.8); return; }
    if (v.bodies.length > 60 || e.y > 48) { v.puff(4, e.x, e.y, 0.5, 0, 0, 1, 0.45, 0.32, SMOKE, { grow: 0.6, e: rnd(9) }); return; }
    const name = look === 'shambler' ? 'shambler' + (e.i % 3) : look, away = big ? 1.5 : rnd(3, 7);
    v.bodies.push({ m: name, x: e.x, y: e.y, h: 0, vx: rnd(-1.6, 1.6), vy: away, vh: big ? 3 : rnd(3.4, 6.4), lean: 0.2, vl: big ? 2.2 : rnd(3, 9), yaw: Math.PI + rnd(-0.5, 0.5), s: (e.r / (ZOMBIES[look]?.r || e.r)) * 1.14, c: tint, t: 0, T: big ? 0.75 : rnd(0.4, 0.6), big, fire: e.fire ? 1 : 0 });
  },
  fire(v, e) {
    if (!v.folk.length) { v.puff(2, v.x + 0.05, 1, 0.82, 0, 0, 0, 0.26, 0.05, YELLOW, { e: 2.5, turn: rnd(TAU), stay: 1 }); return; }
    for (let i = Math.min(2, e.w); i > 0; i--) { const p = v.folk[Math.floor(rnd(v.folk.length))]; v.puff(2, clamp(p.x + v.x, -4.7, 4.7), p.y + 0.75, 0.74, 0, 0, 0, 0.2, 0.05, YELLOW, { e: 2.5, turn: rnd(TAU), stay: 1 }); }
  },
  crit(v, e) { if (v.words.length < 16) v.say(short(e.d), e.x + rnd(-0.3, 0.3), e.y, 1.4, 0.5, YELLOW, 0.55, { up: 0.9 }); },
  elite(v) { v.shake(0.3); },
  elitedown(v, e) { v.blast(e.x, e.y, 3.2, PINK); v.chips(22, e.x, e.y, 1, [GOLD, GOO, PINK], 8, 0.2); v.shake(0.5); v.slowly = 0.35; },
  gate(v, e) {
    const good = !(e.g === 'crowd' || (e.g === 'people' && e.v < 0)), c = good ? GATE[e.g] || BLUE : RED, x = v.x;
    v.chips(16, x, 0.4, 1.2, [c, WHITE], 6, 0.2);
    v.puff(8, x, 0.3, 1, 0, 0, 0, 3.6, 0.35, c, { stay: 1 });
    v.shake(good ? 0.12 : 0.4);
    const says = { rate: '+' + e.v + '% FASTER', dmg: '+' + e.v + '% STRONGER', crowd: 'SURPRISE', times: '\u00d7' + e.v }[e.g];
    if (says) v.say(says, x, 0.6, 2.9, e.g === 'times' ? 1.4 : 0.72, good ? WHITE : RED, 1.1);
  },
  land(v, e) {
    if (e.shape === 'disc') {
      const c = { spit: TOXIC, fire: ORANGE, tap: WHITE, leap: SMOKE, ticket: WHITE, cabin: YELLOW, daredevil: VIOLET }[e.look] || SMOKE;
      v.mark(5, e.x, e.y, e.r * 1.25, 0.3, WHITE, { ring: 1, fix: 1 });
      v.smoke(4 + Math.round(e.r * 2), e.x, e.y, 0.2, c, e.r * 2.2, 0.32 * e.r);
      v.chips(6, e.x, e.y, 0.3, c, 4 + e.r, 0.14);
      if (e.look === 'shell' || e.look === 'fire' || e.look === 'daredevil') v.blast(e.x, e.y, e.r);
      if (e.look === 'cabin') v.chips(7, e.x, e.y, 0.5, [RED, WHITE, GOLD], 6, 0.2);
      v.shake(0.14 * e.r);
    }
    if (e.shape === 'line') {
      if (e.look === 'beam') v.zaps.push({ p: [e.x, 44, e.x2, -5], t: 0, T: 0.28, w: e.r * 1.5, wild: 0.02, c: TOXIC });
      if (e.look === 'gun') v.zaps.push({ p: [e.x, e.y, e.x2, e.y2], t: 0, T: 0.12, w: e.r * 0.7, wild: 0.02, c: YELLOW });
      if (e.look === 'pinch') { v.zaps.push({ p: [e.x, 40, e.x2, -4], t: 0, T: 0.25, w: e.r, wild: 0.02, c: WHITE }); }
      if (e.look === 'knife') v.throws.push({ look: 'knife', x: e.x, y: e.y, x2: e.x2, y2: e.y2, t: v.f.t - 2, T: 11 });
      if (e.look === 'lights') { for (let i = 0; i < 4; i++) v.zaps.push({ p: [e.x + (i - 1.5) * e.r * 0.55, 38, e.x2 + (i - 1.5) * e.r * 0.55, -4], t: 0, T: 0.24, w: 0.5, wild: 0.02, c: [PINK, YELLOW, ICE, GREEN][i] }); }
      v.shake(e.look === 'gun' || e.look === 'knife' ? 0.08 : e.look === 'lights' ? 0.2 : 0.4);
    }
    if (e.shape === 'gap') { for (let x = -4.6; x < 5; x += 0.75) if (Math.abs(x - e.x) > e.r) { v.smoke(1, x, rnd(-1, 1), 0.3, SMOKE, 2, 0.5); if (e.look === 'hoop') for (let i = 0; i < 3; i++) v.puff(7, x + rnd(-0.3, 0.3), rnd(-3, 4), 0.3, 0, 0, 1.8, rnd(0.5, 0.9), rnd(0.35, 0.7), rnd() < 0.5 ? ORANGE : YELLOW, { e: rnd(9), tall: 1.6 }); } v.shake(0.5); }
  },
  clear(v) { v.won = 1; for (let i = 0; i < 46; i++) v.puff(3, v.x + rnd(-4, 4), rnd(-1, 6), rnd(3, 7), rnd(-2, 2), rnd(-1, 1), rnd(0, 4), rnd(0.09, 0.17), rnd(0.9, 1.7), BRIGHT[i % BRIGHT.length], { g: 6, turn: rnd(TAU), spin: rnd(-12, 12), stay: 1 }); },
  shot(v, e) { v.puff(2, e.x + Math.sin(e.a) * 0.9, e.y + Math.cos(e.a) * 0.9, 0.82, 0, 0, 0, e.who === 'farmer' ? 0.55 : 0.36, 0.08, e.who === 'farmer' ? YELLOW : PINK, { e: 4, turn: rnd(TAU), stay: 1 }); if (e.who === 'farmer') v.smoke(2, e.x + Math.sin(e.a), e.y + Math.cos(e.a), 0.8, SMOKE, 1, 0.24, 0.3); },
  beam(v, e) { v.zaps.push({ p: [e.x, e.y + 0.7, e.x2, e.y2], t: 0, T: 0.16, w: 0.16, wild: 0.01, c: WHITE }); v.puff(2, e.x, e.y + 1, 0.85, 0, 0, 0, 0.4, 0.07, WHITE, { e: 4, stay: 1 }); },
  frost(v) { v.mark(5, v.x, 6, 40, 0.7, ICE, { ring: 1, fix: 1 }); for (let i = 0; i < 24; i++) v.puff(10, rnd(-5, 5), rnd(2, 30), rnd(0.3, 2), 0, 0, 1, 0.12, rnd(0.4, 0.8), WHITE); },
  cured(v, e) { v.say('+' + e.n, v.x + 0.5, 0, 2, 0.6, GREEN, 0.7, { fix: 1 }); },
  clang(v, e) { v.puff(2, e.x, e.y, 0.5, 0, 0, 0, 0.35, 0.09, YELLOW, { e: 4, turn: rnd(TAU) }); },
  geyser(v, e) { for (let i = 0; i < 12; i++) v.puff(5, e.x + rnd(-0.3, 0.3), e.y + rnd(-0.3, 0.3), 0.3, rnd(-1.6, 1.6), rnd(-1.6, 1.6), rnd(6, 11), rnd(0.14, 0.26), rnd(0.6, 0.95), rnd() < 0.5 ? rgb('#7FD4FF') : WHITE, { g: 18, tall: 1.4 }); },
  bonk(v, e) { v.puff(2, e.x, e.y, 1, 0, 0, 0, 0.36, 0.08, WHITE, { e: 3, turn: rnd(TAU) }); },
  vet(v, e) { v.puff(8, e.x, e.y, 0.8, 0, 0, 0, 1.4, 0.3, GREEN); },
  plane(v) { v.plane = 2; },
  trick(v, e) {
    v.mark(5, v.x, 0, 9, 0.55, GOLD, { ring: 1, fix: 1 });
    v.puff(8, v.x, 0, 1, 0, 0, 0, 6, 0.5, GOLD, { stay: 1 });
    if (e.id === 'baron') for (let i = 0; i < 26; i++) v.puff(6, rnd(-5, 5), rnd(3, 34), rnd(1, 4), 0, 0, rnd(1, 4), 0.24, rnd(0.5, 1), GOLD, { g: 9 });
    if (e.id === 'lolly') v.mark(5, v.x, 0, 50, 0.8, RED, { ring: 1, fix: 1 });
    if (e.id === 'crook' || e.id === 'keith') v.puff(8, v.x, 8, 1, 0, 0, 0, 9, 0.5, GREEN, { stay: 1 });
    v.shake(0.35);
  },
  throw(v, e) { const o = { ...e, t: v.f.t }; v.throws.push(o); if (e.look === 'daredevil') { o.x += 2.2; o.y -= 2; v.blast(o.x, o.y, 1.8, ORANGE); v.smoke(8, o.x, o.y, 1.6, SMOKE, 3, 0.8); } },
  honk(v, e) { if (rnd() < 0.4) v.say('HONK', e.x, e.y, 1.9, 0.5, YELLOW, 0.5); v.chips(2, e.x, e.y, 1, BRIGHT, 4, 0.12); },
  mime(v, e) { v.puff(1, e.x, e.y, 1.1, 0, 0, 0, 1.5, 0.3, ICE, { grow: 0.4, e: 0.88, stay: 1 }); },
  shatter(v, e) { v.chips(18, e.x, e.y, 1.1, [ICE, WHITE], 6, 0.2); v.puff(1, e.x, e.y, 1.1, 0, 0, 0, 1.8, 0.22, WHITE, { grow: 0.6, e: 0.9 }); },
  bump(v, e) { v.puff(2, e.x, e.y, 0.7, 0, 0, 0, 1, 0.12, YELLOW, { e: 4, turn: rnd(TAU) }); v.chips(4, e.x, e.y, 0.5, [YELLOW, WHITE], 5, 0.14); v.shake(0.22); },
  cannon(v) { const s = v.squad.cannonball; if (!s) return; const x = s.x + v.x; v.puff(2, x, s.y + 0.7, 1.1, 0, 0, 0, 0.7, 0.1, YELLOW, { e: 4, turn: rnd(TAU), stay: 1 }); v.smoke(4, x, s.y + 0.6, 1, SMOKE, 1.8, 0.34, 0.4); },
  cards(v) { const s = v.squad.fortune; if (s) v.puff(8, s.x + v.x, s.y + 0.5, 0.8, 0, 0, 0, 1.5, 0.35, VIOLET, { stay: 1 }); },
  doom(v, e) { const k = v.f.kits.fortune, r = (k?.r || 0) * (1 + v.f.s.area); v.zaps.push({ p: [e.x, e.y + 0.1, e.x, e.y], h0: 13, h1: 0.3, w: 0.3 + e.r * 0.3, wild: 0.04, t: 0, T: 0.2, c: VIOLET }); v.puff(8, e.x, e.y, 0.6, 0, 0, 0, 1.6 + e.r, 0.3, VIOLET); v.chips(5, e.x, e.y, 0.8, [VIOLET, GOLD], 5, 0.13); if (r) v.mark(5, e.x, e.y, r, 0.3, VIOLET, { ring: 1, a: 0.9 }); },
  poof(v, e) { v.smoke(6, e.x, e.y, 0.7, WHITE, 2.4, 0.5, 0.45); for (let i = 0; i < 4; i++) v.puff(2, e.x + rnd(-0.7, 0.7), e.y, rnd(0.6, 2), 0, 0, 0.6, rnd(0.18, 0.34), rnd(0.25, 0.5), GOLD, { e: 2, turn: rnd(TAU), stay: 1 }); },
  clowncar(v, e) { v.smoke(8, e.x, e.y, 0.4, SMOKE, 3, 0.7); v.say('BEEP BEEP', e.x, e.y, 3, 0.8, PINK, 1.1); },
  bow(v, e) { v.chips(24, e.x, e.y, 4, BRIGHT, 6, 0.16); },
  stuck(v, e) { v.smoke(7, e.x, e.y, 1, SMOKE, 3, 0.8); v.shake(0.45); },
  back(v, e) { v.zaps.push({ p: [e.x2, e.y2, e.x, e.y], t: 0, T: 0.35, c: TOXIC, w: 0.22 }); v.smoke(3, e.x, e.y, 0.3, TOXIC); },
  call(v, e) { v.mark(5, e.x, e.y, 4, 0.5, PINK, { ring: 1 }); },
  slip(v, e) { v.chips(3, e.x, e.y, 0.2, YELLOW, 3, 0.14); },
  boss(v) { v.shake(0.6); },
  jump(v) { v.shake(0.2); },
  horn(v) { v.mark(5, 0, 17, 14, 0.6, YELLOW, { ring: 1, fix: 1 }); v.shake(0.3); },
  'open hatch'(v, e) { v.puff(8, e.x, e.y, 2.6, 0, 0, 0, 2.4, 0.5, YELLOW); },
  'charge up'(v) { v.shake(0.2); },
  split(v, e) { v.smoke(10, e.x, e.y, 1, TOXIC, 4, 0.8); },
  angry(v) { v.shake(0.7); v.slowly = 0.25; },
  car(v, e) { v.blast(e.x, e.y, 3, ORANGE); v.chips(14, e.x, e.y, 1, [RED, WHITE], 7, 0.22); v.slowly = 0.2; },
  bossdown(v, e) { for (let i = 0; i < 5; i++) v.blast(e.x + rnd(-2, 2), e.y + rnd(-2, 2), rnd(2, 4), BRIGHT[i % BRIGHT.length]); v.chips(40, e.x, e.y, 1.4, [...BRIGHT, GOLD], 10, 0.24); v.shake(1); v.slowly = 1.1; },
};

// ---- Pictures of people and things for the pages, drawn on a stage of their own

let studio;
const album = new Map(); // what has been drawn before
/**
 * Draws a model on a canvas, or a few: [[model, x, further away, turned by, size, colour], ...]. o: { size, wide: how much
 * wider than high, face: just the top half, tint, gold, yaw, scale, tall: how high it is, walk, dark: only the outline, fit:
 * step back until all of it is in the picture, whatever its shape, or 'low' for something that stands on the ground }.
 */
export function portrait(name, o = {}, c = document.createElement('canvas')) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2.5), size = Math.round((o.size || 72) * ratio), wide = Math.round(size * (o.wide || 1));
  c.width = wide;
  c.height = size;
  const key = JSON.stringify([name, size, o]);
  const pen = c.getContext('2d', { willReadFrequently: Boolean(o.fit) });
  if (album.has(key)) { pen.drawImage(album.get(key), 0, 0); return c; }
  try {
    if (!studio || studio.gl.isContextLost()) studio = new Stage(document.createElement('canvas'), { clear: true });
    const s = studio, cast = Array.isArray(name) ? name : [[name]];
    s.size(wide, size);
    const tall = o.tall || 1.36, yaw = Math.PI + (o.yaw ?? 0.42), up = o.above ?? 0.2, level = Math.sqrt(1 - up * up);
    let mid = o.face ? tall * 0.74 : tall * 0.5, r = (o.face ? tall * 0.36 : tall * 0.62) / (o.scale || 1), side = 0;
    const paint = () => {
      const d = r / Math.tan((14 * Math.PI) / 180);
      s.begin();
      for (const [m, x = 0, y = 0, turn = 0, big = 1, tint, gold = o.gold] of cast) {
        if (!s.has(m)) s.mesh(m, model(m));
        s.put(m, x, 0, -y, yaw + turn, big, 1.1, o.walk ? 0.5 : 0, 0, ...rgb(tint || o.tint || '#7F92BD'), 0, 0, gold ? -0.75 : 0, 0, 1);
      }
      s.look([side, mid + d * up, d * level], [side, mid, 0], 28, { near: 0.1, far: 90 });
      s.paint({ ...LOOKS[0], sun: norm([-0.5, 0.75, 0.6]), fog: [500, 1], line: Math.max(1.6, 110 / (o.size || 72)) * (844 / size) * ratio }, { floor: false, shadows: false });
      pen.clearRect(0, 0, wide, size);
      pen.drawImage(s.canvas, 0, 0);
    };
    paint();
    if (o.fit) for (let i = 0; i < 3; i++) {
      const [x0, x1, y0, y1] = edges(pen, wide, size), much = Math.max(x1 - x0, y1 - y0) / 0.9;
      if (!(much > 0)) break;
      side += ((x0 + x1) / 2 - 0.5) * 2 * r * (wide / size);
      mid -= ((o.fit === 'low' ? y1 - 0.5 - 0.45 * much : (y0 + y1) / 2 - 0.5)) * 2 * r / level;
      r *= much;
      paint();
    }
    if (o.dark) { pen.globalCompositeOperation = 'source-in'; pen.fillStyle = o.dark; pen.fillRect(0, 0, wide, size); pen.globalCompositeOperation = 'source-over'; }
    const kept = document.createElement('canvas');
    kept.width = wide;
    kept.height = size;
    kept.getContext('2d').drawImage(c, 0, 0);
    if (album.size > 220) album.delete(album.keys().next().value);
    album.set(key, kept);
  } catch { /* no pictures, then */ }
  return c;
}
/** Where the picture begins and ends, from 0 to 1: left, right, top, bottom. */
function edges(pen, w, h) {
  const { data } = pen.getImageData(0, 0, w, h);
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (data[i] > 30) { if (x < x0) x0 = x; if (x >= x1) x1 = x + 1; if (y < y0) y0 = y; y1 = y + 1; }
  return [x0 / w, x1 / w, y0 / h, y1 / h];
}
/** For when the pages are put away. */
export function closeStudio() { studio?.destroy(); studio = null; album.clear(); }
