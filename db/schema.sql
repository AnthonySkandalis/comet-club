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
-- One row per player per day on which they played anything daily: what streaks and reminders look at.
-- New games go at the end, so the view keeps its shape.
create or replace view active_days as
  select player_id, day from rounds union select player_id, day from plays where day is not null
  union select player_id, day from guesses union select player_id, day from drawings
  union select player_id, day from slides union select player_id, day from machines;
-- When a day's table closes in All At Once: once the day is over for everybody in the club who has been around
-- lately, wherever they live. If nobody has, everybody counts.
create or replace function closes_at(club int, d date) returns timestamptz language sql stable
  return (select coalesce(max(x.midnight) filter (where x.around), max(x.midnight), (d + 1)::timestamp at time zone 'UTC') from (
    select (d + 1)::timestamp at time zone p.tz as midnight, p.created_at > d - 7 or exists (select 1 from active_days a where a.player_id = p.id and a.day > d - 7) as around
    from players p where p.club_id = club) x);
