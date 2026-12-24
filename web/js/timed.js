// What every puzzle against the clock has in common: its pages, the clock, hints, saving, sharing and
// leaderboards. A game describes itself with a `spec` and draws its own board; see room.js and words.js.
// main.js hands over the shared furniture (pages, leaderboards, navigation) as `kit`.
import { addDays, isDateKey } from './engine.js';
import { randomCode, hashCode } from './generate.js';
import { clock, tierOfDay, HINT_MS } from './room-engine.js';
import { THEMES, themeFor, applyTheme } from './art.js';
import { store, api, online, queueTimed, flushTimed } from './store.js';
import { sound, play as sfx } from './sound.js';
import { h, toast, act, sheet } from './ui.js';

export const INK = '#1B1F4B'; // for things printed on light colours, whatever the page looks like
export const HINTS_MAX = 20;
const LEVELS = ['Easy', 'Medium', 'Hard'];
const hintText = (n) => (n ? `${n} ${n === 1 ? 'hint' : 'hints'}` : 'No hints');
const themeOf = (id) => (isDateKey(id) ? themeFor(id) : THEMES[hashCode(id) % THEMES.length]);

/**
 * spec: {
 *   id (also its page and its name on the server), play (page to play on), name,
 *   number(day), code(text, tier), ofDay(day) -> puzzle, blurb(day), waiting, hero() -> node, rules() -> nodes,
 *   start(puzzle) -> what to remember about a fresh board, answer(run, puzzle, daily) -> what to send,
 *   mount(ctx) -> { nodes, done(), drop?() }
 * }
 * mount's ctx: { puzzle, run, save(), finish(), hint() -> false when there are none left }
 */
export function createTimed(kit, spec) {
  const { show, go, tabs, icon, nice, leaderboard, recipeOf, today, inviteUrl, BASE, nudgeInstall } = kit;
  const key = (id) => `${spec.id}.${id}`;
  const listKey = `${spec.id}Codes`;
  const taughtKey = `taught${spec.id[0].toUpperCase()}${spec.id.slice(1)}`;
  const saved = (id) => store.get(key(id));
  const total = (r) => r.ms + r.hints * HINT_MS;
  const result = (id) => { const r = saved(id); return r?.done ? total(r) : null; };
  const pageOf = (id) => `${spec.id}/${encodeURIComponent(id)}`;
  const playOf = (id) => `${spec.play}/${encodeURIComponent(id)}`;
  const free = `free/${spec.id}`;
  const back = (to) => h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: () => go(to) }, icon('back'));

  const open = (id) => { sound.unlock(); const start = () => go(playOf(id)); if (store.get(taughtKey)) start(); else teach(start); };
  function teach(then) {
    const d = sheet('How to play', ...spec.rules(),
      h('p', {}, `The quickest time wins, and a hint adds ${HINT_MS / 1000} seconds.`),
      h('button.btn.hot', { type: 'button', onclick: () => { store.set(taughtKey, true); d.close(); then?.(); } }, then ? 'Start the clock' : 'Got it'));
  }

  const share = (id) => act(async () => {
    const r = saved(id);
    const daily = isDateKey(id);
    const name = daily ? `${spec.name} No. ${spec.number(id)}` : `${spec.name} ${id}`;
    const text = r?.done ? `${name}: ${clock(total(r))}, ${hintText(r.hints).toLowerCase()} ☄️` : `Try ${name}`;
    const url = daily ? inviteUrl() : `${BASE}#${playOf(id)}`;
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Copied. Paste it to your friends.'); }
  });

  const board = (id) => leaderboard('Leaderboard', async (scope) => {
    await flushTimed(spec.id);
    const { open: visible, runs } = await api('GET', `${pageOf(id)}?scope=${scope}`);
    if (!visible) return 'Times stay secret until you have finished.';
    return runs.map((r) => ({ ...r, score: r.ms, ticks: 0 }));
  }, { num: (p) => clock(p.ms), note: (p) => hintText(p.hints) });

  // ---- Pages

  /** The game's own page: today's puzzle, its leaderboard and the ones before it. */
  function hub() {
    const day = today();
    applyTheme(themeFor(day));
    if (spec.number(day) < 1) {
      show(h('div.page', {}, h('header.top', {}, h('h1', {}, spec.name), back('')), h('p', {}, 'The first puzzle opens at midnight.'), h('button.btn.hot', { type: 'button', onclick: () => go(free) }, 'Free play')), tabs('today'));
      return;
    }
    const n = Math.min(20, spec.number(day) - 1);
    show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, spec.name), h('p', {}, spec.blurb(day, LEVELS[tierOfDay(day)].toLowerCase()))), back('')),
      h('div.hero', {}, spec.hero()),
      buttons(day), board(day),
      n > 0 && h('section', {}, h('h2', {}, 'Past puzzles'), h('p', {}, 'Play any you missed. Only the day itself counts.'),
        h('div.past', {}, Array.from({ length: n }, (_, i) => {
          const d = addDays(day, -1 - i);
          const t = themeFor(d);
          return h('button', { type: 'button', style: { background: t.bg, color: t.ink, 'border-color': t.ink }, 'aria-label': `Puzzle ${spec.number(d)}`, onclick: () => go(pageOf(d)) }, String(spec.number(d)), h('small', {}, nice(d, { day: 'numeric', month: 'short' })));
        })))), tabs('today'));
  }
  function buttons(id) {
    const r = saved(id);
    return h('div.stack', {},
      r?.done ? [h('p.time', {}, h('b', {}, clock(total(r))), ` ${hintText(r.hints)}`), h('button.btn.hot', { type: 'button', onclick: share(id) }, 'Share your time'),
        h('button.btn.line', { type: 'button', onclick: () => go(playOf(id)) }, 'See the board')]
        : [h('button.btn.hot', { type: 'button', onclick: () => open(id) }, r ? 'Carry on' : 'Start the clock'), !isDateKey(id) && h('button.btn.line', { type: 'button', onclick: share(id) }, 'Share code')],
      id === today() && h('button.btn.line', { type: 'button', onclick: () => go(free) }, 'Free play'),
      h('button.text', { type: 'button', onclick: () => teach() }, 'How to play'));
  }
  /** One puzzle, by date or code. The board itself stays hidden: seeing it is what starts the clock. */
  function info(id) {
    applyTheme(themeOf(id));
    const daily = isDateKey(id);
    show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, daily ? `Puzzle ${spec.number(id)}` : id), h('p', {}, daily ? `${spec.name}, ${nice(id)}` : spec.name)), back(daily ? spec.id : free)), buttons(id), board(id)), tabs(daily ? 'today' : 'free'));
  }

  // ---- Playing

  const recipe = (code) => recipeOf(`${spec.id.toUpperCase()}:${code}`);
  const next = {}; // the next surprise for each difficulty, ready before you ask
  function surprise(tier) {
    const code = next[tier] || randomCode(tier);
    next[tier] = randomCode(tier);
    recipe(code).then(() => recipe(next[tier])).catch(() => {});
    return code;
  }
  const here = (id) => { try { const [page, x] = location.hash.slice(1).split('/'); return page === spec.play && spec.code(decodeURIComponent(x))?.code === id; } catch { return false; } };

  async function seat(id) {
    applyTheme(themeOf(id));
    let puzzle;
    if (isDateKey(id)) puzzle = spec.ofDay(id);
    else {
      const wait = setTimeout(() => show(h('div.page', { role: 'status' }, h('h1', {}, spec.waiting), h('p', {}, id))), 250);
      try { puzzle = await recipe(id); } finally { clearTimeout(wait); }
      if (!here(id)) return;
      const all = [id, ...store.get(listKey, []).filter((c) => c !== id)];
      all.slice(12).forEach((c) => store.del(key(c)));
      store.set(listKey, all.slice(0, 12));
      const { tier } = spec.code(id);
      if (!next[tier]) { next[tier] = randomCode(tier); recipe(next[tier]).catch(() => {}); }
    }
    if (!store.get(taughtKey)) { info(id); teach(() => play(id, puzzle)); return; } // arrived by link
    play(id, puzzle);
  }

  function play(id, puzzle) {
    const daily = isDateKey(id);
    const run = saved(id) || { ...spec.start(puzzle), ms: 0, hints: 0, done: false, ranked: daily && id === today() };
    let since = document.hidden || run.done ? null : performance.now();
    const elapsed = () => Math.round(run.ms + (since === null ? 0 : performance.now() - since));
    const save = () => store.set(key(id), { ...run, ms: elapsed() });

    const time = h('b', {}, clock(run.done ? total(run) : elapsed() + run.hints * HINT_MS));
    const under = h('span', {}, hintText(run.hints));
    const tick = () => { if (!run.done) time.textContent = clock(elapsed() + run.hints * HINT_MS); };
    const table = h('div.table');
    const stage = h('div.stage.timed', {}, h('div.hud', {}, back(daily ? spec.id : free), h('div.title', {}, h('b', {}, daily ? `${spec.name} ${spec.number(id)}` : id), h('span', {}, daily ? LEVELS[tierOfDay(id)] : spec.name)), h('div.count', {}, time, under)), table);

    function finish() {
      run.ms = Math.max(1500, elapsed());
      since = null;
      run.done = true;
      save();
      clearInterval(timer);
      game.done(true);
      sfx.cup(true);
      const taken = clock(total(run));
      time.textContent = taken;
      const status = h('p', { 'aria-live': 'polite' }, `${hintText(run.hints)}.`);
      if (online && (run.ranked || !daily)) {
        queueTimed(spec.id, id, { ...spec.answer(run, puzzle, daily), ms: run.ms, hints: run.hints });
        flushTimed(spec.id).then((d) => { if (d[id]) status.textContent = `${hintText(run.hints)}. ${d[id].place === 1 ? 'Top of' : `Number ${d[id].place} in`} your club${d[id].of > 1 ? `, out of ${d[id].of}` : ''}.`; }).catch(() => {});
      }
      setTimeout(() => {
        if (!stage.isConnected) return;
        const v = h('div.verdict', { role: 'dialog', 'aria-label': 'Puzzle solved' }, h('h2', {}, `Solved in ${taken}`), status,
          daily ? h('button.btn', { type: 'button', onclick: share(id) }, 'Share your time') : h('button.btn', { type: 'button', onclick: () => go(playOf(surprise(spec.code(id).tier))) }, 'New puzzle'),
          h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: () => go(pageOf(id)) }, 'Leaderboard'),
            daily ? h('button.btn.line', { type: 'button', onclick: () => go('') }, 'Today') : h('button.btn.line', { type: 'button', onclick: share(id) }, 'Share')), daily && nudgeInstall());
        stage.append(v);
        v.querySelector('button')?.focus({ preventScroll: true });
      }, 1100);
    }
    const hint = () => {
      if (run.done || run.hints >= HINTS_MAX) return false;
      run.hints++;
      under.textContent = hintText(run.hints);
      tick();
      return true;
    };

    // The clock stops while the game is out of sight, and so does the view of the board.
    const away = () => {
      if (run.done) return;
      if (document.hidden) { run.ms = elapsed(); since = null; save(); } else if (since === null) since = performance.now();
    };
    document.addEventListener('visibilitychange', away);
    addEventListener('pagehide', save);
    const timer = setInterval(tick, 250);

    show(stage);
    let game;
    kit.own({ destroy() {
      if (!run.done) save();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', away);
      removeEventListener('pagehide', save);
      game?.drop?.();
    } });
    game = spec.mount({ puzzle, run, save, finish, hint, table });
    if (run.done) {
      clearInterval(timer);
      game.done(false);
      table.append(h('div.tray', {}, h('button.btn', { type: 'button', onclick: () => go(pageOf(id)) }, 'Leaderboard')));
    } else save();
  }

  return {
    id: spec.id, name: spec.name, play: spec.play, number: spec.number, code: spec.code,
    hub, info, seat, open, share, surprise, result,
    done: (id) => Boolean(saved(id)?.done), begun: (id) => Boolean(saved(id)),
    /** Solved on the day itself, so it counts for streaks. */
    counted: (day) => { const r = saved(day); return Boolean(r?.done && r.ranked); },
    codes: () => store.get(listKey, []),
  };
}

/** Arrow keys move around a grid of buttons, with only one of them in the tab order. */
export function arrows(grid, cells, columns) {
  let at = 0;
  const to = (i) => { cells[at].tabIndex = -1; at = i; cells[i].tabIndex = 0; };
  cells.forEach((c, i) => { c.tabIndex = i ? -1 : 0; });
  grid.addEventListener('focusin', (e) => { const i = cells.indexOf(e.target); if (i >= 0) to(i); });
  grid.addEventListener('keydown', (e) => {
    const step = { ArrowUp: -columns, ArrowDown: columns, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const c = at % columns;
    if ((step === -1 && !c) || (step === 1 && c === columns - 1) || at + step < 0 || at + step >= cells.length) return;
    cells[at + step].focus();
  });
}
