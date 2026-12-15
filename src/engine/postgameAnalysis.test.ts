import { describe, expect, it } from 'vitest';
import { analyzePostgameDecisions } from './postgameAnalysis';
import type { EndgameReport, QuarterSnapshot } from './types';

function makeSnapshot(overrides: Partial<QuarterSnapshot>): QuarterSnapshot {
  return {
    quarter: 0,
    cash: 250_000,
    revenue: 25_000,
    burnRate: 45_000,
    netCashFlow: -20_000,
    valuation: 500_000,
    productScore: 25,
    users: 120,
    morale: 80,
    equity: 100,
    actionsTaken: [],
    eventTitle: 'Khởi tạo',
    eventChoiceLabel: 'Chuẩn',
    ...overrides,
  };
}

describe('analyzePostgameDecisions', () => {
  it('returns empty array when history has no played quarters', () => {
    expect(analyzePostgameDecisions([], null)).toEqual([]);
    expect(analyzePostgameDecisions([makeSnapshot({ quarter: 0 })], null)).toEqual([]);
  });

  it('returns 1 insight for a 1-quarter run', () => {
    const history = [
      makeSnapshot({ quarter: 0, cash: 100_000, revenue: 10_000, burnRate: 40_000, morale: 80 }),
      makeSnapshot({
        quarter: 1,
        cash: 0,
        revenue: 10_000,
        burnRate: 60_000,
        morale: 68,
        actionsTaken: ['growth_campaign', 'b2b_sales'],
        eventTitle: 'Khủng hoảng',
        eventChoiceLabel: 'Đốt tiền giữ khách',
      }),
    ];
    const insights = analyzePostgameDecisions(history, {
      victory: false,
      failureReason: 'bankruptcy',
      valuation: 0,
      founderPayout: 0,
      finalRevenue: 10_000,
      annualizedRevenue: 40_000,
      revenueGrowthMultiple: 1,
      quartersSurvived: 1,
    });

    expect(insights).toHaveLength(1);
    expect(insights[0].quarter).toBe(1);
    expect(insights[0].actionLabels).toEqual(['Chiến dịch tăng trưởng', 'Đẩy mạnh Sales B2B']);
    expect(insights[0].runwayAfter).toBe(0);
    expect(insights[0].moraleDelta).toBe(-12);
  });

  it('highlights 3 chronological turning points on a bankruptcy run', () => {
    const history = [
      makeSnapshot({ quarter: 0, cash: 240_000, revenue: 20_000, burnRate: 50_000, morale: 80 }),
      makeSnapshot({
        quarter: 1,
        cash: 210_000,
        revenue: 22_000,
        burnRate: 50_000,
        morale: 76,
        actionsTaken: ['product_sprint', 'growth_campaign'],
        eventChoiceLabel: 'Giữ nhịp độ',
      }),
      makeSnapshot({
        quarter: 2,
        cash: 170_000,
        revenue: 24_000,
        burnRate: 54_000,
        morale: 44,
        actionsTaken: ['b2b_sales', 'ops_optimization'],
        eventChoiceLabel: 'Làm thêm giờ đáp trả đối thủ',
      }),
      makeSnapshot({
        quarter: 3,
        cash: 120_000,
        revenue: 26_000,
        burnRate: 52_000,
        morale: 58,
        actionsTaken: ['team_culture', 'product_sprint'],
        eventChoiceLabel: 'Thưởng nóng phục hồi',
      }),
      makeSnapshot({
        quarter: 4,
        cash: -10_000,
        revenue: 28_000,
        burnRate: 88_000,
        morale: 52,
        actionsTaken: ['growth_campaign', 'competitive_strike'],
        eventChoiceLabel: 'Đốt ngân sách phản công',
      }),
    ];

    const endgame: EndgameReport = {
      victory: false,
      failureReason: 'bankruptcy',
      valuation: 0,
      founderPayout: 0,
      finalRevenue: 28_000,
      annualizedRevenue: 112_000,
      revenueGrowthMultiple: 1.4,
      quartersSurvived: 4,
    };

    const insights = analyzePostgameDecisions(history, endgame);
    expect(insights).toHaveLength(3);
    expect(insights.map((i) => i.quarter)).toEqual([2, 3, 4]);
    expect(insights.some((i) => i.quarter === 4 && i.focus === 'runway')).toBe(true);
    expect(insights.some((i) => i.quarter === 2 && i.focus === 'morale')).toBe(true);
  });

  it('highlights morale collapse on burnout and formats profitability cleanly on victory', () => {
    const history = [
      makeSnapshot({ quarter: 0, cash: 200_000, revenue: 30_000, burnRate: 60_000, morale: 60 }),
      makeSnapshot({
        quarter: 1,
        cash: 170_000,
        revenue: 35_000,
        burnRate: 55_000,
        morale: 10,
        actionsTaken: ['ops_optimization', 'b2b_sales'],
        eventChoiceLabel: 'Cắt giảm phúc lợi',
      }),
      makeSnapshot({
        quarter: 2,
        cash: 190_000,
        revenue: 70_000,
        burnRate: 55_000,
        morale: 0,
        actionsTaken: ['b2b_sales', 'product_sprint'],
        eventChoiceLabel: 'Tăng tốc chốt đơn',
      }),
    ];

    const burnoutInsights = analyzePostgameDecisions(history, {
      victory: false,
      failureReason: 'burnout',
      valuation: 0,
      founderPayout: 0,
      finalRevenue: 70_000,
      annualizedRevenue: 280_000,
      revenueGrowthMultiple: 2.3,
      quartersSurvived: 2,
    });

    expect(burnoutInsights).toHaveLength(2);
    expect(burnoutInsights[0].quarter).toBe(1);
    expect(burnoutInsights[1].runwaySummary).toContain('Tự chủ');
    expect(burnoutInsights[1].runwaySummary).not.toContain('Infinity');
    expect(burnoutInsights[1].runwaySummary).not.toContain('NaN');
  });
});
