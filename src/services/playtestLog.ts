import type {
  DifficultyLevel,
  FundingRoundRecord,
  GameMode,
  GameState,
  IndustryId,
} from '../engine/types';

export const PLAYTEST_LOG_STORAGE_KEY = 'zte_playtest_summaries_v1';
export const MAX_PLAYTEST_ENTRIES = 30;

export type PlaytestOutcome =
  | 'bankruptcy'
  | 'burnout'
  | 'waterfall_wipeout'
  | 'sme'
  | 'acquisition'
  | 'ipo'
  | 'abandoned';

export interface PlaytestRunSummary {
  recordedAt: string;
  outcome: PlaytestOutcome;
  quarter: number;
  industry: IndustryId;
  gameMode: GameMode;
  difficulty: DifficultyLevel;
  cash: number;
  revenue: number;
  burnRate: number;
  valuation: number;
  morale: number;
  equityPct: number;
  convertibleDebt: number;
  liquidationPrefClaim: number;
  founderPayout: number;
  fundingRoundsCount: number;
  avgDecisionMs: number | null;
}

export function getFundingObligations(
  fundingRounds: FundingRoundRecord[] = [],
): { convertibleDebt: number; liquidationPrefClaim: number } {
  let convertibleDebt = 0;
  let liquidationPrefClaim = 0;

  for (const round of fundingRounds) {
    convertibleDebt += Math.max(0, Math.round(round.convertibleDebt));
    liquidationPrefClaim += Math.max(
      0,
      Math.round(round.cashRaised * round.liquidationPreferenceMultiple),
    );
  }

  return { convertibleDebt, liquidationPrefClaim };
}

export function resolvePlaytestOutcome(
  game: GameState,
  outcomeOverride?: 'abandoned',
): PlaytestOutcome {
  if (outcomeOverride === 'abandoned' || !game.endgame) {
    return 'abandoned';
  }
  if (!game.endgame.victory) {
    return game.endgame.failureReason ?? 'bankruptcy';
  }
  return game.endgame.exitTier ?? 'sme';
}

function computeAvgDecisionMs(
  decisionTimesMs: Record<number, number>,
): number | null {
  let total = 0;
  let count = 0;
  for (const value of Object.values(decisionTimesMs)) {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
      total += value;
      count += 1;
    }
  }
  return count > 0 ? Math.round(total / count) : null;
}

export function buildPlaytestSummary(
  game: GameState,
  decisionTimesMs: Record<number, number> = {},
  outcomeOverride?: 'abandoned',
  recordedAt = new Date().toISOString(),
): PlaytestRunSummary {
  const outcome = resolvePlaytestOutcome(game, outcomeOverride);
  const fundingRounds = game.fundingRounds ?? [];
  const { convertibleDebt, liquidationPrefClaim } =
    getFundingObligations(fundingRounds);
  const quarter =
    outcome === 'abandoned'
      ? game.quarter
      : (game.endgame?.quartersSurvived ?? game.quarter);

  return {
    recordedAt,
    outcome,
    quarter,
    industry: game.industry,
    gameMode: game.gameMode,
    difficulty: game.difficulty ?? 'standard',
    cash: Math.round(game.cash),
    revenue: Math.round(game.revenue),
    burnRate: Math.round(game.lastQuarterBurn),
    valuation: Math.round(game.endgame?.valuation ?? game.valuation),
    morale: Math.round(game.morale),
    equityPct: game.equity,
    convertibleDebt,
    liquidationPrefClaim,
    founderPayout: Math.round(game.endgame?.founderPayout ?? 0),
    fundingRoundsCount: fundingRounds.length,
    avgDecisionMs: computeAvgDecisionMs(decisionTimesMs),
  };
}

export function readPlaytestSummaries(): PlaytestRunSummary[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(PLAYTEST_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PlaytestRunSummary =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as PlaytestRunSummary).outcome === 'string' &&
        typeof (item as PlaytestRunSummary).quarter === 'number',
    );
  } catch {
    return [];
  }
}

export function recordPlaytestSummary(
  game: GameState,
  decisionTimesMs: Record<number, number> = {},
  outcomeOverride?: 'abandoned',
): PlaytestRunSummary {
  const summary = buildPlaytestSummary(game, decisionTimesMs, outcomeOverride);
  if (typeof window === 'undefined' || !window.localStorage) {
    return summary;
  }

  try {
    const existing = readPlaytestSummaries();
    const next = [...existing, summary].slice(-MAX_PLAYTEST_ENTRIES);
    window.localStorage.setItem(PLAYTEST_LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private mode errors
  }

  return summary;
}

export function clearPlaytestSummaries(): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.removeItem(PLAYTEST_LOG_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function formatPlaytestSummaryJson(summary: PlaytestRunSummary): string {
  return JSON.stringify(summary);
}
