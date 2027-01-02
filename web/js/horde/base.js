// What every page of the game is made of: pictures of people, cards to pick from, and little numbers with an icon.
import { h, sheet } from '../ui.js';
import { icon, has } from './icons.js';
import { portrait, gunName } from './scene.js';
import { SPECIALISTS, DUOS, PERKS, RELICS, LEADERS, GUNS, PARTS, TOP, RANKS, mid, both } from './data.js';
import { statsOf, kitOf, gunOf, needOf, headsOf, more, part, GAINS, gainOf, perkRoom } from './rules.js';

export const low = (s) => s[0].toLowerCase() + s.slice(1);
/** What people shout has its own full stop. */
export const stop = (s) => (/[?!]$/.test(s) ? s : s + '.');
/** A sheet that knows which game it belongs to. */
export const note = (title, ...kids) => { const d = sheet(title, ...kids); d.classList.add('horde'); return d; };
export const num = (n) => Math.round(n).toLocaleString('en-GB');
export const count = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
/** Whoever taps twice means the page they saw, not the one that has just taken its place. */
export const steady = (el, ms = 400) => {
  const t = performance.now();
  el.addEventListener('click', (e) => { if (performance.now() - t < ms) { e.stopPropagation(); e.preventDefault(); } }, true);
  return el;
};
/** After a new page, or a new version of an old one: whoever goes by keyboard or by ear is told where they are. */
export const land = (el) => { if (!el) return; if (!el.matches('button, a, summary')) el.tabIndex = -1; el.focus({ preventScroll: true }); };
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
const TURN = { nana: -0.62, kiki: -0.6, lolly: -0.66, bouncer: 0.6, butcher: 0.3, cannonball: -0.42 };
const POSE = {
  sp: (id, size, o) => [id, { size, face: 1, yaw: TURN[id] ?? 0.42, ...o }], leader: (id, size, o) => [id, { size, face: 1, yaw: TURN[id] ?? 0.42, ...o }], relic: (id, size, o) => ['r_' + id, { size, tall: 1.2, yaw: 0.1, scale: 1.02, ...o }],
  part: (id, size, o) => ['p_' + id, { size, tall: 2.6, yaw: id === 'satnav' ? 3.6 : 0.9, fit: 1, ...o }], // that one looks at whoever holds the gun
  gun: (id, size, { parts, ...o } = {}) => [gunName({ parts }, id), { size, tall: 2.1, yaw: 1.05, fit: 1, ...(id === 'crossbow' && { above: 0.78, yaw: 0.8 }), ...o }], // from the side a crossbow is a rifle
};
const BULKY = { big: 1.9, charger: 1.9, bloater: 1.5, doll: 1.4, clown: 1.5, dodgem: 1.5, mascot: 1.6, stilts: 2.15 };
export const face = (kind, id, size, o = {}) => pic(...POSE[kind](id, size, o));
export const beast = (id, size, o = {}) => pic(id === 'shambler' ? 'shambler0' : id, { size, ...(o.face ? { tall: BULKY[id] || 1.36 } : { tall: 5, fit: 1 }), ...o });
export const bossPic = (id, size, o = {}) => pic(id === 'commuter' ? 'b_engine' : 'b_' + id, { size, tall: 10, yaw: id === 'bigwheel' ? 1.1 : 0.5, fit: 1, ...o });

// ---- Colours

/** Every world has its own. The first one is also what the pages around a run look like. */
export const THEMES = [
  { bg: '#2A1A4A', ink: '#F7F2DF', hot: '#B6F02C', a: '#FF5C8A', b: '#4CC9FF', c: '#3B2766', onHot: '#221338' },
  { bg: '#0F3347', ink: '#F7F2DF', hot: '#FFC23D', a: '#FF5C8A', b: '#5FD6C4', c: '#1B4C66', onHot: '#0A2233' },
  { bg: '#232B66', ink: '#F4F7FF', hot: '#8DF0FF', a: '#FF7D9E', b: '#B79BFF', c: '#36418C', onHot: '#141A42' },
  { bg: '#4A1530', ink: '#FFF3DC', hot: '#FFD84A', a: '#FF5C8A', b: '#6FE0C8', c: '#6A2345', onHot: '#3A0E24' },
];

// ---- Small things

export const coin = (what, n, label, cls = '') => h(`span.coin${cls}`, label ? { role: 'img', 'aria-label': `${n} ${label}` } : {}, icon(what), h('b', {}, typeof n === 'number' ? num(n) : n));
/** Dots for levels: the ones there are, the ones that are coming, and the ones still to go. */
export const pips = (lv, to = lv, top = TOP) => h('span.pips', { role: 'img', 'aria-label': `${to} of ${top}` }, Array.from({ length: top }, (_, i) => h(i < lv ? 'i.on' : i < to ? 'i.new' : 'i')));
export const bar = (k, cls = '') => h(`span.bar${cls}`, {}, h('i', { style: { '--k': String(Math.max(0, Math.min(1, k))) } }));
/** What a gun is good for, out of ten. The mark on each bar is the one they have now. */
export function aim(b, g) {
  const d = gunOf(b, g), now = gunOf(b), perk = d.with, lost = [...(d.no || []).filter((p) => b.perks[p]).map((p) => PERKS[p].name), ...(b.parts || []).filter((p) => PARTS[p]?.no?.includes(g)).map((p) => PARTS[p].name)];
  const row = (name, get) => { const n = get(d), was = get(now); return [h('small', {}, name), h('span.bar.to', { style: { '--at': String(was / 10) } }, h('i', { style: { '--k': String(n / 10) } })), h(`b${n > was ? '.more' : n < was ? '.less' : ''}`, {}, String(n))]; };
  return h('span.under.aim', {}, row('Bosses', (x) => x.bosses), row('Hordes', (x) => x.hordes), row('Reach', (x) => Math.min(10, Math.round(x.range / 3.3))), perk && h('small.with', {}, icon(b.perks[perk] ? 'tick' : 'star'), `Goes well with ${PERKS[perk].name}`), lost.length > 0 && h('small.with', {}, icon('cross'), `Gets nothing out of your ${both(lost)}`));
}
/** Something to choose: a picture, a name, what it does, and something on the right. */
export const option = ({ art, name, text, tag, foot, side, cls = '', ...props }) => h(`button.offer${cls}`, { type: 'button', ...props },
  h('span.art', {}, art), h('span.what', {}, tag && h('small.tag', {}, tag), h('b', {}, name), text && h('span', {}, text), foot), side);

// ---- Cards

/** What a perk does for you now, and what it does with this card. */
export const gain = (b, id, to) => { const [what] = GAINS[id], now = gainOf(b, id), then = gainOf(b, id, to); return h('small.gain', { role: 'img', 'aria-label': `${what}: ${now} now, ${then} with this` }, what, h('b', {}, now), icon('next'), h('b.more', {}, then)); };
/** What helps to know about a card: who could learn what with it, and who can't any more. */
function hint(b, o) {
  const mine = (id) => b.sp.find((m) => m.id === id), name = (id) => SPECIALISTS[id].name, known = Object.keys(b.perks).length;
  if (o.k === 'perk') {
    const open = b.sp.filter((m) => !m.evo), who = open.filter((m) => SPECIALISTS[m.id].with === o.id).map((m) => name(m.id));
    if (who.length) return [icon('star'), `${both(who)} ${who.length > 1 ? 'need' : 'needs'} this for the last step`];
    const left = !o.lv && known === perkRoom(b) - 1 && open.sort((p, q) => q.lv - p.lv).find((m) => !b.perks[SPECIALISTS[m.id].with]);
    return left ? [icon('lock'), `Your last place, and ${mid(name(left.id))} still needs ${PERKS[SPECIALISTS[left.id].with].name}`] : null;
  }
  if (o.k !== 'sp') return null;
  const pair = Object.values(DUOS).find((d) => d.of.includes(o.id) && d.of.every((x) => x === o.id || mine(x)));
  if (pair && (!o.lv || (o.lv < 3 && o.to >= 3))) return [icon('people'), h('span', {}, `With ${mid(name(pair.of.find((x) => x !== o.id)))}, both at level 3: `, h('b', {}, `${pair.name}. `), h('span.long', {}, pair.says))];
  const need = SPECIALISTS[o.id].with, has = b.perks[need];
  if (!has && (known >= perkRoom(b) || b.banned.includes(need))) return [icon('cross'), `No last step: ${b.banned.includes(need) ? 'you struck off' : 'no place left for'} ${PERKS[need].name}`];
  return o.to >= 3 || has ? [icon(has ? 'tick' : 'star'), `Last step: level 5 and ${PERKS[need].name}`] : null;
}
/** What's under the words on a card: how far along it is, and up to two things that are good to know. */
export const under = (foot) => foot && h('span.under', {}, foot[0], foot.slice(1).filter(Boolean).map((x) => (x instanceof Node ? x : h('small', {}, x))));
/** Name, picture and words for a card. */
export function reading(b, o) {
  const n = o.to - o.lv, up = (what) => (n > 1 ? `, ${['', '', 'two', 'three'][n] || n} ${what}s up` : ''), place = (have, of) => (have ? `, place\u00a0${have + 1}\u00a0of\u00a0${of}` : '');
  if (o.k === 'sp') {
    const d = SPECIALISTS[o.id];
    return { art: face('sp', o.id, 76), name: d.name, tag: o.lv ? `${d.gun}: level ${o.to}${up('level')}` : `New: ${d.gun}${n > 1 ? ` at level ${o.to}` : ''}${place(b.sp.length, statsOf(b).slots)}`, text: d.says.slice(o.lv, o.to).join(' '), foot: [pips(o.lv, o.to), hint(b, o)] };
  }
  if (o.k === 'perk') { const d = PERKS[o.id]; return { art: icon(o.id), name: d.name, tag: o.lv ? `Rank ${o.to}${up('rank')}` : `New perk${n > 1 ? ` at rank ${o.to}` : ''}${place(Object.keys(b.perks).length, perkRoom(b))}`, text: d.says, foot: [pips(o.lv, o.to), gain(b, o.id, o.to), hint(b, o)] }; }
  if (o.k === 'evo') { const d = SPECIALISTS[o.id]; return { art: face('sp', o.id, 76, { gold: 1 }), name: d.evo.name, tag: `${d.name}: the last step`, text: d.evo.says }; }
  if (o.k === 'duo') { const d = DUOS[o.id]; return { art: [face('sp', d.of[0], 52), face('sp', d.of[1], 52)], name: d.name, tag: both(d.of.map((x) => SPECIALISTS[x].name)), text: d.says }; }
  if (o.k === 'people') { const room = statsOf(b).cap - b.crew; return { art: icon('people'), name: `${o.n} people`, tag: 'Nothing left to learn', text: room >= o.n ? 'They were just walking by.' : room > 0 ? `You have room for ${room}. The others chip in.` : 'You have no room for them, but they chip in.' }; }
  return { art: icon('cash'), name: `$${o.n}`, tag: 'Nothing left to learn', text: 'Somebody has to pay for all this.' };
}
const RARE = ['', '.rare', '.epic', '.gold'];
export function cardOption(b, o, props = {}) {
  const { foot, ...r } = reading(b, o);
  return option({ ...r, cls: `${RARE[o.rare || 0]}${o.k === 'perk' || o.k === 'people' || o.k === 'cash' ? '.flat' : ''}${o.k === 'duo' ? '.two' : ''}`, foot: under(foot), ...props });
}

// One, two, three, for people with a keyboard. Once for everybody: a phone sees sixty tables in a run, and no keys at all.
let dealt;
addEventListener('keydown', (e) => {
  if (!dealt?.isConnected || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  dealt.querySelectorAll('.offers > button')[Number(e.key) - 1]?.click();
});
/** The cards on the table, with everything you can do about them. Calls save() after each, and done() when none are left. */
export function table(app, run, title, done, save) {
  const box = h('div.deal', { role: 'dialog', 'aria-label': 'Pick a card', tabindex: '-1' });
  let striking = false;
  const draw = (fresh) => {
    const { st, b } = run;
    if (!st.cards) { done(); return; }
    const { fee, others } = run, some = st.cards.some((o) => o.k !== 'people' && o.k !== 'cash');
    const act = (fn, sound = 'tick') => () => { if (box.dataset.wait) return; app.play(sound); fn(); };
    box.replaceChildren(h('div.deal-top', {}, h('h2', {}, striking ? 'Strike one off' : title()), h('p', {}, striking ? 'It won\u2019t come back for the rest of this run.' : st.picks > 1 ? `Pick one. ${st.picks - 1} more after this.` : 'Pick one.')),
      h('div.offers', {}, st.cards.map((o, i) => cardOption(b, o, { disabled: striking && (o.k === 'people' || o.k === 'cash'), style: { '--i': String(i) }, onclick: () => {
        if (box.dataset.wait) return;
        if (striking) { run.ban(i); striking = false; app.play('strike'); save(); draw(true); return; }
        app.play(o.rare > 2 ? 'gold' : 'pick');
        run.take(i);
        save();
        draw(true);
      } }))),
      h('div.deal-foot', {},
        h('button', { type: 'button', disabled: !others || b.cash < fee, 'aria-label': !others ? 'Swap: there are no other cards' : fee ? `Swap for other cards, $${fee}` : `Swap for other cards, ${count(b.rerolls, 'time')} left`, onclick: act(() => { if (run.reroll()) { save(); draw(true); } }, 'roll') }, icon('roll'), h('span', {}, 'Swap'), h('small', {}, !others ? 'No others' : fee ? `$${fee}` : `${b.rerolls} left`)),
        h('button', { type: 'button', disabled: b.bans <= 0 || !some, 'aria-pressed': String(striking), onclick: act(() => { striking = !striking; draw(); box.querySelector(striking ? '.offer' : '[aria-pressed]').focus({ preventScroll: true }); }) }, icon('strike'), h('span', {}, striking ? 'Never mind' : 'Strike off'), h('small', {}, `${b.bans} left`)),
        h('button', { type: 'button', onclick: act(() => { run.skip(); save(); draw(true); }) }, icon('cash'), h('span', {}, 'None'), h('small', {}, `+$${run.dear(8)}`))));
    // Nobody should pick a card because they happened to be tapping there.
    if (fresh) { box.dataset.wait = '1'; box.classList.remove('in'); void box.offsetWidth; box.classList.add('in'); setTimeout(() => { delete box.dataset.wait; }, 400); if (box.isConnected) box.focus({ preventScroll: true }); }
  };
  dealt = box;
  draw(true);
  requestAnimationFrame(() => box.focus({ preventScroll: true }));
  return box;
}

// ---- Who and what you have with you

/** What it all adds up to, for people who like to know. */
function sums(b) {
  const s = statsOf(b);
  const all = (1 + s.dmg) * s.grown - 1;
  return [['The crowd\u2019s damage', more((1 + all) * (1 + s.crowd) * (1 + s.crowdX) - 1)], ['Specialists\u2019 damage', more((1 + all) * (1 + s.skill) * (1 + s.skillX) - 1)], ['Shooting speed', more((1 + s.rate) * (1 + s.rateX) - 1)], ['Range', more(s.range)],
    ['Critical hits', `${part(s.crit)}, times ${s.critX.toFixed(1)}`], s.armour > 0 && ['Bites that don\u2019t get through', part(s.armour)], ['Room for', `${s.cap + 1 + b.sp.length} people`], s.luck > 0 && ['Better cards', more(s.luck)], ['Experience', more(s.xp)], ['Cash', more(s.cash)]].filter(Boolean);
}
const who = { crowd: 'The crowd', trick: 'The trick', other: 'Barrels and bad luck', gnome: 'The gnome', mates: 'Zombies on your side' };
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
    return h('details.member', {}, h('summary', {}, face('sp', m.id, 48, m.evo ? { gold: 1 } : {}), h('span', {}, h('b', {}, m.evo ? d.evo.name : d.name), h('small', {}, d.gun)), pips(m.lv), icon('next')),
      h('ol', {}, d.says.map((t, i) => h(i < m.lv ? 'li.on' : 'li', {}, icon(i < m.lv ? 'tick' : 'lock'), t)), h(m.evo ? 'li.on' : 'li', {}, icon(m.evo ? 'tick' : 'star'), h('span', {}, h('b', {}, `${d.evo.name}: `), d.evo.says, !m.evo && ` Needs level five and ${PERKS[d.with].name}.`))));
  };
  note('Your crew',
    h('div.member.boss', {}, h('div.top3', {}, face('leader', b.leader, 60, b.rank >= 10 ? { gold: 1 } : {}), h('span', {}, h('b', {}, L.name), h('small', {}, `Rank ${b.rank}. ${plus.says}`), h('small', {}, h('b', {}, `${L.ult.name}: `), b.rank >= 7 ? `${L.ult.says} ${L.ult.more}` : L.ult.says)))),
    h('p', {}, `${count(b.crew, 'person', 'people')} with ${GUNS[b.gun].name.toLowerCase()}. ${GUNS[b.gun].says}`),
    b.parts?.length > 0 && h('section', {}, h('h3', {}, 'On every gun'), h('ul.perks', {}, b.parts.filter((p) => PARTS[p]).map((p) => h('li', {}, face('part', p, 40), h('span', {}, h('b', {}, PARTS[p].name), PARTS[p].no?.includes(b.gun) ? 'Does nothing for the gun you have now.' : PARTS[p].says))))),
    b.sp.length > 0 && h('section', {}, h('h3', {}, `Specialists, ${b.sp.length} of ${statsOf(b).slots}`), b.sp.map(learn)),
    b.duos.length > 0 && h('section', {}, h('h3', {}, 'Duos'), h('ul.perks', {}, b.duos.map((d) => h('li', {}, icon('people'), h('span', {}, h('b', {}, DUOS[d].name), DUOS[d].says))))),
    Object.keys(b.perks).length > 0 && h('section', {}, h('h3', {}, `Perks, ${Object.keys(b.perks).length} of ${perkRoom(b)}`), h('ul.perks', {}, Object.entries(b.perks).map(([p, n]) => h('li', {}, icon(p), h('span', {}, h('b', {}, PERKS[p].name), PERKS[p].says, h('small', {}, `${GAINS[p][0]}: ${gainOf(b, p)}`)), pips(n))))),
    b.relics.length > 0 && h('section', {}, h('h3', {}, 'Souvenirs'), h('ul.perks', {}, b.relics.map((r) => h('li', {}, face('relic', r, 40), h('span', {}, h('b', {}, RELICS[r].name), RELICS[r].says))))),
    Object.keys(st.stats.tally).length > 0 && h('section', {}, h('h3', {}, 'Who did the damage'), tally(st.stats.tally)),
    h('section', {}, h('h3', {}, 'What it adds up to'), h('table.sums', {}, h('tbody', {}, sums(b).map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', {}, v)))))));
}
/** Everybody you have with you, in a row. Tap them for the rest. */
export function crewButton(app, run) {
  const { b } = run;
  return h('button.who2', { type: 'button', 'aria-label': 'Your crew', onclick: () => { app.play('tick'); crewSheet(run); } }, face('leader', b.leader, 40), b.sp.map((m) => face('sp', m.id, 30, m.evo ? { gold: 1 } : {})));
}
/** Always at the top during a run: how many of you there are, and what you have. */
export function purse(app, run, left) {
  const { b } = run, full = b.crew >= run.s.cap;
  return h('header.purse', {}, left, crewButton(app, run),
    h('div.coins', {}, coin('people', headsOf(b), full ? 'people, and no room for more' : 'people', full ? '.brim' : ''), coin('cash', b.cash, 'dollars'), h('span.coin.lv', { role: 'img', 'aria-label': `Level ${b.level}` }, icon('level'), h('b', {}, String(b.level)), bar(b.xp / needOf(b.level))), b.lives > 0 && coin('heart', b.lives, b.lives > 1 ? 'spare lives' : 'spare life')));
}
/** What you get with a leader: what they are good at, their trick, and who comes along, if anybody can. */
export function facts(L, rank, alone) {
  const S = SPECIALISTS[L.start], plus = rank >= 5 ? L.plus : L;
  return h('ul.facts', {}, h('li', {}, icon('star'), h('span', {}, plus.says)), h('li', {}, icon('ult'), h('span', {}, h('b', {}, `${stop(L.ult.name)} `), L.ult.says, rank >= 7 && ` ${L.ult.more}`)),
    !alone && h('li', {}, icon('people'), h('span', {}, S ? [h('b', {}, `Brings ${mid(S.name)}. `), S.says[0]] : L.start ? 'Brings somebody, but doesn\u2019t know who yet.' : 'Brings whoever you like.')));
}
export const toRank = (points, rank) => (rank >= RANKS.length ? 1 : (points - RANKS[rank - 1]) / (RANKS[rank] - RANKS[rank - 1]));
export { icon, has, kitOf, headsOf };
