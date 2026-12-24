// Star Words' board: trace neighbouring letters to find the words that fit the clue.
import { near, unpack, wordAt, wordsCode, wordsNumber, wordsOfDay } from './word-engine.js';
import { play as sfx, buzz } from './sound.js';
import { h } from './ui.js';
import { createTimed, arrows, INK } from './timed.js';

const COLOURS = ['#FF9DBD', '#FFDC5E', '#8CCBFF', '#93DFB4', '#FFA260', '#BBA2FF', '#FFF6D6', '#EE6A5B', '#D0C77E'];
const SHORTEST = 4;
const DEMO = { w: 4, h: 3, letters: [...'STMODAROUSTN'], paths: [[0, 1, 5, 6], [2, 3, 7, 11], [4, 8, 9, 10]] };

/** Words as constellations: one thick line each, with an ink edge. */
function lines(w, hgt, drawn) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${hgt}`);
  svg.setAttribute('aria-hidden', 'true');
  for (const { path, colour } of drawn) {
    // A line to itself still prints a dot, thanks to the round ends.
    const d = path.map((c, i) => `${i ? 'L' : 'M'}${(c % w) + 0.5} ${Math.floor(c / w) + 0.5}`).join('') + (path.length === 1 ? 'h0' : '');
    for (const [stroke, width] of [[INK, 0.74], [colour, 0.64]]) {
      const p = document.createElementNS(NS, 'path');
      for (const [k, v] of Object.entries({ d, stroke, 'stroke-width': width, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) p.setAttribute(k, v);
      svg.append(p);
    }
  }
  return svg;
}
/** A sky that is only for looking at, with the first `n` words found. */
export function miniSky(n = 2, { w, h: hgt, letters, paths } = DEMO) {
  const lit = new Set(paths.slice(0, n).flat());
  return h('div.sky.mini', { 'aria-hidden': 'true', style: { '--w': String(w), '--h': String(hgt) } }, lines(w, hgt, paths.slice(0, n).map((path, i) => ({ path, colour: COLOURS[i] }))),
    letters.map((l, i) => h(lit.has(i) ? 'span.star.on' : 'span.star', {}, l)));
}

export const createWords = (kit) => createTimed(kit, {
  id: 'words', play: 'spell', name: 'Star Words', waiting: 'Hanging the stars',
  number: wordsNumber, code: wordsCode, ofDay: (day) => wordsOfDay(kit.bank('words'), day),
  blurb: (day, level) => `No. ${wordsNumber(day)}, ${level}. The clue: “${wordsOfDay(kit.bank('words'), day).clue}”`,
  hero: () => miniSky(2),
  rules: () => [
    h('p', {}, 'Every sky hides a handful of words that fit the clue, and between them they use up every star.'),
    h('div.stack', {}, h('div.legend.wide', {}, miniSky(1), h('div', {}, h('b', {}, 'Join them up'), h('p', {}, 'Slide from letter to letter in any direction, corners included. Tapping them one by one works too.'))),
      h('div.legend.wide', {}, miniSky(3), h('div', {}, h('b', {}, 'Leave nothing behind'), h('p', {}, 'Each star belongs to exactly one word. Find them all to stop the clock.')))),
    h('p', {}, 'The dots underneath show how long each word is. A hint circles the letters of one, and a second hint joins them up.'),
  ],
  start: () => ({ found: [], lit: null }),
  answer: (run, puzzle, daily) => ({ found: run.found.map((i) => puzzle.words[i]), ...(daily ? {} : { sky: puzzle }) }),

  mount({ puzzle, run, save, finish, hint, table }) {
    const sky = unpack(puzzle);
    const { w, h: hgt, letters, paths, words, clue } = sky;
    const owner = []; // square -> word
    paths.forEach((p, i) => p.forEach((c) => { owner[c] = i; }));
    const colourOf = (i) => COLOURS[i % COLOURS.length];
    let trace = [];
    let note = 0;

    const said = h('h2.clue', { 'aria-live': 'polite' }, clue);
    const hintB = h('button.btn.small.line', { type: 'button', onclick: useHint }, 'Hint');
    const cells = letters.map((l, i) => h('button.star', { type: 'button', role: 'gridcell' }, l));
    const art = h('div.lines');
    const grid = h('div.sky', { role: 'grid', 'aria-label': `Letters, ${w} across and ${hgt} down`, style: { '--w': String(w), '--h': String(hgt) } }, art,
      Array.from({ length: hgt }, (_, r) => h('div', { role: 'row', style: { display: 'contents' } }, cells.slice(r * w, r * w + w))));
    // Shortest first, so the order gives nothing away.
    const slots = words.map((word, i) => ({ i, el: h('li') })).sort((a, b) => words[a.i].length - words[b.i].length);
    table.append(h('div.cluebar', {}, said, hintB), grid, h('ul.slots', { 'aria-label': 'Words to find' }, slots.map((s) => s.el)));
    arrows(grid, cells, w);

    const isFound = (c) => run.found.includes(owner[c]);
    function paint() {
      art.replaceChildren(lines(w, hgt, [...run.found.map((i) => ({ path: paths[i], colour: colourOf(i) })), ...(trace.length ? [{ path: trace, colour: '#FFFFFF' }] : [])]));
      cells.forEach((b, c) => {
        const on = isFound(c) || trace.includes(c);
        b.classList.toggle('on', on);
        b.classList.toggle('lit', !isFound(c) && run.lit === owner[c] && run.lit !== null);
        b.setAttribute('aria-label', `${letters[c]}, row ${Math.floor(c / w) + 1}, column ${(c % w) + 1}${isFound(c) ? `, part of ${words[owner[c]].toLowerCase()}` : trace.includes(c) ? ', chosen' : b.classList.contains('lit') ? ', hinted' : ''}`);
      });
      slots.forEach(({ i, el }) => {
        const got = run.found.includes(i);
        el.className = got ? 'got' : '';
        el.style.background = got ? colourOf(i) : '';
        el.setAttribute('aria-label', got ? words[i].toLowerCase() : `${words[i].length} letters`);
        el.replaceChildren(...[...words[i]].map((l) => h('span', { 'aria-hidden': 'true' }, got ? l : '')));
      });
      if (!note) said.textContent = trace.length ? trace.map((c) => letters[c]).join('') : clue;
      hintB.disabled = run.done;
    }
    function say(text) {
      clearTimeout(note);
      said.textContent = text;
      note = setTimeout(() => { note = 0; paint(); }, 1100);
    }
    function quiet() { clearTimeout(note); note = 0; }
    function find(i) {
      trace = [];
      quiet();
      run.found.push(i);
      if (run.lit === i) run.lit = null;
      paint();
      save();
      if (run.found.length === words.length) { finish(); return; }
      sfx.star();
      buzz(15);
    }
    /** Ends a trace: a word, or a shake of the head. */
    function submit() {
      const i = wordAt(sky, trace);
      if (i >= 0 && !run.found.includes(i)) { find(i); return; }
      const tried = trace;
      trace = [];
      paint();
      if (tried.length < SHORTEST) { if (tried.length > 1) say('Too short'); return; }
      say('Not in this sky');
      sfx.grumble();
      buzz(40);
      tried.forEach((c) => { cells[c].classList.remove('no'); void cells[c].offsetWidth; cells[c].classList.add('no'); });
    }
    function useHint() {
      const again = run.lit !== null;
      if (!hint()) return;
      trace = [];
      if (again) { find(run.lit); return; }
      run.lit = words.findIndex((_, i) => !run.found.includes(i));
      sfx.tick();
      paint();
      save();
    }
    /** Adds a letter if it can follow the last one. */
    function extend(c) {
      if (isFound(c) || trace.includes(c) || (trace.length && !near(trace.at(-1), c, w))) return false;
      trace.push(c);
      sfx.tick();
      return true;
    }
    /** Tapping letters one at a time. Tap the last one again to give up on it or hand it in. */
    function tap(c) {
      if (run.done || isFound(c)) { trace = []; paint(); return; }
      quiet();
      if (c === trace.at(-1)) { submit(); return; }
      if (trace.includes(c)) trace.length = trace.indexOf(c) + 1;
      else if (!extend(c)) { trace = []; extend(c); }
      const i = wordAt(sky, trace);
      if (i >= 0) find(i); else paint();
    }

    // Letters only catch a finger near their middle, so diagonals don't clip the corners next to them.
    const under = (x, y) => {
      const r = grid.getBoundingClientRect();
      const gx = ((x - r.left) / r.width) * w;
      const gy = ((y - r.top) / r.height) * hgt;
      const cx = Math.floor(gx);
      const cy = Math.floor(gy);
      if (cx < 0 || cy < 0 || cx >= w || cy >= hgt) return null;
      return { c: cy * w + cx, middle: Math.hypot(gx - cx - 0.5, gy - cy - 0.5) < 0.42 };
    };
    let finger = null; // { x, y, c, slid }
    grid.addEventListener('pointerdown', (e) => {
      const at = under(e.clientX, e.clientY);
      if (!at || run.done || finger) return;
      finger = { id: e.pointerId, x: e.clientX, y: e.clientY, c: at.c, slid: false };
      try { grid.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    });
    grid.addEventListener('pointermove', (e) => {
      if (!finger || e.pointerId !== finger.id || run.done) return;
      const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - finger.x, e.clientY - finger.y) / 6));
      let changed = false;
      for (let s = 1; s <= steps; s++) {
        const at = under(finger.x + ((e.clientX - finger.x) * s) / steps, finger.y + ((e.clientY - finger.y) * s) / steps);
        if (!at?.middle) continue;
        if (!finger.slid) {
          if (at.c === finger.c) continue;
          // Now it's a slide. Carry on from the tapped letters if it began on the last of them.
          quiet();
          if (finger.c !== trace.at(-1)) { trace = []; if (!extend(finger.c)) { finger.slid = true; continue; } }
          finger.slid = true;
          changed = true;
        }
        if (at.c === trace.at(-1) || !trace.length) continue;
        if (at.c === trace.at(-2)) { trace.pop(); changed = true; } else if (extend(at.c)) changed = true;
      }
      finger.x = e.clientX;
      finger.y = e.clientY;
      if (changed) paint();
    });
    const lift = (e) => {
      if (!finger || e.pointerId !== finger.id) return;
      const { slid, c } = finger;
      finger = null;
      if (run.done) return;
      if (e.type === 'pointercancel') { trace = []; paint(); } else if (slid) { if (trace.length) submit(); } else tap(c);
    };
    grid.addEventListener('pointerup', lift);
    grid.addEventListener('pointercancel', lift);
    grid.addEventListener('click', (e) => { const c = cells.indexOf(e.target.closest('.star')); if (c >= 0 && e.detail === 0) tap(c); }); // keyboards and screen readers

    paint();
    return {
      done(fresh) {
        hintB.remove();
        quiet();
        paint();
        if (fresh) run.found.forEach((i, k) => paths[i].forEach((c, j) => { cells[c].style.setProperty('--i', String(k * 2 + j)); cells[c].classList.add('cheer'); }));
      },
      drop: quiet,
    };
  },
});
