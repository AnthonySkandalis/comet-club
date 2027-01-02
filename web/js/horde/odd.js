// The road of the week, and something about it isn't right. From Monday to Sunday everybody gets the same one, as often as
// they like, and only their best go counts.
import { h } from '../ui.js';
import { api, flushOutbox } from '../store.js';
import { addDays } from '../engine.js';
import { num, count, pic, note, facts, steady, land } from './base.js';
import { RULES, LEADERS } from './data.js';
import { seedOf } from './rules.js';
import { FAIR, shapeOf } from './run.js';
import { WEEKS } from './week.js';
import { flags } from './map.js';

// ---- A picture for each of them

const folk = (c, gun, ...at) => at.flatMap(([i, x, y = 0, turn = 0]) => [['folk' + i, x, y, turn, 1.05, c], gun && [gun, x, y, turn, 1.05]]).filter(Boolean);
const row = (name, ...at) => at.map(([x, y = 0, turn = 0, big = 1]) => [name, x, y, turn, big]);
const LOOK = {
  sawnoffs: (c) => [folk(c, 'gun_sawnoff', [1, -0.8, 0.3, 0.3], [4, 0.8, 0.3, -0.3], [2, 0, -0.3]), { tall: 1.7 }],
  potatoes: (c) => [folk(c, 'gun_potato', [5, -0.8, 0.3, 0.3], [0, 0.8, 0.3, -0.3], [3, 0, -0.3]), { tall: 1.7 }],
  nobody: (c) => [folk(c, '', [0, -0.95, 0.5, 0.3], [2, 0.95, 0.5, -0.3], [3, 0, 0.6], [1, -0.5, -0.25, 0.15], [4, 0.5, -0.25, -0.15]), { tall: 1.7, above: 0.35 }],
  few: (c, leader) => [[[leader, 0, -0.2, 0, 1.15], ...folk(c, '', [1, -1, 0.35, 0.3], [4, 1, 0.35, -0.3])], { tall: 1.7 }],
  tricks: (c, leader) => [[[leader, 0, 0, 0, 1.15, '', 1]], { tall: leader === 'lolly' ? 2 : 1.6 }],
  bosses: () => [[['b_bus', 1.6, 2.4, -0.5], ['b_butcher', -1.5, -1.6, 0.2]], { tall: 7 }],
  buckets: () => [row('bucket', [-0.85, 0.3, 0.3], [0.85, 0.3, -0.3], [0, -0.3]), { tall: 1.9 }],
  late: () => [row('runner', [-0.9, 0.5, 0.2], [0, 0, 0.1], [0.9, -0.4]), { tall: 1.8, yaw: 0.9 }],
  elites: () => [[...row('big', [0, 0.3]), ...row('riot', [-1.35, -0.1, 0.3]), ...row('doctor', [1.35, -0.1, -0.3])], { tall: 2.4 }],
  double: () => [[...row('shambler0', [-1.5, 0.5, 0.2], [0.35, -0.2]), ...row('shambler1', [-0.35, -0.2], [1.5, 0.5, -0.2]), ...row('shambler2', [-0.95, 0.15, 0.1], [0.95, 0.15, -0.1])], { tall: 1.8 }],
  gates: () => [[['gate', -4.5], ['gate', -1.5], ['gate', 1.5], ['gate', 4.5], ...[-3, 0, 3].flatMap((x, i) => [['bar:3', x, 0, 0, 1, ['#2F7BFF', '#FF3D5A', '#2F7BFF'][i]], ['pane:3', x, 0, 0, 1, ['#2F7BFF', '#FF3D5A', '#2F7BFF'][i]]])], { tall: 3.4, yaw: 0.25 }],
  sale: () => [[['e_vending', -0.5, 0.2, 0.1], ['r_piggy', 0.75, -0.3, 0, 0.9], ['c_cash', 1.3, 0.3, 0, 0.8]], { tall: 2.1, yaw: 0.25 }],
};
const sign = (app, { rule, leader }, o, now) => { const [cast, how] = (LOOK[rule] || LOOK.nobody)(app.color, leader); return pic(cast, { yaw: 0.15, fit: 1, ...how, ...o }, now); };
const date = (app, k) => app.kit.nice(k, { day: 'numeric', month: 'long' });

// ---- The pages

/** In a few words, for the front page. Nobody hears about it before they've been out once. */
export function weekNews(app) {
  if (!app.tale.n.runs) return null;
  const { kit } = app, w = app.weekly(), { slot, top, soon, days } = w, half = slot?.st && !slot.books, news = slot?.st && slot.fresh, last = !soon && w.week > WEEKS && app.weekly(addDays(w.week, -7)), still = last?.slot?.st && (!last.slot.books || last.slot.fresh);
  const text = soon ? `A road with odd rules: a new one every week, and as many goes as you like. This is the first, from ${kit.nice(w.week, { weekday: 'long' })}.`
    : half ? `This week\u2019s road. You\u2019re at stop ${Math.max(1, slot.st.been.length)}.` : top ? `This week\u2019s road. Your best is ${num(top.score)}, and ${days > 1 ? 'you can always have another go' : 'it ends tonight'}.`
      : 'This week\u2019s road. Have as many goes as you like: only your best one counts.';
  const go = (to, sound) => () => { app.play(sound); kit.go(to); };
  return h('section.daily', {}, sign(app, w, { size: 88 }), h('div', {}, h('h2', {}, RULES[w.rule].name), h('p', {}, text),
    h('button.btn.small.line', { type: 'button', onclick: half || news ? go(`horde/${w.id}/play`, 'go') : go('horde/week', 'tick') }, news ? 'See how you did' : half ? 'Carry on' : soon ? 'How it works' : top ? 'Another go' : 'Take the road'),
    still && h('button.text', { type: 'button', onclick: go(`horde/${last.id}/play`, 'go') }, last.slot.books ? 'See how you did last week' : 'You\u2019re still on last week\u2019s road')));
}

/** It isn't going well, and there's always another go. */
function stopHere(app, { id, slot }) {
  const button = (text, go, kind = '.line') => h('button.btn' + kind, { type: 'button', onclick: () => { d.close(); go?.(); } }, text);
  const d = note('Stop this go?', h('p', {}, `It\u2019s worth ${num(slot.st.score)} points so far. If that\u2019s your best this week, it counts, and the tins are yours either way. After that you can start from the beginning.`),
    button('Stop this go', () => { const s = app.slot(slot.key); if (s?.st && !s.books) app.giveUp(s); app.kit.go(`horde/${id}/play`); }, '.hot'), button('Keep going'));
}

/** All about one of them: this week's, or one from before. */
export function weekly(app, w) {
  const { kit } = app, { week, id, rule, leader, slot, top, goes, days, over, soon } = w, R = RULES[rule], L = LEADERS[leader], half = slot?.st && !slot.books, news = slot?.st && slot.fresh;
  const now = app.weekly(), done = half ? goes - 1 : goes;
  const play = (label, small) => h('button.btn.hot', { type: 'button', onclick: () => { app.play('go'); if (!half && !news) app.again(w); kit.go(`horde/${id}/play`); } }, label, small && h('small', {}, small));
  const step = (n, label) => { const k = addDays(week, 7 * n), ok = k >= WEEKS && k <= now.week; return h('button.text', { type: 'button', disabled: !ok, style: ok ? {} : { visibility: 'hidden' }, onclick: () => kit.go(k === now.week ? 'horde/week' : `horde/w${k}`) }, label); };
  const poles = flags(app, { seed: seedOf('horde', id), id, rule, rows: shapeOf({ mode: 'week', b: { rule } }).rows, hand: 0 }), before = h('p.small', { hidden: true });
  const board = !soon && kit.leaderboard('Leaderboard', async (scope) => {
    await flushOutbox(); // your own may still have to leave
    const d = await api('GET', `horde/${id}?scope=${scope}`);
    if (app.heard(w, d.runs)) { weekly(app, app.weekly(week)); return ''; }
    poles.fill(d.runs);
    if (d.last) { before.hidden = false; before.textContent = `Last week it was \u201c${RULES[app.weekly(addDays(week, -7)).rule].name}\u201d. ${d.last.id === app.me ? 'You' : d.last.name} got furthest, with ${num(d.last.score)}.`; }
    return d.runs.map((p) => ({ ...p, ticks: 0 }));
  }, { empty: over ? 'Nobody took this one.' : 'Nobody has been up here yet.', num: (p) => num(p.score), note: (p) => `Stop ${p.stops}, ${count(p.kills, 'zombie')}` });
  const h1 = h('h1', {}, R.name);
  kit.show(steady(h('div.page.horde.day2.week', {}, h('header.top', {}, h('div', {}, h1, h('p', {}, soon ? `The road of the week. It opens on ${kit.nice(week, { weekday: 'long' })}.` : over ? `${date(app, week)} to ${date(app, addDays(week, 6))}. It\u2019s closed.` : `This week\u2019s road. ${days > 1 ? `${days} days to go` : 'It ends tonight'}.`)), kit.back('horde')),
    h('div.stand', {}, sign(app, w, { size: 176, wide: 1.8 }, true)),
    top && h('div.total', {}, h('b.big', { style: { '--n': String(num(top.score).length) } }, num(top.score)), h('span', {}, `points. Your best${top.elsewhere ? ', from another device' : done > 1 ? ` of ${done} goes` : ''}: stop ${top.stops}.`)),
    h('p', {}, h('b', {}, R.says)),
    !soon && h('div.stack', {}, half ? play('Carry on', `You\u2019re at stop ${Math.max(1, slot.st.been.length)}`) : news ? play('See how you did') : over ? h('button.btn.hot', { type: 'button', onclick: () => kit.go('horde/week') }, 'This week\u2019s road') : play(top ? 'Another go' : 'Take the road'),
      half && !over && h('button.text', { type: 'button', onclick: () => stopHere(app, w) }, 'Stop this go'),
      top && !half && !news && h('button.btn.line', { type: 'button', onclick: () => app.shareTop(w) }, 'Share')),
    half && over && h('p.small', {}, days < -1 ? 'Too late for the leaderboard, but the tins still count.' : 'Finish it today, and it still counts.'),
    !over && [h('p', {}, `${L.name} leads. It\u2019s the same road with the same cards for everybody, all week, and it doesn\u2019t stop until you do. Have as many goes as you like: only your best one counts.`), facts(L, FAIR.rank, R.most?.slots === 0)],
    poles, board, !over && before, now.week > WEEKS ? h('div.days', {}, step(-1, 'Week before'), step(1, 'Week after')) : h('p.small', {}, 'There\u2019s another one every Monday, and it\u2019s never the same.'))), kit.tabs('today'));
  land(h1);
  app.audio.mood('title');
}
