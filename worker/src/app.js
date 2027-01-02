// The Comet Club API. `sql` is Neon's tagged template; nothing here is Cloudflare-specific.
import { playHole, cleanLevel, courseFor, isDateKey, addDays, dayNumber } from '../../web/js/engine.js';
import { parseCode, rebuild } from '../../web/js/generate.js';
import { solve, isSolved, roomCode, roomOfDay, roomNumber, SIZES, HINT_MS, clock } from '../../web/js/room-engine.js';
import { isSky, wordsCode, wordsNumber, wordsOfDay } from '../../web/js/word-engine.js';
import { EGGS } from '../../web/js/eggs.js';
import { bumpNumber } from '../../web/js/bump-engine.js';
import { isSunday } from '../../web/js/machine-engine.js';
import { mondayOf } from '../../web/js/nine-engine.js';
import { onceRoutes } from './once.js';
import { bumpRoutes, darksEach } from './bump.js';
import { nineRoutes } from './nine.js';
import { hordeRoutes } from './horde.js';
import { leaderOf } from '../../web/js/horde/rules.js';
import { LEADERS, BOSSES, RULES, mid } from '../../web/js/horde/data.js';
import { ruleOf, bossOf, WEEKS } from '../../web/js/horde/week.js';
import { b64u, newVapidKeys, makeSender } from './push.js';

const CLUB_MAX = 60;
const PUSH_MAX = 30; // Cloudflare's free plan allows 50 outgoing requests per call
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
// Subscriptions are URLs we will POST to, so only accept real push services.
const PUSH_HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

class Oops extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const code = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => ALPHABET[b % ALPHABET.length]).join('');
const sha = async (s) => b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const text = (v, max, what) => {
  // Letters, numbers, punctuation and emoji are fine; control characters are not.
  const s = typeof v === 'string' ? v.replace(/[\p{Cc}\u202a-\u202e\u2066-\u2069]/gu, '').replace(/\s+/g, ' ').trim() : '';
  if (!s) throw new Oops(400, `${what} can't be empty`);
  return [...s].slice(0, max).join('');
};
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : lo);
const id = (v) => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw new Oops(404, 'Not found');
  return n;
};
const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a.at(-1)}` : a[0]);
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : 'level par');

export function createApp({ sql, bank, rooms, words, nines, siteUrl, fetcher, now = () => new Date() }) {
  const link = (hash = '') => siteUrl + hash;
  const utcToday = () => now().toISOString().slice(0, 10);
  const parFor = (day) => courseFor(bank, day).reduce((n, l) => n + l.par, 0);

  let vapidCache;
  async function vapid() {
    if (vapidCache) return vapidCache;
    let [row] = await sql`select value from settings where key = 'vapid'`;
    if (!row) {
      // First ever call makes the keys. If two race, both read back the winner.
      await sql`insert into settings (key, value) values ('vapid', ${JSON.stringify(await newVapidKeys())}::jsonb) on conflict do nothing`;
      [row] = await sql`select value from settings where key = 'vapid'`;
    }
    return (vapidCache = row.value);
  }

  /** jobs: [{ endpoint, p256dh, auth, message }] */
  async function deliver(jobs) {
    if (!jobs.length) return 0;
    const send = makeSender(await vapid(), siteUrl, fetcher);
    const dead = [];
    let sent = 0;
    await Promise.all(jobs.slice(0, PUSH_MAX).map(async (j) => {
      try {
        const status = await send(j, j.message);
        if (status === 404 || status === 410) dead.push(j.endpoint);
        else if (status < 300) sent++;
        else console.warn('push refused', status, new URL(j.endpoint).host);
      } catch (e) { console.warn('push failed', e.message); }
    }));
    if (dead.length) await sql`delete from push_subs where endpoint = any(${dead})`;
    return sent;
  }

  async function auth(req) {
    const m = /^Bearer ([\w-]{20,100})$/.exec(req.headers.get('Authorization') || '');
    if (!m) throw new Oops(401, 'Sign in first');
    const [me] = await sql`
      select p.id, p.name, p.color, p.club_id, p.tz, p.notify_daily, p.notify_club, c.name as club_name, c.code as club_code
      from sessions s join players p on p.id = s.player_id join clubs c on c.id = p.club_id
      where s.token_hash = ${await sha(m[1])}`;
    if (!me) throw new Oops(401, 'This device is signed out');
    return me;
  }
  const profile = (p) => ({
    id: p.id, name: p.name, color: p.color, notifyDaily: p.notify_daily, notifyClub: p.notify_club,
    club: { name: p.club_name, code: p.club_code },
  });
  async function newSession(playerId) {
    const token = b64u(crypto.getRandomValues(new Uint8Array(32)));
    await sql`insert into sessions (token_hash, player_id) values (${await sha(token)}, ${playerId})`;
    return token;
  }
  async function clubByCode(raw) {
    const [club] = await sql`select id, name, code from clubs where code = ${String(raw || '').toUpperCase().trim()}`;
    if (!club) throw new Oops(404, "That club code doesn't exist");
    const [{ n }] = await sql`select count(*)::int as n from players where club_id = ${club.id}`;
    return { ...club, members: n };
  }
  async function joinable(raw) {
    const club = await clubByCode(raw);
    if (club.members >= CLUB_MAX) throw new Oops(409, 'That club is full');
    return club;
  }
  async function newClub(name) {
    const [club] = await sql`insert into clubs (code, name) values (${code(6)}, ${name}) returning id, name, code`;
    return club;
  }
  const fullCode = (raw) => {
    const c = parseCode(raw);
    if (!c || c.code !== raw) throw new Oops(404, "That code doesn't work");
    return raw;
  };
  /**
   * Games against the clock. check() makes sure the answer is right, and returns it for safe keeping.
   * Times come from the phone, so a determined cheat gains nothing by also faking a free play puzzle:
   * it only has to be a proper one of the right size.
   */
  const TIMED = {
    room: {
      name: 'Elbow Room', number: roomNumber, code: roomCode,
      check({ day, tier }, body) {
        const n = SIZES[tier];
        const puzzle = day ? roomOfDay(rooms, day) : { n, map: body.map };
        if (!day && (typeof body.map !== 'string' || body.map.length !== n * n || !/^[a-i]+$/.test(body.map) || new Set(body.map).size !== n || !solve(puzzle).done)) throw new Oops(400, "That puzzle doesn't match its code");
        if (!isSolved(puzzle, body.comets)) throw new Oops(400, "Somebody still hasn't got elbow room");
        return body.comets;
      },
    },
    words: {
      name: 'Star Words', number: wordsNumber, code: wordsCode,
      check({ day, tier }, body) {
        const puzzle = day ? wordsOfDay(words, day) : body.sky;
        if (!day && !isSky(puzzle, tier)) throw new Oops(400, "That puzzle doesn't match its code");
        if (!Array.isArray(body.found) || body.found.length !== puzzle.words.length || new Set(body.found).size !== body.found.length || !body.found.every((w) => puzzle.words.includes(w))) throw new Oops(400, 'Some words are still out there');
        return body.found;
      },
    },
  };
  /** { day } for a daily puzzle, { tier } for a code. */
  const timedLevel = (game, raw) => {
    if (isDateKey(raw)) {
      if (TIMED[game].number(raw) < 1) throw new Oops(404, 'No puzzle that day');
      return { day: raw };
    }
    const c = TIMED[game].code(raw);
    if (!c || c.code !== raw) throw new Oops(404, "That code doesn't work");
    return c;
  };
  /** The id is a date for the daily puzzle, or a free play code. */
  const timedRoutes = (game) => ({
    [`GET /api/${game}/:id`]: async ({ me, param, query }) => {
      const level = timedLevel(game, param);
      const all = query.get('scope') === 'all';
      const runs = await sql`
        with ranked as (
          select p.id, p.name, p.color, r.ms, r.hints, rank() over (order by r.ms)::int as place, r.created_at
          from plays r join players p on p.id = r.player_id
          where r.game = ${game} and r.level = ${param} and (${all}::boolean or p.club_id = ${me.club_id})
        ) select id, name, color, ms, hints, place from ranked where place <= 50 or id = ${me.id} order by place, created_at`;
      const secret = level.day && level.day >= addDays(utcToday(), -1) && !runs.some((r) => r.id === me.id);
      return secret ? { open: false, runs: [] } : { open: true, runs };
    },
    [`POST /api/${game}/:id`]: async ({ me, param, body, later }) => {
      const level = timedLevel(game, param);
      const { day } = level;
      if (day) checkDay(day);
      const answer = JSON.stringify(TIMED[game].check(level, body));
      if (!Number.isInteger(body.ms) || body.ms < 1500 || body.ms > 86400000 || !Number.isInteger(body.hints) || body.hints < 0 || body.hints > 20) throw new Oops(400, "That time doesn't look right");
      const ms = body.ms + body.hints * HINT_MS;
      // Your first finish is the one that counts: the second time round you know the answer.
      const [mine] = await sql`insert into plays (game, level, player_id, day, ms, hints, answer)
        values (${game}, ${param}, ${me.id}, ${day ?? null}::date, ${ms}, ${body.hints}, ${answer}::jsonb) on conflict do nothing returning ms`;
      const board = await sql`select r.player_id, r.ms from plays r join players p on p.id = r.player_id
        where r.game = ${game} and r.level = ${param} and p.club_id = ${me.club_id} order by r.ms, r.created_at`;
      const kept = board.find((x) => x.player_id === me.id).ms;
      const place = 1 + board.filter((x) => x.ms < kept).length;
      // Only tell whoever was top until a moment ago.
      const rival = board.find((x) => x.player_id !== me.id);
      if (mine && rival && ms < rival.ms && day) later(tellRival(me, rival, `${TIMED[game].name} No. ${TIMED[game].number(day)}: ${clock(ms)} to your ${clock(rival.ms)}.`, `${game}-${day}`, link(`#${game}/${day}`)));
      return { ms: kept, saved: Boolean(mine), place, of: board.length };
    },
  });
  const checkDay = (day) => {
    const today = utcToday();
    if (!isDateKey(day) || day < addDays(today, -3) || day > addDays(today, 1)) throw new Oops(400, "That day isn't open");
    return day;
  };
  function streakOf(days, today) {
    const have = new Set(days);
    let d = have.has(today) ? today : addDays(today, -1);
    let n = 0;
    while (have.has(d)) { n++; d = addDays(d, -1); }
    return n;
  }

  const shared = { sql, Oops, checkDay, tell, link, now, today: utcToday };
  const once = onceRoutes(shared);

  const routes = {
    ...once.routes,
    ...bumpRoutes(shared),
    ...nineRoutes(shared, nines),
    ...hordeRoutes(shared),
    'GET /api/health': async () => ({ ok: true, push: (await vapid()).publicKey.length > 80 }),
    'GET /api/clubs/:id': async ({ param }) => {
      const c = await clubByCode(param);
      const colors = await sql`select distinct color from players where club_id = ${c.id}`;
      return { name: c.name, code: c.code, members: c.members, colors: colors.map((r) => r.color) };
    },

    'POST /api/join': async ({ body }) => {
      const name = text(body.name, 16, 'Your name');
      const club = body.code ? await joinable(body.code) : await newClub(text(body.clubName, 28, 'The club name'));
      const [p] = await sql`
        insert into players (club_id, name, color, tz) values (${club.id}, ${name}, ${int(body.color, 0, 9)},
          coalesce((select name from pg_timezone_names where name = ${String(body.tz || '')} limit 1), 'UTC'))
        returning id, name, color, notify_daily, notify_club`;
      return { token: await newSession(p.id), me: profile({ ...p, club_name: club.name, club_code: club.code }) };
    },
    'GET /api/me': async ({ me }) => ({ me: profile(me), vapid: (await vapid()).publicKey }),
    'POST /api/me': async ({ me, body }) => {
      const name = body.name === undefined ? me.name : text(body.name, 16, 'Your name');
      const color = body.color === undefined ? me.color : int(body.color, 0, 9);
      const daily = typeof body.notifyDaily === 'boolean' ? body.notifyDaily : me.notify_daily;
      const club = typeof body.notifyClub === 'boolean' ? body.notifyClub : me.notify_club;
      await sql`update players set name = ${name}, color = ${color}, notify_daily = ${daily}, notify_club = ${club} where id = ${me.id}`;
      return { me: profile({ ...me, name, color, notify_daily: daily, notify_club: club }) };
    },
    'POST /api/club': async ({ me, body }) => {
      const club = body.code ? await joinable(body.code) : await newClub(text(body.clubName, 28, 'The club name'));
      await sql`update players set club_id = ${club.id} where id = ${me.id}`;
      return { me: profile({ ...me, club_name: club.name, club_code: club.code }) };
    },

    // Home Screen apps on iPhone start with empty storage, so a short-lived code carries you across.
    'POST /api/link': async ({ me }) => {
      const c = code(8);
      await sql`delete from link_codes where player_id = ${me.id} or expires_at < now()`;
      await sql`insert into link_codes (code, player_id, expires_at) values (${c}, ${me.id}, now() + interval '30 minutes')`;
      return { code: c };
    },
    // Phones forget. Safari does it on purpose, after a week without a visit. A code on a piece of paper gets you back in,
    // as often as you like. mark says which code it is without giving it away, so that a phone never shows you an old one.
    'GET /api/recovery': async ({ me }) => {
      const [row] = await sql`select left(code_hash, 8) as mark from recovery_codes where player_id = ${me.id}`;
      return { mark: row?.mark ?? null };
    },
    'POST /api/recovery': async ({ me }) => {
      const c = code(12), hash = await sha(c);
      await sql`insert into recovery_codes (player_id, code_hash) values (${me.id}, ${hash})
        on conflict (player_id) do update set code_hash = excluded.code_hash, created_at = now()`;
      return { code: c, mark: hash.slice(0, 8) };
    },
    /** Takes both kinds: the short one from your other device, and the long one from that piece of paper. */
    'POST /api/link/claim': async ({ body }) => {
      const given = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (given.length > 8) {
        const hash = await sha(given), [row] = await sql`select player_id from recovery_codes where code_hash = ${hash}`;
        if (!row) throw new Oops(404, "That code doesn't work. Read it once more, or use a newer one if you made one.");
        return { token: await newSession(row.player_id), mark: hash.slice(0, 8) };
      }
      const [row] = await sql`delete from link_codes where code = ${given} and expires_at > now() returning player_id`;
      if (!row) throw new Oops(404, 'That code has expired. Make a new one on your other device.');
      return { token: await newSession(row.player_id) };
    },

    'GET /api/day/:id': async ({ me, param }) => {
      if (!isDateKey(param)) throw new Oops(400, 'Bad date');
      const rows = await sql`
        select p.id, p.name, p.color, r.score, r.ticks, r.holes, r.shots, (n.to_id is not null) as nudged,
          exists (select 1 from push_subs s where s.player_id = p.id) as reachable
        from players p
        left join rounds r on r.player_id = p.id and r.day = ${param}::date
        left join nudges n on n.from_id = ${me.id} and n.to_id = p.id and n.day = ${param}::date
        where p.club_id = ${me.club_id} order by r.score nulls last, r.ticks, p.name`;
      // No spoilers: until you have finished, you only learn who has.
      const open = rows.some((r) => r.id === me.id && r.score !== null) || param < addDays(utcToday(), -1);
      return {
        open,
        players: rows.map((r) => ({
          id: r.id, name: r.name, color: r.color, done: r.score !== null, nudged: r.nudged, reachable: r.reachable,
          ...(open && r.score !== null ? { score: r.score, ticks: r.ticks, holes: r.holes, shots: r.shots } : {}),
        })),
      };
    },
    'POST /api/day/:id': async ({ me, param, body, later }) => {
      const day = checkDay(param);
      const course = courseFor(bank, day);
      if (!Array.isArray(body.shots) || body.shots.length !== course.length) throw new Oops(400, 'Finish all three holes first');
      const results = course.map((level, i) => playHole(level, body.shots[i]));
      if (results.includes(null)) throw new Oops(400, "Those shots don't add up");
      const score = results.reduce((n, r) => n + r.score, 0);
      const ticks = results.reduce((n, r) => n + r.ticks, 0);
      const holes = results.map((r) => ({ s: r.score, t: r.ticks, star: r.star, in: r.holed }));
      // First run counts; sending the same day again changes nothing.
      const [fresh] = await sql`
        insert into rounds (player_id, day, score, ticks, holes, shots)
        values (${me.id}, ${day}::date, ${score}, ${ticks}, ${JSON.stringify(holes)}::jsonb, ${JSON.stringify(body.shots)}::jsonb)
        on conflict do nothing returning score`;
      if (fresh) later(announceRound(me, day, score, ticks));
      return { saved: Boolean(fresh), score, ticks };
    },

    // Leaderboards for one day: the client sorts these by total or by hole.
    'GET /api/board/:id': async ({ me, param, query, later }) => {
      if (!isDateKey(param)) throw new Oops(400, 'Bad date');
      const all = query.get('scope') === 'all';
      const rows = await sql`select p.id, p.name, p.color, r.score, r.ticks, r.holes from rounds r join players p on p.id = r.player_id
        where r.day = ${param}::date and (${all}::boolean or p.club_id = ${me.club_id}) order by r.score, r.ticks limit 500`;
      if (param >= addDays(utcToday(), -1) && !rows.some((r) => r.id === me.id)) {
        const [mine] = await sql`select 1 as x from rounds where player_id = ${me.id} and day = ${param}::date`;
        if (!mine) return { open: false, players: [] };
      }
      // Rounds from before leaderboards have no time per hole. Work it out once and keep it.
      const old = rows.filter((r) => r.holes.some((x) => x.t === undefined)).slice(0, 20);
      if (old.length) {
        const course = courseFor(bank, param);
        const shots = await sql`select player_id, shots from rounds where day = ${param}::date and player_id = any(${old.map((r) => r.id)}::int[])`;
        for (const { player_id, shots: s } of shots) {
          const row = old.find((r) => r.id === player_id);
          row.holes = row.holes.map((x, i) => ({ ...x, t: playHole(course[i], s[i])?.ticks ?? 0 }));
          later(sql`update rounds set holes = ${JSON.stringify(row.holes)}::jsonb where player_id = ${player_id} and day = ${param}::date`);
        }
      }
      return { open: true, players: rows };
    },

    'GET /api/codes/:id': async ({ me, param, query }) => {
      const code = fullCode(param);
      const all = query.get('scope') === 'all';
      const runs = await sql`
        with ranked as (
          select p.id, p.name, p.color, r.score, r.ticks, r.shots, rank() over (order by r.score, r.ticks)::int as place, r.created_at
          from code_runs r join players p on p.id = r.player_id
          where r.code = ${code} and (${all}::boolean or p.club_id = ${me.club_id})
        ) select * from ranked where place <= 50 or id = ${me.id} order by place, created_at`;
      const open = runs.some((r) => r.id === me.id);
      // Replays for the front of the field, once you have a run of your own to put next to them.
      return { open, runs: runs.map(({ created_at, shots, ...r }) => (open && (r.place <= 12 || r.id === me.id) ? { ...r, shots } : r)) };
    },
    'POST /api/codes/:id': async ({ me, param, body, later }) => {
      const code = fullCode(param);
      const { egg } = parseCode(code);
      let level = egg ? EGGS[egg] : (await sql`select level from codes where code = ${code}`)[0]?.level;
      const known = Boolean(level);
      if (!level) {
        const layout = Number.isInteger(body.draw) && body.draw >= 0 && body.draw < 2 ** 32 ? rebuild(code, body.draw) : null;
        if (!layout) throw new Oops(400, "That hole doesn't match its code");
        try { level = cleanLevel({ ...layout, star: body.star }); } catch (e) { throw new Oops(400, e.message); }
      }
      let run = playHole(level, body.shots);
      if (!run?.holed) throw new Oops(400, "Those shots don't add up");
      if (!known) {
        await sql`insert into codes (code, level) values (${code}, ${JSON.stringify(level)}::jsonb) on conflict do nothing`;
        // Someone else may have got there in the same instant: use whichever was kept.
        run = playHole((await sql`select level from codes where code = ${code}`)[0].level, body.shots);
        if (!run?.holed) throw new Oops(400, "Those shots don't add up");
      }
      const [prev] = await sql`select r.score, r.ticks, r.player_id from code_runs r join players p on p.id = r.player_id
        where r.code = ${code} and p.club_id = ${me.club_id} order by r.score, r.ticks, r.created_at limit 1`;
      const [mine] = await sql`
        insert into code_runs (code, player_id, score, ticks, shots)
        values (${code}, ${me.id}, ${run.score}, ${run.ticks}, ${JSON.stringify(body.shots)}::jsonb)
        on conflict (code, player_id) do update set score = excluded.score, ticks = excluded.ticks, shots = excluded.shots, created_at = now()
          where (excluded.score, excluded.ticks) < (code_runs.score, code_runs.ticks)
        returning score`;
      if (mine && prev && prev.player_id !== me.id && (run.score < prev.score || (run.score === prev.score && run.ticks < prev.ticks))) {
        later(tellLoser(me, prev, run, { name: code, tag: `code-${code}`, url: link(`#code/${encodeURIComponent(code)}`) }));
      }
      const [spot] = await sql`select place, of from (
          select r.player_id, rank() over (order by r.score, r.ticks)::int as place, count(*) over ()::int as of
          from code_runs r join players p on p.id = r.player_id where r.code = ${code} and p.club_id = ${me.club_id}) x where player_id = ${me.id}`;
      return { score: run.score, improved: Boolean(mine), ...spot };
    },

    ...timedRoutes('room'),
    ...timedRoutes('words'),

    // The front page: who has played what today. Results stay hidden game by game until you have played.
    'GET /api/suite/:id': async ({ me, param }) => {
      if (!isDateKey(param)) throw new Oops(400, 'Bad date');
      const rows = await sql`
        select p.id, p.name, p.color, g.score as golf, r.ms as room, w.ms as words, (n.to_id is not null) as nudged,
          exists (select 1 from push_subs s where s.player_id = p.id) as reachable,
          (o.player_id is not null) as threw, o.score as once, coalesce(b.tries, 0) as tries, coalesce(b.found, 0) + coalesce(a.hidden, 0) as bump, coalesce(a.looked, 0) as looked, (o.again is false and o.score is null and o.worth < o.was) as moved, l.lost as nine, h.score as horde,
          (select count(*)::int from strays s where s.host_id = p.id and s.week = ${mondayOf(param)}::date and s.fate is null and s.until > ${now().toISOString()}::timestamptz) as door,
          (select count(*)::int from drawings d where d.club_id = ${me.club_id} and d.day = ${param}::date - 1) as hung
        from players p
        left join slides o on o.player_id = p.id and o.day = ${param}::date and o.club_id = p.club_id
        left join (select player_id, count(*)::int as tries, sum(points)::int as found from guesses where day = ${param}::date group by player_id) b on b.player_id = p.id
        left join (select d.player_id, (sum(x.comets) filter (where x.points > 0))::int as hidden, count(*)::int as looked from guesses x join drawings d on d.id = x.dark where x.day = ${param}::date group by d.player_id) a on a.player_id = p.id
        left join rounds g on g.player_id = p.id and g.day = ${param}::date
        left join plays r on r.player_id = p.id and r.game = 'room' and r.level = ${param}
        left join plays w on w.player_id = p.id and w.game = 'words' and w.level = ${param}
        left join nines l on l.player_id = p.id and l.day = ${param}::date
        left join horde_runs h on h.player_id = p.id and h.level = ${param}
        left join nudges n on n.from_id = ${me.id} and n.to_id = p.id and n.day = ${param}::date
        where p.club_id = ${me.club_id} order by p.name`;
      const past = param < addDays(utcToday(), -1);
      for (const r of rows) if (r.tries < darksEach(r.hung)) r.bump = null;
      const mine = rows.find((x) => x.id === me.id) || {};
      const show = (key, v) => (v === null ? { done: false } : past || mine[key] !== null ? { done: true, result: v } : { done: true });
      return {
        // For your own cards: how much is waiting in the dark, how many came looking for yours, whether your stone was pushed, and who is at your door.
        darks: darksEach(rows[0].hung), looked: mine.looked, again: Boolean(mine.moved && !past), door: mine.door,
        players: rows.map((r) => ({
          id: r.id, name: r.name, color: r.color, nudged: r.nudged, reachable: r.reachable, ...Object.fromEntries(['golf', 'room', 'words', 'bump', 'nine', 'horde'].map((k) => [k, show(k, r[k])])),
          // Nobody knows how the stones end up until the day is over.
          once: { done: r.threw, ...(r.once === null ? {} : { result: r.once }) },
        })),
      };
    },

    'GET /api/table': async ({ me, query }) => {
      const today = isDateKey(query.get('today')) ? query.get('today') : utcToday();
      const monday = addDays(today, -((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7));
      const from = addDays(monday, -7); // last week too: Sunday's slide only ends once the new week has begun
      const to = addDays(monday, 6);
      await once.settleDue(me.club_id, 7);
      const rows = await sql`
        with bumps as (
          select g.player_id, g.day, g.points as n, g.points as found from guesses g join players p on p.id = g.player_id
          where p.club_id = ${me.club_id} and g.day between ${from}::date and ${to}::date
          union all
          select d.player_id, g.day, g.comets, 0 from guesses g join drawings d on d.id = g.dark join players p on p.id = d.player_id
          where p.club_id = ${me.club_id} and g.points > 0 and g.day between ${from}::date and ${to}::date
        ), ranked as (
          select r.player_id, r.day, rank() over (partition by r.day order by r.score, r.ticks) as place
          from rounds r join players p on p.id = r.player_id
          where p.club_id = ${me.club_id} and r.day between ${from}::date and ${to}::date
          union all
          select r.player_id, r.day, rank() over (partition by r.game, r.day order by r.ms) as place
          from plays r join players p on p.id = r.player_id
          where p.club_id = ${me.club_id} and r.day between ${from}::date and ${to}::date
          union all
          select player_id, day, rank() over (partition by day order by sum(n) desc, sum(found) desc) as place from bumps group by player_id, day
          union all
          select r.player_id, r.day, rank() over (partition by r.day order by r.score desc, r.dist) as place
          from slides r join players p on p.id = r.player_id
          where p.club_id = ${me.club_id} and r.score is not null and r.day between ${from}::date and ${to}::date
          union all
          select r.player_id, r.day, rank() over (partition by r.day order by r.score desc, r.ticks desc) as place
          from machines r join players p on p.id = r.player_id
          where p.club_id = ${me.club_id} and r.done and r.day between ${from}::date and ${to}::date
          union all
          select r.player_id, r.day, rank() over (partition by r.day order by r.lost) as place
          from nines r join players p on p.id = r.player_id
          where p.club_id = ${me.club_id} and r.played = r.day and r.day between ${from}::date and ${to}::date
          union all
          select r.player_id, r.day, rank() over (partition by r.day order by r.score desc) as place
          from horde_runs r join players p on p.id = r.player_id
          where p.club_id = ${me.club_id} and r.score > 0 and r.day between ${from}::date and ${to}::date
        ), scored as (
          select player_id, day >= ${monday}::date as this, case place when 1 then 5 when 2 then 3 when 3 then 2 else 1 end as pts, place = 1 as won from ranked
        ), points as (
          select player_id, (sum(pts) filter (where this))::int as points, (count(*) filter (where this))::int as played,
            (count(*) filter (where this and won))::int as wins, (sum(pts) filter (where not this))::int as last
          from scored group by player_id
        )
        select p.id, p.name, p.color, coalesce(t.points, 0) as points, coalesce(t.played, 0) as played, coalesce(t.wins, 0) as wins, coalesce(t.last, 0) as last,
          array(select to_char(r.day, 'YYYY-MM-DD') from active_days r where r.player_id = p.id and r.day > ${today}::date - 400) as days
        from players p left join points t on t.player_id = p.id
        where p.club_id = ${me.club_id} order by points desc, wins desc, p.name`;
      return { monday, players: rows.map(({ days, ...r }) => ({ ...r, streak: streakOf(days, today) })) };
    },

    'POST /api/nudge/:id': async ({ me, param, body, later }) => {
      const day = checkDay(body.day);
      const [row] = await sql`
        insert into nudges (from_id, to_id, day)
        select ${me.id}::int, p.id, ${day}::date from players p where p.id = ${id(param)} and p.club_id = ${me.club_id} and p.id <> ${me.id}
          and not exists (select 1 from active_days r where r.player_id = p.id and r.day = ${day}::date)
        on conflict do nothing returning to_id`;
      if (row) {
        later((async () => {
          const subs = await sql`select s.endpoint, s.p256dh, s.auth from push_subs s join players p on p.id = s.player_id
            where p.id = ${row.to_id} and p.notify_club`;
          await deliver(subs.map((s) => ({ ...s, message: { title: `${me.name} is waiting for you`, body: "You haven't played anything today.", tag: 'nudge', url: link() } })));
        })());
      }
      return { sent: Boolean(row) };
    },

    'GET /api/holes': async ({ me }) => {
      const rows = await sql`
        select h.id, h.name, h.level, h.author_id, a.name as author, a.color as author_color,
          (select count(*)::int from hole_runs r join players p on p.id = r.player_id and p.club_id = ${me.club_id} where r.hole_id = h.id) as runs,
          b.score as best, b.name as best_name, b.player_id as best_id, m.score as mine
        from holes h join players a on a.id = h.author_id
        left join lateral (select r.score, r.player_id, p.name from hole_runs r join players p on p.id = r.player_id
          where r.hole_id = h.id order by r.score, r.ticks, r.created_at limit 1) b on true
        left join hole_runs m on m.hole_id = h.id and m.player_id = ${me.id}
        where h.club_id = ${me.club_id} order by h.id desc limit 60`;
      return { holes: rows };
    },
    'POST /api/holes': async ({ me, body, later }) => {
      const name = text(body.name, 28, 'The hole name');
      let level;
      try { level = cleanLevel(body.level); } catch (e) { throw new Oops(400, e.message); }
      const run = playHole(level, body.shots);
      if (!run?.holed) throw new Oops(400, 'You have to sink your own hole before you can publish it');
      const [{ n }] = await sql`select count(*)::int as n from holes where author_id = ${me.id} and created_at > now() - interval '1 day'`;
      if (n >= 10) throw new Oops(429, "That's ten holes today. Let everyone catch up!");
      const [hole] = await sql`
        with h as (insert into holes (club_id, author_id, name, level) values (${me.club_id}, ${me.id}, ${name}, ${JSON.stringify(level)}::jsonb) returning id)
        insert into hole_runs (hole_id, player_id, score, ticks, shots)
        select id, ${me.id}::int, ${run.score}::int, ${run.ticks}::int, ${JSON.stringify(body.shots)}::jsonb from h returning hole_id`;
      later(tellClub(me, () => ({
        title: `${me.name} built a hole`, body: `“${name}”. The builder took ${run.score}. Can you beat that?`, tag: `hole-${hole.hole_id}`, url: link(`#hole/${hole.hole_id}`),
      })));
      return { id: hole.hole_id };
    },
    'GET /api/holes/:id': async ({ me, param }) => {
      const holeId = id(param);
      const [hole] = await sql`select h.id, h.name, h.level, h.author_id, a.name as author from holes h join players a on a.id = h.author_id
        where h.id = ${holeId} and h.club_id = ${me.club_id}`;
      if (!hole) throw new Oops(404, "That hole isn't in your club");
      const runs = await sql`select p.id, p.name, p.color, r.score, r.ticks, r.shots from hole_runs r join players p on p.id = r.player_id
        where r.hole_id = ${holeId} order by r.score, r.ticks, r.created_at`;
      const open = runs.some((r) => r.id === me.id);
      return { hole, open, runs: open ? runs : runs.map(({ shots, ...r }) => r) };
    },
    'DELETE /api/holes/:id': async ({ me, param }) => {
      const [gone] = await sql`delete from holes where id = ${id(param)} and author_id = ${me.id} returning id`;
      if (!gone) throw new Oops(404, 'You can only delete holes you built');
      return { ok: true };
    },
    'POST /api/holes/:id': async ({ me, param, body, later }) => {
      const holeId = id(param);
      const [hole] = await sql`select id, name, level from holes where id = ${holeId} and club_id = ${me.club_id}`;
      if (!hole) throw new Oops(404, "That hole isn't in your club");
      const run = playHole(hole.level, body.shots);
      if (!run) throw new Oops(400, "Those shots don't add up");
      const [prev] = await sql`select r.score, r.ticks, r.player_id from hole_runs r where r.hole_id = ${holeId} order by r.score, r.ticks, r.created_at limit 1`;
      const [mine] = await sql`
        insert into hole_runs (hole_id, player_id, score, ticks, shots)
        values (${holeId}, ${me.id}, ${run.score}, ${run.ticks}, ${JSON.stringify(body.shots)}::jsonb)
        on conflict (hole_id, player_id) do update set score = excluded.score, ticks = excluded.ticks, shots = excluded.shots, created_at = now()
          where (excluded.score, excluded.ticks) < (hole_runs.score, hole_runs.ticks)
        returning score`;
      const record = Boolean(mine && prev && (run.score < prev.score || (run.score === prev.score && run.ticks < prev.ticks)));
      if (record && prev.player_id !== me.id) {
        later(tellLoser(me, prev, run, { name: `“${hole.name}”`, tag: `hole-${holeId}`, url: link(`#hole/${holeId}`) }));
      }
      return { score: run.score, improved: Boolean(mine), record };
    },

    'POST /api/push': async ({ me, body }) => {
      const s = body.subscription || {};
      let host = '';
      try { const u = new URL(s.endpoint); if (u.protocol === 'https:') host = u.hostname; } catch { /* rejected below */ }
      const okKeys = /^[\w-]{80,100}$/.test(s.keys?.p256dh || '') && /^[\w-]{16,40}$/.test(s.keys?.auth || '');
      if (!PUSH_HOSTS.test(host) || !okKeys || s.endpoint.length > 1000) throw new Oops(400, "This browser's notifications aren't supported");
      await sql`insert into push_subs (endpoint, player_id, p256dh, auth) values (${s.endpoint}, ${me.id}, ${s.keys.p256dh}, ${s.keys.auth})
        on conflict (endpoint) do update set player_id = excluded.player_id, p256dh = excluded.p256dh, auth = excluded.auth`;
      const sent = body.test
        ? await deliver([{ endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth, message: { title: "You're on the list", body: "Comet Club will tap you on the shoulder when it matters.", tag: 'hello', url: link() } }])
        : 0;
      return { ok: true, sent };
    },
    'DELETE /api/push': async ({ me, body }) => {
      await sql`delete from push_subs where endpoint = ${String(body.endpoint || '')} and player_id = ${me.id}`;
      return { ok: true };
    },
  };
  const PUBLIC = new Set(['GET /api/health', 'GET /api/clubs/:id', 'POST /api/join', 'POST /api/link/claim']);

  /** list: [{ to: player id, title, body, tag, url }]. Reaches those who want to hear club news. */
  async function tell(list) {
    const subs = await sql`select s.endpoint, s.p256dh, s.auth, p.id as player_id from push_subs s join players p on p.id = s.player_id
      where p.id = any(${list.map((m) => m.to)}::int[]) and p.notify_club`;
    await deliver(subs.map((s) => { const { to, ...message } = list.find((m) => m.to === s.player_id); return { ...s, message }; }));
  }
  async function tellRival(me, rival, body, tag, url) {
    const subs = await sql`select s.endpoint, s.p256dh, s.auth from push_subs s join players p on p.id = s.player_id
      where p.id = ${rival.player_id} and p.notify_club`;
    await deliver(subs.map((s) => ({ ...s, message: { title: `${me.name} beat your time`, body, tag, url } })));
  }
  async function tellLoser(me, prev, run, { name, tag, url }) {
    const subs = await sql`select s.endpoint, s.p256dh, s.auth from push_subs s join players p on p.id = s.player_id
      where p.id = ${prev.player_id} and p.notify_club`;
    const how = run.score < prev.score ? `${run.score} to your ${prev.score}` : 'same score, faster flight';
    await deliver(subs.map((s) => ({ ...s, message: { title: `${me.name} took your record`, body: `${name}: ${how}.`, tag, url } })));
  }
  async function tellClub(me, messageFor) {
    const subs = await sql`select s.endpoint, s.p256dh, s.auth, p.id as player_id from push_subs s join players p on p.id = s.player_id
      where p.club_id = ${me.club_id} and p.id <> ${me.id} and p.notify_club`;
    await deliver(subs.map((s) => ({ ...s, message: messageFor(s) })).filter((j) => j.message));
  }
  async function announceRound(me, day, score, ticks) {
    const rounds = await sql`select r.player_id, r.score, r.ticks from rounds r join players p on p.id = r.player_id
      where p.club_id = ${me.club_id} and r.day = ${day}::date and p.id <> ${me.id}`;
    const others = new Map(rounds.map((r) => [r.player_id, r]));
    const rel = signed(score - parFor(day));
    await tellClub(me, ({ player_id }) => {
      const theirs = others.get(player_id);
      if (theirs) {
        const beaten = score < theirs.score || (score === theirs.score && ticks < theirs.ticks);
        if (!beaten) return null;
        return {
          title: `${me.name} just beat you`, tag: `day-${day}`, url: link('#race'),
          body: score < theirs.score ? `${score} to your ${theirs.score} on course No. ${dayNumber(day)}.` : `Same score, faster flight, on course No. ${dayNumber(day)}.`,
        };
      }
      // Only the first finisher of the day wakes up people who have yet to play.
      if (others.size) return null;
      return { title: `${me.name} is first in the clubhouse`, body: `Finished at ${rel}. Your turn.`, tag: `day-${day}`, url: link() };
    });
  }

  /** Every hour (see wrangler.toml): 9am "new course" and 7pm "save your streak", in each player's own time zone. */
  async function cron() {
    await once.settleDue();
    const morning = await sql`
      with due as (
        select p.id, (${now().toISOString()}::timestamptz at time zone p.tz) as local from players p
        where p.notify_daily and exists (select 1 from push_subs s where s.player_id = p.id)
      ), claimed as (
        update players p set last_morning = d.local::date from (
          select due.id, due.local from due join players q on q.id = due.id
          where extract(hour from due.local) between 9 and 11 and q.last_morning is distinct from due.local::date
            and not exists (select 1 from active_days r where r.player_id = due.id and r.day = due.local::date)
          limit 12) d
        where p.id = d.id returning p.id, p.club_id, to_char(d.local, 'YYYY-MM-DD') as day
      ) select c.id, c.day, s.endpoint, s.p256dh, s.auth,
          (select count(*)::int from drawings d where d.club_id = c.club_id and d.player_id <> c.id and d.day = c.day::date - 1) as hung,
          (select count(*)::int from drawings d where d.player_id = c.id and d.day = c.day::date - 1) as drew,
          exists (select 1 from slides o where o.player_id = c.id and o.day = c.day::date - 1 and o.score is not null) as slid,
          (select jsonb_build_object('names', jsonb_agg(w.name order by w.name), 'home', max(w.home)) from (
            select q.name, nine_score(l) as home, rank() over (order by nine_rank(l) desc) as place from litters l join players q on q.id = l.player_id
            where q.club_id = c.club_id and l.week = c.day::date - 7) w where w.place = 1) as won,
          (select count(*)::int from litters l, jsonb_array_elements(l.run -> 'lost') with ordinality x(v, i)
            where l.player_id = c.id and l.week = c.day::date - 6 and x.v = 'null'::jsonb and x.i > l.first) as missing,
          (select jsonb_build_object('boss', b.boss, 'left', b.hp - (select coalesce(sum(s.dmg), 0) from swings s where s.club_id = b.club_id and s.week = b.week)) from club_bosses b
            where b.club_id = c.club_id and b.week = c.day::date - 6 and b.fell_at is null) as boss
        from claimed c join push_subs s on s.player_id = c.id`;
    const evening = await sql`
      with due as (
        select p.id, (${now().toISOString()}::timestamptz at time zone p.tz) as local from players p
        where p.notify_daily and exists (select 1 from push_subs s where s.player_id = p.id)
      ), claimed as (
        update players p set last_evening = d.local::date from (
          select due.id, due.local from due join players q on q.id = due.id
          where extract(hour from due.local) between 19 and 21 and q.last_evening is distinct from due.local::date
            and not exists (select 1 from active_days r where r.player_id = due.id and r.day = due.local::date)
            and 2 = (select count(*) from active_days r where r.player_id = due.id and r.day in (due.local::date - 1, due.local::date - 2))
          limit 8) d
        where p.id = d.id returning p.id, to_char(d.local, 'YYYY-MM-DD') as day
      ) select c.id, c.day, s.endpoint, s.p256dh, s.auth,
          array(select to_char(r.day, 'YYYY-MM-DD') from active_days r where r.player_id = c.id) as days
        from claimed c join push_subs s on s.player_id = c.id`;
    const jobs = [
      ...morning.map((m) => {
        const names = courseFor(bank, m.day).map((l) => l.name);
        const darks = Math.min(m.hung, darksEach(m.hung + m.drew));
        // There is only a week that ended yesterday on Mondays, and only one that ends tonight on Sundays.
        const fresh = mondayOf(m.day) === m.day && m.day >= WEEKS;
        const body = [m.won.home > 0 && `${m.won.names.length > 3 ? `${m.won.names.length} of you` : list(m.won.names)} won Nine Lives with ${m.won.home} ${m.won.home === 1 ? 'cat' : 'cats'}. Today everybody has nine again.`,
          m.missing > 0 && `Nine Lives: ${m.missing} ${m.missing === 1 ? 'grid' : 'grids'} left until midnight.`,
          m.boss?.left > 0 && `Your club's last chance at ${mid(BOSSES[m.boss.boss].name)}: ${m.boss.left.toLocaleString('en-GB')} to go.`,
          fresh && `As Advertised this week: ${RULES[ruleOf(m.day)].name.toLowerCase()}, and your club is up against ${mid(BOSSES[bossOf(m.day)].name)}.`,
          m.slid && "Last night's slide is ready to watch.", isSunday(m.day) && bumpNumber(m.day) > 1 && 'The Sunday Machine is open.',
          `Star Words: “${wordsOfDay(words, m.day).clue}”.`, `Golf: ${names[0]}, ${names[1]} and ${names[2]}.`, `As Advertised: ${LEADERS[leaderOf(m.day)].name} leads.`];
        return { ...m, message: { title: darks ? `${darks === 1 ? 'A drawing is' : `${darks} drawings are`} waiting in the dark` : "Today's games are open", body: body.filter(Boolean).slice(0, 4).join(' '), tag: `day-${m.day}`, url: link() } };
      }),
      ...evening.map((m) => ({
        ...m, message: { title: `Your ${streakOf(m.days, m.day)}-day streak ends tonight`, body: "One game and it's safe.", tag: `day-${m.day}`, url: link() },
      })),
    ];
    return deliver(jobs);
  }

  const CORS = {
    'Access-Control-Allow-Origin': '*', // safe: auth is a bearer token, never a cookie
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Max-Age': '86400',
  };
  const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

  async function handle(req, later = (p) => p) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    try {
      const url = new URL(req.url);
      const parts = url.pathname.split('/').filter(Boolean);
      const path = '/' + parts.join('/');
      let key = `${req.method} ${path}`;
      let param;
      if (!Object.hasOwn(routes, key) && parts.length === 3) {
        param = decodeURIComponent(parts[2]);
        key = `${req.method} /${parts[0]}/${parts[1]}/:id`;
      }
      if (!Object.hasOwn(routes, key)) throw new Oops(404, 'Not found');
      let body = {};
      if (req.method !== 'GET') {
        const raw = await req.text();
        if (raw.length > (key === 'POST /api/crew' ? 80000 : 20000)) throw new Oops(413, 'Too big'); // a hideout grows with every device
        try { body = raw ? JSON.parse(raw) : {}; } catch { throw new Oops(400, 'Bad JSON'); }
        if (!body || typeof body !== 'object') throw new Oops(400, 'Bad JSON');
      }
      const me = PUBLIC.has(key) ? null : await auth(req);
      const quiet = (p) => later(p.catch((e) => console.error('background job failed', e)));
      return reply(await routes[key]({ me, param, body, query: url.searchParams, later: quiet }));
    } catch (e) {
      if (e instanceof Oops) return reply({ error: e.message }, e.status);
      if (e instanceof URIError) return reply({ error: 'Not found' }, 404);
      console.error(e);
      return reply({ error: 'The clubhouse is having a moment. Try again.' }, 500);
    }
  }
  return { handle, cron };
}
