import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../engine/simulation';
import type { EndgameReport, GameState } from '../engine/types';

const mockLimit = vi.fn();
const mockOrder2 = vi.fn(() => ({ limit: mockLimit }));
const mockOrder1 = vi.fn(() => ({ order: mockOrder2, limit: mockLimit }));
const mockEq = vi.fn(() => ({ order: mockOrder1 }));
const mockSelect = vi.fn(() => ({ order: mockOrder1, eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));
const mockRpc = vi.fn();
const mockGetSession = vi.fn();

const mockSupabaseState = {
  isSupabaseConfigured: true,
  supabase: {
    rpc: mockRpc,
    from: mockFrom,
    auth: { getSession: mockGetSession },
  },
};

vi.mock('./supabase', () => ({
  get isSupabaseConfigured() {
    return mockSupabaseState.isSupabaseConfigured;
  },
  get supabase() {
    return mockSupabaseState.supabase;
  },
}));

import {
  fetchLeaderboard,
  fetchRunQuarterlyLogs,
  fetchUserRuns,
  mapEndingStatus,
  requestServerRunSeed,
  saveCompletedRun,
  type RunProfile,
} from './telemetry';

const sampleProfile: RunProfile = {
  founderName: '  Minh Nguyen  ',
  companyName: '  NovaFlow AI  ',
  industry: 'saas_ai',
};

function makeCompletedGame(overrides: Partial<GameState> = {}): GameState {
  return {
    ...createInitialState('saas_ai', 'standard', {
      seed: 'ZTE-SERVERSEED1',
      seedToken: 'signed.token',
    }),
    phase: 'gameover',
    equity: 73,
    replayLog: [
      {
        type: 'quarter_turn',
        actions: ['product_sprint', 'growth_campaign'],
        eventChoiceId: 'c1',
      },
    ],
    endgame: {
      victory: true,
      exitTier: 'ipo',
      exitTitle: 'IPO',
      exitSummary: 'IPO',
      valuation: 24_500_000,
      founderPayout: 17_885_000,
      finalRevenue: 620_000,
      annualizedRevenue: 2_480_000,
      revenueGrowthMultiple: 43.1,
      quartersSurvived: 16,
    },
    ...overrides,
  };
}

describe('Supabase telemetry service (Server-Verified Only)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseState.isSupabaseConfigured = true;
    mockSupabaseState.supabase = {
      rpc: mockRpc,
      from: mockFrom,
      auth: { getSession: mockGetSession },
    };
    mockGetSession.mockResolvedValue({ data: { session: null } });
  });

  it('maps all 5 endgame outcomes to SQL ending_status values', () => {
    const base: EndgameReport = {
      victory: false,
      valuation: 0,
      founderPayout: 0,
      finalRevenue: 10_000,
      annualizedRevenue: 40_000,
      revenueGrowthMultiple: 1,
      quartersSurvived: 4,
    };

    expect(mapEndingStatus({ ...base, failureReason: 'bankruptcy' })).toBe('bankrupt');
    expect(mapEndingStatus({ ...base, failureReason: 'burnout' })).toBe('burnout');
    expect(mapEndingStatus({ ...base, victory: true, exitTier: 'sme' })).toBe('sme');
    expect(mapEndingStatus({ ...base, victory: true, exitTier: 'acquisition' })).toBe('acquired');
    expect(mapEndingStatus({ ...base, victory: true, exitTier: 'ipo' })).toBe('ipo');
  });

  it('requestServerRunSeed requests /api/start-run and handles 429 rate limits', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          seed: 'ZTE-ABC123',
          seedToken: 'tok.sig',
          expiresAt: '2026-12-17T00:00:00Z',
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        json: async () => ({
          ok: false,
          reason: 'rate_limited',
          error: 'Quá nhanh',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    mockGetSession.mockResolvedValueOnce({
      data: { session: { access_token: 'jwt-123' } },
    });
    const okRes = await requestServerRunSeed();
    expect(okRes).toEqual({
      ok: true,
      seed: 'ZTE-ABC123',
      seedToken: 'tok.sig',
      expiresAt: '2026-12-17T00:00:00Z',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/start-run',
      expect.objectContaining({
        method: 'POST',
        body: '{}',
        cache: 'no-store',
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-123' }),
      }),
    );

    const limitedRes = await requestServerRunSeed();
    expect(limitedRes).toEqual({
      ok: false,
      reason: 'rate_limited',
      message: 'Quá nhanh',
    });
  });

  it('requestServerRunSeed retries once on transient 500 and does not retry on 503 server_not_configured', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({ ok: false, error: 'Cold start error' }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          seed: 'ZTE-RETRY1',
          seedToken: 'retry.sig',
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({
          ok: false,
          reason: 'server_not_configured',
          error: 'Missing env',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const retried = await requestServerRunSeed();
    expect(retried).toEqual({
      ok: true,
      seed: 'ZTE-RETRY1',
      seedToken: 'retry.sig',
      expiresAt: undefined,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const notConfigured = await requestServerRunSeed();
    expect(notConfigured).toEqual({
      ok: false,
      reason: 'not_configured',
      message: 'Missing env',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('requestServerRunSeed falls back to guest when getSession throws and flags invalid 200 SPA fallback responses', async () => {
    mockGetSession.mockRejectedValueOnce(new Error('IndexedDB locked'));
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => {
          throw new Error('Unexpected token < in JSON');
        },
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          seed: 'ZTE-GUEST-OK',
          seedToken: 'guest.sig',
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const spaFallbackRes = await requestServerRunSeed();
    expect(spaFallbackRes.ok).toBe(false);
    if (!spaFallbackRes.ok) {
      expect(spaFallbackRes.reason).toBe('error');
      expect(spaFallbackRes.message).toContain('HTTP 200');
    }

    const guestOkRes = await requestServerRunSeed();
    expect(guestOkRes).toEqual({
      ok: true,
      seed: 'ZTE-GUEST-OK',
      seedToken: 'guest.sig',
      expiresAt: undefined,
    });

    // Empty error string from 500 JSON (e.g., old HEAD rate-limit error) must not be swallowed
    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({
          ok: false,
          reason: 'seed_token_db_error',
          error: '',
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({
          ok: false,
          reason: 'seed_token_db_error',
          error: '',
        }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => ({
          ok: false,
          reason: 'seed_token_db_error',
          error: '',
        }),
      });
    const emptyErrRes = await requestServerRunSeed();
    expect(emptyErrRes.ok).toBe(false);
    if (!emptyErrRes.ok) {
      expect(emptyErrRes.message).toContain('HTTP 500');
      expect(emptyErrRes.message).toContain('seed_token_db_error');
    }
  });

  it('saveCompletedRun returns missing_seed_token without fetching for unsigned normal runs, but still submits Daily Challenge', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, runId: 'daily-run-uuid' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const unsignedNormal = makeCompletedGame({ seedToken: null });
    const unsignedRes = await saveCompletedRun(sampleProfile, unsignedNormal, {});
    expect(unsignedRes.ok).toBe(false);
    if (!unsignedRes.ok) {
      expect(unsignedRes.reason).toBe('missing_seed_token');
    }
    expect(fetchMock).not.toHaveBeenCalled();

    const dailyRun = makeCompletedGame({
      seedToken: null,
      challengeDate: '2026-12-11',
    });
    const dailyRes = await saveCompletedRun(
      { ...sampleProfile, challengeDate: '2026-12-11' },
      dailyRun,
      {},
    );
    expect(dailyRes).toEqual({ ok: true, runId: 'daily-run-uuid' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('saveCompletedRun posts to /api/submit-run with seedToken and NEVER calls client RPC fallback', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, runId: 'verified-run-uuid' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const finished = makeCompletedGame();
    const res = await saveCompletedRun(sampleProfile, finished, { 1: 4000 }, null);
    expect(res).toEqual({ ok: true, runId: 'verified-run-uuid' });
    expect(mockRpc).not.toHaveBeenCalled();

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const parsedBody = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(parsedBody.seed).toBe('ZTE-SERVERSEED1');
    expect(parsedBody.seedToken).toBe('signed.token');
  });

  it('saveCompletedRun rejects multiplayer runs, missing replayLog, and server/network errors without RPC fallback', async () => {
    const mpGame = makeCompletedGame({ hasMultiplayerInteraction: true });
    expect(await saveCompletedRun(sampleProfile, mpGame, {})).toMatchObject({
      ok: false,
      reason: 'invalid_state',
    });

    const noReplay = makeCompletedGame({ replayLog: [] });
    expect(await saveCompletedRun(sampleProfile, noReplay, {})).toMatchObject({
      ok: false,
      reason: 'invalid_state',
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({ ok: false, error: 'Seed không hợp lệ' }),
      })
      .mockRejectedValueOnce(new Error('Network offline'));
    vi.stubGlobal('fetch', fetchMock);

    const finished = makeCompletedGame();
    expect(await saveCompletedRun(sampleProfile, finished, {})).toEqual({
      ok: false,
      reason: 'error',
      message: 'Seed không hợp lệ',
    });
    expect(await saveCompletedRun(sampleProfile, finished, {})).toEqual({
      ok: false,
      reason: 'error',
      message: 'Network offline',
    });

    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: async () => {
          throw new Error('Not JSON');
        },
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        json: async () => ({
          ok: false,
          reason: 'seed_token_expired',
          error: 'Seed của ván chơi này đã hết hạn.',
        }),
      });

    expect(await saveCompletedRun(sampleProfile, finished, {})).toEqual({
      ok: false,
      reason: 'error',
      message:
        'Xác thực ván chơi trên server thất bại (HTTP 500). Ván chơi chưa được ghi lên Bảng xếp hạng.',
    });
    expect(await saveCompletedRun(sampleProfile, finished, {})).toEqual({
      ok: false,
      reason: 'error',
      message: 'Seed của ván chơi này đã hết hạn. (seed_token_expired)',
    });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('saveCompletedRun returns not_configured when Supabase is unconfigured', async () => {
    mockSupabaseState.isSupabaseConfigured = false;
    mockSupabaseState.supabase = null as unknown as typeof mockSupabaseState.supabase;
    expect(
      await saveCompletedRun(sampleProfile, makeCompletedGame(), {}),
    ).toEqual({
      ok: false,
      reason: 'not_configured',
    });
  });

  it('fetchLeaderboard, fetchUserRuns, and fetchRunQuarterlyLogs handle responses cleanly', async () => {
    const rows = [{ id: '1', company_name: 'NovaFlow AI', final_valuation: 1_000_000 }];
    mockLimit.mockResolvedValueOnce({ data: rows, error: null });
    expect(await fetchLeaderboard(10, 'endless')).toEqual({ ok: true, data: rows });
    expect(mockEq).toHaveBeenCalledWith('game_mode', 'endless');

    mockLimit.mockResolvedValueOnce({ data: rows, error: null });
    expect(await fetchUserRuns('user-uuid-123', 15)).toEqual({
      ok: true,
      data: rows,
    });
    expect(mockEq).toHaveBeenCalledWith('user_id', 'user-uuid-123');

    const logRows = [{ id: 'log-1', quarter_number: 1, cash_balance: 200_000 }];
    mockOrder1.mockResolvedValueOnce({ data: logRows, error: null } as never);
    expect(await fetchRunQuarterlyLogs('run-uuid-1')).toEqual({
      ok: true,
      data: logRows,
    });
    expect(mockEq).toHaveBeenCalledWith('run_id', 'run-uuid-1');

    mockLimit.mockResolvedValueOnce({ data: null, error: { message: 'Query failed' } });
    expect(await fetchUserRuns('user-uuid-123')).toEqual({
      ok: false,
      reason: 'error',
      message: 'Query failed',
      data: [],
    });

    mockOrder1.mockRejectedValueOnce(new Error('Logs timeout'));
    expect(await fetchRunQuarterlyLogs('run-uuid-1')).toEqual({
      ok: false,
      reason: 'error',
      message: 'Logs timeout',
      data: [],
    });

    mockSupabaseState.isSupabaseConfigured = false;
    mockSupabaseState.supabase = null as unknown as typeof mockSupabaseState.supabase;
    expect(await fetchUserRuns('user-uuid-123')).toEqual({
      ok: false,
      reason: 'not_configured',
      data: [],
    });
    expect(await fetchRunQuarterlyLogs('run-uuid-1')).toEqual({
      ok: false,
      reason: 'not_configured',
      data: [],
    });
  });
});
