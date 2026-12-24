// The bench of the Sunday Machine on a canvas: drawings to push around, turn over and drop a comet on.
import { Ride, put, solid, trouble, HOME_R, BENCH_W as W, BENCH_H as H, RATE, TURNS } from './machine-engine.js';
import { COLORS, drawComet } from './art.js';
import { drawLine } from './bump-view.js';
import { play as sfx, sound, buzz } from './sound.js';

const TAU = Math.PI * 2;
const STEP = TAU / TURNS;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const paintOf = (part) => (part.by ? COLORS[part.by.color] : '#FFFFFF');

/** Daylight for what was drawn in the dark: a paper that none of the players' colours get lost on. */
export const WORKSHOP = { id: 'workshop', bg: '#CBBEF6', ink: '#20164A', hot: '#E0103A', a: '#FFE03D', b: '#3E74FF', c: '#FFFFFF', onHot: '#FFFFFF' };

// What is inside the lines of a drawing, found the way a paint bucket does it, only from the outside in:
// whatever the paint can't reach is part of the drawing. Little gaps don't let it through.
const SPAN = 160; // a part is 130 long, and the paint has to be able to walk all the way round it
const Q = 1.5;
const N = SPAN * Q;
const cuts = new WeakMap();
function cutOut(shape) {
  let cut = cuts.get(shape);
  if (cut) return cut;
  cut = { inside: null, tints: new Map() };
  cuts.set(shape, cut);
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.translate(N / 2, N / 2);
  g.scale(Q, Q);
  g.lineJoin = g.lineCap = 'round';
  for (const wall of [9, 16, 24]) {
    g.lineWidth = wall;
    for (const l of shape) drawLine(g, l);
    const { data } = g.getImageData(0, 0, N, N);
    const far = new Float32Array(N * N).fill(1e9); // how far from the outside
    const todo = [0];
    far[0] = 0;
    while (todo.length) {
      const i = todo.pop();
      const x = i % N;
      for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && far[j] && data[j * 4 + 3] < 128) { far[j] = 0; todo.push(j); }
    }
    let kept = 0;
    for (let i = 0; i < N * N; i++) if (far[i] && data[i * 4 + 3] < 128) kept++;
    if (kept < N * N * 0.035) continue;
    // Take the thickness of the wall off again, so that the colour ends under the ink.
    const from = (i, j, d) => { if (far[j] + d < far[i]) far[i] = far[j] + d; };
    for (let y = 1; y < N; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; from(i, i - 1, 1); from(i, i - N, 1); from(i, i - N - 1, 1.414); from(i, i - N + 1, 1.414); }
    for (let y = N - 2; y >= 0; y--) for (let x = N - 2; x > 0; x--) { const i = y * N + x; from(i, i + 1, 1); from(i, i + N, 1); from(i, i + N + 1, 1.414); from(i, i + N - 1, 1.414); }
    const edge = (wall / 2 - 1.5) * Q;
    cut.inside = Uint8Array.from(far, (d) => (d > edge ? 255 : 0));
    break;
  }
  return cut;
}
function tinted(cut, color) {
  if (!cut.tints.has(color)) {
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    const img = g.createImageData(N, N);
    const rgb = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    cut.inside.forEach((a, i) => { img.data.set(rgb, i * 4); img.data[i * 4 + 3] = a; });
    g.putImageData(img, 0, 0);
    cut.tints.set(color, c);
  }
  return cut.tints.get(color);
}

/** A drawing cut out of coloured card, around its own middle. If it is all loose lines, those are made of coloured wire. */
function drawPart(g, shape, color, ink, width = 5.5) {
  const cut = cutOut(shape);
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = ink;
  g.lineWidth = cut.inside ? width : width + 4.5;
  if (cut.inside) g.drawImage(tinted(cut, color), -SPAN / 2, -SPAN / 2, SPAN, SPAN);
  for (const l of shape) drawLine(g, l);
  if (cut.inside) return;
  g.strokeStyle = color;
  g.lineWidth = width - 1;
  for (const l of shape) drawLine(g, l);
}

/** The same, standing on the bench. */
function stand(g, shape, [, x, y, turn, flip], color, ink, width, zoom = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(turn * STEP);
  g.scale(flip ? -zoom : zoom, zoom);
  drawPart(g, shape, color, ink, width);
  g.restore();
}

/** One part by itself, for the tray. */
export function drawThing(canvas, part, theme, size) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = canvas.height = Math.round(size * dpr);
  const g = canvas.getContext('2d');
  g.scale((size * dpr) / 142, (size * dpr) / 142);
  g.translate(71, 71);
  drawPart(g, solid(part.lines), paintOf(part), theme.ink, 7);
}

function hole(g, [x, y], theme, time) {
  g.save(); g.translate(x, y);
  g.strokeStyle = theme.ink; g.lineWidth = 2;
  for (const [r, a, spin] of [[HOME_R + 9, 0.55, 0.7], [HOME_R + 17, 0.25, -0.45]]) { g.save(); g.globalAlpha = a; g.rotate(time * spin); g.setLineDash([r * 1.1, r * 0.46]); g.beginPath(); g.ellipse(0, 0, r, r * 0.93, 0, 0, TAU); g.stroke(); g.restore(); }
  g.fillStyle = theme.ink; g.beginPath(); g.arc(0, 0, HOME_R, 0, TAU); g.fill();
  g.strokeStyle = theme.hot; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, HOME_R - 7, time * 2.2, time * 2.2 + 4); g.stroke();
  g.restore();
}
function hatch(g, [x, y], theme) {
  g.fillStyle = theme.ink;
  g.beginPath(); g.moveTo(x - 24, 0); g.lineTo(x + 24, 0); g.lineTo(x + 17, 13); g.lineTo(x - 17, 13); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(x - 6, y + 17); g.lineTo(x + 6, y + 17); g.lineTo(x, y + 25); g.closePath(); g.fill();
}
const dots = (g, pts, color, alpha, width = 3.6) => { if (pts.length < 2) return; g.save(); g.strokeStyle = color; g.globalAlpha = alpha; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([0.1, 8]); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore(); };

/** A still picture of a machine, with the way its comet went. */
export function drawMachine(canvas, bench, parts, machine, theme, color, width = canvas.clientWidth || 110) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round((width * dpr * (bench.tall || H)) / W);
  const g = canvas.getContext('2d');
  g.scale(canvas.width / W, canvas.width / W);
  hatch(g, bench.drop, theme); hole(g, bench.home, theme, 1);
  const shapes = machine.map((m) => solid(parts[m[0]].lines));
  machine.forEach((m, i) => stand(g, shapes[i], m, paintOf(parts[m[0]]), theme.ink, 6.5));
  const ride = new Ride(bench, machine.map((m, i) => put(shapes[i], m)));
  const way = [[ride.x, ride.y]];
  while (!ride.over) { ride.step(); if (ride.tick % 5 === 0) way.push([ride.x, ride.y]); }
  dots(g, way, theme.hot, 1, 5);
  const at = way[Math.floor(way.length * 0.55)];
  drawComet(g, at[0], at[1], COLORS[color], theme.ink, { r: 13, mood: 'fly' });
}

export class Bench {
  /**
   * opts: { machine: [[part, x, y, turn, flip], ...], color, locked, onChange(), onEnd(ride), onTouch(n) }
   * locked: only for watching.
   */
  constructor(canvas, bench, parts, theme, opts = {}) {
    Object.assign(this, { canvas, bench, parts, theme, opts, color: COLORS[opts.color ?? 0], locked: Boolean(opts.locked), pick: null, ride: null, way: [], marks: [], time: 0, alive: true, says: null });
    this.g = canvas.getContext('2d');
    this.shapes = parts.map((p) => solid(p.lines));
    this.reach = this.shapes.map((s) => Math.max(...s.flat().map(([x, y]) => Math.hypot(x, y))));
    this.machine = (opts.machine || []).map((m) => [...m]);
    this.watch = new ResizeObserver(() => this.resize());
    this.watch.observe(canvas);
    this.resize();
    this.changed(false);
    if (!this.locked) this.bind();
    let last = performance.now();
    const loop = (now) => {
      if (!this.alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.time += dt;
      this.update(dt);
      if (this.view) this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    const s = Math.min((w - 10) / W, (h - 6) / H, 1.6);
    this.view = { s, dpr, x: (w - W * s) / 2, y: (h - H * s) / 2, side: (w / s - W) / 2 };
  }
  at(e) { const r = this.canvas.getBoundingClientRect(); return [(e.clientX - r.left - this.view.x) / this.view.s, (e.clientY - r.top - this.view.y) / this.view.s]; }

  // ---- Building

  get placed() { return this.machine.map((m) => m[0]); }
  get ready() { return this.machine.length > 0 && !this.bad.size && !this.ride; }
  places() { return this.machine.map((m) => put(this.shapes[m[0]], m)); }

  changed(tell = true) {
    const places = this.places();
    this.bad = trouble(this.bench, places);
    // The way down is shown as far as the second bounce. What happens after that is the game.
    const ride = new Ride(this.bench, places);
    this.hint = [[ride.x, ride.y]];
    for (let n = 0, more = 45; !ride.over && more > 0;) {
      const quiet = ride.air;
      ride.step();
      if (ride.air === 0 && quiet > 12) n++;
      if (n > 1) more--;
      if (ride.tick % 6 === 0) this.hint.push([ride.x, ride.y]);
    }
    if (tell) this.opts.onChange?.();
  }

  /** Puts a part on the bench where there is room for it, or where the finger is. */
  add(part, at) {
    const have = this.machine.findIndex((m) => m[0] === part);
    if (have >= 0) { this.pick = have; return; }
    this.machine.push([part, 180, 270, 0, 0]);
    this.pick = this.machine.length - 1;
    const m = this.machine[this.pick];
    if (at) this.moveTo(m, at);
    else {
      search: for (const y of [210, 290, 150, 370, 430]) for (const x of [180, 110, 250, 80, 280]) { m[1] = x; m[2] = y; if (!trouble(this.bench, this.places()).has(this.pick)) break search; }
    }
    this.changed();
  }
  moveTo(m, [x, y]) { m[1] = Math.round(Math.max(0, Math.min(W, x))); m[2] = Math.round(Math.max(0, Math.min(H, y))); }
  turn(by) { const m = this.machine[this.pick]; if (!m) return; m[3] = (((m[3] + by) % TURNS) + TURNS) % TURNS; this.changed(); }
  flip() { const m = this.machine[this.pick]; if (!m) return; m[4] = m[4] ? 0 : 1; this.changed(); }
  remove() { if (this.pick === null) return; this.machine.splice(this.pick, 1); this.pick = null; this.changed(); }

  /** Where the three handles of the chosen part are: turn, flip and take away. */
  handles() {
    const m = this.machine[this.pick];
    if (!m || this.locked || this.ride) return [];
    const d = this.reach[m[0]] + 18;
    const r = 17 / this.view.s;
    const side = Math.max(0, this.view.side - 3 / this.view.s);
    return [['turn', 0.78, -0.62], ['flip', -0.78, -0.62], ['remove', 0.78, 0.62]].map(([what, x, y]) => ({ what, r, x: Math.max(r - side, Math.min(W - r + side, m[1] + d * x)), y: Math.max(r, Math.min(H - r, m[2] + d * y)) }));
  }
  /** The part under a finger, as generous as possible. */
  under([x, y]) {
    let best = null;
    let near = 20 / this.view.s + 6;
    this.places().forEach((p, i) => {
      const pts = p.flat();
      const inside = x > Math.min(...pts.map((q) => q[0])) && x < Math.max(...pts.map((q) => q[0])) && y > Math.min(...pts.map((q) => q[1])) && y < Math.max(...pts.map((q) => q[1]));
      const d = Math.min(...pts.map((q) => Math.hypot(q[0] - x, q[1] - y)));
      const score = inside ? Math.min(d, 12) * 0.9 : d;
      if (score < near) { near = score; best = i; }
    });
    return best;
  }

  bind() {
    const c = this.canvas;
    const fingers = new Map();
    let hold = null; // { what: 'move' | 'turn', ... }
    const twist = () => { const [a, b] = [...fingers.values()]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    const down = (e) => {
      sound.unlock();
      if (this.ride || (e.pointerType === 'mouse' && e.button)) return;
      try { c.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
      const p = this.at(e);
      fingers.set(e.pointerId, p);
      const chosen = this.machine[this.pick];
      if (fingers.size === 2 && chosen) { hold = { what: 'twist', from: twist(), turn: chosen[3] }; return; }
      if (fingers.size > 1) return;
      const h = this.handles().find((o) => Math.hypot(o.x - p[0], o.y - p[1]) < Math.max(o.r * 1.35, 23 / this.view.s));
      if (h?.what === 'turn') { hold = { what: 'turn', from: Math.atan2(p[1] - chosen[2], p[0] - chosen[1]), turn: chosen[3], moved: false }; return; }
      if (h) { sfx.tick(); if (h.what === 'flip') this.flip(); else this.remove(); return; }
      const i = this.under(p);
      this.pick = i;
      hold = i === null ? null : { what: 'move', dx: this.machine[i][1] - p[0], dy: this.machine[i][2] - p[1] };
      this.opts.onChange?.();
    };
    const move = (e) => {
      if (!fingers.has(e.pointerId)) return;
      const p = this.at(e);
      fingers.set(e.pointerId, p);
      this.drag(hold, p, () => twist());
    };
    const up = (e) => {
      if (!fingers.delete(e.pointerId)) return;
      const m = this.machine[this.pick];
      // Tapping the handle turns it one step; dragging it turns it round.
      if (hold?.what === 'turn' && !hold.moved) { sfx.tick(); this.turn(1); }
      if (hold?.what === 'move' && m && this.at(e)[1] > H + 24) this.remove();
      hold = null;
    };
    c.addEventListener('pointerdown', down);
    c.addEventListener('pointermove', move);
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', () => { fingers.clear(); hold = null; });
    this.onKey = (e) => {
      const m = this.machine[this.pick];
      if (!m || this.ride || e.target.closest?.('input,a,dialog')) return;
      const n = e.shiftKey ? 1 : 8;
      const way = { ArrowLeft: [-n, 0], ArrowRight: [n, 0], ArrowUp: [0, -n], ArrowDown: [0, n] }[e.key];
      if (way) { this.moveTo(m, [m[1] + way[0], m[2] + way[1]]); this.changed(); } else if (e.key === 'r') this.turn(1); else if (e.key === 'R') this.turn(-1); else if (e.key === 'f') this.flip(); else if (e.key === 'Delete' || e.key === 'Backspace') this.remove(); else return;
      e.preventDefault();
    };
    addEventListener('keydown', this.onKey);
  }
  drag(hold, p, twist) {
    const m = this.machine[this.pick];
    if (!hold || !m) return;
    const was = m.join();
    if (hold.what === 'move') this.moveTo(m, [p[0] + hold.dx, p[1] + hold.dy]);
    else {
      const now = hold.what === 'twist' ? twist() : Math.atan2(p[1] - m[2], p[0] - m[1]);
      m[3] = (((hold.turn + Math.round((now - hold.from) / STEP)) % TURNS) + TURNS) % TURNS;
    }
    if (m.join() === was) return;
    if (hold.what !== 'move') { hold.moved = true; sfx.tick(); }
    this.changed();
  }

  // ---- Riding

  drop() {
    if (this.ride || !this.machine.length) return;
    this.pick = null;
    this.ride = new Ride(this.bench, this.places());
    Object.assign(this, { way: [[this.ride.x, this.ride.y]], marks: [], acc: 0, end: 0, says: null, bumped: this.machine.map(() => 0) });
    sfx.launch(0.1);
  }
  update(dt) {
    if (this.says) this.says.age += dt;
    for (const m of this.marks) m.age += dt;
    if (this.bumped) this.bumped = this.bumped.map((b) => Math.max(0, b - dt * 4));
    const r = this.ride;
    if (!r) return;
    if (r.over) {
      this.end += dt;
      if (this.end > (r.over === 'home' ? 0.5 : 0.25)) { this.ride = null; this.last = r; this.opts.onEnd?.(r); }
      return;
    }
    this.acc += dt * RATE * (this.rate || 1);
    while (this.acc >= 1 && !r.over) {
      this.acc -= 1;
      const news = r.step();
      if (r.tick % 5 === 0) this.way.push([r.x, r.y]);
      if (!news) continue;
      if (news.part >= 0) this.bumped[news.part] = 1;
      if (news.first) { sfx.ping(r.touched.length * 2); buzz(12); this.marks.push({ x: r.x, y: r.y, n: r.touched.length, age: 0 }); this.opts.onTouch?.(r.touched.length); } else sfx.knock(Math.min(1, news.v / 300));
    }
    if (r.over) {
      this.way.push([r.x, r.y]);
      const n = r.touched.length;
      if (r.over === 'home') { if (n) sfx.cup(true); else sfx.land(1); } else if (r.over === 'lost') sfx.lost(); else sfx.grumble();
      this.says = { text: r.over === 'home' ? (n ? `Home, ${n} point${n > 1 ? 's' : ''}` : 'Home, but no points') : r.over === 'lost' ? 'Missed' : 'Stuck', age: 0 };
    }
  }

  render() {
    const { g, view: v, theme: t, ride: r } = this;
    const k = v.s * v.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(k, 0, 0, k, v.x * v.dpr, v.y * v.dpr);
    // The bench: walls and a ceiling, but no floor.
    g.strokeStyle = t.ink; g.lineWidth = 2.5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, H); g.lineTo(0, 12); g.quadraticCurveTo(0, 0, 12, 0); g.lineTo(W - 12, 0); g.quadraticCurveTo(W, 0, W, 12); g.lineTo(W, H); g.stroke();
    g.save(); g.globalAlpha = 0.35; g.setLineDash([3, 9]); g.beginPath(); g.moveTo(6, H); g.lineTo(W - 6, H); g.stroke(); g.restore();
    hatch(g, this.bench.drop, t);
    hole(g, this.bench.home, t, calm.matches ? 0 : this.time);

    if (!r && this.way.length > 1) dots(g, this.way, this.locked ? t.hot : t.ink, this.locked ? 0.9 : 0.3);
    if (!r && !this.locked && this.machine.length) { dots(g, this.hint, t.hot, 0.95); }

    this.machine.forEach((m, i) => {
      const part = this.parts[m[0]];
      const bad = this.bad.has(i);
      const hit = this.bumped?.[i] || 0;
      const paint = paintOf(part);
      g.globalAlpha = bad ? 0.45 : 1;
      stand(g, this.shapes[m[0]], m, hit < 0.6 ? paint : paint === '#FFFFFF' ? t.a : '#FFFFFF', t.ink, 5.5, 1 + Math.sin(hit * Math.PI) * 0.05);
      g.globalAlpha = 1;
      if (bad) { g.save(); g.strokeStyle = t.hot; g.lineWidth = 3; g.setLineDash([7, 7]); g.beginPath(); g.arc(m[1], m[2], this.reach[m[0]] + 8, 0, TAU); g.stroke(); g.restore(); }
      this.name(part.by?.name || 'Halley', m, i);
    });
    if (this.pick !== null && !r) this.renderHandles();
    if (r) {
      dots(g, [...this.way, [r.x, r.y]], t.hot, 1);
      const gone = r.over === 'home' ? Math.max(0, 1 - this.end * 2.2) : 1;
      const [hx, hy] = this.bench.home;
      const x = r.over === 'home' ? hx + (r.x - hx) * gone : r.x;
      const y = r.over === 'home' ? hy + (r.y - hy) * gone : r.y;
      if (gone > 0.05) { g.save(); g.translate(x, y); g.scale(gone, gone); drawComet(g, 0, 0, this.color, t.ink, { r: 9.8, look: Math.atan2(r.vy, r.vx), mood: r.over === 'home' ? 'happy' : r.over ? 'dizzy' : 'fly' }); g.restore(); }
    } else if (!this.locked || this.way.length < 2) {
      drawComet(g, this.bench.drop[0], this.bench.drop[1] - (calm.matches ? 0 : Math.abs(Math.sin(this.time * 3)) * 2), this.color, t.ink, { r: 9.8, look: Math.PI / 2, mood: 'ok' });
    }
    for (const m of this.marks) {
      const up = calm.matches ? 0 : Math.min(1, m.age * 3) * 16;
      g.globalAlpha = Math.max(0, Math.min(1, 2.4 - m.age * 1.2));
      this.text(String(m.n), m.x, m.y - 16 - up, 24);
    }
    g.globalAlpha = 1;
    if (this.says && this.says.age < 2) { g.globalAlpha = Math.min(1, (2 - this.says.age) * 2); this.text(this.says.text, W / 2, 104, 30); g.globalAlpha = 1; }
  }
  text(s, x, y, size) { const { g, theme: t } = this; g.font = `${size}px Dela, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = size * 0.36; g.strokeStyle = t.bg; g.strokeText(s, x, y); g.fillStyle = t.ink; g.fillText(s, x, y); }
  name(text, m, i) {
    const { g, theme: t } = this;
    let low = -Infinity;
    for (const l of this.places()[i]) for (const [, y] of l) low = Math.max(low, y);
    g.save(); g.font = '700 13px Familjen, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = t.bg; g.globalAlpha = 0.9;
    const y = Math.min(H - 16, low + 6);
    g.strokeText(text, m[1], y); g.fillStyle = t.ink; g.fillText(text, m[1], y); g.restore();
  }
  renderHandles() {
    const { g, theme: t } = this;
    const m = this.machine[this.pick];
    if (!m) return;
    if (!this.bad.has(this.pick)) { g.save(); g.strokeStyle = t.ink; g.globalAlpha = 0.45; g.lineWidth = 2; g.setLineDash([2, 6]); g.beginPath(); g.arc(m[1], m[2], this.reach[m[0]] + 8, 0, TAU); g.stroke(); g.restore(); }
    for (const h of this.handles()) {
      const r = h.r * 0.42;
      g.save(); g.translate(h.x, h.y);
      g.fillStyle = t.ink; g.beginPath(); g.arc(0, 0, h.r, 0, TAU); g.fill();
      g.strokeStyle = g.fillStyle = t.bg; g.lineWidth = h.r * 0.15; g.lineCap = g.lineJoin = 'round';
      const head = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-r * 0.55, -r * 0.5); g.lineTo(0, 0); g.lineTo(-r * 0.55, r * 0.5); g.stroke(); g.restore(); };
      if (h.what === 'turn') {
        const q = r * 1.08;
        g.beginPath(); g.arc(0, 0, q, Math.PI * 0.02, Math.PI * 1.62); g.stroke();
        g.save(); g.rotate(Math.PI * 1.62); g.translate(q, 0); g.beginPath(); g.moveTo(-r * 0.62, -r * 0.1); g.lineTo(r * 0.62, -r * 0.1); g.lineTo(0, r * 0.78); g.closePath(); g.fill(); g.restore();
      }
      if (h.what === 'flip') { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * 0.35, 0); g.lineTo(s * r * 1.35, 0); g.stroke(); head(s * r * 1.35, 0, s > 0 ? 0 : Math.PI); } g.beginPath(); g.moveTo(0, -r * 1.2); g.lineTo(0, r * 1.2); g.stroke(); }
      if (h.what === 'remove') { g.beginPath(); g.moveTo(-r * 0.75, -r * 0.75); g.lineTo(r * 0.75, r * 0.75); g.moveTo(r * 0.75, -r * 0.75); g.lineTo(-r * 0.75, r * 0.75); g.stroke(); }
      g.restore();
    }
  }

  destroy() { this.alive = false; this.watch.disconnect(); if (this.onKey) removeEventListener('keydown', this.onKey); }
}
