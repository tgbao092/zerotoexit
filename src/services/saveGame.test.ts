import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  acquireCompetitor,
  createInitialState,
  executeActiveIpo,
  normalizeGameState,
  resolveQuarterEvent,
  submitQuarterActions,
} from '../engine/simulation';

const mockUpsert = vi.fn();
const mockMaybeSingle = vi.fn();
const mockDeleteEq = vi.fn();
const mockSelectEq = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = vi.fn(() => ({ eq: mockSelectEq }));
const mockDelete = vi.fn(() => ({ eq: mockDeleteEq }));

const mockState = {
  isSupabaseConfigured: true,
  supabase: {
    from: vi.fn(() => ({
      upsert: mockUpsert,
      select: mockSelect,
      delete: mockDelete,
    })),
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
  clearSavedProgress,
  getLocalSaveKey,
  loadSavedProgress,
  saveProgress,
} from './saveGame';
import type { RunProfile } from './telemetry';

const sampleProfile: RunProfile = {
  founderName: 'Minh Nguyen',
  companyName: 'NovaFlow AI',
  industry: 'saas_ai',
  gameMode: 'endless',
};

describe('Dual Auto-Save service (Local + Supabase Cloud)', () => {
  let localStore: Record<string, string>;

  beforeEach(() => {
    vi.clearAllMocks();
    localStore = {};
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => localStore[k] ?? null,
        setItem: (k: string, v: string) => {
          localStore[k] = v;
        },
        removeItem: (k: string) => {
          delete localStore[k];
        },
      },
    });
    mockState.isSupabaseConfigured = true;
    mockUpsert.mockResolvedValue({ error: null });
    mockDeleteEq.mockResolvedValue({ error: null });
  });

  it('saves and restores full GameState including competitors, IPO state, and Endless Mode', async () => {
    let game = createInitialState('saas_ai', 'endless');
    const staged = submitQuarterActions(
      game,
      ['product_sprint', 'growth_campaign'],
      () => 0.1,
    );
    game = resolveQuarterEvent(staged, staged.activeEvent!.choices[0].id);

    // Simulate M&A and post-IPO Endless state
    game = acquireCompetitor(
      { ...game, cash: 2_000_000 },
      game.competitors[0].id,
    );
    game = executeActiveIpo(
      { ...game, revenue: 600_000, productScore: 82, valuation: 20_000_000 },
      'conservative',
      true,
      'NovaFlow AI',
      { primaryPct: 10, secondarySalePct: 20 },
    );

    await saveProgress(null, sampleProfile, game, { 1: 4200 });
    expect(mockUpsert).not.toHaveBeenCalled();

    const loaded = await loadSavedProgress(null);
    expect(loaded).not.toBeNull();
    expect(loaded?.source).toBe('local');
    expect(loaded?.game.quarter).toBe(2);
    expect(loaded?.game.gameMode).toBe('endless');
    expect(loaded?.game.hasIpoed).toBe(true);
    expect(loaded?.game.ipoTicker).toBe('NOVA');
    expect(loaded?.game.cash).toBe(game.cash);
    expect(loaded?.game.founderCash).toBe(game.founderCash);
    expect(loaded?.game.founderCash).toBeGreaterThan(0);
    expect(loaded?.game.ipoAccounting).toEqual(game.ipoAccounting);
    expect(loaded?.game.competitors[0].isAcquired).toBe(true);
    expect(loaded?.decisionTimesMs).toEqual({ 1: 4200 });

    // Legacy save without founderCash / ipoAccounting normalizes safely
    const legacyNormalized = normalizeGameState({
      ...createInitialState('saas_ai'),
      founderCash: undefined,
      ipoAccounting: undefined,
    });
    expect(legacyNormalized.founderCash).toBe(0);
    expect(legacyNormalized.ipoAccounting).toBeNull();
  });

  it('upserts to Supabase saved_runs when authenticated and skips gameover state', async () => {
    const game = createInitialState('fintech', 'standard');
    await saveProgress('user-123', sampleProfile, game, {});

    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-123',
        company_name: 'NovaFlow AI',
        industry: 'FinTech',
        game_mode: 'standard',
        current_quarter: 1,
      }),
      { onConflict: 'user_id' },
    );

    vi.clearAllMocks();
    await saveProgress(
      'user-123',
      sampleProfile,
      { ...game, phase: 'gameover' },
      {},
    );
    expect(mockUpsert).not.toHaveBeenCalled();
  });

  it('resolves Cloud vs Local by newest updatedAt timestamp', async () => {
    const olderLocalGame = { ...createInitialState('saas_ai'), quarter: 3 };
    const newerCloudGame = { ...createInitialState('saas_ai'), quarter: 7 };

    localStore[getLocalSaveKey('user-123')] = JSON.stringify({
      profile: sampleProfile,
      game: olderLocalGame,
      decisionTimesMs: {},
      updatedAt: '2026-12-10T10:00:00.000Z',
    });

    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        game_state: {
          profile: sampleProfile,
          game: newerCloudGame,
          decisionTimesMs: { 1: 1000 },
        },
        updated_at: '2026-12-10T11:00:00.000Z',
      },
      error: null,
    });

    const cloudWins = await loadSavedProgress('user-123');
    expect(cloudWins?.source).toBe('cloud');
    expect(cloudWins?.game.quarter).toBe(7);

    // Now simulate newer local offline progress
    localStore[getLocalSaveKey('user-123')] = JSON.stringify({
      profile: sampleProfile,
      game: { ...createInitialState('saas_ai'), quarter: 9 },
      decisionTimesMs: {},
      updatedAt: '2026-12-10T12:00:00.000Z',
    });

    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        game_state: {
          profile: sampleProfile,
          game: newerCloudGame,
          decisionTimesMs: {},
        },
        updated_at: '2026-12-10T11:00:00.000Z',
      },
      error: null,
    });

    const localWins = await loadSavedProgress('user-123');
    expect(localWins?.source).toBe('local');
    expect(localWins?.game.quarter).toBe(9);
  });

  it('recovers from corrupted localStorage and clears both local & cloud on clearSavedProgress', async () => {
    localStore[getLocalSaveKey('user-123')] = '{corrupted-json';
    mockMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    expect(await loadSavedProgress('user-123')).toBeNull();

    localStore[getLocalSaveKey('user-123')] = JSON.stringify({
      profile: sampleProfile,
      game: createInitialState('saas_ai'),
      decisionTimesMs: {},
      updatedAt: '2026-12-10T10:00:00.000Z',
    });

    await clearSavedProgress('user-123');
    expect(localStore[getLocalSaveKey('user-123')]).toBeUndefined();
    expect(mockDeleteEq).toHaveBeenCalledWith('user_id', 'user-123');
  });

  it('rejects event phase without activeEvent and falls back to local on cloud error', async () => {
    const validLocal = { ...createInitialState('saas_ai'), quarter: 4 };
    localStore[getLocalSaveKey('user-123')] = JSON.stringify({
      profile: sampleProfile,
      game: validLocal,
      decisionTimesMs: {},
      updatedAt: '2026-12-10T10:00:00.000Z',
    });

    mockMaybeSingle.mockResolvedValueOnce({
      data: null,
      error: { message: 'RLS timeout' },
    });
    const fallbackSnap = await loadSavedProgress('user-123');
    expect(fallbackSnap?.source).toBe('local');
    expect(fallbackSnap?.game.quarter).toBe(4);

    // Corrupted event phase without activeEvent must be rejected
    localStore[getLocalSaveKey(null)] = JSON.stringify({
      profile: sampleProfile,
      game: { ...createInitialState('saas_ai'), phase: 'event', activeEvent: null },
      decisionTimesMs: {},
      updatedAt: '2026-12-10T10:00:00.000Z',
    });
    expect(await loadSavedProgress(null)).toBeNull();
  });
});
