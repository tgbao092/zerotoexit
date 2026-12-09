-- Zero-to-Exit Supabase Security & RLS Configuration
-- Run in Supabase SQL Editor after creating/updating tables via supabase/schema.sql.

-- 1. Idempotent column & constraint upgrades for existing deployments
alter table public.startup_runs
  add column if not exists user_id uuid references auth.users (id) on delete set null;

alter table public.quarterly_logs
  add column if not exists user_id uuid references auth.users (id) on delete set null;

create index if not exists idx_startup_runs_user_id
  on public.startup_runs (user_id, created_at desc);

create index if not exists idx_quarterly_logs_user_id
  on public.quarterly_logs (user_id, run_id, quarter_number);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_quarterly_logs_decisions_object'
  ) then
    alter table public.quarterly_logs
      add constraint chk_quarterly_logs_decisions_object
      check (jsonb_typeof(decisions_made) = 'object');
  end if;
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
    and quarters_survived between 1 and 16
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
    and quarters_survived between 1 and 16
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
    and quarter_number between 1 and 16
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
    and quarter_number between 1 and 16
    and revenue >= 0
    and burn_rate >= 0
    and product_score between 0 and 100
    and morale between 0 and 100
    and jsonb_typeof(decisions_made) = 'object'
    and decision_time_ms >= 0
  );

-- 5. Allow anon & authenticated to execute atomic submission RPC if present
do $$
begin
  if exists (
    select 1
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'submit_completed_run'
  ) then
    grant execute on function public.submit_completed_run(jsonb, jsonb) to anon, authenticated;
  end if;
end $$;
