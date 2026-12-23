// Renders the app icons and link preview from the game's own art. Needs Playwright and `npm run dev` running.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = fileURLToPath(new URL('../web/icons/', import.meta.url));
const b = await chromium.launch();
const p = await b.newPage();
await p.goto('http://localhost:8080/icons/'); // any same-origin page will do
await p.setContent('<style>@font-face{font-family:Dela;src:url(http://localhost:8080/fonts/dela.woff2)}@font-face{font-family:Familjen;src:url(http://localhost:8080/fonts/familjen.woff2);font-weight:400 700}body{margin:0}canvas{display:block}</style><canvas></canvas>');
for (const [name, w, h] of [['icon-512', 512, 512], ['icon-192', 192, 192], ['icon-180', 180, 180], ['share', 1200, 630]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.evaluate(async ([w, h]) => {
    const art = await import('http://localhost:8080/js/art.js');
    await Promise.all([document.fonts.load('20px Dela'), document.fonts.load('600 20px Familjen')]);
    const t = art.THEMES[0];
    const c = document.querySelector('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    const wide = w > h;
    const s = h / 100;
    g.fillStyle = t.bg; g.fillRect(0, 0, w, h);
    g.translate(wide ? w - h * 0.98 : 0, 0); g.scale(s, s);
    g.strokeStyle = t.ink; g.lineWidth = 0.7; g.globalAlpha = 0.2;
    for (let r = 30; r < 260; r += 13) { g.beginPath(); g.arc(34, 72, r, 0, 7); g.stroke(); }
    g.globalAlpha = 1;
    const level = { bodies: [{ k: 'planet', x: 999, y: 0, r: 10 }, { k: 'planet', x: 30, y: 78, r: 28 }], tee: [0, -1], cup: [-999, 0], star: null };
    art.drawBodies(g, level, null, t, s);
    const at = (a) => [30 + Math.cos(a) * (43 + (a + 2.6) * 2), 78 + Math.sin(a) * (43 + (a + 2.6) * 2)];
    for (const [col, lw] of [[t.ink, 13], [t.hot, 9]]) {
      for (let i = 0; i < 60; i++) {
        const a = -2.75 + (i / 60) * 1.95; const n = -2.75 + ((i + 1.2) / 60) * 1.95;
        g.strokeStyle = col; g.lineWidth = Math.max(0.3, lw * (i / 60) - (col === t.hot ? 0.6 : 0)); g.lineCap = 'round';
        g.beginPath(); g.moveTo(...at(a)); g.lineTo(...at(n)); g.stroke();
      }
    }
    art.drawComet(g, ...at(-0.8), t.hot, t.ink, { r: 15, look: 0.75, mood: 'happy' });
    if (wide) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = t.ink; g.font = '112px Dela'; g.fillText('Comet', 64, 270); g.fillText('Club', 64, 390);
      g.font = '600 38px Familjen'; g.fillText('Daily gravity golf with friends', 68, 470);
    }
  }, [w, h]);
  await p.locator('canvas').screenshot({ path: `${out}${name}.png` });
}
await b.close();
