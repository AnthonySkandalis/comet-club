// The Sunday Machine: the pages. The week's drawings have turned solid. Build something out of them that gets a comet home.
import { benchOfDay, isSunday, DROPS, RATE } from './machine-engine.js';
import { Bench, drawMachine, drawThing, WORKSHOP as theme } from './machine-view.js';
import { bumpNumber } from './bump-engine.js';
import { RABBIT } from './bump-view.js';
import { addDays } from './engine.js';
import { applyTheme } from './art.js';
import { store, api, signedIn, send, flushOutbox } from './store.js';
import { sound, play as sfx } from './sound.js';
import { h, toast, act, face, sheet } from './ui.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
const secs = (ticks) => `${(ticks / RATE).toFixed(1)} seconds`;
const better = (a, b) => (!a ? b : !b ? a : b.score > a.score || (b.score === a.score && b.ticks > a.ticks) ? b : a);
/** For pictures only. */
const SAMPLE = { bench: { drop: [96, 34], home: [286, 300], tall: 350 }, parts: [{ lines: RABBIT, by: { color: 7 } }, { lines: RABBIT, by: { color: 4 } }], machine: [[0, 65, 141, 0, 0], [1, 204, 224, 12, 0]] };

export function createMachine(kit) {
  const { show, go, tabs, nice, today, inviteUrl, needClub, nudgeInstall, back } = kit;
  const me = () => store.get('me');
  /** { bench: what is standing there, best: { machine, score, ticks }, drops, done } */
  const mineOn = (day) => store.get(`machine.${day}`, {});
  const keep = (day, x) => store.set(`machine.${day}`, { ...mineOn(day), ...x });
  const done = (day) => Boolean(mineOn(day).done);
  const sundayBefore = (day) => { const d = addDays(day, -(new Date(`${day}T00:00:00Z`).getUTCDay() || 7)); return bumpNumber(d) >= 1 ? d : null; };
  const sundayFrom = (day) => addDays(day, (7 - new Date(`${day}T00:00:00Z`).getUTCDay()) % 7);

  async function load(day) {
    await flushOutbox();
    const cache = store.get('benches', {});
    let d;
    try { d = await api('GET', `machine/${day}`); } catch (e) { if (e.offline && cache[day]) return cache[day]; throw e; }
    store.set('benches', Object.fromEntries(Object.entries({ ...cache, [day]: d }).sort().slice(-2)));
    const m = mineOn(day);
    if (d.mine) keep(day, { drops: Math.max(m.drops || 0, d.mine.drops), done: m.done || d.mine.done, best: better(m.best, d.mine.score ? { machine: d.mine.machine, score: d.mine.score, ticks: d.mine.ticks } : null) });
    return d;
  }

  const heading = (day) => h('header.top', {}, h('div', {}, h('h1', {}, 'Sunday Machine'), h('p', {}, isSunday(day) ? nice(day) : `Opens on ${nice(sundayFrom(day))}`)), back(day === today() ? 'bump' : 'machine'));
  function past(day) {
    const all = [];
    for (let d = sundayBefore(day); d && all.length < 12; d = sundayBefore(d)) all.push(d);
    return all.length > 0 && h('section', {}, h('h2', {}, 'Past Sundays'), h('div.past', {}, all.map((d) => (
      h('button', { type: 'button', 'aria-label': nice(d), onclick: () => go(`machine/${d}`) }, String(Number(d.slice(8))), h('small', {}, nice(d, { month: 'short' })))))));
  }

  async function page(day = today()) {
    applyTheme(theme);
    const body = h('div.stack', { style: { gap: '26px' } });
    show(h('div.page', {}, heading(day), body), tabs('today'));
    if (!signedIn()) {
      const c = h('canvas.contraption', { 'aria-hidden': 'true', style: { 'aspect-ratio': '36 / 35' } });
      body.append(c, needClub("Every Sunday the club's drawings turn solid. Everybody builds a machine out of the same ones and drops a comet on it."));
      drawMachine(c, SAMPLE.bench, SAMPLE.parts, SAMPLE.machine, theme, kit.color());
      return;
    }
    body.append(h('p', { role: 'status' }, 'Clearing the bench'));
    let d;
    try { d = await load(day); } catch (e) { if (body.isConnected) body.replaceChildren(h('div.empty', {}, e.message), past(day) || ''); return; }
    if (!body.isConnected) return;
    if (isSunday(day) && (done(day) || day !== today())) results(day, d, body); else before(day, d, body);
  }

  /** Not built yet: what is on the bench, and the way to it. */
  function before(day, d, body) {
    const sunday = isSunday(day);
    const names = [...new Set(d.parts.map((p) => (p.by ? (p.by.id === me().id ? 'you' : p.by.name) : 'Halley')))];
    const things = d.parts.map((p) => { const c = h('canvas', { 'aria-hidden': 'true' }); drawThing(c, p, theme, 104); return h('figure', {}, c, h('figcaption', {}, p.by ? p.by.name : 'Halley')); });
    body.replaceChildren(
      h('p', {}, sunday ? "This week's drawings have turned solid. Build a machine out of them that bounces a comet home, and get a point for every drawing it touches on the way."
        : "On Sunday the week's drawings turn solid, and everybody builds a machine out of the same ones. Until then you can practise."),
      h('div.stack', {}, h('button.btn.hot', { type: 'button', onclick: enter }, sunday ? (mineOn(day).drops ? 'Back to the bench' : 'To the bench') : 'Practise on the bench'),
        sunday && d.finished > 0 && h('p', {}, `${plural(d.finished, 'friend has', 'friends have')} finished already.`),
        h('button.text', { type: 'button', onclick: () => teach() }, 'How to play')),
      h('section', {}, h('h2', {}, sunday ? 'On the bench' : 'On the bench today'), h('p', { style: { 'margin-top': '6px' } }, `Drawn by ${list(names)}.${names.includes('Halley') && names.length < 4 ? ' The more of you draw, the fewer of these are by Halley.' : ''}`), h('div.things.shown', {}, things)),
      past(day) || '');
  }

  /** Everybody's machines, to watch one after the other. */
  function results(day, d, body) {
    const isToday = day === today();
    const canvas = h('canvas.contraption', { role: 'img', 'aria-label': 'The machine, with its comet on the way' });
    const caption = h('p', { 'aria-live': 'polite', style: { 'text-align': 'center', 'font-weight': '700' } });
    const runs = d.open ? d.runs : [];
    const able = runs.filter((r) => r.machine);
    const rows = h('ul.list', {});
    let view;
    const watch = (r) => {
      caption.textContent = `${r.id === me().id ? 'Yours' : r.name}: ${plural(r.score, 'drawing')} in ${secs(r.ticks)}`;
      view = new Bench(canvas, benchOfDay(day), d.parts, theme, { machine: r.machine, color: r.color, locked: true });
      kit.swap(view);
      if (window.__peek) window.__bench = view;
      setTimeout(() => { if (view.alive) view.drop(); }, 450);
      for (const b of rows.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === String(r.id)));
    };
    rows.append(...runs.map((r, i) => {
      const tied = i && runs[i - 1].score === r.score && runs[i - 1].ticks === r.ticks;
      const inside = [h('span.place', {}, tied ? '' : String(i + 1)), face(r.color, 34, i ? 'ok' : 'happy'), h('div.who', {}, h('b', {}, r.name + (r.id === me().id ? ' (you)' : '')), h('small', {}, r.machine ? `Home in ${secs(r.ticks)}` : 'The comet never got home')), h('span.num', {}, String(r.score))];
      return h(r.id === me().id ? 'li.me' : 'li', {}, r.machine ? h('button.row', { type: 'button', 'data-id': String(r.id), 'aria-pressed': 'false', onclick: () => { sound.unlock(); watch(r); scrollTo({ top: 0, behavior: 'smooth' }); } }, inside) : h('div.row', {}, inside));
    }));
    const mine = runs.findIndex((r) => r.id === me().id);
    body.replaceChildren(
      able.length ? h('div.stack', {}, canvas, caption) : h('p', {}, runs.length ? 'Not one comet got home that day.' : 'Nobody built a machine that day.'),
      able.length ? h('div.pair', {}, h('button.btn.line', { type: 'button', onclick: () => { sound.unlock(); view.drop(); } }, 'Drop again'), h('button.btn', { type: 'button', onclick: share(day, runs, mine) }, 'Share')) : '',
      runs.length ? h('section', {}, h('div.head', {}, h('h2', {}, 'Machines'), h('span', {}, 'Drawings touched')), rows, h('p', { style: { 'margin-top': '10px' } }, able.length > 1 ? 'Tap a name to see their machine. If it is a draw, the longer way home wins.' : isToday ? 'Your friends turn up here when they have built theirs.' : '')) : '',
      past(day) || '');
    if (able.length) watch(able[0]);
  }
  const share = (day, runs, mine) => act(async () => {
    const r = runs[mine < 0 ? 0 : mine];
    const text = `Sunday Machine: ${mine < 0 ? `${r.name} won with` : 'my comet touched'} ${plural(r.score, 'drawing')} on the way home ☄️`;
    const url = inviteUrl();
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Copied. Paste it to your friends.'); }
  });

  function teach(then) {
    const pic = (fn) => { const c = h('canvas', { 'aria-hidden': 'true' }); fn(c); return c; };
    const row = (p, title, text) => h('div.legend.tall', {}, p, h('div', {}, h('b', {}, title), h('p', {}, text)));
    const d = sheet('How to play',
      h('p', {}, 'The drawings have turned solid. Get the comet from the hatch at the top into the black hole.'),
      h('div.stack', { style: { gap: '18px' } },
        row(pic((c) => drawThing(c, SAMPLE.parts[0], theme, 84)), 'Build', 'Drag drawings onto the bench. Tap one to turn it or flip it, and drag it off the bench to put it back.'),
        row(pic((c) => drawMachine(c, SAMPLE.bench, SAMPLE.parts, SAMPLE.machine, theme, kit.color(), 84)), 'Drop', `The dotted line shows the way down as far as the second bounce. After that, who knows. You have ${DROPS} drops, and the best one counts.`)),
      h('p', {}, 'One point for every different drawing the comet touches, but only if it gets home. If it is a draw, the longer way home wins.'),
      h('button.btn.hot', { type: 'button', onclick: () => { store.set('taughtMachine', true); d.close(); then?.(); } }, then ? 'To the bench' : 'Got it'));
  }

  // ---- The bench

  function enter() { sound.unlock(); if (store.get('taughtMachine')) go('bench'); else teach(() => go('bench')); }

  async function bench() {
    const day = today();
    if (!signedIn() || bumpNumber(day) < 1) { go('machine'); return; }
    applyTheme(theme);
    const sunday = isSunday(day);
    const wait = setTimeout(() => show(h('div.page', { role: 'status' }, h('h1', {}, 'Clearing the bench'))), 250);
    let d;
    try { d = await load(day); } catch (e) { toast(e.message); go('machine'); return; } finally { clearTimeout(wait); }
    if (location.hash !== '#bench') return;
    if (sunday && done(day)) { go('machine'); return; }
    let best = sunday ? mineOn(day).best || null : null;
    const used = () => mineOn(day).drops || 0;

    const canvas = h('canvas', { role: 'img', tabindex: '0', 'aria-label': 'The bench. Drag drawings about. With a keyboard, move the chosen drawing with the arrow keys, turn it with R, flip it with F and take it away with Delete.' });
    const sub = h('span');
    const count = h('b');
    const unit = h('span');
    const tray = h('div.things', { role: 'group', 'aria-label': 'The drawings' });
    const drop = h('button.btn.hot', { type: 'button', onclick: () => {
      if (!view.ready) return;
      sound.unlock();
      if (sunday) keep(day, { drops: used() + 1 });
      view.drop();
      refresh();
    } });
    const enough = h('button.btn.line', { type: 'button', onclick: () => finish() }, "That'll do");
    const panel = h('div.panel', {}, tray, h('div.go', {}, enough, drop));
    show(h('div.stage.workshop', {}, h('div.hud', {}, back('machine'), h('div.title', {}, h('b', {}, sunday ? 'Sunday Machine' : 'Practice bench'), sub), h('div.count', {}, count, unit)), h('div.desk', {}, canvas), panel));

    let told = '';
    const view = new Bench(canvas, benchOfDay(day), d.parts, theme, {
      machine: (mineOn(day).bench || []).filter((m) => d.parts[m[0]]), color: kit.color(),
      onChange: () => { told = ''; keep(day, { bench: view.machine }); refresh(); },
      onEnd: (ride) => {
        const score = ride.over === 'home' ? ride.touched.length : 0;
        const run = score ? { machine: view.machine.map((m) => [...m]), score, ticks: ride.tick } : null;
        const top = better(best, run);
        const record = top !== best;
        best = top;
        told = score ? (record ? `Home, ${plural(score, 'point')}. Your best yet` : `Home, ${plural(score, 'point')}`) : ride.over === 'home' ? 'Home, but it touched nothing' : ride.over === 'lost' ? 'It fell past the hole' : 'The comet got stuck';
        if (sunday) {
          keep(day, { best });
          if (used() >= DROPS) { refresh(); setTimeout(() => { if (view.alive) finish(); }, 1100); return; }
          if (record) send(`machine/${day}`, { machine: best.machine, drops: used(), done: false }, { replace: true }).catch((e) => { if (!e.offline) toast(e.message); });
        }
        refresh();
      },
    });
    kit.own(view);
    if (window.__peek) window.__bench = view;

    const items = d.parts.map((p, i) => {
      const c = h('canvas', { 'aria-hidden': 'true' });
      drawThing(c, p, theme, 58);
      const b = h('button', { type: 'button', 'aria-label': `The ${p.word} by ${p.by?.name || 'Halley'}`, onclick: () => { if (dragged) { dragged = false; return; } sfx.tick(); view.add(i); refresh(); } }, c);
      // A drawing can be dragged straight out of the tray.
      let from = null;
      let dragged = false;
      const spot = (e) => { const [x, y] = view.at(e); return [x, y - 52 / view.view.s]; };
      b.addEventListener('pointerdown', (e) => { sound.unlock(); if (view.ride || view.placed.includes(i)) return; dragged = false; from = [e.clientX, e.clientY]; try { b.setPointerCapture(e.pointerId); } catch { /* synthetic events */ } });
      b.addEventListener('pointermove', (e) => {
        if (!from) return;
        if (!dragged) { if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 10) return; dragged = true; view.add(i, spot(e)); return; }
        const m = view.machine[view.pick];
        if (m) { view.moveTo(m, spot(e)); view.changed(); }
      });
      const end = (e) => { if (from && dragged && e.clientY > tray.getBoundingClientRect().top + 8) view.remove(); from = null; };
      b.addEventListener('pointerup', end);
      b.addEventListener('pointercancel', end);
      return b;
    });
    tray.append(...items);

    function refresh() {
      const left = DROPS - used();
      items.forEach((b, i) => { const on = view.placed.includes(i); b.setAttribute('aria-pressed', String(on)); b.disabled = Boolean(view.ride); });
      drop.disabled = !view.ready;
      drop.textContent = view.ride ? 'On its way' : 'Drop the comet';
      enough.hidden = !(sunday && best) || used() >= DROPS;
      enough.disabled = Boolean(view.ride);
      count.textContent = sunday ? String(left) : String(best?.score || 0);
      unit.textContent = sunday ? (left === 1 ? 'drop left' : 'drops left') : 'best';
      sub.textContent = view.ride ? '' : told || (view.bad.size ? 'Something needs more room' : !view.machine.length ? 'Drag a drawing onto the bench' : sunday && best ? `Best so far: ${plural(best.score, 'point')}` : 'Touch as many as you can');
    }
    function finish() {
      const top = mineOn(day).best || null;
      keep(day, { done: true });
      send(`machine/${day}`, { machine: top?.machine || null, drops: Math.max(1, used()), done: true }, { replace: true }).catch((e) => { toast(e.message); });
      if (top) sfx.star();
      panel.replaceChildren(h('div.told', { 'aria-live': 'polite' }, h('h2', {}, top ? plural(top.score, 'point') : 'Not this Sunday'),
        h('p', {}, top ? `Your comet touched ${plural(top.score, 'drawing')} and got home in ${secs(top.ticks)}.` : 'The comet never made it home. The drawings will be different next week.')),
      h('button.btn.hot', { type: 'button', onclick: () => go('machine') }, 'See all the machines'), nudgeInstall('when the next one opens') || '');
      sub.textContent = '';
      view.locked = true;
      view.pick = null;
      panel.querySelector('.btn').focus({ preventScroll: true });
    }
    refresh();
  }

  return {
    id: 'machine', name: 'Sunday Machine', page, bench, done: () => done(today()), counted: done,
    ready: () => isSunday(today()) && bumpNumber(today()) >= 1,
    begun: () => Boolean(mineOn(today()).drops), start: 'To the bench', more: 'Watch them all',
    line: () => "The week's drawings have turned solid. Build a machine that gets a comet home.",
    finished: () => { const { best } = mineOn(today()); return best ? `Home, with ${plural(best.score, 'drawing')} touched.` : 'The comet never made it home.'; },
    play: () => (signedIn() ? enter() : go('machine')),
    show: (v) => String(v),
    art: () => { const c = h('canvas', { 'aria-hidden': 'true', style: { background: theme.bg } }); return [c, () => drawMachine(c, SAMPLE.bench, SAMPLE.parts, SAMPLE.machine, theme, kit.color(), 118)]; },
  };
}
