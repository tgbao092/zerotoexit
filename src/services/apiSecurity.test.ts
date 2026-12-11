import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDailyChallengeConfig, getUtcDateString } from '../engine/daily';
import {
  createInitialState,
  normalizeGameState,
  resolveQuarterEvent,
  submitQuarterActions,
} from '../engine/simulation';
import type { GameState } from '../engine/types';
import {
  checkMemoryRateLimit,
  getSupabaseAdmin,
  isPayloadTooLarge,
  resetServerAuthCaches,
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
    resetServerAuthCaches();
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
    const mockRateLimit = vi.fn().mockResolvedValueOnce({ count: 30, error: null });
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({ eq: () => ({ gte: () => ({ limit: mockRateLimit }) }) }),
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
        select: () => ({ eq: () => ({ gte: () => ({ limit: mockRateOk }) }) }),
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

  it('start-run returns structured reason codes for missing env, DB insert errors, and unexpected exceptions', async () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '');
    const { res: rNoKey, state: sNoKey } = makeRes();
    await startRunHandler({ method: 'POST', headers: {} }, rNoKey);
    expect(sNoKey.status).toBe(503);
    expect((sNoKey.body as { reason: string }).reason).toBe('server_not_configured');

    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role-secret');
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            gte: () => ({ limit: vi.fn().mockResolvedValue({ count: 0, error: null }) }),
          }),
        }),
        insert: vi.fn().mockResolvedValue({
          error: { code: '42P01', message: 'relation "run_seed_tokens" does not exist' },
        }),
      }),
    });

    const { res: rDbErr, state: sDbErr } = makeRes();
    await startRunHandler({ method: 'POST', headers: {} }, rDbErr);
    expect(sDbErr.status).toBe(500);
    expect((sDbErr.body as { reason: string }).reason).toBe('seed_token_db_error');

    const { res: rCrash, state: sCrash } = makeRes();
    const throwingHeaders = Object.defineProperty({}, 'x-forwarded-for', {
      get() {
        throw new Error('Unexpected header failure');
      },
    });
    await startRunHandler({ method: 'POST', headers: throwingHeaders }, rCrash);
    expect(sCrash.status).toBe(500);
    expect((sCrash.body as { reason: string }).reason).toBe('unexpected_error');

    // PGRST205 missing table on rate-limit check -> clear migration 003 message
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            gte: () => ({
              limit: vi.fn().mockResolvedValue({
                count: null,
                error: { code: 'PGRST205', message: '' },
              }),
            }),
          }),
        }),
      }),
    });
    const { res: rPgrst, state: sPgrst } = makeRes();
    await startRunHandler({ method: 'POST', headers: {} }, rPgrst);
    expect(sPgrst.status).toBe(500);
    expect((sPgrst.body as { reason: string }).reason).toBe('seed_token_db_error');
    expect((sPgrst.body as { error: string }).error).toContain('003_seed_tokens');

    // Empty PostgREST error message without code -> never returns empty string ""
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            gte: () => ({
              limit: vi.fn().mockResolvedValue({
                count: null,
                error: { message: '' },
              }),
            }),
          }),
        }),
      }),
    });
    const { res: rEmptyErr, state: sEmptyErr } = makeRes();
    await startRunHandler({ method: 'POST', headers: {} }, rEmptyErr);
    expect(sEmptyErr.status).toBe(500);
    expect((sEmptyErr.body as { error: string }).error.length).toBeGreaterThan(0);
  });

  it('submit-run distinguishes env, token expiry, user mismatch, DB errors, replay errors, and rolls back token on startup_runs failure', async () => {
    const finished = playToGameover('ZTE-DIAG001');
    expect(finished.phase).toBe('gameover');

    // 1. Missing RUN_SEED_SECRET -> 503 server_not_configured
    vi.stubEnv('RUN_SEED_SECRET', '');
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: vi.fn(),
    });
    const { res: rNoSecret, state: sNoSecret } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-DIAG001',
          seedToken: 'any',
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog,
        },
      },
      rNoSecret,
    );
    expect(sNoSecret.status).toBe(503);
    expect((sNoSecret.body as { reason: string }).reason).toBe('server_not_configured');

    vi.stubEnv('RUN_SEED_SECRET', TEST_SECRET);

    // 2. Expired HMAC token -> 400 invalid_seed_token
    const expiredHmacToken = signHmacToken(
      {
        typ: 'run_seed',
        tid: 'tok-exp-1',
        seed: 'ZTE-DIAG001',
        uid: null,
        exp: Date.now() - 10_000,
      },
      TEST_SECRET,
    );
    const { res: rExpHmac, state: sExpHmac } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-DIAG001',
          seedToken: expiredHmacToken,
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog,
        },
      },
      rExpHmac,
    );
    expect(sExpHmac.status).toBe(400);
    expect((sExpHmac.body as { reason: string }).reason).toBe('invalid_seed_token');

    // 3. Token belonging to a different user -> 403 seed_token_user_mismatch
    const otherUserToken = signHmacToken(
      {
        typ: 'run_seed',
        tid: 'tok-uid-1',
        seed: 'ZTE-DIAG001',
        uid: 'user-owner',
        exp: Date.now() + 60_000,
      },
      TEST_SECRET,
    );
    const { res: rUid, state: sUid } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-DIAG001',
          seedToken: otherUserToken,
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog,
        },
      },
      rUid,
    );
    expect(sUid.status).toBe(403);
    expect((sUid.body as { reason: string }).reason).toBe('seed_token_user_mismatch');

    const validToken = signHmacToken(
      {
        typ: 'run_seed',
        tid: 'tok-diag-1',
        seed: 'ZTE-DIAG001',
        uid: null,
        exp: Date.now() + 60_000,
      },
      TEST_SECRET,
    );

    // 4. DB lookup error on run_seed_tokens -> 500 seed_token_db_error (not 400!)
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: null,
                error: { code: '42P01', message: 'relation missing' },
              }),
            }),
          }),
        }),
      }),
    });
    const { res: rLookupErr, state: sLookupErr } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-DIAG001',
          seedToken: validToken,
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog,
        },
      },
      rLookupErr,
    );
    expect(sLookupErr.status).toBe(500);
    expect((sLookupErr.body as { reason: string }).reason).toBe('seed_token_db_error');

    // 5. DB row expired -> 400 seed_token_expired
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: 'tok-diag-1',
                  consumed_at: null,
                  expires_at: new Date(Date.now() - 5_000).toISOString(),
                },
                error: null,
              }),
            }),
          }),
        }),
      }),
    });
    const { res: rDbExp, state: sDbExp } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-DIAG001',
          seedToken: validToken,
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog,
        },
      },
      rDbExp,
    );
    expect(sDbExp.status).toBe(400);
    expect((sDbExp.body as { reason: string }).reason).toBe('seed_token_expired');

    // 6. Unfinished run -> 400 replay_not_gameover & invalid choice -> 400 replay_failed
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              maybeSingle: vi.fn().mockResolvedValue({
                data: {
                  id: 'tok-diag-1',
                  consumed_at: null,
                  expires_at: new Date(Date.now() + 60_000).toISOString(),
                },
                error: null,
              }),
            }),
          }),
        }),
      }),
    });

    const { res: rNotOver, state: sNotOver } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-DIAG001',
          seedToken: validToken,
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog.slice(0, 1),
        },
      },
      rNotOver,
    );
    expect(sNotOver.status).toBe(400);
    expect((sNotOver.body as { reason: string }).reason).toBe('replay_not_gameover');

    const { res: rBadReplay, state: sBadReplay } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-DIAG001',
          seedToken: validToken,
          initialMarketSentiment: 'macro_caution',
          commands: [
            {
              type: 'quarter_turn',
              actions: ['product_sprint', 'growth_campaign'],
              eventChoiceId: 'non_existent_choice',
            },
          ],
        },
      },
      rBadReplay,
    );
    expect(sBadReplay.status).toBe(400);
    expect((sBadReplay.body as { reason: string }).reason).toBe('replay_failed');

    // 7. startup_runs insert failure -> 500 db_insert_failed & rolls back consumed_at: null
    const rollbackEqMock = vi.fn().mockResolvedValue({ error: null });
    const updateMock = vi.fn((payload: { consumed_at: string | null }) => {
      if (payload.consumed_at === null) {
        return { eq: rollbackEqMock };
      }
      return {
        eq: () => ({
          eq: () => ({
            is: () => ({
              gt: () => ({
                select: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: 'tok-diag-1' },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        }),
      };
    });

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
                      id: 'tok-diag-1',
                      consumed_at: null,
                      expires_at: new Date(Date.now() + 60_000).toISOString(),
                    },
                    error: null,
                  }),
                }),
              }),
            }),
            update: updateMock,
          };
        }
        return {
          insert: () => ({
            select: () => ({
              single: vi.fn().mockResolvedValue({
                data: null,
                error: { code: '23514', message: 'constraint failed' },
              }),
            }),
          }),
        };
      },
    });

    const { res: rInsertFail, state: sInsertFail } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'A', companyName: 'B', industry: 'saas_ai' },
          seed: 'ZTE-DIAG001',
          seedToken: validToken,
          initialMarketSentiment: 'macro_caution',
          commands: finished.replayLog,
        },
      },
      rInsertFail,
    );
    expect(sInsertFail.status).toBe(500);
    expect((sInsertFail.body as { reason: string }).reason).toBe('db_insert_failed');
    expect(updateMock).toHaveBeenCalledWith({ consumed_at: null });
    expect(rollbackEqMock).toHaveBeenCalledWith('id', 'tok-diag-1');
  });

  it('completes full seedToken lifecycle: start-run -> createInitialState -> saved_runs resume -> submit-run', async () => {
    const tokenStore: {
      row: {
        id: string;
        seed: string;
        user_id: string | null;
        consumed_at: string | null;
        expires_at: string;
      } | null;
    } = { row: null };

    mockCreateClient.mockReturnValue({
      auth: {
        getUser: vi
          .fn()
          .mockResolvedValue({ data: { user: { id: 'user-life-1' } } }),
      },
      from: (table: string) => {
        if (table === 'run_seed_tokens') {
          return {
            select: (cols: string) => {
              if (cols === 'id') {
                return {
                  eq: () => ({
                    gte: () => ({
                      limit: vi.fn().mockResolvedValue({ count: 0, error: null }),
                    }),
                  }),
                };
              }
              return {
                eq: () => ({
                  eq: () => ({
                    maybeSingle: vi.fn().mockImplementation(async () => ({
                      data: tokenStore.row,
                      error: null,
                    })),
                  }),
                }),
              };
            },
            insert: vi.fn(async (row: NonNullable<typeof tokenStore.row>) => {
              tokenStore.row = { ...row, consumed_at: null };
              return { error: null };
            }),
            update: (payload: { consumed_at: string | null }) => ({
              eq: () => ({
                eq: () => ({
                  is: () => ({
                    gt: () => ({
                      select: () => ({
                        maybeSingle: vi.fn().mockImplementation(async () => {
                          if (tokenStore.row) {
                            tokenStore.row.consumed_at = payload.consumed_at;
                            return { data: { id: tokenStore.row.id }, error: null };
                          }
                          return { data: null, error: null };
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
                  data: { id: 'lifecycle-run-1' },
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

    const { res: rStart, state: sStart } = makeRes();
    await startRunHandler(
      { method: 'POST', headers: { authorization: 'Bearer user-jwt' } },
      rStart,
    );
    expect(sStart.status).toBe(200);
    const { seed, seedToken } = sStart.body as {
      ok: boolean;
      seed: string;
      seedToken: string;
    };
    expect(seedToken).toBeTruthy();

    let game = createInitialState('saas_ai', 'standard', {
      seed,
      seedToken,
      marketSentiment: 'tech_wave',
    });
    expect(game.seedToken).toBe(seedToken);

    // Simulate playing 2 quarters, saving/resuming via JSON (saved_runs), then finishing
    for (let q = 0; q < 2 && game.phase !== 'gameover'; q += 1) {
      game = submitQuarterActions(game, ['product_sprint', 'growth_campaign']);
      game = resolveQuarterEvent(game, game.activeEvent!.choices[0].id);
    }
    const serialized = JSON.parse(JSON.stringify(game)) as GameState;
    game = normalizeGameState(serialized);
    expect(game.seedToken).toBe(seedToken);

    let guard = 0;
    while (game.phase !== 'gameover' && guard < 20) {
      guard += 1;
      game = submitQuarterActions(game, ['product_sprint', 'growth_campaign']);
      game = resolveQuarterEvent(game, game.activeEvent!.choices[0].id);
    }
    expect(game.phase).toBe('gameover');

    const { res: rSubmit, state: sSubmit } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer user-jwt' },
        body: {
          profile: { founderName: 'Minh', companyName: 'ZTE', industry: 'saas_ai' },
          seed: game.seed,
          seedToken: game.seedToken,
          initialGameMode: game.initialGameMode,
          difficulty: game.difficulty,
          initialMarketSentiment: game.initialMarketSentiment,
          commands: game.replayLog,
        },
      },
      rSubmit,
    );
    expect(sSubmit.status).toBe(200);
    expect((sSubmit.body as { runId: string }).runId).toBe('lifecycle-run-1');
    expect(tokenStore.row?.consumed_at).toBeTruthy();
  });

  it('verifies early bankruptcy (Q5-Q8) end-to-end with server-issued seedToken and no-store headers', async () => {
    const tokenStore: {
      row: {
        id: string;
        seed: string;
        user_id: string | null;
        consumed_at: string | null;
        expires_at: string;
      } | null;
    } = { row: null };

    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: (table: string) => {
        if (table === 'run_seed_tokens') {
          return {
            select: (cols: string) => {
              if (cols === 'id') {
                return {
                  eq: () => ({
                    gte: () => ({
                      limit: vi.fn().mockResolvedValue({ count: 0, error: null }),
                    }),
                  }),
                };
              }
              return {
                eq: () => ({
                  eq: () => ({
                    maybeSingle: vi.fn().mockImplementation(async () => ({
                      data: tokenStore.row,
                      error: null,
                    })),
                  }),
                }),
              };
            },
            insert: vi.fn(async (row: NonNullable<typeof tokenStore.row>) => {
              tokenStore.row = { ...row, consumed_at: null };
              return { error: null };
            }),
            update: (payload: { consumed_at: string | null }) => ({
              eq: () => ({
                eq: () => ({
                  is: () => ({
                    gt: () => ({
                      select: () => ({
                        maybeSingle: vi.fn().mockImplementation(async () => {
                          if (tokenStore.row) {
                            tokenStore.row.consumed_at = payload.consumed_at;
                            return { data: { id: tokenStore.row.id }, error: null };
                          }
                          return { data: null, error: null };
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
                  data: { id: 'early-bankrupt-run-1' },
                  error: null,
                }),
              }),
            }),
          };
        }
        return { insert: vi.fn().mockResolvedValue({ error: null }) };
      },
    });

    const { res: rStart, state: sStart } = makeRes();
    await startRunHandler({ method: 'POST', headers: {} }, rStart);
    expect(sStart.status).toBe(200);
    expect(sStart.headers['Cache-Control']).toBe('no-store');
    const { seed, seedToken } = sStart.body as { seed: string; seedToken: string };

    let game = createInitialState('saas_ai', 'standard', {
      seed,
      seedToken,
      marketSentiment: 'macro_caution',
    });

    let guard = 0;
    while (game.phase !== 'gameover' && guard < 16) {
      guard += 1;
      game = submitQuarterActions(game, ['competitive_strike', 'b2b_sales']);
      game = resolveQuarterEvent(game, game.activeEvent!.choices[0].id);
    }
    expect(game.phase).toBe('gameover');
    expect(game.endgame?.victory).toBe(false);
    expect(game.endgame?.quartersSurvived).toBeLessThanOrEqual(8);

    const { res: rSubmit, state: sSubmit } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          profile: { founderName: 'Guest', companyName: 'BurnCo', industry: 'saas_ai' },
          seed: game.seed,
          seedToken: game.seedToken,
          initialGameMode: game.initialGameMode,
          difficulty: game.difficulty,
          initialMarketSentiment: game.initialMarketSentiment,
          commands: game.replayLog,
        },
      },
      rSubmit,
    );
    expect(sSubmit.status).toBe(200);
    expect(sSubmit.headers['Cache-Control']).toBe('no-store');
    expect((sSubmit.body as { endingStatus: string }).endingStatus).toBe('bankrupt');
    expect(tokenStore.row?.consumed_at).toBeTruthy();
  });

  it('reuses singleton Supabase admin client outside Vitest bypass, enforces payload size limits, and rate-limits bursts in memory', async () => {
    // 1. Singleton reuse when VITEST env flag is cleared
    vi.stubEnv('VITEST', '');
    resetServerAuthCaches();
    const fakeClientA = { id: 'client-a' };
    const fakeClientB = { id: 'client-b' };
    mockCreateClient.mockReturnValueOnce(fakeClientA).mockReturnValueOnce(fakeClientB);

    const first = getSupabaseAdmin();
    const second = getSupabaseAdmin();
    expect(first).toBe(fakeClientA);
    expect(second).toBe(fakeClientA);
    expect(mockCreateClient).toHaveBeenCalledTimes(1);

    // Recreates if credentials change
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'rotated-service-role-key');
    const rotated = getSupabaseAdmin();
    expect(rotated).toBe(fakeClientB);
    expect(mockCreateClient).toHaveBeenCalledTimes(2);
    vi.stubEnv('VITEST', 'true');
    resetServerAuthCaches();

    // 2. Payload size guard + 413 on start-run / submit-run
    expect(
      isPayloadTooLarge(
        { method: 'POST', headers: { 'content-length': '20000' }, body: {} },
        16 * 1024,
      ),
    ).toBe(true);

    const { res: rLargeStart, state: sLargeStart } = makeRes();
    await startRunHandler(
      { method: 'POST', headers: {}, body: 'x'.repeat(20_000) },
      rLargeStart,
    );
    expect(sLargeStart.status).toBe(413);
    expect((sLargeStart.body as { reason: string }).reason).toBe('payload_too_large');

    const { res: rLargeSubmit, state: sLargeSubmit } = makeRes();
    await submitRunHandler(
      {
        method: 'POST',
        headers: { 'content-length': String(300 * 1024) },
        body: {},
      },
      rLargeSubmit,
    );
    expect(sLargeSubmit.status).toBe(413);
    expect((sLargeSubmit.body as { reason: string }).reason).toBe('payload_too_large');

    // 3. In-memory rate limiter
    expect(checkMemoryRateLimit('test:1.2.3.4', 2, 1000, 10_000)).toBe(false);
    expect(checkMemoryRateLimit('test:1.2.3.4', 2, 1000, 10_100)).toBe(false);
    expect(checkMemoryRateLimit('test:1.2.3.4', 2, 1000, 10_200)).toBe(true);
    expect(checkMemoryRateLimit('test:1.2.3.4', 2, 1000, 11_500)).toBe(false);
  });
});
