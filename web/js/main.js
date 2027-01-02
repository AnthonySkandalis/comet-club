import { Sim, courseFor, dayNumber, addDays, isDateKey, playHole, MAX_STROKES } from './engine.js';
import { THEMES, themeFor, applyTheme, drawThumb, drawTrail, drawBodies, drawPaper, COLORS } from './art.js';
import { Play, Race } from './play.js';
import { Builder, blankLevel } from './builder.js';
import { store, api, online, signedIn, dayKey, flushRounds, flushCodes, flushPuzzles, flushOutbox, queueCode } from './store.js';
import { sound, play as sfx } from './sound.js';
import { DIFFICULTIES, parseCode, randomCode, hashCode, SEED_MAX } from './generate.js';
import { EGG_COUNT } from './eggs.js';
import { createRoom, miniBoard } from './room.js';
import { createWords, miniSky } from './words.js';
import { createBump } from './bump.js';
import { createOnce } from './once.js';
import { createMachine } from './machine.js';
import { createNine } from './nine.js';
import { createHorde } from './horde.js';
import { clock, tierOfDay } from './room-engine.js';
import { wordsOfDay } from './word-engine.js';
import { bumpNumber } from './bump-engine.js';
import { onceNumber } from './once-engine.js';
import { isSunday } from './machine-engine.js';
import { h, toast, act, face, sheet, colorPicker } from './ui.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const BASE = location.origin + location.pathname.replace(/index\.html$/, '');
const plain = () => `${location.pathname}${location.hash}`;

let bank;
const banks = {}; // the daily puzzles of the other games
let today = dayKey();
let stage; // whatever currently owns the full-screen canvas
let installEvent;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; });

const icons = {
  flag: '<path d="M6 21V4m0 0c5-3 8 3 13 0v9c-5 3-8-3-13 0"/>', build: '<circle cx="9" cy="14" r="6"/><path d="M18 3v8M14 7h8"/>',
  club: '<circle cx="9" cy="8" r="4"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6M16 4.5a4 4 0 0 1 0 7M18 14.5c2.5.7 4 2.500 4 5.500"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', tick: '<path d="M5 13l5 5 9-11"/>', on: '<path d="M4 9v6h4l5 4V5L8 9zM17 9c1.500 2 1.500 4 0 6"/>', off: '<path d="M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6"/>',
  free: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 9h.01M12 12h.01M9 15h.01M15 15h.01"/>',
  share: '<path d="M12 15V3m0 0L8 7m4-4l4 4M6 11H5v10h14V11h-1"/>', eye: '<path d="M2 12s4-6.500 10-6.500S22 12 22 12s-4 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', hint: '<path d="M9 18h6M10 21h4M8.500 15A6.500 6.500 0 1 1 15.500 15c-.6.6-.5 1.500-.5 3H9c0-1.500.1-2.400-.5-3z"/>', add: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/>',
};
const icon = (n) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[n]}</svg>`; return t.content.firstChild; };
const rel = (n) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`);
const secs = (ticks) => `${(ticks / 120).toFixed(1)}s`;
const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const nice = (key, o = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(key + 'T12:00:00').toLocaleDateString(undefined, o);
const me = () => store.get('me');
const myColor = () => COLORS[me()?.color ?? store.get('color', 0)];
const parOf = (course) => course.reduce((n, l) => n + l.par, 0);

function show(...nodes) {
  stage?.destroy();
  stage = null;
  document.querySelectorAll('dialog').forEach((d) => d.close());
  app.replaceChildren(...nodes);
  scrollTo(0, 0);
}
const tab = (href, label, ic, on) => h('a', { href, 'aria-current': on ? 'page' : null }, icon(ic), label);
const tabs = (on) => h('nav.tabs', { 'aria-label': 'Main' },
  tab('#', 'Today', 'flag', on === 'today'), tab('#free', 'Free play', 'free', on === 'free'), tab('#club', 'Club', 'club', on === 'club'));
const soundButton = () => {
  const b = h('button.icon', { type: 'button', onclick: () => { sound.on = !sound.on; sound.unlock(); draw(); if (sound.on) sfx.tick(); } });
  const draw = () => { b.replaceChildren(icon(sound.on ? 'on' : 'off')); b.setAttribute('aria-label', sound.on ? 'Turn sound off' : 'Turn sound on'); };
  draw();
  return b;
};

// ---- Rounds ----------------------------------------------------------------

/** The official run: { shots: [[...], [...], [...]] }, saved after every stroke. */
const roundFor = (day) => store.get('round.' + day) || { shots: [] };
function resultsFor(day, round = roundFor(day)) {
  return courseFor(bank, day).map((l, i) => (round.shots[i] ? playHole(l, round.shots[i]) : null));
}
const isDone = (day) => { const r = resultsFor(day); return r.length === 3 && r.every(Boolean); };
const playedOn = (d) => Boolean(store.get('round.' + d) && isDone(d)) || [...timed, ...social, nine, horde].some((g) => g.counted(d));
function localStreak() {
  let d = playedOn(today) ? today : addDays(today, -1);
  let n = 0;
  while (n < 400 && playedOn(d)) { n++; d = addDays(d, -1); }
  return n;
}
function trailsOf(level, shots, color) {
  const sim = new Sim(level);
  const out = [];
  for (const s of shots || []) {
    if (!sim.launch(...s)) break;
    let pts = [[sim.x, sim.y]];
    let e;
    while (sim.flying) { e = sim.step(); if (e === 'warp') pts.push(null); if (sim.flying && sim.ticks % 3 === 0) pts.push([sim.x, sim.y]); }
    out.push({ pts, color });
  }
  return { trails: out, star: sim.star };
}

// ---- Leaderboards -----------------------------------------------------------

/** A leaderboard with a club/everyone switch. load(scope) resolves to rows in order: { id, name, color, score, ticks }, or a message. */
function leaderboard(title, load, { empty = 'Nobody yet. The top spot is yours for the taking.', num = (p) => p.score, note = (p) => `${secs(p.ticks)} in flight${p.star ? ', got the star' : ''}` } = {}) {
  const body = h('div');
  const seg = h('div.seg', { role: 'group', 'aria-label': 'Whose scores' });
  const box = h('section.board', {}, h('h2', {}, title), seg, body);
  let scope = store.get('scope', 'club');
  let turn = 0;
  const draw = async () => {
    if (!online || !signedIn()) {
      seg.remove();
      body.replaceChildren(h('div.empty.stack', {}, h('p', {}, online ? 'Join a club to get your name up here.' : 'Leaderboards need the clubhouse, which is not set up yet.'), online && h('button.btn.line', { type: 'button', onclick: welcome }, 'Join or start a club')));
      return;
    }
    seg.replaceChildren(...[['club', 'My club'], ['all', 'Everyone']].map(([k, t]) => h('button', { type: 'button', 'aria-pressed': String(scope === k), onclick: () => { scope = k; store.set('scope', k); draw(); } }, t)));
    const mine = ++turn;
    try {
      const rows = await load(scope);
      if (mine !== turn) return;
      if (typeof rows === 'string') { body.replaceChildren(h('div.empty', { style: { border: '0' } }, rows)); return; }
      let place = 0;
      body.replaceChildren(rows.length ? h('ul.list', {}, rows.map((p, i) => {
        const prev = rows[i - 1];
        if (!prev || prev.score !== p.score || prev.ticks !== p.ticks) place = p.place ?? i + 1;
        return h(p.id === me().id ? 'li.me' : 'li', {}, h('span.place', {}, String(place)), face(p.color, 34, place === 1 ? 'happy' : 'ok'),
          h('div.who', {}, h('b', {}, p.name + (p.id === me().id ? ' (you)' : '')), h('small', {}, note(p))), h('span.num', {}, String(num(p))));
      })) : h('div.empty', { style: { border: '0' } }, empty));
    } catch (e) { if (mine === turn) body.replaceChildren(h('div.empty', { style: { border: '0' } }, e.message)); }
  };
  box.redraw = draw;
  draw();
  return box;
}

/** One day: its three holes, practice, and a leaderboard for the round and for each hole. */
function dayPage(day) {
  const theme = themeFor(day);
  applyTheme(theme);
  const course = courseFor(bank, day);
  const isToday = day === today;
  const locked = isToday && !isDone(day);
  const cache = {};
  let hole = -1;
  const pickers = h('div.seg', { role: 'group', 'aria-label': 'Which leaderboard' });
  const drawPickers = () => pickers.replaceChildren(...['Round', '1', '2', '3'].map((t, i) => h('button', { type: 'button', 'aria-pressed': String(hole === i - 1), 'aria-label': i ? `Hole ${i}` : 'Whole round', onclick: () => { hole = i - 1; drawPickers(); board.redraw(); } }, t)));
  const board = leaderboard('Leaderboard', async (scope) => {
    if (!cache[scope]) { await flushRounds(); cache[scope] = await api('GET', `board/${day}?scope=${scope}`); }
    if (!cache[scope].open) return 'Scores stay secret until you have finished your own run.';
    const rows = cache[scope].players;
    if (hole < 0) return rows;
    return rows.map((p) => ({ ...p, score: p.holes[hole].s, ticks: p.holes[hole].t, star: p.holes[hole].star })).sort((a, b) => a.score - b.score || a.ticks - b.ticks);
  }, { empty: 'Nobody played this one.' });
  drawPickers();
  if (signedIn()) board.firstChild.after(pickers);
  const step = (n, label) => { const d = addDays(day, n); const ok = dayNumber(d) >= 1 && d <= today; return h('button.text', { type: 'button', disabled: !ok, style: ok ? {} : { visibility: 'hidden' }, onclick: () => go(`day/${d}`) }, label); };
  const cs = course.map(() => h('canvas', { 'aria-hidden': 'true' }));
  show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, `Course ${dayNumber(day)}`), h('p', {}, nice(day))), h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: () => go('golf') }, icon('back'))),
    h('div.charts', {}, course.map((l, i) => h('button.chart', { type: 'button', disabled: locked, onclick: () => { sound.unlock(); practice(day, i); } }, cs[i], h('b', {}, l.name), h('span', {}, `Par ${l.par}`)))),
    locked ? h('button.btn.hot', { type: 'button', onclick: () => go('golf') }, 'Play today\u2019s run first')
      : h('div.stack', {}, h('button.btn.line', { type: 'button', onclick: () => { sound.unlock(); practice(day); } }, 'Practice this course'), h('p', {}, 'Practice never changes the leaderboard. Only the run on the day counts.')),
    board, h('div.days', {}, step(-1, 'Day before'), step(1, 'Day after'))), tabs('today'));
  cs.forEach((c, i) => drawThumb(c, course[i], theme, { label: String(i + 1) }));
}

// ---- Today -----------------------------------------------------------------

const backButton = (to) => h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: () => go(to) }, icon('back'));
/** What stands in for a game that only works with friends. */
const needClub = (text) => h('div.stack', {}, h('p', {}, text), online ? h('button.btn.hot', { type: 'button', onclick: welcome }, 'Join or start a club') : h('p', {}, "The clubhouse isn't open yet."));

const kit = {
  show: (...n) => show(...n), go: (x) => go(x), tabs, icon, nice, leaderboard, recipeOf: (k) => holeOf(k), today: () => today, bank: (name) => banks[name], own: (s) => { stage = s; }, swap: (s) => { stage?.destroy(); stage = s; },
  color: () => me()?.color ?? store.get('color', 0), inviteUrl: () => inviteUrl(), BASE, nudgeInstall: (why) => nudgeInstall(why), needClub, back: backButton,
};
const room = createRoom(kit);
const words = createWords(kit);
const timed = [room, words];
const bump = createBump(kit);
const once = createOnce(kit);
const machine = createMachine(kit);
const nine = createNine(kit);
const horde = createHorde(kit);
const social = [machine, bump, once]; // the games made out of what your friends did
/** What the front page needs to know about a game against the clock. */
const entry = (g, short, line, art) => ({
  id: g.id, name: g.name, short, line, art: () => [art(), () => {}], show: clock, start: 'Start the clock',
  ready: () => g.number(today) >= 1, done: () => g.done(today), begun: () => g.begun(today), play: () => g.open(today),
  finished: () => `Solved in ${clock(g.result(today))}`,
});

/**
 * Every game in the suite, in the order they appear. A new game needs an entry here and its own pages. `short` heads
 * its column in the club's table. `news()` may put something more urgent on its card, and `hear()` is told what the
 * clubhouse knows about the day, for games where friends can change yours.
 */
const GAMES = [
  machine, // Sundays only
  horde,
  nine,
  bump,
  once,
  {
    id: 'golf', name: 'Comet Golf', short: 'Golf',
    done: () => isDone(today), begun: () => roundFor(today).shots.length > 0,
    line: () => `Par ${parOf(courseFor(bank, today))}. Three holes round the planets.`,
    finished: () => { const t = resultsFor(today).reduce((n, r) => n + r.score, 0); return `You shot ${t} (${rel(t - parOf(courseFor(bank, today)))})`; },
    play: () => { sound.unlock(); if (store.get('taught')) playDay(today); else teach(() => playDay(today)); }, start: 'Tee off',
    art: () => { const c = h('canvas', { 'aria-hidden': 'true' }); return [c, () => drawThumb(c, courseFor(bank, today)[0], themeFor(today), {})]; },
    show: (v) => String(v),
  },
  entry(room, 'Room', () => `${['An easy', 'A medium', 'A hard'][tierOfDay(today)]} one today. Seat every comet, no touching.`, () => miniBoard(kit.color(), undefined, undefined, 17)),
  entry(words, 'Words', () => `Find the words. The clue: “${wordsOfDay(banks.words, today).clue}”`, () => miniSky(2)),
];

function home() {
  today = dayKey();
  applyTheme(themeFor(today));
  const games = GAMES.filter((g) => !g.ready || g.ready());
  // On your own, the games you can play on your own come first.
  if (!signedIn()) games.sort((a, b) => social.includes(a) - social.includes(b));
  const streak = localStreak();
  const clubBox = h('section'), hint = h('section', { hidden: true });
  const cards = h('section.games');
  const deal = () => {
    const news = new Map(games.map((g) => [g, (signedIn() || g === nine) && g.news?.()]));
    const first = games.find((g) => news.get(g)) || games.find((g) => !g.done());
    const arts = games.map((g) => g.art());
    cards.replaceChildren(...games.map((g, i) => {
      const done = g.done();
      const n = news.get(g);
      return h('article.game', {}, h('button.art', { type: 'button', 'aria-label': `About ${g.name}`, onclick: () => go(g.id) }, arts[i][0]),
        h('div.about', {}, h('h2', {}, g.name), h('p', {}, n ? n.line : done ? g.finished() : g.line()),
          h(`button.btn.small${g === first ? '.hot' : done && !n ? '.line' : ''}`, { type: 'button', onclick: act(() => (n ? n.go() : done ? go(g.id) : g.play())) }, n ? n.label : done ? g.more || 'Results' : g.begun() ? 'Carry on' : g.start)));
    }));
    arts.forEach(([, draw]) => draw());
  };
  show(h('div.page', {},
    h('header.top', {}, h('div', {}, h('h1', {}, 'Comet Club'), h('p', {}, nice(today), streak > 1 ? `. ${streak}-day streak${playedOn(today) ? '' : ' to keep'}.` : '')), soundButton()),
    cards, hint, clubBox), tabs('today'));
  deal();
  keyHint(hint);
  suiteToday(clubBox, today, games, (d) => { if (games.filter((g) => g.hear?.(d, deal)).length) deal(); });
}

/** The club's day at a glance: one column per game. */
async function suiteToday(box, day, games, tell) {
  if (!online) return;
  if (!signedIn()) {
    box.replaceChildren(h('div.empty.stack', {}, h('h2', {}, 'Play with friends'), h('p', {}, 'Join a club to compare scores and race replays.'), h('button.btn.line', { type: 'button', onclick: welcome }, 'Join or start a club')));
    return;
  }
  games = games.filter((g) => g.short);
  const paint = ({ players }) => {
    const played = (p) => games.filter((g) => p[g.id]?.done).length;
    const list = [...players].sort((a, b) => played(b) - played(a));
    const cell = (p, g) => {
      const r = p[g.id] || {};
      return h('td', { 'aria-label': r.done ? (r.result === undefined ? 'Finished' : null) : 'Not played' }, !r.done ? h('i.gap') : r.result === undefined ? icon('tick') : h('span.num', {}, g.show(r.result)));
    };
    // A row for everybody's name and one for their results: there are too many games to put them side by side on a phone.
    const across = String(games.length);
    box.replaceChildren(h('table.card.suite', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'colgroup', colspan: across }, h('h2', {}, me().club.name))), h('tr', {}, games.map((g) => h('th', { scope: 'col' }, g.short)))),
      list.map((p) => {
        const mine = p.id === me().id;
        const n = played(p);
        const nudge = !n && !mine && (p.reachable || p.nudged) && h('button.btn.small.line', { type: 'button', disabled: p.nudged, onclick: async (e) => {
          const b = e.currentTarget; b.disabled = true;
          try { await api('POST', `nudge/${p.id}`, { day }); b.textContent = 'Nudged'; } catch (err) { b.disabled = false; toast(err.message); }
        } }, p.nudged ? 'Nudged' : 'Nudge');
        return h('tbody', {}, h('tr', {}, h('th', { scope: 'rowgroup', colspan: across }, h('div.row', {}, face(p.color, 34, n === games.length ? 'happy' : 'ok'), h('b', {}, p.name + (mine ? ' (you)' : '')), nudge || (!n && h('small', {}, 'Nothing yet'))))),
          n > 0 && h('tr', {}, games.map((g) => cell(p, g))));
      })),
    players.some((p) => games.some((g) => g !== once && p[g.id]?.done && p[g.id].result === undefined)) ? h('p.key', {}, icon('tick'), ' Finished. Play it yourself to see how they did.') : '',
    players.length < 2 ? h('div.stack', { style: { 'margin-top': '14px' } }, h('p', {}, "It's quiet in here."), h('button.btn.line', { type: 'button', onclick: act(invite) }, 'Invite friends')) : '');
  };
  const cached = store.get('suite.' + day);
  if (cached) paint(cached);
  try {
    await Promise.all([flushRounds(), flushPuzzles(), flushOutbox()]);
    const d = await api('GET', `suite/${day}`);
    store.set('suite.' + day, d);
    if (box.isConnected) { paint(d); tell?.(d); }
  } catch (e) {
    if (e.status === 401) return suiteToday(box, day, games, tell);
    if (!cached && box.isConnected) box.replaceChildren(h('div.empty', {}, e.message));
  }
}

// ---- Comet Golf --------------------------------------------------------------

function golfHub() {
  today = dayKey();
  const theme = themeFor(today);
  applyTheme(theme);
  const course = courseFor(bank, today);
  const results = resultsFor(today);
  const done = results.every(Boolean);
  const next = results.findIndex((r) => !r);
  const begun = roundFor(today).shots.length > 0;
  const total = results.reduce((n, r) => n + (r?.score || 0), 0);
  const clubBox = h('section');

  const thumbs = course.map((l, i) => {
    const c = h('canvas', { 'aria-hidden': 'true' });
    const r = results[i];
    return { c, l, i, el: h('div.chart', {}, h('div.pic', {}, c, r && h('div.got', { 'aria-label': `Scored ${r.score}` }, String(r.score))), h('b', {}, l.name), h('span', {}, `Par ${l.par}`)) };
  });

  show(h('div.page', {},
    h('header.top', {}, h('div', {}, h('h1', {}, 'Comet Golf'), h('p', {}, `Course No. ${dayNumber(today)}, ${nice(today)}`)), backButton('')),
    h('section.stack', {}, h('div.charts', {}, thumbs.map((t) => t.el))),
    h('section.stack', {},
      done
        ? [h('button.btn', { type: 'button', onclick: () => scorecard(today) }, `You shot ${total} (${rel(total - parOf(course))})`),
          signedIn() && h('button.btn.line', { type: 'button', onclick: () => { location.hash = '#race'; } }, 'Watch the race'),
          h('button.btn.line', { type: 'button', onclick: () => go(`day/${today}`) }, 'Leaderboards')]
        : h('button.btn.hot', { type: 'button', onclick: () => { sound.unlock(); if (store.get('taught')) playDay(today); else teach(() => playDay(today)); } }, begun ? `Carry on to hole ${next + 1}` : 'Tee off'),
      !done && h('p', {}, begun ? 'Your shots so far are saved.' : `One run a day, and it counts. Par is ${parOf(course)}.`),
      h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: () => go('free/golf') }, 'Free play'), h('button.btn.line', { type: 'button', onclick: () => go('holes') }, 'Build a hole')),
      h('button.text', { type: 'button', onclick: () => teach() }, 'How to play')),
    clubBox,
    pastCourses()), tabs('today'));
  thumbs.forEach(({ c, l, i }) => {
    const t = results[i] ? trailsOf(l, roundFor(today).shots[i], theme.ink) : {};
    drawThumb(c, l, theme, { label: String(i + 1), trails: t.trails, star: t.star });
  });
  clubToday(clubBox, today);
}

function pastCourses() {
  const n = Math.min(20, dayNumber(today) - 1);
  if (n < 1) return null;
  return h('section', {}, h('h2', {}, 'Past courses'), h('p', {}, 'See who won, or practice as much as you like.'),
    h('div.past', {}, Array.from({ length: n }, (_, i) => {
      const d = addDays(today, -1 - i);
      const t = themeFor(d);
      return h('button', { type: 'button', style: { background: t.bg, color: t.ink, 'border-color': t.ink }, 'aria-label': `Course ${dayNumber(d)}`, onclick: () => go(`day/${d}`) },
        String(dayNumber(d)), h('small', {}, nice(d, { day: 'numeric', month: 'short' })));
    })));
}

async function clubToday(box, day) {
  if (!online) return;
  if (!signedIn()) {
    box.replaceChildren(h('div.empty.stack', {}, h('h2', {}, 'Play with friends'), h('p', {}, 'Join a club to compare scores and race replays.'), h('button.btn.line', { type: 'button', onclick: welcome }, 'Join or start a club')));
    return;
  }
  const paint = (d) => {
    const out = d.players.filter((p) => p.done).length;
    const list = [...d.players].sort((a, b) => b.done - a.done);
    box.replaceChildren(
      h('div.head', {}, h('h2', {}, me().club.name), h('span', {}, `${out} of ${d.players.length} in`)),
      h('ul.list', {}, list.map((p) => {
        const mine = p.id === me().id;
        return h('li', {}, face(p.color, 34, p.done ? 'happy' : 'ok'),
          h('div.who', {}, h('b', {}, p.name + (mine ? ' (you)' : '')), h('small', {}, !p.done ? 'Still to play' : d.open ? `${secs(p.ticks)} in flight` : 'Finished. Play to see the score.')),
          p.done && d.open ? h('span.num', {}, String(p.score)) : null);
      })));
  };
  const cached = store.get('club.' + day);
  if (cached) paint(cached);
  try {
    await flushRounds();
    const d = await api('GET', `day/${day}`);
    store.set('club.' + day, d);
    if (box.isConnected) paint(d);
  } catch (e) {
    if (e.status === 401) return clubToday(box, day);
    if (!cached && box.isConnected) box.replaceChildren(h('div.empty', {}, e.message));
  }
}

function teach(then) {
  const demo = (w, fn) => { const c = h('canvas', { width: 174, height: 174, 'aria-hidden': 'true' }); const g = c.getContext('2d'); g.scale(3, 3); g.translate(29 - w[0], 29 - w[1]); fn(g); return c; };
  const t = themeFor(today);
  const lv = (b, x = {}) => ({ bodies: [{ k: 'planet', x: -500, y: 0, r: 10 }, ...b], tee: [0, -1], cup: [-500, -500], star: null, ...x });
  const row = (pic, title, text) => h('div.legend', {}, pic, h('div', {}, h('b', {}, title), h('p', {}, text)));
  const d = sheet('How to play',
    h('p', {}, 'Pull back anywhere on the screen and let go. Your comet flies the other way, and everything on the chart bends its path.'),
    h('div.stack', {},
      row(demo([-500, -508], (g) => drawBodies(g, lv([], { cup: [-500, -500] }), null, t, 3, { time: 1 })), 'The black hole', 'Get in it, in as few strokes as you can.'),
      row(demo([50, 50], (g) => drawBodies(g, lv([{ k: 'planet', x: 50, y: 50, r: 17, g: 150 }]), null, t, 3)), 'Planets', 'They pull you in. Land on one and play your next shot from there.'),
      row(demo([50, 50], (g) => drawBodies(g, lv([], { star: [50, 50] }), null, t, 3)), 'The star', 'Fly through it on your way for one stroke off.'),
      row(demo([50, 50], (g) => drawBodies(g, lv([{ k: 'sun', x: 50, y: 50, r: 14, g: 0 }]), null, t, 3, { time: 1 })), 'Suns', 'They burn you up. You go back, and the stroke still counts.'),
      row(demo([50, 50], (g) => drawBodies(g, lv([{ k: 'bumper', x: 50, y: 50, r: 16 }]), null, t, 3)), 'Bumpers', 'Bounce off them.'),
      row(demo([50, 50], (g) => drawBodies(g, lv([{ k: 'worm', x: 50, y: 50, x2: 900, y2: 50, r: 14 }]), null, t, 3)), 'Wormholes', 'In one, out of the other, same speed.')),
    h('p', {}, `Fly off the chart and you lose the stroke. After ${MAX_STROKES} strokes you pick up and score ${MAX_STROKES + 1}. Ties go to whoever spent less time in flight.`),
    h('button.btn.hot', { type: 'button', onclick: () => { store.set('taught', true); d.close(); then?.(); } }, then ? 'Got it, tee off' : 'Got it'));
}

// ---- Playing ---------------------------------------------------------------

/** One hole on screen. opts: { name, sub, label, theme, shots, onShot, onBack, verdict(sim, shots) -> nodes } */
function playScreen(level, opts) {
  const canvas = h('canvas', { 'aria-label': `${opts.name}. Drag back and release to launch. With a keyboard, use the arrow keys and space.`, role: 'img' });
  const strokes = h('b', {}, '0');
  const star = h('span', {}, 'strokes');
  const hint = h('p.hint', {}, opts.shots?.length ? '' : 'Pull back anywhere, then let go');
  const box = h('div.stage', {}, canvas,
    h('div.hud', {}, h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: opts.onBack }, icon('back')),
      h('div.title', {}, h('b', {}, opts.name), h('span', {}, opts.sub)), h('div.count', { 'aria-live': 'polite' }, strokes, star)), hint);
  show(box);
  applyTheme(opts.theme);
  stage = new Play(canvas, level, opts.theme, {
    color: myColor(), label: opts.label, shots: opts.shots, say: toast,
    onState: (s) => { strokes.textContent = s.strokes; star.textContent = s.star ? 'star: −1' : s.strokes === 1 ? 'stroke' : 'strokes'; if (s.flying) hint.textContent = s.strokes === 1 ? 'Hold a finger down to speed up' : ''; else if (s.strokes) hint.textContent = ''; },
    onShot: (shots) => opts.onShot?.(shots),
    onDone: (sim, shots) => { hint.remove(); const v = h('div.verdict', { role: 'dialog', 'aria-label': 'Hole finished' }, opts.verdict(sim, shots)); box.append(v); v.querySelector('button')?.focus({ preventScroll: true }); },
  });
  if (location.hash.includes('debug')) window.__stage = stage;
}

function verdictText(sim, par) {
  if (!sim.holed) return ['Picked up', `Ten strokes is the limit. That's ${MAX_STROKES + 1} on the card.`];
  const d = sim.score - par;
  const word = sim.strokes === 1 ? 'Hole in one!' : d <= -3 ? 'Outrageous' : d === -2 ? 'Eagle' : d === -1 ? 'Birdie' : d === 0 ? 'Par' : d === 1 ? 'Bogey' : d === 2 ? 'Double bogey' : 'Eventually!';
  return [word, `${count(sim.strokes, 'stroke')}${sim.star ? ', minus one for the star' : ''}. ${secs(sim.ticks)} in flight.`];
}

function playDay(day) {
  const course = courseFor(bank, day);
  const round = roundFor(day);
  const i = resultsFor(day, round).findIndex((r) => !r);
  if (i < 0) { scorecard(day); return; }
  const l = course[i];
  playScreen(l, {
    name: l.name, sub: `Hole ${i + 1} of 3, par ${l.par}`, label: String(i + 1), theme: themeFor(day), shots: round.shots[i],
    onBack: () => go('golf'),
    onShot: (shots) => { round.shots[i] = shots; store.set('round.' + day, round); },
    verdict: (sim) => {
      const [word, text] = verdictText(sim, l.par);
      if (i === 2) { store.set('queue', { ...store.get('queue', {}), [day]: round.shots }); flushRounds(); }
      return [h('h2', {}, word), h('p', {}, text), h('button.btn', { type: 'button', onclick: () => (i === 2 ? scorecard(day, true) : playDay(day)) }, i === 2 ? 'See your scorecard' : `On to hole ${i + 2}`)];
    },
  });
}

function practice(day, i = 0) {
  const l = courseFor(bank, day)[i];
  playScreen(l, {
    name: l.name, sub: `Practice, par ${l.par}`, label: String(i + 1), theme: themeFor(day), onBack: () => dayPage(day),
    verdict: (sim) => {
      const [word, text] = verdictText(sim, l.par);
      return [h('h2', {}, word), h('p', {}, text), h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: () => practice(day, i) }, 'Again'),
        h('button.btn', { type: 'button', onclick: () => (i < 2 ? practice(day, i + 1) : dayPage(day)) }, i < 2 ? 'Next hole' : 'Done'))];
    },
  });
}

// ---- Scorecard and sharing -------------------------------------------------

function shareText(day) {
  const course = courseFor(bank, day);
  const res = resultsFor(day);
  const total = res.reduce((n, r) => n + r.score, 0);
  const dots = res.map((r, i) => { const d = r.score - course[i].par; return (d < -1 ? '🟣' : d < 0 ? '🟢' : d === 0 ? '⚪' : d === 1 ? '🟡' : '🔴') + (r.star ? '⭐' : ''); }).join(' ');
  return `Comet Golf No. ${dayNumber(day)}: ${total} (${rel(total - parOf(course))})\n${dots}`;
}
const inviteUrl = () => BASE + (me()?.club ? `?club=${me().club.code}` : '');

function poster(day) {
  const course = courseFor(bank, day);
  const res = resultsFor(day);
  const round = roundFor(day);
  const t = themeFor(day);
  const total = res.reduce((n, r) => n + r.score, 0);
  const c = h('canvas.poster', { role: 'img', 'aria-label': 'A poster of your three holes' });
  c.width = 1080; c.height = 980;
  const g = c.getContext('2d');
  g.fillStyle = t.bg; g.fillRect(0, 0, 1080, 980);
  course.forEach((l, i) => {
    const s = 316 / 360;
    const x = 48 + i * 334;
    g.save(); g.translate(x, 230); g.scale(s, s);
    g.beginPath(); g.roundRect(0, 0, 360, 600, 18); g.clip();
    drawPaper(g, l, t, 0, 0, 360, 600);
    const tr = trailsOf(l, round.shots[i]);
    for (const q of tr.trails) { drawTrail(g, q.pts, t.ink, 6.5); drawTrail(g, q.pts, myColor(), 3.6); }
    drawBodies(g, l, null, t, s * 1.01, { label: String(i + 1), starTaken: tr.star, time: 0.6 });
    g.restore();
    g.strokeStyle = t.ink; g.lineWidth = 5; g.beginPath(); g.roundRect(x, 230, 316, 527, 16); g.stroke();
    g.fillStyle = t.ink; g.textAlign = 'left'; g.font = '64px Dela'; g.fillText(String(res[i].score), x, 840);
    g.font = '600 26px Familjen'; g.fillText(l.name, x, 884, 316); g.fillText(`Par ${l.par}`, x, 918);
  });
  g.font = '82px Dela'; g.fillText('Comet Golf', 46, 122);
  g.font = '600 32px Familjen'; g.fillText(`Course No. ${dayNumber(day)}, ${nice(day)}`, 48, 180);
  g.textAlign = 'right'; g.font = '100px Dela'; g.fillText(rel(total - parOf(course)), 1032, 130);
  return c;
}

function scorecard(day, fresh = false) {
  const course = courseFor(bank, day);
  const res = resultsFor(day);
  if (!res.every(Boolean)) { go('golf'); return; }
  const total = res.reduce((n, r) => n + r.score, 0);
  const par = parOf(course);
  applyTheme(themeFor(day));
  const art = poster(day);
  let file;
  art.toBlob((b) => { if (b) file = new File([b], `comet-golf-${dayNumber(day)}.png`, { type: 'image/png' }); });
  const share = act(async () => {
    const text = `${shareText(day)}\n${inviteUrl()}`;
    if (navigator.share) await navigator.share(file && navigator.canShare?.({ files: [file] }) ? { text, files: [file] } : { text });
    else { await navigator.clipboard.writeText(text); toast('Copied. Paste it to your friends.'); }
  });
  const box = h('section');
  show(h('div.page', {},
    h('header.top', {}, h('div', {}, h('p', {}, `Course No. ${dayNumber(day)}`), h('div.big', {}, String(total)), h('p', {}, total === par ? 'Level par' : `${Math.abs(total - par)} ${total < par ? 'under' : 'over'} par`)), soundButton()),
    h('div.stack', {}, h('button.btn.hot', { type: 'button', onclick: share }, 'Share your card'),
      signedIn() && h('button.btn.line', { type: 'button', onclick: () => go('race') }, 'Watch the race'),
      h('button.btn.line', { type: 'button', onclick: () => go(`day/${day}`) }, 'Leaderboards')),
    fresh && nudgeInstall(),
    art,
    h('table.card', {}, h('thead', {}, h('tr', {}, ['Hole', 'Par', 'Strokes', 'Star', 'Score'].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, course.map((l, i) => h('tr', {}, h('th', { scope: 'row' }, l.name), h('td', {}, String(l.par)), h('td', {}, String(res[i].strokes)), h('td', {}, res[i].star ? '−1' : ''), h('td', {}, String(res[i].score))))),
      h('tfoot', {}, h('tr', {}, h('th', { scope: 'row' }, 'Total'), h('td', {}, String(par)), h('td', {}, ''), h('td', {}, ''), h('td', {}, String(total))))),
    box), tabs('today'));
  clubToday(box, day);
}

/** Shown right after a finished round, when people care most. */
function nudgeInstall(why = 'when someone beats you') {
  if (!online) return null;
  if (!signedIn()) return h('div.stack', {}, h('p', {}, 'Want to see how your friends did? Your score comes with you.'), h('button.btn', { type: 'button', onclick: welcome }, 'Join or start a club'));
  if (ios && !standalone) return h('div.stack', {}, h('p', {}, `Put Comet Club on your Home Screen to hear ${why}.`), h('button.btn', { type: 'button', onclick: act(installGuide) }, 'Add to Home Screen'));
  if ('PushManager' in window && Notification.permission === 'default') return h('div.stack', {}, h('p', {}, `Want to know ${why}?`), h('button.btn', { type: 'button', onclick: act(enablePush) }, 'Turn on notifications'));
  return null;
}

// ---- Race replay -----------------------------------------------------------

async function race(levels, theme, back) {
  // levels: [{ level, entries, label }]
  applyTheme(theme);
  let at = 0;
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Replay of every run at once' });
  const title = h('b');
  const sub = h('span');
  const list = h('ul');
  const holes = h('div.seg');
  const again = () => { sound.unlock(); stage.start(levels[at].level, levels[at].entries, theme); label(); };
  const pickHole = (i) => { at = i; again(); };
  function label() {
    title.textContent = levels[at].level.name;
    sub.textContent = `${count(levels[at].entries.length, 'run')}, all at once`;
    holes.replaceChildren(...(levels.length > 1 ? levels.map((_, i) => h('button', { type: 'button', 'aria-pressed': String(i === at), onclick: () => pickHole(i) }, `Hole ${i + 1}`)) : []), h('button', { type: 'button', onclick: again }, 'Replay'));
  }
  show(h('div.stage', {}, canvas, h('div.hud', {}, h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: back }, icon('back')), h('div.title', {}, title, sub), soundButton()), h('div.racers', {}, list, holes)));
  label();
  stage = new Race(canvas, levels[0].level, theme, levels[0].entries, {
    bottom: 116, label: () => levels[at].label,
    onState: (runs) => {
      const order = [...runs].sort((a, b) => (a.home || 99) - (b.home || 99) || b.sim.star - a.sim.star);
      list.replaceChildren(...order.map((r) => h('li', {}, face(COLORS.indexOf(r.color), 26, r.sim.holed ? 'happy' : 'ok'), `${r.name} ${r.sim.strokes}${r.sim.star ? ' ★' : ''}${r.home ? `, ${secs(r.sim.ticks)}` : ''}`)));
    },
  });
}

async function raceDay() {
  if (!signedIn()) { go('golf'); return; }
  const day = today;
  if (!isDone(day)) { toast('Finish your own run first'); go('golf'); return; }
  await flushRounds();
  const d = await api('GET', `day/${day}`);
  const runs = d.players.filter((p) => p.shots);
  if (!runs.length) { toast('No runs in yet'); go('golf'); return; }
  race(courseFor(bank, day).map((level, i) => ({ level, label: String(i + 1), entries: runs.map((p) => ({ name: p.name, color: COLORS[p.color], shots: p.shots[i] })) })), themeFor(day), () => go('golf'));
}

// ---- Free play --------------------------------------------------------------

const made = new Map(); // code -> promise of { level, draw }
let maker;
/** The hole for a code, worked out in the background and remembered. */
function holeOf(code) {
  if (!made.has(code)) {
    if (made.size > 40) made.delete(made.keys().next().value);
    const p = new Promise((ok, no) => {
      maker ??= new Worker(new URL('./generate-worker.js', import.meta.url), { type: 'module' });
      const hear = (e) => { if (e.data.code === code) { stop(); ok(e.data.recipe); } };
      const fail = () => { stop(); maker = null; no(new Error('no worker')); };
      const stop = () => { maker?.removeEventListener('message', hear); maker?.removeEventListener('error', fail); };
      maker.addEventListener('message', hear);
      maker.addEventListener('error', fail);
      maker.postMessage(code);
    }).catch(async () => (await import('./make.js')).make(code));
    p.catch(() => made.delete(code));
    made.set(code, p);
  }
  return made.get(code);
}
const themeOfCode = (code, level) => THEMES.find((t) => t.id === level?.theme) || THEMES[hashCode(code) % THEMES.length];
const freeUrl = (code) => `${BASE}#play/${encodeURIComponent(code)}`;
const playCode = (code) => { sound.unlock(); go(`play/${encodeURIComponent(code)}`); };
let queued = {}; // the next surprise for each difficulty, ready before you ask
function surprise(tier) {
  const code = queued[tier] || randomCode(tier);
  queued[tier] = randomCode(tier);
  holeOf(code).then(() => holeOf(queued[tier])).catch(() => {});
  return code;
}

const shareCode = (code, score) => act(async () => {
  const text = `${score ? `I took ${score} on` : 'Try'} ${code} in Comet Golf. ${score ? 'Beat that.' : ''}`.trim();
  if (navigator.share) await navigator.share({ text, url: freeUrl(code) });
  else { await navigator.clipboard.writeText(`${text}\n${freeUrl(code)}`); toast('Copied. Paste it to your friends.'); }
});

const freeTimed = (g, size, example) => ({
  blurb: `${size} Every puzzle has a code, and the same code is the same puzzle for everyone. Your first finish counts.`,
  parse: g.code, play: (code) => g.open(code), surprise: (tier) => g.open(g.surprise(tier)), example, head: ['Your puzzles', 'Time'],
  recent: () => g.codes().map((code) => ({ code, note: g.done(code) ? 'Solved' : 'Unfinished', num: g.done(code) ? clock(g.result(code)) : '', theme: themeOfCode(code), share: g.share(code), page: g.id })),
  foot: () => null,
});
const FREE = {
  golf: {
    blurb: 'Endless holes, as many goes as you like. Every hole has a code, and the same code is the same hole for everyone.',
    parse: parseCode, play: (code) => playCode(code), surprise: (tier) => playCode(surprise(tier)), example: 'HARD-ANTHONY', head: ['Your codes', 'Best'],
    recent: () => store.get('codes', []).map((r) => ({ code: r.code, note: r.name, num: r.best === null ? '' : String(r.best), theme: THEMES.find((x) => x.id === r.theme) || themeOfCode(r.code), share: shareCode(r.code, r.best), page: 'code' })),
    foot: () => { const eggs = store.get('eggs', []).length; return eggs ? `Secrets found: ${eggs} of ${EGG_COUNT}. Keep guessing.` : `Some words are special. There are ${EGG_COUNT} secrets to find.`; },
  },
  room: freeTimed(room, 'Endless puzzles, from 7 to 9 comets.', 'EASY-FRIDAY'),
  words: freeTimed(words, 'Endless skies, from 4 words to 9.', 'MEDIUM-SUNSET'),
  nine: {
    blurb: 'A whole run in one sitting: five grids, with a new trick after each. Easy stays small, hard gets big. The same code is the same run for everyone, and your first finish counts.',
    parse: nine.code, play: (code) => go(`nine/${encodeURIComponent(code)}`), surprise: (tier) => go(`nine/${encodeURIComponent(nine.surprise(tier))}`), example: 'EASY-WHISKERS', head: ['Your runs', 'Cats'],
    recent: () => nine.codes().map((r) => ({ code: r.code, note: r.done ? 'Finished' : r.at ? `${r.at} of 5 grids` : 'Not started', num: r.done ? String(r.n) : '', theme: themeOfCode(r.code), share: r.share, page: 'nine' })),
    foot: () => null,
  },
  horde: {
    blurb: 'A whole run with a name: three worlds, and the same leader, road and cards for everyone. Easy is as it comes, hard is threat level eight. Everybody gets the same hideout, and one go.',
    parse: horde.code, play: (code) => go(`horde/${encodeURIComponent(code)}`), surprise: (tier) => go(`horde/${encodeURIComponent(horde.surprise(tier))}`), example: 'HARD-KEITH', head: ['Your runs', 'Points'],
    recent: () => horde.codes().map((r) => ({ ...r, theme: themeOfCode(r.code), page: 'horde' })),
    foot: () => null,
  },
};
function freePage(which) {
  const game = FREE[which] ? which : store.get('freeGame', 'golf');
  store.set('freeGame', game);
  const f = FREE[game];
  applyTheme(themeFor(today));
  let tier = store.get('tier', 1);
  const seg = h('div.seg', { role: 'group', 'aria-label': 'Difficulty' });
  const drawSeg = () => seg.replaceChildren(...['Easy', 'Medium', 'Hard'].map((t, i) => h('button', { type: 'button', 'aria-pressed': String(i === tier), onclick: () => { tier = i; store.set('tier', i); drawSeg(); hint(); } }, t)));
  const input = h('input', { maxlength: '32', autocapitalize: 'characters', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', placeholder: f.example, 'aria-describedby': 'code-hint', oninput: () => hint() });
  const note = h('p', { id: 'code-hint' });
  const hint = () => { const c = f.parse(input.value, tier); note.textContent = c ? `This plays ${c.code}.` : `Got a code from a friend? Or make one up: any word up to ${SEED_MAX} letters.`; };
  drawSeg();
  hint();
  const recent = f.recent();
  const foot = f.foot();
  show(h('div.page', {}, h('header.top', {}, h('h1', {}, 'Free play'), soundButton()),
    h('nav.pick', { 'aria-label': 'Game' }, GAMES.filter((g) => FREE[g.id]).map((g) => h('a', { href: `#free/${g.id}`, 'aria-current': g.id === game ? 'page' : null, 'aria-label': g.name }, h('span.long', {}, g.name), h('span.short', {}, g.short)))),
    h('p', {}, f.blurb),
    h('section.stack', {}, seg, h('button.btn.hot', { type: 'button', onclick: () => f.surprise(tier) }, 'Surprise me')),
    h('form.stack', { onsubmit: (e) => { e.preventDefault(); const c = f.parse(input.value, tier); if (c) { input.blur(); f.play(c.code); } else toast('Type a code or a word first'); } },
      h('label.field', {}, 'Play a code', input), note, h('button.btn.line', { type: 'submit' }, 'Play this code')),
    recent.length > 0 && h('section', {}, h('div.head', {}, h('h2', {}, f.head[0]), h('span', {}, f.head[1])), h('ul.list', {}, recent.map((r) => h('li', {},
      h('button.row', { type: 'button', onclick: () => go(`${r.page}/${encodeURIComponent(r.code)}`) }, h('i.dot', { style: { background: r.theme.bg, 'border-color': 'var(--ink)' } }), h('span.who', {}, h('b', {}, r.code), h('small', {}, r.note))),
      h('span.num', {}, r.num), h('button.icon', { type: 'button', 'aria-label': `Share ${r.code}`, onclick: r.share }, icon('share')))))),
    foot && h('p', {}, foot)), tabs('free'));
}

/** Most recent first; the best score for a code never gets worse. */
function remember(code, level, score = null) {
  const list = store.get('codes', []);
  const old = list.find((r) => r.code === code);
  const best = [old?.best ?? null, score].filter((x) => x !== null);
  store.set('codes', [{ code, name: level.name, theme: level.theme, best: best.length ? Math.min(...best) : null }, ...list.filter((r) => r.code !== code)].slice(0, 12));
  return old?.best ?? null;
}

const hashCodeNow = () => { try { return parseCode(decodeURIComponent(location.hash.split('/')[1] || ''))?.code; } catch { return null; } };
/** Fetches a hole, with a holding page if it takes long enough to notice. Null if they went elsewhere meanwhile. */
async function openCode(code) {
  applyTheme(themeOfCode(code));
  const wait = setTimeout(() => show(h('div.page', { role: 'status' }, h('h1', {}, 'Charting'), h('p', {}, code))), 250);
  try {
    const recipe = await holeOf(code);
    return hashCodeNow() === code ? recipe : null;
  } finally { clearTimeout(wait); }
}

async function freeHole(code) {
  const recipe = await openCode(code);
  if (!recipe) return;
  const { level, draw } = recipe;
  const theme = themeOfCode(code, level);
  const { tier, egg } = parseCode(code, store.get('tier', 1));
  remember(code, level);
  if (egg && !store.get('eggs', []).includes(egg)) {
    store.set('eggs', [...store.get('eggs', []), egg]);
    setTimeout(() => { sfx.star(); toast(`Secret ${store.get('eggs').length} of ${EGG_COUNT} found`); }, 500);
  }
  if (!queued[tier]) { queued[tier] = randomCode(tier); holeOf(queued[tier]).catch(() => {}); }
  const tee = () => playScreen(level, {
    name: level.name, sub: `${code}, par ${level.par}`, theme, onBack: () => go('free/golf'),
    verdict: (sim, shots) => {
      const [word, text] = verdictText(sim, level.par);
      const before = remember(code, level, sim.holed ? sim.score : null);
      const better = sim.holed && before !== null && sim.score < before;
      const line = `${text}${better ? ' Your best yet.' : before !== null ? ` Your best is ${before}.` : ''}`;
      const status = h('p', { 'aria-live': 'polite' }, line);
      if (sim.holed && online) {
        queueCode(code, { shots, draw, star: level.star, score: sim.score, ticks: sim.ticks });
        flushCodes().then((d) => { if (d[code]) status.textContent = `${line} ${d[code].place === 1 ? 'Top of' : `Number ${d[code].place} in`} your club${d[code].of > 1 ? `, out of ${d[code].of}` : ''}.`; }).catch(() => {});
      }
      return [h('h2', {}, word), status,
        h('button.btn', { type: 'button', onclick: () => playCode(surprise(tier)) }, 'New hole'),
        h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: tee }, 'Again'), h('button.btn.line', { type: 'button', onclick: () => go(`code/${encodeURIComponent(code)}`) }, 'Leaderboard'))];
    },
  });
  tee();
}

/** A code's own page: leaderboard, race and sharing. */
async function codePage(code) {
  const recipe = await openCode(code);
  if (!recipe) return;
  const { level } = recipe;
  const theme = themeOfCode(code, level);
  applyTheme(theme);
  const best = store.get('codes', []).find((r) => r.code === code)?.best ?? null;
  const pic = h('canvas.portrait', { 'aria-hidden': 'true' });
  const raceBtn = h('button.btn.line', { type: 'button', hidden: true }, 'Watch the race');
  const board = leaderboard('Leaderboard', async (scope) => {
    await flushCodes();
    const { runs } = await api('GET', `codes/${encodeURIComponent(code)}?scope=${scope}`);
    const seen = runs.filter((r) => r.shots);
    raceBtn.hidden = seen.length < 2;
    raceBtn.onclick = () => { sound.unlock(); race([{ level, label: '', entries: seen.map((r) => ({ name: r.name, color: COLORS[r.color], shots: r.shots })) }], theme, () => codePage(code).catch(oops)); };
    return runs;
  });
  show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, level.name), h('p', {}, `${code}, par ${level.par}`)), h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: () => go('free/golf') }, icon('back'))),
    pic, h('div.stack', {}, h('button.btn.hot', { type: 'button', onclick: () => playCode(code) }, 'Play it'), raceBtn, h('button.btn.line', { type: 'button', onclick: shareCode(code, best) }, 'Share code')), board), tabs('free'));
  drawThumb(pic, level, theme);
}

// ---- Holes built by the club -----------------------------------------------

const themeOfHole = (id) => THEMES[id % THEMES.length];

async function holesPage() {
  applyTheme(themeFor(today));
  const box = h('section');
  const draft = store.get('draft');
  show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, 'Holes'), h('p', {}, 'Build a hole, sink it to prove it can be done, then dare the club.')), backButton('golf')),
    h('button.btn.hot', { type: 'button', onclick: () => { sound.unlock(); build(draft || blankLevel()); } }, draft ? 'Carry on building' : 'Build a hole'), box), tabs('today'));
  if (!online) { box.replaceChildren(h('div.empty', {}, 'Publishing holes needs the clubhouse, which is not set up yet. You can still build and test them.')); return; }
  if (!signedIn()) { box.replaceChildren(h('div.empty.stack', {}, h('p', {}, 'Join a club to play holes your friends have built.'), h('button.btn.line', { type: 'button', onclick: welcome }, 'Join or start a club'))); return; }
  const { holes } = await api('GET', 'holes');
  if (!box.isConnected) return;
  if (!holes.length) { box.replaceChildren(h('div.empty', {}, 'Nobody has built one yet. Be the first.')); return; }
  const cards = holes.map((o) => ({ o, c: h('canvas', { 'aria-hidden': 'true' }) }));
  box.replaceChildren(h('div.charts', { style: { 'grid-template-columns': 'repeat(2, 1fr)', gap: '18px 14px' } }, cards.map(({ o, c }) => h('button.chart', { type: 'button', onclick: () => go(`hole/${o.id}`) },
    h('div.pic', {}, c, o.mine !== null && h('div.got', { 'aria-label': `Your best is ${o.mine}` }, String(o.mine))), h('b', {}, o.name), h('span', {}, `By ${o.author}. ${o.best_id === me().id ? 'You hold the record' : `${o.best_name || 'Nobody'} leads`} ${o.best === null ? '' : `with ${o.best}`}`)))));
  cards.forEach(({ o, c }) => drawThumb(c, o.level, themeOfHole(o.id)));
}

async function holePage(id) {
  if (!signedIn()) { go('holes'); return; }
  const { hole, runs, open } = await api('GET', `holes/${id}`);
  const theme = themeOfHole(hole.id);
  applyTheme(theme);
  const level = { ...hole.level, name: hole.name };
  const best = runs[0]?.score ?? 3;
  const pic = h('canvas', { 'aria-hidden': 'true', class: 'portrait' });
  const tee = () => {
    sound.unlock();
    playScreen({ ...level, par: best }, {
      name: hole.name, sub: `By ${hole.author}, best ${best}`, theme, onBack: () => holePage(id).catch(oops),
      verdict: (sim, shots) => {
        const [word, text] = verdictText(sim, best);
        const status = h('p', {}, text);
        const sent = api('POST', `holes/${id}`, { shots }).then((r) => { status.textContent = `${text} ${r.record ? 'New club record!' : r.improved ? 'Your best so far.' : ''}`; }, (e) => { status.textContent = `${text} ${e.message}`; });
        return [h('h2', {}, word), status, h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: tee }, 'Again'), h('button.btn', { type: 'button', onclick: act(async () => { await sent; await holePage(id); }) }, 'Done'))];
      },
    });
  };
  const mine = hole.author_id === me().id;
  show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, hole.name), h('p', {}, `Built by ${mine ? 'you' : hole.author}`)), h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: () => go('holes') }, icon('back'))),
    pic,
    h('div.stack', {}, h('button.btn.hot', { type: 'button', onclick: tee }, open ? 'Play it again' : 'Play it'),
      open && h('button.btn.line', { type: 'button', onclick: () => race([{ level, label: '', entries: runs.map((r) => ({ name: r.name, color: COLORS[r.color], shots: r.shots })) }], theme, () => holePage(id).catch(oops)) }, 'Watch the race')),
    h('section', {}, h('h2', {}, 'Records'), h('ul.list', {}, runs.map((r, i) => h('li', {}, h('span.place', {}, String(i + 1)), face(r.color, 34, i ? 'ok' : 'happy'), h('div.who', {}, h('b', {}, r.name), h('small', {}, `${secs(r.ticks)} in flight`)), h('span.num', {}, String(r.score)))))),
    mine && h('button.text', { type: 'button', onclick: () => {
      const d = sheet('Delete this hole?', h('p', {}, `“${hole.name}” and everyone's scores on it will be gone for good.`),
        h('button.btn.hot', { type: 'button', onclick: act(async () => { await api('DELETE', `holes/${id}`); d.close(); go('holes'); toast('Deleted'); }) }, 'Delete it'), h('button.btn.line', { type: 'button', onclick: () => d.close() }, 'Keep it'));
    } }, 'Delete this hole')), tabs('today'));
  drawThumb(pic, level, theme);
}

function build(level) {
  const theme = themeFor(today);
  applyTheme(theme);
  const canvas = h('canvas', { role: 'img', 'aria-label': 'Hole editor. Drag things to move them.' });
  const tune = h('div.tune');
  const slider = (name, key, value, min, max) => h('label', {}, name, h('input', { type: 'range', min: String(min), max: String(max), value: String(value), oninput: (e) => stage.tweak(key, Number(e.target.value)) }));
  // Top right: remove whatever is selected, or start over when nothing is.
  const corner = h('button.text', { type: 'button', style: { padding: '0 10px' }, onclick: () => { if (stage.removable()) stage.remove(); else { store.del('draft'); build(blankLevel()); } } }, 'Start over');
  const onSelect = (s, b) => {
    corner.textContent = stage?.removable?.() ? 'Remove' : 'Start over';
    if (!s) { tune.replaceChildren(h('p', {}, 'Drag anything to move it. Tap it to change its size and pull.')); return; }
    if (s.t === 'cup') { tune.replaceChildren(h('p', {}, 'The black hole. Every hole needs one.')); return; }
    if (s.t === 'star') { tune.replaceChildren(h('p', {}, 'The star. Worth one stroke off.')); return; }
    const lim = { planet: [10, 60], sun: [12, 45], bumper: [8, 40], worm: [12, 16] }[b.k];
    tune.replaceChildren(...[slider('Size', 'r', b.r, ...lim), b.g !== undefined && slider('Pull', 'g', b.g, 0, 400), b.orbit && slider('Orbit', 'w', b.orbit[2], -900, 900)].filter(Boolean));
  };
  const save = () => store.set('draft', level);
  const add = (k, label) => h('button', { type: 'button', onclick: () => stage.add(k) }, label);
  const test = () => {
    save();
    sound.unlock();
    playScreen({ ...level, par: 3 }, {
      name: 'Testing your hole', sub: 'Sink it to publish', theme, onBack: () => build(level),
      verdict: (sim, shots) => (sim.holed
        ? [h('h2', {}, `Sunk in ${sim.strokes}`), h('p', {}, online ? 'It works. Send it to the club, or keep tinkering.' : 'It works.'),
          h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: () => build(level) }, 'Tinker'), online ? h('button.btn', { type: 'button', onclick: () => publish(level, shots) }, 'Publish') : h('button.btn', { type: 'button', onclick: () => test() }, 'Again'))]
        : [h('h2', {}, 'Tricky, that'), h('p', {}, "If you can't sink it, nobody else gets to try."), h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: () => build(level) }, 'Tinker'), h('button.btn', { type: 'button', onclick: () => test() }, 'Again'))]),
    });
  };
  show(h('div.stage', {}, canvas, h('div.hud', {}, h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: () => { save(); go('holes'); } }, icon('back')), h('div.title', {}, h('b', {}, 'Build a hole')), corner),
  h('div.tools', {}, tune, h('div.adds', {}, add('planet', 'Planet'), add('moon', 'Moon'), add('sun', 'Sun'), add('bumper', 'Bumper'), add('worm', 'Worm')),
    h('button.btn', { type: 'button', onclick: test }, 'Test it'))));
  onSelect(null);
  stage = new Builder(canvas, level, theme, { bottom: 250, onSelect, onChange: save, say: toast });
}

function publish(level, shots) {
  if (!signedIn()) { welcome(); return; }
  const name = h('input', { maxlength: '28', placeholder: "Grandma's Revenge", autocomplete: 'off', required: true });
  const d = sheet('Name your hole', h('form.stack', { onsubmit: async (e) => {
    e.preventDefault();
    const b = e.target.querySelector('.btn');
    b.disabled = true;
    try { const { id } = await api('POST', 'holes', { name: name.value, level, shots }); store.del('draft'); d.close(); go(`hole/${id}`); toast('Published. The club has been told.'); } catch (err) { toast(err.message); b.disabled = false; }
  } }, h('label.field', {}, 'Hole name', name), h('button.btn.hot', { type: 'submit' }, 'Publish to the club')));
  name.focus();
}

// ---- Club ------------------------------------------------------------------

async function invite() {
  const url = inviteUrl();
  const text = `Join ${me().club.name} on Comet Club. The zombie game from the ads, nine cats against the vacuums, drawings hidden in the dark, golf round planets, and bragging rights.`;
  if (navigator.share) await navigator.share({ text, url });
  else { await navigator.clipboard.writeText(url); toast('Invite link copied'); }
}

async function clubPage() {
  applyTheme(themeFor(today));
  if (!signedIn()) {
    show(h('div.page', {}, h('header.top', {}, h('h1', {}, 'Club')), h('div.empty.stack', {},
      online ? [h('p', {}, 'A club is you and your friends: one table, new games every day.'), h('button.btn.hot', { type: 'button', onclick: welcome }, 'Join or start a club')]
        : h('p', {}, "The clubhouse isn't open yet. You can play everything on your own in the meantime."))), tabs('club'));
    return;
  }
  const box = h('section', {}, h('div.empty', {}, 'Fetching the table'));
  const prefs = h('section');
  show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, me().club.name), h('p', {}, `Club code ${me().club.code}`)), soundButton()),
    h('button.btn.hot', { type: 'button', onclick: act(invite) }, 'Invite friends'), box, prefs,
    h('section', {}, h('h2', {}, 'You'), h('ul.list', {}, h('li', {}, face(me().color, 40, 'happy'), h('div.who', {}, h('b', {}, me().name)), h('button.btn.small.line', { type: 'button', onclick: editMe }, 'Edit')))),
    h('section', {}, h('h2', {}, 'If your phone forgets you'), h('div.empty.stack', {}, h('p', {}, `${forgets()} A recovery code gets you back into your account.`), h('button.btn.line', { type: 'button', onclick: act(keySheet) }, 'Your recovery code'))),
    h('div.stack', {}, !standalone && h('button.btn.line', { type: 'button', onclick: act(installGuide) }, ios ? 'Add to Home Screen' : 'Install the app'),
      h('button.text', { type: 'button', onclick: act(linkDevice) }, 'Use another device'), h('button.text', { type: 'button', onclick: switchClub }, 'Switch club'))), tabs('club'));
  drawPrefs(prefs);
  const { players } = await api('GET', `table?today=${today}`);
  if (!box.isConnected) return;
  const best = Math.max(0, ...players.map((p) => p.last || 0));
  const champions = players.filter((p) => best && p.last === best).map((p) => (p.id === me().id ? 'you' : p.name));
  box.replaceChildren(h('div.head', {}, h('h2', {}, 'This week'), h('span', {}, 'Points')),
    h('ul.list', {}, players.map((p, i) => h('li', {}, h('span.place', {}, String(i + 1)), face(p.color, 34, i || !p.points ? 'ok' : 'happy'),
      h('div.who', {}, h('b', {}, p.name + (p.id === me().id ? ' (you)' : '')), h('small', {}, [count(p.played, 'game'), p.wins && count(p.wins, 'win'), p.streak > 1 && `${p.streak}-day streak`].filter(Boolean).join(', '))), h('span.num', {}, String(p.points))))),
    best > 0 ? h('p', { style: { 'margin-top': '10px', 'font-weight': '700' } }, `Last week went to ${champions.join(' and ')}, with ${count(best, 'point')}.`) : '',
    h('p', { style: { 'margin-top': '10px' } }, 'Every daily game pays 5, 3 and 2 points for the top three, and 1 for turning up. The week starts on Monday.'));
}

async function subscription() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}
async function drawPrefs(box) {
  const sub = await subscription().catch(() => null);
  const on = Boolean(sub) && Notification.permission === 'granted';
  const row = (title, text, key) => {
    const b = h('button.toggle', { type: 'button', role: 'switch', 'aria-checked': String(me()[key]), onclick: act(async () => {
      const r = await api('POST', 'me', { [key]: !me()[key] });
      store.set('me', r.me); b.setAttribute('aria-checked', String(r.me[key]));
    }) }, h('span', {}, title, h('small', {}, text)), h('i'));
    return b;
  };
  box.replaceChildren(h('h2', {}, 'Notifications'), on
    ? h('div', { style: { 'margin-top': '8px', 'border-top': '2.5px solid var(--ink)' } }, row('Daily games', 'At 9am, and at 7pm if a streak is at risk', 'notifyDaily'), row('Club news', 'Runaway cats, guesses at your drawings, moved stones, beaten scores and nudges', 'notifyClub'),
      h('button.text', { type: 'button', onclick: act(async () => { const s = await subscription(); if (s) { await api('DELETE', 'push', { endpoint: s.endpoint }); await s.unsubscribe(); } await drawPrefs(box); }) }, 'Turn off on this device'))
    : h('div.empty.stack', {}, ios && !standalone ? h('p', {}, 'On iPhone, notifications work once Comet Club is on your Home Screen.')
      : !('PushManager' in window) ? h('p', {}, "This browser can't show notifications.")
        : Notification.permission === 'denied' ? h('p', {}, "Notifications are blocked. Allow them for Comet Club in your device's settings.")
          : [h('p', {}, 'Hear about new games, beaten scores and holes your friends build.'), h('button.btn', { type: 'button', onclick: act(async () => { await enablePush(); await drawPrefs(box); }) }, 'Turn on notifications')]));
}

async function enablePush() {
  // Ask first: Safari only allows the prompt straight after a tap.
  const answer = await Notification.requestPermission();
  if (answer !== 'granted') throw new Error('No problem. You can turn them on later from the Club tab.');
  const reg = await navigator.serviceWorker.ready;
  const { vapid, me: fresh } = await api('GET', 'me');
  store.set('me', fresh);
  const key = Uint8Array.from(atob(vapid.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  let sub = await reg.pushManager.getSubscription();
  if (sub && store.get('vapid') !== vapid) { await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  store.set('vapid', vapid);
  await api('POST', 'push', { subscription: sub.toJSON(), test: true });
  toast('Notifications are on');
}

function editMe() {
  let color = me().color;
  const name = h('input', { maxlength: '16', value: me().name, autocomplete: 'nickname', required: true });
  const d = sheet('Your comet', h('form.stack', { onsubmit: async (e) => {
    e.preventDefault();
    try { const r = await api('POST', 'me', { name: name.value, color }); store.set('me', r.me); d.close(); route(); } catch (err) { toast(err.message); }
  } }, h('label.field', {}, 'Name', name), colorPicker(color, (c) => { color = c; }), h('button.btn.hot', { type: 'submit' }, 'Save')));
}

async function linkDevice() {
  const { code } = await api('POST', 'link');
  sheet('Use another device', h('p', {}, 'Open Comet Club there, tap “I already play”, and enter this code within 30 minutes.'), h('div.code', {}, code));
}

/** What usually goes wrong, on the phone you have. */
const forgets = () => (ios && !standalone ? "Safari does, when you haven't been here for about a week." : 'Phones get lost, and browsers get wiped.');
/** What this phone knows about your recovery code: { mark, code }. Without the code if you made it on another device. */
async function myKey() {
  const { mark } = await api('GET', 'recovery');
  if (!mark) store.del('key'); else if (store.get('key')?.mark !== mark) store.set('key', { mark });
  return store.get('key');
}
async function keySheet() {
  let key = await myKey();
  const make = async () => { key = await api('POST', 'recovery'); store.set('key', key); };
  if (!key) await make();
  const box = h('div.stack', { style: { gap: '16px' } });
  const button = (label, fn, cls = '.btn.line') => h(`button${cls}`, { type: 'button', onclick: act(fn) }, label);
  const fresh = async () => { await make(); draw(); toast('The old one has stopped working'); };
  const draw = (sure) => {
    const inFours = key.code?.match(/.{1,4}/g).join('-');
    box.replaceChildren(...(!inFours ? [h('p', {}, "You made one on another device, and this one can't show it to you. It can make you a new one. The old one stops working then."), button('Make a new one', fresh, '.btn.hot')]
      : sure ? [h('p', {}, 'The one you wrote down stops working.'), button('Make a new one', fresh, '.btn.hot'), button('Keep this one', () => draw())]
        : [h('p', {}, 'Write it down, or send it to yourself. On any phone, tap “I already play” and enter it. It works as often as you like.'), h('div.code.long', {}, inFours),
          button('Send it to yourself', async () => {
            const text = `My recovery code for Comet Club: ${inFours}`;
            if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast('Copied. Paste it somewhere safe.'); }
          }, '.btn.hot'),
          h('p', {}, 'Whoever has it can play as you, so keep it out of the group chat.'), button('Make a new one', () => draw(true), '.text')]));
  };
  draw();
  sheet('Your recovery code', box);
}
/** Once there is something to lose, and only until you've answered. */
async function keyHint(box) {
  if (!signedIn() || store.get('key') || store.get('keyless')) return;
  if (Array.from({ length: 14 }, (_, i) => playedOn(addDays(today, -i))).filter(Boolean).length < 2) return;
  if (await myKey().catch(() => 'not now') || !box.isConnected) return;
  const away = () => { store.set('keyless', today); box.hidden = true; };
  box.hidden = false;
  box.replaceChildren(h('div.empty.stack', {}, h('h2', {}, 'If your phone forgets you'), h('p', {}, `${forgets()} A recovery code gets you back into your account. Get one while it still knows you.`),
    h('button.btn.line', { type: 'button', onclick: act(async () => { await keySheet(); box.hidden = true; }) }, 'Get my code'), h('button.text', { type: 'button', onclick: away }, 'Not now')));
}

function switchClub() {
  const code = h('input', { maxlength: '6', autocapitalize: 'characters', autocomplete: 'off', placeholder: 'ABC234' });
  const name = h('input', { maxlength: '28', autocomplete: 'off', placeholder: 'The Night Shift' });
  const done = (r, d) => { store.set('me', r.me); d.close(); store.del('club.' + today); store.del('suite.' + today); route(); toast(`Welcome to ${r.me.club.name}`); };
  const d = sheet('Switch club', h('p', {}, 'Your scores come with you. You can come back with the old code.'),
    h('form.stack', { onsubmit: async (e) => { e.preventDefault(); try { done(await api('POST', 'club', { code: code.value }), d); } catch (err) { toast(err.message); } } }, h('label.field', {}, 'Club code', code), h('button.btn.hot', { type: 'submit' }, 'Join this club')),
    h('form.stack', { onsubmit: async (e) => { e.preventDefault(); try { done(await api('POST', 'club', { clubName: name.value }), d); } catch (err) { toast(err.message); } } }, h('label.field', {}, 'Or start a new one', name), h('button.btn.line', { type: 'submit' }, 'Start a club')));
}

// ---- Joining and installing --------------------------------------------------

async function installGuide() {
  if (!ios) {
    if (installEvent) { installEvent.prompt(); installEvent = null; return; }
    sheet('Install Comet Club', h('p', {}, "Open your browser's menu and choose Install app or Add to Home screen."));
    return;
  }
  // The app starts empty on iPhone. Reload with a one-time code in the address so it can sign itself in.
  const { code } = await api('POST', 'link');
  location.href = `${BASE}?link=${code}`;
}
function installSteps(code) {
  history.scrollRestoration = 'manual';
  sheet('Add to Home Screen', h('ol.steps', {},
    h('li', {}, h('span', {}, 'Tap ', icon('share'), ' Share in Safari. It may be behind the ••• button.')),
    h('li', {}, h('span', {}, 'Choose ', icon('add'), ' Add to Home Screen, then Add.')),
    h('li', {}, h('span', {}, 'Open Comet Club from your Home Screen and turn on notifications in the Club tab.'))),
  h('p', {}, 'You should be signed in already. If not, tap “I already play” and enter:'), h('div.code', {}, code));
}

async function claim(code) {
  const { token, mark } = await api('POST', 'link/claim', { code });
  store.set('token', token);
  if (mark) store.set('key', { mark, code: code.toUpperCase().replace(/[^A-Z0-9]/g, '') }); // that was your recovery code, so now this phone knows it too
  store.set('me', (await api('GET', 'me')).me);
  await flushRounds();
  flushPuzzles();
  nine.flush();
  horde.flush();
}
function claimSheet() {
  const code = h('input', { maxlength: '24', autocapitalize: 'characters', autocomplete: 'one-time-code', placeholder: 'ABCD2345', required: true });
  const d = sheet('I already play', h('p', {}, 'On the device you play on, open the Club tab and tap “Use another device”. Or enter the recovery code you wrote down.'),
    h('form.stack', { onsubmit: async (e) => { e.preventDefault(); try { await claim(code.value); d.close(); go(''); toast(`Welcome back, ${me().name}`); } catch (err) { toast(err.message); } } }, h('label.field', {}, 'Your code', code), h('button.btn.hot', { type: 'submit' }, 'Sign in')));
}

/** The page a link was going to, for whoever has to stop at the door first. */
const wanted = () => (location.hash === '#club' ? '' : location.hash.slice(1));
async function welcome() {
  applyTheme(themeFor(today));
  const invited = store.get('invite');
  let club = null;
  let problem = '';
  if (invited) try { club = await api('GET', `clubs/${encodeURIComponent(invited)}`); } catch (e) { problem = e.message; if (e.status === 404) store.del('invite'); }
  // Colours tell friends' drawings and stones apart, so start with one that nobody has yet.
  const free = [0, 1, 2, 3, 4, 5, 6, 7].filter((c) => !club?.colors?.includes(c));
  let color = store.get('color', free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * 8));
  const name = h('input', { maxlength: '16', autocomplete: 'nickname', placeholder: 'What friends call you', required: true });
  const code = h('input', { maxlength: '6', autocapitalize: 'characters', autocomplete: 'off', placeholder: 'ABC234' });
  const clubName = h('input', { maxlength: '28', autocomplete: 'off', placeholder: 'The Night Shift' });
  let starting = !club;
  const which = h('div.stack');
  const drawWhich = () => which.replaceChildren(...(club ? [] : starting
    ? [h('label.field', {}, 'Club name', clubName), h('button.text', { type: 'button', onclick: () => { starting = false; drawWhich(); } }, 'I have a club code')]
    : [h('label.field', {}, 'Club code', code), h('button.text', { type: 'button', onclick: () => { starting = true; drawWhich(); } }, 'Start a new club instead')]));
  drawWhich();
  const submit = h('button.btn.hot', { type: 'submit' }, club ? 'Join the club' : "Let's go");
  show(h('div.page', {},
    h('header.top', {}, h('div', {}, h('h1', {}, club ? club.name : 'Comet Club'), h('p', {}, club ? `You're invited. ${count(club.members, 'comet')} in the club so far.` : 'Daily games with your friends. The same for everyone, one go a day.'))),
    problem && h('p', {}, problem),
    h('form.stack', { style: { gap: '18px' }, onsubmit: async (e) => {
      e.preventDefault();
      submit.disabled = true;
      try {
        const r = await api('POST', 'join', { name: name.value, color, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(club ? { code: club.code } : starting ? { clubName: clubName.value } : { code: code.value }) });
        store.set('token', r.token); store.set('me', r.me); store.del('invite');
        await flushRounds();
        flushCodes();
        flushPuzzles();
        nine.flush();
        horde.flush();
        go(wanted());
        toast(`Welcome to ${r.me.club.name}`);
      } catch (err) { toast(err.message); submit.disabled = false; }
    } }, h('label.field', {}, 'Your name, as shown on leaderboards', name), h('div.field', {}, 'Your comet', colorPicker(color, (c) => { color = c; store.set('color', c); })), which, submit),
    h('div.stack', {}, h('button.text', { type: 'button', onclick: claimSheet }, 'I already play'), h('button.text', { type: 'button', onclick: () => { store.set('solo', true); go(wanted()); } }, 'Just let me play'))));
}

// ---- Routing ---------------------------------------------------------------

const oops = (e) => { toast(e.message || 'Something went wrong'); if (!app.childElementCount) home(); };
function go(hash) {
  if (location.hash.slice(1) === hash) route(); else location.hash = hash;
}
let stale = false; // a newer version has taken over since this page was loaded
function route() {
  const [page, id, extra] = location.hash.slice(1).split('/');
  if (stale && (!page || page === 'horde')) { stage?.destroy(); stage = null; location.reload(); return; } // nothing gets lost on these two
  today = dayKey();
  if (page === 'holes') return holesPage().catch(oops);
  if (page === 'hole' && /^\d+$/.test(id || '')) return holePage(id).catch((e) => { oops(e); go('holes'); });
  if (page === 'free') return freePage(id);
  if (page === 'golf') return golfHub();
  if (page === 'bump') return bump.page(isDateKey(id) && bumpNumber(id) >= 1 && id <= today ? id : today).catch(oops);
  if (page === 'dark') return bump.dark(id, isDateKey(extra) && extra <= today ? extra : today).catch((e) => { oops(e); go('bump'); });
  if (page === 'draw') return bump.draw();
  if (page === 'machine') return machine.page(isDateKey(id) && isSunday(id) && bumpNumber(id) >= 1 && id <= today ? id : today).catch(oops);
  if (page === 'nine') return Promise.resolve(nine.page(id && decodeURIComponent(id), extra)).catch((e) => { oops(e); go(''); });
  if (page === 'horde') {
    let name = id;
    try { name = id && decodeURIComponent(id); } catch { toast("That code doesn't work"); return go('horde'); }
    return horde.page(name, extra).catch((e) => { oops(e); go(''); });
  }
  if (page === 'bench') return machine.bench().catch((e) => { oops(e); go('machine'); });
  if (page === 'once') return once.page(isDateKey(id) && onceNumber(id) >= 1 && id <= today ? id : today).catch(oops);
  if (page === 'throw') return once.seat().catch((e) => { oops(e); go('once'); });
  const game = timed.find((g) => g.id === page || g.play === page);
  if (game) {
    if (!id) return game.hub();
    let key = null;
    try { key = decodeURIComponent(id); } catch { /* mangled link */ }
    key = isDateKey(key) ? (game.number(key) >= 1 && key <= today ? key : null) : game.code(key)?.code;
    if (!key) { toast("That code doesn't work"); return go(`free/${game.id}`); }
    return page === game.id ? game.info(key) : game.seat(key).catch((e) => { oops(e); go(`free/${game.id}`); });
  }
  if (page === 'day' && isDateKey(id) && dayNumber(id) >= 1 && id <= today) return dayPage(id);
  if (page === 'play' || page === 'code') {
    let c = null;
    try { c = parseCode(decodeURIComponent(id || '')); } catch { /* mangled link */ }
    if (!c) { toast("That code doesn't work"); return go('free/golf'); }
    return (page === 'play' ? freeHole : codePage)(c.code).catch((e) => { oops(e); go('free/golf'); });
  }
  if (page === 'club') return clubPage().catch(oops);
  if (page === 'race') return raceDay().catch((e) => { oops(e); go('golf'); });
  return home();
}

/** What the club did weeks ago is only a question away. Here it takes up room, until nothing else fits any more. */
function tidyUp() {
  const first = addDays(today, -21);
  try { for (const k of Object.keys(localStorage)) { const d = /^cc\.(?:suite|club)\.(\d{4}-\d\d-\d\d)$/.exec(k)?.[1]; if (d && d < first) store.del(k.slice(3)); } } catch { /* private mode */ }
}
async function start() {
  applyTheme(themeFor(today));
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  let first = !navigator.serviceWorker?.controller; // the first worker ever comes with this page: only the ones after it are newer
  navigator.serviceWorker?.addEventListener('controllerchange', () => { stale ||= !first; first = false; });
  navigator.serviceWorker?.addEventListener('message', (e) => { if (typeof e.data?.go === 'string') go(e.data.go.slice(1)); });
  const [levels] = await Promise.all([fetch('levels.json').then((r) => r.json()), ...['rooms', 'words', 'nines'].map(async (b) => { banks[b] = await (await fetch(`${b}.json`)).json(); }), document.fonts.load('20px Dela').catch(() => {}), document.fonts.load('600 20px Familjen').catch(() => {})]);
  bank = levels;

  const link = params.get('link');
  const club = params.get('club');
  if (club) { store.set('invite', club.toUpperCase().slice(0, 6)); history.replaceState(null, '', plain()); }
  if (link && online) {
    if (!signedIn()) { try { await claim(link); } catch { /* falls through to the welcome page */ } }
    if (standalone || !ios) history.replaceState(null, '', plain());
  }
  // Signed in, but the connection went before we heard who you are.
  if (signedIn() && !me()) try { store.set('me', (await api('GET', 'me')).me); } catch { /* next time */ }
  tidyUp();
  addEventListener('hashchange', route);
  addEventListener('online', () => { flushRounds(); flushCodes(); flushPuzzles(); nine.flush(); horde.flush(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {}); // an installed app is hardly ever loaded again
    // Refresh the front page when it comes back, and roll over at midnight.
    if ((!stage || location.hash === '#once') && ['', 'golf', ...[...timed, ...social, nine, horde].map((g) => g.id)].includes(location.hash.slice(1)) && !document.querySelector('dialog,form')) { today = dayKey(); route(); }
  });

  const invited = store.get('invite');
  if (online && !signedIn() && (invited || (!store.get('solo') && !location.hash.slice(1)))) { await welcome(); return; }
  if (invited && signedIn()) {
    store.del('invite');
    if (invited !== me().club.code) {
      try {
        const c = await api('GET', `clubs/${encodeURIComponent(invited)}`);
        route();
        const d = sheet(`Join ${c.name}?`, h('p', {}, `You're in ${me().club.name} now. Your scores come with you if you switch.`),
          h('button.btn.hot', { type: 'button', onclick: act(async () => { store.set('me', (await api('POST', 'club', { code: c.code })).me); d.close(); store.del('club.' + today); store.del('suite.' + today); route(); }) }, `Switch to ${c.name}`), h('button.btn.line', { type: 'button', onclick: () => d.close() }, 'Stay put'));
        return;
      } catch (e) { toast(e.message); }
    }
  }
  route();
  if (link && ios && !standalone && signedIn()) installSteps(link);
}
start().catch((e) => { console.error(e); app.replaceChildren(h('div.page', {}, h('h1', {}, 'Comet Club'), h('p', {}, "The game didn't load. Check your connection and try again."), h('button.btn', { type: 'button', onclick: () => location.reload() }, 'Try again'))); });
