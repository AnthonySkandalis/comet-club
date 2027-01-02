// One fight and nothing else: to practise a boss that you've met.
import { h } from '../ui.js';
import { applyTheme } from '../art.js';
import { THEMES, icon, count, option, face, bossPic, tally, crewSheet, steady, land, headsOf } from './base.js';
import { BOSSES, WORLDS, LEADERS, mid } from './data.js';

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
