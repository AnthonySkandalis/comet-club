// Everything around a run: the front page with the ad on it, the hideout, the leaders, the book, and the road of the day.
import { h, toast } from '../ui.js';
import { api, signedIn, flushOutbox } from '../store.js';
import { addDays } from '../engine.js';
import { icon, num, count, option, pips, bar, face, beast, bossPic, pic, note, toRank, steady, land } from './base.js';
import { LEADERS, HIDEOUT, THREATS, RANKS, RANK_SAYS, SPECIALISTS, DUOS, PERKS, RELICS, PARTS, ZOMBIES, TRAITS, BOSSES, WORLDS, ROWS, mid, both } from './data.js';
import { DEEDS, keyTo } from './save.js';
import { costOf, seedOf, HORDE_EPOCH } from './rules.js';
import { FAIR, MODES } from './run.js';
import { advert } from './play.js';
import { goal, nearest } from './trip.js';
import { flags } from './map.js';
import { met, offer, clubNews } from './bouts.js';

const sheetButton = (label, fn, cls = '.btn.line') => h(`button${cls}`, { type: 'button', onclick: fn }, label);
const page = (app, name, title, text, to, ...nodes) => {
  const h1 = h('h1', {}, title);
  app.kit.show(steady(h(`div.page.horde.${name}`, {}, h('header.top', {}, h('div', {}, h1, text && h('p', {}, text)), app.kit.back(to)), ...nodes)), app.kit.tabs('today'));
  land(h1);
};

// ---- The front page

export function hub(app) {
  const { kit } = app, { going, due, left, tale: T } = app, today = kit.today();
  const day = app.daily(today), D = LEADERS[day.leader], r = day.slot?.result, half = day.slot?.st && !day.slot.books, news = day.slot?.st && day.slot.fresh;
  const says = h('b.fail2', { 'aria-hidden': 'true' }), hand = h('i.hand', { 'aria-hidden': 'true' }), canvas = h('canvas', { 'aria-hidden': 'true' });
  const box = h('div.advert', { role: 'img', 'aria-label': 'The game, playing itself. Badly.' }, canvas, says, hand);
  const w = going && app.where(going.st);
  const nook = (to, art, name, text, dot) => h('button.nook', { type: 'button', onclick: () => { app.play('tick'); kit.go(to); } }, h('span.art2', {}, art), h('b', {}, name), h('small', {}, text), dot && h('i.new', { 'aria-label': 'Something new' }));
  const met = T.seen('s') + T.seen('r') + T.seen('z') + T.seen('b') + T.seen('d'), all = [SPECIALISTS, RELICS, ZOMBIES, BOSSES, DUOS].reduce((n, o) => n + Object.keys(o).length, 0);
  // What your club is up against, as soon as the clubhouse has said so.
  const foe = h('section.daily', { hidden: true });
  const drawFoe = () => {
    if (foe.hidden = !signedIn()) return;
    const n = clubNews(app);
    foe.replaceChildren(bossPic(n.boss || 'butcher', 88, n.left ? {} : { dark: '#1A0F30' }), h('div', {}, h('h2', {}, n.name), h('p', {}, n.text), n.left > 0 && bar(n.left, '.red'), h('button.btn.small.line', { type: 'button', onclick: () => { app.play('tick'); kit.go('horde/boss'); } }, n.label)));
  };
  drawFoe();
  page(app, 'hub', 'As Advertised', 'The game from the ads. Only this one exists.', '',
    box,
    h('section.stack', {},
      going ? h('button.btn.hot.go2', { type: 'button', onclick: () => { app.play('go'); kit.go('horde/run'); } }, 'Carry on', h('small', {}, `${LEADERS[w.leader].name}, ${w.place}, stop ${Math.max(1, w.stop)}${w.of && w.stop <= w.of ? ` of ${w.of}` : ''}`))
        : [due && h('button.btn.hot', { type: 'button', onclick: () => kit.go('horde/run') }, 'See how you did', h('small', {}, `${LEADERS[due.st.b.leader].name}\u2019s run is over`)),
          h(`button.btn${due ? '.line' : '.hot'}`, { type: 'button', onclick: () => { app.play('go'); kit.go('horde/new'); } }, T.n.runs ? 'New run' : 'Play')],
      going && h('button.text', { type: 'button', onclick: () => { const d = note('Call it a day?', h('p', {}, `${LEADERS[w.leader].name} goes home with ${count(w.crew, 'person', 'people')}. You get the tins for how far you got, and the run is over.`), sheetButton('Stop this run', () => { d.close(); if (app.going) app.giveUp(app.going); kit.go('horde/run'); }, '.btn.hot'), sheetButton('Keep going', () => d.close())); } }, 'Stop this run')),
    h('section.daily', {}, face('leader', day.leader, 88), h('div', {}, h('h2', {}, 'Today\u2019s road'),
      h('p', {}, r ? `${num(r.score)} points${r.elsewhere ? '' : `, ${count(r.stops, 'stop')}`}. ` : half ? `You\u2019re at stop ${Math.max(1, day.slot.st.been.length)}. It counts, however long it takes.` : `${D.name} leads. The same road and the same cards for everybody, and one go.`),
      h('button.btn.small.line', { type: 'button', onclick: () => { app.play('go'); kit.go(half || news ? `horde/${today}/play` : r || !T.n.runs ? `horde/${today}` : 'horde/today/play'); } }, news ? 'See how you did' : r ? 'Leaderboard' : half ? 'Carry on' : 'Take the road'),
      left && h('button.text', { type: 'button', onclick: () => { app.play('go'); kit.go(`horde/${left}/play`); } }, `${app.daily(left).slot.books ? 'See how you did on' : 'You\u2019re still on'} ${kit.nice(left, { weekday: 'long' })}\u2019s road`))),
    foe,
    h('div.nooks', {},
      nook('horde/home', pic([['y_fire', 0, 0], ['y_bunks', 0.2, 1.6, 0.1, 0.9]], { size: 74, tall: 1.9, yaw: 0.2 }), 'Hideout', `${num(app.tins)} tins`, app.cheap),
      nook('horde/crew', face('leader', app.lead || 'sarge', 74), 'Leaders', `${app.open.leaders.length} of ${Object.keys(LEADERS).length}`),
      nook('horde/book', face('relic', 'gnome', 74), 'The book', `${met} of ${all} seen`),
      nook('horde/book/deeds', pic('r_trophy', { size: 74, tall: 1.2, yaw: 0.2 }), 'Deeds', `${Object.keys(app.meta.deeds).length} of ${Object.keys(DEEDS).length} done`)),
    kit.leaderboard('Records', async (scope) => (await api('GET', `hordes?scope=${scope}`)).players.map((p) => ({ ...p, ticks: 0 })), {
      empty: 'Nobody has finished a run yet.', num: (p) => num(p.score), note: (p) => [p.threat > 1 && `Won at threat ${p.threat - 1}`, p.threat === 1 && 'Won it', p.stops > 0 && `stop ${p.stops}`].filter(Boolean).join(', ').replace(/^s/, 'S') || 'Still warming up',
    }),
    h('div.pair', {}, sheetButton('How to play', () => ropes(app)), sheetButton('Settings', () => settings(app))));
  app.audio.mood('title');
  let show;
  try { show = advert(canvas, says, hand, { color: app.color, calm: app.calm }); } catch { box.remove(); }
  kit.own({ destroy: () => show?.destroy() });
  // Whatever you did on another device turns up here.
  if (signedIn() && !(Date.now() - app.synced < 60000)) { app.synced = Date.now(); if (app.bosses.on) app.hearBoss().then(drawFoe, () => {}); app.sync().then((news) => { if (!news || location.hash !== '#horde' || document.querySelector('dialog[open]')) return; const y = scrollY; hub(app); scrollTo(0, y); }); }
}

export function ropes(app) {
  const row = (art, title, text) => h('div.legend', {}, art, h('div', {}, h('b', {}, title), h('p', {}, text)));
  const d = note('How to play',
    h('p', {}, 'You lead a crowd up a road full of zombies. Drag anywhere to move, or use a mouse or the arrow keys. They shoot by themselves, at whatever is in front of them.'),
    row(pic([['gate', -1.5], ['gate', 1.5], ['bar:3', 0, 0, 0, 1, '#2F7BFF'], ['pane:3', 0, 0, 0, 1, '#2F7BFF']], { size: 58, tall: 3, yaw: 0.35 }), 'Gates', 'Blue brings people, red takes them away. Shoot through a gate to raise its number: even a red one can be won over.'),
    row(pic('crate', { size: 58, tall: 1.5 }), 'Crates', 'Something good, if you can shoot it open before you get there.'),
    row(face('sp', 'chef', 58), 'Specialists', 'Every level is a card. Specialists fight in their own way, perks help everybody. There is room for five specialists and six perks, so be picky.'),
    row(face('sp', 'chef', 58, { gold: 1 }), 'The last step', 'At level five, with the right perk, a specialist turns into something else altogether.'),
    row(face('leader', 'nana', 58), 'Your leader', 'Has a trick up their sleeve. Tap the round button when it\u2019s full.'),
    row(pic([['y_fire', 0, 0], ['y_bunks', 0.2, 1.6, 0.1, 0.9]], { size: 58, tall: 1.9, yaw: 0.2 }), 'The hideout', 'You lose everything at the end of a run, except tins. Tins make the next one easier.'),
    h('p', {}, 'Every world has its own zombies, and somebody unpleasant at the end. After the third you\u2019ve won. Then there\u2019s threat level one.'),
    sheetButton('Got it', () => d.close(), '.btn.hot'));
}
export function settings(app) {
  const seg = h('div.seg', { role: 'group', 'aria-label': 'How far you move when you drag' });
  const draw = () => [...seg.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === app.steering)));
  seg.append(...['Calm', 'Normal', 'Quick'].map((t, i) => h('button', { type: 'button', onclick: () => { app.steering = i; app.play('tick'); draw(); } }, t)));
  draw();
  note('Settings', h('div.pair', {}, app.switchButton('sound'), app.switchButton('music')), h('div.field', {}, 'Steering', seg), h('p', {}, 'How far your crowd moves when your finger does. With a mouse, they simply follow it.'),
    sheetButton('Show all the hints again', () => { app.forget(); toast('Everybody will introduce themselves again.'); }));
}

// ---- Setting out

const lower = (s) => s[0].toLowerCase() + s.slice(1);
/** What you get with a leader: what they are good at, their trick, and who comes along. */
function facts(L, rank) {
  const S = SPECIALISTS[L.start], plus = rank >= 5 ? L.plus : L;
  return h('ul.facts', {}, h('li', {}, icon('star'), h('span', {}, plus.says)), h('li', {}, icon('ult'), h('span', {}, h('b', {}, `${L.ult.name}. `), L.ult.says, rank >= 7 && ` ${L.ult.more}`)),
    h('li', {}, icon('people'), h('span', {}, S ? [h('b', {}, `Brings ${mid(S.name)}. `), S.says[0]] : L.start ? 'Brings somebody, but doesn\u2019t know who yet.' : 'Brings whoever you like.')));
}
export function setOut(app) {
  const { kit } = app, { leaders } = app.open, all = Object.keys(LEADERS);
  let who = leaders.includes(app.lead) ? app.lead : leaders[0], threat = Math.min(app.lastThreat, app.threats);
  const size = innerHeight < 720 ? 128 : 200, big = h('div.chosen'), row = h('div.cast', { role: 'radiogroup', 'aria-label': 'Who leads?' }), dial = h('section.dial'), start = h('button.btn.hot.pinned', { type: 'button' });
  const draw = () => {
    const L = LEADERS[who], open = leaders.includes(who), rank = app.rank(who), S = SPECIALISTS[L.start];
    const d = DEEDS[keyTo('leader', who)];
    big.replaceChildren(h('div.stand', {}, open ? pic([[who, S ? -0.35 : 0, 0, 0, 1.15, '', rank >= 10 ? 1 : 0], S && [L.start, 0.75, 0.45, -0.1, 0.9]].filter(Boolean), { size, wide: 1.8, tall: who === 'lolly' ? 1.95 : 1.42, yaw: 0.25 }, true) : pic(who, { size, wide: 1.8, tall: who === 'lolly' ? 1.95 : 1.6, yaw: 0.25, dark: '#1A0F30' }, true)),
      h('h2', {}, open ? L.name : 'Somebody new'),
      ...(open ? [h('p', {}, L.line), facts(L, rank),
        h('div.rank', {}, h('b', {}, `Rank ${rank}`), bar(toRank(app.points(who), rank)), rank < RANKS.length && h('small', {}, `Next: ${lower(RANK_SAYS[rank + 1])}`))]
        : [h('p', {}, `${d.says} Then they\u2019ll turn up.`), progress(app, keyTo('leader', who))]));
    [...row.children].forEach((b, i) => { b.setAttribute('aria-checked', String(all[i] === who)); b.tabIndex = all[i] === who ? 0 : -1; });
    start.disabled = !open;
    start.textContent = open ? 'Off you go' : 'Not here yet';
  };
  const choose = (l) => { who = l; app.play('tick'); draw(); };
  row.append(...all.map((l) => h('button', { type: 'button', role: 'radio', 'aria-label': leaders.includes(l) ? LEADERS[l].name : `Not here yet. ${DEEDS[keyTo('leader', l)].says}`, onclick: () => choose(l) }, face('leader', l, 58, leaders.includes(l) ? (app.rank(l) >= 10 ? { gold: 1 } : {}) : { dark: '#1A0F30' }))));
  row.addEventListener('keydown', (e) => {
    const way = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!way) return;
    e.preventDefault();
    choose(all[(all.indexOf(who) + way + all.length) % all.length]);
    row.children[all.indexOf(who)].focus();
  });
  const drawDial = () => {
    const top = app.threats, step = (n) => () => { threat = Math.max(0, Math.min(top, threat + n)); app.play('tick'); drawDial(); };
    dial.replaceChildren(h('div.head', {}, h('h2', {}, 'Threat level'), h('span', {}, `+${threat * 10}% tins`)),
      h('div.stepper', {}, h('button', { type: 'button', 'aria-label': 'Lower', disabled: !threat, onclick: step(-1) }, '\u2212'), h('b', { 'aria-live': 'polite' }, String(threat)), h('button', { type: 'button', 'aria-label': 'Higher', disabled: threat >= top, onclick: step(1) }, '+')),
      threat ? h('ul.rules', {}, THREATS.slice(0, threat).map((t) => h('li', {}, t.says)).reverse()) : h('p', {}, 'Just as it comes. Win at a level to get to the next one.'));
  };
  draw();
  start.addEventListener('click', () => {
    const go = () => { app.play('go'); app.begin(who, threat); kit.go('horde/run'); };
    const { going } = app;
    if (!going) { go(); return; }
    const w = app.where(going.st);
    const d = note('You\u2019re still on the road', h('p', {}, `${LEADERS[w.leader].name} is at stop ${Math.max(1, w.stop)}, ${w.place}. A new run ends that one, and its tins are yours first.`),
      sheetButton('Start a new one', () => { d.close(); if (app.going) app.giveUp(app.going); go(); }, '.btn.hot'), sheetButton('Carry on with this one', () => { d.close(); kit.go('horde/run'); }));
  });
  if (app.threats) drawDial();
  page(app, 'setout', 'Who leads?', '', 'horde', row, big, app.threats > 0 && dial, start);
  app.audio.mood('title');
  row.querySelector('[aria-checked=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
}
/** How far along a deed is. */
function progress(app, id) {
  const d = DEEDS[id], n = Math.min(d.of, d.get(app.tale));
  return h('div.rank', {}, bar(n / d.of), h('small', {}, `${num(n)} of ${num(d.of)}`));
}

// ---- The hideout

const COUNTED = new Set(['start', 'cap', 'camp', 'money', 'rerolls', 'bans', 'slots', 'cards', 'lives']);
const PLAIN = { start: ['person', 'people'], cap: ['place', 'places'], camp: ['person', 'people'], rerolls: ['swap', 'swaps'], bans: ['card', 'cards'], slots: ['place', 'places'], cards: ['card', 'cards'], lives: ['time', 'times'] };
/** What something in the hideout comes to at this level. */
function worth(id, l) {
  const [[k, v]] = Object.entries(HIDEOUT[id].s), n = v * l;
  return k === 'money' ? `$${n}` : COUNTED.has(k) ? count(n, ...PLAIN[k]) : `${Math.round(n * 1000) / 10}%`;
}
/** The place itself: what you've built stands around the fire. [x, how far back, turned, size] */
const YARD = {
  lookout: [-3.6, 3.6, 0.25, 1], spare: [2.5, 4.3, -0.15, 1], radio: [4.3, 3.7, 0, 1], bunks: [-1.7, 3.2, 0.12, 1], library: [0.35, 3.5, 0, 0.95], siren: [-4.9, 2.9, 0, 0.95], list: [4.9, 2.3, -0.35, 0.9], workshop: [3.3, 2.5, -0.3, 0.95], sewing: [-3.4, 1.9, 0.35, 0.9],
  range: [-4.7, 1.1, 0.5, 0.9], kitchen: [1.75, 2.1, 0, 0.85], canteen: [-2.9, 0.4, 0.3, 0.8], cannery: [3.9, 1.1, -0.35, 0.8], office: [3, 0, -0.35, 0.8], cashbox: [-4, -0.4, 0.4, 0.8], coffee: [2.05, 0.9, -0.4, 0.75], flares: [4.4, -0.2, -0.3, 0.75], track: [-0.2, -1.5, 0, 0.8],
};
export function hideout(app) {
  const { kit } = app;
  const view = h('div.stand.night.yard'), purse = h('b'), list = h('div.offers'), { owed } = app;
  const paint = () => {
    const { up } = app.meta, cast = [['y_fire', 0, 0], ['pine', -6.3, 4.6], ['pine', 6.2, 4.9], ['pine', -2.6, 6.4], ['pine', 1.2, 6.8], ['rock', -5.9, 0.4], ['rock', 5.8, 0.6]];
    for (const id in YARD) if (up[id]) cast.push(['y_' + id, ...YARD[id]]);
    app.open.leaders.slice(0, 6).forEach((l, i) => { const a = [-0.95, 0.95, -0.45, 0.5, -1.45, 1.45][i], y = [0.25, 0.25, 0.95, 0.95, 0.75, 0.75][i]; cast.push([l, a, y, -Math.sign(a) * 0.7, 0.95]); });
    view.replaceChildren(pic(cast, { size: Math.min(220, Math.round((innerWidth - 24) * 0.6)), wide: 2.1, tall: 4.4, yaw: 0, scale: 0.94 }, true));
    purse.textContent = num(app.tins);
  };
  const fill = () => {
    const { meta, tins } = app;
    list.replaceChildren(...Object.keys(HIDEOUT).map((id) => {
      const d = HIDEOUT[id], l = meta.up[id] || 0, full = l >= d.top, cost = costOf(id, l);
      return option({ cls: `.flat${full ? '.full2' : ''}`, art: icon(id), name: d.name, text: d.says, foot: h('span.under', {}, pips(l, l, d.top), l > 0 && h('small', {}, `Now ${worth(id, l)}`)), side: h('span.price', {}, full ? icon('tick') : [icon('tins'), num(cost)]), disabled: full || cost > tins, onclick: () => {
        if (!app.build(id)) return;
        app.play('build');
        const y = scrollY;
        paint();
        fill();
        scrollTo(0, y);
        const b = list.children[Object.keys(HIDEOUT).indexOf(id)];
        b.classList.add('bump');
        b.focus({ preventScroll: true });
      } });
    }));
  };
  paint();
  fill();
  page(app, 'home2', 'Hideout', 'What you build here stays. So does everybody in it.', 'horde', view, met(app).length > 0 && option({ art: bossPic(met(app).at(-1), 76), name: 'Practice', text: 'Any boss you\u2019ve met, as often as you like.', onclick: () => { app.play('tick'); kit.go('horde/practice'); } }),
    h('div.head.tins', {}, h('h2', {}, 'Tins'), h('span.coin', {}, icon('tins'), purse)),
    owed > 0 && h('p', {}, `You\u2019ve spent ${num(owed)} tins that weren\u2019t there. Everything stays up, but the next ones go to that.`), list,
    h('button.btn.hot', { type: 'button', onclick: () => { app.play('go'); kit.go(app.going ? 'horde/run' : 'horde/new'); } }, app.going ? 'Back to your run' : 'New run'));
  app.audio.mood('map', 0);
}

// ---- Leaders

export function leaders(app) {
  const { leaders: open } = app.open;
  const tell = (l) => {
    const L = LEADERS[l], rank = app.rank(l), points = app.points(l);
    note(L.name, h('div.stand', {}, pic(l, { size: 170, wide: 1.8, tall: 1.6, yaw: 0.3, gold: rank >= 10 ? 1 : 0 }, true)), h('p', {}, L.line),
      h('div.rank', {}, h('b', {}, `Rank ${rank}`), bar(toRank(points, rank)), h('small', {}, rank < RANKS.length ? `${num(points)} of ${num(RANKS[rank])} points` : `${num(points)} points`)),
      h('ul.facts', {}, h('li', {}, icon('star'), h('span', {}, L.says)), h('li', {}, icon('ult'), h('span', {}, h('b', {}, `${L.ult.name}. `), L.ult.says))),
      h('section', {}, h('h3', {}, 'Ranks'), h('ol.ladder', {}, RANK_SAYS.slice(2).map((t, i) => h(i + 2 <= rank ? 'li.on' : 'li', { value: i + 2 }, icon(i + 2 <= rank ? 'tick' : 'lock'), h('b', {}, String(i + 2)), h('span', {}, i + 2 === 5 ? L.plus.says : i + 2 === 7 ? `${L.ult.name}: ${lower(L.ult.more)}` : t))))));
  };
  page(app, 'crew2', 'Leaders', 'Whoever leads learns something, however it ends.', 'horde', h('div.offers', {}, Object.keys(LEADERS).map((l) => {
    const L = LEADERS[l], rank = app.rank(l), here = open.includes(l), key = keyTo('leader', l);
    return here ? option({ art: face('leader', l, 76, rank >= 10 ? { gold: 1 } : {}), name: L.name, tag: `Rank ${rank}`, text: L.line, foot: h('span.under', {}, bar(toRank(app.points(l), rank))), onclick: () => { app.play('tick'); tell(l); } })
      : h('div.offer.shut', {}, h('span.art', {}, face('leader', l, 76, { dark: '#1A0F30' })), h('span.what', {}, h('b', {}, 'Not here yet'), h('span', {}, DEEDS[key].says), h('span.under', {}, bar(Math.min(1, DEEDS[key].get(app.tale) / DEEDS[key].of)), h('small', {}, `${num(Math.min(DEEDS[key].of, DEEDS[key].get(app.tale)))} of ${num(DEEDS[key].of)}`))));
  })));
  app.audio.mood('map', 0);
}

// ---- The book

const TABS = { people: 'Specialists', duos: 'Duos', things: 'Souvenirs', zombies: 'Zombies', deeds: 'Deeds', numbers: 'Numbers' };
export function book(app, which = 'people') {
  if (!TABS[which]) which = 'people';
  const { meta, tale: T, open } = app, saw = (k) => Boolean(meta.seen[k]), SHADE = { dark: '#1A0F30' };
  const stamp = (art, name, fn, cls = '') => h(`button.stamp${cls}`, { type: 'button', onclick: () => { app.play('tick'); fn(); } }, art, h('span', {}, name));
  const how = (kind, id) => { const key = keyTo(kind, id); return key ? `${DEEDS[key].says} Then this one can turn up.` : 'You haven\u2019t come across this one yet. It could turn up in any run.'; };
  const shut = (kind, id, art) => () => note('Not seen yet', h('div.stand', {}, art), h('p', {}, how(kind, id)), keyTo(kind, id) && !meta.deeds[keyTo(kind, id)] && progress(app, keyTo(kind, id)));
  const PAGES = {
    people: () => [h('p', {}, `${count(T.seen('s'), 'specialist')} of ${Object.keys(SPECIALISTS).length} have walked with you.`), h('div.album', {}, Object.keys(SPECIALISTS).map((id) => {
      const d = SPECIALISTS[id], gold = saw('l.' + id);
      if (!saw('s.' + id)) return stamp(face('sp', id, 72, SHADE), open.sp.includes(id) ? '?' : 'Not here yet', shut('sp', id, pic(id, { size: 150, tall: 1.6, ...SHADE }, true)), '.dim');
      return stamp(face('sp', id, 72, gold ? { gold: 1 } : {}), d.name, () => note(d.name, h('div.stand', {}, pic(gold ? [[id, -0.6], [id, 0.7, 0.2, -0.2, 1.05, '', 1]] : id, { size: 160, wide: 1.8, tall: 1.6 }, true)), h('p', {}, d.gun),
        h('ol.ladder', {}, d.says.map((t, i) => h('li.on', { value: i + 1 }, h('b', {}, String(i + 1)), h('span', {}, t))), h(gold ? 'li.on' : 'li', {}, icon('star'), h('span', {}, h('b', {}, `${d.evo.name}: `), gold ? d.evo.says : `at level five, with ${PERKS[d.with].name}.`))),
        h('p.small', {}, `Goes well with ${Object.values(DUOS).filter((x) => x.of.includes(id)).map((x) => mid(SPECIALISTS[x.of.find((y) => y !== id)].name)).join(' and ')}.`)));
    }))],
    duos: () => [h('p', {}, 'Two specialists at level three can learn something together. It turns up as a card.'), h('div.offers', {}, Object.keys(DUOS).map((id) => {
      const d = DUOS[id], known = saw('d.' + id), pals = d.of.map((x) => face('sp', x, 52, saw('s.' + x) || known ? {} : SHADE));
      return h(`div.offer.two${known ? '' : '.shut'}`, {}, h('span.art', {}, pals), h('span.what', {}, h('b', {}, known ? d.name : '?'), h('span', {}, known ? d.says : both(d.of.map((x) => (saw('s.' + x) ? SPECIALISTS[x].name : 'Somebody'))))));
    }))],
    things: () => [h('p', {}, `${T.seen('r')} of ${Object.keys(RELICS).length} picked up.`), ...['By the side of the road', 'Rare', 'From a boss, or the top shelf'].map((title, tier) => h('section', {}, h('h2', {}, title), h('div.album', {}, Object.keys(RELICS).filter((id) => RELICS[id].tier === tier).map((id) => {
      const d = RELICS[id];
      if (!saw('r.' + id)) return stamp(face('relic', id, 72, SHADE), open.relics.includes(id) ? '?' : 'Not here yet', shut('relic', id, face('relic', id, 130, SHADE)), '.dim');
      return stamp(face('relic', id, 72), d.name, () => note(d.name, h('div.stand', {}, face('relic', id, 150)), h('p', {}, d.says)));
    })))), h('section', {}, h('h2', {}, 'For your gun'), h('p', {}, `${T.seen('p')} of ${Object.keys(PARTS).length} put to use. Elites and bosses leave them lying around.`), h('div.album', {}, Object.keys(PARTS).map((id) => {
      const d = PARTS[id], known = saw('p.' + id);
      return stamp(face('part', id, 72, known ? {} : SHADE), known ? d.name : '?', () => note(known ? d.name : 'Not seen yet', h('div.stand', {}, face('part', id, 150, known ? {} : SHADE)), h('p', {}, known ? d.says : 'Beat an elite or a boss, and it might be lying there.')), known ? '' : '.dim');
    })))],
    zombies: () => [h('div.album', {}, Object.keys(ZOMBIES).map((id) => (saw('z.' + id) ? stamp(beast(id, 72), ZOMBIES[id].name, () => note(ZOMBIES[id].name, h('div.stand', {}, beast(id, 150, { fit: 'low' })), h('p', {}, ZOMBIES[id].says))) : stamp(beast(id, 72, SHADE), '?', () => note('Not seen yet', h('p', {}, 'You\u2019ll know when you do.')), '.dim')))),
      h('section', {}, h('h2', {}, 'Bosses'), h('div.album.wide2', {}, Object.keys(BOSSES).map((id) => {
        const d = BOSSES[id], beaten = saw('b.' + id), met = beaten || app.knows('b.' + id);
        return met ? stamp(bossPic(id, 100), d.name, () => note(d.name, h('div.stand', {}, bossPic(id, 170, { wide: 1.8, fit: 'low' })), h('p', {}, h('b', {}, d.line)), h('p', {}, d.says), h('p.small', {}, beaten ? 'Beaten.' : 'Not beaten yet.'), offer(app, id))) : stamp(bossPic(id, 100, SHADE), '?', () => note('Not seen yet', h('p', {}, id === 'hand' ? 'From threat level five on, something else is waiting.' : `Lives in ${mid(WORLDS[d.world]?.name || 'one of the worlds')}.`)), '.dim');
      }))),
      h('section', {}, h('h2', {}, 'Traits'), h('p', {}, 'What an elite can have. Usually one, sometimes two.'), h('dl.traits', {}, Object.values(TRAITS).map((t) => [h('dt', {}, t.name), h('dd', {}, t.says)])))],
    deeds: () => {
      const ids = nearest(app);
      return [h('p', {}, `${Object.keys(meta.deeds).length} of ${ids.length} done. Each one brings somebody in, or tins.`), h('ul.deeds', {}, ids.map((id) => goal(app, id)))];
    },
    numbers: () => {
      const { n, best } = T, time = (s) => (s < 3600 ? `${Math.round(s / 60)} minutes` : `${(s / 3600).toFixed(1)} hours`);
      const rows = [['Runs', n.runs], ['Wins', n.wins], ['Highest threat won', best.threat ? best.threat - 1 : 'None yet'], ['Best score', best.score], ['Best daily score', best.daily], ['Furthest stop', best.stops], ['Most people at once', best.most], ['Highest level', best.level], ['Most cash at once', `$${num(best.held)}`],
        ['Zombies', n.kills], ['Roads', n.roads], ['Roads without losing anybody', n.perfect], ['Elites', n.elites], ['Bosses', n.bosses], ['People who joined', n.joined], ['People lost', n.lost], ['Last steps', n.evo], ['Duos', n.duo], ['Cards swapped', n.rolls], ['Cash spent', `$${num(n.spent)}`], ['Tins', n.tins], ['Time on the road', time(n.secs)]];
      return [h('table.sums', {}, h('tbody', {}, rows.map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, typeof v === 'number' ? num(v) : v)))))];
    },
  };
  const nav = h('nav.chips2', { 'aria-label': 'Chapters' }, Object.keys(TABS).map((k) => h('a', { href: `#horde/book/${k}`, 'aria-current': k === which ? 'page' : null }, TABS[k])));
  page(app, 'book2', which === 'deeds' ? 'Deeds' : 'The book', '', 'horde', nav, ...PAGES[which]());
  nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  app.audio.mood('map', 0);
}

// ---- The road of the day, or one with a name

export function road(app, what) {
  const { kit } = app, { day, code, leader, slot, threat = 0 } = what, L = LEADERS[leader], r = slot?.result, half = slot?.st && !slot.books, news = slot?.st && slot.fresh;
  const today = kit.today(), old = day && day !== today, late = half && old && day < addDays(today, -2), id = encodeURIComponent(day || code);
  const shut = old && !r && !half, green = !r && !half && !shut && !app.tale.n.runs; // too late for it, or a little early
  const play = (label, to = id) => h(`button.btn${green ? '.line' : '.hot'}`, { type: 'button', onclick: () => { app.play('go'); kit.go(`horde/${to}/play`); } }, label);
  const step = (n, label) => { const k = addDays(day, n), ok = k <= today && k >= HORDE_EPOCH; return h('button.text', { type: 'button', disabled: !ok, style: ok ? {} : { visibility: 'hidden' }, onclick: () => kit.go(`horde/${k}`) }, label); };
  const poles = flags(app, { seed: seedOf('horde', day || code), id: day || code, rows: MODES[day ? 'daily' : 'code'].rows || ROWS, hand: THREATS.slice(0, threat).some((t) => t.s?.hand) });
  const board = kit.leaderboard('Leaderboard', async (scope) => {
    await flushOutbox(); // your own may still have to leave
    const d = await api('GET', `horde/${id}?scope=${scope}`);
    if (!d.open) return shut ? 'Somewhere it is still that day. The scores are here tomorrow.' : 'Scores stay secret until you have finished your own run.';
    if (app.heard(what, d.runs)) road(app, { ...what, slot: app.slot(what.key) });
    poles.fill(d.runs);
    return d.runs.map((p) => ({ ...p, ticks: 0 }));
  }, { empty: 'Nobody has finished this one yet.', num: (p) => num(p.score), note: (p) => `${p.won ? 'Won it' : `Stop ${p.stops}`}, ${count(p.kills, 'zombie')}` });
  page(app, 'day2', day ? (old ? kit.nice(day, { day: 'numeric', month: 'long' }) : 'Today\u2019s road') : code, day ? (old ? 'A road from before.' : `${kit.nice(day)}. How far do you get?`) : ['Easy. Just as it comes.', 'Medium. Threat level four.', 'Hard. Threat level eight.'][threat / 4], 'horde',
    h('div.stand', {}, pic([[leader, 0, 0, 0, 1.2], ...(SPECIALISTS[L.start] ? [[L.start, 1.05, 0.4, -0.2, 0.95]] : [])], { size: 180, wide: 1.8, tall: 1.75, yaw: 0.25 }, true)),
    green && h('section.green', {}, h('h2', {}, 'Never played this?'), h('p', {}, 'This road counts, and you only get it once. Take a practice run first. Nobody is watching.'),
      h('div.pair', {}, h('button.btn.small.hot', { type: 'button', onclick: () => { app.play('go'); kit.go(app.going ? 'horde/run' : 'horde/new'); } }, app.going ? 'Back to it' : 'Practice run'), sheetButton('How to play', () => ropes(app), '.btn.small.line'))),
    r ? h('div.total', {}, h('b.big', { style: { '--n': String(num(r.score).length) } }, num(r.score)), h('span', {}, 'points'))
      : shut ? h('p', {}, 'This road is closed. Today\u2019s is open.')
        : [h('p', {}, `${L.name} leads. The same road, the same cards and the same hideout for everybody, and one go each. ${day ? 'It doesn\u2019t stop until you do.' : 'Three worlds, and a boss at the end of each.'}`), facts(L, FAIR.rank)],
    r && h('p', {}, r.elsewhere ? 'You took this one on another device.' : `${L.name} got ${r.won ? 'all the way' : `to stop ${r.stops}`}, with ${count(r.most, 'person', 'people')} at most. ${count(r.kills, 'zombie')} didn\u2019t.`),
    h('div.stack', {}, half ? play('Carry on') : news ? play('See how you did') : shut ? h('button.btn.hot', { type: 'button', onclick: () => kit.go('horde/today') }, 'Today\u2019s road') : !r && (day ? play('Take the road', 'today') : play('Start')), r && slot.st && h('button.btn.line', { type: 'button', onclick: () => app.share(slot) }, 'Share'), code && h('button.btn.line', { type: 'button', onclick: () => app.dare(code) }, 'Dare a friend')),
    late && h('p.small', {}, 'Too late for the leaderboard, but the tins still count.'),
    poles, board, day && h('div.days', {}, step(-1, 'Day before'), step(1, 'Day after')));
  app.audio.mood('title');
}
