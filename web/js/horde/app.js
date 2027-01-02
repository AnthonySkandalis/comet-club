// Everything behind the pages: what is kept where, which run you're on, and what the clubhouse gets to hear.
import { h, toast, act } from '../ui.js';
import { store, api, signedIn, send, flushOutbox } from '../store.js';
import { sound } from '../sound.js';
import { COLORS, applyTheme } from '../art.js';
import { parseCode } from '../generate.js';
import { isDateKey, addDays } from '../engine.js';
import { createAudio } from './audio.js';
import { fresh, merge, tidy, settle, reward, openTo, rankFor, pointsOf, threatOpen, tinsOf, owedOf, tale, build, DEEDS } from './save.js';
import { begin, spar, swing, chart, wayOf, legsOf, FAIR, VERSION, Run } from './run.js';
import { Fight } from './fight.js';
import { mondayOf, clubKey, ruleOf, leadsIn, weekId, weekIn, WEEKS } from './week.js';
import { LEADERS, HIDEOUT, RULES } from './data.js';
import { HORDE_EPOCH, leaderOf, seedOf, costOf, headsOf, placeOf } from './rules.js';
import { closeStudio } from './scene.js';
import { THEMES, icon, num, low } from './base.js';
import { trip } from './trip.js';
import { place } from './map.js';
import { hub, setOut, hideout, leaders, book, road } from './pages.js';
import { practice, clubBoss } from './bouts.js';
import { weekly } from './odd.js';

const REACH = [0.95, 1.3, 1.8];

export function createApp(kit) {
  const audio = createAudio();
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let dev = store.get('horde.dev');
  if (!dev) { dev = Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => (n % 36).toString(36)).join(''); store.set('horde.dev', dev); }

  // ---- What you keep

  let meta;
  /** Another tab may have been busy in the meantime. */
  const load = () => { const kept = tidy(store.get('horde.meta')); meta = kept ? { ...(meta ? merge(meta, kept) : kept), dev } : meta || fresh(dev); return meta; };
  const keepMeta = () => store.set('horde.meta', meta);
  let busy = null, again = false;
  /** Tells the clubhouse what you have, and hears what you did elsewhere. Resolves to whether that was news. */
  async function sync() {
    if (!signedIn()) return false;
    if (busy) { again = true; return busy; }
    busy = (async () => {
      const played = store.get('horde.played', []), was = JSON.stringify(meta);
      const { save } = await api('POST', 'crew', { save: meta, played });
      store.set('horde.played', store.get('horde.played', []).filter((d) => !played.includes(d)));
      const theirs = tidy(save), had = meta.got || {}, lately = clubKey(addDays(mondayOf(kit.today()), -7));
      if (!theirs) return false;
      meta = merge(meta, theirs);
      reward(meta);
      keepMeta();
      const won = Object.keys(meta.got).filter((k) => !had[k] && k >= lately).reduce((n, k) => n + meta.got[k], 0);
      if (won) toast(`${num(won)} tins: your club beat its boss`);
      return JSON.stringify(meta) !== was;
    })();
    try { return await busy; } catch { return false; } finally { busy = null; if (again) { again = false; later(); } }
  }
  let soon = 0;
  const later = () => { clearTimeout(soon); soon = setTimeout(sync, 2500); };

  // ---- Runs. A slot is { key, st, n, books?, result?, fresh? }: where it's kept, all there is to know about it, how many
  // times it was put away, what it was worth, and whether you still have to hear about that.

  const slotAt = (key) => { const s = store.get(key); return s && (!s.st || s.st.v === VERSION) ? { key, ...s } : null; };
  const keep = ({ key, ...rest }) => store.set(key, rest);
  const half = (s) => Boolean(s?.st && !s.books);
  /** Is that still the same run? The road of the week is the same one every time, so that one counts your goes. */
  const same = (a, b) => a?.seed === b.seed && a.go === b.go;
  /** Has another tab got further with this run, or started a new one in its place? */
  const moved = (s) => { const k = store.get(s.key); return Boolean(k) && (!same(k.st, s.st) || Boolean(k.books) !== Boolean(s.books) || (k.n || 0) > (s.n || 0)); };
  const dayKeyOf = (day) => 'horde.day.' + day, codeKeyOf = (code) => 'horde.code.' + code, goKeyOf = (day) => 'horde.go.' + day, weekKeyOf = (week) => 'horde.week.' + week;
  const where = (st) => {
    const run = new Run(st);
    return { leader: LEADERS[st.b.leader] ? st.b.leader : 'sarge', place: place(st), stop: st.been.length, of: run.endless || st.stats.endless ? 0 : run.rows * 3, crew: headsOf(st.b) - 1, level: st.b.level, room: run.s.cap };
  };
  /** What the clubhouse has to say about a run. Whoever is showing it wants to know, whichever copy of it they have. */
  let ear = null;
  const told = (s, r) => {
    const k = slotAt(s.key);
    s.told = r;
    if (k?.st && same(k.st, s.st)) keep({ ...k, told: r });
    if (ear?.s.key === s.key && same(ear.s.st, s.st)) { ear.s.told = r; ear.hear(r); }
  };
  /** The better of two results, if there are any. */
  const best = (a, b) => (!a || (b && b.score > a.score) ? b : a);

  /** The first step on a road that is the same for everybody. */
  const setOff = ({ id, day = '', code = '', week = '', rule = '', leader, threat = 0 }) => begin({ seed: seedOf('horde', day || code || id), mode: day ? 'daily' : week ? 'week' : 'code', day, code, week, rule, threat, leader, rank: FAIR.rank, up: FAIR.up });

  /** Only the last ending can be looked at again. Of the others, the result is enough, once you've seen them. */
  const newest = (key) => {
    const last = store.get('horde.last'), old = last && last !== key && store.get(last);
    if (old?.books && !old.fresh) store.set(last, { result: old.result, top: old.top, goes: old.goes });
    store.set('horde.last', key);
  };
  /** Roads of the day from more than a week ago that nobody ever finished. They take up room, and somebody is still owed the tins. */
  function sweep() {
    const find = (start) => { try { return Object.keys(localStorage).filter((k) => k.startsWith('cc.' + start)).map((k) => k.slice(3)); } catch { return []; /* private mode */ } };
    // Somebody walked out on the boss of the club, on a day that is over. What they had done by then counts.
    for (const key of find('horde.go.')) {
      const s = key < goKeyOf(kit.today()) && slotAt(key);
      if (half(s)) try { app.giveUp(s, true); } catch { /* then it's only in the way */ }
      if (key < goKeyOf(addDays(kit.today(), -3))) store.del(key);
    }
    // The road of last week can still be walked to the end. The ones before that are over.
    const was = app.tins, keys = [...find('horde.day.').filter((k) => k < dayKeyOf(addDays(kit.today(), -7))), ...find('horde.week.').filter((k) => k < weekKeyOf(addDays(mondayOf(kit.today()), -7)))];
    for (const key of keys) {
      const s = slotAt(key);
      if (!half(s)) continue;
      try { app.giveUp(s, true); } catch { store.del(key); }
    }
    if (app.tins > was) toast(`${num(app.tins - was)} tins, for the roads you never finished`);
  }

  /** Today was a day on which you played, and so was the one that the road belongs to. */
  const played = (day) => { for (const list of ['horde.days', 'horde.played']) store.set(list, [...new Set([...store.get(list, []), kit.today(), ...(day ? [day] : [])])].slice(-60)); };

  async function pass(text, url) {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Copied. Paste it to your friends.'); }
  }

  const app = {
    kit, audio, calm, mouse: matchMedia('(hover: hover) and (pointer: fine)').matches,
    get color() { return COLORS[kit.color()] || COLORS[0]; },
    get meta() { return meta; },
    get reach() { return REACH[store.get('horde.reach', 1)] || REACH[1]; },
    play: (name) => audio.play(name),
    knows: (key) => { const k = store.get('horde.knows', {}); return Boolean(k[key] || (!k.again && (meta.seen[key] || (key === 'ropes' && tale(meta).n.roads)))); },
    know(key) { const k = store.get('horde.knows', {}); if (!k[key]) store.set('horde.knows', { ...k, [key]: 1 }); },
    /** From the beginning, please: also whoever is in the book already. */
    forget() { store.set('horde.knows', { again: 1 }); },
    get steering() { return store.get('horde.reach', 1); },
    set steering(i) { store.set('horde.reach', i); },
    get lead() { return store.get('horde.leader'); },
    get lastThreat() { return store.get('horde.threat', 0); },
    set lastThreat(n) { store.set('horde.threat', n); },

    // What you have
    get tins() { return tinsOf(meta); },
    get owed() { return owedOf(meta); },
    /** Is there anything in the hideout that you could build right now? */
    get cheap() { return Object.keys(HIDEOUT).some((id) => (meta.up[id] || 0) < HIDEOUT[id].top && costOf(id, meta.up[id] || 0) <= app.tins); },
    get tale() { return tale(meta); },
    get open() { return openTo(meta); },
    get threats() { return threatOpen(meta); },
    points: (l) => pointsOf(meta, l),
    rank: (l) => rankFor(meta, l),
    sync,
    /** Something in the hideout goes up a level. */
    build(id) {
      load();
      if (!build(meta, id)) return false;
      const news = reward(meta);
      keepMeta();
      later();
      if (news.length) toast(news.map((d) => `${DEEDS[d].name}: ${num(DEEDS[d].gives.tins || 0)} tins`).join('. '));
      return true;
    },

    // Runs
    where,
    /** The run you're in the middle of, if there is one. */
    get going() { const s = slotAt('horde.run'); return half(s) ? s : null; },
    /** The run that is over, if you haven't seen yet what came of it. */
    get due() { const s = slotAt('horde.run'); return s?.st && s.fresh ? s : null; },
    /** A road of the last two days that you never finished, or never heard the end of. Any older, and the leaderboard is closed. */
    get left() { return [1, 2].map((n) => addDays(kit.today(), -n)).find((d) => { const s = slotAt(dayKeyOf(d)); return half(s) || (s?.st && s.fresh); }) || ''; },
    begin(leader, threat) {
      const { sp, relics } = openTo(meta);
      const st = begin({ seed: crypto.getRandomValues(new Uint32Array(1))[0], mode: 'free', threat, leader, rank: rankFor(meta, leader), up: meta.up, open: { sp, relics } });
      keep({ key: 'horde.run', st });
      store.set('horde.leader', leader);
      store.set('horde.threat', threat);
    },
    /** Practice: who leads, and how hard it is. The same as the last time you set out. */
    get sparrer() { return { lead: openTo(meta).leaders.includes(app.lead) ? app.lead : 'sarge', threat: Math.min(app.lastThreat, threatOpen(meta)) }; },
    get sparring() { const s = slotAt('horde.practice'); return half(s) ? s : null; },
    spar(boss, seed = crypto.getRandomValues(new Uint32Array(1))[0]) {
      const { sp, relics } = openTo(meta), { lead, threat } = app.sparrer;
      keep({ key: 'horde.practice', st: spar({ boss, seed, threat, leader: lead, rank: rankFor(meta, lead), up: meta.up, open: { sp, relics } }) });
    },
    // The boss of your club
    /** What this phone last heard about it. Nothing, if that was last week or in another club. */
    get club() { const c = store.get('horde.boss'); return c && c.club === store.get('me')?.club?.code && c.week === mondayOf(kit.today()) ? c : null; },
    /** Is there one at all, and when is the next? */
    get bosses() { const week = mondayOf(kit.today()); return { on: week >= WEEKS, next: week >= WEEKS ? addDays(week, 7) : WEEKS }; },
    async hearBoss() {
      await flushOutbox(); // a go from when there was no connection
      const { day, key } = app.go, d = await api('GET', `boss/${day}`);
      store.set('horde.boss', { ...d, club: store.get('me')?.club?.code });
      // If you had your go on another device, that was it for today.
      if (d.mine !== null && !slotAt(key)) keep({ key, result: { dmg: d.mine, elsewhere: 1 } });
      if (d.fell && !meta.got?.[clubKey(d.week)]) sync();
      return d;
    },
    get me() { return store.get('me')?.id; },
    /** Your go of today. */
    get go() { const day = kit.today(), key = goKeyOf(day); return { day, key, slot: slotAt(key) }; },
    startGo({ boss, left, hp }) { const { day, key } = app.go; keep({ key, st: swing({ day, boss, left: left / 1000, whole: hp / 1000 }) }); },

    /** The road of the day: the same for everybody. */
    daily: (day) => ({ day, key: dayKeyOf(day), leader: leaderOf(day), slot: slotAt(dayKeyOf(day)) }),
    /** The road of the week: as many goes as you like, and only the best one counts. Before the first one there is, this is what it will be. */
    weekly(week = mondayOf(kit.today())) {
      const soon = week < WEEKS, now = soon ? WEEKS : week, id = weekId(now), key = weekKeyOf(now), slot = slotAt(key), days = Math.round((Date.parse(addDays(now, 7)) - Date.parse(kit.today())) / 864e5);
      return { week: now, id, key, slot, soon, rule: ruleOf(now), leader: leadsIn(now), top: slot?.top, goes: slot?.goes || 0, days, over: days < 1 };
    },
    /** Once more, from the beginning. */
    again(what) { if (!half(slotAt(what.key))) app.start(app.weekly(what.week)); return slotAt(what.key); },
    /** A road with a name: easy, medium and hard are threat levels zero, four and eight. */
    coded(code) { const { tier } = parseCode(code, 1, false); return { code, key: codeKeyOf(code), threat: tier * 4, leader: leaderOf(code), slot: slotAt(codeKeyOf(code)) }; },
    start(what) {
      const { key, week, top, goes = 0 } = what, st = setOff(what);
      if (week) st.go = goes + 1;
      keep({ key, st, ...(week && { top, goes: goes + 1 }) });
    },
    /** What the clubhouse knows about a road. If you took it on another device, that was your go. Says whether that's news. */
    heard(what, runs) {
      const mine = runs.find((p) => p.id === store.get('me')?.id);
      if (what.week) {
        const s = slotAt(what.key);
        if (!mine || s?.top?.score >= mine.score) return false;
        const { score, stops, kills, won, leader } = mine;
        keep({ goes: 0, ...s, key: what.key, top: { score, stops, kills, won, leader, elsewhere: 1 } });
        return true;
      }
      if (!mine || slotAt(what.key)) return false;
      const { score, stops, won } = mine;
      keep({ key: what.key, result: { score, stops, won, elsewhere: 1 } });
      return true;
    },
    slot: slotAt,
    giveUp(s, late) {
      const { st } = s;
      if (st.club) st.stats.points = st.saved ? new Fight(st.road, st.b, st.saved).points : 0;
      new Run(st).giveUp();
      app.settle(s, late);
    },
    /** Puts a run away. What another tab has done with it since is never undone: then this one lets go of it, quietly if you were leaving anyway. */
    save(s, quiet) {
      if (s.lost) return false;
      if (moved(s)) { if (quiet) return false; s.lost = 1; toast('This run went on in another tab.'); kit.go('horde'); return false; }
      s.n = (s.n || 0) + 1;
      if (s.st.over) { app.settle(s); return true; }
      keep(s);
      if (s.key === 'horde.run') { const w = where(s.st); store.set('horde.at', `${LEADERS[w.leader].name}, ${w.place}, stop ${Math.max(1, w.stop)}`); }
      return true;
    },
    /** Calls back with what the clubhouse says about a run: at once, even if that's nothing yet, and when the answer comes. */
    listen(s, hear) { ear = { s, hear }; hear(s.told); },
    /** Somebody has seen what came of it. */
    seen(s) { delete s.fresh; if (moved(s)) return; keep(s); newest(s.key); },
    seenGo(s) { delete s.fresh; if (!moved(s)) keep(s); },
    /** A run goes into the books, once, and as soon as it's over: whoever closes the page now has still been there. Late is for the ones that nobody is waiting for any more. */
    settle(s, late) {
      const kept = store.get(s.key);
      if (kept?.books && same(kept.st, s.st)) Object.assign(s, kept);
      if (s.books) return;
      const { st } = s, { stats } = st;
      if (st.mode === 'practice') { s.books = { none: 1 }; keep(s); return; }
      if (st.club) {
        s.books = { none: 1 };
        s.result = { dmg: stats.points, secs: Math.max(3, Math.round(stats.ticks / 60)), leader: st.b.leader, crew: st.b.sp.map((m) => m.id) };
        st.saved = null;
        if (!late) s.fresh = 1;
        keep(late ? { key: s.key, result: s.result } : s);
        if (!stats.points) return;
        played(st.day);
        const c = app.club, mine = mondayOf(st.day) === c?.week;
        if (mine) store.set('horde.boss', { ...c, left: Math.max(0, c.left - stats.points) });
        send(`boss/${st.day}`, s.result).then((r) => {
          if (mine) store.set('horde.boss', { ...c, left: r.left });
          if (!r.saved) { Object.assign(s.result, { dmg: r.dmg, elsewhere: 1 }); toast('You had already had your go on another device. That one counts.'); }
          if (late) keep({ key: s.key, result: s.result }); else { if (!r.saved && !moved(s)) keep(s); told(s, r); }
          if (!r.left) sync();
        }, (e) => { if (!e.offline && !late) toast(`This one doesn\u2019t count. ${e.message}`); });
        return;
      }
      load();
      s.best = st.week ? st.score > (s.top?.score || 0) : st.mode !== 'code' && st.score > (meta.best[st.mode === 'daily' ? 'daily' : 'score'] || 0);
      s.books = settle(meta, st);
      s.result = {
        score: st.score, stops: st.been.length, kills: stats.kills, bosses: stats.bosses, most: stats.most, level: st.b.level, secs: Math.round(stats.ticks / 60), won: stats.wins ? 1 : 0, leader: st.b.leader, crew: st.b.sp.map((m) => m.id), way: wayOf(st),
      };
      if (st.week) s.top = best(s.top, s.result);
      keepMeta();
      if (late) { keep({ key: s.key, result: s.result, top: s.top, goes: s.goes }); later(); return; }
      s.fresh = 1;
      st.saved = null;
      newest(s.key);
      keep(s);
      if (!half(slotAt('horde.run'))) store.set('horde.at', null);
      // A day on which you turned round at the first corner isn't a day on which you played.
      if (s.books.pay.n) played(st.day);
      // Of the road of the week, the clubhouse only needs to hear about your best go.
      if (st.week ? s.best : st.mode !== 'free') send(`horde/${encodeURIComponent(new Run(st).id)}`, s.result, { replace: Boolean(st.week) }).then((r) => {
        if (st.week) { told(s, r); return; }
        if (r.saved || r.score === s.result.score) return;
        // Somebody had their go on another device.
        s.result = { ...s.result, score: r.score, elsewhere: 1 };
        if (!moved(s)) keep(s);
        toast('You had already finished this road on another device. That one counts.');
      }, (e) => { if (!e.offline) toast(`This one doesn\u2019t count. ${e.message}`); });
      sync();
    },
    isBest: (s) => Boolean(s.best),
    pageOf: (s) => { const { id } = new Run(s.st); return id ? `horde/${encodeURIComponent(id)}` : 'horde'; },
    /** Codes you've played, most recent first. The oldest ones go, but not if you're halfway. */
    remember(code) {
      const all = [code, ...store.get('horde.codes', []).filter((c) => c !== code)], stays = (c, i) => i < 12 || half(slotAt(codeKeyOf(c)));
      for (const c of all.filter((c, i) => !stays(c, i))) store.del(codeKeyOf(c));
      store.set('horde.codes', all.filter(stays));
    },

    /** Tells friends, with a small picture of every stop. */
    share: act(async ({ st, result: r }) => {
      const run = new Run(st), { rule } = st.b;
      const maps = {}, SIGN = { fight: '\u{1F9DF}', elite: '\u{1F47F}', shop: '\u{1F6D2}', event: '\u2753', supply: '\u{1F381}', camp: '\u26FA', boss: '\u{1F479}' };
      const signs = st.been.slice(-24).map(([w, row, lane]) => SIGN[(maps[w] ||= chart(st.seed, w, run.rows, run.s.hand, run.id, placeOf(st, w), rule))[row][lane]?.k] || '').join('');
      const what = st.day ? `As Advertised, ${kit.nice(st.day, { day: 'numeric', month: 'long' })}` : st.code ? `As Advertised, ${st.code}` : st.week ? `As Advertised this week, ${low(RULES[rule].name)}` : 'As Advertised';
      const text = `${what}: ${num(r.score)} points with ${LEADERS[r.leader].name}. ${r.won ? 'Won it' : `Got to stop ${r.stops}`}.\n${signs}${r.won ? '\u{1F3C6}' : '\u{1FAA6}'}`;
      const url = st.code ? `${kit.BASE}#horde/${encodeURIComponent(st.code)}` : `${kit.inviteUrl()}#horde${run.id ? '/' + run.id : ''}`;
      await pass(text, url);
    }),
    /** The same for your best go of the week, which may have been any of them. */
    shareTop: (w) => app.share({ st: { ...setOff(w), been: legsOf(w.top.way).flatMap(({ lanes }, world) => lanes.map((lane, row) => [world, row, lane])) }, result: w.top }),
    /** Your turn, everybody. */
    callOut: act((text) => pass(text, `${kit.inviteUrl()}#horde/boss`)),
    dare: (code) => kit.dare(code)(),

    /** On or off, with a picture of which. */
    switchButton(what) {
      const b = h('button.btn.line.switch', { type: 'button', onclick: () => { if (what === 'sound') { sound.on = !sound.on; if (sound.on) audio.wake(); } else audio.music = !audio.music; draw(); setTimeout(() => audio.play('tick'), 80); } });
      const draw = () => { const on = what === 'sound' ? sound.on : audio.music; b.replaceChildren(icon(what === 'sound' ? (on ? 'on' : 'off') : on ? 'note' : 'noteoff'), what === 'sound' ? 'Sound' : 'Music'); b.setAttribute('aria-pressed', String(on)); };
      draw();
      return b;
    },
  };

  // ---- Coming and going

  let here = false;
  const wake = () => { if (here) audio.wake(); };
  for (const t of ['pointerdown', 'pointerup', 'keydown']) addEventListener(t, wake, { capture: true, passive: true });
  addEventListener('hashchange', () => { if (here && !/^#horde(\/|$)/.test(location.hash)) { here = false; audio.stop(); closeStudio(); } });
  document.addEventListener('visibilitychange', () => { if (here && !document.querySelector('.stage.road')) audio.hush(document.hidden); });

  function play(s) {
    try { trip(app, s); } catch (e) {
      // Something about this run doesn't add up any more. What it was worth still counts.
      console.error(e);
      kit.show(h('div.page.horde', {}, h('header.top', {}, h('div', {}, h('h1', {}, 'That didn\u2019t work'), h('p', {}, 'This run can\u2019t go on. You can still have the tins for it.')), kit.back('horde')),
        h('button.btn.hot', { type: 'button', onclick: () => { app.giveUp(s); play(s); } }, 'Take the tins'), h('button.btn.line', { type: 'button', onclick: () => play(s) }, 'Try again')));
    }
  }

  app.take = play;

  /** Asks the clubhouse, but not for long. */
  async function taken(what) {
    if (!signedIn()) return false;
    const d = await Promise.race([api('GET', `horde/${encodeURIComponent(what.day || what.code)}`), new Promise((ok) => { setTimeout(ok, 1500); })]).catch(() => null);
    return Boolean(d) && app.heard(what, d.runs);
  }

  return {
    app,
    /** #horde/id/what */
    async page(id, what) {
      if (!here) { here = true; load(); sweep(); }
      applyTheme(THEMES[0]);
      if (!id) return hub(app);
      if (id === 'run') { const s = slotAt('horde.run'); return s?.st ? play(s) : kit.go('horde'); }
      if (id === 'new') return setOut(app);
      if (id === 'home') return hideout(app);
      if (id === 'practice') { const s = what === 'play' && slotAt('horde.practice'); return s?.st ? play(s) : practice(app); }
      if (id === 'crew') return leaders(app);
      if (id === 'book') return book(app, what);
      if (id === 'boss') {
        if (what !== 'play') return clubBoss(app);
        const { slot } = app.go;
        if (slot?.st) return play(slot);
        const was = location.hash;
        // How much of it is left, right now? Without a connection, what this phone heard last will do.
        const d = signedIn() && !slot && app.bosses.on && (await Promise.race([app.hearBoss(), new Promise((ok) => { setTimeout(ok, 2500); })]).catch(() => null) || app.club);
        if (location.hash !== was) return undefined;
        if (!d || d.fell || !d.left || app.go.slot) { if (signedIn() && !d && !slot) toast('The clubhouse doesn\u2019t answer. Try again in a moment.'); return kit.go('horde/boss'); }
        app.startGo(d);
        return play(app.go.slot);
      }
      const today = kit.today(), now = mondayOf(today), week = id === 'week' ? now : weekIn(id);
      if (week) {
        const w = app.weekly(week > now ? now : week);
        if (what !== 'play') return weekly(app, w);
        // Only the very first go starts by itself: after that, going back to a page is no reason to set out again.
        if (!w.slot && !w.soon && !w.over) { app.start(w); w.slot = slotAt(w.key); }
        if (!w.slot?.st) return kit.go(w.over ? `horde/${w.id}` : 'horde/week');
        if (id !== w.id) history.replaceState(null, '', `#horde/${w.id}/play`); // whoever loads this page again on Monday is still on last week's road
        return play(w.slot);
      }
      if (id === 'today' || isDateKey(id)) {
        const d = app.daily(id === 'today' || id > today || id < HORDE_EPOCH ? today : id);
        if (what !== 'play') return road(app, d);
        // Whoever loads this page again after midnight is still on yesterday's road.
        if (id !== d.day) history.replaceState(null, '', `#horde/${d.day}/play`);
        if (!d.slot) {
          const was = location.hash;
          if (d.day !== today || await taken(d)) return kit.go(`horde/${d.day}`);
          if (location.hash !== was) return undefined;
          app.start(d);
          d.slot = slotAt(d.key);
        }
        return d.slot.st ? play(d.slot) : kit.go(`horde/${d.day}`);
      }
      const code = parseCode(id, 1, false)?.code;
      if (!code) { toast('That code doesn\u2019t work'); return kit.go('free/horde'); }
      const c = app.coded(code);
      app.remember(code);
      if (what !== 'play') return road(app, c);
      if (!c.slot) {
        const was = location.hash;
        if (await taken(c)) return kit.go(`horde/${encodeURIComponent(code)}`);
        if (location.hash !== was) return undefined;
        app.start(c);
        c.slot = slotAt(c.key);
      }
      return c.slot.st ? play(c.slot) : kit.go(`horde/${encodeURIComponent(code)}`);
    },
  };
}
