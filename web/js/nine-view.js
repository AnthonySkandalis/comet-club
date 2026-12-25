// Draws Nine Lives: the cats, the vacuums and the cardboard boxes they live in. Everything is one SVG with invisible
// buttons on top, so it stays sharp at any size and can be played with a keyboard or a screen reader.
import { shape } from './nine-engine.js';
import { h } from './ui.js';

export const NINE_THEME = { bg: '#0E4A4C', ink: '#FFF3DD', hot: '#FFE03D', a: '#F2CB98', b: '#E9B87F', c: '#0A3A3C', onHot: '#2A1530' };
const INK = '#2A1530';
const COAT = ['', '#FF9F1C', '#FFFFFF', '#7A5C48', '#19C6D1', '#FF6FAE', '#3E74FF', '#3DDC84', '#9B5CFF', '#FFE03D'];
const pale = (d) => (d === 3 || d === 6 || d === 8 ? '#FFFFFF' : INK); // what can be read on that coat
const HEAD = 'M-14,-3 L-13.5,-16.5 Q-13,-18.5 -11,-17.3 L-4.5,-12.6 Q0,-13.6 4.5,-12.6 L11,-17.3 Q13,-18.5 13.5,-16.5 L14,-3 Q15.6,4 11.5,9.6 Q7,14.6 0,14.6 Q-7,14.6 -11.5,9.6 Q-15.6,4 -14,-3Z';

const NS = 'http://www.w3.org/2000/svg';
/** Only ever fed with our own drawings and numbers. */
const svg = (tag, attrs, inside = '') => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.innerHTML = inside; return e; };
const word = (x, y, size, text, extra = '') => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" ${extra}>${text}</text>`;

/** A cat's head with its number for a face, 40 units wide. look: big (eyes and whiskers), gone, or nothing. */
export function catArt(d, look = '') {
  if (look === 'gone') return `<path d="${HEAD}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-dasharray="3 3.4" opacity=".7"/>${word(0, 7, 17, d, 'font-family="Dela" fill="currentColor"')}`;
  const big = look === 'big';
  return `<path d="${HEAD}" fill="${COAT[d]}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>${big ? `<g stroke="${INK}" stroke-width="1.1" stroke-linecap="round" fill="none"><path d="M-12,4 L-20,2.4 M-12,7 L-19.5,8.4 M12,4 L20,2.4 M12,7 L19.5,8.4"/></g><circle cx="-5.4" cy="-5.6" r="1.6" fill="${pale(d)}"/><circle cx="5.4" cy="-5.600" r="1.6" fill="${pale(d)}"/>` : ''}${word(0, big ? 9.6 : 7, big ? 15.5 : 17, d, `font-family="Dela" fill="${pale(d)}"`)}`;
}
/** One cat as a picture of its own. */
export const cat = (d, size = 44, look = 'big') => svg('svg', { class: 'cat', viewBox: '-21 -20 42 38', width: size, height: Math.round(size * 0.9), 'aria-hidden': 'true' }, catArt(d, look));

const BODY = `<g class="hull"><g stroke="${INK}" stroke-width="2.200" stroke-linecap="round"><path d="M-10,-15 L-13,-19.5 M10,-15 L13,-19.5 M-10,15 L-13,19.5 M10,15 L13,19.5"/></g><circle r="17" fill="#5B5470" stroke="${INK}" stroke-width="2.8"/><path d="M9.2,-14.4 A17,17 0 0 1 9.2,14.4" fill="none" stroke="${INK}" stroke-width="7"/><path d="M9.6,-13.4 A16.8,16.8 0 0 1 9.6,13.4" fill="none" stroke="#B9B2CC" stroke-width="3"/></g>`;
const EYES = '<path d="M-9.5,-7 L-2.6,-3.4 M8,-7 L1.6,-3.4" stroke-width="3.6"/><path class="mouth" d="M-6,6.6 Q-.6,2.4 5,6.6" stroke-width="2.6"/>';
const vacuumArt = (fast) => `${BODY}<g class="eyes" fill="none" stroke="#FF4D5E" stroke-linecap="round">${EYES}</g><text class="under" y="12.5" text-anchor="middle" font-family="Dela" font-size="14" fill="#FFF3DD"></text>${fast ? `<path class="bolt" d="M1,-31 L-6,-20 L0,-20 L-3,-11 L6,-23 L0,-23 L4,-31Z" fill="#FFE03D" stroke="${INK}" stroke-width="1.600" stroke-linejoin="round"/>` : ''}`;
export const vacuum = (size = 44) => svg('svg', { viewBox: '-22 -24 44 48', width: size, height: size, 'aria-hidden': 'true' }, vacuumArt(false));

const CELL = 40;
const GAP = 5; // between the boxes
const PEEK = 33; // how far from the middle of its first square a vacuum waits

/** The grid on the table. onTap(square) when somebody touches one. */
export class Den {
  constructor(puzzle, { onTap = null, label = '' } = {}) {
    this.p = puzzle;
    const s = shape(puzzle.n);
    this.s = s;
    const edge = s.n === 9 ? 17 : 33; // room for a vacuum to wait at the side
    const px = (i) => edge + i * CELL + Math.floor(i / s.bw) * GAP;
    const py = (i) => edge + i * CELL + Math.floor(i / s.bh) * GAP;
    this.x = s.col.map((c) => px(c) + CELL / 2);
    this.y = s.row.map((r) => py(r) + CELL / 2);
    this.w = px(s.n - 1) + CELL + edge;
    this.h = py(s.n - 1) + CELL + edge;
    let boxes = '';
    let lines = '';
    for (let r = 0; r < s.n; r += s.bh) for (let c = 0; c < s.n; c += s.bw) {
      const [x, y, w, t] = [px(c), py(r), s.bw * CELL, s.bh * CELL];
      boxes += `<rect x="${x}" y="${y}" width="${w}" height="${t}" rx="8" fill="${(r / s.bh + c / s.bw) % 2 ? NINE_THEME.b : NINE_THEME.a}"/>`;
      for (let k = 1; k < s.bw; k++) lines += `M${x + k * CELL},${y + 4}V${y + t - 4}`;
      for (let k = 1; k < s.bh; k++) lines += `M${x + 4},${y + k * CELL}H${x + w - 4}`;
      lines += `M${x + 8},${y}h${w - 16}a8,8 0 0 1 8,8v${t - 16}a8,8 0 0 1 -8,8h${16 - w}a8,8 0 0 1 -8,-8v${16 - t}a8,8 0 0 1 8,-8Z`;
    }
    this.pic = svg('svg', { viewBox: `0 0 ${this.w} ${this.h}`, 'aria-hidden': 'true' }, `${boxes}<path d="${lines}" fill="none" stroke="${INK}" stroke-opacity=".2" stroke-width="1.300"/><g class="ways"></g><g class="squares"></g><g class="bots"></g><g class="fx"></g>`);
    const part = (c) => this.pic.querySelector(`.${c}`);
    this.ways = part('ways');
    this.fx = part('fx');
    this.squares = puzzle.sol.map((_, c) => { const g = svg('g', { transform: `translate(${this.x[c]} ${this.y[c]})` }); part('squares').append(g); return g; });
    this.shown = [];
    this.bots = puzzle.vacs.map((v) => {
      const g = svg('g', { class: 'bot' }, vacuumArt(v.speed > 1));
      part('bots').append(g);
      return g;
    });
    this.taps = onTap && puzzle.sol.map((_, c) => h('button.sq', { type: 'button', style: { left: `${(this.x[c] - CELL / 2) / this.w * 100}%`, top: `${(this.y[c] - CELL / 2) / this.h * 100}%`, width: `${CELL / this.w * 100}%`, height: `${CELL / this.h * 100}%` }, onclick: () => onTap(c) }));
    this.node = h('div.den', { role: onTap ? 'group' : 'img', 'aria-label': label, style: { '--r': String(this.w / this.h) } }, this.pic, this.taps);
  }

  /** Where vacuum i stands: the square it was last on, or peeking in from the side. */
  spot(v) {
    const { path, at } = v;
    const [a, b] = at > 0 ? [path[at - 1], path[at] ?? path[at - 1]] : [path[0], path[1]];
    const way = at > 0 && at === path.length ? [path[at - 2], path[at - 1]] : [a, b];
    const turn = Math.atan2(this.y[way[1]] - this.y[way[0]], this.x[way[1]] - this.x[way[0]]) * 180 / Math.PI;
    if (at > 0) return { x: this.x[path[at - 1]], y: this.y[path[at - 1]], turn };
    const far = PEEK + Math.min(v.wait, 4) * 4; // creeping closer
    return { x: this.x[a] - Math.sign(this.x[b] - this.x[a]) * far, y: this.y[a] - Math.sign(this.y[b] - this.y[a]) * far, turn };
  }

  /**
   * Shows a grid as it is. view: { sel: the chosen square, same: a number to look for, who: show who fits everywhere,
   * keep: squares to leave as they are for now }.
   */
  paint(g, { sel = -1, same = 0, who = false, keep = [] } = {}) {
    const { s } = this;
    const due = g.over ? g.at.map(() => 0) : g.dues();
    const fits = g.fits();
    const wait = new Set(keep);
    let ways = '';
    g.vacs.forEach((v, i) => {
      const e = this.bots[i];
      const { x, y, turn } = this.spot(v);
      const last = Number(e.dataset.turn ?? turn);
      const to = last + (((turn - last) % 360) + 540) % 360 - 180; // the short way round
      e.dataset.turn = to;
      e.style.transform = `translate(${x}px, ${y}px)`;
      e.querySelector('.hull').style.transform = `rotate(${to}deg)`;
      e.classList.toggle('off', v.off);
      e.classList.toggle('left', v.at >= v.path.length || g.over);
      e.classList.toggle('stuck', v.hold > 0);
      const under = v.at && !v.off ? String(g.at[v.path[v.at - 1]] || '') : '';
      e.classList.toggle('over', Boolean(under));
      e.querySelector('.under').textContent = under;
      if (v.off || g.over) return;
      const todo = v.path.slice(Math.max(0, v.at - 1));
      if (todo.length > 1 || !v.at) ways += `M${v.at ? '' : `${x},${y}L`}${todo.map((c) => `${this.x[c]},${this.y[c]}`).join('L')}`;
    });
    if (this.lastWays !== ways) { this.lastWays = ways; this.ways.innerHTML = `<path d="${ways}" fill="none" stroke="#E0103A" stroke-width="3" stroke-dasharray=".1 7" stroke-linecap="round"/>`; }
    this.squares.forEach((e, c) => {
      if (wait.has(c)) return;
      const d = g.at[c];
      const here = sel === c;
      const lit = sel >= 0 && !here && (s.row[c] === s.row[sel] || s.col[c] === s.col[sel] || s.box[c] === s.box[sel]);
      const look = d ? [d, g.sat[c] && g.cats[d] > 0, d === same, here, lit] : [0, due[c], here, lit, g.seen[c] ? g.sol[c] : 0, who || here ? fits[c] : 0, same && (fits[c] & (1 << (same - 1))) ? same : 0];
      const key = look.join();
      if (this.shown[c] === key) return;
      this.shown[c] = key;
      e.innerHTML = d ? this.full(d, look) : this.empty(c, look);
      this.taps?.[c].setAttribute('aria-label', `Row ${s.row[c] + 1}, column ${s.col[c] + 1}, ${d || (g.seen[c] ? `belongs to ${g.sol[c]}` : 'empty')}${due[c] ? `, vacuum ${due[c] > 1 ? `in ${due[c]}` : 'next'}` : ''}`);
    });
    this.last = [g, { sel, same, who }];
  }
  full(d, [, isCat, same, here, lit]) {
    const back = here || same ? `<rect x="-18.500" y="-18.5" width="37" height="37" rx="7" fill="${same ? '#FFE03D' : '#FFF3DD'}"/>` : lit ? '<rect x="-18.5" y="-18.5" width="37" height="37" rx="7" fill="#FFF3DD" opacity=".38"/>' : '';
    return `${back}<g class="who">${isCat ? `<g transform="translate(0 1.5)">${catArt(d)}</g>` : word(0, 7.6, 20, d, `font-family="Dela" fill="${INK}"`)}</g>`;
  }
  empty(c, [, due, here, lit, known, fits, same]) {
    const hot = due && due <= 3;
    const fill = here ? '#FFE03D' : due === 1 ? '#E0103A' : due ? (hot ? '#FFD9D5' : '#FBE6D6') : same ? '#FFE98A' : lit ? '#FFF3DD' : INK;
    const rim = due ? `stroke="#E0103A" stroke-width="${hot ? 2.6 : 1.5}"${hot ? '' : ' stroke-opacity=".6"'}` : here ? `stroke="${INK}" stroke-width="2.4"` : '';
    const text = due === 1 && !here ? '#FFFFFF' : hot ? '#B4052A' : '#8E2B3C';
    let inside = '';
    const small = known || same ? '' : [...'123456789'].filter((_, i) => fits & (1 << i)).join('');
    if (due) inside += word(0, small || known || same ? -6.8 : 4.8, small || known || same ? 10.5 : 14, due === 1 ? 'now' : `in ${due}`, `font-family="Familjen" font-weight="700" fill="${text}"`);
    if (known) inside += word(0, due ? 12.5 : 7, due ? 17 : 19, known, `font-family="Dela" fill="${due === 1 && !here ? '#fff' : INK}" opacity=".62"`);
    else if (same) inside += word(0, due ? 11.5 : 6.5, 16, same, `font-family="Dela" fill="${due === 1 && !here ? '#fff' : INK}" opacity=".5"`);
    else if (small) {
      const per = due ? 4 : 3;
      const rows = [];
      for (let i = 0; i < small.length; i += per) rows.push(small.slice(i, i + per));
      const top = due ? 3.6 : 4 - (rows.length - 1) * 5.6;
      rows.forEach((x, i) => { inside += word(0.6, top + i * (due ? 9.6 : 11.2), due ? 10 : 11, x, `font-family="Familjen" font-weight="700" letter-spacing="1.2" fill="${due === 1 && !here ? '#fff' : INK}"`); });
    }
    return `<rect x="-16.5" y="-16.5" width="33" height="33" rx="6" fill="${fill}" ${here || due || same || lit ? '' : 'fill-opacity=".11"'} ${rim}/>${inside}`;
  }

  /** Points at one square, -1 for none. */
  glow(c) { this.taps.forEach((b, i) => b.classList.toggle('glow', i === c)); }
  /** A little bounce for a square that has just been filled in. */
  pop(c, delay = 0) { this.move(this.squares[c].querySelector('.who'), [{ transform: 'scale(.3)' }, { transform: 'scale(1.18)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 260, delay, fill: 'backwards' }); }
  shake(c) { this.move(this.squares[c], [{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '-2px' }, { translate: '0' }], { duration: 240 }); }
  move(e, frames, options) {
    if (!e?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    return e.animate(frames, options);
  }
  /** Somebody leaves in a hurry, to the nearest side. */
  flee(c, d, delay = 0) {
    const e = svg('g', {}, catArt(d, 'big'));
    const [x, y] = [this.x[c], this.y[c]];
    const to = x < this.w / 2 ? -60 : this.w + 60;
    const at = (px, py, size, tilt) => ({ transform: `translate(${px}px, ${py}px) scale(${size}) rotate(${tilt}deg)` });
    const way = Math.sign(to - x);
    this.fx.append(e);
    const run = this.move(e, [at(x, y, 1, 0), { ...at(x, y - 26, 1.7, -8 * way), offset: 0.25 }, { ...at(x + way * 14, y, 1.6, 6 * way), offset: 0.42 }, { ...at((x + to) / 2, y - 16, 1.5, -8 * way), offset: 0.7 }, at(to, y - 4, 1.4, 6 * way)], { duration: 1050, delay, fill: 'both', easing: 'linear' });
    if (run) run.onfinish = () => e.remove(); else e.remove();
  }
}
