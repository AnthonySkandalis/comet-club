// Runs the API against a real Postgres. Set TEST_DATABASE_URL to a throwaway database: it gets wiped.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { createApp } from '../worker/src/app.js';
import { b64u, unb64u } from '../worker/src/push.js';
import { courseFor, playHole, addDays } from '../web/js/engine.js';
import { recipeFor } from '../web/js/generate.js';
import { EGGS } from '../web/js/eggs.js';
import { roomFor, roomOfDay, solve } from '../web/js/room-engine.js';
import { wordsFor, wordsOfDay } from '../web/js/word-engine.js';
import { outcome, tableOfDay } from '../web/js/once-engine.js';
import { dealt, worth } from '../web/js/bump-engine.js';
import { assemble, benchOfDay, rideOut, solid } from '../web/js/machine-engine.js';
import * as N from '../web/js/nine-engine.js';
import { nineFor, pretend } from '../web/js/nine-make.js';
import * as Save from '../web/js/horde/save.js';
import { leaderOf } from '../web/js/horde/rules.js';
import { LEADERS, BOSSES, RULES, mid } from '../web/js/horde/data.js';
import { bossOf, clubHealth, clubTins, ruleOf } from '../web/js/horde/week.js';
import { bank, ace, flop, rng } from './helpers.mjs';

const rooms = JSON.parse(readFileSync(new URL('../web/rooms.json', import.meta.url)));
const words = JSON.parse(readFileSync(new URL('../web/words.json', import.meta.url)));
const nines = JSON.parse(readFileSync(new URL('../web/nines.json', import.meta.url)));
const doodles = JSON.parse(readFileSync(new URL('../worker/src/doodles.json', import.meta.url)));
const url = process.env.TEST_DATABASE_URL;
const opts = { skip: url ? false : 'TEST_DATABASE_URL is not set' };
const { subtle } = globalThis.crypto;
let pool; let app; let clock = new Date('2026-12-23T12:00:00Z');
let sent = []; let pushStatus = () => 201;
let background = [];

const sql = async (s, ...v) => (await pool.query(s.reduce((q, part, i) => q + (i ? '$' + i : '') + part, ''), v)).rows;
async function call(method, path, body, token) {
  const res = await app.handle(new Request('https://api.test/api/' + path, {
    method, body: body && JSON.stringify(body), headers: token ? { Authorization: `Bearer ${token}` } : {},
  }), (p) => background.push(p));
  await Promise.all(background.splice(0));
  return { status: res.status, ...(res.status === 204 ? {} : await res.json()) };
}
const join = async (name, code, extra = {}) => { const r = await call('POST', 'join', { name, tz: 'Europe/London', ...(code ? { code } : { clubName: 'Testers' }), ...extra }); assert.equal(r.status, 200, r.error); return r; };

/** A pretend phone: real keys, and it can read what we send it. */
async function phone(path = Math.random().toString(36)) {
  const keys = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const raw = new Uint8Array(await subtle.exportKey('raw', keys.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  const endpoint = `https://web.push.apple.com/${path}`;
  const hk = async (salt, ikm, info, n) => new Uint8Array(await subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
  const te = new TextEncoder();
  return {
    endpoint, subscription: { endpoint, keys: { p256dh: b64u(raw), auth: b64u(auth) } },
    async inbox() {
      const out = [];
      for (const m of sent.filter((x) => x.url === endpoint)) {
        const b = m.body; const salt = b.slice(0, 16); const peer = b.slice(21, 21 + b[20]);
        const pub = await subtle.importKey('raw', peer, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
        const secret = new Uint8Array(await subtle.deriveBits({ name: 'ECDH', public: pub }, keys.privateKey, 256));
        const ikm = await hk(auth, secret, new Uint8Array([...te.encode('WebPush: info\0'), ...raw, ...peer]), 32);
        const key = await subtle.importKey('raw', await hk(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']);
        const plain = new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: await hk(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12) }, key, b.slice(21 + b[20])));
        assert.equal(plain.at(-1), 2);
        out.push(JSON.parse(new TextDecoder().decode(plain.slice(0, -1))));
      }
      return out;
    },
  };
}

before(async () => {
  if (!url) return;
  pool = new pg.Pool({ connectionString: url });
  await pool.query('drop schema public cascade; create schema public');
  const schema = readFileSync(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  await pool.query(schema); // must be safe to run on every deploy
  app = createApp({ sql, bank, rooms, words, nines, siteUrl: 'https://game.test/', now: () => clock,
    fetcher: async (u, init) => { sent.push({ url: u, headers: init.headers, body: new Uint8Array(init.body) }); return new Response(null, { status: pushStatus(u) }); } });
});
after(() => pool?.end());

const DAY = '2026-12-23';
const course = courseFor(bank, DAY);
const good = course.map((l) => ace(l).shots);
const awful = course.map(flop);

test('joining, clubs and moving to another device', opts, async () => {
  assert.equal((await call('POST', 'join', { name: '   ', clubName: 'x' })).status, 400);
  assert.equal((await call('POST', 'join', { name: 'Al', code: 'NOPE22' })).status, 404);
  const a = await join('  Ann\u202e <b>  ', null, { tz: 'Not/AZone' });
  assert.equal(a.me.name, 'Ann <b>');
  assert.equal((await sql`select tz from players where id = ${a.me.id}`)[0].tz, 'UTC');
  const b = await join('Bo', a.me.club.code.toLowerCase());
  assert.deepEqual(b.me.club, a.me.club);
  const seen = await call('GET', `clubs/${a.me.club.code}`);
  assert.equal(seen.members, 2);
  assert.deepEqual([...seen.colors].sort(), [...new Set([a.me.color, b.me.color])].sort(), 'so that a newcomer can start with a free one');
  assert.equal((await call('GET', 'me')).status, 401);
  assert.equal((await call('GET', 'me', null, 'x'.repeat(43))).status, 401);

  const { code } = await call('POST', 'link', null, a.token);
  const phoneApp = await call('POST', 'link/claim', { code });
  assert.equal((await call('GET', 'me', null, phoneApp.token)).me.id, a.me.id);
  assert.equal((await call('POST', 'link/claim', { code })).status, 404, 'codes work once');
  assert.equal((await call('GET', 'me', null, a.token)).status, 200, 'the first device stays signed in');
});

test('a recovery code gets you back in, as often as you like, until you make a new one', opts, async () => {
  const a = await join('Forgetful'), claim = (code) => call('POST', 'link/claim', { code });
  assert.equal((await call('GET', 'recovery')).status, 401);
  assert.equal((await call('GET', 'recovery', null, a.token)).mark, null, 'nobody has one until they ask');
  const one = await call('POST', 'recovery', null, a.token);
  assert.match(one.code, /^[A-HJKMNP-Z2-9]{12}$/, 'nothing that looks like something else on paper');
  assert.equal((await call('GET', 'recovery', null, a.token)).mark, one.mark);
  assert.ok(!JSON.stringify(await sql`select * from recovery_codes`).includes(one.code), 'only a hash is kept');
  for (const typed of [one.code, ` ${one.code.toLowerCase().match(/.{4}/g).join(' - ')}`]) {
    const back = await claim(typed);
    assert.equal(back.mark, one.mark);
    assert.equal((await call('GET', 'me', null, back.token)).me.id, a.me.id);
  }
  const two = await call('POST', 'recovery', null, a.token);
  assert.notEqual(two.mark, one.mark);
  assert.equal((await claim(one.code)).status, 404, 'the old one has stopped working');
  assert.equal((await call('GET', 'me', null, (await claim(two.code)).token)).me.id, a.me.id);
  for (const code of ['A'.repeat(12), `${two.code}A`, two.code.slice(0, 11), '', null, { a: 1 }, 12]) assert.equal((await claim(code)).status, 404);
});

test('scores are recomputed, hidden until you finish, and final', opts, async () => {
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const outsider = await join('Zed');
  assert.equal((await call('POST', `day/${DAY}`, { shots: [[[0, -900]], [], []] }, a.token)).status, 400);
  assert.equal((await call('POST', 'day/2026-12-10', { shots: good }, a.token)).status, 400);
  const r = await call('POST', `day/${DAY}`, { shots: good, score: -50 }, a.token);
  const expected = good.map((s, i) => playHole(course[i], s));
  assert.deepEqual([r.saved, r.score, r.ticks], [true, expected.reduce((n, x) => n + x.score, 0), expected.reduce((n, x) => n + x.ticks, 0)]);
  assert.equal((await call('POST', `day/${DAY}`, { shots: awful }, a.token)).saved, false);

  const before = await call('GET', `day/${DAY}`, null, b.token);
  assert.equal(before.open, false);
  assert.ok(!JSON.stringify(before).includes('shots') && !JSON.stringify(before).includes('score'));
  assert.equal(before.players.find((p) => p.name === 'Ann').done, true);
  await call('POST', `day/${DAY}`, { shots: awful }, b.token);
  const seen = await call('GET', `day/${DAY}`, null, b.token);
  assert.deepEqual(seen.players.map((p) => [p.name, p.score]), [['Ann', r.score], ['Bo', 33]]);
  assert.deepEqual(seen.players[0].shots, good);
  assert.equal((await call('GET', `day/${DAY}`, null, outsider.token)).players.length, 1);

  await sql`insert into rounds (player_id, day, score, ticks, holes, shots) values (${a.me.id}, '2026-12-22', 9, 9, '[]', '[]'), (${b.me.id}, '2026-12-22', 5, 9, '[]', '[]'), (${a.me.id}, '2026-12-21', 5, 9, '[]', '[]')`;
  const t = await call('GET', `table?today=${DAY}`, null, a.token);
  assert.equal(t.monday, '2026-12-21');
  assert.deepEqual(t.players.map((p) => [p.name, p.points, p.played, p.wins, p.streak]), [['Ann', 13, 3, 2, 3], ['Bo', 8, 2, 1, 2]]);
});

test('notifications reach the right people and nobody else', opts, async () => {
  sent = [];
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const c = await join('Cy', a.me.club.code); const z = await join('Zed');
  const [pa, pb, pc, pz] = await Promise.all([phone(), phone(), phone(), phone()]);
  assert.equal((await call('POST', 'push', { subscription: { ...pa.subscription, endpoint: 'https://169.254.169.254/x' } }, a.token)).status, 400);
  assert.equal((await call('POST', 'push', { subscription: { ...pa.subscription, endpoint: 'https://evilpush.apple.com.test/x' } }, a.token)).status, 400);
  await call('POST', 'push', { subscription: pa.subscription, test: true }, a.token);
  assert.equal((await pa.inbox())[0].title, "You're on the list");
  for (const [p, d] of [[b, pb], [c, pc], [z, pz]]) await call('POST', 'push', { subscription: d.subscription }, p.token);

  // The signature has to verify with the public key the browser was given.
  const { vapid } = await call('GET', 'me', null, a.token);
  const [, jwt, k] = /^vapid t=(.+), k=(.+)$/.exec(sent[0].headers.Authorization);
  assert.equal(k, vapid);
  const [head, claims, sig] = jwt.split('.');
  const pub = await subtle.importKey('raw', unb64u(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, unb64u(sig), new TextEncoder().encode(`${head}.${claims}`)));
  assert.equal(JSON.parse(atob(claims.replace(/-/g, '+').replace(/_/g, '/'))).aud, 'https://web.push.apple.com');

  sent = [];
  await call('POST', `day/${DAY}`, { shots: awful }, b.token);
  assert.match((await pa.inbox())[0].title, /Bo is first/);
  assert.equal((await pc.inbox()).length, 1);
  assert.equal((await pb.inbox()).length + (await pz.inbox()).length, 0);

  sent = [];
  await call('POST', `day/${DAY}`, { shots: good }, a.token);
  assert.deepEqual((await pb.inbox()).map((m) => [m.title, m.url]), [['Ann just beat you', 'https://game.test/#race']]);
  assert.equal((await pc.inbox()).length, 0, 'only the first finisher pings people who have not played');

  sent = [];
  assert.equal((await call('POST', `nudge/${c.me.id}`, { day: DAY }, a.token)).sent, true);
  assert.equal((await call('POST', `nudge/${c.me.id}`, { day: DAY }, a.token)).sent, false, 'once a day');
  assert.equal((await call('POST', `nudge/${b.me.id}`, { day: DAY }, a.token)).sent, false, 'already played');
  assert.equal((await call('POST', `nudge/${z.me.id}`, { day: DAY }, a.token)).sent, false, 'other clubs');
  assert.equal((await pc.inbox()).length, 1);

  await call('POST', 'me', { notifyClub: false }, c.token);
  sent = [];
  await call('POST', `nudge/${c.me.id}`, { day: DAY }, b.token);
  assert.equal(sent.length, 0, 'switched off means off');

  // Phones that uninstalled the app get forgotten.
  pushStatus = () => 410;
  await call('POST', 'push', { subscription: pa.subscription, test: true }, a.token);
  pushStatus = () => 201;
  assert.equal((await sql`select 1 from push_subs where endpoint = ${pa.endpoint}`).length, 0);
});

test('reminders follow each player’s own clock, once', opts, async () => {
  await sql`delete from push_subs`;
  const ny = await join('Nia', null, { tz: 'America/New_York' }); const tk = await join('Taro', null, { tz: 'Asia/Tokyo' });
  const [pn, pt] = [await phone(), await phone()];
  await call('POST', 'push', { subscription: pn.subscription }, ny.token);
  await call('POST', 'push', { subscription: pt.subscription }, tk.token);
  const at = async (t) => { clock = new Date(t); sent = []; await app.cron(); return [(await pn.inbox()).map((m) => m.title), (await pt.inbox()).map((m) => m.title)]; };
  assert.deepEqual(await at('2026-12-23T13:50:00Z'), [[], []]);
  assert.deepEqual(await at('2026-12-23T14:00:00Z'), [["Today's games are open"], []]);
  assert.deepEqual(await at('2026-12-23T14:10:00Z'), [[], []]);
  assert.deepEqual(await at('2026-12-24T00:00:00Z'), [[], ["Today's games are open"]]);
  await sql`insert into rounds (player_id, day, score, ticks, holes, shots) values (${ny.me.id}, '2026-12-23', 9, 9, '[]', '[]'), (${ny.me.id}, '2026-12-22', 5, 9, '[]', '[]')`;
  assert.deepEqual(await at('2026-12-25T00:10:00Z'), [['Your 2-day streak ends tonight'], ["Today's games are open"]]);
  assert.deepEqual(await at('2026-12-25T00:20:00Z'), [[], []]);
  await sql`insert into rounds (player_id, day, score, ticks, holes, shots) values (${ny.me.id}, '2026-12-25', 9, 9, '[]', '[]')`;
  assert.deepEqual((await at('2026-12-25T14:10:00Z'))[0], [], 'no reminder once you have played');
  clock = new Date('2026-12-23T12:00:00Z');
});

test('built holes: prove it, publish it, lose the record', opts, async () => {
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const z = await join('Zed');
  const [pa, pb] = [await phone(), await phone()];
  await call('POST', 'push', { subscription: pa.subscription }, a.token);
  await call('POST', 'push', { subscription: pb.subscription }, b.token);
  const { name: _n, par: _p, ...level } = bank[4];
  const best = ace(level, 3);
  const slow = [flop(level)[0], ...best.shots]; // may not hole out if moons moved, so check
  const start = playHole(level, slow)?.holed ? slow : best.shots;
  assert.equal((await call('POST', 'holes', { name: 'Nope', level, shots: flop(level) }, a.token)).status, 400);
  sent = [];
  const { id } = await call('POST', 'holes', { name: 'Death Spiral', level: { ...level, junk: 1 }, shots: start }, a.token);
  assert.equal((await pb.inbox())[0].url, `https://game.test/#hole/${id}`);
  assert.equal((await pa.inbox()).length, 0);
  const closed = await call('GET', `holes/${id}`, null, b.token);
  assert.equal(closed.open, false);
  assert.equal(closed.runs[0].shots, undefined);
  assert.equal(closed.hole.level.junk, undefined);
  assert.equal((await call('GET', `holes/${id}`, null, z.token)).status, 404);
  assert.equal((await call('POST', `holes/${id}`, { shots: best.shots }, z.token)).status, 404);
  assert.equal((await call('POST', `holes/${id}`, { shots: flop(level) }, b.token)).record, false);
  sent = [];
  let fast = best;
  for (let s = 4; s < 60 && !(fast.score < playHole(level, start).score || (fast.score === playHole(level, start).score && fast.ticks < playHole(level, start).ticks)); s++) fast = ace(level, s);
  assert.equal((await call('POST', `holes/${id}`, { shots: fast.shots }, b.token)).record, true);
  assert.equal((await pa.inbox())[0].title, 'Bo took your record');
  assert.equal((await call('POST', `holes/${id}`, { shots: flop(level) }, b.token)).improved, false, 'a worse run never replaces a better one');
  const list = await call('GET', 'holes', null, b.token);
  assert.deepEqual([list.holes[0].best_name, list.holes[0].mine, list.holes[0].runs], ['Bo', fast.score, 2]);
  assert.equal((await call('DELETE', `holes/${id}`, null, b.token)).status, 404);
  assert.equal((await call('DELETE', `holes/${id}`, null, a.token)).status, 200);
});

test('free play codes have leaderboards that cannot be fooled', opts, async () => {
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const z = await join('Zed');
  const pa = await phone();
  await call('POST', 'push', { subscription: pa.subscription }, a.token);
  const code = 'EASY-BOARD';
  const { level, draw } = recipeFor(code);
  const runs = [3, 4, 5, 6, 7, 8].map((s) => ace(level, s)).sort((x, y) => x.score - y.score || x.ticks - y.ticks);
  const [fast, slow] = [runs[0], runs.at(-1)];
  assert.notDeepEqual(fast, slow);
  assert.equal((await call('POST', `codes/${code}`, { shots: slow.shots, draw: draw + 1, star: level.star }, a.token)).status, 400, 'wrong layout');
  assert.equal((await call('POST', `codes/${code}`, { shots: slow.shots, star: level.star }, a.token)).status, 400, 'no layout');
  assert.equal((await call('POST', `codes/${code}`, { shots: flop(level), draw, star: level.star }, a.token)).status, 400, 'never holed');
  assert.equal((await call('POST', 'codes/easy-board', { shots: slow.shots, draw, star: level.star }, a.token)).status, 404, 'only full codes');
  const first = await call('POST', `codes/${code}`, { shots: slow.shots, draw, star: level.star }, a.token);
  assert.deepEqual([first.score, first.place, first.of], [slow.score, 1, 1]);
  const peek = await call('GET', `codes/${code}`, null, b.token);
  assert.deepEqual([peek.open, peek.runs.length, peek.runs[0].shots], [false, 1, undefined]);
  // A later player cannot swap in a friendlier hole: the kept one is used.
  sent = [];
  const second = await call('POST', `codes/${code}`, { shots: fast.shots, draw: 5, star: [1, 1] }, b.token);
  assert.deepEqual([second.score, second.place, second.of], [fast.score, 1, 2]);
  assert.deepEqual((await pa.inbox()).map((m) => [m.title, m.url]), [['Bo took your record', `https://game.test/#code/${code}`]]);
  assert.equal((await call('POST', `codes/${code}`, { shots: slow.shots }, b.token)).improved, false);
  await call('POST', `codes/${code}`, { shots: fast.shots }, z.token);
  assert.deepEqual((await call('GET', `codes/${code}`, null, a.token)).runs.map((r) => [r.name, r.place]), [['Bo', 1], ['Ann', 2]]);
  const all = await call('GET', `codes/${code}?scope=all`, null, a.token);
  assert.deepEqual(all.runs.map((r) => [r.name, r.place]), [['Bo', 1], ['Zed', 1], ['Ann', 3]]);
  assert.deepEqual(all.runs[0].shots, fast.shots);

  const egg = await call('POST', 'codes/SECRET-GOLF', { shots: ace(EGGS.GOLF).shots }, a.token);
  assert.equal(egg.place, 1);
  const greek = encodeURIComponent('EASY-ΓΕΙΑ'); const g = recipeFor('EASY-ΓΕΙΑ');
  assert.equal((await call('POST', `codes/${greek}`, { shots: ace(g.level).shots, draw: g.draw, star: g.level.star }, a.token)).place, 1);
  assert.equal((await call('GET', `codes/${greek}`, null, a.token)).runs.length, 1);
});

test('daily leaderboards cover the round and every hole', opts, async () => {
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const z = await join('Zed');
  await call('POST', `day/${DAY}`, { shots: good }, a.token);
  await call('POST', `day/${DAY}`, { shots: awful }, z.token);
  for (const scope of ['club', 'all']) assert.deepEqual(await call('GET', `board/${DAY}?scope=${scope}`, null, b.token), { status: 200, open: false, players: [] }, 'secret until you finish');
  // A round saved before holes had times.
  await sql`update rounds set holes = (select jsonb_agg(x - 't') from jsonb_array_elements(holes) x) where player_id = ${a.me.id}`;
  const club = await call('GET', `board/${DAY}`, null, a.token);
  assert.deepEqual(club.players.map((p) => p.name), ['Ann']);
  assert.deepEqual(club.players[0].holes.map((x) => x.t), good.map((s, i) => playHole(course[i], s).ticks));
  assert.ok((await sql`select holes from rounds where player_id = ${a.me.id}`)[0].holes.every((x) => x.t > 0), 'kept for next time');
  const all = await call('GET', `board/${DAY}?scope=all`, null, a.token);
  assert.ok(all.players.some((p) => p.id === z.me.id) && all.players.every((p) => p.shots === undefined));
  assert.equal((await call('GET', 'board/2026-12-02', null, b.token)).open, true, 'old days are open to all');
});

test('Elbow Room: one go, secret until you finish, and it counts for the suite', opts, async () => {
  clock = new Date('2026-12-28T12:00:00Z'); // a Monday, so the week's table starts empty
  const day = '2026-12-28';
  const puzzle = roomOfDay(rooms, day);
  const { seats } = solve(puzzle);
  const a = await join('Room A'); const b = await join('Room B', a.me.club.code); const c = await join('Room C', a.me.club.code);
  const pa = await phone(); await call('POST', 'push', { subscription: pa.subscription }, a.token);
  const play = (who, id, x) => call('POST', `room/${encodeURIComponent(id)}`, { comets: seats, ms: 60000, hints: 0, ...x }, who.token);
  assert.equal((await play(a, day, { comets: seats.slice(1) })).status, 400);
  assert.equal((await play(a, day, { comets: [0, 1, 2, 3, 4, 5, 6] })).status, 400);
  assert.equal((await play(a, day, { ms: 10 })).status, 400);
  assert.equal((await play(a, day, { hints: -1 })).status, 400);
  assert.equal((await play(a, '2026-12-01')).status, 404, 'before the first puzzle');
  assert.equal((await play(a, '2027-02-01')).status, 400, 'not open yet');

  const first = await play(a, day, { ms: 60000, hints: 1 });
  assert.deepEqual([first.ms, first.saved, first.place, first.of], [80000, true, 1, 1], 'a hint costs 20 seconds');
  const again = await play(a, day, { ms: 5000 });
  assert.deepEqual([again.ms, again.saved], [80000, false], 'the first finish stands');

  assert.deepEqual(await call('GET', `room/${day}`, null, b.token).then((r) => [r.open, r.runs.length]), [false, 0]);
  const before = await call('GET', `suite/${day}`, null, b.token);
  assert.deepEqual(before.players.map((p) => p.room), [{ done: true }, { done: false }, { done: false }]);
  sent = [];
  assert.equal((await play(b, day, { ms: 70500 })).place, 1);
  const news = await pa.inbox();
  assert.deepEqual([news.length, news[0].title, news[0].body], [1, 'Room B beat your time', 'Elbow Room No. 5: 1:10 to your 1:20.']);
  const board = await call('GET', `room/${day}`, null, b.token);
  assert.deepEqual(board.runs.map((r) => [r.name, r.ms, r.hints, r.place]), [['Room B', 70500, 0, 1], ['Room A', 80000, 1, 2]]);
  const after = await call('GET', `suite/${day}`, null, b.token);
  assert.deepEqual(after.players.map((p) => [p.room, p.golf]), [[{ done: true, result: 80000 }, { done: false }], [{ done: true, result: 70500 }, { done: false }], [{ done: false }, { done: false }]]);

  // The table, streaks and nudges treat a puzzle like any other daily game.
  const table = await call('GET', `table?today=${day}`, null, a.token);
  assert.deepEqual(table.players.map((p) => [p.name, p.points, p.played, p.streak]), [['Room B', 5, 1, 1], ['Room A', 3, 1, 1], ['Room C', 0, 0, 0]]);
  assert.equal((await call('POST', `nudge/${b.me.id}`, { day }, a.token)).sent, false, 'has played something');
  assert.equal((await call('POST', `nudge/${c.me.id}`, { day }, a.token)).sent, true);

  // Free play.
  const code = 'EASY-FRIDAY'; const free = roomFor(code); const answer = solve(free).seats;
  assert.equal((await play(a, code, { comets: answer })).status, 400, 'needs the puzzle');
  assert.equal((await play(a, code, { comets: answer, map: 'a'.repeat(49) })).status, 400);
  assert.equal((await play(a, 'HARD-FRIDAY', { comets: answer, map: free.map })).status, 400, 'wrong size');
  assert.equal((await play(a, 'easy friday', { comets: answer, map: free.map })).status, 404, 'codes arrive tidied');
  assert.equal((await play(a, code, { comets: answer, map: free.map })).saved, true);
  assert.equal((await call('GET', `room/${code}`, null, c.token)).runs.length, 1, 'codes have nothing to hide');
  const other = await join('Room Z');
  assert.equal((await call('GET', `room/${code}`, null, other.token)).runs.length, 0);
  assert.equal((await call('GET', `room/${code}?scope=all`, null, other.token)).runs.length, 1);
  assert.equal((await call('GET', `room/${day}`)).status, 401);
});

test('Star Words: checked, and part of the same club day', opts, async () => {
  clock = new Date('2027-01-04T12:00:00Z');
  const day = '2027-01-04';
  const found = [...wordsOfDay(words, day).words].reverse();
  const a = await join('Word A'); const b = await join('Word B', a.me.club.code);
  const play = (who, id, x) => call('POST', `words/${encodeURIComponent(id)}`, { found, ms: 30000, hints: 0, ...x }, who.token);
  for (const bad of [{ found: found.slice(1) }, { found: [...found.slice(1), found[1]] }, { found: [...found.slice(1), 'NOPE'] }, { found: 'TOAST' }, { found: undefined }, { ms: 1 }]) assert.equal((await play(a, day, bad)).status, 400, JSON.stringify(bad));
  const first = await play(a, day, { hints: 2 });
  assert.deepEqual([first.ms, first.place, first.of], [70000, 1, 1]);
  assert.equal((await call('GET', `words/${day}`, null, b.token)).open, false);
  const suite = await call('GET', `suite/${day}`, null, b.token);
  assert.deepEqual(suite.players.map((p) => [p.golf, p.room, p.words]), [[{ done: false }, { done: false }, { done: true }], [{ done: false }, { done: false }, { done: false }]]);
  // The same day's Elbow Room is a separate board, and both count for the week.
  await call('POST', `room/${day}`, { comets: solve(roomOfDay(rooms, day)).seats, ms: 50000, hints: 0 }, a.token);
  assert.equal((await call('GET', `words/${day}`, null, a.token)).runs[0].ms, 70000);
  assert.equal((await call('GET', `room/${day}`, null, a.token)).runs[0].ms, 50000);
  assert.deepEqual((await call('GET', `table?today=${day}`, null, a.token)).players.map((p) => [p.points, p.played, p.streak]), [[10, 2, 1], [0, 0, 0]]);

  const sky = wordsFor('HARD-SUNSET');
  assert.equal((await play(a, 'HARD-SUNSET', { found: sky.words })).status, 400, 'needs the sky');
  assert.equal((await play(a, 'EASY-SUNSET', { found: sky.words, sky })).status, 400, 'wrong size');
  assert.equal((await play(a, 'HARD-SUNSET', { found: sky.words, sky })).saved, true);
  assert.equal((await call('GET', 'words/HARD-SUNSET', null, b.token)).runs.length, 1);
});

/** Throws until `good(points)` likes how the open stones end up. */
function throwUntil(day, players, good, seed) {
  const rand = rng(seed);
  for (let i = 0; i < 4000; i++) {
    const open = [Math.floor(rand() * 1200), Math.floor(rand() * 60) - 30, -90 - Math.floor(rand() * 60)];
    const ends = outcome(tableOfDay(day), [...players, { id: 0, open }]).map((o) => o.open);
    if (good(ends)) return { open, ends };
  }
  throw new Error('no such throw');
}

test('All At Once: one table a day, secret until it closes, and a second go if you get shoved', opts, async () => {
  const day = '2026-12-29'; // a Tuesday
  clock = new Date('2026-12-29T12:00:00Z');
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const c = await join('Cy', a.me.club.code); const z = await join('Zed');
  const pa = await phone(); await call('POST', 'push', { subscription: pa.subscription }, a.token);
  const send = (who, body, d = day) => call('POST', `once/${d}`, body, who.token);
  const look = (who, d = day) => call('GET', `once/${d}`, null, who.token);
  const secret = [600, 0, -120];
  const mine = throwUntil(day, [], (e) => e[0] === 5, 1);
  for (const bad of [{ secret }, { open: mine.open }, { open: [0, 0, 100], secret }, { open: [1201, 0, -100], secret }, { open: [1.5, 0, -100], secret }, { open: [0, 190, -190], secret }]) assert.equal((await send(a, bad)).status, 400, JSON.stringify(bad));
  assert.equal((await send(a, { open: mine.open, secret }, '2026-12-23')).status, 400, 'too long ago');
  assert.equal((await look(a, '2026-12-23')).status, 404, 'before the first table');

  const first = await send(a, { open: mine.open, secret });
  assert.deepEqual([first.saved, first.thrown, first.over, first.again, first.was, first.board, first.closes], [true, true, false, false, 5, null, '2026-12-30T00:00:00Z']);
  assert.equal((await send(a, { open: [0, 0, -50], secret })).saved, false, 'sent twice: the first one stands');
  assert.equal((await send(a, { secret: [1, 0, -99] })).status, 409, 'nobody touched it, so no second go');
  const peek = await look(b);
  assert.deepEqual(peek.players, [{ id: a.me.id, name: 'Ann', color: 0, open: mine.open }], 'the secret stone stays secret');
  assert.deepEqual((await call('GET', `suite/${day}`, null, b.token)).players.map((p) => p.once), [{ done: true }, { done: false }, { done: false }]);

  // Bo shoves Ann's stone, and Ann hears about it.
  const rude = throwUntil(day, [{ id: a.me.id, open: mine.open }], (e) => e[0] === 0, 2);
  sent = [];
  await send(b, { open: rude.open, secret: [300, 10, -110] });
  assert.deepEqual((await pa.inbox()).map((m) => [m.title, m.body, m.url]), [['Bo knocked you off the table', 'From 5 points to 0. You can throw your secret stone again.', 'https://game.test/#once']]);
  assert.equal((await look(a)).again, true);
  const redo = [900, -5, -125];
  assert.deepEqual(await send(a, { secret: redo }).then((r) => [r.saved, r.again, r.used]), [true, false, true]);
  assert.equal((await send(a, { secret: redo })).status, 409, 'only once');
  assert.equal((await look(z)).players.length, 0, 'other clubs have their own table');

  // Midnight: the secrets come out, and everybody can see how it ended, even Cy, who never threw.
  clock = new Date('2026-12-30T00:00:01Z');
  const end = await look(c);
  const table = [{ id: a.me.id, open: mine.open, secret: redo }, { id: b.me.id, open: rude.open, secret: [300, 10, -110] }];
  const right = outcome(tableOfDay(day), table).sort((x, y) => y.score - x.score || x.dist - y.dist);
  assert.deepEqual([end.over, end.players.map((p) => p.secret), end.board.map((r) => [r.id, r.score, r.dist])], [true, table.map((p) => p.secret), right.map((r) => [r.id, r.score, r.dist])]);
  assert.equal((await send(c, { open: mine.open, secret })).status, 409, 'closed');
  assert.deepEqual((await call('GET', `suite/${day}`, null, c.token)).players.map((p) => p.once.result), [a, b, c].map((p) => right.find((r) => r.id === p.me.id)?.score));
  const week = await call('GET', 'table?today=2026-12-30', null, c.token);
  assert.deepEqual(week.players.map((p) => [p.id, p.points]), [[right[0].id, 5], [right[1].id, 3], [c.me.id, 0]]);
  const next = await call('GET', 'table?today=2027-01-04', null, c.token);
  assert.deepEqual(next.players.map((p) => [p.name, p.points, p.last]), [['Ann', 0, right[0].id === a.me.id ? 5 : 3], ['Bo', 0, right[0].id === b.me.id ? 5 : 3], ['Cy', 0, 0]]);
});

test('All At Once: a crowd arriving at the same moment gets a seat each, and everybody knows where they stand', opts, async () => {
  const day = '2026-12-30';
  clock = new Date('2026-12-30T12:00:00Z');
  const a = await join('Ann'); const crowd = [a, ...await Promise.all(['Bo', 'Cy', 'Di', 'Ed', 'Flo', 'Gus'].map((n) => join(n, a.me.club.code)))];
  const rand = rng(12);
  const go = () => [Math.floor(rand() * 1200), Math.floor(rand() * 50) - 25, -100 - Math.floor(rand() * 40)];
  const replies = await Promise.all(crowd.map((p) => call('POST', `once/${day}`, { open: go(), secret: go() }, p.token)));
  assert.deepEqual(replies.map((r) => r.saved), crowd.map(() => true), JSON.stringify(replies.map((r) => r.error)));
  const seated = () => sql`select player_id as id, seat, open, was, worth from slides where day = ${day} and club_id = (select club_id from players where id = ${a.me.id}) order by seat`;
  const check = async () => {
    const rows = await seated();
    assert.deepEqual(rows.map((r) => r.seat), crowd.map((_, i) => i));
    const ends = (n) => outcome(tableOfDay(day), rows.slice(0, n).map(({ id, open }) => ({ id, open }))).map((o) => o.open);
    assert.deepEqual(rows.map((r) => r.worth), ends(crowd.length), 'worth is what the stones are worth now');
    assert.deepEqual(rows.map((r) => r.was), rows.map((_, i) => ends(i + 1)[i]), 'was is what they were worth when they were thrown');
    for (const p of crowd) for (const page of ['suite', 'once']) {
      const row = rows.find((r) => r.id === p.me.id);
      assert.equal((await call('GET', `${page}/${day}`, null, p.token)).again, row.worth < row.was, page);
    }
    return rows;
  };
  const rows = await check();
  // One more, who knows exactly what they are doing.
  const last = await join('Zed', a.me.club.code);
  const rude = throwUntil(day, rows.map(({ id, open }) => ({ id, open })), (e) => rows.some((r, i) => e[i] < r.was && e[i] < r.worth), 3);
  await call('POST', `once/${day}`, { open: rude.open, secret: go() }, last.token);
  crowd.push(last);
  assert((await check()).some((r) => r.worth < r.was), 'somebody got shoved');
});

test('All At Once waits for friends further west, fills up, and settles by itself', opts, async () => {
  const day = '2027-01-06';
  clock = new Date('2027-01-06T20:00:00Z');
  const a = await join('Ann', null, { tz: 'Europe/Athens' });
  assert.equal((await call('GET', `once/${day}`, null, a.token)).closes, '2027-01-06T22:00:00Z');
  const n = await join('Nia', a.me.club.code, { tz: 'America/New_York' });
  await sql`update players set created_at = ${day} where id = ${n.me.id}`;
  const open = [200, 0, -90]; const secret = [500, 0, -100];
  await call('POST', `once/${day}`, { open, secret }, a.token);
  clock = new Date('2027-01-07T02:00:00Z');
  const late = await call('POST', `once/${day}`, { open, secret }, n.token);
  assert.deepEqual([late.over, late.closes], [false, '2027-01-07T05:00:00Z']);
  // Ten to a table: number eleven starts the next one.
  await sql`insert into players (club_id, name, tz, created_at) select club_id, 'Extra ' || i, 'UTC', '2020-01-01' from players, generate_series(1, 9) i where id = ${a.me.id}`;
  const extras = await sql`select id from players where name like 'Extra%' and club_id = (select club_id from players where id = ${a.me.id}) order by id`;
  for (const [i, e] of extras.entries()) await sql`insert into slides (player_id, club_id, day, tbl, seat, open, secret, was, worth) select ${e.id}, club_id, ${day}, ${i < 8 ? 1 : 2}, ${i < 8 ? i + 2 : 0}, ${JSON.stringify(open)}::jsonb, ${JSON.stringify(secret)}::jsonb, 0, 0 from players where id = ${a.me.id}`;
  const w = await join('Wes', a.me.club.code);
  const second = await call('POST', `once/${day}`, { open, secret }, w.token);
  assert.deepEqual([second.saved, second.players.length], [true, 2]);
  assert.equal((await call('GET', `once/${day}`, null, a.token)).players.length, 10);
  await app.cron();
  assert.equal((await sql`select count(*)::int as n from slides where day = ${day} and score is not null`)[0].n, 0, 'not before it closes');
  clock = new Date('2027-01-07T05:00:00Z');
  await app.cron();
  assert.equal((await sql`select count(*)::int as n from slides where day = ${day} and score is null`)[0].n, 0, 'settled without anybody looking');
  assert.equal((await call('GET', `once/${day}`, null, a.token)).board.length, 12);
});

test('Bump in the Dark: draw today, get found tomorrow', opts, async () => {
  const [eve, day] = ['2027-01-12', '2027-01-13'];
  clock = new Date(`${eve}T12:00:00Z`);
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const c = await join('Cy', a.me.club.code); const d = await join('Di', a.me.club.code); const z = await join('Zed');
  const pc = await phone(); await call('POST', 'push', { subscription: pc.subscription }, c.token);
  const [cat, giraffe] = [doodles[0].lines, doodles[1].lines];
  const draw = (who, body, on = eve) => call('POST', `draw/${on}`, body, who.token);
  const look = (who, on = day) => call('GET', `bump/${on}`, null, who.token);
  const word = (who, on = eve) => dealt(on, who.me.id)[0];
  assert.deepEqual((await look(a, eve)).deal, dealt(eve, a.me.id));
  assert.equal((await draw(a, { word: 'nonsense', lines: cat })).status, 400);
  for (const lines of [[], 'x', [[1, 1]], [[1, 1, 2, 2]], [[-5, 0, 200, 200]], [[0.5, 0, 200, 200]], Array.from({ length: 30 }, () => [0, 0, 200, 200])]) assert.equal((await draw(a, { word: word(a), lines })).status, 400, JSON.stringify(lines).slice(0, 40));
  await draw(a, { word: word(a), lines: giraffe });
  assert.equal((await draw(a, { word: word(a), lines: cat })).saved, true, 'you may change your mind');
  await draw(b, { word: word(b), lines: cat }); await draw(c, { word: word(c), lines: giraffe });
  const empty = await look(z, eve);
  assert.deepEqual([empty.darks.length, empty.darks.every((x) => x.id < 0 && x.words.length === 12 && x.words.includes(x.word)), empty.open], [3, true, false], 'the house fills in');

  clock = new Date(`${day}T12:00:00Z`);
  const mine = await look(a);
  assert.deepEqual(mine.darks.map((x) => x.by?.name), ['Bo', 'Cy', undefined], 'never your own');
  assert.deepEqual((await look(d)).darks.map((x) => x.by.name).sort(), ['Ann', 'Bo', 'Cy']);
  assert.deepEqual([mine.yours.word, mine.yours.finds, mine.board, mine.wall], [word(a), [], [], []]);
  const [ofBo, ofCy, house] = mine.darks;
  assert.deepEqual([ofBo.word, ofBo.lines, ofBo.words.length, ofBo.words.includes(word(b))], [word(b), cat, 12, true]);
  const swipe = [150, 340, 150, 40];
  const guess = (who, dark, x, n = 1) => call('POST', `bump/${day}`, { dark: dark.id, throws: Array(n).fill(swipe), guess: x }, who.token);
  assert.equal((await guess(a, { id: mine.darks[0].id }, 'nonsense')).status, 400);
  assert.equal((await guess(a, ofBo, ofBo.word, 0)).status, 400);
  assert.equal((await guess(a, ofBo, ofBo.word, 6)).status, 400);
  assert.equal((await call('POST', `bump/${day}`, { dark: ofBo.id, throws: [[1, 1, 2, 2]], guess: ofBo.word }, a.token)).status, 400);
  assert.equal((await guess(b, ofBo, ofBo.word)).status, 404, 'not your own');
  assert.equal((await guess(z, ofBo, ofBo.word)).status, 404, 'not another club');
  sent = [];
  assert.deepEqual(await guess(a, ofBo, ofBo.word, 2).then((r) => [r.saved, r.right, r.points]), [true, true, worth(2)]);
  assert.equal((await guess(a, ofBo, ofBo.words.find((w) => w !== ofBo.word), 1)).saved, false, 'one guess each');
  assert.equal(sent.length, 0, 'being found is no news');
  const wrong = ofCy.words.find((w) => w !== ofCy.word);
  assert.deepEqual(await guess(a, ofCy, wrong, 5).then((r) => [r.right, r.word, r.points]), [false, ofCy.word, 0]);
  assert.deepEqual((await pc.inbox()).map((m) => [m.title, m.body]), [[`Ann had a look at your ${word(c)}`, `Five comets in, and the verdict was: ${wrong}.`]]);
  await call('POST', `bump/${day}`, { dark: ofCy.id, mood: 2 }, a.token);
  assert.equal((await call('POST', `bump/${day}`, { dark: ofCy.id, mood: 9 }, a.token)).status, 400);
  assert.deepEqual((await call('GET', `suite/${day}`, null, b.token)).players.map((p) => p.bump.done), [false, false, false, false]);
  await guess(a, house, house.word, 3);
  assert.equal((await draw(b, { word: word(b), lines: giraffe })).status, 409, 'too late to change it');

  const done = await look(a);
  assert.deepEqual([done.open, done.darks.map((x) => x.mine.points), done.wall.map((w) => [w.by.name, w.got, w.tries])], [true, [4, 0, 3], [['Ann', 0, 0], ['Bo', 1, 1], ['Cy', 0, 1]]]);
  assert.deepEqual(done.board.map((r) => [r.name, r.score, r.found, r.hidden]), [['Ann', 7, 7, 0], ['Bo', 2, 0, 2]], 'two comets to find it: 4 for Ann, 2 for Bo');
  const news = (await look(c)).yours.finds;
  assert.deepEqual(news.map((f) => [f.name, f.guess, f.comets, f.points, f.mood, f.throws.length]), [['Ann', wrong, 5, 0, 2, 5]]);
  assert.deepEqual((await call('GET', `suite/${day}`, null, a.token)).players.map((p) => p.bump), [{ done: true, result: 7 }, { done: false }, { done: false }, { done: false }]);
  assert.deepEqual((await call('GET', `table?today=${day}`, null, a.token)).players.map((p) => [p.name, p.points, p.streak]), [['Ann', 5, 2], ['Bo', 3, 1], ['Cy', 0, 1], ['Di', 0, 0]]);

  // The next morning says what is waiting: Bo and Ann drew again, Cy did not.
  await draw(a, { word: word(a, day), lines: cat }, day); await draw(b, { word: word(b, day), lines: cat }, day);
  sent = [];
  clock = new Date('2027-01-14T09:00:00Z');
  await app.cron();
  assert.equal((await pc.inbox())[0].title, '2 drawings are waiting in the dark');
});

test('The Sunday Machine: built from the week’s drawings, checked, and hidden until you are done', opts, async () => {
  const day = '2027-01-24';
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code);
  for (const [who, on, i] of [[a, '2027-01-18', 0], [b, '2027-01-19', 1], [a, '2027-01-20', 3], [b, '2027-01-23', 5]]) {
    clock = new Date(`${on}T12:00:00Z`);
    assert.equal((await call('POST', `draw/${on}`, { word: dealt(on, who.me.id)[1], lines: doodles[i].lines }, who.token)).saved, true);
  }
  clock = new Date(`${day}T10:00:00Z`);
  const look = (who, d = day) => call('GET', `machine/${d}`, null, who.token);
  const send = (who, body, d = day) => call('POST', `machine/${d}`, body, who.token);
  const { parts, sunday, mine } = await look(a);
  assert.deepEqual([sunday, mine, parts.length, parts.slice(0, 3).map((p) => p.by.name).sort()], [true, null, 5, ['Ann', 'Ann', 'Bo']], 'yesterday’s drawing is still in the dark today');
  assert.ok(parts.slice(3).every((p) => p.by === null), 'the house fills up the bench');
  // Whatever Halley puts on a bench has been found by now, and is not coming up for a while.
  for (const on of ['2026-12-24', '2026-12-27', '2027-01-05', '2027-01-24', '2027-03-14']) {
    clock = new Date(`${on}T10:00:00Z`);
    const solo = await join('Solo');
    const bench = (await look(solo, on)).parts.map((p) => p.word);
    assert.deepEqual([bench.length, new Set(bench).size], [5, 5], on);
    for (let ahead = 0; ahead < 14; ahead++) {
      const later = addDays(on, ahead);
      clock = new Date(`${later}T10:00:00Z`);
      for (const { word } of (await call('GET', `bump/${later}`, null, solo.token)).darks) assert(!bench.includes(word), `${on}: the ${word} is still to be found on ${later}`);
    }
  }
  clock = new Date(`${day}T10:00:00Z`);
  await sql`delete from drawings where player_id = ${a.me.id}`;
  assert.deepEqual((await look(b)).parts, parts, 'nobody’s bench changes halfway');

  const bench = benchOfDay(day); const shapes = parts.map((p) => solid(p.lines)); const rand = rng(5);
  const found = {};
  for (let i = 0; i < 60000 && !(found[1] && found[2]); i++) {
    const m = [0, 1].map((k) => [k, 40 + Math.floor(rand() * 280), 120 + Math.floor(rand() * 300), Math.floor(rand() * 24), Math.floor(rand() * 2)]);
    const placed = assemble(bench, shapes, m);
    if (placed) { const { score } = rideOut(bench, placed); found[score] ??= m; }
  }
  assert.equal((await send(a, { machine: found[0], drops: 1, done: false })).status, 400, 'never got home');
  assert.equal((await send(a, { machine: [[0, 100, 100, 0, 0], [0, 200, 300, 0, 0]], drops: 1, done: false })).status, 400, 'each drawing once');
  assert.equal((await send(a, { machine: [[9, 100, 100, 0, 0]], drops: 1, done: false })).status, 400);
  assert.equal((await send(a, { machine: found[1], drops: 9, done: false })).status, 400);
  assert.equal((await send(a, { machine: found[1], drops: 1, done: false }, '2027-01-23')).status, 400, 'only on Sundays');
  assert.equal((await send(a, { machine: found[1], drops: 1, done: false })).score, 1);
  assert.equal((await send(a, { machine: found[2], drops: 2, done: true })).score, 2);
  assert.equal((await send(a, { machine: found[2], drops: 3, done: true })).saved, false, 'done is done');
  assert.deepEqual(await look(b).then((r) => [r.open, r.runs.length, r.finished]), [false, 0, 1]);
  assert.equal((await send(b, { machine: null, drops: 5, done: true })).score, 0);
  const end = await look(b);
  assert.deepEqual([end.open, end.runs.map((r) => [r.name, r.score]), end.runs[0].machine], [true, [['Ann', 2], ['Bo', 0]], found[2]]);
  const practice = await look(b, '2027-01-22');
  assert.deepEqual([practice.sunday, practice.parts.length, practice.runs.length], [false, 5, 0]);
  sent = [];
  const pa = await phone(); await call('POST', 'push', { subscription: pa.subscription }, (await join('Cy', a.me.club.code)).token);
  await app.cron();
  assert.match((await pa.inbox())[0].body, /The Sunday Machine is open\./);
  clock = new Date('2026-12-23T12:00:00Z');
});

test('bad requests get tidy answers', opts, async () => {
  const a = await join('Ann');
  for (const [m, p, s] of [['GET', 'nothing', 404], ['GET', 'constructor/x', 404], ['GET', 'holes/abc', 404], ['GET', 'holes/99999999999', 404], ['GET', 'day/not-a-day', 400], ['POST', `day/${addDays(DAY, 2)}`, 400], ['GET', 'clubs/%E0%A4%A', 404]]) {
    assert.equal((await call(m, p, m === 'POST' ? {} : null, a.token)).status, s, `${m} ${p}`);
  }
  const res = await app.handle(new Request('https://api.test/api/join', { method: 'POST', body: '{nope' }));
  assert.equal(res.status, 400);
  assert.equal((await app.handle(new Request('https://api.test/api/me', { method: 'OPTIONS' }))).status, 204);
});

// ---- Nine Lives

/** A phone with a week of Nine Lives on it. play() finishes a grid in a way that `want` agrees with, and sends it. */
const cats = (who, monday) => {
  const x = { run: N.newRun() };
  const seed = N.seedOf(monday);
  x.solve = (i, want = () => true, run = x.run) => {
    const puzzle = N.unpack(N.gridOf(nines, monday, i));
    for (let k = 1; k < 6000; k++) {
      const g = pretend(puzzle, run, k % 2 ? { eye: 0.95, plan: 0.9 } : { eye: 0.2, plan: 0, slip: 0.12 }, rng(k * 31 + i));
      if (want(g)) return g;
    }
    throw new Error(`No way to play grid ${i} like that`);
  };
  x.send = (i, moves, played = addDays(monday, i)) => call('POST', `nine/${addDays(monday, i)}`, { moves, played }, who.token);
  x.play = async (i, want, played) => {
    const g = x.solve(i, want);
    const r = await x.send(i, g.moves, played);
    assert.equal(r.status, 200, r.error);
    assert.equal(r.saved, true);
    x.run = N.afterGrid(x.run, i, g, seed);
    assert.deepEqual(r.run, x.run, 'phone and clubhouse agree');
    return { ...r, g };
  };
  x.pick = async (k = 0) => {
    x.run = N.afterPick(x.run, seed, k);
    const r = await call('POST', `trick/${monday}`, { pick: k }, who.token);
    assert.equal(r.status, 200, r.error);
    assert.deepEqual(r.run, x.run);
    return r;
  };
  x.state = () => call('GET', `nine/${monday}`, null, who.token);
  return x;
};
const clean = (g) => g.lost === 0;
const two = (g) => g.gone.length === 2;

test('Nine Lives: grids are played back, in any order, and nothing counts twice', opts, async () => {
  const was = clock;
  clock = new Date('2027-03-03T12:00:00Z'); // a Wednesday
  const W = '2027-03-01';
  const a = await join('Ann');
  const phoneA = cats(a, W);
  let s = await phoneA.state();
  assert.deepEqual([s.week, s.first, s.players, s.before, s.door, s.mine], [W, null, [], [], [], []]);
  assert.deepEqual(s.run, N.newRun());
  assert.equal((await call('GET', 'nine/2026-12-14', null, a.token)).status, 404, 'before the game was there');
  assert.equal((await call('GET', 'nine/nonsense', null, a.token)).status, 404);

  const g = phoneA.solve(2, clean);
  assert.equal((await phoneA.send(2, g.moves, '2027-03-02')).status, 400, 'played before it opened');
  assert.equal((await phoneA.send(4, phoneA.solve(4).moves)).status, 400, 'Friday is not here yet');
  assert.equal((await phoneA.send(2, g.moves.slice(0, -1), '2027-03-03')).status, 409);
  assert.equal((await phoneA.send(2, [1, 2, 3], '2027-03-03')).status, 409);
  assert.equal((await phoneA.send(2, null, '2027-03-03')).status, 409);
  await phoneA.play(2, clean);
  const again = await phoneA.send(2, g.moves, '2027-03-03');
  assert.deepEqual([again.status, again.saved, again.run], [200, false, phoneA.run]);
  assert.equal((await phoneA.send(0, phoneA.solve(0).moves, '2027-03-03')).status, 409, 'a trick first');
  assert.equal((await call('POST', `trick/${W}`, { pick: 3 }, a.token)).status, 409);
  await phoneA.pick(2);
  assert.equal((await call('POST', `trick/${W}`, { pick: 1 }, a.token)).status, 409);
  await phoneA.play(0, () => true, '2027-03-03'); // Monday's, two days late
  s = await phoneA.state();
  assert.equal(s.first, 2, 'she started on Wednesday, in her very first week');
  assert.deepEqual(s.players.map((p) => [p.name, p.home, p.first, p.lost]), [['Ann', N.home(phoneA.run), 2, phoneA.run.lost]]);

  // Points: only for the grid of the day, on the day.
  const { players } = await call('GET', 'table?today=2027-03-03', null, a.token);
  assert.deepEqual([players[0].points, players[0].played, players[0].streak], [5, 1, 1]);

  clock = new Date('2027-03-12T12:00:00Z');
  assert.equal((await phoneA.send(4, [1], '2027-03-05')).status, 409, 'that week is over');
  clock = was;
});

test('Nine Lives: the second cat you lose turns up at the door of a friend who finished the same grid', opts, async () => {
  const was = clock;
  clock = new Date('2027-03-08T18:00:00Z');
  const W = '2027-03-08';
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const c = await join('Cy', a.me.club.code); const z = await join('Zed');
  const [pa, pb] = [await phone(), await phone()];
  await call('POST', 'push', { subscription: pa.subscription }, a.token);
  await call('POST', 'push', { subscription: pb.subscription }, b.token);
  const [ann, bo, cy, zed] = [a, b, c, z].map((x) => cats(x, W));
  await zed.play(0, clean); // another club: nobody's business
  await ann.play(0, clean); await ann.pick();
  const lost = await bo.play(0, two);
  assert.equal(lost.first, 0);
  const cat = lost.g.gone[1];
  assert.deepEqual(lost.mine.map((x) => [x.cat, x.name, x.fate]), [[cat, 'Ann', null]]);
  assert.deepEqual((await pa.inbox()).map((m) => [m.title, m.url]), [["Bo's cat is at your door", 'https://game.test/#nine']]);

  // The front page knows, and keeps results to itself until you have played.
  const day = await call('GET', `suite/${W}`, null, a.token);
  assert.equal(day.door, 1);
  assert.deepEqual(day.players.map((p) => p.nine), [{ done: true, result: 0 }, { done: true, result: 2 }, { done: false }]);
  assert.deepEqual((await call('GET', `suite/${W}`, null, c.token)).players.map((p) => p.nine), [{ done: true }, { done: true }, { done: false }]);

  // Ann has all nine, so she can only send it home. One of hers learns something first.
  let s = await ann.state();
  const [stray] = s.door;
  assert.deepEqual([stray.cat, stray.name, stray.day], [cat, 'Bo', W]);
  assert.equal((await call('POST', `door/${stray.id}`, { keep: true }, a.token)).status, 409, 'her house is full');
  assert.equal((await call('POST', `door/${stray.id}`, { keep: false }, c.token)).status, 404, 'not his door');
  assert.equal((await call('POST', 'door/x', { keep: false }, a.token)).status, 404);
  // Six answers at the same moment (two phones, or an impatient thumb) still count once.
  const burst = (path, body, who) => Promise.all(Array.from({ length: 6 }, () => call('POST', path, body, who.token)));
  assert.deepEqual((await burst(`door/${stray.id}`, { keep: false }, a)).filter((x) => x.status === 200).length, 1);
  s = await ann.state();
  ann.run = N.thanked(ann.run, stray, N.seedOf(W)).run;
  assert.deepEqual([s.run, s.door], [ann.run, []]);
  assert.equal((await call('POST', `door/${stray.id}`, { keep: false }, a.token)).status, 404, 'once');
  assert.deepEqual((await pb.inbox()).map((m) => m.title), [`Ann sent your ${cat} home`]);
  s = await bo.state();
  assert.deepEqual([s.mine[0].fate, s.mine[0].back, s.players.find((p) => p.name === 'Bo').home], ['home', false, 8], 'on its way counts');
  await bo.pick();
  assert.ok((await burst(`cats/${W}`, {}, b)).every((x) => x.status === 200));
  s = await bo.state();
  bo.run = N.letIn(bo.run, stray, N.seedOf(W));
  assert.deepEqual([s.run, s.mine[0].back, N.home(s.run)], [bo.run, true, 8]);
  assert.deepEqual((await call('POST', `cats/${W}`, {}, b.token)).run, bo.run, 'it only comes in once');

  // Tuesday: Bo is the first to finish, so his cat waits for whoever comes next.
  clock = new Date('2027-03-09T18:00:00Z');
  const out = await bo.play(1, two);
  assert.deepEqual(out.mine.map((x) => [x.name, x.fate]), [['Ann', 'home'], [null, null]]);
  await bo.pick();
  await cy.play(0, two, '2027-03-09'); // a different grid: Bo's cat is not there. Cy's own goes to whoever has the fewest cats.
  assert.deepEqual((await cy.state()).mine.map((x) => x.name), ['Bo']);
  assert.equal((await cy.state()).door.length, 0);
  await cy.pick();
  const found = await cy.play(1, () => true, '2027-03-09');
  assert.deepEqual(found.door.map((x) => [x.cat, x.name]), [[out.g.gone[1], 'Bo']]);
  await cy.pick();
  // Cy has room, and keeps it.
  s = await call('POST', `door/${found.door[0].id}`, { keep: true }, c.token);
  cy.run = N.keepStray(cy.run, found.door[0]);
  assert.deepEqual(s.run, cy.run);
  assert.equal((await pb.inbox()).at(-1).title, `Cy kept your ${out.g.gone[1]}`);
  assert.deepEqual((await bo.state()).mine.map((x) => x.fate), ['home', 'kept']);

  // Nobody opens Bo's door for a day and a half: that one walks home by itself.
  assert.equal((await bo.state()).door.length, 1);
  clock = new Date('2027-03-11T07:00:00Z');
  assert.deepEqual([(await bo.state()).door.length, (await call('GET', 'suite/2027-03-11', null, b.token)).door], [0, 0]);
  const [home] = (await cy.state()).mine;
  assert.deepEqual([home.fate, home.alone], ['home', true]);

  // Points: fewest lost on the day itself. Cy played Monday's grid late.
  const table = await call('GET', 'table?today=2027-03-11', null, a.token);
  assert.deepEqual(table.players.map((p) => [p.name, p.points]).sort(), [['Ann', 5], ['Bo', 3 + (found.g.lost < 2 ? 3 : 5)], ['Cy', 5]]);
  assert.deepEqual((await zed.state()).players.length, 1);
  clock = was;
});

test('Nine Lives: how a week ends, and what people hear about it', opts, async () => {
  const was = clock;
  const W = '2027-04-05';
  clock = new Date('2027-04-09T12:00:00Z'); // Friday
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const c = await join('Cy', a.me.club.code);
  const [pa, pc] = [await phone(), await phone()];
  await call('POST', 'push', { subscription: pa.subscription, notifyDaily: true }, a.token);
  await call('POST', 'push', { subscription: pc.subscription, notifyDaily: true }, c.token);
  const [ann, bo] = [cats(a, W), cats(b, W)];
  await ann.play(4, clean);
  await ann.pick();
  await bo.play(4, (g) => g.lost === 1);
  // On Sunday it's too late for runaways to find a door.
  clock = new Date('2027-04-11T09:30:00Z');
  await app.cron();
  const sunday = (await pa.inbox()).at(-1);
  assert.match(sunday.body, /^Nine Lives: 2 grids left until midnight\./);
  assert.doesNotMatch((await pc.inbox()).at(-1).body, /Nine Lives/, 'Cy never started');
  await bo.pick();
  const last = await bo.play(6, two);
  assert.deepEqual(last.mine, []);

  // Ann: nine cats, two grids missed. Bo: six cats, one missed. Nothing from before they started counts.
  clock = new Date('2027-04-12T09:30:00Z');
  await app.cron();
  assert.match((await pc.inbox()).at(-1).body, /^Ann won Nine Lives with 5 cats\. Today everybody has nine again\./);
  const next = await cats(a, '2027-04-12').state();
  assert.deepEqual(next.before.map((p) => [p.name, p.home, p.place]), [['Ann', 5, 1], ['Bo', 4, 2]]);
  assert.deepEqual([next.run, next.first], [N.newRun(), 0], 'everybody starts over');

  // A cat that was still sitting at somebody's door when the week ended counts as home.
  const X = '2027-04-12';
  const [ann2, bo2] = [cats(a, X), cats(b, X)];
  clock = new Date('2027-04-17T20:00:00Z');
  await ann2.play(5, clean);
  await bo2.play(5, two);
  const eve = await ann2.state();
  assert.equal(eve.door.length, 1);
  assert.deepEqual(eve.players.filter((p) => p.name === 'Bo').map((p) => [p.home, p.away]), [[7, 1]], 'so that Sunday night shows what Monday will say');
  clock = new Date('2027-04-19T06:00:00Z');
  const after = await cats(a, '2027-04-19').state();
  assert.deepEqual(after.before.map((p) => [p.name, p.home]), [['Ann', 0], ['Bo', 0]], 'six missed grids are twelve cats');
  await sql`update litters set first = 5 where week = ${X}::date`;
  assert.deepEqual((await cats(a, '2027-04-19').state()).before.map((p) => [p.name, p.home]), [['Ann', 7], ['Bo', 6]]);

  // Who wins: somebody who was there from Monday before any newcomer, then cats, grids played, and fewest lost on the way.
  const run = (lost, home) => JSON.stringify({ ...N.newRun(), lost, home });
  const rank = async (rows) => {
    await sql`delete from litters where week = ${X}::date`;
    for (const [who, first, lost, home] of rows) await sql`insert into litters (player_id, week, first, turn, done, home, run) values (${who.me.id}, ${X}::date, ${first}, 9, ${lost.filter((x) => x !== null).length}, ${home}, ${run(lost, home)}::jsonb)`;
    return (await cats(a, '2027-04-19').state()).before.map((p) => `${p.place} ${p.name} ${p.home}`);
  };
  await sql`delete from strays where week = ${X}::date`;
  assert.deepEqual(await rank([[a, 0, [0, 0, 1, 0, 0, 1, 2], 5], [b, 6, [null, null, null, null, null, null, 0], 9], [c, 0, [0, 0, 1, 0, 0, 1, 1], 5]]), ['1 Cy 5', '2 Ann 5', '3 Bo 9']);
  assert.deepEqual(await rank([[a, 0, [0, 0, 1, 0, 0, 1, null], 9], [b, 0, [0, 0, 1, 0, 0, 1, 0], 7], [c, 0, [0, 0, 1, 0, 0, 1, 0], 7]]), ['1 Bo 7', '1 Cy 7', '3 Ann 7']);
  assert.deepEqual(await rank([[a, 0, [2, null, null, null, null, null, null], 7], [b, 6, [null, null, null, null, null, null, 1], 8]]), ['1 Bo 8', '2 Ann 0'], 'unless nobody from Monday is left in it');
  clock = was;
});

test('Nine Lives: free play', opts, async () => {
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code);
  const code = 'EASY-PEBBLE';
  const { days, cats: many } = N.RUNS[0];
  const grids = days.map((_, i) => nineFor(`${code}/${i}`));
  const whole = (seed, who) => {
    let run = N.newRun(many, days.length);
    const log = grids.map((grid, i) => {
      const g = pretend(N.unpack(grid), run, who, rng(seed + i));
      run = N.afterGrid(run, i, g, N.runSeed(code), days);
      if (run.pick) run = N.afterPick(run, N.runSeed(code), 0, days);
      return { moves: g.moves, pick: 0 };
    });
    return { log, home: N.home(run), lost: run.lost.reduce((x, y) => x + y, 0) };
  };
  const good = whole(5, { eye: 0.95, plan: 0.9 }); const bad = whole(6, { eye: 0.2, plan: 0, slip: 0.1 });
  assert.equal((await call('POST', `nines/${code}`, { grids, log: bad.log.slice(1) }, a.token)).status, 400);
  assert.equal((await call('POST', 'nines/easy-pebble', { grids, log: bad.log }, a.token)).status, 404);
  assert.deepEqual(await call('POST', `nines/${code}`, { grids, log: bad.log }, a.token), { status: 200, saved: true, home: bad.home });
  assert.equal((await call('POST', `nines/${code}`, { grids, log: good.log }, a.token)).saved, false, 'the first one counts');
  await call('POST', `nines/${code}`, { grids, log: good.log }, b.token);
  const { runs } = await call('GET', `nines/${code}?scope=club`, null, a.token);
  assert.deepEqual(runs.map((r) => [r.name, r.home, r.lost, r.place]), [['Bo', good.home, good.lost, 1], ['Ann', bad.home, bad.lost, 2]]);
});

const trip = (o = {}) => ({ score: 21000, stops: 6, kills: 900, bosses: 1, most: 48, level: 14, secs: 420, won: 0, leader: 'nana', crew: ['chef', 'dj'], ...o });

test('As Advertised: everybody\u2019s way is kept for the flags on the map, if it can be right', opts, async () => {
  clock = new Date('2026-12-23T12:00:00Z');
  for (const [name, way, kept] of [['Ann', '001021-11', '001021-11'], ['Bo', '001021', null], ['Cas', '<b>1', null], ['Dee', 7, null], ['Eve', undefined, null]]) {
    const a = await join(name);
    assert.equal((await call('POST', `horde/${DAY}`, trip({ way }), a.token)).saved, true, 'without one the run still counts');
    assert.deepEqual((await call('GET', `horde/${DAY}`, null, a.token)).runs.map((r) => [r.name, r.way]), [[name, kept]]);
  }
});

test('As Advertised: the road of the day counts once, and stays secret until you have done yours', opts, async () => {
  clock = new Date('2026-12-23T12:00:00Z');
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const z = await join('Zed');
  const pa = await phone();
  await call('POST', 'push', { subscription: pa.subscription }, a.token);
  assert.deepEqual(await call('POST', `horde/${DAY}`, trip(), a.token), { status: 200, saved: true, score: 21000, place: 1, of: 1 });
  assert.deepEqual(await call('POST', `horde/${DAY}`, trip({ score: 99000, stops: 20 }), a.token), { status: 200, saved: false, score: 21000, place: 1, of: 1 }, 'the first one counts');
  assert.deepEqual(await call('GET', `horde/${DAY}`, null, b.token), { status: 200, open: false, runs: [] });
  const before = await call('GET', `suite/${DAY}`, null, b.token);
  assert.deepEqual(before.players.map((p) => p.horde), [{ done: true }, { done: false }], 'you hear who has, not how far');

  sent = [];
  await call('POST', `horde/${DAY}`, trip({ score: 23456, stops: 7, won: 1 }), b.token);
  assert.deepEqual((await pa.inbox()).map((m) => [m.title, m.body, m.url]), [['Bo got further than you', 'As Advertised: 23,456 points to your 21,000.', `https://game.test/#horde/${DAY}`]]);
  await call('POST', `horde/${DAY}`, trip({ score: 23456 }), z.token);
  const club = await call('GET', `horde/${DAY}?scope=club`, null, b.token);
  assert.deepEqual(club.runs.map((r) => [r.name, r.score, r.stops, r.kills, r.won, r.leader, r.place]), [['Bo', 23456, 7, 900, true, 'nana', 1], ['Ann', 21000, 6, 900, false, 'nana', 2]]);
  assert.ok((await call('GET', `horde/${DAY}?scope=all`, null, b.token)).runs.length >= 3);
  assert.deepEqual((await call('GET', `suite/${DAY}`, null, b.token)).players.map((p) => p.horde), [{ done: true, result: 21000 }, { done: true, result: 23456 }]);
  const t = await call('GET', `table?today=${DAY}`, null, a.token);
  assert.deepEqual(t.players.map((p) => [p.name, p.points, p.wins, p.streak]), [['Bo', 5, 1, 1], ['Ann', 3, 0, 1]]);

  for (const bad of [trip({ score: 4e6 }), trip({ score: 1.5 }), trip({ stops: 0 }), trip({ kills: -1 }), trip({ kills: 90000 }), trip({ leader: 'toString' }), trip({ crew: ['chef', 'mallory'] }), trip({ crew: 'chef' }), trip({ score: 0, stops: 0, secs: 0, won: 1 }), {}]) {
    assert.equal((await call('POST', 'horde/2026-12-22', bad, a.token)).status, 400, JSON.stringify(bad));
  }
  assert.equal((await call('POST', 'horde/2026-12-10', trip(), a.token)).status, 400, 'that road is closed');
  // Whoever turns round at the first corner has had their go, but not a day that counts.
  const none = trip({ score: 0, stops: 0, kills: 0, secs: 0, bosses: 0 });
  assert.equal((await call('POST', 'horde/2026-12-22', none, a.token)).saved, true);
  assert.equal((await call('POST', 'horde/2026-12-22', trip(), a.token)).saved, false);
  assert.equal((await call('POST', 'horde/2026-12-22', { ...none, score: 500 }, b.token)).status, 400);
  assert.deepEqual((await call('GET', `table?today=${DAY}`, null, a.token)).players.map((p) => [p.name, p.points, p.streak]), [['Bo', 5, 1], ['Ann', 3, 1]]);
  assert.equal((await call('POST', 'horde/2026-12-25', trip(), a.token)).status, 400, 'and that one isn\u2019t open yet');
  assert.equal((await call('GET', 'horde/nonsense', null, a.token)).status, 404);
});

test('As Advertised: a road with a name has a leaderboard of its own, open to everybody', opts, async () => {
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code);
  const at = 'horde/' + encodeURIComponent('HARD-KEITH');
  assert.equal((await call('POST', at, trip({ won: 1 }), a.token)).saved, true);
  assert.deepEqual((await call('GET', at, null, b.token)).runs.map((r) => [r.name, r.score, r.won]), [['Ann', 21000, true]]);
  assert.equal((await call('POST', 'horde/hard-keith', trip(), b.token)).status, 404, 'one spelling, one leaderboard');
  assert.deepEqual((await call('GET', `table?today=${DAY}`, null, a.token)).players.map((p) => p.points), [0, 0], 'codes are not part of the week');
});

test('As Advertised: on the road of the week your best go counts, and nothing about it is a secret', opts, async () => {
  clock = new Date('2027-01-13T12:00:00Z'); // a Wednesday
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const z = await join('Zed');
  const pa = await phone(), at = 'horde/w2027-01-11', go = async (who, o, where = at) => { const { status, error, ...r } = await call('POST', where, trip(o), who.token); return r; };
  await call('POST', 'push', { subscription: pa.subscription }, a.token);
  assert.deepEqual(await call('GET', at, null, b.token), { status: 200, open: true, runs: [], last: null });
  assert.deepEqual(await go(a, { way: '001021-11' }), { saved: true, score: 21000, place: 1, of: 1, ahead: null });
  assert.deepEqual(await go(a, { score: 9000, stops: 3, way: '0000' }), { saved: false, score: 21000, place: 1, of: 1, ahead: null }, 'one that went wrong does no harm');
  assert.deepEqual((await call('GET', at, null, b.token)).runs.map((r) => [r.name, r.score]), [['Ann', 21000]], 'and everybody can see what there is to beat');
  sent = [];
  assert.deepEqual(await go(b, { score: 20500 }), { saved: true, score: 20500, place: 2, of: 2, ahead: { name: 'Ann', score: 21000 } });
  assert.equal((await pa.inbox()).length, 0);
  assert.deepEqual(await go(b, { score: 23456, stops: 7, won: 1, leader: 'kiki' }), { saved: true, score: 23456, place: 1, of: 2, ahead: null });
  assert.deepEqual((await pa.inbox()).map((m) => [m.title, m.body, m.url]), [['Bo got further than you', 'As Advertised this week: 23,456 points to your 21,000.', 'https://game.test/#horde/w2027-01-11']]);
  await go(b, { score: 30000, stops: 8 });
  assert.equal((await pa.inbox()).length, 1, 'nobody needs to hear that twice');
  await go(z, { score: 50000 });
  const d = await call('GET', at, null, a.token);
  assert.deepEqual(d.runs.map((r) => [r.name, r.score, r.stops, r.won, r.leader, r.way, r.place]), [['Bo', 30000, 8, false, 'nana', null, 1], ['Ann', 21000, 6, false, 'nana', '001021-11', 2]]);
  assert.equal((await call('GET', at + '?scope=all', null, a.token)).runs[0].name, 'Zed');
  // Both of somebody's phones at the same time
  await Promise.all([31000, 33000, 32000].map((score) => go(a, { score })));
  assert.deepEqual((await call('GET', at, null, a.token)).runs.map((r) => [r.name, r.score]), [['Ann', 33000], ['Bo', 30000]]);
  assert.deepEqual((await call('GET', 'table?today=2027-01-13', null, a.token)).players.map((p) => p.points), [0, 0], 'it is no part of the club\u2019s own week');

  // Who was last week's, and for how long a road stays open
  assert.equal((await go(b, {}, 'horde/w2027-01-04')).saved, true, 'somebody who was still busy with it');
  assert.deepEqual((await call('GET', at, null, a.token)).last, { id: b.me.id, name: 'Bo', score: 21000 });
  for (const [day, open] of [['2027-01-09', false], ['2027-01-10', true], ['2027-01-20', true], ['2027-01-21', false]]) {
    clock = new Date(day + 'T12:00:00Z');
    assert.equal((await call('POST', at, trip(), b.token)).status, open ? 200 : 400, day);
  }
  assert.equal((await call('GET', at, null, z.token)).status, 200, 'but you can always look at it');
  for (const bad of ['w2027-01-12', 'w2026-12-28', 'w2027-02-30', 'w', 'W2027-01-11']) for (const how of ['GET', 'POST']) assert.equal((await call(how, `horde/${bad}`, how === 'POST' ? trip() : null, a.token)).status, 404, `${how} ${bad}`);
  clock = new Date('2026-12-23T12:00:00Z');
});

test('As Advertised: a hideout survives two phones, in any order', opts, async () => {
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code);
  const one = Save.fresh('phoneone'), two = Save.fresh('phonetwo');
  Object.assign(one.by.phoneone, { tins: 500, lead: { nana: 400 }, n: { runs: 3, kills: 900 } });
  Object.assign(two.by.phonetwo, { tins: 300, lead: { nana: 100, kiki: 50 }, n: { runs: 1, kills: 200 } });
  one.up = { bunks: 2 }; one.best = { score: 40000, stops: 12, threat: 1 }; one.seen = { 's.chef': 1 };
  two.up = { bunks: 1, range: 1 }; two.best = { score: 52000, stops: 9 }; two.deeds = { start: 1 };

  const first = await call('POST', 'crew', { save: one, played: [DAY, '2026-12-22', '2026-11-01', '2027-02-01', 'soon'] }, a.token);
  assert.deepEqual(Save.tidy(first.save), Save.tidy(one));
  const both = Save.tidy((await call('POST', 'crew', { save: two }, a.token)).save);
  assert.equal(Save.pointsOf(both, 'nana'), 500);
  assert.equal(Save.tale(both).n.kills, 1100);
  assert.deepEqual([both.up, both.best], [{ bunks: 2, range: 1 }, { score: 52000, stops: 12, threat: 1 }]);
  const again = Save.tidy((await call('POST', 'crew', { save: one }, a.token)).save);
  assert.deepEqual([Save.tinsOf(again), Save.pointsOf(again, 'nana')], [Save.tinsOf(both), 500], 'sending it twice does not make you rich');

  // Both at the very same moment
  one.by.phoneone.tins = 700; two.by.phonetwo.tins = 900;
  await Promise.all([call('POST', 'crew', { save: one }, a.token), call('POST', 'crew', { save: two }, a.token), call('POST', 'crew', { save: one }, a.token)]);
  const last = Save.tidy((await call('POST', 'crew', { save: Save.fresh('phoneone') }, a.token)).save);
  assert.deepEqual([last.by.phoneone.tins, last.by.phonetwo.tins], [700, 900]);

  await call('POST', 'crew', { save: { ...Save.fresh('bosphone'), best: { score: 45000, stops: 22, threat: 3 } } }, b.token);
  assert.deepEqual((await call('GET', 'hordes', null, b.token)).players.map((p) => [p.name, p.score, p.stops, p.threat, p.place]), [['Ann', 52000, 12, 1, 1], ['Bo', 45000, 22, 3, 2]]);
  assert.deepEqual((await call('GET', `table?today=${DAY}`, null, a.token)).players.map((p) => [p.name, p.streak]), [['Ann', 2], ['Bo', 0]], 'any finished run keeps a streak going, but not one from last month');
  for (const bad of [undefined, null, 'x', 7, {}, { by: 3 }, { by: null }]) assert.equal((await call('POST', 'crew', { save: bad }, a.token)).status, 400);
  const sly = Save.tidy((await call('POST', 'crew', { save: { v: 1, dev: 'sly', by: { sly: { tins: 'lots', n: { kills: Infinity, '<b>': 3 } } }, up: { bunks: 900, moat: 3 }, deeds: { free: 1 }, best: { score: 1e99 } } }, b.token)).save);
  assert.deepEqual([sly.up, sly.deeds, sly.by.sly.tins, sly.best.score], [{ bunks: 10 }, {}, 0, 1e9]);
});

const swipe = (o = {}) => ({ dmg: 2000, secs: 78, leader: 'nana', crew: ['chef', 'nurse'], ...o });
test('As Advertised: a club wears down its boss together, and everybody gets tins when it falls', opts, async () => {
  clock = new Date('2027-01-05T12:00:00Z');
  const a = await join('Ann'); const b = await join('Bo', a.me.club.code); const c = await join('Cas', a.me.club.code); const z = await join('Zed');
  const pa = await phone(), day = '2027-01-05', week = '2027-01-04', boss = bossOf(week), hp = clubHealth(1, 2);
  await call('POST', 'push', { subscription: pa.subscription }, a.token);
  for (const [who, dev] of [[a, 'aa'], [b, 'bb']]) await call('POST', 'crew', { save: Save.fresh(dev), played: ['2027-01-02'] }, who.token);
  const seen = async (d, who) => { const { status, ...r } = await call('GET', `boss/${d}`, null, who.token); return r; };
  assert.deepEqual(await seen(day, a), { week, boss, level: 1, hp, left: hp, fell: null, players: [], mine: null, last: null }, 'as big as the number of people who were on the road lately');
  await call('POST', 'crew', { save: Save.fresh('cc'), played: ['2027-01-03'] }, c.token);
  assert.equal((await seen('2027-01-04', c)).hp, hp, 'and that stays the way it is');

  assert.deepEqual(await call('POST', `boss/${day}`, swipe(), a.token), { status: 200, saved: true, dmg: 2000, left: hp - 2000, fell: false });
  assert.deepEqual(await call('POST', `boss/${day}`, swipe({ dmg: 9000 }), a.token), { status: 200, saved: false, dmg: 2000, left: hp - 2000, fell: false }, 'one go a day');
  assert.equal((await call('POST', 'boss/2027-01-04', swipe({ dmg: 1000 }), a.token)).left, hp - 3000, 'yesterday still counts');
  const half = await seen(day, b);
  assert.deepEqual([half.left, half.mine, half.players], [hp - 3000, null, [{ id: a.me.id, name: 'Ann', color: a.me.color, dmg: 3000, goes: 2, today: true }]]);
  assert.deepEqual([(await seen(day, a)).mine, (await seen(day, z)).left], [2000, clubHealth(1, 1)], 'every club has its own');
  for (const bad of [{}, swipe({ dmg: -1 }), swipe({ dmg: 1e6 }), swipe({ dmg: 2.5 }), swipe({ secs: 0 }), swipe({ leader: 'toString' }), swipe({ crew: ['mallory'] }), swipe({ crew: 'chef' })]) assert.equal((await call('POST', `boss/${day}`, bad, b.token)).status, 400, JSON.stringify(bad));
  for (const d of ['2027-01-03', '2026-12-28', '2027-01-09', 'nonsense']) { assert.equal((await call('GET', `boss/${d}`, null, b.token)).status, 400, d); assert.equal((await call('POST', `boss/${d}`, swipe(), b.token)).status, 400, d); }
  assert.deepEqual((await call('GET', `table?today=${day}`, null, a.token)).players.map((p) => [p.name, p.streak]), [['Ann', 2], ['Bo', 0], ['Cas', 0]], 'it keeps a streak going');
  const tins = async (who, dev) => Save.tidy((await call('POST', 'crew', { save: Save.fresh(dev) }, who.token)).save).got;
  assert.deepEqual(await tins(a, 'aa'), {});

  // Two people with the last word, at the same time
  sent = [];
  const both = await Promise.all([b, c].map((who) => call('POST', `boss/${day}`, swipe({ dmg: hp - 3000 }), who.token)));
  assert.deepEqual(both.map((r) => r.saved), [true, true]);
  assert.equal(both.filter((r) => r.fell).length, 1);
  const by = both[0].fell ? 'Bo' : 'Cas', down = await seen(day, a);
  assert.deepEqual([down.left, down.fell.by, down.players.length], [0, by, 3]);
  assert.deepEqual((await pa.inbox()).map((m) => [m.title, m.body, m.url]), [[`${BOSSES[boss].name} is down`, `${by} had the last word. That's ${clubTins(1, 2)} tins for you.`, 'https://game.test/#horde/boss']]);
  clock = new Date('2027-01-05T13:00:00Z');
  const late = await join('Dee', a.me.club.code);
  assert.deepEqual([await tins(a, 'aa'), await tins(b, 'bb'), await tins(z, 'zz'), await tins(late, 'dd')], [{ c20270104: clubTins(1, 2) }, { c20270104: clubTins(1, 1) }, {}, {}], 'whoever wasn\u2019t there yet gets nothing');
  assert.equal((await call('POST', 'boss/2027-01-06', swipe({ dmg: 50 }), a.token)).saved, true, 'somebody who was still busy with it');
  assert.deepEqual(await tins(a, 'aa'), { c20270104: clubTins(1, 3) });

  // And the next ones
  clock = new Date('2027-01-11T12:00:00Z');
  const next = await seen('2027-01-11', a);
  assert.deepEqual([next.boss, next.level, next.hp, next.last], [bossOf('2027-01-11'), 2, clubHealth(2, 3), { boss, level: 1, fell: true }]);
  assert.notEqual(next.boss, boss);
  clock = new Date('2027-01-18T12:00:00Z');
  assert.deepEqual((({ level, hp: h, last }) => [level, h, last.fell])(await seen('2027-01-18', a)), [1, clubHealth(1, 3), false], 'that one got away');
  clock = new Date('2026-12-23T12:00:00Z');
});

test('As Advertised: the morning message says who leads, what is odd about the week, and who leaves tonight', opts, async () => {
  const a = await join('Ann'); const pa = await phone();
  await call('POST', 'push', { subscription: pa.subscription }, a.token);
  const morning = async (day) => {
    sent = []; clock = new Date(day + 'T09:30:00Z');
    for (let n = 0; n < 9 && !(await pa.inbox()).length; n++) await app.cron(); // twelve people at a time, and there are more phones in here
    return (await pa.inbox())[0].body;
  };
  const monday = '2027-03-08', boss = mid(BOSSES[bossOf(monday)].name);
  assert.match(await morning(monday), new RegExp(`As Advertised this week: ${RULES[ruleOf(monday)].name.toLowerCase()}, and your club is up against ${boss}\\.`));
  const { left } = await call('POST', `boss/${monday}`, swipe({ dmg: 1234 }), a.token);
  assert.match(await morning('2027-03-10'), new RegExp(`^Star Words.*As Advertised: ${LEADERS[leaderOf('2027-03-10')].name} leads\\.$`));
  assert.match(await morning('2027-03-14'), new RegExp(`^Your club's last chance at ${boss}: ${left.toLocaleString('en-GB')} to go\\.`));
  await call('POST', 'boss/2027-03-14', swipe({ dmg: 9000 }), a.token);
  assert.ok(!/last chance/.test(await morning('2027-03-21')), 'nobody has seen the next one yet');
  clock = new Date('2026-12-23T12:00:00Z');
});
