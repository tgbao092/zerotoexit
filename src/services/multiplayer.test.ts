import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../engine/simulation';
import type { MultiplayerPlayer, MultiplayerRoom } from '../engine/types';

const mockMaybeSingle = vi.fn();
const mockSingle = vi.fn();
const mockSelect = vi.fn(() => ({
  single: mockSingle,
  maybeSingle: mockMaybeSingle,
  eq: vi.fn(() => ({
    maybeSingle: mockMaybeSingle,
    order: vi.fn(() => mockMaybeSingle()),
  })),
}));
const mockEqChain = vi.fn();
const mockFrom = vi.fn();

const mockSend = vi.fn().mockResolvedValue('ok');
const mockRemoveChannel = vi.fn();
const mockChannelObj = {
  on: vi.fn(),
  subscribe: vi.fn(),
  send: mockSend,
};
mockChannelObj.on.mockReturnValue(mockChannelObj);
mockChannelObj.subscribe.mockReturnValue(mockChannelObj);
const mockChannel = vi.fn(() => mockChannelObj);

const mockState = {
  isSupabaseConfigured: true,
  supabase: {
    from: mockFrom,
    channel: mockChannel,
    removeChannel: mockRemoveChannel,
  },
};

vi.mock('./supabase', () => ({
  get isSupabaseConfigured() {
    return mockState.isSupabaseConfigured;
  },
  get supabase() {
    return mockState.supabase;
  },
}));

import {
  applyMultiplayerAuctionBid,
  areAllPlayersFinished,
  broadcastRoomAuction,
  createMultiplayerAuction,
  createRoom,
  generateRoomCode,
  getOrCreatePlayerId,
  joinRoom,
  leaveRoom,
  normalizeRoomCode,
  settleMultiplayerAuction,
  sortRoomPlayers,
  startRoomMatch,
  subscribeToRoom,
  syncPlayerProgress,
} from './multiplayer';
import type { RunProfile } from './telemetry';

const sampleProfile: RunProfile = {
  founderName: 'Minh Nguyen',
  companyName: 'NovaFlow AI',
  industry: 'saas_ai',
};

function makePlayer(overrides: Partial<MultiplayerPlayer>): MultiplayerPlayer {
  return {
    id: 'row-1',
    room_id: 'room-1',
    player_id: 'p1',
    user_id: null,
    display_name: 'Player 1',
    company_name: 'Startup 1',
    industry: 'SaaS / AI',
    quarter: 1,
    cash: 250_000,
    revenue: 14_400,
    valuation: 300_000,
    equity: 100,
    ending_status: null,
    is_finished: false,
    updated_at: '2026-12-10T00:00:00Z',
    ...overrides,
  };
}

describe('Multiplayer service (Phase 3 Realtime)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.isSupabaseConfigured = true;
    mockState.supabase = {
      from: mockFrom,
      channel: mockChannel,
      removeChannel: mockRemoveChannel,
    };
    const store: Record<string, string> = {};
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
      },
    });
  });

  it('generates valid 6-character uppercase room codes and normalizes user input', () => {
    const code = generateRoomCode(() => 0);
    expect(code).toMatch(/^[A-Z0-9]{6}$/);
    expect(generateRoomCode(() => 0.99)).toMatch(/^[A-Z0-9]{6}$/);

    expect(normalizeRoomCode('ab-12!cd9')).toBe('AB12CD');
    expect(normalizeRoomCode('  z9k3m2 ')).toBe('Z9K3M2');
  });

  it('uses authUser.id when signed in and persists guest_id in sessionStorage when guest', () => {
    expect(
      getOrCreatePlayerId({
        id: 'auth-user-1',
        email: 'a@b.com',
        displayName: 'A',
      }),
    ).toBe('auth-user-1');

    const guest1 = getOrCreatePlayerId(null);
    const guest2 = getOrCreatePlayerId(null);
    expect(guest1).toMatch(/^guest_/);
    expect(guest1).toBe(guest2);
  });

  it('sorts players by valuation desc, quarter desc, cash desc and checks completion', () => {
    const p1 = makePlayer({ player_id: 'p1', valuation: 500_000, quarter: 3 });
    const p2 = makePlayer({ player_id: 'p2', valuation: 900_000, quarter: 2 });
    const p3 = makePlayer({ player_id: 'p3', valuation: 500_000, quarter: 4 });

    expect(sortRoomPlayers([p1, p2, p3]).map((p) => p.player_id)).toEqual([
      'p2',
      'p3',
      'p1',
    ]);

    expect(areAllPlayersFinished([])).toBe(false);
    expect(areAllPlayersFinished([p1, makePlayer({ is_finished: true })])).toBe(false);
    expect(
      areAllPlayersFinished([
        makePlayer({ is_finished: true }),
        makePlayer({ is_finished: true }),
      ]),
    ).toBe(true);
  });

  it('handles unconfigured Supabase gracefully for room actions', async () => {
    mockState.isSupabaseConfigured = false;
    mockState.supabase = null as unknown as typeof mockState.supabase;

    expect(await createRoom('p1', null, sampleProfile)).toMatchObject({
      ok: false,
      reason: 'not_configured',
    });
    expect(await joinRoom('ABC123', 'p1', null, sampleProfile)).toMatchObject({
      ok: false,
      reason: 'not_configured',
    });
    expect(await startRoomMatch('room-1', 'p1')).toMatchObject({
      ok: false,
      reason: 'not_configured',
    });
  });

  it('validates room code length and rejects joining non-lobby or full rooms', async () => {
    expect(await joinRoom('AB1', 'p1', null, sampleProfile)).toMatchObject({
      ok: false,
      reason: 'error',
    });

    const playingRoom: MultiplayerRoom = {
      id: 'room-1',
      room_code: 'AB12CD',
      host_player_id: 'host-1',
      host_name: 'Host',
      status: 'playing',
      max_quarters: 16,
      created_at: '2026-12-10T00:00:00Z',
    };

    mockFrom.mockReturnValueOnce({
      select: () => ({
        eq: () => ({
          maybeSingle: vi.fn().mockResolvedValueOnce({
            data: playingRoom,
            error: null,
          }),
        }),
      }),
    });

    const res = await joinRoom('ab12cd', 'p2', null, sampleProfile);
    expect(res).toEqual({
      ok: false,
      reason: 'error',
      message: 'Phòng này đã bắt đầu hoặc đã kết thúc.',
    });
  });

  it('creates a room and inserts host player cleanly', async () => {
    const createdRoom: MultiplayerRoom = {
      id: 'room-uuid',
      room_code: 'XYZ123',
      host_player_id: 'host-1',
      host_name: 'Minh Nguyen',
      status: 'lobby',
      max_quarters: 16,
      created_at: '2026-12-10T00:00:00Z',
    };
    const hostPlayer = makePlayer({
      room_id: 'room-uuid',
      player_id: 'host-1',
      cash: createInitialState('saas_ai').cash,
    });

    mockFrom
      .mockReturnValueOnce({
        insert: () => ({
          select: () => ({
            single: vi.fn().mockResolvedValueOnce({
              data: createdRoom,
              error: null,
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        insert: () => ({
          select: () => ({
            single: vi.fn().mockResolvedValueOnce({
              data: hostPlayer,
              error: null,
            }),
          }),
        }),
      });

    const res = await createRoom('host-1', null, sampleProfile);
    expect(res).toEqual({
      ok: true,
      data: {
        room: {
          ...createdRoom,
          seed: 'ROOM-XYZ123',
          market_sentiment: null,
        },
        players: [hostPlayer],
      },
    });
  });

  it('deletes entire room when host leaves in lobby, or only player row when playing', async () => {
    const deleteEq = vi.fn().mockResolvedValue({ error: null });
    const deleteEq2 = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation(() => ({
      delete: () => ({
        eq: (col: string, val: string) => {
          mockEqChain(col, val);
          return col === 'id' ? deleteEq() : { eq: deleteEq2 };
        },
      }),
      select: () => ({
        eq: () => ({
          order: vi.fn().mockResolvedValue({ data: [], error: null }),
        }),
      }),
    }));

    const lobbyRoom: MultiplayerRoom = {
      id: 'room-1',
      room_code: 'ABC123',
      host_player_id: 'host-1',
      host_name: 'Host',
      status: 'lobby',
      max_quarters: 16,
      created_at: '2026-12-10T00:00:00Z',
    };

    await leaveRoom(lobbyRoom, 'host-1');
    expect(mockEqChain).toHaveBeenCalledWith('id', 'room-1');

    await leaveRoom({ ...lobbyRoom, status: 'playing' }, 'host-1');
    expect(mockEqChain).toHaveBeenCalledWith('room_id', 'room-1');
    expect(deleteEq2).toHaveBeenCalled();

    void mockSelect;
  });

  it('rejects joining a full room (>= 8 players)', async () => {
    const lobbyRoom: MultiplayerRoom = {
      id: 'room-full',
      room_code: 'FULL88',
      host_player_id: 'host-1',
      host_name: 'Host',
      status: 'lobby',
      max_quarters: 16,
      created_at: '2026-12-10T00:00:00Z',
    };
    const eightPlayers = Array.from({ length: 8 }, (_, i) =>
      makePlayer({ player_id: `p-${i}` }),
    );

    mockFrom
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            maybeSingle: vi.fn().mockResolvedValueOnce({
              data: lobbyRoom,
              error: null,
            }),
          }),
        }),
      })
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            order: vi.fn().mockResolvedValueOnce({
              data: eightPlayers,
              error: null,
            }),
          }),
        }),
      });

    const res = await joinRoom('FULL88', 'p-9', null, sampleProfile);
    expect(res).toEqual({
      ok: false,
      reason: 'error',
      message: 'Phòng đã đạt tối đa 8 người chơi.',
    });
  });

  it('syncPlayerProgress transitions room to finished when all players finish, and subscribeToRoom cleans up channel', async () => {
    const updateRoomEq2 = vi.fn().mockResolvedValueOnce({ error: null });
    const updateRoomEq1 = vi.fn(() => ({ eq: updateRoomEq2 }));
    const updatePlayerEq2 = vi.fn().mockResolvedValueOnce({ error: null });
    const updatePlayerEq1 = vi.fn(() => ({ eq: updatePlayerEq2 }));

    mockFrom
      .mockReturnValueOnce({ update: () => ({ eq: updatePlayerEq1 }) })
      .mockReturnValueOnce({
        select: () => ({
          eq: () => ({
            order: vi.fn().mockResolvedValueOnce({
              data: [makePlayer({ player_id: 'p1', is_finished: true })],
              error: null,
            }),
          }),
        }),
      })
      .mockReturnValueOnce({ update: () => ({ eq: updateRoomEq1 }) });

    const finishedGame = {
      ...createInitialState('saas_ai'),
      phase: 'gameover' as const,
      endgame: {
        victory: true,
        exitTier: 'ipo' as const,
        valuation: 20_000_000,
        founderPayout: 20_000_000,
        finalRevenue: 500_000,
        annualizedRevenue: 2_000_000,
        revenueGrowthMultiple: 20,
        quartersSurvived: 16,
      },
    };

    expect(await syncPlayerProgress('room-1', 'p1', finishedGame)).toEqual({
      ok: true,
      data: undefined,
    });
    expect(updateRoomEq1).toHaveBeenCalledWith('id', 'room-1');

    const unsubscribe = subscribeToRoom('room-1', {
      onRoomUpdate: vi.fn(),
      onRoomDeleted: vi.fn(),
      onPlayersChange: vi.fn(),
    });
    expect(mockChannel).toHaveBeenCalledWith('room:room-1');
    unsubscribe();
    expect(mockRemoveChannel).toHaveBeenCalledWith(mockChannelObj);
  });

  it('creates, bids, settles, and broadcasts Multiplayer auctions over room channel', async () => {
    const auction = createMultiplayerAuction({
      roomId: 'room-auc',
      type: 'strategic_contract',
      title: 'Gói thầu Phòng',
      description: 'Đấu giá gói thầu',
      initiatorPlayerId: 'p1',
      initiatorName: 'Alpha AI',
      targetCompanyName: 'Enterprise IP',
      targetValuation: 300_000,
      startingPrice: 100_000,
      rewardSummary: '+120 Users',
    });
    expect(auction.status).toBe('open');
    expect(auction.currentBid).toBe(100_000);

    const outbid = applyMultiplayerAuctionBid(
      auction,
      { playerId: 'p2', companyName: 'Beta Cloud' },
      120_000,
    );
    expect(outbid.leaderPlayerId).toBe('p2');
    expect(outbid.currentBid).toBe(120_000);
    expect(outbid.bids).toHaveLength(2);

    // Lower bid is ignored
    expect(
      applyMultiplayerAuctionBid(
        outbid,
        { playerId: 'p1', companyName: 'Alpha AI' },
        110_000,
      ).currentBid,
    ).toBe(120_000);

    const settled = settleMultiplayerAuction(outbid, 'settled', {
      playerId: 'p2',
      companyName: 'Beta Cloud',
    });
    expect(settled.status).toBe('settled');

    const unsubscribe = subscribeToRoom('room-auc', {
      onRoomUpdate: vi.fn(),
      onRoomDeleted: vi.fn(),
      onPlayersChange: vi.fn(),
      onAuctionUpdate: vi.fn(),
    });
    await broadcastRoomAuction('room-auc', settled);
    expect(mockSend).toHaveBeenCalledWith({
      type: 'broadcast',
      event: 'auction_sync',
      payload: settled,
    });
    unsubscribe();
  });
});
