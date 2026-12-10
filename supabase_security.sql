-- Zero-to-Exit Supabase Security & RLS Configuration (Synced with supabase/migrations/002..003)
-- Run in Supabase SQL Editor after supabase/schema.sql.

-- ============================================================================
-- 1. Leaderboard Tables: Server-Verified Writes Only (Service Role)
-- ============================================================================

alter table public.startup_runs enable row level security;
alter table public.quarterly_logs enable row level security;

revoke insert, update, delete on table public.startup_runs from anon, authenticated;
revoke insert, update, delete on table public.quarterly_logs from anon, authenticated;

grant select on table public.startup_runs to anon, authenticated;
grant select on table public.quarterly_logs to anon, authenticated;

drop policy if exists "Allow public read startup_runs" on public.startup_runs;
create policy "Allow public read startup_runs"
  on public.startup_runs
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert startup_runs" on public.startup_runs;
drop policy if exists "Allow anon insert startup_runs" on public.startup_runs;
drop policy if exists "Allow authenticated insert startup_runs" on public.startup_runs;

drop policy if exists "Allow public read quarterly_logs" on public.quarterly_logs;
create policy "Allow public read quarterly_logs"
  on public.quarterly_logs
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert quarterly_logs" on public.quarterly_logs;
drop policy if exists "Allow anon insert quarterly_logs" on public.quarterly_logs;
drop policy if exists "Allow authenticated insert quarterly_logs" on public.quarterly_logs;

-- Remove legacy client-callable RPC if present
do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'submit_completed_run'
  ) then
    revoke execute on function public.submit_completed_run(jsonb, jsonb) from anon, authenticated;
    drop function if exists public.submit_completed_run(jsonb, jsonb);
  end if;
end $$;

-- ============================================================================
-- 2. One-Time Run Seed Tokens: Service Role Only
-- ============================================================================

alter table public.run_seed_tokens enable row level security;
revoke all on table public.run_seed_tokens from anon, authenticated;

-- ============================================================================
-- 3. Cloud Auto-Save (saved_runs): Authenticated Owner Only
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
-- 4. Multiplayer Hardening: Host-Scoped Rooms & Server-Authoritative Players/Auctions
-- ============================================================================

alter table public.multiplayer_rooms enable row level security;

revoke insert, update, delete on table public.multiplayer_rooms from anon;
grant select on table public.multiplayer_rooms to anon;
grant select, insert, update, delete on table public.multiplayer_rooms to authenticated;

drop policy if exists "Allow public read multiplayer_rooms" on public.multiplayer_rooms;
create policy "Allow public read multiplayer_rooms"
  on public.multiplayer_rooms
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert multiplayer_rooms" on public.multiplayer_rooms;
drop policy if exists "Allow host insert multiplayer_rooms" on public.multiplayer_rooms;
create policy "Allow host insert multiplayer_rooms"
  on public.multiplayer_rooms
  for insert
  to authenticated
  with check (
    auth.uid() is not null
    and host_user_id = auth.uid()
    and room_code ~ '^[A-Z0-9]{6}$'
    and char_length(trim(host_player_id)) between 1 and 80
    and char_length(trim(host_name)) between 1 and 80
    and status = 'lobby'
    and max_quarters between 1 and 16
  );

drop policy if exists "Allow public update multiplayer_rooms" on public.multiplayer_rooms;
drop policy if exists "Allow host update multiplayer_rooms" on public.multiplayer_rooms;
create policy "Allow host update multiplayer_rooms"
  on public.multiplayer_rooms
  for update
  to authenticated
  using (auth.uid() is not null and host_user_id = auth.uid())
  with check (
    auth.uid() is not null
    and host_user_id = auth.uid()
    and room_code ~ '^[A-Z0-9]{6}$'
    and char_length(trim(host_player_id)) between 1 and 80
    and char_length(trim(host_name)) between 1 and 80
    and status in ('lobby', 'playing', 'finished')
    and max_quarters between 1 and 16
  );

drop policy if exists "Allow public delete multiplayer_rooms" on public.multiplayer_rooms;
drop policy if exists "Allow host delete multiplayer_rooms" on public.multiplayer_rooms;
create policy "Allow host delete multiplayer_rooms"
  on public.multiplayer_rooms
  for delete
  to authenticated
  using (auth.uid() is not null and host_user_id = auth.uid());

alter table public.multiplayer_players enable row level security;

revoke insert, update, delete on table public.multiplayer_players from anon, authenticated;
grant select on table public.multiplayer_players to anon, authenticated;

drop policy if exists "Allow public read multiplayer_players" on public.multiplayer_players;
create policy "Allow public read multiplayer_players"
  on public.multiplayer_players
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert multiplayer_players" on public.multiplayer_players;
drop policy if exists "Allow public update multiplayer_players" on public.multiplayer_players;
drop policy if exists "Allow public delete multiplayer_players" on public.multiplayer_players;

alter table public.multiplayer_auctions enable row level security;

revoke insert, update, delete on table public.multiplayer_auctions from anon, authenticated;
grant select on table public.multiplayer_auctions to anon, authenticated;

drop policy if exists "Allow public read multiplayer_auctions" on public.multiplayer_auctions;
create policy "Allow public read multiplayer_auctions"
  on public.multiplayer_auctions
  for select
  to anon, authenticated
  using (true);
