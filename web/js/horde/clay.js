// Something to make models out of: balls, tubes, boxes and whatever you get from a potter's wheel. Everybody looks
// towards -z, stands on y 0 and is about as tall as 1.3.

const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** What a colour is for: just a colour, one that is filled in for each figure, or one that glows. */
export const TINT = 0, GLOW = 128;
export const PART = { body: 0, legL: 1, legR: 2, armL: 3, armR: 4, reachL: 5, reachR: 6, head: 7, top: 8, wheel: 9, drill: 10, flap: 11 };

export class Clay {
  static fine = 1;
  /** fine is 1 for close by. Less saves corners: for whoever is far away or one of eighty. */
  constructor(fine = Clay.fine) { this.q = fine; this.v = []; this.ix = []; this.part = 0; this.c = [255, 255, 255, 255]; this.w = 127; this.m = null; this.pivots = new Float32Array(36); }
  paint(hex, kind = 255) { this.c = hex === 'tint' ? [255, 255, 255, TINT] : [...rgb(hex), kind]; return this; }
  /** Darker or lighter than the tint, for a second colour that goes with it. */
  shade(k) { const n = Math.round(255 * k); this.c = [n, n, n, TINT]; return this; }
  on(part, ...pivot) { this.part = PART[part] ?? part; if (pivot.length) this.pivots.set(pivot, this.part * 3); return this; }
  /** Small things look better without an outline. */
  fine(yes = true) { this.w = yes ? 0 : 127; return this; }
  /** Puts whatever comes next somewhere else, turned: first around x, then y, then z. */
  at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
    // z * y * x
    this.m = [e * c * s, (e * d * b - f * a) * s, (e * d * a + f * b) * s, x, f * c * s, (f * d * b + e * a) * s, (f * d * a - e * b) * s, y, -d * s, c * b * s, c * a * s, z, s];
    return this;
  }
  home() { this.m = null; return this; }
  dot(x, y, z, nx, ny, nz, ox = nx, oy = ny, oz = nz) {
    const { m } = this;
    if (m) {
      [x, y, z] = [m[0] * x + m[1] * y + m[2] * z + m[3], m[4] * x + m[5] * y + m[6] * z + m[7], m[8] * x + m[9] * y + m[10] * z + m[11]];
      const s = m[12];
      [nx, ny, nz] = [(m[0] * nx + m[1] * ny + m[2] * nz) / s, (m[4] * nx + m[5] * ny + m[6] * nz) / s, (m[8] * nx + m[9] * ny + m[10] * nz) / s];
      [ox, oy, oz] = [(m[0] * ox + m[1] * oy + m[2] * oz) / s, (m[4] * ox + m[5] * oy + m[6] * oz) / s, (m[8] * ox + m[9] * oy + m[10] * oz) / s];
    }
    this.v.push([x, y, z, nx, ny, nz, ox, oy, oz, ...this.c, this.part, this.w]);
    return this.v.length - 1;
  }
  tri(a, b, c) { this.ix.push(a, b, c); }
  /** A net of dots, row by row, joined up. */
  net(rows, cols, at) {
    const base = this.v.length;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) at(i / rows, j / cols);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = base + i * (cols + 1) + j, b = a + cols + 1; this.tri(a, b, a + 1); this.tri(a + 1, b, b + 1); }
    return this;
  }
  ball(x, y, z, a, b = a, c = a, seg = 9, rings = 6, from = 0, to = 1) {
    if (this.q < 1) { seg = Math.max(5, Math.round(seg * this.q)); rings = Math.max(3, Math.round(rings * this.q)); }
    return this.net(rings, seg, (v, u) => {
      const t = (from + v * (to - from)) * Math.PI, p = u * Math.PI * 2;
      const nx = Math.sin(t) * Math.cos(p), ny = Math.cos(t), nz = -Math.sin(t) * Math.sin(p);
      const l = Math.hypot(nx / a, ny / b, nz / c) || 1;
      this.dot(x + nx * a, y + ny * b, z + nz * c, nx / a / l, ny / b / l, nz / c / l);
    });
  }
  /** From one place to another. flat squeezes it from front to back. */
  tube(x0, y0, z0, x1, y1, z1, r0, r1 = r0, seg = 7, flat = 1, caps = true) {
    if (this.q < 1) seg = Math.max(4, Math.round(seg * this.q));
    const d = [x1 - x0, y1 - y0, z1 - z0], len = Math.hypot(...d) || 1, w = d.map((v) => v / len);
    let u = Math.abs(w[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0];
    const k = u[0] * w[0] + u[1] * w[1] + u[2] * w[2];
    u = u.map((v, i) => v - w[i] * k);
    const ul = Math.hypot(...u);
    u = u.map((v) => v / ul);
    const q = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
    const tilt = (r0 - r1) / len;
    this.net(1, seg, (v, t) => {
      const a = -t * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), r = v ? r1 : r0;
      const n = [0, 1, 2].map((i) => u[i] * c + (q[i] * s) / flat + w[i] * tilt), l = Math.hypot(...n);
      const e = v ? 1 : -1, o = n.map((x, i) => x / l + w[i] * e * (caps ? 0.8 : 0)), ol = Math.hypot(...o);
      this.dot(...[0, 1, 2].map((i) => [x0, y0, z0][i] + d[i] * v + (u[i] * c + q[i] * s * flat) * r), ...n.map((x) => x / l), ...o.map((x) => x / ol));
    });
    if (caps) for (const e of [0, 1]) {
      const r = e ? r1 : r0;
      if (r < 0.004) continue;
      const n = w.map((x) => (e ? x : -x)), mid = this.dot(x0 + d[0] * e, y0 + d[1] * e, z0 + d[2] * e, ...n), first = this.v.length;
      for (let i = 0; i <= seg; i++) {
        const a = (-i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), side = [0, 1, 2].map((j) => u[j] * c + q[j] * s), o = side.map((x, j) => x + n[j] * 0.8), ol = Math.hypot(...o);
        this.dot(...[0, 1, 2].map((j) => [x0, y0, z0][j] + d[j] * e + (u[j] * c + q[j] * s * flat) * r), ...n, ...o.map((x) => x / ol));
      }
      for (let i = 0; i < seg; i++) if (e) this.tri(mid, first + i + 1, first + i); else this.tri(mid, first + i, first + i + 1);
    }
    return this;
  }
  /** x y z is the middle of the bottom. top says how much smaller it gets on the way up. */
  box(x, y, z, w, h, d, top = 1, topD = top) {
    const c = (sx, sy, sz) => { const k = sy > 0 ? top : 1, kd = sy > 0 ? topD : 1; return [x + (sx * w * k) / 2, y + (sy > 0 ? h : 0), z + (sz * d * kd) / 2]; };
    const O = 1 / Math.sqrt(3);
    for (const [n, a, b] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]]) {
      const base = this.v.length;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const s = [0, 1, 2].map((e) => n[e] + a[e] * i + b[e] * j); this.dot(...c(...s), ...n, ...s.map((v) => v * O)); }
      this.tri(base, base + 1, base + 2);
      this.tri(base, base + 2, base + 3);
    }
    return this;
  }
  /** From the potter's wheel: [[radius, height], ...] from the bottom up. wave makes the edge run up and down. */
  spin(x, y, z, line, seg = 10, wave = 0) {
    return this.net(line.length - 1, seg, (v, u) => {
      const i = Math.round(v * (line.length - 1)), a = u * Math.PI * 2;
      const p = line[Math.max(0, i - 1)], q = line[Math.min(line.length - 1, i + 1)];
      let nr = q[1] - p[1], ny = p[0] - q[0];
      const l = Math.hypot(nr, ny) || 1;
      nr /= l; ny /= l;
      const [r, h] = line[i];
      this.dot(x + Math.cos(a) * r, y + h + (i === 0 && wave ? Math.sin(u * Math.PI * wave * 2) * 0.06 : 0), z + Math.sin(a) * r, Math.cos(a) * nr, ny, Math.sin(a) * nr);
    });
  }
  /** A flat shape with some thickness: [[x, y], ...] the way the clock doesn't go, seen from the front. */
  plate(line, z, deep) {
    for (const s of [-1, 1]) {
      const base = this.v.length;
      for (const [x, y] of line) this.dot(x, y, z + (s * deep) / 2, 0, 0, s, x * 0.5, y * 0.5, s);
      for (let i = 1; i < line.length - 1; i++) if (s > 0) this.tri(base, base + i, base + i + 1); else this.tri(base, base + i + 1, base + i);
    }
    for (let i = 0; i < line.length; i++) {
      const [ax, ay] = line[i], [bx, by] = line[(i + 1) % line.length], l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l, ny = -(bx - ax) / l, base = this.v.length;
      for (const [x, y, s] of [[ax, ay, -1], [bx, by, -1], [bx, by, 1], [ax, ay, 1]]) this.dot(x, y, z + (s * deep) / 2, nx, ny, 0, nx, ny, s * 0.6);
      this.tri(base, base + 1, base + 2);
      this.tri(base, base + 2, base + 3);
    }
    return this;
  }
  /** Into the form a graphics card likes. */
  bake(o = {}) {
    const data = new ArrayBuffer(this.v.length * 24), f = new Float32Array(data), b = new Int8Array(data), u = new Uint8Array(data);
    this.v.forEach((v, i) => {
      f.set(v.slice(0, 3), i * 6);
      const at = i * 24, l = Math.hypot(v[6], v[7], v[8]) || 1;
      for (let j = 0; j < 3; j++) { b[at + 12 + j] = Math.round(v[3 + j] * 127); b[at + 16 + j] = Math.round((v[6 + j] / l) * 127); }
      b[at + 15] = v[13];
      b[at + 19] = v[14];
      u.set(v.slice(9, 13), at + 20);
    });
    return { vertices: data, indices: new Uint16Array(this.ix), pivots: this.pivots, ...o };
  }
}
