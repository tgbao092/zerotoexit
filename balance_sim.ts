import { getAvailableActions } from './src/engine/actions.ts';
import { INDUSTRY_LIST } from './src/engine/constants.ts';
import { mulberry32 } from './src/engine/rng.ts';
import {
  calculateRunwayMonths,
  createInitialState,
  formatCurrency,
  getRunwayWarningState,
  hireExecutive,
  resolveQuarterEvent,
  submitQuarterActions,
} from './src/engine/simulation.ts';
import type {
  ActionId,
  DifficultyLevel,
  EventChoice,
  GameState,
  IndustryId,
  TermSheetType,
} from './src/engine/types.ts';

type StrategyName =
  | 'random'
  | 'growth_heavy'
  | 'product_heavy'
  | 'lean_ops'
  | 'high_risk_gambler'
  | 'ev_optimizer'
  | 'c_level_ma_hunter'
  | 'balanced_heuristic'
  | 'dominant_4rule';

const WILDCARD_PRIORITY: ActionId[] = [
  'gray_hat_viral',
  'all_in_ai_pivot',
  'predatory_pricing',
  'regulatory_arbitrage',
  'aggressive_data_monetization',
  'founder_stunt_pr',
  'enterprise_whale_bet',
  'hardcore_layoffs',
];

function scoreEventChoice(choice: EventChoice, state: GameState): number {
  const eff = choice.effect;
  if (eff.immediateExitTier === 'acquisition') return -1_000;
  if (eff.auctionAction) {
    if (eff.auctionAction.mode === 'accept_takeover') return -1_000;
    if (eff.auctionAction.mode === 'pass') return 0;
    const bid = eff.auctionAction.bidAmount ?? 0;
    return state.cash >= bid * 1.4 ? 80 : -50;
  }
  let score = 0;
  if (eff.cashDelta) score += eff.cashDelta / 2_000;
  if (eff.burnDelta) score -= eff.burnDelta / 2_000;
  if (eff.baseBurnDelta) score -= eff.baseBurnDelta / 800;
  if (eff.productDelta) score += eff.productDelta * 3;
  if (eff.moraleDelta) score += eff.moraleDelta * 2;
  if (eff.usersMultiplier) score += (eff.usersMultiplier - 1) * 120;
  if (eff.revenueMultiplier) score += (eff.revenueMultiplier - 1) * 100;
  if (eff.arpuMultiplier) score += (eff.arpuMultiplier - 1) * 110;
  if (eff.equityDelta) score += eff.equityDelta * 4;
  if (eff.valuationMultiplierDelta) score += eff.valuationMultiplierDelta * 40;
  if (eff.crashIfLowProduct && state.productScore < eff.crashIfLowProduct.threshold) {
    score -= 120;
  }
  return score;
}

function maybeHireExecutive(
  state: GameState,
  strategy: StrategyName,
): GameState {
  if (
    strategy !== 'ev_optimizer' &&
    strategy !== 'c_level_ma_hunter' &&
    strategy !== 'balanced_heuristic' &&
    strategy !== 'dominant_4rule'
  ) {
    return state;
  }
  if (state.phase !== 'planning' || state.executives.length >= 2) return state;
  const minCashBuffer = strategy === 'c_level_ma_hunter' ? 120_000 : 180_000;
  const candidate = state.executivePool.find(
    (e) =>
      !state.executives.some((h) => h.role === e.role) &&
      state.cash - e.signingBonus >= minCashBuffer,
  );
  return candidate ? hireExecutive(state, candidate.id) : state;
}

function pickTwoActions(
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
    const rw = getRunwayWarningState(state);
    if (rw.isLowRunway) {
      priority = [
        'fundraise',
        'ops_optimization',
        'hardcore_layoffs',
        'b2b_sales',
        'team_culture',
        'growth_campaign',
        'product_sprint',
      ];
    } else if (state.morale < 50) {
      priority = [
        'team_culture',
        'b2b_sales',
        'product_sprint',
        'growth_campaign',
        'ops_optimization',
        'fundraise',
      ];
    } else if (state.productScore < 65) {
      priority = [
        'product_sprint',
        'b2b_sales',
        'growth_campaign',
        'team_culture',
        'fundraise',
        'ops_optimization',
      ];
    } else {
      priority = [
        'b2b_sales',
        'growth_campaign',
        'competitive_strike',
        'product_sprint',
        'team_culture',
        'fundraise',
        'ops_optimization',
      ];
    }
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
    } else if (state.morale < 45) {
      priority = [
        'team_culture',
        'product_sprint',
        'b2b_sales',
        'growth_campaign',
        'ops_optimization',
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
      priority = [
        'growth_campaign',
        'b2b_sales',
        'product_sprint',
        'team_culture',
        'fundraise',
        'ops_optimization',
      ];
    }
  }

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
  return { pair: [chosen[0], chosen[1]], termSheet };
}

function pickEventChoiceIndex(
  state: GameState,
  strategy: StrategyName,
  rng: () => number,
): number {
  const evt = state.activeEvent!;
  const choices = evt.choices;
  if (evt.id === 'midgame_acquisition_offer') return 1;

  if (strategy === 'ev_optimizer' || strategy === 'dominant_4rule') {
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

function simulateRuns(
  strategy: StrategyName,
  difficulty: DifficultyLevel,
  actionCounts: Record<string, number>,
  runsPerStrategy = 300,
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
      else burnout += 1;
    }
    q16Revenues.push(end.finalRevenue);
    q16Burns.push(state.lastQuarterBurn);
  }

  const industryWinRates = {
    saas_ai: Number(
      ((industryStats.saas_ai.wins / Math.max(1, industryStats.saas_ai.runs)) * 100).toFixed(1),
    ),
    fintech: Number(
      ((industryStats.fintech.wins / Math.max(1, industryStats.fintech.runs)) * 100).toFixed(1),
    ),
    commerce: Number(
      ((industryStats.commerce.wins / Math.max(1, industryStats.commerce.runs)) * 100).toFixed(1),
    ),
    edtech_health: Number(
      ((industryStats.edtech_health.wins / Math.max(1, industryStats.edtech_health.runs)) * 100).toFixed(1),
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
    winRate: Number(((wins / runsPerStrategy) * 100).toFixed(1)),
    ipoPct: Number(((ipo / runsPerStrategy) * 100).toFixed(1)),
    acqPct: Number(((acq / runsPerStrategy) * 100).toFixed(1)),
    smePct: Number(((sme / runsPerStrategy) * 100).toFixed(1)),
    bankruptPct: Number(((bankrupt / runsPerStrategy) * 100).toFixed(1)),
    burnoutPct: Number(((burnout / runsPerStrategy) * 100).toFixed(1)),
    wipeoutPct: Number(((wipeout / runsPerStrategy) * 100).toFixed(1)),
    lowRunwayPct: Number(((lowRunwayRuns / runsPerStrategy) * 100).toFixed(1)),
    earlyLowRunwayPct: Number(
      ((earlyLowRunwayRuns / runsPerStrategy) * 100).toFixed(1),
    ),
    industryWinRates,
    industryGapPts,
    medianPayout: median(payouts),
    medianRevenue: median(q16Revenues),
    medianBurn: median(q16Burns),
  };
}

const strategies: StrategyName[] = [
  'random',
  'growth_heavy',
  'product_heavy',
  'lean_ops',
  'high_risk_gambler',
  'ev_optimizer',
  'c_level_ma_hunter',
  'balanced_heuristic',
  'dominant_4rule',
];

const difficulties: DifficultyLevel[] = ['standard', 'hard'];
const actionCountsByDiff: Record<DifficultyLevel, Record<string, number>> = {
  standard: {},
  hard: {},
};
const totalActionSlotsByDiff: Record<DifficultyLevel, number> = {
  standard: 0,
  hard: 0,
};

const simResults = difficulties.flatMap((difficulty) =>
  strategies.map((s) => {
    const r = simulateRuns(s, difficulty, actionCountsByDiff[difficulty], 300);
    totalActionSlotsByDiff[difficulty] += r.totalTurns * 2;
    return r;
  }),
);

console.log(
  'Zero-to-Exit Economy Balance Simulation (300 runs / strategy / difficulty):',
);
console.table(
  simResults.map((r) => ({
    Difficulty: r.difficulty,
    Strategy: r.strategy,
    'Win%': r.winRate,
    'IPO%': r.ipoPct,
    'M&A%': r.acqPct,
    'SME%': r.smePct,
    'Bankrupt%': r.bankruptPct,
    'Burnout%': r.burnoutPct,
    'Wipeout%': r.wipeoutPct,
    'LowRW%': r.lowRunwayPct,
    'Q1-3 RW%': r.earlyLowRunwayPct,
    'Med Payout': formatCurrency(r.medianPayout),
    'Med Rev': formatCurrency(r.medianRevenue),
    'Med Burn': formatCurrency(r.medianBurn),
  })),
);

console.log('\nPer-Industry Win Rate (%) & Gap (pts):');
console.table(
  simResults.map((r) => ({
    Difficulty: r.difficulty,
    Strategy: r.strategy,
    'SaaS/AI%': r.industryWinRates.saas_ai,
    'FinTech%': r.industryWinRates.fintech,
    'Commerce%': r.industryWinRates.commerce,
    'EdTech%': r.industryWinRates.edtech_health,
    'Gap(pts)': r.industryGapPts,
  })),
);

console.log('\nAction Usage Frequency (% of all action slots):');
const allActions = Array.from(
  new Set([
    ...Object.keys(actionCountsByDiff.standard),
    ...Object.keys(actionCountsByDiff.hard),
  ]),
).sort();
console.table(
  allActions.map((action) => ({
    Action: action,
    'Standard %': Number(
      (
        ((actionCountsByDiff.standard[action] ?? 0) /
          Math.max(1, totalActionSlotsByDiff.standard)) *
        100
      ).toFixed(1),
    ),
    'Hard %': Number(
      (
        ((actionCountsByDiff.hard[action] ?? 0) /
          Math.max(1, totalActionSlotsByDiff.hard)) *
        100
      ).toFixed(1),
    ),
  })),
);
