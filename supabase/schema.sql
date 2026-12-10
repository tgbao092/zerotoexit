-- Zero-to-Exit Supabase Schema, Atomic RPC & User Ownership
-- Paste and run in Supabase SQL Editor.

create extension if not exists pgcrypto;

create table if not exists public.startup_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  founder_name text not null check (char_length(trim(founder_name)) between 1 and 80),
  company_name text not null check (char_length(trim(company_name)) between 1 and 80),
  industry text not null check (char_length(trim(industry)) between 1 and 50),
  game_mode text not null default 'standard' check (game_mode in ('standard', 'endless')),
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

create index if not exists idx_quarterly_logs_run_id
  on public.quarterly_logs (run_id, quarter_number);

create index if not exists idx_quarterly_logs_user_id
  on public.quarterly_logs (user_id, run_id, quarter_number);

-- Atomic RPC: inserts startup_runs + quarterly_logs in a single transaction.
-- Server-side derives effective_user_id from auth.uid() so authenticated callers
-- cannot spoof another user's ID, while anon guests store user_id = null.
create or replace function public.submit_completed_run(
  run_data jsonb,
  logs_data jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_run_id uuid;
  logs_count integer;
  effective_user_id uuid := auth.uid();
  claimed_user_id text := nullif(trim(coalesce(run_data->>'user_id', '')), '');
  effective_game_mode text := coalesce(nullif(trim(run_data->>'game_mode'), ''), 'standard');
begin
  logs_count := jsonb_array_length(coalesce(logs_data, '[]'::jsonb));
  if logs_count is null or logs_count < 1 or logs_count > 1000 then
    raise exception 'logs_data must contain between 1 and 1000 quarters';
  end if;

  if effective_game_mode not in ('standard', 'endless') then
    effective_game_mode := 'standard';
  end if;

  if effective_user_id is not null and claimed_user_id is not null
     and claimed_user_id <> effective_user_id::text then
    raise exception 'user_id mismatch with authenticated session';
  end if;

  insert into public.startup_runs (
    user_id,
    founder_name,
    company_name,
    industry,
    game_mode,
    quarters_survived,
    ending_status,
    final_valuation,
    founder_equity_pct
  )
  values (
    effective_user_id,
    run_data->>'founder_name',
    run_data->>'company_name',
    run_data->>'industry',
    effective_game_mode,
    (run_data->>'quarters_survived')::integer,
    run_data->>'ending_status',
    (run_data->>'final_valuation')::bigint,
    (run_data->>'founder_equity_pct')::numeric(5, 2)
  )
  returning id into new_run_id;

  insert into public.quarterly_logs (
    run_id,
    user_id,
    founder_name,
    quarter_number,
    cash_balance,
    revenue,
    burn_rate,
    product_score,
    morale,
    decisions_made,
    event_triggered,
    decision_time_ms
  )
  select
    new_run_id,
    effective_user_id,
    log_item->>'founder_name',
    (log_item->>'quarter_number')::integer,
    (log_item->>'cash_balance')::bigint,
    (log_item->>'revenue')::bigint,
    (log_item->>'burn_rate')::bigint,
    (log_item->>'product_score')::integer,
    (log_item->>'morale')::integer,
    log_item->'decisions_made',
    log_item->>'event_triggered',
    (log_item->>'decision_time_ms')::integer
  from jsonb_array_elements(coalesce(logs_data, '[]'::jsonb)) as log_item;

  return new_run_id;
end;
$$;

grant execute on function public.submit_completed_run(jsonb, jsonb) to anon, authenticated;

-- Note: Run supabase_security.sql right after this file to enable RLS,
-- grant SELECT/INSERT to anon & authenticated, and revoke UPDATE/DELETE.

-- ============================================================================
-- Đợt 3: Multiplayer Realtime Tables & Publication
-- ============================================================================

create table if not exists public.multiplayer_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text unique not null check (room_code ~ '^[A-Z0-9]{6}$'),
  host_player_id text not null check (char_length(trim(host_player_id)) between 1 and 80),
  host_name text not null check (char_length(trim(host_name)) between 1 and 80),
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'finished')),
  max_quarters integer not null default 16 check (max_quarters between 1 and 16),
  created_at timestamptz not null default now()
);

create table if not exists public.multiplayer_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.multiplayer_rooms (id) on delete cascade,
  player_id text not null check (char_length(trim(player_id)) between 1 and 80),
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  company_name text not null check (char_length(trim(company_name)) between 1 and 80),
  industry text not null check (char_length(trim(industry)) between 1 and 50),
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

create index if not exists idx_multiplayer_rooms_code
  on public.multiplayer_rooms (room_code);

create index if not exists idx_multiplayer_players_room_rank
  on public.multiplayer_players (room_id, valuation desc, quarter desc);

-- Enable Supabase Realtime idempotently for multiplayer tables
alter table public.multiplayer_players replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'multiplayer_rooms'
  ) then
    alter publication supabase_realtime add table public.multiplayer_rooms;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'multiplayer_players'
  ) then
    alter publication supabase_realtime add table public.multiplayer_players;
  end if;
end $$;

-- ============================================================================
-- Đợt 5: Cloud Auto-Save (saved_runs)
-- ============================================================================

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

-- ============================================================================
-- Seeded Multiplayer Rooms & Daily Challenge Support
-- ============================================================================

alter table public.multiplayer_rooms
  add column if not exists seed text;

alter table public.multiplayer_rooms
  add column if not exists market_sentiment text;

alter table public.startup_runs
  add column if not exists challenge_date text;

create index if not exists idx_startup_runs_daily_leaderboard
  on public.startup_runs (challenge_date, final_valuation desc, created_at desc)
  where challenge_date is not null;

create unique index if not exists idx_startup_runs_daily_user_unique
  on public.startup_runs (user_id, challenge_date)
  where user_id is not null and challenge_date is not null;
