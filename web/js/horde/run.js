// A run: the map, the cards, the camps and shops, the strange people by the side of the road, and what you walk away
// with. Everything it knows is in `st`, which is plain data, so a run can be put away at any moment. `now` says what is
// in front of you, and there is one method for each thing you can do about it. The page and the bots use the same ones.
import { SPECIALISTS, DUOS, PERKS, RELICS, LEADERS, GUNS, PARTS, SCENES, WORLDS, BOSSES, EVENTS, RULES, ROWS, TOP, mid } from './data.js';
import { dice, seedOf, statsOf, clamp, canEvolve, openDuos, headsOf, asOf, placeOf, perkRoom, TUNE } from './rules.js';

// The road of the day has shorter worlds and is steeper, and you get something to swim with. So does the one of the week.
const SHORT = { rows: 5, from: 1.5, step: 1.45, crew: 18, picks: 8, cash: 25, endless: 1 };
export const MODES = { free: {}, daily: SHORT, week: SHORT, code: { crew: 8, picks: 3 }, practice: {}, club: { at: 12, picks: 8, lift: 2 } };
/** The same, with whatever is odd about the road of the week. */
export const shapeOf = (st) => ({ ...MODES[st.mode], ...RULES[st.b.rule]?.shape });
/** The shape of a run. Raise it and every run that somebody is in the middle of is gone, tins and all: a new field with a default is nearly always better. */
export const VERSION = 1;
/** What everybody gets when it has to be fair. */
export const FAIR = { rank: 5, up: { bunks: 4, range: 3, workshop: 3, canteen: 4, radio: 1, list: 1, cashbox: 2 } };
const LANES = [0, 1, 2];
export const CHIP = 3, CHIPS = 40; // what somebody leaves you if there is no room for them, and what all of them together do at most

// ---- The map: seven rows, three lanes. You start wherever you like and can move over one lane at a time.

const ODDS = { fight: 5, event: 2.3, elite: 1.4, shop: 1.3, supply: 0.6 };
export const REWARDS = { people: 3, cash: 2, card: 2, training: 1.2 };

/** world is how far you are, and place is where: see placeOf. rule is one of RULES. */
export function chart(seed, world, rows = ROWS, hand = 0, id = '', place = world % 3, rule = '') {
  const d = dice(seed, 'map', world), { all, road, odds: most, gifts } = RULES[rule] || {}, rewards = { ...REWARDS, ...gifts };
  const last = rows - 1, camp = rows - 2;
  let nodes, tries = 0;
  const node = (r, k) => {
    const n = { k, to: [] };
    if (k === 'fight' || k === 'elite') {
      const open = {};
      for (const s of asOf(SCENES, id)) if (SCENES[s].from <= world && (SCENES[s].in ?? place) === place && !(road?.only && SCENES[s].only)) open[s] = SCENES[s].odds;
      n.scene = k === 'elite' ? d.pick(['plain', 'plain', 'jam', 'petrol']) : d.weigh(open);
      if (k === 'fight') n.gift = d.weigh(rewards);
    }
    if (k === 'event') n.event = d.next();
    if (k === 'boss') n.boss = bossFor(d, world, hand, id, place);
    return n;
  };
  do {
    nodes = Array.from({ length: rows }, () => [null, null, null]);
    // Four people walk through it, and wherever they went, there is a road.
    const starts = d.some([0, 1, 2, d.int(0, 2)]);
    for (const start of starts) {
      let at = start;
      for (let r = 0; r < last; r++) {
        nodes[r][at] ||= { to: [] };
        let next = r === camp ? 1 : clamp(at + d.pick([-1, 0, 0, 1]), 0, 2);
        // Roads don't cross.
        if (r < camp && next !== at && nodes[r][next]?.to.includes(at)) next = at;
        if (!nodes[r][at].to.includes(next)) nodes[r][at].to.push(next);
        at = next;
      }
    }
    nodes[last][1] = node(last, 'boss');
    for (let r = 0; r < last; r++) {
      for (const l of LANES) {
        if (!nodes[r][l]) continue;
        const to = nodes[r][l].to.sort();
        const before = r ? LANES.filter((p) => nodes[r - 1][p]?.to.includes(l)).map((p) => nodes[r - 1][p].k) : [];
        const odds = { ...ODDS, ...most };
        if (r < 2 && rows > 5) delete odds.elite;
        for (const k of before) if (k !== 'fight') delete odds[k];
        const k = r === 0 ? 'fight' : r === camp ? 'camp' : d.weigh(odds);
        nodes[r][l] = { ...node(r, k === 'fight' && all ? all : k), to };
      }
    }
  } while (++tries < 80 && !fair(nodes, camp));
  // Not the same road three times next to each other.
  const first = LANES.filter((l) => nodes[0][l]);
  if (!all) for (let i = 1; i < first.length; i++) while (nodes[0][first[i]].gift === nodes[0][first[i - 1]].gift) nodes[0][first[i]].gift = d.weigh(rewards);
  return nodes;
}
function fair(nodes, camp) {
  const has = (k) => nodes.some((row) => row.some((n) => n?.k === k));
  if (camp < 2) return true;
  if (camp > 3 && !(has('shop') && has('elite') && has('event'))) return false;
  if (camp <= 3 && !(has('shop') || has('elite'))) return false;
  let least = 99, most = 0;
  const walk = (r, l, n) => {
    if (r === camp) { least = Math.min(least, n); most = Math.max(most, n); return; }
    const me = nodes[r][l], more = me.k === 'fight' || me.k === 'elite' ? 1 : 0;
    for (const t of me.to) walk(r + 1, t, n + more);
  };
  for (const l of LANES) if (nodes[0][l]) walk(0, l, 0);
  return least >= Math.ceil(camp / 2) && (camp <= 3 || most >= 4);
}
function bossFor(d, world, hand, id, place) {
  const who = d.pick(asOf(BOSSES, id, world < 3 ? WORLDS[place].bosses : undefined));
  return world === 2 && hand ? 'hand' : who;
}

// ---- Beginning

export function begin({ seed, mode = 'free', threat = 0, leader = 'sarge', rank = 1, up = {}, open, code = '', day = '', week = '', rule = '' }) {
  const b = {
    leader, rank, threat, up: { ...up }, grown: 0, gun: RULES[rule]?.gun || 'pistol', crew: 0, sp: [], perks: {}, relics: [], duos: [], level: 1, xp: 0, cash: 0, lives: up.flares || 0, rerolls: 0, bans: 0, banned: [], ...(rule && { rule }),
  };
  const s = statsOf(b);
  b.crew = Math.max(4, 12 + s.start);
  b.cash = 15 + s.money;
  b.rerolls = 1 + s.rerolls;
  b.bans = 1 + s.bans;
  const st = {
    v: VERSION, seed, mode, code, day, ...(week && { week }), threat, b, open: open || everything(day || code || week, rule), world: 0, row: -1, lane: 1, map: null, been: [], now: { k: 'map' }, queue: [], picks: 0, cards: null, dealt: 0, rolls: 0, road: null, mods: {},
    stats: { kills: 0, worth: 0, roads: 0, elites: 0, bosses: 0, cash: 0, lost: 0, joined: 0, most: 0, ticks: 0, tally: {}, seen: {}, evo: 0, duo: 0, level: 0, picked: {}, perfect: 0, wins: 0, slain: [], spent: 0, swaps: 0, gone: [] },
    over: '', score: 0,
  };
  const run = new Run(st);
  const start = LEADERS[leader].start;
  const id = start === '?' ? run.d('start').pick(st.open.sp) : start;
  if (id && s.slots > 0) b.sp.push({ id, lv: 1 + headStart(rank), evo: 0 }); else st.picks++;
  const { crew = 0, picks = 0, cash = 0 } = shapeOf(st);
  b.crew = Math.min(s.cap, b.crew + crew);
  st.picks += picks;
  b.cash += cash;
  st.stats.most = headsOf(b);
  st.map = chart(seed, 0, run.rows, s.hand, run.id, 0, rule);
  if (st.picks) run.deal();
  return st;
}
// ---- One fight and nothing else

/** What a crew has by the time it gets to the boss of each world, more or less. */
const USUAL = [
  { cards: 18, relics: [1, 0, 0], parts: 0, gun: 0, cash: 90 },
  { cards: 34, relics: [2, 1, 1], parts: 2, gun: 1, cash: 450 },
  { cards: 48, relics: [3, 2, 3], parts: 4, gun: 2, cash: 1200 },
];
/** The card somebody sensible would take, most of the time. */
function sensible({ st: { cards }, b, slots }, d) {
  const worth = (o) => ({ evo: 12, duo: 8, sp: 3.2, perk: 2.6, people: 1.5, cash: 0.8 }[o.k]) + (o.rare || 0) + d.range(0, 1.6)
    + (o.k === 'sp' ? (o.lv ? 1.2 : b.sp.length < slots ? 2 : -9) : 0) + (o.k === 'perk' && !o.lv && b.sp.some((m) => !m.evo && SPECIALISTS[m.id].with === o.id) ? 2 : 0);
  const all = cards.map(worth);
  return all.indexOf(Math.max(...all));
}
/** Puts you right in front of a boss. */
function before(st, boss) {
  const { world: there } = BOSSES[boss], world = Math.min(there, there % 3 || 1);
  return Object.assign(st, { world, row: ROWS - 1, map: null, bout: boss, ...(there !== world && { via: { [world]: there } }) });
}
/** Straight to a boss, to practise, with a crew like the one you would have by then. What there is of it is up to the dice. */
export function spar({ boss, ...who }) {
  const st = begin({ ...who, mode: 'practice' }), run = new Run(st), { b } = st, d = dice(st.seed, 'spar');
  const { world } = before(st, boss), { cards, relics, parts, gun, cash } = USUAL[world];
  st.parts = world;
  b.gun = d.pick(Object.keys(GUNS).filter((g) => GUNS[g].tier === gun));
  if (parts) b.parts = d.some(Object.keys(PARTS).filter((p) => !PARTS[p].no?.includes(b.gun)), parts);
  relics.forEach((n, tier) => { for (const r of d.some(st.open.relics.filter((x) => RELICS[x].tier === tier), n)) run.keep(r); });
  Object.assign(b, { level: cards + 1, grown: world * 2, cash: Math.max(b.cash, cash) });
  st.picks += cards;
  if (!st.cards) run.deal();
  while (st.cards) run.take(sensible(run, d));
  b.crew = Math.round(run.s.cap * 0.85);
  st.stats.most = headsOf(b);
  run.meet({ k: 'boss', boss });
  return st;
}

/** How long everybody gets with the boss of the club, once it's there. */
export const SWING = 70;
/**
 * A go at the boss of the club, on a day: the same leader and the same cards for everybody in every club. `left` is what
 * there is left of it and `whole` what it had on Monday, in ordinary bosses.
 */
export function swing({ day, boss, left, whole }) {
  const st = begin({ ...FAIR, seed: seedOf('club boss', day), mode: 'club', day, leader: dice('club boss', day, 'leader').pick(asOf(LEADERS, day)) }), run = new Run(st), d = dice(st.seed, 'swing');
  const { world } = before(st, boss);
  st.club = { secs: SWING, left, whole, foes: 0.6, bite: 1.9 / (1 + 0.25 * world) }; // less of a crowd, and harder hits: as hard wherever it lives
  st.b.level = 20;
  st.b.crew = Math.round(run.s.cap * 0.85);
  st.stats.most = headsOf(st.b);
  st.now = { k: 'deal', n: 0 };
  st.queue = [{ k: 'gun', offers: d.some(asOf(GUNS, day).filter((g) => GUNS[g].tier === 2), 3) }, run.souvenirs(3, 'boss'), { k: 'bout' }];
  return st;
}

/** How many levels a leader of this rank has already taught the first one. */
const headStart = (rank) => (rank >= 9 ? 2 : rank >= 3 ? 1 : 0);
/** Which way a run went, in as few letters as possible: for every world the place, and then the lanes. And back again. */
const LEG = `[0-${WORLDS.length - 1}][0-2]{1,${ROWS}}`, WAY = new RegExp(`^${LEG}(-${LEG}){0,140}$`);
export const wayOf = (st) => { const legs = []; for (const [world, , lane] of st.been) (legs[world] ||= [placeOf(st, world)]).push(lane); return legs.map((l) => l.join('')).join('-'); };
export const legsOf = (way) => (WAY.test(way || '') ? way.split('-').map((l) => ({ place: Number(l[0]), lanes: [...l.slice(1)].map(Number) })) : []);
/** The same, the way a run remembers it. */
export const walked = (way) => { const legs = legsOf(way); return { via: Object.fromEntries(legs.map((l, w) => [w, l.place])), been: legs.flatMap(({ lanes }, w) => lanes.map((lane, row) => [w, row, lane])) }; };
export const everything = (id, rule) => ({ sp: asOf(SPECIALISTS, id), relics: asOf(RELICS, id).filter((r) => !RULES[rule]?.no?.includes(r)) });

export class Run {
  constructor(st) { this.st = st; }
  get b() { return this.st.b; }
  get s() { return statsOf(this.st.b); }
  get now() { return this.st.now; }
  get rows() { return shapeOf(this.st).rows || ROWS; }
  get place() { return placeOf(this.st); }
  /** What is odd about it, if this is the road of the week. */
  get rule() { return RULES[this.st.b.rule] || {}; }
  /** Does it go on for as long as you do, or is there something to win? */
  get endless() { return Boolean(shapeOf(this.st).endless); }
  /** Which road it is, if it's one that everybody gets. */
  get id() { const { day, code, week } = this.st; return day || code || (week ? 'w' + week : ''); }
  /** Dice for one purpose, that don't depend on what else was rolled. */
  d(what, n = '') { return dice(this.st.seed, what, this.st.world, this.st.row, n); }
  get slots() { return this.s.slots; }
  /** How hard it is by now. */
  get depth() { const { from = 0, step = 1, at } = shapeOf(this.st); return at ?? from + step * (this.st.world * this.rows + Math.max(0, this.st.row)); }
  /** What an amount of money comes to by now. */
  dear(n) { return Math.round(n * (1 + this.depth * TUNE.dear)); }
  get node() { return this.st.row >= 0 ? this.st.map[this.st.row][this.st.lane] : null; }

  /** What a gift at the next stop comes to. */
  promise(kind) {
    const { step = 1 } = shapeOf(this.st), depth = this.depth + (this.st.row < 0 ? 0 : step);
    return kind === 'people' ? 8 + Math.floor(depth * 0.3) : kind === 'cash' ? Math.round(28 * (1 + this.s.cash) * (1 + depth * TUNE.dear)) : 1;
  }

  // ---- Walking the map

  /** The lanes you can take from here. */
  get ways() {
    const { row, map } = this.st;
    return row < 0 ? LANES.filter((l) => map[0][l]) : map[row][this.st.lane].to;
  }
  go(lane) {
    const { st } = this;
    if (st.now.k !== 'map' || st.cards || !this.ways.includes(lane)) return false;
    st.row++;
    st.lane = lane;
    st.fees = 0;
    st.been.push([st.world, st.row, lane]);
    const n = this.node;
    if (n.k === 'fight' || n.k === 'elite' || n.k === 'boss') {
      if (st.mods.skip && n.k === 'fight') { st.mods.skip = 0; st.queue.push({ k: 'told', title: 'Skipped', text: 'The \u2715 works. Nobody can explain it, and nobody has to fight.' }); this.gift(n.gift); this.next(); return true; }
      this.meet(n);
    } else if (n.k === 'camp') st.now = { k: 'camp' };
    else if (n.k === 'shop') this.shop();
    else if (n.k === 'supply') { st.queue.push(this.souvenirs(2, 'supply')); this.next(); }
    else st.now = { k: 'event', id: this.eventFor(n) };
    return true;
  }
  meet(n) {
    const { st } = this, { road } = this.rule;
    st.road = { seed: st.seed, id: this.id, depth: this.depth, world: st.world, place: this.place, kind: n.k, scene: n.scene || 'plain', boss: n.boss || '', first: st.mode === 'free' && !st.world && !st.row ? 1 : 0, ...road, foes: (st.mods.foes || 1) * (road?.foes || 1), ...(st.parts && { hard: 1 + TUNE.parts * st.parts }), ...st.club };
    st.mods.foes = 0;
    st.now = { k: 'road' };
    st.saved = null;
  }
  eventFor(n) {
    const { b, st } = this, told = st.told || [];
    const bare = !this.souvenirs(1, 'event').offers.length; // you have every souvenir there is
    const fine = asOf(EVENTS, this.id).filter((e) => (EVENTS[e].in ?? this.place) === this.place && !(e === 'merge' && b.sp.length < 3) && !(e === 'gym' && !Object.keys(b.perks).length) && !(e === 'vending' && b.cash < this.dear(20)) && !(e === 'skip' && this.rule.all) && !(bare && ['vending', 'trial', 'shelter', 'ducks'].includes(e)));
    // Nobody tells the same story twice, unless you've been on the road for so long that you have heard them all.
    let open = fine.filter((e) => !told.includes(e));
    if (!open.length) open = fine.filter((e) => !told.slice(-8).includes(e));
    const id = open[Math.floor(n.event * open.length)];
    st.told = [...told, id];
    return id;
  }
  /** On to whatever is next in line, or back to the map. */
  next() {
    const { st, b } = this;
    this.hold();
    if (st.over) { st.now = { k: 'end' }; return; }
    const i = st.queue.shift() || { k: 'map' };
    st.now = i;
    if (i.k === 'teach' && !this.teachable) Object.assign(i, { k: 'deal', n: 1 });
    if (i.k === 'on') { st.world++; st.row = -1; st.lane = 1; st.map = chart(st.seed, st.world, this.rows, this.s.hand, this.id, this.place, b.rule); st.now = { k: 'map' }; }
    if (i.k === 'kiosk') this.shop(1);
    if (i.k === 'ambush') this.meet({ k: 'elite', scene: 'plain' });
    if (i.k === 'bout') this.meet({ k: 'boss', boss: st.bout });
    if (i.k === 'part') i.offers = this.spares();
    if ((i.k === 'relic' || i.k === 'part') && !i.offers.length) this.next();
    if (i.k === 'deal') { st.picks += i.n; this.deal(i.rare); if (!st.cards) this.next(); }
  }

  /** The most you ever had on you. */
  hold() { const { stats } = this.st; stats.held = Math.max(stats.held || 0, this.b.cash); }

  // ---- Roads

  /** A road is over. f is the fight, however it went. */
  after(f) {
    const { st, b } = this;
    const { stats } = st;
    const c = f.count;
    for (const k of ['kills', 'cash', 'lost', 'joined']) stats[k] += c[k];
    stats.worth += Math.round(c.worth);
    stats.most = Math.max(stats.most, c.most);
    stats.ticks += f.t;
    stats.level = b.level;
    for (const w in f.tally) stats.tally[w] = Math.round((stats.tally[w] || 0) + f.tally[w]);
    for (const z in f.met) stats.seen[z] = 1;
    st.saved = null;
    this.hold();
    if (st.bout) { Object.assign(st, { over: f.over, now: { k: 'end' } }); stats.left = f.left; stats.points = f.left || !st.club ? f.points : Math.ceil(st.club.left * 1000); return; } // that was all there was to it
    st.score += Math.round(c.worth * 10);
    if (f.over === 'lost') { st.over = 'lost'; st.now = { k: 'end' }; return; }
    const n = this.node, s = this.s, { kind } = st.road;
    stats.roads++;
    if (!c.lost) stats.perfect++;
    if (!b.crew && f.alone) stats.alone = 1;
    st.score += 500 + b.crew * 10 + (kind === 'elite' ? 750 : kind === 'boss' ? 2500 + st.world * 500 : 0);
    const lines = [];
    const pay = Math.round((10 + this.depth * 0.8) * (1 + s.cash) * (kind === 'fight' ? 1 : 1.6));
    b.cash += pay;
    lines.push(['cash', pay]);
    if (s.rent) { const r = Math.floor(b.cash * s.rent); if (r) { b.cash += r; lines.push(['rent', r]); } }
    const come = s.after + (kind === 'boss' ? 8 + Math.round(s.camp * 0.5) : 0); // word gets round when a boss is gone
    if (come) lines.push(['people', this.join(come, 1), this.chips]);
    const slain = kind === 'boss' ? [st.road.boss] : [];
    if (kind !== 'fight') { b.grown++; if (kind === 'elite') stats.elites++; else { stats.bosses++; stats.slain.push(...slain); } }
    st.queue.push({ k: 'spoils', lines, kills: c.kills, lost: c.lost, joined: c.joined, tally: { ...f.tally }, secs: Math.round(f.t / 60), kind, gift: kind === 'fight' ? n.gift : '' });
    if (kind === 'fight') this.gift(n.gift);
    if (kind === 'elite') { st.queue.push(this.souvenirs(3, 'elite')); st.queue.push({ k: 'deal', n: 1, rare: 1 }, { k: 'part' }); }
    if (kind === 'boss') this.loot();
    this.next();
  }
  loot() {
    const { st, b } = this;
    const d = this.d('loot');
    const tier = Math.min(2, st.world + 1);
    const guns = asOf(GUNS, this.id).filter((g) => GUNS[g].tier === tier && g !== b.gun);
    if (this.rule.gun) st.queue.push({ k: 'part' }); else if (st.world < 2 || (this.endless && GUNS[b.gun].tier < 2)) st.queue.push({ k: 'gun', offers: d.some(guns, 3) });
    if (asOf(PARTS, this.id).length) st.parts = (st.parts || 0) + 1;
    st.queue.push({ k: 'part' }, this.souvenirs(3, 'boss'));
    if (st.world === 2 && !this.endless) { st.stats.wins = 1; st.score += 10000; st.queue.push({ k: 'won' }); } else st.queue.push(this.ahead);
  }
  /** Where the road goes from here. After the first world, and every third one after that, it forks. */
  get ahead() {
    const next = this.st.world + 1, ways = next % 3 === 1 ? asOf(WORLDS, this.id).map(Number).filter((w) => w === 1 || w > 2) : [];
    return ways.length > 1 ? { k: 'fork', ways } : { k: 'on' };
  }
  /** This way, or that. */
  turn(place) {
    const { st } = this, next = st.world + 1;
    if (st.now.k !== 'fork' || !st.now.ways.includes(place)) return;
    if (place !== next % 3) st.via = { ...st.via, [next]: place };
    st.queue.unshift({ k: 'on' });
    this.next();
  }
  /** What was promised on the map. */
  gift(kind) {
    const { st } = this;
    if (kind === 'people') st.queue.push({ k: 'got', what: 'people', n: this.join(8 + Math.floor(this.depth * 0.3), 1), chips: this.chips });
    if (kind === 'cash') { const n = this.dear(28 * (1 + this.s.cash)); this.b.cash += n; st.queue.push({ k: 'got', what: 'cash', n }); }
    if (kind === 'card') st.queue.push({ k: 'deal', n: 1 });
    if (kind === 'training') st.queue.push(this.teachable ? { k: 'teach', n: 1, from: 'road' } : { k: 'deal', n: 1 });
  }
  /** As many as there is room for. If they were coming anyway, whoever doesn't fit leaves something for the road. */
  join(n, chip) {
    const { b } = this, all = Math.round(n);
    const fit = clamp(all, -b.crew, Math.max(0, this.s.cap - b.crew));
    b.crew += fit;
    this.chips = chip && all > fit ? Math.min(CHIPS, (all - fit) * CHIP) : 0;
    b.cash += this.chips;
    this.st.stats.most = Math.max(this.st.stats.most, headsOf(b));
    return fit;
  }
  /** n people would like to come along: the story if there is room for any of them, and the one if there isn't. */
  some(n, yes, none) { const fit = this.join(n, 1); return fit ? yes(fit) : none; }
  /** After a win: go home, or see how far the road goes. */
  onward(more) {
    const { st } = this;
    if (st.now.k !== 'won') return;
    if (more) { st.stats.endless = 1; st.now = { k: 'map' }; st.queue.unshift({ k: 'on' }); this.next(); } else { st.over = 'won'; st.now = { k: 'end' }; }
  }
  giveUp() { this.st.over = this.st.stats.wins ? 'won' : 'lost'; this.st.quit = 1; this.st.cards = null; this.st.now = { k: 'end' }; }

  // ---- Cards

  get teachable() { return this.b.sp.some((m) => m.lv < TOP); }
  /** Nobody goes alone: are you still waiting for somebody, if there can be anybody at all? */
  get alone() { return !this.b.sp.length && this.slots > 0; }
  /** Everything that could be on a card right now, with how likely it is. */
  deck() {
    const { b } = this, { open } = this.st;
    const all = [];
    const add = (w, o) => { if (!b.banned.includes(o.id)) all.push([w, o]); };
    const free = this.slots - b.sp.length;
    for (const m of b.sp) if (m.lv < TOP) add(1.25, { k: 'sp', id: m.id, lv: m.lv });
    if (free > 0) for (const id of open.sp) if (!b.sp.some((m) => m.id === id)) add(b.sp.length < 2 ? 1.1 : b.sp.length < 4 ? 0.62 : 0.4, { k: 'sp', id, lv: 0 });
    const known = Object.keys(b.perks);
    // The perk that somebody needs for their last step turns up more often, and one that does nothing for this gun doesn't.
    const wanted = b.sp.filter((m) => !m.evo).map((m) => SPECIALISTS[m.id].with);
    const useful = (id) => wanted.includes(id) || !(GUNS[b.gun].no?.includes(id) || this.rule.no?.includes(id));
    for (const id of known) if (b.perks[id] < TOP && useful(id)) add(1, { k: 'perk', id, lv: b.perks[id] });
    if (known.length < perkRoom(b)) for (const id of asOf(PERKS, this.id)) if (!b.perks[id] && useful(id)) add(wanted.includes(id) ? 1.15 : 0.5, { k: 'perk', id, lv: 0 });
    return all;
  }
  /** Puts cards on the table, if there are any to be picked. */
  deal(rare = 0) {
    const { st, b } = this;
    if (!st.picks) { st.cards = null; return; }
    st.rare = rare; // for whoever asks for other cards
    const d = dice(st.seed, 'cards', st.dealt++, st.rolls);
    const n = Math.max(2, 3 + this.s.cards);
    const offers = [];
    for (const m of b.sp) if (offers.length < n && canEvolve(b, m) && !b.banned.includes('evo.' + m.id)) offers.push({ k: 'evo', id: m.id, rare: 3 });
    for (const id of openDuos(b, this.id)) if (offers.length < n - 1 && !b.banned.includes(id) && (!offers.some((o) => o.k === 'duo') || d.chance(0.3))) offers.push({ k: 'duo', id, rare: 3 });
    const { luck } = this.s;
    let deck = this.deck();
    if (this.alone) deck = deck.filter(([, o]) => o.k === 'sp');
    const ahead = this.alone ? headStart(b.rank) : 0, { lift = 0 } = MODES[st.mode];
    while (offers.length < n && deck.length) {
      let at = d.next() * deck.reduce((a, c) => a + c[0], 0), i = 0;
      while (i < deck.length - 1 && (at -= deck[i][0]) >= 0) i++;
      const [, o] = deck.splice(i, 1)[0];
      const good = d.chance(0.12 + 0.42 * luck) || (rare && !offers.some((x) => x.rare)) ? (d.chance(0.16 + 0.1 * luck) ? 2 : 1) : 0;
      offers.push({ ...o, to: Math.min(TOP, o.lv + 1 + ahead + good + lift), rare: clamp(TOP - o.lv - 1 - ahead - lift, 0, good) });
    }
    if (offers.length < n) offers.push({ k: 'people', id: 'people', n: 10, rare: 0 });
    if (offers.length < n) offers.push({ k: 'cash', id: 'cash', n: this.dear(30), rare: 0 });
    st.cards = offers;
  }
  /** Levels gained: that many cards to pick. */
  level(n) { this.st.picks += n; if (!this.st.cards) this.deal(); }
  take(i) {
    const { st, b } = this;
    const o = st.cards?.[i];
    if (!o) return null;
    this.have(o);
    st.stats.picked[o.id] = (st.stats.picked[o.id] || 0) + 1;
    this.dealt();
    return o;
  }
  have(o) {
    const { st, b } = this;
    if (o.k === 'sp') { const m = b.sp.find((x) => x.id === o.id); if (m) m.lv = o.to; else b.sp.push({ id: o.id, lv: o.to, evo: 0 }); }
    if (o.k === 'perk') b.perks[o.id] = o.to;
    if (o.k === 'evo') { b.sp.find((x) => x.id === o.id).evo = 1; st.stats.evo++; }
    if (o.k === 'duo') { b.duos.push(o.id); st.stats.duo++; }
    if (o.k === 'people') this.join(o.n, 1);
    if (o.k === 'cash') b.cash += o.n;
  }
  dealt() { const { st } = this; st.picks--; st.cards = null; this.deal(); if (!st.cards && st.now.k === 'deal') this.next(); }
  /** Other cards, please: a few times for nothing, and after that for money. */
  get fee() { return this.b.rerolls > 0 ? 0 : this.dear(12 + 8 * (this.st.fees || 0)); }
  /** Is there anything else that could be on the table? */
  get others() {
    const { st, b } = this;
    if (!st.cards) return false;
    const all = this.deck().filter(([, o]) => !this.alone || o.k === 'sp').length + b.sp.filter((m) => canEvolve(b, m) && !b.banned.includes('evo.' + m.id)).length + openDuos(b, this.id).filter((d) => !b.banned.includes(d)).length;
    return all > st.cards.filter((o) => o.k !== 'people' && o.k !== 'cash').length;
  }
  reroll() {
    const { st, b } = this, { fee } = this;
    if (!st.cards || b.cash < fee || !this.others) return false;
    if (fee) { b.cash -= fee; st.fees = (st.fees || 0) + 1; st.stats.spent += fee; } else b.rerolls--;
    st.stats.swaps++;
    st.rolls++;
    st.dealt--;
    this.deal(st.rare);
    return true;
  }
  /** Never see this one again. The others stay. */
  ban(i) {
    const { st, b } = this;
    const o = st.cards?.[i];
    if (!o || b.bans <= 0 || o.k === 'people' || o.k === 'cash') return false;
    b.bans--;
    b.banned.push(o.k === 'evo' ? 'evo.' + o.id : o.id);
    const others = st.cards.filter((x) => x !== o);
    st.rolls++;
    st.dealt--;
    this.deal(st.rare);
    const fresh = st.cards.find((c) => !others.some((x) => x.id === c.id));
    st.cards = others;
    if (fresh) st.cards.splice(i, 0, fresh);
    return true;
  }
  skip() {
    const { st, b } = this;
    if (!st.cards) return false;
    b.cash += this.dear(8);
    this.dealt();
    return true;
  }

  // ---- Souvenirs and guns

  souvenirs(n, from) {
    const { b } = this, { open } = this.st;
    const d = this.d('souvenirs', from + this.st.queue.length);
    const pool = (t) => open.relics.filter((r) => RELICS[r].tier === t && !b.relics.includes(r));
    const offers = [];
    const good = Math.min(0.75, (from === 'elite' ? 0.3 : 0.2) + this.s.luck * 0.2);
    while (offers.length < n) {
      const tier = from === 'boss' || from === 'top' ? 2 : d.chance(good) ? 1 : 0;
      const left = [tier, 1, 0].flatMap((t, i) => (i && t === tier ? [] : [pool(t).filter((r) => !offers.includes(r))])).find((l) => l.length);
      if (!left) break;
      offers.push(d.pick(left));
    }
    return { k: 'relic', offers, from };
  }
  /** Three parts for the gun you have by now, out of the ones you don't have yet. */
  spares() { const { b } = this, have = b.parts || []; return this.d('part').some(asOf(PARTS, this.id)).filter((p) => !have.includes(p) && !PARTS[p].no?.includes(b.gun) && !this.rule.no?.includes(p)).slice(0, 3); }
  keep(id) {
    const { b } = this;
    b.relics.push(id);
    const { now } = RELICS[id];
    if (now?.crew) this.join(now.crew);
    if (now?.lives) b.lives += now.lives;
  }
  /** Picks a souvenir, a part or a gun, or -1 for none of them. */
  pick(i) {
    const { st, b } = this;
    const { k, offers } = st.now;
    if (k !== 'relic' && k !== 'gun' && k !== 'part') return;
    if (i >= 0 && !offers[i]) return;
    if (i < 0 && k !== 'gun') b.cash += this.dear(20);
    if (k === 'relic' && i >= 0) this.keep(offers[i]);
    if (k === 'part' && i >= 0) b.parts = [...(b.parts || []), offers[i]];
    if (k === 'gun' && i >= 0) b.gun = offers[i];
    this.next();
  }

  // ---- Camp

  get rest() { const s = this.s; return s.nocamp ? 0 : Math.round((10 + s.camp) * Math.max(0.2, 1 + s.campX)); }
  camp(what) {
    const { st } = this;
    if (st.now.k !== 'camp') return;
    if (what === 'rest') st.queue.push({ k: 'got', what: 'people', n: this.join(this.rest) });
    if (what === 'train') { if (!this.teachable) return; st.queue.push({ k: 'teach', n: 1, from: 'camp' }); }
    if (what === 'forage') { const n = this.dear(25 * (1 + this.s.cash)); this.b.cash += n; st.queue.push({ k: 'got', what: 'cash', n }, { k: 'deal', n: 1 }); }
    this.next();
  }
  /** Somebody learns something. */
  teach(id) {
    const { st, b } = this;
    if (st.now.k !== 'teach') return;
    const m = b.sp.find((x) => x.id === id);
    if (!m || m.lv >= TOP) return;
    m.lv = Math.min(TOP, m.lv + st.now.n);
    this.next();
  }
  drill(id) {
    const { st, b } = this;
    if (st.now.k !== 'drill' || !(b.perks[id] < TOP)) return;
    b.perks[id]++;
    this.next();
  }

  // ---- Shop

  shop(small) {
    const { st, b } = this;
    const d = this.d('shop');
    const items = [];
    const deck = this.deck();
    for (let n = small ? 2 : 3; n > 0 && deck.length; n--) {
      const [, o] = deck.splice(d.int(0, deck.length - 1), 1)[0];
      const good = d.chance(0.25 + this.s.luck * 0.3) ? 1 : 0;
      const to = Math.min(TOP, o.lv + 1 + good);
      items.push({ k: 'card', card: { ...o, to, rare: to - o.lv - 1 }, price: 34 + 20 * (to - o.lv - 1) });
    }
    const pool = this.souvenirs(small ? 1 : 2, 'shop').offers;
    for (const id of pool) items.push({ k: 'relic', id, price: RELICS[id].tier ? 95 : 62 });
    // By the second world there is money for something from the top shelf.
    const top = st.world && !small ? this.souvenirs(1, 'top').offers[0] : '';
    if (top && RELICS[top].tier === 2) items.push({ k: 'relic', id: top, price: 150 });
    items.push({ k: 'people', n: 10, price: 28 });
    if (!small) items.push({ k: 'reroll', n: 2, price: 22 });
    if (!small && this.slots > 0) items.push({ k: 'lesson', price: 58 });
    for (const i of items) i.price = this.dear(i.price * d.range(0.9, 1.1));
    st.now = { k: 'shop', items, small: small ? 1 : 0 };
  }
  price(i) { return Math.max(1, Math.round(i.price * Math.max(0.3, 1 + this.s.shop))); }
  /** A card on the shelf, as it is by now: they may have learned something since it was put there. */
  card({ card }) {
    const { b } = this;
    const lv = (card.k === 'sp' ? b.sp.find((x) => x.id === card.id)?.lv : b.perks[card.id]) || 0;
    return { ...card, lv, to: Math.min(TOP, lv + card.to - card.lv) };
  }
  /** What keeps you from buying something, if anything does. */
  why(i) {
    const { b } = this;
    if (i.sold) return 'Sold';
    if (i.k === 'card') {
      const { k, lv } = this.card(i);
      if (!lv && k === 'sp' && b.sp.length >= this.slots) return 'No room for another specialist';
      if (!lv && k === 'perk' && Object.keys(b.perks).length >= perkRoom(b)) return 'No room for another perk';
      if (lv >= TOP) return 'Nothing left to learn';
    }
    if (i.k === 'people' && b.crew >= this.s.cap) return 'You have no room for them';
    if (i.k === 'lesson' && !this.teachable) return 'Nobody has anything left to learn';
    return b.cash < this.price(i) ? 'Not enough cash' : '';
  }
  buy(n) {
    const { st, b } = this;
    const i = st.now.items?.[n];
    if (!i || this.why(i)) return false;
    b.cash -= this.price(i);
    st.stats.spent += this.price(i);
    i.sold = 1;
    if (i.k === 'card') this.have(i.card = this.card(i));
    if (i.k === 'relic') this.keep(i.id);
    if (i.k === 'people') this.join(i.n);
    if (i.k === 'reroll') b.rerolls += i.n;
    if (i.k === 'lesson') { st.queue.unshift(st.now); st.now = { k: 'teach', n: 1, from: 'shop' }; }
    return true;
  }
  /** Leaves a shop, or a page that only had something to say. */
  leave() { if (['shop', 'told', 'got', 'spoils'].includes(this.st.now.k)) this.next(); }

  // ---- Events

  /** What keeps you from choosing something, if anything does. */
  cant(what) { return this.st.now.id === 'vending' && what === 'buy' && this.b.cash < this.dear(45) ? `You have $${this.b.cash}` : ''; }
  choose(what) {
    const { st } = this;
    if (st.now.k !== 'event' || this.cant(what)) return;
    const { id } = st.now;
    this.chips = 0;
    const told = STORIES[id][what]?.(this, this.d('event', what));
    if (!told) return;
    st.queue.unshift({ k: 'told', title: EVENTS[id].name, text: told + (this.chips ? ` Whoever there was no room for left you $${this.chips} for the road.` : '') });
    st.stats.told = [...(st.stats.told || []), id + '.' + what];
    this.next();
  }
  /** Gets money, or pays it as far as there is any, and says how much it was. */
  cash(n) {
    const { b, st } = this;
    const much = n < 0 ? Math.min(b.cash, this.dear(-n)) : this.dear(n);
    b.cash += n < 0 ? -much : much;
    if (n < 0) st.stats.spent += much;
    return much;
  }
  lend(id, n = 1) { // a perk, or money if there is no room for it
    const { b } = this;
    if (b.perks[id] >= TOP || (!b.perks[id] && Object.keys(b.perks).length >= perkRoom(b))) { this.cash(30); return false; }
    b.perks[id] = Math.min(TOP, (b.perks[id] || 0) + n);
    return true;
  }
  /** Two go in, one comes out. Every level is a card, and so is the last step: whatever is over five pays for that. */
  merge(one, two) {
    const { st, b } = this;
    if (st.now.k !== 'merge') return;
    if (!one) { st.queue.unshift({ k: 'told', title: 'Merge', text: 'You close the hatch again. The machine hums on, a little sadder.' }); this.next(); return; }
    const p = b.sp.find((m) => m.id === one), q = b.sp.find((m) => m.id === two);
    if (!p || !q || p === q) return;
    const last = p.lv + q.lv > TOP && !p.evo;
    p.lv = Math.min(TOP, p.lv + q.lv);
    if (last) { p.evo = 1; st.stats.evo++; }
    const forgot = b.duos.filter((d) => DUOS[d].of.includes(two));
    st.stats.gone.push('s.' + two, ...(q.evo ? ['l.' + two] : []), ...forgot.map((d) => 'd.' + d)); // the book remembers them
    b.sp = b.sp.filter((m) => m !== q);
    b.duos = b.duos.filter((d) => !forgot.includes(d));
    st.queue.unshift({ k: 'told', title: 'Merge', text: SPECIALISTS[one].name + ' comes out ' + (last ? 'as ' + mid(SPECIALISTS[one].evo.name) : 'at level ' + p.lv) + ', and slightly larger. Nobody asks about ' + mid(SPECIALISTS[two].name) + '.' });
    this.next();
  }
}

/** How many it was, in words: one of them, several (# is the number), or none after all. */
const few = (n, one, many, none = '') => (n > 1 ? many.replace('#', n) : n ? one : none);
/** What happens next, in the words of whoever was there. */
const learnt = (story, r, id) => `${story} ${PERKS[id].name} ${r.b.perks[id] > 1 ? `is now rank ${r.b.perks[id]}` : 'is yours'}. ${PERKS[id].says}`;
const STORIES = {
  pins: {
    left: (r, d) => pull(r, d.chance(0.5)),
    right: (r, d) => pull(r, d.chance(0.5)),
    leave: (r) => 'You leave him to it. He throws his slippers after you. There was $' + r.cash(12) + ' in one of them.',
  },
  skip: {
    tap: (r, d) => { if (d.chance(0.55)) { r.st.mods.skip = 1; return 'Got it. Exactly in the middle. The next ordinary road is skipped, and you get what was at the end of it.'; } const n = r.cash(-20); return 'You hit just next to it. A shop opens. ' + (n ? 'By the time you have found the way out, you have bought something for $' + n + '.' : 'You have no money, so for once they help you find the way out.'); },
    wait: (r) => 'The thirty seconds take a minute and a half. ' + r.some(7, (n) => few(n, 'Somebody else was waiting too, and comes along.', '# other people were waiting too, and come along.'), 'Other people were waiting too, but you have no room for them.'),
  },
  busstop: {
    invite: (r) => r.some(10, (n) => few(n, 'The first in the queue joins you. The others keep their places.', '# of them join you, in the order in which they were queueing.'), 'There is no room for even one of them. They nod, and keep queueing.'),
    bags: (r) => 'They trust you completely. The bags hold $' + r.cash(42) + ' and a lot of sandwiches.',
  },
  merge: {
    merge: (r) => { r.st.queue.unshift({ k: 'merge' }); return 'You open the hatch. It smells of hot plastic and optimism.'; },
    walk: (r) => { r.b.rerolls++; return 'You unplug it, to be safe. The plug was worth something: one more chance to swap your cards.'; },
  },
  vending: {
    buy: (r) => { r.cash(-45); r.st.queue.unshift(r.souvenirs(3, 'vending')); return 'It hums, thinks, and turns a spiral halfway. Then something falls after all.'; },
    kick: (r, d) => { if (d.chance(0.5)) { r.st.queue.unshift(r.souvenirs(1, 'kick')); return 'A good kick. Something drops out, and nobody saw you.'; } return 'It falls over' + few(-r.join(-6), ', on one of you.', '. On # of you.', ', and misses everybody.') + ' It had a sticker about that.'; },
    walk: () => 'You walk on. Behind you, something drops into the tray by itself. You don\u2019t look back.',
  },
  reviews: {
    read: (r) => { const n = -r.join(-4); r.st.queue.unshift({ k: 'deal', n: 1, rare: 1 }); return 'Most of it hurts, and some of it helps. ' + few(n, 'One of you agrees with the reviews, and leaves. ', '# people agree with the reviews and leave. ') + 'The rest of you have learned something.'; },
    burn: (r) => (r.lend('fire') ? learnt('It burns beautifully, and everybody learns something from it.', r, 'fire') : 'It burns beautifully. Under the ashes: $' + r.dear(30) + '.'),
  },
  wheel: {
    spin: (r, d) => d.pick([
      () => 'It slows down, creeps past the jackpot, and stops at \u201cfriends\u201d. ' + r.some(14, (n) => few(n, 'Just the one.', '# of them.'), 'You have no room for any more friends.'),
      () => 'It stops at \u201cmega cash\u201d. Which is $' + r.cash(65) + '.',
      () => { r.st.queue.unshift(r.souvenirs(2, 'wheel')); return 'It stops at \u201cmystery gift\u201d. There are two, and you may keep one.'; },
      () => { r.st.queue.unshift({ k: 'deal', n: 1, rare: 1 }); return 'It stops at \u201cbonus card\u201d.'; },
      () => { r.b.rerolls += 2; return 'It stops at \u201cspin again\u201d, but the wheel is stuck. You take the two spins along for later.'; },
      () => { r.b.cash++; return 'So close! It stops one notch before everything. You win $1.'; },
      () => 'It stops at \u201cx0\u201d. ' + few(-r.join(-5), 'One of you is not sure what that means, and leaves to be on the safe side.', '# people are not sure what that means, and leave to be on the safe side.', 'That can\u2019t be good, but nothing happens.'),
      () => { r.st.queue.unshift({ k: 'deal', n: 2 }); return 'Jackpot. The wheel seems more surprised than you are. Two cards.'; },
    ])(),
    walk: (r) => 'You come back tomorrow. It is still today. $' + r.cash(8) + ' lay on the ground, though.',
  },
  pro: {
    train: (r) => { const n = -r.join(-8); r.st.queue.unshift(r.teachable ? { k: 'teach', n: 2, from: 'pro' } : { k: 'deal', n: 1, rare: 1 }); return few(n, 'One of you goes and watches his videos. Nobody sees them again. ', '# people go and watch his videos. Nobody sees them again. ', 'There is nobody left to send, so he watches his own videos. ') + 'He is a very good teacher, though.'; },
    walk: (r) => { r.b.bans++; return 'You mute him. It feels wonderful. You can strike one more card off for the rest of the run.'; },
  },
  gate: {
    through: (r) => { r.st.mods.foes = 1.35; return (!r.b.crew ? 'It only does ordinary people, and you have none left.' : r.some(r.b.crew, (n) => few(n, 'One more of you walks out on the other side.', '# more of you walk out on the other side.'), 'There is no room for a second one of everybody, so they stay in the gate.')) + ' The small print says: \u201capplies to all participants\u201d. There will be a lot more zombies on the next road, too.'; },
    around: (r) => 'On the back of the gate, somebody has written down where the spare money is. $' + r.cash(24) + '.',
  },
  gym: {
    train: (r) => { r.st.queue.unshift(Object.values(r.b.perks).some((n) => n < TOP) ? { k: 'drill' } : { k: 'deal', n: 1 }); return 'Three sets of twelve, and a lot of water.'; },
    raid: (r) => 'Protein bars, mostly. Somebody pays you $' + r.cash(26) + ' for them' + r.some(5, (n) => few(n, ', and one member comes along for the cardio.', ', and # members come along for the cardio.'), '. The members would like to come along, but there is no room.'),
  },
  trial: {
    sign: (r) => { r.st.queue.unshift(r.souvenirs(3, 'trial')); if (r.b.cash >= r.dear(30)) return 'You get your souvenir. The paragraph under the thumb said the trial costs $' + r.cash(-60) + '.'; return 'You get your souvenir. The paragraph under the thumb was about ' + few(-r.join(-7), 'one of your people. They work', '# of your people. They work', 'your people, if you had any. They would work') + ' for him now.'; },
    read: (r) => { r.b.rerolls++; return 'It says exactly what you think it says. He leaves in a hurry, without his pen. One more chance to swap your cards.'; },
  },
  shelter: {
    stay: (r) => { const n = r.cash(-15); return 'Peaches, a real bed, and ' + (n ? 'a bill for $' + n : 'no bill, because they can see you are broke') + '. In the morning, ' + r.some(13, (k) => few(k, 'one of them comes along.', '# of them come along.'), 'some of them want to come along, but there is no room.'); },
    swap: (r) => { const n = -r.join(-4); r.st.queue.unshift(r.souvenirs(2, 'shelter')); return 'Your stories are better than theirs. ' + few(n, 'One of your people stays to hear the end. ', '# of your people stay to hear the end. ') + 'In return, you may pick something from the shelf.'; },
  },
  dog: {
    keep: (r) => {
      const { b } = r, m = b.sp.find((x) => x.id === 'dogwalker');
      if (m && m.lv < TOP) { m.lv++; return 'It gets along with the other dogs. The Dog Walker is now level ' + m.lv + '.'; }
      if (!m && b.sp.length < r.slots && !b.banned.includes('dogwalker')) { b.sp.push({ id: 'dogwalker', lv: 1, evo: 0 }); return 'After a kilometre, somebody comes running up behind you with a lead, out of breath. The Dog Walker joins you.'; }
      if (!b.relics.includes('kennel') && !r.rule.no?.includes('kennel')) { r.keep('kennel'); return 'It has brought its own treats. You get the Bag of Treats.'; }
      return r.some(8, (n) => few(n, 'It finds somebody hiding under a porch', 'It finds # people hiding under a porch'), 'It finds eight people hiding under a porch. There is no room for them') + ', and is very pleased with itself.';
    },
    owner: (r) => 'The owner is a zombie. You read the tag again, and think about that for a while. There was $' + r.cash(35) + ' in the collar.',
  },
  survey: {
    ten: (r) => { r.st.queue.unshift({ k: 'deal', n: 1 }); return '\u201cThank you! Your feedback has been ignored.\u201d The pen turns out to be useful, though. One card.'; },
    one: (r) => { r.b.rerolls++; r.b.bans++; return 'A manager calls. You are on hold for forty minutes, but in the end you get one more card swap, and may strike one more card off.'; },
  },
  tower: {
    climb: (r, d) => {
      const m = [...r.b.sp].filter((x) => x.lv < TOP).sort((a, b) => b.lv - a.lv)[0];
      if (!m) return 'Nobody up there has a bigger number than your people. They hand down $' + r.cash(40) + ' and ask you to leave.';
      if (d.chance(0.35 + m.lv * 0.12)) { m.lv++; return SPECIALISTS[m.id].name + ' eats every number on the way up, and comes down at level ' + m.lv + ' with $' + r.cash(20) + '.'; }
      return 'On the fourth floor, somebody has a slightly bigger number. ' + SPECIALISTS[m.id].name + ' gets away.' + few(-r.join(-5), ' One other doesn\u2019t.', ' # others don\u2019t.');
    },
    sell: (r) => 'Everybody wants to see somebody lose to a slightly bigger number. $' + r.cash(32) + '.',
  },
  petrol: {
    fill: (r) => (r.lend('blast') ? learnt('Every bottle, every flask, and one hot-water bottle.', r, 'blast') : 'Every bottle, every flask. Somebody down the road pays $' + r.dear(30) + ' for the lot.'),
    shop: (r) => { r.st.queue.unshift({ k: 'kiosk' }); return 'The till is on. The man behind it is asleep, or very relaxed.'; },
  },
  actor: {
    join: (r) => r.some(15, (n) => { r.cash(-10); return few(n, 'He comes along on his own, without his make-up artist. ', '# people come along: him, his make-up artist, and everybody who holds something. ') + 'Lunch is on you.'; }, 'There is no room for him, or for his make-up artist. He looks surprised. He is good at that.'),
    sign: (r) => 'He signs your sleeve. On the next corner, somebody offers you $' + r.cash(45) + ' for it.',
  },
  storm: {
    short: (r) => { r.st.queue.unshift({ k: 'ambush' }); return 'It really is shorter. There is also somebody waiting for you.'; },
    long: (r) => 'It is a very nice view. ' + r.some(8, (n) => few(n, 'Somebody who came for it comes along.', '# people who came for it come along.'), 'Other people came for it too, but you have no room for them.'),
  },
  ducks: {
    hook: (r, d) => {
      if (d.chance(0.5)) { r.st.queue.unshift(r.souvenirs(2, 'ducks')); return 'There is a small cross on the bottom of it. That is good, apparently. Two prizes, and you may keep one.'; }
      if (d.chance(0.6)) return 'It wears sunglasses. That is worth $' + r.cash(42) + ', and you get to keep the duck.';
      r.b.rerolls++;
      return 'Nothing on it at all. You point at the sign. He points at the duck. In the end he lets you have another go at something: one more chance to swap your cards.';
    },
    tip: (r) => { r.st.queue.unshift(r.souvenirs(3, 'ducks'), { k: 'ambush' }); return 'Forty ducks, forty prizes, and you may pick the best one. Then the man blinks.'; },
  },
  striker: {
    swing: (r, d) => {
      const [m] = [...r.b.sp].sort((a, b) => b.lv - a.lv), who = m ? SPECIALISTS[m.id].name : LEADERS[r.b.leader].name;
      if (d.chance(0.6)) { r.st.queue.unshift(r.teachable ? { k: 'teach', n: 1, from: 'striker' } : { k: 'deal', n: 1, rare: 1 }); return who + ' rings the bell. It rings for quite some time, and everybody has seen how it is done.'; }
      return who + ' gets as far as \u201cquite good\u201d. That is worth $' + r.cash(24) + ' and a small bear.';
    },
    lean: (r) => 'It was what kept the door of the booth shut. ' + r.some(9, (n) => few(n, 'Somebody has been waiting behind it, and comes along.', '# people have been waiting behind it, and come along.'), 'Nine people have been waiting behind it. They would like to come along, but there is no room.'),
  },
};
function pull(r, good) {
  if (good) return 'Coins. A great many coins, most of them chocolate. The rest is $' + r.cash(75) + '. He says he would have said that.';
  return 'Lava. ' + few(-r.join(-7), 'One of you was standing too close.', '# of you were standing too close.', 'Luckily, nobody was standing there.') + ' He says he would have told you, if you had asked nicely.';
}
