import { getAvailableActions } from './src/engine/actions.ts';
import { INDUSTRY_LIST } from './src/engine/constants.ts';
import { mulberry32 } from './src/engine/rng.ts';
import {
  calculateRunwayMonths,
  createInitialState,
  formatCurrency,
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
  | 'balanced_heuristic';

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

function simulateRuns(
  strategy: StrategyName,
  difficulty: DifficultyLevel,
  actionCounts: Record<string, number>,
  runsPerStrategy = 300,
) {
  const industries: IndustryId[] = INDUSTRY_LIST.map((i) => i.id);
  let wins = 0;
  let ipo = 0;
  let acq = 0;
  let sme = 0;
  let bankrupt = 0;
  let burnout = 0;
  let wipeout = 0;
  let totalTurns = 0;
  const payouts: number[] = [];
  const q16Revenues: number[] = [];
  const q16Burns: number[] = [];

  for (let idx = 0; idx < runsPerStrategy; idx += 1) {
    const rng = mulberry32(10_000 + idx * 97 + strategy.length * 13);
    const industry = industries[idx % industries.length];
    let state = createInitialState(industry, 'standard', { difficulty });

    while (state.phase !== 'gameover') {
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

    const end = state.endgame!;
    if (end.victory) {
      wins += 1;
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

console.log(
  'Zero-to-Exit Economy Balance Simulation (300 runs / strategy / difficulty):',
);
console.table(
  difficulties.flatMap((difficulty) =>
    strategies.map((s) => {
      const r = simulateRuns(s, difficulty, actionCountsByDiff[difficulty], 300);
      totalActionSlotsByDiff[difficulty] += r.totalTurns * 2;
      return {
        Difficulty: r.difficulty,
        Strategy: r.strategy,
        'Win%': r.winRate,
        'IPO%': r.ipoPct,
        'M&A%': r.acqPct,
        'SME%': r.smePct,
        'Bankrupt%': r.bankruptPct,
        'Burnout%': r.burnoutPct,
        'Wipeout%': r.wipeoutPct,
        'Med Payout': formatCurrency(r.medianPayout),
        'Med Rev': formatCurrency(r.medianRevenue),
        'Med Burn': formatCurrency(r.medianBurn),
      };
    }),
  ),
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
