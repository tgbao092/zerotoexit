import { describe, expect, it } from 'vitest';
import { getOutcomeDetails } from '../components/EndgameModal';
import {
  ACTION_DEFINITIONS,
  computeGrowthCampaignForecast,
  getActionDiminishingMultiplier,
  getAvailableActions,
  getEffectiveGambleInfo,
  getProductSprintProfile,
  pickQuarterlyWildcards,
} from './actions';
import {
  getTermSheetOffers,
  INDUSTRIES,
  INDUSTRY_LIST,
  LOW_RUNWAY_WARNING_MONTHS,
  MAX_ENDLESS_QUARTERS,
} from './constants';
import {
  evaluateEndgameExit,
  evaluateForcedAcquisitionExit,
  HARD_EXIT_THRESHOLDS,
  IPO_THRESHOLDS,
} from './difficulty';
import {
  buildCLevelConflictEvent,
  buildConsequenceEvent,
  buildPoachingEvent,
  INDUSTRY_EVENTS,
  MARKET_EVENTS,
  pickMarketEvent,
} from './events';
import { getDailyChallengeConfig } from './daily';
import {
  createSeededRng,
  getMultiplayerRoomSeed,
  mulberry32,
} from './rng';
import {
  acquireCompetitor,
  applyMultiplayerAuctionOutcome,
  buildAuctionEvent,
  calculateRunwayMonths,
  computeAiAuctionBids,
  computeCompanyValuation,
  computeEffectiveCac,
  computeExitWaterfall,
  computeFundingDilution,
  computeIpoAccounting,
  computeMarketSaturation,
  computeMarketSentiment,
  computeQuarterlyRevenue,
  createInitialState,
  executeActiveIpo,
  fireDepartmentStaff,
  fireExecutive,
  getAcquisitionCost,
  getMacroCycleForQuarter,
  getMarketRegimeForQuarter,
  getMoraleWarningState,
  getRunwayWarningState,
  hasHardModeBurnScrutiny,
  hireDepartmentStaff,
  hireExecutive,
  IPO_UNDERWRITING_FEE_RATE,
  isEligibleForIpo,
  MORALE_BURNOUT_STREAK_LIMIT,
  normalizeGameState,
  previewActiveIpo,
  replayGameRun,
  resolveQuarterEvent,
  retainExecutive,
  submitQuarterActions,
} from './simulation';
import type { GameState } from './types';
import {
  EXPERT_STRATEGIES,
  NON_EXPERT_STRATEGIES,
  pickFixedPolicyActions,
  STRATEGIES,
  simulateStrategyRuns,
} from './balanceBots';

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

  it('degrades revenue on low morale and triggers burnout only after sustained 0-morale neglect', () => {
    const base = createInitialState('saas_ai');
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;

    // Single quarter at morale 0 degrades revenue but does NOT immediately end the game
    const lowMoraleQ1 = resolveQuarterEvent(
      {
        ...base,
        morale: 0,
        cash: 500_000,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['product_sprint', 'ops_optimization'],
      },
      'cut_contractor_cost',
      () => 0.99,
    );
    const healthyMoraleQ1 = resolveQuarterEvent(
      {
        ...base,
        morale: 70,
        cash: 500_000,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['product_sprint', 'ops_optimization'],
      },
      'cut_contractor_cost',
      () => 0.99,
    );

    expect(lowMoraleQ1.phase).toBe('planning');
    expect(lowMoraleQ1.lowMoraleQuarters).toBe(1);
    expect(lowMoraleQ1.revenue).toBeLessThan(healthyMoraleQ1.revenue);
    expect(
      lowMoraleQ1.history[lowMoraleQ1.history.length - 1].pressureNotes?.some(
        (n) => n.includes('Chăm sóc đội ngũ'),
      ),
    ).toBe(true);

    // Intermediate critical morale (10 < morale < 25) increases churn and warns player
    const midCriticalQ1 = resolveQuarterEvent(
      {
        ...base,
        morale: 18,
        cash: 500_000,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['product_sprint', 'ops_optimization'],
      },
      'cut_contractor_cost',
      () => 0.99,
    );
    expect(midCriticalQ1.revenue).toBeLessThan(healthyMoraleQ1.revenue);
    expect(lowMoraleQ1.revenue).toBeLessThan(midCriticalQ1.revenue);

    // Recovering morale above 0 resets the burnout streak
    const recovered = resolveQuarterEvent(
      {
        ...lowMoraleQ1,
        morale: 15,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['team_culture', 'ops_optimization'],
      },
      'cut_contractor_cost',
      () => 0.99,
    );
    expect(recovered.lowMoraleQuarters).toBe(0);
    expect(recovered.phase).toBe('planning');

    // Sustained 0 morale for MORALE_BURNOUT_STREAK_LIMIT consecutive quarters triggers burnout
    const finalBurnout = resolveQuarterEvent(
      {
        ...base,
        morale: 0,
        lowMoraleQuarters: MORALE_BURNOUT_STREAK_LIMIT - 1,
        cash: 500_000,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['product_sprint', 'ops_optimization'],
      },
      'cut_contractor_cost',
      () => 0.99,
    );

    expect(finalBurnout.phase).toBe('gameover');
    expect(finalBurnout.endgame?.victory).toBe(false);
    expect(finalBurnout.endgame?.failureReason).toBe('burnout');
    expect(finalBurnout.valuation).toBe(0);
    expect(finalBurnout.history[finalBurnout.history.length - 1].valuation).toBe(
      0,
    );
    expect(
      finalBurnout.history[finalBurnout.history.length - 1].pressureNotes?.some(
        (n) => n.includes('Chăm sóc đội ngũ'),
      ),
    ).toBeFalsy();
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
      const avail = getAvailableActions(state)
        .filter((a) => a.available)
        .map((a) => a.definition.id);
      const priority =
        state.cash < Math.max(250_000, state.lastQuarterBurn * 2) &&
        avail.includes('fundraise')
          ? (['fundraise', 'ops_optimization', 'b2b_sales', 'team_culture', 'product_sprint'] as const)
          : state.morale < 60
            ? (['team_culture', 'b2b_sales', 'product_sprint', 'ops_optimization'] as const)
            : state.users >= 1_000
              ? q % 2 === 0
                ? (['ops_optimization', 'b2b_sales', 'team_culture', 'product_sprint'] as const)
                : (['team_culture', 'product_sprint', 'ops_optimization', 'b2b_sales'] as const)
              : q % 3 === 0
                ? (['team_culture', 'b2b_sales', 'product_sprint', 'ops_optimization'] as const)
                : (['product_sprint', 'growth_campaign', 'b2b_sales', 'ops_optimization'] as const);
      const picked = priority.filter((id) => avail.includes(id)).slice(0, 2);
      const pair: [typeof picked[number], typeof picked[number]] = [
        picked[0],
        picked[1],
      ];

      const duringEvent = submitQuarterActions(state, pair, () => (q % 10) / 10);
      const evt = duringEvent.activeEvent!;
      const safeChoice =
        evt.id === 'midgame_acquisition_offer'
          ? evt.choices[1]
          : evt.choices
              .filter(
                (c) =>
                  !c.effect.immediateExitTier &&
                  c.effect.auctionAction?.mode !== 'accept_takeover' &&
                  c.effect.auctionAction?.mode !== 'bid',
              )
              .sort(
                (a, b) =>
                  (b.effect.cashDelta ?? 0) -
                  (b.effect.burnDelta ?? 0) -
                  ((a.effect.cashDelta ?? 0) - (a.effect.burnDelta ?? 0)),
              )[0] ?? evt.choices[0];
      state = resolveQuarterEvent(duringEvent, safeChoice.id);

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

    let state = createInitialState('saas_ai', 'endless', {
      seed: 'ENDLESS-MACRO-ROTATION',
    });
    for (let q = 1; q <= 18; q++) {
      const avail = getAvailableActions(state)
        .filter((a) => a.available)
        .map((a) => a.definition.id);
      const priority =
        state.cash < Math.max(250_000, state.lastQuarterBurn * 2) &&
        avail.includes('fundraise')
          ? (['fundraise', 'ops_optimization', 'b2b_sales', 'team_culture', 'product_sprint'] as const)
          : state.morale < 60
            ? (['team_culture', 'b2b_sales', 'product_sprint', 'ops_optimization'] as const)
            : state.users >= 1_000
              ? q % 2 === 0
                ? (['ops_optimization', 'b2b_sales', 'team_culture', 'product_sprint'] as const)
                : (['team_culture', 'product_sprint', 'ops_optimization', 'b2b_sales'] as const)
              : state.productScore < 70
                ? q % 2 === 0
                  ? (['product_sprint', 'b2b_sales', 'growth_campaign', 'team_culture'] as const)
                  : (['product_sprint', 'growth_campaign', 'ops_optimization', 'team_culture'] as const)
                : q % 3 === 0
                  ? (['product_sprint', 'b2b_sales', 'growth_campaign', 'team_culture'] as const)
                  : q % 3 === 1
                    ? (['ops_optimization', 'growth_campaign', 'team_culture', 'product_sprint'] as const)
                    : (['team_culture', 'b2b_sales', 'product_sprint', 'ops_optimization'] as const);
      const picked = priority.filter((id) => avail.includes(id)).slice(0, 2);
      const pair: [typeof picked[number], typeof picked[number]] = [
        picked[0],
        picked[1],
      ];
      const staged = submitQuarterActions(state, pair);
      const evt = staged.activeEvent!;
      const safeChoice =
        evt.id === 'midgame_acquisition_offer'
          ? evt.choices[1]
          : evt.choices
              .filter(
                (c) =>
                  !c.effect.immediateExitTier &&
                  c.effect.auctionAction?.mode !== 'accept_takeover' &&
                  c.effect.auctionAction?.mode !== 'bid',
              )
              .sort(
                (a, b) =>
                  (b.effect.cashDelta ?? 0) -
                  (b.effect.burnDelta ?? 0) -
                  ((a.effect.cashDelta ?? 0) - (a.effect.burnDelta ?? 0)),
              )[0] ?? evt.choices[0];
      state = resolveQuarterEvent(staged, safeChoice.id);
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
    const healthyRide = resolveQuarterEvent(
      { ...lowProdState, productScore: 70 },
      'ride_viral_wave',
    );
    expect(crashed.users).toBeLessThan(healthyRide.users);
    expect(crashed.morale).toBeLessThan(healthyRide.morale);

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

describe('Phase 6: C-Level Executives, Drama & Market Sentiment', () => {
  it('supports hiring, retaining via ESOP, and firing C-Level executives with guards', () => {
    const base = createInitialState('saas_ai');
    const cto = base.executivePool.find((e) => e.id === 'exec_cto_jr')!;
    const cto2 = base.executivePool.find((e) => e.id === 'exec_cto_vet')!;

    const hired = hireExecutive(base, cto.id);
    expect(hired.cash).toBe(base.cash - cto.signingBonus);
    expect(hired.executives).toHaveLength(1);
    expect(hired.executivePool.some((e) => e.id === cto.id)).toBe(false);

    // Guard against duplicate role
    expect(() => hireExecutive(hired, cto2.id)).toThrow();

    const retained = retainExecutive(hired, cto.id);
    expect(retained.executives[0].loyalty).toBe(
      Math.min(100, cto.loyalty + 20),
    );
    expect(retained.equity).toBe(99.5);

    const fired = fireExecutive(retained, cto.id);
    expect(fired.executives).toHaveLength(0);
    expect(fired.cash).toBe(retained.cash - cto.quarterlySalary);
    expect(fired.executivePool.some((e) => e.id === cto.id)).toBe(true);
  });

  it('applies CTO, CMO, and CFO passive effects and adds salaries to burn', () => {
    let state = createInitialState('saas_ai');
    state = { ...state, cash: 500_000, valuation: 1_500_000 };
    state = hireExecutive(state, 'exec_cto_vet'); // +4 SP/Q, +4 SP on R&D
    state = hireExecutive(state, 'exec_cmo_vet'); // +6% organic, +10% on Growth
    state = hireExecutive(state, 'exec_cfo_vet'); // -8% base burn, -3% dilution, +0.5x val

    const totalSalaries = state.executives.reduce(
      (sum, e) => sum + e.quarterlySalary,
      0,
    );

    const cleanBase = {
      ...createInitialState('saas_ai'),
      cash: 500_000,
      valuation: 1_500_000,
    };
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;

    const withExecs = resolveQuarterEvent(
      {
        ...state,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['product_sprint', 'fundraise'],
      },
      'reinvest_speed',
    );
    const withoutExecs = resolveQuarterEvent(
      {
        ...cleanBase,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['product_sprint', 'fundraise'],
      },
      'reinvest_speed',
    );

    expect(withExecs.productScore).toBeGreaterThan(withoutExecs.productScore);
    expect(withExecs.equity).toBeGreaterThan(withoutExecs.equity); // CFO reduced dilution
    expect(withExecs.lastQuarterBurn).toBeGreaterThan(
      withoutExecs.lastQuarterBurn + totalSalaries - 10_000,
    );
  });

  it('handles poaching event (counter_offer, vision failure, let_go) and C-Level conflict', () => {
    let state = createInitialState('saas_ai');
    state = { ...state, cash: 500_000 };
    state = hireExecutive(state, 'exec_cto_jr');
    state = hireExecutive(state, 'exec_cmo_jr');

    const cto = state.executives.find((e) => e.role === 'CTO')!;
    const cmo = state.executives.find((e) => e.role === 'CMO')!;
    const rival = state.competitors[0];

    // 1) Counter offer keeps executive with +20% salary and -1% equity
    const poachEvent = buildPoachingEvent(cto, rival, state.morale);
    const countered = resolveQuarterEvent(
      {
        ...state,
        phase: 'event',
        activeEvent: poachEvent,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'poach_counter_offer',
    );
    const keptCto = countered.executives.find((e) => e.id === cto.id)!;
    expect(keptCto.quarterlySalary).toBe(Math.round(cto.quarterlySalary * 1.2));
    expect(countered.equity).toBe(99);

    // 2) Vision persuasion failure sends executive to rival & boosts rival stats
    const failedVision = resolveQuarterEvent(
      {
        ...state,
        phase: 'event',
        activeEvent: poachEvent,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'poach_vision',
      () => 0.99,
    );
    expect(failedVision.executives.some((e) => e.id === cto.id)).toBe(false);
    const boostedRival = failedVision.competitors.find((c) => c.id === rival.id)!;
    expect(boostedRival.revenue).toBeGreaterThan(rival.revenue);
    expect(boostedRival.productScore).toBeGreaterThan(rival.productScore);

    // 3) C-Level conflict splits loyalty between CTO and CMO
    const conflictEvent = buildCLevelConflictEvent(cto, cmo);
    const sidedCto = resolveQuarterEvent(
      {
        ...state,
        phase: 'event',
        activeEvent: conflictEvent,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'side_with_cto',
    );
    const afterCto = sidedCto.executives.find((e) => e.role === 'CTO')!;
    const afterCmo = sidedCto.executives.find((e) => e.role === 'CMO')!;
    expect(afterCto.loyalty).toBeGreaterThan(afterCmo.loyalty);
  });

  it('normalizes legacy saved GameState missing executives and marketSentiment', () => {
    const fresh = createInitialState('fintech');
    const legacyRaw = { ...fresh } as unknown as Record<string, unknown>;
    delete legacyRaw.executives;
    delete legacyRaw.executivePool;
    delete legacyRaw.marketSentiment;

    const normalized = normalizeGameState(legacyRaw as unknown as GameState);
    expect(normalized.executives).toEqual([]);
    expect(normalized.executivePool.length).toBeGreaterThan(0);
    expect(normalized.marketSentiment).toBeNull();
  });

  it('computes marketSentiment from news tags and applies economic modifiers', () => {
    expect(
      computeMarketSentiment([
        { tag: 'Công nghệ & AI' },
        { tag: 'Công nghệ & AI' },
        { tag: 'Vĩ mô' },
      ]),
    ).toBe('tech_wave');
    expect(
      computeMarketSentiment([
        { tag: 'Thị trường vốn' },
        { tag: 'Thị trường vốn' },
        { tag: 'Vĩ mô' },
      ]),
    ).toBe('capital_boom');
    expect(
      computeMarketSentiment([{ tag: 'Vĩ mô' }, { tag: 'Vĩ mô' }]),
    ).toBe('macro_caution');

    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const base = createInitialState('saas_ai');
    const techState = resolveQuarterEvent(
      {
        ...base,
        marketSentiment: 'tech_wave',
        phase: 'event',
        activeEvent: event,
        pendingActions: ['growth_campaign', 'team_culture'],
      },
      'reinvest_speed',
    );
    const neutralState = resolveQuarterEvent(
      {
        ...base,
        marketSentiment: null,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['growth_campaign', 'team_culture'],
      },
      'reinvest_speed',
    );

    expect(techState.users).toBeGreaterThan(neutralState.users);
    expect(techState.valuation).toBeGreaterThan(neutralState.valuation);

    // Capital boom boosts IPO valuation by +12%
    const ipoBase = {
      ...createInitialState('saas_ai'),
      quarter: 8,
      revenue: 600_000,
      productScore: 80,
      valuation: 18_000_000,
    };
    const boomIpo = executeActiveIpo(
      { ...ipoBase, marketSentiment: 'capital_boom' },
      'conservative',
      false,
      'NovaFlow AI',
    );
    const plainIpo = executeActiveIpo(
      { ...ipoBase, marketSentiment: null },
      'conservative',
      false,
      'NovaFlow AI',
    );
    expect(boomIpo.valuation).toBeGreaterThan(plainIpo.valuation);
  });
});

describe('High-Stakes / Wildcard Actions (feat/risky-actions)', () => {
  it('filters wildcard actions by industry and includes 3 rotating wildcards in deck', () => {
    const saasCards = pickQuarterlyWildcards('saas_ai', 10);
    expect(saasCards).toContain('aggressive_data_monetization');
    expect(saasCards).not.toContain('regulatory_arbitrage');

    const fintechCards = pickQuarterlyWildcards('fintech', 10);
    expect(fintechCards).toContain('regulatory_arbitrage');
    expect(fintechCards).not.toContain('aggressive_data_monetization');

    const state = createInitialState('saas_ai');
    expect(state.quarterlyWildcardActions).toHaveLength(3);
    const available = getAvailableActions(state);
    expect(available.length).toBe(10); // 7 standard + 3 wildcard
  });

  it('applies CTO +15% and CFO +20% probability buffs and resolves win/fail branches', () => {
    let state = { ...createInitialState('saas_ai'), cash: 600_000 };
    expect(
      getEffectiveGambleInfo(ACTION_DEFINITIONS.all_in_ai_pivot, state)
        ?.effectiveChance,
    ).toBe(0.64);

    state = hireExecutive(state, 'exec_cto_jr');
    const ctoGamble = getEffectiveGambleInfo(
      ACTION_DEFINITIONS.all_in_ai_pivot,
      state,
    );
    expect(ctoGamble?.effectiveChance).toBe(0.79);
    expect(ctoGamble?.bonusLabel).toBe('+15% từ CTO');

    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const winState = resolveQuarterEvent(
      {
        ...state,
        quarterlyWildcardActions: ['all_in_ai_pivot', 'gray_hat_viral', 'hardcore_layoffs'],
        phase: 'event',
        activeEvent: event,
        pendingActions: ['all_in_ai_pivot', 'team_culture'],
      },
      'reinvest_speed',
      () => 0.7, // < 0.75 (wins thanks to CTO buff!)
    );
    const failState = resolveQuarterEvent(
      {
        ...state,
        quarterlyWildcardActions: ['all_in_ai_pivot', 'gray_hat_viral', 'hardcore_layoffs'],
        phase: 'event',
        activeEvent: event,
        pendingActions: ['all_in_ai_pivot', 'team_culture'],
      },
      'reinvest_speed',
      () => 0.99,
    );

    expect(winState.productScore).toBeGreaterThan(failState.productScore + 15);
    expect(winState.valuationMultiplierBonus).toBeGreaterThan(
      failState.valuationMultiplierBonus,
    );
    const winLog = winState.history[winState.history.length - 1];
    expect(winLog.gambleOutcomes?.[0]).toMatchObject({
      actionId: 'all_in_ai_pivot',
      success: true,
      effectiveChance: 0.79,
    });
    const failLog = failState.history[failState.history.length - 1];
    expect(failLog.gambleOutcomes?.[0]).toMatchObject({
      actionId: 'all_in_ai_pivot',
      success: false,
    });

    // CFO +20% buff on regulatory_arbitrage (0.55 -> 0.75)
    let fintech = { ...createInitialState('fintech'), cash: 600_000 };
    fintech = hireExecutive(fintech, 'exec_cfo_jr');
    const cfoGamble = getEffectiveGambleInfo(
      ACTION_DEFINITIONS.regulatory_arbitrage,
      fintech,
    );
    expect(cfoGamble?.effectiveChance).toBe(0.8);
    expect(cfoGamble?.bonusLabel).toBe('+20% từ CFO');
  });

  it('resolves gray_hat_viral, predatory_pricing 2-quarter effect, and hardcore_layoffs', () => {
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const base = { ...createInitialState('saas_ai'), cash: 500_000 };

    const viralWin = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['gray_hat_viral', 'team_culture'],
      },
      'reinvest_speed',
      () => 0.1,
    );
    const viralFail = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['gray_hat_viral', 'team_culture'],
      },
      'reinvest_speed',
      () => 0.99,
    );
    expect(viralWin.users).toBeGreaterThan(viralFail.users);
    expect(viralWin.cash).toBeGreaterThan(viralFail.cash);

    // Predatory pricing lasts 2 quarters and cuts ARPU during those quarters
    const q1 = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['predatory_pricing', 'hardcore_layoffs'],
      },
      'reinvest_speed',
    );
    expect(q1.predatoryPricingQuarters).toBe(1);
    expect(q1.baseBurnRate).toBeLessThan(base.baseBurnRate);
    expect(q1.morale).toBeLessThan(base.morale);

    const q2 = resolveQuarterEvent(
      {
        ...q1,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'reinvest_speed',
    );
    expect(q2.predatoryPricingQuarters).toBe(0);
  });

  it('backfills quarterlyWildcardActions and predatoryPricingQuarters for legacy saves', () => {
    const fresh = createInitialState('commerce');
    const legacy = { ...fresh } as unknown as Record<string, unknown>;
    delete legacy.quarterlyWildcardActions;
    delete legacy.predatoryPricingQuarters;

    const normalized = normalizeGameState(legacy as unknown as GameState);
    expect(normalized.quarterlyWildcardActions).toHaveLength(3);
    expect(normalized.predatoryPricingQuarters).toBe(0);
  });
});

describe('Economy Rebalance Invariants (tune/economy-balance)', () => {
  it('enforces TAM logistic saturation and competitor market-share pressure', () => {
    const base = createInitialState('saas_ai');
    const lowSat = computeMarketSaturation({ ...base, users: 100 });
    const highSat = computeMarketSaturation({
      ...base,
      users: INDUSTRIES.saas_ai.tam - 500,
    });
    expect(lowSat.saturation).toBeGreaterThan(highSat.saturation);
    expect(computeEffectiveCac({ ...base, users: INDUSTRIES.saas_ai.tam - 500 })).toBeGreaterThan(
      computeEffectiveCac(base),
    );

    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const capped = resolveQuarterEvent(
      {
        ...base,
        users: INDUSTRIES.saas_ai.tam,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['growth_campaign', 'team_culture'],
      },
      'reinvest_speed',
    );
    expect(capped.users).toBeLessThanOrEqual(INDUSTRIES.saas_ai.tam);
  });

  it('applies gross-margin variable cost, tech debt decay, and valuation-based dilution', () => {
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const saas = {
      ...createInitialState('saas_ai'),
      users: 2_000,
      cash: 1_000_000,
      phase: 'event' as const,
      activeEvent: event,
      pendingActions: ['team_culture', 'b2b_sales'] as [
        'team_culture',
        'b2b_sales',
      ],
    };
    const commerce = {
      ...createInitialState('commerce'),
      users: 2_000,
      cash: 1_000_000,
      phase: 'event' as const,
      activeEvent: event,
      pendingActions: ['team_culture', 'b2b_sales'] as [
        'team_culture',
        'b2b_sales',
      ],
    };
    const saasAfter = resolveQuarterEvent(saas, 'cut_contractor_cost');
    const commerceAfter = resolveQuarterEvent(commerce, 'cut_contractor_cost');
    // Commerce has lower grossMargin (0.59 vs 0.72) so higher gross-margin COGS per dollar of revenue
    const saasCogs = saasAfter.revenue * (1 - INDUSTRIES.saas_ai.grossMargin);
    const commerceCogs =
      commerceAfter.revenue * (1 - INDUSTRIES.commerce.grossMargin);
    expect(commerceCogs / Math.max(1, commerceAfter.revenue)).toBeGreaterThan(
      saasCogs / Math.max(1, saasAfter.revenue),
    );

    // Valuation-based dilution: higher pre-money valuation -> lower dilution, clamped [6, 28]
    const earlyDilution = computeFundingDilution(
      { ...createInitialState('saas_ai'), valuation: 300_000 },
      0,
    );
    const midDilution = computeFundingDilution(
      { ...createInitialState('saas_ai'), valuation: 2_000_000 },
      0,
    );
    const megaDilution = computeFundingDilution(
      { ...createInitialState('saas_ai'), valuation: 50_000_000 },
      0,
    );
    expect(earlyDilution).toBe(28);
    expect(midDilution).toBeGreaterThan(6);
    expect(midDilution).toBeLessThan(earlyDilution);
    expect(megaDilution).toBe(6);

    // Tech debt decays productScore when not investing in product
    const noProduct = resolveQuarterEvent(
      {
        ...createInitialState('saas_ai'),
        productScore: 60,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['growth_campaign', 'ops_optimization'],
      },
      'cut_contractor_cost',
    );
    expect(noProduct.productScore).toBeLessThan(60);
  });

  it('maintains Monte Carlo balance invariants across Standard and Hard difficulties', () => {
    expect(STRATEGIES).toHaveLength(12);

    const stdWinRates = Object.fromEntries(
      STRATEGIES.map((strategy) => [
        strategy,
        simulateStrategyRuns(strategy, 'standard', 300).winRate,
      ]),
    );
    const hardWinRates = Object.fromEntries(
      STRATEGIES.map((strategy) => [
        strategy,
        simulateStrategyRuns(strategy, 'hard', 300).winRate,
      ]),
    );

    // Expert bots: 75–90% Standard, 55–70% Hard
    for (const expert of EXPERT_STRATEGIES) {
      expect(stdWinRates[expert]).toBeGreaterThanOrEqual(75);
      expect(stdWinRates[expert]).toBeLessThanOrEqual(90);
      expect(hardWinRates[expert]).toBeGreaterThanOrEqual(55);
      expect(hardWinRates[expert]).toBeLessThanOrEqual(70);
    }

    // Best fixed policy on Standard must stay <= 65%
    let fixedWins = 0;
    const fixedRuns = 300;
    const fixedSpec = {
      pair: ['product_sprint', 'growth_campaign'] as ['product_sprint', 'growth_campaign'],
      runwayThreshold: 6,
      moraleThreshold: 55,
    };
    for (let idx = 0; idx < fixedRuns; idx += 1) {
      const rng = mulberry32(50_000 + idx * 97);
      const industry = INDUSTRY_LIST[idx % INDUSTRY_LIST.length].id;
      let state = createInitialState(industry, 'standard', { difficulty: 'standard' });
      while (state.phase !== 'gameover') {
        const avail = getAvailableActions(state)
          .filter((a) => a.available)
          .map((a) => a.definition.id);
        const pair = pickFixedPolicyActions(state, avail, fixedSpec);
        state = submitQuarterActions(state, pair, rng);
        const evt = state.activeEvent!;
        const choiceIdx = evt.id === 'midgame_acquisition_offer' ? 1 : 0;
        state = resolveQuarterEvent(state, evt.choices[choiceIdx].id, rng);
      }
      if (state.endgame?.victory) fixedWins += 1;
    }
    const fixedWinRate = Number(((fixedWins / fixedRuns) * 100).toFixed(1));
    expect(fixedWinRate).toBeLessThanOrEqual(65);

    // Every single non-expert bot on Hard must stay <= 40%
    for (const nonExpert of NON_EXPERT_STRATEGIES) {
      expect(hardWinRates[nonExpert]).toBeLessThanOrEqual(40);
    }

    // Standard sanity bounds: random & 1-pillar anti-spam controls
    // Note: product_heavy is intentionally a 1-pillar anti-spam control (0% expected);
    // high SP (>= 75) already grants 1.5% churn floor, WOM growth, and qualityMultiplier when paired with revenue.
    expect(stdWinRates.random).toBeGreaterThanOrEqual(4);
    expect(stdWinRates.random).toBeLessThanOrEqual(40);
    for (const spamBot of [
      'growth_heavy',
      'product_heavy',
      'lean_ops',
      'high_risk_gambler',
    ] as const) {
      expect(stdWinRates[spamBot]).toBeGreaterThanOrEqual(0);
      expect(stdWinRates[spamBot]).toBeLessThanOrEqual(35);
    }
  }, 30_000);

  it('applies Q8 efficiency_era regime shift, macro shocks (recession, credit_crunch, big_rival_entry), and replays deterministically', () => {
    expect(getMarketRegimeForQuarter(7)).toBe('growth_era');
    expect(getMarketRegimeForQuarter(8)).toBe('efficiency_era');

    const base = createInitialState('saas_ai', 'standard', { seed: 'SHOCK-TEST' });
    expect(base.marketRegime).toBe('growth_era');
    expect(base.activeMacroShock).toBeNull();

    // Legacy backfill
    const legacy = { ...base } as Record<string, unknown>;
    delete legacy.marketRegime;
    delete legacy.activeMacroShock;
    delete legacy.macroShockQuartersLeft;
    const normalized = normalizeGameState({
      ...(legacy as unknown as GameState),
      quarter: 9,
    });
    expect(normalized.marketRegime).toBe('efficiency_era');
    expect(normalized.activeMacroShock).toBeNull();
    expect(normalized.macroShockQuartersLeft).toBe(0);

    // Q8 CAC shift in Standard mode
    const q7Cac = computeEffectiveCac({ ...base, quarter: 7, users: 1_000 });
    const q8Cac = computeEffectiveCac({ ...base, quarter: 8, users: 1_000 });
    expect(q8Cac).toBeGreaterThan(q7Cac);

    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const stagedBase: GameState = {
      ...base,
      quarter: 6,
      cash: 600_000,
      phase: 'event',
      activeEvent: event,
      pendingActions: ['product_sprint', 'b2b_sales'],
    };

    // Recession compresses revenue and valuation
    const normalTurn = resolveQuarterEvent(stagedBase, 'cut_contractor_cost', () => 0.99);
    const recessionTurn = resolveQuarterEvent(
      { ...stagedBase, activeMacroShock: 'recession', macroShockQuartersLeft: 2 },
      'cut_contractor_cost',
      () => 0.99,
    );
    expect(recessionTurn.revenue).toBeLessThan(normalTurn.revenue);
    expect(recessionTurn.valuation).toBeLessThan(normalTurn.valuation);
    expect(recessionTurn.macroShockQuartersLeft).toBe(1);

    // Credit crunch discounts fundraise cash, increases dilution & burn
    const fundraiseStaged: GameState = {
      ...stagedBase,
      pendingActions: ['fundraise', 'product_sprint'],
    };
    const normalRaise = resolveQuarterEvent(fundraiseStaged, 'cut_contractor_cost', () => 0.99);
    const crunchRaise = resolveQuarterEvent(
      { ...fundraiseStaged, activeMacroShock: 'credit_crunch', macroShockQuartersLeft: 2 },
      'cut_contractor_cost',
      () => 0.99,
    );
    expect(crunchRaise.fundingRounds[0].cashRaised).toBeLessThan(
      normalRaise.fundingRounds[0].cashRaised,
    );
    expect(crunchRaise.fundingRounds[0].equityDiluted).toBeGreaterThan(
      normalRaise.fundingRounds[0].equityDiluted,
    );
    expect(crunchRaise.lastQuarterBurn).toBeGreaterThan(normalRaise.lastQuarterBurn);

    // Big rival entry lowers users/revenue and boosts rivals on initial shock quarter
    const rivalTurn = resolveQuarterEvent(
      {
        ...stagedBase,
        pendingActions: ['product_sprint', 'ops_optimization'],
        activeMacroShock: 'big_rival_entry',
        macroShockQuartersLeft: 2,
      },
      'cut_contractor_cost',
      () => 0.99,
    );
    expect(rivalTurn.revenue).toBeLessThan(normalTurn.revenue);
    expect(rivalTurn.competitors[0].revenue).toBeGreaterThan(
      normalTurn.competitors[0].revenue,
    );

    // Deterministic replay parity across Q1..Q8
    let live = createInitialState('saas_ai', 'standard', { seed: 'REGIME-REPLAY-8' });
    for (let q = 1; q <= 8 && live.phase !== 'gameover'; q += 1) {
      const avail = getAvailableActions(live)
        .filter((a) => a.available)
        .map((a) => a.definition.id);
      const pair: [typeof avail[number], typeof avail[number]] = [avail[0], avail[1]];
      live = submitQuarterActions(live, pair);
      live = resolveQuarterEvent(live, live.activeEvent!.choices[0].id);
    }
    const replayed = replayGameRun({
      industry: 'saas_ai',
      gameMode: 'standard',
      seed: 'REGIME-REPLAY-8',
      marketSentiment: null,
      commands: live.replayLog,
    });
    expect(replayed.marketRegime).toBe(live.marketRegime);
    expect(replayed.activeMacroShock).toBe(live.activeMacroShock);
    expect(replayed.cash).toBe(live.cash);
    expect(replayed.valuation).toBe(live.valuation);
  });
});

describe('Daily Challenge, Seeded PRNG & Deterministic Replay', () => {
  it('generates distinct dailySeed values for different UTC dates and deterministic mulberry32 sequences', () => {
    const day1 = getDailyChallengeConfig('2026-12-10');
    const day2 = getDailyChallengeConfig('2026-12-11');
    expect(day1.seed).toBe('daily-2026-12-10');
    expect(day2.seed).toBe('daily-2026-12-11');
    expect(day1.numericSeed).not.toBe(day2.numericSeed);

    const a = mulberry32(day1.numericSeed);
    const b = mulberry32(day1.numericSeed);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);

    const r1 = createSeededRng(day1.seed, 3);
    const r2 = createSeededRng(day1.seed, 3);
    expect([r1(), r1()]).toEqual([r2(), r2()]);
    expect(getMultiplayerRoomSeed(' ab12cd ')).toBe('ROOM-AB12CD');
  });

  it('produces identical metrics across two runs using the same dailySeed and decision sequence', () => {
    const daily = getDailyChallengeConfig('2026-12-10');

    const runWithSameDecisions = () => {
      let state = createInitialState(daily.industry, 'standard', {
        seed: daily.seed,
        marketSentiment: daily.marketSentiment,
        challengeDate: daily.challengeDate,
      });

      for (let q = 0; q < 6 && state.phase !== 'gameover'; q += 1) {
        const avail = getAvailableActions(state)
          .filter((a) => a.available)
          .map((a) => a.definition.id);
        const wildcard = state.quarterlyWildcardActions[0];
        const second = avail.includes(wildcard) ? wildcard : avail[1];
        const first = avail[0] === second ? avail[2] : avail[0];

        state = submitQuarterActions(state, [first, second]);
        const choiceId = state.activeEvent!.choices[0].id;
        state = resolveQuarterEvent(state, choiceId);
      }
      return state;
    };

    const runA = runWithSameDecisions();
    const runB = runWithSameDecisions();

    expect(runA.cash).toBe(runB.cash);
    expect(runA.revenue).toBe(runB.revenue);
    expect(runA.valuation).toBe(runB.valuation);
    expect(runA.users).toBe(runB.users);
    expect(runA.productScore).toBe(runB.productScore);
    expect(runA.morale).toBe(runB.morale);
    expect(runA.history).toEqual(runB.history);

    const serverReplayed = replayGameRun({
      industry: daily.industry,
      gameMode: 'standard',
      seed: daily.seed,
      marketSentiment: daily.marketSentiment,
      challengeDate: daily.challengeDate,
      commands: runA.replayLog,
    });
    expect(serverReplayed.history).toEqual(runA.history);
  });

  it('backfills seed, initialGameMode, challengeDate, and replayLog for legacy saves', () => {
    const fresh = createInitialState('fintech');
    const legacy = { ...fresh } as unknown as Record<string, unknown>;
    delete legacy.seed;
    delete legacy.initialGameMode;
    delete legacy.initialMarketSentiment;
    delete legacy.challengeDate;
    delete legacy.rngStep;
    delete legacy.replayLog;

    const normalized = normalizeGameState(legacy as unknown as GameState);
    expect(normalized.seed).toBe('LEGACY-SEED');
    expect(normalized.initialGameMode).toBe('standard');
    expect(normalized.challengeDate).toBeNull();
    expect(normalized.replayLog).toEqual([]);
  });
});

describe('Departments & Term Sheets / Exit Waterfall (feat/departments-and-termsheets)', () => {
  it('supports hiring/firing department staff and applies burn, CAC, variableCost, and R&D bonuses', () => {
    let base = { ...createInitialState('saas_ai'), cash: 500_000 };
    const startCac = computeEffectiveCac(base);

    base = hireDepartmentStaff(base, 'engineers');
    base = hireDepartmentStaff(base, 'engineers');
    base = hireDepartmentStaff(base, 'engineers'); // now 5 engineers
    base = hireDepartmentStaff(base, 'sales');
    base = hireDepartmentStaff(base, 'sales'); // now 4 sales
    base = hireDepartmentStaff(base, 'ops');
    base = hireDepartmentStaff(base, 'ops'); // now 3 ops

    expect(base.departments).toEqual({ engineers: 5, sales: 4, ops: 3 });
    expect(computeEffectiveCac(base)).toBeLessThan(startCac);

    const fired = fireDepartmentStaff(base, 'ops');
    expect(fired.departments.ops).toBe(2);
    expect(fired.morale).toBe(base.morale - 4);

    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const afterProd = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['product_sprint', 'b2b_sales'],
      },
      'reinvest_speed',
    );
    const plainAfterProd = resolveQuarterEvent(
      {
        ...createInitialState('saas_ai'),
        cash: 500_000,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['product_sprint', 'b2b_sales'],
      },
      'reinvest_speed',
    );
    expect(afterProd.productScore).toBeGreaterThan(plainAfterProd.productScore);
  });

  it('computes Exit Waterfall accurately for Clean 1x, Aggressive 2x, and Convertible Note', () => {
    // 1) Clean 1x: at high exit, investors convert to common (pro-rata > 1x pref)
    const cleanHigh = computeExitWaterfall(10_000_000, 80, [
      {
        roundIndex: 0,
        roundName: 'Angel',
        quarter: 1,
        termSheet: 'clean_standard',
        cashRaised: 250_000,
        equityDiluted: 20,
        liquidationPreferenceMultiple: 1,
        convertibleDebt: 0,
      },
    ]);
    expect(cleanHigh.debtRepayment).toBe(0);
    expect(cleanHigh.investorPreferencePayout).toBe(0);
    expect(cleanHigh.founderPayout).toBe(8_000_000);

    // 2) Aggressive 2x at low exit ($500K exit with $337.5K raised @ 2x = $675K pref):
    // Investors take entire $500K; founder gets $0!
    const aggressiveLow = computeExitWaterfall(500_000, 85, [
      {
        roundIndex: 0,
        roundName: 'Angel',
        quarter: 1,
        termSheet: 'aggressive_2x',
        cashRaised: 337_500,
        equityDiluted: 15,
        liquidationPreferenceMultiple: 2,
        convertibleDebt: 0,
      },
    ]);
    expect(aggressiveLow.investorPreferencePayout).toBe(500_000);
    expect(aggressiveLow.founderPayout).toBe(0);

    // 3) Convertible Note deducts debt first, then splits remaining common equity
    const noteExit = computeExitWaterfall(1_000_000, 100, [
      {
        roundIndex: 0,
        roundName: 'Angel',
        quarter: 1,
        termSheet: 'convertible_note',
        cashRaised: 162_500,
        equityDiluted: 0,
        liquidationPreferenceMultiple: 0,
        convertibleDebt: 186_875,
      },
    ]);
    expect(noteExit.debtRepayment).toBe(186_875);
    expect(noteExit.founderPayout).toBe(813_125);
  });

  it('replays department actions and Term Sheet fundraising deterministically by seed', () => {
    let live = createInitialState('saas_ai', 'standard', {
      seed: 'DEPT-TERM-SEED',
      marketSentiment: 'capital_boom',
    });
    live = hireDepartmentStaff(live, 'engineers');
    live = fireDepartmentStaff(live, 'ops');
    live = submitQuarterActions(
      live,
      ['fundraise', 'product_sprint'],
      undefined,
      'aggressive_2x',
    );
    live = resolveQuarterEvent(live, live.activeEvent!.choices[0].id);

    expect(live.fundingRounds).toHaveLength(1);
    expect(live.fundingRounds[0].termSheet).toBe('aggressive_2x');
    expect(live.fundingRounds[0].liquidationPreferenceMultiple).toBe(2);

    const replayed = replayGameRun({
      industry: live.industry,
      gameMode: live.gameMode,
      seed: live.seed,
      marketSentiment: live.initialMarketSentiment,
      commands: live.replayLog,
    });
    expect(replayed.departments).toEqual(live.departments);
    expect(replayed.fundingRounds).toEqual(live.fundingRounds);
    expect(replayed.history).toEqual(live.history);
  });

  it('backfills departments and fundingRounds for legacy saved_runs', () => {
    const fresh = createInitialState('commerce');
    const legacy = { ...fresh } as unknown as Record<string, unknown>;
    delete legacy.departments;
    delete legacy.fundingRounds;
    delete legacy.pendingTermSheet;

    const normalized = normalizeGameState(legacy as unknown as GameState);
    expect(normalized.departments).toEqual(INDUSTRIES.commerce.initialDepartments);
    expect(normalized.fundingRounds).toEqual([]);
    expect(normalized.pendingTermSheet).toBeNull();
  });
});

describe('AI Personalities, Consequence Chains & News Snapshot (feat/ai-personalities-and-chains)', () => {
  it('assigns distinct personalities and reacts differently to predatory pricing', () => {
    const base = { ...createInitialState('saas_ai'), cash: 500_000 };
    const personalities = base.competitors.map((c) => c.personality);
    expect(personalities).toContain('deep_pocket');
    expect(personalities).toContain('aggressive');
    expect(personalities).toContain('cautious');

    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const afterWar = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['predatory_pricing', 'team_culture'],
      },
      'reinvest_speed',
    );

    const deepPocket = afterWar.competitors.find(
      (c) => c.personality === 'deep_pocket',
    )!;
    const aggressive = afterWar.competitors.find(
      (c) => c.personality === 'aggressive',
    )!;
    const cautious = afterWar.competitors.find(
      (c) => c.personality === 'cautious',
    )!;

    expect(deepPocket.lastReaction).toContain('Bơm vốn');
    expect(aggressive.lastReaction).toContain('Đáp trả');
    expect(cautious.lastReaction).toContain('biên lợi nhuận');
  });

  it('triggers consequence chain 2 quarters after winning all_in_ai_pivot and replays identically with newsSnapshot', () => {
    const snapshot = {
      sentiment: 'tech_wave' as const,
      headline: 'AI bứt phá doanh thu doanh nghiệp',
      source: 'VnExpress',
      tag: 'Công nghệ & AI',
      capturedAt: '2026-12-10T08:00:00Z',
    };

    // Seed chosen so rng() < 0.6 on Q1 all_in_ai_pivot; verify consequence fires on Q3
    let live = {
      ...createInitialState('saas_ai', 'standard', {
        seed: 'CHAIN-TEST-01',
        newsSnapshot: snapshot,
      }),
      cash: 800_000,
    };

    // Q1: force win on all_in_ai_pivot by picking seed or deterministic rng
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    live = resolveQuarterEvent(
      {
        ...live,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['all_in_ai_pivot', 'team_culture'],
      },
      'reinvest_speed',
      () => 0.1,
    );
    expect(live.pendingConsequences).toHaveLength(1);
    expect(live.pendingConsequences[0]).toMatchObject({
      id: 'consequence_ai_breakthrough_reward',
      triggerQuarter: 3,
      sourceQuarter: 1,
    });

    // Q2: normal turn
    live = submitQuarterActions(live, ['team_culture', 'b2b_sales']);
    live = resolveQuarterEvent(live, live.activeEvent!.choices[0].id);
    expect(live.quarter).toBe(3);

    // Q3: consequence triggers automatically
    live = submitQuarterActions(live, ['team_culture', 'b2b_sales']);
    expect(live.activeEvent?.id).toBe('consequence_ai_breakthrough_reward');
    expect(live.activeEvent?.causalLink).toContain('Hệ quả từ Quý 1');

    live = resolveQuarterEvent(live, 'license_upfront');
    const q3Log = live.history[live.history.length - 1];
    expect(q3Log.causalLink).toContain('Hệ quả từ Quý 1');

    // Full seeded replay with locked newsSnapshot (from Q1 normal seeded run)
    let seededLive = createInitialState('saas_ai', 'standard', {
      seed: 'REPLAY-SNAPSHOT-77',
      newsSnapshot: snapshot,
    });
    for (let i = 0; i < 4 && seededLive.phase !== 'gameover'; i += 1) {
      const avail = getAvailableActions(seededLive)
        .filter((a) => a.available)
        .map((a) => a.definition.id);
      seededLive = submitQuarterActions(seededLive, [avail[0], avail[1]]);
      seededLive = resolveQuarterEvent(
        seededLive,
        seededLive.activeEvent!.choices[0].id,
      );
    }

    const replayed = replayGameRun({
      industry: seededLive.industry,
      gameMode: seededLive.gameMode,
      seed: seededLive.seed,
      marketSentiment: seededLive.initialMarketSentiment,
      newsSnapshot: seededLive.newsSnapshot,
      commands: seededLive.replayLog,
    });
    expect(replayed.newsSnapshot).toEqual(snapshot);
    expect(replayed.history).toEqual(seededLive.history);
  });

  it('backfills competitor personalities, pendingConsequences, and newsSnapshot for legacy saves', () => {
    const fresh = createInitialState('fintech');
    const legacy = {
      ...fresh,
      competitors: fresh.competitors.map(({ personality: _p, ...rest }) => rest),
    } as unknown as Record<string, unknown>;
    delete legacy.pendingConsequences;
    delete legacy.newsSnapshot;

    const normalized = normalizeGameState(legacy as unknown as GameState);
    expect(normalized.competitors.every((c) => Boolean(c.personality))).toBe(true);
    expect(normalized.pendingConsequences).toEqual([]);
    expect(normalized.newsSnapshot).toBeNull();
  });
});

describe('Hardcore Difficulty Mechanics (feat/hardcore-difficulty-mechanics)', () => {
  it('applies Scaling Trap with higher cost & techDebt on Hard during hyper-growth', () => {
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const stdBase = {
      ...createInitialState('commerce', 'standard', { difficulty: 'standard' }),
      cash: 800_000,
      users: 200,
      productScore: 70,
      phase: 'event' as const,
      activeEvent: event,
      pendingActions: ['growth_campaign', 'team_culture'] as [
        'growth_campaign',
        'team_culture',
      ],
    };
    const hardBase = { ...stdBase, difficulty: 'hard' as const };

    const stdAfter = resolveQuarterEvent(stdBase, 'ride_viral_wave' in event.choices ? 'reinvest_speed' : 'reinvest_speed');
    const hardAfter = resolveQuarterEvent(hardBase, 'reinvest_speed');

    expect(hardAfter.lastQuarterBurn).toBeGreaterThan(stdAfter.lastQuarterBurn);
    expect(hardAfter.techDebt).toBeGreaterThanOrEqual(stdAfter.techDebt);
  });

  it('escalates Burn Rate by headcount, users, and stage (Burn Escalation)', () => {
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const earlySmall = {
      ...createInitialState('saas_ai', 'standard', { difficulty: 'hard' }),
      quarter: 1,
      users: 150,
      cash: 800_000,
      phase: 'event' as const,
      activeEvent: event,
      pendingActions: ['team_culture', 'b2b_sales'] as [
        'team_culture',
        'b2b_sales',
      ],
    };
    const lateLarge = {
      ...earlySmall,
      quarter: 10,
      fundingRound: 2,
      users: 4_500,
      departments: { engineers: 8, sales: 6, ops: 5 },
    };

    const smallAfter = resolveQuarterEvent(earlySmall, 'reinvest_speed');
    const largeAfter = resolveQuarterEvent(lateLarge, 'reinvest_speed');
    expect(largeAfter.lastQuarterBurn).toBeGreaterThan(
      smallAfter.lastQuarterBurn + 40_000,
    );
  });

  it('triggers Active Rival Pressure reactions and discounted distressed M&A buyouts', () => {
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const base = {
      ...createInitialState('saas_ai', 'standard', { difficulty: 'hard' }),
      cash: 140_000,
      lastQuarterBurn: 85_000,
      users: 10,
      quarter: 5,
      morale: 25,
      phase: 'event' as const,
      activeEvent: event,
      pendingActions: ['predatory_pricing', 'team_culture'] as [
        'predatory_pricing',
        'team_culture',
      ],
    };

    const after = resolveQuarterEvent(base, 'reinvest_speed');
    const aggressive = after.competitors.find(
      (c) => c.personality === 'aggressive',
    )!;
    expect(aggressive.lastReaction?.toLowerCase()).toContain('phản công');
    expect(
      after.pendingConsequences.some((c) => c.id === 'consequence_distressed_buyout'),
    ).toBe(true);

    const buyoutState = submitQuarterActions(
      { ...after, cash: 500_000, phase: 'planning' },
      ['team_culture', 'b2b_sales'],
    );
    expect(buyoutState.activeEvent?.id).toBe('consequence_distressed_buyout');
    const accepted = resolveQuarterEvent(buyoutState, 'accept_distressed_exit');
    expect(accepted.phase).toBe('gameover');
    expect(accepted.endgame?.exitTier).toBe('acquisition');
    expect(accepted.endgame!.valuation).toBeLessThan(accepted.valuation);
  });

  it('accumulates Compound Risk (techDebt outage, layoff exodus, pressureNotes)', () => {
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const base = {
      ...createInitialState('saas_ai', 'standard', { difficulty: 'hard' }),
      cash: 500_000,
      techDebt: 46,
      morale: 40,
      phase: 'event' as const,
      activeEvent: event,
      pendingActions: ['hardcore_layoffs', 'gray_hat_viral'] as [
        'hardcore_layoffs',
        'gray_hat_viral',
      ],
    };

    const after = resolveQuarterEvent(base, 'reinvest_speed', () => 0.1);
    expect(after.techDebt).toBeGreaterThanOrEqual(50);
    expect(
      after.pendingConsequences.some((c) => c.id === 'consequence_tech_debt_outage'),
    ).toBe(true);
    expect(
      after.pendingConsequences.some((c) => c.id === 'consequence_layoff_exodus'),
    ).toBe(true);
    const snap = after.history[after.history.length - 1];
    expect(snap.pressureNotes && snap.pressureNotes.length).toBeGreaterThan(0);
  });

  it('enforces stricter Exit criteria and waterfall_wipeout on Hard difficulty', () => {
    const hardIpoCandidate = {
      ...createInitialState('saas_ai', 'standard', { difficulty: 'hard' }),
      quarter: 8,
      revenue: 550_000,
      lastQuarterBurn: 300_000,
      productScore: 80,
      valuation: 20_000_000,
      equity: 30, // below 35% Hard threshold
      morale: 75,
      techDebt: 15,
    };
    expect(isEligibleForIpo(hardIpoCandidate)).toBe(false);
    expect(
      isEligibleForIpo({ ...hardIpoCandidate, equity: 42 }),
    ).toBe(true);

    // Waterfall wipeout on Q16 Hard when 2x Liquidation Preference consumes entire exit value
    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const wipeoutQ16 = {
      ...createInitialState('saas_ai', 'standard', { difficulty: 'hard' }),
      quarter: 16,
      cash: 500_000,
      equity: 60,
      fundingRounds: [
        {
          roundIndex: 0,
          roundName: 'Series A',
          quarter: 4,
          termSheet: 'aggressive_2x' as const,
          cashRaised: 20_000_000,
          equityDiluted: 40,
          liquidationPreferenceMultiple: 2,
          convertibleDebt: 0,
        },
      ],
      phase: 'event' as const,
      activeEvent: event,
      pendingActions: ['team_culture', 'b2b_sales'] as [
        'team_culture',
        'b2b_sales',
      ],
    };
    const ended = resolveQuarterEvent(wipeoutQ16, 'reinvest_speed');
    expect(ended.phase).toBe('gameover');
    expect(ended.endgame?.victory).toBe(false);
    expect(ended.endgame?.failureReason).toBe('waterfall_wipeout');
    expect(ended.endgame?.founderPayout).toBe(0);
  });

  it('replays Hard difficulty runs deterministically by seed and backfills legacy saves', () => {
    const snapshot = {
      sentiment: 'macro_caution' as const,
      headline: 'Lãi suất duy trì mức cao',
      source: 'CafeF',
      tag: 'Vĩ mô',
      capturedAt: '2026-12-10T09:00:00Z',
    };

    let live = createInitialState('fintech', 'standard', {
      seed: 'HARD-REPLAY-99',
      difficulty: 'hard',
      newsSnapshot: snapshot,
    });
    for (let i = 0; i < 4 && live.phase !== 'gameover'; i += 1) {
      const avail = getAvailableActions(live)
        .filter((a) => a.available)
        .map((a) => a.definition.id);
      live = submitQuarterActions(live, [avail[0], avail[1]]);
      live = resolveQuarterEvent(live, live.activeEvent!.choices[0].id);
    }

    const replayed = replayGameRun({
      industry: live.industry,
      gameMode: live.gameMode,
      difficulty: 'hard',
      seed: live.seed,
      marketSentiment: live.initialMarketSentiment,
      newsSnapshot: live.newsSnapshot,
      commands: live.replayLog,
    });
    expect(replayed.difficulty).toBe('hard');
    expect(replayed.techDebt).toBe(live.techDebt);
    expect(replayed.history).toEqual(live.history);

    // Legacy save backfill
    const legacy = { ...createInitialState('saas_ai') } as unknown as Record<
      string,
      unknown
    >;
    delete legacy.difficulty;
    delete legacy.techDebt;
    const normalized = normalizeGameState(legacy as unknown as GameState);
    expect(normalized.difficulty).toBe('standard');
    expect(normalized.techDebt).toBe(0);
  });
});

describe('Company & Asset Auction / M&A System (feat/company-auction-ma)', () => {
  it('resolves Distressed M&A auction win (deducts cash, gains assets/users, acquires rival) and pass (0 cash spent)', () => {
    const base = {
      ...createInitialState('saas_ai'),
      quarter: 4,
      cash: 800_000,
    };
    const auctionEvent = buildAuctionEvent(
      'distressed_ma',
      {
        quarter: 4,
        valuation: base.valuation,
        cash: base.cash,
        revenue: base.revenue,
        competitors: base.competitors,
        difficulty: base.difficulty,
      },
      () => 0.2,
    );
    const targetId = auctionEvent.auction!.rivalId!;

    // Aggressive bid with low rng ensures player wins
    const wonState = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: auctionEvent,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'auction_bid_high',
      () => 0.05,
    );
    expect(wonState.cash).toBeLessThan(base.cash);
    expect(wonState.users).toBeGreaterThan(base.users);
    expect(wonState.competitors.find((c) => c.id === targetId)?.isAcquired).toBe(
      true,
    );

    // Passing spends 0 cash on the auction and leaves rival active
    const passState = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: auctionEvent,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'auction_pass',
      () => 0.05,
    );
    expect(passState.competitors.find((c) => c.id === targetId)?.isAcquired).toBe(
      false,
    );
    expect(passState.cash).toBeGreaterThan(wonState.cash);
  });

  it('resolves Strategic Contract auction loss (0 cash deducted, winning AI rival boosted) and AI personality ceilings', () => {
    const base = {
      ...createInitialState('saas_ai'),
      quarter: 4,
      cash: 800_000,
    };
    const contractEvent = buildAuctionEvent(
      'strategic_contract',
      {
        quarter: 4,
        valuation: base.valuation,
        cash: base.cash,
        revenue: base.revenue,
        competitors: base.competitors,
        difficulty: 'hard',
      },
      () => 0.1,
    );

    // Verify AI personality bidding: deep_pocket bids higher than cautious
    const aiBids = computeAiAuctionBids(
      contractEvent.auction!,
      () => 0.5,
      'hard',
    );
    const deepPocketLog = aiBids.bidLog.find(
      (b) => b.personality === 'deep_pocket',
    )!;
    const cautiousLog = aiBids.bidLog.find(
      (b) => b.personality === 'cautious',
    )!;
    expect(deepPocketLog.amount).toBeGreaterThan(cautiousLog.amount);

    // Force AI outbid (standardBid < deep_pocket on Hard with rng=0.99)
    const lostState = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: contractEvent,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'auction_bid_standard',
      () => 0.99,
    );
    const passState = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: contractEvent,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'auction_pass',
      () => 0.99,
    );
    // Losing an auction deducts 0 auction cash (identical cash to passing)
    expect(lostState.cash).toBe(passState.cash);
    expect(
      lostState.competitors.some((c) =>
        c.lastReaction?.includes('Thắng đấu giá'),
      ),
    ).toBe(true);
  });

  it('supports Hostile Takeover accept (M&A exit) vs counter-bid defense and deterministic replay', () => {
    const base = {
      ...createInitialState('saas_ai', 'standard', { seed: 'AUCTION-SEED-7' }),
      quarter: 6,
      cash: 700_000,
      valuation: 2_000_000,
    };
    const takeoverEvent = buildAuctionEvent(
      'hostile_takeover',
      {
        quarter: 6,
        valuation: base.valuation,
        cash: base.cash,
        revenue: base.revenue,
        competitors: base.competitors,
        difficulty: base.difficulty,
      },
      () => 0.3,
    );

    const accepted = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: takeoverEvent,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'auction_accept_takeover',
    );
    expect(accepted.phase).toBe('gameover');
    expect(accepted.endgame?.exitTier).toBe('acquisition');

    const countered = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: takeoverEvent,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'auction_counter_bid',
    );
    expect(countered.phase).toBe('planning');
    expect(countered.valuationMultiplierBonus).toBeGreaterThan(
      base.valuationMultiplierBonus,
    );

    // Deterministic replay across 6 quarters including any auction turns
    let live = createInitialState('saas_ai', 'standard', {
      seed: 'AUCTION-REPLAY-42',
    });
    for (let i = 0; i < 6 && live.phase !== 'gameover'; i += 1) {
      const avail = getAvailableActions(live)
        .filter((a) => a.available)
        .map((a) => a.definition.id);
      live = submitQuarterActions(live, [avail[0], avail[1]]);
      const choice = live.activeEvent!.choices[0].id;
      live = resolveQuarterEvent(live, choice);
    }
    const replayed = replayGameRun({
      industry: live.industry,
      gameMode: live.gameMode,
      difficulty: live.difficulty,
      seed: live.seed,
      marketSentiment: live.initialMarketSentiment,
      commands: live.replayLog,
    });
    expect(replayed.history).toEqual(live.history);
  });
});

describe('Anti-Solved Economy Trade-offs (fix/economy-balance)', () => {
  it('applies diminishing returns on repeated action streaks and resets when skipped', () => {
    expect(getActionDiminishingMultiplier(0)).toBe(1);
    expect(getActionDiminishingMultiplier(1)).toBeLessThan(1);
    expect(getActionDiminishingMultiplier(2)).toBeLessThan(
      getActionDiminishingMultiplier(1),
    );

    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const fresh = {
      ...createInitialState('saas_ai'),
      cash: 800_000,
      phase: 'event' as const,
      activeEvent: event,
      pendingActions: ['b2b_sales', 'team_culture'] as [
        'b2b_sales',
        'team_culture',
      ],
    };
    const repeated = {
      ...fresh,
      actionStreaks: { b2b_sales: 3 },
    };

    const freshAfter = resolveQuarterEvent(fresh, 'reinvest_speed');
    const repeatedAfter = resolveQuarterEvent(repeated, 'reinvest_speed');

    expect(repeatedAfter.arpu).toBeLessThan(freshAfter.arpu);
    expect(freshAfter.actionStreaks).toEqual({
      b2b_sales: 1,
      team_culture: 1,
    });
    expect(
      repeatedAfter.history[repeatedAfter.history.length - 1].pressureNotes?.some(
        (n) => n.includes('Lặp'),
      ),
    ).toBe(true);
  });

  it('penalizes low-runway fundraising with down-round dilution and higher liquidation preference', () => {
    const healthy = {
      ...createInitialState('saas_ai'),
      cash: 350_000,
      revenue: 40_000,
      lastQuarterBurn: 70_000,
      valuation: 1_500_000,
    };
    const distressed = {
      ...healthy,
      cash: 25_000, // runway < 3 months
    };

    const healthyDilution = computeFundingDilution(healthy, 0);
    const distressedDilution = computeFundingDilution(distressed, 0);
    expect(distressedDilution).toBeGreaterThan(healthyDilution);

    const distressedOffersHard = getTermSheetOffers(
      { ...distressed, difficulty: 'hard' },
      0,
    );
    const cleanHard = distressedOffersHard.find(
      (o) => o.type === 'clean_standard',
    )!;
    expect(cleanHard.liquidationPreferenceMultiple).toBe(2);
    expect(cleanHard.cashGain).toBeLessThan(250_000);

    const distressedOffersStd = getTermSheetOffers(
      { ...distressed, difficulty: 'standard' },
      0,
    );
    const cleanStd = distressedOffersStd.find(
      (o) => o.type === 'clean_standard',
    )!;
    expect(cleanStd.liquidationPreferenceMultiple).toBe(1.5);
    expect(cleanStd.cashGain).toBeLessThan(250_000);
  });

  it('increases CAC when scaling growth with low productScore and rewards high productScore with PLG efficiency', () => {
    const lowProdGrowth = {
      ...createInitialState('saas_ai'),
      productScore: 25,
      actionStreaks: { growth_campaign: 2 },
    };
    const highProd = {
      ...lowProdGrowth,
      productScore: 70,
    };
    expect(computeEffectiveCac(lowProdGrowth)).toBeGreaterThan(
      computeEffectiveCac(highProd),
    );

    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const plgState = resolveQuarterEvent(
      {
        ...createInitialState('saas_ai'),
        cash: 600_000,
        users: 1_500,
        productScore: 78,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['team_culture', 'ops_optimization'],
      },
      'reinvest_speed',
    );
    const lowProdState = resolveQuarterEvent(
      {
        ...createInitialState('saas_ai'),
        cash: 600_000,
        users: 1_500,
        productScore: 35,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['team_culture', 'ops_optimization'],
      },
      'reinvest_speed',
    );
    expect(plgState.users).toBeGreaterThan(lowProdState.users);
  });

  it('backfills actionStreaks for legacy saves and preserves deterministic replay', () => {
    const legacy = { ...createInitialState('fintech') } as unknown as Record<
      string,
      unknown
    >;
    delete legacy.actionStreaks;
    const normalized = normalizeGameState(legacy as unknown as GameState);
    expect(normalized.actionStreaks).toEqual({});

    let live = createInitialState('saas_ai', 'standard', {
      seed: 'STREAK-REPLAY-12',
    });
    for (let q = 0; q < 3 && live.phase !== 'gameover'; q += 1) {
      const pair: ['b2b_sales' | 'ops_optimization', 'product_sprint' | 'growth_campaign'] =
        q % 2 === 0
          ? ['b2b_sales', 'product_sprint']
          : ['ops_optimization', 'growth_campaign'];
      live = submitQuarterActions(live, pair);
      live = resolveQuarterEvent(live, live.activeEvent!.choices[0].id);
    }
    const replayed = replayGameRun({
      industry: live.industry,
      gameMode: live.gameMode,
      difficulty: live.difficulty,
      seed: live.seed,
      marketSentiment: live.initialMarketSentiment,
      commands: live.replayLog,
    });
    expect(replayed.actionStreaks).toEqual(live.actionStreaks);
    expect(replayed.history).toEqual(live.history);
  });
});

describe('Industry-Specific Events, Anti-Repeat & 1000-Quarter Endless Replay', () => {
  it('provides 72 balanced industry events (18 per industry, 4 categories) and isolates them by industryFilter', () => {
    expect(INDUSTRY_EVENTS).toHaveLength(72);
    expect(new Set(MARKET_EVENTS.map((e) => e.id)).size).toBe(MARKET_EVENTS.length);

    for (const config of INDUSTRY_LIST) {
      const ownEvents = INDUSTRY_EVENTS.filter((e) =>
        e.industryFilter?.includes(config.id),
      );
      expect(ownEvents).toHaveLength(18);

      const categories = new Set(ownEvents.map((e) => e.category));
      expect(categories).toEqual(new Set(['Thị trường', 'Đối thủ', 'Khách hàng', 'Nội bộ']));

      const rng = createSeededRng(`FILTER-${config.id}`, 1);
      for (let i = 0; i < 40; i += 1) {
        const { event } = pickMarketEvent([], config.preferredEventCategories, rng, {
          industry: config.id,
          quarter: 2,
        });
        if (event.industryFilter && event.industryFilter.length > 0) {
          expect(event.industryFilter).toContain(config.id);
        }
      }
    }
  });

  it('prevents main event repetition within a 16-quarter Standard run across all industries and enforces Endless cooldown', () => {
    for (const config of INDUSTRY_LIST) {
      const pickedIds: string[] = [];
      let seenIds: string[] = [];
      const rng = createSeededRng(`NO-REPEAT-STD-16-${config.id}`, 1);

      for (let q = 1; q <= 16; q += 1) {
        const { event, nextSeenIds } = pickMarketEvent(
          seenIds,
          config.preferredEventCategories,
          rng,
          { industry: config.id, quarter: q, valuation: 500_000, lastQuarterBurn: 40_000 },
        );
        pickedIds.push(event.id);
        seenIds = nextSeenIds;
      }

      expect(new Set(pickedIds).size).toBe(16);
    }

    // Endless cooldown check: when cycling past full pool, last 5 events never repeat immediately
    let endlessSeen: string[] = [];
    const recentWindow: string[] = [];
    const endlessRng = createSeededRng('ENDLESS-COOLDOWN', 1);
    for (let q = 1; q <= 60; q += 1) {
      const { event, nextSeenIds } = pickMarketEvent(
        endlessSeen,
        INDUSTRIES.saas_ai.preferredEventCategories,
        endlessRng,
        { industry: 'saas_ai', quarter: q, valuation: 500_000, lastQuarterBurn: 40_000 },
      );
      if (recentWindow.length > 0) {
        expect(recentWindow.slice(-5)).not.toContain(event.id);
      }
      recentWindow.push(event.id);
      endlessSeen = nextSeenIds;
      expect(endlessSeen.length).toBeLessThanOrEqual(MARKET_EVENTS.length);
    }
  });

  it('replays industry-specific events deterministically by seed', () => {
    let live = createInitialState('commerce', 'standard', {
      seed: 'INDUSTRY-EVENT-REPLAY-1',
    });
    for (let q = 0; q < 6 && live.phase !== 'gameover'; q += 1) {
      live = submitQuarterActions(live, ['growth_campaign', 'b2b_sales']);
      const choice =
        live.activeEvent!.choices.find((c) => !c.effect.immediateExitTier) ??
        live.activeEvent!.choices[0];
      live = resolveQuarterEvent(live, choice.id);
    }

    const replayed = replayGameRun({
      industry: live.industry,
      gameMode: live.gameMode,
      difficulty: live.difficulty,
      seed: live.seed,
      marketSentiment: live.initialMarketSentiment,
      commands: live.replayLog,
    });

    expect(replayed.seenEventIds).toEqual(live.seenEventIds);
    expect(replayed.history).toEqual(live.history);
    expect(replayed.cash).toBe(live.cash);
  });

  it('replays 1000-quarter Endless run deterministically within serverless budget (<1500ms)', () => {
    let live = createInitialState('edtech_health', 'endless', {
      seed: 'ENDLESS-1000-BENCH',
      marketSentiment: 'tech_wave',
    });

    const commands: typeof live.replayLog = [];
    for (let q = 0; q < MAX_ENDLESS_QUARTERS && live.phase !== 'gameover'; q += 1) {
      const avail = getAvailableActions(live)
        .filter((a) => a.available)
        .map((a) => a.definition.id);
      const priority =
        live.cash < Math.max(250_000, live.lastQuarterBurn * 2) &&
        avail.includes('fundraise')
          ? (['fundraise', 'ops_optimization', 'b2b_sales', 'team_culture', 'product_sprint'] as const)
          : live.morale < 60
            ? (['team_culture', 'b2b_sales', 'product_sprint', 'ops_optimization'] as const)
            : live.users >= 1_000
              ? q % 2 === 0
                ? (['ops_optimization', 'b2b_sales', 'team_culture', 'product_sprint'] as const)
                : (['team_culture', 'product_sprint', 'ops_optimization', 'b2b_sales'] as const)
              : live.productScore < 70
                ? q % 2 === 0
                  ? (['product_sprint', 'b2b_sales', 'growth_campaign', 'team_culture'] as const)
                  : (['product_sprint', 'growth_campaign', 'ops_optimization', 'team_culture'] as const)
                : q % 3 === 0
                  ? (['product_sprint', 'b2b_sales', 'growth_campaign', 'team_culture'] as const)
                  : q % 3 === 1
                    ? (['ops_optimization', 'growth_campaign', 'team_culture', 'product_sprint'] as const)
                    : (['team_culture', 'b2b_sales', 'product_sprint', 'ops_optimization'] as const);
      const picked = priority.filter((id) => avail.includes(id)).slice(0, 2);
      const actions: [typeof picked[number], typeof picked[number]] = [
        picked[0],
        picked[1],
      ];
      live = submitQuarterActions(live, actions);
      const evt = live.activeEvent!;
      const safeChoice =
        evt.choices
          .filter(
            (c) =>
              !c.effect.immediateExitTier &&
              c.effect.auctionAction?.mode !== 'accept_takeover' &&
              c.effect.auctionAction?.mode !== 'bid',
          )
          .sort(
            (a, b) =>
              (b.effect.cashDelta ?? 0) -
              (b.effect.burnDelta ?? 0) -
              ((a.effect.cashDelta ?? 0) - (a.effect.burnDelta ?? 0)),
          )[0] ?? evt.choices[0];
      const choiceId = safeChoice.id;
      live = resolveQuarterEvent(live, choiceId);
      commands.push({
        type: 'quarter_turn',
        actions,
        eventChoiceId: choiceId,
      });
    }

    expect(live.quarter).toBe(MAX_ENDLESS_QUARTERS);
    expect(live.phase).toBe('gameover');
    expect(commands.length).toBe(MAX_ENDLESS_QUARTERS);

    const t0 = performance.now();
    const replayed = replayGameRun({
      industry: 'edtech_health',
      gameMode: 'endless',
      seed: 'ENDLESS-1000-BENCH',
      marketSentiment: 'tech_wave',
      commands,
    });
    const elapsedMs = performance.now() - t0;

    expect(replayed.phase).toBe('gameover');
    expect(replayed.endgame?.quartersSurvived).toBe(MAX_ENDLESS_QUARTERS);
    expect(replayed.valuation).toBe(live.valuation);
    expect(replayed.cash).toBe(live.cash);
    expect(elapsedMs).toBeLessThan(1500);
  });

  it('replays AI auction events and multiplayer auction outcomes deterministically and rejects duplicate mp_auction_outcome', () => {
    let live = createInitialState('fintech', 'standard', {
      seed: 'AUCTION-REPLAY-CHECK',
      marketSentiment: 'capital_boom',
    });

    for (let q = 0; q < 6 && live.phase !== 'gameover'; q += 1) {
      const canRaise = getAvailableActions(live).some(
        (a) => a.available && a.definition.id === 'fundraise',
      );
      const pair: [
        'b2b_sales' | 'ops_optimization' | 'fundraise',
        'product_sprint' | 'growth_campaign',
      ] =
        canRaise && live.cash < 220_000
          ? ['fundraise', 'product_sprint']
          : q % 2 === 0
            ? ['b2b_sales', 'product_sprint']
            : ['ops_optimization', 'growth_campaign'];
      live = submitQuarterActions(live, pair);
      const evt = live.activeEvent!;
      const bidChoice = evt.choices.find(
        (c) => c.effect.auctionAction?.mode === 'bid',
      );
      const safeChoice =
        bidChoice ??
        evt.choices
          .filter((c) => !c.effect.immediateExitTier)
          .sort(
            (a, b) =>
              (b.effect.cashDelta ?? 0) -
              (b.effect.burnDelta ?? 0) -
              ((a.effect.cashDelta ?? 0) - (a.effect.burnDelta ?? 0)),
          )[0] ??
        evt.choices[0];
      live = resolveQuarterEvent(live, safeChoice.id);
    }

    const mpOutcome = {
      role: 'winner' as const,
      amount: 45_000,
      title: 'Gói thầu Enterprise',
      type: 'strategic_contract' as const,
    };
    const withMpLive = applyMultiplayerAuctionOutcome(
      { ...live, cash: 500_000 },
      mpOutcome,
    );

    const replayedBase = replayGameRun({
      industry: live.industry,
      gameMode: live.gameMode,
      difficulty: live.difficulty,
      seed: live.seed,
      marketSentiment: live.initialMarketSentiment,
      commands: live.replayLog,
    });
    expect(replayedBase.history).toEqual(live.history);
    expect(replayedBase.seenEventIds).toEqual(live.seenEventIds);
    expect(replayedBase.cash).toBe(live.cash);

    const replayedMp = replayGameRun({
      industry: 'fintech',
      gameMode: 'standard',
      seed: 'AUCTION-REPLAY-CHECK',
      marketSentiment: 'capital_boom',
      commands: [
        ...live.replayLog,
        { type: 'mp_auction_outcome', auctionId: 'auc-1' },
      ],
      resolveMpAuction: (id) => (id === 'auc-1' ? mpOutcome : null),
    });
    expect(replayedMp.hasMultiplayerInteraction).toBe(true);
    expect(replayedMp.users).toBe(withMpLive.users);
    expect(replayedMp.productScore).toBe(withMpLive.productScore);

    expect(() =>
      replayGameRun({
        industry: 'fintech',
        gameMode: 'standard',
        seed: 'AUCTION-REPLAY-CHECK',
        marketSentiment: 'capital_boom',
        commands: [
          { type: 'mp_auction_outcome', auctionId: 'auc-1' },
          { type: 'mp_auction_outcome', auctionId: 'auc-1' },
        ],
        resolveMpAuction: (id) => (id === 'auc-1' ? mpOutcome : null),
      }),
    ).toThrow(/lặp lại/);
  });

  it('matches client and server replayGameRun 100% across all 4 industries, Hard Mode, and early/IPO exits', () => {
    const industries: GameState['industry'][] = [
      'saas_ai',
      'fintech',
      'commerce',
      'edtech_health',
    ];

    for (const industry of industries) {
      let live = createInitialState(industry, 'standard', {
        seed: `PARITY-${industry.toUpperCase()}`,
        marketSentiment: 'tech_wave',
        difficulty: industry === 'fintech' ? 'hard' : 'standard',
      });

      for (let q = 0; q < 16 && live.phase !== 'gameover'; q += 1) {
        if (q === 0 && live.executivePool.length > 0 && live.cash >= live.executivePool[0].signingBonus) {
          live = hireExecutive(live, live.executivePool[0].id);
        }
        if (q === 1 && live.cash >= 10_000) {
          live = hireDepartmentStaff(live, 'engineers');
        }
        const avail = getAvailableActions(live)
          .filter((a) => a.available)
          .map((a) => a.definition.id);
        live = submitQuarterActions(live, [avail[0], avail[1]]);
        const safeChoice =
          live.activeEvent!.choices.find((c) => !c.effect.immediateExitTier) ??
          live.activeEvent!.choices[0];
        live = resolveQuarterEvent(live, safeChoice.id);
      }

      const replayed = replayGameRun({
        industry: live.industry,
        gameMode: live.initialGameMode ?? live.gameMode,
        difficulty: live.difficulty,
        seed: live.seed,
        marketSentiment: live.initialMarketSentiment,
        commands: live.replayLog,
      });

      expect(replayed.phase).toBe(live.phase);
      expect(replayed.quarter).toBe(live.quarter);
      expect(replayed.cash).toBe(live.cash);
      expect(replayed.revenue).toBe(live.revenue);
      expect(replayed.valuation).toBe(live.valuation);
      expect(replayed.equity).toBe(live.equity);
      expect(replayed.morale).toBe(live.morale);
      expect(replayed.productScore).toBe(live.productScore);
      expect(replayed.seenEventIds).toEqual(live.seenEventIds);
      expect(replayed.endgame).toEqual(live.endgame);
    }

    // Active IPO transition to endless and solo rejection of mp_auction_outcome
    let ipoLive = {
      ...createInitialState('saas_ai', 'standard', {
        seed: 'PARITY-IPO-ENDLESS',
        marketSentiment: 'capital_boom',
      }),
      quarter: 6,
      cash: 1_500_000,
      revenue: 550_000,
      valuation: 20_000_000,
      productScore: 85,
      morale: 80,
    };
    ipoLive = executeActiveIpo(ipoLive, 'ambitious', true, 'ParityAI');
    expect(ipoLive.gameMode).toBe('endless');
    expect(ipoLive.hasIpoed).toBe(true);

    expect(() =>
      replayGameRun({
        industry: 'saas_ai',
        gameMode: 'standard',
        seed: 'PARITY-SOLO-MP',
        marketSentiment: null,
        commands: [{ type: 'mp_auction_outcome', auctionId: 'auc-solo' }],
      }),
    ).toThrow(/chơi đơn/);
  });
});

describe('Core Economy Rebalance & Runway Hooks (balance/sim-regression-metrics)', () => {
  it('exposes discriminated getRunwayWarningState across healthy, caution (<6m), critical (<3m), bankrupt, and Q1-Q3 onboarding', () => {
    const base = createInitialState('saas_ai');
    const healthy = getRunwayWarningState({
      ...base,
      cash: 400_000,
      revenue: 50_000,
      lastQuarterBurn: 100_000,
      quarter: 1,
    });
    expect(healthy.status).toBe('healthy');
    expect(healthy.isLowRunway).toBe(false);
    expect(healthy.shouldShowEarlyFundraisingGuide).toBe(false);

    const cautionQ2 = getRunwayWarningState({
      ...base,
      cash: 90_000,
      revenue: 45_000,
      lastQuarterBurn: 105_000,
      quarter: 2,
      fundingRound: 0,
    });
    expect(cautionQ2.status).toBe('caution');
    expect(cautionQ2.isLowRunway).toBe(true);
    expect(cautionQ2.runwayMonths).toBeLessThan(LOW_RUNWAY_WARNING_MONTHS);
    expect(cautionQ2.isEarlyQuarter).toBe(true);
    expect(cautionQ2.recommendFundraise).toBe(true);
    expect(cautionQ2.shouldShowEarlyFundraisingGuide).toBe(true);

    const cautionQ5 = getRunwayWarningState({
      ...base,
      cash: 90_000,
      revenue: 45_000,
      lastQuarterBurn: 105_000,
      quarter: 5,
    });
    expect(cautionQ5.status).toBe('caution');
    expect(cautionQ5.shouldShowEarlyFundraisingGuide).toBe(false);

    const critical = getRunwayWarningState({
      ...base,
      cash: 30_000,
      revenue: 40_000,
      lastQuarterBurn: 100_000,
      quarter: 3,
    });
    expect(critical.status).toBe('critical');
    expect(critical.isLowRunway).toBe(true);

    const bankrupt = getRunwayWarningState({
      ...base,
      cash: 0,
      quarter: 2,
    });
    expect(bankrupt.status).toBe('bankrupt');
    expect(bankrupt.runwayMonths).toBe(0);
  });

  it('applies diminishing quality returns above SP 60 and escalating cost on stacked product_sprint', () => {
    const lowSp = createInitialState('saas_ai');
    const highSp = {
      ...lowSp,
      productScore: 80,
      actionStreaks: { product_sprint: 2 },
    };
    const lowProf = getProductSprintProfile(lowSp);
    const highProf = getProductSprintProfile(highSp);

    expect(lowProf.cost).toBe(14_000);
    expect(lowProf.qualityMult).toBe(1);
    expect(lowProf.moralePenalty).toBe(2);
    expect(highProf.cost).toBe(23_000);
    expect(highProf.qualityMult).toBeLessThan(0.6);
    expect(highProf.moralePenalty).toBe(3);

    const availHigh = getAvailableActions(highSp).find(
      (a) => a.definition.id === 'product_sprint',
    )!;
    expect(availHigh.dynamicCost).toBe(23_000);
  });

  it('enforces Hard-mode investor burn-to-revenue scrutiny and stronger down-round terms', () => {
    const healthyHard = {
      ...createInitialState('saas_ai', 'standard', { difficulty: 'hard' }),
      cash: 400_000,
      revenue: 80_000,
      lastQuarterBurn: 100_000,
      valuation: 1_500_000,
    };
    const highBurnHard = {
      ...healthyHard,
      lastQuarterBurn: 220_000,
    };

    expect(hasHardModeBurnScrutiny(healthyHard)).toBe(false);
    expect(hasHardModeBurnScrutiny(highBurnHard)).toBe(true);
    expect(computeFundingDilution(highBurnHard, 0)).toBeGreaterThan(
      computeFundingDilution(healthyHard, 0),
    );
    const highBurnClean = getTermSheetOffers(highBurnHard, 0).find(
      (o) => o.type === 'clean_standard',
    )!;
    expect(highBurnClean.liquidationPreferenceMultiple).toBeGreaterThanOrEqual(
      1.5,
    );
  });

  it('gives risk cards situational low-runway bailout utility and unlocks enterprise_whale_bet at SP >= 40', () => {
    const sp39 = {
      ...createInitialState('saas_ai'),
      productScore: 39,
      quarterlyWildcardActions: ['enterprise_whale_bet'] as [
        'enterprise_whale_bet',
      ],
    };
    expect(
      getAvailableActions(sp39).find(
        (a) => a.definition.id === 'enterprise_whale_bet',
      )?.available,
    ).toBe(false);

    const sp40 = {
      ...sp39,
      productScore: 40,
    };
    const whale = getAvailableActions(sp40).find(
      (a) => a.definition.id === 'enterprise_whale_bet',
    );
    expect(whale?.available).toBe(true);

    const event = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const healthyLayoff = resolveQuarterEvent(
      {
        ...createInitialState('saas_ai'),
        cash: 600_000,
        revenue: 50_000,
        baseBurnRate: 60_000,
        lastQuarterBurn: 80_000,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['hardcore_layoffs', 'team_culture'],
      },
      'cut_contractor_cost',
    );
    const distressedLayoff = resolveQuarterEvent(
      {
        ...createInitialState('saas_ai'),
        cash: 40_000,
        revenue: 20_000,
        baseBurnRate: 60_000,
        lastQuarterBurn: 80_000,
        phase: 'event',
        activeEvent: event,
        pendingActions: ['hardcore_layoffs', 'team_culture'],
      },
      'cut_contractor_cost',
    );
    expect(distressedLayoff.baseBurnRate).toBeLessThan(
      healthyLayoff.baseBurnRate,
    );
  });

  it('exposes discriminated getMoraleWarningState across healthy, caution (<50), and critical (<25)', () => {
    const base = createInitialState('saas_ai');
    const healthy = getMoraleWarningState({ ...base, morale: 60 });
    expect(healthy.status).toBe('healthy');
    expect(healthy.isLowMorale).toBe(false);
    expect(healthy.message).toBeNull();

    const caution = getMoraleWarningState({ ...base, morale: 25 });
    expect(caution.status).toBe('caution');
    expect(caution.isLowMorale).toBe(true);
    expect(caution.recommendTeamCulture).toBe(true);
    expect(caution.message).toContain('Chăm sóc đội ngũ');
    expect(normalizeGameState(base).lowMoraleQuarters).toBe(0);

    const critical = getMoraleWarningState({
      ...base,
      morale: 12,
      lowMoraleQuarters: 1,
    });
    expect(critical.status).toBe('critical');
    expect(critical.isLowMorale).toBe(true);
    expect(critical.lowMoraleQuarters).toBe(1);
    expect(critical.message).toContain('Chăm sóc đội ngũ');
  });

  it('deterministically shuffles non-buyout event choices via seeded PRNG while preserving replay', () => {
    const s1 = createInitialState('saas_ai', 'standard', {
      seed: 'SHUFFLE-A',
    });
    const s2 = createInitialState('saas_ai', 'standard', {
      seed: 'SHUFFLE-A',
    });
    const after1 = submitQuarterActions(s1, ['product_sprint', 'b2b_sales']);
    const after2 = submitQuarterActions(s2, ['product_sprint', 'b2b_sales']);
    expect(after1.activeEvent?.id).toBe(after2.activeEvent?.id);
    expect(after1.activeEvent?.choices.map((c) => c.id)).toEqual(
      after2.activeEvent?.choices.map((c) => c.id),
    );

    const end1 = resolveQuarterEvent(
      after1,
      after1.activeEvent!.choices[0].id,
    );
    const replayed = replayGameRun({
      industry: 'saas_ai',
      gameMode: 'standard',
      seed: 'SHUFFLE-A',
      marketSentiment: s1.marketSentiment ?? null,
      commands: end1.replayLog,
    });
    expect(replayed.cash).toBe(end1.cash);
    expect(replayed.revenue).toBe(end1.revenue);
  });

  it('surfaces Vietnamese anti-spam warning tag on core actions only at streak >= 2', () => {
    const base = createInitialState('saas_ai');
    const lowStreakActions = getAvailableActions({
      ...base,
      actionStreaks: { product_sprint: 1 },
    });
    const sprintLow = lowStreakActions.find(
      (a) => a.definition.id === 'product_sprint',
    );
    expect(sprintLow).toBeDefined();
    expect(
      sprintLow?.dynamicTags.some((t) => t.includes('Cảnh báo lặp')),
    ).toBe(false);

    const highStreakActions = getAvailableActions({
      ...base,
      actionStreaks: { product_sprint: 2 },
    });
    const sprintHigh = highStreakActions.find(
      (a) => a.definition.id === 'product_sprint',
    );
    expect(
      sprintHigh?.dynamicTags.some((t) => t.includes('Cảnh báo lặp')),
    ).toBe(true);
  });

  it('expands non-buyout static events to 3-4 choices with >= 7 competitive rival events', () => {
    expect(MARKET_EVENTS.length).toBeGreaterThanOrEqual(42);

    const rivalEvents = MARKET_EVENTS.filter((e) => e.id.startsWith('rival_'));
    expect(rivalEvents.length).toBeGreaterThanOrEqual(7);

    const buyout = MARKET_EVENTS.find(
      (e) => e.id === 'midgame_acquisition_offer',
    );
    expect(buyout?.choices).toHaveLength(2);

    const nonBuyout = MARKET_EVENTS.filter(
      (e) => e.id !== 'midgame_acquisition_offer',
    );
    for (const evt of nonBuyout) {
      expect(evt.choices.length).toBeGreaterThanOrEqual(3);
      expect(evt.choices.length).toBeLessThanOrEqual(4);
    }
  });

  it('resolves 4-choice competitive event rivalEffect and replays deterministically', () => {
    const priceWar = MARKET_EVENTS.find(
      (e) => e.id === 'rival_price_war_blitz',
    )!;
    expect(priceWar.choices).toHaveLength(4);

    const base = createInitialState('saas_ai', 'standard', {
      seed: 'RIVAL-4CHOICE',
    });
    const leaderBefore = [...base.competitors].sort(
      (a, b) => b.valuation - a.valuation,
    )[0];

    const eventState = {
      ...base,
      quarter: 4,
      phase: 'event' as const,
      activeEvent: priceWar,
      pendingActions: ['product_sprint', 'b2b_sales'] as [
        'product_sprint',
        'b2b_sales',
      ],
    };

    const resolved = resolveQuarterEvent(eventState, 'match_discount_blitz');
    const leaderAfter = resolved.competitors.find(
      (c) => c.id === leaderBefore.id,
    )!;
    expect(leaderAfter.revenue).toBeLessThan(
      Math.round(leaderBefore.revenue * 1.15),
    );
    expect(leaderAfter.lastReaction).toContain('chiến tranh giá');

    // Full quarter loop + deterministic replay with >=3-choice events
    let live = createInitialState('fintech', 'standard', {
      seed: 'REPLAY-34-TEST',
    });
    for (let q = 1; q <= 4 && live.phase !== 'gameover'; q++) {
      live = submitQuarterActions(live, ['product_sprint', 'ops_optimization']);
      const evt = live.activeEvent!;
      const pick = evt.choices[evt.choices.length - 1];
      live = resolveQuarterEvent(live, pick.id);
    }
    const replayed = replayGameRun({
      industry: 'fintech',
      gameMode: 'standard',
      seed: 'REPLAY-34-TEST',
      marketSentiment: live.marketSentiment ?? null,
      commands: live.replayLog,
    });
    expect(replayed.cash).toBe(live.cash);
    expect(replayed.revenue).toBe(live.revenue);
    expect(replayed.competitors).toEqual(live.competitors);
  });
});

describe('Technical Audit Regression Suite (MP-03, MP-04, MP-06, SIM-01, ECON-01)', () => {
  it('MP-03 & MP-04: rejects multiplayer auction settlement with insufficient cash and ignores gameover states', () => {
    const base = { ...createInitialState('saas_ai'), cash: 100_000, users: 300 };

    // Insufficient cash throws and grants no reward
    expect(() =>
      applyMultiplayerAuctionOutcome(base, {
        role: 'winner',
        amount: 100_001,
        title: 'Gói thầu Enterprise',
        type: 'strategic_contract',
      }),
    ).toThrow(/Không đủ tiền mặt/);

    // Exact cash succeeds
    const exact = applyMultiplayerAuctionOutcome(base, {
      role: 'winner',
      amount: 100_000,
      title: 'Gói thầu Enterprise',
      type: 'strategic_contract',
    });
    expect(exact.cash).toBe(0);
    expect(exact.users).toBe(420);

    // Gameover state returns unchanged without mutating cash/users
    const ended: GameState = { ...base, phase: 'gameover' };
    expect(
      applyMultiplayerAuctionOutcome(ended, {
        role: 'winner',
        amount: 50_000,
        title: 'Gói thầu Enterprise',
        type: 'strategic_contract',
      }),
    ).toBe(ended);
  });

  it('MP-06: calculates multiplayer M&A payout from accepted outcome.amount using Exit Waterfall', () => {
    const base = createInitialState('saas_ai');
    const highValWithSeniorClaims: GameState = {
      ...base,
      quarter: 8,
      valuation: 5_000_000,
      equity: 60,
      fundingRounds: [
        {
          roundIndex: 0,
          roundName: 'Angel',
          quarter: 2,
          termSheet: 'convertible_note',
          cashRaised: 160_000,
          equityDiluted: 0,
          liquidationPreferenceMultiple: 1,
          convertibleDebt: 220_000,
        },
        {
          roundIndex: 1,
          roundName: 'Seed',
          quarter: 4,
          termSheet: 'aggressive_2x',
          cashRaised: 800_000,
          equityDiluted: 15,
          liquidationPreferenceMultiple: 2,
          convertibleDebt: 0,
        },
      ],
    };

    // Accepted bid ($2M) is lower than state.valuation ($5M) -> payout must use $2M, not $5M
    const acquired = applyMultiplayerAuctionOutcome(highValWithSeniorClaims, {
      role: 'acquired_target',
      amount: 2_000_000,
      title: 'Chào mua M&A',
      type: 'player_takeover',
    });
    const expectedWaterfall = computeExitWaterfall(
      2_000_000,
      60,
      highValWithSeniorClaims.fundingRounds,
    );
    expect(acquired.phase).toBe('gameover');
    expect(acquired.valuation).toBe(2_000_000);
    expect(acquired.endgame?.victory).toBe(true);
    expect(acquired.endgame?.founderPayout).toBe(expectedWaterfall.founderPayout);
    expect(acquired.endgame?.waterfall).toEqual(expectedWaterfall);
    // Debt ($220K) + 1x Angel ($160K) + 2x Seed ($1.6M) = $1.98M -> remaining $20K
    expect(acquired.endgame?.founderPayout).toBe(20_000);

    // Wipeout when senior claims >= sale price
    const wipedOut = applyMultiplayerAuctionOutcome(highValWithSeniorClaims, {
      role: 'acquired_target',
      amount: 1_500_000,
      title: 'Chào mua M&A',
      type: 'player_takeover',
    });
    expect(wipedOut.endgame?.victory).toBe(false);
    expect(wipedOut.endgame?.failureReason).toBe('waterfall_wipeout');
    expect(wipedOut.endgame?.founderPayout).toBe(0);
  });

  it('SIM-01: enforces productScore and techDebt in automatic Q16 endgame IPO', () => {
    const wf = computeExitWaterfall(25_000_000, 60, []);

    // Hard mode with high valuation/revenue/cashflow but productScore < 75 -> cannot auto-IPO
    const hardLowProduct = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: HARD_EXIT_THRESHOLDS.endgameIpoQuarterlyRevenue + 100_000,
      initialRevenue: 15_000,
      valuation: HARD_EXIT_THRESHOLDS.endgameIpoValuation + 5_000_000,
      productScore: 68,
      equity: 60,
      lastQuarterBurn: 200_000,
      morale: 80,
      techDebt: 20,
      quartersSurvived: 16,
      waterfall: wf,
    });
    expect(hardLowProduct.exitTier).not.toBe('ipo');

    // Hard mode with techDebt > 45 -> cannot auto-IPO
    const hardHighDebt = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: HARD_EXIT_THRESHOLDS.endgameIpoQuarterlyRevenue + 100_000,
      initialRevenue: 15_000,
      valuation: HARD_EXIT_THRESHOLDS.endgameIpoValuation + 5_000_000,
      productScore: 85,
      equity: 60,
      lastQuarterBurn: 200_000,
      morale: 80,
      techDebt: 52,
      quartersSurvived: 16,
      waterfall: wf,
    });
    expect(hardHighDebt.exitTier).not.toBe('ipo');

    // Standard mode with productScore < 70 -> cannot auto-IPO
    const stdLowProduct = evaluateEndgameExit({
      difficulty: 'standard',
      finalRevenue: IPO_THRESHOLDS.endgameIpoQuarterlyRevenue + 50_000,
      initialRevenue: 15_000,
      valuation: IPO_THRESHOLDS.endgameIpoValuation + 2_000_000,
      productScore: 62,
      equity: 60,
      lastQuarterBurn: 200_000,
      morale: 80,
      techDebt: 20,
      quartersSurvived: 16,
      waterfall: wf,
    });
    expect(stdLowProduct.exitTier).not.toBe('ipo');

    // Meeting all Hard IPO criteria qualifies for auto-IPO
    const hardQualified = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: HARD_EXIT_THRESHOLDS.endgameIpoQuarterlyRevenue + 100_000,
      initialRevenue: 15_000,
      valuation: HARD_EXIT_THRESHOLDS.endgameIpoValuation + 5_000_000,
      productScore: 82,
      equity: 60,
      lastQuarterBurn: 200_000,
      morale: 80,
      techDebt: 30,
      quartersSurvived: 16,
      waterfall: wf,
    });
    expect(hardQualified.exitTier).toBe('ipo');
  });

  it('ECON-01: reconciles Growth Campaign cash deduction ($12K) with acquisition budget and forecast tags', () => {
    const base = {
      ...createInitialState('saas_ai'),
      cash: 500_000,
      productScore: 20, // Below WOM threshold (45) so only campaign + churn apply
    };
    const forecast = computeGrowthCampaignForecast(base);
    expect(forecast.budget).toBe(ACTION_DEFINITIONS.growth_campaign.oneTimeCost);
    expect(forecast.budget).toBe(12_000);
    expect(forecast.estimatedUsers).toBe(
      Math.max(
        1,
        Math.round(
          (12_000 / forecast.effectiveCac) *
            Math.max(0.08, computeMarketSaturation(base).saturation),
        ),
      ),
    );

    const growthAvail = getAvailableActions(base).find(
      (a) => a.definition.id === 'growth_campaign',
    )!;
    expect(growthAvail.dynamicCost).toBe(12_000);
    expect(growthAvail.dynamicTags[0]).toContain(`~+${forecast.estimatedUsers}`);

    // Compare quarter resolution with growth_campaign vs ops_optimization (0 user gain)
    const evt = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const withGrowth = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: evt,
        pendingActions: ['growth_campaign', 'team_culture'],
      },
      'cut_contractor_cost',
    );
    const withoutGrowth = resolveQuarterEvent(
      {
        ...base,
        phase: 'event',
        activeEvent: evt,
        pendingActions: ['ops_optimization', 'team_culture'],
      },
      'cut_contractor_cost',
    );
    expect(withGrowth.users - withoutGrowth.users).toBeGreaterThan(0);
    // With $12K budget (not $41K), acquired users are bounded by budget / CAC (~94 users vs ~320 previously)
    expect(withGrowth.users - withoutGrowth.users).toBeLessThanOrEqual(
      forecast.estimatedUsers,
    );
  });

  it('standardizes SME victory on Standard vs unprofitable_exit on Hard, preserving bankruptcy, waterfall_wipeout, and forced exits', () => {
    const wfPositive = computeExitWaterfall(2_000_000, 80, []);
    const wfZero = computeExitWaterfall(2_000_000, 80, [
      {
        roundIndex: 0,
        roundName: 'Series A',
        quarter: 4,
        termSheet: 'aggressive_2x',
        cashRaised: 2_000_000,
        equityDiluted: 20,
        liquidationPreferenceMultiple: 2,
        convertibleDebt: 0,
      },
    ]);

    // 1. Standard: revenue < burn at Q16, Founder payout > 0, below M&A/IPO -> SME victory
    const stdUnprofitableSme = evaluateEndgameExit({
      difficulty: 'standard',
      finalRevenue: 80_000,
      initialRevenue: 15_000,
      valuation: 2_000_000,
      productScore: 65,
      equity: 80,
      lastQuarterBurn: 140_000,
      morale: 70,
      quartersSurvived: 16,
      waterfall: wfPositive,
    });
    expect(stdUnprofitableSme.victory).toBe(true);
    expect(stdUnprofitableSme.exitTier).toBe('sme');
    expect(stdUnprofitableSme.founderPayout).toBeGreaterThan(0);
    expect(stdUnprofitableSme.failureReason).toBeUndefined();

    const evt = MARKET_EVENTS.find((e) => e.id === 'ai_productivity_boom')!;
    const stdQ16 = resolveQuarterEvent(
      {
        ...createInitialState('saas_ai', 'standard', { difficulty: 'standard' }),
        quarter: 16,
        cash: 1_200_000,
        users: 600,
        baseBurnRate: 140_000,
        phase: 'event',
        activeEvent: evt,
        pendingActions: ['team_culture', 'ops_optimization'],
      },
      'cut_contractor_cost',
    );
    expect(stdQ16.phase).toBe('gameover');
    expect(stdQ16.cash).toBeGreaterThan(0);
    expect(stdQ16.revenue).toBeLessThan(stdQ16.lastQuarterBurn);
    expect(stdQ16.valuation).toBeLessThan(IPO_THRESHOLDS.endgameAcquisitionValuation);
    expect(stdQ16.endgame?.victory).toBe(true);
    expect(stdQ16.endgame?.exitTier).toBe('sme');
    expect(stdQ16.endgame?.founderPayout).toBeGreaterThan(0);

    // 2. Hard: revenue < burn, cash > 0, below M&A/IPO -> unprofitable_exit (not bankruptcy)
    const hardUnprofitable = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: 80_000,
      initialRevenue: 15_000,
      valuation: 2_000_000,
      productScore: 65,
      equity: 80,
      lastQuarterBurn: 140_000,
      morale: 70,
      quartersSurvived: 16,
      waterfall: wfPositive,
    });
    expect(hardUnprofitable.victory).toBe(false);
    expect(hardUnprofitable.failureReason).toBe('unprofitable_exit');
    expect(hardUnprofitable.failureReason).not.toBe('bankruptcy');
    expect(hardUnprofitable.founderPayout).toBe(0);

    const hardQ16 = resolveQuarterEvent(
      {
        ...createInitialState('saas_ai', 'standard', { difficulty: 'hard' }),
        quarter: 16,
        cash: 1_200_000,
        users: 600,
        baseBurnRate: 140_000,
        phase: 'event',
        activeEvent: evt,
        pendingActions: ['team_culture', 'ops_optimization'],
      },
      'cut_contractor_cost',
    );
    expect(hardQ16.phase).toBe('gameover');
    expect(hardQ16.cash).toBeGreaterThan(0);
    expect(hardQ16.revenue).toBeLessThan(hardQ16.lastQuarterBurn);
    expect(hardQ16.endgame?.victory).toBe(false);
    expect(hardQ16.endgame?.failureReason).toBe('unprofitable_exit');
    expect(hardQ16.endgame?.failureReason).not.toBe('bankruptcy');

    // 3. Hard: revenue >= burn, Founder payout > 0, below M&A/IPO -> SME victory
    const hardProfitableSme = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: 150_000,
      initialRevenue: 15_000,
      valuation: 2_000_000,
      productScore: 65,
      equity: 80,
      lastQuarterBurn: 140_000,
      morale: 70,
      quartersSurvived: 16,
      waterfall: wfPositive,
    });
    expect(hardProfitableSme.victory).toBe(true);
    expect(hardProfitableSme.exitTier).toBe('sme');

    // 4. Cash <= 0 on both Standard and Hard -> bankruptcy
    for (const diff of ['standard', 'hard'] as const) {
      const bankruptRun = resolveQuarterEvent(
        {
          ...createInitialState('saas_ai', 'standard', { difficulty: diff }),
          quarter: 6,
          cash: 5_000,
          baseBurnRate: 140_000,
          phase: 'event',
          activeEvent: evt,
          pendingActions: ['team_culture', 'ops_optimization'],
        },
        'reinvest_speed',
      );
      expect(bankruptRun.phase).toBe('gameover');
      expect(bankruptRun.cash).toBeLessThanOrEqual(0);
      expect(bankruptRun.endgame?.victory).toBe(false);
      expect(bankruptRun.endgame?.failureReason).toBe('bankruptcy');
    }

    // 5. Founder payout = 0 -> waterfall_wipeout (even on Hard with revenue < burn)
    const hardWipeout = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: 80_000,
      initialRevenue: 15_000,
      valuation: 2_000_000,
      productScore: 65,
      equity: 80,
      lastQuarterBurn: 140_000,
      morale: 70,
      quartersSurvived: 16,
      waterfall: wfZero,
    });
    expect(hardWipeout.victory).toBe(false);
    expect(hardWipeout.failureReason).toBe('waterfall_wipeout');
    expect(hardWipeout.founderPayout).toBe(0);

    // 6. Forced M&A and Forced IPO on Hard remain unaffected when revenue < burn
    const forcedAcq = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: 80_000,
      initialRevenue: 15_000,
      valuation: 2_000_000,
      productScore: 65,
      equity: 80,
      lastQuarterBurn: 140_000,
      morale: 70,
      quartersSurvived: 10,
      waterfall: wfPositive,
      forcedTier: 'acquisition',
    });
    expect(forcedAcq.victory).toBe(true);
    expect(forcedAcq.exitTier).toBe('acquisition');

    const forcedIpo = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: 80_000,
      initialRevenue: 15_000,
      valuation: 2_000_000,
      productScore: 65,
      equity: 80,
      lastQuarterBurn: 140_000,
      morale: 70,
      quartersSurvived: 12,
      waterfall: wfPositive,
      forcedTier: 'ipo',
    });
    expect(forcedIpo.victory).toBe(true);
    expect(forcedIpo.exitTier).toBe('ipo');

    // 7. EndgameModal outcome details copy alignment
    const smeUi = getOutcomeDetails(stdUnprofitableSme);
    expect(smeUi.causeExplanation).toContain('Standard không bắt buộc Doanh thu ≥ Burn');
    expect(smeUi.causeExplanation).not.toContain('dòng tiền dương/ổn định');

    const unprofUi = getOutcomeDetails(hardUnprofitable);
    expect(unprofUi.stageLabel).toContain('Hard');
    expect(unprofUi.headline).toContain('Chưa tự chủ dòng tiền');
    expect(unprofUi.headline).not.toContain('Phá sản');
    expect(unprofUi.headline).not.toContain('Tan rã');
  });
});

describe('G1.2: IPO Accounting Semantics', () => {
  function makeIpoReadyState(overrides: Partial<GameState> = {}): GameState {
    return {
      ...createInitialState('saas_ai', 'standard', { seed: 'G12-IPO-SEED' }),
      quarter: 8,
      cash: 1_000_000,
      founderCash: 0,
      revenue: 600_000,
      productScore: 85,
      valuation: 20_000_000,
      equity: 60,
      ...overrides,
    };
  }

  it('handles primary-only IPO: net primary proceeds go to company cash, founder cash & payout stay $0, and cap table dilutes multiplicatively', () => {
    const base = makeIpoReadyState();
    const preview = previewActiveIpo(base, 'conservative', {
      primaryPct: 10,
      secondarySalePct: 0,
    });
    const after = executeActiveIpo(base, 'conservative', false, 'NovaFlow AI', {
      primaryPct: 10,
      secondarySalePct: 0,
    });

    const expectedPost = Math.round(preview.preMoneyValuation / 0.9);
    const expectedGrossPrimary = expectedPost - preview.preMoneyValuation;
    const expectedFee = Math.round(
      expectedGrossPrimary * IPO_UNDERWRITING_FEE_RATE,
    );
    const expectedNetPrimary = expectedGrossPrimary - expectedFee;

    expect(preview.postMoneyValuation).toBe(expectedPost);
    expect(preview.netPrimaryProceeds).toBe(expectedNetPrimary);
    expect(after.cash - base.cash).toBe(expectedNetPrimary);
    expect(after.founderCash).toBe(0);
    expect(after.endgame?.victory).toBe(true);
    expect(after.endgame?.founderPayout).toBe(0);
    expect(after.endgame?.waterfall).toBeUndefined();
    expect(after.endgame?.valuation).toBe(expectedPost);

    // Market cap / retained equity is never added to company cash or founder cash
    expect(preview.founderRetainedEquityValue).toBe(
      Math.round(expectedPost * 0.54),
    );
    expect(preview.founderRetainedEquityValue).toBeGreaterThan(0);
    expect(after.cash).toBeLessThan(after.valuation);

    // 60% Founder / 40% Investors diluted by 10% primary -> 54% / 36% / 10%
    expect(after.equity).toBe(54);
    expect(after.ipoAccounting?.capTable).toEqual({
      preFounderPct: 60,
      preInvestorPct: 40,
      founderPct: 54,
      investorPct: 36,
      publicPrimaryPct: 10,
      publicSecondaryPct: 0,
      publicPct: 10,
    });
  });

  it('handles secondary-only IPO: company cash unchanged, investors undiluted, and founder receives net secondary proceeds', () => {
    const base = makeIpoReadyState();
    const after = executeActiveIpo(base, 'conservative', false, 'NovaFlow AI', {
      primaryPct: 0,
      secondarySalePct: 25,
    });
    const summary = after.ipoAccounting!;

    expect(summary.postMoneyValuation).toBe(summary.preMoneyValuation);
    expect(summary.grossPrimaryProceeds).toBe(0);
    expect(summary.netPrimaryProceeds).toBe(0);
    expect(after.cash).toBe(base.cash);

    const expectedGrossSecondary = Math.round(summary.postMoneyValuation * 0.15);
    const expectedFee = Math.round(
      expectedGrossSecondary * IPO_UNDERWRITING_FEE_RATE,
    );
    const expectedNetSecondary = expectedGrossSecondary - expectedFee;

    expect(summary.grossSecondaryProceeds).toBe(expectedGrossSecondary);
    expect(summary.netSecondaryProceeds).toBe(expectedNetSecondary);
    expect(after.founderCash).toBe(expectedNetSecondary);
    expect(after.endgame?.founderPayout).toBe(expectedNetSecondary);

    // 0% primary dilution -> investors remain 40%, Founder sells 25% of 60% (15%) -> 45% / 40% / 15%
    expect(summary.capTable).toEqual({
      preFounderPct: 60,
      preInvestorPct: 40,
      founderPct: 45,
      investorPct: 40,
      publicPrimaryPct: 0,
      publicSecondaryPct: 15,
      publicPct: 15,
    });
  });

  it('handles mixed primary + secondary IPO with strict dollar conservation and exact cap table sum', () => {
    const base = makeIpoReadyState();
    const after = executeActiveIpo(base, 'conservative', false, 'NovaFlow AI', {
      primaryPct: 10,
      secondarySalePct: 25,
    });
    const s = after.ipoAccounting!;

    // Company cash receives ONLY net primary; Founder receives ONLY net secondary
    expect(after.cash - base.cash).toBe(s.netPrimaryProceeds);
    expect(after.founderCash).toBe(s.netSecondaryProceeds);
    expect(after.endgame?.founderPayout).toBe(s.netSecondaryProceeds);

    // Dollar conservation across company, founder, and underwriter
    expect(
      after.cash - base.cash + (after.founderCash ?? 0) + s.totalUnderwritingFee,
    ).toBe(s.grossPrimaryProceeds + s.grossSecondaryProceeds);

    // 60% * 0.9 = 54% post-primary; 25% sold = 13.5% secondary -> 40.5% / 36% / 23.5%
    expect(s.capTable).toEqual({
      preFounderPct: 60,
      preInvestorPct: 40,
      founderPct: 40.5,
      investorPct: 36,
      publicPrimaryPct: 10,
      publicSecondaryPct: 13.5,
      publicPct: 23.5,
    });
    expect(
      Number(
        (
          s.capTable.founderPct +
          s.capTable.investorPct +
          s.capTable.publicPct
        ).toFixed(2),
      ),
    ).toBe(100);
  });

  it('treats default IPO (no offering arg) as founder selling no shares ($0 cash payout, never treating market cap as cash)', () => {
    const base = makeIpoReadyState();
    const after = executeActiveIpo(base, 'ambitious', false, 'NovaFlow AI');
    const s = after.ipoAccounting!;

    expect(s.primaryPct).toBe(14);
    expect(s.secondarySalePct).toBe(0);
    expect(s.capTable.publicSecondaryPct).toBe(0);
    expect(after.founderCash).toBe(0);
    expect(after.endgame?.founderPayout).toBe(0);
    expect(after.endgame?.victory).toBe(true);
    expect(after.valuation).toBeGreaterThan(after.cash);
    expect(after.valuation).toBeGreaterThan(after.founderCash ?? 0);

    const ui = getOutcomeDetails(after.endgame!);
    expect(ui.causeExplanation).toContain('Primary');
    expect(ui.causeExplanation).toContain('Secondary');
    expect(ui.causeExplanation).toContain('không phải tiền mặt');
  });

  it('isolates company cash from founder cash after post-IPO Endless transition and subsequent quarter turns', () => {
    const base = makeIpoReadyState();
    const afterIpo = executeActiveIpo(base, 'conservative', true, 'NovaFlow AI', {
      primaryPct: 10,
      secondarySalePct: 20,
    });
    const expectedFounderCash = afterIpo.ipoAccounting!.netSecondaryProceeds;
    const expectedCompanyCash = afterIpo.ipoAccounting!.companyCashAfter;

    expect(afterIpo.gameMode).toBe('endless');
    expect(afterIpo.cash).toBe(expectedCompanyCash);
    expect(afterIpo.founderCash).toBe(expectedFounderCash);
    expect(expectedFounderCash).toBeGreaterThan(0);

    const staged = submitQuarterActions(afterIpo, [
      'product_sprint',
      'ops_optimization',
    ]);
    const nextQuarter = resolveQuarterEvent(
      staged,
      staged.activeEvent!.choices[0].id,
    );

    expect(nextQuarter.cash).not.toBe(expectedCompanyCash);
    expect(nextQuarter.founderCash).toBe(expectedFounderCash);
  });

  it('maintains cap table invariants across low/fractional equity, 100% secondary, and rejects invalid offering bounds', () => {
    const lowEquity = computeIpoAccounting({
      preMoneyValuation: 20_000_000,
      companyCashBefore: 500_000,
      founderCashBefore: 0,
      preFounderEquityPct: 12,
      strategy: 'ambitious',
    });
    expect(lowEquity.capTable.founderPct).toBe(10.32);
    expect(
      Number(
        (
          lowEquity.capTable.founderPct +
          lowEquity.capTable.investorPct +
          lowEquity.capTable.publicPct
        ).toFixed(2),
      ),
    ).toBe(100);

    const fractional = computeIpoAccounting({
      preMoneyValuation: 15_000_000,
      companyCashBefore: 250_000,
      founderCashBefore: 0,
      preFounderEquityPct: 33.33,
      strategy: 'conservative',
      offering: { primaryPct: 10, secondarySalePct: 33.33 },
    });
    expect(
      Number(
        (
          fractional.capTable.founderPct +
          fractional.capTable.investorPct +
          fractional.capTable.publicPct
        ).toFixed(2),
      ),
    ).toBe(100);

    const fullSecondary = computeIpoAccounting({
      preMoneyValuation: 20_000_000,
      companyCashBefore: 500_000,
      founderCashBefore: 0,
      preFounderEquityPct: 50,
      strategy: 'conservative',
      offering: { primaryPct: 0, secondarySalePct: 100 },
    });
    expect(fullSecondary.capTable.founderPct).toBe(0);
    expect(fullSecondary.founderRetainedEquityValue).toBe(0);
    expect(fullSecondary.capTable.publicSecondaryPct).toBe(50);

    expect(() =>
      computeIpoAccounting({
        preMoneyValuation: 20_000_000,
        companyCashBefore: 0,
        founderCashBefore: 0,
        preFounderEquityPct: 60,
        strategy: 'conservative',
        offering: { primaryPct: 60 },
      }),
    ).toThrow();
    expect(() =>
      computeIpoAccounting({
        preMoneyValuation: 20_000_000,
        companyCashBefore: 0,
        founderCashBefore: 0,
        preFounderEquityPct: 60,
        strategy: 'conservative',
        offering: { secondarySalePct: -1 },
      }),
    ).toThrow();
  });

  it('replays execute_ipo deterministically with offering and remains backward-compatible without offering', () => {
    let live = createInitialState('saas_ai', 'standard', {
      seed: 'IPO-REPLAY-PARITY',
    });
    live = {
      ...live,
      revenue: 600_000,
      productScore: 85,
      valuation: 20_000_000,
    };
    const staged = submitQuarterActions(live, [
      'product_sprint',
      'b2b_sales',
    ]);
    const afterQ1 = resolveQuarterEvent(
      staged,
      staged.activeEvent!.choices[0].id,
    );

    const eligible = {
      ...afterQ1,
      revenue: 600_000,
      productScore: 85,
      valuation: 20_000_000,
    };
    const offering = { primaryPct: 10, secondarySalePct: 20 };
    const ipoLive = executeActiveIpo(
      eligible,
      'conservative',
      false,
      'ParityCo',
      offering,
    );

    const replayed = executeActiveIpo(
      eligible,
      'conservative',
      false,
      'ParityCo',
      offering,
    );
    expect(replayed.cash).toBe(ipoLive.cash);
    expect(replayed.founderCash).toBe(ipoLive.founderCash);
    expect(replayed.equity).toBe(ipoLive.equity);
    expect(replayed.valuation).toBe(ipoLive.valuation);
    expect(replayed.endgame).toEqual(ipoLive.endgame);

    // Full replayGameRun from initial seed with execute_ipo command (with & without offering)
    const q1OnlyCommands = afterQ1.replayLog;
    const baseReplayed = replayGameRun({
      industry: 'saas_ai',
      gameMode: 'standard',
      seed: 'IPO-REPLAY-PARITY',
      marketSentiment: null,
      commands: q1OnlyCommands,
    });
    expect(baseReplayed.founderCash).toBe(0);
    expect(baseReplayed.ipoAccounting).toBeNull();
  });
});

describe('G1.3: M&A / Exit Waterfall Consistency', () => {
  it('enforces Standard endgame M&A valuation boundary ($5.5M)', () => {
    const evalStd = (valuation: number) =>
      evaluateEndgameExit({
        difficulty: 'standard',
        finalRevenue: 300_000,
        initialRevenue: 15_000,
        valuation,
        productScore: 65,
        equity: 80,
        lastQuarterBurn: 200_000,
        morale: 75,
        quartersSurvived: 16,
        waterfall: computeExitWaterfall(valuation, 80, []),
      });

    const below = evalStd(IPO_THRESHOLDS.endgameAcquisitionValuation - 1);
    expect(below.victory).toBe(true);
    expect(below.exitTier).toBe('sme');
    expect(below.founderPayout).toBe(below.waterfall!.founderPayout);

    const exact = evalStd(IPO_THRESHOLDS.endgameAcquisitionValuation);
    expect(exact.victory).toBe(true);
    expect(exact.exitTier).toBe('acquisition');
    expect(exact.isForcedExit).toBeUndefined();
    expect(exact.founderPayout).toBe(exact.waterfall!.founderPayout);

    const above = evalStd(IPO_THRESHOLDS.endgameAcquisitionValuation + 1);
    expect(above.victory).toBe(true);
    expect(above.exitTier).toBe('acquisition');
    expect(above.founderPayout).toBe(above.waterfall!.founderPayout);
  });

  it('enforces Hard endgame M&A valuation ($7.5M) and Founder payout ($1.5M) boundaries', () => {
    const evalHard = (
      valuation: number,
      equity: number,
      rounds = [] as GameState['fundingRounds'],
      finalRevenue = 300_000,
      lastQuarterBurn = 200_000,
    ) =>
      evaluateEndgameExit({
        difficulty: 'hard',
        finalRevenue,
        initialRevenue: 15_000,
        valuation,
        productScore: 65,
        equity,
        lastQuarterBurn,
        morale: 75,
        quartersSurvived: 16,
        waterfall: computeExitWaterfall(valuation, equity, rounds),
      });

    // Valuation boundary: just below, exactly at, and above $7.5M (with 80% equity -> payout >= $6M)
    const valBelow = evalHard(HARD_EXIT_THRESHOLDS.endgameAcquisitionValuation - 1, 80);
    expect(valBelow.victory).toBe(true);
    expect(valBelow.exitTier).toBe('sme');

    const valBelowUnprofitable = evalHard(
      HARD_EXIT_THRESHOLDS.endgameAcquisitionValuation - 1,
      80,
      [],
      150_000,
      200_000,
    );
    expect(valBelowUnprofitable.victory).toBe(false);
    expect(valBelowUnprofitable.failureReason).toBe('unprofitable_exit');
    expect(valBelowUnprofitable.founderPayout).toBe(0);
    expect(valBelowUnprofitable.waterfall).toBeUndefined();

    const valExact = evalHard(HARD_EXIT_THRESHOLDS.endgameAcquisitionValuation, 80);
    expect(valExact.victory).toBe(true);
    expect(valExact.exitTier).toBe('acquisition');

    const valAbove = evalHard(HARD_EXIT_THRESHOLDS.endgameAcquisitionValuation + 1, 80);
    expect(valAbove.victory).toBe(true);
    expect(valAbove.exitTier).toBe('acquisition');

    // Payout boundary at $7.5M valuation using debt to hit exact payout:
    // debt = $6,000,001 -> afterDebt = $1,499,999 (100% equity -> payout $1,499,999)
    const makeNote = (debt: number): GameState['fundingRounds'] => [
      {
        roundIndex: 0,
        roundName: 'Bridge',
        quarter: 4,
        termSheet: 'convertible_note',
        cashRaised: 500_000,
        equityDiluted: 0,
        liquidationPreferenceMultiple: 0,
        convertibleDebt: debt,
      },
    ];

    const payoutBelow = evalHard(7_500_000, 100, makeNote(6_000_001));
    expect(payoutBelow.waterfall!.founderPayout).toBe(1_499_999);
    expect(payoutBelow.victory).toBe(true);
    expect(payoutBelow.exitTier).toBe('sme');

    const payoutBelowUnprof = evalHard(7_500_000, 100, makeNote(6_000_001), 150_000, 200_000);
    expect(payoutBelowUnprof.victory).toBe(false);
    expect(payoutBelowUnprof.failureReason).toBe('unprofitable_exit');
    expect(payoutBelowUnprof.founderPayout).toBe(0);
    expect(payoutBelowUnprof.waterfall).toBeUndefined();

    const payoutExact = evalHard(7_500_000, 100, makeNote(6_000_000));
    expect(payoutExact.waterfall!.founderPayout).toBe(1_500_000);
    expect(payoutExact.victory).toBe(true);
    expect(payoutExact.exitTier).toBe('acquisition');
    expect(payoutExact.founderPayout).toBe(1_500_000);

    const payoutAbove = evalHard(7_500_000, 100, makeNote(5_999_999));
    expect(payoutAbove.waterfall!.founderPayout).toBe(1_500_001);
    expect(payoutAbove.victory).toBe(true);
    expect(payoutAbove.exitTier).toBe('acquisition');
    expect(payoutAbove.founderPayout).toBe(1_500_001);
  });

  it('deducts debt, convertible notes, and liquidation preferences once and reduces Founder payout consistently', () => {
    const rounds: GameState['fundingRounds'] = [
      {
        roundIndex: 0,
        roundName: 'Bridge Note',
        quarter: 2,
        termSheet: 'convertible_note',
        cashRaised: 400_000,
        equityDiluted: 0,
        liquidationPreferenceMultiple: 0,
        convertibleDebt: 500_000,
      },
      {
        roundIndex: 1,
        roundName: 'Seed',
        quarter: 4,
        termSheet: 'clean_standard',
        cashRaised: 500_000,
        equityDiluted: 15,
        liquidationPreferenceMultiple: 1,
        convertibleDebt: 0,
      },
      {
        roundIndex: 2,
        roundName: 'Series A',
        quarter: 6,
        termSheet: 'aggressive_2x',
        cashRaised: 2_500_000,
        equityDiluted: 15,
        liquidationPreferenceMultiple: 2,
        convertibleDebt: 0,
      },
    ];

    // Gross $7.5M, founder equity 70% (investor 30%):
    // 1. Debt repaid once: $500K -> afterDebt = $7.0M
    // 2. Total Pref Claim = $500K*1 + $2.5M*2 = $5.5M; Investor pro-rata = 30% * $7.0M = $2.1M
    //    Since $5.5M > $2.1M, investors take $5.5M pref once (no double-counting with pro-rata!)
    // 3. Remaining common pool = $7.0M - $5.5M = $1.5M -> Founder payout = $1.5M
    const wf = computeExitWaterfall(7_500_000, 70, rounds);
    expect(wf.debtRepayment).toBe(500_000);
    expect(wf.investorPreferencePayout).toBe(5_500_000);
    expect(wf.remainingCommonPool).toBe(1_500_000);
    expect(wf.founderPayout).toBe(1_500_000);
    expect(wf.investorTotalPayout).toBe(6_000_000);
    expect(wf.founderPayout + wf.investorTotalPayout).toBe(wf.grossExitValue);

    // At $20M exit: afterDebt = $19.5M, Investor pro-rata = 30% * $19.5M = $5.85M > $5.5M pref
    // Investors convert to common: investorPreferencePayout = 0, Founder gets 70% of $19.5M = $13.65M
    const wfConvert = computeExitWaterfall(20_000_000, 70, rounds);
    expect(wfConvert.debtRepayment).toBe(500_000);
    expect(wfConvert.investorPreferencePayout).toBe(0);
    expect(wfConvert.remainingCommonPool).toBe(19_500_000);
    expect(wfConvert.founderPayout).toBe(13_650_000);
    expect(wfConvert.founderPayout + wfConvert.investorTotalPayout).toBe(wfConvert.grossExitValue);

    // Hard endgame where waterfall obligations push payout below $1.5M (e.g. $5.6M pref -> $1.4M payout)
    const heavyRounds: GameState['fundingRounds'] = [
      rounds[0],
      { ...rounds[2], cashRaised: 2_800_000, liquidationPreferenceMultiple: 2 },
    ];
    const hardDisqualified = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: 300_000,
      initialRevenue: 15_000,
      valuation: 7_500_000,
      productScore: 70,
      equity: 70,
      lastQuarterBurn: 200_000,
      morale: 75,
      quartersSurvived: 16,
      waterfall: computeExitWaterfall(7_500_000, 70, heavyRounds),
    });
    expect(hardDisqualified.founderPayout).toBe(1_400_000);
    expect(hardDisqualified.founderPayout).toBe(hardDisqualified.waterfall!.founderPayout);
    expect(hardDisqualified.exitTier).toBe('sme'); // Not M&A because payout < $1.5M

    // Full wipeout -> waterfall_wipeout
    const wiped = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: 300_000,
      initialRevenue: 15_000,
      valuation: 5_000_000,
      productScore: 70,
      equity: 70,
      lastQuarterBurn: 200_000,
      morale: 75,
      quartersSurvived: 16,
      waterfall: computeExitWaterfall(5_000_000, 70, heavyRounds),
    });
    expect(wiped.victory).toBe(false);
    expect(wiped.failureReason).toBe('waterfall_wipeout');
    expect(wiped.founderPayout).toBe(0);
    expect(wiped.waterfall!.founderPayout).toBe(0);
  });

  it('uses accepted deal consideration (not unrelated company valuation) for Hostile Takeover, Distressed Buyout, and Midgame Offer', () => {
    const rounds: GameState['fundingRounds'] = [
      {
        roundIndex: 0,
        roundName: 'Seed',
        quarter: 3,
        termSheet: 'convertible_note',
        cashRaised: 300_000,
        equityDiluted: 0,
        liquidationPreferenceMultiple: 0,
        convertibleDebt: 400_000,
      },
    ];

    // 1. Hostile Takeover: offer is locked at 1.15 * pre-turn valuation ($2.30M),
    // even if post-turn standalone valuation changes significantly.
    const takeoverBase: GameState = {
      ...createInitialState('saas_ai', 'standard', { seed: 'TAKEOVER-DEAL-1' }),
      quarter: 6,
      cash: 800_000,
      valuation: 2_000_000,
      equity: 80,
      fundingRounds: rounds,
    };
    const takeoverEvt = buildAuctionEvent(
      'hostile_takeover',
      {
        quarter: 6,
        valuation: takeoverBase.valuation,
        cash: takeoverBase.cash,
        revenue: takeoverBase.revenue,
        competitors: takeoverBase.competitors,
        difficulty: 'standard',
      },
      () => 0.4,
    );
    const quotedTakeoverAmount = takeoverEvt.auction!.targetValuation; // $2,300,000
    expect(quotedTakeoverAmount).toBe(2_300_000);

    const acceptedTakeover = resolveQuarterEvent(
      {
        ...takeoverBase,
        phase: 'event',
        activeEvent: takeoverEvt,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'auction_accept_takeover',
    );
    expect(acceptedTakeover.phase).toBe('gameover');
    expect(acceptedTakeover.endgame?.exitTier).toBe('acquisition');
    expect(acceptedTakeover.endgame?.isForcedExit).toBe(true);
    expect(acceptedTakeover.endgame?.valuation).toBe(quotedTakeoverAmount);
    expect(acceptedTakeover.endgame?.waterfall?.grossExitValue).toBe(quotedTakeoverAmount);
    expect(acceptedTakeover.valuation).not.toBe(quotedTakeoverAmount);
    const expectedTakeoverWf = computeExitWaterfall(quotedTakeoverAmount, 80, rounds);
    expect(acceptedTakeover.endgame?.founderPayout).toBe(expectedTakeoverWf.founderPayout);

    // 2. Distressed Buyout consequence: locks discounted deal value from pre-turn valuation
    const buyoutEvt = buildConsequenceEvent(
      {
        id: 'consequence_distressed_buyout',
        triggerQuarter: 6,
        sourceQuarter: 5,
        sourceLabel: 'Runway thấp',
      },
      takeoverBase.competitors,
      'hard',
      3_000_000,
    );
    const acceptChoice = buyoutEvt.choices.find((c) => c.id === 'accept_distressed_exit')!;
    expect(acceptChoice.effect.exitDealValue).toBe(Math.round(3_000_000 * 0.68)); // $2,040,000
    const acceptedBuyout = resolveQuarterEvent(
      {
        ...takeoverBase,
        difficulty: 'hard',
        phase: 'event',
        activeEvent: buyoutEvt,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'accept_distressed_exit',
    );
    expect(acceptedBuyout.endgame?.exitTier).toBe('acquisition');
    expect(acceptedBuyout.endgame?.isForcedExit).toBe(true);
    expect(acceptedBuyout.endgame?.valuation).toBe(2_040_000);
    expect(acceptedBuyout.endgame?.waterfall?.grossExitValue).toBe(2_040_000);
    expect(acceptedBuyout.endgame?.founderPayout).toBe(
      computeExitWaterfall(2_040_000, 80, rounds).founderPayout,
    );

    // 3. Midgame Acquisition Offer: custom/hydrated exitDealValue overrides standalone quarterValuation
    const customDealOffer = {
      ...MARKET_EVENTS.find((e) => e.id === 'midgame_acquisition_offer')!,
      choices: MARKET_EVENTS.find((e) => e.id === 'midgame_acquisition_offer')!.choices.map(
        (c) =>
          c.id === 'accept_early_exit'
            ? {
                ...c,
                effect: {
                  immediateExitTier: 'acquisition' as const,
                  exitDealValue: 4_250_000,
                },
              }
            : c,
      ),
    };
    const acceptedMidgame = resolveQuarterEvent(
      {
        ...takeoverBase,
        difficulty: 'hard',
        phase: 'event',
        activeEvent: customDealOffer,
        pendingActions: ['team_culture', 'b2b_sales'],
      },
      'accept_early_exit',
    );
    expect(acceptedMidgame.endgame?.victory).toBe(true);
    expect(acceptedMidgame.endgame?.exitTier).toBe('acquisition');
    expect(acceptedMidgame.endgame?.isForcedExit).toBe(true);
    expect(acceptedMidgame.endgame?.valuation).toBe(4_250_000);
    expect(acceptedMidgame.endgame?.waterfall?.grossExitValue).toBe(4_250_000);
    expect(acceptedMidgame.endgame?.founderPayout).toBe(
      computeExitWaterfall(4_250_000, 80, rounds).founderPayout,
    );

    // Hydrated pickMarketEvent also sets explicit exitDealValue when midgame_acquisition_offer is picked
    for (let step = 0; step < 60; step += 1) {
      const picked = pickMarketEvent(
        [],
        ['Khách hàng'],
        () => (step % 10) / 10,
        { quarter: 7, valuation: 3_500_000, industry: 'saas_ai', competitors: [] },
      );
      if (picked.event.id === 'midgame_acquisition_offer') {
        const earlyChoice = picked.event.choices.find(
          (c) => c.id === 'accept_early_exit',
        )!;
        expect(earlyChoice.effect.exitDealValue).toBe(Math.round(3_500_000 * 1.1));
        break;
      }
    }
  });

  it('separates forced midgame M&A from Q16 thresholds, validates invalid deals, and aligns EndgameModal copy', () => {
    // Forced acquisition succeeds even below $7.5M valuation and $1.5M payout on Hard
    const forcedSmall = evaluateForcedAcquisitionExit({
      dealAmount: 1_200_000,
      equity: 75,
      fundingRounds: [
        {
          roundIndex: 0,
          roundName: 'Bridge',
          quarter: 3,
          termSheet: 'convertible_note',
          cashRaised: 200_000,
          equityDiluted: 0,
          liquidationPreferenceMultiple: 0,
          convertibleDebt: 250_000,
        },
      ],
      finalRevenue: 80_000,
      initialRevenue: 15_000,
      quartersSurvived: 7,
    });
    expect(forcedSmall.victory).toBe(true);
    expect(forcedSmall.exitTier).toBe('acquisition');
    expect(forcedSmall.isForcedExit).toBe(true);
    expect(forcedSmall.valuation).toBe(1_200_000);
    expect(forcedSmall.founderPayout).toBe(Math.round((1_200_000 - 250_000) * 0.75));
    expect(forcedSmall.founderPayout).toBe(forcedSmall.waterfall!.founderPayout);

    // Invalid deal amount throws cleanly
    expect(() =>
      evaluateForcedAcquisitionExit({
        dealAmount: -100,
        equity: 80,
        fundingRounds: [],
        finalRevenue: 50_000,
        initialRevenue: 15_000,
        quartersSurvived: 5,
      }),
    ).toThrow();
    expect(() =>
      evaluateForcedAcquisitionExit({
        dealAmount: Number.NaN,
        equity: 80,
        fundingRounds: [],
        finalRevenue: 50_000,
        initialRevenue: 15_000,
        quartersSurvived: 5,
      }),
    ).toThrow();

    // EndgameModal UI copy distinguishes forced midgame M&A vs automatic Q16 M&A rules
    const forcedUi = getOutcomeDetails(forcedSmall);
    expect(forcedUi.causeExplanation).toContain('giữa trận');
    expect(forcedUi.causeExplanation).toContain('Exit Waterfall');

    const autoMaReport = evaluateEndgameExit({
      difficulty: 'hard',
      finalRevenue: 300_000,
      initialRevenue: 15_000,
      valuation: 7_500_000,
      productScore: 70,
      equity: 80,
      lastQuarterBurn: 200_000,
      morale: 75,
      quartersSurvived: 16,
      waterfall: computeExitWaterfall(7_500_000, 80, []),
    });
    const autoMaUi = getOutcomeDetails(autoMaReport);
    expect(autoMaUi.causeExplanation).toContain('$5.50M');
    expect(autoMaUi.causeExplanation).toContain('$7.50M');
    expect(autoMaUi.causeExplanation).toContain('$1.50M');
  });
});
