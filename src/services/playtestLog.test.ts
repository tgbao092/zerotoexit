import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createInitialState } from '../engine/simulation';
import type { EndgameReport, FundingRoundRecord, GameState } from '../engine/types';
import {
  buildPlaytestSummary,
  clearPlaytestSummaries,
  formatPlaytestSummaryJson,
  getFundingObligations,
  MAX_PLAYTEST_ENTRIES,
  PLAYTEST_LOG_STORAGE_KEY,
  readPlaytestSummaries,
  recordPlaytestSummary,
  resolvePlaytestOutcome,
} from './playtestLog';

function makeFundingRound(
  overrides: Partial<FundingRoundRecord> = {},
): FundingRoundRecord {
  return {
    roundIndex: 0,
    roundName: 'Seed',
    quarter: 3,
    termSheet: 'clean_standard',
    cashRaised: 400_000,
    equityDiluted: 15,
    liquidationPreferenceMultiple: 1,
    convertibleDebt: 0,
    ...overrides,
  };
}

function makeGameWithEndgame(endgame: EndgameReport): GameState {
  return {
    ...createInitialState('saas_ai', 'standard', {
      seed: 'ZTE-PLAYTEST1',
      seedToken: 'secret-token-should-not-leak',
    }),
    phase: 'gameover',
    quarter: endgame.quartersSurvived,
    cash: 120_000,
    revenue: endgame.finalRevenue,
    lastQuarterBurn: 95_000,
    valuation: endgame.valuation,
    morale: 64,
    equity: 72,
    endgame,
  };
}

describe('playtestLog service', () => {
  let localStore: Record<string, string>;

  beforeEach(() => {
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
  });

  it('computes funding obligations across Clean 1x, Aggressive 2x, and Convertible Note rounds', () => {
    const rounds: FundingRoundRecord[] = [
      makeFundingRound({ cashRaised: 400_000, liquidationPreferenceMultiple: 1, convertibleDebt: 0 }),
      makeFundingRound({
        roundIndex: 1,
        roundName: 'Series A',
        termSheet: 'aggressive_2x',
        cashRaised: 1_000_000,
        liquidationPreferenceMultiple: 2,
        convertibleDebt: 0,
      }),
      makeFundingRound({
        roundIndex: 2,
        roundName: 'Bridge',
        termSheet: 'convertible_note',
        cashRaised: 500_000,
        liquidationPreferenceMultiple: 0,
        convertibleDebt: 650_000,
      }),
    ];

    expect(getFundingObligations(rounds)).toEqual({
      convertibleDebt: 650_000,
      liquidationPrefClaim: 2_400_000,
    });
  });

  it('resolves all 7 completed outcomes and abandoned state accurately', () => {
    const baseReport: EndgameReport = {
      victory: false,
      valuation: 0,
      founderPayout: 0,
      finalRevenue: 50_000,
      annualizedRevenue: 200_000,
      revenueGrowthMultiple: 2.5,
      quartersSurvived: 6,
    };

    expect(
      resolvePlaytestOutcome(
        makeGameWithEndgame({ ...baseReport, failureReason: 'bankruptcy' }),
      ),
    ).toBe('bankruptcy');
    expect(
      resolvePlaytestOutcome(
        makeGameWithEndgame({ ...baseReport, failureReason: 'burnout' }),
      ),
    ).toBe('burnout');
    expect(
      resolvePlaytestOutcome(
        makeGameWithEndgame({
          ...baseReport,
          failureReason: 'unprofitable_exit',
          quartersSurvived: 16,
        }),
      ),
    ).toBe('unprofitable_exit');
    expect(
      resolvePlaytestOutcome(
        makeGameWithEndgame({
          ...baseReport,
          failureReason: 'waterfall_wipeout',
          valuation: 1_500_000,
        }),
      ),
    ).toBe('waterfall_wipeout');
    expect(
      resolvePlaytestOutcome(
        makeGameWithEndgame({
          ...baseReport,
          victory: true,
          exitTier: 'sme',
          valuation: 2_500_000,
          founderPayout: 2_000_000,
          quartersSurvived: 16,
        }),
      ),
    ).toBe('sme');
    expect(
      resolvePlaytestOutcome(
        makeGameWithEndgame({
          ...baseReport,
          victory: true,
          exitTier: 'acquisition',
          valuation: 6_000_000,
          founderPayout: 4_500_000,
          quartersSurvived: 12,
        }),
      ),
    ).toBe('acquisition');
    expect(
      resolvePlaytestOutcome(
        makeGameWithEndgame({
          ...baseReport,
          victory: true,
          exitTier: 'ipo',
          valuation: 25_000_000,
          founderPayout: 18_000_000,
          quartersSurvived: 15,
        }),
      ),
    ).toBe('ipo');

    const activeRun = createInitialState('fintech', 'standard');
    expect(resolvePlaytestOutcome(activeRun)).toBe('abandoned');
    expect(
      resolvePlaytestOutcome(
        makeGameWithEndgame({ ...baseReport, victory: true, exitTier: 'ipo' }),
        'abandoned',
      ),
    ).toBe('abandoned');
  });

  it('builds PII-free summaries with rounded avgDecisionMs', () => {
    const game = makeGameWithEndgame({
      victory: true,
      exitTier: 'ipo',
      valuation: 20_000_000,
      founderPayout: 14_400_000,
      finalRevenue: 500_000,
      annualizedRevenue: 2_000_000,
      revenueGrowthMultiple: 25,
      quartersSurvived: 14,
    });
    game.fundingRounds = [
      makeFundingRound({
        cashRaised: 600_000,
        liquidationPreferenceMultiple: 2,
        convertibleDebt: 250_000,
      }),
    ];

    const summary = buildPlaytestSummary(
      game,
      { 1: 4200, 2: 6100, 3: 5000 },
      undefined,
      '2026-12-11T10:00:00.000Z',
    );

    expect(summary).toEqual({
      recordedAt: '2026-12-11T10:00:00.000Z',
      outcome: 'ipo',
      quarter: 14,
      industry: 'saas_ai',
      gameMode: 'standard',
      difficulty: 'standard',
      cash: 120_000,
      revenue: 500_000,
      burnRate: 95_000,
      valuation: 20_000_000,
      morale: 64,
      equityPct: 72,
      convertibleDebt: 250_000,
      liquidationPrefClaim: 1_200_000,
      founderPayout: 14_400_000,
      fundingRoundsCount: 1,
      avgDecisionMs: 5100,
    });

    const json = formatPlaytestSummaryJson(summary);
    expect(json).not.toContain('seedToken');
    expect(json).not.toContain('secret-token-should-not-leak');
    expect(json).not.toContain('founderName');
    expect(json).not.toContain('companyName');

    const emptyTimesSummary = buildPlaytestSummary(game, {});
    expect(emptyTimesSummary.avgDecisionMs).toBeNull();
  });

  it('maintains a ring buffer capped at 30 entries and handles corrupted storage', () => {
    localStore[PLAYTEST_LOG_STORAGE_KEY] = '{not-valid-json';
    expect(readPlaytestSummaries()).toEqual([]);

    for (let i = 1; i <= MAX_PLAYTEST_ENTRIES + 5; i += 1) {
      const run = {
        ...createInitialState('commerce', 'standard'),
        quarter: i,
      };
      recordPlaytestSummary(run, {}, 'abandoned');
    }

    const stored = readPlaytestSummaries();
    expect(stored).toHaveLength(MAX_PLAYTEST_ENTRIES);
    expect(stored[0].quarter).toBe(6);
    expect(stored[stored.length - 1].quarter).toBe(MAX_PLAYTEST_ENTRIES + 5);

    clearPlaytestSummaries();
    expect(readPlaytestSummaries()).toEqual([]);
  });
});
