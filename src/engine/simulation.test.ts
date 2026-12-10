import { describe, expect, it } from 'vitest';
import { getAvailableActions } from './actions';
import { INDUSTRIES, INDUSTRY_LIST } from './constants';
import { MARKET_EVENTS, pickMarketEvent } from './events';
import {
  acquireCompetitor,
  calculateRunwayMonths,
  computeCompanyValuation,
  computeQuarterlyRevenue,
  createInitialState,
  executeActiveIpo,
  getAcquisitionCost,
  getMacroCycleForQuarter,
  isEligibleForIpo,
  resolveQuarterEvent,
  submitQuarterActions,
} from './simulation';

describe('Zero-to-Exit economic engine (Phase 1 upgrade)', () => {
  it('initializes distinct starting profiles for all 4 industries with Q0 valuation', () => {
    for (const config of INDUSTRY_LIST) {
      const state = createInitialState(config.id);
      expect(state.industry).toBe(config.id);
      expect(state.quarter).toBe(1);
      expect(state.maxQuarters).toBe(16);
      expect(state.cash).toBe(config.initialCash);
      expect(state.equity).toBe(100);
      expect(state.phase).toBe('planning');
      expect(state.history).toHaveLength(1);
      expect(state.revenue).toBe(
        computeQuarterlyRevenue(
          config.initialUsers,
          config.initialProductScore,
          config.initialArpu,
          config.revenueBias,
        ),
      );
      expect(state.valuation).toBeGreaterThan(0);
      expect(state.history[0].valuation).toBe(state.valuation);
    }

    const fintech = createInitialState('fintech');
    const commerce = createInitialState('commerce');
    expect(fintech.cash).toBeGreaterThan(commerce.cash);
    expect(commerce.users).toBeGreaterThan(fintech.users);
  });

  it('calculates runway months accurately for burning and profitable states', () => {
    expect(calculateRunwayMonths(250_000, 15_000, 45_000)).toBeCloseTo(25, 2);
    expect(calculateRunwayMonths(100_000, 60_000, 45_000)).toBe(Infinity);
    expect(calculateRunwayMonths(0, 10_000, 45_000)).toBe(0);
  });

  it('tracks quarterly cashflow and valuation in QuarterSnapshot', () => {
    const initial = createInitialState('saas_ai');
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
    expect(latestSnapshot.valuation).toBe(next.valuation);
    expect(next.lastQuarterDelta?.valuation).toBe(
      next.valuation - initial.valuation,
    );
    expect(next.quarter).toBe(2);
    expect(next.phase).toBe('planning');
  });

  it('triggers bankruptcy immediately when cash <= 0', () => {
    const state = {
      ...createInitialState('saas_ai'),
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
    expect(next.valuation).toBe(0);
    expect(next.history[next.history.length - 1].valuation).toBe(0);
  });

  it('triggers burnout immediately when morale <= 0', () => {
    const state = {
      ...createInitialState('saas_ai'),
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
    expect(next.valuation).toBe(0);
    expect(next.history[next.history.length - 1].valuation).toBe(0);
  });

  it('enforces Seed, Series A unlock thresholds and locks fundraising after round 3', () => {
    const base = createInitialState('saas_ai');

    // Seed locked initially (fundingRound = 1, users = 120, productScore = 25)
    const seedLocked = getAvailableActions({ ...base, fundingRound: 1 }).find(
      (a) => a.definition.id === 'fundraise',
    );
    expect(seedLocked?.available).toBe(false);

    // Seed unlocked when users >= 350 or productScore >= 45
    const seedUnlocked = getAvailableActions({
      ...base,
      fundingRound: 1,
      productScore: 45,
    }).find((a) => a.definition.id === 'fundraise');
    expect(seedUnlocked?.available).toBe(true);

    // Series A locked until revenue >= 120K and productScore >= 65
    const seriesALocked = getAvailableActions({
      ...base,
      fundingRound: 2,
      revenue: 120_000,
      productScore: 60,
    }).find((a) => a.definition.id === 'fundraise');
    expect(seriesALocked?.available).toBe(false);

    const seriesAUnlocked = getAvailableActions({
      ...base,
      fundingRound: 2,
      revenue: 120_000,
      productScore: 65,
    }).find((a) => a.definition.id === 'fundraise');
    expect(seriesAUnlocked?.available).toBe(true);

    // Exhausted after all 3 rounds
    const exhausted = getAvailableActions({ ...base, fundingRound: 3 }).find(
      (a) => a.definition.id === 'fundraise',
    );
    expect(exhausted?.available).toBe(false);
  });

  it('handles fundraising valuation boost, equity dilution, and clamping within [1, 100]', () => {
    const initial = {
      ...createInitialState('fintech'),
      equity: 10,
    };
    const q1Actions = getAvailableActions(initial);
    const angel = q1Actions.find((a) => a.definition.id === 'fundraise');
    expect(angel?.available).toBe(true);
    expect(angel?.dynamicTags.some((t) => t.includes('Bội số định giá'))).toBe(true);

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
    expect(next.equity).toBeGreaterThanOrEqual(1);
    expect(next.equity).toBeLessThanOrEqual(100);
    expect(next.valuationMultiplierBonus).toBeGreaterThanOrEqual(0.4);
    expect(next.cash).toBeGreaterThan(400_000);
  });

  it('applies equityDelta and valuationMultiplierDelta from bridge/strategic events', () => {
    const bridgeEvent = MARKET_EVENTS.find((e) => e.id === 'bridge_round_offer')!;
    const base = createInitialState('edtech_health');
    const staged = {
      ...base,
      phase: 'event' as const,
      activeEvent: bridgeEvent,
      pendingActions: ['product_sprint', 'team_culture'] as [
        'product_sprint',
        'team_culture',
      ],
    };

    const next = resolveQuarterEvent(staged, 'accept_bridge');
    expect(next.equity).toBe(94);
    expect(next.valuationMultiplierBonus).toBe(0.3);
    expect(next.cash).toBeGreaterThan(base.cash);
  });

  it('prioritizes industry-preferred event categories when rng < 0.6', () => {
    const preferred = INDUSTRIES.fintech.preferredEventCategories;
    const { event } = pickMarketEvent([], preferred, () => 0.1);
    expect(preferred).toContain(event.category);
  });

  it('computes valuation bounded within [0, 1e12] and completes 16-quarter victory', () => {
    expect(computeCompanyValuation(1_000_000_000_000, 10_000, 100, 5)).toBe(
      1_000_000_000_000,
    );

    let state = createInitialState('saas_ai');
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
      const choiceIdx =
        duringEvent.activeEvent?.id === 'midgame_acquisition_offer' ? 1 : 0;
      state = resolveQuarterEvent(
        duringEvent,
        duringEvent.activeEvent!.choices[choiceIdx].id,
      );

      if (state.phase === 'gameover' && q < 16) {
        break;
      }
    }

    expect(state.phase).toBe('gameover');
    expect(state.endgame?.victory).toBe(true);
    expect(state.endgame?.quartersSurvived).toBe(16);
    expect(state.endgame?.valuation).toBe(state.valuation);
    expect(state.endgame?.founderPayout).toBe(
      Math.round(state.endgame!.valuation * (state.equity / 100)),
    );
    expect(['ipo', 'acquisition', 'sme']).toContain(state.endgame?.exitTier);
  });

  it('continues past Q16 in Endless Mode and rotates macro cycles every 8 quarters', () => {
    expect(getMacroCycleForQuarter(1, 'standard')).toBe('normal');
    expect(getMacroCycleForQuarter(1, 'endless')).toBe('boom');
    expect(getMacroCycleForQuarter(9, 'endless')).toBe('normal');
    expect(getMacroCycleForQuarter(17, 'endless')).toBe('recession');
    expect(getMacroCycleForQuarter(25, 'endless')).toBe('boom');

    let state = createInitialState('saas_ai', 'endless');
    for (let q = 1; q <= 18; q++) {
      const pair: ['product_sprint' | 'team_culture', 'growth_campaign' | 'b2b_sales'] =
        q % 3 === 0
          ? ['team_culture', 'b2b_sales']
          : ['product_sprint', 'growth_campaign'];
      const staged = submitQuarterActions(state, pair, () => 0.1);
      const choiceIdx =
        staged.activeEvent?.id === 'midgame_acquisition_offer' ? 1 : 0;
      state = resolveQuarterEvent(
        staged,
        staged.activeEvent!.choices[choiceIdx].id,
      );
      if (state.phase === 'gameover') break;
    }

    expect(state.phase).toBe('planning');
    expect(state.quarter).toBe(19);
    expect(state.macroCycle).toBe('recession');
  });

  it('supports AI competitors, competitive_strike, and M&A acquisition', () => {
    const initial = createInitialState('saas_ai');
    expect(initial.competitors).toHaveLength(3);

    const richState = { ...initial, cash: 2_000_000 };
    const target = richState.competitors[0];
    const cost = getAcquisitionCost(target);
    const afterMa = acquireCompetitor(richState, target.id);

    expect(afterMa.cash).toBe(richState.cash - cost);
    expect(afterMa.competitors[0].isAcquired).toBe(true);
    expect(afterMa.revenue).toBeGreaterThan(richState.revenue);
    expect(afterMa.valuation).toBeGreaterThan(richState.valuation);

    const staged = submitQuarterActions(
      afterMa,
      ['competitive_strike', 'product_sprint'],
      () => 0.2,
    );
    const afterQuarter = resolveQuarterEvent(
      staged,
      staged.activeEvent!.choices[0].id,
    );
    expect(afterQuarter.quarter).toBe(2);
  });

  it('supports Active IPO (endgame & post-IPO Endless), Viral Crash, and Midgame Acquisition Offer', () => {
    const ipoReady = {
      ...createInitialState('saas_ai'),
      quarter: 8,
      cash: 1_000_000,
      revenue: 600_000,
      productScore: 82,
      valuation: 20_000_000,
    };
    expect(isEligibleForIpo(ipoReady)).toBe(true);

    const endedIpo = executeActiveIpo(ipoReady, 'ambitious', false, 'NovaFlow AI');
    expect(endedIpo.phase).toBe('gameover');
    expect(endedIpo.endgame?.exitTier).toBe('ipo');
    expect(endedIpo.ipoTicker).toBe('NOVA');

    const endlessIpo = executeActiveIpo(ipoReady, 'conservative', true, 'NovaFlow AI');
    expect(endlessIpo.phase).toBe('planning');
    expect(endlessIpo.gameMode).toBe('endless');
    expect(endlessIpo.hasIpoed).toBe(true);

    // Viral spike crashes when productScore < 60
    const viralEvent = MARKET_EVENTS.find((e) => e.id === 'ai_viral_spike')!;
    const lowProdState = {
      ...createInitialState('saas_ai'),
      productScore: 30,
      phase: 'event' as const,
      activeEvent: viralEvent,
      pendingActions: ['growth_campaign', 'team_culture'] as [
        'growth_campaign',
        'team_culture',
      ],
    };
    const crashed = resolveQuarterEvent(lowProdState, 'ride_viral_wave');
    expect(crashed.users).toBeLessThan(lowProdState.users + 80);

    // Midgame Acquisition Offer ends immediately with acquired
    const acqEvent = MARKET_EVENTS.find((e) => e.id === 'midgame_acquisition_offer')!;
    const acqState = {
      ...createInitialState('saas_ai'),
      quarter: 7,
      valuation: 4_000_000,
      phase: 'event' as const,
      activeEvent: acqEvent,
      pendingActions: ['product_sprint', 'b2b_sales'] as [
        'product_sprint',
        'b2b_sales',
      ],
    };
    const sold = resolveQuarterEvent(acqState, 'accept_early_exit');
    expect(sold.phase).toBe('gameover');
    expect(sold.endgame?.exitTier).toBe('acquisition');
  });
});
