-- Zero-to-Exit Supabase Security & RLS Configuration
-- Run in Supabase SQL Editor after creating/updating tables via supabase/schema.sql.

-- 1. Idempotent column & constraint upgrades for existing deployments
alter table public.startup_runs
  add column if not exists user_id uuid references auth.users (id) on delete set null;

alter table public.startup_runs
  add column if not exists game_mode text not null default 'standard';

alter table public.quarterly_logs
  add column if not exists user_id uuid references auth.users (id) on delete set null;

create index if not exists idx_startup_runs_user_id
  on public.startup_runs (user_id, created_at desc);

create index if not exists idx_startup_runs_mode_leaderboard
  on public.startup_runs (game_mode, final_valuation desc, created_at desc);

create index if not exists idx_quarterly_logs_user_id
  on public.quarterly_logs (user_id, run_id, quarter_number);

do $$
declare
  c record;
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_quarterly_logs_decisions_object'
  ) then
    alter table public.quarterly_logs
      add constraint chk_quarterly_logs_decisions_object
      check (jsonb_typeof(decisions_made) = 'object');
  end if;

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

-- 2. Enable Row Level Security (RLS) on both tables
alter table public.startup_runs enable row level security;
alter table public.quarterly_logs enable row level security;

-- 3. Block UPDATE and DELETE completely from client roles (anon, authenticated)
revoke update, delete on table public.startup_runs from anon, authenticated;
revoke update, delete on table public.quarterly_logs from anon, authenticated;

grant select, insert on table public.startup_runs to anon, authenticated;
grant select, insert on table public.quarterly_logs to anon, authenticated;

-- 4. RLS Policies:
--    - SELECT: public read for leaderboard & user run history
--    - INSERT (anon): allowed only with user_id is null (guest mode)
--    - INSERT (authenticated): allowed with user_id is null or user_id = auth.uid()
--    - UPDATE/DELETE: no policies (denied)
drop policy if exists "Allow public read startup_runs" on public.startup_runs;
create policy "Allow public read startup_runs"
  on public.startup_runs
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert startup_runs" on public.startup_runs;
drop policy if exists "Allow anon insert startup_runs" on public.startup_runs;
create policy "Allow anon insert startup_runs"
  on public.startup_runs
  for insert
  to anon
  with check (
    user_id is null
    and char_length(trim(founder_name)) between 1 and 80
    and char_length(trim(company_name)) between 1 and 80
    and char_length(trim(industry)) between 1 and 50
    and game_mode in ('standard', 'endless')
    and quarters_survived between 1 and 1000
    and ending_status in ('bankrupt', 'burnout', 'sme', 'acquired', 'ipo')
    and final_valuation >= 0
    and final_valuation <= 1000000000000
    and founder_equity_pct >= 0
    and founder_equity_pct <= 100
  );

drop policy if exists "Allow authenticated insert startup_runs" on public.startup_runs;
create policy "Allow authenticated insert startup_runs"
  on public.startup_runs
  for insert
  to authenticated
  with check (
    (user_id is null or user_id = auth.uid())
    and char_length(trim(founder_name)) between 1 and 80
    and char_length(trim(company_name)) between 1 and 80
    and char_length(trim(industry)) between 1 and 50
    and game_mode in ('standard', 'endless')
    and quarters_survived between 1 and 1000
    and ending_status in ('bankrupt', 'burnout', 'sme', 'acquired', 'ipo')
    and final_valuation >= 0
    and final_valuation <= 1000000000000
    and founder_equity_pct >= 0
    and founder_equity_pct <= 100
  );

drop policy if exists "Allow public read quarterly_logs" on public.quarterly_logs;
create policy "Allow public read quarterly_logs"
  on public.quarterly_logs
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert quarterly_logs" on public.quarterly_logs;
drop policy if exists "Allow anon insert quarterly_logs" on public.quarterly_logs;
create policy "Allow anon insert quarterly_logs"
  on public.quarterly_logs
  for insert
  to anon
  with check (
    user_id is null
    and exists (
      select 1 from public.startup_runs r
      where r.id = quarterly_logs.run_id
        and r.user_id is not distinct from quarterly_logs.user_id
    )
    and char_length(trim(founder_name)) between 1 and 80
    and quarter_number between 1 and 1000
    and revenue >= 0
    and burn_rate >= 0
    and product_score between 0 and 100
    and morale between 0 and 100
    and jsonb_typeof(decisions_made) = 'object'
    and decision_time_ms >= 0
  );

drop policy if exists "Allow authenticated insert quarterly_logs" on public.quarterly_logs;
create policy "Allow authenticated insert quarterly_logs"
  on public.quarterly_logs
  for insert
  to authenticated
  with check (
    (user_id is null or user_id = auth.uid())
    and exists (
      select 1 from public.startup_runs r
      where r.id = quarterly_logs.run_id
        and r.user_id is not distinct from quarterly_logs.user_id
    )
    and char_length(trim(founder_name)) between 1 and 80
    and quarter_number between 1 and 1000
    and revenue >= 0
    and burn_rate >= 0
    and product_score between 0 and 100
    and morale between 0 and 100
    and jsonb_typeof(decisions_made) = 'object'
    and decision_time_ms >= 0
  );

-- ============================================================================
-- Seeded Server-Verified Run Submission Hardening
-- Restrict direct client INSERTs on startup_runs and quarterly_logs once
-- api/submit-run.ts (with SUPABASE_SERVICE_ROLE_KEY) is active in production.
-- Keeps SELECT public for Leaderboard & Run History, and leaves saved_runs,
-- multiplayer_rooms, and multiplayer_players policies untouched.
-- ============================================================================

revoke insert on table public.startup_runs from anon, authenticated;
revoke insert on table public.quarterly_logs from anon, authenticated;

drop policy if exists "Allow anon insert startup_runs" on public.startup_runs;
drop policy if exists "Allow authenticated insert startup_runs" on public.startup_runs;
drop policy if exists "Allow anon insert quarterly_logs" on public.quarterly_logs;
drop policy if exists "Allow authenticated insert quarterly_logs" on public.quarterly_logs;

do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'submit_completed_run'
  ) then
    revoke execute on function public.submit_completed_run(jsonb, jsonb) from anon, authenticated;
  end if;
end $$;

-- ============================================================================
-- Đợt 3: Multiplayer Realtime RLS Policies (strictly isolated from Đợt 1-2)
-- ============================================================================

alter table public.multiplayer_rooms enable row level security;
alter table public.multiplayer_players enable row level security;

grant select, insert, update, delete on table public.multiplayer_rooms to anon, authenticated;
grant select, insert, update, delete on table public.multiplayer_players to anon, authenticated;

drop policy if exists "Allow public read multiplayer_rooms" on public.multiplayer_rooms;
create policy "Allow public read multiplayer_rooms"
  on public.multiplayer_rooms
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert multiplayer_rooms" on public.multiplayer_rooms;
create policy "Allow public insert multiplayer_rooms"
  on public.multiplayer_rooms
  for insert
  to anon, authenticated
  with check (
    room_code ~ '^[A-Z0-9]{6}$'
    and char_length(trim(host_player_id)) between 1 and 80
    and char_length(trim(host_name)) between 1 and 80
    and status = 'lobby'
    and max_quarters between 1 and 16
  );

drop policy if exists "Allow public update multiplayer_rooms" on public.multiplayer_rooms;
create policy "Allow public update multiplayer_rooms"
  on public.multiplayer_rooms
  for update
  to anon, authenticated
  using (true)
  with check (
    room_code ~ '^[A-Z0-9]{6}$'
    and char_length(trim(host_player_id)) between 1 and 80
    and char_length(trim(host_name)) between 1 and 80
    and status in ('lobby', 'playing', 'finished')
    and max_quarters between 1 and 16
  );

drop policy if exists "Allow public delete multiplayer_rooms" on public.multiplayer_rooms;
create policy "Allow public delete multiplayer_rooms"
  on public.multiplayer_rooms
  for delete
  to anon, authenticated
  using (true);

drop policy if exists "Allow public read multiplayer_players" on public.multiplayer_players;
create policy "Allow public read multiplayer_players"
  on public.multiplayer_players
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert multiplayer_players" on public.multiplayer_players;
create policy "Allow public insert multiplayer_players"
  on public.multiplayer_players
  for insert
  to anon, authenticated
  with check (
    char_length(trim(player_id)) between 1 and 80
    and (user_id is null or user_id = auth.uid())
    and char_length(trim(display_name)) between 1 and 80
    and char_length(trim(company_name)) between 1 and 80
    and char_length(trim(industry)) between 1 and 50
    and quarter between 1 and 16
    and revenue >= 0
    and valuation >= 0
    and valuation <= 1000000000000
    and equity >= 0
    and equity <= 100
    and (ending_status is null or ending_status in ('bankrupt', 'burnout', 'sme', 'acquired', 'ipo'))
  );

drop policy if exists "Allow public update multiplayer_players" on public.multiplayer_players;
create policy "Allow public update multiplayer_players"
  on public.multiplayer_players
  for update
  to anon, authenticated
  using (user_id is null or user_id = auth.uid())
  with check (
    char_length(trim(player_id)) between 1 and 80
    and (user_id is null or user_id = auth.uid())
    and char_length(trim(display_name)) between 1 and 80
    and char_length(trim(company_name)) between 1 and 80
    and char_length(trim(industry)) between 1 and 50
    and quarter between 1 and 16
    and revenue >= 0
    and valuation >= 0
    and valuation <= 1000000000000
    and equity >= 0
    and equity <= 100
    and (ending_status is null or ending_status in ('bankrupt', 'burnout', 'sme', 'acquired', 'ipo'))
  );

drop policy if exists "Allow public delete multiplayer_players" on public.multiplayer_players;
create policy "Allow public delete multiplayer_players"
  on public.multiplayer_players
  for delete
  to anon, authenticated
  using (user_id is null or user_id = auth.uid());

-- ============================================================================
-- Đợt 5: Cloud Auto-Save RLS (authenticated only; anon completely blocked)
-- ============================================================================

alter table public.saved_runs enable row level security;

revoke all on table public.saved_runs from anon;
grant select, insert, update, delete on table public.saved_runs to authenticated;

drop policy if exists "Allow owner select saved_runs" on public.saved_runs;
create policy "Allow owner select saved_runs"
  on public.saved_runs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Allow owner insert saved_runs" on public.saved_runs;
create policy "Allow owner insert saved_runs"
  on public.saved_runs
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and char_length(trim(company_name)) between 1 and 80
    and char_length(trim(industry)) between 1 and 50
    and game_mode in ('standard', 'endless')
    and current_quarter between 1 and 1000
    and valuation >= 0
    and valuation <= 1000000000000
    and jsonb_typeof(game_state) = 'object'
  );

drop policy if exists "Allow owner update saved_runs" on public.saved_runs;
create policy "Allow owner update saved_runs"
  on public.saved_runs
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and char_length(trim(company_name)) between 1 and 80
    and char_length(trim(industry)) between 1 and 50
    and game_mode in ('standard', 'endless')
    and current_quarter between 1 and 1000
    and valuation >= 0
    and valuation <= 1000000000000
    and jsonb_typeof(game_state) = 'object'
  );

drop policy if exists "Allow owner delete saved_runs" on public.saved_runs;
create policy "Allow owner delete saved_runs"
  on public.saved_runs
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- Shared Multiplayer Room Seed & Daily Challenge Columns/Constraints
-- ============================================================================

alter table public.multiplayer_rooms
  add column if not exists seed text;

alter table public.multiplayer_rooms
  add column if not exists market_sentiment text;

alter table public.startup_runs
  add column if not exists challenge_date text;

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

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.startup_runs'::regclass
      and conname = 'chk_startup_runs_challenge_date'
  ) then
    alter table public.startup_runs
      add constraint chk_startup_runs_challenge_date
      check (
        challenge_date is null
        or challenge_date ~ '^\d{4}-\d{2}-\d{2}$'
      );
  end if;
end $$;

create index if not exists idx_startup_runs_daily_leaderboard
  on public.startup_runs (challenge_date, final_valuation desc, created_at desc)
  where challenge_date is not null;

create unique index if not exists idx_startup_runs_daily_user_unique
  on public.startup_runs (user_id, challenge_date)
  where user_id is not null and challenge_date is not null;
