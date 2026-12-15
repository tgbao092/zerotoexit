import { describe, expect, it } from 'vitest';
import { MARKET_EVENTS } from '../engine/events';
import { getChoiceImpactBadges } from './EventModal';

describe('EventModal exact numeric impact badges', () => {
  it('renders only non-zero deltas with clear +/- signs alongside Vietnamese labels', () => {
    const badges = getChoiceImpactBadges({
      cashDelta: -30_000,
      moraleDelta: -8,
      baseBurnDelta: 5_000,
      productDelta: 4,
      revenueMultiplier: 0.85,
      techDebtDelta: 10,
      burnDelta: 0,
      usersDelta: 0,
      arpuMultiplier: 1,
    });

    expect(badges.map((b) => b.label)).toEqual([
      'Tiền mặt -$30k',
      'Burn +$5k/q',
      'Doanh thu -15%',
      'Chất lượng +4',
      'Tinh thần -8',
      'Nợ KT +10',
    ]);
  });

  it('falls back to a neutral badge when all deltas are zero or absent', () => {
    expect(
      getChoiceImpactBadges({
        cashDelta: 0,
        moraleDelta: 0,
        revenueMultiplier: 1,
        auctionAction: { mode: 'pass' },
      }).map((b) => b.label),
    ).toEqual(['Không đổi']);
  });

  it('produces valid non-empty badges with no NaN or undefined across all static MARKET_EVENTS', () => {
    for (const event of MARKET_EVENTS) {
      for (const choice of event.choices) {
        const badges = getChoiceImpactBadges(choice.effect);
        expect(badges.length).toBeGreaterThan(0);
        for (const badge of badges) {
          expect(badge.label.length).toBeGreaterThan(0);
          expect(badge.label).not.toMatch(/NaN|undefined/);
        }
      }
    }
  });
});
