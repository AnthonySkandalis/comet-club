// Nine Lives: the pages. A week of sudokus, one a day, in which every number is a cat and robot vacuums are after them.
import { Grid, PLANS, RUNS, DAYS, MISSED, ROOM, mondayOf, dayOfWeek, nineNumber, gridOf, unpack, related, newRun, home, afterGrid, afterPick, offers, seedOf, runSeed, runCode, strayTrick, thanked } from './nine-engine.js';
import { Den, NINE_THEME, cat, vacuum } from './nine-view.js';
import { addDays } from './engine.js';
import { randomCode } from './generate.js';
import { applyTheme } from './art.js';
import { store, api, online, signedIn, send, flushOutbox } from './store.js';
import { sound, play as sfx, buzz } from './sound.js';
import { arrows } from './timed.js';
import { h, toast, hush, act, face, sheet } from './ui.js';

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const NTH = ['', 'next', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
const cats = (n, start = false) => `${start ? NUMBER[n] ?? n : (NUMBER[n] ?? String(n)).toLowerCase()} ${n === 1 ? 'cat' : 'cats'}`;
const list = (all, and = 'and') => (all.length > 1 ? `${all.slice(0, -1).join(', ')} ${and} ${all.at(-1)}` : String(all[0]));
const gone = (x) => x === null;
const a = (d) => `${d === 8 ? 'an' : 'a'} ${d}`;

/** Name, card and a small picture for everything a cat can learn. */
const TRICK = {
  zoomies: ['Zoomies', (d) => `Write ${a(d)} and the vacuums stay where they are.`, '<path d="M3 8h9M2 12h12M5 16h9M16 6l5 6-5 6"/>'],
  loaf: ['Loaf', (d) => `Every ${d} on a vacuum's line holds it up for four numbers.`, '<path d="M4 18V11a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v7zM9 7v4M13 7v4"/>'],
  nosy: ['Nosy', (d) => `Write ${a(d)} to see who lives in the most urgent square.`, '<path d="M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/>'],
  copycat: ['Copycat', (d) => `Write ${a(d)} and another ${d} fills itself in.`, '<rect x="4" y="4" width="11" height="11" rx="3"/><path d="M19 9v8a3 3 0 0 1-3 3H8"/>'],
  fearless: ['Fearless', (d) => `Nothing scares your ${d}, and a vacuum that reaches its empty square breaks down.`, '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6z"/>'],
  mum: ['Mum', (d) => `Your ${d} brings back the next cat that runs away${d > 6 ? ' in a big grid' : ''}. Only once.`, '<path d="M12 20s-8-5-8-11a4.500 4.500 0 0 1 8-3 4.500 4.500 0 0 1 8 3c0 6-8 11-8 11z"/>'],
  early: ['Early bird', (d) => `One ${d} is already there when a ${d > 6 ? 'big ' : ''}grid starts.`, '<path d="M3 18h18M6 18a6 6 0 0 1 12 0M12 4v4M4.500 9.500l2.500 2M19.500 9.500l-2.500 2"/>'],
  box: ['Box cat', (d) => `Fill a whole box${d > 6 ? ' in a big grid' : ''}, and a cat that ran away in that grid comes back.`, '<path d="M4 8l8-4 8 4v9l-8 4-8-4zM4 8l8 4 8-4M12 12v9"/>'],
  purr: ['Purr', (d) => `Write ${a(d)}, and vacuums don't scare the other cats in that box.`, '<path d="M5 9c1.500-2 3-2 4.500 0s3 2 4.500 0 3-2 5 0M5 15c1.500-2 3-2 4.500 0s3 2 4.500 0 3-2 5 0"/>'],
  pounce: ['Pounce', (d) => `Write ${a(d)} on a vacuum's line, ahead of it, to switch it off.`, '<path d="M12 3v9M7 6.500a8 8 0 1 0 10 0"/>'],
  catnap: ['Catnap', (d) => `In every ${d > 6 ? 'big ' : ''}grid, the vacuums start two numbers later.`, '<path d="M5 6h7l-7 8h7M14 12h5l-5 6h5"/>'],
};
const badge = (t, size = 22) => { const e = document.createElement('template'); e.innerHTML = `<svg class="badge" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${TRICK[t][2]}</svg>`; return e.content.firstChild; };
const names = (ts) => list(ts.map((t) => TRICK[t][0]));

export function createNine(kit) {
  const { show, go, tabs, icon, leaderboard, recipeOf, today, bank, inviteUrl, BASE, nudgeInstall, back, own } = kit;
  const me = () => store.get('me');

  // ---- What a run is: this week, or a code

  const week = (day = today()) => {
    const id = mondayOf(day);
    return {
      id, seed: seedOf(id), start: 9, open: dayOfWeek(day) + 1, days: PLANS.map((_, i) => i), page: 'nine', seat: 'nine/play', name: (i) => `${DAY[i]}'s grid`,
      puzzle: async (i) => unpack(gridOf(bank('nines'), id, i)),
    };
  };
  const sitting = (code) => {
    const { cats: start, days } = RUNS[runCode(code).tier];
    const page = `nine/${encodeURIComponent(code)}`;
    const c = {
      id: code, code, seed: runSeed(code), start, open: days.length, days, page, seat: `${page}/play`, name: (i) => `Grid ${i + 1} of ${days.length}`,
      puzzle: async (i) => {
        const grid = saved(c).grids?.[i] ?? await recipeOf(`NINE:${code}/${i}`);
        keep(c, (s) => { (s.grids ??= [])[i] = grid; });
        return unpack(grid);
      },
    };
    return c;
  };
  /** { run, moves: in the grid you're in the middle of, grid: which one that is, view: what the clubhouse said last } */
  const saved = (c) => store.get(`nine.${c.id}`) || { run: newRun(c.start, c.days.length), moves: [] };
  const keep = (c, change) => { const s = saved(c); change(s); store.set(`nine.${c.id}`, s); return s; };
  const busy = (s) => s.moves.length > 0;
  const over = (run) => !run.lost.some(gone);
  /** The day of the week you started on, if this is your very first one: grids from before that cost nothing. */
  const first = (c, s) => {
    if (c.code) return 0;
    if (s.view && s.view.first !== null) return s.view.first;
    const since = store.get('nineSince');
    return since ? (mondayOf(since) === c.id ? dayOfWeek(since) : 0) : c.open - 1;
  };
  let cut = false; // the clubhouse can't be reached, whatever the phone thinks of its connection
  /** Somebody is waiting outside, and that comes before the next grid: nobody should wait to see if they need another cat. Without a connection it can't be helped. */
  const knocking = (s) => Boolean(s.view?.door.length) && !s.run.pick && !busy(s) && navigator.onLine && !cut;
  const isNew = (c, s) => !store.get('nineSince') && (s.view?.first ?? null) === null && !s.run.done;
  /** Days that have gone by without a grid. */
  const missed = (c, s) => s.run.lost.slice(first(c, s), c.open - 1).filter(gone).length;
  /** Nothing left that counts. Whoever started halfway can still play the days before that, but doesn't have to. */
  const ended = (c, s) => over(s.run) || (!c.code && c.open === DAYS && !gone(s.run.lost[DAYS - 1]) && !missed(c, s) && !busy(s));
  /** The grid to play now: the one you're in the middle of, today's, or else the oldest one that costs you. */
  function nextGrid(c, s) {
    const { lost, done } = s.run;
    if (c.code) return done < c.days.length ? done : -1;
    if (busy(s)) return s.grid;
    const now = c.open - 1;
    if (isNew(c, s) && PLANS[now].n === 9) return 0; // nobody should start with a big one
    if (lost[now] === null) return now;
    const older = lost.flatMap((x, i) => (x === null && i < now ? [i] : []));
    return older.find((i) => i >= first(c, s)) ?? older[0] ?? -1;
  }

  // ---- The clubhouse

  const mail = /^(nine|trick)\//;
  const waiting = () => store.get('outbox', []).some((x) => mail.test(x.path));
  const flat = (run) => JSON.stringify([run.turn, run.cats, run.lost, run.pick, Object.entries(run.tricks).sort()]);
  let asked = 0;
  /** The clubhouse is right, as long as it has heard everything this phone has to say. n: the so-manieth question this answers. */
  function adopt(c, d, n) {
    if (n < asked || waiting() || d.week !== c.id) return; // only the answer to the latest question still holds
    let news = false;
    keep(c, (s) => {
      if (flat(s.run) !== flat(d.run)) {
        news = true;
        s.run = d.run;
        if (d.run.pick || !gone(d.run.lost[s.grid] ?? null)) s.moves = []; // that grid was finished on another device
      }
      s.view = { first: d.first, players: d.players, before: d.before, door: d.door, mine: d.mine };
    });
    store.set('nineDoor', d.door.length ? today() : null);
    // A cat that comes home while a grid is already open joins in, and the numbers you wrote stay.
    if (news && location.hash.slice(1) === c.seat) seat(c, true).catch((e) => toast(e.message));
  }
  const ask = async (c, ...question) => {
    const n = ++asked;
    let d;
    try { d = await api(...question); cut = false; } catch (e) { cut = Boolean(e.offline || e.status >= 500); throw e; }
    adopt(c, d, n);
  };
  /** Your own cats that were sent home and still wait outside. */
  const outside = (s) => s.view?.mine.filter((x) => x.fate === 'home' && !x.back) || [];
  /** Catches up with the clubhouse, and lets in whoever was sent home. That only happens between two grids, and not while there are cards on the table: they depend on who is home. */
  async function catchUp(c) {
    await flushOutbox();
    await ask(c, 'GET', `nine/${c.id}`);
    const s = saved(c);
    const there = outside(s);
    if (!there.length || busy(s) || s.run.pick || waiting()) return;
    await ask(c, 'POST', `cats/${c.id}`, {});
    sfx.meow(there[0].cat);
    toast(`Your ${list(there.map((x) => x.cat))} ${there.length > 1 ? 'are' : 'is'} home again`);
  }
  const syncing = new Map();
  /** One at a time: whoever else wants to know waits for the same answer. */
  const sync = (c) => { if (!syncing.has(c.id)) syncing.set(c.id, catchUp(c).finally(() => syncing.delete(c.id))); return syncing.get(c.id); };
  const post = (c, path, body) => {
    if (c.code) return;
    // Without a club only this week is worth keeping.
    if (!signedIn()) store.set('outbox', store.get('outbox', []).filter((x) => !mail.test(x.path) || x.body.week === c.id));
    const n = ++asked;
    send(path, { ...body, week: c.id, played: today() }).then((d) => {
      adopt(c, d, n);
      redraw?.();
      if (!saved(c).run.pick && outside(saved(c)).length) sync(c).then(() => redraw?.(), () => {});
    }, (e) => { if (e.offline) return; toast(e.message); sync(c).then(() => redraw?.(), () => {}); });
  };
  let redraw = null; // the page that is open, for when the clubhouse has something to say

  // ---- Bits and pieces

  const about = (run, d) => {
    const knows = run.tricks[d] || [];
    if (!run.cats[d]) return `The ${d} has run away.`;
    const many = run.cats[d] > 1;
    return `${many ? `You have ${cats(run.cats[d])} called ${d}. ` : ''}${knows.length ? knows.map((t) => `${TRICK[t][0]}: ${TRICK[t][1](d)}`).join(' ') : many ? "They don't know a trick yet." : `The ${d} is at home. It doesn't know a trick yet.`}`;
  };
  /** Everybody you look after: who is home, who is gone, and what they know. */
  const litter = (c, run, tell) => h(`div.litter${c.start === 6 ? '.six' : ''}`, { role: 'group', 'aria-label': 'Your cats' }, Array.from({ length: c.start }, (_, i) => i + 1).map((d) => {
    const n = run.cats[d];
    const knows = run.tricks[d] || [];
    return h('button', { type: 'button', 'aria-label': `${d}, ${n > 1 ? `${NUMBER[n].toLowerCase()} at home` : n ? 'at home' : 'ran away'}${knows.length ? `, knows ${names(knows)}` : ''}`, onclick: () => tell(d) },
      cat(d, 44, n ? 'big' : 'gone'), n > 1 && h('b.two', {}, `×${n}`), knows.length > 0 && h('span.knows', {}, knows.slice(0, 3).map((t) => badge(t, 17))));
  }));
  const strip = (c, s) => {
    const now = c.code ? s.run.done : c.open - 1;
    return h('ol.strip', { 'aria-label': 'Grids' }, s.run.lost.map((lost, i) => {
      const costs = !c.code && lost === null && i < now && i >= first(c, s);
      const state = lost === null ? (i > now ? 'later' : i === now ? 'now' : 'missed') : lost ? 'some' : 'all';
      const label = `${c.code ? `Grid ${i + 1}` : DAY[i]}: ${lost === null ? (i > now ? 'not open yet' : 'not played yet') : lost ? `${lost} lost` : 'nobody ran away'}`;
      const inside = [c.code ? String(i + 1) : DAY[i][0], h('small', {}, lost === null ? (costs ? `−${MISSED}` : '') : lost ? `−${lost}` : '✓')];
      return h(`li.${state}`, {}, !c.code && lost === null && i <= now && !s.run.pick ? h('button', { type: 'button', 'aria-label': `${label}. Play it`, onclick: act(() => start(c, i)) }, inside) : h('span', { role: 'img', 'aria-label': label }, inside));
    }));
  };

  function teach(then) {
    const row = (pic, title, text) => h('div.legend', {}, pic, h('div', {}, h('b', {}, title), h('p', {}, text)));
    const d = sheet('How to play',
      h('div.stack', {},
        row(cat(4, 56), 'Every number is a cat', "It's a sudoku: each number once in every row, column and box."),
        row(vacuum(56), 'You write, they drive', 'No clock: every vacuum takes one step for each number you write. “in 3” means it gets there with your third one.'),
        row(cat(4, 56, 'gone'), 'Get there first', 'If a vacuum reaches an empty square, the cat that lives there runs away. A wrong number scares it off too.')),
      h('p', {}, 'Two runaways end a grid. After each grid, one of your cats learns a trick. On Monday they are all back.'),
      h('button.btn.hot', { type: 'button', onclick: () => { store.set('taughtNine', true); d.close(); then?.(); } }, then ? 'Start' : 'Got it'));
  }

  /**
   * Sits down at grid i, or at the first one if you've never played. Something may have happened on another phone, or
   * this app may be new here, so the clubhouse gets a moment to say who is really at home.
   */
  let starting = false;
  async function start(c, i) {
    sound.unlock();
    if (starting) return;
    const from = location.hash;
    if (!c.code && signedIn() && navigator.onLine) {
      starting = true;
      await Promise.race([sync(c).catch(() => {}), new Promise((ok) => { setTimeout(ok, 4000); })]);
      starting = false;
    }
    if (location.hash !== from) return;
    const s = saved(c);
    if (i === undefined && (s.run.done || busy(s))) { go(c.page); return; }
    i ??= nextGrid(c, s);
    if (s.run.pick || !gone(s.run.lost[i])) { redraw?.(); return; } // that was done on another phone
    if (busy(s) && s.grid !== i) { toast(`Finish ${c.name(s.grid)} first`); return; }
    if (knocking(s)) { redraw?.(); toast('Open the door first'); return; }
    keep(c, (x) => { x.grid = i; });
    const sit = () => go(c.seat);
    if (store.get('taughtNine')) sit(); else teach(sit);
  }

  // ---- Playing a grid

  let seated = 0;
  async function seat(c, again = false) {
    applyTheme(NINE_THEME);
    const mine = ++seated;
    const s = saved(c);
    const { run } = s;
    const i = c.code ? run.done : s.grid;
    if (!(i >= 0) || i >= c.open || run.lost[i] !== null || run.pick) { go(c.page); return; }
    const still = () => location.hash.slice(1) === c.seat && mine === seated;
    const wait = setTimeout(() => { if (still()) show(h('div.page', { role: 'status' }, h('header.top', {}, h('h1', {}, 'Letting the cats out'), back(c.page)), h('p', {}, 'Hard grids take a few seconds.'))); }, 250);
    let puzzle;
    try { puzzle = await c.puzzle(i); } finally { clearTimeout(wait); }
    if (!still()) return;
    if (c.code && i + 1 < c.days.length) c.puzzle(i + 1).catch(() => {}); // the next one, while you play
    let g = new Grid(puzzle, run);
    if (!s.moves.every((m) => g.play(m))) {
      g = new Grid(puzzle, run);
      keep(c, (x) => { x.moves = []; });
      if (again) toast('Something changed on another phone, so this grid starts again');
    }
    const learning = !store.get('nineGrids', 0); // somebody's very first grid
    if (!again) hush();
    let sel = -1;
    let same = 0;
    let timer;
    const den = new Den(puzzle, { onTap: tap, label: `${c.name(i)}, a sudoku of ${puzzle.n} by ${puzzle.n}` });
    const count = h('b', {}, String(home(g)));
    const say = h('p', { 'aria-live': 'polite' });
    const aloud = h('p.aloud', { 'aria-live': 'polite' }); // what you can see on the board, for whoever can't
    const who = h('button.icon.tool', { type: 'button', 'aria-label': 'Show who fits where', onclick: () => { store.set('nineWho', !store.get('nineWho', false)); paint(); } }, icon('eye'));
    const help = h('button.icon.tool', { type: 'button', 'aria-label': 'Hint. It gives the vacuums one more step', onclick: () => { sound.unlock(); if (g.over) return; const e = g.hint(); if (e) { sel = e[0].c; after(e); } else speak('No more hints for now. Write the pale numbers first.'); } }, icon('hint'));
    const pusses = Array.from({ length: puzzle.n }, (_, k) => h('button.puss', { type: 'button', onclick: () => pick(k + 1) }));
    const tray = h(`div.box${puzzle.n === 9 ? '.big' : ''}`, { role: 'group', 'aria-label': 'Cats' }, pusses);
    const stage = h('div.stage.den-room', {}, h('div.hud', {}, back(c.page), h('div.title', {}, h('b', {}, c.code ?? 'Nine Lives'), h('span', {}, c.name(i))), h('div.count', {}, count, h('span', {}, 'at home'))),
      h('div.floor', {}, den.node), aloud, h('div.say', {}, who, say, help), tray);

    /** What a cat can still do in this grid. */
    const able = (d) => (run.tricks[d] || []).filter((t) => !g.used[t]?.includes(d));
    function paint(hold = []) {
      den.paint(g, { sel, same, who: store.get('nineWho', false), keep: hold });
      const fits = sel >= 0 ? (g.seen[sel] ? 1 << (g.sol[sel] - 1) : g.fits()[sel]) : 0;
      pusses.forEach((b, k) => {
        const d = k + 1;
        const here = g.cats[d] > 0;
        const knows = able(d);
        const key = `${here}/${knows}`;
        const left = g.at.filter((x) => x === d).length < puzzle.n;
        if (b.dataset.key !== key) {
          b.dataset.key = key;
          b.replaceChildren(h('span.up', {}, cat(d, 54, here ? 'big' : 'gone')), ...(here ? knows.slice(0, 2).map((t) => badge(t, 18)) : []));
        }
        b.classList.toggle('down', !left || (sel >= 0 && !(fits & (1 << k))));
        b.classList.toggle('full', !left);
        b.setAttribute('aria-disabled', String(!left || (sel >= 0 && !(fits & (1 << k)))));
        b.classList.toggle('on', same === d);
        b.setAttribute('aria-label', `${d}${here ? '' : ', ran away'}${left ? '' : ', all done'}`);
      });
      who.setAttribute('aria-pressed', String(store.get('nineWho', false)));
      count.textContent = String(home(g));
    }
    const speak = (text) => { say.textContent = text; };
    const inSteps = (due) => (due === 1 ? 'Last chance: write it now.' : due ? `The vacuum gets here ${NTH[due] ? `with your ${NTH[due]} number` : `in ${due} numbers`}.` : 'No vacuum comes by here.');
    function tap(x) {
      sound.unlock();
      if (g.over) return;
      if (g.at[x]) { same = same === g.at[x] ? 0 : g.at[x]; sel = -1; speak(same ? look(same) : ''); } else {
        sel = sel === x ? -1 : x;
        same = 0;
        const dues = g.dues();
        const due = dues[x];
        const red = due !== 1 && dues.includes(1) ? ' But the red one is next!' : '';
        const can = [...'123456789'].filter((_, k) => g.fits()[x] & (1 << k));
        speak(sel < 0 ? '' : g.seen[x] ? `The ${g.sol[x]} lives here. ${red || inSteps(due)}` : can.length === 1 ? `Only the ${can[0]} fits here. ${learning && !g.moves.length ? 'Tap it.' : due === 1 ? 'Now!' : red}`
          : can.length < 4 ? `${list(can, 'or')}. ${due === 1 ? 'Last chance to get it right.' : red || 'Not sure? Look at another square first.'}` : inSteps(due) + red);
      }
      sfx.tick();
      paint();
    }
    const look = (d) => (g.cats[d] && able(d).length ? about({ cats: g.cats, tricks: { [d]: able(d) } }, d) : `Every ${d}, and where the next one could live.`);
    const where = (a, b) => (g.s.row[a] === g.s.row[b] ? 'row' : g.s.col[a] === g.s.col[b] ? 'column' : 'box');
    function pick(d) {
      sound.unlock();
      if (g.over) return;
      if (sel < 0) { same = same === d ? 0 : d; speak(same ? look(same) : ''); sfx.tick(); paint(); return; }
      const at = sel;
      const clash = g.clash(at, d);
      const events = g.write(at, d);
      if (!events) {
        if (clash >= 0) den.shake(clash);
        speak(clash >= 0 ? `This ${where(at, clash)} already has ${a(d)}. That cost you nothing.` : `You know who lives here: the ${g.sol[at]}.`);
        den.shake(at);
        sfx.grumble();
        return;
      }
      sel = -1;
      after(events);
    }

    /** Shows what one number set in motion. */
    function after(events) {
      den.glow(-1);
      keep(c, (x) => { x.moves = g.moves; });
      same = 0;
      // Squares a vacuum reached stay empty until it is really there.
      const slip = events.find((e) => e.t === 'wrong');
      const late = events.filter((e) => ['lost', 'nobody', 'calm', 'mum'].includes(e.t) && e.c !== slip?.c).map((e) => e.c);
      const lesson = events.find((e) => e.t === 'practice'); // it runs off like all the others will, and then comes back
      if (lesson) late.push(lesson.c);
      clearTimeout(timer);
      paint([...late, ...(g.over ? g.rest : [])]);
      const bad = [];
      const lines = [];
      const lived = (e) => (e.c === slip?.c ? `Not the ${slip.d}: the ${g.sol[e.c]} lived there` : `Too late: the ${e.d} lived there`);
      for (const e of events) {
        if (e.t === 'write') { den.pop(e.c); sfx.paw(); }
        if (e.t === 'copy') { den.pop(e.c, 140); lines.push(`Copycat: another ${g.at[e.c]}.`); }
        if (e.t === 'peek') lines.push(`Nosy: that's where ${a(g.sol[e.c])} lives.`);
        if (e.t === 'pounce') lines.push('Pounce! That vacuum is off.');
        if (e.t === 'zoom') lines.push(events.some((x) => x.t === 'drive') ? 'Zoomies! The vacuums only got the extra step from the hint.' : 'Zoomies! The vacuums stay put.');
        if (e.t === 'back') lines.push(`The box is full, and the ${e.d} came back.`);
        if (e.t === 'loaf') lines.push('There is a loaf in the way. That vacuum has to wait.');
        if (e.t === 'hint') lines.push(`${why(e.c)} The vacuums get one extra step.`);
        if (e.t === 'wrong') den.shake(e.c);
        if (e.t === 'calm') lines.push(e.by !== e.c ? `The ${g.at[e.by]} kept the ${e.d} calm.` : events.some((x) => x.t === 'broke' && x.c === e.c) ? `The ${e.d} didn't even blink, and the vacuum broke down.` : e.d === g.sol[e.c] ? `Not the ${slip.d}: the ${e.d} lives there, but it didn't even blink.` : `The ${e.d} doesn't live there, but it didn't even blink.`);
        if (e.t === 'practice') bad.push(`${lived(e)}. This one comes back, the next one won't.`);
        if (e.t === 'nobody') bad.push(`${e.c === slip?.c ? lived(e) : `That was the ${e.d}'s square`}, but it ran away before.`);
        if (e.t === 'mum') bad.push(`${lived(e)}. The ${e.by} brought ${e.d === g.sol[e.c] ? 'it' : `the ${e.d}`} back.`);
        if (e.t === 'lost') { bad.push(e.d === g.sol[e.c] ? `${lived(e)}, and it ran away.` : `The ${e.d} doesn't live there, and now it has run away.`); }
        if (e.t === 'lost' || e.t === 'practice') setTimeout(() => { den.flee(e.c, e.d); sfx.meow(e.d); buzz(60); }, late.includes(e.c) ? 260 : 60);
      }
      if (events.some((e) => e.t === 'drive')) sfx.whirr();
      const put = events.find((e) => e.t === 'write');
      aloud.textContent = put ? den.taps[put.c].getAttribute('aria-label') : '';
      const next = g.over ? [] : g.dues().filter((x) => x === 1);
      const news = [...new Set([...bad, ...lines])].slice(0, 2); // there is only room for so much
      speak(news.length ? news.join(' ') : next.length ? (next.length > 1 ? `${NUMBER[next.length]} squares are next. You can only save one.` : 'Your next number has to go in the red square.')
        : learning && g.moves.length === 1 ? 'You wrote one number, so every “in” went down by one. Lowest “in” first!' : '');
      timer = setTimeout(() => {
        paint([...(g.over ? g.rest : []), ...(lesson ? [lesson.c] : [])]);
        if (lesson) timer = setTimeout(() => { paint(); den.pop(lesson.c); }, 1000);
        if (g.over) finish();
      }, late.length ? 270 : g.over ? 300 : 0);
    }
    /** How anybody could have worked out this square. */
    function why(x) {
      const d = g.sol[x];
      const { s: at, n } = g;
      const open = (y) => !g.at[y] && !g.at.some((v, z) => v === d && related(at, y, z));
      const unit = [['row', at.units[at.row[x]]], ['column', at.units[n + at.col[x]]], ['box', at.units[2 * n + at.box[x]]]].find(([, u]) => u.every((y) => y === x || !open(y)));
      const m = g.fits()[x];
      return unit ? `The ${d} fits nowhere else in this ${unit[0]}.` : m & (m - 1) ? `The ${d} lives here.` : `Only the ${d} fits here.`;
    }

    function finish() {
      const next = afterGrid(run, i, g, c.seed, c.days);
      const { moves } = g;
      keep(c, (x) => { x.run = next; x.moves = []; if (c.code) (x.log ??= [])[i] = { moves }; });
      store.set('nineGrids', store.get('nineGrids', 0) + 1);
      if (!c.code) {
        if (!store.get('nineSince')) store.set('nineSince', today());
        store.set('nineDays', [...new Set([...store.get('nineDays', []), today()])].slice(-60));
        post(c, `nine/${addDays(c.id, i)}`, { moves });
      } else if (over(next)) flushRuns().catch(() => {});
      const pace = Math.min(45, 700 / (g.rest.length || 1));
      g.rest.forEach((x, k) => setTimeout(() => { den.paint(g, { keep: g.rest.slice(k + 1) }); den.pop(x); }, pace * k));
      sfx.cup(!g.lost);
      setTimeout(() => {
        if (!stage.isConnected) return;
        const ran = g.gone;
        const left = home(next);
        const came = next.cats.flatMap((k, d) => (k > g.cats[d] ? [d] : []));
        const others = came.length ? `It got quiet, so a new ${came.join(' and a new ')} moved in. Now ${cats(left)} are at home.` : `${cats(left, true)} ${left === 1 ? 'is' : 'are'} at home.`;
        const v = h('div.verdict', { role: 'dialog', 'aria-labelledby': 'how', 'aria-describedby': 'why' }, h('h2', { id: 'how' }, ran.length ? (ran.length === 1 ? `The ${ran[0]} ran away` : 'Two cats ran away') : 'Nobody ran away'),
          h('p', { id: 'why' }, `${ran.length > 1 ? `${ran[0] === ran[1] ? `Both called ${ran[0]}` : `The ${ran.join(' and the ')}`}. The others went into hiding, and that's the end of this grid. ` : g.rest.length ? "The vacuums can't reach any more cats, so the rest filled itself in. " : ''}${others}`),
          h('button.btn', { type: 'button', onclick: () => go(c.page) }, ended(c, saved(c)) ? 'See how it ended' : next.pick ? 'Pick a trick' : 'Carry on'));
        stage.append(v);
        v.querySelector('button').focus({ preventScroll: true });
      }, 650 + pace * g.rest.length);
    }

    /** Where to begin, for somebody who has never done this: a square with room for a single cat, and a red one if there is one. */
    function easy() {
      const due = g.dues();
      return g.fits().flatMap((m, x) => (m && !(m & (m - 1)) ? [x] : [])).reduce((x, y) => (x < 0 || (due[y] || 99) < (due[x] || 99) ? y : x), -1);
    }

    show(stage);
    own({ destroy() { clearTimeout(timer); } });
    arrows(den.node, den.taps, puzzle.n);
    stage.addEventListener('keydown', (e) => { if (e.key >= '1' && e.key <= String(puzzle.n)) { const x = den.taps.indexOf(document.activeElement); if (x >= 0 && !g.at[x]) sel = x; pick(Number(e.key)); } });
    paint(g.over ? g.rest : []);
    if (g.over) { finish(); return; } // the page was closed right after the last number
    const here = learning && !g.moves.length ? easy() : -1;
    den.glow(here);
    speak(here >= 0 ? 'Tap the glowing square. Only one cat fits in there.' : `${g.early.length && !g.moves.length ? 'The early bird is already there. ' : ''}${g.vacs.some((v) => v.speed > 1 && !v.off) ? 'The vacuum with the bolt takes two squares at a time.' : 'Start with the lowest “in”.'}`);
  }

  // ---- The page of a run

  async function page(c) {
    applyTheme(NINE_THEME);
    const body = h('div.stack', { style: { gap: '26px' } });
    const said = h('p', { 'aria-live': 'polite' });
    let asked = false; // about a cat
    const draw = () => {
      const s = saved(c);
      const { run } = s;
      const knock = knocking(s);
      const end = ended(c, s);
      if (!asked) said.textContent = run.done ? `${cats(home(run), true)} at home. Tap one to see what it knows.` : `${cats(c.start, true)}, all at home. Keep as many as you can.`;
      body.replaceChildren(...[
        h('section.stack', {}, strip(c, s), litter(c, run, (d) => { asked = true; said.textContent = about(saved(c).run, d); if (run.cats[d]) sfx.meow(d); else sfx.tick(); }), said),
        knock && doors(c, s), end && ending(c, s), run.pick ? choose(c, run) : !end && !knock && upNext(c, s),
        !knock && !c.code && doors(c, s), !c.code && standings(c, s), c.code && board(c),
        h('section.stack', {}, h('button.text', { type: 'button', onclick: () => teach() }, 'How to play'), !c.code && h('button.btn.line', { type: 'button', onclick: () => go('free/nine') }, 'Free play')),
      ].filter(Boolean));
    };
    const s = saved(c);
    const left = DAYS - c.open;
    show(h('div.page.nine', {}, h('header.top', {}, h('div', {}, h('h1', {}, 'Nine Lives'), h('p', {}, c.code ? `${c.code}. Five grids in one go.` : `Week ${nineNumber(c.id)}. ${left > 1 ? `${NUMBER[left]} more days to go.` : left ? 'One more day to go.' : 'The last day.'}`)), back(c.code ? 'free/nine' : '')), body), tabs(c.code ? 'free' : 'today'));
    draw();
    redraw = () => { if (body.isConnected) draw(); };
    if (!c.code && signedIn()) try { await sync(c); redraw?.(); } catch (e) { redraw?.(); if (!s.view && body.isConnected && !e.offline) toast(e.message); }
  }

  function upNext(c, s) {
    const { run } = s;
    const i = nextGrid(c, s);
    if (i < 0) return h('section.stack', {}, h('p', {}, h('b', {}, 'Done for today.'), ` ${c.name(c.open)} opens at midnight.`), h('button.btn.line', { type: 'button', onclick: share(c) }, 'Share'));
    const now = c.open - 1;
    const size = PLANS[c.days[i]].n === 6 ? 'A small one, six by six.' : 'A big one, nine by nine.';
    if (c.code || busy(s)) return h('section.stack', {}, h('button.btn.hot', { type: 'button', onclick: act(() => start(c, i)) }, busy(s) ? (c.code ? 'Carry on' : `Carry on with ${c.name(i)}`) : `Start ${i ? `grid ${i + 1}` : ''}`), h('p', {}, busy(s) ? 'Every number you wrote is saved.' : size));
    const older = run.lost.filter((x, k) => x === null && k <= now && k !== i).length;
    const costs = missed(c, s);
    const text = isNew(c, s) && i !== now ? [`That's ${c.name(i)}, six by six. Feeling brave? Tap ${DAY[now]} up there for today's big one.`]
      : [size, costs > 0 && `Every day you missed counts as ${MISSED === 2 ? 'two' : MISSED} cats gone, until you play its grid.`, older > 0 && (costs ? 'Tap a day to play that one.' : 'Older grids are extra: tap a day to play one. Skipping them costs nothing, and each one teaches a cat a trick.')];
    return h('section.stack', {}, h('button.btn.hot', { type: 'button', onclick: act(() => start(c, i)) }, i === now ? "Play today's grid" : isNew(c, s) ? 'Start with a small one' : `Play ${c.name(i)}`), h('p', {}, text.filter(Boolean).join(' ')));
  }

  function choose(c, run) {
    return h('section.stack', {}, h('div', {}, h('h2', {}, 'Pick a trick'), h('p', {}, 'It works by itself, for as long as that cat is at home.')), offers(run, c.seed, c.days).map(({ trick, cat: d }, k) => h('button.trick', { type: 'button', onclick: () => {
      sound.unlock();
      const s = saved(c);
      const next = afterPick(s.run, c.seed, k, c.days);
      if (!next) return;
      keep(c, (x) => { x.run = next; if (c.code) x.log[next.done - 1].pick = k; });
      post(c, `trick/${c.id}`, { pick: k });
      sfx.star();
      toast(`Your ${d} knows ${TRICK[trick][0]} now`);
      redraw();
      scrollTo({ top: 0, behavior: 'smooth' });
    } }, cat(d, 66), h('span', {}, h('b', {}, TRICK[trick][0]), TRICK[trick][1](d)), badge(trick, 26))));
  }

  // ---- Runaways

  const decide = (c, stray, keeping) => act(async () => {
    await flushOutbox();
    try {
      if (waiting()) { cut = true; throw Object.assign(new Error("Can't reach the clubhouse. Check your connection."), { offline: true }); }
      await ask(c, 'POST', `door/${stray.id}`, { keep: keeping });
      if (saved(c).view.door.some((x) => x.id === stray.id)) await sync(c).catch(() => {}); // another answer came in between
    } catch (e) { if (!e.offline) await sync(c).catch(() => {}); redraw?.(); throw e; }
    sfx.meow(stray.cat);
    toast(keeping ? `The ${stray.cat} lives with you now` : `The ${stray.cat} is on its way to ${stray.name}`);
    redraw?.();
  });
  function doors(c, s) {
    const { door = [], mine = [] } = s.view || {};
    if (!door.length && !mine.length) return null;
    const cards = door.map((stray) => {
      const [trick, does] = TRICK[strayTrick(stray, c.seed)];
      const choice = (label, line, keeping, text) => [h(`button.btn.small${line ? '.line' : ''}`, { type: 'button', onclick: decide(c, stray, keeping) }, label), h('p', {}, text)];
      const { cat: pupil } = thanked(s.run, stray, c.seed);
      const full = home(s.run) >= ROOM;
      return h('div.door', {}, cat(stray.cat, 88), h('div.stack', {}, h('p', {}, h('b', {}, `${stray.name}'s ${stray.cat} ran away`), ` and turned up here.${full ? " Your house is full, so it can't stay." : ''} ${stray.name} will hear what you decide.`),
        busy(s) ? h('p', {}, 'Finish your grid first, then open the door.') : s.run.pick ? h('p', {}, 'Pick a trick first, then open the door.') : [
          !full && choice('Keep it', false, true, `You'll have ${cats(home(s.run) + 1)}. Its trick stays a secret.`),
          choice('Send it home', !full, false, pupil ? `First it teaches your ${pupil} ${trick}: ${does(pupil)}` : `${stray.name} has it back for the next grid.`)]));
    });
    const word = (x) => {
      const its = `your ${x.cat}`;
      if (!x.name) return `Your ${x.cat} is still out there. The next friend to finish ${DAY[dayOfWeek(x.day)]}'s grid will find it.`;
      if (x.fate === 'kept') return `${x.name} kept ${its}.`;
      if (!x.fate) return `Your ${x.cat} is at ${x.name}'s door.`;
      return `${x.alone ? `Nobody opened the door, so ${its} walked home.` : `${x.name} sent ${its} home.`} ${x.back ? `It knows ${TRICK[strayTrick(x, c.seed)][0]}.` : s.run.pick ? 'It comes in once you have picked a trick.' : busy(s) ? 'It comes in after this grid.' : 'It comes in before your next grid.'}`;
    };
    return h('section.stack', {}, h('h2', {}, cards.length ? 'At your door' : 'Your runaways'), cards, mine.length > 0 && h('ul.list', {}, mine.map((x) => h('li', {}, cat(x.cat, 34, x.fate === 'home' ? 'big' : 'gone'), h('div.who', {}, word(x))))));
  }

  const regular = (p) => Number(p.first === 0 && p.n > 0); // there from Monday, and still in it
  const mark = (x) => (x === null ? '·' : x ? `−${x}` : '✓');
  function standings(c, s) {
    if (!signedIn()) return online && h('section', {}, h('div.empty.stack', {}, h('h2', {}, 'Better with friends'), h('p', {}, "In a club, a cat that runs away can turn up at a friend's door. They keep it or send it home."), h('button.btn.line', { type: 'button', onclick: () => go('club') }, 'Join or start a club')));
    if (!s.view) return null;
    const { players, before } = s.view;
    const id = me().id;
    const mine = (which) => s.view.mine.filter(which).length;
    const today0 = c.open - 1;
    const hide = gone(s.run.lost[today0]); // how the others did today is a secret until you have played
    const all = [...players.filter((p) => p.id !== id), { ...me(), first: first(c, s), lost: s.run.lost, home: home(s.run) + mine((x) => x.fate === 'home' && !x.back), away: mine((x) => x.name && !x.fate) }].map((p) => {
      const out = p.lost.slice(p.first, c.open - 1).filter(gone).length;
      const secret = hide && p.id !== id && !gone(p.lost[today0]);
      // Whoever still sits at a door when the week ends counts as home.
      return { ...p, out, secret, n: Math.max(0, p.home + (secret ? p.lost[today0] : 0) + (c.open === DAYS ? p.away : 0) - MISSED * out), done: p.lost.filter((x) => x !== null).length, sum: p.lost.reduce((a, b) => a + (b || 0), 0) };
    }).sort((a, b) => regular(b) - regular(a) || b.n - a.n || b.done - a.done || a.sum - b.sum);
    const late = all.filter((p) => !regular(p) && p.first > 0 && p.done).map((p) => (p.id === id ? 'You' : p.name));
    const best = before.filter((p) => p.place === 1);
    const top = best[0]?.home ?? 0;
    const own = before.find((p) => p.id === id);
    return h('section', {}, h('div.head', {}, h('h2', {}, me().club.name), h('span', {}, 'Cats')),
      h('ul.list', {}, all.map((p, i) => h(p.id === id ? 'li.me' : 'li', {}, face(p.color, 34, i ? 'ok' : 'happy'), h('div.who', {}, h('b', {}, p.name + (p.id === id ? ' (you)' : '')), h('small.marks', { 'aria-label': `${p.done} of ${DAYS} grids played` }, p.lost.slice(0, c.open).map((x, k) => p.secret && k === today0 ? h('i', { 'aria-label': 'finished' }, '?') : h(x === null ? 'i.none' : x ? 'i.some' : 'i', {}, k < p.first && x === null ? '' : mark(x))))), h('span.num', {}, String(p.n))))),
      all.some((p) => p.secret) && h('p', { style: { 'margin-top': '10px' } }, "Play today's grid to see how the others did."),
      all.some((p) => p.out) && h('p', { style: { 'margin-top': '10px' } }, 'A missed day counts as two cats gone, until its grid is played.'),
      late.length > 0 && all.some(regular) && h('p', { style: { 'margin-top': '10px' } }, `${list(late)} joined halfway. From Monday on, everybody can win.`),
      top > 0 && h('p', { style: { 'margin-top': '10px' } }, h('b', {}, `Last week went to ${list(best.map((p) => (p.id === id ? 'you' : p.name)))}, with ${cats(top)}.`), own && own.home < top ? ` You had ${own.home ? NUMBER[own.home]?.toLowerCase() ?? own.home : 'none'}.` : ''));
  }

  // ---- The end of a run

  const share = (c) => act(async () => {
    const s = saved(c);
    const { run } = s;
    const what = c.code ? `Nine Lives ${c.code}` : `Nine Lives, week ${nineNumber(c.id)}`;
    const paws = run.lost.slice(0, c.open).map((n) => (n === null ? '⬜' : ['😺', '🙀', '💨'][n])).join('');
    const text = !run.done ? `Try ${what}` : `${what}: ${cats(home(run))} ${ended(c, s) ? 'made it' : 'still at home'} ${paws}`;
    const url = c.code ? `${BASE}#${c.page}` : inviteUrl();
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Copied. Paste it to your friends.'); }
  });
  function ending(c, s) {
    const n = home(s.run);
    return h('section.stack', {}, h('div', {}, h('h2', {}, n ? `${cats(n, true)} made it` : 'Nobody made it'), h('p', {}, c.code ? (n >= c.start ? 'Every single one. Show-off.' : 'Same code, same grids: dare somebody else.') : 'That was the last grid. On Monday everybody is home again, and it starts over.'),
      !over(s.run) && h('p', {}, 'Tap a day up there if you want to play an older grid. That costs nothing, unless a cat runs away.')),
      h('button.btn.hot', { type: 'button', onclick: share(c) }, 'Share'), c.code && h('button.btn.line', { type: 'button', onclick: () => go(`nine/${encodeURIComponent(surprise(runCode(c.code).tier))}`) }, 'New run'), !c.code && nudgeInstall('when a cat turns up at your door'));
  }

  // ---- Free play

  /** Finished runs that the clubhouse hasn't heard of. */
  async function flushRuns() {
    if (!signedIn()) return;
    for (const code of store.get('nineCodes', [])) {
      const s = store.get(`nine.${code}`);
      if (!s || s.sent || !over(s.run)) continue;
      try { await api('POST', `nines/${encodeURIComponent(code)}`, { grids: s.grids, log: s.log }); } catch (e) { if (e.offline || e.status === 401 || e.status >= 500) return; }
      store.set(`nine.${code}`, { ...store.get(`nine.${code}`), sent: true });
    }
  }
  const board = (c) => leaderboard('Leaderboard', async (scope) => {
    await flushRuns();
    const { runs } = await api('GET', `nines/${encodeURIComponent(c.code)}?scope=${scope}`);
    return runs.map((r) => ({ ...r, score: r.home, ticks: r.lost }));
  }, { num: (p) => p.home, note: (p) => (p.lost ? `Lost ${cats(p.lost)} on the way` : 'Never lost a cat') });
  let queued = {};
  function surprise(tier) {
    const code = queued[tier] || randomCode(tier);
    queued = { ...queued, [tier]: randomCode(tier) };
    recipeOf(`NINE:${queued[tier]}/0`).catch(() => {});
    return code;
  }
  function open(code) {
    const all = [code, ...store.get('nineCodes', []).filter((x) => x !== code)];
    all.slice(12).forEach((x) => store.del(`nine.${x}`));
    store.set('nineCodes', all.slice(0, 12));
    return page(sitting(code));
  }

  const now = () => { const c = week(); const s = saved(c); return { c, s, run: s.run, at: c.open - 1 }; };
  return {
    id: 'nine', name: 'Nine Lives', short: 'Cats', start: 'Play', more: 'Your cats',
    code: runCode, surprise, flush: () => Promise.all([flushOutbox(), flushRuns()]),
    ready: () => nineNumber(today()) >= 1,
    done: () => { const { run, at } = now(); return run.lost[at] !== null && !run.pick; },
    begun: () => busy(now().s),
    play: () => { const { c, s, run } = now(); return run.done || busy(s) || store.get('taughtNine') ? go(c.page) : start(c); },
    line: () => { const { c, s, run, at } = now(); return busy(s) ? `You're in the middle of ${c.name(s.grid)}.` : run.done ? `${cats(home(run), true)} at home. Today's grid is a ${PLANS[at].n === 6 ? 'small' : 'big'} one.` : 'A sudoku where every number is a cat. Mind the vacuum.'; },
    finished: () => { const { run } = now(); return `${cats(home(run), true)} at home.${over(run) ? '' : ' Next grid at midnight.'}`; },
    news: () => { const { run } = now(); return run.pick ? { line: 'One of your cats can learn a trick.', label: 'Pick a trick', go: () => go('nine') } : store.get('nineDoor') === today() && { line: "Somebody's cat is at your door.", label: 'Open the door', go: () => go('nine') }; },
    /** again: draws the card once more, for when this phone has to catch up with another one first. */
    hear: (d, again) => {
      const { c, s, run, at } = now();
      const was = store.get('nineDoor');
      store.set('nineDoor', d.door ? today() : null);
      if (!s.view || (run.lost[at] === null && !busy(s) && d.players.find((p) => p.id === me().id)?.nine?.done)) sync(c).then(again, () => {});
      return store.get('nineDoor') !== was;
    },
    counted: (day) => store.get('nineDays', []).includes(day),
    show: mark,
    art: () => [h('div.catbox', {}, cat(7, 70), vacuum(48)), () => {}],
    page: (id, what) => {
      if (id === 'play') return seat(week());
      if (!id) return page(week());
      const code = runCode(id)?.code;
      if (!code) { toast("That code doesn't work"); go('free/nine'); return undefined; }
      return what === 'play' ? seat(sitting(code)) : open(code);
    },
    codes: () => store.get('nineCodes', []).map((code) => { const c = sitting(code); const { run } = saved(c); return { code, done: over(run), n: home(run), at: run.done, share: share(c) }; }),
  };
}
