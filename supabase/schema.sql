-- Zero-to-Exit Supabase Schema (Consolidated & Synced with supabase/migrations/001..003)
-- Run this file first, followed by supabase_security.sql (or run supabase/migrations/001..003 in order).

create extension if not exists pgcrypto;

-- ============================================================================
-- 1. Leaderboard & Quarterly Telemetry Tables
-- ============================================================================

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

-- ============================================================================
-- 2. Server-Issued One-Time Run Seed Tokens (service-role only)
-- ============================================================================

create table if not exists public.run_seed_tokens (
  id uuid primary key,
  seed text not null check (char_length(trim(seed)) between 1 and 80),
  user_id uuid references auth.users (id) on delete set null,
  ip_hash text not null check (char_length(ip_hash) between 16 and 128),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz
);

-- ============================================================================
-- 3. Multiplayer Realtime Tables
-- ============================================================================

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

create table if not exists public.multiplayer_auctions (
  id text primary key,
  room_id uuid not null references public.multiplayer_rooms (id) on delete cascade,
  type text not null check (type in ('strategic_contract', 'player_takeover')),
  title text not null check (char_length(trim(title)) between 1 and 160),
  description text not null check (char_length(description) <= 500),
  target_player_id text,
  target_company_name text not null check (char_length(trim(target_company_name)) between 1 and 120),
  target_valuation bigint not null check (target_valuation >= 0 and target_valuation <= 1000000000000),
  initiator_player_id text not null check (char_length(trim(initiator_player_id)) between 1 and 80),
  initiator_name text not null check (char_length(trim(initiator_name)) between 1 and 80),
  starting_price bigint not null check (starting_price >= 0),
  current_bid bigint not null check (current_bid >= 0),
  leader_player_id text not null check (char_length(trim(leader_player_id)) between 1 and 80),
  leader_name text not null check (char_length(trim(leader_name)) between 1 and 80),
  status text not null check (status in ('open', 'settled', 'rejected')),
  reward_summary text not null check (char_length(reward_summary) <= 240),
  bids jsonb not null default '[]'::jsonb check (jsonb_typeof(bids) = 'array'),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 4. Cloud Auto-Save (saved_runs)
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
-- 5. Idempotent Column Upgrades & Indexes for Existing Deployments
-- ============================================================================

alter table public.startup_runs
  add column if not exists user_id uuid references auth.users (id) on delete set null;
alter table public.startup_runs
  add column if not exists game_mode text not null default 'standard';
alter table public.startup_runs
  add column if not exists challenge_date text;

alter table public.quarterly_logs
  add column if not exists user_id uuid references auth.users (id) on delete set null;

alter table public.multiplayer_rooms
  add column if not exists host_user_id uuid references auth.users (id) on delete set null;
alter table public.multiplayer_rooms
  add column if not exists seed text;
alter table public.multiplayer_rooms
  add column if not exists market_sentiment text;

alter table public.multiplayer_players
  add column if not exists industry_id text;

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

create index if not exists idx_run_seed_tokens_user_created
  on public.run_seed_tokens (user_id, created_at desc)
  where user_id is not null;
create index if not exists idx_run_seed_tokens_ip_created
  on public.run_seed_tokens (ip_hash, created_at desc);
create index if not exists idx_run_seed_tokens_expires
  on public.run_seed_tokens (expires_at);

create index if not exists idx_multiplayer_rooms_code
  on public.multiplayer_rooms (room_code);
create index if not exists idx_multiplayer_players_room_rank
  on public.multiplayer_players (room_id, valuation desc, quarter desc);
create index if not exists idx_multiplayer_auctions_room_status
  on public.multiplayer_auctions (room_id, status, created_at desc);

-- ============================================================================
-- 6. Supabase Realtime Publication
-- ============================================================================

alter table public.multiplayer_players replica identity full;
alter table public.multiplayer_auctions replica identity full;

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

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'multiplayer_auctions'
  ) then
    alter publication supabase_realtime add table public.multiplayer_auctions;
  end if;
end $$;
