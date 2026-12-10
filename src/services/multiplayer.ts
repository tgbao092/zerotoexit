import { INDUSTRIES, MAX_QUARTERS, MAX_VALUATION } from '../engine/constants';
import { generateRunSeed, getMultiplayerRoomSeed } from '../engine/rng';
import { createInitialState } from '../engine/simulation';
import type {
  GameState,
  MarketSentimentId,
  MultiplayerAuctionState,
  MultiplayerPlayer,
  MultiplayerRoom,
} from '../engine/types';
import type { AuthUser } from './auth';
import { isSupabaseConfigured, supabase } from './supabase';
import { mapEndingStatus, type RunProfile } from './telemetry';

export const MAX_ROOM_PLAYERS = 8;

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GUEST_STORAGE_KEY = 'zte_guest_player_id';

export type RoomActionResult<T = void> =
  | { ok: true; data: T }
  | { ok: false; reason: 'not_configured' | 'error'; message: string };

export function generateRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    const idx = Math.min(
      ROOM_CODE_CHARS.length - 1,
      Math.floor(rng() * ROOM_CODE_CHARS.length),
    );
    code += ROOM_CODE_CHARS[idx];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function getOrCreatePlayerId(authUser: AuthUser | null): string {
  if (authUser?.id) return authUser.id;
  try {
    const existing = window.sessionStorage.getItem(GUEST_STORAGE_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `guest_${crypto.randomUUID().slice(0, 12)}`
        : `guest_${Math.random().toString(36).slice(2, 12)}`;
    window.sessionStorage.setItem(GUEST_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `guest_${Math.random().toString(36).slice(2, 12)}`;
  }
}

export function sortRoomPlayers(
  players: MultiplayerPlayer[],
): MultiplayerPlayer[] {
  return [...players].sort((a, b) => {
    if (b.valuation !== a.valuation) return b.valuation - a.valuation;
    if (b.quarter !== a.quarter) return b.quarter - a.quarter;
    return b.cash - a.cash;
  });
}

export function areAllPlayersFinished(players: MultiplayerPlayer[]): boolean {
  return players.length > 0 && players.every((p) => p.is_finished);
}

function sanitizeText(value: string, maxLen: number, fallback: string): string {
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

export async function fetchRoomPlayers(
  roomId: string,
): Promise<RoomActionResult<MultiplayerPlayer[]>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Chưa cấu hình Supabase (.env).',
    };
  }

  try {
    const { data, error } = await supabase
      .from('multiplayer_players')
      .select('*')
      .eq('room_id', roomId)
      .order('valuation', { ascending: false });

    if (error) {
      return { ok: false, reason: 'error', message: error.message };
    }
    return {
      ok: true,
      data: sortRoomPlayers((data ?? []) as MultiplayerPlayer[]),
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi tải thành viên phòng.',
    };
  }
}

export async function createRoom(
  playerId: string,
  userId: string | null,
  profile: RunProfile,
  marketSentiment: MarketSentimentId | null = null,
): Promise<
  RoomActionResult<{ room: MultiplayerRoom; players: MultiplayerPlayer[] }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Chưa cấu hình Supabase (.env).',
    };
  }

  const hostName = sanitizeText(profile.founderName, 80, 'Founder');
  const companyName = sanitizeText(profile.companyName, 80, 'Startup');
  const industryConfig = INDUSTRIES[profile.industry] ?? INDUSTRIES.saas_ai;
  const initial = createInitialState(industryConfig.id);
  const roomSeed = generateRunSeed();

  try {
    let createdRoom: MultiplayerRoom | null = null;
    let lastError = 'Không thể tạo phòng.';

    for (let attempt = 0; attempt < 3; attempt++) {
      const code = generateRoomCode();
      const baseInsert = {
        room_code: code,
        host_player_id: playerId,
        host_name: hostName,
        status: 'lobby' as const,
        max_quarters: MAX_QUARTERS,
      };
      let { data, error } = await supabase
        .from('multiplayer_rooms')
        .insert({
          ...baseInsert,
          seed: roomSeed,
          market_sentiment: marketSentiment,
        })
        .select('*')
        .single();

      // Fallback for unmigrated databases without seed/market_sentiment columns
      if (
        error &&
        (error.code === '42703' ||
          error.code === 'PGRST204' ||
          error.message?.includes('seed') ||
          error.message?.includes('market_sentiment'))
      ) {
        const fallbackRes = await supabase
          .from('multiplayer_rooms')
          .insert(baseInsert)
          .select('*')
          .single();
        data = fallbackRes.data;
        error = fallbackRes.error;
      }

      if (!error && data) {
        const row = data as MultiplayerRoom;
        createdRoom = {
          ...row,
          seed: row.seed || getMultiplayerRoomSeed(row.room_code),
          market_sentiment: row.market_sentiment ?? marketSentiment,
        };
        break;
      }
      lastError = error?.message ?? lastError;
    }

    if (!createdRoom) {
      return { ok: false, reason: 'error', message: lastError };
    }

    const { data: playerRow, error: playerErr } = await supabase
      .from('multiplayer_players')
      .insert({
        room_id: createdRoom.id,
        player_id: playerId,
        user_id: userId,
        display_name: hostName,
        company_name: companyName,
        industry: industryConfig.name,
        quarter: initial.quarter,
        cash: initial.cash,
        revenue: initial.revenue,
        valuation: initial.valuation,
        equity: initial.equity,
        ending_status: null,
        is_finished: false,
      })
      .select('*')
      .single();

    if (playerErr || !playerRow) {
      await supabase.from('multiplayer_rooms').delete().eq('id', createdRoom.id);
      return {
        ok: false,
        reason: 'error',
        message: playerErr?.message ?? 'Không thể thêm chủ phòng.',
      };
    }

    return {
      ok: true,
      data: {
        room: createdRoom,
        players: [playerRow as MultiplayerPlayer],
      },
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi tạo phòng.',
    };
  }
}

export async function joinRoom(
  rawRoomCode: string,
  playerId: string,
  userId: string | null,
  profile: RunProfile,
): Promise<
  RoomActionResult<{ room: MultiplayerRoom; players: MultiplayerPlayer[] }>
> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Chưa cấu hình Supabase (.env).',
    };
  }

  const code = normalizeRoomCode(rawRoomCode);
  if (code.length !== 6) {
    return {
      ok: false,
      reason: 'error',
      message: 'Mã phòng cần đúng 6 ký tự chữ/số.',
    };
  }

  try {
    const { data: roomData, error: roomErr } = await supabase
      .from('multiplayer_rooms')
      .select('*')
      .eq('room_code', code)
      .maybeSingle();

    if (roomErr) {
      return { ok: false, reason: 'error', message: roomErr.message };
    }
    if (!roomData) {
      return {
        ok: false,
        reason: 'error',
        message: `Không tìm thấy phòng với mã ${code}.`,
      };
    }

    const room = roomData as MultiplayerRoom;
    if (room.status !== 'lobby') {
      return {
        ok: false,
        reason: 'error',
        message: 'Phòng này đã bắt đầu hoặc đã kết thúc.',
      };
    }

    const existingRes = await fetchRoomPlayers(room.id);
    if (!existingRes.ok) return existingRes;

    const alreadyIn = existingRes.data.some((p) => p.player_id === playerId);
    if (!alreadyIn && existingRes.data.length >= MAX_ROOM_PLAYERS) {
      return {
        ok: false,
        reason: 'error',
        message: `Phòng đã đạt tối đa ${MAX_ROOM_PLAYERS} người chơi.`,
      };
    }

    const displayName = sanitizeText(profile.founderName, 80, 'Founder');
    const companyName = sanitizeText(profile.companyName, 80, 'Startup');
    const industryConfig = INDUSTRIES[profile.industry] ?? INDUSTRIES.saas_ai;
    const initial = createInitialState(industryConfig.id);

    const { error: upsertErr } = await supabase
      .from('multiplayer_players')
      .upsert(
        {
          room_id: room.id,
          player_id: playerId,
          user_id: userId,
          display_name: displayName,
          company_name: companyName,
          industry: industryConfig.name,
          quarter: initial.quarter,
          cash: initial.cash,
          revenue: initial.revenue,
          valuation: initial.valuation,
          equity: initial.equity,
          ending_status: null,
          is_finished: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'room_id,player_id' },
      );

    if (upsertErr) {
      return { ok: false, reason: 'error', message: upsertErr.message };
    }

    const updatedPlayers = await fetchRoomPlayers(room.id);
    if (!updatedPlayers.ok) return updatedPlayers;

    return {
      ok: true,
      data: { room, players: updatedPlayers.data },
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi tham gia phòng.',
    };
  }
}

export async function startRoomMatch(
  roomId: string,
  hostPlayerId: string,
): Promise<RoomActionResult<MultiplayerRoom>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Chưa cấu hình Supabase (.env).',
    };
  }

  try {
    const { data, error } = await supabase
      .from('multiplayer_rooms')
      .update({ status: 'playing' })
      .eq('id', roomId)
      .eq('host_player_id', hostPlayerId)
      .eq('status', 'lobby')
      .select('*')
      .single();

    if (error || !data) {
      return {
        ok: false,
        reason: 'error',
        message: error?.message ?? 'Không thể bắt đầu trận đấu.',
      };
    }

    return { ok: true, data: data as MultiplayerRoom };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi bắt đầu trận đấu.',
    };
  }
}

export async function syncPlayerProgress(
  roomId: string,
  playerId: string,
  game: GameState,
): Promise<RoomActionResult<void>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Chưa cấu hình Supabase (.env).',
    };
  }

  const isFinished = game.phase === 'gameover' && Boolean(game.endgame);
  const endingStatus =
    isFinished && game.endgame ? mapEndingStatus(game.endgame) : null;

  try {
    const { error } = await supabase
      .from('multiplayer_players')
      .update({
        quarter: Math.max(1, Math.min(MAX_QUARTERS, game.quarter)),
        cash: Math.round(game.cash),
        revenue: Math.max(0, Math.round(game.revenue)),
        valuation: Math.max(0, Math.min(MAX_VALUATION, Math.round(game.valuation))),
        equity: Number(Math.max(0, Math.min(100, game.equity)).toFixed(2)),
        ending_status: endingStatus,
        is_finished: isFinished,
        updated_at: new Date().toISOString(),
      })
      .eq('room_id', roomId)
      .eq('player_id', playerId);

    if (error) {
      return { ok: false, reason: 'error', message: error.message };
    }

    if (isFinished) {
      const playersRes = await fetchRoomPlayers(roomId);
      if (playersRes.ok && areAllPlayersFinished(playersRes.data)) {
        await supabase
          .from('multiplayer_rooms')
          .update({ status: 'finished' })
          .eq('id', roomId)
          .eq('status', 'playing');
      }
    }

    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi đồng bộ tiến độ.',
    };
  }
}

export async function leaveRoom(
  room: MultiplayerRoom,
  playerId: string,
): Promise<RoomActionResult<void>> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true, data: undefined };
  }

  try {
    if (room.status === 'lobby' && room.host_player_id === playerId) {
      const { error } = await supabase
        .from('multiplayer_rooms')
        .delete()
        .eq('id', room.id);
      if (error) return { ok: false, reason: 'error', message: error.message };
    } else {
      const { error } = await supabase
        .from('multiplayer_players')
        .delete()
        .eq('room_id', room.id)
        .eq('player_id', playerId);
      if (error) return { ok: false, reason: 'error', message: error.message };

      if (room.status === 'playing') {
        const remaining = await fetchRoomPlayers(room.id);
        if (remaining.ok && areAllPlayersFinished(remaining.data)) {
          await supabase
            .from('multiplayer_rooms')
            .update({ status: 'finished' })
            .eq('id', room.id)
            .eq('status', 'playing');
        }
      }
    }
    return { ok: true, data: undefined };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message: err instanceof Error ? err.message : 'Lỗi rời phòng.',
    };
  }
}

export interface RoomSubscriptionHandlers {
  onRoomUpdate: (room: MultiplayerRoom) => void;
  onRoomDeleted: () => void;
  onPlayersChange: (players: MultiplayerPlayer[]) => void;
  onAuctionUpdate?: (auction: MultiplayerAuctionState) => void;
}

const activeRoomChannels = new Map<
  string,
  ReturnType<NonNullable<typeof supabase>['channel']>
>();

export function createMultiplayerAuction(params: {
  roomId: string;
  type: 'strategic_contract' | 'player_takeover';
  title: string;
  description: string;
  initiatorPlayerId: string;
  initiatorName: string;
  targetPlayerId?: string;
  targetCompanyName: string;
  targetValuation: number;
  startingPrice: number;
  rewardSummary: string;
}): MultiplayerAuctionState {
  const safeStart = Math.max(10_000, Math.round(params.startingPrice));
  const now = new Date().toISOString();
  return {
    auctionId: `mp_auc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    roomId: params.roomId,
    type: params.type,
    title: params.title,
    description: params.description,
    targetPlayerId: params.targetPlayerId,
    targetCompanyName: params.targetCompanyName,
    targetValuation: Math.round(params.targetValuation),
    initiatorPlayerId: params.initiatorPlayerId,
    initiatorName: params.initiatorName,
    startingPrice: safeStart,
    currentBid: safeStart,
    leaderPlayerId: params.initiatorPlayerId,
    leaderName: params.initiatorName,
    status: 'open',
    rewardSummary: params.rewardSummary,
    bids: [
      {
        playerId: params.initiatorPlayerId,
        companyName: params.initiatorName,
        amount: safeStart,
        action: 'bid',
        timestamp: now,
      },
    ],
    createdAt: now,
  };
}

export function applyMultiplayerAuctionBid(
  auction: MultiplayerAuctionState,
  bidder: { playerId: string; companyName: string },
  amount: number,
  action: 'bid' | 'counter' = 'bid',
): MultiplayerAuctionState {
  if (auction.status !== 'open') return auction;
  const safeAmount = Math.round(amount);
  if (safeAmount <= auction.currentBid) return auction;
  return {
    ...auction,
    currentBid: safeAmount,
    leaderPlayerId: bidder.playerId,
    leaderName: bidder.companyName,
    bids: [
      ...auction.bids,
      {
        playerId: bidder.playerId,
        companyName: bidder.companyName,
        amount: safeAmount,
        action,
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

export function settleMultiplayerAuction(
  auction: MultiplayerAuctionState,
  status: 'settled' | 'rejected',
  actor?: { playerId: string; companyName: string },
): MultiplayerAuctionState {
  if (auction.status !== 'open') return auction;
  return {
    ...auction,
    status,
    bids: actor
      ? [
          ...auction.bids,
          {
            playerId: actor.playerId,
            companyName: actor.companyName,
            amount: auction.currentBid,
            action: status === 'settled' ? 'accept' : 'pass',
            timestamp: new Date().toISOString(),
          },
        ]
      : auction.bids,
  };
}

export async function broadcastRoomAuction(
  roomId: string,
  auction: MultiplayerAuctionState,
): Promise<void> {
  const channel = activeRoomChannels.get(roomId) as
    | { send?: (msg: unknown) => Promise<unknown> }
    | undefined;
  if (!channel || typeof channel.send !== 'function') return;
  try {
    await channel.send({
      type: 'broadcast',
      event: 'auction_sync',
      payload: auction,
    });
  } catch {
    // Ignore transient realtime broadcast failures
  }
}

export function subscribeToRoom(
  roomId: string,
  handlers: RoomSubscriptionHandlers,
): () => void {
  if (!isSupabaseConfigured || !supabase) {
    return () => {};
  }

  const client = supabase;
  let active = true;

  const refreshPlayers = () => {
    void fetchRoomPlayers(roomId).then((res) => {
      if (active && res.ok) {
        handlers.onPlayersChange(res.data);
      }
    });
  };

  const channel = client
    .channel(`room:${roomId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'multiplayer_rooms',
        filter: `id=eq.${roomId}`,
      },
      (payload) => {
        if (active && payload.new) {
          handlers.onRoomUpdate(payload.new as MultiplayerRoom);
        }
      },
    )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'multiplayer_rooms',
        filter: `id=eq.${roomId}`,
      },
      () => {
        if (active) handlers.onRoomDeleted();
      },
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'multiplayer_players',
        filter: `room_id=eq.${roomId}`,
      },
      () => {
        refreshPlayers();
      },
    )
    .on(
      'broadcast',
      { event: 'auction_sync' },
      (msg: { payload?: unknown }) => {
        if (active && msg?.payload && handlers.onAuctionUpdate) {
          handlers.onAuctionUpdate(msg.payload as MultiplayerAuctionState);
        }
      },
    )
    .subscribe();

  activeRoomChannels.set(roomId, channel);

  return () => {
    active = false;
    activeRoomChannels.delete(roomId);
    void client.removeChannel(channel);
  };
}
