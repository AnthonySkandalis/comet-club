// Plays As Advertised so that people don't have to: how else would you find out that bees are too strong?
// It steers about as well as somebody on a sofa: it looks up now and then, and doesn't always get out of the way in time.
import { Fight } from '../web/js/horde/fight.js';
import { R } from '../web/js/horde/road.js';
import { clamp, Dice } from '../web/js/horde/rules.js';
import { begin, Run } from '../web/js/horde/run.js';
import { SPECIALISTS, EVENTS } from '../web/js/horde/data.js';

const WORTH = { people: 1, rate: 0.9, dmg: 0.9, cash: 0.3, xp: 0.4, mystery: 0, times: 0 };
/** What a side of a gate is worth to this crew, in people. */
function worth(f, g) {
  const n = f.b.crew, room = Math.max(0, f.s.cap - n);
  if (g.g === 'people') return g.v < 0 ? g.v * 1.3 : Math.min(g.v, room) + Math.max(0, g.v - room) * 0.2;
  if (g.g === 'times') return Math.min(room, n * (g.v - 1));
  if (g.g === 'mystery') return 4;
  return g.v * WORTH[g.g];
}

export class Bot {
  /** skill 1 is good, 0.5 is a normal evening, 0 has had a few. */
  constructor(f, skill = 0.6, seed = 1) { this.f = f; this.skill = skill; this.d = new Dice(seed * 7919 + 13); this.next = 0; this.blind = new Map(); }
  drive() {
    const { f } = this;
    if (f.t < this.next) return;
    this.next = f.t + Math.round(4 + (1 - this.skill) * 14 * this.d.next());
    const room = f.room, step = 0.45;
    let best = f.x, most = -1e9;
    // Some things you simply don't see coming.
    const seen = f.zones.filter((o) => { if (!this.blind.has(o.i)) this.blind.set(o.i, this.d.next() > 0.55 + this.skill * 0.45); return !this.blind.get(o.i) && o.T - o.t > 8 + (1 - this.skill) * 16; });
    const near = f.z.filter((q) => q.y > -1 && q.y < 27 && !q.ghost).sort((a, b) => a.y - b.y).slice(0, 26);
    for (let x = -room; x <= room + 0.01; x += step) {
      let v = -Math.abs(x - f.x) * 0.06 + this.d.next() * 0.2 * (1.2 - this.skill);
      for (const o of seen) { const n = Math.min(o.bite || 1, f.caught(o, x)); v -= n * (1.6 + 40 / (o.t + 12)); }
      for (const q of near) {
        const d = Math.abs(q.x - x), w = (q.h ? 2.4 : q.k === 'screamer' || q.k === 'doctor' ? 2 : 1) * (q.y < 6 ? 0.8 : 1);
        if (d < f.rad * 0.8 + 0.5) v += (w * 1.5) / (3 + q.y * 0.22); else v -= d * 0.012 * w;
      }
      for (const o of f.things) {
        if (o.y < 0 || o.gone) continue;
        if (o.k === 'gate' && o.y < 17) { const a = worth(f, o.a), b = worth(f, o.b), mine = x < o.mid ? a : b; v += (mine - Math.max(a, b)) * (o.y < 9 ? 0.6 : 0.22) + (o.y < 9 ? 0 : (x < o.mid ? o.a : o.b).g === 'mystery' ? -0.6 : 0.3); if (Math.abs(x - o.mid) < 0.4) v -= 0.4; }
        const d = Math.abs(o.x - x);
        if (o.k === 'crate' && o.y < 27) v += d < f.rad * 0.7 + 0.5 ? 1.5 * ({ cage: Math.min(1, (f.s.cap - f.b.crew) / 5 + 0.3), power: 1.1, level: 2, cash: 0.6, xp: 0.6 }[o.what] || 0.5) : 0;
        if (o.k === 'cross') v += d < f.rad * 0.5 ? 5 : -d * 0.5;
        if (o.k === 'barrel' && o.y < 24) v += o.y > 5 ? (d < f.rad * 0.6 ? 0.5 : 0) : d < f.rad + 0.6 ? -2 : 0;
        // Round it if there is room. If there isn't, straight at it with everything there is.
        if (o.k === 'wreck' && o.y < 24) v += o.y < 14 && d < f.rad * 0.9 + 1.2 ? -5 + Math.max(0, 2 - d) : Math.abs(o.x) < 1.5 && f.rad > 2 && d < 1.2 ? 1.2 : 0;
        if (o.k === 'mine' && o.y < 9) v -= d < f.rad * 0.9 + 0.4 ? 2 : 0;
      }
      for (const o of f.pools) if ((o.k === 'acid' || o.k === 'blaze') && Math.abs(o.x - x) < o.r + f.rad * 0.7) v -= 1.5;
      if (v > most) { most = v; best = x; }
    }
    f.tx = clamp(best, -R, R);
    if (f.charge >= 1 && (near.length > 9 || (near[0]?.y < 5 && near.length > 3) || f.z.some((q) => q.boss && q.t > 200))) f.trick();
  }
}

/** Plays one road to the end. `cards` is asked to spend every level-up. */
export function playRoad(spec, b, { skill = 0.6, seed = 1, cards = (f) => { f.ups = 0; }, most = 60 * 60 * 5, watch, setup } = {}) {
  const f = new Fight(spec, b);
  setup?.(f);
  f.quiet = !watch;
  const bot = new Bot(f, skill, seed);
  while (!f.over && f.t < most) {
    if (f.card) { cards(f); continue; }
    bot.drive();
    f.step();
    if (watch) { watch(f); f.out.length = 0; }
  }
  return f;
}

// ---- Whole runs

/** What a card is worth to somebody who has played this before. */
function rate(run, o, d, sense) {
  const { b } = run;
  let v = { evo: 12, duo: 8, sp: 3.2, perk: 2.6, people: 1.5, cash: 0.8 }[o.k] + (o.rare || 0) * 1.3;
  if (o.k === 'sp') {
    if (!o.lv) v += b.sp.length < 3 ? 2 : b.sp.length < run.slots ? 1 : -9;
    else v += o.to >= 5 ? 1.2 : o.lv >= 3 ? 0.8 : 0.2;
    if (b.perks[SPECIALISTS[o.id].with]) v += 0.8;
  }
  if (o.k === 'perk') { if (!o.lv && b.sp.some((m) => !m.evo && SPECIALISTS[m.id].with === o.id)) v += 2; if (['dmg', 'rate', 'skill', 'crit'].includes(o.id)) v += 0.5; }
  return v * sense + d.next() * (6 - 5 * sense);
}
export function pickCard(run, d, sense = 0.7) {
  const { cards } = run.st;
  let best = 0, most = -99;
  cards.forEach((o, i) => { const v = rate(run, o, d, sense); if (v > most) { most = v; best = i; } });
  if (most < 3.4 && (run.b.rerolls > 0 || run.b.cash > run.fee + 90) && sense > 0.6 && run.reroll()) return;
  run.take(best);
}
/** For whoever only wants to know about the rest of it: every road is won at once, and teaches you something twice. */
export const walkover = (spec, b, { cards }) => {
  const f = { over: 'won', t: 3600, ups: 2, count: { kills: 60, worth: 70, cash: 40, lost: 3, joined: 1, most: b.crew }, tally: { crowd: 90 }, met: {}, refresh() {}, tune() {} };
  cards(f);
  return f;
};
/** Plays a run to the end. `sense` is how well it chooses, `skill` how well it steers, and `each` gets to see the run before every step. */
export function playRun(opts, { skill = 0.6, sense = 0.7, worlds = 3, roads = 1e9, log, only, fight = playRoad, each } = {}) {
  const run = new Run(begin(opts));
  const d = new Dice(opts.seed + 5);
  if (only) { run.st.open.sp = [...only]; run.b.sp = [{ id: only[0], lv: 1, evo: 0 }]; }
  const trail = [];
  for (let i = 0; i < 4000 && run.now.k !== 'end'; i++) {
    const { st, b } = run, { now } = st;
    each?.(run);
    if (st.cards) { pickCard(run, d, sense); continue; }
    if (now.k === 'map') {
      const fit = { fight: 2, elite: b.crew > 25 ? 2.6 : 0.8, shop: b.cash > 90 ? 3 : 1, event: 2.2, supply: 3, camp: 2, boss: 1 };
      const w = run.ways;
      run.go(w.sort((p, q) => fit[st.map[st.row + 1][q].k] - fit[st.map[st.row + 1][p].k] + (d.next() - 0.5))[0]);
    } else if (now.k === 'road') {
      const f = fight(st.road, b, { skill, seed: opts.seed * 31 + run.depth, cards: (f) => { run.level(f.ups); f.ups = 0; while (st.cards) pickCard(run, d, sense); f.refresh(); f.tune(); } });
      trail.push({ depth: run.depth, kind: st.road.kind, boss: st.road.boss, secs: Math.round(f.t / 60), crew: b.crew, lost: f.count.lost, joined: f.count.joined, level: b.level, cash: b.cash, over: f.over || 'time', kills: f.count.kills, scene: st.road.scene, tally: f.tally, peak: f.count.most });
      if (log) console.log(String(run.depth).padStart(2), st.road.kind.padEnd(6), (st.road.boss || st.road.scene).padEnd(9), f.over.padEnd(4), (f.t / 60).toFixed(0).padStart(3) + 's', 'crew', String(b.crew).padStart(3), 'lost', String(f.count.lost).padStart(3), 'joined', String(f.count.joined).padStart(3), 'lvl', String(b.level).padStart(2), '$' + String(Math.round(b.cash)).padEnd(4), b.sp.map((m) => m.id.slice(0, 6) + (m.evo ? '*' : m.lv)).join(' '), '|', Object.entries(b.perks).map(([k, v]) => k + v).join(' '));
      if (!f.over) { run.giveUp(); break; }
      run.after(f);
      if (trail.length >= roads) break;
    } else if (now.k === 'camp') run.camp(b.crew < run.s.cap * 0.6 || !run.teachable ? 'rest' : 'train');
    else if (now.k === 'teach') run.teach([...b.sp].filter((m) => m.lv < 5).sort((p, q) => q.lv - p.lv)[0].id);
    else if (now.k === 'drill') run.drill(Object.keys(b.perks).find((p) => b.perks[p] < 5));
    else if (now.k === 'relic' || now.k === 'gun' || now.k === 'part') run.pick(d.int(0, now.offers.length - 1));
    else if (now.k === 'shop') {
      let more = true;
      while (more && run.now.k === 'shop') { more = false; for (let n = 0; n < run.now.items.length; n++) { const it = run.now.items[n]; if (it.k === 'people' && b.crew > run.s.cap * 0.8) continue; if (it.k === 'reroll') continue; if (run.buy(n)) { more = true; break; } } if (run.now.k === 'teach') { run.teach([...b.sp].filter((m) => m.lv < 5).sort((p, q) => q.lv - p.lv)[0].id); } }
      run.leave();
    } else if (now.k === 'event') { const c = EVENTS[now.id].choices.map((x) => x[0]).filter((k) => !run.cant(k)); run.choose(c[d.next() < 0.75 ? 0 : 1]); }
    else if (now.k === 'merge') run.merge(b.sp[0].id, b.sp[1].id);
    else if (now.k === 'won') run.onward(worlds > 3);
    else if (now.k === 'fork') run.turn(d.pick(now.ways));
    else run.leave();
  }
  return { run, trail, secs: trail.reduce((n, t) => n + t.secs, 0) };
}
