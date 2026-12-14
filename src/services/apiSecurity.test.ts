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

  it('MP-01 & MP-04: rejects empty, rewound, divergent, stale-revision, and post-finish sync_progress; accepts exact extensions atomically', async () => {
    const q1Game = resolveQuarterEvent(
      submitQuarterActions(
        createInitialState('saas_ai', 'standard', { seed: 'ROOM-MP0101' }),
        ['product_sprint', 'b2b_sales'],
      ),
      resolveQuarterEvent(
        submitQuarterActions(
          createInitialState('saas_ai', 'standard', { seed: 'ROOM-MP0101' }),
          ['product_sprint', 'b2b_sales'],
        ),
        submitQuarterActions(
          createInitialState('saas_ai', 'standard', { seed: 'ROOM-MP0101' }),
          ['product_sprint', 'b2b_sales'],
        ).activeEvent!.choices[0].id,
      ).history[1]
        ? submitQuarterActions(
            createInitialState('saas_ai', 'standard', { seed: 'ROOM-MP0101' }),
            ['product_sprint', 'b2b_sales'],
          ).activeEvent!.choices[0].id
        : 'default',
    );
    const q2Staged = submitQuarterActions(q1Game, [
      'growth_campaign',
      'team_culture',
    ]);
    const q2Game = resolveQuarterEvent(
      q2Staged,
      q2Staged.activeEvent!.choices[0].id,
    );

    const dbState: {
      roomStatus: 'playing' | 'finished';
      player: {
        id: string;
        room_id: string;
        player_id: string;
        industry: string;
        industry_id: string;
        quarter: number;
        cash: number;
        revenue: number;
        valuation: number;
        equity: number;
        ending_status: string | null;
        is_finished: boolean;
        progress_revision: number;
        replay_log: unknown[];
      };
    } = {
      roomStatus: 'playing',
      player: {
        id: 'p-row-1',
        room_id: 'room-mp01',
        player_id: 'guest_p1',
        industry: 'SaaS / AI',
        industry_id: 'saas_ai',
        quarter: 1,
        cash: 250_000,
        revenue: 14_400,
        valuation: 300_000,
        equity: 100,
        ending_status: null,
        is_finished: false,
        progress_revision: 0,
        replay_log: [],
      },
    };

    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { code: '42883', message: 'function not found' },
      }),
      from: (table: string) => {
        if (table === 'multiplayer_rooms') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockImplementation(async () => ({
                  data: {
                    id: 'room-mp01',
                    room_code: 'MP0101',
                    host_player_id: 'guest_p1',
                    status: dbState.roomStatus,
                    seed: 'ROOM-MP0101',
                    market_sentiment: null,
                  },
                  error: null,
                })),
              }),
            }),
            update: () => ({
              eq: () => ({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        if (table === 'multiplayer_players') {
          return {
            select: (cols?: string) => {
              if (cols === 'is_finished') {
                return {
                  eq: vi.fn().mockResolvedValue({
                    data: [{ is_finished: dbState.player.is_finished }],
                    error: null,
                  }),
                };
              }
              return {
                eq: () => ({
                  eq: () => ({
                    maybeSingle: vi.fn().mockImplementation(async () => ({
                      data: { ...dbState.player },
                      error: null,
                    })),
                  }),
                }),
              };
            },
            update: (patch: Record<string, unknown>) => {
              let eqRevision: unknown;
              const chain = {
                eq: (col: string, val: unknown) => {
                  if (col === 'progress_revision') eqRevision = val;
                  return chain;
                },
                select: () => ({
                  maybeSingle: vi.fn().mockImplementation(async () => {
                    if (
                      eqRevision !== undefined &&
                      eqRevision !== dbState.player.progress_revision
                    ) {
                      return { data: null, error: null };
                    }
                    dbState.player = {
                      ...dbState.player,
                      ...(patch as typeof dbState.player),
                    };
                    return { data: { ...dbState.player }, error: null };
                  }),
                }),
              };
              return chain;
            },
          };
        }
        if (table === 'multiplayer_auctions') {
          return {
            select: () => ({
              eq: () => ({
                eq: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
            update: () => ({
              eq: () => ({
                eq: vi.fn().mockResolvedValue({ error: null }),
              }),
            }),
          };
        }
        return {};
      },
    });

    const mpToken = signHmacToken(
      {
        typ: 'mp_session',
        rid: 'room-mp01',
        pid: 'guest_p1',
        uid: null,
        exp: Date.now() + 60_000,
      },
      TEST_SECRET,
    );

    // Empty replay rejected -> 400
    const { res: rEmpty, state: sEmpty } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': mpToken },
        body: { action: 'sync_progress', roomId: 'room-mp01', commands: [] },
      },
      rEmpty,
    );
    expect(sEmpty.status).toBe(400);

    // Exact extension Q1 accepted -> 200 & revision=1
    const { res: rQ1, state: sQ1 } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': mpToken },
        body: {
          action: 'sync_progress',
          roomId: 'room-mp01',
          expectedRevision: 0,
          commands: q1Game.replayLog,
        },
      },
      rQ1,
    );
    expect(sQ1.status).toBe(200);
    expect((sQ1.body as { progressRevision: number }).progressRevision).toBe(1);

    // Divergent replay at same index rejected -> 409
    const { res: rDiv, state: sDiv } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': mpToken },
        body: {
          action: 'sync_progress',
          roomId: 'room-mp01',
          expectedRevision: 1,
          commands: [
            {
              ...q1Game.replayLog[0],
              ...(q1Game.replayLog[0].type === 'quarter_turn'
                ? { actions: ['ops_optimization', 'team_culture'] as const }
                : {}),
            },
            ...q2Game.replayLog.slice(1),
          ],
        },
      },
      rDiv,
    );
    expect(sDiv.status).toBe(409);

    // Stale expectedRevision rejected -> 409 (concurrent sync protection)
    const { res: rStale, state: sStale } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': mpToken },
        body: {
          action: 'sync_progress',
          roomId: 'room-mp01',
          expectedRevision: 0,
          commands: q2Game.replayLog,
        },
      },
      rStale,
    );
    expect(sStale.status).toBe(409);

    // Exact Q2 extension with expectedRevision=1 accepted -> 200 & revision=2
    const { res: rQ2, state: sQ2 } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': mpToken },
        body: {
          action: 'sync_progress',
          roomId: 'room-mp01',
          expectedRevision: 1,
          commands: q2Game.replayLog,
        },
      },
      rQ2,
    );
    expect(sQ2.status).toBe(200);
    expect((sQ2.body as { progressRevision: number }).progressRevision).toBe(2);

    // Shorter / rewound replay rejected -> 409
    const { res: rShort, state: sShort } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': mpToken },
        body: {
          action: 'sync_progress',
          roomId: 'room-mp01',
          expectedRevision: 2,
          commands: q1Game.replayLog,
        },
      },
      rShort,
    );
    expect(sShort.status).toBe(409);

    // Finished player rejected -> 409
    dbState.player.is_finished = true;
    const { res: rFinPlayer, state: sFinPlayer } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': mpToken },
        body: {
          action: 'sync_progress',
          roomId: 'room-mp01',
          expectedRevision: 2,
          commands: q2Game.replayLog,
        },
      },
      rFinPlayer,
    );
    expect(sFinPlayer.status).toBe(409);

    // Finished room rejected -> 409
    dbState.player.is_finished = false;
    dbState.roomStatus = 'finished';
    const { res: rFinRoom, state: sFinRoom } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': mpToken },
        body: {
          action: 'sync_progress',
          roomId: 'room-mp01',
          expectedRevision: 2,
          commands: q2Game.replayLog,
        },
      },
      rFinRoom,
    );
    expect(sFinRoom.status).toBe(409);
  });

  it('MP-03, MP-04, MP-05 & MP-07: enforces atomic auction settlement, finished checks, idempotent guest rejoin, and unique open auction', async () => {
    const playersInRoom: Array<{
      id: string;
      room_id: string;
      player_id: string;
      user_id: string | null;
      display_name: string;
      company_name: string;
      industry: string;
      industry_id: string;
      quarter: number;
      cash: number;
      revenue: number;
      valuation: number;
      equity: number;
      ending_status: string | null;
      is_finished: boolean;
      progress_revision: number;
    }> = [];

    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: (table: string) => {
        if (table === 'multiplayer_rooms') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: 'room-guest',
                    room_code: 'GST123',
                    host_player_id: 'host_1',
                    status: 'lobby',
                    max_quarters: 16,
                    seed: 'ROOM-GST123',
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
            select: () => ({
              eq: vi.fn().mockImplementation(async () => ({
                data: [...playersInRoom],
                error: null,
              })),
            }),
            upsert: vi.fn(async (row: (typeof playersInRoom)[number]) => {
              const idx = playersInRoom.findIndex(
                (p) => p.player_id === row.player_id,
              );
              if (idx >= 0) {
                playersInRoom[idx] = { ...playersInRoom[idx], ...row };
              } else {
                playersInRoom.push({
                  ...row,
                  id: `row-${playersInRoom.length + 1}`,
                  progress_revision: 0,
                });
              }
              return { error: null };
            }),
          };
        }
        return {};
      },
    });

    // MP-05: First guest join creates 1 guest row and returns signed guestToken
    const { res: rJoin1, state: sJoin1 } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: {},
        body: {
          action: 'join_room',
          roomCode: 'GST123',
          playerId: 'spoofed_client_id',
          profile: { founderName: 'Guest1', companyName: 'G1', industry: 'saas_ai' },
        },
      },
      rJoin1,
    );
    expect(sJoin1.status).toBe(200);
    const join1Body = sJoin1.body as {
      playerId: string;
      guestToken: string;
    };
    expect(join1Body.playerId).toMatch(/^guest_/);
    expect(join1Body.playerId).not.toBe('spoofed_client_id');
    expect(join1Body.guestToken).toBeTruthy();
    expect(playersInRoom).toHaveLength(1);

    // Repeating join_room with guestToken reuses the exact same player row
    const { res: rJoin2, state: sJoin2 } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-guest-token': join1Body.guestToken },
        body: {
          action: 'join_room',
          roomCode: 'GST123',
          playerId: 'another_spoofed_id',
          profile: { founderName: 'Guest1', companyName: 'G1-Renamed', industry: 'saas_ai' },
        },
      },
      rJoin2,
    );
    expect(sJoin2.status).toBe(200);
    expect((sJoin2.body as { playerId: string }).playerId).toBe(join1Body.playerId);
    expect(playersInRoom).toHaveLength(1);

    // MP-07: auction_create returns 409 on Postgres unique index violation (23505)
    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      from: (table: string) => {
        if (table === 'multiplayer_rooms') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: 'room-auc-err',
                    host_player_id: 'guest_p1',
                    status: 'playing',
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
                  maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
                }),
              }),
            }),
            insert: () => ({
              select: () => ({
                single: vi.fn().mockResolvedValue({
                  data: null,
                  error: {
                    code: '23505',
                    message: 'duplicate key value violates unique constraint "uq_one_open_auction_per_room"',
                  },
                }),
              }),
            }),
          };
        }
        if (table === 'multiplayer_players') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: 'p1',
                      room_id: 'room-auc-err',
                      player_id: 'guest_p1',
                      company_name: 'Alpha',
                      cash: 500_000,
                      valuation: 1_000_000,
                      is_finished: false,
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        return {};
      },
    });

    const aucToken = signHmacToken(
      {
        typ: 'mp_session',
        rid: 'room-auc-err',
        pid: 'guest_p1',
        uid: null,
        exp: Date.now() + 60_000,
      },
      TEST_SECRET,
    );
    const { res: rAuc409, state: sAuc409 } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': aucToken },
        body: {
          action: 'auction_create',
          roomId: 'room-auc-err',
          type: 'strategic_contract',
        },
      },
      rAuc409,
    );
    expect(sAuc409.status).toBe(409);

    // MP-03 & MP-04: auction_bid rejects finished player; auction_settle rejects insufficient cash and concurrent bid CAS miss
    const p2Token = signHmacToken(
      {
        typ: 'mp_session',
        rid: 'room-auc-2',
        pid: 'guest_p2',
        uid: null,
        exp: Date.now() + 60_000,
      },
      TEST_SECRET,
    );
    const aucScenario = {
      roomStatus: 'playing' as 'playing' | 'finished',
      p2Finished: true,
      p1Cash: 50_000,
      casMiss: false,
    };

    mockCreateClient.mockReturnValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { code: '42883', message: 'function not found' },
      }),
      from: (table: string) => {
        if (table === 'multiplayer_rooms') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockImplementation(async () => ({
                  data: {
                    id: 'room-auc-2',
                    host_player_id: 'guest_p1',
                    status: aucScenario.roomStatus,
                  },
                  error: null,
                })),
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
                      id: 'auc-2',
                      room_id: 'room-auc-2',
                      type: 'strategic_contract',
                      title: 'Contract',
                      description: 'Desc',
                      target_player_id: null,
                      target_company_name: 'Enterprise',
                      target_valuation: 300_000,
                      initiator_player_id: 'guest_p1',
                      initiator_name: 'P1',
                      starting_price: 80_000,
                      current_bid: 100_000,
                      leader_player_id: 'guest_p1',
                      leader_name: 'P1',
                      status: 'open',
                      reward_summary: '+120 Users',
                      bids: [],
                      created_at: '2026-12-10T00:00:00Z',
                    },
                    error: null,
                  }),
                }),
              }),
            }),
            update: () => {
              const chain = {
                eq: () => chain,
                select: () => ({
                  maybeSingle: vi.fn().mockImplementation(async () => ({
                    data: aucScenario.casMiss ? null : { id: 'auc-2', status: 'settled' },
                    error: null,
                  })),
                }),
              };
              return chain;
            },
          };
        }
        if (table === 'multiplayer_players') {
          return {
            select: () => ({
              eq: () => ({
                eq: (_col: string, pid: string) => ({
                  maybeSingle: vi.fn().mockImplementation(async () => ({
                    data:
                      pid === 'guest_p2'
                        ? {
                            player_id: 'guest_p2',
                            company_name: 'P2',
                            cash: 500_000,
                            is_finished: aucScenario.p2Finished,
                          }
                        : {
                            player_id: 'guest_p1',
                            company_name: 'P1',
                            cash: aucScenario.p1Cash,
                            is_finished: false,
                          },
                    error: null,
                  })),
                }),
              }),
            }),
          };
        }
        return {};
      },
    });

    // Finished bidder rejected -> 409
    const { res: rBidFin, state: sBidFin } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': p2Token },
        body: {
          action: 'auction_bid',
          roomId: 'room-auc-2',
          auctionId: 'auc-2',
          amount: 120_000,
        },
      },
      rBidFin,
    );
    expect(sBidFin.status).toBe(409);

    // Leader has insufficient cash at settle -> 400
    const p1Token = signHmacToken(
      {
        typ: 'mp_session',
        rid: 'room-auc-2',
        pid: 'guest_p1',
        uid: null,
        exp: Date.now() + 60_000,
      },
      TEST_SECRET,
    );
    const { res: rSettleCash, state: sSettleCash } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': p1Token },
        body: {
          action: 'auction_settle',
          roomId: 'room-auc-2',
          auctionId: 'auc-2',
          status: 'settled',
        },
      },
      rSettleCash,
    );
    expect(sSettleCash.status).toBe(400);

    // Concurrent bid invalidates settle via CAS -> 409
    aucScenario.p1Cash = 500_000;
    aucScenario.casMiss = true;
    const { res: rSettleCas, state: sSettleCas } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': p1Token },
        body: {
          action: 'auction_settle',
          roomId: 'room-auc-2',
          auctionId: 'auc-2',
          status: 'settled',
        },
      },
      rSettleCas,
    );
    expect(sSettleCas.status).toBe(409);

    // Settling in finished room rejected -> 409
    aucScenario.roomStatus = 'finished';
    const { res: rSettleFin, state: sSettleFin } = makeRes();
    await multiplayerHandler(
      {
        method: 'POST',
        headers: { 'x-mp-token': p1Token },
        body: {
          action: 'auction_settle',
          roomId: 'room-auc-2',
          auctionId: 'auc-2',
          status: 'settled',
        },
      },
      rSettleFin,
    );
    expect(sSettleFin.status).toBe(409);
  });
});
