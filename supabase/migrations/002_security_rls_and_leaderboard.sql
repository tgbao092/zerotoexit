-- 002_security_rls_and_leaderboard.sql
-- Lock startup_runs & quarterly_logs to server-verified writes only (SUPABASE_SERVICE_ROLE_KEY),
-- remove legacy client RPC submit_completed_run, and enforce owner-only saved_runs RLS.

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

-- Cloud Auto-Save RLS (authenticated owners only; anon completely blocked)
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
