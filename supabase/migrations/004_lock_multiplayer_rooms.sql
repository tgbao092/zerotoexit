-- 004_lock_multiplayer_rooms.sql
-- Lock public.multiplayer_rooms to read-only for client roles (anon, authenticated).
-- All room creations, updates, and deletions must go through api/multiplayer.ts (service role).

alter table public.multiplayer_rooms enable row level security;

revoke insert, update, delete on table public.multiplayer_rooms from anon, authenticated;
grant select on table public.multiplayer_rooms to anon, authenticated;

drop policy if exists "Allow host insert multiplayer_rooms" on public.multiplayer_rooms;
drop policy if exists "Allow host update multiplayer_rooms" on public.multiplayer_rooms;
drop policy if exists "Allow host delete multiplayer_rooms" on public.multiplayer_rooms;

drop policy if exists "Allow public read multiplayer_rooms" on public.multiplayer_rooms;
create policy "Allow public read multiplayer_rooms"
  on public.multiplayer_rooms
  for select
  to anon, authenticated
  using (true);
