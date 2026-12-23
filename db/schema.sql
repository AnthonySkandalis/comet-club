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
