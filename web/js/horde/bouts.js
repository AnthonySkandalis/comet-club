// One fight and nothing else: to practise a boss that you've met, or for your go at the one that is after your club.
import { h, face as comet } from '../ui.js';
import { applyTheme } from '../art.js';
import { signedIn } from '../store.js';
import { THEMES, icon, num, count, option, bar, face, bossPic, tally, crewSheet, steady, land, headsOf } from './base.js';
import { BOSSES, WORLDS, LEADERS, mid } from './data.js';
import { clubTins, WEEKS } from './week.js';

const clock = (secs) => `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
const button = (label, fn, cls = '.btn.line', small = '') => h(`button${cls}`, { type: 'button', onclick: fn }, label, small && h('small', {}, small));
const show = (app, el, ...tabs) => { app.kit.show(steady(el), ...tabs); land(el.querySelector('h1')); };

/** Whoever you've met, in the order in which you meet them. */
export const met = (app) => Object.keys(BOSSES).filter((id) => app.knows('b.' + id));

export function practice(app) {
  const { kit } = app, all = met(app), rest = Object.keys(BOSSES).length - all.length, half = app.sparring, { lead, threat } = app.sparrer;
  const start = (id) => { app.play('go'); app.spar(id); kit.go('horde/practice/play'); };
  show(app, h('div.page.horde.practice', {},
    h('header.top', {}, h('div', {}, h('h1', {}, 'Practice'), h('p', {}, all.length ? 'Any boss you\u2019ve met. Nothing in here counts.' : 'This is where you practise on bosses, once you\u2019ve met one.')), kit.back('horde/home')),
    all.length ? [
      half && button('Carry on', () => { app.play('go'); kit.go('horde/practice/play'); }, '.btn.hot', BOSSES[half.st.bout].name),
      h('section.lead', {}, face('leader', lead, 72), h('p', {}, `${LEADERS[lead].name} leads, with your hideout${threat ? ` at threat level ${threat}` : ''} and the kind of crew you would have by then. It\u2019s a different one every time.`)),
      h('div.offers', {}, all.map((id) => option({ art: bossPic(id, 76), tag: WORLDS[BOSSES[id].world].name, name: BOSSES[id].name, text: BOSSES[id].says, onclick: () => start(id) }))),
      rest > 0 && h('p.small', {}, `${rest === 1 ? 'There\u2019s one' : `There are ${rest}`} more that you haven\u2019t met yet.`),
    ] : [h('div.stand', {}, bossPic('bus', 176, { wide: 1.8, dark: '#1A0F30' })), h('p', {}, 'There\u2019s one at the end of every world.'), button(app.going ? 'Back to your run' : 'New run', () => { app.play('go'); kit.go(app.going ? 'horde/run' : 'horde/new'); }, '.btn.hot')]), kit.tabs('today'));
  app.audio.mood('map', 0);
}

/** How that went. */
export function sparred(app, slot, run) {
  const { st, b } = run, { stats } = st, { kit } = app, B = BOSSES[st.bout], won = st.over === 'won', secs = clock(Math.round(stats.ticks / 60));
  const again = (seed) => () => { app.play('go'); app.spar(st.bout, seed); app.take(app.sparring); };
  applyTheme(THEMES[run.place]);
  show(app, h(`div.page.horde.ending.trip.w${run.place}`, {},
    h('header.top', {}, h('div', {}, h('h1', {}, won ? 'Beaten' : 'It got you'), h('p', {}, won ? `${B.name}, in ${secs}, with ${count(headsOf(b), 'person', 'people')} left.` : `${B.name} had ${Math.max(1, Math.ceil(stats.left * 100))}% left after ${secs}.`)), kit.back('horde/practice')),
    h('div.stand', {}, bossPic(st.bout, 176, { wide: 1.8, fit: 'low' })),
    h('section', {}, h('h2', {}, 'How to'), h('p', {}, B.says)),
    h('div.stack', {}, button('Again', again(st.seed), '.btn.hot', 'With the same crew'), h('div.pair', {}, button('Another crew', again()), button('Another boss', () => { app.play('tick'); kit.go('horde/practice'); }))),
    Object.keys(stats.tally).length > 0 && h('section', {}, h('h2', {}, 'Who did the work'), tally(stats.tally, 6)),
    h('button.text', { type: 'button', onclick: () => crewSheet(run) }, 'Look at the crew once more')));
}
/** A button that takes you straight to one of them. */
export const offer = (app, id) => button(`Practise on ${mid(BOSSES[id].name)}`, () => { document.querySelector('dialog[open]')?.close(); app.play('go'); app.spar(id); app.kit.go('horde/practice/play'); });

// ---- The boss of your club

const day = (app, k, o = { weekday: 'long' }) => app.kit.nice(k, o);
const ago = (app, at) => { const d = new Date(at); return day(app, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); };
/** In a few words, for the front page: what it is, how much is left of it, and what there is to do about it. */
export function clubNews(app) {
  const { club: c, go, bosses } = app, r = go.slot?.result, half = go.slot?.st && !go.slot.books;
  if (!c || !bosses.on) return { name: 'The club\u2019s boss', text: bosses.on ? 'Everybody in the club gets a go at it, once a day.' : `The first one turns up on ${day(app, WEEKS)}, and it\u2019s too big for one person.`, label: bosses.on ? 'Who is it?' : 'How it works' };
  const { name } = BOSSES[c.boss];
  if (c.fell) return { boss: c.boss, name, left: 0, text: `Gone. ${c.fell.by || 'Somebody'} had the last word.`, label: 'Who did what' };
  return { boss: c.boss, name, left: c.left / c.hp, text: `Your club\u2019s boss this week. ${r ? `You took ${num(r.dmg)} off it today.` : half ? 'You\u2019re in the middle of your go.' : 'Your go of today is still open.'}`, label: half ? 'Carry on' : r ? 'Who did what' : 'Have a go', open: !r };
}

export function clubBoss(app) {
  const { kit } = app, box = h('div.stack.bossbox'), h1 = h('h1', {}, 'The club\u2019s boss'), sub = h('p'), { bosses } = app;
  const el = h('div.page.horde.clubboss', {}, h('header.top', {}, h('div', {}, h1, sub), kit.back('horde')), box);
  const begin = () => { app.play('go'); kit.go('horde/boss/play'); };
  const rules = h('p', {}, 'Everybody in the club gets one go a day: eight cards, a new gun, and a good minute with the boss. The cards are the same for everybody. When it falls, there are tins for the whole club, and more for every go you had.');
  const draw = (c, asking) => {
    const { go } = app, r = go.slot?.result, half = go.slot?.st && !go.slot.books, news = go.slot?.st && go.slot.fresh;
    if (!c) { sub.textContent = ''; box.replaceChildren(h('p', {}, asking ? 'Asking the clubhouse\u2026' : 'The clubhouse doesn\u2019t answer. Try again in a moment.'), ...(asking ? [] : [button('Try again', () => clubBoss(app))]), rules); return; }
    const B = BOSSES[c.boss], all = c.players, most = Math.max(1, ...all.map((p) => p.dmg)), mine = all.find((p) => p.id === app.me), days = Math.round((Date.parse(bosses.next) - Date.parse(go.day)) / 864e5);
    h1.textContent = B.name;
    sub.textContent = c.fell ? `Gone since ${ago(app, c.fell.at)}.` : `Your club\u2019s boss${c.level > 1 ? `, level ${c.level}` : ''}. ${days > 1 ? `${days} days to go` : 'It leaves tonight'}.`;
    box.replaceChildren(...[
      h(`div.stand${c.fell ? '.party' : ''}`, {}, bossPic(c.boss, 190, { wide: 1.8, fit: 'low', ...(c.fell && { dark: '#1A0F30' }) })),
      h('div.health', { role: 'img', 'aria-label': `${num(c.left)} of ${num(c.hp)} left` }, h('div', {}, h('b.big', {}, num(c.left)), h('span', {}, `of ${num(c.hp)} left`)), bar(c.left / c.hp, '.red')),
      c.fell && h('p', {}, `${c.fell.by || 'Somebody'} had the last word. ${num(clubTins(c.level, mine?.goes || 0))} tins for you. The next one turns up on ${day(app, bosses.next)}.`),
      half ? button('Carry on', begin, '.btn.hot', 'You\u2019re in the middle of your go') : news ? button('See how you did', begin, '.btn.hot')
        : c.fell ? null : r ? h('p', {}, `You took ${num(r.dmg)} off it today. ${days > 1 ? 'Your next go is tomorrow.' : 'That was your last one.'}`)
          : button('Have your go', begin, '.btn.hot', 'One a day. A couple of minutes'),
      h('section', {}, h('h2', {}, 'Who did what'), all.length ? h('ul.list.goes', {}, all.map((p, i) => h(p.id === app.me ? 'li.me' : 'li', {}, h('span.place', {}, String(i + 1)), comet(p.color, 34, i ? 'ok' : 'happy'), h('div.who', {}, h('b', {}, p.name + (p.id === app.me ? ' (you)' : '')), bar(p.dmg / most), h('small', {}, `${count(p.goes, 'go', 'goes')}${p.today ? ', one of them today' : ''}`.replace('1 go, one of them today', '1 go, today'))), h('span.num', {}, num(p.dmg))))) : h('p', {}, 'Nobody yet. Somebody has to be the first.')),
      !c.fell && r && button('Tell the others', () => app.callOut(`I took ${num(r.dmg)} off ${mid(B.name)}. ${num(c.left)} to go. Your turn.`)),
      !c.fell && h('section', {}, h('h2', {}, 'How to'), h('p', {}, B.says)),
      h('section', {}, h('h2', {}, 'How it works'), rules, !c.fell && h('p', {}, `Right now that\u2019s ${num(clubTins(c.level, 0))} tins, and 50 more for every go. Every time you beat one, the next is a little bigger.`)),
      c.last && h('p.small', {}, `Last week: ${BOSSES[c.last.boss]?.name || 'somebody else'}, ${c.last.fell ? 'beaten' : 'who got away'}.`),
    ].filter(Boolean));
  };
  show(app, el, kit.tabs('today'));
  app.audio.mood('title');
  if (!signedIn()) { box.replaceChildren(h('div.stand', {}, bossPic('butcher', 176, { wide: 1.8, fit: 'low' })), rules, kit.needClub('This one needs a club. It\u2019s too big for one person.')); return; }
  if (!bosses.on) { box.replaceChildren(h('div.stand', {}, bossPic('butcher', 176, { wide: 1.8, dark: '#1A0F30' })), h('p', {}, h('b', {}, `The first one turns up on ${day(app, WEEKS, { weekday: 'long', day: 'numeric', month: 'long' })}.`)), rules); return; }
  draw(app.club, true);
  app.hearBoss().then((c) => { if (el.isConnected) draw(c); }, () => { if (el.isConnected && !app.club) draw(null); });
}

/** What your go came to. */
export function swung(app, slot, run) {
  const { st, b } = run, { stats } = st, { kit } = app, B = BOSSES[st.bout], dead = !stats.left, secs = clock(Math.round(stats.ticks / 60)), { points } = stats;
  const rest = h('span'), total = h('b.big', { style: { '--n': String(num(points).length) } }, num(points)), won = h('div');
  const tell = (r) => {
    const left = r ? r.left : Math.max(0, Math.round(st.club.left * 1000) - points);
    rest.textContent = left ? `${num(left)} to go.` : r ? 'And that was the last of it.' : 'That should have been the last of it.';
    if (!left && !won.firstChild) { won.append(h('div.stand.party', {}, bossPic(st.bout, 176, { wide: 1.8, fit: 'low', dark: '#1A0F30' }))); if (slot.fresh) app.play('fanfare'); }
  };
  if (!slot.books) app.settle(slot);
  slot.hear = tell;
  applyTheme(THEMES[run.place]);
  show(app, h(`div.page.horde.ending.trip.w${run.place}`, {},
    h('header.top', {}, h('div', {}, h('h1', {}, dead ? 'Down it goes' : st.over === 'won' ? 'Time\u2019s up' : 'It got you'), h('p', {}, dead || st.over === 'won' ? `${count(headsOf(b), 'person', 'people')} came back.` : `After ${secs}. What you did to it stays done.`)), kit.back('horde/boss')),
    won, h('div.total', {}, total, h('span', {}, `off ${mid(B.name)}`), rest),
    h('div.stack', {}, button('Who did what', () => { app.play('tick'); kit.go('horde/boss'); }, '.btn.hot')),
    Object.keys(stats.tally).length > 0 && h('section', {}, h('h2', {}, 'Who did the work'), tally(stats.tally, 6)),
    h('button.text', { type: 'button', onclick: () => crewSheet(run) }, 'Look at the crew once more')));
  tell(slot.told);
  if (slot.fresh) app.seenGo(slot);
}
