// As Advertised on the server: what somebody has built up, kept safe between devices, who got how far on the road of the
// day and on the one of the week, and what is left of the boss of a club. Fights happen on the phone and are too long to
// play back, so like the times in the puzzles they are taken at their word, as long as they could have happened.
import { tidy, merge, tale } from '../../web/js/horde/save.js';
import { LEADERS, SPECIALISTS, THREATS, BOSSES } from '../../web/js/horde/data.js';
import { legsOf } from '../../web/js/horde/run.js';
import { mondayOf, weekId, weekIn, bossOf, clubHealth, clubTins, clubKey, WEEKS } from '../../web/js/horde/week.js';
import { isDateKey, addDays } from '../../web/js/engine.js';
import { parseCode } from '../../web/js/generate.js';

const LIMITS = { score: 2e7, stops: 999, kills: 2e6, bosses: 200, most: 500, level: 999, secs: 200000 };

/** A zombie is worth something, a stop a little more, and a win quite a lot. */
const most = (stops, kills) => (stops ? 20000 + stops * 9000 + kills * 700 : 0);
/** Could this have happened? Whoever gives up before the first stop has had their go too, and gets nothing for it. */
export const believable = (r) => Object.keys(LIMITS).every((k) => Number.isInteger(r[k]) && r[k] >= 0 && r[k] <= LIMITS[k])
  && (r.score ? r.stops >= 1 && r.secs >= 3 : !r.won && !r.bosses) && typeof r.leader === 'string' && Object.hasOwn(LEADERS, r.leader)
  && Array.isArray(r.crew) && r.crew.length <= 12 && r.crew.every((s) => typeof s === 'string' && Object.hasOwn(SPECIALISTS, s))
  && r.score <= most(r.stops, r.kills) && r.kills <= 3000 + r.secs * 60;
/** A go at the boss of the club. The best anybody can do in seventy seconds is about half of this. */
export const possible = (r) => Number.isInteger(r.dmg) && r.dmg >= 0 && r.dmg <= 30000 && Number.isInteger(r.secs) && r.secs >= 3 && r.secs <= 600 && typeof r.leader === 'string' && Object.hasOwn(LEADERS, r.leader)
  && Array.isArray(r.crew) && r.crew.length <= 12 && r.crew.every((s) => typeof s === 'string' && Object.hasOwn(SPECIALISTS, s));

/** The stops somebody was at, for their flag on the map. A run without one, or with one that can't be right, still counts. */
const wayIn = (r) => (legsOf(typeof r.way === 'string' ? r.way : '').reduce((n, l) => n + l.lanes.length, 0) === r.stops && r.stops ? r.way : undefined);

export function hordeRoutes({ sql, Oops, tell, link, today, checkDay }) {
  /** A date for the road of the day, a w and a Monday for the one of the week, or the code of any other. */
  const levelOf = (raw) => {
    if (isDateKey(raw)) return { day: raw };
    const week = weekIn(raw);
    if (week) return { week };
    if (parseCode(raw, 1, false)?.code !== raw) throw new Oops(404, "That code doesn't work");
    return {};
  };

  /** The boss a club has in a week. It is as big as the number of people who had a go at the last ones, or for the first one, who were on the road lately. */
  async function clubBoss(club, week) {
    const look = () => sql`select b.boss, b.level, b.hp, b.fell_at, b.fell_by, f.name as by, (select coalesce(sum(s.dmg), 0)::int from swings s where s.club_id = b.club_id and s.week = b.week) as done
      from club_bosses b left join players f on f.id = b.fell_by where b.club_id = ${club} and b.week = ${week}::date`;
    const [there] = await look();
    if (there) return there;
    const [last] = await sql`select level, fell_at is not null as fell from club_bosses where club_id = ${club} and week < ${week}::date order by week desc limit 1`;
    const level = last ? Math.max(1, last.level + (last.fell ? 1 : -1)) : 1, since = addDays(week, -14);
    const [{ n }] = last ? await sql`select count(distinct player_id)::int as n from swings where club_id = ${club} and day >= ${since}::date`
      : await sql`select count(distinct d.player_id)::int as n from horde_days d join players p on p.id = d.player_id where p.club_id = ${club} and d.day >= ${since}::date`;
    await sql`insert into club_bosses (club_id, week, boss, level, hp) values (${club}, ${week}::date, ${bossOf(week)}, ${level}, ${clubHealth(level, n)}) on conflict do nothing`;
    return (await look())[0];
  }
  /** Tins for every boss of your club that fell while you were in it. */
  async function prizes(me) {
    const rows = await sql`select to_char(b.week, 'YYYY-MM-DD') as week, b.level, (select count(*)::int from swings s where s.player_id = ${me.id} and s.club_id = b.club_id and s.week = b.week) as goes
      from club_bosses b join players p on p.id = ${me.id} where b.club_id = p.club_id and b.fell_at > p.created_at and b.week >= ${addDays(today(), -60)}::date`;
    return Object.fromEntries(rows.map((r) => [clubKey(r.week), clubTins(r.level, r.goes)]));
  }

  return {
    /** { save, played }: everything your phone has, and the days on which you finished a run. You get back what all of your devices have together. */
    'POST /api/crew': async ({ me, body }) => {
      const theirs = tidy(body.save);
      if (!theirs) throw new Oops(400, "That doesn't look like a hideout");
      const days = [...new Set(Array.isArray(body.played) ? body.played : [])].filter((d) => isDateKey(d) && d >= addDays(today(), -7) && d <= addDays(today(), 1));
      if (days.length) await sql`insert into horde_days (player_id, day) select ${me.id}::int, d from unnest(${days}::date[]) d on conflict do nothing`;
      const won = await prizes(me);
      // Another device may be doing the same thing right now. Whoever comes second starts from what the first one left.
      for (let i = 0; i < 5; i++) {
        const [row] = await sql`select save, turn from crews where player_id = ${me.id}`;
        const save = merge(merge(theirs, { by: {}, got: won }), row && tidy(row.save));
        const { score = 0, stops = 0, threat = 0 } = save.best, record = Math.min(LIMITS.score, score, most(stops, tale(save).n.kills));
        const [kept] = await sql`insert into crews (player_id, save, turn, score, stops, threat)
          values (${me.id}, ${JSON.stringify(save)}::jsonb, 1, ${record}, ${Math.min(LIMITS.stops, stops)}, ${Math.min(THREATS.length + 1, threat)})
          on conflict (player_id) do update set save = excluded.save, turn = crews.turn + 1, score = excluded.score, stops = excluded.stops, threat = excluded.threat, updated_at = now()
            where crews.turn = ${row?.turn ?? 0} returning turn`;
        if (kept) return { save };
      }
      throw new Oops(409, 'Everybody is in the hideout at once. Try again.');
    },

    // Records: everybody's best run of their own. threat is one more than the level they won at, and 0 without a win.
    'GET /api/hordes': async ({ me, query }) => {
      const all = query.get('scope') === 'all';
      const players = await sql`with ranked as (
          select p.id, p.name, p.color, c.score, c.stops, c.threat, rank() over (order by c.score desc)::int as place, c.updated_at
          from crews c join players p on p.id = c.player_id where c.score > 0 and (${all}::boolean or p.club_id = ${me.club_id})
        ) select id, name, color, score, stops, threat, place from ranked where place <= 50 or id = ${me.id} order by place, updated_at`;
      return { players };
    },

    'GET /api/horde/:id': async ({ me, param, query }) => {
      const { day, week } = levelOf(param);
      const all = query.get('scope') === 'all';
      const runs = await sql`with ranked as (
          select p.id, p.name, p.color, r.score, r.stops, r.kills, r.won, r.facts ->> 'leader' as leader, r.facts ->> 'way' as way, rank() over (order by r.score desc)::int as place, r.created_at
          from horde_runs r join players p on p.id = r.player_id where r.level = ${param} and (${all}::boolean or p.club_id = ${me.club_id})
        ) select id, name, color, score, stops, kills, won, leader, way, place from ranked where place <= 50 or id = ${me.id} order by place, created_at`;
      if (week) { // and who got furthest on the one before
        const [last] = await sql`select p.id, p.name, r.score from horde_runs r join players p on p.id = r.player_id
          where r.level = ${weekId(addDays(week, -7))} and r.score > 0 and (${all}::boolean or p.club_id = ${me.club_id}) order by r.score desc, r.created_at limit 1`;
        return { open: true, runs, last: last || null };
      }
      const secret = day && day >= addDays(today(), -1) && !runs.some((r) => r.id === me.id);
      return secret ? { open: false, runs: [] } : { open: true, runs };
    },
    /** One finished run. The first one counts, because after that you know what's round the corner. On the road of the week you're supposed to, and there it's the best one. */
    'POST /api/horde/:id': async ({ me, param, body, later }) => {
      const { day, week } = levelOf(param);
      if (day) checkDay(day);
      if (week && (week > addDays(today(), 1) || today() > addDays(week, 9))) throw new Oops(400, 'That road is closed');
      if (!believable(body)) throw new Oops(400, "That run doesn't add up");
      const { score, stops, kills, bosses, most, level, secs, leader, crew } = body, way = wayIn(body);
      const [mine] = await sql`with was as (select score from horde_runs where level = ${param} and player_id = ${me.id})
        insert into horde_runs (level, player_id, day, score, stops, kills, won, facts)
        values (${param}, ${me.id}, ${day ?? null}::date, ${score}, ${stops}, ${kills}, ${Boolean(body.won)}, ${JSON.stringify({ bosses, most, level, secs, leader, crew, way })}::jsonb)
        on conflict (level, player_id) do update set score = excluded.score, stops = excluded.stops, kills = excluded.kills, won = excluded.won, facts = excluded.facts, created_at = now()
          where ${Boolean(week)}::boolean and excluded.score > horde_runs.score
        returning coalesce((select score from was), 0) as was`;
      const board = await sql`select r.player_id, r.score, p.name from horde_runs r join players p on p.id = r.player_id
        where r.level = ${param} and p.club_id = ${me.club_id} order by r.score desc, r.created_at`;
      const kept = board.find((r) => r.player_id === me.id).score;
      const rival = board.find((r) => r.player_id !== me.id);
      // Only tell whoever was in front until a moment ago.
      if (mine && (day || week) && rival && score > rival.score && mine.was <= rival.score) {
        later(tell([{ to: rival.player_id, title: `${me.name} got further than you`, body: `As Advertised${week ? ' this week' : ''}: ${score.toLocaleString('en-GB')} points to your ${rival.score.toLocaleString('en-GB')}.`, tag: `horde-${param}`, url: link(`#horde/${param}`) }]));
      }
      const above = board.filter((r) => r.score > kept), next = above.at(-1);
      return { saved: Boolean(mine), score: kept, place: 1 + above.length, of: board.length, ...(week && { ahead: next ? { name: next.name, score: next.score } : null }) };
    },

    // The boss of your club, this week, and who did what to it. The day is yours: it may not be Monday everywhere.
    'GET /api/boss/:id': async ({ me, param }) => {
      const week = mondayOf(checkDay(param));
      if (week < WEEKS) throw new Oops(400, "There isn't one yet");
      const { boss, level, hp, fell_at, by, done } = await clubBoss(me.club_id, week);
      const players = await sql`select p.id, p.name, p.color, sum(s.dmg)::int as dmg, count(*)::int as goes, bool_or(s.day = ${param}::date) as today from swings s join players p on p.id = s.player_id
        where s.club_id = ${me.club_id} and s.week = ${week}::date group by p.id order by dmg desc, p.id`;
      const [mine] = await sql`select dmg from swings where player_id = ${me.id} and day = ${param}::date`;
      const [last] = await sql`select boss, level, fell_at is not null as fell from club_bosses where club_id = ${me.club_id} and week = ${addDays(week, -7)}::date`;
      return { week, boss, level, hp, left: Math.max(0, hp - done), fell: fell_at ? { at: fell_at, by } : null, players, mine: mine ? mine.dmg : null, last: last || null };
    },
    /** Your go of the day. */
    'POST /api/boss/:id': async ({ me, param, body, later }) => {
      const week = mondayOf(checkDay(param));
      if (week < WEEKS || !possible(body)) throw new Oops(400, "That doesn't add up");
      const { dmg, secs, leader, crew } = body, { boss, level } = await clubBoss(me.club_id, week);
      const [mine] = await sql`insert into swings (player_id, day, club_id, week, dmg, facts) values (${me.id}, ${param}::date, ${me.club_id}, ${week}::date, ${dmg}, ${JSON.stringify({ secs, leader, crew })}::jsonb)
        on conflict do nothing returning dmg`;
      const [fell] = mine ? await sql`update club_bosses b set fell_at = now(), fell_by = ${me.id} where b.club_id = ${me.club_id} and b.week = ${week}::date and b.fell_at is null
        and b.hp <= (select sum(s.dmg) from swings s where s.club_id = b.club_id and s.week = b.week) returning b.level` : [];
      if (fell) {
        const all = await sql`select p.id, (select count(*)::int from swings s where s.player_id = p.id and s.club_id = p.club_id and s.week = ${week}::date) as goes from players p where p.club_id = ${me.club_id} and p.id <> ${me.id}`;
        later(tell(all.map((p) => ({ to: p.id, title: `${BOSSES[boss].name} is down`, body: `${me.name} had the last word. That's ${clubTins(level, p.goes)} tins for you.`, tag: `boss-${week}`, url: link('#horde/boss') }))));
      }
      const now = await clubBoss(me.club_id, week);
      const kept = mine ? dmg : (await sql`select dmg from swings where player_id = ${me.id} and day = ${param}::date`)[0].dmg;
      return { saved: Boolean(mine), dmg: kept, left: Math.max(0, now.hp - now.done), fell: Boolean(fell) };
    },
  };
}
