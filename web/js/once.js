// All At Once: the pages. Everybody in the club slides stones onto one table, hours apart but in the same ten seconds.
import { Slide, tableOfDay, onceNumber, stonesOn, outcome, ONCE_EPOCH, LAST, TICKS, TRIES } from './once-engine.js';
import { Table, drawStill } from './once-view.js';
import { addDays } from './engine.js';
import { themeFor, applyTheme, COLORS, drawComet } from './art.js';
import { store, api, signedIn, send, flushOutbox } from './store.js';
import { sound, play as sfx } from './sound.js';
import { h, toast, act, face, sheet } from './ui.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const landed = (p) => (p === 10 ? 'Dead centre' : p ? plural(p, 'point') : 'Off the edge');

export function createOnce(kit) {
  const { show, go, tabs, icon, nice, today, inviteUrl, needClub, nudgeInstall, back } = kit;
  const me = () => store.get('me');
  const mineOn = (day) => store.get(`once.${day}`, {}); // { tries, open, secret, seen, closes }
  const keep = (day, x) => store.set(`once.${day}`, { ...mineOn(day), ...x });
  const done = (day) => Boolean(mineOn(day).secret);
  const openOnly = (players) => players.map(({ id, open }) => ({ id, open }));

  /** What the clubhouse knows about a day, or what it said last time if there is no connection. */
  async function load(day) {
    await flushOutbox();
    const cache = store.get('onceTables', {});
    let d;
    try { d = await api('GET', `once/${day}`); } catch (e) { if (e.offline && cache[day]) return cache[day]; throw e; }
    store.set('onceTables', Object.fromEntries(Object.entries({ ...cache, [day]: d }).sort().slice(-3)));
    const mine = d.players.find((p) => p.id === me().id);
    keep(day, { closes: d.closes, again: d.again, ...(d.thrown && mine ? { open: mine.open, secret: mine.secret } : {}) });
    return d;
  }
  const peopleOf = (d) => Object.fromEntries([...d.players.map((p) => [p.id, { name: p.name, color: p.color }]), [me().id, { name: 'you', color: kit.color() }]]);
  const closesAt = (d, day) => {
    const at = new Date(d.closes);
    const time = at.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    return Math.abs(at - new Date(`${addDays(day, 1)}T00:00:00`)) < 60000 ? 'at midnight' : `at ${time}, when the day is over for everyone`;
  };

  // ---- Pages

  const heading = (day) => h('header.top', {}, h('div', {}, h('h1', {}, 'All At Once'), h('p', {}, `No. ${onceNumber(day)}, ${tableOfDay(day).name}`)), back(day === today() ? '' : 'once'));
  function past(day) {
    const n = Math.min(20, onceNumber(day) - 1);
    return n > 0 && h('section', {}, h('h2', {}, 'Past tables'), h('div.past', {}, Array.from({ length: n }, (_, i) => {
      const d = addDays(day, -1 - i);
      const t = themeFor(d);
      return h('button', { type: 'button', style: { background: t.bg, color: t.ink, 'border-color': t.ink }, 'aria-label': `Table ${onceNumber(d)}`, onclick: () => go(`once/${d}`) }, String(onceNumber(d)), h('small', {}, nice(d, { day: 'numeric', month: 'short' })));
    })));
  }
  const rows = (list, small) => h('ul.list', {}, list.map((p, i) => h(p.id === me().id ? 'li.me' : 'li', {}, h('span.place', {}, String(i && list[i - 1].score === p.score && list[i - 1].dist === p.dist ? '' : i + 1)), face(p.color, 34, i ? 'ok' : 'happy'),
    h('div.who', {}, h('b', {}, p.name + (p.id === me().id ? ' (you)' : '')), h('small', {}, small(p))), h('span.num', {}, String(p.score)))));

  async function page(day = today()) {
    applyTheme(themeFor(day));
    const body = h('div.stack', { style: { gap: '26px' } });
    show(h('div.page', {}, heading(day), body), tabs('today'));
    const table = tableOfDay(day);
    if (!signedIn()) {
      const pic = h('canvas.felt', { 'aria-hidden': 'true' });
      body.append(pic, needClub('Everybody in a club slides stones onto the same table. You throw at different times of the day, but all the stones move in the same ten seconds.'));
      drawStill(pic, table, themeFor(day), DEMO);
      return;
    }
    body.append(h('p', { role: 'status' }, 'Setting the table'));
    let d;
    try { d = await load(day); } catch (e) { if (body.isConnected) body.replaceChildren(h('div.empty', {}, e.message), past(day) || ''); return; }
    if (!body.isConnected) return;
    if (d.over) ended(day, d, table, body); else waiting(day, d, table, body);
  }

  const canvasFor = (body, day, table, opts) => {
    const canvas = h('canvas.felt', { role: 'img', 'aria-label': `The table: ${table.name}` });
    body.prepend(canvas);
    const view = new Table(canvas, table, themeFor(day), opts);
    kit.own(view);
    return view;
  };

  /** The day is not over yet. */
  function waiting(day, d, table, body) {
    const people = peopleOf(d);
    const seat = Math.max(0, d.players.findIndex((p) => p.id === me().id));
    const others = d.players.filter((p) => p.id !== me().id);
    const hidden = d.players.flatMap((p, i) => (p.id === me().id ? [] : [{ seat: i }]));
    if (!d.thrown) {
      body.replaceChildren(
        h('p', {}, others.length ? `${others.length === 1 ? `${others[0].name} has` : `${plural(others.length, 'friend')} have`} thrown already. You slide with them.` : 'Nobody has thrown yet, except for Halley, who always leaves three stones lying about.'),
        h('div.stack', {}, h('button.btn.hot', { type: 'button', onclick: sit }, mineOn(day).tries?.length ? 'Back to your seat' : 'Take your seat'), h('button.text', { type: 'button', onclick: () => teach() }, 'How to play')),
        past(day) || '');
      const view = canvasFor(body, day, table, { seat: Math.min(9, d.players.length), people, me: me().id, hidden });
      view.mute = true;
      view.start(stonesOn(table, openOnly(d.players)), { loop: true });
      return;
    }
    const known = d.players.map(({ id, open, secret }) => ({ id, open, secret }));
    const now = outcome(table, known);
    const was = d.was;
    const open = outcome(table, openOnly(d.players)).find((o) => o.id === me().id).open;
    const list = d.players.map((p) => ({ ...p, ...now.find((o) => o.id === p.id) })).sort((a, b) => b.score - a.score || a.dist - b.dist);
    const mine = now.find((o) => o.id === me().id);
    body.replaceChildren(
      h('button.btn.line', { type: 'button', onclick: () => { sound.unlock(); view.start(stonesOn(table, known)); } }, 'Watch it again'),
      d.again ? h('div.stack', {}, h('p', {}, h('b', {}, open ? `Somebody pushed your open stone from ${was} down to ${open}.` : `Somebody knocked your open stone off the table. It was worth ${was}.`), ' You may throw your secret stone again, once.'), h('button.btn.hot', { type: 'button', onclick: sit }, 'Throw it again')) : '',
      h('section', {}, h('div.head', {}, h('h2', {}, 'As it stands'), h('span', {}, 'Points')), rows(list, (p) => (p.id === me().id ? `${mine.open} and ${mine.secret} for the secret one` : 'Secret stone still to come')),
        h('p', { style: { 'margin-top': '12px' } }, `The table closes ${closesAt(d, day)}. Then the secret stones come out, and everything slides one last time.`)),
      h('button.text', { type: 'button', onclick: () => teach() }, 'How to play'),
      past(day) || '');
    const view = canvasFor(body, day, table, { seat, people, me: me().id, hidden });
    view.start(stonesOn(table, known));
    view.skip();
  }

  /** The day is over: one last slide with everything in it, and only then the points. */
  function ended(day, d, table, body) {
    const isToday = day === today();
    const next = !isToday && onceNumber(today()) >= 1 && h('button.btn', { type: 'button', onclick: () => go('once') }, done(today()) ? "Today's table" : "Throw on today's table");
    if (!d.players.length) { body.replaceChildren(h('p', {}, isToday ? 'The table has closed, and nobody threw.' : 'Nobody threw that day.'), next || '', past(day) || ''); return; }
    const people = peopleOf(d);
    const seat = Math.max(0, d.players.findIndex((p) => p.id === me().id));
    const stones = stonesOn(table, d.players);
    const split = outcome(table, d.players);
    const without = outcome(table, openOnly(d.players));
    const fresh = !mineOn(day).seen;
    const under = h('div.stack', { style: { gap: '26px' } });
    const watch = () => { sound.unlock(); view.start(stones); under.replaceChildren(h('button.btn.line', { type: 'button', onclick: () => { view.skip(); results(); } }, 'Skip to the end')); };
    function results() {
      keep(day, { seen: true });
      const [first, second] = d.board;
      const tie = second && second.score === first.score && second.dist === first.dist;
      const title = tie ? `A tie at ${first.score}` : `${first.id === me().id ? 'You win' : `${first.name} wins`} with ${first.score}`;
      under.replaceChildren(
        h('div', { 'aria-live': 'polite' }, h('h2', {}, title), h('p', { style: { 'margin-top': '6px' } }, story())),
        h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: watch }, 'Watch again'), h('button.btn', { type: 'button', onclick: share(day, d) }, 'Share')),
        next || '',
        h('section', {}, h('div.head', {}, h('h2', {}, 'Points'), h('span', {}, 'Both stones')), rows(d.board, (p) => { const o = split.find((x) => x.id === p.id); return o ? `${o.open} and ${o.secret} for the secret one` : 'At the second table'; })),
        past(day) || '');
    }
    /** What the secret stones did to the table everybody thought they knew. */
    function story() {
      const slide = view.slide.over ? view.slide : new Slide(table, stones).finish();
      const drops = split.map((o) => ({ id: o.id, to: o.open, from: without.find((x) => x.id === o.id).open })).sort((a, b) => (b.from - b.to) - (a.from - a.to));
      const [worst] = drops;
      const name = (id) => (id === me().id ? 'you' : people[id].name);
      if (worst.from - worst.to >= 2) {
        const i = slide.stones.findIndex((s) => s.kind === 'open' && s.by === worst.id);
        const by = slide.stones[slide.stones[i].by2];
        const how = worst.to ? `from ${worst.from} down to ${worst.to}` : `off the table, from ${worst.from}`;
        if (by?.kind === 'secret' && by.by !== worst.id) return `${by.by === me().id ? 'Your' : `${name(by.by)}’s`} secret stone sent ${name(worst.id)} ${how}.`;
        return `Then the secret stones came out, and ${name(worst.id)} went ${how}.`;
      }
      const best = [...drops].sort((a, b) => (b.to - b.from) - (a.to - a.from))[0];
      if (best.to - best.from >= 2) return `The secret stones did ${name(best.id)} a favour: from ${best.from} up to ${best.to}.`;
      return 'The secret stones changed very little. Suspicious.';
    }
    body.replaceChildren(under);
    const view = canvasFor(body, day, table, { seat, people, me: me().id, onOver: () => results() });
    if (fresh) watch(); else { view.start(stones); view.skip(); results(); view.told = true; }
  }

  const share = (day, d) => act(async () => {
    const i = d.board.findIndex((r) => r.id === me().id);
    const text = `All At Once No. ${onceNumber(day)}, ${tableOfDay(day).name}: ${i < 0 ? `${d.board[0].name} won with ${d.board[0].score}` : `${nth(i + 1)} of ${d.board.length} with ${plural(d.board[i].score, 'point')}`} 🥌`;
    const url = inviteUrl();
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Copied. Paste it to your friends.'); }
  });

  function teach(then) {
    const pic = (fn) => { const c = h('canvas', { width: 174, height: 174, 'aria-hidden': 'true' }); const g = c.getContext('2d'); g.scale(3, 3); g.translate(29, 29); fn(g); return c; };
    const row = (p, title, text) => h('div.legend', {}, p, h('div', {}, h('b', {}, title), h('p', {}, text)));
    const t = themeFor(today());
    const still = h('canvas', { width: 58, height: 58, 'aria-hidden': 'true' });
    drawStill(still, tableOfDay(ONCE_EPOCH), t, DEMO, 0, 58);
    const mine = COLORS[kit.color()];
    const d = sheet('How to play',
      h('p', {}, 'Everybody in the club slides stones onto the same table. You throw at different times of the day, but all the stones move in the same ten seconds.'),
      h('div.stack', {},
        row(still, 'Pick your moment', 'The ten seconds play over and over. Pull back anywhere, and let go when the time is right. Your stone can still hit one that was thrown at breakfast.'),
        row(pic((g) => drawComet(g, 0, 0, mine, t.ink, { r: 20, mood: 'happy' })), 'The open stone', `Everybody can see it. You get ${TRIES} tries, and keep the one you like.`),
        row(pic((g) => { drawComet(g, 0, 0, mine, t.ink, { r: 20, mood: 'fly' }); g.fillStyle = t.ink; g.beginPath(); g.arc(16, -16, 10, 0, 7); g.fill(); g.fillStyle = t.bg; g.font = '14px Dela'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 16, -15); }), 'The secret stone', 'One go. Nobody sees it until the day is over, when all the secret stones come out and the table slides one last time.'),
        row(pic((g) => { drawComet(g, -11, 4, COLORS[2], t.ink, { r: 17, mood: 'ok' }); drawComet(g, 17, 10, COLORS[4], t.ink, { r: 10, mood: 'cross' }); }), 'First or last?', 'Whoever throws later knows more. So an open stone grows a little each time somebody throws after it, and if it gets pushed out of its points, you may throw your secret stone again.')),
      h('p', {}, 'Where your two stones come to rest is what you score: 10 in the middle, then 5, 3 and 1.'),
      h('button.btn.hot', { type: 'button', onclick: () => { store.set('taughtOnce', true); d.close(); then?.(); } }, then ? 'Take your seat' : 'Got it'));
  }

  // ---- Throwing

  function sit() { sound.unlock(); if (store.get('taughtOnce')) go('throw'); else teach(() => go('throw')); }

  /** What your stone did to everybody else's. before and after are points, stone by stone. */
  function gossip(stones, before, after, people) {
    const moves = stones.flatMap((s, i) => (s.by === null || s.by === me().id || before[i] === after[i] ? [] : [{ name: people[s.by].name, from: before[i], to: after[i] }]));
    const hurt = moves.filter((m) => m.to < m.from).sort((a, b) => (b.from - b.to) - (a.from - a.to));
    const help = moves.filter((m) => m.to > m.from).sort((a, b) => (b.to - b.from) - (a.to - a.from));
    if (hurt.length) {
      const [a] = hurt;
      return `${a.to ? `You pushed ${a.name} from ${a.from} down to ${a.to}.` : `You knocked ${a.name} off the table, and out of ${plural(a.from, 'point')}.`}${hurt.length > 1 ? ` ${hurt[1].name} got it too.` : ''}`;
    }
    if (help.length) return `You helped ${help[0].name} from ${help[0].from} up to ${help[0].to}. How kind.`;
    return stones.some((s) => s.by !== null && s.by !== me().id) ? 'Nobody else’s points changed.' : '';
  }

  async function seat() {
    const day = today();
    if (!signedIn() || onceNumber(day) < 1) { go('once'); return; }
    const theme = themeFor(day);
    applyTheme(theme);
    const wait = setTimeout(() => show(h('div.page', { role: 'status' }, h('h1', {}, 'Finding your seat'))), 250);
    let d;
    try { d = await load(day); } catch (e) { toast(e.message); go('once'); return; } finally { clearTimeout(wait); }
    if (location.hash !== '#throw') return;
    if (d.over || (d.thrown && !d.again) || (done(day) && !d.thrown)) { go('once'); return; }

    const table = tableOfDay(day);
    const people = peopleOf(d);
    const list = openOnly(d.players);
    const chair = d.thrown ? list.findIndex((p) => p.id === me().id) : list.length % 10;
    const withMe = (open) => stonesOn(table, d.thrown ? list : [...list, { id: me().id, open }]);
    const tries = d.thrown ? [] : mineOn(day).tries || [];
    const pointsOf = (t) => { const s = new Slide(table, withMe(t)).finish(); return s.points(s.stones.length - 1); };

    const canvas = h('canvas', { role: 'img', 'aria-label': 'The table. Pull back anywhere and let go to throw. With a keyboard, use the arrow keys and space.' });
    const title = h('b');
    const sub = h('span');
    const left = h('b', {}, '10');
    const unit = h('span', {}, 'seconds');
    const marks = h('div.when', { 'aria-hidden': 'true' });
    const hint = h('p');
    const foot = h('div.foot', {}, marks, hint);
    const box = h('div.stage.slide', {}, canvas, h('div.hud', {}, back('once'), h('div.title', {}, title, sub), h('div.count', {}, left, unit)), foot);
    show(box);
    let kind;
    let base;
    let before;
    let shown = '';
    let sending = null;
    const view = new Table(canvas, table, theme, {
      stage: true, top: 62, bottom: 132, seat: chair, people, me: me().id, hidden: list.flatMap((p, i) => (p.id === me().id ? [] : [{ seat: i }])),
      onTick(slide) {
        marks.style.setProperty('--t', String(Math.min(1, slide.tick / LAST)));
        const text = String(Math.max(0, Math.ceil((LAST - slide.tick) / TICKS)));
        if (text !== shown) { shown = text; left.textContent = text; if (view.kind && Number(text) <= 3 && Number(text) > 0 && view.aim) sfx.tick(); }
      },
      onThrow(t) {
        hint.textContent = 'Hold a finger down to speed up';
        mark(t[0], face(kit.color(), 26, 'fly'), 'mine');
        // Kept the moment it leaves: closing the app does not take a throw back.
        if (kind === 'open') { tries.push(t); keep(day, { tries }); return; }
        const body = d.thrown ? { secret: t } : { open: mineOn(day).open, secret: t };
        keep(day, { secret: t, again: false });
        sending = send(`once/${day}`, body).then((r) => ({ ok: r }), (e) => ({ error: e }));
      },
      onOver: (slide) => (kind === 'open' ? judge(slide) : finish(slide)),
    });
    kit.own(view);
    if (location.hash.includes('debug') || window.__peek) window.__table = view;

    const mark = (at, node, cls = '') => marks.append(h(`i${cls ? `.${cls}` : ''}`, { style: { left: `${(at / LAST) * 100}%` } }, node));
    function phase(k) {
      kind = k;
      box.querySelector('.verdict')?.remove();
      foot.hidden = false;
      base = k === 'open' ? withMe([0, 0, -100]).slice(0, -1) : withMe(mineOn(day).open);
      const quiet = new Slide(table, base).finish();
      before = base.map((_, i) => quiet.points(i));
      title.textContent = k === 'open' ? `Your open stone` : 'Your secret stone';
      sub.textContent = k === 'open' ? `Try ${tries.length + 1} of ${TRIES}` : d.thrown ? 'Once more, one go' : 'One go. Nobody sees it today.';
      hint.textContent = 'Pull back anywhere, and let go when the moment is right';
      marks.replaceChildren(h('b'));
      base.forEach((s) => mark(s.at, s.by === null ? h('u') : face(people[s.by].color, 22, 'ok')));
      view.start(base, { aim: k === 'open' ? 'open' : 'secret' });
    }
    const verdict = (...kids) => {
      foot.hidden = true;
      const v = h('div.verdict', { role: 'dialog', 'aria-label': 'How it went' }, ...kids);
      box.append(v);
      v.querySelector('button')?.focus({ preventScroll: true });
    };
    const settle = (t) => { keep(day, { open: t }); phase('secret'); };

    /** After a try with the open stone: keep it, keep an earlier one, or go again. */
    function judge(slide) {
      const t = tries.at(-1);
      const points = slide.points(slide.stones.length - 1);
      if (points === 10) sfx.cup(true); else if (points) sfx.star();
      choose(points, gossip(base, before, base.map((_, i) => slide.points(i)), people), t);
    }
    function choose(points, text, t) {
      const spare = TRIES - tries.length;
      const earlier = tries.map((x, i) => ({ x, i, p: pointsOf(x) })).filter((o) => o.x !== t);
      sub.textContent = spare > 0 ? `Try ${tries.length} of ${TRIES}` : 'No tries left';
      verdict(h('h2', {}, landed(points)), h('p', {}, `${points === 10 ? 'Ten points. ' : ''}${text}`),
        h('button.btn', { type: 'button', onclick: () => settle(t) }, 'Keep it'),
        spare > 0 && h('button.btn.line', { type: 'button', onclick: () => phase('open') }, `Try again, ${spare} left`),
        earlier.length > 0 && h('div.pair', {}, earlier.map((o) => h('button.btn.line.small', { type: 'button', onclick: () => settle(o.x) }, `Keep try ${o.i + 1}: ${o.p}`))));
    }

    async function finish(slide) {
      const at = slide.stones.findIndex((s) => s.kind === 'open' && s.by === me().id);
      const [open, secret] = [slide.points(at), slide.points(slide.stones.length - 1)];
      const text = gossip(base, before, base.map((_, i) => slide.points(i)), people);
      const more = h('p', { 'aria-live': 'polite' }, `${text} ${list.length > (d.thrown ? 1 : 0) ? 'There are other secret stones out there.' : 'Your friends still have all day to spoil it.'} The table closes ${closesAt(d, day)}.`.trim());
      if (open + secret >= 10) sfx.cup(true); else if (open + secret) sfx.star();
      verdict(h('h2', {}, `${open + secret} as it stands`), h('p', {}, `${open} for the open stone, ${secret} for the secret one.`), more,
        h('button.btn', { type: 'button', onclick: () => go('once') }, 'See the table'), h('button.btn.line', { type: 'button', onclick: () => go('') }, 'Other games'), nudgeInstall('when somebody moves your stone'));
      const r = await sending;
      if (r?.error) more.textContent = r.error.message;
      else if (r && !d.thrown && r.ok.players.findIndex((p) => p.id === me().id) !== chair) more.textContent = 'Somebody else threw at the very same moment, so things have shifted a little. Have a look at the table.';
    }

    if (d.thrown) phase('again');
    else if (mineOn(day).open) phase('secret');
    else if (tries.length >= TRIES) { phase('open'); view.start(withMe(tries.at(-1))); view.skip(); view.told = true; choose(pointsOf(tries.at(-1)), 'That was your last try. Which one is it?', tries.at(-1)); } else phase('open');
  }

  // ---- The front page

  const lastNight = () => { const y = addDays(today(), -1); const m = mineOn(y); return m.secret && !m.seen && (!m.closes || Date.parse(m.closes) <= Date.now()) ? y : null; };
  return {
    id: 'once', name: 'All At Once', short: 'Once', page, seat, done: () => done(today()), counted: done,
    ready: () => onceNumber(today()) >= 1,
    begun: () => Boolean(mineOn(today()).tries?.length), start: 'Take your seat',
    line: () => `Everybody's stones, the same ten seconds. Today: ${tableOfDay(today()).name}.`,
    finished: () => 'Your stones are in. The secret ones come out at midnight.',
    more: 'The table',
    /** Last night's slide goes first. */
    news: () => {
      const y = lastNight();
      if (y) return { line: "Last night's slide is in. See what the secret stones did.", label: 'Watch it', go: () => { sound.unlock(); go(`once/${y}`); } };
      return mineOn(today()).again ? { line: 'Somebody pushed your stone about. You may throw your secret one again.', label: 'Throw it again', go: sit } : null;
    },
    /** Takes in what the club's day says. True if the card has to change. */
    hear: ({ again }) => { if (Boolean(mineOn(today()).again) === Boolean(again)) return false; keep(today(), { again: Boolean(again) }); return true; },
    play: () => (signedIn() ? sit() : go('once')),
    show: (v) => String(v),
    art: () => { const c = h('canvas', { 'aria-hidden': 'true' }); return [c, () => drawStill(c, tableOfDay(today()), themeFor(today()), DEMO, 0, 118)]; },
  };
}
/** A few imaginary friends for pictures. */
const DEMO = [{ id: 1, color: 0, open: [100, 1, -92] }, { id: 2, color: 5, open: [420, 9, -96] }, { id: 3, color: 3, open: [700, -14, -84] }];
