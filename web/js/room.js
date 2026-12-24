// Elbow Room's board: seat one comet in every row, column and colour, with no two touching.
import { regionsOf, clashes, isSolved, solve, roomOfDay, roomNumber, roomCode } from './room-engine.js';
import { store } from './store.js';
import { play as sfx, buzz } from './sound.js';
import { h, toast, face } from './ui.js';
import { createTimed, arrows, INK, HINTS_MAX } from './timed.js';

const DEMO = { n: 5, map: 'aabbcadbccddbccddeecdeeee' };
const DEMO_SEATS = [0, 7, 14, 16, 23];
const COLOURS_SAID = ['pink', 'yellow', 'blue', 'green', 'orange', 'purple', 'cream', 'red', 'olive'];

const seatedIn = (marks) => Array.from(marks).flatMap((m, i) => (Number(m) === 2 ? [i] : []));

/** Thick lines wherever two colours meet, so the shapes read without relying on colour. */
function edges(reg, n, i) {
  const c = i % n;
  const other = (j, inside) => !inside || reg[j] !== reg[i];
  return [other(i - n, i >= n) && 't', other(i + 1, c < n - 1) && 'r', other(i + n, i + n < n * n) && 'b', other(i - 1, c > 0) && 'l'].filter(Boolean).map((x) => 'e' + x).join(' ');
}
/** A board that is only for looking at. */
export function miniBoard(color, puzzle = DEMO, seats = DEMO_SEATS, size = 20) {
  const reg = regionsOf(puzzle);
  const bad = clashes(puzzle, seats);
  return h('div.seats.mini', { 'aria-hidden': 'true', style: { '--n': String(puzzle.n) } }, reg.map((k, i) => h('span', { class: `cell k${k} ${edges(reg, puzzle.n, i)}` }, seats.includes(i) ? face(color, size, bad.has(i) ? 'cross' : 'happy', INK) : null)));
}

export const createRoom = (kit) => createTimed(kit, {
  id: 'room', play: 'seat', name: 'Elbow Room', waiting: 'Setting out chairs',
  number: roomNumber, code: roomCode, ofDay: (day) => roomOfDay(kit.bank('rooms'), day),
  blurb: (day, level) => `No. ${roomNumber(day)}, ${level}. Mondays are gentle, weekends are not.`,
  hero: () => miniBoard(kit.color(), DEMO, DEMO_SEATS, 34),
  rules: () => {
    const row = (seats, name, text) => h('div.legend.wide', {}, miniBoard(kit.color(), DEMO, seats, 15), h('div', {}, h('b', {}, name), h('p', {}, text)));
    return [h('p', {}, 'Comets like company, but not that much company. Find everyone a seat.'),
      h('div.stack', {}, row(DEMO_SEATS, 'One of each', 'One comet in every row, every column and every colour.'), row([0, 6], 'No touching', 'Not even at the corners. They will let you know.')),
      h('p', {}, 'Tap a square to mark it empty, and tap again to seat a comet. Slide your finger to mark several at once. You never need to guess.')];
  },
  start: ({ n }) => ({ marks: '0'.repeat(n * n) }),
  answer: (run, puzzle, daily) => ({ comets: seatedIn(run.marks), ...(daily ? {} : { map: puzzle.map }) }),

  mount({ puzzle, run, save: keep, finish, hint: spend, table }) {
    const { color } = kit;
    const { n } = puzzle;
    const reg = regionsOf(puzzle);
    let marks = Array.from(run.marks, Number); // 0 nothing, 1 marked empty, 2 comet
    let auto = store.get('autoMark', false);
    const past = [];
    const comets = () => seatedIn(marks);
    const save = () => { run.marks = marks.join(''); keep(); };

    const grid = h('div.seats', { role: 'grid', 'aria-label': `Elbow Room, ${n} by ${n}`, style: { '--n': String(n) } });
    const undoB = h('button.btn.line', { type: 'button', onclick: () => { const p = past.pop(); if (p) { marks = p; paint(); save(); sfx.tick(); } } }, 'Undo');
    const hintB = h('button.btn.line', { type: 'button', onclick: () => hint() }, 'Hint');
    const clearB = h('button.btn.line', { type: 'button', onclick: () => { change(() => marks.fill(0)); } }, 'Clear');
    const autoB = h('button.toggle', { type: 'button', role: 'switch', 'aria-checked': String(auto), onclick: () => { auto = !auto; store.set('autoMark', auto); autoB.setAttribute('aria-checked', String(auto)); paint(); } },
      h('span', {}, 'Mark blocked squares for me'), h('i'));
    const tray = h('div.tray', {}, h('div.trio', {}, undoB, hintB, clearB), autoB);
    table.append(grid, tray);
    const cells = reg.map((k, i) => h('button', { type: 'button', role: 'gridcell', class: `cell k${k} ${edges(reg, n, i)}` }));
    for (let r = 0; r < n; r++) grid.append(h('div', { role: 'row', style: { display: 'contents' } }, cells.slice(r * n, r * n + n)));
    arrows(grid, cells, n);

    let drawn = [];
    function paint(mood) {
      const seated = comets();
      const bad = clashes(puzzle, seated);
      cells.forEach((b, i) => {
        const blocked = auto && marks[i] === 0 && seated.some((s) => clashes(puzzle, [s, i]).size);
        const look = marks[i] === 2 ? (mood || (bad.has(i) ? 'cross' : 'ok')) : marks[i] === 1 || blocked ? 'dot' : '';
        if (drawn[i] === look) return;
        const fresh = marks[i] === 2 && !['ok', 'cross', 'happy'].includes(drawn[i]);
        drawn[i] = look;
        b.replaceChildren(...(look === 'dot' ? [h('i.mark')] : look ? [face(color(), Math.round(b.clientWidth * 0.78) || 30, look, INK)] : []));
        b.classList.toggle('bad', look === 'cross');
        b.classList.toggle('pop', fresh);
        b.setAttribute('aria-label', `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}, ${COLOURS_SAID[reg[i]]}${look === 'dot' ? ', marked empty' : look ? `, comet${look === 'cross' ? ', too close to another' : ''}` : ''}`);
      });
      undoB.disabled = !past.length || run.done;
      clearB.disabled = run.done || !marks.some(Boolean);
      hintB.disabled = run.done || run.hints >= HINTS_MAX;
    }
    function change(fn) {
      if (run.done) return;
      past.push(marks.slice());
      if (past.length > 200) past.shift();
      fn();
      paint();
      save();
      if (isSolved(puzzle, comets())) finish();
    }
    const isBlocked = (i) => auto && comets().some((s) => clashes(puzzle, [s, i]).size);
    function tap(i) {
      change(() => { marks[i] = marks[i] === 0 ? (isBlocked(i) ? 2 : 1) : marks[i] === 1 ? 2 : 0; });
      if (run.done) return;
      if (marks[i] === 2) { if (clashes(puzzle, comets()).has(i)) { sfx.grumble(); buzz(40); } else sfx.land(0.4); } else sfx.tick();
    }
    function hint() {
      const { seats } = solve(puzzle);
      const right = comets().filter((c) => seats.includes(c));
      const wrong = comets().filter((c) => !seats.includes(c));
      if (!spend()) return;
      let show1;
      change(() => {
        if (wrong.length) { wrong.forEach((c) => { marks[c] = 0; }); toast(wrong.length === 1 ? 'That one was in the wrong seat' : 'Those were in the wrong seats'); return; }
        show1 = solve(puzzle, right).order[right.length];
        marks[show1] = 2;
      });
      past.length = 0; // a hint can't be handed back
      if (run.done) return;
      undoB.disabled = true;
      if (show1 !== undefined) { cells[show1].classList.add('shown'); setTimeout(() => cells[show1].classList.remove('shown'), 1400); sfx.star(); }
    }
    // A tap cycles a square. Sliding marks every empty square you cross.
    let from = null;
    let slid = false;
    const cellAt = (e) => cells.indexOf(document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.cell'));
    grid.addEventListener('pointerdown', (e) => { from = cellAt(e); slid = false; });
    grid.addEventListener('pointermove', (e) => {
      if (from === null || from < 0 || run.done) return;
      const i = cellAt(e);
      if (i < 0 || (i === from && !slid)) return;
      const add = [slid ? -1 : from, i].filter((c) => c >= 0 && marks[c] === 0);
      if (!slid) { past.push(marks.slice()); slid = true; }
      if (add.length) { add.forEach((c) => { marks[c] = 1; }); paint(); sfx.tick(); }
    });
    const lift = () => { if (slid) { if (past.at(-1)?.join('') === marks.join('')) { past.pop(); paint(); } save(); } from = null; setTimeout(() => { slid = false; }); };
    addEventListener('pointerup', lift);
    addEventListener('pointercancel', lift);
    grid.addEventListener('click', (e) => { const i = cells.indexOf(e.target.closest('.cell')); if (i >= 0 && !slid && !run.done) tap(i); });
    const resized = () => { drawn = []; paint(run.done ? 'happy' : undefined); };
    addEventListener('resize', resized);

    paint(run.done ? 'happy' : undefined);
    return {
      done(fresh) {
        paint('happy');
        if (fresh) comets().forEach((c, i) => { cells[c].style.setProperty('--i', String(i)); cells[c].classList.remove('pop'); cells[c].classList.add('cheer'); });
        else tray.remove();
      },
      drop() {
        removeEventListener('pointerup', lift);
        removeEventListener('pointercancel', lift);
        removeEventListener('resize', resized);
      },
    };
  },
});
