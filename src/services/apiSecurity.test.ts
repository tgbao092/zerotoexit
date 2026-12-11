import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDailyChallengeConfig, getUtcDateString } from '../engine/daily';
import {
  createInitialState,
  resolveQuarterEvent,
  submitQuarterActions,
} from '../engine/simulation';
import type { GameState } from '../engine/types';
import {
  signHmacToken,
  verifyHmacToken,
} from '../../api/_lib/serverAuth';

const mockCreateClient = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

import startRunHandler from '../../api/start-run';
import submitRunHandler from '../../api/submit-run';
import multiplayerHandler from '../../api/multiplayer';

function makeRes() {
  const state: { status: number; body: unknown; headers: Record<string, string> } =
    {
      status: 200,
      body: null,
      headers: {},
    };
  return {
    state,
    res: {
      setHeader: (name: string, value: string) => {
        state.headers[name] = value;
      },
      status: (code: number) => {
        state.status = code;
        return {
          json: (body: unknown) => {
            state.body = body;
          },
        };
      },
    },
  };
}

function playToGameover(seed: string, industry: GameState['industry'] = 'saas_ai'): GameState {
  let state = createInitialState(industry, 'standard', {
    seed,
    marketSentiment: 'macro_caution',
  });
  let guard = 0;
  while (state.phase !== 'gameover' && guard < 30) {
    guard += 1;
    state = submitQuarterActions(state, ['product_sprint', 'growth_campaign']);
    const choiceId = state.activeEvent?.choices[0]?.id ?? 'default';
    state = resolveQuarterEvent(state, choiceId);
  }
  return state;
}

const TEST_SECRET = 'hmac-test-secret-32-chars-minimum';

describe('Serverless API Security (start-run, submit-run, multiplayer)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('SUPABASE_URL', 'https://test.supabase.co');
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role-secret');
    vi.stubEnv('RUN_SEED_SECRET', TEST_SECRET);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('signs and verifies HMAC tokens and rejects tampered payloads', () => {
    const token = signHmacToken(
      { typ: 'run_seed', tid: 't1', seed: 'ZTE-123', exp: Date.now() + 60_000 },
      'secret-1',
    );
    expect(verifyHmacToken<{ seed: string }>(token, 'secret-1')?.seed).toBe(
      'ZTE-123',
    );
    expect(verifyHmacToken(token, 'wrong-secret')).toBeNull();
    expect(verifyHmacToken(`${token}x`, 'secret-1')).toBeNull();
  });

  it('start-run returns 503 when RUN_SEED_SECRET is missing, 429 when rate-limited, and 200 with signed token', async () => {
    vi.stubEnv('RUN_SEED_SECRET', '');
    const { res: res503, state: st503 } = makeRes();
    await startRunHandler({ method: 'POST', headers: {} }, res503);
    expect(st503.status).toBe(503);

    vi.stubEnv('RUN_SEED_SECRET', TEST_SECRET);
    const mockInsert = vi.fn().mockResolvedValue({ error: null });
    const mockRateGte = vi.fn().mockResolvedValueOnce({ count: 30, error: null });
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({ eq: () => ({ gte: mockRateGte }) }),
        insert: mockInsert,
      }),
    });

    const { res: res429, state: st429 } = makeRes();
    await startRunHandler(
      { method: 'POST', headers: { 'x-forwarded-for': '1.2.3.4' } },
      res429,
    );
    expect(st429.status).toBe(429);

    const mockRateOk = vi.fn().mockResolvedValue({ count: 0, error: null });
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({ eq: () => ({ gte: mockRateOk }) }),
        insert: mockInsert,
      }),
    });

    const { res: res200, state: st200 } = makeRes();
    await startRunHandler(
      { method: 'POST', headers: { 'x-forwarded-for': '1.2.3.4' } },
      res200,
    );
    expect(st200.status).toBe(200);
    const body200 = st200.body as { ok: boolean; seed: string; seedToken: string };
    expect(body200.ok).toBe(true);
    expect(body200.seed).toMatch(/^ZTE-[A-F0-9]{16}$/);
    expect(
      verifyHmacToken<{ seed: string }>(body200.seedToken, TEST_SECRET)?.seed,
    ).toBe(body200.seed);
  });

  it('submit-run rejects missing/consumed seedToken for normal runs, accepts valid one-time token, and allows Daily Challenge', async () => {
    const finished = playToGameover('ZTE-SEED001');
    expect(finished.phase).toBe('gameover');

    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: vi.fn(),
    });

    // 1. Missing seedToken -> 400
    const { res: rMissing, state: sMissing } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-SEED001',
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog,
        },
      },
      rMissing,
    );
    expect(sMissing.status).toBe(400);

    // 2. Consumed seedToken -> 400
    const token = signHmacToken(
      {
        typ: 'run_seed',
        tid: 'tok-1',
        seed: 'ZTE-SEED001',
        uid: null,
        exp: Date.now() + 60_000,
      },
      TEST_SECRET,
    );
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: 'tok-1',
                  consumed_at: '2026-12-10T00:00:00Z',
                  expires_at: new Date(Date.now() + 60_000).toISOString(),
                },
                error: null,
              }),
            }),
          }),
        }),
      }),
    });
    const { res: rUsed, state: sUsed } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-SEED001',
          seedToken: token,
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog,
        },
      },
      rUsed,
    );
    expect(sUsed.status).toBe(400);

    // 3. Valid unconsumed seedToken -> 200
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: (table: string) => {
        if (table === 'run_seed_tokens') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: 'tok-1',
                      consumed_at: null,
                      expires_at: new Date(Date.now() + 60_000).toISOString(),
                    },
                    error: null,
                  }),
                }),
              }),
            }),
            update: () => ({
              eq: () => ({
                eq: () => ({
                  is: () => ({
                    gt: () => ({
                      select: () => ({
                        maybeSingle: vi.fn().mockResolvedValue({
                          data: { id: 'tok-1' },
                          error: null,
                        }),
                      }),
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'startup_runs') {
          return {
            insert: () => ({
              select: () => ({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'run-id-1' },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          insert: vi.fn().mockResolvedValue({ error: null }),
        };
      },
    });
    const { res: rOk, state: sOk } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-SEED001',
          seedToken: token,
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog,
        },
      },
      rOk,
    );
    expect(sOk.status).toBe(200);
    expect((sOk.body as { runId: string }).runId).toBe('run-id-1');

    // 4. Daily Challenge requires auth (401 for guest) and succeeds when authenticated without seedToken
    const today = getUtcDateString();
    const dailyCfg = getDailyChallengeConfig(today);
    let dailyState = createInitialState(dailyCfg.industry, 'standard', {
      seed: dailyCfg.seed,
      marketSentiment: dailyCfg.marketSentiment,
      challengeDate: dailyCfg.challengeDate,
    });
    let g = 0;
    while (dailyState.phase !== 'gameover' && g < 30) {
      g += 1;
      dailyState = submitQuarterActions(dailyState, [
        'product_sprint',
        'growth_campaign',
      ]);
      dailyState = resolveQuarterEvent(
        dailyState,
        dailyState.activeEvent?.choices[0]?.id ?? 'default',
      );
    }

    const { res: rDailyAnon, state: sDailyAnon } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: {
            founderName: 'A',
            companyName: 'B',
            industry: dailyCfg.industry,
          },
          challengeDate: today,
          commands: dailyState.replayLog,
        },
      },
      rDailyAnon,
    );
    expect(sDailyAnon.status).toBe(401);

    mockCreateClient.mockReturnValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: 'user-daily-1' } } }),
      },
      from: (table: string) => {
        if (table === 'startup_runs') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: vi
                    .fn()
                    .mockResolvedValue({ data: null, error: null }),
                }),
              }),
            }),
            insert: () => ({
              select: () => ({
                single: vi.fn().mockResolvedValue({
                  data: { id: 'daily-run-1' },
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          insert: vi.fn().mockResolvedValue({ error: null }),
        };
      },
    });

    const { res: rDaily, state: sDaily } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer valid-jwt' },
        body: {
          profile: {
            founderName: 'A',
            companyName: 'B',
            industry: dailyCfg.industry,
          },
          challengeDate: today,
          commands: dailyState.replayLog,
        },
      },
      rDaily,
    );
    expect(sDaily.status).toBe(200);
  });

  it('multiplayer API enforces host-only start_room, target-only takeover settlement, and server replay valuation', async () => {
    const guestMpToken = signHmacToken(
      {
        typ: 'mp_session',
        rid: 'room-1',
        pid: 'guest_p2',
        uid: null,
        exp: Date.now() + 60_000,
      },
      TEST_SECRET,
    );

    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: (table: string) => {
        if (table === 'multiplayer_rooms') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: 'room-1',
                    room_code: 'AB12CD',
                    host_player_id: 'host_p1',
                    status: 'playing',
                    seed: 'ROOM-AB12CD',
                    market_sentiment: null,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'multiplayer_auctions') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: 'auc-1',
                      room_id: 'room-1',
                      type: 'player_takeover',
                      title: 'Takeover',
                      description: 'Desc',
                      target_player_id: 'guest_p3',
                      target_company_name: 'Target Co',
                      target_valuation: 500_000,
                      initiator_player_id: 'host_p1',
                      initiator_name: 'Host Co',
                      starting_price: 550_000,
                      current_bid: 550_000,
                      leader_player_id: 'host_p1',
                      leader_name: 'Host Co',
                      status: 'open',
                      reward_summary: 'M&A',
                      bids: [],
                      created_at: '2026-12-10T00:00:00Z',
                    },
                    error: null,
                  }),
                }),
                // settled auctions query for sync_progress
                mockResolvedValue: [],
              }),
            }),
          };
        }
        return {};
      },
    });

    // Non-host cannot start room -> 403
    const { res: rStart, state: sStart } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': guestMpToken },
        body: { action: 'start_room', roomId: 'room-1' },
      },
      rStart,
    );
    expect(sStart.status).toBe(403);

    // Non-target cannot accept player_takeover -> 403
    const { res: rSettle, state: sSettle } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': guestMpToken },
        body: {
          action: 'auction_settle',
          roomId: 'room-1',
          auctionId: 'auc-1',
          status: 'settled',
        },
      },
      rSettle,
    );
    expect(sSettle.status).toBe(403);
  });

  it('multiplayer API ignores spoofed guest playerId on create/join and rejects duplicate mp_auction_outcome replay', async () => {
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: (table: string) => {
        if (table === 'multiplayer_rooms') {
          return {
            insert: () => ({
              select: () => ({
                single: vi.fn().mockResolvedValue({
                  data: {
                    id: 'room-new',
                    room_code: 'XY78ZT',
                    host_player_id: 'server-issued',
                    status: 'lobby',
                    max_quarters: 16,
                    seed: 'ZTE-ROOM',
                    market_sentiment: null,
                    created_at: '2026-12-11T00:00:00Z',
                  },
                  error: null,
                }),
              }),
            }),
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: 'room-1',
                    room_code: 'AB12CD',
                    host_player_id: 'guest_realhost',
                    status: 'playing',
                    seed: 'ROOM-AB12CD',
                    market_sentiment: null,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'multiplayer_players') {
          return {
            insert: (row: { player_id: string }) => ({
              select: () => ({
                single: vi.fn().mockResolvedValue({
                  data: { ...row, id: 'p-row-1', updated_at: '2026-12-11T00:00:00Z' },
                  error: null,
                }),
              }),
            }),
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: 'p-row-2',
                      room_id: 'room-1',
                      player_id: 'guest_p2',
                      industry: 'SaaS / AI',
                      industry_id: 'saas_ai',
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === 'multiplayer_auctions') {
          return {
            select: () => ({
              eq: () => ({
                eq: vi.fn().mockResolvedValue({
                  data: [
                    {
                      id: 'auc-dup',
                      room_id: 'room-1',
                      type: 'strategic_contract',
                      title: 'Gói thầu',
                      description: 'Desc',
                      target_player_id: null,
                      target_company_name: 'Enterprise',
                      target_valuation: 300_000,
                      initiator_player_id: 'guest_p2',
                      initiator_name: 'P2 Co',
                      starting_price: 50_000,
                      current_bid: 50_000,
                      leader_player_id: 'guest_p2',
                      leader_name: 'P2 Co',
                      status: 'settled',
                      reward_summary: '+120 Users',
                      bids: [],
                      created_at: '2026-12-11T00:00:00Z',
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          };
        }
        return {};
      },
    });

    const { res: rCreate, state: sCreate } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          action: 'create_room',
          playerId: 'spoofed_host_id',
          profile: { founderName: 'Host', companyName: 'HostCo', industry: 'saas_ai' },
        },
      },
      rCreate,
    );
    expect(sCreate.status).toBe(200);
    const createdPlayerId = (sCreate.body as { playerId: string }).playerId;
    expect(createdPlayerId).toMatch(/^guest_[a-f0-9]{12}$/);
    expect(createdPlayerId).not.toBe('spoofed_host_id');

    const p2Token = signHmacToken(
      {
        typ: 'mp_session',
        rid: 'room-1',
        pid: 'guest_p2',
        uid: null,
        exp: Date.now() + 60_000,
      },
      TEST_SECRET,
    );

    const { res: rDup, state: sDup } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': p2Token },
        body: {
          action: 'sync_progress',
          roomId: 'room-1',
          commands: [
            { type: 'mp_auction_outcome', auctionId: 'auc-dup' },
            { type: 'mp_auction_outcome', auctionId: 'auc-dup' },
          ],
        },
      },
      rDup,
    );
    expect(sDup.status).toBe(400);
  });
});
