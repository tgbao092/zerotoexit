-- 006_grant_all_tables_to_service_role.sql
-- Grant service_role full DML & sequence privileges across all current and future tables in public
-- so Serverless API endpoints (api/start-run.ts, api/submit-run.ts, api/multiplayer.ts) never hit
-- permission denied errors, while keeping RLS enabled and client write privileges locked.

grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to service_role;

-- Reaffirm RLS & locked client permissions on all server-authoritative tables
alter table public.startup_runs enable row level security;
alter table public.quarterly_logs enable row level security;
alter table public.saved_runs enable row level security;
alter table public.run_seed_tokens enable row level security;
alter table public.multiplayer_rooms enable row level security;
alter table public.multiplayer_players enable row level security;
alter table public.multiplayer_auctions enable row level security;

revoke all on table public.run_seed_tokens from anon, authenticated;
revoke insert, update, delete on table public.startup_runs from anon, authenticated;
revoke insert, update, delete on table public.quarterly_logs from anon, authenticated;
revoke insert, update, delete on table public.multiplayer_rooms from anon, authenticated;
revoke insert, update, delete on table public.multiplayer_players from anon, authenticated;
revoke insert, update, delete on table public.multiplayer_auctions from anon, authenticated;
