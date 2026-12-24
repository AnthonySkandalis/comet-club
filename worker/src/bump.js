// Bump in the Dark and the Sunday Machine on the server: who looks for whose drawing, what everybody guessed,
// and which drawings turn solid at the end of the week.
import { bumpNumber, canThrow, cleanLines, dealt, wordsDrawnOn, wordsAround, worth, THROWS } from '../../web/js/bump-engine.js';
import { assemble, benchOfDay, isSunday, rideOut, solid, DROPS, PARTS_MAX } from '../../web/js/machine-engine.js';
import { addDays, isDateKey } from '../../web/js/engine.js';
import doodles from './doodles.json' with { type: 'json' };

const LEAST = 3; // everybody gets at least this many drawings to find a day
const MOST = 5;
const PARTS_LEAST = 5;
/** How many drawings each player goes looking for when `n` were made the day before. */
export const darksEach = (n) => Math.max(LEAST, Math.min(MOST, n - 1));

export function bumpRoutes({ sql, Oops, checkDay, tell, link, today }) {
  const validDay = (day) => { if (!isDateKey(day) || bumpNumber(day) < 1) throw new Oops(404, 'Nothing was hidden that day'); return day; };
  const house = (day, slot) => (((bumpNumber(day) - 1) * LEAST + slot) % doodles.length + doodles.length) % doodles.length;
  const doodle = (day, i) => ({ id: -1 - i, by: null, word: doodles[i].word, lines: doodles[i].lines, words: wordsAround(doodles[i].word, day) });

  /** The drawings the club goes looking for on a day, with how many have tried and how many got it. */
  const drawingsShownOn = (club, day) => sql`select d.id, d.word, d.lines, p.id as player_id, p.name, p.color, count(g.dark)::int as tries, (count(*) filter (where g.points > 0))::int as got
    from drawings d join players p on p.id = d.player_id left join guesses g on g.dark = d.id
    where d.club_id = ${club} and d.day = ${addDays(day, -1)}::date group by d.id, p.id order by d.id limit 60`;

  /**
   * What one player goes looking for: friends' drawings first, spread so that everybody's gets found by about as
   * many people, then house doodles until there are enough. Anything they already guessed stays in.
   */
  function darksFor(me, day, drawings, guessed) {
    const words = wordsDrawnOn(addDays(day, -1));
    const own = drawings.findIndex((d) => d.player_id === me.id);
    const many = darksEach(drawings.length);
    const from = own >= 0 ? own + 1 : me.id;
    const ring = drawings.map((_, i) => drawings[(from + i) % drawings.length]).filter((d) => d.player_id !== me.id);
    const all = [
      ...ring.map((d) => ({ id: d.id, by: byline(d), word: d.word, lines: d.lines, words })),
      ...Array.from({ length: LEAST }, (_, k) => doodle(day, house(day, k))),
    ];
    const done = all.filter((d) => guessed.has(d.id));
    return [...done, ...all.filter((d) => !guessed.has(d.id)).slice(0, Math.max(0, many - done.length))];
  }

  /** Points on a day: for finding other people's drawings, and for how long yours stayed hidden. */
  const boardFor = (club, day) => sql`
    with got as (
      select g.player_id, g.points as found, 0 as hidden from guesses g join players p on p.id = g.player_id where p.club_id = ${club} and g.day = ${day}::date
      union all
      select d.player_id, 0, g.comets from guesses g join drawings d on d.id = g.dark where d.club_id = ${club} and g.day = ${day}::date and g.points > 0
    ) select p.id, p.name, p.color, sum(got.found)::int as found, sum(got.hidden)::int as hidden, sum(got.found + got.hidden)::int as score
      from got join players p on p.id = got.player_id group by p.id order by score desc, found desc, p.name`;

  const byline = (d) => ({ id: d.player_id, name: d.name, color: d.color });
  async function bumpDay(me, day) {
    const [drawings, guesses, [drawn], board] = await Promise.all([
      drawingsShownOn(me.club_id, day),
      sql`select dark, guess, comets, points, throws, mood from guesses where player_id = ${me.id} and day = ${day}::date order by created_at`,
      sql`select word, lines from drawings where player_id = ${me.id} and day = ${day}::date`,
      boardFor(me.club_id, day),
    ]);
    const mine = drawings.find((d) => d.player_id === me.id);
    const finds = mine ? await sql`select p.id, p.name, p.color, g.guess, g.comets, g.points, g.throws, g.mood from guesses g join players p on p.id = g.player_id
      where g.dark = ${mine.id} order by g.created_at` : [];
    const darks = darksFor(me, day, drawings, new Map(guesses.map((g) => [g.dark, g])));
    const open = darks.every((d) => guesses.some((g) => g.dark === d.id)) || day < addDays(today(), -1);
    return {
      darks: darks.map((d) => ({ ...d, mine: guesses.find((g) => g.dark === d.id) || null })),
      drawn: drawn || null, deal: dealt(day, me.id),
      yours: mine ? { word: mine.word, lines: mine.lines, finds } : null,
      open, board: open ? board : [],
      // Afterwards the lights go on in the whole gallery.
      wall: open ? drawings.slice(0, 24).map((d) => ({ id: d.id, by: byline(d), word: d.word, lines: d.lines, tries: d.tries, got: d.got })) : [],
    };
  }

  // ---- The Sunday Machine

  /**
   * Everybody's best drawing first, so the whole club is on the bench, then second bests. Halley fills up what is
   * left with the doodles from the last few days, never with one that is still hiding in the dark.
   */
  async function partsBetween(club, from, to, day) {
    const rows = await sql`select d.id, d.word, d.lines, p.id as player_id, p.name, p.color, coalesce(sum(g.comets) filter (where g.points > 0), 0)::int as hidden
      from drawings d join players p on p.id = d.player_id left join guesses g on g.dark = d.id
      where d.club_id = ${club} and d.day between ${from}::date and ${to}::date group by d.id, p.id order by hidden desc, d.id desc`;
    const turn = {};
    const parts = rows.map((r) => ({ ...r, turn: (turn[r.player_id] = (turn[r.player_id] ?? -1) + 1) })).sort((a, b) => a.turn - b.turn)
      .slice(0, PARTS_MAX).map((r) => ({ word: r.word, lines: r.lines, by: byline(r) }));
    for (let k = 0; parts.length < PARTS_LEAST; k++) {
      const d = doodles[house(day, -1 - k)];
      if (!parts.some((p) => p.word === d.word)) parts.push({ word: d.word, lines: d.lines, by: null });
    }
    return parts;
  }
  /** Only drawings everybody has had a day to look for: last Saturday's up to Friday's. */
  async function partsFor(me, day) {
    if (!isSunday(day)) return partsBetween(me.club_id, addDays(day, -8), addDays(day, -2), day);
    const read = async () => (await sql`select parts from benches where club_id = ${me.club_id} and day = ${day}::date`)[0]?.parts;
    const kept = await read();
    if (kept) return kept;
    checkDay(day);
    const parts = await partsBetween(me.club_id, addDays(day, -8), addDays(day, -2), day);
    await sql`insert into benches (club_id, day, parts) values (${me.club_id}, ${day}::date, ${JSON.stringify(parts)}::jsonb) on conflict do nothing`;
    return read();
  }

  return {
    'GET /api/bump/:id': ({ me, param }) => bumpDay(me, validDay(param)),
    /** { dark, throws, guess } to answer, or { dark, mood } to send the artist a face. */
    'POST /api/bump/:id': async ({ me, param, body, later }) => {
      const day = validDay(checkDay(param));
      if (body.mood !== undefined) {
        if (!Number.isInteger(body.mood) || body.mood < 0 || body.mood > 3) throw new Oops(400, "That's not a face");
        await sql`update guesses set mood = ${body.mood} where player_id = ${me.id} and day = ${day}::date and dark = ${Number(body.dark) || 0}`;
        return { ok: true };
      }
      const drawing = (await drawingsShownOn(me.club_id, day)).find((d) => d.id === body.dark && d.player_id !== me.id);
      const slot = [0, 1, 2].find((k) => -1 - house(day, k) === body.dark);
      const dark = drawing ? { ...drawing, words: wordsDrawnOn(addDays(day, -1)) } : slot !== undefined ? doodle(day, house(day, slot)) : null;
      if (!dark) throw new Oops(404, "That drawing isn't yours to find today");
      if (!Array.isArray(body.throws) || !body.throws.length || body.throws.length > THROWS || !body.throws.every(canThrow) || !dark.words.includes(body.guess)) throw new Oops(400, "That guess doesn't add up");
      const comets = body.throws.length;
      const right = body.guess === dark.word;
      const [fresh] = await sql`insert into guesses (player_id, day, dark, guess, comets, points, throws)
        values (${me.id}, ${day}::date, ${dark.id}, ${body.guess}, ${comets}, ${right ? worth(comets) : 0}, ${JSON.stringify(body.throws)}::jsonb) on conflict do nothing returning points`;
      if (fresh && drawing && !right) {
        later(tell([{
          to: drawing.player_id, title: `${me.name} had a look at your ${dark.word}`, tag: `bump-${day}-${me.id}`, url: link('#bump'),
          body: `${comets === 1 ? 'One comet' : `${['Two', 'Three', 'Four', 'Five'][comets - 2]} comets`} in, and the verdict was: ${body.guess}.`,
        }]));
      }
      return { saved: Boolean(fresh), right, word: dark.word, points: right ? worth(comets) : 0 };
    },
    'POST /api/draw/:id': async ({ me, param, body }) => {
      const day = validDay(checkDay(param));
      if (!dealt(day, me.id).includes(body.word)) throw new Oops(400, "That wasn't one of your three");
      const lines = cleanLines(body.lines);
      if (!lines) throw new Oops(400, 'That drawing is too small or too scribbly to hide');
      // You may think again until somebody has gone looking for it.
      const [saved] = await sql`insert into drawings (player_id, club_id, day, word, lines) values (${me.id}, ${me.club_id}, ${day}::date, ${body.word}, ${JSON.stringify(lines)}::jsonb)
        on conflict (player_id, day) do update set word = excluded.word, lines = excluded.lines, club_id = excluded.club_id
          where not exists (select 1 from guesses g where g.dark = drawings.id) returning id`;
      if (!saved) throw new Oops(409, 'Somebody has already found that one');
      return { saved: true };
    },

    'GET /api/machine/:id': async ({ me, param }) => {
      const day = validDay(param);
      const parts = await partsFor(me, day);
      const rows = await sql`select p.id, p.name, p.color, m.score, m.ticks, m.machine, m.drops, m.done from machines m join players p on p.id = m.player_id
        where m.club_id = ${me.club_id} and m.day = ${day}::date order by m.score desc, m.ticks desc, m.created_at`;
      const mine = rows.find((r) => r.id === me.id);
      const open = Boolean(mine?.done) || (isSunday(day) && day < addDays(today(), -1));
      return { sunday: isSunday(day), parts, open, mine: mine ? { score: mine.score, ticks: mine.ticks, machine: mine.machine, drops: mine.drops, done: mine.done } : null,
        runs: open ? rows.filter((r) => r.done || r.id === me.id).map(({ drops, done, ...r }) => r) : [], finished: rows.filter((r) => r.done).length };
    },
    /** { machine, drops, done }: the best machine so far. Everybody else's stays hidden until you are done. */
    'POST /api/machine/:id': async ({ me, param, body }) => {
      const day = validDay(checkDay(param));
      if (!isSunday(day)) throw new Oops(400, 'That was only practice');
      if (!Number.isInteger(body.drops) || body.drops < 1 || body.drops > DROPS || typeof body.done !== 'boolean') throw new Oops(400, "That machine doesn't add up");
      let run = { score: 0, ticks: 0 };
      if (body.machine) {
        const shapes = (await partsFor(me, day)).map((p) => solid(p.lines));
        const bench = benchOfDay(day);
        const places = assemble(bench, shapes, body.machine);
        if (!places) throw new Oops(400, "That machine doesn't add up");
        run = rideOut(bench, places);
        if (!run.score) throw new Oops(400, "That machine doesn't get the comet home");
      }
      const machine = run.score ? JSON.stringify(body.machine) : null;
      const [row] = await sql`insert into machines (player_id, club_id, day, score, ticks, machine, drops, done)
        values (${me.id}, ${me.club_id}, ${day}::date, ${run.score}, ${run.ticks}, ${machine}::jsonb, ${body.drops}, ${body.done})
        on conflict (player_id, day) do update set
          score = case when (excluded.score, excluded.ticks) > (machines.score, machines.ticks) then excluded.score else machines.score end,
          ticks = case when (excluded.score, excluded.ticks) > (machines.score, machines.ticks) then excluded.ticks else machines.ticks end,
          machine = case when (excluded.score, excluded.ticks) > (machines.score, machines.ticks) then excluded.machine else machines.machine end,
          drops = greatest(machines.drops, excluded.drops), done = machines.done or excluded.done
          where not machines.done
        returning score, ticks`;
      return { saved: Boolean(row), score: row?.score ?? null, ticks: row?.ticks ?? null };
    },
  };
}
