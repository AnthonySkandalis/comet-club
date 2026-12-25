import { drawComet, COLORS } from './art.js';

/** Tiny element builder. Text is always set as text, so names can't inject markup. */
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') for (const [a, b] of Object.entries(v)) el.style.setProperty(a, b);
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) el.append(c);
  return el;
}

let toastTimer;
export function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text;
  // A popover sits in the top layer, so messages show above open sheets.
  if (t.showPopover) { if (t.matches(':popover-open')) t.hidePopover(); t.showPopover(); } else t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hush, 2600);
}
/** Takes the message away, when it would be in the way of a game. */
export function hush() {
  const t = document.getElementById('toast');
  if (!t.hidePopover) t.hidden = true; else if (t.matches(':popover-open')) t.hidePopover();
}

/** Runs an async action from a button, with the button disabled and errors shown. */
export const act = (fn) => async (e) => {
  const b = e?.currentTarget;
  if (b?.disabled) return;
  if (b) b.disabled = true;
  try { await fn(e); } catch (err) { if (err?.name !== 'AbortError') toast(err.message || 'Something went wrong'); }
  if (b) b.disabled = false;
};

export function face(color, size = 30, mood = 'ok', ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#000') {
  const c = h('canvas.face', { 'aria-hidden': 'true' });
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  c.width = c.height = size * dpr;
  c.style.width = c.style.height = size + 'px';
  const g = c.getContext('2d');
  g.scale(dpr, dpr);
  drawComet(g, size / 2, size / 2, COLORS[color] || COLORS[0], ink, { r: size * 0.42, look: 0.3, mood });
  return c;
}

/** Bottom sheet. Resolves nothing; call close(). */
export function sheet(title, ...kids) {
  const d = h('dialog.sheet', { 'aria-label': title },
    h('div.sheet-head', {}, h('h2', {}, title), h('button.icon', { type: 'button', 'aria-label': 'Close', onclick: () => d.close() }, '✕')), ...kids);
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}

export function colorPicker(value, onpick) {
  const row = h('div.colors', { role: 'radiogroup', 'aria-label': 'Comet colour' });
  const names = ['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink', 'White', 'Brown'];
  const draw = () => row.replaceChildren(...COLORS.map((_, i) => h('button', {
    type: 'button', role: 'radio', 'aria-checked': String(i === value), 'aria-label': names[i],
    onclick: () => { value = i; draw(); onpick(i); },
  }, face(i, 38, i === value ? 'happy' : 'ok'))));
  draw();
  return row;
}
