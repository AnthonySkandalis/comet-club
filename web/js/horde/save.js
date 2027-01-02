// What you keep when a run is over: tins, the hideout, what your leaders have learned, and everything you ever did.
// People play on more than one device, so nothing in here is ever overwritten. Every device counts for itself, the
// highest level of everything wins, and what is left in the tin is worked out from there. Merging twice does no harm.
import { SPECIALISTS, RELICS, LEADERS, HIDEOUT, THREATS, ZOMBIES, EVENTS, DUOS } from './data.js';
import { costOf, rankOf, statsOf, placeOf } from './rules.js';

export const FIRST = { leaders: ['sarge', 'nana', 'kiki'], sp: ['farmer', 'bouncer', 'birdwatcher', 'pitcher', 'chef', 'nurse', 'electrician', 'gamer', 'dogwalker'] };

/** T is { n: totals, best: records, seen(kind): how many different ones, ... } and get says how far along you are. */
const deed = (name, says, of, get, gives) => ({ name, says, of, get, gives });
export const DEEDS = {
  // People who want to come along
  docks: deed('End of the Cul-de-Sac', 'Get to the end of Sunny Acres.', 7, (T) => T.best.stops, { sp: 'icecream' }),
  elite: deed('Cutting Remarks', 'Beat three elites.', 3, (T) => T.n.elites, { sp: 'carpenter' }),
  boss: deed('Physical Education', 'Beat three bosses.', 3, (T) => T.n.bosses, { sp: 'coach' }),
  crowd: deed('Crowd Pleaser', 'Have 125 people with you at once.', 125, (T) => T.best.most, { sp: 'dj' }),
  kills1: deed('A Good Start', 'Kill 5,000 zombies.', 5000, (T) => T.n.kills, { sp: 'fireworks' }),
  spend: deed('Regular Customer', 'Spend $1,000 along the way.', 1000, (T) => T.n.spent, { sp: 'plumber' }),
  evo1: deed('The Last Step', 'Teach somebody their last step.', 1, (T) => T.n.evo, { sp: 'beekeeper' }),
  night: deed('Night Shift', 'Reach Mount Misery.', 15, (T) => T.best.stops, { sp: 'roadworker' }),
  level1: deed('Further Education', 'Reach level 40 in one run.', 40, (T) => T.best.level, { sp: 'lecturer' }),
  fair: deed('All the Fun of It', 'Go to the Funfair.', 1, (T) => T.has('g.3'), { sp: 'cannonball' }),
  show: deed('The Show Must Go On', 'Beat a boss of the Funfair.', 1, (T) => T.has('b.ringmaster') || T.has('b.bigwheel'), { sp: 'magician' }),
  stranger: deed('A Tall Dark Stranger', 'See twelve different events.', 12, (T) => T.seen('e'), { sp: 'fortune' }),
  // Leaders
  runs: deed('Work Experience', 'Finish three runs, however they end.', 3, (T) => T.n.runs, { leader: 'tim' }),
  roads1: deed('Stop, Look, Listen', 'Get through twelve roads in one run.', 12, (T) => T.best.roads, { leader: 'lolly' }),
  elites: deed('Stunt Double', 'Beat three elites in one run.', 3, (T) => T.best.elites, { leader: 'rocco' }),
  losses: deed('Can You Do Better?', 'Lose five runs.', 5, (T) => T.n.runs - T.n.wins, { leader: 'crook' }),
  rich: deed('Property', 'Hold $600 at once.', 600, (T) => T.best.held, { leader: 'baron' }),
  lost: deed('Staff Turnover', 'Lose 1,500 people.', 1500, (T) => T.n.lost, { leader: 'keith' }),
  win: deed('As Advertised', 'Win a run.', 1, (T) => T.n.wins, { leader: 'oops' }),
  // Things that turn up by the side of the road
  kills2: deed('Lawn Ornament', 'Kill 40,000 zombies.', 40000, (T) => T.n.kills, { relic: 'gnome' }),
  clean: deed('Say Cheese', 'Get through 25 roads without losing anybody.', 25, (T) => T.n.perfect, { relic: 'photo' }),
  evo2: deed('Full Marks', 'Teach four people their last step in one run.', 4, (T) => T.best.evo, { relic: 'mirror' }),
  rolls: deed('Any Other Cards?', 'Swap your cards 100 times.', 100, (T) => T.n.rolls, { relic: 'jackpot' }),
  level2: deed('Overqualified', 'Reach level 55 in one run.', 55, (T) => T.best.level, { relic: 'copier' }),
  bosses: deed('Management', 'Beat six different bosses.', 6, (T) => T.seen('b'), { relic: 'engine' }),
  roads2: deed('Long Service', 'Get through 100 roads.', 100, (T) => T.n.roads, { relic: 'goldwatch' }),
  duos1: deed('Better Together', 'Learn two duos in one run.', 2, (T) => T.best.duo, { relic: 'candle' }),
  alone: deed('It\u2019s Not Me, It\u2019s You', 'Get through a road with nobody left but your leader.', 1, (T) => T.best.alone, { relic: 'walkman' }),
  relics1: deed('Car Boot Sale', 'Pick up 25 different souvenirs.', 25, (T) => T.seen('r'), { relic: 'contract' }),
  // And tins
  road: deed('First Steps', 'Get through a road.', 1, (T) => T.n.roads, { tins: 20 }),
  pets: deed('Animal Lover', 'Have dogs, drones and bees in the same crew.', 1, (T) => T.best.pets, { tins: 100 }),
  zombies: deed('Know Your Neighbours', 'Meet every kind of zombie.', Object.keys(ZOMBIES).length, (T) => T.seen('z'), { tins: 150 }),
  events: deed('People Person', 'See every event.', Object.keys(EVENTS).length, (T) => T.seen('e'), { tins: 200 }),
  wins2: deed('Repeat Business', 'Win five runs.', 5, (T) => T.n.wins, { tins: 200 }),
  wins3: deed('Season Ticket', 'Win 25 runs.', 25, (T) => T.n.wins, { tins: 800 }),
  cast1: deed('Rotating Management', 'Win with three different leaders.', 3, (T) => T.seen('w'), { tins: 200 }),
  cast2: deed('Everybody\u2019s Turn', 'Win with every leader.', Object.keys(LEADERS).length, (T) => T.seen('w'), { tins: 1500 }),
  pistols: deed('Purist', 'Win a run with pistols.', 1, (T) => T.best.pistols, { tins: 400 }),
  hand: deed('Yes, I Can', 'Beat the Hand.', 1, (T) => T.has('b.hand'), { tins: 400 }),
  threat1: deed('Medium', 'Win at threat level 3.', 4, (T) => T.best.threat, { tins: 200 }),
  threat2: deed('Hot', 'Win at threat level 7.', 8, (T) => T.best.threat, { tins: 500 }),
  threat3: deed('Phone the Fire Brigade', 'Win at threat level 11.', 12, (T) => T.best.threat, { tins: 900 }),
  threat4: deed('99% Can\u2019t Do This', 'Win at threat level 15.', 16, (T) => T.best.threat, { tins: 2000 }),
  far1: deed('Just One More', 'Get to stop 30 in one run.', 30, (T) => T.best.stops, { tins: 250 }),
  far2: deed('Where Does It End?', 'Get to stop 45 in one run.', 45, (T) => T.best.stops, { tins: 700 }),
  kills3: deed('Pest Control', 'Kill 100,000 zombies.', 100000, (T) => T.n.kills, { tins: 400 }),
  kills4: deed('It Was You', 'Kill 500,000 zombies.', 500000, (T) => T.n.kills, { tins: 1500 }),
  evos: deed('Staff Development', 'See every last step.', Object.keys(SPECIALISTS).length, (T) => T.seen('l'), { tins: 600 }),
  duos2: deed('Office Romance', 'Learn every duo.', Object.keys(DUOS).length, (T) => T.seen('d'), { tins: 800 }),
  relics2: deed('Hoarder', 'Pick up every souvenir.', Object.keys(RELICS).length, (T) => T.seen('r'), { tins: 1000 }),
  daily1: deed('Morning Person', 'Play the daily road five times.', 5, (T) => T.n.daily, { tins: 100 }),
  daily2: deed('Creature of Habit', 'Play the daily road 40 times.', 40, (T) => T.n.daily, { tins: 700 }),
  week1: deed('House Rules', 'Take the road of the week five times.', 5, (T) => T.n.week, { tins: 100 }),
  week2: deed('Nothing Surprises You', 'Take the road of the week 40 times.', 40, (T) => T.n.week, { tins: 600 }),
  rank1: deed('Promotion', 'Get a leader to rank five.', 5, (T) => T.rank, { tins: 200 }),
  rank2: deed('Golden Handshake', 'Get a leader to rank ten.', 10, (T) => T.rank, { tins: 800 }),
  home: deed('Home Improvement', 'Finish something in the hideout.', 1, (T) => T.done, { tins: 150 }),
  parts: deed('Some Assembly Required', 'Have six parts on your gun at once.', 6, (T) => T.best.parts, { tins: 150 }),
  club1: deed('Many Hands', 'Be in a club when it beats its boss.', 1, (T) => T.club, { tins: 100 }),
  club2: deed('Management Consultants', 'Beat the boss of your club ten times.', 10, (T) => T.club, { tins: 600 }),
};
const locked = { sp: new Set(), leader: new Set(), relic: new Set() };
for (const d of Object.values(DEEDS)) for (const k in locked) if (d.gives[k]) locked[k].add(d.gives[k]);
/** Which deed brings somebody or something in. */
export const keyTo = (kind, id) => Object.keys(DEEDS).find((d) => DEEDS[d].gives[kind] === id);

// ---- The save itself

export const fresh = (dev) => ({ v: 1, dev, by: { [dev]: { tins: 0, lead: {}, n: {} } }, up: {}, deeds: {}, seen: {}, best: {}, got: {} });
const most = (a = {}, b = {}) => { const o = { ...a }; for (const k in b) if (b[k] > 0) o[k] = Math.max(o[k] || 0, b[k]); return o; };
/** Two saves become one. The order doesn't matter, and neither does doing it again. */
export function merge(a, b) {
  if (!b?.by) return a;
  const by = {};
  for (const dev of new Set([...Object.keys(a.by), ...Object.keys(b.by)])) {
    const p = a.by[dev] || {}, q = b.by[dev] || {};
    by[dev] = { tins: Math.max(p.tins || 0, q.tins || 0), lead: most(p.lead, q.lead), n: most(p.n, q.n) };
  }
  return { v: 1, dev: a.dev, by, up: most(a.up, b.up), deeds: most(a.deeds, b.deeds), seen: most(a.seen, b.seen), best: most(a.best, b.best), got: most(a.got, b.got) };
}
/** What comes from somebody else's computer is only believed if it looks like a save. */
export function tidy(m) {
  const isId = (s) => /^[a-z0-9.]{1,24}$/i.test(s);
  const nums = (o, top = 1e9) => { const r = {}; let n = 0; for (const k in o || {}) if (isId(k) && Number.isFinite(o[k]) && o[k] > 0 && n++ < 240) r[k] = Math.min(top, Math.floor(o[k])); return r; };
  if (!m || typeof m !== 'object' || typeof m.by !== 'object' || !m.by) return null;
  const by = {};
  for (const dev of Object.keys(m.by).filter(isId).slice(0, 120)) { const d = m.by[dev] || {}; by[dev] = { tins: Math.min(1e7, Math.max(0, Math.floor(Number(d.tins) || 0))), lead: nums(d.lead), n: nums(d.n) }; }
  const up = {};
  for (const k in m.up || {}) if (Object.hasOwn(HIDEOUT, k) && m.up[k] >= 1) up[k] = Math.min(HIDEOUT[k].top, Math.floor(m.up[k]));
  const deeds = {};
  for (const k in m.deeds || {}) if (Object.hasOwn(DEEDS, k)) deeds[k] = 1;
  return { v: 1, dev: isId(String(m.dev)) ? String(m.dev) : 'x', by, up, deeds, seen: nums(m.seen, 1), best: nums(m.best), got: nums(m.got, 5000) };
}

const sum = (m, get) => Object.values(m.by).reduce((n, d) => n + (get(d) || 0), 0);
export const pointsOf = (m, leader) => sum(m, (d) => d.lead?.[leader]);
export const rankFor = (m, leader) => Math.max(1, rankOf(pointsOf(m, leader)));
function balance(m) {
  let n = sum(m, (d) => d.tins);
  for (const id in m.deeds) n += DEEDS[id]?.gives.tins || 0;
  for (const k in m.got) n += m.got[k]; // what the clubhouse gave you: the same everywhere, so it can't count twice
  for (const id in m.up) for (let l = 0; l < m.up[id]; l++) n -= costOf(id, l);
  return n;
}
export const tinsOf = (m) => Math.max(0, balance(m));
/** Two devices that couldn't hear each other may have spent the same tins. Nothing gets torn down for it. */
export const owedOf = (m) => Math.max(0, -balance(m));
/** Everything a deed might want to know. */
export function tale(m) {
  const n = new Proxy({}, { get: (_, k) => sum(m, (d) => d.n?.[k]) });
  const best = new Proxy({}, { get: (_, k) => m.best[k] || 0 });
  const kinds = {};
  for (const k in m.seen) { const [c] = k.split('.'); kinds[c] = (kinds[c] || 0) + 1; }
  return {
    n, best, seen: (c) => kinds[c] || 0, has: (k) => (m.seen[k] ? 1 : 0), rank: Math.max(...Object.keys(LEADERS).map((l) => rankFor(m, l))),
    done: Object.keys(m.up).filter((id) => HIDEOUT[id].top > 1 && m.up[id] >= HIDEOUT[id].top).length, club: Object.keys(m.got || {}).length,
  };
}
/** Who and what can turn up in a run. */
export function openTo(m) {
  const got = (kind) => (id) => !locked[kind].has(id) || m.deeds[keyTo(kind, id)];
  return { leaders: Object.keys(LEADERS).filter(got('leader')), sp: Object.keys(SPECIALISTS).filter(got('sp')), relics: Object.keys(RELICS).filter(got('relic')) };
}
/** The highest threat level you may play at. Win at one to get to the next. */
export const threatOpen = (m) => Math.min(THREATS.length, m.best.threat || 0);

/** Spends tins on something in the hideout. Says whether that worked. */
export function build(m, id) {
  const l = m.up[id] || 0;
  if (l >= HIDEOUT[id].top || tinsOf(m) < costOf(id, l)) return false;
  m.up[id] = l + 1;
  return true;
}
/** Gives whatever has been earned by now, and says what that was. */
export function reward(m) {
  const news = [];
  const T = tale(m);
  for (const id in DEEDS) if (!m.deeds[id] && DEEDS[id].get(T) >= DEEDS[id].of) { m.deeds[id] = 1; news.push(id); }
  return news;
}

/** Turning round before the end of the first road is worth nothing, or it would be a job. */
const turned = (st) => Boolean(st.quit && !st.stats.roads);
/** What a run is worth in tins, line by line. */
export function payOf(st) {
  const s = st.stats, lines = [];
  if (turned(st)) return { lines, n: 0 };
  const walked = Math.round(s.roads * 8 + s.worth * 0.012);
  lines.push(s.roads ? ['roads', s.roads, walked] : ['half', 0, Math.max(5, walked)]);
  if (s.elites) lines.push(['elites', s.elites, s.elites * 14]);
  if (s.bosses) lines.push(['bosses', s.bosses, s.bosses * 40 + 15 * Math.max(0, s.bosses - 1)]);
  if (s.wins) lines.push(['win', 1, 120]);
  let n = lines.reduce((a, l) => a + l[2], 0);
  if (st.threat) { const x = Math.round(n * 0.1 * st.threat); lines.push(['threat', st.threat, x]); n += x; }
  const more = Math.round(n * statsOf(st.b).tins);
  if (more) { lines.push(['more', 0, more]); n += more; }
  return { lines, n };
}
export const pointsFor = (st) => (turned(st) ? 0 : Math.round((st.stats.roads * 20 + st.stats.elites * 15 + st.stats.bosses * 110 + (st.stats.wins ? 350 : 0) + 20) * (1 + 0.08 * st.threat)));

/** A run goes into the books. Returns what came of it. */
export function settle(m, st) {
  const mine = (m.by[m.dev] ||= { tins: 0, lead: {}, n: {} });
  const { stats: s, b } = st;
  const pay = payOf(st), points = pointsFor(st), fair = st.mode !== 'free';
  const before = rankFor(m, b.leader);
  if (turned(st)) return { pay, points, before, after: before, deeds: [] };
  mine.tins += pay.n;
  mine.lead[b.leader] = (mine.lead[b.leader] || 0) + points;
  const add = { runs: 1, wins: s.wins, kills: s.kills, roads: s.roads, elites: s.elites, bosses: s.bosses, lost: s.lost, joined: s.joined, cash: s.cash, spent: s.spent, perfect: s.perfect, evo: s.evo, duo: s.duo, rolls: s.swaps, secs: Math.round(s.ticks / 60), tins: pay.n, daily: st.mode === 'daily' ? 1 : 0, codes: st.mode === 'code' ? 1 : 0, week: st.week ? 1 : 0 };
  for (const k in add) if (add[k]) mine.n[k] = (mine.n[k] || 0) + Math.round(add[k]);
  const stops = st.been.length;
  const pets = ['gamer', 'dogwalker', 'beekeeper'].every((id) => b.sp.some((x) => x.id === id));
  // The road of the day has shorter worlds and gets steep sooner, so how far you got there doesn't count for this. And with
  // the odd rules of the road of the week, nothing does.
  m.best = most(m.best, st.week ? { week: st.score } : {
    most: s.most, level: s.level, held: s.held || 0, elites: s.elites, evo: s.evo, duo: s.duo, alone: s.alone || 0, pets: pets ? 1 : 0, roads: s.roads, parts: b.parts?.length || 0,
    ...(st.mode === 'daily' ? { daily: st.score } : { stops, score: st.score }), ...(s.wins && !fair ? { threat: st.threat + 1 } : {}), ...(s.wins && b.gun === 'pistol' ? { pistols: 1 } : {}),
  });
  const see = (k) => { m.seen[k] = 1; };
  for (const z in s.seen) see('z.' + z);
  for (const r of b.relics) see('r.' + r);
  for (const p of b.parts || []) see('p.' + p);
  for (const x of b.sp) { see('s.' + x.id); if (x.evo) see('l.' + x.id); }
  for (const d of b.duos) see('d.' + d);
  for (const k of s.gone || []) see(k); // whoever went into the machine
  for (const x of s.slain) see('b.' + x);
  for (const t of st.told || []) see('e.' + t);
  for (const [world] of st.been) see('g.' + placeOf(st, world));
  if (s.wins) see('w.' + b.leader);
  if (s.wins && !fair) m.best['w.' + b.leader] = Math.max(m.best['w.' + b.leader] || 0, st.threat + 1);
  const deeds = reward(m);
  return { pay, points, before, after: rankFor(m, b.leader), deeds };
}
