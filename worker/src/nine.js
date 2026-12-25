// Nine Lives on the server: plays every grid back, keeps everybody's cats for the week, and finds runaways a door.
import { NINE_EPOCH, mondayOf, dayOfWeek, gridOf, unpack, replay, newRun, home, afterGrid, afterPick, keepStray, thanked, letIn, seedOf, runCode, playRun } from '../../web/js/nine-engine.js';
import { isDateKey, addDays } from '../../web/js/engine.js';

const WAIT = 36 * 3600000; // how long a runaway sits at somebody's door before it walks home by itself

export function nineRoutes({ sql, Oops, tell, link, now, today }, bank) {
  const theWeek = (day) => { if (!isDateKey(day) || day < NINE_EPOCH) throw new Oops(404, 'No cats that week'); return mondayOf(day); };
  /** Things that happened without a connection may arrive a few days late. */
  const stillOn = (monday) => { if (addDays(monday, 9) < today() || monday > addDays(today(), 1)) throw new Oops(409, 'That week is over'); };
  const busy = () => new Oops(409, 'Something changed on another device. Here is where you really are.');

  async function runOf(me, monday) {
    const [row] = await sql`select l.run, l.first, exists (select 1 from litters o where o.player_id = ${me.id} and o.week < ${monday}::date) as before
      from (select 1) x left join litters l on l.player_id = ${me.id} and l.week = ${monday}::date`;
    // Grids from before somebody's very first one don't cost them anything.
    return { run: row.run ?? newRun(), first: row.first ?? (row.before ? 0 : null) };
  }

  async function state(me, monday) {
    // Nobody opened the door in time.
    await sql`update strays set fate = 'home', alone = true where week = ${monday}::date and fate is null and until < ${now().toISOString()}::timestamptz
      and (owner_id = ${me.id} or host_id = ${me.id} or owner_id in (select id from players where club_id = ${me.club_id}))`;
    const [mine, players, before, strays] = await Promise.all([
      runOf(me, monday),
      sql`select p.id, p.name, p.color, l.first, l.run -> 'lost' as lost,
          l.home + (select count(*)::int from strays s where s.owner_id = p.id and s.week = l.week and s.fate = 'home' and not s.back) as home,
          (select count(*)::int from strays s where s.owner_id = p.id and s.week = l.week and s.host_id is not null and s.fate is null) as away
        from litters l join players p on p.id = l.player_id where p.club_id = ${me.club_id} and l.week = ${monday}::date order by p.name`,
      sql`select p.id, p.name, p.color, nine_score(l) as home, rank() over (order by nine_rank(l) desc)::int as place
        from litters l join players p on p.id = l.player_id where p.club_id = ${me.club_id} and l.week = ${monday}::date - 7 order by place, p.name`,
      sql`select s.id, s.cat, s.trick, to_char(s.day, 'YYYY-MM-DD') as day, s.fate, s.alone, s.back, s.owner_id = ${me.id} as mine, p.name, p.color
        from strays s left join players p on p.id = case when s.owner_id = ${me.id} then s.host_id else s.owner_id end
        where (s.host_id = ${me.id} or s.owner_id = ${me.id}) and s.week = ${monday}::date order by s.id`,
    ]);
    return {
      week: monday, ...mine, players, before,
      door: strays.filter((s) => !s.mine && !s.fate).map(({ id, cat, trick, day, name, color }) => ({ id, cat, trick, day, name, color })),
      mine: strays.filter((s) => s.mine).map(({ id, cat, trick, day, fate, alone, back, name, color }) => ({ id, cat, trick, day, fate, alone, back, name, color })),
    };
  }

  /**
   * Writes a run down, unless something else happened to it in the meantime. If it's about a stray, that is settled in
   * the same breath (fate: what you decided at the door, null: your own cat comes in), so that no cat ever counts twice.
   */
  const save = async (me, monday, run, stray = 0, fate = null) => {
    const [{ n }] = await sql`with saved as (
        update litters set turn = ${run.turn}, home = ${home(run)}, run = ${JSON.stringify(run)}::jsonb
        where player_id = ${me.id} and week = ${monday}::date and turn = ${run.turn - 1}
          and (${stray}::int = 0 or exists (select 1 from strays s where s.id = ${stray}::int and case when ${fate}::text is null then not s.back else s.fate is null end))
        returning turn
      ), settled as (
        update strays set fate = coalesce(${fate}::text, fate), back = back or ${fate}::text is null where id = ${stray}::int and exists (select 1 from saved)
      ) select count(*)::int as n from saved`;
    if (!n) throw busy();
  };

  return {
    'GET /api/nine/:id': ({ me, param }) => state(me, theWeek(param)),

    /** { moves, played }: a finished grid. Each day's grid opens on that day, and can be played until Sunday night. */
    'POST /api/nine/:id': async ({ me, param, body, later }) => {
      const monday = theWeek(param);
      const { moves, played } = body;
      stillOn(monday);
      if (!isDateKey(played) || played < param || played > addDays(monday, 6) || played > addDays(today(), 1)) throw new Oops(400, "That grid isn't open");
      const i = dayOfWeek(param);
      const { run, first } = await runOf(me, monday);
      if (run.lost[i] !== null) return { saved: false, ...await state(me, monday) }; // sent twice
      if (run.pick) throw busy();
      const grid = replay(unpack(gridOf(bank, monday, i)), run, moves);
      if (!grid) throw new Oops(409, "That grid doesn't add up. Here is where you really are.");
      const next = afterGrid(run, i, grid, seedOf(monday));
      // Two gone, and the second one looks for a door: with a friend who has finished the same grid, or else with the
      // next one who does. On Sundays it's too late for that.
      const cat = played < addDays(monday, 6) ? grid.gone[1] ?? null : null;
      const trick = cat === null ? null : run.tricks[cat]?.at(-1) ?? null;
      const until = new Date(now().getTime() + WAIT).toISOString();
      const [row] = await sql`with saved as (
          insert into litters (player_id, week, first, turn, done, home, run)
          values (${me.id}, ${monday}::date, ${first ?? dayOfWeek(played)}, ${next.turn}, ${next.done}, ${home(next)}, ${JSON.stringify(next)}::jsonb)
          on conflict (player_id, week) do update set turn = excluded.turn, done = excluded.done, home = excluded.home, run = excluded.run
            where litters.turn = ${run.turn} returning player_id
        ), grid as (
          insert into nines (player_id, day, played, lost, moves)
          select player_id, ${param}::date, ${played}::date, ${grid.lost}, ${JSON.stringify(moves)}::jsonb from saved on conflict do nothing
        ), host as (
          select p.id from saved, nines n join players p on p.id = n.player_id join litters l on l.player_id = p.id and l.week = ${monday}::date
          where ${cat}::int is not null and n.day = ${param}::date and p.club_id = ${me.club_id} and p.id <> ${me.id}
            and not exists (select 1 from strays s where s.host_id = p.id and s.week = ${monday}::date and s.fate is null)
          order by l.home, (select count(*) from strays s where s.host_id = p.id and s.week = ${monday}::date), random() limit 1
        ), stray as (
          insert into strays (week, day, owner_id, host_id, cat, trick, until)
          select ${monday}::date, ${param}::date, player_id, (select id from host), ${cat}::int, ${trick}, case when exists (select 1 from host) then ${until}::timestamptz end from saved where ${cat}::int is not null
          returning id, host_id
        ), visitor as (
          update strays set host_id = ${me.id}, until = ${until}::timestamptz where id = (
              select s.id from strays s join players p on p.id = s.owner_id
              where s.week = ${monday}::date and s.day = ${param}::date and s.host_id is null and s.fate is null and p.club_id = ${me.club_id} and p.id <> ${me.id} order by s.id limit 1)
            and exists (select 1 from saved) and not exists (select 1 from strays s where s.host_id = ${me.id} and s.week = ${monday}::date and s.fate is null) returning id
        ) select (select count(*)::int from saved) as saved, (select host_id from stray) as host, (select id from stray) as stray, (select count(*)::int from visitor) as visitor`;
      if (!row.saved) throw busy();
      if (row.host) later(tell([{ to: row.host, title: `${me.name}'s cat is at your door`, body: `It's the ${cat}. Keep it, or send it home?`, tag: `door-${row.stray}`, url: link('#nine') }]));
      return { saved: true, ...await state(me, monday) };
    },

    /** { pick }: which of the three tricks. */
    'POST /api/trick/:id': async ({ me, param, body }) => {
      const monday = theWeek(param);
      stillOn(monday);
      const next = afterPick((await runOf(me, monday)).run, seedOf(monday), body.pick);
      if (!next) throw busy();
      await save(me, monday, next);
      return state(me, monday);
    },

    /** { keep }: somebody else's runaway is at your door. */
    'POST /api/door/:id': async ({ me, param, body, later }) => {
      const [stray] = await sql`select id, to_char(week, 'YYYY-MM-DD') as week, owner_id, cat, trick from strays where id = ${Number(param) || 0}::int and host_id = ${me.id} and fate is null and until > ${now().toISOString()}::timestamptz`;
      if (!stray) throw new Oops(404, 'That cat has already gone home');
      stillOn(stray.week);
      const { run } = await runOf(me, stray.week);
      const next = body.keep ? keepStray(run, stray) : thanked(run, stray, seedOf(stray.week)).run;
      if (!next) throw new Oops(409, 'Your house is full');
      await save(me, stray.week, next, stray.id, body.keep ? 'kept' : 'home');
      later(tell([{ to: stray.owner_id, tag: `door-${stray.id}`, url: link('#nine'), ...(body.keep
        ? { title: `${me.name} kept your ${stray.cat}`, body: `It lives with ${me.name} now.` }
        : { title: `${me.name} sent your ${stray.cat} home`, body: "It's back for your next grid." }) }]));
      return state(me, stray.week);
    },

    /** Your own cats that were sent home come in, between two grids. */
    'POST /api/cats/:id': async ({ me, param }) => {
      const monday = theWeek(param);
      stillOn(monday);
      const back = await sql`select id, cat, trick from strays where owner_id = ${me.id} and week = ${monday}::date and fate = 'home' and not back order by id`;
      for (const stray of back) {
        const { run } = await runOf(me, monday);
        await save(me, monday, letIn(run, stray, seedOf(monday)), stray.id).catch((e) => { if (e.status !== 409) throw e; }); // another phone was quicker
      }
      return state(me, monday);
    },

    // Free play: whole runs by code.
    'GET /api/nines/:id': async ({ me, param, query }) => {
      const code = fullCode(param);
      const all = query.get('scope') === 'all';
      const runs = await sql`with ranked as (
          select p.id, p.name, p.color, r.home, r.lost, rank() over (order by r.home desc, r.lost)::int as place, r.created_at
          from nine_runs r join players p on p.id = r.player_id where r.code = ${code} and (${all}::boolean or p.club_id = ${me.club_id})
        ) select id, name, color, home, lost, place from ranked where place <= 50 or id = ${me.id} order by place, created_at`;
      return { runs };
    },
    /** { grids, log }: the grids as the phone made them, and everything that was done in them. Your first run counts. */
    'POST /api/nines/:id': async ({ me, param, body }) => {
      const code = fullCode(param);
      const run = playRun(code, body.grids, body.log);
      if (!run) throw new Oops(400, "That run doesn't add up");
      const [mine] = await sql`insert into nine_runs (code, player_id, home, lost, log) values (${code}, ${me.id}, ${run.home}, ${run.lost}, ${JSON.stringify(body.log)}::jsonb) on conflict do nothing returning home`;
      return { saved: Boolean(mine), home: run.home };
    },
  };

  function fullCode(raw) { const c = runCode(raw); if (!c || c.code !== raw) throw new Oops(404, "That code doesn't work"); return raw; }
}
