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
-- One row per player per day on which they played anything daily: what streaks and reminders look at.
create or replace view active_days as
  select player_id, day from rounds union select player_id, day from plays where day is not null;
