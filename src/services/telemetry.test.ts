import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../engine/simulation';
import type { EndgameReport, GameState, QuarterSnapshot } from '../engine/types';

const mockRpc = vi.fn();
const mockLimit = vi.fn();
const mockOrder2 = vi.fn(() => ({ limit: mockLimit }));
const mockOrder1 = vi.fn(() => ({ order: mockOrder2, limit: mockLimit }));
const mockEq = vi.fn(() => ({ order: mockOrder1 }));
const mockSelect = vi.fn(() => ({ order: mockOrder1, eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

const mockSupabaseState = {
  isSupabaseConfigured: true,
  supabase: {
    rpc: mockRpc,
    from: mockFrom,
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
  buildQuarterlyLogPayloads,
  buildRunPayload,
  fetchLeaderboard,
  fetchRunQuarterlyLogs,
  fetchUserRuns,
  mapEndingStatus,
  saveCompletedRun,
  type RunProfile,
} from './telemetry';

const sampleProfile: RunProfile = {
  founderName: '  Minh Nguyen  ',
  companyName: '  NovaFlow AI  ',
  industry: 'saas_ai',
};

function makeCompletedGame(): GameState {
  return {
    ...createInitialState('saas_ai'),
    phase: 'gameover',
    equity: 73,
    history: [
      createInitialState('saas_ai').history[0],
      {
        quarter: 1,
        cash: 215_000,
        revenue: 22_000,
        burnRate: 57_000,
        netCashFlow: -35_000,
        valuation: 620_000,
        productScore: 35,
        users: 210,
        morale: 78,
        equity: 100,
        actionsTaken: ['product_sprint', 'growth_campaign'],
        eventTitle: 'Suy thoái vĩ mô nhẹ',
        eventChoiceLabel: 'Giảm giá 15% để giữ chân khách hàng',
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
  };
}

describe('Supabase telemetry service (Phase 2 Auth & History)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSupabaseState.isSupabaseConfigured = true;
    mockSupabaseState.supabase = { rpc: mockRpc, from: mockFrom };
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

  it('builds sanitized startup_runs payload for both Guest (null) and Authenticated user', () => {
    const state = makeCompletedGame();
    expect(buildRunPayload(sampleProfile, state)).toEqual({
      user_id: null,
      founder_name: 'Minh Nguyen',
      company_name: 'NovaFlow AI',
      industry: 'SaaS / AI',
      game_mode: 'standard',
      quarters_survived: 16,
      ending_status: 'ipo',
      final_valuation: 24_500_000,
      founder_equity_pct: 73,
    });

    expect(buildRunPayload(sampleProfile, state, 'user-uuid-123').user_id).toBe(
      'user-uuid-123',
    );

    const blankProfile: RunProfile = {
      founderName: '   ',
      companyName: 'X'.repeat(120),
      industry: 'fintech',
    };
    const sanitized = buildRunPayload(blankProfile, {
      ...state,
      industry: 'fintech',
    });
    expect(sanitized.founder_name).toBe('Founder');
    expect(sanitized.company_name).toHaveLength(80);
    expect(sanitized.industry).toBe('FinTech');

    expect(() => buildRunPayload(sampleProfile, createInitialState())).toThrow();
  });

  it('builds quarterly_logs batch with user_id, excluding Q0 baseline, and clamping decision_time_ms', () => {
    const history: QuarterSnapshot[] = [
      createInitialState('saas_ai').history[0],
      {
        quarter: 1,
        cash: 215_000,
        revenue: 22_000,
        burnRate: 57_000,
        netCashFlow: -35_000,
        valuation: 620_000,
        productScore: 35,
        users: 210,
        morale: 78,
        equity: 100,
        actionsTaken: ['product_sprint', 'growth_campaign'],
        eventTitle: 'Suy thoái vĩ mô nhẹ',
        eventChoiceLabel: 'Giảm giá 15% để giữ chân khách hàng',
      },
    ];

    const logs = buildQuarterlyLogPayloads(
      'run-uuid-1',
      sampleProfile,
      history,
      { 1: 12_450.7 },
      'user-uuid-123',
    );

    expect(logs).toHaveLength(1);
    expect(logs[0].user_id).toBe('user-uuid-123');
    expect(logs[0].decision_time_ms).toBe(12_451);
    expect(logs[0].decisions_made).toEqual({
      actions: ['product_sprint', 'growth_campaign'],
      event_choice: 'Giảm giá 15% để giữ chân khách hàng',
    });
  });

  it('saveCompletedRun handles guest (user_id: null) and authenticated user_id via RPC', async () => {
    const finished = makeCompletedGame();

    mockRpc.mockResolvedValueOnce({ data: 'guest-run-uuid', error: null });
    expect(await saveCompletedRun(sampleProfile, finished, { 1: 4000 }, null)).toEqual({
      ok: true,
      runId: 'guest-run-uuid',
    });
    expect(mockRpc).toHaveBeenLastCalledWith(
      'submit_completed_run',
      expect.objectContaining({
        run_data: expect.objectContaining({ user_id: null }),
        logs_data: expect.arrayContaining([
          expect.objectContaining({ user_id: null }),
        ]),
      }),
    );

    mockRpc.mockResolvedValueOnce({ data: 'auth-run-uuid', error: null });
    expect(
      await saveCompletedRun(sampleProfile, finished, { 1: 5000 }, 'user-uuid-999'),
    ).toEqual({
      ok: true,
      runId: 'auth-run-uuid',
    });
    expect(mockRpc).toHaveBeenLastCalledWith(
      'submit_completed_run',
      expect.objectContaining({
        run_data: expect.objectContaining({ user_id: 'user-uuid-999' }),
        logs_data: expect.arrayContaining([
          expect.objectContaining({ user_id: 'user-uuid-999' }),
        ]),
      }),
    );
  });

  it('saveCompletedRun catches rejected network promises and unconfigured state gracefully', async () => {
    const finished = makeCompletedGame();

    mockSupabaseState.isSupabaseConfigured = false;
    mockSupabaseState.supabase = null as unknown as typeof mockSupabaseState.supabase;
    expect(await saveCompletedRun(sampleProfile, finished, {})).toEqual({
      ok: false,
      reason: 'not_configured',
    });

    mockSupabaseState.isSupabaseConfigured = true;
    mockSupabaseState.supabase = { rpc: mockRpc, from: mockFrom };

    mockRpc.mockRejectedValueOnce(new Error('Network offline'));
    await expect(
      saveCompletedRun(sampleProfile, finished, { 1: 4200 }),
    ).resolves.toEqual({
      ok: false,
      reason: 'error',
      message: 'Network offline',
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

  it('submits via /api/submit-run when replayLog exists and falls back to RPC when unavailable', async () => {
    const state = {
      ...makeCompletedGame(),
      seed: 'ZTE-SERVER1',
      initialMarketSentiment: 'tech_wave' as const,
      replayLog: [
        {
          type: 'quarter_turn' as const,
          actions: ['product_sprint', 'growth_campaign'] as [
            'product_sprint',
            'growth_campaign',
          ],
          eventChoiceId: 'discount_retention',
        },
      ],
    };

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ ok: true, runId: 'verified-run-uuid' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const serverRes = await saveCompletedRun(sampleProfile, state, { 1: 1200 }, null);
    expect(serverRes).toEqual({ ok: true, runId: 'verified-run-uuid' });
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/submit-run',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(mockRpc).not.toHaveBeenCalled();

    // Fallback to RPC when /api/submit-run returns 503
    fetchMock.mockResolvedValueOnce({ ok: false, status: 503 });
    mockRpc.mockResolvedValueOnce({ data: 'fallback-rpc-uuid', error: null });
    const fallbackRes = await saveCompletedRun(sampleProfile, state, { 1: 1200 }, null);
    expect(fallbackRes).toEqual({ ok: true, runId: 'fallback-rpc-uuid' });
    expect(mockRpc).toHaveBeenCalledTimes(1);

    vi.unstubAllGlobals();
  });
});
