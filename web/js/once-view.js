// The table of All At Once on a canvas. It loops the ten seconds, shows how a day ended, and lets you throw.
// Everything is turned so that your own seat is at the bottom.
import { Slide, stonesOn, openStone, secretStone, spot, downFrom, canThrow, RIM, RINGS, TICKS, LAST, AIM, POST, SIZE, SPEED } from './once-engine.js';
import { COLORS, drawComet } from './art.js';
import { play as sfx, sound, buzz } from './sound.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const HALF = 226; // how far from the middle the picture reaches
const PULL = 200; // pixels for a full-strength throw
const ROCK = '#B7B3C6';

// The discs from the outside in, per day of the week.
const DISCS = {
  butter: ['#FFF6D6', '#FF8FB1', '#86A8FF', '#F0312B'], cobalt: ['#1230B4', '#FF7FB0', '#7FE8D6', '#FFE03D'], flamingo: ['#FFE9F0', '#FFD84D', '#A794FF', '#D9112C'],
  mint: ['#FFF6D6', '#F9B4D0', '#FFF27A', '#F0401A'], night: ['#2B2D68', '#6B7BFF', '#2BC4A9', '#FF6A47'], tangerine: ['#FFD24A', '#FF5C8A', '#A56BFF', '#FFF6D6'], sky: ['#FFFFFF', '#FFE66D', '#9AA9FF', '#E6174F'],
};
const inkOn = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 3 + ((n >> 8) & 255) * 6 + (n & 255)) / 10 > 120 ? '#15122B' : '#FFF6E0'; };

/** The empty table: discs, points and posts. `turn` maps the world to the picture. */
export function drawTable(g, table, theme, turn = (p) => p) {
  const discs = DISCS[theme.id] || DISCS.mint;
  g.lineJoin = 'round';
  g.fillStyle = theme.ink;
  g.globalAlpha = 0.16;
  g.beginPath(); g.ellipse(0, 13, RIM + 2, RIM, 0, 0, TAU); g.fill();
  g.globalAlpha = 1;
  [...RINGS].reverse().forEach(([r, points], i) => {
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = discs[i]; g.fill();
    g.strokeStyle = theme.ink; g.lineWidth = 3; g.stroke();
    const next = [...RINGS].reverse()[i + 1]?.[0] ?? 0;
    const at = next ? (r + next) / 2 : 0;
    g.fillStyle = inkOn(discs[i]); g.globalAlpha = 0.62; g.font = '15px Dela, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(points), at * 0.7071, at * 0.7071 + 1);
    g.globalAlpha = 1;
  });
  for (const p of table.posts) {
    const [x, y] = turn(p);
    g.beginPath(); g.arc(x, y + 2.5, POST, 0, TAU); g.fillStyle = theme.ink; g.fill();
    g.beginPath(); g.arc(x, y, POST, 0, TAU); g.fillStyle = theme.ink; g.fill();
    g.beginPath(); g.arc(x - 1.6, y - 1.8, POST * 0.42, 0, TAU); g.fillStyle = theme.bg; g.globalAlpha = 0.75; g.fill(); g.globalAlpha = 1;
  }
}

const turner = (seat) => { const [dx, dy] = downFrom(seat); return ([x, y]) => [x * dy - y * dx, x * dx + y * dy]; };

/** A small still picture of how things stand, for lists and the front page. */
export function drawStill(canvas, table, theme, players, seat = 0, size = canvas.clientWidth || 118) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = canvas.height = Math.round(size * dpr);
  const g = canvas.getContext('2d');
  const s = canvas.width / (RIM * 2 + 34);
  g.setTransform(s, 0, 0, s, canvas.width / 2, canvas.height / 2 - 4 * s);
  const turn = turner(seat);
  drawTable(g, table, theme, turn);
  const slide = new Slide(table, stonesOn(table, players)).finish();
  slide.stones.forEach((st, i) => {
    if (st.state !== 'on') return;
    const [x, y] = turn([st.x, st.y]);
    const p = players.find((q) => q.id === st.by);
    drawComet(g, x, y, p ? COLORS[p.color] : ROCK, theme.ink, { r: st.r, blink: !p, mood: p && slide.points(i) === 10 ? 'happy' : 'ok', look: Math.atan2(-y, -x) });
  });
}

export class Table {
  /**
   * opts: { seat, people: id -> { name, color }, me, stage: true when it fills the screen, top, bottom,
   *   onTick(slide), onThrow([at, right, down]), onOver(slide), onGo(stone), onAim() }
   */
  constructor(canvas, table, theme, opts = {}) {
    Object.assign(this, { canvas, table, theme, opts, seat: opts.seat ?? 0 });
    this.g = canvas.getContext('2d');
    this.turn = turner(this.seat);
    this.time = 0;
    this.bursts = [];
    this.alive = true;
    this.aim = null;
    this.key = { a: -Math.PI / 2, p: 90 };
    this.onResize = () => this.resize();
    addEventListener('resize', this.onResize);
    this.resize();
    if (opts.stage) this.bind();
    let last = performance.now();
    const loop = (now) => {
      if (!this.alive) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.time += dt;
      this.update(dt);
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  resize() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    const css = getComputedStyle(document.documentElement);
    const safe = (n) => (this.opts.stage ? parseFloat(css.getPropertyValue(n)) || 0 : 0);
    const top = (this.opts.top ?? 0) + safe('--sat');
    const room = h - top - (this.opts.bottom ?? 0) - safe('--sab');
    const s = Math.min(w / (HALF * 2), room / (HALF * 2), 1.25);
    this.view = { s, dpr, x: w / 2, y: top + Math.min(HALF * s, room / 2) + Math.max(0, (room - HALF * 2 * s) * 0.3) };
  }

  /** Plays these stones from the top. aim: 'open' or 'secret' if you are about to throw one, and then it loops until you do. */
  start(stones, { aim = null, rate = 1, loop = Boolean(aim) } = {}) {
    Object.assign(this, { base: stones, kind: aim, looping: loop, rate, mine: null, aim: null });
    this.restart();
  }

  restart() {
    this.slide = new Slide(this.table, this.base);
    this.fx = this.slide.stones.map(() => ({ trail: [], sore: 0, gone: 0 }));
    this.acc = 0;
    this.rest = 0;
    this.told = false;
  }

  /** Straight to how it ends. */
  skip() { this.looping = false; this.rate = 1; if (!this.slide.over) this.quiet(() => { while (!this.slide.over) this.tick(); }); }
  quiet(fn) { const was = this.hush; this.hush = true; fn(); this.hush = was; this.bursts = []; this.fx.forEach((f) => { f.sore = 0; f.trail = []; if (f.gone) f.gone = 1; }); }

  tick() {
    const { slide } = this;
    for (const n of slide.step()) {
      const v = Math.min(1, n.v / 260);
      if (n.e === 'go') { this.sfx('slide'); this.opts.onGo?.(slide.stones[n.a]); }
      if (n.e === 'hit') { if (v > 0.02) this.sfx('clack', v); if (v > 0.12) { this.burst(n.x, n.y, v); if (n.b === this.mine || n.a === this.mine) buzz(8 + 20 * v); } for (const i of [n.a, n.b]) this.fx[i].sore = Math.max(this.fx[i].sore, v > 0.06 ? 0.4 + v : 0); }
      if (n.e === 'post') { this.sfx('knock', v); if (v > 0.12) this.burst(n.x, n.y, v * 0.7); }
      if (n.e === 'off') { this.fx[n.a].gone = 0.001; this.sfx('drop'); }
    }
    if (slide.tick % 5 === 0) slide.stones.forEach((s, i) => { if ((s.state === 'on' || s.state === 'coming') && (s.vx || s.vy)) { const t = this.fx[i].trail; t.push(this.turn([s.x, s.y])); if (t.length > 60) t.shift(); } });
  }
  sfx(name, v) { if (!this.hush && !this.mute) sfx[name](v); }
  burst(x, y, v) { if (!calm.matches && !this.hush) this.bursts.push({ p: this.turn([x, y]), v, life: 1 }); }

  update(dt) {
    this.bursts = this.bursts.filter((b) => (b.life -= dt * 3.4) > 0);
    if (!this.slide) return;
    for (const f of this.fx) { f.sore = Math.max(0, f.sore - dt * 0.7); if (f.gone && f.gone < 1) f.gone = Math.min(1, f.gone + dt * 2.6); }
    if (this.slide.over) {
      this.rest += dt;
      if (this.looping && this.rest > 1) { this.restart(); return; }
      if (!this.looping && !this.told && this.rest > 0.45) { this.told = true; this.opts.onOver?.(this.slide); }
      return;
    }
    // Once your stone has settled there is less to look at, so the rest hurries along.
    const m = this.mine === null ? null : this.slide.stones[this.mine];
    const settled = m && m.state !== 'waiting' && !m.vx && !m.vy;
    this.acc += dt * TICKS * this.rate * (this.fast ? 3 : settled ? 1.8 : 1);
    while (this.acc >= 1 && !this.slide.over) { this.acc -= 1; this.tick(); }
    this.opts.onTick?.(this.slide);
  }

  get tooLate() { return this.slide.tick > LAST; }

  letGo() {
    const a = this.aim;
    this.aim = null;
    if (!a || !this.kind) return;
    const t = [this.slide.tick, ...a];
    if (this.tooLate || !canThrow(t)) return;
    const { me } = this.opts;
    this.slide.add(this.kind === 'open' ? openStone(this.seat, t, 0, me) : secretStone(this.seat, t, me));
    this.mine = this.slide.stones.length - 1;
    this.fx.push({ trail: [], sore: 0, gone: 0 });
    this.kind = null;
    this.looping = false;
    buzz(12);
    this.opts.onThrow?.(t);
  }

  bind() {
    const c = this.canvas;
    let from = null;
    let pid;
    const on = {
      pointerdown: (e) => {
        sound.unlock();
        if (pid !== undefined || (e.pointerType === 'mouse' && e.button)) return;
        pid = e.pointerId;
        try { c.setPointerCapture(pid); } catch { /* synthetic events */ }
        if (this.kind) from = [e.clientX, e.clientY]; else this.fast = true;
      },
      pointermove: (e) => {
        if (e.pointerId !== pid || !from) return;
        // Pull back like a catapult, from anywhere.
        const dx = from[0] - e.clientX;
        const dy = from[1] - e.clientY;
        const len = Math.hypot(dx, dy);
        if (len < 14) { this.aim = null; return; }
        const p = Math.min(1, (len - 6) / PULL) * (AIM - 1);
        this.setAim([Math.trunc((dx / len) * p), Math.trunc((dy / len) * p)]);
      },
      pointerup: (e) => { if (e.pointerId !== pid) return; pid = undefined; from = null; this.fast = false; this.letGo(); },
      pointercancel: () => { pid = undefined; from = null; this.fast = false; this.aim = null; },
    };
    for (const [k, f] of Object.entries(on)) c.addEventListener(k, f);
    this.onKey = (e) => {
      if (!this.kind || from || e.target.closest?.('input,button,a,dialog')) return;
      const k = this.key;
      const fine = e.shiftKey ? 0.2 : 1;
      if (e.key === 'ArrowLeft') k.a -= 0.03 * fine;
      else if (e.key === 'ArrowRight') k.a += 0.03 * fine;
      else if (e.key === 'ArrowUp') k.p = Math.min(AIM - 1, k.p + 4 * fine);
      else if (e.key === 'ArrowDown') k.p = Math.max(20, k.p - 4 * fine);
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); sound.unlock(); this.letGo(); return; } else return;
      e.preventDefault();
      this.setAim([Math.trunc(Math.cos(k.a) * k.p), Math.trunc(Math.sin(k.a) * k.p)]);
    };
    addEventListener('keydown', this.onKey);
  }

  setAim(a) { this.aim = a; this.opts.onAim?.(); }

  who(s) { return s.by === null ? { name: 'Halley', color: null } : this.opts.people[s.by] || { name: '?', color: 8 }; }

  label(text, x, y, { size = 12, bold = true } = {}) {
    const { g, theme: t, view: v } = this;
    g.font = `${bold ? 700 : 600} ${size / v.s}px Familjen, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.lineJoin = 'round'; g.lineWidth = 4 / v.s; g.strokeStyle = t.bg; g.strokeText(text, x, y);
    g.fillStyle = t.ink; g.fillText(text, x, y);
  }

  render() {
    const { g, view: v, theme: t, slide } = this;
    if (!v || !slide) return;
    const k = v.s * v.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(k, 0, 0, k, v.x * v.dpr, v.y * v.dpr);
    drawTable(g, this.table, t, this.turn);
    g.lineCap = 'round';

    // Somebody who has thrown has a secret stone out there too. Nobody knows more than that until the day is over.
    for (const { seat } of this.opts.hidden || []) {
      const [x, y] = this.turn(spot(seat, true));
      g.setLineDash([4, 5]); g.lineWidth = 2; g.strokeStyle = t.ink; g.beginPath(); g.arc(x, y, SIZE - 2, 0, TAU); g.stroke(); g.setLineDash([]);
      g.fillStyle = t.ink; g.font = '14px Dela, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', x, y + 1);
    }

    slide.stones.forEach((s, i) => {
      const { trail } = this.fx[i];
      g.fillStyle = t.ink;
      trail.forEach(([x, y], j) => { const a = (j - trail.length + 24) / 24; if (a <= 0) return; g.globalAlpha = a * 0.5; g.beginPath(); g.arc(x, y, 1.7, 0, TAU); g.fill(); });
      g.globalAlpha = 1;
    });
    slide.stones.forEach((s, i) => {
      const { sore, gone } = this.fx[i];
      if (gone >= 1) return;
      const past = gone * 0.42;
      const [x, y] = this.turn([s.x + s.vx * past, s.y + s.vy * past]);
      const moving = s.vx * s.vx + s.vy * s.vy > 30 && s.state !== 'waiting';
      const p = this.who(s);
      const mine = s.by === this.opts.me;
      const mood = gone ? 'dizzy' : moving ? (sore > 0.75 ? 'dizzy' : 'fly') : sore > 0.02 ? 'cross' : slide.over && s.state === 'on' && slide.points(i) === 10 ? 'happy' : 'ok';
      const [vx, vy] = this.turn([s.vx, s.vy]);
      const look = moving ? Math.atan2(vy, vx) : Math.atan2(-y, -x);
      g.save();
      g.translate(x, y); g.scale(1 - gone, 1 - gone);
      drawComet(g, 0, 0, p.color === null ? ROCK : COLORS[p.color], t.ink, { r: s.r, mood: p.color === null && !moving && !gone ? 'ok' : mood, blink: p.color === null && !moving, look, alpha: s.state === 'waiting' ? 0.75 : 1 });
      g.restore();
      if (s.kind === 'secret' && !gone) { g.save(); g.translate(x + s.r * 0.78, y - s.r * 0.78); g.fillStyle = t.ink; g.beginPath(); g.arc(0, 0, 6.5, 0, TAU); g.fill(); g.fillStyle = t.bg; g.font = '9px Dela, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 0.8); g.restore(); }
      if (gone || (s.by === null && s.state === 'waiting')) return;
      // Above the stone, unless that would be off the picture.
      if (s.by !== null) this.label(mine ? 'you' : p.name, x, y < -190 ? y + s.r + 15 : y - s.r - 5);
    });

    for (const b of this.bursts) {
      const r = (8 + 16 * b.v) * (1.25 - b.life * 0.5);
      g.save(); g.translate(b.p[0], b.p[1]); g.globalAlpha = Math.min(1, b.life * 1.8);
      g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; g.lineTo(Math.cos(a) * (i % 2 ? r * 0.42 : r), Math.sin(a) * (i % 2 ? r * 0.42 : r)); } g.closePath();
      g.fillStyle = '#FFFFFF'; g.fill(); g.strokeStyle = t.ink; g.lineWidth = 2; g.stroke(); g.restore();
    }
    if (this.kind) this.renderAim();
  }

  renderAim() {
    const { g, theme: t, aim: a, kind } = this;
    const [x, y] = [kind === 'secret' ? 17 : -17, 206];
    const late = this.tooLate;
    const color = COLORS[this.opts.people[this.opts.me].color];
    if (a) {
      const l = Math.hypot(a[0], a[1]);
      const p = l / AIM;
      const [ux, uy] = [a[0] / l, a[1] / l];
      const ok = canThrow([0, ...a]) && !late;
      g.globalAlpha = ok ? 1 : 0.35;
      // Only the start of the way is shown: how far it slides is for you to learn. Every table is different.
      const far = ((l * SPEED) ** 2 / (2 * this.table.ice)) * 0.36;
      g.fillStyle = t.ink;
      for (let d = 60 + p * 60; d < far; d += 11) { g.globalAlpha = (ok ? 0.8 : 0.3) * (1 - d / (far + 30)); g.beginPath(); g.arc(x + ux * d, y + uy * d, 2.6, 0, TAU); g.fill(); }
      g.globalAlpha = ok ? 1 : 0.35;
      const tip = 34 + p * 70;
      const arrow = (w, c) => {
        g.strokeStyle = c; g.lineWidth = w; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(x - ux * (8 + p * 42), y - uy * (8 + p * 42)); g.lineTo(x + ux * tip, y + uy * tip); g.stroke();
        g.beginPath(); g.moveTo(x + ux * (tip - 13) - uy * 11, y + uy * (tip - 13) + ux * 11); g.lineTo(x + ux * tip, y + uy * tip); g.lineTo(x + ux * (tip - 13) + uy * 11, y + uy * (tip - 13) - ux * 11); g.stroke();
      };
      arrow(9.5, t.ink); arrow(5, t.hot);
      g.globalAlpha = 1;
      this.label(`${Math.round(p * 100)}%`, x + (kind === 'secret' ? 38 : -38), y + 6, { size: 16 });
    }
    const bob = a || calm.matches ? 0 : Math.abs(Math.sin(this.time * 4)) * 3;
    drawComet(g, x, y - bob, color, t.ink, { r: SIZE, mood: a ? 'fly' : 'happy', look: a ? Math.atan2(a[1], a[0]) : -Math.PI / 2 });
    if (kind === 'secret') { g.fillStyle = t.ink; g.beginPath(); g.arc(x + 11, y - 11 - bob, 7, 0, TAU); g.fill(); g.fillStyle = t.bg; g.font = '10px Dela, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', x + 11, y - 10 - bob); }
  }

  destroy() {
    this.alive = false;
    removeEventListener('resize', this.onResize);
    if (this.onKey) removeEventListener('keydown', this.onKey);
  }
}
