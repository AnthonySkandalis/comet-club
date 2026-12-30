// What every page of the game is made of: pictures of people, cards to pick from, and little numbers with an icon.
import { h, sheet } from '../ui.js';
import { icon, has } from './icons.js';
import { portrait } from './scene.js';
import { SPECIALISTS, DUOS, PERKS, RELICS, LEADERS, GUNS, TOP, RANKS, mid, both } from './data.js';
import { statsOf, kitOf, needOf } from './rules.js';

/** A sheet that knows which game it belongs to. */
export const note = (title, ...kids) => { const d = sheet(title, ...kids); d.classList.add('horde'); return d; };
export const num = (n) => Math.round(n).toLocaleString('en-GB');
export const count = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
export const GOLD = '#FFD33D';

// ---- Pictures: a few in every frame, so that a page full of people opens at once

const queue = [];
let busy = false;
function work() {
  const t = performance.now();
  while (queue.length && performance.now() - t < 10) { const [c, name, o] = queue.shift(); if (c.isConnected) portrait(name, o, c); }
  busy = queue.length > 0;
  if (busy) requestAnimationFrame(work);
}
/** Somebody or something, drawn as soon as there is time. `now` is for when there has to be time. */
export function pic(name, o = {}, now = false) {
  const c = h('canvas.pic', { 'aria-hidden': 'true', style: { width: Math.round((o.size || 72) * (o.wide || 1)) + 'px', height: (o.size || 72) + 'px' } });
  if (now) return portrait(name, o, c);
  queue.push([c, name, o]);
  if (!busy) { busy = true; requestAnimationFrame(work); }
  return c;
}
/** How to look at each kind of thing. Some people hold something in front of their face. */
const TURN = { nana: -0.62, kiki: -0.6, lolly: -0.66, bouncer: 0.6, butcher: 0.3 };
const POSE = {
  sp: (id, size, o) => [id, { size, face: 1, yaw: TURN[id] ?? 0.42, ...o }], leader: (id, size, o) => [id, { size, face: 1, yaw: TURN[id] ?? 0.42, ...o }], relic: (id, size, o) => ['r_' + id, { size, tall: 1.2, yaw: 0.1, scale: 1.02, ...o }],
  gun: (id, size, o) => [[['gun_' + id, -0.46]], { size, tall: 1.34, yaw: 1.25, scale: 1.72, ...o }],
};
const BOSSY = { bus: 4.3, commuter: 3.4, tank: 3, hand: 1.7, butcher: 1.4, harbour: 1.5, zero: 1.4 };
const BULKY = { big: 1.9, charger: 1.9, bloater: 1.5, nest: 1.5, doll: 1.4, dog: 1, crawler: 0.8 };
export const face = (kind, id, size, o = {}) => pic(...POSE[kind](id, size, o));
export const beast = (id, size, o = {}) => pic(id === 'shambler' ? 'shambler0' : id, { size, tall: BULKY[id] || 1.36, ...o });
export const bossPic = (id, size, o = {}) => pic(id === 'commuter' ? 'b_engine' : 'b_' + id, { size, tall: BOSSY[id], yaw: 0.5, ...o });

// ---- Colours

/** Every world has its own. The first one is also what the pages around a run look like. */
export const THEMES = [
  { bg: '#2A1A4A', ink: '#F7F2DF', hot: '#B6F02C', a: '#FF5C8A', b: '#4CC9FF', c: '#3B2766', onHot: '#221338' },
  { bg: '#0F3347', ink: '#F7F2DF', hot: '#FFC23D', a: '#FF5C8A', b: '#5FD6C4', c: '#1B4C66', onHot: '#0A2233' },
  { bg: '#232B66', ink: '#F4F7FF', hot: '#8DF0FF', a: '#FF7D9E', b: '#B79BFF', c: '#36418C', onHot: '#141A42' },
];

// ---- Small things

export const coin = (what, n, label) => h('span.coin', { 'aria-label': label ? `${n} ${label}` : null }, icon(what), h('b', {}, typeof n === 'number' ? num(n) : n));
/** Dots for levels: the ones there are, the ones that are coming, and the ones still to go. */
export const pips = (lv, to = lv, top = TOP) => h('span.pips', { role: 'img', 'aria-label': `${to} of ${top}` }, Array.from({ length: top }, (_, i) => h(i < lv ? 'i.on' : i < to ? 'i.new' : 'i')));
export const bar = (k, cls = '') => h(`span.bar${cls}`, {}, h('i', { style: { '--k': String(Math.max(0, Math.min(1, k))) } }));
/** Something to choose: a picture, a name, what it does, and something on the right. */
export const option = ({ art, name, text, tag, foot, side, cls = '', ...props }) => h(`button.offer${cls}`, { type: 'button', ...props },
  h('span.art', {}, art), h('span.what', {}, tag && h('small.tag', {}, tag), h('b', {}, name), text && h('span', {}, text), foot), side);

// ---- Cards

/** What helps to know about a card: who could learn what with it. */
function hint(b, o) {
  const mine = (id) => b.sp.find((m) => m.id === id);
  if (o.k === 'perk') {
    const who = b.sp.filter((m) => !m.evo && SPECIALISTS[m.id].with === o.id).map((m) => SPECIALISTS[m.id].name);
    return who.length ? [icon('star'), `${both(who)} ${who.length > 1 ? 'need' : 'needs'} this for the last step`] : null;
  }
  if (o.k !== 'sp') return null;
  const pair = Object.values(DUOS).find((d) => d.of.includes(o.id) && d.of.every((x) => x === o.id || mine(x)));
  if (pair && (!o.lv || (o.lv < 3 && o.to >= 3))) return [icon('people'), `Goes well with ${mid(SPECIALISTS[pair.of.find((x) => x !== o.id)].name)}: ${pair.name}`];
  const need = SPECIALISTS[o.id].with;
  if (o.to >= 3 || b.perks[need]) return [icon(b.perks[need] ? 'tick' : 'star'), `Last step with ${PERKS[need].name}`];
  return null;
}
/** Name, picture and words for a card. */
export function reading(b, o) {
  const more = o.to - o.lv;
  if (o.k === 'sp') {
    const d = SPECIALISTS[o.id];
    return { art: face('sp', o.id, 76), name: d.name, tag: o.lv ? `Level ${o.to}${more > 1 ? `, ${more} at once` : ''}` : `New: ${d.gun}${more > 1 ? `, level ${o.to}` : ''}`, text: d.says.slice(o.lv, o.to).join(' '), foot: [pips(o.lv, o.to), hint(b, o)] };
  }
  if (o.k === 'perk') { const d = PERKS[o.id]; return { art: icon(o.id), name: d.name, tag: o.lv ? `Rank ${o.to}${more > 1 ? `, ${more} at once` : ''}` : `New perk${more > 1 ? `, rank ${o.to}` : ''}`, text: d.says + (more > 1 ? ` Times ${['', '', 'two', 'three'][more]}.` : ''), foot: [pips(o.lv, o.to), hint(b, o)] }; }
  if (o.k === 'evo') { const d = SPECIALISTS[o.id]; return { art: face('sp', o.id, 76, { gold: 1 }), name: d.evo.name, tag: `${d.name}: the last step`, text: d.evo.says }; }
  if (o.k === 'duo') { const d = DUOS[o.id]; return { art: [face('sp', d.of[0], 52), face('sp', d.of[1], 52)], name: d.name, tag: both(d.of.map((x) => SPECIALISTS[x].name)), text: d.says }; }
  if (o.k === 'people') return { art: icon('people'), name: `${o.n} people`, tag: 'Nothing left to learn', text: 'They were just walking by.' };
  return { art: icon('cash'), name: `$${o.n}`, tag: 'Nothing left to learn', text: 'Somebody has to pay for all this.' };
}
const RARE = ['', '.rare', '.epic', '.gold'];
export function cardOption(b, o, props = {}) {
  const { foot, ...r } = reading(b, o);
  return option({ ...r, cls: `${RARE[o.rare || 0]}${o.k === 'perk' || o.k === 'people' || o.k === 'cash' ? '.flat' : ''}${o.k === 'duo' ? '.two' : ''}`, foot: foot && h('span.under', {}, foot[0], foot[1] && h('small', {}, foot[1])), ...props });
}

/** The cards on the table, with everything you can do about them. Calls done() once there are none left. */
export function table(app, run, title, done) {
  const box = h('div.deal', { role: 'dialog', 'aria-label': 'Pick a card', tabindex: '-1' });
  let striking = false;
  const draw = (fresh) => {
    const { st, b } = run;
    if (!st.cards) { done(); return; }
    const { fee } = run;
    const act = (fn, sound = 'tick') => () => { app.play(sound); fn(); };
    box.replaceChildren(h('div.deal-top', {}, h('h2', {}, striking ? 'Strike one off' : title()), h('p', {}, striking ? 'It won\u2019t come back for the rest of this run.' : st.picks > 1 ? `Pick one. ${st.picks - 1} more after this.` : 'Pick one.')),
      h('div.offers', {}, st.cards.map((o, i) => cardOption(b, o, { disabled: striking && (o.k === 'people' || o.k === 'cash'), style: { '--i': String(i) }, onclick: () => {
        if (box.dataset.wait) return;
        if (striking) { run.ban(i); striking = false; app.play('strike'); app.save(); draw(); return; }
        app.play(o.rare > 2 ? 'gold' : 'pick');
        run.take(i);
        app.save();
        draw(true);
      } }))),
      h('div.deal-foot', {},
        h('button', { type: 'button', disabled: b.cash < fee, 'aria-label': fee ? `Other cards, for $${fee}` : `Other cards, ${count(b.rerolls, 'time')} left`, onclick: act(() => { if (run.reroll()) { app.save(); draw(true); } }, 'roll') }, icon('roll'), h('span', {}, 'Swap'), h('small', {}, fee ? `$${fee}` : `${b.rerolls} left`)),
        h('button', { type: 'button', disabled: b.bans <= 0, 'aria-pressed': String(striking), onclick: act(() => { striking = !striking; draw(); }) }, icon('strike'), h('span', {}, striking ? 'Never mind' : 'Strike off'), h('small', {}, `${b.bans} left`)),
        h('button', { type: 'button', onclick: act(() => { run.skip(); app.save(); draw(true); }) }, icon('cash'), h('span', {}, 'None'), h('small', {}, '+$8'))));
    // Nobody should pick a card because they happened to be tapping there.
    if (fresh) { box.dataset.wait = '1'; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); setTimeout(() => { delete box.dataset.wait; }, 260); }
  };
  // One, two, three, for people with a keyboard
  const keys = (e) => {
    if (!box.isConnected) { removeEventListener('keydown', keys); return; }
    if (document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    box.querySelectorAll('.offers > button')[Number(e.key) - 1]?.click();
  };
  addEventListener('keydown', keys);
  draw(true);
  requestAnimationFrame(() => box.focus({ preventScroll: true }));
  return box;
}

// ---- Who and what you have with you

const pc = (n) => `${n > 0 ? '+' : n < 0 ? '\u2212' : ''}${Math.abs(Math.round(n * 100))}%`;
/** What it all adds up to, for people who like to know. */
function sums(b) {
  const s = statsOf(b);
  const all = (1 + s.dmg) * s.grown - 1;
  return [['The crowd\u2019s damage', pc((1 + all) * (1 + s.crowd) * (1 + s.crowdX) - 1)], ['Specialists\u2019 damage', pc((1 + all) * (1 + s.skill) * (1 + s.skillX) - 1)], ['Shooting speed', pc((1 + s.rate) * (1 + s.rateX) - 1)], ['Range', pc(s.range)],
    ['Critical hits', `${Math.round(s.crit * 100)}%, times ${s.critX.toFixed(1)}`], s.armour > 0 && ['Bites that don\u2019t get through', `${Math.round(s.armour * 100)}%`], ['Room for', `${s.cap} people`], s.luck > 0 && ['Better cards', pc(s.luck)], ['Experience', pc(s.xp)], ['Cash', pc(s.cash)]].filter(Boolean);
}
const who = { crowd: 'The crowd', trick: 'The trick', other: 'Barrels and bad luck', gnome: 'The gnome', turned: 'Zombies on your side' };
export const nameOf = (id) => SPECIALISTS[id]?.name || who[id] || id;
export function tally(t, most = 6) {
  const all = Object.entries(t).filter(([, n]) => n > 0).sort((p, q) => q[1] - p[1]);
  const sum = all.reduce((n, [, v]) => n + v, 0) || 1;
  return h('ul.tally', {}, all.slice(0, most).map(([id, n]) => h('li', {}, h('span', {}, nameOf(id)), bar(n / all[0][1]), h('b', {}, `${Math.round((n / sum) * 100)}%`))));
}
export function crewSheet(run) {
  const { b, st } = run;
  const L = LEADERS[b.leader], plus = b.rank >= 5 ? L.plus : L;
  const learn = (m) => {
    const d = SPECIALISTS[m.id];
    return h('details.member', {}, h('summary', {}, face('sp', m.id, 48, m.evo ? { gold: 1 } : {}), h('span', {}, h('b', {}, m.evo ? d.evo.name : d.name), h('small', {}, d.gun)), pips(m.lv)),
      h('ol', {}, d.says.map((t, i) => h(i < m.lv ? 'li.on' : 'li', {}, icon(i < m.lv ? 'tick' : 'lock'), t)), h(m.evo ? 'li.on' : 'li', {}, icon(m.evo ? 'tick' : 'star'), h('span', {}, h('b', {}, `${d.evo.name}: `), d.evo.says, !m.evo && ` Needs level five and ${PERKS[d.with].name}.`))));
  };
  note('Your crew',
    h('div.member.boss', {}, h('div.top3', {}, face('leader', b.leader, 60, b.rank >= 10 ? { gold: 1 } : {}), h('span', {}, h('b', {}, L.name), h('small', {}, `Rank ${b.rank}. ${plus.says}`), h('small', {}, h('b', {}, `${L.ult.name}: `), b.rank >= 7 ? `${L.ult.says} ${L.ult.more}` : L.ult.says)))),
    h('p', {}, `${count(b.crew, 'person', 'people')} with ${GUNS[b.gun].name.toLowerCase()}. ${GUNS[b.gun].says}`),
    b.sp.length > 0 && h('section', {}, h('h3', {}, 'Specialists'), b.sp.map(learn)),
    b.duos.length > 0 && h('section', {}, h('h3', {}, 'Duos'), h('ul.perks', {}, b.duos.map((d) => h('li', {}, icon('people'), h('span', {}, h('b', {}, DUOS[d].name), DUOS[d].says))))),
    Object.keys(b.perks).length > 0 && h('section', {}, h('h3', {}, 'Perks'), h('ul.perks', {}, Object.entries(b.perks).map(([p, n]) => h('li', {}, icon(p), h('span', {}, h('b', {}, PERKS[p].name), PERKS[p].says), pips(n))))),
    b.relics.length > 0 && h('section', {}, h('h3', {}, 'Souvenirs'), h('ul.perks', {}, b.relics.map((r) => h('li', {}, face('relic', r, 40), h('span', {}, h('b', {}, RELICS[r].name), RELICS[r].says))))),
    Object.keys(st.stats.tally).length > 0 && h('section', {}, h('h3', {}, 'Who did the damage'), tally(st.stats.tally)),
    h('section', {}, h('h3', {}, 'What it adds up to'), h('table.sums', {}, h('tbody', {}, sums(b).map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, v)))))));
}
/** Always at the top during a run: how many of you there are, and what you have. */
export function purse(app, run, left) {
  const { b } = run;
  return h('header.purse', {}, left, h('button.who2', { type: 'button', 'aria-label': 'Your crew', onclick: () => { app.play('tick'); crewSheet(run); } }, face('leader', b.leader, 40), b.sp.map((m) => face('sp', m.id, 30, m.evo ? { gold: 1 } : {}))),
    h('div.coins', {}, coin('people', b.crew, 'people'), coin('cash', b.cash, 'dollars'), h('span.coin.lv', { 'aria-label': `Level ${b.level}` }, icon('level'), h('b', {}, String(b.level)), bar(b.xp / needOf(b.level))), b.lives > 0 && coin('heart', b.lives, 'spare lives')));
}
export const toRank = (points, rank) => (rank >= RANKS.length ? 1 : (points - RANKS[rank - 1]) / (RANKS[rank] - RANKS[rank - 1]));
export { icon, has, kitOf };
