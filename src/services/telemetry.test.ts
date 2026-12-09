import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../engine/simulation';
import type { EndgameReport, GameState, QuarterSnapshot } from '../engine/types';

const mockRpc = vi.fn();
const mockLimit = vi.fn();
const mockOrder2 = vi.fn(() => ({ limit: mockLimit }));
const mockOrder1 = vi.fn(() => ({ order: mockOrder2 }));
const mockSelect = vi.fn(() => ({ order: mockOrder1 }));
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

describe('Supabase telemetry service', () => {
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

  it('builds sanitized startup_runs payload and handles blank/long names and missing endgame', () => {
    const state = makeCompletedGame();
    expect(buildRunPayload(sampleProfile, state)).toEqual({
      founder_name: 'Minh Nguyen',
      company_name: 'NovaFlow AI',
      industry: 'SaaS / AI',
      quarters_survived: 16,
      ending_status: 'ipo',
      final_valuation: 24_500_000,
      founder_equity_pct: 73,
    });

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

  it('builds quarterly_logs batch excluding Q0 baseline and clamping decision_time_ms', () => {
    const history: QuarterSnapshot[] = [
      createInitialState().history[0],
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
      {
        quarter: 2,
        cash: 220_000,
        revenue: 25_000,
        burnRate: 50_000,
        netCashFlow: 5_000,
        valuation: 760_000,
        productScore: 40,
        users: 230,
        morale: 80,
        equity: 100,
        actionsTaken: ['team_culture', 'b2b_sales'],
        eventTitle: 'Cơ hội hợp tác B2B lớn',
        eventChoiceLabel: 'Nhận hợp đồng và tùy chỉnh gấp',
      },
    ];

    const logs = buildQuarterlyLogPayloads('run-uuid-1', sampleProfile, history, {
      1: 12_450.7,
      2: Number.NaN,
    });

    expect(logs).toHaveLength(2);
    expect(logs[0].decision_time_ms).toBe(12_451);
    expect(logs[1].decision_time_ms).toBe(0);
    expect(logs[0].decisions_made).toEqual({
      actions: ['product_sprint', 'growth_campaign'],
      event_choice: 'Giảm giá 15% để giữ chân khách hàng',
    });

    const parsed = JSON.parse(JSON.stringify(logs[0].decisions_made));
    expect(Array.isArray(parsed.actions)).toBe(true);
    expect(typeof parsed.event_choice).toBe('string');
  });

  it('saveCompletedRun catches rejected network promises gracefully without throwing', async () => {
    const finished = makeCompletedGame();
    mockRpc.mockRejectedValueOnce(new Error('Network offline'));

    await expect(
      saveCompletedRun(sampleProfile, finished, { 1: 4200 }),
    ).resolves.toEqual({
      ok: false,
      reason: 'error',
      message: 'Network offline',
    });
  });

  it('saveCompletedRun handles unconfigured, invalid state, RPC error, and atomic success', async () => {
    const finished = makeCompletedGame();

    mockSupabaseState.isSupabaseConfigured = false;
    mockSupabaseState.supabase = null as unknown as typeof mockSupabaseState.supabase;
    expect(await saveCompletedRun(sampleProfile, finished, {})).toEqual({
      ok: false,
      reason: 'not_configured',
    });

    mockSupabaseState.isSupabaseConfigured = true;
    mockSupabaseState.supabase = { rpc: mockRpc, from: mockFrom };

    expect(await saveCompletedRun(sampleProfile, createInitialState(), {})).toMatchObject({
      ok: false,
      reason: 'invalid_state',
    });

    mockRpc.mockResolvedValueOnce({ data: null, error: { message: 'DB error' } });
    expect(await saveCompletedRun(sampleProfile, finished, { 1: 5000 })).toEqual({
      ok: false,
      reason: 'error',
      message: 'DB error',
    });

    mockRpc.mockResolvedValueOnce({ data: 'new-run-uuid', error: null });
    expect(await saveCompletedRun(sampleProfile, finished, { 1: 5000 })).toEqual({
      ok: true,
      runId: 'new-run-uuid',
    });
    expect(mockRpc).toHaveBeenCalledWith(
      'submit_completed_run',
      expect.objectContaining({
        run_data: expect.objectContaining({ company_name: 'NovaFlow AI' }),
        logs_data: expect.arrayContaining([
          expect.objectContaining({ quarter_number: 1, decision_time_ms: 5000 }),
        ]),
      }),
    );
  });

  it('fetchLeaderboard handles unconfigured, query error, and success', async () => {
    mockSupabaseState.isSupabaseConfigured = false;
    mockSupabaseState.supabase = null as unknown as typeof mockSupabaseState.supabase;
    expect(await fetchLeaderboard()).toEqual({
      ok: false,
      reason: 'not_configured',
      data: [],
    });

    mockSupabaseState.isSupabaseConfigured = true;
    mockSupabaseState.supabase = { rpc: mockRpc, from: mockFrom };

    mockLimit.mockResolvedValueOnce({ data: null, error: { message: 'Timeout' } });
    expect(await fetchLeaderboard()).toEqual({
      ok: false,
      reason: 'error',
      message: 'Timeout',
      data: [],
    });

    const rows = [{ id: '1', company_name: 'NovaFlow AI', final_valuation: 1_000_000 }];
    mockLimit.mockResolvedValueOnce({ data: rows, error: null });
    expect(await fetchLeaderboard(10)).toEqual({ ok: true, data: rows });
  });
});
