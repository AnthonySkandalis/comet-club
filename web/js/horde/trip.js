// A run, page by page: the map, whatever you meet on it, and what it was all worth. The rules are in run.js. This only
// shows what `now` says, and passes on what you tap.
import { h } from '../ui.js';
import { THEMES, icon, num, count, option, aim, coin, pips, bar, face, bossPic, pic, reading, under, gain, table, purse, tally, crewSheet, toRank, steady, land, headsOf } from './base.js';
import { SPECIALISTS, PERKS, RELICS, GUNS, SCENES, WORLDS, BOSSES, EVENTS, LEADERS, RANKS, RANK_SAYS, THREATS, TOP } from './data.js';
import { Run } from './run.js';
import { DEEDS } from './save.js';
import { dice } from './rules.js';
import { road } from './play.js';
import { applyTheme } from '../art.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, attrs[k]); e.append(...kids.flat().filter(Boolean)); return e; };
/** After the third world it starts all over again, only worse. */
export const place = (world) => WORLDS[world % 3].name + (world > 2 ? `, round ${Math.floor(world / 3) + 1}` : '');
const KIND = { fight: 'A road', elite: 'An elite', shop: 'Shop', event: 'Something\u2019s up', supply: 'Supply drop', camp: 'Camp', boss: 'The end of the road' };
const GIFT = { people: (n) => `${n} people`, cash: (n) => `$${n}`, card: () => 'A card', training: () => 'A lesson' };

// ---- The map, lying on its side so that all of it fits on a phone

/** go is for a stop you can go to from here, and peek for any other. */
function chart(run, go, peek) {
  const { st } = run, { map, row, lane, been, world } = st, rows = map.length, W = 458, H = 190;
  const at = (r, l) => [32 + (r * (W - 74)) / (rows - 1) + (r === rows - 1 ? 6 : 0), 32 + l * 63];
  const walked = been.filter((b) => b[0] === world).map((b) => b[2]);
  const ways = run.ways, roads = [], stops = [];
  map.forEach((line, r) => line.forEach((n, l) => {
    if (!n) return;
    const [x, y] = at(r, l);
    for (const to of n.to) { const [x2, y2] = at(r + 1, to); roads.push(s('path', { d: `M${x} ${y}C${(x + x2) / 2} ${y} ${(x + x2) / 2} ${y2} ${x2} ${y2}`, class: walked[r] === l && walked[r + 1] === to ? 'walked' : row === r && lane === l ? 'open' : '' })); }
    const open = r === row + 1 && ways.includes(l), here = r === row && l === lane, big = n.k === 'boss' ? 30 : 21;
    const g = s('g', { class: `stop ${n.k}${open ? ' open' : here ? ' here' : walked[r] === l ? ' been' : r <= row ? ' missed' : ''}` }, s('circle', { cx: x, cy: y, r: big }));
    const ic = icon(n.k);
    for (const [k, v] of [['x', x - big * 0.62], ['y', y - big * 0.62], ['width', big * 1.24], ['height', big * 1.24]]) ic.setAttribute(k, v);
    g.append(ic);
    if (n.gift && r > row) { const m = icon(n.gift); for (const [k, v] of [['x', x + 9], ['y', y + 5], ['width', 15], ['height', 15]]) m.setAttribute(k, v); g.append(s('circle', { class: 'badge2', cx: x + 16.5, cy: y + 12.5, r: 10.5 }), m); }
    g.addEventListener('click', () => (open ? go(l) : peek(r, l, g)));
    stops.push(g);
  }));
  return s('svg', { class: 'chart2', viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `Map of ${place(world)}. Stop ${row + 1} of ${rows} behind you.` }, roads, stops);
}

// ---- Pictures for what happens by the side of the road

const folk = (color, ...at) => at.map(([i, x, y = 0, turn = 0]) => ['folk' + i, x, y, turn, 1, color]);
const STAND = {
  pins: () => [[['e_pins']], { tall: 2.35, yaw: 0.25 }], skip: (c) => [[['e_cross', 0, 0, -0.1], ...folk(c, [2, -0.5, -0.5, -0.5], [4, 0.1, -0.6, 0.1])], { tall: 2.2, yaw: 0.12 }],
  busstop: (c) => [[['e_stop'], ...folk(c, [0, -0.85, -0.5, 0.2], [1, -0.3, -0.55], [2, 0.2, -0.45, -0.1], [4, 0.62, -0.6, -0.3])], { tall: 2.35, yaw: 0.2 }],
  merge: (c) => [[['e_merge', 0.25], ...folk(c, [3, -1.55, -0.3, -0.7], [1, -2, 0.1, -0.7])], { tall: 1.9, yaw: 0.2 }],
  vending: (c) => [[['e_vending', -0.4], ...folk(c, [2, 0.85, -0.3, 2.4])], { tall: 2.25, yaw: 0.25 }],
  reviews: () => [[['e_reviews']], { tall: 2.3, yaw: 0.2 }], wheel: (c) => [[['e_wheel', -0.2], ...folk(c, [5, 1.1, -0.2, 0.5])], { tall: 2.35, yaw: 0.15 }],
  pro: () => [[['gamer', -0.5, 0, 0.2, 1.25], ['r_trophy', 0.75, -0.2, 0, 0.8], ['r_crown', 1.4, 0.2, 0, 0.6]], { tall: 1.8 }],
  gate: () => [[['gate', -1.5], ['gate', 1.5], ['bar:3', 0, 0, 0, 1, '#2F7BFF'], ['pane:3', 0, 0, 0, 1, '#2F7BFF']], { tall: 3.2, yaw: 0.35 }],
  gym: () => [[['coach', -0.45, 0, 0, 1.2], ['r_dumbbell', 0.75, -0.3]], { tall: 1.7 }], trial: () => [[['lecturer', -0.5, 0, 0.1, 1.2], ['r_contract', 0.7, -0.4, -0.2]], { tall: 1.7 }],
  shelter: () => [[['e_shelter']], { tall: 2.1, yaw: 0.25 }], dog: () => [[['pup', 0, 0, 0.2, 1.3]], { tall: 1.1 }],
  survey: () => [[['kiki', -0.5, 0, -1.1, 1.2], ['r_contract', 0.7, -0.4, -0.2]], { tall: 1.7 }], tower: () => [[['e_tower']], { tall: 2.8, yaw: 0.3 }],
  petrol: (c) => [[['e_pump'], ['barrel', 1.35, 0.1], ...folk(c, [4, -1.15, -0.2, 0.3])], { tall: 2.1, yaw: 0.3 }],
  actor: () => [[['folk0', -0.45, 0, 0.1, 1.25, '#FF5C8A'], ['r_vip', 0.6, -0.3], ['folk4', -1.5, 0.5, 0.4, 1, '#8A90AD'], ['folk5', 1.6, 0.5, -0.4, 1, '#8A90AD']], { tall: 1.8 }],
  storm: () => [[['cabin', -1], ['pine', 2.4, 0.3], ['pine', -3.6, 0.8]], { tall: 4.6, yaw: 0.25 }],
};
const scenery = (id, color) => { const [cast, o] = (STAND[id] || STAND.busstop)(color); return h('div.stand', {}, pic(cast, { size: 176, wide: 1.8, ...o })); };

// ---- The trip

/** slot is { key, st }: where it's kept, and all there is to know about it. */
export function trip(app, slot) {
  const run = new Run(slot.st), { st, b } = run, { kit } = app;
  const page = (...nodes) => {
    applyTheme(THEMES[st.world % 3]);
    const el = steady(h(`div.page.horde.trip.w${st.world % 3}`, {}, purse(app, run, kit.back('horde')), ...nodes));
    kit.show(el);
    land(el.querySelector('h1'));
  };
  const save = (quiet) => app.save(slot, quiet);
  /** Does something, puts it away, and shows whatever comes next. */
  const then = (fn, sound = 'tick') => () => { app.play(sound); fn(); if (save()) draw(); };
  const head = (title, ...text) => h('header.say2', {}, h('h1', {}, title), text.filter(Boolean).map((t) => h('p', {}, t)));
  const onward = (label = 'Carry on', fn = () => run.leave()) => h('button.btn.hot', { type: 'button', onclick: then(fn) }, label);

  let order = {}; // how the shop's shelves are laid out
  const PAGES = {
    map() {
      const { world, row, map } = st;
      const go = (l) => then(() => run.go(l), 'go')();
      const ahead = (n) => { const kinds = [...new Set(n.to.map((t) => map[row + 2]?.[t]?.k).filter(Boolean))]; return kinds.length > 0 && h('small.then', {}, 'Then ', kinds.map((k, i) => [i ? ' or ' : '', KIND[k].toLowerCase().replace('the end of the road', 'the boss').replace('something\u2019s up', 'a surprise').replace('supply drop', 'a supply drop').replace('camp', 'a camp').replace('shop', 'a shop')])); };
      /** What's at a stop: its name, and a sentence. */
      const about = (n) => (n.k === 'fight' ? [SCENES[n.scene].name, SCENES[n.scene].says] : n.k === 'elite' ? [KIND.elite, `Somebody difficult, halfway up. Leaves a souvenir and a good card.${n.scene === 'plain' ? '' : ` ${SCENES[n.scene].says}`}`]
        : n.k === 'boss' ? [BOSSES[n.boss].name, app.knows('b.' + n.boss) ? BOSSES[n.boss].says : BOSSES[n.boss].line] : { shop: ['Shop', 'Cards, souvenirs and people, for cash.'], event: [KIND.event, 'Could be anything.'], supply: [KIND.supply, 'A souvenir, for nothing.'], camp: ['Camp', 'Rest, teach somebody something, or go and look for cash.'] }[n.k]);
      const way = (l) => {
        const n = map[row + 1][l], [name, text] = about(n);
        return option({ cls: `.way2.${n.k}`, art: n.k === 'boss' ? bossPic(n.boss, 64) : h('i.round', {}, icon(n.k)), name, text, foot: ahead(n), side: n.gift && h('span.gift', {}, icon(n.gift), GIFT[n.gift](run.promise(n.gift))), onclick: () => go(l) });
      };
      const legend = h('p.small.legend2', { 'aria-live': 'polite' }, row < 0 || !app.knows('map') ? 'Tap a stop further on to see what\u2019s there.' : '');
      const peek = (r, l, g) => {
        const n = map[r][l], [name, text] = about(n);
        app.play('tick');
        for (const o of g.parentNode.querySelectorAll('.looked')) o.classList.remove('looked');
        g.classList.add('looked');
        legend.replaceChildren(h('b', {}, name), `: ${text}`, n.gift && r > row ? ` Gets you ${GIFT[n.gift](run.promise(n.gift)).replace(/^A /, 'a ')}.` : '');
      };
      const left = map.length - 1 - row;
      page(head(place(world), row < 0 ? WORLDS[world % 3].line : left === 1 ? 'One more, and it\u2019s a big one.' : `${left} more to go.`), chart(run, go, peek), legend, h('div.offers', { 'aria-label': 'Where to?' }, run.ways.map(way)),
        !app.knows('map') && h('p.small', {}, 'Every stop gets you something. Fights give what it says on the right.'));
      app.know('map');
    },
    spoils() {
      const n = st.now, next = st.queue[0], boss = n.kind === 'boss', got = next?.k === 'got' ? next : null;
      const line = (k, v, chips) => (k === 'people' ? [icon('people'), v > 0 ? `${count(v, 'person', 'people')} joined${chips ? `, the others left $${chips}` : ''}` : chips ? `No room for them. They left $${chips}` : 'No room for anybody else'] : [icon('cash'), `$${v}${k === 'rent' ? ' in interest' : ''}`]);
      const rows = [...n.lines.filter(([, v]) => v || v === 0).map((l) => line(...l)), ...(got ? [[...line(got.what, got.n, got.chips), 1]] : [])];
      page(head(boss ? `${BOSSES[st.stats.slain.at(-1)].name}, beaten` : n.kind === 'elite' ? 'That was the difficult one' : pickBy(st, ['Road clear', 'And breathe', 'Nobody saw that', 'Next']), n.lost ? `${count(n.kills, 'zombie')}. You lost ${count(n.lost, 'person', 'people')}${n.joined ? ` and found ${n.joined}` : ''}.` : `${count(n.kills, 'zombie')}, and everybody is still here.`),
        boss && h('div.stand', {}, bossPic(st.stats.slain.at(-1), 170, { wide: 1.8, fit: 'low' })),
        h('ul.got', {}, rows.map(([ic, text, gift]) => h(gift ? 'li.gift2' : 'li', {}, ic, h('b', {}, text), gift && h('small', {}, 'As promised')))),
        Object.keys(n.tally).length > 1 && h('section', {}, h('h2', {}, 'Who did the work'), tally(n.tally, 5)),
        onward('Carry on', () => { run.leave(); if (got) run.leave(); }));
    },
    got() { const n = st.now; page(head(n.what === 'cash' ? `$${n.n}` : n.n > 0 ? `${count(n.n, 'person', 'people')} more` : 'Full house', n.what === 'cash' ? 'It was just lying there.' : n.n > 0 ? 'They were hiding. Not very well.' : 'There\u2019s no room for anybody else.', n.chips && `Whoever didn\u2019t fit left you $${n.chips} for the road.`), h('div.stand', {}, n.what === 'cash' ? pic('c_cash', { size: 150, tall: 1.6 }) : pic(folk(app.color, [0, -0.9, 0, 0.2], [2, -0.3, -0.2, 0.1], [4, 0.3, -0.2, -0.1], [5, 0.9, 0, -0.2]), { size: 150, wide: 1.7, tall: 1.5 })), onward()); },
    told() { const id = st.told?.at(-1); page(head(st.now.title), EVENTS[id]?.name === st.now.title && scenery(id, app.color), h('p.story', {}, st.now.text), onward()); },
    event() {
      const { id } = st.now, e = EVENTS[id], room = run.s.cap - b.crew;
      page(head(e.name), scenery(id, app.color), h('p.story', {}, e.says), e.folk && room < 12 && h('p.small', {}, `${room > 0 ? `You have room for ${count(room, 'more person', 'more people')}.` : 'You have no room for more people.'} Whoever doesn\u2019t fit leaves you some cash.`),
        h('div.stack', {}, e.choices.map(([k, text], i) => { const no = run.cant(k); return h(i ? 'button.btn.line' : 'button.btn', { type: 'button', disabled: Boolean(no), onclick: then(() => run.choose(k)) }, text.replace('#', run.dear(45)), no && h('small', {}, `${no}.`)); })));
    },
    camp() {
      const rest = run.rest, room = Math.max(0, run.s.cap - b.crew), can = run.teachable;
      page(head('Camp', pickBy(st, ['Somebody has beans. Somebody always has beans.', 'The fire is small, and so are the portions.', 'Nobody mentions tomorrow.'])),
        h('div.stand.night', {}, pic([['y_fire', 0, -0.1], [b.leader, -1.05, 0.2, -0.75, 1.05], ...b.sp.slice(0, 4).map((m, i) => [m.id, [1.05, -1.8, 1.8, 0.45][i], [0.2, 0.5, 0.5, 1][i], [0.9, -0.6, 0.8, 0.2][i]])], { size: 176, wide: 1.8, tall: 1.75, yaw: 0.05 })),
        h('div.offers', {},
          option({ art: icon('people'), cls: '.flat', name: 'Rest', text: rest ? (room ? `Word gets round. ${count(Math.min(rest, room), 'person', 'people')} ${Math.min(rest, room) === 1 ? 'turns' : 'turn'} up by the morning.` : 'You\u2019re full already. Nobody else fits round the fire.') : 'You signed something about this. Nobody comes.', disabled: !rest || !room, onclick: then(() => run.camp('rest'), 'join') }),
          option({ art: icon('training'), cls: '.flat', name: 'Teach', text: can ? 'One of your specialists goes up a level.' : 'Nobody has anything left to learn.', disabled: !can, onclick: then(() => run.camp('train')) }),
          option({ art: icon('cash'), cls: '.flat', name: 'Look around', text: `$${Math.round(25 * (1 + run.s.cash))}, and a card.`, onclick: then(() => run.camp('forage'), 'cash') })));
    },
    relic() {
      const n = st.now;
      page(head({ boss: 'It was guarding these', elite: 'They left something', supply: 'Supply drop', trial: 'Your free trial' }[n.from] || 'Take your pick', n.offers.length > 1 ? 'Pick one. It joins what you already have.' : 'Yours, if you want it. It joins what you already have.'),
        h('div.offers', {}, n.offers.map((id, i) => option({ cls: ['', '.rare', '.epic'][RELICS[id].tier], art: face('relic', id, 72), tag: ['Souvenir', 'Rare souvenir', 'Boss\u2019s own'][RELICS[id].tier], name: RELICS[id].name, text: RELICS[id].says, onclick: then(() => run.pick(i), 'relic') }))),
        h('button.btn.line', { type: 'button', onclick: then(() => run.pick(-1), 'cash') }, `${n.offers.length > 1 ? 'None of them' : 'No'}, $${run.dear(20)} instead`));
    },
    gun() {
      const { offers } = st.now, mine = GUNS[b.gun], name = mine.name.toLowerCase();
      page(head('New guns', `One kind, for everybody. The mark on each bar is your ${name}.`), h('div.offers', {}, offers.map((g, i) => option({ cls: '.arms', art: face('gun', g, 76), name: GUNS[g].name, text: GUNS[g].says, foot: aim(b, g), onclick: then(() => run.pick(i), 'gold') }))),
        h('button.btn.line', { type: 'button', onclick: then(() => run.pick(-1)) }, `Keep the ${name}`, h('small', {}, mine.says)));
    },
    teach() {
      const n = st.now, more = n.n > 1;
      page(head(n.from === 'pro' ? 'Who gets the training?' : 'Teach somebody', more ? 'Two levels at once.' : 'One level, right now.'), h('div.offers', {}, b.sp.filter((m) => m.lv < TOP).map((m) => {
        const to = Math.min(TOP, m.lv + n.n), d = SPECIALISTS[m.id];
        return option({ art: face('sp', m.id, 76), name: d.name, tag: `Level ${to}`, text: d.says.slice(m.lv, to).join(' '), foot: h('span.under', {}, pips(m.lv, to)), onclick: then(() => run.teach(m.id), 'pick') });
      })));
    },
    drill() {
      page(head('Train a perk', 'One rank, for everybody.'), h('div.offers', {}, Object.keys(b.perks).filter((p) => b.perks[p] < TOP).map((p) => option({ cls: '.flat', art: icon(p), name: PERKS[p].name, tag: `Rank ${b.perks[p] + 1}`, text: PERKS[p].says, foot: under([pips(b.perks[p], b.perks[p] + 1), gain(b, p, b.perks[p] + 1)]), onclick: then(() => run.drill(p), 'pick') }))));
    },
    merge() {
      let one = null;
      const list = h('div.offers');
      const title = h('h1', {}, 'Who comes out?');
      const text = h('p', {}, 'Pick somebody to keep. Their levels add up, and anything over five is the last step.');
      const fill = () => list.replaceChildren(...b.sp.filter((m) => m.id !== one).map((m) => option({ art: face('sp', m.id, 64), name: SPECIALISTS[m.id].name, tag: `Level ${m.lv}`, text: one ? `Goes in, and doesn\u2019t come out. ${SPECIALISTS[one].name} ends up ${becomes(b.sp.find((x) => x.id === one), m)}.` : SPECIALISTS[m.id].gun, onclick: () => { if (one) then(() => run.merge(one, m.id), 'gold')(); else { app.play('tick'); one = m.id; title.textContent = 'And who goes in?'; text.textContent = `${SPECIALISTS[one].name} is waiting by the hatch.`; fill(); steady(list); scrollTo(0, 0); } } })));
      fill();
      page(h('header.say2', {}, title, text), list, h('button.btn.line', { type: 'button', onclick: then(() => run.merge()) }, 'Never mind'));
    },
    shop() {
      const { items, small } = st.now;
      const room = run.s.cap - b.crew;
      const read = (i) => (i.k === 'card' ? reading(b, i.sold ? i.card : run.card(i)) : i.k === 'relic' ? { art: face('relic', i.id, 60), tag: ['Souvenir', 'Rare souvenir', 'Top shelf'][RELICS[i.id].tier], name: RELICS[i.id].name, text: RELICS[i.id].says } : i.k === 'people' ? { art: icon('people'), name: `${i.n} people`, text: `Looking for work. Have their own guns.${room > 0 && room < i.n && !i.sold ? ` You have room for ${room}.` : ''}` } : i.k === 'reroll' ? { art: icon('roll'), name: 'Two card swaps', text: 'For when you don\u2019t like what you get.' } : { art: icon('training'), name: 'A lesson', text: 'Somebody of your choice goes up a level.' });
      const can = (i) => !run.why(i), at = st.been.length;
      if (order.at !== at || order.list.length !== items.length) order = { at, list: items.map((_, n) => n).sort((p, q) => can(items[q]) - can(items[p])) };
      const shelf = order.list.map((n) => {
        const i = items[n];
        const { foot, ...r } = read(i), no = run.why(i), dull = i.k !== 'relic' && !(i.k === 'card' && i.card.k === 'sp');
        return option({ ...r, cls: `${dull ? '.flat' : ''}${i.sold ? '.sold' : ''}${i.card?.rare || RELICS[i.id]?.tier === 1 ? '.rare' : RELICS[i.id]?.tier === 2 ? '.epic' : ''}`, text: no && !i.sold && no !== 'Not enough cash' ? `${r.text} ${no}.`.trim() : r.text, foot: !i.sold && under(foot), side: h('span.price', {}, i.sold ? 'Sold' : `$${run.price(i)}`), disabled: Boolean(no), onclick: () => { if (!run.buy(n)) return; app.play('buy'); if (!save()) return; if (st.now.k === 'shop') { const y = scrollY; draw(); scrollTo(0, y); } else draw(); } });
      });
      page(head(small ? 'The kiosk' : 'Shop', pickBy(st, ['Everything must go. Preferably with you.', 'No refunds. No questions either.', 'The till still works, so he still works.'])), h('div.offers.shelf', {}, shelf), h('button.btn.hot', { type: 'button', onclick: then(() => run.leave()) }, 'That\u2019s all, thanks'));
    },
    won() {
      app.play('won');
      page(head('Exactly as advertised', `All three worlds, and ${count(headsOf(b), 'person', 'people')} to tell the tale. Nobody will believe them.`), h('div.stand.party', {}, pic([[b.leader, 0, -0.4, 0, 1.25], ...b.sp.map((m, i) => [m.id, [-0.9, 0.9, -1.7, 1.7, -0.45, 0.45, 0][i], [0, 0, 0.3, 0.3, 0.8, 0.8, 1.2][i], 0, 1.05])], { size: 190, wide: 1.8, tall: 1.75, yaw: 0.05 })),
        h('div.stack', {}, h('button.btn.hot', { type: 'button', onclick: then(() => run.onward(false)) }, 'Go home and count the tins'), h('button.btn.line', { type: 'button', onclick: then(() => run.onward(true), 'go') }, 'See where the road goes')),
        h('p.small', {}, 'The road goes on for as long as you do. The win is yours either way, and every stop after this one still counts.'));
    },
    deal() { run.next(); draw(); },
    end() { ending(app, slot, run); },
  };

  function fight() {
    let r;
    try {
      r = road(app, run, { over: draw, leave: () => kit.go('horde'), save });
      kit.show(r.el);
      kit.own(r);
      r.start();
    } catch (e) {
      kit.own(null);
      if (e.message !== 'no webgl') throw e;
      kit.show(h('div.page.horde', {}, h('header.top', {}, h('h1', {}, 'No picture'), kit.back('horde')), h('p', {}, 'This browser can\u2019t draw in 3D (it has no WebGL 2). An up-to-date Safari, Chrome or Firefox can. Your run is saved.')));
    }
  }
  function draw() {
    if (st.now.k === 'road') { fight(); return; }
    app.audio.mood(st.now.k === 'end' ? 'end' : 'map', st.world);
    if (st.cards) { page(table(app, run, () => (!run.b.sp.length ? 'Who comes along?' : st.row < 0 && !st.world ? 'Before you go' : st.now.k === 'deal' && st.rare ? 'A good one' : 'Pick a card'), draw, save)); return; }
    PAGES[st.now.k]();
  }
  draw();
}
/** What somebody is when somebody else has gone into the machine for them. */
const becomes = (p, q) => (p.evo ? 'exactly as before' : p.lv + q.lv > TOP ? `at level ${TOP}, with the last step` : `at level ${p.lv + q.lv}`);
/** One of a few ways to say something: always the same one at the same stop. */
const pickBy = (st, list) => list[(st.been.length + (st.seed % 97)) % list.length];

// ---- What it was all worth

const OVER = ['Can you do better?', 'So close', 'And that\u2019s that', 'Nobody\u2019s perfect', 'It looked easier in the ad', 'You were the 99%'];
const PAY = { half: () => 'Half a road', roads: (n) => count(n, 'road'), elites: (n) => count(n, 'elite'), bosses: (n) => count(n, 'boss', 'bosses'), win: () => 'The win', threat: (n) => `Threat level ${n}`, more: () => 'Extra tins' };
/** Lets a number run up to where it's going. */
function climb(app, el, n, label = (x) => num(x)) {
  if (app.calm) { el.textContent = label(n); return; }
  const t0 = performance.now(), T = Math.min(1100, 350 + n * 2);
  const step = (t) => { const k = Math.min(1, (t - t0) / T); el.textContent = label(n * (1 - (1 - k) ** 3)); if (k < 1 && el.isConnected) requestAnimationFrame(step); };
  el.textContent = label(0);
  requestAnimationFrame(step);
}
/** What a deed brought you, with a picture. */
export function prize(id) {
  const { gives } = DEEDS[id];
  if (gives.sp) return [face('sp', gives.sp, 56), `${SPECIALISTS[gives.sp].name} can now turn up`];
  if (gives.leader) return [face('leader', gives.leader, 56), `${LEADERS[gives.leader].name} wants to lead`];
  if (gives.relic) return [face('relic', gives.relic, 56), `${RELICS[gives.relic].name} can now turn up`];
  return [h('i.round', {}, icon('tins')), `${num(gives.tins)} tins`];
}
/** All the deeds there are, the ones you are closest to first and the ones you have done last. */
export function nearest(app) {
  const T = app.tale, far = (id) => (app.meta.deeds[id] ? -1 : Math.min(1, DEEDS[id].get(T) / DEEDS[id].of));
  return Object.keys(DEEDS).sort((a, b) => far(b) - far(a));
}
/** One deed, and how far along you are. */
export function goal(app, id) {
  const d = DEEDS[id], { gives } = d, n = d.get(app.tale), done = app.meta.deeds[id], hidden = !done && !gives.tins, [art, text] = prize(id);
  const far = id.startsWith('threat') ? (n ? `Threat ${n - 1} so far` : 'No win yet') : `${num(Math.min(d.of, n))} of ${num(d.of)}`;
  return h(done ? 'li.done' : 'li', {}, hidden ? face(gives.sp ? 'sp' : gives.leader ? 'leader' : 'relic', gives.sp || gives.leader || gives.relic, 56, { dark: '#1A0F30' }) : art,
    h('div', {}, h('b', {}, d.name), h('span', {}, d.says), done ? h('small', {}, text) : [bar(n / d.of), h('small', {}, `${far}. ${hidden ? (gives.sp ? 'Somebody new' : gives.leader ? 'A new leader' : 'A new souvenir') : text}`)]), done && icon('tick'));
}
function ending(app, slot, run) {
  if (!slot.books) app.settle(slot);
  const { st, b } = run, { stats } = st, { kit } = app, { books, fresh } = slot;
  const won = Boolean(stats.wins), L = LEADERS[b.leader], fair = st.mode !== 'free';
  if (fresh) { app.play(won ? 'fanfare' : 'over'); app.seen(slot); }
  const score = h('b.big', { style: { '--n': String(num(st.score).length) } }, num(st.score)), tins = h('b');
  const where = !st.been.length ? 'You never left.' : st.world > 2 || stats.endless || st.mode === 'daily' ? `Stop ${st.been.length}, ${place(st.world)}.` : won ? 'All three worlds.' : `Stop ${st.been.length} of ${run.rows * 3}, ${place(st.world)}.`;
  const up = books.after > books.before;
  const points = app.points(b.leader), rank = app.rank(b.leader), T = app.tale;
  const near = nearest(app).filter((id) => !app.meta.deeds[id] && DEEDS[id].of > 1 && DEEDS[id].get(T) / DEEDS[id].of > 0.3).slice(0, 3);
  const harder = won && !fair && app.threats > st.threat ? st.threat + 1 : 0;
  const spend = !fair && app.cheap, again = (cls) => h(`button.btn${cls}`, { type: 'button', onclick: () => kit.go('horde/new') }, 'Again'), home = (cls, text) => h(`button.btn${cls}`, { type: 'button', onclick: () => kit.go('horde/home') }, text);
  const page = steady(h(`div.page.horde.ending.w${st.world % 3}`, {}, h('header.top', {}, h('div', {}, h('h1', {}, won ? 'As advertised' : dice('over', st.seed, st.been.length).pick(OVER)), h('p', {}, st.quit && !won ? `You went home. ${where}` : where)), kit.back('horde')),
    h('div.total', {}, score, h('span', {}, 'points', app.isBest(slot) && h('em', {}, 'Your best'))),
    h('div.sum', {}, h('div', {}, h('b', {}, num(stats.kills)), stats.kills === 1 ? 'zombie' : 'zombies'), h('div', {}, h('b', {}, num(stats.most)), 'people at most'), h('div', {}, h('b', {}, String(b.level)), b.level === 1 ? 'level' : 'levels'), h('div', {}, h('b', {}, `${stats.ticks ? Math.max(1, Math.round(stats.ticks / 3600)) : 0} min`), 'of fighting')),
    h('section', {}, h('div.head', {}, h('h2', {}, 'Tins'), h('span.coin', {}, icon('tins'), tins)), books.pay.lines.length ? h('ul.bill', {}, books.pay.lines.map(([k, n, t]) => h('li', {}, h('span', {}, PAY[k](n)), h('b', {}, `+${num(t)}`)))) : h('p', {}, 'You turned round before the first road was over. Nobody pays for that.'),
      books.pay.n > 0 && !Object.keys(app.meta.up).length && h('p', {}, 'Tins buy things for your hideout. Those stay, and they make every run after this one easier.')),
    h('section.lead', {}, face('leader', b.leader, 72, rank >= 10 ? { gold: 1 } : {}), h('div', {}, h('h2', {}, up ? `${L.name} is now rank ${books.after}` : `${L.name}, rank ${rank}`), bar(toRank(points, rank)), h('p', {}, `+${num(books.points)} points. `, up ? RANK_SAYS[books.after] : rank < RANKS.length ? `${num(RANKS[rank] - points)} to go for the next one.` : 'There is no rank eleven.'))),
    harder > 0 && h('section.harder', {}, h('div.head', {}, h('h2', {}, `Threat level ${harder} is open`), h('span', {}, `+${harder * 10}% tins`)), h('p', {}, `${THREATS[harder - 1].says} ${harder > 1 ? 'And everything from the levels before it.' : 'There are fifteen levels, and every one adds something.'}`), h('button.btn.line', { type: 'button', onclick: () => { app.lastThreat = harder; kit.go('horde/new'); } }, `Play at threat level ${harder}`)),
    books.deeds.length > 0 && h('section', {}, h('h2', {}, 'New'), h('ul.news', {}, books.deeds.map((id) => { const [art, text] = prize(id); return h('li', {}, art, h('span', {}, h('b', {}, text), h('small', {}, `${DEEDS[id].name}: ${DEEDS[id].says}`))); }))),
    h('div.stack', {}, fair ? h('button.btn.hot', { type: 'button', onclick: () => kit.go(app.pageOf(slot)) }, 'Leaderboard') : spend ? home('.hot', 'Spend your tins') : again('.hot'),
      h('div.pair', {}, spend ? again('.line') : home('.line', 'Hideout'), h('button.btn.line', { type: 'button', onclick: () => app.share(slot) }, 'Share'))),
    near.length > 0 && h('section', {}, h('h2', {}, 'Nearly there'), h('ul.deeds', {}, near.map((id) => goal(app, id)))),
    Object.keys(stats.tally).length > 0 && h('section', {}, h('h2', {}, 'Who did the work'), tally(stats.tally, 8)),
    h('button.text', { type: 'button', onclick: () => crewSheet(run) }, 'Look at the crew once more')));
  applyTheme(THEMES[st.world % 3]);
  kit.show(page);
  land(page.querySelector('h1'));
  climb(app, tins, books.pay.n, (n) => `+${num(n)}`);
  if (fresh) climb(app, score, st.score);
}
