// The paper of Bump in the Dark on a canvas: throwing comets at a drawing nobody can see, and making one.
import { throwComet, glow, canThrow, entry, inkIn, PAPER_W as W, PAPER_H as H, THROWS, INK, STROKES_MAX } from './bump-engine.js';
import { THEMES, COLORS, drawComet } from './art.js';
import { play as sfx, sound, buzz } from './sound.js';

/** This game is always played at night, whatever the day. */
export const NIGHT = { ...THEMES[4], id: 'dark', hot: '#FFE03D', onHot: '#17183D' };
const DARK = [15, 16, 48];
const LIGHT = [253, 243, 208];
const LIT = '#FFE03D';
const TAU = Math.PI * 2;
const SPEED = 620; // how fast a comet flies, in paper units per second
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// A rabbit for the rules and the front page. The house never hides one of these.
export const RABBIT = [[115, 173, 100, 145, 89, 120, 85, 97, 85, 70, 89, 47, 95, 33, 105, 26, 116, 25, 129, 37, 136, 53, 143, 86, 144, 155], [156, 155, 157, 86, 164, 53, 171, 37, 184, 25, 195, 26, 205, 33, 211, 47, 215, 70, 215, 97, 211, 120, 200, 145, 185, 173], [144, 155, 156, 155], [115, 173, 87, 193, 74, 207, 64, 233, 63, 260, 73, 288, 92, 312, 119, 329, 140, 335, 160, 335, 181, 329, 208, 312, 227, 288, 237, 260, 236, 233, 226, 207, 213, 193, 185, 173], [124, 237, 122, 245, 115, 250, 108, 245, 106, 237, 108, 228, 115, 223, 122, 228, 124, 237], [194, 237, 192, 245, 185, 250, 178, 245, 176, 237, 178, 228, 185, 223, 192, 228, 194, 237], [135, 271, 165, 271, 150, 286, 135, 271], [150, 286, 141, 299, 127, 304, 112, 301], [150, 286, 159, 299, 173, 304, 188, 301], [92, 271, 22, 260], [92, 286, 25, 298], [208, 271, 278, 260], [208, 286, 275, 298]];

const polyline = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
/** The same line drawn by a steadier hand: gentle bends come out round, real corners stay corners. */
export function drawLine(g, pts) {
  g.beginPath();
  g.moveTo(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [[ax, ay], [bx, by], [cx, cy]] = [pts[i - 1], pts[i], pts[i + 1]];
    const straight = ((bx - ax) * (cx - bx) + (by - ay) * (cy - by)) / (Math.hypot(bx - ax, by - ay) * Math.hypot(cx - bx, cy - by) || 1);
    if (straight < 0.6) { g.lineTo(bx, by); continue; }
    g.lineTo((ax + bx) / 2, (ay + by) / 2);
    g.quadraticCurveTo(bx, by, (bx + cx) / 2, (by + cy) / 2);
  }
  g.lineTo(...pts.at(-1));
  g.stroke();
}
const strokeOf = (l) => { const out = []; for (let i = 0; i < l.length; i += 2) out.push([l[i], l[i + 1]]); return out; };
/** Every stretch of line these throws lit up. */
const bitsOf = (lines, flights) => flights.flatMap((f) => f.hits.map((hit) => ({ pts: glow(lines, hit), age: 1 })));

/** The paper in its own units. on: 0 is dark, 1 is with the lights on. */
function paint(g, lines, { on = 0, bits = [], flights = [], color = LIT, corner = 14 } = {}) {
  g.save();
  g.beginPath(); g.roundRect(0, 0, W, H, corner);
  g.fillStyle = `rgb(${DARK.map((v, i) => Math.round(v + (LIGHT[i] - v) * on)).join()})`; g.fill();
  g.clip();
  g.lineCap = g.lineJoin = 'round';
  flights.forEach((f, i) => { g.strokeStyle = on > 0.5 ? NIGHT.bg : color; g.globalAlpha = on > 0.5 ? 0.22 : i === flights.length - 1 ? 0.85 : 0.35; g.lineWidth = 2.4; g.setLineDash([0.1, 7]); polyline(g, f.path); });
  g.setLineDash([]);
  if (on < 1) {
    for (const [w, a] of [[26, 0.09], [15, 0.16], [6.5, 1]]) {
      g.strokeStyle = LIT; g.lineWidth = w;
      for (const b of bits) { g.globalAlpha = a * (1 - on) * Math.min(1, b.age); drawLine(g, b.pts); }
    }
  }
  if (on > 0) {
    g.globalAlpha = on; g.strokeStyle = LIT; g.lineWidth = 19;
    for (const b of bits) drawLine(g, b.pts);
    g.strokeStyle = NIGHT.bg; g.lineWidth = 6.5;
    for (const l of lines) drawLine(g, strokeOf(l));
  }
  g.restore();
}

/** A still picture of a drawing. throws: what somebody lit up. on: with the lights on. mark: a big question mark instead. */
export function drawStill(canvas, lines, { throws = [], on = false, color = 0, mark = false, width = canvas.clientWidth || 100 } = {}) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round((width * dpr * H) / W);
  const g = canvas.getContext('2d');
  g.scale(canvas.width / W, canvas.width / W);
  const flights = throws.map((t) => throwComet(lines, t));
  paint(g, lines, { on: on ? 1 : 0, bits: bitsOf(lines, flights), flights, color: COLORS[color], corner: 0 });
  if (mark) { g.fillStyle = LIT; g.font = '150px Dela, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', W / 2, H / 2 + 8); }
}

/** What the two canvases share: a sheet of paper that fits, and one finger. */
class Sheet {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.time = 0;
    this.alive = true;
    this.watch = new ResizeObserver(() => this.resize());
    this.watch.observe(canvas);
    this.resize();
    let pid;
    const on = {
      pointerdown: (e) => {
        sound.unlock();
        if (pid !== undefined || (e.pointerType === 'mouse' && e.button)) return;
        pid = e.pointerId;
        try { canvas.setPointerCapture(pid); } catch { /* synthetic events */ }
        this.down(this.at(e));
      },
      pointermove: (e) => { if (e.pointerId === pid) for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) this.move(this.at(x)); },
      pointerup: (e) => { if (e.pointerId === pid) { pid = undefined; this.up(); } },
      pointercancel: () => { pid = undefined; this.cancel(); },
    };
    for (const [k, f] of Object.entries(on)) canvas.addEventListener(k, f);
    let last = performance.now();
    const loop = (now) => {
      if (!this.alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.time += dt;
      this.update?.(dt);
      if (this.view) this.render(this.g);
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
    const s = Math.min((w - 32) / W, (h - 12) / H, 1.7);
    this.view = { s, dpr, x: (w - W * s) / 2, y: (h - H * s) / 2 };
  }
  at(e) {
    const r = this.canvas.getBoundingClientRect();
    return [(e.clientX - r.left - this.view.x) / this.view.s, (e.clientY - r.top - this.view.y) / this.view.s];
  }
  begin() {
    const { g, view: v } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const k = v.s * v.dpr;
    g.setTransform(k, 0, 0, k, v.x * v.dpr, v.y * v.dpr);
  }
  edge() { const { g, view: v } = this; g.strokeStyle = NIGHT.ink; g.lineWidth = 2.5 / v.s; g.beginPath(); g.roundRect(0, 0, W, H, 14); g.stroke(); }
  destroy() { this.alive = false; this.watch.disconnect(); this.off?.(); }
}

/** The whole way across the paper along a line, as a throw. Aiming like this is finer than the swipe itself. */
function across([x1, y1], [x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 10) return null;
  let from = -Infinity;
  let to = Infinity;
  for (const [p, d, size] of [[x1, dx, W], [y1, dy, H]]) {
    if (Math.abs(d) < 1e-6) { if (p < 0 || p > size) return null; continue; }
    const [a, b] = [-p / d, (size - p) / d];
    from = Math.max(from, Math.min(a, b));
    to = Math.min(to, Math.max(a, b));
  }
  if (from >= to) return null;
  const round = (v, size) => Math.max(0, Math.min(size, Math.round(v)));
  const t = [round(x1 + dx * from, W), round(y1 + dy * from, H), round(x1 + dx * to, W), round(y1 + dy * to, H)];
  return canThrow(t) ? t : null;
}

export class Dark extends Sheet {
  /** opts: { color, throws, max, on, onThrow(throw), onEnd() } */
  constructor(canvas, lines, opts = {}) {
    super(canvas);
    Object.assign(this, { lines, opts, color: COLORS[opts.color ?? 0], max: opts.max ?? THROWS, on: opts.on ? 1 : 0, lights: Boolean(opts.on), aim: null, flight: null, rings: [] });
    this.flights = (opts.throws || []).map((t) => throwComet(lines, t));
    this.bits = bitsOf(lines, this.flights);
    this.key = { a: 0.9, o: 0 };
    const onKey = (e) => {
      if (this.busy || e.target.closest?.('input,button,a,dialog')) return;
      const k = this.key;
      const fine = e.shiftKey ? 0.2 : 1;
      if (e.key === 'ArrowLeft') k.a -= 0.05 * fine;
      else if (e.key === 'ArrowRight') k.a += 0.05 * fine;
      else if (e.key === 'ArrowUp') k.o = Math.max(-140, k.o - 7 * fine);
      else if (e.key === 'ArrowDown') k.o = Math.min(140, k.o + 7 * fine);
      else if ((e.key === ' ' || e.key === 'Enter') && this.aim) { e.preventDefault(); sound.unlock(); this.up(); return; } else return;
      e.preventDefault();
      const [c, s] = [Math.cos(k.a), Math.sin(k.a)];
      const mid = [W / 2 - s * k.o, H / 2 + c * k.o];
      this.aim = across(mid, [mid[0] + c * 50, mid[1] + s * 50]);
    };
    addEventListener('keydown', onKey);
    this.off = () => removeEventListener('keydown', onKey);
  }

  get used() { return this.flights.length; }
  get busy() { return this.lights || Boolean(this.flight) || this.used >= this.max; }

  down(p) { this.from = this.busy ? null : p; }
  move(p) { if (this.from) this.aim = across(this.from, p); }
  cancel() { this.from = null; this.aim = null; }
  up() {
    const t = this.aim;
    this.cancel();
    if (!t || this.busy) return;
    const way = throwComet(this.lines, t);
    this.flight = { ...way, throw: t, leg: 0, d: 0, n: 0, rest: 0 };
    sfx.launch(0.3);
    this.opts.onThrow?.(t);
  }

  /** Lights on. The flicker is part of the fun. */
  reveal() { this.lights = true; this.since = this.time; }
  /** Off again, with nothing lit. */
  wipe() { Object.assign(this, { flights: [], bits: [], flight: null, lights: false, on: 0 }); }

  update(dt) {
    for (const b of this.bits) b.age = Math.min(1, b.age + dt * 6);
    this.rings = this.rings.filter((r) => (r.life -= dt * 2.4) > 0);
    if (this.lights && this.on < 1) { const t = this.time - (this.since ?? 0); this.on = calm.matches ? 1 : t < 0.08 ? 0.5 : t < 0.2 ? 0.08 : t < 0.27 ? 0.7 : t < 0.36 ? 0.3 : Math.min(1, 0.3 + (t - 0.36) * 5); }
    const f = this.flight;
    if (!f) return;
    let go = dt * SPEED;
    while (go > 0 && f.leg < f.path.length - 1) {
      const [a, b] = [f.path[f.leg], f.path[f.leg + 1]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (f.d + go < len) { f.d += go; go = 0; break; }
      go -= len - f.d;
      f.d = 0;
      const touched = f.hits.filter((x) => x.leg === f.leg);
      f.leg++;
      for (const hit of touched) { this.bits.push({ pts: glow(this.lines, hit), age: 0.15 }); this.rings.push({ p: b, life: 1 }); sfx.ping(f.n++); buzz(8); }
      if (!touched.length) sfx.knock(0.4);
    }
    if (f.leg >= f.path.length - 1) {
      f.rest += dt;
      if (f.rest > 0.55) { this.flight = null; this.flights.push(f); this.opts.onEnd?.(f); }
    }
  }

  render(g) {
    this.begin();
    const f = this.flight;
    let at;
    let look = 0;
    const now = [...this.flights];
    if (f) {
      const last = f.path.length - 1;
      const a = f.path[Math.min(f.leg, last)];
      const b = f.path[Math.min(f.leg + 1, last)];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      at = [a[0] + ((b[0] - a[0]) * f.d) / len, a[1] + ((b[1] - a[1]) * f.d) / len];
      look = Math.atan2(b[1] - a[1], b[0] - a[0]);
      now.push({ path: [...f.path.slice(0, Math.min(f.leg, last) + 1), at] });
    }
    paint(g, this.lines, { on: this.on, bits: this.bits, flights: now, color: this.color });
    g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 14); g.clip();
    for (const r of this.rings) { g.globalAlpha = r.life * 0.8; g.strokeStyle = NIGHT.ink; g.lineWidth = 2.5; g.beginPath(); g.arc(r.p[0], r.p[1], 6 + (1 - r.life) * 26, 0, TAU); g.stroke(); }
    g.globalAlpha = 1;
    if (this.aim) {
      const [x, y, dx, dy] = entry(this.aim);
      const len = Math.hypot(this.aim[2] - x, this.aim[3] - y);
      g.fillStyle = NIGHT.ink;
      for (let d = 26; d < len; d += 12) { g.globalAlpha = 0.85 - 0.6 * (d / len); g.beginPath(); g.arc(x + dx * d, y + dy * d, 2.4, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
      drawComet(g, x + dx * 9, y + dy * 9, this.color, NIGHT.ink, { r: 13, look: Math.atan2(dy, dx), mood: 'fly' });
    } else if (!this.busy && !this.used && !this.from && !calm.matches) this.hint(g);
    if (at) drawComet(g, at[0], at[1], this.color, NIGHT.ink, { r: 12, look, mood: f.rest ? 'dizzy' : f.n && f.d < 40 ? 'cross' : 'fly', alpha: f.rest ? Math.max(0, 1 - f.rest * 1.9) : 1 });
    g.restore();
    this.edge();
  }

  /** A ghost of a finger, swiping. */
  hint(g) {
    const t = (this.time % 2.6) / 1.1;
    if (t > 1.25) return;
    const k = Math.min(1, t);
    const p = [70 + 150 * k, 120 + 110 * k];
    g.strokeStyle = g.fillStyle = NIGHT.ink; g.lineCap = 'round'; g.lineWidth = 5; g.globalAlpha = 0.3 * Math.min(1, (1.25 - t) * 4);
    g.beginPath(); g.moveTo(70, 120); g.lineTo(...p); g.stroke();
    g.beginPath(); g.arc(p[0], p[1], 13, 0, TAU); g.fill();
    g.globalAlpha = 1;
  }
}

export class Pen extends Sheet {
  /** opts: { strokes, onChange() }. strokes is a list of [[x, y], ...]. */
  constructor(canvas, opts = {}) { super(canvas); this.opts = opts; this.strokes = opts.strokes || []; this.used = inkIn(this.strokes.map((s) => s.flat())); }
  get left() { return Math.max(0, 1 - this.used / INK); }
  clamp([x, y]) { return [Math.max(4, Math.min(W - 4, x)), Math.max(4, Math.min(H - 4, y))]; }
  down(p) {
    if (this.used >= INK || this.strokes.length >= STROKES_MAX) { this.opts.onChange?.(); return; }
    this.now = [this.clamp(p)];
    this.strokes.push(this.now);
  }
  move(raw) {
    if (!this.now) return;
    const p = this.clamp(raw);
    const q = this.now.at(-1);
    const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (d < 3) return;
    if (this.used + d > INK) { this.up(); return; }
    this.used += d;
    this.now.push(p);
    this.opts.onChange?.();
  }
  up() { this.now = null; this.opts.onChange?.(); }
  cancel() { this.up(); }
  undo() { this.strokes.pop(); this.recount(); }
  clear() { this.strokes.length = 0; this.recount(); }
  recount() { this.used = inkIn(this.strokes.map((s) => s.flat())); this.opts.onChange?.(); }
  render(g) {
    this.begin();
    g.fillStyle = `rgb(${LIGHT.join()})`; g.beginPath(); g.roundRect(0, 0, W, H, 14); g.fill();
    g.strokeStyle = g.fillStyle = NIGHT.bg; g.lineWidth = 6.5; g.lineCap = g.lineJoin = 'round';
    for (const s of this.strokes) {
      if (s.length < 2) { g.beginPath(); g.arc(s[0][0], s[0][1], 3.2, 0, TAU); g.fill(); continue; }
      drawLine(g, s);
    }
    this.edge();
  }
}
