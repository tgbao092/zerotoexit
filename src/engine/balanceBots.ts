import { getAvailableActions } from './actions.js';
import { INDUSTRY_LIST } from './constants.js';
import { mulberry32 } from './rng.js';
import {
  calculateRunwayMonths,
  createInitialState,
  getRunwayWarningState,
  hireExecutive,
  resolveQuarterEvent,
  submitQuarterActions,
} from './simulation.js';
import type {
  ActionId,
  DifficultyLevel,
  EventChoice,
  GameState,
  IndustryId,
  TermSheetType,
} from './types.js';

export type StrategyName =
  | 'random'
  | 'growth_heavy'
  | 'product_heavy'
  | 'lean_ops'
  | 'high_risk_gambler'
  | 'ev_optimizer'
  | 'c_level_ma_hunter'
  | 'balanced_heuristic'
  | 'dominant_4rule'
  | 'banner_follower'
  | 'newbie'
  | 'desperation_risk';

export const STRATEGIES: readonly StrategyName[] = [
  'random',
  'growth_heavy',
  'product_heavy',
  'lean_ops',
  'high_risk_gambler',
  'ev_optimizer',
  'c_level_ma_hunter',
  'balanced_heuristic',
  'dominant_4rule',
  'banner_follower',
  'newbie',
  'desperation_risk',
];

export const EXPERT_STRATEGIES: readonly StrategyName[] = [
  'ev_optimizer',
  'balanced_heuristic',
];

export const NON_EXPERT_STRATEGIES: readonly StrategyName[] = STRATEGIES.filter(
  (s) => !EXPERT_STRATEGIES.includes(s),
);

export interface FixedPolicySpec {
  pair: [ActionId, ActionId];
  runwayThreshold: number;
  moraleThreshold: number;
}

export const WILDCARD_PRIORITY: ActionId[] = [
  'gray_hat_viral',
  'all_in_ai_pivot',
  'predatory_pricing',
  'regulatory_arbitrage',
  'aggressive_data_monetization',
  'founder_stunt_pr',
  'enterprise_whale_bet',
  'hardcore_layoffs',
];

export function toPct(num: number, den: number): number {
  return Number(((num / Math.max(1, den)) * 100).toFixed(1));
}

export function scoreEventChoice(choice: EventChoice, state: GameState): number {
  const eff = choice.effect;
  if (eff.immediateExitTier === 'acquisition') return -1_000;
  if (eff.auctionAction) {
    if (eff.auctionAction.mode === 'accept_takeover') return -1_000;
    if (eff.auctionAction.mode === 'pass') return 0;
    const bid = eff.auctionAction.bidAmount ?? 0;
    return state.cash >= bid * 1.45 ? 80 : -50;
  }
  const runway = calculateRunwayMonths(
    state.cash,
    state.revenue,
    state.lastQuarterBurn,
  );
  const cashWeight = runway < 6 ? 3 : 1;
  const moraleWeight = state.morale < 50 ? 3 : 1.5;
  let score = 0;
  if (eff.cashDelta) score += (eff.cashDelta / 2_000) * cashWeight;
  if (eff.burnDelta) score -= (eff.burnDelta / 2_000) * cashWeight;
  if (eff.baseBurnDelta) score -= (eff.baseBurnDelta / 800) * cashWeight;
  if (eff.productDelta) score += eff.productDelta * 3;
  if (eff.moraleDelta) score += eff.moraleDelta * moraleWeight;
  if (eff.usersMultiplier) {
    const userWeight =
      state.users >= 2_400 ? 10 : state.users >= 1_500 ? 55 : 120;
    score += (eff.usersMultiplier - 1) * userWeight;
  }
  if (eff.revenueMultiplier) score += (eff.revenueMultiplier - 1) * 100;
  if (eff.arpuMultiplier) score += (eff.arpuMultiplier - 1) * 110;
  if (eff.equityDelta) score += eff.equityDelta * 4;
  if (eff.valuationMultiplierDelta) score += eff.valuationMultiplierDelta * 40;
  if (eff.crashIfLowProduct && state.productScore < eff.crashIfLowProduct.threshold) {
    score -= 120;
  }
  if (eff.rivalEffect) {
    const revDelta = (1 - (eff.rivalEffect.revenueMultiplier ?? 1)) * 15;
    const prodDelta = -(eff.rivalEffect.productDelta ?? 0) * 0.5;
    const targetMult = eff.rivalEffect.target === 'all' ? 1.5 : 1;
    score += (revDelta + prodDelta) * targetMult;
  }
  return score;
}

export function maybeHireExecutive(
  state: GameState,
  strategy: StrategyName,
): GameState {
  if (
    strategy !== 'ev_optimizer' &&
    strategy !== 'c_level_ma_hunter' &&
    strategy !== 'balanced_heuristic'
  ) {
    return state;
  }
  if (state.phase !== 'planning' || state.executives.length >= 2) return state;
  if (strategy === 'ev_optimizer' || strategy === 'balanced_heuristic') {
    const runway = calculateRunwayMonths(
      state.cash,
      state.revenue,
      state.lastQuarterBurn,
    );
    if (runway < 7) return state;
  }
  const minCashBuffer = strategy === 'c_level_ma_hunter' ? 120_000 : 350_000;
  const candidate = state.executivePool.find(
    (e) =>
      !state.executives.some((h) => h.role === e.role) &&
      state.cash - e.signingBonus >= minCashBuffer,
  );
  return candidate ? hireExecutive(state, candidate.id) : state;
}

export function selectFromPriority(
  priority: ActionId[],
  available: ActionId[],
): [ActionId, ActionId] {
  const chosen: ActionId[] = [];
  for (const id of priority) {
    if (available.includes(id) && !chosen.includes(id)) {
      chosen.push(id);
      if (chosen.length === 2) break;
    }
  }
  for (const id of available) {
    if (chosen.length === 2) break;
    if (!chosen.includes(id)) chosen.push(id);
  }
  return [chosen[0], chosen[1]];
}

export function pickFixedPolicyActions(
  state: GameState,
  available: ActionId[],
  spec: FixedPolicySpec,
): [ActionId, ActionId] {
  const runway = calculateRunwayMonths(
    state.cash,
    state.revenue,
    state.lastQuarterBurn,
  );
  if (
    spec.runwayThreshold > 0 &&
    runway < spec.runwayThreshold &&
    available.includes('fundraise')
  ) {
    return selectFromPriority(
      ['fundraise', spec.pair[0], spec.pair[1]],
      available,
    );
  }
  if (spec.moraleThreshold > 0 && state.morale < spec.moraleThreshold) {
    if (spec.pair.includes('team_culture')) {
      return selectFromPriority([spec.pair[0], spec.pair[1]], available);
    }
    return selectFromPriority(
      ['team_culture', spec.pair[1], spec.pair[0]],
      available,
    );
  }
  return selectFromPriority([spec.pair[0], spec.pair[1]], available);
}

export function pickTwoActions(
  state: GameState,
  strategy: StrategyName,
  rng: () => number,
): { pair: [ActionId, ActionId]; termSheet?: TermSheetType } {
  const available = getAvailableActions(state)
    .filter((a) => a.available)
    .map((a) => a.definition.id);

  if (strategy === 'random') {
    const pool = [...available];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return { pair: [pool[0], pool[1]] };
  }

  let priority: ActionId[];
  let termSheet: TermSheetType | undefined;

  if (strategy === 'growth_heavy') {
    priority = [
      'growth_campaign',
      'b2b_sales',
      'competitive_strike',
      'fundraise',
      'product_sprint',
      'team_culture',
      'ops_optimization',
    ];
  } else if (strategy === 'product_heavy') {
    // Intentional 1-pillar anti-spam control bot (spams product_sprint + team_culture without selling/fundraising; 0% win is expected while high SP lowers churn floor to 1.5% and boosts WOM/qualityMultiplier when paired with revenue).
    priority = [
      'product_sprint',
      'team_culture',
      'b2b_sales',
      'fundraise',
      'growth_campaign',
      'ops_optimization',
    ];
  } else if (strategy === 'lean_ops') {
    priority = [
      'ops_optimization',
      'team_culture',
      'b2b_sales',
      'product_sprint',
      'growth_campaign',
      'fundraise',
    ];
  } else if (strategy === 'high_risk_gambler') {
    termSheet = 'aggressive_2x';
    priority = [
      ...WILDCARD_PRIORITY,
      'fundraise',
      'growth_campaign',
      'competitive_strike',
      'product_sprint',
      'team_culture',
    ];
  } else if (strategy === 'dominant_4rule') {
    return {
      pair: pickFixedPolicyActions(state, available, {
        pair: ['product_sprint', 'b2b_sales'],
        runwayThreshold: 5,
        moraleThreshold: 45,
      }),
    };
  } else if (strategy === 'banner_follower') {
    return {
      pair: pickFixedPolicyActions(state, available, {
        pair: ['product_sprint', 'b2b_sales'],
        runwayThreshold: 6,
        moraleThreshold: 0,
      }),
    };
  } else if (strategy === 'newbie') {
    return {
      pair: pickFixedPolicyActions(state, available, {
        pair: ['product_sprint', 'growth_campaign'],
        runwayThreshold: 3,
        moraleThreshold: 0,
      }),
    };
  } else if (strategy === 'desperation_risk') {
    const runway = calculateRunwayMonths(
      state.cash,
      state.revenue,
      state.lastQuarterBurn,
    );
    if (runway < 6) {
      priority = [
        ...WILDCARD_PRIORITY,
        'fundraise',
        'b2b_sales',
        'product_sprint',
        'ops_optimization',
        'team_culture',
        'growth_campaign',
      ];
    } else {
      return {
        pair: pickFixedPolicyActions(state, available, {
          pair: ['product_sprint', 'b2b_sales'],
          runwayThreshold: 0,
          moraleThreshold: 45,
        }),
      };
    }
  } else if (strategy === 'ev_optimizer' || strategy === 'balanced_heuristic') {
    const runway = calculateRunwayMonths(
      state.cash,
      state.revenue,
      state.lastQuarterBurn,
    );
    const streaks = state.actionStreaks ?? {};
    const freshCore = (
      [
        'product_sprint',
        'b2b_sales',
        'growth_campaign',
        'ops_optimization',
        'competitive_strike',
      ] as ActionId[]
    )
      .filter((id) => available.includes(id))
      .sort((a, b) => (streaks[a] ?? 0) - (streaks[b] ?? 0));

    const urgent: ActionId[] = [];
    if (runway < 6 && available.includes('fundraise')) {
      urgent.push('fundraise');
    }
    if (state.morale < 48 && available.includes('team_culture')) {
      urgent.push('team_culture');
    }
    if (
      (state.techDebt >= 30 || runway < 5) &&
      available.includes('ops_optimization') &&
      (streaks.ops_optimization ?? 0) < 2
    ) {
      urgent.push('ops_optimization');
    }
    if (
      state.productScore < 65 &&
      available.includes('product_sprint') &&
      (streaks.product_sprint ?? 0) < 2
    ) {
      urgent.push('product_sprint');
    }

    priority = [
      ...urgent,
      ...freshCore.filter((id) => (streaks[id] ?? 0) < 2),
      ...freshCore,
      'team_culture',
      'fundraise',
    ];
  } else {
    const runway = calculateRunwayMonths(
      state.cash,
      state.revenue,
      state.lastQuarterBurn,
    );
    if (runway < 5) {
      priority = [
        'fundraise',
        'ops_optimization',
        'b2b_sales',
        'team_culture',
        'growth_campaign',
        'product_sprint',
      ];
    } else if (state.morale < 50) {
      const moralePartners: ActionId[] = [
        'product_sprint',
        'b2b_sales',
        'growth_campaign',
        'ops_optimization',
      ];
      const freshPartners = moralePartners.filter(
        (id) => (state.actionStreaks?.[id] ?? 0) < 2,
      );
      const stalePartners = moralePartners.filter(
        (id) => (state.actionStreaks?.[id] ?? 0) >= 2,
      );
      priority = [
        'team_culture',
        ...freshPartners,
        ...stalePartners,
        'fundraise',
      ];
    } else if (state.productScore < 58) {
      priority = [
        'product_sprint',
        'b2b_sales',
        'growth_campaign',
        'team_culture',
        'fundraise',
        'ops_optimization',
      ];
    } else if (strategy === 'c_level_ma_hunter') {
      priority = [
        'b2b_sales',
        'competitive_strike',
        'growth_campaign',
        'product_sprint',
        'fundraise',
        'team_culture',
        'ops_optimization',
      ];
    } else {
      const coreRotation: ActionId[] = [
        'growth_campaign',
        'b2b_sales',
        'product_sprint',
        'ops_optimization',
      ];
      const freshCore = coreRotation.filter(
        (id) => (state.actionStreaks?.[id] ?? 0) < 2,
      );
      const staleCore = coreRotation.filter(
        (id) => (state.actionStreaks?.[id] ?? 0) >= 2,
      );
      priority = [...freshCore, ...staleCore, 'team_culture', 'fundraise'];
    }
  }

  return { pair: selectFromPriority(priority, available), termSheet };
}

export function pickEventChoiceIndex(
  state: GameState,
  strategy: StrategyName,
  rng: () => number,
): number {
  const evt = state.activeEvent!;
  const choices = evt.choices;
  if (evt.id === 'midgame_acquisition_offer') return 1;
  if (strategy === 'dominant_4rule') return 0;

  if (strategy === 'ev_optimizer') {
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < choices.length; i += 1) {
      const s = scoreEventChoice(choices[i], state);
      if (s > bestScore) {
        bestScore = s;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  if (strategy === 'balanced_heuristic') {
    const runway = calculateRunwayMonths(
      state.cash,
      state.revenue,
      state.lastQuarterBurn,
    );
    let bestIdx = 0;
    let bestVal = -Infinity;
    for (let i = 0; i < choices.length; i += 1) {
      const eff = choices[i].effect;
      if (
        eff.immediateExitTier === 'acquisition' ||
        eff.auctionAction?.mode === 'accept_takeover'
      ) {
        continue;
      }
      if (eff.auctionAction?.mode === 'bid') {
        const bid = eff.auctionAction.bidAmount ?? 0;
        if (state.cash >= bid * 1.6) return i;
        continue;
      }
      const val =
        runway < 6
          ? (eff.cashDelta ?? 0) - (eff.burnDelta ?? 0) * 2 - (eff.baseBurnDelta ?? 0) * 3
          : state.morale < 50
            ? (eff.moraleDelta ?? 0) * 10 +
              (eff.productDelta ?? 0) -
              (eff.burnDelta ?? 0) / 1_200 -
              (eff.baseBurnDelta ?? 0) / 500
            : (eff.productDelta ?? 0) * 3 +
              ((eff.usersMultiplier ?? 1) - 1) *
                (state.users >= 2_200 ? 15 : 85) +
              ((eff.revenueMultiplier ?? 1) - 1) * 120 +
              (eff.cashDelta ?? 0) / 3_000 -
              (eff.burnDelta ?? 0) / 1_000 -
              (eff.baseBurnDelta ?? 0) / 500;
      if (val > bestVal) {
        bestVal = val;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  if (strategy === 'c_level_ma_hunter' && evt.auction) {
    const bidIdx = choices.findIndex(
      (c) => c.effect.auctionAction?.mode === 'bid',
    );
    if (bidIdx >= 0) return bidIdx;
  }

  return Math.floor(rng() * choices.length);
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

interface IndustryAccumulator {
  runs: number;
  wins: number;
}

export function simulateStrategyRuns(
  strategy: StrategyName,
  difficulty: DifficultyLevel,
  runsPerStrategy = 300,
  actionCounts: Record<string, number> = {},
) {
  const industries: IndustryId[] = INDUSTRY_LIST.map((i) => i.id);
  const industryStats: Record<IndustryId, IndustryAccumulator> = {
    saas_ai: { runs: 0, wins: 0 },
    fintech: { runs: 0, wins: 0 },
    commerce: { runs: 0, wins: 0 },
    edtech_health: { runs: 0, wins: 0 },
  };
  let wins = 0;
  let ipo = 0;
  let acq = 0;
  let sme = 0;
  let bankrupt = 0;
  let burnout = 0;
  let wipeout = 0;
  let unprofitableExit = 0;
  let totalTurns = 0;
  let lowRunwayRuns = 0;
  let earlyLowRunwayRuns = 0;
  const payouts: number[] = [];
  const q16Revenues: number[] = [];
  const q16Burns: number[] = [];

  for (let idx = 0; idx < runsPerStrategy; idx += 1) {
    const rng = mulberry32(10_000 + idx * 97 + strategy.length * 13);
    const industry = industries[idx % industries.length];
    let state = createInitialState(industry, 'standard', { difficulty });
    let hitLowRunway = false;
    let hitEarlyLowRunway = false;

    while (state.phase !== 'gameover') {
      const rw = getRunwayWarningState(state);
      if (rw.isLowRunway) {
        hitLowRunway = true;
        if (rw.isEarlyQuarter) hitEarlyLowRunway = true;
      }
      state = maybeHireExecutive(state, strategy);
      const { pair, termSheet } = pickTwoActions(state, strategy, rng);
      for (const id of pair) {
        actionCounts[id] = (actionCounts[id] ?? 0) + 1;
      }
      totalTurns += 1;
      state = submitQuarterActions(state, pair, rng, termSheet);
      const choiceIdx = pickEventChoiceIndex(state, strategy, rng);
      state = resolveQuarterEvent(
        state,
        state.activeEvent!.choices[choiceIdx].id,
        rng,
      );
    }

    if (hitLowRunway) lowRunwayRuns += 1;
    if (hitEarlyLowRunway) earlyLowRunwayRuns += 1;

    industryStats[industry].runs += 1;
    const end = state.endgame!;
    if (end.victory) {
      wins += 1;
      industryStats[industry].wins += 1;
      payouts.push(end.founderPayout);
      if (end.exitTier === 'ipo') ipo += 1;
      else if (end.exitTier === 'acquisition') acq += 1;
      else sme += 1;
    } else {
      payouts.push(0);
      if (end.failureReason === 'bankruptcy') bankrupt += 1;
      else if (end.failureReason === 'waterfall_wipeout') wipeout += 1;
      else if (end.failureReason === 'unprofitable_exit') unprofitableExit += 1;
      else burnout += 1;
    }
    q16Revenues.push(end.finalRevenue);
    q16Burns.push(state.lastQuarterBurn);
  }

  const industryWinRates = {
    saas_ai: toPct(industryStats.saas_ai.wins, industryStats.saas_ai.runs),
    fintech: toPct(industryStats.fintech.wins, industryStats.fintech.runs),
    commerce: toPct(industryStats.commerce.wins, industryStats.commerce.runs),
    edtech_health: toPct(
      industryStats.edtech_health.wins,
      industryStats.edtech_health.runs,
    ),
  };
  const rateVals = Object.values(industryWinRates);
  const industryGapPts = Number(
    (Math.max(...rateVals) - Math.min(...rateVals)).toFixed(1),
  );

  return {
    difficulty,
    strategy,
    totalTurns,
    winRate: toPct(wins, runsPerStrategy),
    ipoPct: toPct(ipo, runsPerStrategy),
    acqPct: toPct(acq, runsPerStrategy),
    smePct: toPct(sme, runsPerStrategy),
    bankruptPct: toPct(bankrupt, runsPerStrategy),
    burnoutCount: burnout,
    burnoutPct: toPct(burnout, runsPerStrategy),
    wipeoutPct: toPct(wipeout, runsPerStrategy),
    unprofitableExitPct: toPct(unprofitableExit, runsPerStrategy),
    lowRunwayPct: toPct(lowRunwayRuns, runsPerStrategy),
    earlyLowRunwayPct: toPct(earlyLowRunwayRuns, runsPerStrategy),
    industryWinRates,
    industryGapPts,
    medianPayout: median(payouts),
    medianRevenue: median(q16Revenues),
    medianBurn: median(q16Burns),
  };
}
