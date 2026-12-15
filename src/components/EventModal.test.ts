import { describe, expect, it } from 'vitest';
import { MARKET_EVENTS } from '../engine/events';
import { getQualitativeImpactTags } from './EventModal';

describe('EventModal qualitative impact tags', () => {
  it('classifies cash, morale, and risk effects into light/medium/heavy qualitative labels without raw numbers', () => {
    const heavyGain = getQualitativeImpactTags({
      cashDelta: 40_000,
      moraleDelta: 6,
      techDebtDelta: 12,
    });
    expect(heavyGain.map((t) => t.label)).toEqual([
      'Tiền mặt: tăng nặng',
      'Tinh thần: tăng nặng',
      'Rủi ro: vừa',
    ]);

    const mediumLoss = getQualitativeImpactTags({
      burnDelta: 14_000,
      moraleDelta: -4,
      crashIfLowProduct: {
        threshold: 60,
        usersMultiplier: 0.7,
        moraleDelta: -8,
      },
    });
    expect(mediumLoss.map((t) => t.label)).toEqual([
      'Tiền mặt: giảm vừa',
      'Tinh thần: giảm vừa',
      'Rủi ro: nặng',
    ]);

    const neutral = getQualitativeImpactTags({
      auctionAction: { mode: 'pass' },
    });
    expect(neutral.map((t) => t.label)).toEqual(['Rủi ro: nhẹ']);
  });

  it('never exposes raw numbers, $, or % across all static MARKET_EVENTS choices', () => {
    for (const event of MARKET_EVENTS) {
      for (const choice of event.choices) {
        const tags = getQualitativeImpactTags(choice.effect);
        expect(tags.length).toBeGreaterThan(0);
        for (const tag of tags) {
          expect(tag.label).not.toMatch(/[\d$%]/);
        }
      }
    }
  });
});
