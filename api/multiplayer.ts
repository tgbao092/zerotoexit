import { randomBytes, randomUUID } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  INDUSTRIES,
  MAX_QUARTERS,
  MAX_VALUATION,
} from '../src/engine/constants.js';
import { generateRunSeed, getMultiplayerRoomSeed } from '../src/engine/rng.js';
import { createInitialState, replayGameRun } from '../src/engine/simulation.js';
import type {
  IndustryId,
  MarketSentimentId,
  MultiplayerAuctionState,
  MultiplayerPlayer,
  MultiplayerRoom,
  ReplayCommand,
} from '../src/engine/types.js';
import {
  type ApiReq,
  type ApiRes,
  checkMemoryRateLimit,
  extractClientIp,
  getHeaderValue,
  getSigningSecret,
  getSupabaseAdmin,
  isPayloadTooLarge,
  MP_TOKEN_TTL_MS,
  parseJsonBody,
  sanitizeText,
  signHmacToken,
  verifyBearerUserId,
  verifyHmacToken,
} from './_lib/serverAuth.js';

const MAX_ROOM_PLAYERS = 8;
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const VALID_SENTIMENTS = new Set<MarketSentimentId>([
  'tech_wave',
  'capital_boom',
  'macro_caution',
]);

interface MpTokenPayload {
  typ?: string;
  rid?: string;
  pid?: string;
  uid?: string | null;
  exp?: number;
}

interface MultiplayerRequestBody {
  action?: string;
  roomId?: string;
  roomCode?: string;
  playerId?: string;
  mpToken?: string;
  profile?: {
    founderName?: string;
    companyName?: string;
    industry?: IndustryId;
  };
  marketSentiment?: MarketSentimentId | null;
  commands?: ReplayCommand[];
  type?: 'strategic_contract' | 'player_takeover';
  targetPlayerId?: string;
  auctionId?: string;
  amount?: number;
  status?: 'settled' | 'rejected';
}

interface DbAuctionRow {
  id: string;
  room_id: string;
  type: 'strategic_contract' | 'player_takeover';
  title: string;
  description: string;
  target_player_id: string | null;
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
  bids: MultiplayerAuctionState['bids'];
  created_at: string;
}

function generateRoomCode(): string {
  const bytes = randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_CHARS[bytes[i] % ROOM_CODE_CHARS.length];
  }
  return code;
}

function normalizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

function resolveIndustryId(raw: unknown): IndustryId {
  if (typeof raw === 'string' && raw in INDUSTRIES) {
    return raw as IndustryId;
  }
  if (typeof raw === 'string') {
    const normalized = raw.trim().toLowerCase();
    const matched = Object.values(INDUSTRIES).find(
      (cfg) => cfg.name.toLowerCase() === normalized,
    );
    if (matched) return matched.id;
  }
  return 'saas_ai';
}

function mapEndingStatus(
  endgame: NonNullable<ReturnType<typeof replayGameRun>['endgame']>,
): 'bankrupt' | 'burnout' | 'sme' | 'acquired' | 'ipo' {
  if (!endgame.victory) {
    return endgame.failureReason === 'burnout' ? 'burnout' : 'bankrupt';
  }
  if (endgame.exitTier === 'ipo') return 'ipo';
  if (endgame.exitTier === 'acquisition') return 'acquired';
  return 'sme';
}

function sortPlayers(players: MultiplayerPlayer[]): MultiplayerPlayer[] {
  return [...players].sort((a, b) => {
    if (b.valuation !== a.valuation) return b.valuation - a.valuation;
    if (b.quarter !== a.quarter) return b.quarter - a.quarter;
    return b.cash - a.cash;
  });
}

function mapAuctionRow(row: DbAuctionRow): MultiplayerAuctionState {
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

function issueMpToken(
  secret: string,
  roomId: string,
  playerId: string,
  userId: string | null,
): string {
  return signHmacToken(
    {
      typ: 'mp_session',
      rid: roomId,
      pid: playerId,
      uid: userId,
      exp: Date.now() + MP_TOKEN_TTL_MS,
    },
    secret,
  );
}

async function verifyMpCaller(
  req: ApiReq,
  body: MultiplayerRequestBody,
  admin: SupabaseClient,
  secret: string,
  roomId: string,
): Promise<{ playerId: string; userId: string | null } | null> {
  const rawToken =
    getHeaderValue(req, 'x-mp-token')?.trim() ||
    (typeof body.mpToken === 'string' ? body.mpToken.trim() : '');
  if (!rawToken) return null;

  const payload = verifyHmacToken<MpTokenPayload>(rawToken, secret);
  if (
    !payload ||
    payload.typ !== 'mp_session' ||
    payload.rid !== roomId ||
    typeof payload.pid !== 'string' ||
    !payload.pid ||
    typeof payload.exp !== 'number' ||
    Date.now() > payload.exp
  ) {
    return null;
  }

  const verifiedUserId = await verifyBearerUserId(req, admin);
  if (
    payload.uid !== undefined &&
    payload.uid !== null &&
    payload.uid !== verifiedUserId
  ) {
    return null;
  }

  return { playerId: payload.pid, userId: verifiedUserId };
}

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method Not Allowed' });
    return;
  }

  if (isPayloadTooLarge(req, 256 * 1024)) {
    res.status(413).json({
      ok: false,
      reason: 'payload_too_large',
      error: 'Request payload too large.',
    });
    return;
  }

  const clientIp = extractClientIp(req);
  if (checkMemoryRateLimit(`mp:${clientIp}`, 90, 60_000)) {
    res.status(429).json({
      ok: false,
      reason: 'rate_limited',
      error: 'Quá nhiều yêu cầu Multiplayer. Vui lòng thử lại sau.',
    });
    return;
  }

  const admin = getSupabaseAdmin();
  const secret = getSigningSecret();
  if (!admin || !secret) {
    res.status(503).json({
      ok: false,
      reason: 'server_not_configured',
      error: 'Multiplayer server credentials are not configured.',
    });
    return;
  }

  const body = parseJsonBody<MultiplayerRequestBody>(req);
  if (!body || typeof body.action !== 'string') {
    res.status(400).json({ ok: false, error: 'Invalid request body.' });
    return;
  }

  switch (body.action) {
    case 'create_room': {
      const verifiedUserId = await verifyBearerUserId(req, admin);
      const effectivePlayerId =
        verifiedUserId ?? `guest_${randomBytes(6).toString('hex')}`;
      const hostName = sanitizeText(body.profile?.founderName, 80, 'Founder');
      const companyName = sanitizeText(
        body.profile?.companyName,
        80,
        'Startup',
      );
      const industryId = resolveIndustryId(body.profile?.industry);
      const industryConfig = INDUSTRIES[industryId];
      const initial = createInitialState(industryConfig.id);
      const sentiment =
        body.marketSentiment && VALID_SENTIMENTS.has(body.marketSentiment)
          ? body.marketSentiment
          : null;
      const roomSeed = generateRunSeed();

      let createdRoom: MultiplayerRoom | null = null;
      let lastError = 'Không thể tạo phòng.';

      for (let attempt = 0; attempt < 3; attempt++) {
        const code = generateRoomCode();
        const { data, error } = await admin
          .from('multiplayer_rooms')
          .insert({
            room_code: code,
            host_player_id: effectivePlayerId,
            host_user_id: verifiedUserId,
            host_name: hostName,
            status: 'lobby',
            max_quarters: MAX_QUARTERS,
            seed: roomSeed,
            market_sentiment: sentiment,
          })
          .select('*')
          .single();

        if (!error && data) {
          createdRoom = data as MultiplayerRoom;
          break;
        }
        lastError = error?.message ?? lastError;
      }

      if (!createdRoom) {
        res.status(500).json({ ok: false, error: lastError });
        return;
      }

      const { data: playerRow, error: playerErr } = await admin
        .from('multiplayer_players')
        .insert({
          room_id: createdRoom.id,
          player_id: effectivePlayerId,
          user_id: verifiedUserId,
          display_name: hostName,
          company_name: companyName,
          industry: industryConfig.name,
          industry_id: industryConfig.id,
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
        await admin.from('multiplayer_rooms').delete().eq('id', createdRoom.id);
        res.status(500).json({
          ok: false,
          error: playerErr?.message ?? 'Không thể thêm chủ phòng.',
        });
        return;
      }

      const mpToken = issueMpToken(
        secret,
        createdRoom.id,
        effectivePlayerId,
        verifiedUserId,
      );
      res.status(200).json({
        ok: true,
        room: createdRoom,
        players: [playerRow as MultiplayerPlayer],
        playerId: effectivePlayerId,
        mpToken,
      });
      return;
    }

    case 'join_room': {
      const code = normalizeRoomCode(body.roomCode);
      if (code.length !== 6) {
        res.status(400).json({
          ok: false,
          error: 'Mã phòng cần đúng 6 ký tự chữ/số.',
        });
        return;
      }

      const { data: roomData, error: roomErr } = await admin
        .from('multiplayer_rooms')
        .select('*')
        .eq('room_code', code)
        .maybeSingle();

      if (roomErr) {
        res.status(500).json({ ok: false, error: roomErr.message });
        return;
      }
      if (!roomData) {
        res.status(404).json({
          ok: false,
          error: `Không tìm thấy phòng với mã ${code}.`,
        });
        return;
      }

      const room = roomData as MultiplayerRoom;
      if (room.status !== 'lobby') {
        res.status(400).json({
          ok: false,
          error: 'Phòng này đã bắt đầu hoặc đã kết thúc.',
        });
        return;
      }

      const verifiedUserId = await verifyBearerUserId(req, admin);
      const effectivePlayerId =
        verifiedUserId ?? `guest_${randomBytes(6).toString('hex')}`;

      const { data: existingRows, error: listErr } = await admin
        .from('multiplayer_players')
        .select('*')
        .eq('room_id', room.id);

      if (listErr) {
        res.status(500).json({ ok: false, error: listErr.message });
        return;
      }

      const currentPlayers = (existingRows ?? []) as MultiplayerPlayer[];
      const alreadyIn = currentPlayers.some(
        (p) => p.player_id === effectivePlayerId,
      );
      if (!alreadyIn && currentPlayers.length >= MAX_ROOM_PLAYERS) {
        res.status(400).json({
          ok: false,
          error: `Phòng đã đạt tối đa ${MAX_ROOM_PLAYERS} người chơi.`,
        });
        return;
      }

      const displayName = sanitizeText(body.profile?.founderName, 80, 'Founder');
      const companyName = sanitizeText(
        body.profile?.companyName,
        80,
        'Startup',
      );
      const industryId = resolveIndustryId(body.profile?.industry);
      const industryConfig = INDUSTRIES[industryId];
      const initial = createInitialState(industryConfig.id);

      const { error: upsertErr } = await admin
        .from('multiplayer_players')
        .upsert(
          {
            room_id: room.id,
            player_id: effectivePlayerId,
            user_id: verifiedUserId,
            display_name: displayName,
            company_name: companyName,
            industry: industryConfig.name,
            industry_id: industryConfig.id,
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
        res.status(500).json({ ok: false, error: upsertErr.message });
        return;
      }

      const { data: refreshed, error: refreshErr } = await admin
        .from('multiplayer_players')
        .select('*')
        .eq('room_id', room.id);

      if (refreshErr) {
        res.status(500).json({ ok: false, error: refreshErr.message });
        return;
      }

      const mpToken = issueMpToken(
        secret,
        room.id,
        effectivePlayerId,
        verifiedUserId,
      );
      res.status(200).json({
        ok: true,
        room,
        players: sortPlayers((refreshed ?? []) as MultiplayerPlayer[]),
        playerId: effectivePlayerId,
        mpToken,
      });
      return;
    }

    case 'start_room': {
      const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
      if (!roomId) {
        res.status(400).json({ ok: false, error: 'Missing roomId.' });
        return;
      }
      const caller = await verifyMpCaller(req, body, admin, secret, roomId);
      if (!caller) {
        res.status(401).json({ ok: false, error: 'Phiên phòng không hợp lệ.' });
        return;
      }

      const { data: roomRow, error: roomErr } = await admin
        .from('multiplayer_rooms')
        .select('*')
        .eq('id', roomId)
        .maybeSingle();

      if (roomErr || !roomRow) {
        res.status(404).json({ ok: false, error: 'Không tìm thấy phòng.' });
        return;
      }
      const room = roomRow as MultiplayerRoom;
      if (room.host_player_id !== caller.playerId) {
        res.status(403).json({
          ok: false,
          error: 'Chỉ chủ phòng mới có quyền bắt đầu trận đấu.',
        });
        return;
      }
      if (room.status !== 'lobby') {
        res.status(400).json({
          ok: false,
          error: 'Phòng đã bắt đầu hoặc đã kết thúc.',
        });
        return;
      }

      const { data: updated, error: updateErr } = await admin
        .from('multiplayer_rooms')
        .update({ status: 'playing' })
        .eq('id', roomId)
        .eq('host_player_id', caller.playerId)
        .eq('status', 'lobby')
        .select('*')
        .single();

      if (updateErr || !updated) {
        res.status(400).json({
          ok: false,
          error: updateErr?.message ?? 'Không thể bắt đầu trận đấu.',
        });
        return;
      }

      res.status(200).json({ ok: true, room: updated as MultiplayerRoom });
      return;
    }

    case 'leave_room': {
      const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
      if (!roomId) {
        res.status(400).json({ ok: false, error: 'Missing roomId.' });
        return;
      }
      const caller = await verifyMpCaller(req, body, admin, secret, roomId);
      if (!caller) {
        res.status(401).json({ ok: false, error: 'Phiên phòng không hợp lệ.' });
        return;
      }

      const { data: roomRow } = await admin
        .from('multiplayer_rooms')
        .select('*')
        .eq('id', roomId)
        .maybeSingle();

      if (!roomRow) {
        res.status(200).json({ ok: true });
        return;
      }
      const room = roomRow as MultiplayerRoom;

      if (room.status === 'lobby' && room.host_player_id === caller.playerId) {
        const { error: delErr } = await admin
          .from('multiplayer_rooms')
          .delete()
          .eq('id', room.id);
        if (delErr) {
          res.status(500).json({ ok: false, error: delErr.message });
          return;
        }
        res.status(200).json({ ok: true });
        return;
      }

      const { error: delPlayerErr } = await admin
        .from('multiplayer_players')
        .delete()
        .eq('room_id', room.id)
        .eq('player_id', caller.playerId);

      if (delPlayerErr) {
        res.status(500).json({ ok: false, error: delPlayerErr.message });
        return;
      }

      if (room.status === 'playing') {
        const { data: remaining } = await admin
          .from('multiplayer_players')
          .select('is_finished')
          .eq('room_id', room.id);
        const rows = (remaining ?? []) as Array<{ is_finished: boolean }>;
        if (rows.length > 0 && rows.every((p) => p.is_finished)) {
          await admin
            .from('multiplayer_rooms')
            .update({ status: 'finished' })
            .eq('id', room.id)
            .eq('status', 'playing');
        }
      }

      res.status(200).json({ ok: true });
      return;
    }

    case 'sync_progress': {
      const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
      if (!roomId) {
        res.status(400).json({ ok: false, error: 'Missing roomId.' });
        return;
      }
      const caller = await verifyMpCaller(req, body, admin, secret, roomId);
      if (!caller) {
        res.status(401).json({ ok: false, error: 'Phiên phòng không hợp lệ.' });
        return;
      }
      if (!Array.isArray(body.commands) || body.commands.length > 1500) {
        res.status(400).json({ ok: false, error: 'Invalid replay commands.' });
        return;
      }

      const { data: roomRow } = await admin
        .from('multiplayer_rooms')
        .select('*')
        .eq('id', roomId)
        .maybeSingle();

      if (!roomRow) {
        res.status(404).json({ ok: false, error: 'Không tìm thấy phòng.' });
        return;
      }
      const room = roomRow as MultiplayerRoom;
      if (room.status === 'lobby') {
        res.status(400).json({ ok: false, error: 'Trận đấu chưa bắt đầu.' });
        return;
      }

      const { data: playerRow } = await admin
        .from('multiplayer_players')
        .select('*')
        .eq('room_id', roomId)
        .eq('player_id', caller.playerId)
        .maybeSingle();

      if (!playerRow) {
        res.status(403).json({
          ok: false,
          error: 'Bạn không phải thành viên của phòng này.',
        });
        return;
      }

      const player = playerRow as MultiplayerPlayer;
      const industryId = resolveIndustryId(
        player.industry_id ?? player.industry,
      );

      const { data: settledAuctions } = await admin
        .from('multiplayer_auctions')
        .select('*')
        .eq('room_id', roomId)
        .eq('status', 'settled');

      const auctionMap = new Map<string, DbAuctionRow>();
      for (const row of (settledAuctions ?? []) as DbAuctionRow[]) {
        auctionMap.set(row.id, row);
      }

      let verifiedGame;
      try {
        verifiedGame = replayGameRun({
          industry: industryId,
          gameMode: 'standard',
          difficulty: 'standard',
          seed: room.seed || getMultiplayerRoomSeed(room.room_code),
          marketSentiment: room.market_sentiment ?? null,
          commands: body.commands,
          resolveMpAuction: (auctionId) => {
            const auc = auctionMap.get(auctionId);
            if (!auc) return null;
            if (auc.leader_player_id === caller.playerId) {
              return {
                role: 'winner',
                amount: Number(auc.current_bid),
                title: auc.title,
                type: auc.type,
              };
            }
            if (
              auc.type === 'player_takeover' &&
              auc.target_player_id === caller.playerId
            ) {
              return {
                role: 'acquired_target',
                amount: Number(auc.current_bid),
                title: auc.title,
                type: auc.type,
              };
            }
            return null;
          },
        });
      } catch (err) {
        res.status(400).json({
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Xác minh tiến độ Multiplayer thất bại.',
        });
        return;
      }

      const isFinished =
        verifiedGame.phase === 'gameover' && Boolean(verifiedGame.endgame);
      const endingStatus =
        isFinished && verifiedGame.endgame
          ? mapEndingStatus(verifiedGame.endgame)
          : null;

      const { data: updatedPlayer, error: updateErr } = await admin
        .from('multiplayer_players')
        .update({
          quarter: Math.max(1, Math.min(MAX_QUARTERS, verifiedGame.quarter)),
          cash: Math.round(verifiedGame.cash),
          revenue: Math.max(0, Math.round(verifiedGame.revenue)),
          valuation: Math.max(
            0,
            Math.min(MAX_VALUATION, Math.round(verifiedGame.valuation)),
          ),
          equity: Number(
            Math.max(0, Math.min(100, verifiedGame.equity)).toFixed(2),
          ),
          ending_status: endingStatus,
          is_finished: isFinished,
          updated_at: new Date().toISOString(),
        })
        .eq('room_id', roomId)
        .eq('player_id', caller.playerId)
        .select('*')
        .single();

      if (updateErr || !updatedPlayer) {
        res.status(500).json({
          ok: false,
          error: updateErr?.message ?? 'Không thể cập nhật tiến độ.',
        });
        return;
      }

      let roomStatus = room.status;
      if (isFinished && room.status === 'playing') {
        const { data: allPlayers } = await admin
          .from('multiplayer_players')
          .select('is_finished')
          .eq('room_id', roomId);
        const list = (allPlayers ?? []) as Array<{ is_finished: boolean }>;
        if (list.length > 0 && list.every((p) => p.is_finished)) {
          await admin
            .from('multiplayer_rooms')
            .update({ status: 'finished' })
            .eq('id', roomId)
            .eq('status', 'playing');
          roomStatus = 'finished';
        }
      }

      res.status(200).json({
        ok: true,
        player: updatedPlayer as MultiplayerPlayer,
        roomStatus,
      });
      return;
    }

    case 'auction_create': {
      const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
      if (!roomId) {
        res.status(400).json({ ok: false, error: 'Missing roomId.' });
        return;
      }
      const caller = await verifyMpCaller(req, body, admin, secret, roomId);
      if (!caller) {
        res.status(401).json({ ok: false, error: 'Phiên phòng không hợp lệ.' });
        return;
      }

      const { data: roomRow } = await admin
        .from('multiplayer_rooms')
        .select('*')
        .eq('id', roomId)
        .maybeSingle();
      if (!roomRow || (roomRow as MultiplayerRoom).status !== 'playing') {
        res.status(400).json({
          ok: false,
          error: 'Phòng không ở trạng thái đang chơi.',
        });
        return;
      }

      const { data: existingOpen } = await admin
        .from('multiplayer_auctions')
        .select('id')
        .eq('room_id', roomId)
        .eq('status', 'open')
        .maybeSingle();

      if (existingOpen?.id) {
        res.status(409).json({
          ok: false,
          error: 'Đang có một phiên đấu giá mở trong phòng.',
        });
        return;
      }

      const { data: initiatorRow } = await admin
        .from('multiplayer_players')
        .select('*')
        .eq('room_id', roomId)
        .eq('player_id', caller.playerId)
        .maybeSingle();

      if (!initiatorRow) {
        res.status(403).json({
          ok: false,
          error: 'Bạn không thuộc phòng chơi này.',
        });
        return;
      }
      const initiator = initiatorRow as MultiplayerPlayer;
      if (initiator.is_finished) {
        res.status(400).json({
          ok: false,
          error: 'Startup đã kết thúc ván chơi.',
        });
        return;
      }

      const auctionType =
        body.type === 'player_takeover'
          ? 'player_takeover'
          : 'strategic_contract';

      let title: string;
      let description: string;
      let targetPlayerId: string | null = null;
      let targetCompanyName: string;
      let targetValuation: number;
      let startingPrice: number;
      let rewardSummary: string;

      if (auctionType === 'player_takeover') {
        const rawTargetId =
          typeof body.targetPlayerId === 'string'
            ? body.targetPlayerId.trim()
            : '';
        if (!rawTargetId || rawTargetId === caller.playerId) {
          res.status(400).json({
            ok: false,
            error: 'Mục tiêu chào mua không hợp lệ.',
          });
          return;
        }
        const { data: targetRow } = await admin
          .from('multiplayer_players')
          .select('*')
          .eq('room_id', roomId)
          .eq('player_id', rawTargetId)
          .maybeSingle();
        if (!targetRow) {
          res.status(404).json({
            ok: false,
            error: 'Không tìm thấy đối thủ mục tiêu trong phòng.',
          });
          return;
        }
        const target = targetRow as MultiplayerPlayer;
        if (target.is_finished) {
          res.status(400).json({
            ok: false,
            error: 'Đối thủ mục tiêu đã kết thúc ván chơi.',
          });
          return;
        }
        targetPlayerId = target.player_id;
        targetCompanyName = target.company_name;
        targetValuation = Math.round(Number(target.valuation));
        startingPrice = Math.max(80_000, Math.round(targetValuation * 1.1));
        title = `Chào mua M&A: ${target.company_name}`;
        description = `${initiator.company_name} gửi đề nghị thâu tóm ${target.company_name} với giá ${startingPrice.toLocaleString('en-US')} USD.`;
        rewardSummary =
          'Bên mua: +180 Users, +5 SP, +18% Val | Bên bán: M&A Exit';
      } else {
        startingPrice = Math.max(
          30_000,
          Math.round(Number(initiator.valuation) * 0.08),
        );
        targetCompanyName = 'Gói thầu Enterprise & IP';
        targetValuation = Math.round(startingPrice * 3);
        title = 'Đấu giá Gói thầu Chiến lược Phòng';
        description = `${initiator.company_name} mở phiên đấu giá gói thầu doanh nghiệp & IP lõi cho toàn phòng.`;
        rewardSummary = '+120 Users, +6 SP, +12% ARPU, +0.3x Định giá';
      }

      if (Number(initiator.cash) < startingPrice) {
        res.status(400).json({
          ok: false,
          error: 'Không đủ tiền mặt để mở phiên đấu giá này.',
        });
        return;
      }

      const nowIso = new Date().toISOString();
      const auctionId = `mp_auc_${randomUUID()}`;
      const bids: MultiplayerAuctionState['bids'] = [
        {
          playerId: initiator.player_id,
          companyName: initiator.company_name,
          amount: startingPrice,
          action: 'bid',
          timestamp: nowIso,
        },
      ];

      const { data: created, error: createErr } = await admin
        .from('multiplayer_auctions')
        .insert({
          id: auctionId,
          room_id: roomId,
          type: auctionType,
          title,
          description,
          target_player_id: targetPlayerId,
          target_company_name: targetCompanyName,
          target_valuation: targetValuation,
          initiator_player_id: initiator.player_id,
          initiator_name: initiator.company_name,
          starting_price: startingPrice,
          current_bid: startingPrice,
          leader_player_id: initiator.player_id,
          leader_name: initiator.company_name,
          status: 'open',
          reward_summary: rewardSummary,
          bids,
          created_at: nowIso,
        })
        .select('*')
        .single();

      if (createErr || !created) {
        res.status(500).json({
          ok: false,
          error: createErr?.message ?? 'Không thể tạo phiên đấu giá.',
        });
        return;
      }

      res.status(200).json({
        ok: true,
        auction: mapAuctionRow(created as DbAuctionRow),
      });
      return;
    }

    case 'auction_bid': {
      const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
      const auctionId =
        typeof body.auctionId === 'string' ? body.auctionId.trim() : '';
      if (!roomId || !auctionId) {
        res.status(400).json({ ok: false, error: 'Missing roomId or auctionId.' });
        return;
      }
      const caller = await verifyMpCaller(req, body, admin, secret, roomId);
      if (!caller) {
        res.status(401).json({ ok: false, error: 'Phiên phòng không hợp lệ.' });
        return;
      }

      const safeAmount =
        typeof body.amount === 'number' && Number.isFinite(body.amount)
          ? Math.round(body.amount)
          : 0;

      const { data: auctionRow } = await admin
        .from('multiplayer_auctions')
        .select('*')
        .eq('id', auctionId)
        .eq('room_id', roomId)
        .maybeSingle();

      if (!auctionRow) {
        res.status(404).json({ ok: false, error: 'Không tìm thấy phiên đấu giá.' });
        return;
      }
      const auc = auctionRow as DbAuctionRow;
      if (auc.status !== 'open') {
        res.status(400).json({ ok: false, error: 'Phiên đấu giá đã đóng.' });
        return;
      }
      if (auc.leader_player_id === caller.playerId) {
        res.status(400).json({ ok: false, error: 'Bạn đang dẫn đầu phiên đấu giá.' });
        return;
      }
      if (auc.target_player_id === caller.playerId) {
        res.status(400).json({
          ok: false,
          error: 'Startup mục tiêu không thể tự đặt giá.',
        });
        return;
      }
      if (safeAmount <= Number(auc.current_bid)) {
        res.status(400).json({
          ok: false,
          error: 'Giá đặt phải cao hơn giá dẫn đầu hiện tại.',
        });
        return;
      }

      const { data: bidderRow } = await admin
        .from('multiplayer_players')
        .select('*')
        .eq('room_id', roomId)
        .eq('player_id', caller.playerId)
        .maybeSingle();

      if (!bidderRow) {
        res.status(403).json({ ok: false, error: 'Bạn không thuộc phòng này.' });
        return;
      }
      const bidder = bidderRow as MultiplayerPlayer;
      if (Number(bidder.cash) < safeAmount) {
        res.status(400).json({
          ok: false,
          error: 'Không đủ tiền mặt để đặt giá này.',
        });
        return;
      }

      const nextBids = [
        ...(Array.isArray(auc.bids) ? auc.bids : []),
        {
          playerId: bidder.player_id,
          companyName: bidder.company_name,
          amount: safeAmount,
          action: 'bid' as const,
          timestamp: new Date().toISOString(),
        },
      ];

      const { data: updated, error: updateErr } = await admin
        .from('multiplayer_auctions')
        .update({
          current_bid: safeAmount,
          leader_player_id: bidder.player_id,
          leader_name: bidder.company_name,
          bids: nextBids,
        })
        .eq('id', auctionId)
        .eq('room_id', roomId)
        .eq('status', 'open')
        .eq('current_bid', auc.current_bid)
        .select('*')
        .maybeSingle();

      if (updateErr || !updated) {
        res.status(409).json({
          ok: false,
          error: updateErr?.message ?? 'Giá đấu đã thay đổi, vui lòng thử lại.',
        });
        return;
      }

      res.status(200).json({
        ok: true,
        auction: mapAuctionRow(updated as DbAuctionRow),
      });
      return;
    }

    case 'auction_settle': {
      const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
      const auctionId =
        typeof body.auctionId === 'string' ? body.auctionId.trim() : '';
      const nextStatus = body.status === 'rejected' ? 'rejected' : 'settled';
      if (!roomId || !auctionId) {
        res.status(400).json({ ok: false, error: 'Missing roomId or auctionId.' });
        return;
      }
      const caller = await verifyMpCaller(req, body, admin, secret, roomId);
      if (!caller) {
        res.status(401).json({ ok: false, error: 'Phiên phòng không hợp lệ.' });
        return;
      }

      const { data: roomRow } = await admin
        .from('multiplayer_rooms')
        .select('host_player_id')
        .eq('id', roomId)
        .maybeSingle();

      const { data: auctionRow } = await admin
        .from('multiplayer_auctions')
        .select('*')
        .eq('id', auctionId)
        .eq('room_id', roomId)
        .maybeSingle();

      if (!auctionRow) {
        res.status(404).json({ ok: false, error: 'Không tìm thấy phiên đấu giá.' });
        return;
      }
      const auc = auctionRow as DbAuctionRow;
      if (auc.status !== 'open') {
        res.status(400).json({ ok: false, error: 'Phiên đấu giá đã được chốt.' });
        return;
      }

      const isTarget = auc.target_player_id === caller.playerId;
      const isInitiator = auc.initiator_player_id === caller.playerId;
      const isLeader = auc.leader_player_id === caller.playerId;
      const isHost =
        (roomRow as { host_player_id?: string } | null)?.host_player_id ===
        caller.playerId;

      if (auc.type === 'player_takeover') {
        if (nextStatus === 'settled' && !isTarget) {
          res.status(403).json({
            ok: false,
            error: 'Chỉ startup được chào mua mới có quyền chấp nhận bán.',
          });
          return;
        }
        if (nextStatus === 'rejected' && !isTarget && !isInitiator) {
          res.status(403).json({
            ok: false,
            error: 'Bạn không có quyền hủy đề nghị chào mua này.',
          });
          return;
        }
      } else if (!isInitiator && !isLeader && !isHost) {
        res.status(403).json({
          ok: false,
          error: 'Bạn không có quyền chốt phiên đấu giá này.',
        });
        return;
      }

      const { data: actorRow } = await admin
        .from('multiplayer_players')
        .select('company_name')
        .eq('room_id', roomId)
        .eq('player_id', caller.playerId)
        .maybeSingle();

      if (nextStatus === 'settled') {
        const { data: leaderRow } = await admin
          .from('multiplayer_players')
          .select('cash')
          .eq('room_id', roomId)
          .eq('player_id', auc.leader_player_id)
          .maybeSingle();
        if (
          !leaderRow ||
          Number((leaderRow as { cash: number }).cash) < Number(auc.current_bid)
        ) {
          res.status(400).json({
            ok: false,
            error: 'Người dẫn đầu không còn đủ tiền mặt để thanh toán.',
          });
          return;
        }
      }

      const actorName =
        (actorRow as { company_name?: string } | null)?.company_name ??
        caller.playerId;
      const nextBids = [
        ...(Array.isArray(auc.bids) ? auc.bids : []),
        {
          playerId: caller.playerId,
          companyName: actorName,
          amount: Number(auc.current_bid),
          action: nextStatus === 'settled' ? ('accept' as const) : ('pass' as const),
          timestamp: new Date().toISOString(),
        },
      ];

      const { data: updated, error: settleErr } = await admin
        .from('multiplayer_auctions')
        .update({
          status: nextStatus,
          bids: nextBids,
        })
        .eq('id', auctionId)
        .eq('room_id', roomId)
        .eq('status', 'open')
        .select('*')
        .maybeSingle();

      if (settleErr || !updated) {
        res.status(409).json({
          ok: false,
          error: settleErr?.message ?? 'Phiên đấu giá đã được xử lý.',
        });
        return;
      }

      res.status(200).json({
        ok: true,
        auction: mapAuctionRow(updated as DbAuctionRow),
      });
      return;
    }

    default:
      res.status(400).json({ ok: false, error: 'Unknown multiplayer action.' });
  }
}
