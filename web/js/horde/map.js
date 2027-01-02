// The map, lying on its side so that all of it fits on a phone. On the way it is yours. Once you've finished a road that
// everybody gets, there is a flag on it for each of them, at the stop where the run was over.
import { h } from '../ui.js';
import { store } from '../store.js';
import { COLORS } from '../art.js';
import { icon, num, count } from './base.js';
import { SCENES, WORLDS, BOSSES } from './data.js';
import { placeOf } from './rules.js';
import { chart, legsOf } from './run.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in attrs) if (attrs[k] !== undefined) e.setAttribute(k, attrs[k]); e.append(...kids.flat().filter(Boolean)); return e; };
/** A world by name. After the third one it starts all over again, only worse. */
const nameOf = (world, place) => WORLDS[place].name + (world > 2 ? `, round ${Math.floor(world / 3) + 1}` : '');
export const place = (st) => nameOf(st.world, placeOf(st));
export const KIND = { fight: 'A road', elite: 'An elite', shop: 'Shop', event: 'Something\u2019s up', supply: 'Supply drop', camp: 'Camp', boss: 'The end of the road' };
/** What's at a stop: its name, and a sentence. */
export const about = (app, n) => (n.k === 'fight' ? [SCENES[n.scene].name, SCENES[n.scene].says] : n.k === 'elite' ? [KIND.elite, `Somebody difficult, halfway up. Leaves a souvenir and a good card.${n.scene === 'plain' ? '' : ` ${SCENES[n.scene].says}`}`]
  : n.k === 'boss' ? [BOSSES[n.boss].name, app.knows('b.' + n.boss) ? BOSSES[n.boss].says : BOSSES[n.boss].line] : { shop: ['Shop', 'Cards, souvenirs and people, for cash.'], event: [KIND.event, 'Could be anything.'], supply: [KIND.supply, 'A souvenir, for nothing.'], camp: ['Camp', 'Rest, teach somebody something, or go and look for cash.'] }[n.k]);

const W = 458, H = 190;
const at = (rows, r, l) => [32 + (r * (W - 74)) / (rows - 1) + (r === rows - 1 ? 6 : 0), 32 + l * 63];
const bend = ([x, y], [x2, y2]) => `M${x} ${y}C${(x + x2) / 2} ${y} ${(x + x2) / 2} ${y2} ${x2} ${y2}`;
/** An icon with its middle at x, y. */
const sign = (name, x, y, size) => { const i = icon(name); for (const [k, v] of [['x', x - size / 2], ['y', y - size / 2], ['width', size], ['height', size]]) i.setAttribute(k, v); return i; };
/** One world. line(r, l, to) and look(r, l) say how the roads and the stops look, and tap is for when somebody wants to know. */
function sheet(map, { label, line, look, gift, tap, over, head = 0 }) {
  const rows = map.length, roads = [], stops = [];
  map.forEach((row, r) => row.forEach((n, l) => {
    if (!n) return;
    const [x, y] = at(rows, r, l), big = n.k === 'boss' ? 30 : 21;
    for (const to of n.to) roads.push(s('path', { d: bend([x, y], at(rows, r + 1, to)), class: line(r, l, to) }));
    const g = s('g', { class: `stop ${n.k}${look(r, l)}` }, s('circle', { cx: x, cy: y, r: big }), sign(n.k, x, y, big * 1.24));
    if (n.gift && gift(r)) g.append(s('circle', { class: 'badge2', cx: x + 16.5, cy: y + 12.5, r: 10.5 }), sign(n.gift, x + 16.5, y + 12.5, 15));
    g.addEventListener('click', () => tap(r, l, g));
    stops.push(g);
  }));
  return s('svg', { class: 'chart2', viewBox: `0 ${-head} ${W} ${H + head}`, role: 'img', 'aria-label': label }, roads, stops, over);
}

/** The world you're in. go is for a stop you can go to from here, and peek for any other. */
export function mine(run, go, peek) {
  const { st } = run, { map, row, lane, been, world } = st, { ways } = run;
  const walked = been.filter((b) => b[0] === world).map((b) => b[2]), open = (r, l) => r === row + 1 && ways.includes(l);
  return sheet(map, {
    label: `Map of ${place(st)}. Stop ${row + 1} of ${map.length} behind you.`,
    line: (r, l, to) => (walked[r] === l && walked[r + 1] === to ? 'walked' : row === r && lane === l ? 'open' : ''),
    look: (r, l) => (open(r, l) ? ' open' : r === row && l === lane ? ' here' : walked[r] === l ? ' been' : r <= row ? ' missed' : ''),
    gift: (r) => r > row, tap: (r, l, g) => (open(r, l) ? go(l) : peek(r, l, g)),
  });
}

// ---- Everybody's

const POLE = 33, CLOTH = 24;
const tint = (p) => COLORS[p.color] || COLORS[0];
const flag = (p, x, y, me) => s('g', { class: me ? 'flag me' : 'flag', transform: `translate(${x} ${y})` }, s('path', { class: 'pole', d: `M0 0V${-POLE}` }), s('path', { class: 'cloth', d: `M0 ${-POLE}h${CLOTH}l-6 7.500 6 7.500h${-CLOTH}z`, style: `fill: ${tint(p)}` }));
/** What the leaderboard knows, on the map. Without a way (from before they were kept) a flag stands at the edge, next to the stop it belongs to. */
function trail(p, rows) {
  const legs = legsOf(p.way), world = Math.floor((p.stops - 1) / rows), row = (p.stops - 1) % rows, leg = legs[world];
  const fits = leg && leg.lanes.length === row + 1;
  return { p, legs: fits ? legs : [], world, row, place: fits ? leg.place : world % 3, lane: fits ? leg.lanes[row] : row === rows - 1 ? 1 : -1 };
}
/** What: { seed, id, rows, hand, rule }, the road they were all on. Comes with fill(runs), for when the clubhouse has answered. */
export function flags(app, what) {
  const { seed, id, rows, hand, rule } = what, me = store.get('me')?.id;
  const box = h('section.flags', { hidden: true });
  box.fill = (runs) => {
    const all = runs.filter((p) => p.stops > 0).map((p) => trail(p, rows)), my = all.find((t) => t.p.id === me);
    box.hidden = !all.length;
    if (!all.length) return;
    const key = (world, place) => `${world}.${place}`, worlds = new Map();
    for (const t of all) { const k = key(t.world, t.place); if (!worlds.has(k)) worlds.set(k, { world: t.world, place: t.place, here: [] }); worlds.get(k).here.push(t); }
    const tabs = [...worlds.values()].sort((a, b) => a.world - b.world || a.place - b.place), chips = h('div.chips2', { role: 'group', 'aria-label': 'Which world' }), body = h('div');
    const open = (w) => {
      chips.replaceChildren(...tabs.map((t) => h('button', { type: 'button', 'aria-pressed': String(t === w), onclick: () => { app.play('tick'); open(t); } }, nameOf(t.world, t.place), h('i', { 'aria-label': count(t.here.length, 'flag') }, String(t.here.length)))));
      const on = chips.children[tabs.indexOf(w)];
      chips.scrollLeft = on.offsetLeft - chips.offsetLeft - 20;
      const map = chart(seed, w.world, rows, hand, id, w.place, rule), says = h('p.small.legend2', { 'aria-live': 'polite' });
      const who = (r, l) => w.here.filter((t) => t.row === r && (t.lane === l || (t.lane < 0 && map[r].findLastIndex(Boolean) === l)));
      const routes = s('g', { class: 'routes' }), poles = s('g', {});
      /** Who got as far as this, and how. */
      const show = (r, l, g) => {
        const list = who(r, l).sort((a, b) => b.p.score - a.p.score), [name, text] = about(app, map[r][l]), stop = w.world * rows + r + 1;
        for (const o of body.querySelectorAll('.looked')) o.classList.remove('looked');
        g?.classList.add('looked');
        says.replaceChildren(h('b', {}, `Stop ${stop}, ${name}`), list.length ? '' : text, ...list.slice(0, 8).map((t) => h('span.fell', {}, h('i', { style: { background: tint(t.p) } }), `${t.p.id === me ? 'You' : t.p.name} `, h('b', {}, num(t.p.score)))), list.length > 8 ? `and ${list.length - 8} more` : '');
        const walks = list.filter((t) => t.legs.length);
        routes.replaceChildren(...walks.flatMap((t, i) => {
          const { lanes } = t.legs[w.world], off = (i - (walks.length - 1) / 2) * Math.min(5, 14 / walks.length);
          return lanes.slice(1).map((to, k) => s('path', { d: bend(at(rows, k, lanes[k]), at(rows, k + 1, to)), transform: `translate(0 ${off})`, style: `stroke: ${tint(t.p)}` }));
        }));
      };
      const svg = sheet(map, { label: `Map of ${nameOf(w.world, w.place)}, with a flag for everybody who got no further. ${w.here.map((t) => `${t.p.name}, stop ${t.p.stops}`).join('. ')}.`, line: () => '', look: () => '', gift: () => false, tap: (r, l, g) => { app.play('tick'); show(r, l, g); }, over: poles, head: 26 });
      svg.insertBefore(routes, svg.querySelector('.stop'));
      map.forEach((row, r) => row.forEach((n, l) => {
        if (!n) return;
        const list = who(r, l).sort((a, b) => (a.p.id === me) - (b.p.id === me) || b.p.score - a.p.score), [x, y] = at(rows, r, l), gap = Math.min(13, 40 / Math.max(1, list.length - 1));
        list.forEach((t, i) => poles.append(flag(t.p, x - 6 + (i - (list.length - 1) / 2) * gap, y - (n.k === 'boss' ? 17 : 11), t.p.id === me)));
      }));
      body.replaceChildren(svg, says);
      // First the one you will be looking for.
      const first = w.here.find((t) => t.p.id === me) || w.here[0];
      const l = first.lane >= 0 ? first.lane : map[first.row].findLastIndex(Boolean), cells = map.flatMap((row, r) => row.map((n, k) => n && [r, k]).filter(Boolean));
      show(first.row, l, svg.querySelectorAll('.stop')[cells.findIndex(([r, k]) => r === first.row && k === l)]);
    };
    box.replaceChildren(h('h2', {}, 'How far everybody got'), h('p.small', {}, all.length > 1 ? 'A flag for everybody, where the run was over. Tap one to see which way they went.' : all[0] === my ? 'That flag is yours. The others get one when they have been up here.' : 'One flag so far.'), ...(tabs.length > 1 ? [chips] : []), body);
    open(tabs.find((t) => t.here.includes(my)) || tabs[0]);
  };
  return box;
}
