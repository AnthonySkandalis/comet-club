// Everything that gets drawn on a chart. World units are 360 x 600.
import { W, H, BALL, CUP_R } from './engine.js';

// One two-or-three-ink colourway per weekday, Sunday first.
export const THEMES = [
  { id: 'butter', bg: '#FFD84D', ink: '#1B1F4B', hot: '#F0312B', a: '#FF8FB1', b: '#3E74FF', c: '#FFF6D6', onHot: '#FFFFFF' },
  { id: 'cobalt', bg: '#2446E8', ink: '#FBF3E0', hot: '#FFE03D', a: '#FF7FB0', b: '#7FE8D6', c: '#1230B4', onHot: '#14206B' },
  { id: 'flamingo', bg: '#FF9EBB', ink: '#3A0F3F', hot: '#D9112C', a: '#FFD84D', b: '#6A4DFF', c: '#FFE9F0', onHot: '#FFFFFF' },
  { id: 'mint', bg: '#9FE3C4', ink: '#0F2F3A', hot: '#F0401A', a: '#FFF27A', b: '#3C86EE', c: '#F9B4D0', onHot: '#FFFFFF' },
  { id: 'night', bg: '#17183D', ink: '#FDF3D0', hot: '#FF6A47', a: '#6B7BFF', b: '#F7B32B', c: '#2BC4A9', onHot: '#17183D' },
  { id: 'tangerine', bg: '#FF8A3D', ink: '#2A0E3D', hot: '#FFF6D6', a: '#FFD24A', b: '#8B45F7', c: '#FF5C8A', onHot: '#2A0E3D' },
  { id: 'sky', bg: '#8FD0FF', ink: '#14204A', hot: '#E6174F', a: '#FFE66D', b: '#4C67FF', c: '#FFFFFF', onHot: '#FFFFFF' },
];
export const themeFor = (key) => THEMES[new Date(key + 'T00:00:00Z').getUTCDay()];

export function applyTheme(t) {
  const s = document.documentElement.style;
  for (const k of ['bg', 'ink', 'hot', 'a', 'b', 'c']) s.setProperty('--' + k, t[k]);
  s.setProperty('--on-hot', t.onHot);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', t.bg);
}

// Player colours have to read on all seven papers, so comets always get an ink outline.
export const COLORS = ['#F0312B', '#FF9F1C', '#FFE03D', '#3DDC84', '#19C6D1', '#3E74FF', '#9B5CFF', '#FF6FAE', '#FFFFFF', '#7A5C48'];

const TAU = Math.PI * 2;
const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); }

function halftone(g, r, ink) {
  // Dots grow towards the bottom right, like a cheap print of a sphere.
  g.fillStyle = ink;
  const step = 4.2;
  const c = Math.cos(0.5);
  const s = Math.sin(0.5);
  for (let i = -14; i <= 14; i++) {
    for (let j = -14; j <= 14; j++) {
      const x = (i * c - j * s) * step;
      const y = (i * s + j * c) * step;
      const d = Math.hypot(x, y) / r;
      if (d > 1.05) continue;
      const shade = (x * 0.62 + y * 0.78) / r;
      const rad = Math.min(2.2, (shade - 0.12) * 2.6 * (0.5 + d * 0.6));
      if (rad > 0.35) { circle(g, x, y, rad); g.fill(); }
    }
  }
}

const sprites = new Map();
function sprite(key, size, scale, draw) {
  const k = key + '@' + scale.toFixed(2);
  let c = sprites.get(k);
  if (!c) {
    if (sprites.size > 160) sprites.clear();
    c = document.createElement('canvas');
    c.width = c.height = Math.ceil(size * 2 * scale);
    const g = c.getContext('2d');
    g.scale(scale, scale);
    g.translate(size, size);
    draw(g);
    c.half = size;
    sprites.set(k, c);
  }
  return c;
}
const stamp = (g, c, x, y) => g.drawImage(c, x - c.half, y - c.half, c.half * 2, c.half * 2);

function planetSprite(b, t, scale, tee) {
  const seed = hash(b.x0 ?? b.x, b.r);
  const fill = tee ? t.c : [t.a, t.b, t.c][Math.floor(seed * 3)];
  const accent = tee ? t.hot : [t.b, t.c, t.a][Math.floor(seed * 3)];
  const kind = tee ? 0 : Math.floor(hash(b.r, seed * 99) * 4);
  return sprite(`p${b.r}|${seed.toFixed(4)}|${t.id}|${tee ? 1 : 0}`, b.r * 1.7 + 6, scale, (g) => {
    const r = b.r;
    const ringed = kind === 1 && r > 17;
    const ring = (from, to) => {
      g.save();
      g.rotate(-0.35);
      g.beginPath();
      g.ellipse(0, 0, r * 1.55, r * 0.42, 0, from, to);
      g.strokeStyle = t.ink; g.lineWidth = 6; g.stroke();
      g.strokeStyle = accent; g.lineWidth = 3; g.stroke();
      g.restore();
    };
    if (ringed) ring(Math.PI, TAU);
    // The colour plate prints slightly off from the ink plate.
    g.save();
    g.translate(1.6, 1.4);
    circle(g, 0, 0, r);
    g.fillStyle = fill;
    g.fill();
    g.clip();
    g.fillStyle = accent;
    if (kind === 2) for (let y = -r; y < r; y += r * 0.62) { g.save(); g.rotate(-0.35); g.fillRect(-r * 1.2, y, r * 2.4, r * 0.24); g.restore(); }
    if (kind === 3) for (let i = 0; i < 6; i++) { circle(g, (hash(i, seed) - 0.5) * r * 1.6, (hash(seed, i) - 0.5) * r * 1.6, r * (0.1 + 0.16 * hash(i, i + seed))); g.fill(); }
    g.restore();
    g.save();
    circle(g, 0, 0, r);
    g.clip();
    halftone(g, r, t.ink);
    g.restore();
    circle(g, 0, 0, r);
    g.strokeStyle = t.ink; g.lineWidth = 1.8; g.stroke();
    if (ringed) ring(0, Math.PI);
  });
}

function drawSun(g, b, t, time) {
  g.save();
  g.translate(b.x, b.y);
  const n = 14;
  g.save();
  g.rotate(time * 0.25);
  g.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TAU;
    const r = i % 2 ? b.r + 3 : b.r + 10 + Math.sin(time * 3 + i) * 1.2;
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath();
  g.fillStyle = t.hot; g.fill();
  g.strokeStyle = t.ink; g.lineWidth = 1.8; g.lineJoin = 'round'; g.stroke();
  g.restore();
  circle(g, 0, 0, b.r); g.fillStyle = t.hot; g.fill(); g.stroke();
  // A cross little face, so nobody mistakes it for somewhere to land.
  const e = b.r * 0.34;
  g.fillStyle = t.onHot; g.strokeStyle = t.onHot; g.lineWidth = b.r * 0.12; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    circle(g, s * e, b.r * 0.02, b.r * 0.11); g.fill();
    g.beginPath(); g.moveTo(s * e * 1.75, -e * 1.15); g.lineTo(s * e * 0.55, -e * 0.6); g.stroke();
  }
  g.beginPath(); g.arc(0, b.r * 0.62, b.r * 0.25, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
  g.restore();
}

function drawBumper(g, b, t, time, hit) {
  const squash = hit ? 1 + Math.sin(Math.min(1, hit) * Math.PI) * 0.18 : 1;
  g.save();
  g.translate(b.x, b.y);
  g.scale(squash, squash);
  circle(g, 0, 0, b.r); g.fillStyle = t.c; g.fill();
  const n = 8;
  g.fillStyle = t.ink;
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.arc(0, 0, b.r, (i / n) * TAU + time * 0.4, ((i + 0.5) / n) * TAU + time * 0.4);
    g.arc(0, 0, b.r * 0.66, ((i + 0.5) / n) * TAU + time * 0.4, (i / n) * TAU + time * 0.4, true);
    g.fill();
  }
  circle(g, 0, 0, b.r * 0.66); g.fillStyle = t.a; g.fill();
  g.strokeStyle = t.ink; g.lineWidth = 1.8; g.stroke();
  circle(g, 0, 0, b.r); g.stroke();
  g.restore();
}

function drawWormEnd(g, x, y, r, t, time, dir) {
  g.save();
  g.translate(x, y);
  circle(g, 0, 0, r); g.fillStyle = t.b; g.fill();
  g.strokeStyle = t.ink; g.lineWidth = 1.8; g.stroke();
  g.rotate(time * 1.6 * dir);
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU * 2;
    const rr = r * 0.86 * (1 - i / 42);
    g.lineTo(Math.cos(a) * rr * dir, Math.sin(a) * rr);
  }
  g.lineWidth = 2; g.stroke();
  g.restore();
}

function drawCup(g, x, y, t, time, label) {
  g.save();
  g.translate(x, y);
  g.strokeStyle = t.ink;
  for (let i = 0; i < 3; i++) {
    const p = (time * 0.35 + i / 3) % 1;
    g.globalAlpha = p * 0.6;
    g.lineWidth = 1.2;
    circle(g, 0, 0, CUP_R + 20 * (1 - p)); g.stroke();
  }
  g.globalAlpha = 1;
  circle(g, 0, 0, CUP_R); g.fillStyle = t.ink; g.fill();
  circle(g, 0, 0, CUP_R * 0.62); g.strokeStyle = t.bg; g.lineWidth = 1; g.stroke();
  // Flag
  const wave = Math.sin(time * 2.4) * 1.6;
  const flip = x > W - 50 ? -1 : 1;
  g.strokeStyle = t.ink; g.lineWidth = 2; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -38); g.strokeStyle = t.bg; g.lineWidth = 4.5; g.stroke();
  g.strokeStyle = t.ink; g.lineWidth = 2; g.stroke();
  g.beginPath();
  g.moveTo(0, -38); g.quadraticCurveTo(12 * flip, -40 + wave, 24 * flip, -31 + wave); g.quadraticCurveTo(12 * flip, -27 - wave, 0, -22);
  g.closePath();
  g.fillStyle = t.hot; g.fill(); g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke();
  if (label) {
    g.fillStyle = t.onHot; g.font = '9px Dela, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(label, 8 * flip, -30 + wave * 0.4);
  }
  g.restore();
}

export function drawStar(g, x, y, r, fill, ink, rot = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU - Math.PI / 2;
    const rr = i % 2 ? r * 0.48 : r;
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  g.closePath();
  g.lineJoin = 'round';
  g.fillStyle = fill; g.fill();
  g.strokeStyle = ink; g.lineWidth = 1.8; g.stroke();
  g.restore();
}

/** A comet with a face. look = angle it is looking at, mood: 'ok' | 'fly' | 'happy' | 'dizzy' */
export function drawComet(g, x, y, color, ink, { look = -Math.PI / 2, mood = 'ok', r = BALL + 1.8, blink = false, alpha = 1, dog = false } = {}) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.lineWidth = Math.max(1.2, r * 0.22);
  if (dog) {
    for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.rotate(mood === 'fly' ? -0.7 : 0); g.beginPath(); g.ellipse(r * 0.98, r * 0.1, r * 0.36, r * 0.8, -0.25, 0, TAU); g.fillStyle = '#7A5C48'; g.fill(); g.strokeStyle = ink; g.stroke(); g.restore(); }
  }
  circle(g, 0, 0, r); g.fillStyle = color; g.fill();
  g.strokeStyle = ink; g.stroke();
  const dark = '#15122B';
  const lx = Math.cos(look) * r * 0.24;
  const ly = Math.sin(look) * r * 0.24;
  g.strokeStyle = dark; g.fillStyle = dark; g.lineWidth = r * 0.16; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const ex = lx + s * r * 0.32;
    const ey = ly - r * 0.04;
    if (mood === 'happy') { g.beginPath(); g.arc(ex, ey + r * 0.08, r * 0.17, Math.PI, TAU); g.stroke(); }
    else if (mood === 'dizzy') {
      const q = r * 0.14;
      g.beginPath(); g.moveTo(ex - q, ey - q); g.lineTo(ex + q, ey + q); g.moveTo(ex + q, ey - q); g.lineTo(ex - q, ey + q); g.stroke();
    } else if (blink) { g.beginPath(); g.moveTo(ex - r * 0.14, ey); g.lineTo(ex + r * 0.14, ey); g.stroke(); }
    else { circle(g, ex, ey, r * (mood === 'fly' ? 0.19 : 0.15)); g.fill(); }
  }
  if (mood === 'cross') {
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(lx + s * r * 0.52, ly - r * 0.42); g.lineTo(lx + s * r * 0.14, ly - r * 0.24); g.stroke(); }
    g.beginPath(); g.arc(lx, ly + r * 0.56, r * 0.24, Math.PI + 0.3, TAU - 0.3); g.stroke();
  }
  if (mood === 'fly') { circle(g, lx, ly + r * 0.38, r * 0.13); g.fill(); }
  if (mood === 'happy') { g.beginPath(); g.arc(lx, ly + r * 0.18, r * 0.28, 0.15, Math.PI - 0.15); g.stroke(); }
  if (dog) { g.beginPath(); g.ellipse(lx, ly + r * 0.24, r * 0.2, r * 0.14, 0, 0, TAU); g.fillStyle = dark; g.fill(); }
  g.restore();
}

/** Paper, contour lines and register marks. Drawn once and cached by the caller. */
export function drawPaper(g, level, t, x0, y0, x1, y1) {
  g.fillStyle = t.bg;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  const [cx, cy] = level.cup;
  g.strokeStyle = t.ink;
  g.lineWidth = 0.8;
  g.globalAlpha = 0.13;
  for (let r = 60; r < 900; r += 60) { circle(g, cx, cy, r); g.stroke(); }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    g.beginPath(); g.moveTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60); g.lineTo(cx + Math.cos(a) * 900, cy + Math.sin(a) * 900); g.stroke();
  }
  g.globalAlpha = 0.5;
  g.fillStyle = t.ink;
  const cell = 46;
  for (let i = Math.floor(x0 / cell); i < x1 / cell; i++) {
    for (let j = Math.floor(y0 / cell); j < y1 / cell; j++) {
      const h = hash(i + cx, j + cy);
      if (h > 0.55) continue;
      const x = (i + hash(j, i + 3)) * cell;
      const y = (j + hash(i, j + 7)) * cell;
      if (h < 0.12) {
        g.lineWidth = 1; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.moveTo(x, y - 3); g.lineTo(x, y + 3); g.stroke();
      } else { circle(g, x, y, 0.6 + h); g.fill(); }
    }
  }
  g.globalAlpha = 1;
}

/** Bodies, cup and star. `sim` supplies live positions; hits is a Map of body index -> 0..1 bounce progress. */
export function drawBodies(g, level, sim, t, scale, { time = 0, label = '', starTaken = false, hits = null } = {}) {
  g.strokeStyle = t.ink;
  level.bodies.forEach((b, i) => {
    const p = sim ? sim.bodies[i] : b;
    if (b.orbit) {
      g.globalAlpha = 0.35; g.lineWidth = 1; g.setLineDash([2, 5]);
      circle(g, b.orbit[0], b.orbit[1], Math.hypot(b.x - b.orbit[0], b.y - b.orbit[1])); g.stroke();
      g.setLineDash([]);
    }
    if (b.g) {
      // Pull rings: the wider they spread, the harder it pulls.
      const reach = b.r * Math.sqrt(b.g / 45);
      g.lineWidth = 1;
      for (let k = 1; k <= 2; k++) {
        g.globalAlpha = 0.34 / k;
        circle(g, p.x, p.y, b.r + ((reach - b.r) * k) / 2); g.stroke();
      }
    }
    g.globalAlpha = 1;
  });
  level.bodies.forEach((b, i) => {
    const p = sim ? sim.bodies[i] : b;
    if (b.k === 'planet') stamp(g, planetSprite({ r: b.r, x: p.x, x0: b.x }, t, scale, i === 0), p.x, p.y);
    if (b.k === 'sun') drawSun(g, { x: p.x, y: p.y, r: b.r }, t, time);
    if (b.k === 'bumper') drawBumper(g, { x: p.x, y: p.y, r: b.r }, t, time, hits?.get(i));
    if (b.k === 'worm') {
      g.globalAlpha = 0.25; g.setLineDash([1, 7]); g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x2, b.y2); g.stroke();
      g.setLineDash([]); g.globalAlpha = 1;
      drawWormEnd(g, b.x, b.y, b.r, t, time, 1);
      drawWormEnd(g, b.x2, b.y2, b.r, t, time, -1);
    }
  });
  if (level.star) {
    if (starTaken) { g.globalAlpha = 0.25; drawStar(g, level.star[0], level.star[1], 9, 'transparent', t.ink); g.globalAlpha = 1; }
    else drawStar(g, level.star[0], level.star[1] + Math.sin(time * 2) * 1.5, 11, t.id === 'butter' ? '#FFFFFF' : '#FFE03D', t.ink, Math.sin(time * 1.3) * 0.15);
  }
  drawCup(g, level.cup[0], level.cup[1], t, time, label);
}

/** Trails are arrays of [x, y] with null marking a jump (wormhole). */
export function drawTrail(g, pts, color, width, alpha = 1, from = 0) {
  if (pts.length - from < 2) return;
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath();
  let pen = false;
  for (let i = Math.max(0, from); i < pts.length; i++) {
    const p = pts[i];
    if (!p) { pen = false; continue; }
    if (pen) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]);
    pen = true;
  }
  g.stroke();
  g.restore();
}

/** Small static picture of a hole for lists and posters. */
export function drawThumb(canvas, level, t, { label = '', trails = [], star = false } = {}) {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || Number(canvas.dataset.w) || 110;
  const h = (w * H) / W;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d');
  const s = canvas.width / W;
  g.setTransform(s, 0, 0, s, 0, 0);
  drawPaper(g, level, t, 0, 0, W, H);
  for (const tr of trails) drawTrail(g, tr.pts, tr.color, 3.4, tr.alpha ?? 1);
  drawBodies(g, level, null, t, s, { label, starTaken: star, time: 0.6 });
}
