// Drag-and-drop hole editor. Works directly on a level object.
import { W, H, CUP_R } from './engine.js';
import { drawBodies } from './art.js';
import { Stage } from './play.js';

const SIZE = { planet: [10, 60], sun: [12, 45], bumper: [8, 40], worm: [12, 16] };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const blankLevel = () => ({
  bodies: [{ k: 'planet', x: 180, y: 520, r: 28, g: 140 }, { k: 'planet', x: 180, y: 300, r: 36, g: 200 }],
  tee: [0, -100], cup: [180, 90], star: [290, 260],
});

export class Builder extends Stage {
  constructor(canvas, level, theme, opts = {}) {
    super(canvas, level, theme, opts);
    this.opts = opts;
    this.sel = null;
    this.down = (e) => {
      if (this.pid !== undefined) return;
      const [x, y] = this.toWorld(e);
      const hit = this.pick(x, y);
      this.select(hit);
      if (!hit) return;
      this.pid = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
      const p = this.pos(hit);
      this.off = [p[0] - x, p[1] - y];
    };
    this.move = (e) => {
      if (e.pointerId !== this.pid || !this.sel) return;
      const [x, y] = this.toWorld(e);
      this.put(this.sel, x + this.off[0], y + this.off[1]);
      this.changed();
    };
    this.up = (e) => { if (e.pointerId === this.pid) this.pid = undefined; };
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
  }

  changed() { this.opts.onChange?.(this.level); }
  select(s) { this.sel = s; this.opts.onSelect?.(s, s?.i !== undefined ? this.level.bodies[s.i] : null); }

  handles() {
    const l = this.level;
    const list = [{ t: 'cup', r: CUP_R + 10 }];
    if (l.star) list.push({ t: 'star', r: 18 });
    l.bodies.forEach((b, i) => {
      if (b.k === 'worm') list.push({ t: 'worm2', i, r: b.r + 8 });
      list.push({ t: 'body', i, r: b.r + 8 });
    });
    return list;
  }

  pos(h) {
    const l = this.level;
    if (h.t === 'cup') return l.cup;
    if (h.t === 'star') return l.star;
    const b = l.bodies[h.i];
    return h.t === 'worm2' ? [b.x2, b.y2] : [b.x, b.y];
  }

  pick(x, y) {
    let best = null; let d = Infinity;
    for (const h of this.handles()) {
      const p = this.pos(h);
      const q = Math.hypot(p[0] - x, p[1] - y) - h.r;
      if (q < 6 && q < d) { d = q; best = h; }
    }
    return best;
  }

  put(h, x, y) {
    const l = this.level;
    const X = Math.round(clamp(x, 8, W - 8));
    const Y = Math.round(clamp(y, 8, H - 8));
    if (h.t === 'cup') l.cup = [X, Y];
    else if (h.t === 'star') l.star = [X, Y];
    else {
      const b = l.bodies[h.i];
      if (h.t === 'worm2') { b.x2 = X; b.y2 = Y; return; }
      // Moons travel with their planet.
      for (const m of l.bodies) {
        if (m !== b && m.orbit && m.orbit[0] === b.x && m.orbit[1] === b.y) {
          m.x = clamp(m.x + X - b.x, 0, W); m.y = clamp(m.y + Y - b.y, 0, H); m.orbit = [X, Y, m.orbit[2]];
        }
      }
      b.x = X; b.y = Y;
      if (h.i === 0) l.tee = [0, Y > H / 2 ? -100 : 100];
    }
  }

  add(k) {
    const l = this.level;
    if (l.bodies.length >= 12) { this.opts.say?.('Twelve things is the limit'); return; }
    let b;
    if (k === 'moon') {
      const host = this.sel?.i !== undefined && !l.bodies[this.sel.i].orbit && l.bodies[this.sel.i].k !== 'worm' ? l.bodies[this.sel.i] : l.bodies.filter((q) => q.k === 'planet' && !q.orbit).at(-1);
      const R = host.r + 38;
      const x = host.x + R <= W - 8 ? host.x + R : host.x - R;
      b = { k: 'planet', x, y: host.y, r: 11, g: 110, orbit: [host.x, host.y, 420] };
    } else {
      const [x, y] = this.space(k === 'worm' ? 14 : 22);
      b = { planet: { k, x, y, r: 24, g: 180 }, sun: { k, x, y, r: 20, g: 180 }, bumper: { k, x, y, r: 18 }, worm: { k, x, y, x2: W - x, y2: clamp(H - y, 40, H - 40), r: 14 } }[k];
    }
    l.bodies.push(b);
    this.select({ t: 'body', i: l.bodies.length - 1, r: b.r + 8 });
    this.changed();
  }

  space(r) {
    for (let i = 0; i < 200; i++) {
      const x = Math.round(40 + Math.random() * (W - 80));
      const y = Math.round(120 + Math.random() * (H - 260));
      if (this.handles().every((h) => { const p = this.pos(h); return Math.hypot(p[0] - x, p[1] - y) > h.r + r + 8; })) return [x, y];
    }
    return [W / 2, H / 2];
  }

  tweak(key, v) {
    const b = this.sel?.i !== undefined && this.level.bodies[this.sel.i];
    if (!b) return;
    if (key === 'r') b.r = clamp(Math.round(v), ...SIZE[b.k]);
    if (key === 'g') b.g = clamp(Math.round(v), 0, 400);
    if (key === 'w') b.orbit[2] = clamp(Math.round(v), -900, 900);
    this.changed();
  }

  removable() { return Boolean(this.sel) && this.sel.t !== 'cup' && this.sel.i !== 0; }

  remove() {
    const s = this.sel;
    if (!this.removable()) return;
    if (s.t === 'star') this.level.star = null;
    else {
      const [gone] = this.level.bodies.splice(s.i, 1);
      this.level.bodies = this.level.bodies.filter((m) => !(m.orbit && m.orbit[0] === gone.x && m.orbit[1] === gone.y));
    }
    this.select(null);
    this.changed();
  }

  render() {
    if (!this.view) return;
    const { g, theme: t } = this;
    this.paper = this.pid !== undefined && this.sel?.t === 'cup' ? null : this.paper;
    this.begin();
    drawBodies(g, this.level, null, t, this.k, { time: this.time });
    const b = this.level.bodies[0];
    g.fillStyle = t.ink; g.font = '10px Dela, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const dir = this.level.tee[1] < 0 ? -1 : 1;
    g.lineWidth = 4; g.strokeStyle = t.bg; g.lineJoin = 'round';
    g.strokeText('TEE', b.x, b.y + dir * (b.r + 12)); g.fillText('TEE', b.x, b.y + dir * (b.r + 12));
    if (this.sel) {
      const p = this.pos(this.sel);
      g.strokeStyle = t.ink; g.lineWidth = 2; g.setLineDash([6, 5]); g.lineDashOffset = -this.time * 12;
      g.beginPath(); g.arc(p[0], p[1], (this.sel.i !== undefined ? this.level.bodies[this.sel.i].r : this.sel.r - 6) + 7, 0, 7); g.stroke();
      g.setLineDash([]);
    }
  }

  destroy() {
    super.destroy();
    this.canvas.removeEventListener('pointerdown', this.down);
    this.canvas.removeEventListener('pointermove', this.move);
    this.canvas.removeEventListener('pointerup', this.up);
    this.canvas.removeEventListener('pointercancel', this.up);
  }
}
