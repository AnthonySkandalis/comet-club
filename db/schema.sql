-- Safe to run on every deploy: everything is "if not exists".
create table if not exists settings (key text primary key, value jsonb not null);
create table if not exists clubs (
  id int generated always as identity primary key,
  code text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);
create table if not exists players (
  id int generated always as identity primary key,
  club_id int not null references clubs(id),
  name text not null,
  color int not null default 0,
  tz text not null default 'UTC',
  notify_daily boolean not null default true,
  notify_club boolean not null default true,
  last_morning date,
  last_evening date,
  created_at timestamptz not null default now()
);
create index if not exists players_club on players(club_id);
create table if not exists sessions (
  token_hash text primary key,
  player_id int not null references players(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists link_codes (
  code text primary key,
  player_id int not null references players(id) on delete cascade,
  expires_at timestamptz not null
);
-- A code on a piece of paper that gets somebody back in when their phone has forgotten them. Only its hash is kept, so
-- nobody can read one here. Whoever loses theirs makes a new one, and then the old one stops working.
create table if not exists recovery_codes (
  player_id int primary key references players(id) on delete cascade,
  code_hash text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists push_subs (
  endpoint text primary key,
  player_id int not null references players(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subs_player on push_subs(player_id);
create table if not exists rounds (
  player_id int not null references players(id) on delete cascade,
  day date not null,
  score int not null,
  ticks int not null,
  holes jsonb not null,
  shots jsonb not null,
  created_at timestamptz not null default now(),
  primary key (player_id, day)
);
create index if not exists rounds_day on rounds(day);
create table if not exists holes (
  id int generated always as identity primary key,
  club_id int not null references clubs(id),
  author_id int not null references players(id) on delete cascade,
  name text not null,
  level jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists holes_club on holes(club_id, id desc);
create table if not exists hole_runs (
  hole_id int not null references holes(id) on delete cascade,
  player_id int not null references players(id) on delete cascade,
  score int not null,
  ticks int not null,
  shots jsonb not null,
  created_at timestamptz not null default now(),
  primary key (hole_id, player_id)
);
create table if not exists nudges (
  from_id int not null references players(id) on delete cascade,
  to_id int not null references players(id) on delete cascade,
  day date not null,
  primary key (from_id, to_id, day)
);
-- Free play. codes holds each hole once someone has finished it, so everyone is judged on the same one.
create table if not exists codes (
  code text primary key,
  level jsonb not null,
  created_at timestamptz not null default now()
);
create table if not exists code_runs (
  code text not null,
  player_id int not null references players(id) on delete cascade,
  score int not null,
  ticks int not null,
  shots jsonb not null,
  created_at timestamptz not null default now(),
  primary key (code, player_id)
);
create index if not exists code_runs_board on code_runs(code, score, ticks);
-- Timed puzzles. level is a date for dailies (day is set too) or a free play code. The table fits any
-- game scored by time, so the next one only needs a new name in the game column.
create table if not exists plays (
  game text not null,
  level text not null,
  player_id int not null references players(id) on delete cascade,
  day date,
  ms int not null,
  hints int not null default 0,
  answer jsonb not null,
  created_at timestamptz not null default now(),
  primary key (game, level, player_id)
);
create index if not exists plays_board on plays(game, level, ms);
create index if not exists plays_player_day on plays(player_id, day);
-- Bump in the Dark. A drawing belongs to the club it was made in, which goes looking for it the day after.
create table if not exists drawings (
  id int generated always as identity primary key,
  player_id int not null references players(id) on delete cascade,
  club_id int not null references clubs(id),
  day date not null,
  word text not null,
  lines jsonb not null,
  created_at timestamptz not null default now(),
  unique (player_id, day)
);
create index if not exists drawings_club on drawings(club_id, day);
-- dark is a drawing's id, or below zero for one of the house doodles. points is 0 for a wrong answer.
create table if not exists guesses (
  player_id int not null references players(id) on delete cascade,
  day date not null,
  dark int not null,
  guess text not null,
  comets int not null,
  points int not null,
  throws jsonb not null,
  mood int,
  created_at timestamptz not null default now(),
  primary key (player_id, day, dark)
);
create index if not exists guesses_dark on guesses(dark);
-- The Sunday Machine. benches keeps which drawings a club got to build with, so nobody's change halfway.
create table if not exists benches (
  club_id int not null references clubs(id),
  day date not null,
  parts jsonb not null,
  primary key (club_id, day)
);
create table if not exists machines (
  player_id int not null references players(id) on delete cascade,
  club_id int not null references clubs(id),
  day date not null,
  score int not null,
  ticks int not null,
  machine jsonb,
  drops int not null,
  done boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (player_id, day)
);
create index if not exists machines_club on machines(club_id, day);
-- All At Once. Seats are handed out in the order people throw, ten to a table. was is what the open stone was
-- worth when it was thrown, worth is what it is worth now: every throw updates that for its whole table.
-- score and dist are filled in once the day is over and the secret stones are out.
create table if not exists slides (
  player_id int not null references players(id) on delete cascade,
  club_id int not null references clubs(id),
  day date not null,
  tbl int not null,
  seat int not null,
  open jsonb not null,
  secret jsonb not null,
  was int not null,
  worth int not null,
  again boolean not null default false,
  score int,
  dist int,
  created_at timestamptz not null default now(),
  primary key (player_id, day),
  unique (club_id, day, tbl, seat)
);
-- Nine Lives. A litter is what somebody has in one week: which cats are home and what they know, in run. turn goes up
-- with every change, so nothing can happen twice or in the wrong order. first: the day of the week on which they
-- started, in their very first week. Grids from before that cost nothing.
create table if not exists litters (
  player_id int not null references players(id) on delete cascade,
  week date not null,
  first smallint not null default 0,
  turn int not null,
  done smallint not null,
  home smallint not null,
  run jsonb not null,
  primary key (player_id, week)
);
create index if not exists litters_week on litters(week);
-- Every finished grid: whose it is by the day it belongs to, and the day on which it was really played.
create table if not exists nines (
  player_id int not null references players(id) on delete cascade,
  day date not null,
  played date not null,
  lost smallint not null,
  moves jsonb not null,
  created_at timestamptz not null default now(),
  primary key (player_id, day)
);
create index if not exists nines_day on nines(day);
-- Runaways. Without a host they wait for the next friend who finishes the same grid. alone: nobody opened the door.
create table if not exists strays (
  id int generated always as identity primary key,
  week date not null,
  day date not null,
  owner_id int not null references players(id) on delete cascade,
  host_id int references players(id) on delete cascade,
  cat smallint not null,
  trick text,
  until timestamptz,
  fate text check (fate in ('kept', 'home')),
  alone boolean not null default false,
  back boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists strays_owner on strays(owner_id, week);
create index if not exists strays_host on strays(host_id, week);
create index if not exists strays_week on strays(week, day);
create table if not exists nine_runs (
  code text not null,
  player_id int not null references players(id) on delete cascade,
  home smallint not null,
  lost smallint not null,
  log jsonb not null,
  created_at timestamptz not null default now(),
  primary key (code, player_id)
);
-- What a week was worth in the end: cats at home, with everybody who was still sitting at a door, less two for
-- every grid that wasn't played.
create or replace function nine_score(l litters) returns int language sql stable
  return greatest(0, l.home + (select count(*)::int from strays s where s.owner_id = l.player_id and s.week = l.week and s.host_id is not null and s.fate is distinct from 'kept' and not s.back)
    - 2 * (select count(*)::int from jsonb_array_elements(l.run -> 'lost') with ordinality x(v, i) where x.v = 'null'::jsonb and x.i > l.first));
-- What a week is won by. Whoever was there from Monday comes before newcomers, then it goes by cats, by grids played,
-- and by how few cats ran away in the first place.
create or replace function nine_rank(l litters) returns int[] language sql stable
  return array[case when l.first = 0 and nine_score(l) > 0 then 1 else 0 end, nine_score(l), l.done::int,
    -(select coalesce(sum(x.v::int), 0)::int from jsonb_array_elements(l.run -> 'lost') x(v) where x.v <> 'null'::jsonb)];
-- As Advertised. A crew is everything somebody has built up: tins, hideout, leaders, what they've seen. All of their
-- devices send theirs, and web/js/horde/save.js makes one out of it. turn goes up with every change, so that two of
-- them can't overwrite each other. score, stops and threat are the best run, for the leaderboard.
create table if not exists crews (
  player_id int primary key references players(id) on delete cascade,
  save jsonb not null,
  turn int not null default 1,
  score int not null default 0,
  stops smallint not null default 0,
  threat smallint not null default 0,
  updated_at timestamptz not null default now()
);
-- Runs that are the same for everybody: level is a date (day is set too) or a free play code.
create table if not exists horde_runs (
  level text not null,
  player_id int not null references players(id) on delete cascade,
  day date,
  score int not null,
  stops smallint not null,
  kills int not null,
  won boolean not null default false,
  facts jsonb not null,
  created_at timestamptz not null default now(),
  primary key (level, player_id)
);
create index if not exists horde_runs_board on horde_runs(level, score);
create index if not exists horde_runs_day on horde_runs(day);
-- The days on which somebody finished a run, whichever one it was.
create table if not exists horde_days (
  player_id int not null references players(id) on delete cascade,
  day date not null,
  primary key (player_id, day)
);
-- As Advertised again: the boss of a club, one a week (week is its Monday). Everybody has a go at it once a day, and what
-- is left of it is hp less all of the goes together. Nothing else is kept, so a go that arrives late still counts.
create table if not exists club_bosses (
  club_id int not null references clubs(id) on delete cascade,
  week date not null,
  boss text not null,
  level smallint not null,
  hp int not null,
  fell_at timestamptz,
  fell_by int references players(id) on delete set null,
  primary key (club_id, week)
);
create table if not exists swings (
  player_id int not null references players(id) on delete cascade,
  day date not null,
  club_id int not null references clubs(id) on delete cascade,
  week date not null,
  dmg int not null,
  facts jsonb not null,
  created_at timestamptz not null default now(),
  primary key (player_id, day)
);
create index if not exists swings_club on swings(club_id, week);
-- One row per player per day on which they played anything daily: what streaks and reminders look at.
-- New games go at the end, so the view keeps its shape.
create or replace view active_days as
  select player_id, day from rounds union select player_id, day from plays where day is not null
  union select player_id, day from guesses union select player_id, day from drawings
  union select player_id, day from slides union select player_id, day from machines
  union select player_id, played from nines
  union select player_id, day from horde_runs where day is not null and score > 0 union select player_id, day from horde_days
  union select player_id, day from swings where dmg > 0;
-- When a day's table closes in All At Once: once the day is over for everybody in the club who has been around
-- lately, wherever they live. If nobody has, everybody counts.
create or replace function closes_at(club int, d date) returns timestamptz language sql stable
  return (select coalesce(max(x.midnight) filter (where x.around), max(x.midnight), (d + 1)::timestamp at time zone 'UTC') from (
    select (d + 1)::timestamp at time zone p.tz as midnight, p.created_at > d - 7 or exists (select 1 from active_days a where a.player_id = p.id and a.day > d - 7) as around
    from players p where p.club_id = club) x);
