// As Advertised on the server: what somebody has built up, kept safe between devices, and who got how far on the road
// of the day. Fights happen on the phone and are too long to play back, so like the times in the puzzles they are taken
// at their word, as long as they could have happened.
import { tidy, merge, tale } from '../../web/js/horde/save.js';
import { LEADERS, SPECIALISTS, THREATS } from '../../web/js/horde/data.js';
import { legsOf } from '../../web/js/horde/run.js';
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

/** The stops somebody was at, for their flag on the map. A run without one, or with one that can't be right, still counts. */
const wayIn = (r) => (legsOf(typeof r.way === 'string' ? r.way : '').reduce((n, l) => n + l.lanes.length, 0) === r.stops && r.stops ? r.way : undefined);

export function hordeRoutes({ sql, Oops, tell, link, today, checkDay }) {
  /** A date for the road of the day, or the code of any other. */
  const levelOf = (raw) => {
    if (isDateKey(raw)) return { day: raw };
    if (parseCode(raw, 1, false)?.code !== raw) throw new Oops(404, "That code doesn't work");
    return {};
  };

  return {
    /** { save, played }: everything your phone has, and the days on which you finished a run. You get back what all of your devices have together. */
    'POST /api/crew': async ({ me, body }) => {
      const theirs = tidy(body.save);
      if (!theirs) throw new Oops(400, "That doesn't look like a hideout");
      const days = [...new Set(Array.isArray(body.played) ? body.played : [])].filter((d) => isDateKey(d) && d >= addDays(today(), -7) && d <= addDays(today(), 1));
      if (days.length) await sql`insert into horde_days (player_id, day) select ${me.id}::int, d from unnest(${days}::date[]) d on conflict do nothing`;
      // Another device may be doing the same thing right now. Whoever comes second starts from what the first one left.
      for (let i = 0; i < 5; i++) {
        const [row] = await sql`select save, turn from crews where player_id = ${me.id}`;
        const save = row ? merge(theirs, tidy(row.save)) : theirs;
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
      const { day } = levelOf(param);
      const all = query.get('scope') === 'all';
      const runs = await sql`with ranked as (
          select p.id, p.name, p.color, r.score, r.stops, r.kills, r.won, r.facts ->> 'leader' as leader, r.facts ->> 'way' as way, rank() over (order by r.score desc)::int as place, r.created_at
          from horde_runs r join players p on p.id = r.player_id where r.level = ${param} and (${all}::boolean or p.club_id = ${me.club_id})
        ) select id, name, color, score, stops, kills, won, leader, way, place from ranked where place <= 50 or id = ${me.id} order by place, created_at`;
      const secret = day && day >= addDays(today(), -1) && !runs.some((r) => r.id === me.id);
      return secret ? { open: false, runs: [] } : { open: true, runs };
    },
    /** One finished run. The first one counts: after that you know what's round the corner. */
    'POST /api/horde/:id': async ({ me, param, body, later }) => {
      const { day } = levelOf(param);
      if (day) checkDay(day);
      if (!believable(body)) throw new Oops(400, "That run doesn't add up");
      const { score, stops, kills, bosses, most, level, secs, leader, crew } = body, way = wayIn(body);
      const [mine] = await sql`insert into horde_runs (level, player_id, day, score, stops, kills, won, facts)
        values (${param}, ${me.id}, ${day ?? null}::date, ${score}, ${stops}, ${kills}, ${Boolean(body.won)}, ${JSON.stringify({ bosses, most, level, secs, leader, crew, way })}::jsonb)
        on conflict do nothing returning score`;
      const board = await sql`select r.player_id, r.score from horde_runs r join players p on p.id = r.player_id
        where r.level = ${param} and p.club_id = ${me.club_id} order by r.score desc, r.created_at`;
      const kept = board.find((r) => r.player_id === me.id).score;
      const rival = board.find((r) => r.player_id !== me.id);
      // Only tell whoever was in front until a moment ago.
      if (mine && day && rival && score > rival.score) {
        later(tell([{ to: rival.player_id, title: `${me.name} got further than you`, body: `As Advertised: ${score.toLocaleString('en-GB')} points to your ${rival.score.toLocaleString('en-GB')}.`, tag: `horde-${day}`, url: link(`#horde/${day}`) }]));
      }
      return { saved: Boolean(mine), score: kept, place: 1 + board.filter((r) => r.score > kept).length, of: board.length };
    },
  };
}
