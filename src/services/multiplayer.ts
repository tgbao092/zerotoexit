import type {
  GameState,
  MarketSentimentId,
  MultiplayerAuctionState,
  MultiplayerPlayer,
  MultiplayerRoom,
  RoomStatus,
} from '../engine/types';
import type { AuthUser } from './auth';
import { isSupabaseConfigured, supabase } from './supabase';
import type { RunProfile } from './telemetry';

export const MAX_ROOM_PLAYERS = 8;

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const GUEST_STORAGE_KEY = 'zte_guest_player_id';
const MP_TOKEN_PREFIX = 'zte_mp_token_';
const MP_GUEST_TOKEN_PREFIX = 'zte_mp_guest_token_';

const mpTokens = new Map<string, string>();
const mpGuestTokens = new Map<string, string>();
const mpProgressRevisions = new Map<string, number>();
const mpSyncQueues = new Map<string, Promise<unknown>>();

export type RoomActionResult<T = void> =
  | { ok: true; data: T }
  | {
      ok: false;
      reason: 'not_configured' | 'conflict' | 'error';
      message: string;
      status?: number;
      authoritativePlayer?: MultiplayerPlayer;
      authoritativeRevision?: number;
      roomStatus?: RoomStatus;
    };

interface DbAuctionPayload {
  id: string;
  room_id: string;
  type: 'strategic_contract' | 'player_takeover';
  title: string;
  description: string;
  target_player_id?: string | null;
  target_company_name: string;
  target_valuation: number;
  initiator_player_id: string;
  initiator_name: string;
  starting_price: number;
  current_bid: number;
  leader_player_id: string;
  leader_name: string;
  status: 'open' | 'settled' | 'rejected';
  reward_summary: string;
  bids?: MultiplayerAuctionState['bids'];
  created_at: string;
}

function mapDbAuctionRow(row: DbAuctionPayload): MultiplayerAuctionState {
  return {
    auctionId: row.id,
    roomId: row.room_id,
    type: row.type,
    title: row.title,
    description: row.description,
    ...(row.target_player_id ? { targetPlayerId: row.target_player_id } : {}),
    targetCompanyName: row.target_company_name,
    targetValuation: Number(row.target_valuation),
    initiatorPlayerId: row.initiator_player_id,
    initiatorName: row.initiator_name,
    startingPrice: Number(row.starting_price),
    currentBid: Number(row.current_bid),
    leaderPlayerId: row.leader_player_id,
    leaderName: row.leader_name,
    status: row.status,
    rewardSummary: row.reward_summary,
    bids: Array.isArray(row.bids) ? row.bids : [],
    createdAt: row.created_at,
  };
}

function saveMpToken(roomId: string, token: string): void {
  mpTokens.set(roomId, token);
  try {
    window.sessionStorage.setItem(`${MP_TOKEN_PREFIX}${roomId}`, token);
  } catch {
    // Ignore storage errors
  }
}

function getMpToken(roomId?: string): string | null {
  if (!roomId) return null;
  const cached = mpTokens.get(roomId);
  if (cached) return cached;
  try {
    const stored = window.sessionStorage.getItem(`${MP_TOKEN_PREFIX}${roomId}`);
    if (stored) {
      mpTokens.set(roomId, stored);
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function clearMpToken(roomId: string): void {
  mpTokens.delete(roomId);
  try {
    window.sessionStorage.removeItem(`${MP_TOKEN_PREFIX}${roomId}`);
  } catch {
    // Ignore storage errors
  }
}

function saveGuestToken(roomCode: string, token: string): void {
  const normalized = normalizeRoomCode(roomCode);
  if (!normalized) return;
  mpGuestTokens.set(normalized, token);
  try {
    window.sessionStorage.setItem(`${MP_GUEST_TOKEN_PREFIX}${normalized}`, token);
  } catch {
    // Ignore storage errors
  }
}

function getGuestToken(roomCode?: string): string | null {
  const normalized = roomCode ? normalizeRoomCode(roomCode) : '';
  if (!normalized) return null;
  const cached = mpGuestTokens.get(normalized);
  if (cached) return cached;
  try {
    const stored = window.sessionStorage.getItem(
      `${MP_GUEST_TOKEN_PREFIX}${normalized}`,
    );
    if (stored) {
      mpGuestTokens.set(normalized, stored);
      return stored;
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function clearGuestToken(roomCode?: string): void {
  const normalized = roomCode ? normalizeRoomCode(roomCode) : '';
  if (!normalized) return;
  mpGuestTokens.delete(normalized);
  try {
    window.sessionStorage.removeItem(`${MP_GUEST_TOKEN_PREFIX}${normalized}`);
  } catch {
    // Ignore storage errors
  }
}

function enqueueRoomSync<T>(
  roomId: string,
  task: () => Promise<T>,
): Promise<T> {
  const prev = mpSyncQueues.get(roomId) ?? Promise.resolve();
  const next = prev.then(task, task);
  const settled = next.then(
    () => undefined,
    () => undefined,
  );
  mpSyncQueues.set(roomId, settled);
  return next;
}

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

export function syncGuestPlayerId(playerId: string): void {
  if (!playerId.startsWith('guest_')) return;
  try {
    window.sessionStorage.setItem(GUEST_STORAGE_KEY, playerId);
  } catch {
    // Ignore storage errors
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

async function callMultiplayerApi<T extends Record<string, unknown>>(
  payload: Record<string, unknown>,
  roomId?: string,
  extraHeaders?: Record<string, string>,
): Promise<RoomActionResult<T>> {
  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Chưa cấu hình Supabase (.env).',
    };
  }
  if (typeof fetch !== 'function') {
    return {
      ok: false,
      reason: 'error',
      message: 'Trình duyệt không hỗ trợ fetch.',
    };
  }

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...extraHeaders,
    };
    if (supabase.auth?.getSession) {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token;
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }
    }
    const mpToken = getMpToken(roomId);
    if (mpToken) {
      headers['x-mp-token'] = mpToken;
    }

    const res = await fetch('/api/multiplayer', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...payload,
        ...(mpToken ? { mpToken } : {}),
      }),
    });

    const json = (await res.json().catch(() => ({}))) as T & {
      ok?: boolean;
      reason?: string;
      error?: string;
      player?: MultiplayerPlayer;
      progressRevision?: number;
      roomStatus?: RoomStatus;
    };

    if (res.ok && json.ok) {
      return { ok: true, data: json };
    }

    if (res.status === 503 && json.reason === 'server_not_configured') {
      return {
        ok: false,
        reason: 'not_configured',
        message: json.error ?? 'Multiplayer server chưa được cấu hình.',
        status: res.status,
      };
    }

    if (res.status === 409) {
      return {
        ok: false,
        reason: 'conflict',
        message: json.error ?? 'Trạng thái Multiplayer đã thay đổi trên server.',
        status: res.status,
        authoritativePlayer: json.player,
        authoritativeRevision:
          typeof json.progressRevision === 'number'
            ? json.progressRevision
            : json.player?.progress_revision,
        roomStatus: json.roomStatus,
      };
    }

    return {
      ok: false,
      reason: 'error',
      message: json.error ?? 'Thao tác Multiplayer trên server thất bại.',
      status: res.status,
    };
  } catch (err) {
    return {
      ok: false,
      reason: 'error',
      message:
        err instanceof Error ? err.message : 'Lỗi kết nối /api/multiplayer.',
    };
  }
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
      .select(
        'id, room_id, player_id, user_id, display_name, company_name, industry, industry_id, quarter, cash, revenue, valuation, equity, ending_status, is_finished, progress_revision, updated_at',
      )
      .eq('room_id', roomId)
      .order('valuation', { ascending: false })
      .limit(MAX_ROOM_PLAYERS);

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
  _userId: string | null,
  profile: RunProfile,
  marketSentiment: MarketSentimentId | null = null,
): Promise<
  RoomActionResult<{
    room: MultiplayerRoom;
    players: MultiplayerPlayer[];
    playerId?: string;
  }>
> {
  const res = await callMultiplayerApi<{
    room: MultiplayerRoom;
    players: MultiplayerPlayer[];
    playerId?: string;
    mpToken?: string;
    guestToken?: string;
  }>({
    action: 'create_room',
    playerId,
    profile,
    marketSentiment,
  });

  if (!res.ok) return res;
  if (res.data.mpToken) {
    saveMpToken(res.data.room.id, res.data.mpToken);
  }
  if (res.data.guestToken) {
    saveGuestToken(res.data.room.room_code, res.data.guestToken);
  }
  if (res.data.playerId) {
    syncGuestPlayerId(res.data.playerId);
  }
  const effectiveId = res.data.playerId ?? playerId;
  const selfRow = res.data.players.find((p) => p.player_id === effectiveId);
  mpProgressRevisions.set(res.data.room.id, Number(selfRow?.progress_revision ?? 0));
  return {
    ok: true,
    data: {
      room: res.data.room,
      players: res.data.players,
      playerId: res.data.playerId,
    },
  };
}

export async function joinRoom(
  rawRoomCode: string,
  playerId: string,
  _userId: string | null,
  profile: RunProfile,
): Promise<
  RoomActionResult<{
    room: MultiplayerRoom;
    players: MultiplayerPlayer[];
    playerId?: string;
  }>
> {
  const code = normalizeRoomCode(rawRoomCode);
  if (code.length !== 6) {
    return {
      ok: false,
      reason: 'error',
      message: 'Mã phòng cần đúng 6 ký tự chữ/số.',
    };
  }

  const existingGuestToken = getGuestToken(code);
  const res = await callMultiplayerApi<{
    room: MultiplayerRoom;
    players: MultiplayerPlayer[];
    playerId?: string;
    mpToken?: string;
    guestToken?: string;
  }>(
    {
      action: 'join_room',
      roomCode: code,
      playerId,
      profile,
      ...(existingGuestToken ? { guestToken: existingGuestToken } : {}),
    },
    undefined,
    existingGuestToken ? { 'x-mp-guest-token': existingGuestToken } : undefined,
  );

  if (!res.ok) return res;
  if (res.data.mpToken) {
    saveMpToken(res.data.room.id, res.data.mpToken);
  }
  if (res.data.guestToken) {
    saveGuestToken(res.data.room.room_code, res.data.guestToken);
  }
  if (res.data.playerId) {
    syncGuestPlayerId(res.data.playerId);
  }
  const effectiveId = res.data.playerId ?? playerId;
  const selfRow = res.data.players.find((p) => p.player_id === effectiveId);
  mpProgressRevisions.set(res.data.room.id, Number(selfRow?.progress_revision ?? 0));
  return {
    ok: true,
    data: {
      room: res.data.room,
      players: sortRoomPlayers(res.data.players),
      playerId: res.data.playerId,
    },
  };
}

export async function startRoomMatch(
  roomId: string,
  hostPlayerId: string,
): Promise<RoomActionResult<MultiplayerRoom>> {
  const res = await callMultiplayerApi<{ room: MultiplayerRoom }>(
    {
      action: 'start_room',
      roomId,
      playerId: hostPlayerId,
    },
    roomId,
  );
  if (!res.ok) return res;
  return { ok: true, data: res.data.room };
}

export interface SyncProgressResult {
  player?: MultiplayerPlayer;
  progressRevision: number;
  roomStatus?: RoomStatus;
}

export function syncPlayerProgress(
  roomId: string,
  playerId: string,
  game: GameState,
): Promise<RoomActionResult<SyncProgressResult>> {
  return enqueueRoomSync(roomId, async () => {
    const expectedRevision = mpProgressRevisions.get(roomId) ?? 0;
    const res = await callMultiplayerApi<{
      player?: MultiplayerPlayer;
      progressRevision?: number;
      roomStatus?: RoomStatus;
    }>(
      {
        action: 'sync_progress',
        roomId,
        expectedRevision,
        commands: game.replayLog,
      },
      roomId,
    );

    if (res.ok) {
      const nextRevision =
        typeof res.data.progressRevision === 'number'
          ? res.data.progressRevision
          : typeof res.data.player?.progress_revision === 'number'
            ? res.data.player.progress_revision
            : expectedRevision + 1;
      mpProgressRevisions.set(roomId, nextRevision);
      return {
        ok: true,
        data: {
          player: res.data.player,
          progressRevision: nextRevision,
          roomStatus: res.data.roomStatus,
        },
      };
    }

    if (res.reason === 'conflict') {
      let authoritativePlayer = res.authoritativePlayer;
      let authoritativeRevision = res.authoritativeRevision;
      if (!authoritativePlayer || authoritativeRevision === undefined) {
        const refreshed = await fetchRoomPlayers(roomId);
        if (refreshed.ok) {
          const self = refreshed.data.find((p) => p.player_id === playerId);
          if (self) {
            authoritativePlayer = self;
            authoritativeRevision = Number(self.progress_revision ?? expectedRevision);
          }
        }
      }
      if (typeof authoritativeRevision === 'number') {
        mpProgressRevisions.set(roomId, authoritativeRevision);
      }
      return {
        ...res,
        authoritativePlayer,
        authoritativeRevision,
      };
    }

    return res;
  });
}

export async function leaveRoom(
  room: MultiplayerRoom,
  _playerId: string,
): Promise<RoomActionResult<void>> {
  if (!isSupabaseConfigured || !supabase) {
    clearMpToken(room.id);
    clearGuestToken(room.room_code);
    mpProgressRevisions.delete(room.id);
    mpSyncQueues.delete(room.id);
    return { ok: true, data: undefined };
  }

  const res = await callMultiplayerApi<Record<string, unknown>>(
    {
      action: 'leave_room',
      roomId: room.id,
    },
    room.id,
  );
  clearMpToken(room.id);
  clearGuestToken(room.room_code);
  mpProgressRevisions.delete(room.id);
  mpSyncQueues.delete(room.id);
  if (!res.ok) return res;
  return { ok: true, data: undefined };
}

export async function startMpContractAuction(
  roomId: string,
): Promise<RoomActionResult<MultiplayerAuctionState>> {
  const res = await callMultiplayerApi<{ auction: MultiplayerAuctionState }>(
    {
      action: 'auction_create',
      roomId,
      type: 'strategic_contract',
    },
    roomId,
  );
  if (!res.ok) return res;
  return { ok: true, data: res.data.auction };
}

export async function offerMpTakeover(
  roomId: string,
  targetPlayerId: string,
): Promise<RoomActionResult<MultiplayerAuctionState>> {
  const res = await callMultiplayerApi<{ auction: MultiplayerAuctionState }>(
    {
      action: 'auction_create',
      roomId,
      type: 'player_takeover',
      targetPlayerId,
    },
    roomId,
  );
  if (!res.ok) return res;
  return { ok: true, data: res.data.auction };
}

export async function placeMpAuctionBid(
  roomId: string,
  auctionId: string,
  amount: number,
): Promise<RoomActionResult<MultiplayerAuctionState>> {
  const res = await callMultiplayerApi<{ auction: MultiplayerAuctionState }>(
    {
      action: 'auction_bid',
      roomId,
      auctionId,
      amount,
    },
    roomId,
  );
  if (!res.ok) return res;
  return { ok: true, data: res.data.auction };
}

export async function settleMpAuction(
  roomId: string,
  auctionId: string,
  status: 'settled' | 'rejected',
): Promise<RoomActionResult<MultiplayerAuctionState>> {
  const res = await callMultiplayerApi<{ auction: MultiplayerAuctionState }>(
    {
      action: 'auction_settle',
      roomId,
      auctionId,
      status,
    },
    roomId,
  );
  if (!res.ok) return res;
  return { ok: true, data: res.data.auction };
}

export interface RoomSubscriptionHandlers {
  onRoomUpdate: (room: MultiplayerRoom) => void;
  onRoomDeleted: () => void;
  onPlayersChange: (players: MultiplayerPlayer[]) => void;
  onAuctionUpdate?: (auction: MultiplayerAuctionState) => void;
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
  let refreshTimer: ReturnType<typeof setTimeout> | null = null;

  const refreshPlayers = () => {
    if (refreshTimer !== null) return;
    refreshTimer = setTimeout(() => {
      refreshTimer = null;
      if (!active) return;
      void fetchRoomPlayers(roomId).then((res) => {
        if (active && res.ok) {
          handlers.onPlayersChange(res.data);
        }
      });
    }, 150);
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
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'multiplayer_auctions',
        filter: `room_id=eq.${roomId}`,
      },
      (payload) => {
        if (active && payload.new && handlers.onAuctionUpdate) {
          handlers.onAuctionUpdate(
            mapDbAuctionRow(payload.new as DbAuctionPayload),
          );
        }
      },
    )
    .subscribe();

  return () => {
    active = false;
    if (refreshTimer !== null) {
      clearTimeout(refreshTimer);
      refreshTimer = null;
    }
    void client.removeChannel(channel);
  };
}
