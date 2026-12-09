import { describe, expect, it } from 'vitest';
import { getAvailableActions } from './actions';
import {
  calculateRunwayMonths,
  computeQuarterlyRevenue,
  createInitialState,
  resolveQuarterEvent,
  submitQuarterActions,
} from './simulation';

describe('Zero-to-Exit economic engine', () => {
  it('initializes Pre-seed SaaS state with consistent revenue and history', () => {
    const state = createInitialState();
    expect(state.quarter).toBe(1);
    expect(state.maxQuarters).toBe(16);
    expect(state.cash).toBe(250_000);
    expect(state.equity).toBe(100);
    expect(state.phase).toBe('planning');
    expect(state.history).toHaveLength(1);
    expect(state.revenue).toBe(
      computeQuarterlyRevenue(state.users, state.productScore, state.arpu),
    );
  });

  it('calculates runway months accurately for burning and profitable states', () => {
    // Net burn = 45K - 15K = 30K/quarter => 10K/month => 25 months for 250K cash
    expect(calculateRunwayMonths(250_000, 15_000, 45_000)).toBeCloseTo(25, 2);
    // Cashflow positive => Infinity
    expect(calculateRunwayMonths(100_000, 60_000, 45_000)).toBe(Infinity);
    // Zero cash => 0
    expect(calculateRunwayMonths(0, 10_000, 45_000)).toBe(0);
  });

  it('applies exact quarterly cashflow formula: newCash = oldCash + revenue - burnRate', () => {
    const initial = createInitialState();
    const afterActions = submitQuarterActions(
      initial,
      ['product_sprint', 'team_culture'],
      () => 0,
    );
    expect(afterActions.phase).toBe('event');
    expect(afterActions.activeEvent).not.toBeNull();

    const choiceId = afterActions.activeEvent!.choices[0].id;
    const next = resolveQuarterEvent(afterActions, choiceId);

    const latestSnapshot = next.history[next.history.length - 1];
    expect(latestSnapshot.quarter).toBe(1);
    expect(next.cash).toBe(
      initial.cash + latestSnapshot.revenue - latestSnapshot.burnRate,
    );
    expect(next.quarter).toBe(2);
    expect(next.phase).toBe('planning');
  });

  it('triggers bankruptcy immediately when cash <= 0', () => {
    const state = {
      ...createInitialState(),
      cash: 10_000,
      baseBurnRate: 80_000,
    };
    const afterActions = submitQuarterActions(
      state,
      ['product_sprint', 'growth_campaign'],
      () => 0,
    );
    const next = resolveQuarterEvent(
      afterActions,
      afterActions.activeEvent!.choices[0].id,
    );

    expect(next.phase).toBe('gameover');
    expect(next.endgame?.victory).toBe(false);
    expect(next.endgame?.failureReason).toBe('bankruptcy');
  });

  it('triggers burnout immediately when morale <= 0', () => {
    const state = {
      ...createInitialState(),
      morale: 3,
      cash: 500_000,
    };
    const afterActions = submitQuarterActions(
      state,
      ['product_sprint', 'ops_optimization'],
      () => 0,
    );
    const next = resolveQuarterEvent(
      afterActions,
      afterActions.activeEvent!.choices[0].id,
    );

    expect(next.phase).toBe('gameover');
    expect(next.endgame?.victory).toBe(false);
    expect(next.endgame?.failureReason).toBe('burnout');
  });

  it('handles fundraising cash injection, equity dilution, and round gating', () => {
    const initial = createInitialState();
    const q1Actions = getAvailableActions(initial);
    const angel = q1Actions.find((a) => a.definition.id === 'fundraise');
    expect(angel?.available).toBe(true);

    const afterActions = submitQuarterActions(
      initial,
      ['fundraise', 'product_sprint'],
      () => 0.9,
    );
    const next = resolveQuarterEvent(
      afterActions,
      afterActions.activeEvent!.choices[1].id,
    );

    expect(next.fundingRound).toBe(1);
    expect(next.equity).toBe(88);
    expect(next.cash).toBeGreaterThan(350_000);

    // Seed round requires users >= 350 or productScore >= 45
    const q2Actions = getAvailableActions(next);
    const seed = q2Actions.find((a) => a.definition.id === 'fundraise');
    expect(seed?.available).toBe(false);
  });

  it('completes a full 16-quarter run and computes victory valuation & exit tier', () => {
    let state = createInitialState();

    for (let q = 1; q <= 16; q++) {
      expect(state.phase).toBe('planning');
      const pair: [
        'product_sprint' | 'growth_campaign' | 'b2b_sales' | 'team_culture',
        'product_sprint' | 'growth_campaign' | 'b2b_sales' | 'team_culture',
      ] =
        q % 3 === 0
          ? ['team_culture', 'b2b_sales']
          : ['product_sprint', 'growth_campaign'];

      const duringEvent = submitQuarterActions(state, pair, () => (q % 10) / 10);
      state = resolveQuarterEvent(
        duringEvent,
        duringEvent.activeEvent!.choices[0].id,
      );

      if (state.phase === 'gameover' && q < 16) {
        // Inject emergency angel round if needed in test? No, balanced strategy should survive 16Q!
        break;
      }
    }

    expect(state.phase).toBe('gameover');
    expect(state.endgame?.victory).toBe(true);
    expect(state.endgame?.quartersSurvived).toBe(16);
    expect(state.endgame?.valuation).toBeGreaterThan(0);
    expect(state.endgame?.founderPayout).toBe(
      Math.round(state.endgame!.valuation * (state.equity / 100)),
    );
    expect(['ipo', 'acquisition', 'sme']).toContain(state.endgame?.exitTier);
  });
});
