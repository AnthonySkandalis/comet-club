// Elbow Room's screens. main.js hands over the shared furniture (pages, leaderboards, navigation) as `kit`.
import { addDays, isDateKey } from './engine.js';
import { randomCode, hashCode } from './generate.js';
import { regionsOf, clashes, isSolved, solve, clock, roomOfDay, roomNumber, tierOfDay, roomCode, SIZES, HINT_MS } from './room-engine.js';
import { THEMES, themeFor, applyTheme } from './art.js';
import { store, api, online, queueRoom, flushRooms } from './store.js';
import { sound, play as sfx, buzz } from './sound.js';
import { h, toast, act, face, sheet } from './ui.js';

const INK = '#1B1F4B'; // the board is always printed on light squares
const HINTS_MAX = 20;
const LEVELS = ['Easy', 'Medium', 'Hard'];
const DEMO = { n: 5, map: 'aabbcadbccddbccddeecdeeee' };
const DEMO_SEATS = [0, 7, 14, 16, 23];

const saved = (id) => store.get('room.' + id);
export const roomDone = (id) => Boolean(saved(id)?.done);
/** Solved on the day itself, so it counts for streaks. */
export const roomCounted = (day) => { const r = saved(day); return Boolean(r?.done && r.ranked); };
export const roomResult = (id) => { const r = saved(id); return r?.done ? r.ms + r.hints * HINT_MS : null; };
const hintText = (n) => (n ? `${n} ${n === 1 ? 'hint' : 'hints'}` : 'No hints');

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

export function createRoom(kit) {
  const { show, go, tabs, icon, nice, leaderboard, recipeOf, today, color, inviteUrl, BASE, nudgeInstall } = kit;
  const back = (to) => h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: () => go(to) }, icon('back'));
  const title = (id) => (isDateKey(id) ? `Elbow Room ${roomNumber(id)}` : id);
  const open = (id) => { sound.unlock(); const start = () => go(`seat/${encodeURIComponent(id)}`); if (store.get('taughtRoom')) start(); else teach(start); };
  const themeOf = (id) => (isDateKey(id) ? themeFor(id) : THEMES[hashCode(id) % THEMES.length]);

  function teach(then) {
    const row = (seats, name, text) => h('div.legend.wide', {}, miniBoard(color(), DEMO, seats, 15), h('div', {}, h('b', {}, name), h('p', {}, text)));
    const d = sheet('How to play',
      h('p', {}, 'Comets like company, but not that much company. Find everyone a seat.'),
      h('div.stack', {}, row([0, 7, 14, 16, 23], 'One of each', 'One comet in every row, every column and every colour.'),
        row([0, 6], 'No touching', 'Not even at the corners. They will let you know.')),
      h('p', {}, 'Tap a square to mark it empty, and tap again to seat a comet. Slide your finger to mark several at once.'),
      h('p', {}, `Every puzzle can be worked out without guessing. The quickest time wins, and a hint adds ${HINT_MS / 1000} seconds.`),
      h('button.btn.hot', { type: 'button', onclick: () => { store.set('taughtRoom', true); d.close(); then?.(); } }, then ? 'Start the clock' : 'Got it'));
  }

  const share = (id) => act(async () => {
    const r = saved(id);
    const daily = isDateKey(id);
    const name = daily ? `Elbow Room No. ${roomNumber(id)}` : `Elbow Room ${id}`;
    const text = r?.done ? `${name}: ${clock(roomResult(id))}, ${hintText(r.hints).toLowerCase()} ☄️` : `Try ${name}`;
    const url = daily ? inviteUrl() : `${BASE}#seat/${encodeURIComponent(id)}`;
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Copied. Paste it to your friends.'); }
  });

  const board = (id) => leaderboard('Leaderboard', async (scope) => {
    await flushRooms();
    const { open: visible, runs } = await api('GET', `room/${encodeURIComponent(id)}?scope=${scope}`);
    if (!visible) return 'Times stay secret until you have finished.';
    return runs.map((r) => ({ ...r, score: r.ms, ticks: 0 }));
  }, { empty: 'Nobody yet. The top spot is yours for the taking.', num: (p) => clock(p.ms), note: (p) => hintText(p.hints) });

  // ---- Pages

  /** The game's own page: today's puzzle, its leaderboard and the ones before it. */
  function hub() {
    const day = today();
    applyTheme(themeFor(day));
    if (roomNumber(day) < 1) {
      show(h('div.page', {}, h('header.top', {}, h('h1', {}, 'Elbow Room'), back('')), h('p', {}, 'The first puzzle opens at midnight.'), h('button.btn.hot', { type: 'button', onclick: () => go('free/room') }, 'Free play')), tabs('today'));
      return;
    }
    const n = Math.min(20, roomNumber(day) - 1);
    show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, 'Elbow Room'), h('p', {}, `No. ${roomNumber(day)}, ${LEVELS[tierOfDay(day)].toLowerCase()}. Mondays are gentle, weekends are not.`)), back('')),
      h('div.hero', {}, miniBoard(color(), DEMO, DEMO_SEATS, 34)),
      buttons(day), board(day),
      n > 0 && h('section', {}, h('h2', {}, 'Past puzzles'), h('p', {}, 'Play any you missed. Only the day itself counts.'),
        h('div.past', {}, Array.from({ length: n }, (_, i) => {
          const d = addDays(day, -1 - i);
          const t = themeFor(d);
          return h('button', { type: 'button', style: { background: t.bg, color: t.ink, 'border-color': t.ink }, 'aria-label': `Puzzle ${roomNumber(d)}`, onclick: () => go(`room/${d}`) }, String(roomNumber(d)), h('small', {}, nice(d, { day: 'numeric', month: 'short' })));
        })))), tabs('today'));
  }
  function buttons(id) {
    const r = saved(id);
    return h('div.stack', {},
      r?.done ? [h('p.time', {}, h('b', {}, clock(roomResult(id))), ` ${hintText(r.hints)}`), h('button.btn.hot', { type: 'button', onclick: share(id) }, 'Share your time'),
        h('button.btn.line', { type: 'button', onclick: () => go(`seat/${encodeURIComponent(id)}`) }, 'See the board')]
        : [h('button.btn.hot', { type: 'button', onclick: () => open(id) }, r ? 'Carry on' : 'Start the clock'), !isDateKey(id) && h('button.btn.line', { type: 'button', onclick: share(id) }, 'Share code')],
      id === today() && h('button.btn.line', { type: 'button', onclick: () => go('free/room') }, 'Free play'),
      h('button.text', { type: 'button', onclick: () => teach() }, 'How to play'));
  }
  /** One puzzle, by date or code. The board itself stays hidden: seeing it is what starts the clock. */
  function info(id) {
    applyTheme(themeOf(id));
    const daily = isDateKey(id);
    show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, daily ? `Puzzle ${roomNumber(id)}` : id), h('p', {}, daily ? `Elbow Room, ${nice(id)}` : 'Elbow Room')), back(daily ? 'room' : 'free/room')), buttons(id), board(id)), tabs(daily ? 'today' : 'free'));
  }

  // ---- Playing

  const next = {}; // the next surprise for each difficulty, ready before you ask
  function surprise(tier) {
    const code = next[tier] || randomCode(tier);
    next[tier] = randomCode(tier);
    recipeOf('ROOM:' + code).then(() => recipeOf('ROOM:' + next[tier])).catch(() => {});
    return code;
  }
  const here = (id) => { try { const [page, x] = location.hash.slice(1).split('/'); return page === 'seat' && roomCode(decodeURIComponent(x))?.code === id; } catch { return false; } };

  async function seat(id) {
    const daily = isDateKey(id);
    applyTheme(themeOf(id));
    let puzzle;
    if (daily) puzzle = roomOfDay(kit.rooms(), id);
    else {
      const wait = setTimeout(() => show(h('div.page', { role: 'status' }, h('h1', {}, 'Setting out chairs'), h('p', {}, id))), 250);
      try { puzzle = await recipeOf('ROOM:' + id); } finally { clearTimeout(wait); }
      if (!here(id)) return;
      const list = store.get('roomCodes', []);
      const all = [id, ...list.filter((c) => c !== id)];
      all.slice(12).forEach((c) => store.del('room.' + c));
      store.set('roomCodes', all.slice(0, 12));
      const { tier } = roomCode(id);
      if (!next[tier]) { next[tier] = randomCode(tier); recipeOf('ROOM:' + next[tier]).catch(() => {}); }
    }
    if (!store.get('taughtRoom')) { info(id); teach(() => play(id, puzzle)); return; } // arrived by link
    play(id, puzzle);
  }

  function play(id, puzzle) {
    const { n } = puzzle;
    const daily = isDateKey(id);
    const reg = regionsOf(puzzle);
    const run = saved(id) || { marks: '0'.repeat(n * n), ms: 0, hints: 0, done: false, ranked: daily && id === today() };
    let marks = Array.from(run.marks, Number); // 0 nothing, 1 marked empty, 2 comet
    let auto = store.get('autoMark', false);
    const past = [];
    const cells = [];
    let focus = 0;
    let since = document.hidden || run.done ? null : performance.now();
    const elapsed = () => Math.round(run.ms + (since === null ? 0 : performance.now() - since));
    const comets = () => marks.flatMap((m, i) => (m === 2 ? [i] : []));
    const save = () => { store.set('room.' + id, { ...run, ms: elapsed(), marks: marks.join('') }); };

    const time = h('b', {}, clock(roomResult(id) ?? elapsed()));
    const under = h('span', {}, hintText(run.hints));
    const grid = h('div.seats', { role: 'grid', 'aria-label': `Elbow Room, ${n} by ${n}`, style: { '--n': String(n) } });
    const undoB = h('button.btn.line', { type: 'button', onclick: () => { const p = past.pop(); if (p) { marks = p; paint(); save(); sfx.tick(); } } }, 'Undo');
    const hintB = h('button.btn.line', { type: 'button', onclick: () => hint() }, 'Hint');
    const clearB = h('button.btn.line', { type: 'button', onclick: () => { change(() => marks.fill(0)); } }, 'Clear');
    const autoB = h('button.toggle', { type: 'button', role: 'switch', 'aria-checked': String(auto), onclick: () => { auto = !auto; store.set('autoMark', auto); autoB.setAttribute('aria-checked', String(auto)); paint(); } },
      h('span', {}, 'Mark blocked squares for me'), h('i'));
    const tray = h('div.tray', {}, h('div.trio', {}, undoB, hintB, clearB), autoB);
    const stage = h('div.stage.room', {}, h('div.hud', {}, back(daily ? 'room' : 'free/room'), h('div.title', {}, h('b', {}, title(id)), h('span', {}, daily ? LEVELS[tierOfDay(id)] : 'Free play')), h('div.count', {}, time, under)),
      h('div.table', {}, grid, tray));

    const COLORS_SAID = ['pink', 'yellow', 'blue', 'green', 'orange', 'purple', 'cream', 'red', 'olive'];
    reg.forEach((k, i) => {
      const b = h('button', { type: 'button', role: 'gridcell', class: `cell k${k} ${edges(reg, n, i)}`, tabindex: i ? '-1' : '0' });
      cells.push(b);
    });
    for (let r = 0; r < n; r++) grid.append(h('div', { role: 'row', style: { display: 'contents' } }, cells.slice(r * n, r * n + n)));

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
        b.setAttribute('aria-label', `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}, ${COLORS_SAID[reg[i]]}${look === 'dot' ? ', marked empty' : look ? `, comet${look === 'cross' ? ', too close to another' : ''}` : ''}`);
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
      run.hints++;
      under.textContent = hintText(run.hints);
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
      tick();
    }
    function tick() { if (!run.done) time.textContent = clock(elapsed() + run.hints * HINT_MS); }

    function finish() {
      run.ms = Math.max(1500, elapsed());
      since = null;
      run.done = true;
      run.comets = comets();
      save();
      clearInterval(timer);
      paint('happy');
      run.comets.forEach((c, i) => { cells[c].style.setProperty('--i', String(i)); cells[c].classList.remove('pop'); cells[c].classList.add('cheer'); });
      sfx.cup(true);
      time.textContent = clock(roomResult(id));
      const total = clock(roomResult(id));
      const status = h('p', { 'aria-live': 'polite' }, `${hintText(run.hints)}.`);
      if (online && (run.ranked || !daily)) {
        queueRoom(id, { comets: run.comets, ms: run.ms, hints: run.hints, ...(daily ? {} : { map: puzzle.map }) });
        flushRooms().then((d) => { if (d[id]) status.textContent = `${hintText(run.hints)}. ${d[id].place === 1 ? 'Top of' : `Number ${d[id].place} in`} your club${d[id].of > 1 ? `, out of ${d[id].of}` : ''}.`; }).catch(() => {});
      }
      setTimeout(() => {
        if (!stage.isConnected) return;
        const v = h('div.verdict', { role: 'dialog', 'aria-label': 'Puzzle solved' }, h('h2', {}, `Solved in ${total}`), status,
          daily ? h('button.btn', { type: 'button', onclick: share(id) }, 'Share your time') : h('button.btn', { type: 'button', onclick: () => go(`seat/${encodeURIComponent(surprise(roomCode(id).tier))}`) }, 'New puzzle'),
          h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: () => go(`room/${encodeURIComponent(id)}`) }, 'Leaderboard'),
            daily ? h('button.btn.line', { type: 'button', onclick: () => go('') }, 'Today') : h('button.btn.line', { type: 'button', onclick: share(id) }, 'Share')), daily && nudgeInstall());
        stage.append(v);
        v.querySelector('button')?.focus({ preventScroll: true });
      }, 1100);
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
    grid.addEventListener('keydown', (e) => {
      const step = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const c = focus % n;
      if ((step === -1 && !c) || (step === 1 && c === n - 1) || focus + step < 0 || focus + step >= n * n) return;
      cells[focus].tabIndex = -1;
      focus += step;
      cells[focus].tabIndex = 0;
      cells[focus].focus();
    });
    grid.addEventListener('focusin', (e) => { const i = cells.indexOf(e.target); if (i >= 0) { cells[focus].tabIndex = -1; focus = i; cells[i].tabIndex = 0; } });

    // The clock stops while the game is out of sight, and so does the view of the board.
    const away = () => {
      if (run.done) return;
      if (document.hidden) { run.ms = elapsed(); since = null; save(); } else if (since === null) since = performance.now();
    };
    document.addEventListener('visibilitychange', away);
    addEventListener('pagehide', save);
    const resized = () => { drawn = []; paint(run.done ? 'happy' : undefined); };
    addEventListener('resize', resized);
    const timer = setInterval(tick, 250);

    show(stage);
    kit.own({ destroy() {
      if (!run.done) { save(); }
      clearInterval(timer);
      removeEventListener('pointerup', lift);
      removeEventListener('pointercancel', lift);
      document.removeEventListener('visibilitychange', away);
      removeEventListener('pagehide', save);
      removeEventListener('resize', resized);
    } });
    paint(run.done ? 'happy' : undefined);
    if (run.done) { clearInterval(timer); tray.replaceChildren(h('button.btn', { type: 'button', onclick: () => go(`room/${encodeURIComponent(id)}`) }, 'Leaderboard')); } else save();
  }

  return { hub, info, seat, open, share, surprise };
}
