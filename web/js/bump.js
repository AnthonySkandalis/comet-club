// Bump in the Dark: the pages. You draw something, your friends find it by throwing comets at it with the lights off.
import { bumpNumber, dealt, tidy, cleanLines, worth, THROWS, STROKES_MAX } from './bump-engine.js';
import { FAMILIES } from './bump-words.js';
import { Dark, Pen, drawStill, NIGHT, RABBIT } from './bump-view.js';
import { addDays } from './engine.js';
import { applyTheme } from './art.js';
import { store, api, signedIn, send, flushOutbox } from './store.js';
import { sound, play as sfx } from './sound.js';
import { h, toast, act, face, sheet } from './ui.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const BARE = new Set(['grapes', 'corn', 'broccoli', 'cheese', 'candy', 'spaghetti', 'scissors', 'glasses', 'stairs', 'trousers']);
/** "a cat", "an owl", "scissors". */
const a = (word) => (BARE.has(word) ? word : `${/^[aeiou]/.test(word) ? 'an' : 'a'} ${word}`);
const lookalikes = (word) => FAMILIES.find((f) => f.includes(word)).filter((w) => w !== word);
/** What a finder can send the artist. */
const MOODS = [['happy', 'Loved it'], ['ok', 'Fair enough'], ['cross', 'Outrageous'], ['dizzy', 'What was that']];

// Two throws that show an ear and some whiskers, and leave the rest to the imagination.
const TWO = [[230, 1, 198, 191], [81, 87, 200, 292]];

export function createBump(kit) {
  const { show, go, tabs, nice, today, needClub, back } = kit;
  const me = () => store.get('me');
  /** { total, looked, seen, got: { [dark]: { throws, guess, right, word, points, mood } }, drawn } */
  const mineOn = (day) => { const m = store.get(`bump.${day}`, {}); return { ...m, got: m.got || {} }; };
  const keep = (day, x) => store.set(`bump.${day}`, { ...mineOn(day), ...x });
  const keepDark = (day, id, x) => { const m = mineOn(day); keep(day, { got: { ...m.got, [id]: { ...m.got[id], ...x } } }); };
  const guessed = (day) => Object.values(mineOn(day).got).filter((g) => g.guess);
  const done = (day) => { const { total } = mineOn(day); return Boolean(total) && guessed(day).length >= total; };
  const by = (d) => d.by || { name: 'Halley', color: 8 };

  /** A day at the clubhouse, or as it was last time if there is no connection. */
  async function load(day) {
    await flushOutbox();
    const cache = store.get('bumpDays', {});
    let d;
    try { d = await api('GET', `bump/${day}`); } catch (e) { if (e.offline && cache[day]) return cache[day]; throw e; }
    store.set('bumpDays', Object.fromEntries(Object.entries({ ...cache, [day]: d }).sort().slice(-2)));
    const m = mineOn(day);
    const got = { ...m.got };
    for (const x of d.darks) if (x.mine) got[x.id] = { ...x.mine, word: x.word, right: x.mine.points > 0 };
    keep(day, { total: d.darks.length, looked: d.yours?.finds.length || 0, got, ...(d.drawn ? { drawn: d.drawn } : {}) });
    return d;
  }

  // ---- The evening at a glance

  const heading = (day) => h('header.top', {}, h('div', {}, h('h1', {}, 'Bump in the Dark'), h('p', {}, `No. ${bumpNumber(day)}, ${nice(day)}`)), back(day === today() ? '' : 'bump'));
  function past(day) {
    const n = Math.min(20, bumpNumber(day) - 1);
    return n > 0 && h('section', {}, h('h2', {}, 'Past nights'), h('div.past', {}, Array.from({ length: n }, (_, i) => {
      const d = addDays(day, -1 - i);
      return h('button', { type: 'button', style: { background: '#0F1030' }, 'aria-label': `Night ${bumpNumber(d)}`, onclick: () => go(`bump/${d}`) }, String(bumpNumber(d)), h('small', {}, nice(d, { day: 'numeric', month: 'short' })));
    })));
  }
  /** Pictures are drawn once they are on the page and know their size. */
  const picture = (later, cls, label, ...args) => { const c = h(`canvas.${cls}`, label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' }); later.push(() => drawStill(c, ...args)); return c; };

  async function page(day = today()) {
    applyTheme(NIGHT);
    const body = h('div.stack', { style: { gap: '30px' } });
    show(h('div.page', {}, heading(day), body), tabs('today'));
    const later = [];
    if (!signedIn()) {
      body.append(h('div.sample', {}, picture(later, 'paper', 'A drawing in the dark, with a few pieces of it lit up', RABBIT, { throws: TWO, color: kit.color() })),
        needClub('Every day you draw a secret word. Tomorrow your friends find it in the dark: they throw comets at it, and only the bits they hit light up.'));
      later.forEach((f) => f());
      return;
    }
    body.append(h('p', { role: 'status' }, 'Turning the lights off'));
    let d;
    try { d = await load(day); } catch (e) { if (body.isConnected) body.replaceChildren(h('div.empty', {}, e.message), past(day) || ''); return; }
    if (!body.isConnected) return;
    const isToday = day === today();
    const m = mineOn(day);
    const all = done(day);
    const found = guessed(day).filter((g) => g.right);
    const authors = [...new Set(d.darks.filter((x) => x.by).map((x) => x.by.name))];
    const house = d.darks.some((x) => !x.by);
    const lit = (x) => m.got[x.id]?.guess || !isToday;
    const tiles = h('div.tiles', { style: { '--n': d.darks.length === 4 ? '4' : '3' } }, d.darks.map((x) => {
      const g = m.got[x.id];
      const p = by(x);
      return h('button.tile', { type: 'button', disabled: !isToday && !g?.guess, 'aria-label': g?.guess ? `${x.word}, by ${p.name}` : `Something ${p.name} hid`, onclick: () => { sound.unlock(); if (isToday || g?.guess) go(`dark/${x.id}${isToday ? '' : `/${day}`}`); } },
        picture(later, 'paper', '', x.lines, { on: lit(x), throws: g?.throws || [], color: kit.color(), mark: !lit(x) && !g?.throws?.length }),
        h('span', {}, face(p.color, 22, g?.guess ? (g.right ? 'dizzy' : 'happy') : 'ok'), p.name), lit(x) && h('small', {}, x.word), g?.guess && h('i', { 'aria-label': plural(g.points, 'point') }, String(g.points)));
    }));
    const who = authors.length ? `${list([...authors, ...(house ? ['Halley'] : [])])} left something in the dark.` : `Halley, the house comet, left ${plural(d.darks.length, 'thing')} in the dark. Tomorrow it can be your friends' drawings.`;
    if (isToday) keep(day, { seen: d.yours?.finds.length || 0 });

    body.replaceChildren(
      h('section.stack', { style: { gap: '16px' } }, tiles,
        !isToday ? '' : all ? h('div', {}, h('h2', {}, `You found ${found.length} of ${d.darks.length}`), h('p', { style: { 'margin-top': '6px' } }, found.length ? `${plural(found.reduce((n, g) => n + g.points, 0), 'point')} for finding.` : 'It really was very dark.'))
          : h('div.stack', {}, h('p', {}, who), h('button.btn.hot', { type: 'button', onclick: enter }, guessed(day).length || Object.keys(m.got).length ? 'Carry on' : 'Into the dark'), h('button.text', { type: 'button', onclick: () => teach() }, 'How to play'))),
      isToday ? tomorrow(later, day) : '',
      d.yours ? verdicts(later, d.yours) : '',
      d.open && d.board.length ? h('section', {}, h('div.head', {}, h('h2', {}, isToday ? 'Today' : 'That night'), h('span', {}, 'Points')), h('ul.list', {}, d.board.map((p, i) => h(p.id === me().id ? 'li.me' : 'li', {}, h('span.place', {}, i && d.board[i - 1].score === p.score ? '' : String(i + 1)), face(p.color, 34, i ? 'ok' : 'happy'),
        h('div.who', {}, h('b', {}, p.name + (p.id === me().id ? ' (you)' : '')), h('small', {}, `${p.found} for finding, ${p.hidden} for hiding`)), h('span.num', {}, String(p.score)))))) : '',
      d.wall.length ? h('section', {}, h('h2', {}, 'With the lights on'), h('div.wall', {}, d.wall.map((w) => h('figure', {}, picture(later, 'paper', `${a(w.word)}, drawn by ${w.by.name}`, w.lines, { on: true }),
        h('figcaption', {}, h('b', {}, w.word), h('small', {}, `${w.by.name}. ${w.tries ? `${w.got} of ${w.tries} found it` : 'Nobody looked'}`)))))) : '',
      !d.open && !isToday ? h('p', {}, 'The points and the rest of the drawings come out a day later.') : '',
      isToday ? h('section.stack', {}, h('h2', {}, 'The Sunday Machine'), h('p', {}, "On Sunday the week's drawings turn solid, and everybody builds a machine out of them to bounce a comet home."), h('button.btn.line', { type: 'button', onclick: () => go('machine') }, 'Have a go on the bench')) : '',
      past(day) || '');
    later.forEach((f) => f());
  }

  /** Your own drawing for tomorrow. Without these there is no game, so it sits right under today's. */
  function tomorrow(later, day) {
    const { drawn } = mineOn(day);
    if (!drawn) return h('section.stack', {}, h('h2', {}, 'Hide one for tomorrow'), h('p', {}, `Draw one of these with your finger: ${dealt(day, me().id).slice(0, 2).map(a).join(', ')} or ${a(dealt(day, me().id)[2])}. Your friends go looking for it tomorrow.`), h(`button.btn${done(day) ? '.hot' : '.line'}`, { type: 'button', onclick: () => go('draw') }, 'Draw it'));
    return h('section.stack', {}, h('h2', {}, 'Hidden for tomorrow'), h('div.hung', {}, picture(later, 'paper', a(drawn.word), drawn.lines, { on: true }),
      h('div', {}, h('b', {}, `Your ${drawn.word}`), h('p', {}, 'Your friends go looking for it tomorrow.'), h('button.text', { type: 'button', onclick: () => go('draw') }, 'Draw it again'))));
  }

  /** What your friends saw of yesterday's drawing, and what they thought it was. */
  function verdicts(later, { word, lines, finds }) {
    const got = finds.filter((f) => f.points).length;
    return h('section', {}, h('div.head', {}, h('h2', {}, `Your ${word}`), h('span', {}, finds.length ? `${got} of ${finds.length} found it` : '')),
      finds.length ? h('ul.list.finds', {}, finds.map((f) => h('li', {}, picture(later, 'paper', `What ${f.name} lit up`, lines, { throws: f.throws, color: f.color }),
        h('div.who', {}, h('b', {}, f.points ? `${f.name} found it` : `“${f.guess[0].toUpperCase()}${f.guess.slice(1)}”`), h('small', {}, `${f.points ? '' : `${f.name}, after `}${plural(f.comets, 'comet')}${f.points ? `, so ${plural(f.comets, 'point')} for you` : ''}`)),
        f.mood === null || f.mood === undefined ? '' : h('span', { role: 'img', 'aria-label': MOODS[f.mood][1] }, face(f.color, 38, MOODS[f.mood][0])))))
        : h('p', { style: { 'margin-top': '8px' } }, `Nobody has been to look for ${BARE.has(word) ? 'them' : 'it'} yet.`));
  }

  function teach(then) {
    const pic = (lines, o) => { const c = h('canvas.paper', { 'aria-hidden': 'true' }); drawStill(c, lines, { width: 84, ...o }); return c; };
    const row = (p, title, text) => h('div.legend.tall', {}, p, h('div', {}, h('b', {}, title), h('p', {}, text)));
    const d = sheet('How to play',
      h('p', {}, 'Something is drawn on the paper, but the lights are off.'),
      h('div.stack', { style: { gap: '18px' } },
        row(pic(RABBIT, { throws: TWO.slice(0, 1), color: kit.color() }), 'Throw comets', 'Swipe across the dark. Your comet slips through the first line it meets, then bounces about, and every line it touches lights up.'),
        row(pic(RABBIT, { throws: TWO, on: true }), 'Say what it is', `You have ${THROWS} comets and one guess. The fewer comets you need, the more points: ${worth(1)} after one, ${worth(THROWS)} after five.`),
        row(pic(RABBIT, { on: true }), 'Hide your own', 'Draw something for tomorrow. When a friend finds it, you get a point for every comet it took. If they never find it, nobody gets anything. So make it hard, but not too hard.')),
      h('button.btn.hot', { type: 'button', onclick: () => { store.set('taughtBump', true); d.close(); then?.(); } }, then ? 'Into the dark' : 'Got it'));
  }

  // ---- In the dark

  function enter() { sound.unlock(); if (store.get('taughtBump')) go('dark'); else teach(() => go('dark')); }

  async function dark(id, day = today()) {
    const isToday = day === today();
    if (!signedIn() || bumpNumber(day) < 1) { go('bump'); return; }
    applyTheme(NIGHT);
    const here = location.hash;
    const wait = setTimeout(() => show(h('div.page', { role: 'status' }, h('h1', {}, 'Turning the lights off'))), 250);
    let d;
    const cached = store.get('bumpDays', {})[day];
    try { d = cached && cached.darks.some((x) => String(x.id) === id) ? cached : await load(day); } catch (e) { toast(e.message); go('bump'); return; } finally { clearTimeout(wait); }
    if (location.hash !== here) return;
    const got = () => mineOn(day).got;
    const next = () => d.darks.find((x) => !got()[x.id]?.guess);
    const x = id ? d.darks.find((o) => String(o.id) === id) : next();
    if (!x || (!isToday && !got()[x.id]?.guess)) { go('bump'); return; }
    const artist = by(x);
    const mine = () => got()[x.id] || {};
    const canvas = h('canvas', { role: 'img', 'aria-label': 'The paper, with the lights off. Swipe across it to throw a comet. With a keyboard, aim with the arrow keys and throw with space.' });
    const left = h('b');
    const unit = h('span');
    const panel = h('div.panel');
    show(h('div.stage.night', {}, h('div.hud', {}, back(isToday ? 'bump' : `bump/${day}`), h('div.title', {}, h('b', {}, `${artist.name} hid this`), h('span', {}, `${d.darks.indexOf(x) + 1} of ${d.darks.length}`)), h('div.count', {}, left, unit)), h('div.desk', {}, canvas), panel));
    let view;
    const count = () => { const n = THROWS - (mine().throws?.length || 0); left.textContent = String(n); unit.textContent = n === 1 ? 'comet' : 'comets'; };
    let pick = null;
    const chips = h('div.chips', { role: 'group', 'aria-label': 'What is it?' }, x.words.map((w) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: (e) => { sfx.tick(); pick = pick === w ? null : w; for (const b of chips.children) b.setAttribute('aria-pressed', String(b === e.currentTarget && pick !== null)); ask(); } }, w)));
    const line = h('div.ask', { 'aria-live': 'polite' });
    /** The line above the words: what to do now, or the button that says it. */
    function ask() {
      const n = mine().throws?.length || 0;
      const quiet = !n || view.flight;
      for (const b of chips.children) b.disabled = quiet;
      if (pick && !quiet) line.replaceChildren(h('button.btn.hot', { type: 'button', onclick: () => answer(pick) }, `It's ${a(pick)}, for ${plural(worth(n), 'point')}`));
      else line.replaceChildren(h('p', {}, view.flight ? '' : !n ? 'Swipe across the dark to throw a comet' : n < THROWS ? `Guess now for ${plural(worth(n), 'point')}, or throw another` : 'That was your last comet. What is it?'));
    }
    function answer(guess) {
      const { throws } = mine();
      const right = guess === x.word;
      keepDark(day, x.id, { guess, right, word: x.word, comets: throws.length, points: right ? worth(throws.length) : 0 });
      send(`bump/${day}`, { dark: x.id, throws, guess }).catch((e) => { if (!e.offline) toast(e.message); });
      view.reveal();
      if (right) sfx.cup(throws.length < 4); else sfx.lost();
      settled(true);
    }
    function settled(fresh = false) {
      const g = mine();
      const n = next();
      const faces = h('div.moods', { role: 'group', 'aria-label': `Send ${artist.name} a face` });
      const paint = () => faces.replaceChildren(...MOODS.map(([mood, label], i) => h('button', { type: 'button', 'aria-label': label, title: label, 'aria-pressed': String(mine().mood === i), onclick: () => {
        keepDark(day, x.id, { mood: i }); paint(); sfx.tick();
        send(`bump/${day}`, { dark: x.id, mood: i }).catch((e) => { if (!e.offline) toast(e.message); });
      } }, face(kit.color(), 40, mood, NIGHT.ink))));
      paint();
      left.textContent = String(g.points);
      unit.textContent = g.points === 1 ? 'point' : 'points';
      panel.replaceChildren(h('div.told', { 'aria-live': 'polite' }, h('h2', {}, g.right ? `Yes, ${a(x.word)}!` : `It was ${a(x.word)}`),
        h('p', {}, g.right ? `${plural(g.points, 'point')}, with ${plural(g.comets, 'comet')}.` : `You said ${a(g.guess)}.${x.by ? ` ${artist.name} will hear about it.` : ''}`)),
      x.by && isToday ? h('div.send', {}, h('span', {}, `Send ${artist.name} a face`), faces) : '',
      !isToday ? h('button.btn.line', { type: 'button', onclick: () => go(`bump/${day}`) }, 'Back')
        : n ? h('button.btn.hot', { type: 'button', onclick: () => go(`dark/${n.id}`) }, 'Next one')
          : mineOn(day).drawn ? h('button.btn.hot', { type: 'button', onclick: () => go('bump') }, 'See the points')
            : h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: () => go('bump') }, 'Points'), h('button.btn.hot', { type: 'button', onclick: () => go('draw') }, 'Now hide yours')));
      if (fresh) panel.querySelector('.btn')?.focus({ preventScroll: true });
    }
    view = new Dark(canvas, x.lines, {
      color: kit.color(), throws: mine().throws || [], on: Boolean(mine().guess),
      // Kept the moment it leaves, so that closing the app doesn't bring a comet back.
      onThrow: (t) => { keepDark(day, x.id, { throws: [...(mine().throws || []), t] }); count(); ask(); },
      onEnd: () => ask(),
    });
    kit.own(view);
    if (window.__peek) window.__dark = view;
    count();
    if (mine().guess) settled(); else { panel.append(line, chips); ask(); }
  }

  // ---- Drawing

  function draw() {
    const day = today();
    if (!signedIn() || bumpNumber(day) < 1) { go('bump'); return; }
    applyTheme(NIGHT);
    const { drawn } = mineOn(day);
    show(h('div.page', {}, h('header.top', {}, h('div', {}, h('h1', {}, 'Hide something'), h('p', {}, drawn ? `This replaces your ${drawn.word}` : 'Your friends go looking for it tomorrow')), back('bump')),
      h('p', {}, 'Pick what to draw. They choose from twelve words, and some of those look very much alike in the dark.'),
      h('div.stack', {}, dealt(day, me().id).map((w) => h('button.word', { type: 'button', onclick: () => { sound.unlock(); board(day, w); } }, h('b', {}, w), h('small', {}, `Also on the list: ${lookalikes(w).join(' and ')}`))))), tabs('today'));
  }

  function board(day, word, strokes = []) {
    const panel = h('div.panel');
    const desk = h('div.desk');
    const left = h('b');
    const unit = h('span', {}, 'ink');
    const title = h('b', {}, `Draw ${a(word)}`);
    const sub = h('span');
    show(h('div.stage.night', {}, h('div.hud', {}, h('button.icon', { type: 'button', 'aria-label': 'Back', onclick: () => (strokes.length ? leave() : draw()) }, kit.icon('back')), h('div.title', {}, title, sub), h('div.count', {}, left, unit)), desk, panel));
    const leave = () => { const d = sheet('Leave the drawing?', h('p', {}, `Your ${word} isn't hidden yet, and it won't be kept.`), h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: () => { d.close(); draw(); } }, 'Leave it'), h('button.btn.hot', { type: 'button', onclick: () => d.close() }, 'Keep drawing'))); };
    const button = (label, onclick, cls = '.line') => h(`button.btn${cls}`, { type: 'button', onclick }, label);
    const ready = () => (strokes.length ? cleanLines(tidy(strokes)) : null);

    function lightsOn() {
      const canvas = h('canvas', { role: 'img', 'aria-label': `A sheet of paper. Draw ${a(word)} with your finger.` });
      desk.replaceChildren(canvas);
      const undo = button('Undo', () => pen.undo(), '.line.small');
      const clear = button('Clear', () => pen.clear(), '.line.small');
      const off = button('Lights off', () => lightsOff(), '.line.small');
      const hide = button('Hide it', act(async () => {
        const lines = ready();
        if (!lines) { toast('Draw a little more first'); return; }
        try { await send(`draw/${day}`, { word, lines }, { replace: true }); } catch (e) { if (!e.offline) throw e; toast(e.message); }
        keep(day, { drawn: { word, lines } });
        hidden(lines);
      }), '.hot');
      const pen = new Pen(canvas, { strokes, onChange: () => {
        left.textContent = `${Math.ceil(pen.left * 100)}%`;
        sub.textContent = !strokes.length ? 'One finger, any way you like' : pen.left <= 0 ? 'The pen is empty' : strokes.length >= STROKES_MAX ? 'No more strokes: undo one first' : `And not ${lookalikes(word).map(a).join(' or ')}`;
        for (const b of [undo, clear]) b.disabled = !strokes.length;
        for (const b of [off, hide]) b.disabled = !ready();
      } });
      kit.swap(pen);
      if (window.__peek) window.__pen = pen;
      unit.hidden = false;
      title.textContent = `Draw ${a(word)}`;
      panel.replaceChildren(h('div.trio', {}, undo, clear, off), hide);
      pen.opts.onChange();
    }
    /** What your friends will get, to throw at as much as you like. */
    function lightsOff() {
      const canvas = h('canvas', { role: 'img', 'aria-label': 'Your drawing with the lights off. Swipe across it to throw a comet.' });
      desk.replaceChildren(canvas);
      const say = () => { const n = dark.used; left.textContent = String(n); unit.textContent = n === 1 ? 'comet' : 'comets'; again.disabled = !n; };
      const again = button('Start again', () => { dark.wipe(); say(); });
      const dark = new Dark(canvas, tidy(strokes), { color: kit.color(), max: 99, onEnd: say, onThrow: say });
      kit.swap(dark);
      if (window.__peek) window.__dark = dark;
      title.textContent = 'This is what they get';
      sub.textContent = 'Throw a few comets at it';
      panel.replaceChildren(h('div.pair', {}, again, button('Lights on', () => { unit.textContent = 'ink'; lightsOn(); }, '.hot')));
      say();
    }
    function hidden(lines) {
      sfx.star();
      const canvas = h('canvas', { role: 'img', 'aria-label': `Your ${word}, about to disappear` });
      desk.replaceChildren(canvas);
      const view = new Dark(canvas, lines, { on: true, max: 0 });
      kit.swap(view);
      setTimeout(() => { view.wipe(); sfx.knock(1); }, 700);
      title.textContent = `Your ${word}`;
      sub.textContent = '';
      left.textContent = ''; unit.textContent = '';
      panel.replaceChildren(h('div.told', {}, h('h2', {}, 'Hidden'), h('p', {}, `Tomorrow your friends go looking for your ${word}. You get a point for every comet it takes them.`)),
        h('div.pair', {}, button('Games', () => go('')), button('Done', () => go('bump'), '.hot')));
    }
    lightsOn();
  }

  // ---- The front page

  return {
    id: 'bump', name: 'Bump in the Dark', short: 'Bump', page, dark, draw, done: () => done(today()), counted: done,
    ready: () => bumpNumber(today()) >= 1,
    begun: () => Object.keys(mineOn(today()).got).length > 0, start: 'Into the dark',
    line: () => {
      const { total } = mineOn(today());
      const n = total && total - guessed(today()).length;
      return `${['', 'One drawing is', 'Two drawings are', 'Three drawings are', 'Four drawings are', 'Five drawings are'][n] || 'Something is'} waiting in the dark. Throw comets to light ${n > 1 ? 'them' : 'it'} up.`;
    },
    finished: () => `You found ${guessed(today()).filter((g) => g.right).length} of ${mineOn(today()).total}.`,
    news: () => {
      const m = mineOn(today());
      if (!done(today())) return null;
      if (!m.drawn) return { line: 'Now hide something for your friends to find tomorrow.', label: 'Draw it', go: () => go('draw') };
      if ((m.looked || 0) > (m.seen || 0)) return { line: `${m.looked === 1 ? 'A friend has' : `${m.looked} friends have`} been looking for your drawing.`, label: 'See how it went', go: () => go('bump') };
      return null;
    },
    /** Takes in what the club's day says. True if the card has to change. */
    hear: ({ darks, looked }) => { const m = mineOn(today()); if (!darks || (m.total === darks && (m.looked || 0) === looked)) return false; keep(today(), { total: darks, looked }); return true; },
    play: () => (signedIn() ? enter() : go('bump')),
    show: (v) => String(v),
    art: () => { const c = h('canvas.paper', { 'aria-hidden': 'true' }); return [c, () => drawStill(c, RABBIT, { throws: TWO, color: kit.color(), width: 118 })]; },
  };
}
