// The road: one canvas, one finger, and everything that has to be said while you're busy.
import { h } from '../ui.js';
import { buzz } from '../sound.js';
import { Fight, POWER } from './fight.js';
import { View } from './scene.js';
import { healthOf } from './bosses.js';
import { DT } from './road.js';
import { ZOMBIES, TRAITS, BOSSES, LEADERS, SPECIALISTS, GUNS, mid } from './data.js';
import { needOf, clamp } from './rules.js';
import { icon, num, beast, face, bar, table, crewSheet, crewButton, note } from './base.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const SAYS = {
  pause: ['The zombies have agreed to wait.', 'Only 2% of players find this button.', 'This is where the ad would go.', 'Your crew is stretching.', 'Nobody move.'],
  lost: ['Can you do better?', '99% stop right here', 'So close', 'Nana got further', 'He chose the wrong gate', 'This looked easier in the ad', 'You had one job', 'Not suitable for beginners'],
};
/** Sets something on an element only when it's different: that saves the browser a lot of work. */
const put = (el, k, v) => { if (el['_' + k] === v) return; el['_' + k] = v; if (k === 'text') el.textContent = v; else el.style.setProperty(k, v); };

/** What a gate does, for whoever is about to walk through that kind for the first time. */
const GATES = {
  rate: 'Faster: everybody shoots faster, up to the end of this road', dmg: 'Stronger: every shot hurts more, up to the end of this road', cash: 'Cash is for the shops along the way', xp: 'Experience fills the bar at the top. A full bar is a new card',
  times: 'The more of you there are, the more people this one brings', mystery: 'A question mark can be anything. Two out of nine are nasty',
};
/** Who got you, and what helps against that. */
const BY = {
  spit: 'Something spat at you. Get out of the circle.', acid: 'You stood in a puddle. Walk round those.', blaze: 'You stood in a fire.', fire: 'You stood where the burning one came down.', rock: 'You stood where the rock came down.',
  gun: 'A soldier shot you. Step out of the line.', rush: 'You were run over. Step aside when he looks at you.', mine: 'You stepped on a mine.', barrel: 'You walked into a barrel. Shoot them while they\u2019re still far away.', wreck: 'You walked into a parked car.',
};
/** What it says next to somebody who can't defend themselves for a moment. */
const NOW = { tank: 'Hatch open. Now!', zero: 'Coughing. Now!', ringmaster: 'Taking a bow. Now!', bigwheel: 'Stuck. Now!' };
/** Whoever took the most of you on this road, and not just whoever came last. */
export function byWhom({ spec, count: { by = {} } }) {
  const most = Object.entries(by).sort((a, b) => b[1] - a[1]), sum = (list) => list.reduce((n, [, k]) => n + k, 0);
  if (!most.length) return '';
  const bites = most.filter(([k]) => ZOMBIES[k]), rest = sum(bites), his = sum(most) - rest, [k, n] = most[0];
  if (spec.kind !== 'boss') return BY[k] || `Mostly it was ${{ big: 'Big Dave', nest: 'the Nest' }[k] || `the ${ZOMBIES[k].name}`}: ${n} of you. ${ZOMBIES[k].says}`;
  const { name, says } = BOSSES[spec.boss];
  if (his >= rest) return `${name} took ${his} of you. ${says}`;
  return `${name} took ${his || 'none'} of you. Whoever came along took ${rest}, mostly ${bites[0][0] === 'nest' ? 'the Nest' : `${ZOMBIES[bites[0][0]].name}s`}. Don\u2019t forget about those.`;
}

/**
 * Plays the road that `run` is on. Calls over() when it's behind you, however that went, leave() when somebody has to go
 * and do something else, and save() now and then: that says whether the run is still ours. Returns { el, destroy }, or
 * nothing if this device can't draw it.
 */
export function road(app, run, { over, leave, save }) {
  const { st, b } = run, { audio } = app;
  const f = new Fight(st.road, b, st.saved || undefined);
  const canvas = h('canvas', { 'aria-hidden': 'true' });
  let view;
  const look = () => { view = new View(canvas, { color: app.color, calm: app.calm }); view.begin(f); };
  const learning = !app.knows('ropes'); // whichever road it is that somebody starts on
  const L = LEADERS[b.leader];

  // ---- What's on top of the picture

  const lv = h('b'), xp = bar(0, '.xp'), cash = h('b'), way = h('span.way', {}, h('i'), icon(st.road.kind === 'boss' ? 'boss' : st.road.kind === 'elite' ? 'elite' : 'tick'));
  const foe = h('div.foe', { hidden: true }), foeName = h('b'), foeNote = h('small'), foeBar = bar(1, '.red');
  foe.append(h('div', {}, foeName, foeNote), foeBar);
  const top = h('div.top2', {}, h('button.icon', { type: 'button', 'aria-label': 'Pause', onclick: () => pause() }, icon('pause')),
    h('div.gauges', {}, h('div.line', {}, h('span.lvl', {}, icon('level'), lv), xp), st.road.kind === 'boss' ? null : way), h('span.coin', {}, icon('cash'), cash));
  const squad = h('div.squad', { 'aria-hidden': 'true' });
  const trick = h('button.trick2', { type: 'button', 'aria-label': `${L.ult.name}: ${L.ult.says}`, onclick: () => pull() }, face('leader', b.leader, 64, b.rank >= 10 ? { gold: 1 } : {}), h('span', {}, L.ult.name));
  const shouts = h('div.shouts', { 'aria-live': 'polite' }), calls = h('div.calls'), hint = h('p.tip', { hidden: true }), hurt = h('div.hurt'), cover = h('div.cover', { hidden: true });
  const el = h(`div.stage.horde.road.w${f.place}`, {}, canvas, hurt, top, foe, shouts, calls, hint, squad, trick, cover);
  const faces = {};
  const muster = () => { squad.replaceChildren(...b.sp.map((m) => (faces[m.id] = face('sp', m.id, 34, m.evo ? { gold: 1 } : {})))); };
  muster();

  let loud = 0, quiet = 0;
  /** Says something large, for a moment. Something important isn't talked over. */
  const shout = (title, text = '', secs = 1.5, cls = '') => {
    if (performance.now() < loud && !cls) return;
    if (cls) loud = performance.now() + secs * 1000;
    shouts.replaceChildren(h(`div.shout${cls}`, {}, h('b', {}, title), text && h('span', {}, text)));
    clearTimeout(quiet);
    quiet = setTimeout(() => shouts.replaceChildren(), secs * 1000);
  };
  // Who's that? Everybody is introduced once.
  const queue = [];
  let calling = 0;
  const call = () => {
    if (calling || !queue.length) return;
    const [art, name, text] = queue.shift(), c = h('div.call', {}, art(), h('span', {}, h('b', {}, name), text));
    calls.replaceChildren(c);
    calling = setTimeout(() => { c.classList.add('away'); calling = setTimeout(() => { calling = 0; c.remove(); call(); }, 220); }, Math.max(4600, text.length * 68)); // long enough to read it while you're running
  };
  const introduce = (key, art, name, text) => { if (app.knows(key)) return; app.know(key); queue.push([art, name, text]); call(); };

  let hinted = '';
  const tell = (text) => { if (text === hinted) return; hinted = text; hint.hidden = !text; hint.textContent = text; };
  const tricky = () => (app.mouse ? 'Click, or press space, for your leader\u2019s trick' : 'Tap your leader for a trick');
  let walked = 0, stood = f.x;
  /** The ropes, one at a time, and only when there's something to do with them. */
  const teach = () => {
    const gate = f.things.find((o) => o.k === 'gate' && !o.used && o.y > 1 && o.y < 34), kind = gate && (f.x < gate.mid ? gate.a : gate.b).g, odd = GATES[kind] && !app.knows('g.' + kind) ? GATES[kind] : '';
    if (!learning) { tell(f.charge >= 1 && !app.knows('trick') ? tricky() : odd); return; }
    walked += Math.abs(f.x - stood);
    stood = f.x;
    const crate = f.things.find((o) => o.k === 'crate' && o.y > 1 && o.y < 24);
    if (walked < 4 && f.far < 60) tell(app.mouse ? 'Move the mouse, or use the arrow keys. They shoot by themselves' : 'Drag anywhere to move. They shoot by themselves');
    else if (gate) tell(f.far < 110 ? 'Blue gates bring people, red ones take them. Shoot through one to raise its number' : odd || 'Shoot through a gate to raise its number');
    else if (f.charge >= 1 && !app.knows('trick')) tell(tricky());
    else if (crate) tell('Shoot the crate open before you get there');
    else tell('');
  };

  let was = -1;
  const hud = () => {
    put(lv, 'text', String(b.level));
    put(xp.firstChild, '--k', (b.xp / needOf(b.level)).toFixed(3));
    put(cash, 'text', num(b.cash));
    put(way.firstChild, '--k', clamp(f.far / f.road.length, 0, 1).toFixed(3));
    put(trick, '--k', f.charge.toFixed(3));
    const ready = f.charge >= 1 && !f.end;
    if (ready !== trick.ready) { trick.ready = ready; trick.classList.toggle('ready', ready); if (ready) audio.play('ready'); }
    for (const m of b.sp) faces[m.id]?.classList.toggle('off', Boolean(f.w[m.id]?.down));
    const q = f.z.find((o) => ((o.boss && !o.of) || o.elite) && !o.away), { secs, left, whole } = st.road;
    foe.hidden = !q || Boolean(f.over);
    if (q) {
      put(foeName, 'text', q.boss ? BOSSES[q.boss].name : q.name);
      foe.classList.toggle('now', q.guard < 0);
      const now = q.boss ? (q.guard < 0 ? NOW[q.boss] : '') : q.traits.map((t) => TRAITS[t].name).join(', ');
      put(foeNote, 'text', secs ? `${now || `${num(f.points)} off`} \u00b7 ${Math.max(0, Math.ceil(secs - f.tail / 60))} s` : now);
      put(foeBar.firstChild, '--k', Math.max(0, q.boss ? healthOf(f, q) * (secs ? left / whole : 1) : q.hp / q.max).toFixed(3));
    }
    teach();
    // People turning up or leaving is worth reading out, but not every single one of them.
    if (was < 0) was = f.heads();
  };

  // ---- What just happened

  let sore = 0;
  const HEAR = {
    elite: (e) => { shout(e.name, e.traits.map((t) => `${TRAITS[t].name}: ${TRAITS[t].says}`).join('. '), 2.8, '.bad'); },
    boss: (e) => { shout(BOSSES[e.id].name, BOSSES[e.id].line, 2.8, '.boss'); if (!app.knows('b.' + e.id)) { app.know('b.' + e.id); queue.push([() => icon('boss'), 'How to', BOSSES[e.id].says]); setTimeout(call, 2600); } },
    power: (e) => shout(POWER[e.p].name, '', 1.4, '.good'),
    taught: (e) => { shout(SPECIALISTS[e.id].name, `Now level ${e.lv}`, 1.8, '.good'); },
    last: () => shout('Last lot', '', 1.3),
    clear: () => shout(st.road.kind === 'boss' ? 'That\u2019s that' : pick(['Road clear', 'All done', 'Next', 'Lovely']), '', 1.6, '.good'),
    time: () => shout('Time\u2019s up', `${num(f.points)} off ${mid(BOSSES[st.road.boss].name)}.`, 2.2, '.good'),
    rise: () => shout(`${L.name} gets up again`, 'That was the spare one.', 2.2, '.good'),
    trick: (e) => { shout(LEADERS[e.id].ult.name, '', 1.2, '.good'); buzz(30); },
    ad: () => shout('An ad', 'Shoot the \u2715', 2.2, '.bad'),
    'ad over': (e) => shout(e.skipped ? 'Skipped' : 'That was the whole ad', '', 1.4, e.skipped ? '.good' : '.bad'),
    down: (e) => { faces[e.id]?.classList.add('off'); shout(`${SPECIALISTS[e.id].name} is down`, 'Back after this road.', 1.6, '.bad'); buzz(40); },
    angry: (e) => shout(e.stage > 1 ? 'Really angry now' : 'Now it\u2019s angry', '', 1.4, '.bad'),
    elitedown: () => shout('Out of office', '', 1.4, '.good'),
    new: (e) => introduce('z.' + e.z, () => beast(e.z, 52, { face: ['dog', 'crawler', 'nest'].includes(e.z) ? 0 : 1 }), ZOMBIES[e.z].name, ZOMBIES[e.z].says),
    bite: (e) => { const t = performance.now(); if (t - sore < 160) return; sore = t; buzz(Math.min(45, 10 + e.n * 6)); hurt.style.opacity = String(Math.min(0.85, 0.32 + e.n * 0.1)); setTimeout(() => { hurt.style.opacity = '0'; }, 70); },
    leave: () => buzz(50),
    gate: (e) => { if (!(e.g === 'people' && e.v < 0) && e.g !== 'crowd') buzz(12); if (GATES[e.was] && !app.knows('g.' + e.was)) app.know('g.' + e.was); },
    full: () => introduce('full', () => icon('people'), 'Full house', 'Whoever there\u2019s no room for leaves you cash instead. Your gate says how much.'),
    boom: (e) => { if (e.r > 2.4 && e.y < 12) buzz(8); },
  };

  // ---- One after the other

  let busy = '', last = performance.now(), acc = 0, raf = 0, ramp = 0, shown = 0, kept = performance.now(), gone = false, idle = 0, blind = 0;
  const held = new Set();
  /** Puts the road away, exactly as it is. */
  const keep = (quiet) => { kept = performance.now(); if (!f.over && !gone) { st.saved = f.freeze(); save(quiet); } };
  const frame = (now) => {
    if (gone) return;
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    const on = !busy;
    let speed = 1;
    if (on) {
      view.pace(dt);
      if (view.slowly > 0) { view.slowly -= dt; speed = 0.32; }
      if (ramp > 0) { ramp -= dt; speed *= clamp(1 - ramp / 0.6, 0.15, 1); }
      acc += dt * speed;
      const dir = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
      for (; acc >= DT; acc -= DT) {
        if (dir) f.tx = clamp(f.tx + dir * 13 * DT, -f.room, f.room);
        view.tick();
        f.step();
        for (const e of f.out) { view.hear(e); audio.hear(e, f); HEAR[e.k]?.(e); }
        f.out.length = 0;
        if (f.card || f.over) { acc = 0; break; }
      }
      if (f.over) finish(); else if (f.card) level();
      if (now - kept > 9000 && !busy) keep();
    }
    // Nobody moves while you think it over, so there's no need to keep drawing them.
    idle = on || busy === 'over' ? 0 : idle + dt;
    if (idle > 1.5) return;
    view.still = Boolean(busy);
    try { view.draw(busy ? 0 : acc / DT, dt * speed); blind = 0; } catch (e) {
      // Nobody should have to walk on without seeing anything.
      if (!view.stage.gl.isContextLost()) { console.error(e); if (++blind > 2 && !busy) pause('The picture is gone. The road isn\u2019t: leave, and come back to this exact spot.'); }
    }
    if (now - shown > 80) { shown = now; hud(); audio.watch(f); }
  };

  // ---- Everything that stops it

  const open = (...nodes) => { cover.replaceChildren(...nodes); cover.hidden = false; top.inert = trick.inert = true; el.classList.add('covered'); };
  const close = () => { cover.hidden = true; top.inert = trick.inert = false; el.classList.remove('covered'); cover.replaceChildren(); busy = ''; ramp = 0.6; acc = 0; last = performance.now(); };
  /** A level: pick a card, or a few. */
  function level() {
    busy = 'level';
    hurt.style.opacity = '0';
    audio.play('level');
    shout('Level up', '', 0.7, '.good');
    const n = f.ups;
    setTimeout(() => {
      if (gone) return;
      run.level(n);
      f.ups = 0;
      keep();
      cards();
    }, app.calm ? 150 : 420);
  }
  function cards() {
    busy = 'level';
    shouts.replaceChildren();
    open(h('button.icon.hold', { type: 'button', 'aria-label': 'Pause', onclick: aside }, icon('pause')), crewButton(app, run),
      table(app, run, () => (learning && b.level < 3 ? 'Learn something' : `Level ${b.level}`), () => { f.refresh(); f.tune(); muster(); close(); keep(); }, save));
  }
  /** While the cards are on the table nothing moves anyway, but you may still want to go. */
  function aside() {
    app.play('tick');
    const d = note('Paused', h('div.pair', {}, app.switchButton('sound'), app.switchButton('music')), h('button.btn.line', { type: 'button', onclick: () => { d.close(); leave(); } }, 'Leave it for later'), h('button.btn.line', { type: 'button', onclick: () => { audio.play('tick'); crewSheet(run); } }, 'Your crew'), h('p.small', {}, 'It\u2019s saved. The cards stay on the table.'));
  }
  function pause(why, title = 'Paused') {
    if (busy || f.over) return;
    busy = 'pause';
    keep();
    audio.play('tick');
    audio.hush(true);
    held.clear();
    open(h('div.paused', { role: 'dialog', 'aria-label': title }, h('h2', {}, title), h('p', {}, why || pick(SAYS.pause)),
      h('button.btn.hot', { type: 'button', onclick: () => { audio.hush(false); audio.play('tick'); close(); } }, 'Carry on'),
      h('button.btn.line', { type: 'button', onclick: () => { audio.play('tick'); crewSheet(run); } }, 'Your crew'),
      h('div.pair', {}, app.switchButton('sound'), app.switchButton('music')),
      h('button.btn.line', { type: 'button', onclick: () => leave() }, 'Leave it for later'),
      h('p.small', {}, 'It\u2019s saved. You come back to this exact spot.')));
    cover.querySelector('.btn')?.focus({ preventScroll: true });
  }
  function finish() {
    if (busy === 'over') return;
    busy = 'over';
    const won = f.over === 'won';
    if (won) { if (learning) app.know('ropes'); } else { audio.play('lost'); buzz([60, 40, 120]); }
    // In the books at once: whoever closes the page now has still lost.
    run.after(f);
    save();
    hud();
    if (won) { setTimeout(() => { if (!gone) over(); }, 250); return; }
    setTimeout(() => {
      if (gone) return;
      const by = byWhom(f);
      open(h('div.fail', {}, h('b', {}, pick(SAYS.lost)), by && h('p', {}, by), h('button.btn.hot', { type: 'button', onclick: () => over() }, 'See how you did')));
      cover.querySelector('.btn')?.focus({ preventScroll: true });
    }, 1300);
  }
  function pull() {
    if (busy || !f.trick()) return;
    app.know('trick');
    trick.classList.remove('ready');
    trick.ready = false;
  }

  // ---- Fingers, mice and keys

  const fingers = new Map(), other = new Map(); // where each of them was: whichever moves, steers. And what a second one is on
  const on = (target, type, fn, o) => { target.addEventListener(type, fn, o); return () => target.removeEventListener(type, fn, o); };
  const KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  const off = [
    on(el, 'pointerdown', (e) => {
      if (busy || e.target.closest('button')) return;
      app.mouse = e.pointerType === 'mouse';
      if (app.mouse) { if (e.button === 0) pull(); return; }
      fingers.set(e.pointerId, e.clientX);
      try { el.setPointerCapture(e.pointerId); } catch { /* already gone */ }
    }),
    on(el, 'pointermove', (e) => {
      if (busy) return;
      if (e.pointerType === 'mouse') { app.mouse = true; f.tx = clamp(view.under(e.clientX), -f.room, f.room); return; }
      if (!fingers.has(e.pointerId)) return;
      f.tx = clamp(f.tx + (e.clientX - fingers.get(e.pointerId)) * view.unit * app.reach, -f.room, f.room);
      fingers.set(e.pointerId, e.clientX);
    }),
    ...['pointerup', 'pointercancel'].map((t) => on(el, t, (e) => fingers.delete(e.pointerId))),
    // A browser only makes a click of the first finger on the glass, and here that one is steering.
    on(el, 'pointerdown', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) other.set(e.pointerId, e.target.closest('button')); }, true),
    on(el, 'pointerup', (e) => {
      const b = other.get(e.pointerId);
      other.delete(e.pointerId);
      if (b && document.elementFromPoint(e.clientX, e.clientY)?.closest('button') === b) b.click();
    }),
    on(el, 'pointercancel', (e) => other.delete(e.pointerId)),
    on(window, 'keydown', (e) => {
      if (document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' || e.key === 'p') { if (busy === 'pause') { audio.hush(false); close(); } else if (busy === 'level') { if (!cover.hidden) aside(); } else pause(); e.preventDefault(); return; }
      if (busy) return;
      if (KEYS[e.key]) { held.add(KEYS[e.key]); e.preventDefault(); }
      if (e.key === ' ' && !e.repeat) { pull(); e.preventDefault(); }
    }),
    on(window, 'keyup', (e) => held.delete(KEYS[e.key])),
    on(window, 'blur', () => held.clear()),
    on(window, 'resize', () => { view.fit(); idle = 0; }),
    on(document, 'visibilitychange', () => {
      if (document.hidden) { if (busy) audio.hush(true); else pause(); keep(true); return; }
      if (busy !== 'pause') audio.hush(false);
      if (!f.over) save(); // another tab may have walked on in the meantime, and then this one has to know
    }),
    on(window, 'pagehide', () => keep(true)),
    on(el, 'contextmenu', (e) => e.preventDefault()),
    on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); if (!gone && !f.over) pause(); }),
    on(canvas, 'webglcontextrestored', () => { if (gone) return; look(); view.sight = 0; idle = 0; last = performance.now(); raf = requestAnimationFrame(frame); }),
  ];
  let awake;
  navigator.wakeLock?.request('screen').then((w) => { if (gone) w.release(); else awake = w; }).catch(() => {});

  return {
    el,
    /** Once it's on the page and has a size. Throws if there is no way to draw it. */
    start() {
      look();
      hud();
      audio.mood(st.road.kind === 'fight' ? 'road' : st.road.kind, f.place);
      if (st.cards) cards(); else if (f.t) pause('This is where you were. Whenever you\u2019re ready.', 'Welcome back');
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    destroy() {
      if (gone) return;
      keep(true);
      gone = true;
      cancelAnimationFrame(raf);
      for (const t of [calling, quiet]) clearTimeout(t);
      off.forEach((fn) => fn());
      awake?.release().catch(() => {});
      audio.hush(false);
      view?.destroy();
    },
  };
}

// ---- The title picture

const FAILS = ['So close', 'Can you do better?', 'He chose wrong', '99% fail here', 'Why?', 'Not like that', 'Left. LEFT.'];
/** The game plays itself, the way it does in the ads: badly. Returns { destroy }. */
export function advert(canvas, says, hand, { color, calm }) {
  let view, f, raf = 0, last = 0, acc = 0, n = Math.floor(Math.random() * 4), wait = 0, seen = true, shut = 0, wrong = 0;
  const say = (text) => { says.textContent = text; says.classList.toggle('on', Boolean(text)); };
  const begin = () => {
    const place = n++ % 4, world = place > 2 ? 1 : place, sp = Object.keys(SPECIALISTS).sort(() => Math.random() - 0.5).slice(0, 2);
    const b = { leader: pick(Object.keys(LEADERS)), rank: 1, threat: 0, gun: pick(Object.keys(GUNS).filter((g) => GUNS[g].tier === 1)), crew: 15 + world * 5, sp: sp.map((id) => ({ id, lv: 3, evo: 0 })), perks: {}, relics: [], duos: [], up: { range: 2 + world * 3, workshop: 2 + world * 3 }, level: 1, xp: 0, cash: 0, lives: 0, grown: 0 };
    f = new Fight({ seed: Math.floor(Math.random() * 1e9), depth: 1 + world * 6, world, place, kind: 'fight', scene: 'toll', boss: '', first: 1 }, b);
    view.begin(f);
    wrong = 0;
    say('');
  };
  /** Straight for the red one, every time. In between it means well. */
  const steer = () => {
    const gate = f.things.find((o) => o.k === 'gate' && o.y > 0 && o.y < 30);
    if (gate) { const worth = (g) => (g.g === 'people' ? g.v : g.g === 'mystery' ? 0 : 6); f.tx = worth(gate.a) <= worth(gate.b) ? -2.6 : 2.6; return; }
    const q = f.nearest(f.x, 0, 32);
    f.tx = q ? clamp(q.x + Math.sin(f.t / 40) * 1.6, -3, 3) : Math.sin(f.t / 70) * 2.4;
  };
  const step = () => {
    steer();
    view.tick();
    f.step();
    f.ups = 0;
    for (const e of f.out) { view.hear(e); if (e.k === 'gate' && e.g === 'people' && e.v < 0) { say(FAILS[(wrong++ + n * 3) % FAILS.length]); clearTimeout(shut); shut = setTimeout(() => say(''), 1700); } }
    f.out.length = 0;
  };
  const point = () => { const [x, y] = view.at(f.x, -1.7); hand.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`; };
  const frame = (now) => {
    raf = requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, 0.1);
    last = now;
    if (!seen || document.hidden) return;
    view.pace(dt);
    if (f.over || f.t > 60 * 42) {
      if (!wait) { wait = now; clearTimeout(shut); say(f.over === 'won' ? 'That wasn\u2019t supposed to happen' : 'Can you do better?'); }
      if (now - wait > 2600) { wait = 0; begin(); }
    } else for (acc += dt; acc >= DT; acc -= DT) step();
    view.draw(f.over ? 0 : acc / DT, dt);
    point();
  };
  view = new View(canvas, { color, calm, close: true });
  begin();
  if (calm) { // one picture, and nothing that moves
    f.quiet = true;
    for (let i = 0; i < 330 && !f.over; i++) { steer(); f.step(); f.ups = 0; }
    view.begin(f);
    view.sight = 0;
    view.draw(0, 0.02);
    point();
    return { destroy: () => view.destroy(), fit: () => { view.fit(); view.draw(0, 0.02); } };
  }
  const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
  eye.observe(canvas);
  const fit = () => view.fit();
  addEventListener('resize', fit);
  last = performance.now();
  raf = requestAnimationFrame(frame);
  return { destroy() { cancelAnimationFrame(raf); clearTimeout(shut); eye.disconnect(); removeEventListener('resize', fit); view.destroy(); } };
}
