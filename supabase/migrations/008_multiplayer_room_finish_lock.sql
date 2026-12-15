-- 008_multiplayer_room_finish_lock.sql
-- Fixes Multiplayer Room Completion race condition in public.mp_commit_progress:
--   - Serializes finishing commits (coalesce(p_is_finished, false) = true) by locking
--     public.multiplayer_rooms with FOR UPDATE before locking public.multiplayer_players.
--   - Keeps normal mid-game syncs (false) on FOR SHARE so concurrent syncs do not block.
--   - Rechecks v_room.status <> 'playing' immediately after acquiring the room lock.
--   - Updates room status to 'finished' and closes open auctions in the same transaction.
--
-- Lock-order invariant with public.mp_settle_auction:
--   - mp_commit_progress(finished): rooms (FOR UPDATE) -> player (FOR UPDATE) -> rooms (UPDATE) -> auctions (UPDATE)
--   - mp_commit_progress(sync):     rooms (FOR SHARE)  -> player (FOR UPDATE)
--   - mp_settle_auction:            rooms (FOR SHARE)  -> auction (FOR UPDATE) -> players (FOR UPDATE)
--   All paths acquire the room lock first; finishing commits take an exclusive room lock
--   upfront, preventing lock-upgrade deadlocks and cross-transaction cycles.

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
  v_is_finished boolean := coalesce(p_is_finished, false);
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

  -- Lock room before player: serialize finishing commits with FOR UPDATE, keep normal syncs on FOR SHARE.
  if v_is_finished then
    select * into v_room
    from public.multiplayer_rooms
    where id = p_room_id
    for update;
  else
    select * into v_room
    from public.multiplayer_rooms
    where id = p_room_id
    for share;
  end if;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'room_not_found', 'error', 'Không tìm thấy phòng.');
  end if;

  -- Recheck room status after acquiring the room lock.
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
    is_finished = v_is_finished,
    replay_log = p_replay_log,
    progress_revision = v_player.progress_revision + 1,
    updated_at = now()
  where id = v_player.id
  returning * into v_updated;

  v_room_status := v_room.status;
  if v_is_finished then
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

revoke all on function public.mp_commit_progress(uuid, text, bigint, jsonb, integer, numeric, numeric, numeric, numeric, text, boolean) from public, anon, authenticated;
grant execute on function public.mp_commit_progress(uuid, text, bigint, jsonb, integer, numeric, numeric, numeric, numeric, text, boolean) to service_role;
