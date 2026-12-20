import { describe, expect, it } from 'vitest';
import { IPO_THRESHOLDS } from '../engine/difficulty';
import { createInitialState } from '../engine/simulation';
import {
  OFFICE_HOTSPOTS,
  OFFICE_TIER_2_QUARTER,
  OFFICE_TIER_2_REVENUE,
  OFFICE_TIER_2_VALUATION,
  OFFICE_TIER_3_QUARTER,
  computeOfficeTierFromState,
  computeRawOfficeTier,
  getMarketSentimentMeta,
  resolveMonotonicOfficeTier,
} from './OfficeScene2D';

describe('OfficeScene2D tier progression and hotspot config', () => {
  it('computes exact GDD boundaries for Tier 1, Tier 2, and Tier 3', () => {
    expect(
      computeRawOfficeTier({
        valuation: OFFICE_TIER_2_VALUATION - 1,
        revenue: OFFICE_TIER_2_REVENUE - 1,
        quarter: OFFICE_TIER_2_QUARTER - 1,
        hasIpoed: false,
      }),
    ).toBe(1);

    expect(
      computeRawOfficeTier({
        valuation: OFFICE_TIER_2_VALUATION,
        revenue: 0,
        quarter: 1,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      computeRawOfficeTier({
        valuation: 0,
        revenue: OFFICE_TIER_2_REVENUE,
        quarter: 1,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      computeRawOfficeTier({
        valuation: 0,
        revenue: 0,
        quarter: OFFICE_TIER_2_QUARTER,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      computeRawOfficeTier({
        valuation: IPO_THRESHOLDS.endgameAcquisitionValuation - 1,
        revenue: 0,
        quarter: OFFICE_TIER_3_QUARTER - 1,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      computeRawOfficeTier({
        valuation: IPO_THRESHOLDS.endgameAcquisitionValuation,
        revenue: 0,
        quarter: 1,
        hasIpoed: false,
      }),
    ).toBe(3);

    expect(
      computeRawOfficeTier({
        valuation: 100_000,
        revenue: 10_000,
        quarter: 1,
        hasIpoed: true,
      }),
    ).toBe(3);

    expect(
      computeRawOfficeTier({
        valuation: 100_000,
        revenue: 10_000,
        quarter: OFFICE_TIER_3_QUARTER,
        hasIpoed: false,
      }),
    ).toBe(3);
  });

  it('keeps office tier monotonically non-decreasing within a run', () => {
    expect(
      resolveMonotonicOfficeTier(2, {
        valuation: 500_000,
        revenue: 20_000,
        quarter: 5,
        hasIpoed: false,
      }),
    ).toBe(2);

    expect(
      resolveMonotonicOfficeTier(3, {
        valuation: 1_000_000,
        revenue: 30_000,
        quarter: 6,
        hasIpoed: false,
      }),
    ).toBe(3);
  });

  it('derives Tier 1 on a fresh run and preserves peak tier from history', () => {
    const initial = createInitialState('saas_ai');
    expect(computeOfficeTierFromState(initial)).toBe(1);

    expect(
      computeOfficeTierFromState({
        valuation: 600_000,
        revenue: 25_000,
        quarter: 8,
        hasIpoed: false,
        history: [
          {
            valuation: IPO_THRESHOLDS.endgameAcquisitionValuation,
            revenue: 100_000,
            quarter: 7,
          },
        ],
      }),
    ).toBe(3);
  });

  it('maps all 4 market sentiment states to non-empty token-safe labels', () => {
    const states = ['tech_wave', 'capital_boom', 'macro_caution', null] as const;
    for (const s of states) {
      const meta = getMarketSentimentMeta(s);
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.summary.length).toBeGreaterThan(0);
      expect(meta.dotColor).toMatch(/^var\(--/);
      expect(meta.toneClass).not.toMatch(/#[0-9a-fA-F]{3,8}/);
      expect(meta.toneClass).not.toMatch(/text-[a-z]+-300/);
    }
  });

  it('defines exactly 5 unique hotspots inside normalized percentage bounds', () => {
    expect(OFFICE_HOTSPOTS).toHaveLength(5);
    const ids = new Set(OFFICE_HOTSPOTS.map((h) => h.id));
    expect(ids.size).toBe(5);
    for (const spot of OFFICE_HOTSPOTS) {
      expect(spot.x).toBeGreaterThan(0);
      expect(spot.x).toBeLessThan(100);
      expect(spot.y).toBeGreaterThan(0);
      expect(spot.y).toBeLessThan(100);
    }
  });
});
