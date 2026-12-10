-- 003_seed_tokens_and_multiplayer_hardening.sql
-- 1. One-time server-issued run seed tokens & rate limit tracking (service-role only)
-- 2. Server-authoritative multiplayer_auctions table + Realtime
-- 3. Tightened RLS on multiplayer_rooms (host_user_id = auth.uid() for UPDATE/DELETE)
--    and read-only client access on multiplayer_players / multiplayer_auctions.

create table if not exists public.run_seed_tokens (
  id uuid primary key,
  seed text not null check (char_length(trim(seed)) between 1 and 80),
  user_id uuid references auth.users (id) on delete set null,
  ip_hash text not null check (char_length(ip_hash) between 16 and 128),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz
);

create index if not exists idx_run_seed_tokens_user_created
  on public.run_seed_tokens (user_id, created_at desc)
  where user_id is not null;

create index if not exists idx_run_seed_tokens_ip_created
  on public.run_seed_tokens (ip_hash, created_at desc);

create index if not exists idx_run_seed_tokens_expires
  on public.run_seed_tokens (expires_at);

alter table public.run_seed_tokens enable row level security;
revoke all on table public.run_seed_tokens from anon, authenticated;

-- Multiplayer Auctions (server-authoritative via api/multiplayer.ts)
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

create index if not exists idx_multiplayer_auctions_room_status
  on public.multiplayer_auctions (room_id, status, created_at desc);

alter table public.multiplayer_auctions replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'multiplayer_auctions'
  ) then
    alter publication supabase_realtime add table public.multiplayer_auctions;
  end if;
end $$;

alter table public.multiplayer_auctions enable row level security;
revoke insert, update, delete on table public.multiplayer_auctions from anon, authenticated;
grant select on table public.multiplayer_auctions to anon, authenticated;

drop policy if exists "Allow public read multiplayer_auctions" on public.multiplayer_auctions;
create policy "Allow public read multiplayer_auctions"
  on public.multiplayer_auctions
  for select
  to anon, authenticated
  using (true);

-- Tighten multiplayer_rooms RLS: no broad using (true) on UPDATE/DELETE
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

-- Lock direct client writes on multiplayer_players (all writes via api/multiplayer.ts)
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
