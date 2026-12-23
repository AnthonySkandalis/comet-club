// Runs the API against a real Postgres. Set TEST_DATABASE_URL to a throwaway database: it gets wiped.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { createApp } from '../worker/src/app.js';
import { b64u, unb64u } from '../worker/src/push.js';
import { courseFor, playHole, addDays } from '../web/js/engine.js';
import { bank, ace, flop } from './helpers.mjs';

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
  app = createApp({ sql, bank, siteUrl: 'https://game.test/', now: () => clock,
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
  assert.equal((await call('GET', `clubs/${a.me.club.code}`)).members, 2);
  assert.equal((await call('GET', 'me')).status, 401);
  assert.equal((await call('GET', 'me', null, 'x'.repeat(43))).status, 401);

  const { code } = await call('POST', 'link', null, a.token);
  const phoneApp = await call('POST', 'link/claim', { code });
  assert.equal((await call('GET', 'me', null, phoneApp.token)).me.id, a.me.id);
  assert.equal((await call('POST', 'link/claim', { code })).status, 404, 'codes work once');
  assert.equal((await call('GET', 'me', null, a.token)).status, 200, 'the first device stays signed in');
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
  assert.deepEqual(await at('2026-12-23T14:00:00Z'), [['Course No. 23 is open'], []]);
  assert.deepEqual(await at('2026-12-23T14:10:00Z'), [[], []]);
  assert.deepEqual(await at('2026-12-24T00:00:00Z'), [[], ['Course No. 24 is open']]);
  await sql`insert into rounds (player_id, day, score, ticks, holes, shots) values (${ny.me.id}, '2026-12-23', 9, 9, '[]', '[]'), (${ny.me.id}, '2026-12-22', 5, 9, '[]', '[]')`;
  assert.deepEqual(await at('2026-12-25T00:10:00Z'), [['Your 2-day streak ends tonight'], ['Course No. 25 is open']]);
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

test('bad requests get tidy answers', opts, async () => {
  const a = await join('Ann');
  for (const [m, p, s] of [['GET', 'nothing', 404], ['GET', 'constructor/x', 404], ['GET', 'holes/abc', 404], ['GET', 'holes/99999999999', 404], ['GET', 'day/not-a-day', 400], ['POST', `day/${addDays(DAY, 2)}`, 400], ['GET', 'clubs/%E0%A4%A', 404]]) {
    assert.equal((await call(m, p, m === 'POST' ? {} : null, a.token)).status, s, `${m} ${p}`);
  }
  const res = await app.handle(new Request('https://api.test/api/join', { method: 'POST', body: '{nope' }));
  assert.equal(res.status, 400);
  assert.equal((await app.handle(new Request('https://api.test/api/me', { method: 'OPTIONS' }))).status, 204);
});
