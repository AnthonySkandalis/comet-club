// All At Once on the server: hands out seats, keeps the secret stones secret, and works out how each day ended.
import { canThrow, outcome, tableOfDay, onceNumber, SEATS } from '../../web/js/once-engine.js';
import { isDateKey } from '../../web/js/engine.js';

export function onceRoutes({ sql, Oops, checkDay, tell, link, now }) {
  const rowsOf = (club, day) => sql`select s.player_id as id, p.name, p.color, s.tbl, s.seat, s.open, s.secret, s.was, s.worth, s.again, s.score, s.dist
    from slides s join players p on p.id = s.player_id where s.club_id = ${club} and s.day = ${day}::date order by s.tbl, s.seat`;
  const closing = async (club, day) => (await sql`select to_char(closes_at(${club}::int, ${day}::date) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as at`)[0].at;
  const past = (time) => Date.parse(time) <= now().getTime();
  const validDay = (day) => { if (!isDateKey(day) || onceNumber(day) < 1) throw new Oops(404, 'No table that day'); return day; };
  const stillOpen = (rows) => rows.map(({ id, open }) => ({ id, open }));

  /** The day is done: slide everything one last time, secret stones and all, and write down the scores. */
  async function settle(club, day, rows) {
    const table = tableOfDay(day);
    const ends = [...new Set(rows.map((r) => r.tbl))].flatMap((t) => outcome(table, rows.filter((r) => r.tbl === t)));
    await sql`update slides s set score = x.score, dist = x.dist
      from unnest(${ends.map((e) => e.id)}::int[], ${ends.map((e) => e.score)}::int[], ${ends.map((e) => e.dist)}::int[]) as x(id, score, dist)
      where s.player_id = x.id and s.day = ${day}::date and s.club_id = ${club}`;
    return rows.map((r) => { const { score, dist } = ends.find((e) => e.id === r.id); return { ...r, score, dist }; });
  }
  /** Tables that closed without anybody looking. Every hour for everyone, and for one club before its weekly table is drawn up. */
  async function settleDue(club = null, limit = 3) {
    const due = await sql`select club_id, to_char(day, 'YYYY-MM-DD') as day
      from (select distinct club_id, day from slides where score is null and (${club}::int is null or club_id = ${club}::int)) s
      where closes_at(club_id, day) <= ${now().toISOString()}::timestamptz order by s.day limit ${limit}`;
    for (const { club_id, day } of due) await settle(club_id, day, await rowsOf(club_id, day));
  }

  /** Somebody moved your stone since you threw it: your secret one may go again, once. */
  const canAgain = (mine) => !mine.again && mine.worth < mine.was;

  async function state(me, day, rows, justThrew = false) {
    const settled = rows.length > 0 && rows.every((r) => r.score !== null);
    const closes = settled ? null : await closing(me.club_id, day);
    const over = settled || past(closes);
    if (over && !settled && rows.length) rows = await settle(me.club_id, day, rows);
    const mine = rows.find((r) => r.id === me.id);
    // Your own table, or the one with a free seat if you have yet to throw.
    const tbl = mine?.tbl ?? (over ? 1 : Math.floor(rows.length / SEATS.length) + 1);
    const here = rows.filter((r) => r.tbl === tbl);
    return {
      closes, over, thrown: Boolean(mine), again: Boolean(mine && !over && !justThrew && canAgain(mine)), used: Boolean(mine?.again), was: mine?.was ?? null,
      players: here.map((r) => ({ id: r.id, name: r.name, color: r.color, open: r.open, ...(over || r.id === me.id ? { secret: r.secret } : {}) })),
      board: over ? rows.map(({ id, name, color, score, dist }) => ({ id, name, color, score, dist })).sort((a, b) => b.score - a.score || a.dist - b.dist) : null,
    };
  }

  /** Whose stones lost points to the new one. after: how the open stones end up with it. */
  const shoved = (me, day, here, after) => here.flatMap((old) => {
    const { open } = after.find((x) => x.id === old.id);
    if (open >= old.worth) return [];
    return [{
      to: old.id, title: open ? `${me.name} moved your stone` : `${me.name} knocked you off the table`,
      body: `From ${old.worth} points to ${open}.${!old.again && open < old.was ? ' You can throw your secret stone again.' : ''}`, tag: `once-${day}`, url: link('#once'),
    }];
  });

  return {
    settleDue,
    routes: {
      'GET /api/once/:id': async ({ me, param }) => {
        const day = validDay(param);
        return state(me, day, await rowsOf(me.club_id, day));
      },
      /** { open, secret } for your two stones, or just { secret } for a second go at that one. */
      'POST /api/once/:id': async ({ me, param, body, later }) => {
        const day = validDay(checkDay(param));
        if (!canThrow(body.secret) || (body.open !== undefined && !canThrow(body.open))) throw new Oops(400, "That throw doesn't add up");
        const [old] = await sql`select club_id from slides where player_id = ${me.id} and day = ${day}::date`;
        if (old && old.club_id !== me.club_id) throw new Oops(409, 'You already threw today, in your other club');
        let rows = await rowsOf(me.club_id, day);
        const mine = rows.find((r) => r.id === me.id);
        if (mine && body.open !== undefined) return { saved: false, ...await state(me, day, rows) }; // sent twice
        if (rows.some((r) => r.score !== null) || past(await closing(me.club_id, day))) throw new Oops(409, 'That table has closed');
        if (mine) {
          if (!canAgain(mine)) throw new Oops(409, 'Your stones are staying where they are');
          await sql`update slides set secret = ${JSON.stringify(body.secret)}::jsonb, again = true where player_id = ${me.id} and day = ${day}::date and not again`;
          return { saved: true, ...await state(me, day, await rowsOf(me.club_id, day), true) };
        }
        if (body.open === undefined) throw new Oops(400, 'Throw the open stone first');
        const table = tableOfDay(day);
        for (let go = 0; go < 8; go++) {
          const tbl = Math.floor(rows.length / SEATS.length) + 1;
          const here = rows.filter((r) => r.tbl === tbl);
          const after = outcome(table, [...stillOpen(here), { id: me.id, open: body.open }]);
          const worth = after.at(-1).open;
          // In one go, so that nobody can take the next seat before everybody's points are up to date.
          const [saved] = await sql`with seated as (
              insert into slides (player_id, club_id, day, tbl, seat, open, secret, was, worth)
              values (${me.id}, ${me.club_id}, ${day}::date, ${tbl}, ${here.length}, ${JSON.stringify(body.open)}::jsonb, ${JSON.stringify(body.secret)}::jsonb, ${worth}, ${worth})
              on conflict do nothing returning seat
            ), moved as (
              update slides s set worth = x.worth from unnest(${after.map((e) => e.id)}::int[], ${after.map((e) => e.open)}::int[]) as x(id, worth), seated
              where s.player_id = x.id and s.day = ${day}::date
            ) select seat from seated`;
          rows = await rowsOf(me.club_id, day);
          if (saved) {
            const list = shoved(me, day, here, after);
            if (list.length) later(tell(list));
            return { saved: true, ...await state(me, day, rows, true) };
          }
          if (rows.some((r) => r.id === me.id)) return { saved: false, ...await state(me, day, rows) };
          // Somebody sat down in that seat a moment earlier: take the next one.
        }
        throw new Oops(503, 'It is busy at the table. Try again.');
      },
    },
  };
}
