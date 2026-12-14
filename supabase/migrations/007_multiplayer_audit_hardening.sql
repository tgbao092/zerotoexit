-- 007_multiplayer_audit_hardening.sql
-- Hardens Multiplayer integrity:
--   1. Adds progress_revision + replay_log to multiplayer_players for append-only CAS sync (MP-01, MP-02)
--   2. Resolves any duplicate open auctions and enforces 1 open auction per room (MP-07)
--   3. Adds atomic RPCs mp_commit_progress and mp_settle_auction (MP-01, MP-02, MP-03, MP-04)

alter table public.multiplayer_players
  add column if not exists progress_revision bigint not null default 0,
  add column if not exists replay_log jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.multiplayer_players'::regclass
      and conname = 'chk_multiplayer_players_progress_revision_nonneg'
  ) then
    alter table public.multiplayer_players
      add constraint chk_multiplayer_players_progress_revision_nonneg
      check (progress_revision >= 0);
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.multiplayer_players'::regclass
      and conname = 'chk_multiplayer_players_replay_log_array'
  ) then
    alter table public.multiplayer_players
      add constraint chk_multiplayer_players_replay_log_array
      check (jsonb_typeof(replay_log) = 'array');
  end if;
end $$;

-- Close any open auctions in rooms that are no longer playing
update public.multiplayer_auctions a
set status = 'rejected'
from public.multiplayer_rooms r
where a.room_id = r.id
  and a.status = 'open'
  and r.status <> 'playing';

-- Safely resolve any duplicate open auctions per room before adding the unique partial index
with ranked_open as (
  select
    id,
    row_number() over (partition by room_id order by created_at desc, id desc) as rn
  from public.multiplayer_auctions
  where status = 'open'
)
update public.multiplayer_auctions a
set status = 'rejected'
from ranked_open ro
where a.id = ro.id
  and ro.rn > 1;

create unique index if not exists uq_one_open_auction_per_room
  on public.multiplayer_auctions (room_id)
  where status = 'open';

create or replace function public.mp_commit_progress(
  p_room_id uuid,
  p_player_id text,
  p_expected_revision bigint,
  p_replay_log jsonb,
  p_quarter integer,
  p_cash numeric,
  p_revenue numeric,
  p_valuation numeric,
  p_equity numeric,
  p_ending_status text,
  p_is_finished boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.multiplayer_rooms%rowtype;
  v_player public.multiplayer_players%rowtype;
  v_updated public.multiplayer_players%rowtype;
  v_old_len integer;
  v_new_len integer;
  v_idx integer;
  v_all_finished boolean;
  v_room_status text;
begin
  if p_replay_log is null or jsonb_typeof(p_replay_log) <> 'array' then
    return jsonb_build_object('ok', false, 'code', 'invalid_replay', 'error', 'Invalid replay log.');
  end if;

  v_new_len := jsonb_array_length(p_replay_log);
  if v_new_len <= 0 then
    return jsonb_build_object('ok', false, 'code', 'empty_replay', 'error', 'Replay commands cannot be empty.');
  end if;

  select * into v_room
  from public.multiplayer_rooms
  where id = p_room_id
  for share;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'room_not_found', 'error', 'Không tìm thấy phòng.');
  end if;

  if v_room.status <> 'playing' then
    return jsonb_build_object(
      'ok', false,
      'code', 'room_not_playing',
      'error', 'Phòng không ở trạng thái đang chơi.',
      'room_status', v_room.status
    );
  end if;

  select * into v_player
  from public.multiplayer_players
  where room_id = p_room_id
    and player_id = p_player_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'player_not_found', 'error', 'Bạn không phải thành viên của phòng này.');
  end if;

  if v_player.is_finished then
    return jsonb_build_object(
      'ok', false,
      'code', 'already_finished',
      'error', 'Startup đã kết thúc ván chơi.',
      'player', to_jsonb(v_player),
      'room_status', v_room.status
    );
  end if;

  if p_expected_revision is not null and v_player.progress_revision <> p_expected_revision then
    return jsonb_build_object(
      'ok', false,
      'code', 'revision_conflict',
      'error', 'Trạng thái đồng bộ đã thay đổi trên server.',
      'player', to_jsonb(v_player),
      'room_status', v_room.status
    );
  end if;

  v_old_len := coalesce(jsonb_array_length(v_player.replay_log), 0);
  if v_new_len < v_old_len then
    return jsonb_build_object(
      'ok', false,
      'code', 'replay_conflict',
      'error', 'Chuỗi lệnh ngắn hơn lịch sử đã lưu trên server.',
      'player', to_jsonb(v_player),
      'room_status', v_room.status
    );
  end if;

  for v_idx in 0 .. (v_old_len - 1) loop
    if (v_player.replay_log -> v_idx) is distinct from (p_replay_log -> v_idx) then
      return jsonb_build_object(
        'ok', false,
        'code', 'replay_conflict',
        'error', 'Chuỗi lệnh không khớp với lịch sử đã được server chấp nhận.',
        'player', to_jsonb(v_player),
        'room_status', v_room.status
      );
    end if;
  end loop;

  if v_new_len = v_old_len then
    return jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'player', to_jsonb(v_player),
      'room_status', v_room.status
    );
  end if;

  update public.multiplayer_players
  set
    quarter = p_quarter,
    cash = p_cash,
    revenue = p_revenue,
    valuation = p_valuation,
    equity = p_equity,
    ending_status = p_ending_status,
    is_finished = p_is_finished,
    replay_log = p_replay_log,
    progress_revision = v_player.progress_revision + 1,
    updated_at = now()
  where id = v_player.id
  returning * into v_updated;

  v_room_status := v_room.status;
  if p_is_finished then
    select bool_and(is_finished) into v_all_finished
    from public.multiplayer_players
    where room_id = p_room_id;

    if coalesce(v_all_finished, false) then
      update public.multiplayer_rooms
      set status = 'finished'
      where id = p_room_id
        and status = 'playing';

      update public.multiplayer_auctions
      set status = 'rejected'
      where room_id = p_room_id
        and status = 'open';

      v_room_status := 'finished';
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'player', to_jsonb(v_updated),
    'room_status', v_room_status
  );
end;
$$;

create or replace function public.mp_settle_auction(
  p_room_id uuid,
  p_auction_id text,
  p_next_status text,
  p_expected_bid bigint,
  p_expected_leader_id text,
  p_actor_player_id text,
  p_next_bids jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.multiplayer_rooms%rowtype;
  v_auction public.multiplayer_auctions%rowtype;
  v_actor public.multiplayer_players%rowtype;
  v_leader public.multiplayer_players%rowtype;
  v_target public.multiplayer_players%rowtype;
  v_updated public.multiplayer_auctions%rowtype;
begin
  if p_next_status not in ('settled', 'rejected') then
    return jsonb_build_object('ok', false, 'code', 'invalid_status', 'error', 'Trạng thái đấu giá không hợp lệ.');
  end if;

  select * into v_room
  from public.multiplayer_rooms
  where id = p_room_id
  for share;

  if not found or v_room.status <> 'playing' then
    return jsonb_build_object('ok', false, 'code', 'room_not_playing', 'error', 'Phòng không ở trạng thái đang chơi.');
  end if;

  select * into v_auction
  from public.multiplayer_auctions
  where id = p_auction_id
    and room_id = p_room_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'auction_not_found', 'error', 'Không tìm thấy phiên đấu giá.');
  end if;

  if v_auction.status <> 'open' then
    return jsonb_build_object('ok', false, 'code', 'auction_closed', 'error', 'Phiên đấu giá đã được xử lý.');
  end if;

  if v_auction.current_bid <> p_expected_bid or v_auction.leader_player_id <> p_expected_leader_id then
    return jsonb_build_object('ok', false, 'code', 'bid_changed', 'error', 'Giá đấu hoặc người dẫn đầu vừa thay đổi, vui lòng thử lại.');
  end if;

  select * into v_actor
  from public.multiplayer_players
  where room_id = p_room_id
    and player_id = p_actor_player_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'actor_not_found', 'error', 'Bạn không thuộc phòng chơi này.');
  end if;

  if v_actor.is_finished then
    return jsonb_build_object('ok', false, 'code', 'actor_finished', 'error', 'Startup đã kết thúc ván chơi.');
  end if;

  if p_next_status = 'settled' then
    select * into v_leader
    from public.multiplayer_players
    where room_id = p_room_id
      and player_id = v_auction.leader_player_id
    for update;

    if not found or v_leader.is_finished then
      return jsonb_build_object('ok', false, 'code', 'leader_finished', 'error', 'Người dẫn đầu đã kết thúc ván chơi.');
    end if;

    if v_leader.cash < v_auction.current_bid then
      return jsonb_build_object('ok', false, 'code', 'insufficient_cash', 'error', 'Người dẫn đầu không còn đủ tiền mặt để thanh toán.');
    end if;

    if v_auction.type = 'player_takeover' and v_auction.target_player_id is not null then
      select * into v_target
      from public.multiplayer_players
      where room_id = p_room_id
        and player_id = v_auction.target_player_id
      for update;

      if not found or v_target.is_finished then
        return jsonb_build_object('ok', false, 'code', 'target_finished', 'error', 'Startup mục tiêu đã kết thúc ván chơi.');
      end if;
    end if;
  end if;

  update public.multiplayer_auctions
  set
    status = p_next_status,
    bids = coalesce(p_next_bids, v_auction.bids)
  where id = v_auction.id
  returning * into v_updated;

  return jsonb_build_object('ok', true, 'auction', to_jsonb(v_updated));
end;
$$;

revoke all on function public.mp_commit_progress(uuid, text, bigint, jsonb, integer, numeric, numeric, numeric, numeric, text, boolean) from public, anon, authenticated;
grant execute on function public.mp_commit_progress(uuid, text, bigint, jsonb, integer, numeric, numeric, numeric, numeric, text, boolean) to service_role;

revoke all on function public.mp_settle_auction(uuid, text, text, bigint, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.mp_settle_auction(uuid, text, text, bigint, text, text, jsonb) to service_role;
