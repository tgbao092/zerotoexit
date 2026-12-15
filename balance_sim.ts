import { getAvailableActions } from './src/engine/actions.ts';
import {
  type FixedPolicySpec,
  pickFixedPolicyActions,
  scoreEventChoice,
  simulateStrategyRuns,
  STRATEGIES,
  toPct,
  WILDCARD_PRIORITY,
} from './src/engine/balanceBots.ts';
import { INDUSTRY_LIST } from './src/engine/constants.ts';
import { mulberry32 } from './src/engine/rng.ts';
import {
  createInitialState,
  formatCurrency,
  resolveQuarterEvent,
  submitQuarterActions,
} from './src/engine/simulation.ts';
import type {
  ActionId,
  DifficultyLevel,
  IndustryId,
} from './src/engine/types.ts';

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
  STRATEGIES.map((s) => {
    const r = simulateStrategyRuns(s, difficulty, 300, actionCountsByDiff[difficulty]);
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
    'Unprof%': r.unprofitableExitPct,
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

function simulateSaasSprintGrowth(
  difficulty: DifficultyLevel,
  runs = 300,
): number {
  let wins = 0;
  const spec: FixedPolicySpec = {
    pair: ['product_sprint', 'growth_campaign'],
    runwayThreshold: 5,
    moraleThreshold: 45,
  };
  for (let idx = 0; idx < runs; idx += 1) {
    const rng = mulberry32(70_000 + idx * 97);
    let state = createInitialState('saas_ai', 'standard', { difficulty });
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

console.log('\nSaaS/AI sprint + growth Check (300 runs / difficulty):');
console.table(
  difficulties.map((difficulty) => ({
    Difficulty: difficulty,
    Policy: 'product_sprint + growth_campaign (RW<5, Morale<45)',
    'SaaS/AI Win%': simulateSaasSprintGrowth(difficulty, 300),
  })),
);

type EventBiasMode =
  | 'always_option_1'
  | 'random_choice'
  | 'always_last'
  | 'state_aware';

function runEventBiasCheck(mode: EventBiasMode, runs = 300): number {
  const industries: IndustryId[] = INDUSTRY_LIST.map((i) => i.id);
  const spec: FixedPolicySpec = {
    pair: ['product_sprint', 'b2b_sales'],
    runwayThreshold: 5,
    moraleThreshold: 45,
  };
  let wins = 0;
  for (let idx = 0; idx < runs; idx += 1) {
    const rng = mulberry32(90_000 + idx * 97);
    const industry = industries[idx % industries.length];
    let state = createInitialState(industry, 'standard', {
      difficulty: 'standard',
    });
    while (state.phase !== 'gameover') {
      const available = getAvailableActions(state)
        .filter((a) => a.available)
        .map((a) => a.definition.id);
      const pair = pickFixedPolicyActions(state, available, spec);
      state = submitQuarterActions(state, pair, rng);
      const evt = state.activeEvent!;
      let idxChoice = 0;
      if (evt.id === 'midgame_acquisition_offer') {
        idxChoice = 1;
      } else if (mode === 'always_option_1') {
        idxChoice = 0;
      } else if (mode === 'always_last') {
        idxChoice = evt.choices.length - 1;
      } else if (mode === 'random_choice') {
        idxChoice = Math.floor(rng() * evt.choices.length);
      } else {
        let bestScore = -Infinity;
        for (let i = 0; i < evt.choices.length; i += 1) {
          const s = scoreEventChoice(evt.choices[i], state);
          if (s > bestScore) {
            bestScore = s;
            idxChoice = i;
          }
        }
      }
      state = resolveQuarterEvent(state, evt.choices[idxChoice].id, rng);
    }
    if (state.endgame?.victory) wins += 1;
  }
  return toPct(wins, runs);
}

console.log('\nEvent-Order Bias Check (Standard, 300 runs, dominant_4rule actions):');
console.table(
  (
    [
      'always_option_1',
      'random_choice',
      'always_last',
      'state_aware',
    ] as EventBiasMode[]
  ).map((mode) => ({
    EventPolicy: mode,
    'Win%': runEventBiasCheck(mode, 300),
  })),
);
