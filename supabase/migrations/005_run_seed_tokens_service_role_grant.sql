-- 005_run_seed_tokens_service_role_grant.sql
-- Ensure service_role has explicit schema, table, and sequence privileges for public.run_seed_tokens
-- while keeping RLS enabled and anon/authenticated completely revoked.

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.run_seed_tokens to service_role;
grant usage, select on all sequences in schema public to service_role;

alter table public.run_seed_tokens enable row level security;
revoke all on table public.run_seed_tokens from anon, authenticated;
