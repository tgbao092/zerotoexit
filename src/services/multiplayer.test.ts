import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../engine/simulation';
import type { MultiplayerPlayer, MultiplayerRoom } from '../engine/types';

const mockFrom = vi.fn();
const mockGetSession = vi.fn();
const mockRemoveChannel = vi.fn();
const mockChannelObj = {
  on: vi.fn(),
  subscribe: vi.fn(),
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
    auth: { getSession: mockGetSession },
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
  areAllPlayersFinished,
  createRoom,
  generateRoomCode,
  getOrCreatePlayerId,
  joinRoom,
  leaveRoom,
  normalizeRoomCode,
  offerMpTakeover,
  placeMpAuctionBid,
  settleMpAuction,
  sortRoomPlayers,
  startMpContractAuction,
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

describe('Multiplayer service (Server-Authoritative API & Realtime)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockState.isSupabaseConfigured = true;
    mockState.supabase = {
      from: mockFrom,
      channel: mockChannel,
      removeChannel: mockRemoveChannel,
      auth: { getSession: mockGetSession },
    };
    mockGetSession.mockResolvedValue({ data: { session: null } });

    const store: Record<string, string> = {};
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
          store[k] = v;
        },
        removeItem: (k: string) => {
          delete store[k];
        },
      },
    });
  });

  it('generates valid 6-character uppercase room codes and normalizes user input', () => {
    expect(generateRoomCode(() => 0)).toMatch(/^[A-Z0-9]{6}$/);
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
    expect(areAllPlayersFinished([p1, makePlayer({ is_finished: true })])).toBe(
      false,
    );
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

  it('validates room code length before calling /api/multiplayer', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await joinRoom('AB1', 'p1', null, sampleProfile)).toMatchObject({
      ok: false,
      reason: 'error',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('creates room, caches mpToken, and sends x-mp-token on subsequent room actions', async () => {
    const createdRoom: MultiplayerRoom = {
      id: 'room-uuid-1',
      room_code: 'XYZ123',
      host_player_id: 'host-1',
      host_name: 'Minh Nguyen',
      status: 'lobby',
      max_quarters: 16,
      seed: 'SEED-1',
      created_at: '2026-12-10T00:00:00Z',
    };
    const hostPlayer = makePlayer({
      room_id: 'room-uuid-1',
      player_id: 'host-1',
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          room: createdRoom,
          players: [hostPlayer],
          playerId: 'host-1',
          mpToken: 'mp.signed.token',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          room: { ...createdRoom, status: 'playing' },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          player: hostPlayer,
          roomStatus: 'playing',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ ok: true }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const createRes = await createRoom('host-1', null, sampleProfile);
    expect(createRes).toEqual({
      ok: true,
      data: {
        room: createdRoom,
        players: [hostPlayer],
        playerId: 'host-1',
      },
    });

    const startRes = await startRoomMatch('room-uuid-1', 'host-1');
    expect(startRes.ok).toBe(true);
    const [, startInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect((startInit.headers as Record<string, string>)['x-mp-token']).toBe(
      'mp.signed.token',
    );

    const game = {
      ...createInitialState('saas_ai'),
      replayLog: [
        {
          type: 'quarter_turn' as const,
          actions: ['product_sprint', 'b2b_sales'] as [
            'product_sprint',
            'b2b_sales',
          ],
          eventChoiceId: 'c1',
        },
      ],
    };
    const syncRes = await syncPlayerProgress('room-uuid-1', 'host-1', game);
    expect(syncRes).toEqual({
      ok: true,
      data: {
        player: hostPlayer,
        progressRevision: 1,
        roomStatus: 'playing',
      },
    });

    const leaveRes = await leaveRoom(createdRoom, 'host-1');
    expect(leaveRes).toEqual({ ok: true, data: undefined });
  });

  it('routes multiplayer auctions through /api/multiplayer and subscribes to multiplayer_auctions', async () => {
    const sampleAuction = {
      auctionId: 'mp_auc_1',
      roomId: 'room-auc',
      type: 'strategic_contract' as const,
      title: 'Gói thầu Phòng',
      description: 'Desc',
      targetCompanyName: 'Enterprise IP',
      targetValuation: 300_000,
      initiatorPlayerId: 'p1',
      initiatorName: 'Alpha AI',
      startingPrice: 100_000,
      currentBid: 100_000,
      leaderPlayerId: 'p1',
      leaderName: 'Alpha AI',
      status: 'open' as const,
      rewardSummary: '+120 Users',
      bids: [],
      createdAt: '2026-12-10T00:00:00Z',
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, auction: sampleAuction }),
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await startMpContractAuction('room-auc')).toMatchObject({
      ok: true,
      data: sampleAuction,
    });
    expect(await offerMpTakeover('room-auc', 'p2')).toMatchObject({
      ok: true,
      data: sampleAuction,
    });
    expect(await placeMpAuctionBid('room-auc', 'mp_auc_1', 120_000)).toMatchObject({
      ok: true,
      data: sampleAuction,
    });
    expect(await settleMpAuction('room-auc', 'mp_auc_1', 'settled')).toMatchObject({
      ok: true,
      data: sampleAuction,
    });

    const unsubscribe = subscribeToRoom('room-auc', {
      onRoomUpdate: vi.fn(),
      onRoomDeleted: vi.fn(),
      onPlayersChange: vi.fn(),
      onAuctionUpdate: vi.fn(),
    });
    expect(mockChannel).toHaveBeenCalledWith('room:room-auc');
    expect(mockChannelObj.on).toHaveBeenCalledWith(
      'postgres_changes',
      expect.objectContaining({
        table: 'multiplayer_auctions',
        filter: 'room_id=eq.room-auc',
      }),
      expect.any(Function),
    );
    unsubscribe();
    expect(mockRemoveChannel).toHaveBeenCalledWith(mockChannelObj);
  });

  it('MP-02 & MP-05: serializes concurrent syncPlayerProgress calls, handles 409 conflict without blind retry, and re-sends guestToken on rejoin', async () => {
    const room: MultiplayerRoom = {
      id: 'room-queue-1',
      room_code: 'QUE123',
      host_player_id: 'guest_host',
      host_name: 'Host',
      status: 'playing',
      max_quarters: 16,
      seed: 'ROOM-QUE123',
      created_at: '2026-12-10T00:00:00Z',
    };
    const pGuest = makePlayer({
      room_id: room.id,
      player_id: 'guest_p2',
      progress_revision: 0,
    });

    let resolveFirstSync!: () => void;
    const firstSyncGate = new Promise<void>((resolve) => {
      resolveFirstSync = resolve;
    });
    const observedRevisions: Array<number | undefined> = [];

    const fetchMock = vi
      .fn()
      // 1. joinRoom
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          room,
          players: [pGuest],
          playerId: 'guest_p2',
          mpToken: 'mp.tok.queue',
          guestToken: 'guest.signed.tok',
        }),
      })
      // 2. rejoinRoom (must include x-mp-guest-token)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          room,
          players: [pGuest],
          playerId: 'guest_p2',
          mpToken: 'mp.tok.queue',
          guestToken: 'guest.signed.tok',
        }),
      })
      // 3. slow Q1 sync
      .mockImplementationOnce(async (_url: string, init: RequestInit) => {
        const parsed = JSON.parse(String(init.body)) as {
          expectedRevision?: number;
        };
        observedRevisions.push(parsed.expectedRevision);
        await firstSyncGate;
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            player: { ...pGuest, progress_revision: 1 },
            progressRevision: 1,
            roomStatus: 'playing',
          }),
        };
      })
      // 4. Q2 sync (must wait for Q1 and send expectedRevision=1)
      .mockImplementationOnce(async (_url: string, init: RequestInit) => {
        const parsed = JSON.parse(String(init.body)) as {
          expectedRevision?: number;
        };
        observedRevisions.push(parsed.expectedRevision);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            player: { ...pGuest, progress_revision: 2 },
            progressRevision: 2,
            roomStatus: 'playing',
          }),
        };
      })
      // 5. Q3 sync hits 409 conflict with authoritative server revision 5
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({
          ok: false,
          reason: 'revision_conflict',
          error: 'Conflict',
          player: { ...pGuest, progress_revision: 5 },
          progressRevision: 5,
          roomStatus: 'playing',
        }),
      })
      // 6. Q4 sync uses refreshed authoritative revision 5
      .mockImplementationOnce(async (_url: string, init: RequestInit) => {
        const parsed = JSON.parse(String(init.body)) as {
          expectedRevision?: number;
        };
        observedRevisions.push(parsed.expectedRevision);
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            player: { ...pGuest, progress_revision: 6 },
            progressRevision: 6,
            roomStatus: 'playing',
          }),
        };
      });

    vi.stubGlobal('fetch', fetchMock);

    await joinRoom('QUE123', 'ignored_local', null, sampleProfile);
    await joinRoom('QUE123', 'ignored_local_2', null, sampleProfile);
    const [, rejoinInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect((rejoinInit.headers as Record<string, string>)['x-mp-guest-token']).toBe(
      'guest.signed.tok',
    );

    const g1 = {
      ...createInitialState('saas_ai'),
      replayLog: [
        {
          type: 'quarter_turn' as const,
          actions: ['product_sprint', 'b2b_sales'] as [
            'product_sprint',
            'b2b_sales',
          ],
          eventChoiceId: 'c1',
        },
      ],
    };
    const g2 = {
      ...g1,
      replayLog: [
        ...g1.replayLog,
        {
          type: 'quarter_turn' as const,
          actions: ['growth_campaign', 'team_culture'] as [
            'growth_campaign',
            'team_culture',
          ],
          eventChoiceId: 'c2',
        },
      ],
    };

    const p1 = syncPlayerProgress(room.id, 'guest_p2', g1);
    const p2 = syncPlayerProgress(room.id, 'guest_p2', g2);
    // Q2 must not fire until Q1 resolves
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchMock).toHaveBeenCalledTimes(3);

    resolveFirstSync();
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1.ok).toBe(true);
    expect(r2.ok).toBe(true);
    expect(observedRevisions).toEqual([0, 1]);

    // 409 conflict updates authoritative revision without blindly retrying stale payload
    const conflictRes = await syncPlayerProgress(room.id, 'guest_p2', g2);
    expect(conflictRes).toMatchObject({
      ok: false,
      reason: 'conflict',
      authoritativeRevision: 5,
    });
    expect(fetchMock).toHaveBeenCalledTimes(5);

    const afterConflict = await syncPlayerProgress(room.id, 'guest_p2', g2);
    expect(afterConflict.ok).toBe(true);
    expect(observedRevisions[2]).toBe(5);
  });
});
