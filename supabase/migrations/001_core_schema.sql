-- 001_core_schema.sql
-- Core tables, constraints, indexes, and Realtime publications for Zero-to-Exit.

create extension if not exists pgcrypto;

create table if not exists public.startup_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  founder_name text not null check (char_length(trim(founder_name)) between 1 and 80),
  company_name text not null check (char_length(trim(company_name)) between 1 and 80),
  industry text not null check (char_length(trim(industry)) between 1 and 50),
  game_mode text not null default 'standard' check (game_mode in ('standard', 'endless')),
  challenge_date text check (challenge_date is null or challenge_date ~ '^\d{4}-\d{2}-\d{2}$'),
  quarters_survived integer not null check (quarters_survived between 1 and 1000),
  ending_status text not null check (ending_status in ('bankrupt', 'burnout', 'sme', 'acquired', 'ipo')),
  final_valuation bigint not null check (final_valuation >= 0 and final_valuation <= 1000000000000),
  founder_equity_pct numeric(5, 2) not null check (founder_equity_pct >= 0 and founder_equity_pct <= 100),
  created_at timestamptz not null default now()
);

create table if not exists public.quarterly_logs (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.startup_runs (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  founder_name text not null check (char_length(trim(founder_name)) between 1 and 80),
  quarter_number integer not null check (quarter_number between 1 and 1000),
  cash_balance bigint not null,
  revenue bigint not null check (revenue >= 0),
  burn_rate bigint not null check (burn_rate >= 0),
  product_score integer not null check (product_score between 0 and 100),
  morale integer not null check (morale between 0 and 100),
  decisions_made jsonb not null check (
    jsonb_typeof(decisions_made) = 'object'
    and octet_length(decisions_made::text) <= 4096
  ),
  event_triggered text not null check (char_length(event_triggered) <= 200),
  decision_time_ms integer not null check (decision_time_ms >= 0),
  created_at timestamptz not null default now(),
  unique (run_id, quarter_number)
);

-- Idempotent column & constraint upgrades for existing deployments
alter table public.startup_runs
  add column if not exists user_id uuid references auth.users (id) on delete set null;

alter table public.startup_runs
  add column if not exists game_mode text not null default 'standard';

alter table public.startup_runs
  add column if not exists challenge_date text;

alter table public.quarterly_logs
  add column if not exists user_id uuid references auth.users (id) on delete set null;

do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.startup_runs'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%quarters_survived%'
  loop
    execute format('alter table public.startup_runs drop constraint %I', c.conname);
  end loop;

  alter table public.startup_runs
    add constraint chk_startup_runs_quarters_survived
    check (quarters_survived between 1 and 1000);

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.startup_runs'::regclass
      and conname = 'chk_startup_runs_game_mode'
  ) then
    alter table public.startup_runs
      add constraint chk_startup_runs_game_mode
      check (game_mode in ('standard', 'endless'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.startup_runs'::regclass
      and conname = 'chk_startup_runs_challenge_date'
  ) then
    alter table public.startup_runs
      add constraint chk_startup_runs_challenge_date
      check (challenge_date is null or challenge_date ~ '^\d{4}-\d{2}-\d{2}$');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.quarterly_logs'::regclass
      and conname = 'chk_quarterly_logs_decisions_object'
  ) then
    alter table public.quarterly_logs
      add constraint chk_quarterly_logs_decisions_object
      check (jsonb_typeof(decisions_made) = 'object');
  end if;

  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.quarterly_logs'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%quarter_number%'
  loop
    execute format('alter table public.quarterly_logs drop constraint %I', c.conname);
  end loop;

  alter table public.quarterly_logs
    add constraint chk_quarterly_logs_quarter_number
    check (quarter_number between 1 and 1000);
end $$;

create index if not exists idx_startup_runs_leaderboard
  on public.startup_runs (final_valuation desc, created_at desc);

create index if not exists idx_startup_runs_mode_leaderboard
  on public.startup_runs (game_mode, final_valuation desc, created_at desc);

create index if not exists idx_startup_runs_user_id
  on public.startup_runs (user_id, created_at desc);

create index if not exists idx_startup_runs_daily_leaderboard
  on public.startup_runs (challenge_date, final_valuation desc, created_at desc)
  where challenge_date is not null;

create unique index if not exists idx_startup_runs_daily_user_unique
  on public.startup_runs (user_id, challenge_date)
  where user_id is not null and challenge_date is not null;

create index if not exists idx_quarterly_logs_run_id
  on public.quarterly_logs (run_id, quarter_number);

create index if not exists idx_quarterly_logs_user_id
  on public.quarterly_logs (user_id, run_id, quarter_number);

-- Multiplayer core tables
create table if not exists public.multiplayer_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text unique not null check (room_code ~ '^[A-Z0-9]{6}$'),
  host_player_id text not null check (char_length(trim(host_player_id)) between 1 and 80),
  host_user_id uuid references auth.users (id) on delete set null,
  host_name text not null check (char_length(trim(host_name)) between 1 and 80),
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  max_quarters integer not null default 16 check (max_quarters between 1 and 16),
  seed text,
  market_sentiment text check (
    market_sentiment is null
    or market_sentiment in ('tech_wave', 'capital_boom', 'macro_caution')
  ),
  created_at timestamptz not null default now()
);

alter table public.multiplayer_rooms
  add column if not exists host_user_id uuid references auth.users (id) on delete set null;

alter table public.multiplayer_rooms
  add column if not exists seed text;

alter table public.multiplayer_rooms
  add column if not exists market_sentiment text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.multiplayer_rooms'::regclass
      and conname = 'chk_multiplayer_rooms_sentiment'
  ) then
    alter table public.multiplayer_rooms
      add constraint chk_multiplayer_rooms_sentiment
      check (
        market_sentiment is null
        or market_sentiment in ('tech_wave', 'capital_boom', 'macro_caution')
      );
  end if;
end $$;

create table if not exists public.multiplayer_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.multiplayer_rooms (id) on delete cascade,
  player_id text not null check (char_length(trim(player_id)) between 1 and 80),
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  company_name text not null check (char_length(trim(company_name)) between 1 and 80),
  industry text not null check (char_length(trim(industry)) between 1 and 50),
  industry_id text,
  quarter integer not null default 1 check (quarter between 1 and 16),
  cash numeric not null default 0,
  revenue numeric not null default 0 check (revenue >= 0),
  valuation numeric not null default 0 check (valuation >= 0 and valuation <= 1000000000000),
  equity numeric not null default 100 check (equity >= 0 and equity <= 100),
  ending_status text check (ending_status is null or ending_status in ('bankrupt', 'burnout', 'sme', 'acquired', 'ipo')),
  is_finished boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (room_id, player_id)
);

alter table public.multiplayer_players
  add column if not exists industry_id text;

create index if not exists idx_multiplayer_rooms_code
  on public.multiplayer_rooms (room_code);

create index if not exists idx_multiplayer_players_room_rank
  on public.multiplayer_players (room_id, valuation desc, quarter desc);

alter table public.multiplayer_players replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'multiplayer_rooms'
  ) then
    alter publication supabase_realtime add table public.multiplayer_rooms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'multiplayer_players'
  ) then
    alter publication supabase_realtime add table public.multiplayer_players;
  end if;
end $$;

-- Cloud Auto-Save (saved_runs)
create table if not exists public.saved_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  company_name text not null check (char_length(trim(company_name)) between 1 and 80),
  industry text not null check (char_length(trim(industry)) between 1 and 50),
  game_mode text not null default 'standard' check (game_mode in ('standard', 'endless')),
  current_quarter integer not null default 1 check (current_quarter between 1 and 1000),
  cash numeric not null default 0,
  valuation numeric not null default 0 check (valuation >= 0 and valuation <= 1000000000000),
  game_state jsonb not null check (
    jsonb_typeof(game_state) = 'object'
    and octet_length(game_state::text) <= 524288
  ),
  updated_at timestamptz not null default now(),
  unique (user_id)
);
