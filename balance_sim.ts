import { getAvailableActions } from './src/engine/actions.ts';
import { INDUSTRY_LIST } from './src/engine/constants.ts';
import { mulberry32 } from './src/engine/rng.ts';
import {
  calculateRunwayMonths,
  createInitialState,
  formatCurrency,
  resolveQuarterEvent,
  submitQuarterActions,
} from './src/engine/simulation.ts';
import type {
  ActionId,
  DifficultyLevel,
  GameState,
  IndustryId,
} from './src/engine/types.ts';

type StrategyName =
  | 'random'
  | 'growth_heavy'
  | 'product_heavy'
  | 'lean_ops'
  | 'balanced_heuristic';

function pickTwoActions(
  state: GameState,
  strategy: StrategyName,
  rng: () => number,
): [ActionId, ActionId] {
  const available = getAvailableActions(state)
    .filter((a) => a.available)
    .map((a) => a.definition.id);

  if (strategy === 'random') {
    const pool = [...available];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return [pool[0], pool[1]];
  }

  let priority: ActionId[];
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
    } else if (state.productScore < 55) {
      priority = [
        'product_sprint',
        'growth_campaign',
        'b2b_sales',
        'team_culture',
        'fundraise',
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
  return [chosen[0], chosen[1]];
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
  runsPerStrategy = 400,
) {
  const industries: IndustryId[] = INDUSTRY_LIST.map((i) => i.id);
  let wins = 0;
  let ipo = 0;
  let acq = 0;
  let sme = 0;
  let bankrupt = 0;
  let burnout = 0;
  let wipeout = 0;
  const payouts: number[] = [];
  const q16Revenues: number[] = [];
  const q16Burns: number[] = [];

  for (let idx = 0; idx < runsPerStrategy; idx += 1) {
    const rng = mulberry32(10_000 + idx * 97 + strategy.length * 13);
    const industry = industries[idx % industries.length];
    let state = createInitialState(industry, 'standard', { difficulty });

    while (state.phase !== 'gameover') {
      const pair = pickTwoActions(state, strategy, rng);
      state = submitQuarterActions(state, pair, rng);
      const evt = state.activeEvent!;
      const choices = evt.choices;
      // Avoid early exit on midgame acquisition offer so we evaluate full 16Q survival
      const choiceIdx =
        evt.id === 'midgame_acquisition_offer'
          ? 1
          : Math.floor(rng() * choices.length);
      state = resolveQuarterEvent(state, choices[choiceIdx].id, rng);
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
  'balanced_heuristic',
];

const difficulties: DifficultyLevel[] = ['standard', 'hard'];

console.log(
  'Zero-to-Exit Economy Balance Simulation (400 runs / strategy / difficulty):',
);
console.table(
  difficulties.flatMap((difficulty) =>
    strategies.map((s) => {
      const r = simulateRuns(s, difficulty, 400);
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
