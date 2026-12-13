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
  | 'dominant_4rule'
  | 'banner_follower'
  | 'newbie'
  | 'desperation_risk';

interface FixedPolicySpec {
  pair: [ActionId, ActionId];
  runwayThreshold: number;
  moraleThreshold: number;
}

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
    strategy !== 'balanced_heuristic'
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

function toPct(num: number, den: number): number {
  return Number(((num / Math.max(1, den)) * 100).toFixed(1));
}

function selectFromPriority(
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

function pickFixedPolicyActions(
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

  return { pair: selectFromPriority(priority, available), termSheet };
}

function pickEventChoiceIndex(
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
    lowRunwayPct: toPct(lowRunwayRuns, runsPerStrategy),
    earlyLowRunwayPct: toPct(earlyLowRunwayRuns, runsPerStrategy),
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
  'banner_follower',
  'newbie',
  'desperation_risk',
];

const GRID_CORE_ACTIONS: ActionId[] = [
  'product_sprint',
  'b2b_sales',
  'growth_campaign',
  'ops_optimization',
  'team_culture',
  'competitive_strike',
];
const GRID_RUNWAY_THRESHOLDS = [0, 3, 5, 6];
const GRID_MORALE_THRESHOLDS = [0, 35, 45, 55];

function simulateFixedPolicyWinRate(
  spec: FixedPolicySpec,
  difficulty: DifficultyLevel,
  runs: number,
): number {
  const industries: IndustryId[] = INDUSTRY_LIST.map((i) => i.id);
  let wins = 0;
  for (let idx = 0; idx < runs; idx += 1) {
    const rng = mulberry32(50_000 + idx * 97);
    const industry = industries[idx % industries.length];
    let state = createInitialState(industry, 'standard', { difficulty });
    while (state.phase !== 'gameover') {
      const available = getAvailableActions(state)
        .filter((a) => a.available)
        .map((a) => a.definition.id);
      const pair = pickFixedPolicyActions(state, available, spec);
      state = submitQuarterActions(state, pair, rng);
      const evt = state.activeEvent!;
      const choiceIdx = evt.id === 'midgame_acquisition_offer' ? 1 : 0;
      state = resolveQuarterEvent(state, evt.choices[choiceIdx].id, rng);
    }
    if (state.endgame?.victory) wins += 1;
  }
  return toPct(wins, runs);
}

function runPolicyGridSearch(
  difficulty: DifficultyLevel,
  runsPerPolicy = 60,
  verifyRuns = 300,
  topK = 5,
) {
  const pairs: Array<[ActionId, ActionId]> = [];
  for (let i = 0; i < GRID_CORE_ACTIONS.length; i += 1) {
    for (let j = i + 1; j < GRID_CORE_ACTIONS.length; j += 1) {
      pairs.push([GRID_CORE_ACTIONS[i], GRID_CORE_ACTIONS[j]]);
    }
  }

  const candidates: Array<{ spec: FixedPolicySpec; sweepWinRate: number }> = [];
  for (const pair of pairs) {
    for (const runwayThreshold of GRID_RUNWAY_THRESHOLDS) {
      for (const moraleThreshold of GRID_MORALE_THRESHOLDS) {
        const spec: FixedPolicySpec = { pair, runwayThreshold, moraleThreshold };
        const sweepWinRate = simulateFixedPolicyWinRate(
          spec,
          difficulty,
          runsPerPolicy,
        );
        candidates.push({ spec, sweepWinRate });
      }
    }
  }

  candidates.sort((a, b) => b.sweepWinRate - a.sweepWinRate);
  const finalists = candidates.slice(0, topK);

  let best = {
    spec: finalists[0].spec,
    sweepWinRate: finalists[0].sweepWinRate,
    verifiedWinRate: -1,
  };
  for (const candidate of finalists) {
    const verifiedWinRate = simulateFixedPolicyWinRate(
      candidate.spec,
      difficulty,
      verifyRuns,
    );
    if (verifiedWinRate > best.verifiedWinRate) {
      best = {
        spec: candidate.spec,
        sweepWinRate: candidate.sweepWinRate,
        verifiedWinRate,
      };
    }
  }

  return {
    difficulty,
    evaluatedPolicies: candidates.length,
    maxFixedPolicyWinRate: best.verifiedWinRate,
    sweep60WinRate: best.sweepWinRate,
    bestPair: `${best.spec.pair[0]} + ${best.spec.pair[1]}`,
    runwayThreshold: best.spec.runwayThreshold,
    moraleThreshold: best.spec.moraleThreshold,
  };
}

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
    'Burnouts': r.burnoutCount,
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
    'Standard %': toPct(
      actionCountsByDiff.standard[action] ?? 0,
      totalActionSlotsByDiff.standard,
    ),
    'Hard %': toPct(
      actionCountsByDiff.hard[action] ?? 0,
      totalActionSlotsByDiff.hard,
    ),
  })),
);

const riskCardsSorted = [...WILDCARD_PRIORITY].sort();
const riskSumStandard = riskCardsSorted.reduce(
  (acc, id) => acc + (actionCountsByDiff.standard[id] ?? 0),
  0,
);
const riskSumHard = riskCardsSorted.reduce(
  (acc, id) => acc + (actionCountsByDiff.hard[id] ?? 0),
  0,
);

console.log('\nRisk-Card Usage Summary (% of all action slots):');
console.table([
  ...riskCardsSorted.map((action) => ({
    RiskCard: action,
    'Standard %': toPct(
      actionCountsByDiff.standard[action] ?? 0,
      totalActionSlotsByDiff.standard,
    ),
    'Hard %': toPct(
      actionCountsByDiff.hard[action] ?? 0,
      totalActionSlotsByDiff.hard,
    ),
  })),
  {
    RiskCard: 'TOTAL_RISK_CARDS',
    'Standard %': toPct(riskSumStandard, totalActionSlotsByDiff.standard),
    'Hard %': toPct(riskSumHard, totalActionSlotsByDiff.hard),
  },
]);

const gridSearchResults = difficulties.map((difficulty) =>
  runPolicyGridSearch(difficulty, 60, 300),
);
console.log(
  '\nPolicy Grid Search Summary (240 fixed policies / difficulty, top-5 verified at 300 runs):',
);
console.table(
  gridSearchResults.map((g) => ({
    Difficulty: g.difficulty,
    Policies: g.evaluatedPolicies,
    'maxFixedPolicyWinRate': g.maxFixedPolicyWinRate,
    'Sweep60%': g.sweep60WinRate,
    'Best Pair': g.bestPair,
    'Runway<': g.runwayThreshold,
    'Morale<': g.moraleThreshold,
  })),
);
