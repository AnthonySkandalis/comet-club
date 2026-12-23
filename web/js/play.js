// The playing screen, and the race replay. Both step the same Sim the server uses.
import { Sim, W, H, BALL, AIM_MAX, TICKS_PER_SECOND } from './engine.js';
import { THEMES, applyTheme, drawPaper, drawBodies, drawTrail, drawComet } from './art.js';
import { play as sfx, sound, buzz } from './sound.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const FAIL = { burn: 'Toasted', lost: 'Lost in space', fizzle: 'Ran out of puff' };

/** Shared canvas plumbing: sizing, cached paper, render loop. */
export class Stage {
  constructor(canvas, level, theme, { top = 64, bottom = 56 } = {}) {
    Object.assign(this, { canvas, level, theme, top, bottom });
    this.g = canvas.getContext('2d');
    this.time = 0;
    this.alive = true;
    this.onResize = () => this.resize();
    addEventListener('resize', this.onResize);
    this.resize();
    let last = performance.now();
    const loop = (now) => {
      if (!this.alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.time += calm.matches ? dt * 0.15 : dt;
      this.update(dt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  update() {}

  resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    const css = getComputedStyle(document.documentElement);
    const safe = (n) => parseFloat(css.getPropertyValue(n)) || 0;
    const top = this.top + safe('--sat');
    const bottom = this.bottom + safe('--sab');
    const s = Math.min(w / W, (h - top - bottom) / H);
    this.view = { s, dpr, x: (w - W * s) / 2, y: top + (h - top - bottom - H * s) / 2, w, h };
    this.paper = null;
  }

  setLevel(level, theme = this.theme) { this.level = level; this.theme = theme; this.paper = null; }

  begin(shake = 0) {
    const { g, view: v } = this;
    const k = v.s * v.dpr;
    if (!this.paper) {
      const p = document.createElement('canvas');
      p.width = this.canvas.width;
      p.height = this.canvas.height;
      const pg = p.getContext('2d');
      pg.setTransform(k, 0, 0, k, v.x * v.dpr, v.y * v.dpr);
      drawPaper(pg, this.level, this.theme, -v.x / v.s, -v.y / v.s, (v.w - v.x) / v.s, (v.h - v.y) / v.s);
      this.paper = p;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.paper, 0, 0);
    const j = calm.matches ? 0 : shake;
    g.setTransform(k, 0, 0, k, v.x * v.dpr + Math.sin(this.time * 90) * j * k, v.y * v.dpr + Math.cos(this.time * 77) * j * k);
    this.k = k;
  }

  toWorld(e) {
    const r = this.canvas.getBoundingClientRect();
    return [(e.clientX - r.left - this.view.x) / this.view.s, (e.clientY - r.top - this.view.y) / this.view.s];
  }

  destroy() { this.alive = false; removeEventListener('resize', this.onResize); }
}

export class Play extends Stage {
  /** opts: { color, label, shots, onShot(shots), onState(sim), onDone(sim, shots), say(text) } */
  constructor(canvas, level, theme, opts = {}) {
    super(canvas, level, theme, opts);
    this.opts = opts;
    this.color = opts.color || '#FFFFFF';
    this.sim = new Sim(level);
    this.shots = [];
    this.trails = [];
    this.puffs = [];
    this.hits = new Map();
    this.shake = 0;
    this.acc = 0;
    this.mood = 'ok';
    this.moodFor = 0;
    this.look = -Math.PI / 2;
    this.aim = null;
    this.key = { a: Math.atan2(this.sim.lie.ny, this.sim.lie.nx), p: 130 };
    for (const s of opts.shots || []) this.replay(s);
    this.bind();
    opts.onState?.(this.sim);
    if (this.sim.done) setTimeout(() => this.alive && this.finish(), 0);
  }

  replay(s) {
    if (!this.sim.launch(s[0], s[1])) return;
    this.shots.push(s);
    const pts = [[this.sim.x, this.sim.y]];
    while (this.sim.flying) this.track(pts, this.sim.step());
    this.trails.push(pts);
  }

  track(pts, e) {
    if (e === 'warp') pts.push(null);
    if (e in FAIL) return;
    if (this.sim.ticks % 3 === 0 || e) pts.push([this.sim.x, this.sim.y]);
  }

  bind() {
    const c = this.canvas;
    this.handlers = {
      pointerdown: (e) => {
        sound.unlock();
        if (this.pid !== undefined || (e.pointerType === 'mouse' && e.button)) return;
        this.pid = e.pointerId;
        try { c.setPointerCapture(e.pointerId); } catch { /* synthetic events */ }
        if (this.sim.flying) { this.fast = true; return; }
        if (!this.sim.done) this.drag = [e.clientX, e.clientY];
      },
      pointermove: (e) => {
        if (e.pointerId !== this.pid || !this.drag) return;
        // Pull back like a catapult. Long pulls keep full power and give finer aim.
        const dx = this.drag[0] - e.clientX;
        const dy = this.drag[1] - e.clientY;
        const len = Math.hypot(dx, dy);
        if (len < 14) { this.aim = null; return; }
        const p = Math.min(1, (len - 6) / 135) * (AIM_MAX - 1);
        this.setAim([Math.trunc((dx / len) * p), Math.trunc((dy / len) * p)]);
      },
      pointerup: (e) => {
        if (e.pointerId !== this.pid) return;
        this.pid = undefined;
        this.fast = false;
        this.drag = null;
        const a = this.aim;
        this.aim = null;
        if (a) this.fire(a);
      },
      pointercancel: () => { this.pid = undefined; this.fast = false; this.drag = null; this.aim = null; },
    };
    for (const [k, f] of Object.entries(this.handlers)) c.addEventListener(k, f);
    this.onKey = (e) => {
      if (this.sim.flying || this.sim.done || this.drag || e.target.closest?.('input,button,a,dialog')) return;
      const fine = e.shiftKey ? 0.2 : 1;
      const k = this.key;
      if (e.key === 'ArrowLeft') k.a -= 0.03 * fine;
      else if (e.key === 'ArrowRight') k.a += 0.03 * fine;
      else if (e.key === 'ArrowUp') k.p = Math.min(AIM_MAX - 1, k.p + 4 * fine);
      else if (e.key === 'ArrowDown') k.p = Math.max(20, k.p - 4 * fine);
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); sound.unlock(); const a = this.aim; this.aim = null; if (a) this.fire(a); return; } else return;
      e.preventDefault();
      this.setAim([Math.trunc(Math.cos(k.a) * k.p), Math.trunc(Math.sin(k.a) * k.p)]);
    };
    addEventListener('keydown', this.onKey);
  }

  setAim(a) {
    if (this.aim && this.aim[0] === a[0] && this.aim[1] === a[1]) return;
    this.aim = a;
    this.look = Math.atan2(a[1], a[0]);
    this.preview = [];
    this.legal = this.sim.canLaunch(a[0], a[1]);
    if (!this.legal) return;
    const s = this.peek ??= new Sim(this.level);
    this.sim.bodies.forEach((b, i) => { s.bodies[i].x = b.x; s.bodies[i].y = b.y; });
    s.lie = { ...this.sim.lie };
    s.star = this.sim.star;
    s.strokes = 0; s.done = false; s.holed = false; s.flying = false;
    s.rest();
    s.launch(a[0], a[1]);
    for (let i = 1; i <= 78 && s.flying; i++) { s.step(); if (i % 6 === 0 && s.flying) this.preview.push([s.x, s.y]); }
  }

  fire(a) {
    if (!this.sim.launch(a[0], a[1])) { if (!this.sim.flying) this.opts.say?.('Aim away from the ground'); return; }
    this.shots.push(a);
    this.trails.push([[this.sim.x, this.sim.y]]);
    const p = Math.hypot(a[0], a[1]) / AIM_MAX;
    sfx.launch(p);
    buzz(12);
    this.puff(this.sim.x, this.sim.y, 6, this.theme.ink);
    this.acc = 0;
    this.opts.onState?.(this.sim);
    // Saved the moment it leaves: closing the app does not take a stroke back.
    this.opts.onShot?.(this.shots);
  }

  puff(x, y, n, color, speed = 40) {
    if (calm.matches) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random());
      this.puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, r: 1.5 + Math.random() * 3, color, sq: Math.random() < 0.5, heart: this.level.fx === 'hearts' });
    }
  }

  update(dt) {
    const s = this.sim;
    this.shake = Math.max(0, this.shake - dt * 18);
    for (const [k, v] of this.hits) { const n = v + dt * 4; if (n >= 1) this.hits.delete(k); else this.hits.set(k, n); }
    this.puffs = this.puffs.filter((p) => {
      p.life -= dt * 1.4; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.97; p.vy *= 0.97;
      return p.life > 0;
    });
    if (this.moodFor > 0 && (this.moodFor -= dt) <= 0) this.mood = 'ok';
    if (!s.flying) return;
    this.look = Math.atan2(s.vy, s.vx);
    const near = Math.hypot(this.level.cup[0] - s.x, this.level.cup[1] - s.y);
    const rate = this.fast ? 3 : near < 52 && !calm.matches ? 0.45 : 1; // hold your breath near the hole
    this.acc += dt * TICKS_PER_SECOND * rate;
    const pts = this.trails.at(-1);
    while (this.acc >= 1 && s.flying) {
      this.acc -= 1;
      const v = Math.hypot(s.vx, s.vy);
      const at = [s.x, s.y];
      const hadStar = s.star;
      const e = s.step();
      this.track(pts, e);
      if (s.star && !hadStar) { sfx.star(); this.puff(...this.level.star, 14, '#FFE03D', 70); this.opts.onState?.(s); }
      if (!e || e === 'star') continue;
      if (e === 'bounce') { if (this.level.fx === 'disco') this.disco(); sfx.bounce(); buzz(10); this.hits.set(this.closest(), 0.01); this.shake = 2; }
      if (e === 'warp') { sfx.warp(); this.puff(s.x, s.y, 10, this.theme.b, 60); }
      if (e === 'land') {
        sfx.land(Math.min(1, v / 300)); buzz(18); this.shake = Math.min(4, v / 90);
        this.puff(s.x, s.y, 9, this.theme.ink, 50);
        this.look = Math.atan2(s.lie.ny, s.lie.nx);
      }
      if (e in FAIL) {
        sfx[e === 'burn' ? 'burn' : 'lost'](); buzz(40);
        this.puff(at[0], at[1], 16, this.theme.hot, 90);
        this.mood = 'dizzy'; this.moodFor = 1.4;
        this.opts.say?.(`${FAIL[e]}. Back you go.`);
      }
      if (e === 'cup') {
        const good = s.score <= (this.level.par || 3);
        sfx.cup(good); buzz([20, 40, 60]);
        for (const c of [this.theme.hot, this.theme.a, this.theme.b, this.theme.c]) this.puff(s.x, s.y, good ? 16 : 7, c, 150);
      }
      this.opts.onState?.(s);
      if (s.done) this.finish();
    }
  }

  /** Every bounce changes the lights. */
  disco() {
    this.setLevel(this.level, THEMES[(THEMES.indexOf(this.theme) + 1 + Math.floor(Math.random() * (THEMES.length - 1))) % THEMES.length]);
    applyTheme(this.theme);
  }

  snow() {
    const { g, view: v } = this;
    const [w, h] = [v.w / v.s, v.h / v.s];
    g.fillStyle = '#FFFFFF';
    for (let i = 0; i < 46; i++) {
      const speed = 14 + (i % 5) * 7;
      const x = ((i * 97.3 + Math.sin(this.time * 0.8 + i) * 9) % w) - v.x / v.s;
      const y = ((i * 61.7 + this.time * speed) % h) - v.y / v.s;
      g.beginPath(); g.arc(x, y, 1.3 + (i % 4) * 0.6, 0, 7); g.fill();
    }
  }

  closest() {
    let best = -1; let d = Infinity;
    this.sim.bodies.forEach((b, i) => {
      const q = Math.hypot(b.x - this.sim.x, b.y - this.sim.y) - b.r;
      if (b.k === 'bumper' && q < d) { d = q; best = i; }
    });
    return best;
  }

  finish() {
    if (this.finished) return;
    this.finished = true;
    setTimeout(() => this.alive && this.opts.onDone?.(this.sim, this.shots), this.sim.holed ? 1000 : 700);
  }

  render() {
    if (!this.view) return;
    const { g, sim: s, theme: t } = this;
    this.begin(this.shake);
    const live = s.flying || s.holed ? this.trails.length - 1 : -1;
    this.trails.forEach((p, i) => { if (i !== live) drawTrail(g, p, t.ink, 1.3, 0.42); });
    if (live >= 0) {
      const p = this.trails[live];
      drawTrail(g, p, t.ink, 1.6, 0.7);
      drawTrail(g, p, t.ink, 6.4, 1, p.length - 26);
      drawTrail(g, p, this.color, 4, 1, p.length - 25);
    }
    drawBodies(g, this.level, s, t, this.k, { time: this.time, label: this.opts.label, starTaken: s.star, hits: this.hits });

    if (this.level.fx === 'snow') this.snow();
    if (this.aim) {
      const a = this.aim;
      const p = Math.hypot(a[0], a[1]) / AIM_MAX;
      g.fillStyle = t.ink;
      this.preview.forEach(([x, y], i) => { g.globalAlpha = 1 - i / 15; g.beginPath(); g.arc(x, y, 2.6 - i * 0.12, 0, 7); g.fill(); });
      g.globalAlpha = this.legal ? 1 : 0.3;
      // Elastic behind the comet shows how far you have pulled.
      const l = Math.hypot(a[0], a[1]);
      const ex = s.x - (a[0] / l) * (10 + p * 34);
      const ey = s.y - (a[1] / l) * (10 + p * 34);
      g.strokeStyle = t.ink; g.lineWidth = 7; g.lineCap = 'round';
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(ex, ey); g.stroke();
      g.strokeStyle = t.hot; g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(ex, ey); g.stroke();
      g.globalAlpha = 1;
      const side = s.x > W / 2 ? -1 : 1;
      const label = `${Math.round(p * 100)}%`;
      g.font = '15px Dela, sans-serif'; g.textAlign = side < 0 ? 'right' : 'left'; g.textBaseline = 'middle';
      g.lineWidth = 5; g.strokeStyle = t.bg; g.lineJoin = 'round';
      g.strokeText(label, s.x + side * 18, s.y - 20); g.fillStyle = t.ink; g.fillText(label, s.x + side * 18, s.y - 20);
    }
    if (!s.holed) {
      const v = this.view;
      const l = -v.x / v.s; const r = (v.w - v.x) / v.s; const u = -v.y / v.s; const d = (v.h - v.y) / v.s;
      if (s.x < l || s.x > r || s.y < u || s.y > d) {
        const x = Math.max(l + 14, Math.min(r - 14, s.x));
        const y = Math.max(u + 14, Math.min(d - 14, s.y));
        g.save(); g.translate(x, y); g.rotate(Math.atan2(s.y - y, s.x - x));
        g.fillStyle = t.hot; g.strokeStyle = t.ink; g.lineWidth = 1.6; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
      }
      const idle = !s.flying && !this.aim && this.shots.length === 0 && !calm.matches;
      const bob = idle ? Math.abs(Math.sin(this.time * 4)) * 2.5 : 0;
      drawComet(g, s.x + s.lie.nx * bob * !s.flying, s.y + s.lie.ny * bob * !s.flying, this.color, t.ink, {
        look: this.look, mood: s.flying ? 'fly' : this.mood, blink: this.time % 3.4 > 3.25, dog: this.level.fx === 'dog',
      });
    }
    for (const p of this.puffs) {
      g.globalAlpha = Math.min(1, p.life * 1.6); g.fillStyle = p.color;
      if (p.heart) { g.font = `${p.r * 5}px sans-serif`; g.textAlign = 'center'; g.fillText('\u2665\uFE0E', p.x, p.y); } else if (p.sq) g.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); else { g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
  }

  destroy() {
    super.destroy();
    for (const [k, f] of Object.entries(this.handlers)) this.canvas.removeEventListener(k, f);
    removeEventListener('keydown', this.onKey);
  }
}

/**
 * Everyone's run at once. Time only passes in flight, so runs played back
 * without pauses share one clock: the first home really was the fastest.
 */
export class Race extends Stage {
  constructor(canvas, level, theme, entries, opts = {}) {
    super(canvas, level, theme, opts);
    this.opts = opts;
    this.start(level, entries);
  }

  start(level, entries, theme) {
    this.setLevel(level, theme);
    this.clock = new Sim(level);
    this.acc = -70; // a beat before the off
    this.over = false;
    this.runs = entries.map((e) => ({ ...e, sim: new Sim(level), i: 0, trails: [], home: 0 }));
    this.places = 0;
    this.opts.onState?.(this.runs);
  }

  update(dt) {
    if (this.over || !this.runs) return;
    this.acc += dt * TICKS_PER_SECOND * 1.4;
    let changed = false;
    while (this.acc >= 1 && !this.over) {
      this.acc -= 1;
      this.clock.advanceBodies();
      this.clock.ticks++;
      for (const r of this.runs) {
        const s = r.sim;
        if (s.done) continue;
        if (!s.flying) {
          if (r.i >= r.shots.length || !s.launch(...r.shots[r.i++])) { s.done = true; changed = true; continue; }
          r.trails.push([[s.x, s.y]]);
          changed = true;
        }
        const e = s.step();
        const pts = r.trails.at(-1);
        if (e === 'warp') pts.push(null);
        if (!(e in FAIL) && s.ticks % 3 === 0) pts.push([s.x, s.y]);
        if (s.done) { changed = true; if (s.holed) { r.home = ++this.places; sfx.cup(this.places === 1); } }
      }
      if (this.runs.every((r) => r.sim.done)) this.over = true;
    }
    if (changed) this.opts.onState?.(this.runs);
    if (this.over) this.opts.onOver?.(this.runs);
  }

  render() {
    if (!this.view || !this.runs) return;
    const { g, theme: t } = this;
    this.begin();
    for (const r of this.runs) r.trails.forEach((p) => { drawTrail(g, p, t.ink, 3, 0.55); drawTrail(g, p, r.color, 1.8, 0.95); });
    drawBodies(g, this.level, this.clock, t, this.k, { time: this.time, label: this.opts.label?.() });
    for (const r of this.runs) {
      const s = r.sim;
      if (s.holed) continue;
      drawComet(g, s.x, s.y, r.color, t.ink, { look: s.flying ? Math.atan2(s.vy, s.vx) : -Math.PI / 2, mood: s.flying ? 'fly' : s.done ? 'dizzy' : 'ok' });
      g.font = '600 10px Familjen, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      g.lineWidth = 3.5; g.lineJoin = 'round'; g.strokeStyle = t.bg; g.strokeText(r.name, s.x, s.y - 12);
      g.fillStyle = t.ink; g.fillText(r.name, s.x, s.y - 12);
    }
  }
}
